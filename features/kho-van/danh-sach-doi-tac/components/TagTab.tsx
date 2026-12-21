import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit, Trash2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import GenericTable from '../../../../components/shared/GenericTable';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useTagDoiTacStore, DEFAULT_COLUMNS } from '../store/useTagDoiTacStore';
import { useTagList, useCreateTag, useUpdateTag, useDeleteTag, useDeleteTagMany } from '../hooks/use-doi-tac';
import { useListWithFilter } from '../../../../lib/hooks';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { CONFIRM_DELETE, CONFIRM_DELETE_ALL } from '../../../../lib/button-labels';
import type { Tag as TagType } from '../core/types';
import TagFormDrawer from './TagFormDrawer';
import TagDetailDrawer from './TagDetailDrawer';
import { createListSearchMatcher } from '../../../../lib/list-search-matcher';

/** Ô tìm kiếm quét MỌI cột của bảng, bỏ dấu tiếng Việt — xem lib/list-search-matcher.ts. */
const khopTimKiem = createListSearchMatcher({ columns: DEFAULT_COLUMNS });

const TagTab: React.FC = () => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useTagDoiTacStore, 'table-danh-sach-doi-tac-tag-doi-tac');
  const confirm = useConfirmStore((s) => s.confirm);
  const { searchInput, setSearchInput } = useGenericToolbarSearch(useTagDoiTacStore);
  const searchTerm = useTagDoiTacStore((s) => s.searchTerm);
  const resetState = useTagDoiTacStore((s) => s.resetState);
  const selectedIds = useTagDoiTacStore((s) => s.selectedIds);
  const columns = useTagDoiTacStore((s) => s.columns);
  const resizeColumn = useTagDoiTacStore((s) => s.resizeColumn);
  const clearSelection = useTagDoiTacStore((s) => s.clearSelection);
  const toggleSelection = useTagDoiTacStore((s) => s.toggleSelection);
  const toggleAllSelection = useTagDoiTacStore((s) => s.toggleAllSelection);
  const pagination = useTagDoiTacStore((s) => s.pagination);
  const setPage = useTagDoiTacStore((s) => s.setPage);
  const setPageSize = useTagDoiTacStore((s) => s.setPageSize);

  const { data: tagList = [], isLoading } = useTagList();
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();
  const deleteManyMutation = useDeleteTagMany();

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<TagType | null>(null);
  const [viewingItem, setViewingItem] = useState<TagType | null>(null);

  const filterFn = useCallback(
    (item: TagType, term: string, _f: Record<string, never>) => khopTimKiem(item, term),
    []
  );

  const filteredList = useListWithFilter(tagList, searchTerm, {}, filterFn);

  useEffect(() => {
    return () => resetState();
  }, [resetState]);

  const maxPage = Math.max(1, Math.ceil(filteredList.length / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, pagination.pageSize, maxPage, setPage]);

  const handleSaveTag = (ten_tag: string) => {
    const onDone = () => { setShowForm(false); setEditingItem(null); };
    if (editingItem) {
      updateTag.mutate({ id: editingItem.id, ten_tag }, { onSuccess: onDone });
    } else {
      createTag.mutate(ten_tag, { onSuccess: onDone });
    }
  };

  // Ổn định tham chiếu để renderCell / renderMobileCard (useCallback) khai đủ deps mà không tạo lại mỗi render.
  const handleEdit = useCallback((item: TagType) => {
    setEditingItem(item);
    setViewingItem(null);
    setShowForm(true);
  }, []);

  const handleView = useCallback((item: TagType) => {
    setViewingItem(item);
  }, []);

  const deleteTagMutate = deleteTag.mutate;
  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: t('doiTac.danhMuc.deleteTag'),
        message: t('doiTac.danhMuc.deleteTagConfirm'),
        variant: 'danger',
        confirmText: CONFIRM_DELETE(),
        onConfirm: () => deleteTagMutate(id),
      });
    },
    [confirm, t, deleteTagMutate]
  );

  const handleDeleteMany = () => {
    const ids = Array.from(selectedIds);
    confirm({
      title: t('doiTac.danhMuc.deleteTag'),
      message: t('common.deleteManyConfirm', { count: ids.length }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE_ALL(),
      onConfirm: () => {
        deleteManyMutation.mutate(ids, { onSuccess: () => clearSelection() });
      },
    });
  };

  const handleDeleteFromDetail = (id: string) => {
    confirm({
      title: t('doiTac.danhMuc.deleteTag'),
      message: t('doiTac.danhMuc.deleteTagConfirm'),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: () => {
        deleteTag.mutate(id, { onSuccess: () => setViewingItem(null) });
      },
    });
  };

  const renderCell = useCallback(
    (colId: string, item: TagType) => {
      switch (colId) {
        case 'ten_tag':
          return <span className="font-medium text-foreground">{item.ten_tag}</span>;
        case 'actions':
          return (
            <div className="flex items-center justify-center gap-0.5">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleEdit(item); }}
                className="p-1.5 text-primary hover:bg-primary/10 rounded-md"
                title={t('common.edit')}
              >
                <Edit size={14} />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                title={t('common.delete')}
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        default:
          return null;
      }
    },
    [t, handleEdit, handleDelete]
  );

  const renderMobileCard = useCallback(
    (item: TagType, isSelected: boolean) => (
      <div
        role="button"
        tabIndex={0}
        onClick={() => handleView(item)}
        onKeyDown={(e) => e.key === 'Enter' && handleView(item)}
        className={`rounded-xl border p-3.5 shadow-sm transition-all active:scale-[0.98] ${
          isSelected ? 'border-primary ring-2 ring-primary/10 bg-card' : 'border-border bg-card'
        }`}
      >
        <div className="font-medium text-foreground text-sm">{item.ten_tag}</div>
        <div className="flex justify-end gap-1.5 pt-2 mt-2 border-t border-border">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleEdit(item); }}
            className="p-2 text-primary hover:bg-primary/10 rounded-lg"
            aria-label={t('common.edit')}
          >
            <Edit size={14} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
            className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
            aria-label={t('common.delete')}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    ),
    [t, handleView, handleEdit, handleDelete]
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0">
        <GenericToolbar
      {...savedViewProps}
          selectedCount={selectedIds.size}
          onClearSelection={clearSelection}
          searchTerm={searchInput}
          onSearchChange={setSearchInput}
          actions={
            <Button
              size="sm"
              className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
              onClick={() => { setEditingItem(null); setViewingItem(null); setShowForm(true); }}
            >
              <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">{t('doiTac.danhMuc.addTag')}</span>
            </Button>
          }
          onDeleteMany={handleDeleteMany}
          columns={columns}
          onToggleColumn={(id) => useTagDoiTacStore.getState().toggleColumn(id)}
          onReorderColumns={(from, to) => useTagDoiTacStore.getState().reorderColumns(from, to)}
          onResetColumns={() => useTagDoiTacStore.getState().resetColumns()}
          onResetColumnWidths={() => useTagDoiTacStore.getState().resetColumnWidths()}
          onAdd={() => { setEditingItem(null); setViewingItem(null); setShowForm(true); }}
        />
      </div>

      <div className="flex-1 min-h-0 flex flex-col mt-1.5 md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden">
        <GenericTable<TagType>
          data={filteredList}
          columns={columns}
          onResizeColumn={resizeColumn}
          isLoading={isLoading}
          selectedIds={selectedIds}
          onToggleSelection={toggleSelection}
          onToggleAll={toggleAllSelection}
          page={pagination.page}
          pageSize={pagination.pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          renderCell={renderCell}
          renderMobileCard={renderMobileCard}
          keyExtractor={(item) => item.id}
          onRowClick={(item) => handleView(item)}
          loadingText={t('doiTac.danhMuc.loadingTag')}
          emptyTitle={t('doiTac.danhMuc.emptyTag')}
          emptyDescription={t('doiTac.danhMuc.tagDesc')}
        />
      </div>

      {showForm && (
        <TagFormDrawer
          initialData={editingItem}
          onClose={() => { setShowForm(false); setEditingItem(null); }}
          onSubmit={handleSaveTag}
          isSaving={createTag.isPending || updateTag.isPending}
        />
      )}

      {viewingItem && !showForm && (
        <TagDetailDrawer
          data={viewingItem}
          onClose={() => setViewingItem(null)}
          onEdit={handleEdit}
          onDelete={handleDeleteFromDetail}
        />
      )}
    </div>
  );
};

export default TagTab;
