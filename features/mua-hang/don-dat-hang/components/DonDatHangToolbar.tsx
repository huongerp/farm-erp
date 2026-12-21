import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag, Building2, Warehouse, User, Download, Calendar } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { DATE_RANGE_PRESETS, type DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import { useDonDatHangStore } from '../store/useDonDatHangStore';
import type { DonDatHang } from '../core/types';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import type { DoiTacRefLite } from '../../../kho-van/danh-sach-doi-tac/services/doi-tac-service';
import type { EmployeeRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { TRANG_THAI_DON_DAT_HANG, TRANG_THAI_KEY } from '../core/constants';

interface Props {
  data: DonDatHang[];
  supplierList: DoiTacRefLite[];
  khoList: Kho[];
  employees: EmployeeRef[];
  selectedCount: number;
  onAdd: () => void;
  onDeleteMany: () => void;
  /** Xuất danh sách (ExportDialog) — tab Danh sách bắt buộc truyền; giống Phiếu kho. */
  onExport: () => void;
  canCreate?: boolean;
  canDelete?: boolean;
  /** fromRows: đếm từ `data`. unweighted: chip luôn hiện khi danh sách chỉ một trang server. */
  chipCountsMode?: 'fromRows' | 'unweighted';
  /** Nút bulk riêng của module (duyệt/hủy hàng loạt), hiện cạnh nút Xóa khi có dòng được chọn. */
  bulkActions?: React.ReactNode;
}

const DonDatHangToolbar: React.FC<Props> = ({
  data,
  supplierList,
  khoList,
  employees,
  selectedCount,
  onAdd,
  onDeleteMany,
  onExport,
  canCreate = true,
  canDelete = true,
  chipCountsMode = 'fromRows',
  bulkActions,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useDonDatHangStore, 'table-don-dat-hang');
  const unweighted = chipCountsMode === 'unweighted';
  const searchTerm = useDonDatHangStore((s) => s.searchTerm);
  const commitSearchTerm = useDonDatHangStore((s) => s.commitSearchTerm);
  const filters = useDonDatHangStore((s) => s.filters);
  const setFilter = useDonDatHangStore((s) => s.setFilter);
  const clearSelection = useDonDatHangStore((s) => s.clearSelection);
  const columns = useDonDatHangStore((s) => s.columns);
  const toggleColumn = useDonDatHangStore((s) => s.toggleColumn);
  const reorderColumns = useDonDatHangStore((s) => s.reorderColumns);
  const resetColumns = useDonDatHangStore((s) => s.resetColumns);
  const resetColumnWidths = useDonDatHangStore((s) => s.resetColumnWidths);

  const { inputValue: searchInput, setInputValue: setSearchInput } = useSearchInputCommit({
    committedTerm: searchTerm,
    commit: commitSearchTerm,
  });

  const datePreset = filters.datePreset ?? 'all';
  const customDateFrom = filters.customDateFrom ?? '';
  const customDateEnd = filters.customDateEnd ?? '';
  const dateFilterActive = datePreset !== 'all' || !!customDateFrom.trim() || !!customDateEnd.trim();
  const dateRangeLabel = useMemo(
    () =>
      getDateRangeFromPreset(
        datePreset,
        customDateFrom ? new Date(customDateFrom) : undefined,
        customDateEnd ? new Date(customDateEnd) : undefined
      ).label,
    [datePreset, customDateFrom, customDateEnd]
  );
  const dateRangePickerPresets = useMemo(() => DATE_RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label })), []);
  const dateValue: DateRangeValue = { preset: datePreset, customStart: customDateFrom, customEnd: customDateEnd };
  const onDateChange = (v: DateRangeValue) => {
    setFilter('datePreset', v.preset as DateRangePresetId);
    setFilter('customDateFrom', v.customStart);
    setFilter('customDateEnd', v.customEnd);
  };

  const statusOptions = useMemo(
    () =>
      TRANG_THAI_DON_DAT_HANG.map((s) => ({
        value: s,
        label: t(`donDatHang.status.${TRANG_THAI_KEY[s]}`),
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === s).length,
      })),
    [data, t, unweighted]
  );

  const supplierOptions = useMemo(
    () =>
      supplierList.map((d) => ({
        value: d.id,
        label: d.ten_ncc,
        count: unweighted ? 1 : data.filter((x) => x.id_nha_cung_cap === d.id).length,
      })),
    [supplierList, data, unweighted]
  );

  const khoOptions = useMemo(
    () =>
      khoList.map((k) => ({
        value: k.id,
        label: k.ten_kho,
        count: unweighted ? 1 : data.filter((x) => x.id_kho_nhan === k.id).length,
      })),
    [khoList, data, unweighted]
  );

  const buyerOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: e.ho_ten,
        count: unweighted ? 1 : data.filter((x) => x.id_nguoi_dat === e.id).length,
      })),
    [employees, data, unweighted]
  );

  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      (filters.status?.length ?? 0) +
      (filters.nhaCungCapIds?.length ?? 0) +
      (filters.khoNhanIds?.length ?? 0) +
      (filters.nguoiDatIds?.length ?? 0) +
      (dateFilterActive ? 1 : 0),
    [searchInput, filters.status, filters.nhaCungCapIds, filters.khoNhanIds, filters.nguoiDatIds, dateFilterActive]
  );

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('nhaCungCapIds', []);
    setFilter('khoNhanIds', []);
    setFilter('nguoiDatIds', []);
    setFilter('datePreset', 'all');
    setFilter('customDateFrom', '');
    setFilter('customDateEnd', '');
  };

  const mobileActions = useMemo(
    () => [
      {
        key: 'export',
        label: t('common.export'),
        icon: Download,
        onClick: onExport,
        description: '',
      },
    ],
    [onExport, t]
  );

  /** Khi chọn dòng: GenericToolbar ẩn primary-actions — giữ export trong bulk (giống cần thấy nút). */
  const bulkExport = useMemo(
    () => (
      <Tooltip content={t('common.export')} placement="bottom">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onExport}
          className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-8 w-8 sm:w-auto sm:px-2.5 p-0 sm:p-0 inline-flex items-center justify-center gap-1.5 border-border text-muted-foreground hover:bg-muted/50"
          aria-label={t('common.export')}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline text-xs font-medium pr-0.5">{t('common.export')}</span>
        </Button>
      </Tooltip>
    ),
    [onExport, t]
  );

  const filterGroups = useMemo(
    () => [
      {
        key: 'status',
        label: t('common.status'),
        icon: Tag,
        options: statusOptions,
        value: filters.status ?? [],
        onChange: (val: string[]) => setFilter('status', val),
      },
      {
        key: 'nhaCungCapIds',
        label: t('donDatHang.form.supplier'),
        icon: Building2,
        options: supplierOptions,
        value: filters.nhaCungCapIds ?? [],
        onChange: (val: string[]) => setFilter('nhaCungCapIds', val),
      },
      {
        key: 'khoNhanIds',
        label: t('donDatHang.form.warehouse'),
        icon: Warehouse,
        options: khoOptions,
        value: filters.khoNhanIds ?? [],
        onChange: (val: string[]) => setFilter('khoNhanIds', val),
      },
      {
        key: 'nguoiDatIds',
        label: t('donDatHang.form.buyer'),
        icon: User,
        options: buyerOptions,
        value: filters.nguoiDatIds ?? [],
        onChange: (val: string[]) => setFilter('nguoiDatIds', val),
      },
    ],
    [
      t,
      statusOptions,
      supplierOptions,
      khoOptions,
      buyerOptions,
      filters.status,
      filters.nhaCungCapIds,
      filters.khoNhanIds,
      filters.nguoiDatIds,
      setFilter,
    ]
  );

  const filterItems: FilterChipItem[] = [
    { kind: 'group', group: filterGroups[0], className: 'w-full sm:w-[140px]' },
    {
      kind: 'custom',
      key: 'dateRange',
      node: (
        <DateRangePicker
          presets={dateRangePickerPresets}
          value={dateValue}
          onChange={onDateChange}
          displayLabel={dateRangeLabel}
          placeholder={t('donDatHang.filters.orderDate')}
          className="w-full sm:w-auto"
        />
      ),
    },
    ...filterGroups.slice(1).map(
      (g): FilterChipItem => ({ kind: 'group', group: g, className: 'w-full sm:w-[160px]' })
    ),
  ];

  // Bảng lọc mobile chỉ có các nhóm chọn — bù khoảng ngày của desktop.
  const mobileFilterExtra = (
    <MobileFilterField label={t('donDatHang.filters.orderDate')} icon={Calendar} active={dateFilterActive}>
      <DateRangePicker inline presets={dateRangePickerPresets} value={dateValue} onChange={onDateChange} />
    </MobileFilterField>
  );

  /** Mobile: nút export cạnh ô tìm; desktop: nút export trong hàng actions (giống Phiếu kho). */
  const searchTrailingExport = (
    <Tooltip content={t('common.export')} placement="bottom">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onExport}
        className="sm:hidden shrink-0 inline-flex min-h-[44px] min-w-[44px] h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
        aria-label={t('common.export')}
      >
        <Download className="w-4 h-4" />
      </Button>
    </Tooltip>
  );

  const renderActions = (
    <>
      <div className="hidden sm:flex items-center gap-2">
        <Tooltip content={t('common.export')} placement="bottom">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExport}
            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 lg:w-auto p-0 lg:px-2.5 gap-1.5 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
            aria-label={t('common.export')}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline text-xs font-medium">{t('common.export')}</span>
          </Button>
        </Tooltip>
      </div>
      {canCreate ? (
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

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      onDeleteMany={canDelete ? onDeleteMany : undefined}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActions}
      bulkActions={
        <>
          {bulkActions}
          {bulkExport}
        </>
      }
      filters={<ResponsiveFilterChips items={filterItems} />}
      filterGroups={filterGroups}
      mobileFilterExtra={mobileFilterExtra}
      mobileFilterExtraCount={dateFilterActive ? 1 : 0}
      mobileActions={mobileActions}
      searchTrailing={searchTrailingExport}
      onAdd={canCreate ? onAdd : undefined}
      showBack
      activeFilterCount={activeFilterCount}
      onClearAllFilters={handleClearAllFilters}
      columns={columns}
      onToggleColumn={toggleColumn}
      onReorderColumns={reorderColumns}
      onResetColumns={resetColumns}
      onResetColumnWidths={resetColumnWidths}
    />
  );
};

export default DonDatHangToolbar;
