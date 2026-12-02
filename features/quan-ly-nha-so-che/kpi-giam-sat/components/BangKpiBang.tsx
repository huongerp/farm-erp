import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { NHOM_TIEU_CHI, MA_TIEU_CHI, type DongKpi, type MaTieuChi } from '../core/kpi-giam-sat';
import type { BangKpi } from '../hooks/use-kpi-giam-sat';
import { donViTieuChi, fmtGiaTri, fmtPct } from '../utils/dinh-dang';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';

const sttCua = (ma: MaTieuChi) => MA_TIEU_CHI.indexOf(ma) + 1;

const XepLoaiBadge: React.FC<{ loai: string }> = ({ loai }) => (
  <span
    className={cn(
      'inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-sm font-bold',
      loai === 'A' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
      loai === 'B' && 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
      loai === 'C' && 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
      loai === 'D' && 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
    )}
  >
    {loai}
  </span>
);

/** Ô «Chung»: thiếu số liệu → cảnh báo; KPI 2 lệch → dấu trừ. */
const OChung: React.FC<{ dong: DongKpi }> = ({ dong }) => {
  const { t } = useTranslation();
  if (dong.chung == null) {
    return (
      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400" title={t('kpiGiamSat.bang.thieuSoLieuHint')}>
        <AlertTriangle size={12} />
        {t('kpiGiamSat.bang.thieuSoLieu')}
      </span>
    );
  }
  return <span className="font-semibold">{fmtGiaTri(dong.ma, dong.chung)}</span>;
};

const NhanLech: React.FC = () => {
  const { t } = useTranslation();
  return (
    <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-100 px-1 text-caption font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300" title={t('kpiGiamSat.bang.lechHint')}>
      <AlertTriangle size={10} />
      {t('kpiGiamSat.bang.lech')}
    </span>
  );
};

interface Props {
  bang: BangKpi;
  onChonDong: (ma: MaTieuChi) => void;
}

/** Bảng KPI theo khuôn Excel (desktop) + thẻ theo nhóm (mobile). */
const BangKpiBang: React.FC<Props> = ({ bang, onChonDong }) => {
  const { t } = useTranslation();
  const kq = bang.ketQua;
  if (!kq) return null;
  const tenFarm = kq.idChiNhanhs.map((id) => bang.tenFarm[id] ?? id);
  const dongTheoMa = new Map(kq.dong.map((d) => [d.ma, d]));
  const tongTyTrong = kq.dong.reduce((s, d) => s + d.tyTrong, 0);
  const soCot = 8 + tenFarm.length;

  return (
    <>
      {/* Desktop */}
      <div className={cn('hidden md:block overflow-x-auto rounded-lg border border-border transition-opacity', bang.isFetching && 'opacity-60')}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className={cn(th, 'text-left w-10')}>{t('kpiGiamSat.bang.colStt')}</th>
              <th className={cn(th, 'text-left min-w-[14rem]')}>{t('kpiGiamSat.bang.colTieuChi')}</th>
              <th className={cn(th, 'text-left')}>{t('kpiGiamSat.bang.colDonVi')}</th>
              <th className={th}>{t('kpiGiamSat.bang.colTyTrong')}</th>
              <th className={th}>{t('kpiGiamSat.bang.colChiTieu')}</th>
              {tenFarm.map((ten, i) => (
                <th key={i} className={th}>
                  {t('kpiGiamSat.bang.colThucTe', { ten })}
                </th>
              ))}
              <th className={th}>{t('kpiGiamSat.bang.colChung')}</th>
              <th className={th}>{t('kpiGiamSat.bang.colHoanThanh')}</th>
              <th className={th}>{t('kpiGiamSat.bang.colDiem')}</th>
            </tr>
          </thead>
          <tbody>
            {NHOM_TIEU_CHI.map((nhom) => {
              const tyTrongNhom = nhom.tieuChi.reduce((s, ma) => s + (dongTheoMa.get(ma)?.tyTrong ?? 0), 0);
              return (
                <React.Fragment key={nhom.ma}>
                  <tr className="bg-primary/5 font-semibold">
                    <td className="px-3 py-2">{nhom.ma}</td>
                    <td className="px-3 py-2" colSpan={2}>
                      {t(`kpiGiamSat.nhom.${nhom.ma}`)}
                    </td>
                    <td className={td}>{fmtPct(tyTrongNhom, 0)}</td>
                    <td colSpan={soCot - 5} />
                    <td className={td}>{fmtPct(kq.diemNhom[nhom.ma], 2)}</td>
                  </tr>
                  {nhom.tieuChi.map((ma) => {
                    const d = dongTheoMa.get(ma);
                    if (!d) return null;
                    return (
                      <tr key={ma} className="border-b border-border/60 cursor-pointer hover:bg-muted/30" onClick={() => onChonDong(ma)}>
                        <td className="px-3 py-2 text-muted-foreground">{sttCua(ma)}</td>
                        <td className="px-3 py-2">{t(`kpiGiamSat.tieuChi.${ma}`)}</td>
                        <td className="px-3 py-2 text-muted-foreground">{donViTieuChi(ma)}</td>
                        <td className={td}>{fmtPct(d.tyTrong, 0)}</td>
                        <td className={td}>{fmtGiaTri(ma, d.chiTieu)}</td>
                        {d.thucTe.map((v, i) => (
                          <td key={i} className={td}>
                            {fmtGiaTri(ma, v)}
                          </td>
                        ))}
                        <td className={td}>
                          <OChung dong={d} />
                          {d.biTruLech && <NhanLech />}
                        </td>
                        <td className={td}>{fmtPct(d.hoanThanh, 1)}</td>
                        <td className={cn(td, 'font-semibold')}>{fmtPct(d.diem, 2)}</td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-muted/60 font-semibold">
              <td className="px-3 py-2" colSpan={3}>
                {t('kpiGiamSat.bang.tong')}
              </td>
              <td className={td}>{fmtPct(tongTyTrong, 0)}</td>
              <td colSpan={soCot - 5} />
              <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{fmtPct(kq.tongDiem, 2)}</td>
            </tr>
            <tr className="font-semibold">
              <td className="px-3 py-2" colSpan={soCot - 1}>
                {t('kpiGiamSat.bang.xepLoai')}
              </td>
              <td className={td}>
                <XepLoaiBadge loai={kq.xepLoai} /> <span className="ml-2 text-muted-foreground">{t('kpiGiamSat.bang.thuong', { pct: fmtPct(kq.pctThuong, 0) })}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile: thẻ theo nhóm */}
      <div className="md:hidden space-y-3">
        {NHOM_TIEU_CHI.map((nhom) => (
          <div key={nhom.ma} className="rounded-lg border border-border overflow-hidden">
            <div className="flex items-center justify-between bg-primary/5 px-3 py-2 text-sm font-semibold">
              <span>
                {nhom.ma}. {t(`kpiGiamSat.nhom.${nhom.ma}`)}
              </span>
              <span className="tabular-nums">{fmtPct(kq.diemNhom[nhom.ma], 2)}</span>
            </div>
            {nhom.tieuChi.map((ma) => {
              const d = dongTheoMa.get(ma);
              if (!d) return null;
              return (
                <button key={ma} type="button" onClick={() => onChonDong(ma)} className="block w-full border-t border-border/60 px-3 py-2 text-left">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium">
                      {sttCua(ma)}. {t(`kpiGiamSat.tieuChi.${ma}`)}
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{fmtPct(d.diem, 2)}</span>
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-x-3 text-caption text-muted-foreground">
                    <span>
                      {t('kpiGiamSat.bang.colTyTrong')}: {fmtPct(d.tyTrong, 0)}
                    </span>
                    <span>
                      {t('kpiGiamSat.bang.colChiTieu')}: {fmtGiaTri(ma, d.chiTieu)}
                    </span>
                    {d.thucTe.map((v, i) => (
                      <span key={i}>
                        {tenFarm[i]}: {fmtGiaTri(ma, v)}
                      </span>
                    ))}
                    <span>
                      {t('kpiGiamSat.bang.colChung')}: <OChung dong={d} />
                      {d.biTruLech && <NhanLech />}
                    </span>
                    <span>
                      {t('kpiGiamSat.bang.colHoanThanh')}: {fmtPct(d.hoanThanh, 1)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ))}
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/60 px-3 py-2 font-semibold">
          <span>{t('kpiGiamSat.bang.tong')}</span>
          <span className="flex items-center gap-2 tabular-nums">
            {fmtPct(kq.tongDiem, 2)} <XepLoaiBadge loai={kq.xepLoai} />
            <span className="text-caption font-normal text-muted-foreground">{t('kpiGiamSat.bang.thuong', { pct: fmtPct(kq.pctThuong, 0) })}</span>
          </span>
        </div>
      </div>
    </>
  );
};

export default BangKpiBang;
