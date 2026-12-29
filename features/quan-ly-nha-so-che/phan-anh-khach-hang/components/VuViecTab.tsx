import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AnimatePresence } from 'framer-motion';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { CONFIRM_DELETE, CONFIRM_DELETE_ALL } from '../../../../lib/button-labels';
import { stableListQueryKeyPart } from '../../../../lib/list-query-key';
import { suaDuocNoiDung, xoaDuoc, type QuyenNguoiDung } from '../core/trang-thai';
import type { VuViecPakh } from '../core/types';
import { usePakhBoLocOptions } from '../hooks/use-pakh-bo-loc-options';
import {
  useDeleteManyPakhVuViec,
  useDeletePakhVuViec,
  usePakhDongLoiCuaVu,
  usePakhVuViecById,
  usePakhVuViecPaged,
} from '../hooks/use-phan-anh-khach-hang';
import { usePhanAnhKhachHangViewScope } from '../hooks/use-phan-anh-khach-hang-view-scope';
import { buildPakhListServerQuery } from '../services/phan-anh-khach-hang-service';
import { usePhanAnhKhachHangStore } from '../store/usePhanAnhKhachHangStore';
import { layNguCanhPhanAnh, type PrefillPhanAnh } from '../../tien-do-xuat-cont/services/tien-do.service';
import PakhToolbar from './PakhToolbar';
import VuViecDetail from './VuViecDetail';
import VuViecForm from './VuViecForm';
import VuViecList from './VuViecList';

/** Form sửa: chờ tải xong dòng lỗi rồi mới mount (form lấy defaultValues một lần). */
const FormSua: React.FC<{ vu: VuViecPakh; quyen: QuyenNguoiDung; onClose: () => void }> = ({ vu, quyen, onClose }) => {
  const { data: dongLoi } = usePakhDongLoiCuaVu(vu.id);
  if (!dongLoi) return null;
  return <VuViecForm initial={{ vu, dongLoi }} quyen={quyen} onClose={onClose} />;
};

const VuViecTab: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete, canApprove, canAdmin } = useModulePermissionFromContext();
  const confirm = useConfirmStore((s) => s.confirm);
  const quyen = useMemo<QuyenNguoiDung>(
    () => ({ canUpdate: !!canUpdate, canApprove: !!canApprove, canAdmin: !!canAdmin }),
    [canUpdate, canApprove, canAdmin]
  );

  const {
    searchTerm,
    filters,
    resetState,
    setSearchTerm,
    selectedIds,
    columns,
    resizeColumn,
    toggleSelection,
    toggleAllSelection,
    clearSelection,
    pagination,
    setPage,
    setPageSize,
  } = usePhanAnhKhachHangStore();

  const viewScope = usePhanAnhKhachHangViewScope();
  const { farmOptions, loaiLoiOptions } = usePakhBoLocOptions();

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<VuViecPakh | null>(null);
  const [viewingRaw, setViewing] = useState<VuViecPakh | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const taoTuTdxc = searchParams.get('tao_tdxc');
  const timTheoTdxc = searchParams.get('search');
  const [prefill, setPrefill] = useState<PrefillPhanAnh | null>(null);
  const daNapTdxc = useRef('');

  useEffect(() => {
    if (timTheoTdxc) setSearchTerm(timTheoTdxc);
  }, [timTheoTdxc, setSearchTerm]);

  useEffect(() => {
    if (!taoTuTdxc || !canCreate || daNapTdxc.current === taoTuTdxc) return;
    daNapTdxc.current = taoTuTdxc;
    layNguCanhPhanAnh(taoTuTdxc).then((kq) => {
      setPrefill(kq); setEditing(null); setViewing(null); setShowForm(true);
    }).catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'Không lấy được thông tin kế hoạch xuất cont.'));
  }, [taoTuTdxc, canCreate]);

  const listQuery = useMemo(
    () => buildPakhListServerQuery({ searchTerm, filters, viewScope }),
    [searchTerm, filters, viewScope]
  );
  const listQueryKey = useMemo(() => stableListQueryKeyPart(listQuery), [listQuery]);
  const pageQuery = usePakhVuViecPaged(Math.max(0, pagination.page - 1), pagination.pageSize, listQuery, !viewScope.isLoading);
  const rows = useMemo(() => pageQuery.data?.data ?? [], [pageQuery.data?.data]);
  const totalCount = pageQuery.data?.totalCount ?? 0;
  const { data: viewingFresh } = usePakhVuViecById(viewingRaw?.id);
  const viewing = viewingRaw ? (viewingFresh ?? rows.find((r) => r.id === viewingRaw.id) ?? viewingRaw) : null;

  const deleteMutation = useDeletePakhVuViec();
  const deleteManyMutation = useDeleteManyPakhVuViec();

  useEffect(() => () => resetState(), [resetState]);
  useEffect(() => {
    setPage(1);
  }, [listQueryKey, setPage]);
  const maxPage = Math.max(1, Math.ceil(totalCount / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, maxPage, setPage]);

  const openEdit = (item: VuViecPakh) => {
    setViewing(null);
    setEditing(item);
    setShowForm(true);
  };
  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setPrefill(null);
    if (searchParams.has('tao_tdxc')) {
      setSearchParams((prev) => { const n = new URLSearchParams(prev); n.delete('tao_tdxc'); return n; }, { replace: true });
    }
  };

  const handleDelete = (item: VuViecPakh) => {
    confirm({
      title: t('phanAnhKhachHang.deleteTitle'),
      message: t('phanAnhKhachHang.deleteMessage', { ma: item.ma_vu_viec }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: async () => {
        await deleteMutation.mutateAsync(item.id);
        setViewing((cur) => (cur?.id === item.id ? null : cur));
      },
    });
  };

  const coXoaVu = (it: VuViecPakh) => xoaDuoc(it.trang_thai, !!canDelete, !!canAdmin);

  const handleDeleteMany = () => {
    const ids = Array.from(selectedIds);
    const allowedIds = ids.filter((id) => {
      const it = rows.find((r) => r.id === id);
      return !!it && coXoaVu(it);
    });
    if (allowedIds.length === 0) {
      toast.message(t('phanAnhKhachHang.toast.deleteManyNoneAllowed'));
      return;
    }
    const skipped = ids.length - allowedIds.length;
    confirm({
      title: t('phanAnhKhachHang.deleteTitle'),
      message: t('common.deleteManyConfirm', { count: allowedIds.length }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE_ALL(),
      onConfirm: async () => {
        await deleteManyMutation.mutateAsync(allowedIds);
        if (skipped > 0) toast.message(t('phanAnhKhachHang.toast.deleteManyPartial'));
        clearSelection();
        setViewing((cur) => (cur && allowedIds.includes(cur.id) ? null : cur));
      },
    });
  };

  const quyenChiTiet = useMemo(() => ({ ...quyen, canDelete: !!canDelete }), [quyen, canDelete]);

  return (
    <div className="flex-1 min-h-0 flex flex-col md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden">
      <PakhToolbar
        useStore={usePhanAnhKhachHangStore}
        farmOptions={farmOptions}
        loaiLoiOptions={loaiLoiOptions}
        selectedCount={selectedIds.size}
        canCreate={!!canCreate}
        onDeleteMany={canDelete || canAdmin ? handleDeleteMany : undefined}
        onAdd={() => {
          setPrefill(null);
          setEditing(null);
          setShowForm(true);
        }}
      />
      <div className="flex-1 min-h-0 flex flex-col md:px-4 md:pb-4 pt-1">
        <VuViecList
          data={rows}
          columns={columns}
          onResizeColumn={resizeColumn}
          selectedIds={selectedIds}
          onToggleSelection={toggleSelection}
          onToggleAllSelection={toggleAllSelection}
          isLoading={!pageQuery.data && pageQuery.isPending}
          isFetching={!!pageQuery.data && pageQuery.isFetching}
          isError={pageQuery.isError}
          onRetry={() => void pageQuery.refetch()}
          page={pagination.page}
          pageSize={pagination.pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onView={setViewing}
          onEdit={canUpdate || canApprove || canAdmin ? openEdit : undefined}
          canEditItem={(it) => suaDuocNoiDung(it.trang_thai, quyen) || !!canUpdate || !!canApprove}
          onDelete={canDelete || canAdmin ? handleDelete : undefined}
          canDeleteItem={coXoaVu}
          serverTotalCount={totalCount}
        />
      </div>

      <AnimatePresence>
        {viewing && !showForm && (
          <VuViecDetail data={viewing} quyen={quyenChiTiet} onClose={() => setViewing(null)} onEdit={openEdit} onDelete={handleDelete} />
        )}
      </AnimatePresence>

      {showForm && !editing && <VuViecForm initial={null} prefill={prefill} quyen={quyen} onClose={closeForm} />}
      {showForm && editing && <FormSua key={editing.id} vu={editing} quyen={quyen} onClose={closeForm} />}
    </div>
  );
};

export default VuViecTab;
