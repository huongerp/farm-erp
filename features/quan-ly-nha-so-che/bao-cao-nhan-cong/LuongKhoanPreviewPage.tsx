/** Trang in bảng lương khoán theo ngày hoặc theo người, cho một ngày hoặc cả tháng. */
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PhieuInPage from '../../../components/shared/phieu-in/PhieuInPage';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../components/shared/phieu-in/PhieuInParts';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../lib/utils';
import type { CotPhamCapKhoan, KhoanNgay, KhoanThang } from './core/luong-khoan';
import { duongDanInLuongKhoan } from './core/preview-url';
import { laNgayYmdHopLe } from './core/tong-hop-ngay';
import { useBangLuongKhoan } from './hooks/use-luong-khoan';
import { useNhaSoCheTrongPhamVi } from './hooks/use-thuong-vuot';

const MAC_DINH = { kho: 'a4', huong: 'ngang', leMm: 10 } as const;
const so = 'text-right tabular-nums whitespace-nowrap';
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
const tien = (v: number) => formatNumberVN(Math.round(v));
const ngayNgan = (ymd: string) => formatYmdToDisplay(ymd).slice(0, 5);
const chuoiChenhLech = (v: number) => (v > 0 ? `+${formatNumberVN(v)}` : v < 0 ? `−${formatNumberVN(-v)}` : '0');

type CheDo = 'ngay' | 'nguoi';

const NoiDungBangLuongKhoan: React.FC<{
  kq: KhoanThang;
  cheDo: CheDo;
  tieuDe: string;
  ghiChu: string[];
  xemNgay: boolean;
}> = ({ kq, cheDo, tieuDe, ghiChu, xemNgay }) => {
  const { t } = useTranslation();
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
  const tieuDeCot = (c: CotPhamCapKhoan) =>
    c.donGia == null ? c.ten : t('baoCaoNhanCong.khoan.colPhamCapGia', { ten: c.ten, gia: formatNumberVN(c.donGia) });
  const tenChuyen = (ds: readonly string[]) => ds.map((l) => t(`baoCaoNhanCong.chuyen.${l}`)).join(' · ');
  const oPhamCap = (k: KhoanNgay, c: CotPhamCapKhoan) => {
    const d = k.tienTheoPhamCap.dong.find((x) => x.khoa === c.khoa);
    return <td className={cn(td, so)}>{d?.donGia == null ? (d ? '—' : '') : tien(d.tien)}</td>;
  };

  return (
    <KhungPhieu
      title={tieuDe}
      subtitle={t(cheDo === 'nguoi' ? 'baoCaoNhanCong.khoan.inTheoNguoi' : 'baoCaoNhanCong.khoan.inTheoNgay')}
    >
      {ghiChu.map((noiDung) => (
        <p key={noiDung} className="m-0 mb-1 text-[0.85em] italic text-gray-600">
          {noiDung}
        </p>
      ))}
      {cheDo === 'nguoi' ? (
        <table className="w-full border-collapse text-[0.9em]">
          <thead>
            <tr>
              <th className={cn(th, 'w-8 text-center')}>{t('baoCaoNhanCong.khoan.colStt')}</th>
              <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.khoan.colHoTen')}</th>
              <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.khoan.colChuyen')}</th>
              {!xemNgay && <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colSoNgay')}</th>}
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colGio')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colTienKhoan')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colXepLoai')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colThuongXepLoai')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colLuongGio')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colChenhLech')}</th>
            </tr>
          </thead>
          <tbody>
            {kq.nguoi.map((d, i) => (
              <tr key={d.khoa}>
                <td className={cn(td, 'text-center')}>{i + 1}</td>
                <td className={td}>
                  <span className="font-medium">{d.ho_ten}</span>
                  {d.vi_tri && <span className="block text-[0.85em] text-gray-600">{d.vi_tri}</span>}
                  {!d.duocChiaKhoan && (
                    <span className="block text-[0.85em] text-amber-700">{t('baoCaoNhanCong.khoan.xepLoai.khongChiaKhoan')}</span>
                  )}
                </td>
                <td className={td}>{tenChuyen(d.chuyen)}</td>
                {!xemNgay && <td className={cn(td, so)}>{d.soNgay}</td>}
                <td className={cn(td, so)}>{fmt2(d.gio)}</td>
                <td className={cn(td, so)}>{formatNumberVN(d.tienKhoan)}</td>
                <td className={cn(td, so)}>{d.xepLoai ?? '—'}</td>
                <td className={cn(td, so)}>{d.thuongXepLoai > 0 ? formatNumberVN(d.thuongXepLoai) : '—'}</td>
                <td className={cn(td, so)}>{formatNumberVN(d.luongGio)}</td>
                <td className={cn(td, so, 'font-semibold')}>{chuoiChenhLech(d.chenhLech)}</td>
              </tr>
            ))}
            <tr className="font-bold bg-gray-50">
              {!xemNgay && <td className={td} />}
              <td className={td} colSpan={2}>
                {t('baoCaoNhanCong.khoan.tongNguoi', { n: kq.nguoi.length })}
              </td>
              <td className={td} />
              <td className={cn(td, so)}>{fmt2(kq.tong.tongGio)}</td>
              <td className={cn(td, so)}>{formatNumberVN(kq.tong.tienKhoan)}</td>
              <td className={td} />
              <td className={cn(td, so)}>{formatNumberVN(kq.tong.thuongXepLoai)}</td>
              <td className={cn(td, so)}>{formatNumberVN(kq.tong.luongGio)}</td>
              <td className={cn(td, so)}>{chuoiChenhLech(kq.tong.chenhLech)}</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <table className="w-full border-collapse text-[0.9em]">
          <thead>
            <tr>
              <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.khoan.colNgay')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colSlSoChe')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colSlNhanSu')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colTongGio')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colGioCho')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colGioThanhToan')}</th>
              {kq.cotPhamCap.map((c) => (
                <th key={c.khoa} className={cn(th, so)}>{tieuDeCot(c)}</th>
              ))}
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colTong')}</th>
              <th className={cn(th, so)}>{t('baoCaoNhanCong.khoan.colTb')}</th>
            </tr>
          </thead>
          <tbody>
            {kq.ngay.map((k) => (
              <tr key={k.ngay}>
                <td className={td}>{formatYmdToDisplay(k.ngay)}{!k.coBcsc && ` — ${t('baoCaoNhanCong.khoan.chuaCoBcsc')}`}</td>
                <td className={cn(td, so)}>{k.slSoChe == null ? '—' : fmt2(k.slSoChe)}</td>
                <td className={cn(td, so)}>{k.slNhanSu}</td>
                <td className={cn(td, so)}>{fmt2(k.tongGio)}</td>
                <td className={cn(td, so)}>{k.gioCho > 0 ? fmt2(k.gioCho) : '—'}</td>
                <td className={cn(td, so)}>{fmt2(k.gioThanhToan)}</td>
                {kq.cotPhamCap.map((c) => <React.Fragment key={c.khoa}>{oPhamCap(k, c)}</React.Fragment>)}
                <td className={cn(td, so, 'font-semibold')}>{tien(k.tongTien)}</td>
                <td className={cn(td, so)}>{k.donGiaGio == null ? '—' : formatNumberVN(k.donGiaGio)}</td>
              </tr>
            ))}
            {!xemNgay && (
              <tr className="font-bold bg-gray-50">
                <td className={td}>{t('baoCaoNhanCong.khoan.tongThang')}</td>
                <td className={cn(td, so)}>{fmt2(kq.tong.slSoChe)}</td>
                <td className={cn(td, so)}>{kq.tong.nguoiNgay}</td>
                <td className={cn(td, so)}>{fmt2(kq.tong.tongGio)}</td>
                <td className={cn(td, so)}>{kq.tong.gioCho > 0 ? fmt2(kq.tong.gioCho) : '—'}</td>
                <td className={cn(td, so)}>{fmt2(kq.tong.gioThanhToan)}</td>
                {kq.cotPhamCap.map((c) => (
                  <td key={c.khoa} className={cn(td, so)}>{tien(kq.tong.tienTheoPhamCap[c.khoa] ?? 0)}</td>
                ))}
                <td className={cn(td, so)}>{formatNumberVN(kq.tong.tongTien)}</td>
                <td className={cn(td, so)}>{kq.tong.donGiaGio == null ? '—' : formatNumberVN(kq.tong.donGiaGio)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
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

const LuongKhoanPreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const thangParam = searchParams.get('thang') ?? '';
  const thang = /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : '';
  const ngayParam = searchParams.get('ngay');
  const ngay = thang && laNgayYmdHopLe(ngayParam) && ngayParam.startsWith(thang) ? ngayParam : null;
  const cheDo: CheDo = searchParams.get('kxem') === 'nguoi' ? 'nguoi' : 'ngay';
  const { options, scope, isLoading: dangTaiNha } = useNhaSoCheTrongPhamVi();
  const cnParam = searchParams.get('cn') ?? '';
  const nha = options.find((o) => o.value === cnParam);
  const idChiNhanh = nha ? cnParam : '';
  const bang = useBangLuongKhoan(idChiNhanh, thang, scope, ngay ?? undefined);
  const { kq, lichDonGia } = bang;
  const isLoading = dangTaiNha || bang.isLoading;
  const thangHienThi = thang ? `${thang.slice(5, 7)}/${thang.slice(0, 4)}` : '';
  const ngayHienThi = ngay ? formatYmdToDisplay(ngay) : '';
  const tieuDe = ngay
    ? t('baoCaoNhanCong.khoan.inTieuDeNgay', { ngay: ngayHienThi, nhaSoChe: nha?.label ?? '' })
    : t('baoCaoNhanCong.khoan.inTieuDe', { thang: thangHienThi, nhaSoChe: nha?.label ?? '' });
  const ngayChuaCoMoc = kq.ngay.filter((k) => k.coBcsc && !k.coDonGia && k.tienTheoPhamCap.dong.length > 0).map((k) => k.ngay);
  const thieuGia = [...new Set(kq.ngay.filter((k) => k.coDonGia).flatMap((k) => k.thieuGia))];
  const ngayChuaBcsc = kq.ngay.filter((k) => k.coPhieu && !k.coBcsc).map((k) => k.ngay);
  const dsNgayNgan = (ds: string[]) => ds.map(ngayNgan).join(', ');
  const ghiChu = [
    t('baoCaoNhanCong.khoan.ghiChuSoSanh'),
    t(cheDo === 'nguoi' ? 'baoCaoNhanCong.khoan.ghiChuTheoNguoi' : 'baoCaoNhanCong.khoan.ghiChuTheoNgay'),
    ...(bang.tuyChon.thuongXepLoai
      ? [
          t('baoCaoNhanCong.khoan.inThuongXepLoai', {
            mucA: formatNumberVN(bang.tuyChon.mucA),
            mucB: formatNumberVN(bang.tuyChon.mucB),
          }),
        ]
      : []),
    ...(lichDonGia.length === 0 ? [t('baoCaoNhanCong.khoan.canhBaoChuaCoMoc')] : []),
    ...(ngayChuaCoMoc.length > 0 ? [t('baoCaoNhanCong.khoan.canhBaoNgayChuaCoMoc', { ngay: dsNgayNgan(ngayChuaCoMoc) })] : []),
    ...(thieuGia.length > 0 ? [t('baoCaoNhanCong.khoan.canhBaoThieuGia', { ten: thieuGia.join(', ') })] : []),
    ...(ngayChuaBcsc.length > 0 ? [t('baoCaoNhanCong.khoan.canhBaoChuaBcsc', { ngay: dsNgayNgan(ngayChuaBcsc) })] : []),
  ];
  const coDuLieu = kq.ngay.length > 0 && (cheDo === 'ngay' || kq.nguoi.length > 0);
  const loi = !thang || (!dangTaiNha && !nha)
    ? t('baoCaoNhanCong.khoan.inKhongHopLe')
    : bang.isError
      ? t('baoCaoNhanCong.preview.loadError')
      : !isLoading && !coDuLieu
        ? t(kq.ngay.length === 0
          ? (ngay ? 'baoCaoNhanCong.khoan.ngayTrong' : 'baoCaoNhanCong.khoan.thangTrong')
          : (ngay ? 'baoCaoNhanCong.khoan.ngayChuaCoNguoi' : 'baoCaoNhanCong.khoan.chuaCoNguoi'))
        : null;

  return (
    <PhieuInPage
      title={tieuDe}
      mauKey="bao-cao-nhan-cong-luong-khoan"
      macDinh={MAC_DINH}
      tenFile={`luong_khoan_${(ngay ?? thang).replaceAll('-', '_')}`}
      duongDanVe={`/quan-ly-nha-so-che/bao-cao-nhan-cong?tab=luong-khoan&cn=${encodeURIComponent(cnParam)}&thang=${encodeURIComponent(thang)}${cheDo === 'nguoi' ? '&kxem=nguoi' : ''}${ngay ? `&kngay=${encodeURIComponent(ngay)}` : ''}`}
      duongDanGoc={thang && cnParam && nha ? duongDanInLuongKhoan(cnParam, thang, cheDo, ngay ?? undefined) : null}
      isLoading={isLoading}
      loi={loi}
      onRetry={bang.isError ? bang.refetch : undefined}
    >
      {coDuLieu && <NoiDungBangLuongKhoan kq={kq} cheDo={cheDo} tieuDe={tieuDe} ghiChu={ghiChu} xemNgay={ngay != null} />}
    </PhieuInPage>
  );
};

export default LuongKhoanPreviewPage;
