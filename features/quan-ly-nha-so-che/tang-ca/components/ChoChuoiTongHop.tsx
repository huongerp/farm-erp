import React from 'react';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { NGUONG_CANH_BAO_CHO_PCT, type DongTongHopCho } from '../core/cho-chuoi';
import { useTongHopChoChuoi } from '../hooks/use-cho-chuoi';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const so2 = (n: number | null) => (n == null ? '—' : formatNumberVN(n, { maxFractionDigits: 2 }));
const pct = (n: number | null) => (n == null ? '—' : `${formatNumberVN(n, { maxFractionDigits: 1 })}%`);

/** Chế độ «Tổng hợp» của tab Chờ chuối (sheet 2 file mẫu): giờ gốc, giờ chờ, giờ trừ theo ngày × nhà. */
const ChoChuoiTongHop: React.FC<{ tuNgay: string; denNgay: string; farmIds: string[] }> = ({ tuNgay, denNgay, farmIds }) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const q = useTongHopChoChuoi(tuNgay, denNgay, farmIds, true);
  const { dong, soLanCho, soDaDuyet, gioCho, gioTru } = q.ketQua;

  if (q.isPending) return <LoadingSpinnerWithText text={t('tangCa.choChuoi.dangTai')} className="py-10" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  if (dong.length === 0) return <EmptyState title={t('tangCa.choChuoi.rongTongHop')} />;

  const the = (nhan: string, giaTri: string) => (
    <div key={nhan} className="rounded-lg border border-border px-3 py-2">
      <div className="text-xs text-muted-foreground">{nhan}</div>
      <div className="text-lg font-semibold tabular-nums">{giaTri}</div>
    </div>
  );
  const danhGia = (d: DongTongHopCho) => (
    <span
      className={cn(
        'inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        d.phanTramCho == null
          ? 'bg-muted text-muted-foreground'
          : d.canhBao
            ? 'bg-rose-100 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100'
            : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100'
      )}
    >
      {d.phanTramCho == null
        ? t('tangCa.choChuoi.th.chuaBcnc')
        : t(d.canhBao ? 'tangCa.choChuoi.th.canhBao' : 'tangCa.choChuoi.th.binhThuong', { n: NGUONG_CANH_BAO_CHO_PCT })}
    </span>
  );
  const cot: [string, (d: DongTongHopCho) => string][] = [
    ['gioGoc', (d) => so2(d.gioGoc)],
    ['gioCho', (d) => so2(d.gioCho)],
    ['gioTru', (d) => so2(d.gioTru)],
    ['gioSauTru', (d) => so2(d.gioSauTru)],
    ['phanTram', (d) => pct(d.phanTramCho)],
  ];

  return (
    <div className={cn('flex flex-col gap-3 transition-opacity', q.isFetching && 'opacity-60')}>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {the(t('tangCa.choChuoi.th.soLanCho'), formatNumberVN(soLanCho))}
        {the(t('tangCa.choChuoi.th.soDaDuyet'), formatNumberVN(soDaDuyet))}
        {the(t('tangCa.choChuoi.th.gioCho'), so2(gioCho))}
        {the(t('tangCa.choChuoi.th.gioTru'), so2(gioTru))}
      </div>
      {isMobile ? (
        dong.map((d) => (
          <div key={d.khoa} className="rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold truncate">{d.tenChiNhanh}</h4>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{formatYmdToDisplay(d.ngay)}</p>
              </div>
              {danhGia(d)}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm tabular-nums">
              {cot.map(([k, gt]) => (
                <div key={k}>
                  <div className="text-xs text-muted-foreground">{t(`tangCa.choChuoi.th.${k}`)}</div>
                  <div className="font-semibold">{gt(d)}</div>
                </div>
              ))}
            </div>
          </div>
        ))
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                <th className={cn(th, 'text-left')}>{t('tangCa.phieu.col.ngay')}</th>
                <th className={cn(th, 'text-left')}>{t('tangCa.phieu.col.farm')}</th>
                {cot.map(([k]) => (
                  <th key={k} className={th}>
                    {t(`tangCa.choChuoi.th.${k}`)}
                  </th>
                ))}
                <th className={cn(th, 'text-left')}>{t('tangCa.choChuoi.th.danhGia')}</th>
              </tr>
            </thead>
            <tbody>
              {dong.map((d) => (
                <tr key={d.khoa} className="border-b border-border/60 last:border-b-0">
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatYmdToDisplay(d.ngay)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{d.tenChiNhanh}</td>
                  {cot.map(([k, gt]) => (
                    <td key={k} className={cn(td, k === 'gioTru' && 'font-semibold text-primary')}>
                      {gt(d)}
                    </td>
                  ))}
                  <td className="px-3 py-2">{danhGia(d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-caption text-muted-foreground">{t('tangCa.choChuoi.th.ghiChu')}</p>
    </div>
  );
};

export default ChoChuoiTongHop;
