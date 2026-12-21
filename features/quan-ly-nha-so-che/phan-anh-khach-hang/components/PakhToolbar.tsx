import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag, Building2, Bug, Download, Calendar } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { DATE_RANGE_PRESETS, type DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import { THU_TU_TRANG_THAI, TRANG_THAI_META } from '../core/constants';
import type { usePhanAnhKhachHangStore } from '../store/usePhanAnhKhachHangStore';

type PakhStore = typeof usePhanAnhKhachHangStore;

interface Option {
  value: string;
  label: string;
}

interface Props {
  /** Store của tab đang dùng (Vụ việc hoặc Chi tiết lỗi) — cùng hình dạng bộ lọc. */
  useStore: PakhStore;
  farmOptions: Option[];
  loaiLoiOptions: Option[];
  selectedCount: number;
  canCreate?: boolean;
  /** Storage key cho Saved Views — tab Vụ việc / Chi tiết lỗi dùng store khác nhau. */
  viewsStorageKey?: string;
  onAdd?: () => void;
  /** Xoá các dòng đang chọn (chỉ tab Vụ việc). */
  onDeleteMany?: () => void;
  onExport?: () => void;
  exportDisabled?: boolean;
  /** Tab Chi tiết lỗi không nằm trên route gốc → có nút quay lại. */
  showBack?: boolean;
}

const PakhToolbar: React.FC<Props> = ({
  useStore,
  farmOptions,
  loaiLoiOptions,
  selectedCount,
  canCreate = false,
  viewsStorageKey = 'table-phan-anh-khach-hang',
  onAdd,
  onDeleteMany,
  onExport,
  exportDisabled = false,
  showBack = false,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useStore, viewsStorageKey);
  const searchTerm = useStore((s) => s.searchTerm);
  const commitSearchTerm = useStore((s) => s.commitSearchTerm);
  const filters = useStore((s) => s.filters);
  const setFilter = useStore((s) => s.setFilter);
  const clearSelection = useStore((s) => s.clearSelection);
  const columns = useStore((s) => s.columns);
  const toggleColumn = useStore((s) => s.toggleColumn);
  const reorderColumns = useStore((s) => s.reorderColumns);
  const resetColumns = useStore((s) => s.resetColumns);
  const resetColumnWidths = useStore((s) => s.resetColumnWidths);

  const { inputValue: searchInput, setInputValue: setSearchInput } = useSearchInputCommit({
    committedTerm: searchTerm,
    commit: commitSearchTerm,
  });

  const datePreset = filters.datePreset ?? 'all';
  const customFrom = filters.customDateFrom ?? '';
  const customEnd = filters.customDateEnd ?? '';
  const dateActive = datePreset !== 'all' || !!customFrom.trim() || !!customEnd.trim();
  const dateLabel = useMemo(
    () =>
      getDateRangeFromPreset(
        datePreset as DateRangePresetId,
        customFrom ? new Date(customFrom) : undefined,
        customEnd ? new Date(customEnd) : undefined
      ).label,
    [datePreset, customFrom, customEnd]
  );
  const presets = useMemo(() => DATE_RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label })), []);
  const dateValue: DateRangeValue = { preset: datePreset, customStart: customFrom, customEnd: customEnd };
  const onDateChange = (v: DateRangeValue) => {
    setFilter('datePreset', v.preset as DateRangePresetId);
    setFilter('customDateFrom', v.customStart);
    setFilter('customDateEnd', v.customEnd);
  };

  const statusOptions = useMemo(
    () => THU_TU_TRANG_THAI.map((tt) => ({ value: tt, label: t(TRANG_THAI_META[tt].labelKey) })),
    [t]
  );

  const activeFilterCount =
    (searchInput.trim() ? 1 : 0) +
    (filters.status.length > 0 ? 1 : 0) +
    (filters.farmIds.length > 0 ? 1 : 0) +
    (filters.loaiLoiIds.length > 0 ? 1 : 0) +
    (dateActive ? 1 : 0);

  const handleClearAll = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('farmIds', []);
    setFilter('loaiLoiIds', []);
    setFilter('datePreset', 'all');
    setFilter('customDateFrom', '');
    setFilter('customDateEnd', '');
  };

  const filterGroups = useMemo(
    () => [
      {
        key: 'status',
        label: t('phanAnhKhachHang.col.trangThai'),
        icon: Tag,
        options: statusOptions,
        value: filters.status,
        onChange: (val: string[]) => setFilter('status', val),
      },
      {
        key: 'farmIds',
        label: t('phanAnhKhachHang.filters.farmChiuTn'),
        icon: Building2,
        options: farmOptions,
        value: filters.farmIds,
        onChange: (val: string[]) => setFilter('farmIds', val),
      },
      {
        key: 'loaiLoiIds',
        label: t('phanAnhKhachHang.col.loaiLoi'),
        icon: Bug,
        options: loaiLoiOptions,
        value: filters.loaiLoiIds,
        onChange: (val: string[]) => setFilter('loaiLoiIds', val),
      },
    ],
    [t, statusOptions, farmOptions, loaiLoiOptions, filters.status, filters.farmIds, filters.loaiLoiIds, setFilter]
  );

  const filterItems: FilterChipItem[] = [
    { kind: 'group', group: filterGroups[0], className: 'w-full sm:w-[160px]' },
    { kind: 'group', group: filterGroups[1], className: 'w-full sm:w-[170px]' },
    { kind: 'group', group: filterGroups[2], className: 'w-full sm:w-[160px]' },
    {
      kind: 'custom',
      key: 'dateRange',
      node: (
        <DateRangePicker
          presets={presets}
          value={dateValue}
          onChange={onDateChange}
          displayLabel={dateLabel}
          placeholder={t('phanAnhKhachHang.filters.ngayNhan')}
          className="w-full sm:w-auto"
        />
      ),
    },
  ];

  const mobileFilterExtra = (
    <MobileFilterField label={t('phanAnhKhachHang.filters.ngayNhan')} icon={Calendar} active={dateActive}>
      <DateRangePicker inline presets={presets} value={dateValue} onChange={onDateChange} />
    </MobileFilterField>
  );

  const exportBtn = onExport ? (
    <Tooltip content={t('common.export')} placement="bottom">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onExport}
        disabled={exportDisabled}
        className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
        aria-label={t('common.export')}
      >
        <Download className="w-4 h-4" />
      </Button>
    </Tooltip>
  ) : null;

  const actions = (
    <>
      {exportBtn && <div className="hidden sm:flex items-center gap-2">{exportBtn}</div>}
      {canCreate && onAdd ? (
        <Button
          onClick={onAdd}
          size="sm"
          className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">{t('common.addNew')}</span>
        </Button>
      ) : null}
    </>
  );

  const mobileActions = onExport
    ? [{ key: 'export', label: t('common.export'), icon: Download, onClick: onExport, description: '' }]
    : undefined;

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      onDeleteMany={onDeleteMany}
      actions={actions}
      bulkActions={exportBtn}
      filters={<ResponsiveFilterChips items={filterItems} />}
      filterGroups={filterGroups}
      mobileFilterExtra={mobileFilterExtra}
      mobileFilterExtraCount={dateActive ? 1 : 0}
      mobileActions={mobileActions}
      onAdd={canCreate ? onAdd : undefined}
      showBack={showBack}
      activeFilterCount={activeFilterCount}
      onClearAllFilters={handleClearAll}
      columns={columns}
      onToggleColumn={toggleColumn}
      onReorderColumns={reorderColumns}
      onResetColumns={resetColumns}
      onResetColumnWidths={resetColumnWidths}
    />
  );
};

export default PakhToolbar;
