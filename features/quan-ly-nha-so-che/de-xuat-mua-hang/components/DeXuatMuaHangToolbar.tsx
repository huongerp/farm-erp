import { useKhoBienThe } from '@/features/quan-ly-nha-so-che/kho-bien-the/KhoBienTheProvider';
import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag, Warehouse, User, UserCheck, Download, Calendar, CalendarClock } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { DATE_RANGE_PRESETS, type DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import { useDeXuatMuaHangStore } from '../store/useDeXuatMuaHangStore';
import type { DeXuatMuaHang } from '../core/types';
import { TRANG_THAI_CHO_DUYET, TRANG_THAI_DA_DUYET, TRANG_THAI_DOI_DUYET, TRANG_THAI_KHONG_DUYET } from '../core/constants';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import type { EmployeeRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';

interface Props {
  data: DeXuatMuaHang[];
  khoList: Kho[];
  employees: EmployeeRef[];
  currentUserId: string | null;
  selectedCount: number;
  onAdd: () => void;
  onDeleteMany: () => void;
  /** Xuất danh sách (ExportDialog) — bắt buộc tab Danh sách. */
  onExport: () => void;
  canCreate?: boolean;
  canDelete?: boolean;
  chipCountsMode?: 'fromRows' | 'unweighted';
  /** Nút bulk riêng của module (duyệt hàng loạt), hiện cạnh nút Xóa khi có dòng được chọn. */
  bulkActions?: React.ReactNode;
}

const DeXuatMuaHangToolbar: React.FC<Props> = ({
  data,
  khoList,
  employees,
  currentUserId,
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
  const { key: bienTheKey } = useKhoBienThe();
  const savedViewProps = useStoreSavedViews(useDeXuatMuaHangStore, `table-de-xuat-mua-hang-${bienTheKey}`);
  const unweighted = chipCountsMode === 'unweighted';
  const searchTerm = useDeXuatMuaHangStore((s) => s.searchTerm);
  const commitSearchTerm = useDeXuatMuaHangStore((s) => s.commitSearchTerm);
  const filters = useDeXuatMuaHangStore((s) => s.filters);
  const setFilter = useDeXuatMuaHangStore((s) => s.setFilter);
  const clearSelection = useDeXuatMuaHangStore((s) => s.clearSelection);
  const columns = useDeXuatMuaHangStore((s) => s.columns);
  const toggleColumn = useDeXuatMuaHangStore((s) => s.toggleColumn);
  const reorderColumns = useDeXuatMuaHangStore((s) => s.reorderColumns);
  const resetColumns = useDeXuatMuaHangStore((s) => s.resetColumns);
  const resetColumnWidths = useDeXuatMuaHangStore((s) => s.resetColumnWidths);

  const { inputValue: searchInput, setInputValue: setSearchInput } = useSearchInputCommit({
    committedTerm: searchTerm,
    commit: commitSearchTerm,
  });

  const datePreset = typeof filters.datePreset === 'string' ? filters.datePreset : 'all';
  const customDateFrom = typeof filters.customDateFrom === 'string' ? filters.customDateFrom : '';
  const customDateEnd = typeof filters.customDateEnd === 'string' ? filters.customDateEnd : '';
  const dateFilterActive = useMemo(
    () => datePreset !== 'all' || !!customDateFrom.trim() || !!customDateEnd.trim(),
    [datePreset, customDateFrom, customDateEnd]
  );
  const dateRangeLabel = useMemo(() => {
    const range = getDateRangeFromPreset(
      datePreset as DateRangePresetId,
      customDateFrom ? new Date(customDateFrom) : undefined,
      customDateEnd ? new Date(customDateEnd) : undefined
    );
    return range.label;
  }, [datePreset, customDateFrom, customDateEnd]);
  const dateRangePickerPresets = useMemo(() => DATE_RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label })), []);
  const dateValue: DateRangeValue = { preset: datePreset, customStart: customDateFrom, customEnd: customDateEnd };
  const onDateChange = (v: DateRangeValue) => {
    setFilter('datePreset', v.preset as DateRangePresetId);
    setFilter('customDateFrom', v.customStart);
    setFilter('customDateEnd', v.customEnd);
  };

  // Lọc theo cột Ngày cần — chip riêng, có tiền tố «Ngày cần:» để không trùng chữ với chip Ngày phiếu.
  const ngayCanPreset = typeof filters.ngayCanPreset === 'string' ? filters.ngayCanPreset : 'all';
  const ngayCanCustomFrom = typeof filters.ngayCanCustomFrom === 'string' ? filters.ngayCanCustomFrom : '';
  const ngayCanCustomEnd = typeof filters.ngayCanCustomEnd === 'string' ? filters.ngayCanCustomEnd : '';
  const ngayCanFilterActive = ngayCanPreset !== 'all' || !!ngayCanCustomFrom.trim() || !!ngayCanCustomEnd.trim();
  const ngayCanTitle = t('deXuatMuaHang.filters.ngayCan');
  const ngayCanLabel = useMemo(() => {
    if (!ngayCanFilterActive) return ngayCanTitle;
    const range = getDateRangeFromPreset(
      ngayCanPreset as DateRangePresetId,
      ngayCanCustomFrom ? new Date(ngayCanCustomFrom) : undefined,
      ngayCanCustomEnd ? new Date(ngayCanCustomEnd) : undefined
    );
    return range.label;
  }, [ngayCanFilterActive, ngayCanTitle, ngayCanPreset, ngayCanCustomFrom, ngayCanCustomEnd]);
  const ngayCanValue: DateRangeValue = {
    preset: ngayCanPreset,
    customStart: ngayCanCustomFrom,
    customEnd: ngayCanCustomEnd,
  };
  const onNgayCanChange = (v: DateRangeValue) => {
    setFilter('ngayCanPreset', v.preset as DateRangePresetId);
    setFilter('ngayCanCustomFrom', v.customStart);
    setFilter('ngayCanCustomEnd', v.customEnd);
  };

  const statusLen = filters.status?.length ?? 0;
  const noiDeXuatLen = filters.noiDeXuatIds?.length ?? 0;
  const nguoiDeXuatLen = filters.nguoiDeXuatIds?.length ?? 0;
  const nguoiDuyetLen = filters.nguoiDuyetIds?.length ?? 0;
  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      (statusLen > 0 ? 1 : 0) +
      (dateFilterActive ? 1 : 0) +
      (ngayCanFilterActive ? 1 : 0) +
      (noiDeXuatLen > 0 ? 1 : 0) +
      (nguoiDeXuatLen > 0 ? 1 : 0) +
      (nguoiDuyetLen > 0 ? 1 : 0),
    [searchInput, statusLen, dateFilterActive, ngayCanFilterActive, noiDeXuatLen, nguoiDeXuatLen, nguoiDuyetLen]
  );

  const mineCount = currentUserId ? data.filter((d) => d.id_nguoi_de_xuat === currentUserId).length : 0;
  const toApproveCount = currentUserId ? data.filter((d) => d.id_nguoi_duyet === currentUserId).length : 0;
  const showMineApproveCounts = !unweighted;

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('datePreset', 'all');
    setFilter('customDateFrom', '');
    setFilter('customDateEnd', '');
    setFilter('ngayCanPreset', 'all');
    setFilter('ngayCanCustomFrom', '');
    setFilter('ngayCanCustomEnd', '');
    setFilter('noiDeXuatIds', []);
    setFilter('nguoiDeXuatIds', []);
    setFilter('nguoiDuyetIds', []);
  };

  const filterMine = currentUserId && (filters.nguoiDeXuatIds ?? []).length === 1 && (filters.nguoiDeXuatIds ?? [])[0] === currentUserId;
  const filterToApprove = currentUserId && (filters.nguoiDuyetIds ?? []).length === 1 && (filters.nguoiDuyetIds ?? [])[0] === currentUserId;

  const toggleMine = () => {
    if (filterMine) setFilter('nguoiDeXuatIds', []);
    else if (currentUserId) setFilter('nguoiDeXuatIds', [currentUserId]);
  };
  const toggleToApprove = () => {
    if (filterToApprove) setFilter('nguoiDuyetIds', []);
    else if (currentUserId) setFilter('nguoiDuyetIds', [currentUserId]);
  };

  const statusOptions = useMemo(
    () => [
      {
        label: t('deXuatMuaHang.status.pending'),
        value: 'Pending',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_CHO_DUYET).length,
      },
      {
        label: t('deXuatMuaHang.status.waiting'),
        value: 'Waiting',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_DOI_DUYET).length,
      },
      {
        label: t('deXuatMuaHang.status.approved'),
        value: 'Approved',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_DA_DUYET).length,
      },
      {
        label: t('deXuatMuaHang.status.rejected'),
        value: 'Rejected',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_KHONG_DUYET).length,
      },
    ],
    [data, t, unweighted]
  );

  const noiDeXuatOptions = useMemo(
    () =>
      khoList.map((k) => ({
        value: k.id,
        label: k.ten_kho,
        count: unweighted ? 1 : data.filter((d) => d.id_noi_de_xuat === k.id).length,
      })),
    [khoList, data, unweighted]
  );

  const nguoiDeXuatOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: e.ho_ten,
        count: unweighted ? 1 : data.filter((d) => d.id_nguoi_de_xuat === e.id).length,
      })),
    [employees, data, unweighted]
  );

  const nguoiDuyetOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: e.ho_ten,
        count: unweighted ? 1 : data.filter((d) => d.id_nguoi_duyet === e.id).length,
      })),
    [employees, data, unweighted]
  );

  const exportIconButtonClass =
    'inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50';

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

  const bulkExport = useMemo(
    () => (
      <Tooltip content={t('common.export')} placement="bottom">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onExport}
          className={exportIconButtonClass}
          aria-label={t('common.export')}
        >
          <Download className="w-4 h-4" />
        </Button>
      </Tooltip>
    ),
    [exportIconButtonClass, onExport, t]
  );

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
        key: 'noiDeXuatIds',
        label: t('deXuatMuaHang.form.place'),
        icon: Warehouse,
        options: noiDeXuatOptions,
        value: filters.noiDeXuatIds ?? [],
        onChange: (val: string[]) => setFilter('noiDeXuatIds', val),
      },
      {
        key: 'nguoiDeXuatIds',
        label: t('deXuatMuaHang.form.requester'),
        icon: User,
        options: nguoiDeXuatOptions,
        value: filters.nguoiDeXuatIds ?? [],
        onChange: (val: string[]) => setFilter('nguoiDeXuatIds', val),
      },
      {
        key: 'nguoiDuyetIds',
        label: t('deXuatMuaHang.form.approver'),
        icon: UserCheck,
        options: nguoiDuyetOptions,
        value: filters.nguoiDuyetIds ?? [],
        onChange: (val: string[]) => setFilter('nguoiDuyetIds', val),
      },
    ],
    [
      t,
      statusOptions,
      noiDeXuatOptions,
      nguoiDeXuatOptions,
      nguoiDuyetOptions,
      filters.status,
      filters.noiDeXuatIds,
      filters.nguoiDeXuatIds,
      filters.nguoiDuyetIds,
      setFilter,
    ]
  );

  const mineToggleButton = (
    <button
      type="button"
      onClick={toggleMine}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
        filterMine
          ? 'bg-primary text-primary-foreground border-primary'
          : 'bg-card border-border text-muted-foreground hover:bg-muted'
      }`}
      title={t('deXuatMuaHang.filters.mineHint')}
    >
      <User className="w-3.5 h-3.5" />
      {t('deXuatMuaHang.tabs.mine')}
      {showMineApproveCounts && mineCount > 0 && (
        <span className="opacity-80">({mineCount})</span>
      )}
    </button>
  );
  const toApproveToggleButton = (
    <button
      type="button"
      onClick={toggleToApprove}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
        filterToApprove
          ? 'bg-primary text-primary-foreground border-primary'
          : 'bg-card border-border text-muted-foreground hover:bg-muted'
      }`}
      title={t('deXuatMuaHang.filters.toApproveHint')}
    >
      <UserCheck className="w-3.5 h-3.5" />
      {t('deXuatMuaHang.tabs.toApprove')}
      {showMineApproveCounts && toApproveCount > 0 && (
        <span className="opacity-80">({toApproveCount})</span>
      )}
    </button>
  );

  const toggleItems: FilterChipItem[] =
    currentUserId
      ? [
          {
            kind: 'custom',
            // Hai nút gạt đi liền nhau, tính chung một chỗ trong giới hạn chip.
            key: 'mineToApprove',
            node: (
              <div className="flex items-center gap-1.5">
                {mineToggleButton}
                {toApproveToggleButton}
              </div>
            ),
          },
        ]
      : [];

  const filterItems: FilterChipItem[] = [
    ...toggleItems,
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
          placeholder={t('deXuatMuaHang.filters.datePhieu')}
          className="w-full sm:w-auto"
        />
      ),
    },
    {
      kind: 'custom',
      key: 'ngayCan',
      node: (
        <DateRangePicker
          presets={dateRangePickerPresets}
          value={ngayCanValue}
          onChange={onNgayCanChange}
          displayLabel={ngayCanLabel}
          labelPrefix={ngayCanFilterActive ? `${ngayCanTitle}:` : undefined}
          placeholder={ngayCanTitle}
          className="w-full sm:w-auto"
        />
      ),
    },
    { kind: 'group', group: filterGroups[1], className: 'w-full sm:w-[160px]' },
    { kind: 'group', group: filterGroups[2], className: 'w-full sm:w-[160px]' },
    { kind: 'group', group: filterGroups[3], className: 'w-full sm:w-[160px]' },
  ];

  // Bảng lọc mobile chỉ có các nhóm chọn — bù hai nút gạt và khoảng ngày của desktop.
  // Nút gạt chỉ đặt lọc người đề xuất / người duyệt (đã đếm trong nhóm), nên không cộng thêm.
  const mobileFilterExtra = (
    <>
      {currentUserId && (
        <MobileFilterField
          label={`${t('deXuatMuaHang.tabs.mine')} / ${t('deXuatMuaHang.tabs.toApprove')}`}
          icon={User}
          active={!!(filterMine || filterToApprove)}
        >
          <div className="flex flex-wrap gap-2">
            {mineToggleButton}
            {toApproveToggleButton}
          </div>
        </MobileFilterField>
      )}
      <MobileFilterField label={t('deXuatMuaHang.filters.datePhieu')} icon={Calendar} active={dateFilterActive}>
        <DateRangePicker inline presets={dateRangePickerPresets} value={dateValue} onChange={onDateChange} />
      </MobileFilterField>
      <MobileFilterField label={ngayCanTitle} icon={CalendarClock} active={ngayCanFilterActive}>
        <DateRangePicker inline presets={dateRangePickerPresets} value={ngayCanValue} onChange={onNgayCanChange} />
      </MobileFilterField>
    </>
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
            className={exportIconButtonClass}
            aria-label={t('common.export')}
          >
            <Download className="w-4 h-4" />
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
      mobileFilterExtraCount={(dateFilterActive ? 1 : 0) + (ngayCanFilterActive ? 1 : 0)}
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

export default DeXuatMuaHangToolbar;
