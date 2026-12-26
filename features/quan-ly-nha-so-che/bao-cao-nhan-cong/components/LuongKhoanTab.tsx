import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Award, Calendar, Info, Printer } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { cn, formatNumberVN, formatYmdToDisplay, nowTz } from '../../../../lib/utils';
import type { CotPhamCapKhoan, KhoanNgay } from '../core/luong-khoan';
import { duongDanInLuongKhoan } from '../core/preview-url';
import { laNgayYmdHopLe } from '../core/tong-hop-ngay';
import { useNhaSoCheTrongPhamVi } from '../hooks/use-thuong-vuot';
import { useBangLuongKhoan } from '../hooks/use-luong-khoan';
import { useBaoCaoNhanCongPermissions } from '../hooks/use-bao-cao-nhan-cong-permissions';
import LuongKhoanTheoNguoiBang from './LuongKhoanTheoNguoiBang';
import XepLoaiKhoanDialog from './XepLoaiKhoanDialog';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const thangHienTai = () => nowTz().format('YYYY-MM');
const homNay = () => nowTz().format('YYYY-MM-DD');
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
const tien = (v: number) => formatNumberVN(Math.round(v));
const ngayNgan = (ymd: string) => formatYmdToDisplay(ymd).slice(0, 5);
const clsThieuGia = 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';

type CheDo = 'ngay' | 'nguoi';
/** Tham số URL riêng (không dùng `xem` của tab Thưởng vượt để đổi tab không kéo theo chế độ). */
const PARAM_XEM = 'kxem';
const PARAM_NGAY = 'kngay';

/**
 * Tab «Lương khoán»: tiền khoán theo kg thành phẩm (Σ kg phẩm cấp × đ/kg) của nhà sơ chế trong tháng, chia cho
 * người làm theo giờ × hệ số; so với lương + TC theo giờ. Chỉ để so sánh — không cộng vào lương / thưởng.
 */
const LuongKhoanTab: React.FC = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const thangParam = searchParams.get('thang');
  const cheDo: CheDo = searchParams.get(PARAM_XEM) === 'nguoi' ? 'nguoi' : 'ngay';
  const ngayParam = searchParams.get(PARAM_NGAY);
  const ngay = laNgayYmdHopLe(ngayParam) ? ngayParam : null;
  const xemNgay = ngay != null;
  const thang = ngay ? ngay.slice(0, 7) : thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const { options, scope, isLoading: dangTaiNha } = useNhaSoCheTrongPhamVi();
  const cnParam = searchParams.get('cn') ?? '';
  const idChiNhanh = options.some((o) => o.value === cnParam) ? cnParam : (options[0]?.value ?? '');

  const datParams = (doi: Record<string, string | null>) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(doi)) {
          if (v == null) p.delete(k);
          else p.set(k, v);
        }
        return p;
      },
      { replace: true }
    );
  const datParam = (k: string, v: string | null) => datParams({ [k]: v });

  const bang = useBangLuongKhoan(idChiNhanh, thang, scope, ngay ?? undefined);
  const { kq, lichDonGia } = bang;
  const isLoading = dangTaiNha || bang.isLoading;
  const { canUpdate, canAdmin } = useBaoCaoNhanCongPermissions();
  const coQuyenSua = canUpdate || canAdmin;
  const [moXepLoai, setMoXepLoai] = useState(false);
  const tenNha = options.find((o) => o.value === idChiNhanh)?.label ?? '';

  // Cảnh báo
  const ngayChuaCoMoc = kq.ngay.filter((k) => k.coBcsc && !k.coDonGia && k.tienTheoPhamCap.dong.length > 0).map((k) => k.ngay);
  const thieuGia = [...new Set(kq.ngay.filter((k) => k.coDonGia).flatMap((k) => k.thieuGia))];
  const ngayChuaBcsc = kq.ngay.filter((k) => k.coPhieu && !k.coBcsc).map((k) => k.ngay);
  const dsNgayNgan = (ds: string[]) => ds.map(ngayNgan).join(', ');
  /** Sang xem ngày: ưu tiên hôm nay trong tháng, còn lại ngày gần nhất có dữ liệu. */
  const moXemNgay = (ngayChon?: string) => {
    const homNayYmd = homNay();
    const macDinh = homNayYmd.startsWith(thang) ? homNayYmd : (kq.ngay.at(-1)?.ngay ?? `${thang}-01`);
    datParams({ [PARAM_NGAY]: ngayChon ?? macDinh });
  };

  const tieuDeCot = (c: CotPhamCapKhoan) =>
    c.donGia == null ? c.ten : t('baoCaoNhanCong.khoan.colPhamCapGia', { ten: c.ten, gia: formatNumberVN(c.donGia) });

  /** Ô tiền một phẩm cấp của một ngày; thiếu giá → tô vàng + tooltip. */
  const oPhamCap = (k: KhoanNgay, c: CotPhamCapKhoan) => {
    const d = k.tienTheoPhamCap.dong.find((x) => x.khoa === c.khoa);
    if (!d) return <td key={c.khoa} className={td} />;
    if (d.donGia == null) {
      return (
        <td key={c.khoa} className={cn(td, clsThieuGia)} title={t('baoCaoNhanCong.khoan.oThieuGia', { ten: d.ten, kg: fmt2(d.kg) })}>
          —
        </td>
      );
    }
    return (
      <td key={c.khoa} className={td} title={t('baoCaoNhanCong.khoan.oTienHint', { kg: fmt2(d.kg), gia: formatNumberVN(d.donGia) })}>
        {tien(d.tien)}
      </td>
    );
  };

  /** Diễn giải giờ thanh toán; nhà bật «Bỏ QL» thì nêu phần giờ QL đã bỏ để cộng trừ khớp. */
  const giaiThichGio = (k: { tongGio: number; tongGioTinhKhoan: number; gioCho: number }) => {
    const gioQl = k.tongGio - k.tongGioTinhKhoan;
    return gioQl > 0.001
      ? t('baoCaoNhanCong.khoan.gioThanhToanBoQlHint', { tong: fmt2(k.tongGio), ql: fmt2(gioQl), cho: fmt2(k.gioCho) })
      : t('baoCaoNhanCong.khoan.gioThanhToanHint', { tong: fmt2(k.tongGio), cho: fmt2(k.gioCho) });
  };

  const o = (nhan: string, giaTri: React.ReactNode, cls?: string) => (
    <div className={cn('rounded-lg bg-muted/40 px-2.5 py-1.5', cls)}>
      <div className="text-caption text-muted-foreground">{nhan}</div>
      <div className="text-sm font-medium tabular-nums">{giaTri}</div>
    </div>
  );

  const renderTheoNgay = () => {
    if (isMobile) {
      return (
        <div className={cn('flex flex-col gap-2.5 transition-opacity', bang.isFetching && 'opacity-60')}>
          {kq.ngay.map((k) => (
            <div key={k.ngay} className="bg-card rounded-xl border p-3.5">
              <div className="flex items-start justify-between gap-2">
                <button type="button" className="text-sm font-semibold text-primary underline-offset-2 hover:underline" onClick={() => datParams({ [PARAM_XEM]: 'nguoi', [PARAM_NGAY]: k.ngay })}>
                  {formatYmdToDisplay(k.ngay)}
                </button>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{tien(k.tongTien)}</span>
              </div>
              {!k.coBcsc && <p className={cn('m-0 mt-1.5 inline-block rounded-md px-2 py-0.5 text-caption', clsThieuGia)}>{t('baoCaoNhanCong.khoan.chuaCoBcsc')}</p>}
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {o(t('baoCaoNhanCong.khoan.colSlSoChe'), k.slSoChe == null ? '—' : fmt2(k.slSoChe))}
                {o(t('baoCaoNhanCong.khoan.colSlNhanSu'), String(k.slNhanSu))}
                {o(t('baoCaoNhanCong.khoan.colTongGio'), fmt2(k.tongGio))}
                {o(t('baoCaoNhanCong.khoan.colGioCho'), k.gioCho > 0 ? fmt2(k.gioCho) : '—')}
                {o(t('baoCaoNhanCong.khoan.colGioThanhToan'), fmt2(k.gioThanhToan))}
                {o(t('baoCaoNhanCong.khoan.colTb'), k.donGiaGio == null ? '—' : formatNumberVN(k.donGiaGio))}
              </div>
              {k.tienTheoPhamCap.dong.length > 0 && (
                <div className="mt-2 flex flex-col gap-1 border-t border-border/60 pt-2">
                  {k.tienTheoPhamCap.dong.map((d) => (
                    <div key={d.khoa} className={cn('flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 text-caption', d.donGia == null && clsThieuGia)}>
                      <span>
                        {d.donGia == null
                          ? t('baoCaoNhanCong.khoan.dongThieuGia', { ten: d.ten, kg: fmt2(d.kg) })
                          : t('baoCaoNhanCong.khoan.dongPhamCap', { ten: d.ten, kg: fmt2(d.kg), gia: formatNumberVN(d.donGia) })}
                      </span>
                      <span className="tabular-nums font-medium">{d.donGia == null ? '—' : tien(d.tien)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {!xemNgay && (
            <div className="rounded-xl border bg-muted/60 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{t('baoCaoNhanCong.khoan.tongThang')}</span>
                <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(kq.tong.tongTien)}</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {o(t('baoCaoNhanCong.khoan.colSlSoChe'), fmt2(kq.tong.slSoChe))}
                {o(t('baoCaoNhanCong.khoan.colNguoiNgay'), String(kq.tong.nguoiNgay))}
                {o(t('baoCaoNhanCong.khoan.colTongGio'), fmt2(kq.tong.tongGio))}
                {o(t('baoCaoNhanCong.khoan.colGioCho'), kq.tong.gioCho > 0 ? fmt2(kq.tong.gioCho) : '—')}
                {o(t('baoCaoNhanCong.khoan.colGioThanhToan'), fmt2(kq.tong.gioThanhToan))}
                {o(t('baoCaoNhanCong.khoan.colTb'), kq.tong.donGiaGio == null ? '—' : formatNumberVN(kq.tong.donGiaGio))}
              </div>
            </div>
          )}
        </div>
      );
    }
    return (
      <div className={cn('overflow-x-auto rounded-lg border border-border transition-opacity', bang.isFetching && 'opacity-60')}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className={cn(th, 'text-left sticky left-0 z-[1] bg-muted')}>{t('baoCaoNhanCong.khoan.colNgay')}</th>
              <th className={th}>{t('baoCaoNhanCong.khoan.colSlSoChe')}</th>
              <th className={th}>{t('baoCaoNhanCong.khoan.colSlNhanSu')}</th>
              <th className={th}>{t('baoCaoNhanCong.khoan.colTongGio')}</th>
              <th className={th} title={t('baoCaoNhanCong.khoan.colGioChoHint')}>
                {t('baoCaoNhanCong.khoan.colGioCho')}
              </th>
              <th className={th} title={t('baoCaoNhanCong.khoan.colGioThanhToanHint')}>
                {t('baoCaoNhanCong.khoan.colGioThanhToan')}
              </th>
              {kq.cotPhamCap.map((c) => (
                <th key={c.khoa} className={th} title={c.donGia == null ? t('baoCaoNhanCong.khoan.cotDoiGiaHint') : undefined}>
                  {tieuDeCot(c)}
                </th>
              ))}
              <th className={cn(th, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{t('baoCaoNhanCong.khoan.colTong')}</th>
              <th className={cn(th, 'font-semibold')} title={t('baoCaoNhanCong.khoan.colTbHint')}>
                {t('baoCaoNhanCong.khoan.colTb')}
              </th>
            </tr>
          </thead>
          <tbody>
            {kq.ngay.map((k) => (
              <tr key={k.ngay} className={cn('border-b border-border/60', !k.coBcsc && 'text-muted-foreground')}>
                <td className="px-3 py-2 sticky left-0 z-[1] bg-card whitespace-nowrap">
                  <button
                    type="button"
                    className="text-primary underline-offset-2 hover:underline"
                    title={t('baoCaoNhanCong.khoan.xemNgayNay')}
                    onClick={() => datParams({ [PARAM_XEM]: 'nguoi', [PARAM_NGAY]: k.ngay })}
                  >
                    {formatYmdToDisplay(k.ngay)}
                  </button>
                  {!k.coBcsc && <span className={cn('ml-2 rounded-md px-1.5 py-0.5 text-caption', clsThieuGia)}>{t('baoCaoNhanCong.khoan.chuaCoBcsc')}</span>}
                </td>
                <td className={td}>{k.slSoChe == null ? '—' : fmt2(k.slSoChe)}</td>
                <td className={td}>{k.slNhanSu}</td>
                <td className={td}>{fmt2(k.tongGio)}</td>
                <td className={td}>{k.gioCho > 0 ? fmt2(k.gioCho) : '—'}</td>
                <td className={td} title={giaiThichGio(k)}>
                  {fmt2(k.gioThanhToan)}
                </td>
                {kq.cotPhamCap.map((c) => oPhamCap(k, c))}
                <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{tien(k.tongTien)}</td>
                <td className={cn(td, 'font-semibold')}>{k.donGiaGio == null ? '—' : formatNumberVN(k.donGiaGio)}</td>
              </tr>
            ))}
          </tbody>
          {!xemNgay && (
            <tfoot>
              <tr className="bg-muted/60 font-semibold">
                <td className="px-3 py-2 sticky left-0 z-[1] bg-muted whitespace-nowrap">{t('baoCaoNhanCong.khoan.tongThang')}</td>
                <td className={td}>{fmt2(kq.tong.slSoChe)}</td>
                <td className={td} title={t('baoCaoNhanCong.khoan.colNguoiNgay')}>
                  {kq.tong.nguoiNgay}
                </td>
                <td className={td}>{fmt2(kq.tong.tongGio)}</td>
                <td className={td}>{kq.tong.gioCho > 0 ? fmt2(kq.tong.gioCho) : '—'}</td>
                <td className={td} title={giaiThichGio(kq.tong)}>
                  {fmt2(kq.tong.gioThanhToan)}
                </td>
                {kq.cotPhamCap.map((c) => (
                  <td key={c.khoa} className={td}>
                    {tien(kq.tong.tienTheoPhamCap[c.khoa] ?? 0)}
                  </td>
                ))}
                <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(kq.tong.tongTien)}</td>
                <td className={td} title={t('baoCaoNhanCong.khoan.tbThangHint')}>
                  {kq.tong.donGiaGio == null ? '—' : formatNumberVN(kq.tong.donGiaGio)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    );
  };

  const renderTheoNguoi = () => {
    if (kq.nguoi.length === 0) return <EmptyState title={t(xemNgay ? 'baoCaoNhanCong.khoan.ngayChuaCoNguoi' : 'baoCaoNhanCong.khoan.chuaCoNguoi')} />;
    return <LuongKhoanTheoNguoiBang kq={kq} isMobile={isMobile} isFetching={bang.isFetching} xemNgay={xemNgay} onChonNgay={moXemNgay} />;
  };

  const renderBody = () => {
    if (isLoading) return <LoadingSpinnerWithText text={t('baoCaoNhanCong.loading')} className="py-10" />;
    if (options.length === 0) return <EmptyState title={t('baoCaoNhanCong.khoan.chuaCoNhaSoChe')} />;
    if (bang.isError) return <ErrorState onRetry={bang.refetch} />;
    if (kq.ngay.length === 0) return <EmptyState title={t(xemNgay ? 'baoCaoNhanCong.khoan.ngayTrong' : 'baoCaoNhanCong.khoan.thangTrong')} />;
    return cheDo === 'nguoi' ? renderTheoNguoi() : renderTheoNgay();
  };

  const chip = (key: string, noiDung: string) => (
    <p key={key} className="m-0 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-caption text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
      <AlertTriangle size={13} className="mt-0.5 shrink-0" />
      <span>{noiDung}</span>
    </p>
  );
  const coDuLieu = !isLoading && idChiNhanh !== '' && !bang.isError;
  const coDuLieuIn = cheDo === 'nguoi' ? kq.nguoi.length > 0 : kq.ngay.length > 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <div className="inline-flex h-9 rounded-lg border border-border/60 bg-muted/40 p-0.5" role="tablist" aria-label={t('baoCaoNhanCong.khoan.cheDoXem')}>
            {(
              [
                ['ngay', t('baoCaoNhanCong.khoan.theoNgay')],
                ['nguoi', t('baoCaoNhanCong.khoan.theoNguoi')],
              ] as const
            ).map(([k, nhan]) => {
              const chon = k === cheDo;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={chon}
                  onClick={() => k !== cheDo && datParam(PARAM_XEM, k === 'nguoi' ? 'nguoi' : null)}
                  className={cn('rounded-md px-3 text-sm font-medium', chon ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                >
                  {nhan}
                </button>
              );
            })}
          </div>
          <div className="inline-flex h-9 rounded-lg border border-border/60 bg-muted/40 p-0.5" role="group" aria-label={t('baoCaoNhanCong.khoan.kyXem')}>
            {([
              ['thang', t('baoCaoNhanCong.khoan.xemCaThang')],
              ['ngay', t('baoCaoNhanCong.khoan.chonNgay')],
            ] as const).map(([k, nhan]) => {
              const chon = (k === 'ngay') === xemNgay;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={chon}
                  onClick={() => (k === 'ngay' ? !xemNgay && moXemNgay() : xemNgay && datParams({ [PARAM_NGAY]: null, thang }))}
                  className={cn('rounded-md px-3 text-sm font-medium', chon ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                >
                  {nhan}
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-[160px]">
            <Calendar aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            {xemNgay ? (
              <input
                type="date"
                value={ngay}
                onChange={(e) => laNgayYmdHopLe(e.target.value) && datParam(PARAM_NGAY, e.target.value)}
                aria-label={t('baoCaoNhanCong.khoan.colNgay')}
                className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            ) : (
              <input
                type="month"
                value={thang}
                onChange={(e) => e.target.value && datParam('thang', e.target.value)}
                aria-label={t('baoCaoNhanCong.khoan.thang')}
                className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            )}
          </div>
          {options.length > 0 && (
            <div className="w-full sm:w-64">
              <Select options={options} value={idChiNhanh} onChange={(e) => datParam('cn', e.target.value)} aria-label={t('baoCaoNhanCong.khoan.nhaSoChe')} />
            </div>
          )}
        </div>
        {coDuLieu && coDuLieuIn && (
          <div className="flex flex-wrap items-center gap-2">
            {!xemNgay && idChiNhanh && kq.nguoi.length > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={() => setMoXepLoai(true)}>
                <Award size={14} className="mr-1.5" />
                {t('baoCaoNhanCong.khoan.xepLoaiThang')}
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => navigate(duongDanInLuongKhoan(idChiNhanh, thang, cheDo, ngay ?? undefined))}>
              <Printer size={14} className="mr-1.5" />
              {t('baoCaoNhanCong.khoan.inBangLuongKhoan')}
            </Button>
          </div>
        )}
      </div>
      <p className="shrink-0 m-0 mx-4 mt-3 flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-caption text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
        <Info size={13} className="shrink-0" />
        {t('baoCaoNhanCong.khoan.ghiChuSoSanh')}
      </p>
      {coDuLieu && (
        <div className="shrink-0 flex flex-col gap-1.5 px-4 pt-2">
          {lichDonGia.length === 0
            ? chip('chuaCoMoc', t('baoCaoNhanCong.khoan.canhBaoChuaCoMoc'))
            : ngayChuaCoMoc.length > 0 && chip('ngayChuaCoMoc', t('baoCaoNhanCong.khoan.canhBaoNgayChuaCoMoc', { ngay: dsNgayNgan(ngayChuaCoMoc) }))}
          {thieuGia.length > 0 && chip('thieuGia', t('baoCaoNhanCong.khoan.canhBaoThieuGia', { ten: thieuGia.join(', ') }))}
          {ngayChuaBcsc.length > 0 && chip('chuaBcsc', t('baoCaoNhanCong.khoan.canhBaoChuaBcsc', { ngay: dsNgayNgan(ngayChuaBcsc) }))}
        </div>
      )}
      <p className="shrink-0 m-0 px-4 pt-2 text-caption text-muted-foreground">
        {t(cheDo === 'nguoi' ? 'baoCaoNhanCong.khoan.ghiChuTheoNguoi' : 'baoCaoNhanCong.khoan.ghiChuTheoNgay')}
      </p>
      <div className="flex-1 min-h-0 overflow-auto p-4">{renderBody()}</div>
      {moXepLoai && idChiNhanh && (
        <XepLoaiKhoanDialog
          idChiNhanh={idChiNhanh}
          tenNha={tenNha}
          thang={thang}
          nguoi={kq.nguoi}
          xepLoaiTheoKhoa={bang.xepLoaiTheoKhoa}
          tuyChon={bang.tuyChon}
          coQuyen={coQuyenSua}
          onClose={() => setMoXepLoai(false)}
        />
      )}
    </div>
  );
};

export default LuongKhoanTab;
