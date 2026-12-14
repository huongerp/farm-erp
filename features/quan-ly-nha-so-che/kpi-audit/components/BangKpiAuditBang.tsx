import React from 'react';
import { useTranslation } from 'react-i18next';
import { MA_KPI, NHOM_KPI, type DongKpiAudit } from '../core/kpi-audit';
import { cn } from '../../../../lib/utils';
import type { BangKpiAudit } from '../hooks/use-kpi-audit';
import { fmtGiaTriKpi, fmtPct, fmtThucDat, soKpi, tuMauKpi } from '../utils/dinh-dang';
import QuyCheXepLoai from './QuyCheXepLoai';
import XepLoaiBadge from './XepLoaiBadge';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums align-top';

const maKpiHienThi = (ma: DongKpiAudit['ma'], t: (k: string, o?: Record<string, unknown>) => string) =>
  t('kpiAudit.bang.maKpi', { so: String(soKpi(ma, MA_KPI)).padStart(2, '0') });

const TieuDeNhom = (ma: number, tyTrong: number, t: (k: string, o?: Record<string, unknown>) => string) =>
  t('kpiAudit.bang.nhomTieuDe', { ma, ten: t(`kpiAudit.nhom.${ma}`), pct: fmtPct(tyTrong, 0) });

const ThucDat: React.FC<{ d: DongKpiAudit }> = ({ d }) => {
  const { t } = useTranslation();
  const tm = tuMauKpi(d);
  return (
    <>
      <span className="font-semibold">{fmtThucDat(d)}</span>
      {tm && <span className="block text-caption font-normal text-muted-foreground">{t('kpiAudit.bang.tuMau', tm)}</span>}
      {d.ghiChu && <span className="block text-caption font-normal text-muted-foreground">{t(`kpiAudit.ghiChu.${d.ghiChu}`)}</span>}
    </>
  );
};

/** Bảng 8 KPI gộp 4 nhóm (desktop) + thẻ theo nhóm (mobile) + khối kết quả + quy chế xếp loại. */
const BangKpiAuditBang: React.FC<{ bang: BangKpiAudit }> = ({ bang }) => {
  const { t } = useTranslation();
  const kq = bang.ketQua;
  if (!kq) return null;
  const dongTheoMa = new Map(kq.dong.map((d) => [d.ma, d]));
  const tong = kq.dong.reduce((s, d) => s + d.tyTrong, 0);
  const nguongCapa = fmtPct(bang.cauHinh.capaToiThieuHangB, 0);

  return (
    <div className="space-y-4">
      {/* Desktop */}
      <div className={cn('hidden md:block overflow-x-auto rounded-lg border border-border transition-opacity', bang.isFetching && 'opacity-60')}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className={cn(th, 'text-left')}>{t('kpiAudit.bang.colMa')}</th>
              <th className={cn(th, 'text-left min-w-[14rem]')}>{t('kpiAudit.bang.colChiSo')}</th>
              <th className={cn(th, 'text-left min-w-[16rem]')}>{t('kpiAudit.bang.colCongThuc')}</th>
              <th className={cn(th, 'text-left')}>{t('kpiAudit.bang.colDonVi')}</th>
              <th className={th}>{t('kpiAudit.bang.colChiTieu')}</th>
              <th className={th}>{t('kpiAudit.bang.colThucDat')}</th>
              <th className={th}>{t('kpiAudit.bang.colTrongSo')}</th>
              <th className={th}>{t('kpiAudit.bang.colDiem')}</th>
            </tr>
          </thead>
          <tbody>
            {NHOM_KPI.map((nhom) => {
              const tyTrongNhom = nhom.kpi.reduce((s, ma) => s + (dongTheoMa.get(ma)?.tyTrong ?? 0), 0);
              return (
                <React.Fragment key={nhom.ma}>
                  <tr className="bg-primary/5 font-semibold">
                    <td className="px-3 py-2" colSpan={6}>
                      {TieuDeNhom(nhom.ma, tyTrongNhom, t)}
                    </td>
                    <td className={td}>{fmtPct(tyTrongNhom, 0)}</td>
                    <td className={td}>{fmtPct(kq.diemNhom[nhom.ma], 2)}</td>
                  </tr>
                  {nhom.kpi.map((ma) => {
                    const d = dongTheoMa.get(ma);
                    if (!d) return null;
                    return (
                      <tr key={ma} className="border-b border-border/60">
                        <td className="px-3 py-2 whitespace-nowrap align-top text-muted-foreground">{maKpiHienThi(ma, t)}</td>
                        <td className="px-3 py-2 align-top">{t(`kpiAudit.kpi.${ma}.ten`)}</td>
                        <td className="px-3 py-2 align-top text-muted-foreground">{t(`kpiAudit.kpi.${ma}.congThuc`)}</td>
                        <td className="px-3 py-2 align-top whitespace-nowrap text-muted-foreground">{t(`kpiAudit.kpi.${ma}.donVi`)}</td>
                        <td className={td}>{fmtGiaTriKpi(ma, d.chiTieu)}</td>
                        <td className={td}>
                          <ThucDat d={d} />
                        </td>
                        <td className={td}>{fmtPct(d.tyTrong, 0)}</td>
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
              <td className="px-3 py-2" colSpan={6}>
                {t('kpiAudit.bang.tong')}
              </td>
              <td className={td}>{fmtPct(tong, 0)}</td>
              <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{fmtPct(kq.tongDiem, 2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile: thẻ theo nhóm */}
      <div className="md:hidden space-y-3">
        {NHOM_KPI.map((nhom) => {
          const tyTrongNhom = nhom.kpi.reduce((s, ma) => s + (dongTheoMa.get(ma)?.tyTrong ?? 0), 0);
          return (
            <div key={nhom.ma} className="rounded-lg border border-border overflow-hidden">
              <div className="flex items-center justify-between gap-2 bg-primary/5 px-3 py-2 text-sm font-semibold">
                <span>{TieuDeNhom(nhom.ma, tyTrongNhom, t)}</span>
                <span className="shrink-0 tabular-nums">{fmtPct(kq.diemNhom[nhom.ma], 2)}</span>
              </div>
              {nhom.kpi.map((ma) => {
                const d = dongTheoMa.get(ma);
                if (!d) return null;
                return (
                  <div key={ma} className="border-t border-border/60 px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">
                        {maKpiHienThi(ma, t)} · {t(`kpiAudit.kpi.${ma}.ten`)}
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{fmtPct(d.diem, 2)}</span>
                    </div>
                    <p className="m-0 mt-1 text-caption text-muted-foreground">{t(`kpiAudit.kpi.${ma}.congThuc`)}</p>
                    <div className="mt-1 grid grid-cols-2 gap-x-3 text-caption text-muted-foreground">
                      <span>
                        {t('kpiAudit.bang.colChiTieu')}: {fmtGiaTriKpi(ma, d.chiTieu)} {t(`kpiAudit.kpi.${ma}.donVi`) === '%' ? '' : t(`kpiAudit.kpi.${ma}.donVi`)}
                      </span>
                      <span>
                        {t('kpiAudit.bang.colTrongSo')}: {fmtPct(d.tyTrong, 0)}
                      </span>
                      <span className="col-span-2">
                        {t('kpiAudit.bang.colThucDat')}: <ThucDat d={d} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/60 px-3 py-2 font-semibold">
          <span>
            {t('kpiAudit.bang.tong')} ({fmtPct(tong, 0)})
          </span>
          <span className="tabular-nums">{fmtPct(kq.tongDiem, 2)}</span>
        </div>
      </div>

      {/* Kết quả */}
      <section className="rounded-lg border border-border p-3">
        <h4 className="m-0 mb-2 text-sm font-semibold text-primary">{t('kpiAudit.bang.ketQua')}</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.bang.tongDiem')}</p>
            <p className="m-0 text-lg font-bold tabular-nums">{fmtPct(kq.tongDiem, 2)}</p>
          </div>
          <div>
            <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.bang.xepLoaiTheoDiem')}</p>
            <XepLoaiBadge loai={kq.xepLoaiTheoDiem} />
          </div>
          <div>
            <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.bang.xepLoaiCuoi')}</p>
            <XepLoaiBadge loai={kq.xepLoai} />
          </div>
          <div>
            <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.bang.pctThuong')}</p>
            <p className="m-0 text-lg font-bold tabular-nums">{fmtPct(kq.pctThuong, 0)}</p>
          </div>
        </div>
        {kq.lyDoTutHang.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="m-0 font-medium">{t('kpiAudit.bang.lyDoTutHang')}</p>
            <ul className="m-0 mt-1 list-disc pl-5">
              {kq.lyDoTutHang.map((ly) => (
                <li key={ly}>{t(`kpiAudit.lyDo.${ly}`, { nguong: nguongCapa })}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <QuyCheXepLoai cauHinh={bang.cauHinh} />
    </div>
  );
};

export default BangKpiAuditBang;
