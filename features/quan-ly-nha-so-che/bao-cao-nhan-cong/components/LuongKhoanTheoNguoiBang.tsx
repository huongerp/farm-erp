import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import type { KhoanThang } from '../core/luong-khoan';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
const clsChenhLech = (v: number) => (v > 0 ? 'text-emerald-600 dark:text-emerald-400' : v < 0 ? 'text-rose-600 dark:text-rose-400' : '');
const chuoiChenhLech = (v: number) => (v > 0 ? `+${formatNumberVN(v)}` : v < 0 ? `−${formatNumberVN(-v)}` : '0');

type Props = {
  kq: KhoanThang;
  isMobile: boolean;
  isFetching: boolean;
  xemNgay: boolean;
  onChonNgay: (ngay: string) => void;
};

const LuongKhoanTheoNguoiBang: React.FC<Props> = ({ kq, isMobile, isFetching, xemNgay, onChonNgay }) => {
  const { t } = useTranslation();
  const [moRong, setMoRong] = useState<string | null>(null);
  const tenChuyen = (ds: readonly string[]) => ds.map((l) => t(`baoCaoNhanCong.chuyen.${l}`)).join(' · ');
  const o = (nhan: string, giaTri: React.ReactNode, cls?: string) => (
    <div className={cn('rounded-lg bg-muted/40 px-2.5 py-1.5', cls)}>
      <div className="text-caption text-muted-foreground">{nhan}</div>
      <div className="text-sm font-medium tabular-nums">{giaTri}</div>
    </div>
  );
  const chiTiet = (d: KhoanThang['nguoi'][number]) => (
    <table className="text-xs">
      <thead className="text-muted-foreground">
        <tr>
          <th className="pr-4 text-left font-medium">{t('baoCaoNhanCong.khoan.colNgay')}</th>
          <th className="pr-4 text-left font-medium">{t('baoCaoNhanCong.khoan.colChuyen')}</th>
          <th className="pr-4 text-right font-medium">{t('baoCaoNhanCong.khoan.colGio')}</th>
          <th className="pr-4 text-right font-medium">{t('baoCaoNhanCong.khoan.colTienKhoan')}</th>
          <th className="pr-4 text-right font-medium">{t('baoCaoNhanCong.khoan.colLuongGio')}</th>
          <th className="text-right font-medium">{t('baoCaoNhanCong.khoan.colChenhLech')}</th>
        </tr>
      </thead>
      <tbody>
        {d.chiTietNgay.map((n) => (
          <tr key={n.ngay}>
            <td className="pr-4">
              <button
                type="button"
                className="text-primary underline-offset-2 hover:underline"
                title={t('baoCaoNhanCong.khoan.xemNgayNay')}
                onClick={() => onChonNgay(n.ngay)}
              >
                {formatYmdToDisplay(n.ngay)}
              </button>
            </td>
            <td className="pr-4">{tenChuyen(n.chuyen)}</td>
            <td className="pr-4 text-right tabular-nums">{fmt2(n.gio)}</td>
            <td className="pr-4 text-right tabular-nums">{formatNumberVN(n.tienKhoan)}</td>
            <td className="pr-4 text-right tabular-nums">{formatNumberVN(n.luongGio)}</td>
            <td className={cn('text-right tabular-nums', clsChenhLech(n.chenhLech))}>{chuoiChenhLech(n.chenhLech)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const nhanXepLoai = (d: KhoanThang['nguoi'][number]) => (d.xepLoai ? d.xepLoai : '—');

  if (isMobile) {
    return (
      <div className={cn('flex flex-col gap-2.5 transition-opacity', isFetching && 'opacity-60')}>
        {kq.nguoi.map((d, i) => {
          const mo = moRong === d.khoa;
          return (
            <div key={d.khoa} className="bg-card rounded-xl border p-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {i + 1}. {d.ho_ten}
                  </span>
                  <span className="block text-caption text-muted-foreground">{[d.vi_tri, tenChuyen(d.chuyen)].filter(Boolean).join(' · ')}</span>
                  {!d.duocChiaKhoan && (
                    <span className="mt-0.5 block text-caption text-amber-700 dark:text-amber-400">{t('baoCaoNhanCong.khoan.xepLoai.khongChiaKhoan')}</span>
                  )}
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(d.tienKhoan)}</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {!xemNgay && o(t('baoCaoNhanCong.khoan.colSoNgay'), String(d.soNgay))}
                {o(t('baoCaoNhanCong.khoan.colGio'), fmt2(d.gio))}
                {o(t('baoCaoNhanCong.khoan.colXepLoai'), nhanXepLoai(d))}
                {o(t('baoCaoNhanCong.khoan.colThuongXepLoai'), d.thuongXepLoai > 0 ? formatNumberVN(d.thuongXepLoai) : '—')}
                {o(t('baoCaoNhanCong.khoan.colLuongGio'), formatNumberVN(d.luongGio))}
                {o(t('baoCaoNhanCong.khoan.colChenhLech'), <span className={clsChenhLech(d.chenhLech)}>{chuoiChenhLech(d.chenhLech)}</span>)}
              </div>
              {!xemNgay && (
                <>
                  <button
                    type="button"
                    className="mt-2.5 inline-flex items-center gap-1 text-caption font-medium text-primary"
                    onClick={() => setMoRong(mo ? null : d.khoa)}
                  >
                    {mo ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    {t(mo ? 'baoCaoNhanCong.khoan.anChiTietNgay' : 'baoCaoNhanCong.khoan.xemChiTietNgay')}
                  </button>
                  {mo && <div className="mt-2 overflow-x-auto rounded-lg bg-muted/40 p-2">{chiTiet(d)}</div>}
                </>
              )}
            </div>
          );
        })}
        <div className="rounded-xl border bg-muted/60 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t('baoCaoNhanCong.khoan.tongNguoi', { n: kq.nguoi.length })}</span>
            <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(kq.tong.tienKhoan)}</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {o(t('baoCaoNhanCong.khoan.colGio'), fmt2(kq.tong.tongGio))}
            {o(t('baoCaoNhanCong.khoan.colThuongXepLoai'), formatNumberVN(kq.tong.thuongXepLoai))}
            {o(t('baoCaoNhanCong.khoan.colLuongGio'), formatNumberVN(kq.tong.luongGio))}
            {o(t('baoCaoNhanCong.khoan.colChenhLech'), <span className={clsChenhLech(kq.tong.chenhLech)}>{chuoiChenhLech(kq.tong.chenhLech)}</span>)}
          </div>
        </div>
      </div>
    );
  }

  const soCot = xemNgay ? 9 : 10;
  return (
    <div className={cn('overflow-x-auto rounded-lg border border-border transition-opacity', isFetching && 'opacity-60')}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-muted text-muted-foreground">
            <th className={cn(th, 'text-left w-10')}>{t('baoCaoNhanCong.khoan.colStt')}</th>
            <th className={cn(th, 'text-left sticky left-0 z-[1] bg-muted min-w-[10rem]')}>{t('baoCaoNhanCong.khoan.colHoTen')}</th>
            <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.khoan.colChuyen')}</th>
            {!xemNgay && <th className={th}>{t('baoCaoNhanCong.khoan.colSoNgay')}</th>}
            <th className={th}>{t('baoCaoNhanCong.khoan.colGio')}</th>
            <th className={cn(th, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{t('baoCaoNhanCong.khoan.colTienKhoan')}</th>
            <th className={th}>{t('baoCaoNhanCong.khoan.colXepLoai')}</th>
            <th className={th} title={t('baoCaoNhanCong.khoan.colThuongXepLoaiHint')}>{t('baoCaoNhanCong.khoan.colThuongXepLoai')}</th>
            <th className={th} title={t('baoCaoNhanCong.khoan.colLuongGioHint')}>{t('baoCaoNhanCong.khoan.colLuongGio')}</th>
            <th className={cn(th, 'font-semibold')}>{t('baoCaoNhanCong.khoan.colChenhLech')}</th>
          </tr>
        </thead>
        <tbody>
          {kq.nguoi.map((d, i) => {
            const mo = moRong === d.khoa;
            return (
              <React.Fragment key={d.khoa}>
                <tr className={cn('border-b border-border/60', !xemNgay && 'cursor-pointer hover:bg-muted/30')} onClick={!xemNgay ? () => setMoRong(mo ? null : d.khoa) : undefined}>
                  <td className={cn(td, 'text-left text-muted-foreground')}>{i + 1}</td>
                  <td className="px-3 py-2 sticky left-0 z-[1] bg-card">
                    <span className="inline-flex items-center gap-1 font-medium">
                      {!xemNgay && (mo ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
                      {d.ho_ten}
                    </span>
                    {d.vi_tri && <span className="block text-caption text-muted-foreground">{d.vi_tri}</span>}
                    {!d.duocChiaKhoan && (
                      <span className="block text-caption text-amber-700 dark:text-amber-400">{t('baoCaoNhanCong.khoan.xepLoai.khongChiaKhoan')}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{tenChuyen(d.chuyen)}</td>
                  {!xemNgay && <td className={td}>{d.soNgay}</td>}
                  <td className={td}>{fmt2(d.gio)}</td>
                  <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(d.tienKhoan)}</td>
                  <td className={td}>{nhanXepLoai(d)}</td>
                  <td className={td}>{d.thuongXepLoai > 0 ? formatNumberVN(d.thuongXepLoai) : '—'}</td>
                  <td className={td}>{formatNumberVN(d.luongGio)}</td>
                  <td className={cn(td, 'font-semibold', clsChenhLech(d.chenhLech))}>{chuoiChenhLech(d.chenhLech)}</td>
                </tr>
                {!xemNgay && mo && (
                  <tr className="bg-muted/20">
                    <td />
                    <td colSpan={soCot - 1} className="px-3 py-2">{chiTiet(d)}</td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-muted/60 font-semibold">
            <td className="px-3 py-2" />
            <td className="px-3 py-2 sticky left-0 z-[1] bg-muted" colSpan={2}>{t('baoCaoNhanCong.khoan.tongNguoi', { n: kq.nguoi.length })}</td>
            {!xemNgay && <td />}
            <td className={td}>{fmt2(kq.tong.tongGio)}</td>
            <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(kq.tong.tienKhoan)}</td>
            <td className={td} />
            <td className={td}>{formatNumberVN(kq.tong.thuongXepLoai)}</td>
            <td className={td}>{formatNumberVN(kq.tong.luongGio)}</td>
            <td className={cn(td, clsChenhLech(kq.tong.chenhLech))}>{chuoiChenhLech(kq.tong.chenhLech)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default LuongKhoanTheoNguoiBang;
