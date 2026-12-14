/**
 * Trang in «Bảng đánh giá KPI nhân viên Audit». Route: /quan-ly-nha-so-che/kpi-audit/in?nv=<id>&thang=yyyy-mm
 * Tháng đã chốt in từ ảnh chụp (bản chính thức); chưa chốt in số tính sống, dấu chìm «Bản nháp».
 * A4 ngang, 3 ô ký: Nhân viên Audit · Quản lý trực tiếp · Người duyệt.
 */
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet } from 'lucide-react';
import PhieuInPage from '../../../components/shared/phieu-in/PhieuInPage';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../components/shared/phieu-in/PhieuInParts';
import { cn, formatDateTime, formatYmdToDisplay } from '../../../lib/utils';
import QuyCheXepLoai from './components/QuyCheXepLoai';
import { MA_KPI, NHOM_KPI, tongHopNhatKy } from './core/kpi-audit';
import { kpiAuditPreviewUrl } from './core/preview-url';
import { useBangKpiAudit, useKpiAuditPermissions, useNhanVienAuditList, type BangKpiAudit } from './hooks/use-kpi-audit';
import { fmtGiaTriKpi, fmtPct, fmtSo, fmtThucDat, soKpi, trangThaiLech, tuMauKpi } from './utils/dinh-dang';
import { exportKpiAuditToXLSX } from './utils/export-kpi-audit';

const MAC_DINH = { kho: 'a4', huong: 'ngang', leMm: 10 } as const;
const so = 'text-right tabular-nums whitespace-nowrap';

export const NoiDungKpiAuditIn: React.FC<{ bang: BangKpiAudit; thang: string }> = ({ bang, thang }) => {
  const { t } = useTranslation();
  const kq = bang.ketQua;
  const d = bang.dauBang;
  if (!kq || !d) return null;
  const dong = new Map(kq.dong.map((x) => [x.ma, x]));
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
  const nguong = bang.cauHinh.nguongLechDiem;
  const tongHop = tongHopNhatKy(bang.luot, nguong);
  const tong = kq.dong.reduce((s, x) => s + x.tyTrong, 0);
  const thangHienThi = `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;
  const tenCoSo = (id: string) => bang.tenChiNhanh[id] ?? id;

  return (
    <KhungPhieu
      title={t('kpiAudit.tieuDe')}
      subtitle={t('kpiAudit.phuDe')}
      ngay={bang.chot ? formatYmdToDisplay(bang.chot.tgChot.slice(0, 10)) : undefined}
    >
      <table className="w-full border-collapse text-[0.9em] mb-2" data-in-co-dinh>
        <tbody>
          <tr>
            <td className={cn(td, 'font-semibold w-[14%]')}>{t('kpiAudit.bang.hoTen')}</td>
            <td className={td}>{d.hoTen}</td>
            <td className={cn(td, 'font-semibold w-[14%]')}>{t('kpiAudit.bang.maNv')}</td>
            <td className={td}>{d.maAudit || '—'}</td>
            <td className={cn(td, 'font-semibold w-[14%]')}>{t('kpiAudit.bang.kyDanhGia')}</td>
            <td className={td}>{t('kpiAudit.bang.kyDanhGiaGiaTri', { thang: thangHienThi })}</td>
          </tr>
          <tr>
            <td className={cn(td, 'font-semibold')}>{t('kpiAudit.bang.phamVi')}</td>
            <td className={td}>{d.phamVi.length ? d.phamVi.join(', ') : '—'}</td>
            <td className={cn(td, 'font-semibold')}>{t('kpiAudit.bang.quanLy')}</td>
            <td className={td}>{d.quanLy ?? '—'}</td>
            <td className={cn(td, 'font-semibold')}>{t('kpiAudit.bang.ngayChot')}</td>
            <td className={td}>{bang.chot ? formatDateTime(bang.chot.tgChot) : t('kpiAudit.chuaChot')}</td>
          </tr>
        </tbody>
      </table>

      <table className="w-full border-collapse text-[0.9em]">
        <thead>
          <tr>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.bang.colMa')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.bang.colChiSo')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.bang.colCongThuc')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.bang.colDonVi')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.bang.colChiTieu')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.bang.colThucDat')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.bang.colTrongSo')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.bang.colDiem')}</th>
          </tr>
        </thead>
        <tbody>
          {NHOM_KPI.map((nhom) => {
            const tyTrongNhom = nhom.kpi.reduce((s, ma) => s + (dong.get(ma)?.tyTrong ?? 0), 0);
            return (
              <React.Fragment key={nhom.ma}>
                <tr className="font-bold bg-gray-50">
                  <td className={td} colSpan={6}>
                    {t('kpiAudit.bang.nhomTieuDe', { ma: nhom.ma, ten: t(`kpiAudit.nhom.${nhom.ma}`), pct: fmtPct(tyTrongNhom, 0) })}
                  </td>
                  <td className={cn(td, so)}>{fmtPct(tyTrongNhom, 0)}</td>
                  <td className={cn(td, so)}>{fmtPct(kq.diemNhom[nhom.ma], 2)}</td>
                </tr>
                {nhom.kpi.map((ma) => {
                  const k = dong.get(ma);
                  if (!k) return null;
                  const tm = tuMauKpi(k);
                  return (
                    <tr key={ma}>
                      <td className={cn(td, 'whitespace-nowrap')}>{t('kpiAudit.bang.maKpi', { so: String(soKpi(ma, MA_KPI)).padStart(2, '0') })}</td>
                      <td className={td}>{t(`kpiAudit.kpi.${ma}.ten`)}</td>
                      <td className={td}>{t(`kpiAudit.kpi.${ma}.congThuc`)}</td>
                      <td className={cn(td, 'whitespace-nowrap')}>{t(`kpiAudit.kpi.${ma}.donVi`)}</td>
                      <td className={cn(td, so)}>{fmtGiaTriKpi(ma, k.chiTieu)}</td>
                      <td className={cn(td, so)}>
                        {fmtThucDat(k)}
                        {tm && <span className="block text-[0.85em] text-gray-500">{t('kpiAudit.bang.tuMau', tm)}</span>}
                        {k.ghiChu && <span className="block whitespace-normal text-[0.85em] text-gray-500">{t(`kpiAudit.ghiChu.${k.ghiChu}`)}</span>}
                      </td>
                      <td className={cn(td, so)}>{fmtPct(k.tyTrong, 0)}</td>
                      <td className={cn(td, so, 'font-semibold')}>{fmtPct(k.diem, 2)}</td>
                    </tr>
                  );
                })}
              </React.Fragment>
            );
          })}
          <tr className="font-bold bg-gray-50">
            <td className={td} colSpan={6}>
              {t('kpiAudit.bang.tong')}
            </td>
            <td className={cn(td, so)}>{fmtPct(tong, 0)}</td>
            <td className={cn(td, so)}>{fmtPct(kq.tongDiem, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-2 break-inside-avoid">
        <p className="m-0 font-semibold">
          {t('kpiAudit.bang.tongDiem')}: {fmtPct(kq.tongDiem, 2)} · {t('kpiAudit.bang.xepLoaiTheoDiem')}: {kq.xepLoaiTheoDiem} · {t('kpiAudit.bang.xepLoaiCuoi')}: {kq.xepLoai} · {t('kpiAudit.bang.pctThuong')}: {fmtPct(kq.pctThuong, 0)}
        </p>
        {kq.lyDoTutHang.length > 0 && (
          <p className="m-0 mt-0.5">
            {t('kpiAudit.bang.lyDoTutHang')}: {kq.lyDoTutHang.map((ly) => t(`kpiAudit.lyDo.${ly}`, { nguong: fmtPct(bang.cauHinh.capaToiThieuHangB, 0) })).join('; ')}
          </p>
        )}
      </div>

      <QuyCheXepLoai cauHinh={bang.cauHinh} kieuIn className="mt-3 break-inside-avoid" />

      <p className="mt-3 mb-1 font-semibold">{t('kpiAudit.nhatKy.tieuDeSheet')}</p>
      <table className="w-full border-collapse text-[0.85em]">
        <thead>
          <tr>
            <th className={cn(th, 'text-center')}>{t('kpiAudit.nhatKy.colStt')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.nhatKy.colNgay')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.nhatKy.colCoSo')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.nhatKy.colHinhThuc')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDiemAudit')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDiemTaiKiem')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDoLech')}</th>
            <th className={cn(th, 'text-center')}>{t('kpiAudit.nhatKy.colDu20Muc')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colSoLoi')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colCoBangChung')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDongDungHan')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colLoiLap')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiAudit.nhatKy.colGhiChu')}</th>
          </tr>
        </thead>
        <tbody>
          {bang.luot.map((l, i) => {
            const tl = trangThaiLech(l, nguong);
            return (
              <tr key={l.id}>
                <td className={cn(td, 'text-center')}>{i + 1}</td>
                <td className={cn(td, 'whitespace-nowrap')}>{formatYmdToDisplay(l.ngay)}</td>
                <td className={td}>{tenCoSo(l.idChiNhanh)}</td>
                <td className={cn(td, 'whitespace-nowrap')}>{t(`kpiAudit.nhatKy.hinhThuc.${l.hinhThuc}`)}</td>
                <td className={cn(td, so)}>{fmtSo(l.diemAudit, 1)}</td>
                <td className={cn(td, so)}>{l.diemTaiKiem == null ? t('kpiAudit.nhatKy.chuaTaiKiem') : fmtSo(l.diemTaiKiem, 1)}</td>
                <td className={cn(td, so, (tl.lechQua || tl.boSot) && 'font-semibold')}>
                  {tl.lech == null ? '—' : fmtSo(tl.lech, 1)}
                  {tl.boSot && ` (${t('kpiAudit.nhatKy.boSotNt')})`}
                </td>
                <td className={cn(td, 'text-center')}>{l.du20Muc && l.guiBcDungHan ? '✓' : '✗'}</td>
                <td className={cn(td, so)}>{l.soLoi}</td>
                <td className={cn(td, so)}>{l.soLoiCoBangChung}</td>
                <td className={cn(td, so)}>{l.soLoiDongDungHan}</td>
                <td className={cn(td, so)}>{l.soLoiLapLai}</td>
                <td className={td}>{l.ghiChu}</td>
              </tr>
            );
          })}
          <tr className="font-bold bg-gray-50">
            <td className={td} colSpan={4}>
              {t('kpiAudit.nhatKy.tongHop')}
            </td>
            <td className={cn(td, so)}>{fmtSo(tongHop.tbDiemAudit, 1)}</td>
            <td className={cn(td, so)}>{fmtSo(tongHop.tbDiemTaiKiem, 1)}</td>
            <td className={cn(td, so)}>{fmtSo(tongHop.tbDoLech, 1)}</td>
            <td className={td} />
            <td className={cn(td, so)}>{tongHop.tongLoi}</td>
            <td className={cn(td, so)}>{tongHop.tongLoiBangChung}</td>
            <td className={cn(td, so)}>{tongHop.tongLoiDongDungHan}</td>
            <td className={cn(td, so)}>{tongHop.tongLoiLapLai}</td>
            <td className={td}>{tongHop.tongLoi > 0 ? t('kpiAudit.nhatKy.capaDungHan', { pct: fmtPct(tongHop.tongLoiDongDungHan / tongHop.tongLoi, 1) }) : '—'}</td>
          </tr>
        </tbody>
      </table>

      <HangKyTen className="mt-5" labels={[t('kpiAudit.in.kyNhanVien'), t('kpiAudit.in.kyQuanLy'), t('kpiAudit.in.kyNguoiDuyet')]} />
    </KhungPhieu>
  );
};

const KpiAuditPreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const perm = useKpiAuditPermissions();
  const nvQ = useNhanVienAuditList();
  const thangParam = searchParams.get('thang') ?? '';
  const thang = /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : '';
  const nvParam = searchParams.get('nv') ?? '';
  const choPhep = perm.capCao || nvParam === perm.currentEmployeeId;
  const idNhanVien = choPhep ? nvParam : '';
  const bang = useBangKpiAudit(thang, idNhanVien);
  const thangHienThi = thang ? `${thang.slice(5, 7)}/${thang.slice(0, 4)}` : '';
  const tenNv = nvQ.ds.find((r) => r.idNhanVien === idNhanVien)?.hoTen ?? '';
  const isLoading = perm.isLoading || nvQ.isPending || bang.isLoading;
  const loi =
    !thang || (!perm.isLoading && !idNhanVien)
      ? t('kpiAudit.in.khongHopLe')
      : bang.isError
        ? t('kpiAudit.in.loiTai')
        : !isLoading && (!bang.ketQua || !bang.dauBang)
          ? t('kpiAudit.in.khongCoDuLieu')
          : null;

  return (
    <PhieuInPage
      title={`${t('kpiAudit.tieuDe')} ${thangHienThi}` + (tenNv ? ` - ${tenNv}` : '')}
      mauKey="kpi-audit-thang"
      macDinh={MAC_DINH}
      tenFile={`kpi_audit_${thang.replace('-', '_')}`}
      duongDanVe={`/quan-ly-nha-so-che/kpi-audit?tab=bang-kpi&nv=${encodeURIComponent(nvParam)}&thang=${encodeURIComponent(thang)}`}
      duongDanGoc={thang && nvParam ? kpiAuditPreviewUrl(thang, nvParam) : null}
      dauChim={bang.chot ? null : t('common.phieuIn.dauChim_nhap')}
      isLoading={isLoading}
      loi={loi}
      onRetry={bang.isError ? bang.refetch : undefined}
      taiThem={
        bang.ketQua
          ? [
              {
                key: 'xlsx',
                label: 'XLSX',
                icon: <FileSpreadsheet size={16} />,
                onClick: () => void exportKpiAuditToXLSX({ thang, tenNv, bang }),
              },
            ]
          : undefined
      }
    >
      {bang.ketQua && bang.dauBang && <NoiDungKpiAuditIn bang={bang} thang={thang} />}
    </PhieuInPage>
  );
};

export default KpiAuditPreviewPage;
