import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { useModulePermission } from '../../../he-thong/phan-quyen/hooks/use-module-permission';
import {
  usePhieuKhoListPaged,
  usePhieuKhoById,
  useDeletePhieuKho,
  useDeletePhieuKhoMany,
  useUpdatePhieuKhoTrangThaiMany,
} from '../hooks/use-phieu-kho';
import { usePhieuKhoViewScope } from '../hooks/use-phieu-kho-view-scope';
import { useKhoList } from '../../danh-sach-kho/hooks/use-kho';
import { buildPhieuKhoListServerQuery, fetchAllPhieuKhoForListQuery } from '../services/phieu-kho-service';
import { stableListQueryKeyPart } from '../../../../lib/list-query-key';
import { useEmployeesRefQuery, useDoiTacRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { usePhieuKhoStore } from '../store/usePhieuKhoStore';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import type { DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useAuthStore } from '../../../../store/useStore';
import { useXemGiaNhap } from '../../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import { CONFIRM_DELETE, CONFIRM_DELETE_ALL } from '../../../../lib/button-labels';
import type { PhieuKho, LoaiPhieuKhoTab, TrangThaiPhieuKho } from '../core/types';
import { canMutatePhieuKhoByTrangThai, canBulkApprovePhieuKho } from '../core/constants';
import type { Kho } from '../../danh-sach-kho/core/types';
import type { HangHoa } from '../../danh-sach-hang-hoa/core/types';
import type { DoiTac } from '../../danh-sach-doi-tac/core/types';
import PhieuKhoToolbar from './PhieuKhoToolbar';
import PhieuKhoList from './PhieuKhoList';
import PhieuKhoForm from './PhieuKhoForm';
import PhieuKhoDetail from './PhieuKhoDetail';
import { taoBanSaoPhieuKho } from '../core/sao-chep-phieu';
import PhieuKhoBulkApproveDialog from './PhieuKhoBulkApproveDialog';
import DanhSachKhoForm from '../../danh-sach-kho/components/danh-sach-kho-form';
import DanhSachHangHoaForm from '../../danh-sach-hang-hoa/components/DanhSachHangHoaForm';
import DoiTacForm from '../../danh-sach-doi-tac/components/DoiTacForm';
import { useNhomDoiTacList, useTagList, useDoiTacList } from '../../danh-sach-doi-tac/hooks/use-doi-tac';
import ExportDialog from '../../../../components/shared/LazyExportDialog';
import { useExportData } from '../../../../lib/useExportData';
import {
  mapPhieuKhoListRow,
  getExportColumnsPhieuKhoList,
  exportFileNamePhieuKhoTab,
} from '../utils/export-phieu-kho-danh-sach';
import NutInHangLoat from '../../../../components/shared/phieu-in/NutInHangLoat';
import { getTodayISO } from '../../../../lib/utils';

interface Props {
  loai: LoaiPhieuKhoTab;
}

const PhieuKhoTabContent: React.FC<Props> = ({ loai: loaiTab }) => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete, canApprove } = useModulePermissionFromContext();
  const { canCreate: canCreateHangHoa } = useModulePermission('kho-van/danh-sach-hang-hoa');
  const { canUpdate: canUpdateDoiTac } = useModulePermission('kho-van/danh-sach-doi-tac');
  const confirm = useConfirmStore((s) => s.confirm);
  const searchTerm = usePhieuKhoStore((s) => s.searchTerm);
  const filters = usePhieuKhoStore((s) => s.filters);
  const resetState = usePhieuKhoStore((s) => s.resetState);
  const selectedIds = usePhieuKhoStore((s) => s.selectedIds);
  const columns = usePhieuKhoStore((s) => s.columns);
  const resizeColumn = usePhieuKhoStore((s) => s.resizeColumn);
  const clearSelection = usePhieuKhoStore((s) => s.clearSelection);
  const toggleSelection = usePhieuKhoStore((s) => s.toggleSelection);
  const toggleAllSelection = usePhieuKhoStore((s) => s.toggleAllSelection);
  const pagination = usePhieuKhoStore((s) => s.pagination);
  const setPage = usePhieuKhoStore((s) => s.setPage);
  const setPageSize = usePhieuKhoStore((s) => s.setPageSize);

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<PhieuKho | null>(null);
  const [isCopyMode, setIsCopyMode] = useState(false);
  /** Loại phiếu mới khi sao chép (có thể khác tab đang xem: nhập xong → xuất luôn). */
  const [copyLoai, setCopyLoai] = useState<LoaiPhieuKhoTab>(loaiTab);
  // Bản chụp lúc mở chi tiết; bản hiển thị (viewingItem) lấy dòng mới nhất từ trang đang xem khi refetch.
  const [viewingSnapshot, setViewingItem] = useState<PhieuKho | null>(null);
  const [showAddKho, setShowAddKho] = useState(false);
  const [showAddHangHoa, setShowAddHangHoa] = useState(false);
  const [showAddDoiTac, setShowAddDoiTac] = useState<'nha_cung_cap' | 'khach_hang' | null>(null);
  const [editingDoiTacNested, setEditingDoiTacNested] = useState<DoiTac | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [bulkApprove, setBulkApprove] = useState<{ ids: string[]; skipped: number } | null>(null);
  const [exportRows, setExportRows] = useState<PhieuKho[]>([]);
  const [exportLoading, setExportLoading] = useState(false);
  const addKhoResolveRef = useRef<(k: Kho | null) => void>(null);
  const addHangHoaResolveRef = useRef<(h: HangHoa | null) => void>(null);
  const addDoiTacResolveRef = useRef<(d: DoiTac | null) => void>(null);

  const { data: khoListData } = useKhoList();
  const khoList = useMemo(() => khoListData ?? [], [khoListData]);
  const { data: empRef = [] } = useEmployeesRefQuery();
  const { data: doiTacNccRef = [] } = useDoiTacRefQuery('nha_cung_cap');
  const { data: doiTacKhRef = [] } = useDoiTacRefQuery('khach_hang');
  const { data: nhomList = [] } = useNhomDoiTacList();
  const { data: tagList = [] } = useTagList();
  const { data: doiTacListAll = [] } = useDoiTacList();
  const viewScope = usePhieuKhoViewScope();
  const nextThuTuDoiTac = useMemo(() => {
    const list = showAddDoiTac ? doiTacListAll.filter((d) => d.loai_doi_tac === showAddDoiTac) : [];
    return list.length === 0 ? 1 : Math.max(...list.map((d) => d.thu_tu ?? 0)) + 1;
  }, [doiTacListAll, showAddDoiTac]);
  const { data: viewingPhieuFull } = usePhieuKhoById(viewingSnapshot?.id);
  const { data: editingPhieuFull } = usePhieuKhoById(editingItem?.id);
  const deleteMutation = useDeletePhieuKho();
  const deleteManyMutation = useDeletePhieuKhoMany();
  const approveManyMutation = useUpdatePhieuKhoTrangThaiMany();
  const user = useAuthStore((s) => s.user);
  const nguoiDuyetIdRaw = user?.id != null ? Number(user.id) : null;
  const nguoiDuyetId = nguoiDuyetIdRaw != null && !Number.isNaN(nguoiDuyetIdRaw) ? nguoiDuyetIdRaw : null;
  const nguoiDuyetTen = user?.ho_va_ten?.trim() || user?.full_name?.trim() || user?.email?.trim() || '';

  const dateRangeStr = useMemo(() => {
    const dp = typeof filters.datePreset === 'string' ? filters.datePreset : 'all';
    const cf = typeof filters.customDateFrom === 'string' ? filters.customDateFrom : '';
    const ce = typeof filters.customDateEnd === 'string' ? filters.customDateEnd : '';
    const range = getDateRangeFromPreset(
      dp as DateRangePresetId,
      cf ? new Date(cf) : undefined,
      ce ? new Date(ce) : undefined
    );
    const toYyyyMmDd = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { start: toYyyyMmDd(range.start), end: toYyyyMmDd(range.end) };
  }, [filters.datePreset, filters.customDateFrom, filters.customDateEnd]);

  const listServerQuery = useMemo(
    () =>
      buildPhieuKhoListServerQuery({
        loaiTab,
        searchTerm,
        filters,
        ngayFrom: dateRangeStr.start,
        ngayTo: dateRangeStr.end,
        viewScope,
        khoList,
      }),
    [loaiTab, searchTerm, filters, dateRangeStr.start, dateRangeStr.end, viewScope, khoList]
  );

  const listQueryKey = useMemo(() => stableListQueryKeyPart(listServerQuery), [listServerQuery]);

  const pageIndex = Math.max(0, pagination.page - 1);
  const pageQuery = usePhieuKhoListPaged(pageIndex, listServerQuery);
  const tableRows = useMemo(() => pageQuery.data?.data ?? [], [pageQuery.data]);
  const viewingItem = useMemo(
    () => (viewingSnapshot ? (tableRows.find((p) => p.id === viewingSnapshot.id) ?? viewingSnapshot) : null),
    [tableRows, viewingSnapshot]
  );
  const totalCount = pageQuery.data?.totalCount ?? 0;
  const isInitialLoading = !pageQuery.data && pageQuery.isPending;
  const isFetchingOverlay = !!pageQuery.data && pageQuery.isFetching;

  const doiTacForChips = useMemo(() => {
    if (loaiTab === 'nhap') return doiTacNccRef.map((d) => ({ id: d.id, ten_ncc: d.ten_ncc }));
    if (loaiTab === 'xuat') return doiTacKhRef.map((d) => ({ id: d.id, ten_ncc: d.ten_ncc }));
    return [];
  }, [loaiTab, doiTacNccRef, doiTacKhRef]);

  const xemGia = useXemGiaNhap();
  const exportColumnsPhieuKho = useMemo(() => getExportColumnsPhieuKhoList(t, xemGia), [t, xemGia]);
  const exportMapPhieuKho = useCallback((item: PhieuKho) => mapPhieuKhoListRow(item, xemGia), [xemGia]);
  const { exportData, paginatedData: paginatedExportData, selectedData: selectedExportData } =
    useExportData<PhieuKho>({
      data: exportRows,
      isOpen: showExport && !exportLoading,
      mapFn: exportMapPhieuKho,
      pagination,
      selectedIds,
      keyExtractor: (p) => p.id,
    });

  // Đóng hộp thoại → xoá dữ liệu xuất; mở (hoặc bộ lọc đổi khi đang mở) → bật loading.
  // Chỉnh state ngay khi render (so theo listQueryKey dạng chuỗi); effect bên dưới chỉ lo tải dữ liệu.
  const [prevExportSync, setPrevExportSync] = useState({ show: showExport, key: listQueryKey });
  if (prevExportSync.show !== showExport || prevExportSync.key !== listQueryKey) {
    setPrevExportSync({ show: showExport, key: listQueryKey });
    if (!showExport) {
      setExportRows([]);
      setExportLoading(false);
    } else {
      setExportLoading(true);
    }
  }

  useEffect(() => {
    if (!showExport) return;
    let cancelled = false;
    fetchAllPhieuKhoForListQuery(listServerQuery)
      .then((rows) => {
        if (!cancelled) setExportRows(rows);
      })
      .catch(() => {
        if (!cancelled) setExportRows([]);
      })
      .finally(() => {
        if (!cancelled) setExportLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showExport, listQueryKey, listServerQuery]);

  const handleExport = useCallback(() => {
    if (totalCount === 0) {
      toast.warning(t('phieuKho.noExportData'));
      return;
    }
    setShowExport(true);
  }, [totalCount, t]);

  const openEditDoiTac = useCallback(
    (id: string) => {
      const d = doiTacListAll.find((x) => x.id === id);
      if (!d) {
        toast.error(t('phieuKho.form.partnerEditNotFound'));
        return;
      }
      setEditingDoiTacNested(d);
    },
    [doiTacListAll, t]
  );

  useEffect(() => {
    return () => resetState();
  }, [resetState]);

  useEffect(() => {
    setPage(1);
  }, [listQueryKey, setPage]);

  const maxPage = Math.max(1, Math.ceil(totalCount / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, pagination.pageSize, maxPage, setPage]);

  const handleEdit = (item: PhieuKho) => {
    if (!canMutatePhieuKhoByTrangThai(item.trang_thai, canUpdate, canApprove)) {
      toast.message(t('phieuKho.cannotMutateApproved'));
      return;
    }
    setEditingItem(item);
    setIsCopyMode(false);
    setShowForm(true);
  };

  const handleCopy = (item: PhieuKho, loaiMoi: LoaiPhieuKhoTab) => {
    const copy = taoBanSaoPhieuKho(item, loaiMoi, {
      homNay: getTodayISO(),
      moTaKhiDoiLoai: t('phieuKho.saoChep.moTa', { soPhieu: item.so_phieu }),
    });
    setCopyLoai(loaiMoi);
    setEditingItem(copy);
    setIsCopyMode(true);
    setViewingItem(null);
    setShowForm(true);
  };

  /** Form sao chép có thể mở loại khác tab đang xem. */
  const formLoai: LoaiPhieuKhoTab = isCopyMode ? copyLoai : loaiTab;

  const handleDelete = (id: string) => {
    const item = tableRows.find((p) => p.id === id) ?? (viewingItem?.id === id ? viewingItem : null);
    if (item && !canMutatePhieuKhoByTrangThai(item.trang_thai, canDelete, canApprove)) {
      toast.message(t('phieuKho.cannotMutateApproved'));
      return;
    }
    confirm({
      title: t('phieuKho.deleteTitle'),
      message: t('phieuKho.deleteMessage'),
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
    const selected = Array.from(selectedIds);
    const allowedIds = selected.filter((id) => {
      const item = tableRows.find((p) => p.id === id);
      return item && canMutatePhieuKhoByTrangThai(item.trang_thai, canDelete, canApprove);
    });
    if (allowedIds.length === 0) {
      toast.message(t('phieuKho.toast.deleteManyNoneAllowed'));
      return;
    }
    const skipped = selected.length - allowedIds.length;
    confirm({
      title: t('phieuKho.deleteTitle'),
      message: t('common.deleteManyConfirm', { count: allowedIds.length }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE_ALL(),
      onConfirm: async () => {
        if (skipped > 0) toast.message(t('phieuKho.toast.deleteManyPartial'));
        await deleteManyMutation.mutateAsync(allowedIds);
        clearSelection();
        if (viewingItem && allowedIds.includes(viewingItem.id)) setViewingItem(null);
      },
    });
  };

  /** Lọc lô về đúng phiếu còn trong luồng duyệt; phiếu đã có quyết định bị bỏ qua, không chặn cả lô. */
  const handleApproveMany = () => {
    const selected = Array.from(selectedIds);
    const allowedIds = selected.filter((id) => {
      const item = tableRows.find((p) => p.id === id);
      return item && canBulkApprovePhieuKho(item.trang_thai, canApprove);
    });
    if (allowedIds.length === 0) {
      toast.message(t('phieuKho.toast.bulkApproveNoneAllowed'));
      return;
    }
    setBulkApprove({ ids: allowedIds, skipped: selected.length - allowedIds.length });
  };

  const submitApproveMany = (trangThai: TrangThaiPhieuKho, ghiChu: string) => {
    if (!bulkApprove) return;
    const ids = bulkApprove.ids;
    approveManyMutation.mutate(
      {
        ids,
        trang_thai: trangThai,
        ghi_chu: ghiChu || undefined,
        id_nguoi_duyet: nguoiDuyetId,
        ten_nguoi_duyet_hien_thi: nguoiDuyetTen || undefined,
      },
      {
        onSuccess: () => {
          setBulkApprove(null);
          clearSelection();
          if (viewingItem && ids.includes(viewingItem.id)) setViewingItem(null);
        },
      }
    );
  };

  const bulkActions =
    selectedIds.size > 0 ? (
      <>
        <NutInHangLoat mau="phieu-kho" ids={Array.from(selectedIds)} />
        {canApprove && (
      <button
        type="button"
        onClick={handleApproveMany}
        className="h-8 px-3 flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 transition-all active:scale-95"
      >
        <CheckCircle size={14} className="stroke-[2.5px] shrink-0" />
        <span className="text-xs font-medium">{t('phieuKho.bulkApproveAction')}</span>
      </button>
        )}
      </>
    ) : null;

  const canEditItem = useCallback(
    (item: PhieuKho) => canMutatePhieuKhoByTrangThai(item.trang_thai, canUpdate, canApprove),
    [canUpdate, canApprove]
  );
  const canDeleteItem = useCallback(
    (item: PhieuKho) => canMutatePhieuKhoByTrangThai(item.trang_thai, canDelete, canApprove),
    [canDelete, canApprove]
  );

  const detailPhieu = viewingPhieuFull ?? viewingItem;
  const detailCanEdit = detailPhieu
    ? canMutatePhieuKhoByTrangThai(detailPhieu.trang_thai, canUpdate, canApprove)
    : false;
  const detailCanDelete = detailPhieu
    ? canMutatePhieuKhoByTrangThai(detailPhieu.trang_thai, canDelete, canApprove)
    : false;

  return (
    <div className="flex-1 min-h-0 flex flex-col md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden">
      <PhieuKhoToolbar
        data={tableRows}
        chipCountsMode="unweighted"
        employeesForChips={empRef}
        doiTacForChips={doiTacForChips}
        loai={loaiTab}
        khoList={khoList}
        selectedCount={selectedIds.size}
        onAdd={() => {
          setEditingItem(null);
          setShowForm(true);
        }}
        onDeleteMany={handleDeleteMany}
        onExport={handleExport}
        bulkActions={bulkActions}
        canCreate={canCreate}
        canDelete={canDelete}
      />
      <div className="flex-1 min-h-0 flex flex-col md:px-4 md:pb-4 pt-1">
        <PhieuKhoList
          data={tableRows}
          serverTotalCount={totalCount}
          loai={loaiTab}
          columns={columns}
          onResizeColumn={resizeColumn}
          selectedIds={selectedIds}
          onToggleSelection={toggleSelection}
          onToggleAllSelection={toggleAllSelection}
          isLoading={isInitialLoading}
          isFetching={isFetchingOverlay}
          page={pagination.page}
          pageSize={pagination.pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onEdit={canUpdate ? handleEdit : undefined}
          onDelete={canDelete ? handleDelete : undefined}
          onView={setViewingItem}
          canEditItem={canEditItem}
          canDeleteItem={canDeleteItem}
        />
      </div>

      <AnimatePresence>
        {showForm && (
          <PhieuKhoForm
            loai={formLoai}
            khoList={khoList}
            initialData={isCopyMode ? editingItem : (editingPhieuFull ?? editingItem)}
            onClose={() => {
              setShowForm(false);
              setEditingItem(null);
              setIsCopyMode(false);
            }}
            onRequestAddKho={
              () =>
                new Promise<Kho | null>((resolve) => {
                  addKhoResolveRef.current = resolve;
                  setShowAddKho(true);
                })
            }
            onRequestAddHangHoa={
              canCreateHangHoa
                ? () =>
                    new Promise<HangHoa | null>((resolve) => {
                      addHangHoaResolveRef.current = resolve;
                      setShowAddHangHoa(true);
                    })
                : undefined
            }
            onRequestAddNcc={
              formLoai === 'nhap'
                ? () =>
                    new Promise<DoiTac | null>((resolve) => {
                      addDoiTacResolveRef.current = resolve;
                      setShowAddDoiTac('nha_cung_cap');
                    })
                : undefined
            }
            onRequestAddKh={
              formLoai === 'xuat'
                ? () =>
                    new Promise<DoiTac | null>((resolve) => {
                      addDoiTacResolveRef.current = resolve;
                      setShowAddDoiTac('khach_hang');
                    })
                : undefined
            }
            onRequestEditNcc={formLoai === 'nhap' && canUpdateDoiTac ? openEditDoiTac : undefined}
            onRequestEditKh={formLoai === 'xuat' && canUpdateDoiTac ? openEditDoiTac : undefined}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddKho && (
          <DanhSachKhoForm
            initialData={null}
            onClose={() => {
              setShowAddKho(false);
              addKhoResolveRef.current?.(null);
              addKhoResolveRef.current = null;
            }}
            onSuccessCreate={(kho) => {
              addKhoResolveRef.current?.(kho);
              setShowAddKho(false);
              addKhoResolveRef.current = null;
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showAddHangHoa && (
          <DanhSachHangHoaForm
            initialData={null}
            onClose={() => {
              setShowAddHangHoa(false);
              addHangHoaResolveRef.current?.(null);
              addHangHoaResolveRef.current = null;
            }}
            onSuccessCreate={(item) => {
              addHangHoaResolveRef.current?.(item);
              setShowAddHangHoa(false);
              addHangHoaResolveRef.current = null;
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showAddDoiTac && (
          <DoiTacForm
            stackLevel={1}
            initialData={null}
            loaiDoiTac={showAddDoiTac}
            nhomList={nhomList}
            tagList={tagList}
            defaultThuTu={nextThuTuDoiTac}
            onClose={() => {
              setShowAddDoiTac(null);
              addDoiTacResolveRef.current?.(null);
              addDoiTacResolveRef.current = null;
            }}
            onSuccessCreate={(item) => {
              addDoiTacResolveRef.current?.(item);
              setShowAddDoiTac(null);
              addDoiTacResolveRef.current = null;
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingDoiTacNested && (
          <DoiTacForm
            stackLevel={1}
            initialData={editingDoiTacNested}
            loaiDoiTac={editingDoiTacNested.loai_doi_tac}
            nhomList={nhomList}
            tagList={tagList}
            onClose={() => setEditingDoiTacNested(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingItem && !showForm && (
          <PhieuKhoDetail
            data={viewingPhieuFull ?? viewingItem}
            loai={loaiTab}
            onClose={() => setViewingItem(null)}
            onEdit={detailCanEdit ? handleEdit : undefined}
            onDelete={detailCanDelete ? handleDelete : undefined}
            onCopy={canCreate ? handleCopy : undefined}
            canApprove={canApprove}
          />
        )}
      </AnimatePresence>

      {bulkApprove && (
        <PhieuKhoBulkApproveDialog
          count={bulkApprove.ids.length}
          skipped={bulkApprove.skipped}
          isPending={approveManyMutation.isPending}
          onClose={() => setBulkApprove(null)}
          onConfirm={submitApproveMany}
        />
      )}

      <AnimatePresence>
        {showExport && (
          <ExportDialog
            open={showExport}
            onClose={() => setShowExport(false)}
            columns={exportColumnsPhieuKho}
            data={exportData}
            paginatedData={paginatedExportData}
            selectedData={selectedExportData}
            fileName={exportFileNamePhieuKhoTab(loaiTab)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default PhieuKhoTabContent;
