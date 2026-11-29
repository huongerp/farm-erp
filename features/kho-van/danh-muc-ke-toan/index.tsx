import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useModulePermissionFromContext } from '../../../components/shared/ModulePermissionGuard';
import DanhMucKeToanToolbar from './components/danh-muc-ke-toan-toolbar';
import DanhMucKeToanList from './components/danh-muc-ke-toan-list';
import DanhMucKeToanForm from './components/danh-muc-ke-toan-form';
import DanhMucKeToanDetail from './components/danh-muc-ke-toan-detail';
import ExportDialog from '../../../components/shared/LazyExportDialog';
import ImportDialog from '../../../components/shared/LazyImportDialog';
import {
  useDanhMucKeToanList,
  useDeleteDanhMucKeToan,
  useUpdateDanhMucKeToanStatus,
  useDeleteDanhMucKeToanMany,
} from './hooks/use-danh-muc-ke-toan';
import { useDanhMucKeToanStore, DEFAULT_COLUMNS } from './store/useDanhMucKeToanStore';
import { useDanhMucKeToanImport } from './hooks/use-danh-muc-ke-toan-import';
import { useConfirmStore } from '../../../store/useConfirmStore';
import { CONFIRM_DELETE, CONFIRM_DELETE_ALL, CONFIRM_YES } from '../../../lib/button-labels';
import { useListWithFilter } from '../../../lib/hooks';
import { useExportData } from '../../../lib/useExportData';
import { TRANG_THAI_HOAT_DONG } from '../../../lib/constants';
import type { DanhMucKeToan } from './core/types';
import { khoaPhanLoai } from './core/phan-loai';
import { createListSearchMatcher } from '../../../lib/list-search-matcher';

/** Ô tìm kiếm quét MỌI cột của bảng, bỏ dấu tiếng Việt — xem lib/list-search-matcher.ts. */
const khopTimKiem = createListSearchMatcher({ columns: DEFAULT_COLUMNS });

const DanhMucKeToanPage: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete } = useModulePermissionFromContext();
  const confirm = useConfirmStore((s) => s.confirm);
  const {
    searchTerm,
    filters,
    resetState,
    selectedIds,
    columns,
    resizeColumn,
    clearSelection,
    toggleSelection,
    toggleAllSelection,
    pagination,
    setPage,
    setPageSize,
  } = useDanhMucKeToanStore();

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<DanhMucKeToan | null>(null);
  // Bản chụp lúc mở chi tiết; bản hiển thị (viewingItem) lấy dòng mới nhất từ list khi refetch.
  const [viewingSnapshot, setViewingItem] = useState<DanhMucKeToan | null>(null);
  const [showExport, setShowExport] = useState(false);

  const { data: danhSach = [], isLoading } = useDanhMucKeToanList();
  const nextThuTu = useMemo(
    () => (danhSach.length === 0 ? 1 : Math.max(...danhSach.map((k) => k.thu_tu ?? 0)) + 1),
    [danhSach]
  );
  const deleteMutation = useDeleteDanhMucKeToan();
  const deleteManyMutation = useDeleteDanhMucKeToanMany();
  const statusMutation = useUpdateDanhMucKeToanStatus();
  const importer = useDanhMucKeToanImport();

  useEffect(() => {
    return () => resetState();
  }, [resetState]);

  const viewingItem = useMemo(
    () => (viewingSnapshot ? (danhSach.find((k) => k.id === viewingSnapshot.id) ?? viewingSnapshot) : null),
    [danhSach, viewingSnapshot]
  );

  const filterFn = useCallback((item: DanhMucKeToan, term: string, f: typeof filters) => {
    const matchesSearch = khopTimKiem(item, term);
    const statusKey = item.trang_thai === 'Đang hoạt động' ? 'Active' : 'Inactive';
    const matchesStatus = f.status.length === 0 || f.status.includes(statusKey);
    const matchesPhanLoai = f.phan_loai.length === 0 || f.phan_loai.includes(khoaPhanLoai(item.phan_loai));
    return matchesSearch && matchesStatus && matchesPhanLoai;
  }, []);

  const filteredList = useListWithFilter(danhSach, searchTerm, filters, filterFn);

  useEffect(() => {
    setPage(1);
  }, [filteredList.length, setPage]);

  const maxPage = Math.max(1, Math.ceil(filteredList.length / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, pagination.pageSize, maxPage, setPage]);

  const exportPagination = useMemo(
    () => ({ page: 1, pageSize: Math.max(filteredList.length, 1) }),
    [filteredList.length]
  );

  const EXPORT_COLUMNS = useMemo(
    () => [
      { key: 'ma_dm', label: t('danhMucKeToan.export.code') },
      { key: 'ten', label: t('danhMucKeToan.export.name') },
      { key: 'phan_loai', label: t('danhMucKeToan.export.phanLoai') },
      { key: 'so_hang_hoa', label: t('danhMucKeToan.export.soHangHoa') },
      { key: 'thu_tu', label: t('danhMucKeToan.export.order') },
      { key: 'trang_thai_text', label: t('danhMucKeToan.export.status') },
      { key: 'mo_ta', label: t('danhMucKeToan.export.description') },
    ],
    [t]
  );

  const exportMapFn = useCallback(
    (item: DanhMucKeToan) => ({
      ma_dm: item.ma_dm ?? '',
      ten: item.ten,
      phan_loai: item.phan_loai ?? '',
      so_hang_hoa: item.so_hang_hoa ?? 0,
      thu_tu: item.thu_tu,
      trang_thai_text: item.trang_thai,
      mo_ta: item.mo_ta ?? '',
    }),
    []
  );

  const {
    exportData,
    paginatedData: paginatedExportData,
    selectedData: selectedExportData,
  } = useExportData({
    data: filteredList,
    isOpen: showExport,
    mapFn: exportMapFn,
    pagination: exportPagination,
    selectedIds,
    keyExtractor: (item) => item.id,
  });

  const visibleColumnKeys = useMemo(() => EXPORT_COLUMNS.map((c) => c.key), [EXPORT_COLUMNS]);

  const handleEdit = (item: DanhMucKeToan) => {
    setEditingItem(item);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    confirm({
      title: t('danhMucKeToan.deleteTitle'),
      message: t('danhMucKeToan.deleteMessage'),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: async () => {
        deleteMutation.mutate(id, {
          onSuccess: () => {
            if (viewingItem?.id === id) setViewingItem(null);
          },
        });
      },
    });
  };

  const handleDeleteMany = () => {
    const ids = Array.from(selectedIds);
    confirm({
      title: t('danhMucKeToan.deleteTitle'),
      message: t('common.deleteManyConfirm', { count: ids.length }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE_ALL(),
      onConfirm: async () => {
        await deleteManyMutation.mutateAsync(ids);
        clearSelection();
        if (viewingItem && ids.includes(viewingItem.id)) setViewingItem(null);
      },
    });
  };

  const handleStatusChangeMany = (status: 0 | 1) => {
    const ids = Array.from(selectedIds);
    const statusText = status === 1 ? TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG : TRANG_THAI_HOAT_DONG.NGUNG_HOAT_DONG;
    const statusLabel = status === 1 ? t('danhMucKeToan.active') : t('danhMucKeToan.inactive');
    confirm({
      title: t('danhMucKeToan.statusChangeTitle'),
      message: t('common.statusChangeManyConfirm', { count: ids.length, status: statusLabel }),
      variant: 'warning',
      confirmText: CONFIRM_YES(),
      onConfirm: async () => {
        for (const id of ids) {
          await statusMutation.mutateAsync({ id, status: statusText });
        }
        clearSelection();
      },
    });
  };

  const handleExport = () => {
    if (filteredList.length === 0) {
      toast.warning(t('danhMucKeToan.noExportData'));
      return;
    }
    setShowExport(true);
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="flex-1 min-h-0 flex flex-col mt-1.5 md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden relative z-0">
        <DanhMucKeToanToolbar
          danhSach={danhSach}
          selectedCount={selectedIds.size}
          onAdd={() => {
            setEditingItem(null);
            setShowForm(true);
          }}
          onExport={handleExport}
          onImport={canCreate ? importer.openImport : undefined}
          onDeleteMany={handleDeleteMany}
          onStatusChangeMany={handleStatusChangeMany}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
        />

        <div className="flex-1 min-h-0 flex flex-col">
          <DanhMucKeToanList
            data={filteredList}
            columns={columns}
            onResizeColumn={resizeColumn}
            selectedIds={selectedIds}
            onToggleSelection={toggleSelection}
            onToggleAllSelection={toggleAllSelection}
            isLoading={isLoading}
            page={pagination.page}
            pageSize={pagination.pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            onEdit={canUpdate ? handleEdit : undefined}
            onDelete={canDelete ? handleDelete : undefined}
            onView={setViewingItem}
          />
        </div>
      </div>

      <AnimatePresence>
        {showForm && (
          <DanhMucKeToanForm
            initialData={editingItem}
            defaultThuTu={nextThuTu}
            onClose={() => {
              setShowForm(false);
              setEditingItem(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingItem && !showForm && (
          <DanhMucKeToanDetail
            data={viewingItem}
            onClose={() => setViewingItem(null)}
            onEdit={canUpdate ? handleEdit : undefined}
            onDelete={canDelete ? handleDelete : undefined}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showExport && (
          <ExportDialog
            open={showExport}
            onClose={() => setShowExport(false)}
            columns={EXPORT_COLUMNS}
            data={exportData}
            paginatedData={paginatedExportData}
            selectedData={selectedExportData}
            fileName={t('danhMucKeToan.exportFileName')}
            visibleColumnKeys={visibleColumnKeys}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {importer.showImport && (
          <ImportDialog
            open={importer.showImport}
            onClose={importer.closeImport}
            columns={importer.importColumns}
            sampleRows={importer.sampleRows}
            referenceSheets={importer.referenceSheets}
            importErrors={importer.importErrors}
            onImport={importer.handleImport}
            templateFileName={importer.templateFileName}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default DanhMucKeToanPage;
