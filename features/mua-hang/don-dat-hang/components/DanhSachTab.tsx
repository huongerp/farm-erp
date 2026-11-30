import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import {
  useDonDatHangListPaged,
  useDonDatHangById,
  useDeleteDonDatHang,
  useDeleteDonDatHangMany,
  useUpdateDonDatHangTrangThai,
  useUpdateDonDatHangTrangThaiMany,
  useHoanTacNhanDuDonDatHang,
} from '../hooks/use-don-dat-hang';
import { useDonDatHangViewScope } from '../hooks/use-don-dat-hang-view-scope';
import { buildDonDatHangListServerQuery, fetchAllDonDatHangForListQuery } from '../services/don-dat-hang-service';
import { stableListQueryKeyPart } from '../../../../lib/list-query-key';
import { useDoiTacRefQuery, useEmployeesRefQuery, usePhieuDeXuatSoPhieuMinimalQuery } from '../../../../lib/hooks/use-ref-queries';
import { useKhoList } from '../../../kho-van/danh-sach-kho/hooks/use-kho';
import { locKhoTheoPhamVi } from '../utils/don-dat-hang-view-scope-filter';
import { useDonDatHangStore } from '../store/useDonDatHangStore';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { CONFIRM_DELETE, CONFIRM_DELETE_ALL, CONFIRM_YES } from '../../../../lib/button-labels';
import type { DonDatHang } from '../core/types';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import { TRANG_THAI_DA_NHAN_DU, TRANG_THAI_DA_XAC_NHAN, TRANG_THAI_HUY } from '../core/types';
import { canBulkApproveDonDatHang } from '../core/constants';
import DonDatHangToolbar from './DonDatHangToolbar';
import DonDatHangList from './DonDatHangList';
import DonDatHangForm from './DonDatHangForm';
import DonDatHangDetail from './DonDatHangDetail';
import ExportDialog from '../../../../components/shared/LazyExportDialog';
import TaoPhieuNhapTuDon from './TaoPhieuNhapTuDon';
import { useExportData } from '../../../../lib/useExportData';
import {
  DON_DAT_HANG_LIST_EXPORT_KEYS,
  LIST_EXPORT_SHEET_NAME,
  mapDonDatHangListRow,
  getExportColumnsDonDatHangList,
  exportFileNameDonDatHangList,
} from '../utils/export-don-dat-hang-danh-sach';
import NutInHangLoat from '../../../../components/shared/phieu-in/NutInHangLoat';

/** Đồng bộ Google Sheet tự động — nguồn v_xuat_don_dat_hang (services/sheets/src/core/nguon-dong-bo.ts). */
const DONG_BO_DON_DAT_HANG = { moduleId: 'mua-hang/don-dat-hang' };
// Mặc định `= []` sẽ ra mảng mới mỗi render khi query kho chưa có dữ liệu → listServerQuery đổi liên tục
// → khối điều chỉnh-lúc-render (exportSync) gọi setState vô hạn ("Too many re-renders").
const KHO_RONG: Kho[] = [];

const DanhSachTab: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete, canApprove, canAdmin } = useModulePermissionFromContext();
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
  } = useDonDatHangStore();

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<DonDatHang | null>(null);
  const [viewingItem, setViewingItem] = useState<DonDatHang | null>(null);
  const [openedFormFromDetailId, setOpenedFormFromDetailId] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [exportRows, setExportRows] = useState<DonDatHang[]>([]);
  const [exportLoading, setExportLoading] = useState(false);
  const [createPhieuNhapFrom, setCreatePhieuNhapFrom] = useState<DonDatHang | null>(null);

  const { data: supplierList = [] } = useDoiTacRefQuery('nha_cung_cap');
  const { data: khoList = KHO_RONG, isPending: khoPending } = useKhoList();
  const { data: employees = [] } = useEmployeesRefQuery();
  const { data: phieuDeXuatList = [] } = usePhieuDeXuatSoPhieuMinimalQuery();
  const viewScope = useDonDatHangViewScope();
  const listServerQuery = useMemo(
    () =>
      buildDonDatHangListServerQuery({
        searchTerm,
        filters,
        viewScope,
        khoList,
      }),
    [searchTerm, filters, viewScope, khoList]
  );
  const listQueryKey = useMemo(() => stableListQueryKeyPart(listServerQuery), [listServerQuery]);
  // Chờ đủ quyền + danh sách kho mới truy vấn, tránh chớp ra đơn của farm khác.
  const phamVi = useMemo(
    () => ({ scope: listServerQuery.scope, isLoading: viewScope.isLoading || (!viewScope.viewAll && khoPending) }),
    [listServerQuery.scope, viewScope.isLoading, viewScope.viewAll, khoPending]
  );
  const khoLocOptions = useMemo(() => locKhoTheoPhamVi(khoList, phamVi.scope), [khoList, phamVi.scope]);
  const pageIndex = Math.max(0, pagination.page - 1);
  const pageQuery = useDonDatHangListPaged(pageIndex, listServerQuery, !phamVi.isLoading);
  const tableRows = useMemo(() => pageQuery.data?.data ?? [], [pageQuery.data]);
  const totalCount = pageQuery.data?.totalCount ?? 0;
  const isInitialLoading = !pageQuery.data && pageQuery.isPending;
  const isFetchingOverlay = !!pageQuery.data && pageQuery.isFetching;

  const { data: viewingPoFull } = useDonDatHangById(viewingItem?.id, phamVi);
  const { data: editingPoFull } = useDonDatHangById(editingItem?.id, phamVi);
  const deleteMutation = useDeleteDonDatHang();
  const deleteManyMutation = useDeleteDonDatHangMany();
  const updateTrangThaiMutation = useUpdateDonDatHangTrangThai();
  const hoanTacNhanDuMutation = useHoanTacNhanDuDonDatHang();
  const trangThaiManyMutation = useUpdateDonDatHangTrangThaiMany();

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

  // Đồng bộ viewing với bản mới trong trang sau refetch. Điều chỉnh ngay lúc render khi
  // tableRows / viewingItem đổi — cùng điều kiện với deps của effect cũ.
  const [dongBoViewing, setDongBoViewing] = useState({ tableRows, viewingItem });
  if (dongBoViewing.tableRows !== tableRows || dongBoViewing.viewingItem !== viewingItem) {
    setDongBoViewing({ tableRows, viewingItem });
    const fresh = viewingItem ? tableRows.find((p) => p.id === viewingItem.id) : undefined;
    if (fresh && fresh !== viewingItem) setViewingItem(fresh);
  }

  const exportColumnsList = useMemo(() => getExportColumnsDonDatHangList(t), [t]);
  const exportMapList = useCallback((item: DonDatHang) => mapDonDatHangListRow(item), []);
  const { exportData, paginatedData: paginatedExportData, selectedData: selectedExportData } =
    useExportData<DonDatHang>({
      data: exportRows,
      isOpen: showExport && !exportLoading,
      mapFn: exportMapList,
      pagination,
      selectedIds,
      keyExtractor: (p) => p.id,
    });

  // Phần đồng bộ (đóng dialog → xoá dữ liệu; mở / đổi bộ lọc → bật loading) điều chỉnh ngay
  // lúc render khi deps đổi; effect chỉ còn tải dữ liệu (setState trong callback async).
  const [exportSync, setExportSync] = useState({ showExport, listQueryKey, listServerQuery });
  if (
    exportSync.showExport !== showExport ||
    exportSync.listQueryKey !== listQueryKey ||
    exportSync.listServerQuery !== listServerQuery
  ) {
    setExportSync({ showExport, listQueryKey, listServerQuery });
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
    fetchAllDonDatHangForListQuery(listServerQuery)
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
      toast.warning(t('donDatHang.noExportData'));
      return;
    }
    setShowExport(true);
  }, [totalCount, t]);

  const handleEdit = (item: DonDatHang) => {
    setEditingItem(item);
    setViewingItem(null);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    if (editingItem?.id === openedFormFromDetailId) setOpenedFormFromDetailId(null);
    setEditingItem(null);
  };

  const handleApprove = useCallback(
    (item: DonDatHang, payload: { trangThai: 'Đã xác nhận' | 'Hủy'; ghiChu?: string }) => {
      updateTrangThaiMutation.mutate(
        { id: item.id, trangThai: payload.trangThai, ghiChu: payload.ghiChu, notePrefix: '[Ghi chú phê duyệt]: ' },
        { onSuccess: () => setViewingItem(null) }
      );
    },
    [updateTrangThaiMutation]
  );

  const handleChangeStatus = useCallback(
    (item: DonDatHang, payload: { trangThai: DonDatHang['trang_thai']; ghiChu?: string }) => {
      updateTrangThaiMutation.mutate({
        id: item.id,
        trangThai: payload.trangThai,
        ghiChu: payload.ghiChu,
        notePrefix: '[Chuyển trạng thái]: ',
      });
    },
    [updateTrangThaiMutation]
  );

  // Nhân viên nhận hàng: popup xác nhận nằm trong DonDatHangDetail, ở đây chỉ ghi trạng thái.
  const handleNhanDu = useCallback(
    (item: DonDatHang) => updateTrangThaiMutation.mutate({ id: item.id, trangThai: TRANG_THAI_DA_NHAN_DU }),
    [updateTrangThaiMutation]
  );

  const handleHoanTacNhanDu = useCallback(
    (item: DonDatHang) => hoanTacNhanDuMutation.mutate(item.id),
    [hoanTacNhanDuMutation]
  );

  const handleDelete = (id: string) => {
    confirm({
      title: t('donDatHang.deleteTitle'),
      message: t('donDatHang.deleteMessage'),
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
      title: t('donDatHang.deleteTitle'),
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

  /** Duyệt / hủy hàng loạt — chỉ chạy đơn đang Chờ duyệt, đơn khác bị bỏ qua và báo số đã bỏ. */
  const handleApproveMany = (trangThai: typeof TRANG_THAI_DA_XAC_NHAN | typeof TRANG_THAI_HUY) => {
    const ids = Array.from(selectedIds);
    const allowedIds = ids.filter((id) => {
      const item = tableRows.find((p) => p.id === id);
      return item && canBulkApproveDonDatHang(item.trang_thai, canApprove);
    });
    if (allowedIds.length === 0) {
      toast.message(t('donDatHang.toast.bulkApproveNoneAllowed'));
      return;
    }
    const skipped = ids.length - allowedIds.length;
    const isHuy = trangThai === TRANG_THAI_HUY;
    confirm({
      title: isHuy ? t('donDatHang.bulkRejectTitle') : t('donDatHang.bulkApproveTitle'),
      message: isHuy
        ? t('donDatHang.bulkRejectMessage', { count: allowedIds.length })
        : t('donDatHang.bulkApproveMessage', { count: allowedIds.length }),
      variant: isHuy ? 'danger' : 'warning',
      confirmText: CONFIRM_YES(),
      onConfirm: async () => {
        if (skipped > 0) toast.message(t('donDatHang.toast.bulkApprovePartialSkipped'));
        await trangThaiManyMutation.mutateAsync({
          ids: allowedIds,
          trangThai,
          notePrefix: '[Ghi chú phê duyệt]: ',
        });
        clearSelection();
        if (viewingItem && allowedIds.includes(viewingItem.id)) setViewingItem(null);
      },
    });
  };

  const bulkActions =
    selectedIds.size > 0 ? (
      <div className="flex items-center gap-1.5">
        <NutInHangLoat mau="don-dat-hang" ids={Array.from(selectedIds)} />
        {canApprove && (
          <>
        <button
          type="button"
          onClick={() => handleApproveMany(TRANG_THAI_DA_XAC_NHAN)}
          className="h-8 px-3 flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 transition-all active:scale-95"
        >
          <CheckCircle size={14} className="stroke-[2.5px] shrink-0" />
          <span className="text-xs font-medium">{t('donDatHang.bulkApproveAction')}</span>
        </button>
        <button
          type="button"
          onClick={() => handleApproveMany(TRANG_THAI_HUY)}
          className="h-8 px-3 flex items-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 transition-all active:scale-95"
        >
          <XCircle size={14} className="stroke-[2.5px] shrink-0" />
          <span className="text-xs font-medium">{t('donDatHang.bulkRejectAction')}</span>
        </button>
          </>
        )}
      </div>
    ) : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden">
      <DonDatHangToolbar
        data={tableRows}
        chipCountsMode="unweighted"
        supplierList={supplierList}
        khoList={khoLocOptions}
        employees={employees}
        selectedCount={selectedIds.size}
        onAdd={() => {
          setEditingItem(null);
          setOpenedFormFromDetailId(null);
          setShowForm(true);
        }}
        onDeleteMany={handleDeleteMany}
        onExport={handleExport}
        bulkActions={bulkActions}
        canCreate={canCreate}
        canDelete={canDelete}
      />
      <div className="flex-1 min-h-0 flex flex-col md:px-4 md:pb-4 pt-1">
        <DonDatHangList
          data={tableRows}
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
          serverTotalCount={totalCount}
          onEdit={canUpdate ? handleEdit : undefined}
          onDelete={canDelete ? handleDelete : undefined}
          onView={setViewingItem}
        />
      </div>

      <AnimatePresence>
        {showForm && (
          <DonDatHangForm
            supplierList={supplierList}
            khoList={khoList}
            employees={employees}
            phieuDeXuatList={phieuDeXuatList}
            initialData={editingPoFull ?? editingItem}
            onClose={handleCloseForm}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showExport && (
          <ExportDialog
            key={`ddh-export-${listQueryKey}`}
            open={showExport}
            onClose={() => setShowExport(false)}
            columns={exportColumnsList}
            data={exportData}
            paginatedData={paginatedExportData}
            selectedData={selectedExportData}
            fileName={exportFileNameDonDatHangList()}
            visibleColumnKeys={[...DON_DAT_HANG_LIST_EXPORT_KEYS]}
            sheetName={LIST_EXPORT_SHEET_NAME}
            dongBo={DONG_BO_DON_DAT_HANG}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingItem && !showForm && (
          <DonDatHangDetail
            data={viewingPoFull ?? viewingItem}
            onClose={() => setViewingItem(null)}
            onEdit={canUpdate ? (item) => {
              setOpenedFormFromDetailId(item.id);
              setViewingItem(null);
              setEditingItem(item);
              setShowForm(true);
            } : undefined}
            onDelete={canDelete ? handleDelete : undefined}
            onApprove={canApprove ? handleApprove : undefined}
            onChangeStatus={canAdmin ? handleChangeStatus : undefined}
            onNhanDu={canCreate ? handleNhanDu : undefined}
            onHoanTacNhanDu={canCreate ? handleHoanTacNhanDu : undefined}
            // Chờ viewingPoFull load xong mới cho tạo phiếu nhập — nếu không, item có thể là dòng
            // summary (chưa có chi_tiet) và phiếu nhập tạo ra sẽ trống, không có dòng hàng nào.
            onCreatePhieuNhapKho={
              // Đơn lập từ đề xuất NSC: hàng nhập kho NSC bằng phiếu kho NSC, không nhập kho Kho vận từ đơn.
              canCreate && viewingPoFull && !viewingPoFull.id_farm_de_xuat_mua_hang
                ? () => setCreatePhieuNhapFrom(viewingPoFull)
                : undefined
            }
            idChiNhanhKhoNhan={
              khoList.find((k) => String(k.id) === String((viewingPoFull ?? viewingItem).id_kho_nhan))?.id_chi_nhanh ?? null
            }
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {createPhieuNhapFrom && (
          <TaoPhieuNhapTuDon don={createPhieuNhapFrom} khoList={khoList} onClose={() => setCreatePhieuNhapFrom(null)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default DanhSachTab;
