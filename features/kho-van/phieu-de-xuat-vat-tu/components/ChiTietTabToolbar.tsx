import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, Warehouse, User, UserCheck, Package, Download, Calendar, CalendarClock } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { DATE_RANGE_PRESETS, type DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import { useChiTietTabStore } from '../store/useChiTietTabStore';
import type { PhieuDeXuatVatTuChiTietRow } from '../core/types';
import { TRANG_THAI_CHO_DUYET, TRANG_THAI_DA_DUYET, TRANG_THAI_DOI_DUYET, TRANG_THAI_KHONG_DUYET, TIEN_DO_MH_KNOWN_LABELS } from '../core/constants';
import type { EmployeeRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import type { Kho } from '../../danh-sach-kho/core/types';

interface Props {
  data: PhieuDeXuatVatTuChiTietRow[];
  khoList: Kho[];
  employees: EmployeeRef[];
  currentUserId: string | null;
  selectedCount: number;
  /** Khi có: bấm Back gọi callback (vd. về tab Danh sách). Khi không có: không hiện nút Back. */
  onBack?: () => void;
  /** Nút hành động khi có chọn dòng (vd. Tiến độ). */
  bulkActions?: React.ReactNode;
  /** Xuất file (tab Chi tiết) — chuẩn ExportDialog. */
  onExport?: () => void;
  exportDisabled?: boolean;
  chipCountsMode?: 'fromRows' | 'unweighted';
}

/** Desktop: nhóm lọc ít dùng luôn nằm trong nút Filter (MobileFilterSheet vẫn đủ nhóm). */
const LUON_VAO_FILTER = ['nguoiDuyet'];

const ChiTietTabToolbar: React.FC<Props> = ({
  data,
  khoList,
  employees,
  currentUserId,
  bulkActions,
  selectedCount,
  onBack,
  onExport,
  exportDisabled,
  chipCountsMode = 'fromRows',
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useChiTietTabStore, 'table-cap-phat-thu-hoi-chi-tiet-tab');
  const unweighted = chipCountsMode === 'unweighted';
  const searchTerm = useChiTietTabStore((s) => s.searchTerm);
  const commitSearchTerm = useChiTietTabStore((s) => s.commitSearchTerm);
  const filters = useChiTietTabStore((s) => s.filters);
  const setFilter = useChiTietTabStore((s) => s.setFilter);
  const clearSelection = useChiTietTabStore((s) => s.clearSelection);
  const columns = useChiTietTabStore((s) => s.columns);
  const toggleColumn = useChiTietTabStore((s) => s.toggleColumn);
  const reorderColumns = useChiTietTabStore((s) => s.reorderColumns);
  const resetColumns = useChiTietTabStore((s) => s.resetColumns);
  const resetColumnWidths = useChiTietTabStore((s) => s.resetColumnWidths);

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
  const ngayCanTitle = t('phieuDeXuatVatTu.filters.ngayCan');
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
  const noiDeXuatLen = filters.noiDeXuat?.length ?? 0;
  const nguoiDeXuatLen = filters.nguoiDeXuat?.length ?? 0;
  const nguoiDuyetLen = filters.nguoiDuyet?.length ?? 0;
  const tienDoMhLen = filters.tienDoMh?.length ?? 0;
  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      statusLen +
      (dateFilterActive ? 1 : 0) +
      (ngayCanFilterActive ? 1 : 0) +
      (noiDeXuatLen > 0 ? 1 : 0) +
      (nguoiDeXuatLen > 0 ? 1 : 0) +
      (nguoiDuyetLen > 0 ? 1 : 0) +
      (tienDoMhLen > 0 ? 1 : 0),
    [searchInput, statusLen, dateFilterActive, ngayCanFilterActive, noiDeXuatLen, nguoiDeXuatLen, nguoiDuyetLen, tienDoMhLen]
  );

  const currentUserHoTen = useMemo(
    () => (currentUserId ? employees.find((e) => e.id === currentUserId)?.ho_ten ?? null : null),
    [currentUserId, employees]
  );

  const mineCount = useMemo(
    () => (currentUserHoTen ? data.filter((r) => (r.ten_nguoi_de_xuat ?? '') === currentUserHoTen).length : 0),
    [data, currentUserHoTen]
  );
  const toApproveCount = useMemo(
    () => (currentUserHoTen ? data.filter((r) => (r.ten_nguoi_duyet ?? '') === currentUserHoTen).length : 0),
    [data, currentUserHoTen]
  );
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
    setFilter('noiDeXuat', []);
    setFilter('nguoiDeXuat', []);
    setFilter('nguoiDuyet', []);
    setFilter('tienDoMh', []);
  };

  const filterMine =
    currentUserHoTen && (filters.nguoiDeXuat ?? []).length === 1 && (filters.nguoiDeXuat ?? [])[0] === currentUserHoTen;
  const filterToApprove =
    currentUserHoTen && (filters.nguoiDuyet ?? []).length === 1 && (filters.nguoiDuyet ?? [])[0] === currentUserHoTen;

  const toggleMine = () => {
    if (filterMine) setFilter('nguoiDeXuat', []);
    else if (currentUserHoTen) setFilter('nguoiDeXuat', [currentUserHoTen]);
  };
  const toggleToApprove = () => {
    if (filterToApprove) setFilter('nguoiDuyet', []);
    else if (currentUserHoTen) setFilter('nguoiDuyet', [currentUserHoTen]);
  };

  const statusOptions = useMemo(
    () => [
      {
        label: t('phieuDeXuatVatTu.status.pending'),
        value: 'Pending',
        count: unweighted ? 1 : data.filter((r) => r.trang_thai_phieu === TRANG_THAI_CHO_DUYET).length,
      },
      {
        label: t('phieuDeXuatVatTu.status.waiting'),
        value: 'Waiting',
        count: unweighted ? 1 : data.filter((r) => r.trang_thai_phieu === TRANG_THAI_DOI_DUYET).length,
      },
      {
        label: t('phieuDeXuatVatTu.status.approved'),
        value: 'Approved',
        count: unweighted ? 1 : data.filter((r) => r.trang_thai_phieu === TRANG_THAI_DA_DUYET).length,
      },
      {
        label: t('phieuDeXuatVatTu.status.rejected'),
        value: 'Rejected',
        count: unweighted ? 1 : data.filter((r) => r.trang_thai_phieu === TRANG_THAI_KHONG_DUYET).length,
      },
    ],
    [data, t, unweighted]
  );

  const noiDeXuatOptions = useMemo(() => {
    if (unweighted) {
      return khoList
        .map((k) => (k.ten_kho ?? '').trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .map((label) => ({ value: label, label, count: 1 }));
    }
    const seen = new Set<string>();
    return data
      .map((r) => r.ten_noi_de_xuat ?? '')
      .filter((v) => v && !seen.has(v) && (seen.add(v), true))
      .sort((a, b) => a.localeCompare(b))
      .map((label) => ({
        value: label,
        label,
        count: data.filter((r) => (r.ten_noi_de_xuat ?? '') === label).length,
      }));
  }, [data, khoList, unweighted]);

  const nguoiDeXuatOptions = useMemo(() => {
    if (unweighted) {
      return employees
        .map((e) => (e.ho_ten ?? '').trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .map((label) => ({ value: label, label, count: 1 }));
    }
    const seen = new Set<string>();
    return data
      .map((r) => r.ten_nguoi_de_xuat ?? '')
      .filter((v) => v && !seen.has(v) && (seen.add(v), true))
      .sort((a, b) => a.localeCompare(b))
      .map((label) => ({
        value: label,
        label,
        count: data.filter((r) => (r.ten_nguoi_de_xuat ?? '') === label).length,
      }));
  }, [data, employees, unweighted]);

  const nguoiDuyetOptions = useMemo(() => {
    if (unweighted) {
      return employees
        .map((e) => (e.ho_ten ?? '').trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .map((label) => ({ value: label, label, count: 1 }));
    }
    const seen = new Set<string>();
    return data
      .map((r) => r.ten_nguoi_duyet ?? '')
      .filter((v) => v && !seen.has(v) && (seen.add(v), true))
      .sort((a, b) => a.localeCompare(b))
      .map((label) => ({
        value: label,
        label,
        count: data.filter((r) => (r.ten_nguoi_duyet ?? '') === label).length,
      }));
  }, [data, employees, unweighted]);

  const tienDoMhOptions = useMemo(() => {
    if (unweighted) {
      return [...TIEN_DO_MH_KNOWN_LABELS].map((label) => ({ value: label, label, count: 1 }));
    }
    const seen = new Set<string>();
    return data
      .map((r) => r.ten_tien_do_mh ?? '')
      .filter((v) => v && !seen.has(v) && (seen.add(v), true))
      .sort((a, b) => a.localeCompare(b))
      .map((label) => ({
        value: label,
        label,
        count: data.filter((r) => (r.ten_tien_do_mh ?? '') === label).length,
      }));
  }, [data, unweighted]);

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
        key: 'noiDeXuat',
        label: t('phieuDeXuatVatTu.form.place'),
        icon: Warehouse,
        options: noiDeXuatOptions,
        value: filters.noiDeXuat ?? [],
        onChange: (val: string[]) => setFilter('noiDeXuat', val),
      },
      {
        key: 'nguoiDeXuat',
        label: t('phieuDeXuatVatTu.form.requester'),
        icon: User,
        options: nguoiDeXuatOptions,
        value: filters.nguoiDeXuat ?? [],
        onChange: (val: string[]) => setFilter('nguoiDeXuat', val),
      },
      {
        key: 'nguoiDuyet',
        label: t('phieuDeXuatVatTu.form.approver'),
        icon: UserCheck,
        options: nguoiDuyetOptions,
        value: filters.nguoiDuyet ?? [],
        onChange: (val: string[]) => setFilter('nguoiDuyet', val),
      },
      {
        key: 'tienDoMh',
        label: t('phieuDeXuatVatTu.form.tienDoMh'),
        icon: Package,
        options: tienDoMhOptions,
        value: filters.tienDoMh ?? [],
        onChange: (val: string[]) => setFilter('tienDoMh', val),
      },
    ],
    [
      t,
      statusOptions,
      noiDeXuatOptions,
      nguoiDeXuatOptions,
      nguoiDuyetOptions,
      tienDoMhOptions,
      filters.status,
      filters.noiDeXuat,
      filters.nguoiDeXuat,
      filters.nguoiDuyet,
      filters.tienDoMh,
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
      title={t('phieuDeXuatVatTu.filters.mineHint')}
    >
      <User className="w-3.5 h-3.5" />
      {t('phieuDeXuatVatTu.tabs.mine')}
      {showMineApproveCounts && mineCount > 0 && <span className="opacity-80">({mineCount})</span>}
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
      title={t('phieuDeXuatVatTu.filters.toApproveHint')}
    >
      <UserCheck className="w-3.5 h-3.5" />
      {t('phieuDeXuatVatTu.tabs.toApprove')}
      {showMineApproveCounts && toApproveCount > 0 && <span className="opacity-80">({toApproveCount})</span>}
    </button>
  );
  const showToggles = !!(currentUserId && currentUserHoTen);

  const toggleItems: FilterChipItem[] = showToggles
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
          placeholder={t('phieuDeXuatVatTu.filters.datePhieu')}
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
    { kind: 'group', group: filterGroups[4], className: 'w-full sm:w-[160px]' },
    { kind: 'group', group: filterGroups[3], className: 'w-full sm:w-[160px]' },
  ];

  // Bảng lọc mobile chỉ có các nhóm chọn — bù hai nút gạt và khoảng ngày của desktop.
  // Nút gạt chỉ đặt lọc người đề xuất / người duyệt (đã đếm trong nhóm), nên không cộng thêm.
  const mobileFilterExtra = (
    <>
      {showToggles && (
        <MobileFilterField
          label={`${t('phieuDeXuatVatTu.tabs.mine')} / ${t('phieuDeXuatVatTu.tabs.toApprove')}`}
          icon={User}
          active={!!(filterMine || filterToApprove)}
        >
          <div className="flex flex-wrap gap-2">
            {mineToggleButton}
            {toApproveToggleButton}
          </div>
        </MobileFilterField>
      )}
      <MobileFilterField label={t('phieuDeXuatVatTu.filters.datePhieu')} icon={Calendar} active={dateFilterActive}>
        <DateRangePicker inline presets={dateRangePickerPresets} value={dateValue} onChange={onDateChange} />
      </MobileFilterField>
      <MobileFilterField label={ngayCanTitle} icon={CalendarClock} active={ngayCanFilterActive}>
        <DateRangePicker inline presets={dateRangePickerPresets} value={ngayCanValue} onChange={onNgayCanChange} />
      </MobileFilterField>
    </>
  );

  const exportAction =
    onExport != null ? (
      <div className="hidden sm:flex items-center gap-2">
        <Tooltip content={t('common.export')} placement="bottom">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExport}
            disabled={exportDisabled}
            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40"
            aria-label={t('common.export')}
          >
            <Download className="w-4 h-4" />
          </Button>
        </Tooltip>
      </div>
    ) : null;

  const searchTrailingExport =
    onExport != null ? (
      <Tooltip content={t('common.export')} placement="bottom">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            if (exportDisabled) return;
            onExport();
          }}
          disabled={exportDisabled}
          className="sm:hidden shrink-0 inline-flex min-h-[44px] min-w-[44px] h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40"
          aria-label={t('common.export')}
        >
          <Download className="w-4 h-4" />
        </Button>
      </Tooltip>
    ) : undefined;

  const mobileActions = useMemo(() => {
    if (onExport == null) return undefined;
    return [
      {
        key: 'export',
        label: t('common.export'),
        icon: Download,
        onClick: () => {
          if (exportDisabled) return;
          onExport();
        },
        description: '',
      },
    ];
  }, [onExport, exportDisabled, t]);

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      filters={<ResponsiveFilterChips items={filterItems} luonVaoFilter={LUON_VAO_FILTER} />}
      filterGroups={filterGroups}
      mobileFilterExtra={mobileFilterExtra}
      mobileFilterExtraCount={(dateFilterActive ? 1 : 0) + (ngayCanFilterActive ? 1 : 0)}
      bulkActions={bulkActions}
      actions={exportAction}
      mobileActions={mobileActions}
      searchTrailing={searchTrailingExport}
      showBack={!!onBack}
      onBack={onBack}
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

export default ChiTietTabToolbar;
