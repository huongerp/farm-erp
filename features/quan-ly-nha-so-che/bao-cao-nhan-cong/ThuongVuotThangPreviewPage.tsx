/**
 * Trang in «Bảng thưởng vượt thùng tháng». Route: /quan-ly-nha-so-che/bao-cao-nhan-cong/thuong-vuot-thang/in?cn=<id>&thang=yyyy-mm
 * Thêm `&ngay=yyyy-mm-dd` → in bảng lương + thưởng của một ngày (đưa công nhân xem, không có hàng ký).
 * Tháng đã chốt in từ ảnh chụp (bản chính thức); chưa chốt in số tính sống, dấu chìm «Bản nháp».
 * Khổ A4 dọc, có cột «Ký nhận» và hàng ký Người lập · Quản lý nhà sơ chế · Kế toán · Giám đốc.
 */
import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet } from 'lucide-react';
import PhieuInPage from '../../../components/shared/phieu-in/PhieuInPage';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../components/shared/phieu-in/PhieuInParts';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../lib/utils';
import {
  bangThuongNgay,
  cacNgayCoDuLieu,
  chuoiKhoangHeSo,
  tongBangNgay,
  type CaiDatThuongVuot,
  type DongLuongQlNt,
  type DongThuongNgay,
  type DongThuongThang,
} from './core/thuong-vuot-thung';
import { laNgayYmdHopLe } from './core/tong-hop-ngay';
import { tongThuongThang } from './core/chot-thuong-thang';
import { duongDanInThuongThang } from './core/preview-url';
import { useBangThuongThang, useNhaSoCheTrongPhamVi } from './hooks/use-thuong-vuot';
import {
  chuoiDongQuyNgay,
  chuoiDongQuyThang,
  chuoiViTriQlNt,
  exportThuongVuotNgayToXLSX,
  exportThuongVuotThangToXLSX,
  tinhQuyGoc,
  tongLuongQlNt,
  type QuyGoc,
} from './utils/export-thuong-vuot-thang';

const MAC_DINH = { kho: 'a4', huong: 'ngang', leMm: 10 } as const;
const MAC_DINH_NGAY = { kho: 'a4', huong: 'doc', leMm: 10 } as const;
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
/** Số thùng quy đổi: 1 chữ số thập phân (khớp tab). */
const fmt1 = (v: number) => formatNumberVN(v, { maxFractionDigits: 1 });
const so = 'text-right tabular-nums whitespace-nowrap';

export const NoiDungBangThuong: React.FC<{
  ds: readonly DongThuongThang[];
  thangHienThi: string;
  tenNhaSoChe: string;
  caiDat: CaiDatThuongVuot;
  nhieuDonGia: boolean;
  ngayChot: string | null;
  /** Tháng có ngày «nhân thẳng» → cột «Số thùng», dòng quỹ ghi quỹ gốc + tổng chi. */
  nhanThang?: boolean;
  quyGoc?: QuyGoc | null;
  /** Khối «Quản lý · Nhóm trưởng» (chỉ lương theo giờ) dưới dòng tổng công nhân. */
  dsQlNt?: readonly DongLuongQlNt[];
}> = ({ ds, thangHienThi, tenNhaSoChe, caiDat, nhieuDonGia, ngayChot, nhanThang = false, quyGoc = null, dsQlNt = [] }) => {
  const { t } = useTranslation();
  const tong = tongThuongThang(ds);
  const tongQl = tongLuongQlNt(dsQlNt);
  /** STT … Tổng + Ký nhận. */
  const soCot = nhanThang ? 15 : 14;
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
  const gach = cn(td, so, 'text-gray-500');
  return (
    <KhungPhieu
      title={t('baoCaoNhanCong.vuot.inTieuDe', { thang: thangHienThi })}
      subtitle={tenNhaSoChe}
      ngay={ngayChot ? formatYmdToDisplay(ngayChot.slice(0, 10)) : undefined}
    >
      <p className="m-0 mb-2 text-[0.85em] italic text-gray-600">
        {t('baoCaoNhanCong.vuot.inGhiChu', {
          nguongPct: formatNumberVN(caiDat.nguongPct, { maxFractionDigits: 2 }),
          donGia: formatNumberVN(caiDat.donGia),
          donGiaGioCong: formatNumberVN(caiDat.donGiaGioCong),
          donGiaGioTc: formatNumberVN(caiDat.donGiaGioTc),
        })}
      </p>
      <p className="m-0 mb-2 text-[0.85em] italic text-gray-600">{chuoiDongQuyThang(tong, caiDat.donGia, nhieuDonGia, nhanThang, quyGoc)}</p>
      <table className="w-full border-collapse text-[0.9em]">
        <thead>
          <tr>
            <th className={cn(th, 'w-8 text-center')}>{t('baoCaoNhanCong.vuot.colStt')}</th>
            <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.nsNhom.colHoTen')}</th>
            <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.vuot.colViTri')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colLuong')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colTienTc')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colSoNgay')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colGioTinh')}</th>
            {nhanThang && <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colSoThung')}</th>}
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colHsChuyen')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colHsNhom')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colTruocKi')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colKi')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colThuong')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colTongThuNhap')}</th>
            <th className={cn(th, 'w-[18mm] text-center')}>{t('baoCaoNhanCong.vuot.colKyNhan')}</th>
          </tr>
        </thead>
        <tbody>
          {ds.map((d, i) => (
            <tr key={d.khoa}>
              <td className={cn(td, 'text-center')}>{i + 1}</td>
              <td className={cn(td, 'whitespace-nowrap')}>{d.ho_ten}</td>
              <td className={td}>{d.vi_tri ?? ''}</td>
              <td className={cn(td, so)}>{formatNumberVN(d.luong)}</td>
              <td className={cn(td, so)}>{formatNumberVN(d.tienTc)}</td>
              <td className={cn(td, so)}>{d.soNgay}</td>
              <td className={cn(td, so)}>{fmt2(d.gioCong)}</td>
              {nhanThang && <td className={cn(td, so)}>{fmt1(d.thungVuotQuyDoi)}</td>}
              <td className={cn(td, so)}>{chuoiKhoangHeSo(d.ngay, 'heSoChuyen', fmt2)}</td>
              <td className={cn(td, so)}>{chuoiKhoangHeSo(d.ngay, 'heSoNhom', fmt2)}</td>
              <td className={cn(td, so)}>{formatNumberVN(Math.round(d.tienTruocKi))}</td>
              <td className={cn(td, so)}>{fmt2(d.ki)}</td>
              <td className={cn(td, so)}>{formatNumberVN(d.tien)}</td>
              <td className={cn(td, so, 'font-semibold')}>{formatNumberVN(d.tongThuNhap)}</td>
              <td className={td} />
            </tr>
          ))}
          <tr className="font-bold bg-gray-50">
            <td className={td} />
            <td className={td} colSpan={2}>
              {t('baoCaoNhanCong.vuot.tongCongNhan', { n: ds.length })}
            </td>
            <td className={cn(td, so)}>{formatNumberVN(tong.luong)}</td>
            <td className={cn(td, so)}>{formatNumberVN(tong.tienTc)}</td>
            <td className={td} />
            <td className={cn(td, so)}>{fmt2(tong.gio)}</td>
            {nhanThang && <td className={cn(td, so)}>{fmt1(tong.thung)}</td>}
            <td className={td} />
            <td className={td} />
            <td className={cn(td, so)}>{formatNumberVN(Math.round(tong.truocKi))}</td>
            <td className={td} />
            <td className={cn(td, so)}>{formatNumberVN(tong.tien)}</td>
            <td className={cn(td, so)}>{formatNumberVN(tong.tongThuNhap)}</td>
            <td className={td} />
          </tr>
          {dsQlNt.length > 0 && (
            <>
              <tr>
                <td className={cn(td, 'pt-3 font-bold')} colSpan={soCot}>
                  {t('baoCaoNhanCong.vuot.khoiQlNt')}
                </td>
              </tr>
              {dsQlNt.map((d, i) => (
                <tr key={d.khoa}>
                  <td className={cn(td, 'text-center')}>{i + 1}</td>
                  <td className={cn(td, 'whitespace-nowrap')}>{d.ho_ten}</td>
                  <td className={td}>{chuoiViTriQlNt(d)}</td>
                  <td className={cn(td, so)}>{formatNumberVN(d.luong)}</td>
                  <td className={cn(td, so)}>{formatNumberVN(d.tienTc)}</td>
                  <td className={cn(td, so)}>{d.soNgay}</td>
                  <td className={cn(td, so)}>{fmt2(d.gioLam + d.gioTc)}</td>
                  {nhanThang && <td className={gach}>—</td>}
                  <td className={gach}>—</td>
                  <td className={gach}>—</td>
                  <td className={gach}>—</td>
                  <td className={gach}>—</td>
                  <td className={gach}>—</td>
                  <td className={cn(td, so, 'font-semibold')}>{formatNumberVN(d.tong)}</td>
                  <td className={td} />
                </tr>
              ))}
              <tr className="font-bold bg-gray-50">
                <td className={td} />
                <td className={td} colSpan={2}>
                  {t('baoCaoNhanCong.vuot.congQlNt')}
                </td>
                <td className={cn(td, so)}>{formatNumberVN(tongQl.luong)}</td>
                <td className={cn(td, so)}>{formatNumberVN(tongQl.tienTc)}</td>
                <td className={td} colSpan={soCot - 7} />
                <td className={cn(td, so)}>{formatNumberVN(tongQl.tong)}</td>
                <td className={td} />
              </tr>
              <tr className="font-bold bg-gray-100">
                <td className={td} />
                <td className={td} colSpan={2}>
                  {t('baoCaoNhanCong.vuot.tongCongTatCa')}
                </td>
                <td className={cn(td, so)}>{formatNumberVN(tong.luong + tongQl.luong)}</td>
                <td className={cn(td, so)}>{formatNumberVN(tong.tienTc + tongQl.tienTc)}</td>
                <td className={td} colSpan={soCot - 7} />
                <td className={cn(td, so)}>{formatNumberVN(tong.tongThuNhap + tongQl.tong)}</td>
                <td className={td} />
              </tr>
            </>
          )}
        </tbody>
      </table>
      <HangKyTen
        className="mt-5"
        labels={[
          t('baoCaoNhanCong.vuot.kyNguoiLap'),
          t('baoCaoNhanCong.vuot.kyQuanLy'),
          t('baoCaoNhanCong.vuot.kyKeToan'),
          t('baoCaoNhanCong.vuot.kyGiamDoc'),
        ]}
      />
    </KhungPhieu>
  );
};

/** Bảng một ngày: đưa công nhân xem lương + tiền TC + thưởng vượt (trước Ki) của ngày đó. */
const NoiDungBangNgay: React.FC<{
  ds: readonly DongThuongNgay[];
  ngay: string;
  tenNhaSoChe: string;
  caiDat: CaiDatThuongVuot;
  quyGoc?: QuyGoc | null;
}> = ({ ds, ngay, tenNhaSoChe, caiDat, quyGoc = null }) => {
  const nhanThang = caiDat.cachTinh === 'nhan_thang';
  const { t } = useTranslation();
  const tong = tongBangNgay(ds);
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
  return (
    <KhungPhieu title={t('baoCaoNhanCong.vuot.inTieuDeNgay', { ngay: formatYmdToDisplay(ngay) })} subtitle={tenNhaSoChe}>
      <p className="m-0 mb-2 text-[0.85em] italic text-gray-600">
        {t('baoCaoNhanCong.vuot.ghiChuNgay', {
          donGiaGioCong: formatNumberVN(caiDat.donGiaGioCong),
          donGiaGioTc: formatNumberVN(caiDat.donGiaGioTc),
        })}
      </p>
      <p className="m-0 mb-2 text-[0.85em] italic text-gray-600">{chuoiDongQuyNgay(tong, caiDat.donGia, nhanThang, quyGoc)}</p>
      <table className="w-full border-collapse text-[0.9em]">
        <thead>
          <tr>
            <th className={cn(th, 'w-8 text-center')}>{t('baoCaoNhanCong.vuot.colStt')}</th>
            <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.nsNhom.colHoTen')}</th>
            <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.vuot.colViTri')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colGioCong')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colGioTc')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colLuong')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colTienTc')}</th>
            {nhanThang && <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colSoThung')}</th>}
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colThuongNgay')}</th>
            <th className={cn(th, 'text-right')}>{t('baoCaoNhanCong.vuot.colTongThuNhap')}</th>
          </tr>
        </thead>
        <tbody>
          {ds.map((d, i) => (
            <tr key={d.khoa}>
              <td className={cn(td, 'text-center')}>{i + 1}</td>
              <td className={cn(td, 'whitespace-nowrap')}>{d.ho_ten}</td>
              <td className={td}>{d.vi_tri ?? ''}</td>
              <td className={cn(td, so)}>{fmt2(d.gioLam)}</td>
              <td className={cn(td, so)}>{fmt2(d.gioTc)}</td>
              <td className={cn(td, so)}>{formatNumberVN(d.luong)}</td>
              <td className={cn(td, so)}>{formatNumberVN(d.tienTc)}</td>
              {nhanThang && <td className={cn(td, so)}>{fmt1(d.thungVuotQuyDoi)}</td>}
              <td className={cn(td, so)}>{formatNumberVN(d.thuong)}</td>
              <td className={cn(td, so, 'font-semibold')}>{formatNumberVN(d.tong)}</td>
            </tr>
          ))}
          <tr className="font-bold bg-gray-50">
            <td className={td} />
            <td className={td} colSpan={2}>
              {t('baoCaoNhanCong.vuot.tongCongNhan', { n: ds.length })}
            </td>
            <td className={cn(td, so)}>{fmt2(tong.gioLam)}</td>
            <td className={cn(td, so)}>{fmt2(tong.gioTc)}</td>
            <td className={cn(td, so)}>{formatNumberVN(tong.luong)}</td>
            <td className={cn(td, so)}>{formatNumberVN(tong.tienTc)}</td>
            {nhanThang && <td className={cn(td, so)}>{fmt1(tong.thung)}</td>}
            <td className={cn(td, so)}>{formatNumberVN(tong.thuong)}</td>
            <td className={cn(td, so)}>{formatNumberVN(tong.tong)}</td>
          </tr>
        </tbody>
      </table>
    </KhungPhieu>
  );
};

const ThuongVuotThangPreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const thangParam = searchParams.get('thang') ?? '';
  const ngayParam = searchParams.get('ngay');
  const ngay = laNgayYmdHopLe(ngayParam) ? ngayParam : null;
  const thang = ngay ? ngay.slice(0, 7) : /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : '';
  const { options, scope, isLoading: dangTaiNha } = useNhaSoCheTrongPhamVi();
  const cnParam = searchParams.get('cn') ?? '';
  const nha = options.find((o) => o.value === cnParam);
  const idChiNhanh = nha ? cnParam : '';
  const bang = useBangThuongThang(idChiNhanh, thang, scope);
  const thangHienThi = thang ? `${thang.slice(5, 7)}/${thang.slice(0, 4)}` : '';
  const tenNhaSoChe = nha?.label ?? '';
  const dsNgay = useMemo(() => (ngay ? bangThuongNgay(bang.ds, ngay) : []), [bang.ds, ngay]);
  const coDuLieu = ngay ? dsNgay.length > 0 : bang.ds.length > 0;
  const caiDatIn = ngay ? bang.caiDatNgay(ngay) : bang.caiDat;
  const nhanThang = ngay ? caiDatIn.cachTinh === 'nhan_thang' : bang.nhanThang;
  /** Quỹ gốc (trước hệ số) cho dòng quỹ khi nhân thẳng; tháng đã chốt không có KPI → null. */
  const quyGoc = useMemo(
    () => (nhanThang ? tinhQuyGoc(ngay ? [ngay] : cacNgayCoDuLieu(bang.ds), bang.kpiTheoNgay, bang.caiDatNgay) : null),
    [nhanThang, ngay, bang.ds, bang.kpiTheoNgay, bang.caiDatNgay]
  );

  const isLoading = dangTaiNha || bang.isLoading;
  const loi = !thang || (!dangTaiNha && !nha)
    ? t('baoCaoNhanCong.vuot.inKhongHopLe')
    : bang.isError
      ? t('baoCaoNhanCong.preview.loadError')
      : !isLoading && !coDuLieu
        ? t(ngay ? 'baoCaoNhanCong.vuot.ngayTrong' : 'baoCaoNhanCong.vuot.thangTrong')
        : null;
  const tieuDe = ngay ? t('baoCaoNhanCong.vuot.inTieuDeNgay', { ngay: formatYmdToDisplay(ngay) }) : t('baoCaoNhanCong.vuot.inTieuDe', { thang: thangHienThi });
  const thamSoVe = ngay ? `&xem=ngay&ngay=${encodeURIComponent(ngay)}` : `&thang=${encodeURIComponent(thang)}`;

  return (
    <PhieuInPage
      title={tieuDe + (tenNhaSoChe ? ` - ${tenNhaSoChe}` : '')}
      mauKey={ngay ? 'bao-cao-nhan-cong-thuong-vuot-ngay' : 'bao-cao-nhan-cong-thuong-vuot-thang'}
      macDinh={ngay ? MAC_DINH_NGAY : MAC_DINH}
      tenFile={ngay ? `luong_thuong_${ngay.replace(/-/g, '_')}` : `thuong_vuot_${thang.replace('-', '_')}`}
      duongDanVe={`/quan-ly-nha-so-che/bao-cao-nhan-cong?tab=thuong-vuot&cn=${encodeURIComponent(cnParam)}${thamSoVe}`}
      duongDanGoc={thang && cnParam ? duongDanInThuongThang(cnParam, thang, ngay ?? undefined) : null}
      dauChim={bang.chot ? null : t('common.phieuIn.dauChim_nhap')}
      isLoading={isLoading}
      loi={loi}
      onRetry={bang.isError ? bang.refetch : undefined}
      taiThem={
        coDuLieu
          ? [
              {
                key: 'xlsx',
                label: 'XLSX',
                icon: <FileSpreadsheet size={16} />,
                onClick: () =>
                  void (ngay
                    ? exportThuongVuotNgayToXLSX({ ds: dsNgay, ngay, tenNhaSoChe, caiDat: caiDatIn, nhanThang, quyGoc })
                    : exportThuongVuotThangToXLSX({
                        ds: bang.ds,
                        thang,
                        tenNhaSoChe,
                        caiDat: bang.caiDat,
                        nhieuDonGia: bang.nhieuDonGia,
                        nhanThang,
                        quyGoc,
                        dsQlNt: bang.dsQlNt,
                      })),
              },
            ]
          : undefined
      }
    >
      {ngay
        ? dsNgay.length > 0 && <NoiDungBangNgay ds={dsNgay} ngay={ngay} tenNhaSoChe={tenNhaSoChe} caiDat={caiDatIn} quyGoc={quyGoc} />
        : bang.ds.length > 0 && (
            <NoiDungBangThuong
              ds={bang.ds}
              thangHienThi={thangHienThi}
              tenNhaSoChe={tenNhaSoChe}
              caiDat={bang.caiDat}
              nhieuDonGia={bang.nhieuDonGia}
              ngayChot={bang.chot?.tgChot ?? null}
              nhanThang={nhanThang}
              quyGoc={quyGoc}
              dsQlNt={bang.dsQlNt}
            />
          )}
    </PhieuInPage>
  );
};

export default ThuongVuotThangPreviewPage;
