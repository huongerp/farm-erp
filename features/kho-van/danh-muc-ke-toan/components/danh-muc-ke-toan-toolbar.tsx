import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Download, Upload, Tag, Layers } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useDanhMucKeToanStore } from '../store/useDanhMucKeToanStore';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import FilterChipMultiSelect from '../../../../components/shared/FilterChipMultiSelect';
import type { DanhMucKeToan } from '../core/types';
import { gopPhanLoai, khoaPhanLoai, PHAN_LOAI_TRONG } from '../core/phan-loai';

interface Props {
  danhSach: DanhMucKeToan[];
  selectedCount: number;
  onAdd: () => void;
  onExport: () => void;
  /** Không truyền → ẩn nút Import (thiếu quyền tạo). */
  onImport?: () => void;
  onDeleteMany: () => void;
  onStatusChangeMany: (status: 0 | 1) => void;
  canCreate?: boolean;
  canUpdate?: boolean;
  canDelete?: boolean;
}

const DanhMucKeToanToolbar: React.FC<Props> = ({
  danhSach,
  selectedCount,
  onAdd,
  onExport,
  onImport,
  onDeleteMany,
  onStatusChangeMany,
  canCreate = true,
  canUpdate = true,
  canDelete = true,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useDanhMucKeToanStore, 'table-danh-muc-ke-toan');
  const { searchInput, setSearchInput, commitSearchTerm } = useGenericToolbarSearch(useDanhMucKeToanStore);
  const filters = useDanhMucKeToanStore((s) => s.filters);
  const setFilter = useDanhMucKeToanStore((s) => s.setFilter);
  const clearSelection = useDanhMucKeToanStore((s) => s.clearSelection);
  const columns = useDanhMucKeToanStore((s) => s.columns);
  const toggleColumn = useDanhMucKeToanStore((s) => s.toggleColumn);
  const reorderColumns = useDanhMucKeToanStore((s) => s.reorderColumns);
  const resetColumns = useDanhMucKeToanStore((s) => s.resetColumns);
  const resetColumnWidths = useDanhMucKeToanStore((s) => s.resetColumnWidths);

  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      (filters.status.length > 0 ? 1 : 0) +
      (filters.phan_loai.length > 0 ? 1 : 0),
    [searchInput, filters.status.length, filters.phan_loai.length]
  );

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('phan_loai', []);
  };

  const statusOptions = useMemo(
    () => [
      {
        label: t('common.activeStatus'),
        value: 'Active',
        count: danhSach.filter((k) => k.trang_thai === 'Đang hoạt động').length,
      },
      {
        label: t('common.inactiveStatus'),
        value: 'Inactive',
        count: danhSach.filter((k) => k.trang_thai === 'Ngừng hoạt động').length,
      },
    ],
    [danhSach, t]
  );

  const phanLoaiOptions = useMemo(() => {
    const opts = gopPhanLoai(danhSach).map((p) => ({
      label: p,
      value: p,
      count: danhSach.filter((k) => khoaPhanLoai(k.phan_loai) === p).length,
    }));
    const khongCo = danhSach.filter((k) => khoaPhanLoai(k.phan_loai) === PHAN_LOAI_TRONG).length;
    if (khongCo > 0) opts.push({ label: t('danhMucKeToan.noPhanLoai'), value: PHAN_LOAI_TRONG, count: khongCo });
    return opts;
  }, [danhSach, t]);

  const renderFilters = (
    <>
      <FilterChipMultiSelect
        options={phanLoaiOptions}
        value={filters.phan_loai}
        onChange={(v) => setFilter('phan_loai', v)}
        placeholder={t('danhMucKeToan.form.phanLoai')}
        icon={Layers}
        className="w-full sm:w-[160px]"
      />
      <FilterChipMultiSelect
        options={statusOptions}
        value={filters.status}
        onChange={(v) => setFilter('status', v)}
        placeholder={t('common.status')}
        icon={Tag}
        className="w-full sm:w-[140px]"
      />
    </>
  );

  const filterGroups = useMemo(
    () => [
      {
        key: 'phan_loai',
        label: t('danhMucKeToan.form.phanLoai'),
        icon: Layers,
        options: phanLoaiOptions,
        value: filters.phan_loai,
        onChange: (val: string[]) => setFilter('phan_loai', val),
      },
      {
        key: 'status',
        label: t('common.status'),
        icon: Tag,
        options: statusOptions,
        value: filters.status,
        onChange: (val: string[]) => setFilter('status', val),
      },
    ],
    [filters.status, filters.phan_loai, setFilter, t, statusOptions, phanLoaiOptions]
  );

  const mobileActions = useMemo(
    () => [
      ...(onImport
        ? [{ key: 'import', label: t('common.import'), icon: Upload, onClick: onImport, description: '' }]
        : []),
      {
        key: 'export',
        label: t('common.export'),
        icon: Download,
        onClick: onExport,
        description: '',
      },
    ],
    [onImport, onExport, t]
  );

  const renderActions = (
    <>
      <div className="hidden sm:flex items-center gap-2">
        {onImport && (
          <Tooltip content={t('common.import')} placement="bottom">
            <Button
              variant="outline"
              size="sm"
              onClick={onImport}
              className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
            >
              <Upload className="w-4 h-4" />
            </Button>
          </Tooltip>
        )}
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
      {canCreate && (
        <Button
          onClick={onAdd}
          size="sm"
          className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">{t('common.addNew')}</span>
        </Button>
      )}
    </>
  );

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      onDeleteMany={canDelete ? onDeleteMany : undefined}
      onStatusChangeMany={canUpdate ? onStatusChangeMany : undefined}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActions}
      filters={renderFilters}
      filterGroups={filterGroups}
      mobileActions={mobileActions}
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

export default DanhMucKeToanToolbar;
