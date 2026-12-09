import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumberVN } from '../../../../lib/utils';
import { tongBangNgay, type DongThuongNgay } from '../core/thuong-vuot-thung';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
/** Số thùng quy đổi: 1 chữ số thập phân (khớp bảng tháng, bản in, Excel). */
const fmt1 = (v: number) => formatNumberVN(v, { maxFractionDigits: 1 });

/** Chuyền · nhóm đã làm trong ngày, ví dụ «Chuyền tỉa · Nhóm 1». */
function useMoTaViec() {
  const { t } = useTranslation();
  return (d: DongThuongNgay) =>
    d.viec.map((v) => `${t(`baoCaoNhanCong.chuyen.${v.loai_chuyen}`)} · ${v.soNhom === 0 ? t('baoCaoNhanCong.preview.chuaChiaNhom') : t('baoCaoNhanCong.nsNhom.nhomN', { n: v.soNhom })}`).join('; ');
}

/** Bảng «Thưởng vượt» chế độ Ngày: mỗi công nhân một dòng với lương, tiền TC, thưởng ngày (trước Ki) và tổng. */
const ThuongVuotNgayBang: React.FC<{ ds: readonly DongThuongNgay[]; isMobile: boolean; isFetching: boolean; hienSoThung?: boolean }> = ({
  ds,
  isMobile,
  isFetching,
  hienSoThung = false,
}) => {
  const { t } = useTranslation();
  const moTaViec = useMoTaViec();
  const tong = tongBangNgay(ds);

  if (isMobile) {
    const o = (nhan: string, giaTri: string) => (
      <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
        <div className="text-caption text-muted-foreground">{nhan}</div>
        <div className="text-sm font-medium tabular-nums">{giaTri}</div>
      </div>
    );
    return (
      <div className={cn('flex flex-col gap-2.5 transition-opacity', isFetching && 'opacity-60')}>
        {ds.map((d, i) => (
          <div key={d.khoa} className="bg-card rounded-xl border p-3.5">
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-sm font-semibold">
                  {i + 1}. {d.ho_ten}
                </span>
                <span className="block text-caption text-muted-foreground">{[d.vi_tri, moTaViec(d)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(d.tong)}</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {o(t('baoCaoNhanCong.vuot.colGioCong'), fmt2(d.gioLam))}
              {o(t('baoCaoNhanCong.vuot.colGioTc'), fmt2(d.gioTc))}
              {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(d.luong))}
              {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(d.tienTc))}
              {hienSoThung && o(t('baoCaoNhanCong.vuot.colSoThung'), fmt1(d.thungVuotQuyDoi))}
              {o(t('baoCaoNhanCong.vuot.colThuongNgay'), formatNumberVN(d.thuong))}
            </div>
          </div>
        ))}
        <div className="rounded-xl border bg-muted/60 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t('baoCaoNhanCong.vuot.tongCongNhan', { n: ds.length })}</span>
            <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(tong.tong)}</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(tong.luong))}
            {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(tong.tienTc))}
            {hienSoThung && o(t('baoCaoNhanCong.vuot.colSoThung'), fmt1(tong.thung))}
            {o(t('baoCaoNhanCong.vuot.colThuongNgay'), formatNumberVN(tong.thuong))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('overflow-x-auto rounded-lg border border-border transition-opacity', isFetching && 'opacity-60')}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-muted text-muted-foreground">
            <th className={cn(th, 'text-left w-10')}>{t('baoCaoNhanCong.vuot.colStt')}</th>
            <th className={cn(th, 'text-left sticky left-0 z-[1] bg-muted min-w-[10rem]')}>{t('baoCaoNhanCong.nsNhom.colHoTen')}</th>
            <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.vuot.colViTri')}</th>
            <th className={th}>{t('baoCaoNhanCong.vuot.colGioCong')}</th>
            <th className={th}>{t('baoCaoNhanCong.vuot.colGioTc')}</th>
            <th className={th}>{t('baoCaoNhanCong.vuot.colLuong')}</th>
            <th className={th}>{t('baoCaoNhanCong.vuot.colTienTc')}</th>
            {hienSoThung && (
              <th className={th} title={t('baoCaoNhanCong.vuot.colSoThungHint')}>
                {t('baoCaoNhanCong.vuot.colSoThung')}
              </th>
            )}
            <th className={th}>{t('baoCaoNhanCong.vuot.colThuongNgay')}</th>
            <th className={cn(th, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{t('baoCaoNhanCong.vuot.colTongThuNhap')}</th>
          </tr>
        </thead>
        <tbody>
          {ds.map((d, i) => (
            <tr key={d.khoa} className="border-b border-border/60">
              <td className={cn(td, 'text-left text-muted-foreground')}>{i + 1}</td>
              <td className="px-3 py-2 sticky left-0 z-[1] bg-card">
                <span className="block font-medium">{d.ho_ten}</span>
                <span className="block text-caption text-muted-foreground">{moTaViec(d)}</span>
              </td>
              <td className="px-3 py-2 text-muted-foreground">{d.vi_tri ?? '—'}</td>
              <td className={td}>{fmt2(d.gioLam)}</td>
              <td className={td}>{fmt2(d.gioTc)}</td>
              <td className={td}>{formatNumberVN(d.luong)}</td>
              <td className={td}>{formatNumberVN(d.tienTc)}</td>
              {hienSoThung && <td className={td}>{fmt1(d.thungVuotQuyDoi)}</td>}
              <td className={td}>{formatNumberVN(d.thuong)}</td>
              <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(d.tong)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-muted/60 font-semibold">
            <td className="px-3 py-2" />
            <td className="px-3 py-2 sticky left-0 z-[1] bg-muted" colSpan={2}>
              {t('baoCaoNhanCong.vuot.tongCongNhan', { n: ds.length })}
            </td>
            <td className={td}>{fmt2(tong.gioLam)}</td>
            <td className={td}>{fmt2(tong.gioTc)}</td>
            <td className={td}>{formatNumberVN(tong.luong)}</td>
            <td className={td}>{formatNumberVN(tong.tienTc)}</td>
            {hienSoThung && <td className={td}>{fmt1(tong.thung)}</td>}
            <td className={td}>{formatNumberVN(tong.thuong)}</td>
            <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(tong.tong)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default ThuongVuotNgayBang;
