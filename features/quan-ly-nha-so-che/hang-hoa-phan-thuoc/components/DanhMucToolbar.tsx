import { useKhoBienThe } from '@/features/quan-ly-nha-so-che/kho-bien-the/KhoBienTheProvider';
import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useFarmDanhMucStore } from '../store/useFarmDanhMucStore';
import ImportExportButtons, { buildImportExportMobileActions } from './ImportExportButtons';

interface Props {
  selectedCount: number;
  onAdd: () => void;
  onDeleteMany: () => void;
  onImport?: () => void;
  onExport?: () => void;
  canCreate?: boolean;
  canDelete?: boolean;
}

const DanhMucToolbar: React.FC<Props> = ({
  selectedCount,
  onAdd,
  onDeleteMany,
  onImport,
  onExport,
  canCreate = true,
  canDelete = true,
}) => {
  const { t } = useTranslation();
  const { key: bienTheKey } = useKhoBienThe();
  const savedViewProps = useStoreSavedViews(useFarmDanhMucStore, `table-hang-hoa-phan-thuoc-farm-danh-muc-${bienTheKey}`);
  const { searchInput, setSearchInput, commitSearchTerm } = useGenericToolbarSearch(useFarmDanhMucStore);
  const clearSelection = useFarmDanhMucStore((s) => s.clearSelection);
  const columns = useFarmDanhMucStore((s) => s.columns);
  const toggleColumn = useFarmDanhMucStore((s) => s.toggleColumn);
  const reorderColumns = useFarmDanhMucStore((s) => s.reorderColumns);
  const resetColumns = useFarmDanhMucStore((s) => s.resetColumns);
  const resetColumnWidths = useFarmDanhMucStore((s) => s.resetColumnWidths);

  const activeFilterCount = useMemo(() => (searchInput.trim() ? 1 : 0), [searchInput]);

  const handleClearAllFilters = () => {
    commitSearchTerm('');
  };

  const mobileActions = useMemo(
    () => buildImportExportMobileActions(t, onImport, onExport),
    [t, onImport, onExport]
  );

  const renderActions = (
    <>
      <ImportExportButtons onImport={onImport} onExport={onExport} />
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
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActions}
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

export default DanhMucToolbar;
