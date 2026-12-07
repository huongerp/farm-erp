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
import { bangThuongNgay, chuoiKhoangHeSo, tongBangNgay, type CaiDatThuongVuot, type DongThuongNgay, type DongThuongThang } from './core/thuong-vuot-thung';
import { laNgayYmdHopLe } from './core/tong-hop-ngay';
import { tongThuongThang } from './core/chot-thuong-thang';
import { duongDanInThuongThang } from './core/preview-url';
import { useBangThuongThang, useNhaSoCheTrongPhamVi } from './hooks/use-thuong-vuot';
import { chuoiDongQuyThang, exportThuongVuotNgayToXLSX, exportThuongVuotThangToXLSX } from './utils/export-thuong-vuot-thang';

const MAC_DINH = { kho: 'a4', huong: 'ngang', leMm: 10 } as const;
const MAC_DINH_NGAY = { kho: 'a4', huong: 'doc', leMm: 10 } as const;
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
const so = 'text-right tabular-nums whitespace-nowrap';

export const NoiDungBangThuong: React.FC<{
  ds: readonly DongThuongThang[];
  thangHienThi: string;
  tenNhaSoChe: string;
  caiDat: CaiDatThuongVuot;
  nhieuDonGia: boolean;
  ngayChot: string | null;
}> = ({ ds, thangHienThi, tenNhaSoChe, caiDat, nhieuDonGia, ngayChot }) => {
  const { t } = useTranslation();
  const tong = tongThuongThang(ds);
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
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
      <p className="m-0 mb-2 text-[0.85em] italic text-gray-600">{chuoiDongQuyThang(tong, caiDat.donGia, nhieuDonGia)}</p>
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
            <td className={td} />
            <td className={td} />
            <td className={cn(td, so)}>{formatNumberVN(Math.round(tong.truocKi))}</td>
            <td className={td} />
            <td className={cn(td, so)}>{formatNumberVN(tong.tien)}</td>
            <td className={cn(td, so)}>{formatNumberVN(tong.tongThuNhap)}</td>
            <td className={td} />
          </tr>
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
const NoiDungBangNgay: React.FC<{ ds: readonly DongThuongNgay[]; ngay: string; tenNhaSoChe: string; caiDat: CaiDatThuongVuot }> = ({
  ds,
  ngay,
  tenNhaSoChe,
  caiDat,
}) => {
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
      <p className="m-0 mb-2 text-[0.85em] italic text-gray-600">
        {t('baoCaoNhanCong.vuot.dongQuyNgay', {
          thung: formatNumberVN(tong.thung, { maxFractionDigits: 2 }),
          donGia: formatNumberVN(caiDat.donGia),
          tien: formatNumberVN(tong.thuong),
        })}
      </p>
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
                    ? exportThuongVuotNgayToXLSX({ ds: dsNgay, ngay, tenNhaSoChe, caiDat: bang.caiDatNgay(ngay) })
                    : exportThuongVuotThangToXLSX({ ds: bang.ds, thang, tenNhaSoChe, caiDat: bang.caiDat, nhieuDonGia: bang.nhieuDonGia })),
              },
            ]
          : undefined
      }
    >
      {ngay
        ? dsNgay.length > 0 && <NoiDungBangNgay ds={dsNgay} ngay={ngay} tenNhaSoChe={tenNhaSoChe} caiDat={bang.caiDatNgay(ngay)} />
        : bang.ds.length > 0 && (
            <NoiDungBangThuong ds={bang.ds} thangHienThi={thangHienThi} tenNhaSoChe={tenNhaSoChe} caiDat={bang.caiDat} nhieuDonGia={bang.nhieuDonGia} ngayChot={bang.chot?.tgChot ?? null} />
          )}
    </PhieuInPage>
  );
};

export default ThuongVuotThangPreviewPage;
