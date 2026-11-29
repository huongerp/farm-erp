import React, { useState, useCallback, useEffect, useMemo } from 'react';
import type { HangHoaListServerQuery } from './services/hang-hoa-list-query';
import { fetchAllHangHoaForListQuery, getHangHoaDangDung, getDmKeToanRefForImport } from './services/hang-hoa-service';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import { Package, ClipboardList } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import { useModulePermissionFromContext } from '../../../components/shared/ModulePermissionGuard';
import DanhSachHangHoaToolbar from './components/DanhSachHangHoaToolbar';
import DanhSachHangHoaList from './components/DanhSachHangHoaList';
import DanhSachHangHoaForm from './components/DanhSachHangHoaForm';
import DanhSachHangHoaDetail from './components/DanhSachHangHoaDetail';
import DinhMucTonTab from './components/DinhMucTonTab';
import InTemQrDialog from './components/InTemQrDialog';
import GanDmKeToanDialog from './components/GanDmKeToanDialog';
import XoaHangHoaDangDungDialog from '../../../components/shared/XoaHangHoaDangDungDialog';
import { phanLoaiXoa, type PhanLoaiXoa } from '../../../lib/hang-hoa-dang-dung';
import { useHangHoaRefQuery } from '../../../lib/hooks/use-ref-queries';
import ImportDialog from '../../../components/shared/LazyImportDialog';
import type { ImportReferenceSheet, ImportSampleRow } from '../../../components/shared/ImportDialog';
import ExportDialog from '../../../components/shared/LazyExportDialog';
import {
  useHangHoaPage,
  useHangHoaTomTat,
  useDeleteHangHoa,
  useDeleteHangHoaMany,
  useUpdateHangHoaStatus,
  useImportHangHoa,
} from './hooks/use-hang-hoa';
import { useDinhMucTonKho } from '../ton-kho/hooks/use-ton-kho';
import { useDanhMucHangHoaList } from '../danh-muc-hang-hoa/hooks/use-danh-muc-hang-hoa';
import { useHangHoaStore } from './store/useHangHoaStore';
import { useConfirmStore } from '../../../store/useConfirmStore';
import { CONFIRM_DELETE, CONFIRM_DELETE_ALL, CONFIRM_YES } from '../../../lib/button-labels';
import { useExportData } from '../../../lib/useExportData';
import { useXemGiaNhap } from '../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import { locCotTheoQuyenXemGia } from './utils/an-gia';
import { TRANG_THAI_HOAT_DONG } from '../../../lib/constants';
import type { HangHoa } from './core/types';
import type { DinhMucSummaryMap } from './components/DanhSachHangHoaList';
import type { HangHoaRefColumn, ImportHangHoaResult } from './services/hang-hoa-service';
import type { ImportMode, ImportOptions } from '../../../lib/import-types';


const DanhSachHangHoaPage: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete } = useModulePermissionFromContext();
  const confirm = useConfirmStore((s) => s.confirm);
  const xemGia = useXemGiaNhap();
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
    sort,
  } = useHangHoaStore();

  const [activeTab, setActiveTab] = useState<'danhSach' | 'dinhMucTon'>('danhSach');
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showInTem, setShowInTem] = useState(false);
  const [showGanDmKt, setShowGanDmKt] = useState(false);
  /** Danh mục hàng hoá (cache dùng chung) — lấy mã/tên cho các dòng đã chọn ở mọi trang. */
  const { data: hangHoaRef = [] } = useHangHoaRefQuery();
  const [showExport, setShowExport] = useState(false);
  const [editingItem, setEditingItem] = useState<HangHoa | null>(null);
  // Bản chụp lúc mở chi tiết; bản hiển thị (viewingItem) lấy dòng mới nhất từ trang đang xem khi refetch.
  const [viewingSnapshot, setViewingItem] = useState<HangHoa | null>(null);
  const [importErrors, setImportErrors] = useState<ImportHangHoaResult['errors']>([]);
  /** Kết quả kiểm tra trước khi xoá — có hàng đang dùng ở phiếu thì mở dialog liệt kê phiếu. */
  const [xoaPhanLoai, setXoaPhanLoai] = useState<PhanLoaiXoa | null>(null);

  /**
   * Bộ lọc gửi thẳng xuống PostgREST — trước đây trang này tải toàn bộ danh mục
   * hàng hoá (hàng nghìn dòng, kèm mô tả và ảnh) rồi mới lọc ở trình duyệt.
   */
  const listServerQuery: HangHoaListServerQuery = useMemo(
    () => ({
      page: pagination.page - 1,
      pageSize: pagination.pageSize,
      searchTerm,
      status: filters.status ?? [],
      idDanhMucCha: filters.id_danh_muc_cha ?? [],
      idDanhMuc: filters.id_danh_muc ?? [],
      dvt: filters.dvt ?? [],
      idDanhMucKeToan: filters.dmKeToanIds ?? [],
      sortColumn: sort.column,
      sortDirection: sort.direction,
      anGia: !xemGia,
    }),
    [pagination.page, pagination.pageSize, searchTerm, filters, sort, xemGia]
  );

  /** Tóm tắt 3 cột cho số thứ tự kế tiếp + gợi ý đơn vị tính (không tải cả bảng). */
  const { data: tomTatList = [] } = useHangHoaTomTat();

  const pageQuery = useHangHoaPage(listServerQuery);
  const pageList = useMemo(() => pageQuery.data?.data ?? [], [pageQuery.data]);
  // Bản ghi đang mở vừa được cập nhật ở trang hiện tại → drawer hiện bản mới.
  const viewingItem = useMemo(
    () => (viewingSnapshot ? (pageList.find((h) => h.id === viewingSnapshot.id) ?? viewingSnapshot) : null),
    [pageList, viewingSnapshot]
  );
  const totalCount = pageQuery.data?.totalCount ?? 0;
  const isLoading = !pageQuery.data && pageQuery.isPending;
  const isFetching = !!pageQuery.data && pageQuery.isFetching;
  const { data: danhMucList = [] } = useDanhMucHangHoaList();
  const { data: dinhMucMap } = useDinhMucTonKho();

  /** Map hang_hoa_id -> { tong (sum ton_toi_thieu), soKho } cho cột Tổng định mức (tab Danh sách). */
  const dinhMucSummaryMap = useMemo<DinhMucSummaryMap>(() => {
    const out: DinhMucSummaryMap = {};
    if (!dinhMucMap) return out;
    dinhMucMap.forEach((ton, key) => {
      const [, hang_hoa_id] = key.split('|');
      if (!out[hang_hoa_id]) out[hang_hoa_id] = { tong: 0, soKho: 0 };
      out[hang_hoa_id].tong += ton;
      out[hang_hoa_id].soKho += 1;
    });
    return out;
  }, [dinhMucMap]);
  const nextThuTu = useMemo(
    () => (tomTatList.length === 0 ? 1 : Math.max(...tomTatList.map((h) => h.thu_tu ?? 0)) + 1),
    [tomTatList]
  );
  /** Các đơn vị tính đã có trong bảng – gợi ý khi nhập DVT (datalist). */
  const existingDvtList = useMemo(
    () =>
      [...new Set(tomTatList.map((h) => h.dvt).filter((x): x is string => x != null && x.trim() !== ''))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [tomTatList]
  );
  /** Các phẩm cấp đã có trong bảng – gợi ý khi nhập phẩm cấp (datalist). */
  const existingPhamCapList = useMemo(
    () =>
      [...new Set(tomTatList.map((h) => h.pham_cap).filter((x): x is string => x != null && x.trim() !== ''))].sort(
        (a, b) => a.localeCompare(b)
      ),
    [tomTatList]
  );
  const deleteMutation = useDeleteHangHoa();
  const deleteManyMutation = useDeleteHangHoaMany();
  const statusMutation = useUpdateHangHoaStatus();
  const importMutation = useImportHangHoa(() => {});

  const IMPORT_COLUMNS = useMemo(
    () => [
      { key: 'ma_hang_hoa', label: t('hangHoa.form.code'), required: true, hint: t('hangHoa.import.hint_ma_hang_hoa') },
      { key: 'ten_hang_hoa', label: t('hangHoa.form.name'), required: true, hint: t('hangHoa.import.hint_ten_hang_hoa') },
      { key: 'danh_muc', label: t('hangHoa.import.danhMucCol'), required: true, hint: t('hangHoa.import.hint_danh_muc') },
      { key: 'dvt', label: t('hangHoa.form.unit'), required: true, hint: t('hangHoa.import.hint_dvt') },
      { key: 'pham_cap', label: t('hangHoa.form.phamCap'), hint: t('hangHoa.import.hint_pham_cap') },
      { key: 'dm_ke_toan', label: t('hangHoa.form.dmKeToan'), hint: t('hangHoa.import.hint_dm_ke_toan') },
      { key: 'don_gia', label: t('hangHoa.form.price'), hint: t('hangHoa.import.hint_don_gia') },
      { key: 'mo_ta', label: t('hangHoa.store.descCol'), hint: t('hangHoa.import.hint_mo_ta') },
      { key: 'trang_thai', label: t('hangHoa.store.statusCol'), hint: t('hangHoa.import.hint_trang_thai') },
    ],
    [t]
  );

  const importSampleRows = useMemo<ImportSampleRow[]>(
    () => [
      ['SP-001', 'Giấy A4 70gsm', 'VPP', 'Ram', '', '', 50000, 'Giấy in chất lượng cao', 'Đang hoạt động'],
      ['SP-002', 'Bút bi xanh', 'VPP', 'Cây', '', '', 5000, '', 'Đang hoạt động'],
    ],
    []
  );

  const { data: dmKtImportRef = [] } = useQuery({
    queryKey: ['hangHoa', 'dmKeToanRefImport'],
    queryFn: getDmKeToanRefForImport,
    enabled: showImport,
    staleTime: 1000 * 60 * 15,
  });

  const importReferenceSheets = useMemo<ImportReferenceSheet[]>(() => {
    const danhMucCha = danhMucList.filter((d) => !d.id_cha || d.id_cha.trim() === '');
    const danhMucCon = danhMucList.filter((d) => d.id_cha && d.id_cha.trim() !== '');
    const chaById: Record<string, string> = {};
    danhMucCha.forEach((d) => { chaById[d.id] = d.ten_danh_muc; });

    const dmData = danhMucCon.map((d) => [
      d.ma_danh_muc,
      d.ten_danh_muc,
      d.id_cha ? chaById[d.id_cha] ?? '' : '',
    ]);

    const dvtSet = [...new Set(tomTatList.map((h) => h.dvt).filter((x): x is string => x != null && x.trim() !== ''))].sort();

    const sheets: ImportReferenceSheet[] = [
      {
        name: t('hangHoa.import.refSheetDanhMuc'),
        headers: [t('hangHoa.import.refMaDanhMuc'), t('hangHoa.import.refTenDanhMuc'), t('hangHoa.import.refTenCap1')],
        data: dmData,
      },
    ];

    if (dvtSet.length > 0) {
      sheets.push({
        name: t('hangHoa.import.refSheetDVT'),
        headers: [t('hangHoa.form.unit')],
        data: dvtSet.map((d) => [d]),
      });
    }

    if (dmKtImportRef.length > 0) {
      sheets.push({
        name: t('hangHoa.import.refSheetDmKeToan'),
        headers: [t('hangHoa.import.refMaDmKeToan'), t('hangHoa.import.refTenDmKeToan'), t('hangHoa.import.refPhanLoaiDmKeToan')],
        data: dmKtImportRef.map((d) => [d.ma_dm, d.ten, d.phan_loai]),
      });
    }

    return sheets;
  }, [danhMucList, tomTatList, dmKtImportRef, t]);

  const EXPORT_COLUMNS = useMemo(
    () =>
      locCotTheoQuyenXemGia(
        [
          { key: 'thu_tu', label: t('hangHoa.store.orderCol') },
          { key: 'ma_hang_hoa', label: t('hangHoa.store.codeCol') },
          { key: 'ten_hang_hoa', label: t('hangHoa.store.nameCol') },
          { key: 'ten_danh_muc', label: t('hangHoa.store.categoryCol') },
          { key: 'ten_danh_muc_ke_toan', label: t('hangHoa.store.dmKeToanCol') },
          { key: 'dvt', label: t('hangHoa.store.unitCol') },
          { key: 'pham_cap', label: t('hangHoa.store.phamCapCol') },
          { key: 'don_gia', label: t('hangHoa.store.priceCol') },
          { key: 'mo_ta', label: t('hangHoa.store.descCol') },
          { key: 'trang_thai_text', label: t('hangHoa.store.statusCol') },
        ],
        xemGia,
        (c) => c.key
      ),
    [t, xemGia]
  );

  useEffect(() => {
    return () => resetState();
  }, [resetState]);


  /** Xuất file cần TẤT CẢ bản ghi khớp bộ lọc — chỉ tải khi mở hộp thoại Xuất. */
  const [exportRows, setExportRows] = useState<HangHoa[]>([]);
  const [exportLoading, setExportLoading] = useState(false);
  // Đóng hộp thoại → xoá dữ liệu xuất; mở (hoặc bộ lọc đổi khi đang mở) → bật loading.
  // Chỉnh state ngay khi render; effect bên dưới chỉ lo tải dữ liệu.
  const [prevExportSync, setPrevExportSync] = useState({ show: showExport, query: listServerQuery });
  if (prevExportSync.show !== showExport || prevExportSync.query !== listServerQuery) {
    setPrevExportSync({ show: showExport, query: listServerQuery });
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
    fetchAllHangHoaForListQuery(listServerQuery)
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
  }, [showExport, listServerQuery]);

  const exportPagination = useMemo(
    () => ({ page: 1, pageSize: Math.max(exportRows.length, 1) }),
    [exportRows.length]
  );

  const exportMapFn = useCallback(
    (item: HangHoa) => ({
      thu_tu: item.thu_tu,
      ma_hang_hoa: item.ma_hang_hoa,
      ten_hang_hoa: item.ten_hang_hoa,
      ten_danh_muc: item.ten_danh_muc ?? '',
      ten_danh_muc_ke_toan: item.ten_danh_muc_ke_toan ?? '',
      dvt: item.dvt ?? '',
      pham_cap: item.pham_cap ?? '',
      // Không xem được giá → không đưa giá vào dữ liệu xuất (kể cả khi file/Google Sheet lấy theo hàng).
      ...(xemGia ? { don_gia: item.don_gia ?? '' } : {}),
      mo_ta: item.mo_ta ?? '',
      trang_thai_text:
        item.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG ? t('hangHoa.active') : t('hangHoa.inactive'),
    }),
    [t, xemGia]
  );

  const { exportData, paginatedData: paginatedExportData, selectedData: selectedExportData } = useExportData({
    data: exportRows,
    isOpen: showExport && !exportLoading,
    mapFn: exportMapFn,
    pagination: exportPagination,
    selectedIds,
    keyExtractor: (item) => item.id,
  });

  const visibleColumnKeys = useMemo(() => EXPORT_COLUMNS.map((c) => c.key), [EXPORT_COLUMNS]);

  const handleEdit = (item: HangHoa) => {
    setEditingItem(item);
    setShowForm(true);
  };

  const handleAdd = () => {
    setEditingItem(null);
    setShowForm(true);
  };

  const handleView = (item: HangHoa) => {
    setViewingItem(item);
  };

  /**
   * Hỏi DB phiếu nào đang dùng các hàng định xoá. Không hàng nào bị dùng thì hỏi xác nhận như cũ.
   * Nếu có, mở dialog: chỉ xoá hàng không dùng, liệt kê phiếu của các hàng còn lại.
   */
  const kiemTraTruocKhiXoa = async (ids: string[], xacNhanXoa: () => void) => {
    const toastId = toast.loading(t('common.xoaDangDung.dangKiemTra'));
    try {
      const kq = phanLoaiXoa(ids, await getHangHoaDangDung(ids));
      if (kq.dangDung.length === 0) xacNhanXoa();
      else setXoaPhanLoai(kq);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      toast.dismiss(toastId);
    }
  };

  const thongTinHangXoa = useMemo(() => {
    const m = new Map<string, { ma: string; ten: string }>();
    if (!xoaPhanLoai) return m;
    const can = new Set(xoaPhanLoai.dangDung.map((h) => h.idHangHoa));
    for (const h of hangHoaRef) if (can.has(h.id)) m.set(h.id, { ma: h.ma_hang, ten: h.ten_hang });
    return m;
  }, [xoaPhanLoai, hangHoaRef]);

  const handleXoaHangKhongDung = () => {
    if (!xoaPhanLoai) return;
    const ids = xoaPhanLoai.xoaDuoc;
    deleteManyMutation.mutate(ids, {
      onSuccess: () => {
        clearSelection();
        if (viewingItem && ids.includes(viewingItem.id)) setViewingItem(null);
        setXoaPhanLoai(null);
      },
    });
  };

  const handleDelete = (id: string) => kiemTraTruocKhiXoa([id], () => {
    confirm({
      title: t('hangHoa.deleteTitle'),
      message: t('hangHoa.deleteMessage'),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: () => {
        deleteMutation.mutate(id, {
          onSuccess: () => {
            if (viewingItem?.id === id) setViewingItem(null);
          },
        });
      },
    });
  });

  const handleDeleteMany = () => {
    const ids = Array.from(selectedIds);
    kiemTraTruocKhiXoa(ids, () => confirm({
      title: t('hangHoa.deleteTitle'),
      message: t('common.deleteManyConfirm', { count: ids.length }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE_ALL(),
      onConfirm: () => {
        deleteManyMutation.mutate(ids, {
          onSuccess: () => {
            clearSelection();
            if (viewingItem && ids.includes(viewingItem.id)) setViewingItem(null);
          },
        });
      },
    }));
  };

  const handleStatusChangeMany = (status: 0 | 1) => {
    const ids = Array.from(selectedIds);
    const statusText = status === 1 ? TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG : TRANG_THAI_HOAT_DONG.NGUNG_HOAT_DONG;
    const statusLabel = status === 1 ? t('hangHoa.active') : t('hangHoa.inactive');
    confirm({
      title: t('hangHoa.statusChangeTitle'),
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

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingItem(null);
  };

  const handleImportData = async (data: Record<string, unknown>[], { mode, refColumn }: ImportOptions) => {
    setImportErrors([]);
    const result = await importMutation.mutateAsync({
      rows: data,
      mode,
      refColumn: (refColumn as HangHoaRefColumn) ?? 'ma_hang_hoa',
    });
    setImportErrors(result.errors);
    return { created: result.created, updated: result.updated };
  };

  /**
   * Nút Import chỉ mở cho người có quyền tạo (mọi chế độ đều có thể sinh dòng mới),
   * còn chế độ ghi đè thì phải có thêm quyền sửa.
   */
  const importModes = useMemo<ImportMode[]>(
    () => (canUpdate ? (['create', 'upsert'] as ImportMode[]) : (['create'] as ImportMode[])),
    [canUpdate]
  );

  const importRefColumns = useMemo(
    () => [
      { key: 'ma_hang_hoa', label: t('hangHoa.form.code') },
      { key: 'ten_hang_hoa', label: t('hangHoa.form.name') },
    ],
    [t]
  );

  const tabs = useMemo(
    () => [
      { id: 'danhSach', label: t('hangHoa.tabs.danhSach'), icon: Package },
      { id: 'dinhMucTon', label: t('hangHoa.tabs.dinhMucTon'), icon: ClipboardList },
    ],
    [t]
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0">
        <TabGroup tabs={tabs} activeTab={activeTab} onChange={(id) => setActiveTab(id as 'danhSach' | 'dinhMucTon')} />
      </div>
      <div className="flex-1 min-h-0 flex flex-col mt-1.5 md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden relative z-0">
        {activeTab === 'danhSach' && (
          <>
            <DanhSachHangHoaToolbar
              data={tomTatList}
              selectedCount={selectedIds.size}
              onAdd={handleAdd}
              onExport={() => setShowExport(true)}
              onImport={canCreate ? () => setShowImport(true) : undefined}
              onDeleteMany={handleDeleteMany}
              onStatusChangeMany={handleStatusChangeMany}
              onPrintQrMany={() => setShowInTem(true)}
              onGanDmKeToanMany={canUpdate ? () => setShowGanDmKt(true) : undefined}
              canCreate={canCreate}
              canUpdate={canUpdate}
              canDelete={canDelete}
            />
            <div className="flex-1 min-h-0 flex flex-col">
              <DanhSachHangHoaList
                data={pageList}
            totalRecordsOverride={totalCount}
            isFetching={isFetching}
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
                onView={handleView}
                dinhMucSummaryMap={dinhMucSummaryMap}
              />
            </div>
          </>
        )}
        {activeTab === 'dinhMucTon' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <DinhMucTonTab onBack={() => setActiveTab('danhSach')} />
          </div>
        )}
      </div>

      <AnimatePresence>
        {showForm && (
          <DanhSachHangHoaForm
            initialData={editingItem}
            defaultThuTu={nextThuTu}
            existingDvtList={existingDvtList}
            existingPhamCapList={existingPhamCapList}
            onClose={handleCloseForm}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingItem && !showForm && (
          <DanhSachHangHoaDetail
            data={viewingItem}
            onClose={() => setViewingItem(null)}
            onEdit={canUpdate ? (item) => { setViewingItem(null); handleEdit(item); } : undefined}
            onDelete={canDelete ? (id) => { setViewingItem(null); handleDelete(id); } : undefined}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showImport && (
          <ImportDialog
            open={showImport}
            onClose={() => { setShowImport(false); setImportErrors([]); }}
            columns={IMPORT_COLUMNS}
            onImport={handleImportData}
            templateFileName={t('hangHoa.import.templateName')}
            referenceSheets={importReferenceSheets}
            sampleRows={importSampleRows}
            importErrors={importErrors}
            modes={importModes}
            refColumns={importRefColumns}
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
            fileName={t('hangHoa.export.fileName')}
            visibleColumnKeys={visibleColumnKeys}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showInTem && (
          <InTemQrDialog
            items={hangHoaRef
              .filter((h) => selectedIds.has(h.id) && h.ma_hang)
              .map((h) => ({ ma: h.ma_hang, ten: h.ten_hang, dvt: h.dvt }))}
            onClose={() => setShowInTem(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showGanDmKt && (
          <GanDmKeToanDialog
            ids={Array.from(selectedIds)}
            onClose={() => setShowGanDmKt(false)}
            onDone={clearSelection}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {xoaPhanLoai && (
          <XoaHangHoaDangDungDialog
            phanLoai={xoaPhanLoai}
            thongTinHang={thongTinHangXoa}
            isDeleting={deleteManyMutation.isPending}
            onXoa={handleXoaHangKhongDung}
            onClose={() => setXoaPhanLoai(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default DanhSachHangHoaPage;
