import React, { useMemo, lazy, Suspense, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, BarChart3, CheckCircle2, Eye, Lock, AlertCircle, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import DateRangePicker from '../../../../components/ui/DateRangePicker';
import { MobileFilterField, type FilterGroup } from '../../../../components/ui/MobileFilterSheet';
import { useThongKeSanXuat } from '../hooks/use-thong-ke-san-xuat';
import { useThongKeSanXuatPermissions } from '../core/permissions';
import { DATE_PRESETS, DEFAULT_DATE_PRESET } from '../core/compute';
import { useThongKeSanXuatStats } from './stats/useThongKeSanXuatStats';
import {
  exportThongKeSanXuatToPDF,
  exportThongKeSanXuatToXLSX,
  printThongKeSanXuat,
} from '../utils/export-thong-ke-san-xuat';
import ThongKeSanXuatSummaryCards from './ThongKeSanXuatSummaryCards';
import ThongKeSanXuatTable from './ThongKeSanXuatTable';
import ThongKeSanXuatCards from './ThongKeSanXuatCards';
import StatsToolbar from './stats/StatsToolbar';
import StatsTables from './stats/StatsTables';

/** Desktop: nhóm lọc ít dùng luôn nằm trong nút Filter (MobileFilterSheet vẫn đủ nhóm). */
const LUON_VAO_FILTER = ['tt_bcsc'];

const StatsCharts = lazy(() => import('./stats/StatsCharts'));

const ThongKeSanXuatPage: React.FC = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { canView, isLoading: permLoading } = useThongKeSanXuatPermissions();

  const {
    isLoading,
    isError,
    filteredRows,
    allRows,
    summary,
    activeFilterCount,
    chiNhanhOptions,
    dateRange,
    setDateRange,
    chiNhanhIds,
    setChiNhanhIds,
    kpiFilter,
    setKpiFilter,
    hienThiFilter,
    setHienThiFilter,
    trangThaiBcncFilter,
    setTrangThaiBcncFilter,
    trangThaiBcscFilter,
    setTrangThaiBcscFilter,
    resetFilters,
  } = useThongKeSanXuat();

  const stats = useThongKeSanXuatStats(filteredRows);

  // ── Period label for export ───────────────────────────────────────────────
  const periodLabel = useMemo(() => {
    if (dateRange.preset === 'all') return 'Toàn bộ dữ liệu';
    const preset = DATE_PRESETS.find((p) => p.id === dateRange.preset);
    if (preset && dateRange.preset !== 'custom') return preset.label;
    const from = dateRange.customStart ? dateRange.customStart.split('-').reverse().join('/') : '';
    const to = dateRange.customEnd ? dateRange.customEnd.split('-').reverse().join('/') : '';
    if (from && to) return `${from} – ${to}`;
    return from || to || 'Toàn bộ';
  }, [dateRange]);

  const handleExportXLSX = useCallback(async () => {
    if (filteredRows.length === 0) { toast.info(t('thongKeSanXuat.page.exportEmpty')); return; }
    try {
      await exportThongKeSanXuatToXLSX(summary, stats, periodLabel, filteredRows);
      toast.success(t('thongKeSanXuat.page.exportXlsxOk'));
    } catch { toast.error(t('thongKeSanXuat.page.exportXlsxFail')); }
  }, [filteredRows, summary, stats, periodLabel, t]);

  const handleExportPDF = useCallback(async () => {
    if (filteredRows.length === 0) { toast.info(t('thongKeSanXuat.page.exportEmpty')); return; }
    try {
      await exportThongKeSanXuatToPDF(summary, stats, periodLabel, filteredRows);
      toast.success(t('thongKeSanXuat.page.exportPdfOk'));
    } catch { toast.error(t('thongKeSanXuat.page.exportPdfFail')); }
  }, [filteredRows, summary, stats, periodLabel, t]);

  const handlePrint = useCallback(() => {
    if (filteredRows.length === 0) { toast.info(t('thongKeSanXuat.page.printEmpty')); return; }
    printThongKeSanXuat(summary, stats, periodLabel, filteredRows);
  }, [filteredRows, summary, stats, periodLabel, t]);

  // ── Option lists ─────────────────────────────────────────────────────────

  const chiNhanhMsOptions = useMemo(
    () => chiNhanhOptions.map((o) => ({ value: o.id, label: o.ten })),
    [chiNhanhOptions]
  );

  const kpiOptions = useMemo(
    () => [
      { value: 'dat', label: t('thongKeSanXuat.filter.kpiDat') },
      { value: 'khong_dat', label: t('thongKeSanXuat.filter.kpiKhongDat') },
    ],
    [t]
  );

  const hienThiOptions = useMemo(
    () => [
      { value: 'du_3bc', label: t('thongKeSanXuat.filter.hienThiDu3Bc') },
      { value: 'thieu_bc', label: t('thongKeSanXuat.filter.hienThiThieuBc') },
    ],
    [t]
  );

  const trangThaiOptions = useMemo(
    () => [
      { value: 'mo', label: t('thongKeSanXuat.filter.mo') },
      { value: 'khoa', label: t('thongKeSanXuat.filter.khoa') },
    ],
    [t]
  );

  // ── Filter groups for mobile sheet ───────────────────────────────────────

  const filterGroups: FilterGroup[] = useMemo(
    () => [
      { key: 'chi_nhanh', label: t('thongKeSanXuat.filter.chiNhanh'), icon: Building2, options: chiNhanhMsOptions, value: chiNhanhIds, onChange: setChiNhanhIds },
      { key: 'kpi', label: 'KPI', icon: CheckCircle2, options: kpiOptions, value: kpiFilter, onChange: setKpiFilter },
      { key: 'hien_thi', label: t('thongKeSanXuat.filter.hienThi'), icon: Eye, options: hienThiOptions, value: hienThiFilter, onChange: setHienThiFilter },
      { key: 'tt_bcnc', label: t('thongKeSanXuat.filter.trangThaiBcnc'), icon: Lock, options: trangThaiOptions, value: trangThaiBcncFilter, onChange: setTrangThaiBcncFilter },
      { key: 'tt_bcsc', label: t('thongKeSanXuat.filter.trangThaiBcsc'), icon: Lock, options: trangThaiOptions, value: trangThaiBcscFilter, onChange: setTrangThaiBcscFilter },
    ],
    [chiNhanhMsOptions, chiNhanhIds, setChiNhanhIds, kpiOptions, kpiFilter, setKpiFilter, hienThiOptions, hienThiFilter, setHienThiFilter, trangThaiOptions, trangThaiBcncFilter, setTrangThaiBcncFilter, trangThaiBcscFilter, setTrangThaiBcscFilter, t]
  );

  // ── Desktop filter chips (single row) ───────────────────────────────────

  const [chiNhanhGroup, kpiGroup, hienThiGroup, ttBcncGroup, ttBcscGroup] = filterGroups;
  const filterItems: FilterChipItem[] = [
    {
      kind: 'custom',
      key: 'dateRange',
      node: (
        <DateRangePicker
          presets={DATE_PRESETS}
          value={dateRange}
          onChange={setDateRange}
          className="w-full sm:w-auto"
          customPresetId="custom"
        />
      ),
    },
    {
      kind: 'group',
      group: { ...chiNhanhGroup, label: t('thongKeSanXuat.filter.chiNhanhAll') },
      className: 'w-full sm:w-[160px]',
    },
    { kind: 'group', group: kpiGroup, className: 'w-full sm:w-[130px]' },
    { kind: 'group', group: hienThiGroup, className: 'w-full sm:w-[130px]' },
    { kind: 'group', group: ttBcncGroup, className: 'w-full sm:w-[110px]' },
    { kind: 'group', group: ttBcscGroup },
  ];

  const renderFilters = <ResponsiveFilterChips items={filterItems} luonVaoFilter={LUON_VAO_FILTER} />;

  const dateRangeActive = dateRange.preset !== DEFAULT_DATE_PRESET;
  const mobileFilterExtra = (
    <MobileFilterField label={t('thongKeSanXuat.filter.dateRange')} icon={Calendar} active={dateRangeActive}>
      <DateRangePicker inline presets={DATE_PRESETS} value={dateRange} onChange={setDateRange} customPresetId="custom" />
    </MobileFilterField>
  );

  // ── Guards ───────────────────────────────────────────────────────────────

  if (permLoading || isLoading) {
    return (
      <div className="flex flex-col h-full">
        <div className="shrink-0 py-3 px-3 sm:px-4 border-b border-border/50 bg-muted/20">
          <LoadingSpinnerWithText text={t('thongKeSanXuat.loading')} centered />
        </div>
        <div className="flex-1 p-3 sm:p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-card rounded-lg border border-border p-2.5 animate-pulse">
                <div className="h-12 bg-muted/60 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
        <AlertCircle size={36} className="opacity-40" />
        <p className="text-sm">{t('thongKeSanXuat.noPermission')}</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-24 gap-3 text-destructive">
        <AlertCircle size={36} className="opacity-60" />
        <p className="text-sm">{t('thongKeSanXuat.error')}</p>
      </div>
    );
  }

  const isEmpty = filteredRows.length === 0;

  return (
    <div className="flex flex-col h-full">
      <StatsToolbar
        className="static z-auto"
        filters={renderFilters}
        filterGroups={filterGroups}
        mobileFilterExtra={mobileFilterExtra}
        mobileFilterExtraCount={dateRangeActive ? 1 : 0}
        activeFilterCount={activeFilterCount}
        onClearFilters={resetFilters}
        onExportXLSX={handleExportXLSX}
        onExportPDF={handleExportPDF}
        onPrint={handlePrint}
      />

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        <div className="p-3 sm:p-4 pb-6 space-y-4">

          {/* Page title */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 size={16} className="text-primary opacity-70" />
              <h3 className="text-sm font-semibold text-primary">{t('thongKeSanXuat.title')}</h3>
              <span className="text-xs text-muted-foreground">
                {filteredRows.length !== allRows.length
                  ? t('thongKeSanXuat.page.ngayFiltered', { shown: filteredRows.length, total: allRows.length })
                  : t('thongKeSanXuat.page.ngayCount', { count: allRows.length })}
              </span>
            </div>
            <span className="text-xs bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-full px-2 py-0.5 tabular-nums">
              <span className="font-semibold">{summary.ngayDu3Bc}</span> {t('thongKeSanXuat.summary.ngayDu3Bc')}
            </span>
          </div>

          {isEmpty ? (
            <EmptyState
              title={t('thongKeSanXuat.table.empty')}
              description={activeFilterCount > 0 ? t('thongKeSanXuat.page.clearFilterHint') : undefined}
              action={
                activeFilterCount > 0 ? (
                  <button type="button" onClick={resetFilters} className="text-sm font-medium text-primary hover:underline">
                    {t('thongKeSanXuat.filter.clearAll')}
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* ── Summary cards ─────────────────────────────────────── */}
              <ThongKeSanXuatSummaryCards summary={summary} />

              {/* ── Charts (lazy) ─────────────────────────────────────── */}
              <Suspense fallback={<LoadingSpinnerWithText text={t('thongKeSanXuat.page.loadingChart')} className="py-8" centered />}>
                <StatsCharts stats={stats} />
              </Suspense>

              {/* ── Aggregation tables ────────────────────────────────── */}
              <StatsTables stats={stats} />

              {/* ── Day-by-day detail table ───────────────────────────── */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                  {t('thongKeSanXuat.table.chiTietTheoNgay')}
                </p>
                {isMobile ? (
                  <ThongKeSanXuatCards rows={filteredRows} />
                ) : (
                  <ThongKeSanXuatTable rows={filteredRows} />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ThongKeSanXuatPage;
