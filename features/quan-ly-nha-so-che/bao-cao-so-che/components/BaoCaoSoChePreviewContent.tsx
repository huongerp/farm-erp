/**
 * Nội dung in báo cáo sơ chế A4 dọc — khung chuẩn hệ thống (PhieuInParts): tổng quan + các mục
 * theo loại phiếu (tổng hợp I–V / I–II / III–V) + ô ký. Bản in trắng đen: không tô màu xanh/đỏ, kết quả đọc bằng chữ.
 */
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { FarmBaoCaoSoChe } from '../core/types';
import type { FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';
import { getBcscPreviewSignLabels } from '../core/bcsc-preview-layout';
import type { KpiMucTieu } from '../core/kpi-muc-tieu-cai-dat';
import type { BcscMucThuong } from '../core/kpi-thuong-cong-thuc';
import {
  findBaoCaoNhanCongByBranchAndDate,
  computeTyLeXuatKhauPct,
  extractLaborSnapshotFromBcnc,
  extractBcncTableGhiChuRows,
  computeBaoCaoSoCheKpis,
  gioTinhNangSuat,
  buildBaoCaoSoCheKpiThuongPresetSources,
  enrichBaoCaoSoCheKpiThuongRows,
} from '../core/bcsc-kpi';
import {
  SO_LIEU_BUONG_ROW_DEFS,
  BCSC_SO_LIEU_STT_OFFSET,
  BCSC_KPI_STT_OFFSET,
} from '../core/so-lieu-row-meta';
import { enrichPhamCapRowsWithDerived, sumPhamCapDisplayTotals } from '../core/pham-cap-derived';
import { sumTienThuongKpiThuong } from '../core/types';
import { computeKpiPhanTram, KPI_COT_THUONG_THEM, sumCotKpiThuong } from '../../shared/kpi-thuong/types';
import { formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../../components/shared/phieu-in/PhieuInParts';
import BaoCaoSoChePreviewOverview from './BaoCaoSoChePreviewOverview';
import { MUC_THEO_LOAI, type LoaiIn } from '../core/mau-in';

import type { FarmDuBaoSlDongThung } from '../../du-bao-sl-dong-thung/core/types';

interface Props {
  loai: LoaiIn;
  data: FarmBaoCaoSoChe;
  bcncList: FarmBaoCaoNhanCong[];
  /** Giờ chờ chuối đã duyệt cùng ngày × nhà. */
  gioChoChuoi: number | null;
  /** Mức thưởng theo ngày phiếu (`mucThuongTheoNgay`). */
  mucThuong: BcscMucThuong;
  /** Mục tiêu KPI theo cài đặt farm × ngày phiếu (null = farm chưa cài → mục tiêu đã lưu). */
  mucTieuCaiDat?: KpiMucTieu | null;
  /** ĐBĐT cùng ngày + nhà sơ chế — mục tiêu dòng KPI «Tỷ lệ thu hồi». */
  dbdt?: FarmDuBaoSlDongThung | null;
}

function fmtNum(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return formatNumberVN(n);
}

/** Bảng chỉ số dạng in (5 cột: TT / Chỉ số / ĐVT / Giá trị / Ghi chú). */
function MetricTablePrint({
  sectionTitle,
  rows,
}: {
  sectionTitle: string;
  rows: { stt: number | string; chiSo: string; dvt: string; giaTri: string; ghiChu: string }[];
}) {
  const { t } = useTranslation();
  const thStyle = `${TH_IN} px-1.5 py-1 text-[8pt]`;
  const tdStyle = `${TD_IN} px-1.5 py-1 text-[8pt]`;
  return (
    <div className="break-inside-avoid mb-3">
      <h2 className="text-[9pt] font-bold uppercase text-gray-900 mb-1">{sectionTitle}</h2>
      <table className="w-full border-collapse table-fixed text-left">
        <thead>
          <tr>
            <th className={`${thStyle} w-8 text-center`}>{t('common.phieuIn.stt')}</th>
            <th className={`${thStyle}`} style={{ width: '35%' }}>{t('baoCaoSoChe.preview.colChiSo')}</th>
            <th className={`${thStyle} w-20`}>{t('common.phieuIn.dvt')}</th>
            <th className={`${thStyle} w-20 text-right`}>{t('baoCaoSoChe.preview.colGiaTri')}</th>
            <th className={thStyle}>{t('baoCaoSoChe.preview.colGhiChu')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.stt}>
              <td className={`${tdStyle} text-center`}>{r.stt}</td>
              <td className={tdStyle}>{r.chiSo}</td>
              <td className={tdStyle}>{r.dvt}</td>
              <td className={`${tdStyle} text-right font-medium tabular-nums`}>{r.giaTri}</td>
              <td className={`${tdStyle} whitespace-pre-wrap`}>{r.ghiChu === '—' ? '' : r.ghiChu}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BaoCaoSoChePreviewContent: React.FC<Props> = ({ loai, data, bcncList, gioChoChuoi, mucThuong, mucTieuCaiDat = null, dbdt = null }) => {
  const { t } = useTranslation();
  const muc = new Set(MUC_THEO_LOAI[loai]);
  const dvtThung = t('baoCaoSoChe.preview.dvtThung');
  const slipU = data.don_vi_tinh?.trim() || dvtThung;

  const bcnc = useMemo(
    () => findBaoCaoNhanCongByBranchAndDate(bcncList, data.ngay, data.id_chi_nhanh),
    [bcncList, data.ngay, data.id_chi_nhanh]
  );
  const labor = useMemo(() => (bcnc ? extractLaborSnapshotFromBcnc(bcnc) : null), [bcnc]);
  const bcncGhiChu = useMemo(() => extractBcncTableGhiChuRows(bcnc), [bcnc]);
  const phamCapEnriched = useMemo(() => enrichPhamCapRowsWithDerived(data.pham_cap ?? []), [data.pham_cap]);
  const phamCapTotals = useMemo(
    () => sumPhamCapDisplayTotals(data.pham_cap ?? []),
    [data.pham_cap]
  );
  const tongThungQD = phamCapTotals.so_thung_quy_doi;
  const tongKg = phamCapTotals.tong_kg;
  const kpis = useMemo(
    () => computeBaoCaoSoCheKpis(tongThungQD, bcnc, tongKg, data.tong_luong, gioChoChuoi),
    [tongThungQD, bcnc, tongKg, data.tong_luong, gioChoChuoi]
  );
  const kpiPresetSources = useMemo(
    () =>
      buildBaoCaoSoCheKpiThuongPresetSources(
        kpis,
        data.danh_gia_loi_qc_pct,
        computeTyLeXuatKhauPct(data.pham_cap, mucTieuCaiDat?.phamCapXuatKhau),
        dbdt,
        phamCapTotals.so_thung,
        mucTieuCaiDat,
        mucThuong
      ),
    [kpis, data.danh_gia_loi_qc_pct, data.pham_cap, dbdt, phamCapTotals.so_thung, mucTieuCaiDat, mucThuong]
  );
  const kpiThuongSorted = useMemo(
    () =>
      enrichBaoCaoSoCheKpiThuongRows(
        [...(data.kpi_thuong ?? [])].sort((a, b) => a.thu_tu - b.thu_tu),
        kpiPresetSources
      ),
    [data.kpi_thuong, kpiPresetSources]
  );
  const tongThuong = sumTienThuongKpiThuong(kpiThuongSorted);

  // ---- Rows BCNC ----
  const [g1, g2, g3, g4] = bcncGhiChu;
  const bcncRows = labor
    ? [
        { stt: 1, chiSo: t('baoCaoSoChe.bcnc.tongCongNhanLamViec'), dvt: t('baoCaoSoChe.bcnc.dvt.nguoi'), giaTri: fmtNum(labor.tongCongQuyDoiPhieu), ghiChu: g1 },
        { stt: 2, chiSo: t('baoCaoSoChe.bcnc.tongGioCnNgay'),        dvt: t('baoCaoSoChe.bcnc.dvt.gio'),     giaTri: fmtNum(labor.tongGioCnNgay),        ghiChu: g2 === g1 ? '' : g2 },
        { stt: 3, chiSo: t('baoCaoSoChe.bcnc.congQdRowIV'),    dvt: t('baoCaoSoChe.bcnc.dvt.tongCong'), giaTri: fmtNum(labor.congQdRowIV),    ghiChu: g3 },
        { stt: 4, chiSo: t('baoCaoSoChe.bcnc.tongGioTcRowIV'), dvt: t('baoCaoSoChe.bcnc.dvt.gio'),     giaTri: fmtNum(labor.tongGioTcRowIV), ghiChu: g4 },
        { stt: '4a', chiSo: t('baoCaoSoChe.bcnc.gioChoChuoi'), dvt: t('baoCaoSoChe.bcnc.dvt.gio'), giaTri: fmtNum(gioChoChuoi), ghiChu: '—' },
        { stt: '4b', chiSo: t('baoCaoSoChe.bcnc.gioTinhNangSuat'), dvt: t('baoCaoSoChe.bcnc.dvt.gio'), giaTri: fmtNum(gioTinhNangSuat(labor, gioChoChuoi)), ghiChu: t('baoCaoSoChe.bcnc.gioTinhNangSuatGhiChu', { gio: 2, tc: 4, cho: '4a' }) },
        { stt: 5, chiSo: t('baoCaoSoChe.bcnc.congQdTongNgay'), dvt: t('baoCaoSoChe.bcnc.dvt.tongCong'), giaTri: fmtNum(labor.congQdTongNgay), ghiChu: '—' },
      ]
    : [];

  // ---- Rows số liệu buồng ----
  const soLieuRows = SO_LIEU_BUONG_ROW_DEFS.map((def, idx) => {
    const val = (data as unknown as Record<string, unknown>)[def.key] as number | null;
    const meta = data.so_lieu_row_meta?.[def.key];
    const dvt = meta?.don_vi_tinh_phu?.trim() || (def.key === 'danh_gia_loi_qc_pct' ? '%' : slipU);
    return {
      stt: BCSC_SO_LIEU_STT_OFFSET + idx + 1,
      chiSo: t(def.labelKey),
      dvt,
      giaTri: val == null ? t('baoCaoSoChe.qc.chuaDatKiemTra') : fmtNum(val),
      ghiChu: meta?.ghi_chu?.trim() || '—',
    };
  });

  // ---- Rows KPI tính toán ----
  const o = BCSC_KPI_STT_OFFSET;
  const kpiCalcRows = [
    { stt: o + 1, chiSo: t('baoCaoSoChe.kpi.nsThungCongNgay'),     dvt: t('baoCaoSoChe.kpi.dvt.perCong', { dvt: dvtThung }),     giaTri: fmtNum(kpis.nsThungCongNgay),     ghiChu: '—' },
    { stt: o + 2, chiSo: t('baoCaoSoChe.kpi.nsThungGioCong'),       dvt: t('baoCaoSoChe.kpi.dvt.perGio', { dvt: dvtThung }),      giaTri: fmtNum(kpis.nsThungGioCong),      ghiChu: '—' },
    { stt: o + 3, chiSo: t('baoCaoSoChe.kpi.nsBinhQuanNguoiGio'),   dvt: t('baoCaoSoChe.kpi.dvt.perGio', { dvt: t('baoCaoSoChe.preview.dvtKg') }), giaTri: fmtNum(kpis.nsBinhQuanNguoiGio), ghiChu: '—' },
    { stt: o + 4, chiSo: t('baoCaoSoChe.kpi.soThungTp'),             dvt: dvtThung,                                                giaTri: fmtNum(kpis.thungThanhPham),      ghiChu: '—' },
    { stt: o + 5, chiSo: t('baoCaoSoChe.kpi.tongLuong'),             dvt: t('baoCaoSoChe.kpi.dvt.tongLuong'),                   giaTri: fmtNum(kpis.tongLuong),           ghiChu: '—' },
    { stt: o + 6, chiSo: t('baoCaoSoChe.kpi.chiPhiNcPerKg'),         dvt: t('baoCaoSoChe.kpi.dvt.chiPhiPerKg'),                giaTri: fmtNum(kpis.chiPhiNhanCongPerKg), ghiChu: '—' },
  ];

  const tdPrint = `${TD_IN} px-1.5 py-1 text-[8pt]`;
  const thPrint = `${TH_IN} px-1.5 py-1 text-[8pt]`;
  const tongTyLe = phamCapEnriched.reduce((sum, r) => sum + (r.ty_le_pct > 0 ? r.ty_le_pct : 0), 0);

  return (
    <KhungPhieu title={t(`baoCaoSoChe.mauIn.ten.${loai}`)} ngay={formatYmdToDisplay(data.ngay?.slice(0, 10))}>
      {/* === Tổng quan === */}
      <BaoCaoSoChePreviewOverview data={data} />

      {/* === I. Báo cáo nhân công === */}
      {muc.has('I') && (bcncRows.length > 0 ? (
        <MetricTablePrint
          sectionTitle={`I. ${t('baoCaoSoChe.form.sectionBcncTitle')}`}
          rows={bcncRows}
        />
      ) : (
        <div className="break-inside-avoid mb-3">
          <h2 className="text-[9pt] font-bold uppercase text-gray-900 mb-1">{`I. ${t('baoCaoSoChe.form.sectionBcncTitle')}`}</h2>
          <p className="text-[8pt] text-gray-500">{t('baoCaoSoChe.bcnc.needNgayChiNhanh')}</p>
        </div>
      ))}

      {/* === II. Số liệu buồng === */}
      {muc.has('II') && (
        <MetricTablePrint
          sectionTitle={`II. ${t('baoCaoSoChe.form.sectionSoCheTitle')}`}
          rows={soLieuRows}
        />
      )}

      {/* === III. Phẩm cấp / loại thùng === */}
      {muc.has('III') && (
        <div className="break-inside-avoid mb-3">
          <h2 className="text-[9pt] font-bold uppercase text-gray-900 mb-1">{`III. ${t('baoCaoSoChe.form.sectionPhamCapTitle')}`}</h2>
          {phamCapEnriched.length === 0 ? (
            <p className="text-[8pt] text-gray-500">{t('baoCaoSoChe.phamCap.detailEmpty')}</p>
          ) : (
            <table className="w-full border-collapse table-fixed text-left">
              <thead>
                <tr>
                  <th className={`${thPrint} w-7 text-center`}>{t('common.phieuIn.stt')}</th>
                  <th className={thPrint} style={{ width: '28%' }}>{t('baoCaoSoChe.phamCap.colPhamCap')}</th>
                  <th className={`${thPrint} text-right`}>{t('baoCaoSoChe.phamCap.colSoKg')}</th>
                  <th className={`${thPrint} text-right`}>{t('baoCaoSoChe.phamCap.colSoThung')}</th>
                  <th className={`${thPrint} text-right`}>{t('baoCaoSoChe.phamCap.colTongKg')}</th>
                  <th className={`${thPrint} text-right`}>{t('baoCaoSoChe.phamCap.colTyLe')}</th>
                  <th className={`${thPrint} text-right`}>{t('baoCaoSoChe.phamCap.colHeSoQuyDoi')}</th>
                  <th className={`${thPrint} text-right`}>{t('baoCaoSoChe.phamCap.colSoThungQD')}</th>
                  <th className={thPrint}>{t('baoCaoSoChe.phamCap.colGhiChu')}</th>
                </tr>
              </thead>
              <tbody>
                {phamCapEnriched.map((r, i) => (
                  <tr key={i}>
                    <td className={`${tdPrint} text-center`}>{i + 1}</td>
                    <td className={tdPrint}>{r.ten_pham_cap?.trim() || '—'}</td>
                    <td className={`${tdPrint} text-right tabular-nums`}>{fmtNum(r.so_tham_chieu)}</td>
                    <td className={`${tdPrint} text-right tabular-nums`}>{fmtNum(r.so_thung)}</td>
                    <td className={`${tdPrint} text-right tabular-nums font-medium`}>{fmtNum(r.tong_kg)}</td>
                    <td className={`${tdPrint} text-right tabular-nums`}>
                      {r.ty_le_pct > 0 ? `${fmtNum(r.ty_le_pct)}%` : '—'}
                    </td>
                    <td className={`${tdPrint} text-right tabular-nums`}>
                      {r.he_so_quy_doi == null ? '—' : formatNumberVN(r.he_so_quy_doi, { minFractionDigits: 2 })}
                    </td>
                    <td className={`${tdPrint} text-right tabular-nums`}>{fmtNum(r.tong_quy_doi)}</td>
                    <td className={tdPrint}>{r.ghi_chu?.trim() || '—'}</td>
                  </tr>
                ))}
                <tr className="bg-gray-100 font-semibold">
                  <td colSpan={2} className={`${tdPrint} text-right`}>{t('baoCaoSoChe.phamCap.totalRow')}</td>
                  <td className={`${tdPrint} text-right tabular-nums`}></td>
                  <td className={`${tdPrint} text-right tabular-nums`}>{fmtNum(phamCapEnriched.reduce((s, r) => s + (r.so_thung ?? 0), 0))}</td>
                  <td className={`${tdPrint} text-right tabular-nums`}>{fmtNum(phamCapEnriched.reduce((s, r) => s + r.tong_kg, 0))}</td>
                  <td className={`${tdPrint} text-right tabular-nums`}>{tongTyLe > 0 ? `${fmtNum(tongTyLe)}%` : ''}</td>
                  <td className={tdPrint}></td>
                  <td className={`${tdPrint} text-right tabular-nums`}>{fmtNum(tongThungQD)}</td>
                  <td className={tdPrint}></td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* === IV. Năng suất & lương === */}
      {muc.has('IV') && (
        <MetricTablePrint
          sectionTitle={`IV. ${t('baoCaoSoChe.form.sectionNsLuongTitle')}`}
          rows={kpiCalcRows}
        />
      )}

      {/* === V. Đánh giá KPI / Thưởng === */}
      {muc.has('V') && (
        <div className="break-inside-avoid mb-3">
          <h2 className="text-[9pt] font-bold uppercase text-gray-900 mb-1">{`V. ${t('baoCaoSoChe.kpiThuong.sectionTitle')}`}</h2>
          {kpiThuongSorted.length === 0 ? (
            <p className="text-[8pt] text-gray-500">{t('baoCaoSoChe.kpiThuong.emptyDetail')}</p>
          ) : (
            <table className="w-full border-collapse table-fixed text-left">
              <thead>
                <tr>
                  <th className={`${thPrint} w-7 text-center`}>{t('common.phieuIn.stt')}</th>
                  <th className={thPrint} style={{ width: '15%' }}>{t('baoCaoSoChe.kpiThuong.colHangMuc')}</th>
                  <th className={`${thPrint} w-12`}>{t('baoCaoSoChe.kpiThuong.colDvt')}</th>
                  <th className={`${thPrint} w-12 text-right`}>{t('baoCaoSoChe.kpiThuong.colMucTieu')}</th>
                  <th className={`${thPrint} w-12 text-right`}>{t('baoCaoSoChe.kpiThuong.colThucTe')}</th>
                  <th className={`${thPrint} w-12 text-right`}>{t('baoCaoSoChe.kpiThuong.colPhanTram')}</th>
                  <th className={`${thPrint} w-14`}>{t('baoCaoSoChe.kpiThuong.colDanhGia')}</th>
                  <th className={`${thPrint} w-16 text-right`}>{t('baoCaoSoChe.kpiThuong.colTienThuong')}</th>
                  {KPI_COT_THUONG_THEM.map((c) => (
                    <th key={c.key} className={`${thPrint} w-14 text-right`}>{t(`baoCaoSoChe.kpiThuong.${c.labelKey}`)}</th>
                  ))}
                  <th className={thPrint}>{t('baoCaoSoChe.kpiThuong.colGhiChu')}</th>
                </tr>
              </thead>
              <tbody>
                {kpiThuongSorted.map((r, i) => {
                  const pct =
                    r.phan_tram != null && Number.isFinite(Number(r.phan_tram))
                      ? Number(r.phan_tram)
                      : computeKpiPhanTram(r.muc_tieu, r.thuc_te);
                  return (
                    <tr key={r.id || i}>
                      <td className={`${tdPrint} text-center`}>{i + 1}</td>
                      <td className={tdPrint}>{r.ten_hang_muc?.trim() || '—'}</td>
                      <td className={tdPrint}>{r.don_vi_tinh?.trim() || '—'}</td>
                      <td className={`${tdPrint} text-right tabular-nums`}>{r.muc_tieu?.trim() || '—'}</td>
                      <td className={`${tdPrint} text-right tabular-nums`}>{r.thuc_te?.trim() || '—'}</td>
                      <td className={`${tdPrint} text-right tabular-nums`}>
                        {pct != null ? `${fmtNum(pct)}%` : '—'}
                      </td>
                      <td className={`${tdPrint} font-semibold`}>{r.danh_gia?.trim() || '—'}</td>
                      <td className={`${tdPrint} text-right tabular-nums font-medium`}>{formatNumberVN(r.tien_thuong)}</td>
                      {KPI_COT_THUONG_THEM.map((c) => (
                        <td key={c.key} className={`${tdPrint} text-right tabular-nums`}>{formatNumberVN(Number(r[c.key] ?? 0))}</td>
                      ))}
                      <td className={`${tdPrint} whitespace-pre-wrap`}>{r.ghi_chu?.trim() || ''}</td>
                    </tr>
                  );
                })}
                <tr className="bg-gray-100 font-semibold">
                  <td colSpan={7} className={`${tdPrint} text-right`}>{t('baoCaoSoChe.kpiThuong.rowTongThuong')}</td>
                  <td className={`${tdPrint} text-right tabular-nums`}>{formatNumberVN(tongThuong)}</td>
                  {KPI_COT_THUONG_THEM.map((c) => (
                    <td key={c.key} className={`${tdPrint} text-right tabular-nums`}>
                      {formatNumberVN(sumCotKpiThuong(kpiThuongSorted, c.key))}
                    </td>
                  ))}
                  <td className={tdPrint} />
                </tr>
              </tbody>
            </table>
          )}
        </div>
      )}

      <HangKyTen
        className="mt-4"
        labels={getBcscPreviewSignLabels(t).map((label, i) => (i === 0 ? { label, ten: data.ten_nguoi_tao } : label))}
      />
    </KhungPhieu>
  );
};

export default BaoCaoSoChePreviewContent;
