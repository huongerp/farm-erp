import React, { lazy, Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Boxes, CircleDollarSign, FolderOpen } from 'lucide-react';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import { formatNumberVN } from '../../../../lib/utils';
import { tongHopTheoLoaiLoi } from '../core/kpi';
import { theoNhan, theoTuan } from '../core/thong-ke';
import { usePakhBaoCao } from '../hooks/use-pakh-bao-cao';
import KyBaoCaoToolbar from './KyBaoCaoToolbar';

const ThongKeCharts = lazy(() => import('./ThongKeCharts'));

const ThongKeTab: React.FC = () => {
  const { t } = useTranslation();
  const bc = usePakhBaoCao();

  const tong = useMemo(() => {
    const vuMo = new Set<string>();
    const vu = new Set<string>();
    let loi = 0;
    let usd = 0;
    for (const d of bc.dong) {
      vu.add(d.id_vu_viec);
      if (d.trang_thai !== 'hoan_tat') vuMo.add(d.id_vu_viec);
      loi += d.sl_thung_loi;
      usd += d.boi_thuong_usd;
    }
    return { soVu: vu.size, soVuMo: vuMo.size, loi, usd: Math.round(usd * 100) / 100 };
  }, [bc.dong]);

  const loaiLoi = useMemo(() => tongHopTheoLoaiLoi(bc.dong).rows.sort((a, b) => b.thung_loi - a.thung_loi), [bc.dong]);
  const tuan = useMemo(() => theoTuan(bc.dong), [bc.dong]);
  const nhom = useMemo(() => theoNhan(bc.dong, 'ten_nhom_nguyen_nhan', t('phanAnhKhachHang.stats.khongRo')), [bc.dong, t]);
  const khach = useMemo(() => theoNhan(bc.dong, 'khach_hang', t('phanAnhKhachHang.stats.khongRo')), [bc.dong, t]);

  const cards = [
    { title: t('phanAnhKhachHang.stats.soVu'), value: formatNumberVN(tong.soVu, { maxFractionDigits: 0 }), icon: AlertTriangle, className: 'bg-primary/10 text-primary border-primary/20' },
    { title: t('phanAnhKhachHang.stats.thungLoi'), value: formatNumberVN(tong.loi, { maxFractionDigits: 0 }), icon: Boxes, className: 'bg-rose-500/10 text-rose-700 border-rose-500/20' },
    { title: t('phanAnhKhachHang.stats.boiThuongUsd'), value: formatNumberVN(tong.usd, { maxFractionDigits: 2 }), icon: CircleDollarSign, className: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20' },
    { title: t('phanAnhKhachHang.stats.vuDangMo'), value: formatNumberVN(tong.soVuMo, { maxFractionDigits: 0 }), icon: FolderOpen, className: 'bg-amber-500/10 text-amber-700 border-amber-500/20' },
  ];

  return (
    <div className="flex flex-col h-full">
      <KyBaoCaoToolbar preset={bc.preset} customFrom={bc.customFrom} customEnd={bc.customEnd} onChange={bc.setKy} />
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar print:overflow-visible">
        <div className="p-3 sm:p-4 pb-4 space-y-4">
          {bc.isError ? (
            <p className="text-sm text-destructive">{t('phanAnhKhachHang.loadError')}</p>
          ) : bc.isLoading ? (
            <LoadingSpinnerWithText text={t('common.loading')} centered />
          ) : bc.dong.length === 0 ? (
            <EmptyState title={t('phanAnhKhachHang.kpi.noData')} description={t('phanAnhKhachHang.kpi.noDataHint')} />
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {cards.map((c) => (
                  <div key={c.title} className={`rounded-lg border p-2.5 sm:p-3 flex items-center gap-2.5 ${c.className}`}>
                    <div className="w-8 h-8 rounded-lg bg-white/50 dark:bg-black/10 flex items-center justify-center shrink-0">
                      <c.icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-2xs opacity-90 line-clamp-2 leading-tight">{c.title}</p>
                      <p className="text-lg font-bold tabular-nums mt-0.5">{c.value}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Suspense fallback={<LoadingSpinnerWithText text={t('common.loading')} className="py-8" centered />}>
                <ThongKeCharts theoTuan={tuan} loaiLoi={loaiLoi} theoNhom={nhom} theoKhach={khach} />
              </Suspense>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ThongKeTab;
