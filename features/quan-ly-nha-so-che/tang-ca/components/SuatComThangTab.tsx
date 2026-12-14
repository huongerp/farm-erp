import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Download, Lock, LockOpen, Settings } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import ErrorState from '../../../../components/shared/ErrorState';
import EmptyState from '../../../../components/shared/EmptyState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { formatDbError } from '../../../../lib/db';
import { cn, formatDateTime, formatNumberVN } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useCaiDatTangCa, useChotSuatComThang, useMoChotSuatComThang, useTangCaPermissions } from '../hooks/use-phieu-ot';
import { useSuatComThang, type DongSuatComFarm } from '../hooks/use-tong-hop-tang-ca';
import { donGiaMotMuc, xuatExcelSuatComThang } from '../utils/export-suat-com-thang';
import CaiDatTangCaDialog from './CaiDatTangCaDialog';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const thL = cn(th, 'text-left');
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const colDinh = 'sticky left-0 z-[1] text-left';

const so = (n: number) => formatNumberVN(n, { maxFractionDigits: 0 });
const THANG_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const thangHienTai = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const dichThang = (thang: string, delta: number) => {
  const [y, m] = thang.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
/** Thứ (0 = thứ 2 … 6 = chủ nhật) của 'YYYY-MM-DD'. */
const thuIndex = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};

/** Tab «Suất cơm tăng ca tháng» cho kế toán: ngày × nhà sơ chế, chốt tháng từng nhà. */
const SuatComThangTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get('thang');
  const thang = raw && THANG_RE.test(raw) ? raw : thangHienTai();
  const perms = useTangCaPermissions();
  const { ngays, cot, nguon, isLoading, isError } = useSuatComThang(thang);
  const caiDat = useCaiDatTangCa();
  const chotM = useChotSuatComThang();
  const moChotM = useMoChotSuatComThang();
  const confirm = useConfirmStore((s) => s.confirm);
  const [moCaiDat, setMoCaiDat] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);

  const [y, m] = thang.split('-');
  const thangHienThi = `${m}/${y}`;
  const tongNgay = ngays.map((_, i) => cot.reduce((s, c) => s + (c.ngay[i]?.suat ?? 0), 0));
  const tongSuat = cot.reduce((s, c) => s + c.tongSuat, 0);
  const tongTien = cot.reduce((s, c) => s + c.tongTien, 0);
  const coDonGiaBang0 = !caiDat.isPending && (caiDat.data ?? []).every((x) => x.don_gia_suat_com <= 0);
  const canChot = cot.filter((c) => !c.daChot && c.tongSuat > 0);
  /** Tháng chưa hết thì không chốt: chốt sẽ khoá phiếu OT các ngày còn lại của tháng. */
  const thangChuaHet = thang >= thangHienTai();

  const setThang = (next: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('thang', next);
        return p;
      },
      { replace: true }
    );

  const moTongHopNgay = (ngay: string) => setSearchParams(() => new URLSearchParams({ tab: 'tong-hop', ngay }));

  const hoiChot = () => {
    const tien = canChot.reduce((s, c) => s + c.tongTien, 0);
    const chuaDuyet = canChot.reduce((s, c) => s + c.tongSuatChuaDuyet, 0);
    confirm({
      title: t('tangCa.suatCom.chotTieuDe', { thang: thangHienThi }),
      message: (
        <div className="space-y-2">
          <p>{t('tangCa.suatCom.chotNoiDung', { soNha: canChot.length, tien: so(tien) })}</p>
          {chuaDuyet > 0 && (
            <p className="text-amber-600 dark:text-amber-400">{t('tangCa.suatCom.chotCanhBao', { n: chuaDuyet })}</p>
          )}
        </div>
      ),
      confirmText: t('tangCa.suatCom.chotThang'),
      onConfirm: () =>
        chotM
          .mutateAsync({ thang, farms: canChot.map((c) => ({ idChiNhanh: c.idChiNhanh, chiTiet: c.ngay })) })
          .then(() => undefined),
    });
  };

  const hoiMoChot = (c: DongSuatComFarm) =>
    confirm({
      title: t('tangCa.suatCom.moChotTieuDe', { farm: c.tenChiNhanh, thang: thangHienThi }),
      message: t('tangCa.suatCom.moChotNoiDung'),
      variant: 'danger',
      confirmText: t('tangCa.suatCom.moChot'),
      onConfirm: () => moChotM.mutateAsync({ thang, idChiNhanh: c.idChiNhanh }).then(() => undefined),
    });

  const xuat = async () => {
    setDangXuat(true);
    try {
      await xuatExcelSuatComThang({ thang, ngays, cot });
    } catch (err) {
      toast.error(formatDbError(err));
    } finally {
      setDangXuat(false);
    }
  };

  const renderBody = () => {
    if (isLoading) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (isError) return <ErrorState onRetry={() => nguon.refetch()} />;
    if (cot.length === 0) return <EmptyState title={t('tangCa.tuan.chuaCoFarm')} />;
    return (
      <div className={cn('flex flex-col gap-3 transition-opacity', nguon.isFetching && 'opacity-60')}>
        {coDonGiaBang0 && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>{t('tangCa.suatCom.chuaCoDonGia')}</span>
          </div>
        )}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground align-bottom">
                <th className={cn(thL, colDinh, 'bg-muted')}>{t('tangCa.col.ngay')}</th>
                {cot.map((c) => (
                  <th key={c.idChiNhanh} className={th}>
                    {c.tenChiNhanh}
                  </th>
                ))}
                <th className={th}>{t('tangCa.suatCom.tongSuatNgay')}</th>
              </tr>
            </thead>
            <tbody>
              {ngays.map((d, i) => {
                const cuoiTuan = thuIndex(d) >= 5;
                return (
                  <tr key={d} className={cn('border-b border-border/60', cuoiTuan && 'bg-muted/30')}>
                    <td className={cn('px-3 py-1.5 whitespace-nowrap bg-card', colDinh, cuoiTuan && 'text-rose-600 dark:text-rose-400')}>
                      <span className="tabular-nums font-medium">
                        {d.slice(8, 10)}/{d.slice(5, 7)}
                      </span>{' '}
                      <span className="text-xs text-muted-foreground">{t(`tangCa.thu.${thuIndex(d)}`)}</span>
                    </td>
                    {cot.map((c) => {
                      const o = c.ngay[i];
                      const suat = o?.suat ?? 0;
                      const chuaDuyet = o?.suatChuaDuyet ?? 0;
                      const trong = suat === 0 && chuaDuyet === 0;
                      return (
                        <td
                          key={c.idChiNhanh}
                          className={cn(td, 'py-1.5', !trong && 'cursor-pointer hover:bg-primary/5')}
                          onClick={trong ? undefined : () => moTongHopNgay(d)}
                          title={chuaDuyet > 0 ? t('tangCa.suatCom.chuaDuyetTip', { n: chuaDuyet }) : undefined}
                        >
                          {suat > 0 ? so(suat) : <span className="text-muted-foreground/50">·</span>}
                          {chuaDuyet > 0 && (
                            <span className="ml-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                              {t('tangCa.suatCom.chuaDuyetNhan', { n: chuaDuyet })}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className={cn(td, 'py-1.5 font-semibold')}>{tongNgay[i] > 0 ? so(tongNgay[i]) : '·'}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/60 font-semibold">
                <td className={cn('px-3 py-2 bg-muted whitespace-nowrap', colDinh)}>{t('tangCa.suatCom.tongSuat')}</td>
                {cot.map((c) => (
                  <td key={c.idChiNhanh} className={td}>
                    {so(c.tongSuat)}
                  </td>
                ))}
                <td className={td}>{so(tongSuat)}</td>
              </tr>
              <tr className="bg-muted/40">
                <td className={cn('px-3 py-2 bg-muted whitespace-nowrap', colDinh)}>{t('tangCa.suatCom.donGia')}</td>
                {cot.map((c) => {
                  const g = donGiaMotMuc(c.ngay);
                  return (
                    <td key={c.idChiNhanh} className={td}>
                      {g === 'nhieu' ? t('tangCa.suatCom.nhieuMuc') : g == null ? '—' : so(g)}
                    </td>
                  );
                })}
                <td />
              </tr>
              <tr className="bg-muted/60 font-semibold">
                <td className={cn('px-3 py-2 bg-muted whitespace-nowrap', colDinh)}>{t('tangCa.suatCom.thanhTien')}</td>
                {cot.map((c) => (
                  <td key={c.idChiNhanh} className={td}>
                    {so(c.tongTien)}
                  </td>
                ))}
                <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{so(tongTien)}</td>
              </tr>
              <tr className="border-t border-border">
                <td className={cn('px-3 py-2 bg-card whitespace-nowrap font-medium', colDinh)}>{t('tangCa.suatCom.trangThaiChot')}</td>
                {cot.map((c) => (
                  <td key={c.idChiNhanh} className="px-3 py-2 text-right align-top">
                    {c.daChot ? (
                      <div className="flex flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          <Lock size={12} />
                          {t('tangCa.suatCom.daChotLuc', { luc: formatDateTime(c.tgChot) })}
                        </span>
                        {perms.canMoChot && (
                          <Button variant="outline" size="sm" onClick={() => hoiMoChot(c)} disabled={moChotM.isPending}>
                            <LockOpen size={14} />
                            <span className="ml-1">{t('tangCa.suatCom.moChot')}</span>
                          </Button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground whitespace-nowrap">{t('tangCa.suatCom.chuaChot')}</span>
                    )}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="text-caption text-muted-foreground">{t('tangCa.suatCom.ghiChu')}</p>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{t('tangCa.suatCom.tieuDe')}</h2>
          <p className="text-xs text-muted-foreground">{t('tangCa.suatCom.nhanThang', { thang: thangHienThi })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setThang(dichThang(thang, -1))} aria-label={t('tangCa.suatCom.thangTruoc')}>
            <ChevronLeft size={16} />
          </Button>
          <input
            type="month"
            value={thang}
            onChange={(e) => THANG_RE.test(e.target.value) && setThang(e.target.value)}
            aria-label={t('tangCa.suatCom.thang')}
            className="h-9 w-[150px] px-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
          />
          <Button variant="outline" size="sm" onClick={() => setThang(dichThang(thang, 1))} aria-label={t('tangCa.suatCom.thangSau')}>
            <ChevronRight size={16} />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setThang(thangHienTai())} disabled={thang === thangHienTai()}>
            {t('tangCa.suatCom.thangNay')}
          </Button>
          {perms.canCaiDat && (
            <Button variant="outline" size="sm" onClick={() => setMoCaiDat(true)}>
              <Settings size={16} />
              <span className="ml-1">{t('tangCa.suatCom.caiDat')}</span>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={xuat} disabled={isLoading || cot.length === 0 || dangXuat}>
            <Download size={16} />
            <span className="ml-1">{t('tangCa.tuan.xuatExcel')}</span>
          </Button>
          {perms.canChotThang && (
            <Button
              size="sm"
              onClick={hoiChot}
              disabled={isLoading || thangChuaHet || canChot.length === 0 || chotM.isPending}
              title={thangChuaHet ? t('tangCa.suatCom.chuaHetThang') : undefined}
            >
              <Lock size={16} />
              <span className="ml-1">{t('tangCa.suatCom.chotThang')}</span>
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4">{renderBody()}</div>
      {moCaiDat && <CaiDatTangCaDialog onClose={() => setMoCaiDat(false)} />}
    </div>
  );
};

export default SuatComThangTab;
