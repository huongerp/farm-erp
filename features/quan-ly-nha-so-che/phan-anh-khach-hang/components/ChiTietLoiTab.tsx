import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import GenericTable from '../../../../components/shared/GenericTable';
import ExportDialog from '../../../../components/shared/LazyExportDialog';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { stableListQueryKeyPart } from '../../../../lib/list-query-key';
import { useExportData } from '../../../../lib/useExportData';
import type { DongLoiPakh } from '../core/types';
import { usePakhBoLocOptions } from '../hooks/use-pakh-bo-loc-options';
import { usePakhDongLoiPaged } from '../hooks/use-phan-anh-khach-hang';
import { usePhanAnhKhachHangViewScope } from '../hooks/use-phan-anh-khach-hang-view-scope';
import { buildPakhListServerQuery, fetchAllDongLoiForListQueryDb } from '../services/phan-anh-khach-hang-service';
import { usePhanAnhChiTietStore } from '../store/usePhanAnhKhachHangStore';
import {
  CHI_TIET_LOI_EXPORT_FILE,
  CHI_TIET_LOI_EXPORT_KEYS,
  CHI_TIET_LOI_EXPORT_SHEET,
  getChiTietLoiExportColumns,
  mapChiTietLoiRowToExport,
  tenDonViChiuTn,
} from '../utils/export-chi-tiet-loi';
import PakhToolbar from './PakhToolbar';
import TrangThaiBadge from './TrangThaiBadge';

const tyLe = (v: number | null) => (v == null ? '—' : `${formatNumberVN(v * 100, { maxFractionDigits: 2 })}%`);

const ChiTietLoiTab: React.FC = () => {
  const { t } = useTranslation();
  const viewScope = usePhanAnhKhachHangViewScope();
  const { farmOptions, loaiLoiOptions } = usePakhBoLocOptions();
  const {
    searchTerm,
    filters,
    columns,
    resizeColumn,
    pagination,
    setPage,
    setPageSize,
    selectedIds,
    toggleSelection,
    toggleAllSelection,
    resetState,
  } = usePhanAnhChiTietStore();

  const [showExport, setShowExport] = useState(false);
  const visibleColumns = useMemo(() => columns.filter((c) => c.visible).sort((a, b) => a.order - b.order), [columns]);

  const listQuery = useMemo(
    () => buildPakhListServerQuery({ searchTerm, filters, viewScope }),
    [searchTerm, filters, viewScope]
  );
  const listQueryKey = useMemo(() => stableListQueryKeyPart(listQuery), [listQuery]);
  const pageQuery = usePakhDongLoiPaged(Math.max(0, pagination.page - 1), pagination.pageSize, listQuery, !viewScope.isLoading);
  const rows = useMemo(() => pageQuery.data?.data ?? [], [pageQuery.data?.data]);
  const totalCount = pageQuery.data?.totalCount ?? 0;

  useEffect(() => () => resetState(), [resetState]);
  useEffect(() => {
    setPage(1);
  }, [listQueryKey, setPage]);
  const maxPage = Math.max(1, Math.ceil(totalCount / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, maxPage, setPage]);

  /* Xuất: tải toàn bộ theo bộ lọc hiện tại khi mở hộp thoại (mỗi lần mở / đổi lọc = một «yêu cầu» mới). */
  const exportRequest = useMemo(() => (showExport ? { query: listQuery } : null), [showExport, listQuery]);
  const [exportResult, setExportResult] = useState<{ request: { query: typeof listQuery }; rows: DongLoiPakh[] } | null>(null);
  const exportLoading = exportRequest !== null && exportResult?.request !== exportRequest;
  const exportRows = useMemo(
    () => (exportRequest !== null && exportResult?.request === exportRequest ? exportResult.rows : []),
    [exportRequest, exportResult]
  );
  const exportColumns = useMemo(() => getChiTietLoiExportColumns(t), [t]);
  const exportMap = useCallback((d: DongLoiPakh) => mapChiTietLoiRowToExport(d, t), [t]);
  const { exportData, paginatedData, selectedData } = useExportData({
    data: exportRows,
    isOpen: showExport && !exportLoading,
    mapFn: exportMap,
    pagination,
    selectedIds,
    keyExtractor: (d) => d.id,
  });

  useEffect(() => {
    if (!exportRequest) return;
    let cancelled = false;
    fetchAllDongLoiForListQueryDb(exportRequest.query)
      .then((all) => {
        if (!cancelled) setExportResult({ request: exportRequest, rows: all });
      })
      .catch((e: Error) => {
        toast.error(e.message);
        if (!cancelled) setExportResult({ request: exportRequest, rows: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [exportRequest]);

  const handleExport = () => {
    if (totalCount === 0) {
      toast.warning(t('phanAnhKhachHang.noExportData'));
      return;
    }
    setShowExport(true);
  };

  const num = (v: number, d = 0) => <span className="text-sm tabular-nums text-foreground">{formatNumberVN(v, { maxFractionDigits: d })}</span>;
  const muted = (v: string | null | undefined) => (
    <span className="text-sm text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis block max-w-full" title={v ?? ''}>
      {v || '—'}
    </span>
  );

  const renderCell = (colId: string, d: DongLoiPakh): React.ReactNode => {
    switch (colId) {
      case 'ma_vu_viec':
        return (
          <span className="font-mono text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded border border-border">
            {d.ma_vu_viec}
          </span>
        );
      case 'so_xe':
        return muted(d.so_xe);
      case 'so_cont':
        return <span className="font-mono text-sm text-foreground whitespace-nowrap">{d.so_cont}</span>;
      case 'tuan':
        return muted(d.tuan != null ? `T${d.tuan}${d.nam_tuan ? `/${d.nam_tuan}` : ''}` : null);
      case 'ngay_xuat_cont':
        return muted(d.ngay_xuat_cont ? formatYmdToDisplay(d.ngay_xuat_cont) : null);
      case 'khach_hang':
        return muted(d.khach_hang);
      case 'pham_cap':
        return muted(d.pham_cap);
      case 'ngay_nhan':
        return muted(formatYmdToDisplay(d.ngay_nhan));
      case 'ten_nhom_nguyen_nhan':
        return muted(d.ten_nhom_nguyen_nhan);
      case 'ten_loai_loi':
        return muted(d.ten_loai_loi);
      case 'mo_ta':
        return muted(d.mo_ta);
      case 'farm_dong':
        return muted(d.farm_dong);
      case 'don_vi_chiu_tn':
        return muted(tenDonViChiuTn(d, t));
      case 'sl_thung_xuat':
        return num(d.sl_thung_xuat);
      case 'sl_thung_loi':
        return num(d.sl_thung_loi);
      case 'ty_le_loi':
        return <span className="text-sm tabular-nums text-foreground">{tyLe(d.ty_le_loi)}</span>;
      case 'boi_thuong_usd':
        return num(d.boi_thuong_usd, 2);
      case 'trang_thai':
        return <TrangThaiBadge value={d.trang_thai} />;
      default:
        return null;
    }
  };

  const renderMobileCard = (d: DongLoiPakh, isSelected: boolean) => (
    <div className={cn('bg-card rounded-xl border p-3.5 shadow-sm', isSelected ? 'border-primary ring-2 ring-primary/10' : 'border-border')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-foreground text-sm font-mono truncate">{d.so_cont}</h4>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {d.ma_vu_viec} · {formatYmdToDisplay(d.ngay_nhan)}
          </p>
        </div>
        <TrangThaiBadge value={d.trang_thai} className="shrink-0" />
      </div>
      <p className="text-xs text-muted-foreground mt-1.5 truncate">
        {[tenDonViChiuTn(d, t), d.ten_nhom_nguyen_nhan, d.ten_loai_loi].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2 text-sm">
        <div>
          <div className="text-xs text-muted-foreground">{t('phanAnhKhachHang.col.thungLoi')}</div>
          <div className="font-semibold tabular-nums">
            {formatNumberVN(d.sl_thung_loi, { maxFractionDigits: 0 })}/{formatNumberVN(d.sl_thung_xuat, { maxFractionDigits: 0 })}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">{t('phanAnhKhachHang.col.tyLeLoi')}</div>
          <div className="font-semibold tabular-nums">{tyLe(d.ty_le_loi)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">USD</div>
          <div className="font-semibold tabular-nums">{formatNumberVN(d.boi_thuong_usd, { maxFractionDigits: 2 })}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden">
      <PakhToolbar
        useStore={usePhanAnhChiTietStore}
        viewsStorageKey="table-phan-anh-khach-hang-chi-tiet"
        farmOptions={farmOptions}
        loaiLoiOptions={loaiLoiOptions}
        selectedCount={selectedIds.size}
        onExport={handleExport}
        exportDisabled={totalCount === 0}
      />
      <GenericTable<DongLoiPakh>
        data={rows}
        columns={visibleColumns}
        onResizeColumn={resizeColumn}
        isLoading={!pageQuery.data && pageQuery.isPending}
        isFetching={!!pageQuery.data && pageQuery.isFetching}
        isError={pageQuery.isError}
        onRetry={() => void pageQuery.refetch()}
        totalRecordsOverride={totalCount}
        selectedIds={selectedIds}
        onToggleSelection={toggleSelection}
        onToggleAll={toggleAllSelection}
        page={pagination.page}
        pageSize={pagination.pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        renderCell={renderCell}
        renderMobileCard={renderMobileCard}
        keyExtractor={(d) => d.id}
        showActionsColumn={false}
        loadingText={t('phanAnhKhachHang.loading')}
        emptyTitle={t('phanAnhKhachHang.chiTietLoi.emptyTitle')}
        emptyDescription={t('phanAnhKhachHang.chiTietLoi.emptyDescription')}
      />
      <ExportDialog
        key={`pakh-export-${listQueryKey}`}
        open={showExport}
        onClose={() => setShowExport(false)}
        columns={exportColumns}
        data={exportData}
        paginatedData={paginatedData}
        selectedData={selectedData}
        fileName={CHI_TIET_LOI_EXPORT_FILE}
        visibleColumnKeys={[...CHI_TIET_LOI_EXPORT_KEYS]}
        sheetName={CHI_TIET_LOI_EXPORT_SHEET}
      />
    </div>
  );
};

export default ChiTietLoiTab;
