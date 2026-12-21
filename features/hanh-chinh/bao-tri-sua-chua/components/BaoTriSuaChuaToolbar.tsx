import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Wrench, Package, Download, MapPin, Tag, User, Calendar } from 'lucide-react';
import DateRangePicker from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { KY_CUSTOM, useKyChip } from './ky-loc-chip';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useBaoTriSuaChuaStore } from '../store/useBaoTriSuaChuaStore';
import { useTaiSanList } from '../../danh-muc-tai-san/hooks/use-danh-muc-tai-san';
import { useLoaiChiPhiList } from '../../thiet-lap-tai-san/hooks/use-loai-chi-phi';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { getHangMucLabel, TRANG_THAI_OPTIONS } from '../core/constants';
import { useBaoTriSuaChuaFilterCounts } from '../hooks/use-bao-tri-sua-chua-filter-counts';
import { buildTaiSanChiNhanhMap } from '../utils/filter-phieu-chi-phi';
import type { PhieuBaoTriSuaChua } from '../core/types';
import type { ActionItem } from '../../../../components/ui/MobileActionsSheet';
import NutInHangLoat from '../../../../components/shared/phieu-in/NutInHangLoat';

interface Props {
  items?: PhieuBaoTriSuaChua[];
  onAdd: () => void;
  onDeleteMany: (ids: string[]) => void;
  /** Xuất danh sách (ExportDialog) — giống Đơn đặt hàng / Phiếu kho. */
  onExport: () => void;
  showAdd?: boolean;
  canDelete?: boolean;
  /** Nút hàng loạt thêm (Duyệt / Không duyệt), đặt sau nút Xuất. */
  extraBulkActions?: React.ReactNode;
}

/** Desktop: nhóm lọc ít dùng luôn nằm trong nút Filter (MobileFilterSheet vẫn đủ nhóm). */
const LUON_VAO_FILTER = ['id_nguoi_tao'];

const BaoTriSuaChuaToolbar: React.FC<Props> = ({
  items = [],
  onAdd,
  onDeleteMany,
  onExport,
  showAdd = true,
  canDelete = true,
  extraBulkActions,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useBaoTriSuaChuaStore, 'table-bao-tri-sua-chua');
  const { searchInput, setSearchInput, commitSearchTerm } = useGenericToolbarSearch(useBaoTriSuaChuaStore);
  const filters = useBaoTriSuaChuaStore((s) => s.filters);
  const setFilter = useBaoTriSuaChuaStore((s) => s.setFilter);
  const resetFilters = useBaoTriSuaChuaStore((s) => s.resetFilters);
  const columns = useBaoTriSuaChuaStore((s) => s.columns);
  const toggleColumn = useBaoTriSuaChuaStore((s) => s.toggleColumn);
  const reorderColumns = useBaoTriSuaChuaStore((s) => s.reorderColumns);
  const resetColumns = useBaoTriSuaChuaStore((s) => s.resetColumns);
  const resetColumnWidths = useBaoTriSuaChuaStore((s) => s.resetColumnWidths);
  const selectedIds = useBaoTriSuaChuaStore((s) => s.selectedIds);
  const clearSelection = useBaoTriSuaChuaStore((s) => s.clearSelection);
  const { data: assets = [] } = useTaiSanList();
  const { data: loaiChiPhi = [] } = useLoaiChiPhiList();
  const { data: branches = [] } = useBranches();
  const branchMap = useMemo(() => buildTaiSanChiNhanhMap(assets), [assets]);
  const { hangMucCounts, taiSanCounts, chiNhanhCounts, trangThaiCounts, nguoiTaoCounts } =
    useBaoTriSuaChuaFilterCounts(items, filters, branchMap);

  const activeLoai = useMemo(
    () => loaiChiPhi.filter((l) => l.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG),
    [loaiChiPhi]
  );

  const selectedCount = selectedIds.size;
  const hangMucOptions = useMemo(() => {
    const idsSeen = new Set<string>();
    const fromLoai = activeLoai.map((l) => {
      idsSeen.add(l.id);
      return { label: `${l.ten} (${l.ma})`, value: l.id, count: hangMucCounts[l.id] ?? 0 };
    });
    const legacyExtras = Object.keys(hangMucCounts)
      .filter((id) => !idsSeen.has(id))
      .map((id) => ({
        label: getHangMucLabel(id, t),
        value: id,
        count: hangMucCounts[id] ?? 0,
      }));
    return [...fromLoai, ...legacyExtras];
  }, [activeLoai, hangMucCounts, t]);
  const taiSanOptions = useMemo(
    () =>
      assets.map((a) => ({
        label: a.ten_tai_san ?? a.ma_tai_san,
        value: a.id,
        subLabel: a.ma_tai_san,
        count: taiSanCounts[a.id] ?? 0,
      })),
    [assets, taiSanCounts]
  );
  const chiNhanhOptions = useMemo(
    () =>
      branches.map((b) => ({
        label: b.ten_chi_nhanh,
        value: b.id,
        subLabel: b.ma_chi_nhanh,
        count: chiNhanhCounts[b.id] ?? 0,
      })),
    [branches, chiNhanhCounts]
  );
  const trangThaiOptions = useMemo(
    () =>
      TRANG_THAI_OPTIONS.map((o) => ({
        label: t(o.labelKey),
        value: o.value,
        count: trangThaiCounts[o.value] ?? 0,
      })),
    [trangThaiCounts, t]
  );
  const nguoiTaoOptions = useMemo(() => {
    const tenById = new Map<string, string>();
    for (const p of items) {
      const id = String(p.id_nguoi_tao ?? '');
      if (!id || tenById.has(id)) continue;
      tenById.set(id, p.ten_nguoi_tao || id);
    }
    return Array.from(tenById.entries()).map(([id, ten]) => ({
      label: ten,
      value: id,
      count: nguoiTaoCounts[id] ?? 0,
    }));
  }, [items, nguoiTaoCounts]);
  const kyChip = useKyChip(filters.dateFrom, filters.dateTo, (from, to) => {
    setFilter('dateFrom', from);
    setFilter('dateTo', to);
  });
  const activeFilterCount =
    (searchInput.trim() ? 1 : 0) +
    filters.hang_muc.length +
    filters.id_tai_san.length +
    filters.id_chi_nhanh.length +
    filters.trang_thai.length +
    filters.id_nguoi_tao.length +
    (filters.dateFrom || filters.dateTo ? 1 : 0);
  const handleClearAllFilters = () => {
    commitSearchTerm('');
    resetFilters();
  };

  const filterGroups = useMemo(
    () => [
      { key: 'hang_muc', label: t('baoTriSuaChua.store.hangMucCol'), icon: Wrench, options: hangMucOptions, value: filters.hang_muc, onChange: (val: string[]) => setFilter('hang_muc', val) },
      { key: 'id_tai_san', label: t('baoTriSuaChua.store.taiSanCol'), icon: Package, options: taiSanOptions, value: filters.id_tai_san, onChange: (val: string[]) => setFilter('id_tai_san', val) },
      { key: 'id_chi_nhanh', label: t('baoTriSuaChua.store.chiNhanhCol'), icon: MapPin, options: chiNhanhOptions, value: filters.id_chi_nhanh, onChange: (val: string[]) => setFilter('id_chi_nhanh', val) },
      { key: 'trang_thai', label: t('baoTriSuaChua.store.trangThaiCol'), icon: Tag, options: trangThaiOptions, value: filters.trang_thai, onChange: (val: string[]) => setFilter('trang_thai', val) },
      { key: 'id_nguoi_tao', label: t('baoTriSuaChua.store.nguoiTaoCol'), icon: User, options: nguoiTaoOptions, value: filters.id_nguoi_tao, onChange: (val: string[]) => setFilter('id_nguoi_tao', val) },
    ],
    [
      hangMucOptions,
      taiSanOptions,
      chiNhanhOptions,
      trangThaiOptions,
      nguoiTaoOptions,
      filters.hang_muc,
      filters.id_tai_san,
      filters.id_chi_nhanh,
      filters.trang_thai,
      filters.id_nguoi_tao,
      setFilter,
      t,
    ]
  );

  const filterItems: FilterChipItem[] = [
    { kind: 'group', group: filterGroups[0], className: 'w-full sm:w-[160px]' },
    {
      kind: 'custom',
      key: 'ky',
      node: (
        <DateRangePicker
          presets={kyChip.presets}
          value={kyChip.value}
          onChange={kyChip.onChange}
          placeholder={t('baoTriSuaChua.filter.period')}
          customPresetId={KY_CUSTOM}
          className="w-full sm:w-auto shrink-0"
        />
      ),
    },
    { kind: 'group', group: filterGroups[1], className: 'w-full sm:w-[180px]' },
    { kind: 'group', group: filterGroups[2], className: 'w-full sm:w-[170px]' },
    { kind: 'group', group: filterGroups[3], className: 'w-full sm:w-[150px]' },
    { kind: 'group', group: filterGroups[4] },
  ];

  const coKy = !!(filters.dateFrom || filters.dateTo);
  // Điện thoại không có hàng chip → chip kỳ (DateRangePicker) hiện thẳng trong bảng lọc.
  const mobileFilterExtra = (
    <MobileFilterField label={t('baoTriSuaChua.filter.period')} icon={Calendar} active={coKy}>
      <DateRangePicker
        inline
        presets={kyChip.presets}
        value={kyChip.value}
        onChange={kyChip.onChange}
        customPresetId={KY_CUSTOM}
      />
    </MobileFilterField>
  );

  const renderActions = (
    <div className="flex items-center gap-2">
      {showAdd && (
        <Button
          onClick={onAdd}
          size="sm"
          className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">{t('baoTriSuaChua.form.addPhieu')}</span>
        </Button>
      )}
    </div>
  );

  const mobileActions: ActionItem[] = useMemo(
    () => [
      { label: t('common.export'), icon: Download, onClick: onExport, description: '' },
      { label: t('baoTriSuaChua.form.addPhieu'), icon: Plus, onClick: onAdd },
    ],
    [t, onAdd, onExport]
  );

  const exportIconButtonClass =
    'inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50';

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
    [onExport, t]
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

  const renderActionsWithExport = (
    <div className="flex items-center gap-2">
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
      {renderActions}
    </div>
  );

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActionsWithExport}
      bulkActions={
        <>
          <NutInHangLoat mau="phieu-bao-tri" ids={Array.from(selectedIds)} />
          {bulkExport}
          {extraBulkActions}
        </>
      }
      searchTrailing={searchTrailingExport}
      filters={<ResponsiveFilterChips items={filterItems} luonVaoFilter={LUON_VAO_FILTER} />}
      filterGroups={filterGroups}
      mobileFilterExtra={mobileFilterExtra}
      mobileFilterExtraCount={coKy ? 1 : 0}
      onAdd={onAdd}
      activeFilterCount={activeFilterCount}
      onClearAllFilters={handleClearAllFilters}
      onDeleteMany={canDelete && selectedCount > 0 ? () => onDeleteMany(Array.from(selectedIds)) : undefined}
      columns={columns}
      onToggleColumn={toggleColumn}
      onReorderColumns={reorderColumns}
      onResetColumns={resetColumns}
      onResetColumnWidths={resetColumnWidths}
      showBack
      mobileActions={mobileActions}
    />
  );
};

export default BaoTriSuaChuaToolbar;
