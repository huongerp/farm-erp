import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ClipboardList } from 'lucide-react';
import { cn, formatDateShort, formatNumberVN } from '../../../../lib/utils';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import {
  useChiTietDonDatHangListPaged,
  useDonDatHangById,
  useDeleteDonDatHang,
  useUpdateDonDatHangTrangThai,
  useHoanTacNhanDuDonDatHang,
  usePhanLoaiDonDatHangChiTiet,
} from '../hooks/use-don-dat-hang';
import { useDonDatHangViewScope } from '../hooks/use-don-dat-hang-view-scope';
import { buildDonDatHangListServerQuery, fetchAllChiTietDonDatHangForListQuery } from '../services/don-dat-hang-service';
import { stableListQueryKeyPart } from '../../../../lib/list-query-key';
import { useDoiTacRefQuery, useEmployeesRefQuery, useHangHoaRefQuery, usePhieuDeXuatSoPhieuMinimalQuery } from '../../../../lib/hooks/use-ref-queries';
import { useKhoList } from '../../../kho-van/danh-sach-kho/hooks/use-kho';
import { locKhoTheoPhamVi } from '../utils/don-dat-hang-view-scope-filter';
import { useChiTietDonDatHangStore } from '../store/useChiTietDonDatHangStore';
import type { ChiTietDonDatHangFlat, DonDatHang } from '../core/types';
import { TRANG_THAI_DA_NHAN_DU } from '../core/types';
import { TRANG_THAI_KEY, STATUS_VARIANTS } from '../core/constants';
import { chenDongVatXuat } from '../core/vat';
import ChiTietDonDatHangToolbar from './ChiTietDonDatHangToolbar';
import { useDanhMucKeToanRef } from '../../../kho-van/danh-muc-ke-toan/hooks/use-danh-muc-ke-toan';
import { DM_KE_TOAN_CHUA_GAN } from '../services/don-dat-hang-list-query';
import DonDatHangDetail from './DonDatHangDetail';
import DonDatHangForm from './DonDatHangForm';
import TaoPhieuNhapTuDon from './TaoPhieuNhapTuDon';
import EmptyState from '../../../../components/shared/EmptyState';
import ListPageSkeleton from '../../../../components/shared/ListPageSkeleton';
import TablePaginationFooter from '../../../../components/shared/TablePaginationFooter';
import { getColumnCellStyle, getEffectiveColumnMinWidth } from '../../../../store/createGenericStore';
import type { ColumnConfig } from '../../../../store/createGenericStore';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { CONFIRM_DELETE } from '../../../../lib/button-labels';
import ExportDialog from '../../../../components/shared/LazyExportDialog';
import { useExportData } from '../../../../lib/useExportData';
import {
  mapChiTietDonDatHangFlatRow,
  getExportColumnsChiTietDonDatHang,
  exportFileNameDonDatHangChiTiet,
  CHI_TIET_EXPORT_SHEET_NAME,
} from '../utils/export-don-dat-hang-danh-sach';

function StatusBadge({ status, t }: { status: DonDatHang['trang_thai']; t: (k: string) => string }) {
  const key = TRANG_THAI_KEY[status];
  const label = t(`donDatHang.status.${key}`);
  const cls = STATUS_VARIANTS[status] ?? 'bg-muted text-muted-foreground border-border';
  return (
    <span className={cn('inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-medium border', cls)}>
      {label}
    </span>
  );
}

const ChiTietDonDatHangTab: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete, canApprove, canAdmin } = useModulePermissionFromContext();
  const confirm = useConfirmStore((s) => s.confirm);
  const { data: khoList = [], isPending: khoPending } = useKhoList();
  const { data: supplierList = [] } = useDoiTacRefQuery('nha_cung_cap');
  const { data: employees = [] } = useEmployeesRefQuery();
  const { data: hangHoaList = [] } = useHangHoaRefQuery();
  const { data: phanLoaiList = [] } = usePhanLoaiDonDatHangChiTiet();
  const { data: phieuDeXuatList = [] } = usePhieuDeXuatSoPhieuMinimalQuery();
  const viewScope = useDonDatHangViewScope();

  const {
    searchTerm,
    filters,
    resetState,
    pagination,
    setPage,
    setPageSize,
    sort,
    setSort,
    columns,
    resetColumns,
  } = useChiTietDonDatHangStore(
    useShallow((s) => ({
      searchTerm: s.searchTerm,
      filters: s.filters,
      resetState: s.resetState,
      pagination: s.pagination,
      setPage: s.setPage,
      setPageSize: s.setPageSize,
      sort: s.sort,
      setSort: s.setSort,
      columns: s.columns,
      resetColumns: s.resetColumns,
    }))
  );

  const emptySelectedIds = useMemo(() => new Set<string>(), []);
  const [showExport, setShowExport] = useState(false);
  const [exportRows, setExportRows] = useState<ChiTietDonDatHangFlat[]>([]);
  const [exportLoading, setExportLoading] = useState(false);
  const [viewingDonId, setViewingDonId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<DonDatHang | null>(null);
  const [openedFormFromDetailId, setOpenedFormFromDetailId] = useState<string | null>(null);
  const [createPhieuNhapFrom, setCreatePhieuNhapFrom] = useState<DonDatHang | null>(null);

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
  const pageQuery = useChiTietDonDatHangListPaged(pageIndex, listServerQuery, !phamVi.isLoading);
  const tableRows = useMemo(() => pageQuery.data?.data ?? [], [pageQuery.data]);
  const totalCount = pageQuery.data?.totalCount ?? 0;
  const isLoading = !pageQuery.data && pageQuery.isPending;
  const isFetchingOverlay = !!pageQuery.data && pageQuery.isFetching;

  const { data: viewingPoFull } = useDonDatHangById(viewingDonId ?? undefined, phamVi);
  const { data: editingPoFull } = useDonDatHangById(editingItem?.id, phamVi);
  const deleteMutation = useDeleteDonDatHang();
  const updateTrangThaiMutation = useUpdateDonDatHangTrangThai();
  const hoanTacNhanDuMutation = useHoanTacNhanDuDonDatHang();

  const phanLoaiOptions = useMemo(() => {
    return phanLoaiList.map((value) => ({ label: value, value, count: 1 }));
  }, [phanLoaiList]);

  const { data: dmKeToanList = [] } = useDanhMucKeToanRef();
  const dmKeToanOptions = useMemo(
    () => [
      { label: t('donDatHang.chiTietTab.dmKeToanChuaGan'), value: DM_KE_TOAN_CHUA_GAN, count: 1 },
      ...dmKeToanList.map((d) => ({ label: d.ten, value: d.id, count: 1 })),
    ],
    [dmKeToanList, t]
  );

  const danhMucCap1Options = useMemo(() => {
    const counts: Record<string, number> = {};
    const labels: Record<string, string> = {};
    hangHoaList.forEach((h) => {
      const id = h.danh_muc_cha_id?.trim();
      if (!id) return;
      counts[id] = (counts[id] ?? 0) + 1;
      labels[id] = h.ten_danh_muc_cap1?.trim() || id;
    });
    return Object.entries(counts)
      .sort(([a], [b]) => (labels[a] ?? a).localeCompare(labels[b] ?? b))
      .map(([value]) => ({ label: labels[value] ?? value, value, count: counts[value] }));
  }, [hangHoaList]);

  const danhMucCap2Options = useMemo(() => {
    const counts: Record<string, number> = {};
    const labels: Record<string, string> = {};
    hangHoaList.forEach((h) => {
      const id = h.danh_muc_id?.trim();
      if (!id) return;
      counts[id] = (counts[id] ?? 0) + 1;
      const cap1 = h.ten_danh_muc_cap1?.trim();
      const cap2 = h.ten_danh_muc_cap2?.trim() || id;
      labels[id] = cap1 ? `${cap1} / ${cap2}` : cap2;
    });
    return Object.entries(counts)
      .sort(([a], [b]) => (labels[a] ?? a).localeCompare(labels[b] ?? b))
      .map(([value]) => ({ label: labels[value] ?? value, value, count: counts[value] }));
  }, [hangHoaList]);

  const sortedPageRows = useMemo(() => {
    if (!sort.column || !sort.direction) return tableRows;
    const dir = sort.direction === 'asc' ? 1 : -1;
    return [...tableRows].sort((a, b) => {
      const aVal = (a as unknown as Record<string, unknown>)[sort.column!];
      const bVal = (b as unknown as Record<string, unknown>)[sort.column!];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return dir;
      if (bVal == null) return -dir;
      const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
      return cmp * dir;
    });
  }, [tableRows, sort.column, sort.direction]);

  useEffect(() => {
    return () => resetState();
  }, [resetState]);

  useEffect(() => {
    setPage(1);
  }, [listQueryKey, setPage]);

  useEffect(() => {
    const hasCategoryColumns =
      columns.some((c) => c.id === 'ten_danh_muc_ke_toan') &&
      columns.some((c) => c.id === 'ten_danh_muc_cap1') &&
      columns.some((c) => c.id === 'ten_danh_muc_cap2') &&
      columns.some((c) => c.id === 'phan_loai');
    if (!hasCategoryColumns) resetColumns();
  }, [columns, resetColumns]);

  const maxPage = Math.max(1, Math.ceil(totalCount / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, pagination.pageSize, maxPage, setPage]);

  const visibleColumns = useMemo(
    () => columns.filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [columns]
  );
  const tableMinWidth = useMemo(
    () => visibleColumns.reduce((sum, col) => sum + (col.width ?? getEffectiveColumnMinWidth(col, 120)), 0),
    [visibleColumns]
  );

  const exportColumnsChiTiet = useMemo(() => getExportColumnsChiTietDonDatHang(t), [t]);
  const exportMapChiTiet = useCallback((row: ChiTietDonDatHangFlat) => mapChiTietDonDatHangFlatRow(row), []);
  // File kế toán: mỗi đơn có VAT thêm một dòng «VAT x% PDX-…» sau dòng hàng cuối của đơn.
  const exportRowsCoVat = useMemo(() => chenDongVatXuat(exportRows), [exportRows]);
  const { exportData, selectedData: selectedExportData } =
    useExportData<ChiTietDonDatHangFlat>({
      data: exportRowsCoVat,
      isOpen: showExport && !exportLoading,
      mapFn: exportMapChiTiet,
      pagination,
      selectedIds: emptySelectedIds,
      keyExtractor: (row) => row.id,
    });
  // Cắt trang trên dòng thật rồi mới chèn dòng VAT — để «trang hiện tại» khớp bảng đang xem.
  const paginatedExportData = useMemo(() => {
    if (!showExport || exportLoading) return [];
    const start = (pagination.page - 1) * pagination.pageSize;
    return chenDongVatXuat(exportRows.slice(start, start + pagination.pageSize)).map(exportMapChiTiet);
  }, [showExport, exportLoading, exportRows, pagination.page, pagination.pageSize, exportMapChiTiet]);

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
    fetchAllChiTietDonDatHangForListQuery(listServerQuery)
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

  const handleRowClick = useCallback((row: ChiTietDonDatHangFlat) => {
    setViewingDonId(row.id_don_dat_hang);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setViewingDonId(null);
  }, []);

  const handleCloseForm = useCallback(() => {
    setShowForm(false);
    if (editingItem?.id === openedFormFromDetailId) setOpenedFormFromDetailId(null);
    setEditingItem(null);
  }, [editingItem?.id, openedFormFromDetailId]);

  const handleApprove = useCallback(
    (item: DonDatHang, payload: { trangThai: 'Đã xác nhận' | 'Hủy'; ghiChu?: string }) => {
      updateTrangThaiMutation.mutate(
        { id: item.id, trangThai: payload.trangThai, ghiChu: payload.ghiChu, notePrefix: '[Ghi chú phê duyệt]: ' },
        { onSuccess: () => setViewingDonId(null) }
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

  const handleDelete = useCallback(
    (id: string) => {
      confirm({
        title: t('donDatHang.deleteTitle'),
        message: t('donDatHang.deleteMessage'),
        variant: 'danger',
        confirmText: CONFIRM_DELETE(),
        onConfirm: async () => {
          deleteMutation.mutate(id, {
            onSuccess: () => {
              if (viewingDonId === id) setViewingDonId(null);
            },
          });
        },
      });
    },
    [confirm, t, deleteMutation, viewingDonId]
  );

  const renderCell = (row: ChiTietDonDatHangFlat, col: ColumnConfig) => {
    switch (col.id) {
      case 'so_po':
        return (
          <td key={col.id} className="px-4 py-3" style={getColumnCellStyle(col)}>
            <span
              role="button"
              tabIndex={0}
              className="inline-block max-w-full truncate whitespace-nowrap font-mono text-xs font-medium text-primary cursor-pointer hover:underline"
              onClick={(e) => {
                // Dòng <tr> cũng mở chi tiết khi bấm — chặn nổi bọt để không gọi 2 lần.
                e.stopPropagation();
                handleRowClick(row);
              }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleRowClick(row); } }}
              title={row.so_po}
            >
              {row.so_po}
            </span>
          </td>
        );
      case 'so_phieu_de_xuat':
        return (
          <td key={col.id} className="px-4 py-3 font-mono text-xs text-muted-foreground" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.so_phieu_de_xuat ?? ''}>
              {row.so_phieu_de_xuat?.trim() || '—'}
            </span>
          </td>
        );
      case 'ngay_dat':
        return (
          <td key={col.id} className="px-4 py-3 whitespace-nowrap text-muted-foreground text-sm" style={getColumnCellStyle(col)}>
            {formatDateShort(row.ngay_dat)}
          </td>
        );
      case 'ten_nha_cung_cap':
        return (
          <td key={col.id} className="px-4 py-3 text-sm" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.ten_nha_cung_cap ?? ''}>
              {row.ten_nha_cung_cap ?? '—'}
            </span>
          </td>
        );
      case 'ten_kho_nhan':
        return (
          <td key={col.id} className="px-4 py-3 text-sm text-muted-foreground" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.ten_kho_nhan ?? ''}>
              {row.ten_kho_nhan ?? '—'}
            </span>
          </td>
        );
      case 'ten_danh_muc_ke_toan':
      case 'ten_danh_muc_cap1':
      case 'ten_danh_muc_cap2':
      case 'phan_loai':
        return (
          <td key={col.id} className="px-4 py-3 text-sm text-muted-foreground" style={getColumnCellStyle(col)}>
            <span
              className="block truncate whitespace-nowrap"
              title={row[col.id as 'ten_danh_muc_ke_toan' | 'ten_danh_muc_cap1' | 'ten_danh_muc_cap2' | 'phan_loai'] ?? ''}
            >
              {row[col.id as 'ten_danh_muc_ke_toan' | 'ten_danh_muc_cap1' | 'ten_danh_muc_cap2' | 'phan_loai'] || '—'}
            </span>
          </td>
        );
      case 'muc_dich_su_dung':
        return (
          <td
            key={col.id}
            className="px-4 py-3 text-sm text-muted-foreground max-w-xl truncate min-w-[10rem]"
            style={getColumnCellStyle(col)}
            title={row.muc_dich_su_dung ?? ''}
          >
            {row.muc_dich_su_dung?.trim() || '—'}
          </td>
        );
      case 'ma_hang':
        return (
          <td key={col.id} className="px-4 py-3 font-mono text-xs" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.ma_hang ?? ''}>
              {row.ma_hang ?? '—'}
            </span>
          </td>
        );
      case 'ten_hang':
        return (
          <td key={col.id} className="px-4 py-3 text-sm min-w-[12rem]" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.ten_hang ?? ''}>
              {row.ten_hang ?? '—'}
            </span>
          </td>
        );
      case 'so_luong':
        return (
          <td key={col.id} className="px-4 py-3 whitespace-nowrap tabular-nums text-sm" style={getColumnCellStyle(col)}>
            {formatNumberVN(row.so_luong)}
          </td>
        );
      case 'don_gia':
        return (
          <td key={col.id} className="px-4 py-3 whitespace-nowrap tabular-nums text-sm text-muted-foreground" style={getColumnCellStyle(col)}>
            {formatNumberVN(row.don_gia)}
          </td>
        );
      case 'thanh_tien':
        return (
          <td key={col.id} className="px-4 py-3 whitespace-nowrap tabular-nums text-sm" style={getColumnCellStyle(col)}>
            {formatNumberVN(row.thanh_tien)}
          </td>
        );
      case 'don_vi_tinh':
        return (
          <td key={col.id} className="px-4 py-3 text-xs text-muted-foreground" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.don_vi_tinh ?? ''}>
              {row.don_vi_tinh ?? '—'}
            </span>
          </td>
        );
      case 'trang_thai':
        return (
          <td key={col.id} className="px-4 py-3" style={getColumnCellStyle(col)}>
            <StatusBadge status={row.trang_thai} t={t} />
          </td>
        );
      case 'ten_nguoi_dat':
        return (
          <td key={col.id} className="px-4 py-3 text-sm text-muted-foreground" style={getColumnCellStyle(col)}>
            <span className="block truncate whitespace-nowrap" title={row.ten_nguoi_dat ?? ''}>
              {row.ten_nguoi_dat ?? '—'}
            </span>
          </td>
        );
      case 'ghi_chu':
        return (
          <td
            key={col.id}
            className="px-4 py-3 text-xs text-muted-foreground max-w-xl truncate min-w-[10rem]"
            style={getColumnCellStyle(col)}
            title={row.ghi_chu ?? ''}
          >
            {row.ghi_chu ?? '—'}
          </td>
        );
      default:
        return (
          <td key={col.id} className="px-4 py-3 text-sm" style={getColumnCellStyle(col)}>
            —
          </td>
        );
    }
  };

  if (isLoading) {
    return <ListPageSkeleton />;
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 mt-1.5 rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <ChiTietDonDatHangToolbar
        data={tableRows}
        chipCountsMode="unweighted"
        supplierList={supplierList}
        khoList={khoLocOptions}
        employees={employees}
        danhMucCap1Options={danhMucCap1Options}
        danhMucCap2Options={danhMucCap2Options}
        phanLoaiOptions={phanLoaiOptions}
        dmKeToanOptions={dmKeToanOptions}
        onExport={handleExport}
      />

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
        {isFetchingOverlay ? (
          <div
            className="absolute inset-0 z-[25] pointer-events-none flex items-start justify-center pt-3 bg-background/30 backdrop-blur-[1px]"
            aria-busy="true"
            aria-live="polite"
          >
            <div
              className="h-6 w-6 rounded-full border-2 border-primary/35 border-t-primary animate-spin shadow-sm"
              aria-hidden
            />
          </div>
        ) : null}
        {totalCount === 0 ? (
          <EmptyState
            icon={<ClipboardList size={48} className="text-muted-foreground/50" />}
            title={t('donDatHang.chiTietTab.empty')}
            description={t('donDatHang.chiTietTab.emptyHint')}
          />
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full border-collapse" style={{ minWidth: tableMinWidth }}>
                <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur border-b border-border">
                  <tr>
                    {visibleColumns.map((col) => (
                      <th
                        key={col.id}
                        className="px-4 py-2.5 text-left text-xs font-semibold text-foreground/80 border-b border-border whitespace-nowrap cursor-pointer hover:bg-muted/80"
                        style={getColumnCellStyle(col)}
                        onClick={() => setSort(col.id, sort.column === col.id && sort.direction === 'asc' ? 'desc' : 'asc')}
                      >
                        {col.label}
                        {sort.column === col.id && (sort.direction === 'asc' ? ' ↑' : ' ↓')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedPageRows.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-border/50 hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => handleRowClick(row)}
                    >
                      {visibleColumns.map((col) => renderCell(row, col))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePaginationFooter
              totalRecords={totalCount}
              page={pagination.page}
              pageSize={pagination.pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              recordsLabel={t('donDatHang.footerRecords')}
            />
          </>
        )}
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

      {viewingPoFull && !showForm && (
        <DonDatHangDetail
          data={viewingPoFull}
          onClose={handleCloseDetail}
          onEdit={
            canUpdate
              ? (item) => {
                  setOpenedFormFromDetailId(item.id);
                  setViewingDonId(null);
                  setEditingItem(item);
                  setShowForm(true);
                }
              : undefined
          }
          onDelete={canDelete ? handleDelete : undefined}
          onApprove={canApprove ? handleApprove : undefined}
          onChangeStatus={canAdmin ? handleChangeStatus : undefined}
          onNhanDu={canCreate ? handleNhanDu : undefined}
          onHoanTacNhanDu={canCreate ? handleHoanTacNhanDu : undefined}
          // Chờ viewingPoFull load xong mới cho tạo phiếu nhập — xem giải thích trong DanhSachTab.tsx.
          onCreatePhieuNhapKho={canCreate && viewingPoFull ? () => setCreatePhieuNhapFrom(viewingPoFull) : undefined}
          idChiNhanhKhoNhan={
            khoList.find((k) => String(k.id) === String(viewingPoFull.id_kho_nhan))?.id_chi_nhanh ?? null
          }
        />
      )}

      <AnimatePresence>
        {createPhieuNhapFrom && (
          <TaoPhieuNhapTuDon don={createPhieuNhapFrom} khoList={khoList} onClose={() => setCreatePhieuNhapFrom(null)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showExport && (
          <ExportDialog
            key={`ddh-ct-export-${listQueryKey}`}
            open={showExport}
            onClose={() => setShowExport(false)}
            columns={exportColumnsChiTiet}
            data={exportData}
            paginatedData={paginatedExportData}
            selectedData={selectedExportData}
            fileName={exportFileNameDonDatHangChiTiet()}
            sheetName={CHI_TIET_EXPORT_SHEET_NAME}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChiTietDonDatHangTab;
