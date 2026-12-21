import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, Building2, Warehouse, User, Download, Folder, FolderTree, Calendar, Calculator } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { DATE_RANGE_PRESETS, type DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import { useChiTietDonDatHangStore } from '../store/useChiTietDonDatHangStore';
import type { ChiTietDonDatHangFlat } from '../core/types';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import type { DoiTacRefLite } from '../../../kho-van/danh-sach-doi-tac/services/doi-tac-service';
import type { EmployeeRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { TRANG_THAI_DON_DAT_HANG, TRANG_THAI_KEY } from '../core/constants';

type FilterOption = { label: string; value: string; count?: number };

interface Props {
  data: ChiTietDonDatHangFlat[];
  supplierList: DoiTacRefLite[];
  khoList: Kho[];
  employees: EmployeeRef[];
  danhMucCap1Options: FilterOption[];
  danhMucCap2Options: FilterOption[];
  phanLoaiOptions: FilterOption[];
  dmKeToanOptions: FilterOption[];
  onExport: () => void;
  chipCountsMode?: 'fromRows' | 'unweighted';
}

/** Desktop: nhóm lọc ít dùng luôn nằm trong nút Filter (MobileFilterSheet vẫn đủ nhóm). */
const LUON_VAO_FILTER = ['phanLoai', 'nguoiDatIds'];

const CHIP_WIDTH: Record<string, string> = {
  status: 'w-full sm:w-[140px]',
  danhMucCap1Ids: 'w-full sm:w-[170px]',
  danhMucCap2Ids: 'w-full sm:w-[170px]',
  danhMucKeToanIds: 'w-full sm:w-[170px]',
};

const ChiTietDonDatHangToolbar: React.FC<Props> = ({
  data,
  supplierList,
  khoList,
  employees,
  danhMucCap1Options,
  danhMucCap2Options,
  phanLoaiOptions,
  dmKeToanOptions,
  onExport,
  chipCountsMode = 'fromRows',
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useChiTietDonDatHangStore, 'table-don-dat-hang-chi-tiet-don-dat-hang');
  const unweighted = chipCountsMode === 'unweighted';
  const searchTerm = useChiTietDonDatHangStore((s) => s.searchTerm);
  const commitSearchTerm = useChiTietDonDatHangStore((s) => s.commitSearchTerm);
  const filters = useChiTietDonDatHangStore((s) => s.filters);
  const setFilter = useChiTietDonDatHangStore((s) => s.setFilter);
  const columns = useChiTietDonDatHangStore((s) => s.columns);
  const toggleColumn = useChiTietDonDatHangStore((s) => s.toggleColumn);
  const reorderColumns = useChiTietDonDatHangStore((s) => s.reorderColumns);
  const resetColumns = useChiTietDonDatHangStore((s) => s.resetColumns);
  const resetColumnWidths = useChiTietDonDatHangStore((s) => s.resetColumnWidths);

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
      (filters.danhMucCap1Ids?.length ?? 0) +
      (filters.danhMucCap2Ids?.length ?? 0) +
      (filters.phanLoai?.length ?? 0) +
      (filters.danhMucKeToanIds?.length ?? 0) +
      (dateFilterActive ? 1 : 0),
    [
      dateFilterActive,
      searchInput,
      filters.status,
      filters.nhaCungCapIds,
      filters.khoNhanIds,
      filters.nguoiDatIds,
      filters.danhMucCap1Ids,
      filters.danhMucCap2Ids,
      filters.phanLoai,
      filters.danhMucKeToanIds,
    ]
  );

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('nhaCungCapIds', []);
    setFilter('khoNhanIds', []);
    setFilter('nguoiDatIds', []);
    setFilter('danhMucCap1Ids', []);
    setFilter('danhMucCap2Ids', []);
    setFilter('phanLoai', []);
    setFilter('danhMucKeToanIds', []);
    setFilter('datePreset', 'all');
    setFilter('customDateFrom', '');
    setFilter('customDateEnd', '');
  };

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
        key: 'danhMucKeToanIds',
        label: t('donDatHang.chiTietTab.dmKeToanCol'),
        icon: Calculator,
        options: dmKeToanOptions,
        value: filters.danhMucKeToanIds ?? [],
        onChange: (val: string[]) => setFilter('danhMucKeToanIds', val),
      },
      {
        key: 'danhMucCap1Ids',
        label: t('donDatHang.chiTietTab.categoryLevel1Col'),
        icon: Folder,
        options: danhMucCap1Options,
        value: filters.danhMucCap1Ids ?? [],
        onChange: (val: string[]) => setFilter('danhMucCap1Ids', val),
      },
      {
        key: 'danhMucCap2Ids',
        label: t('donDatHang.chiTietTab.categoryLevel2Col'),
        icon: FolderTree,
        options: danhMucCap2Options,
        value: filters.danhMucCap2Ids ?? [],
        onChange: (val: string[]) => setFilter('danhMucCap2Ids', val),
      },
      {
        key: 'phanLoai',
        label: t('donDatHang.chiTietTab.classificationCol'),
        icon: Tag,
        options: phanLoaiOptions,
        value: filters.phanLoai ?? [],
        onChange: (val: string[]) => setFilter('phanLoai', val),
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
      danhMucCap1Options,
      danhMucCap2Options,
      buyerOptions,
      phanLoaiOptions,
      dmKeToanOptions,
      filters.status,
      filters.nhaCungCapIds,
      filters.khoNhanIds,
      filters.nguoiDatIds,
      filters.danhMucCap1Ids,
      filters.danhMucCap2Ids,
      filters.phanLoai,
      filters.danhMucKeToanIds,
      setFilter,
    ]
  );

  const groupItems: FilterChipItem[] = filterGroups.map((g) => ({
    kind: 'group',
    group: g,
    className: CHIP_WIDTH[g.key] ?? 'w-full sm:w-[160px]',
  }));
  // Chip Ngày đặt đứng ngay sau Trạng thái, giống tab Danh sách.
  const filterItems: FilterChipItem[] = [
    groupItems[0],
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
    ...groupItems.slice(1),
  ];

  // Bảng lọc mobile chỉ có các nhóm chọn — bù khoảng ngày của desktop.
  const mobileFilterExtra = (
    <MobileFilterField label={t('donDatHang.filters.orderDate')} icon={Calendar} active={dateFilterActive}>
      <DateRangePicker inline presets={dateRangePickerPresets} value={dateValue} onChange={onDateChange} />
    </MobileFilterField>
  );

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

  const renderActions = (
    <div className="hidden sm:flex items-center gap-2">
      <Tooltip content={t('common.export')} placement="bottom">
        <Button
          variant="outline"
          size="sm"
          onClick={onExport}
          className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
        >
          <Download className="w-4 h-4" />
        </Button>
      </Tooltip>
    </div>
  );

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={0}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={() => {}}
      actions={renderActions}
      filters={<ResponsiveFilterChips items={filterItems} luonVaoFilter={LUON_VAO_FILTER} />}
      filterGroups={filterGroups}
      mobileFilterExtra={mobileFilterExtra}
      mobileFilterExtraCount={dateFilterActive ? 1 : 0}
      mobileActions={mobileActions}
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

export default ChiTietDonDatHangToolbar;
