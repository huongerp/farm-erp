import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import FilterChipMultiSelect from '../../../../components/shared/FilterChipMultiSelect';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useDanhMucHangHoaStore } from '../store/useDanhMucHangHoaStore';
import type { DanhMucHangHoa } from '../core/types';

interface Props {
  data: DanhMucHangHoa[];
  selectedCount: number;
  onAdd: () => void;
  onDeleteMany: () => void;
  /** Kích hoạt (1) / ngừng (0) các dòng đã chọn. */
  onStatusChangeMany?: (status: 0 | 1) => void;
  canCreate?: boolean;
  canDelete?: boolean;
}

const DanhMucHangHoaToolbar: React.FC<Props> = ({
  data,
  selectedCount,
  onAdd,
  onDeleteMany,
  onStatusChangeMany,
  canCreate = true,
  canDelete = true,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useDanhMucHangHoaStore, 'table-danh-muc-hang-hoa');
  const { searchInput, setSearchInput, commitSearchTerm } = useGenericToolbarSearch(useDanhMucHangHoaStore);
  const filters = useDanhMucHangHoaStore((s) => s.filters);
  const setFilter = useDanhMucHangHoaStore((s) => s.setFilter);
  const clearSelection = useDanhMucHangHoaStore((s) => s.clearSelection);
  const columns = useDanhMucHangHoaStore((s) => s.columns);
  const toggleColumn = useDanhMucHangHoaStore((s) => s.toggleColumn);
  const reorderColumns = useDanhMucHangHoaStore((s) => s.reorderColumns);
  const resetColumns = useDanhMucHangHoaStore((s) => s.resetColumns);
  const resetColumnWidths = useDanhMucHangHoaStore((s) => s.resetColumnWidths);

  const activeFilterCount = useMemo(
    () => (searchInput.trim() ? 1 : 0) + (filters.status.length > 0 ? 1 : 0),
    [searchInput, filters.status.length]
  );

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
  };

  const statusOptions = useMemo(
    () => [
      {
        label: t('common.activeStatus'),
        value: 'Active',
        count: data.filter((d) => d.trang_thai === 'Đang hoạt động').length,
      },
      {
        label: t('common.inactiveStatus'),
        value: 'Inactive',
        count: data.filter((d) => d.trang_thai === 'Ngừng hoạt động').length,
      },
    ],
    [data, t]
  );

  const renderFilters = (
    <FilterChipMultiSelect
      options={statusOptions}
      value={filters.status}
      onChange={(v) => setFilter('status', v)}
      placeholder={t('common.status')}
      icon={Tag}
      className="w-full sm:w-[140px]"
    />
  );

  const filterGroups = useMemo(
    () => [
      {
        key: 'status',
        label: t('common.status'),
        icon: Tag,
        options: statusOptions,
        value: filters.status,
        onChange: (val: string[]) => setFilter('status', val),
      },
    ],
    [filters.status, setFilter, t, statusOptions]
  );

  const renderActions = canCreate ? (
    <Button
      onClick={onAdd}
      size="sm"
      className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
    >
      <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
      <span className="hidden sm:inline">{t('common.addNew')}</span>
    </Button>
  ) : null;

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      onDeleteMany={canDelete ? onDeleteMany : undefined}
      onStatusChangeMany={onStatusChangeMany}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActions}
      filters={renderFilters}
      filterGroups={filterGroups}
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

export default DanhMucHangHoaToolbar;
