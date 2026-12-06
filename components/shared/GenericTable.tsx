import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowUp, ArrowDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Sigma } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';
import Tooltip from '../ui/Tooltip';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingSpinnerWithText from './LoadingSpinnerWithText';
import { cn } from '../../lib/utils';
import type { ColumnConfig, SortState } from '../../store/createGenericStore';
import { getColumnCellStyle, usesColumnNoWrapPreset } from '../../store/createGenericStore';
import { resolveAutoFitWidth } from '../../lib/table-core/column-autofit';
import { useAutoFitColumns } from '../../lib/table-core/use-auto-fit-columns';
import ColumnResizeHandle from './column-header/ColumnResizeHandle';

/** Ngưỡng kích hoạt virtual scroll tự động (số dòng trên trang) */
const VIRTUAL_THRESHOLD = 50;
/** Chiều rộng cột checkbox (px) */
const TABLE_CHECKBOX_WIDTH = 44;
/** Chiều rộng mặc định cột Thao tác (px) */
const DEFAULT_TABLE_ACTION_COLUMN_WIDTH = 80;

interface GenericTableProps<T> {
  data: T[];
  columns: ColumnConfig[];
  /** Skeleton toàn bảng — nên chỉ lần đầu không có dữ liệu (vd. `isPending && !data`). */
  isLoading: boolean;
  /** Đang refetch nhưng đã có dữ liệu: overlay nhẹ, không thay bằng skeleton. */
  isFetching?: boolean;
  /** Query lỗi (mất mạng, RLS chặn, ...) — hiện ErrorState với nút thử lại thay vì "Không có dữ liệu". */
  isError?: boolean;
  /** Gọi lại query khi bấm "Thử lại" ở ErrorState. */
  onRetry?: () => void;

  // Selection
  selectedIds: Set<string>;
  onToggleSelection: (id: string) => void;
  onToggleAll: (ids: string[]) => void;

  // Pagination
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Khi có: `data` là một trang đã lọc từ server; tổng bản ghi dùng giá trị này (không slice trong bảng). */
  totalRecordsOverride?: number;

  // Sort
  sort?: SortState;
  onSort?: (column: string | null, direction: 'asc' | 'desc' | null) => void;

  // Renders
  renderCell: (colId: string, item: T) => React.ReactNode;
  renderMobileCard: (item: T, isSelected: boolean) => React.ReactNode;

  // Actions
  onRowClick?: (item: T) => void;
  keyExtractor: (item: T) => string;

  // UX
  density?: 'compact' | 'default' | 'comfortable';
  /** Bật virtual scroll khi dòng > VIRTUAL_THRESHOLD (mặc định: true) */
  enableVirtualScroll?: boolean;

  // Column resize
  onResizeColumn?: (id: string, width: number) => void;

  /** Số cột đầu (tính từ trái) được ghim cố định khi cuộn ngang. Mặc định 1. */
  stickyLeftCount?: number;

  /** Khi isLoading: hiển thị strip icon xoay + text màu primary. Mặc định "Đang tải dữ liệu". */
  loadingText?: string;

  /** Empty state: khi data.length === 0 (không loading) */
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;

  /** Hàng tổng/count hiển thị dưới toolbar, trên header bảng. Trả về nội dung cho từng cột (data = toàn bộ data đang hiển thị). */
  renderSummaryRow?: (colId: string, data: T[]) => React.ReactNode;

  /** Ẩn cột Thao tác (ghim phải). Mặc định hiện. */
  showActionsColumn?: boolean;
  /** Chiều rộng cột Thao tác (px) khi hiển thị. Mặc định 80. */
  actionsColumnWidth?: number;
}

/*
 * Z-INDEX HIERARCHY (within table scroll container):
 *   z-[1]  : body sticky cells (left/right columns)
 *   z-[2]  : thead row (sticky top)
 *   z-[3]  : thead sticky corners (left+top / right+top)
 */

function GenericTable<T>({
  data, columns, isLoading, isFetching = false, isError = false, onRetry,
  selectedIds, onToggleSelection, onToggleAll,
  page, pageSize, onPageChange, onPageSizeChange,
  totalRecordsOverride,
  sort, onSort,
  renderCell, renderMobileCard,
  onRowClick, keyExtractor,
  density = 'default',
  enableVirtualScroll = true,
  onResizeColumn,
  stickyLeftCount = 1,
  loadingText: loadingTextProp,
  emptyTitle,
  emptyDescription,
  emptyAction,
  renderSummaryRow,
  showActionsColumn = true,
  actionsColumnWidth = DEFAULT_TABLE_ACTION_COLUMN_WIDTH,
}: GenericTableProps<T>) {
  const { t } = useTranslation();
  const loadingText = loadingTextProp ?? t('common.loadingData');

  const visibleColumns = useMemo(() =>
    [...columns].filter(c => c.visible).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [columns]
  );

  /** Cột dữ liệu (bỏ 'actions') – cột Thao tác luôn render riêng cố định bên phải */
  const dataColumns = useMemo(
    () => visibleColumns.filter(col => col.id !== 'actions'),
    [visibleColumns]
  );

  const actionColWidth = showActionsColumn ? actionsColumnWidth : 0;
  // +1 checkbox, +1 cột đệm (nuốt phần dư bề rộng), +1 cột Thao tác nếu hiện.
  const bodyColSpan = dataColumns.length + 2 + (showActionsColumn ? 1 : 0);

  /**
   * Bề rộng thật của từng cột dữ liệu (px) — nguồn DUY NHẤT cho `<colgroup>`,
   * tổng bề rộng bảng và offset sticky. Ưu tiên: user kéo tay > số tự đo > preset.
   */
  const { autoWidths, setHeaderCellRef } = useAutoFitColumns(
    !isLoading && data.length > 0,
    dataColumns.map((c) => c.id).join('|')
  );
  const columnWidths = useMemo(
    () => dataColumns.map((col) => resolveAutoFitWidth(col, autoWidths.get(col.id))),
    [dataColumns, autoWidths]
  );

  /** Tổng bề rộng tối thiểu của bảng để luôn cuộn ngang khi nhiều cột. */
  const tableMinWidth = useMemo(
    () => TABLE_CHECKBOX_WIDTH + columnWidths.reduce((sum, w) => sum + w, 0) + actionColWidth,
    [columnWidths, actionColWidth]
  );

  /** Tính left offset tích lũy cho từng cột sticky (sau checkbox) */
  const stickyLeftOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = TABLE_CHECKBOX_WIDTH - 1; // -1px overlap checkbox → cột đầu
    for (let i = 0; i < stickyLeftCount && i < columnWidths.length; i++) {
      offsets.push(acc);
      acc += columnWidths[i];
    }
    return offsets;
  }, [columnWidths, stickyLeftCount]);
  const totalRecords = totalRecordsOverride ?? data.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  const paginatedData = useMemo(() => {
    if (totalRecordsOverride != null) return data;
    const start = (page - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, page, pageSize, totalRecordsOverride]);

  const currentPageIds = paginatedData.map(keyExtractor);
  const isAllSelected = currentPageIds.length > 0 && currentPageIds.every(id => selectedIds.has(id));
  const isIndeterminate = currentPageIds.some(id => selectedIds.has(id)) && !isAllSelected;

  // Virtual scroll setup – chỉ kích hoạt khi có nhiều dòng
  const useVirtual = enableVirtualScroll && paginatedData.length > VIRTUAL_THRESHOLD;
  const virtualParentRef = useRef<HTMLDivElement>(null);
  const rowHeight = density === 'compact' ? 36 : density === 'comfortable' ? 48 : 42;
  // eslint-disable-next-line react-hooks/incompatible-library -- thư viện chưa tương thích React Compiler; app không bật compiler
  const rowVirtualizer = useVirtualizer({
    count: paginatedData.length,
    getScrollElement: () => virtualParentRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
  });

  // Scroll shadow state
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollShadow, setScrollShadow] = useState({ left: false, right: false });

  const updateScrollShadow = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollShadow({
      left: el.scrollLeft > 2,
      right: el.scrollLeft < el.scrollWidth - el.clientWidth - 2,
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollShadow();
    el.addEventListener('scroll', updateScrollShadow, { passive: true });
    const ro = new ResizeObserver(updateScrollShadow);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', updateScrollShadow); ro.disconnect(); };
    // Giữ isLoading vì vùng cuộn chỉ tồn tại sau khi tải xong; KHÔNG đưa isFetching vào —
    // nó bật/tắt mỗi lần refetch nền, khiến bảng lớn liên tục gỡ rồi tạo lại ResizeObserver.
  }, [updateScrollShadow, isLoading]);

  // Refetch nền làm nội dung đổi -> chỉ tính lại bóng cuộn, không gắn lại listener.
  useEffect(() => {
    updateScrollShadow();
  }, [isFetching, updateScrollShadow]);

  // Go-to-page
  const [editingPage, setEditingPage] = useState(false);
  const [pageInput, setPageInput] = useState('');
  const pageInputRef = useRef<HTMLInputElement>(null);

  const handleGoToPage = useCallback(() => {
    const p = parseInt(pageInput);
    if (p >= 1 && p <= totalPages) onPageChange(p);
    setEditingPage(false);
  }, [pageInput, totalPages, onPageChange]);

  // Sort handler
  const handleHeaderClick = useCallback((colId: string) => {
    if (!onSort) return;
    if (sort?.column === colId) {
      if (sort.direction === 'asc') onSort(colId, 'desc');
      else if (sort.direction === 'desc') onSort(null, null);
      else onSort(colId, 'asc');
    } else {
      onSort(colId, 'asc');
    }
  }, [onSort, sort]);

  // Density padding
  const cellPy = density === 'compact' ? 'py-1.5' : density === 'comfortable' ? 'py-3' : 'py-2';
  const headerPy = density === 'compact' ? 'py-1.5' : 'py-2';

  // Lỗi query (mất mạng, RLS chặn, ...) — ưu tiên hiện trước skeleton/empty state, có nút thử lại.
  if (isError && !isLoading) {
    return (
      <div className="flex flex-col h-full bg-card overflow-hidden items-center justify-center">
        <ErrorState onRetry={onRetry} />
      </div>
    );
  }

  // Skeleton loading: strip icon xoay + chữ primary (Nhân sự, ...) rồi skeleton
  if (isLoading) {
    return (
      <div className="flex flex-col h-full md:bg-card overflow-hidden" aria-live="polite" aria-busy="true" aria-label={loadingText}>
        <div className="shrink-0 py-3 px-3 sm:px-4 border-b border-border/50 bg-muted/20">
          <LoadingSpinnerWithText text={loadingText} centered />
        </div>
        <div className="hidden md:block flex-1 min-h-0 overflow-hidden">
          <table className="w-full text-body-sm border-separate border-spacing-0">
            <thead>
              <tr className="bg-muted/30 border-b border-border">
                <th className="w-[44px] px-3 py-2 border-b border-border"><div className="w-4 h-4 bg-muted rounded animate-pulse" /></th>
                {dataColumns.map(col => (
                  <th key={col.id} className="px-4 py-2 border-b border-border min-w-0" style={getColumnCellStyle(col)}>
                    <div className="h-3 w-16 bg-muted rounded animate-pulse" />
                  </th>
                ))}
                {showActionsColumn && (
                <th className="px-3 py-2 border-b border-border" style={{ width: actionsColumnWidth, minWidth: actionsColumnWidth }}>
                  <div className="h-3 w-12 bg-muted rounded animate-pulse mx-auto" />
                </th>
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="[&>td]:border-b [&>td]:border-border">
                  <td className="px-3 py-2.5"><div className="w-4 h-4 bg-muted/60 rounded animate-pulse" /></td>
                  {dataColumns.map(col => (
                    <td key={col.id} className="px-4 py-2.5">
                      <div className="space-y-1.5">
                        <div className={cn("h-3 bg-muted/60 rounded animate-pulse", i % 2 === 0 ? "w-3/4" : "w-1/2")} />
                        {col.id === 'ho_ten' && <div className="h-2.5 w-1/3 bg-muted/40 rounded animate-pulse" />}
                      </div>
                    </td>
                  ))}
                  {showActionsColumn && (
                  <td className="px-3 py-2.5"><div className="flex gap-1 justify-center">{[1,2,3].map(n => <div key={n} className="w-6 h-6 bg-muted/40 rounded animate-pulse" />)}</div></td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="md:hidden flex-1 space-y-3 px-1.5 pt-1 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-3.5 animate-pulse">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-11 h-11 rounded-lg bg-muted" />
                <div className="flex-1 space-y-2"><div className="h-3.5 w-2/3 bg-muted rounded" /><div className="h-2.5 w-1/3 bg-muted/60 rounded" /></div>
              </div>
              <div className="h-12 bg-muted/30 rounded-lg" />
            </div>
          ))}
        </div>
        <div className="border-t border-border bg-card px-1.5 md:px-3 py-1.5 flex items-center justify-between shrink-0">
          <div className="h-3 w-24 bg-muted rounded animate-pulse" />
          <div className="h-7 w-28 bg-muted rounded animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full md:bg-card overflow-hidden relative">
      {isFetching ? (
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

      {/* 1. DESKTOP VIEW with scroll shadows */}
      <div className="hidden md:block flex-1 min-h-0 relative">
        {/* Scroll shadow overlays */}
        <div className={cn("absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-card/80 to-transparent z-[4] pointer-events-none transition-opacity", scrollShadow.left ? "opacity-100" : "opacity-0")} />
        <div className={cn("absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-card/80 to-transparent z-[4] pointer-events-none transition-opacity", scrollShadow.right ? "opacity-100" : "opacity-0")} />

        <div ref={(el) => { scrollRef.current = el; virtualParentRef.current = el; }} className="h-full overflow-auto custom-scrollbar" style={{ overscrollBehavior: 'contain' }}>
          {/*
            `tableLayout: 'fixed'` là BẮT BUỘC cho resize: với 'auto' trình duyệt tính
            lại bề rộng theo ô rộng nhất, kéo cột sẽ "không ăn". `width: 100%` kèm
            `minWidth` (không phải width cứng) + một <col> đệm KHÔNG width để phần dư
            dồn vào cột đệm, thay vì chia lại cho các cột thật.
          */}
          <table
            className="text-body-sm text-left border-separate border-spacing-0"
            style={{ minWidth: tableMinWidth, width: '100%', tableLayout: 'fixed' }}
          >
            <colgroup>
              <col style={{ width: TABLE_CHECKBOX_WIDTH }} />
              {dataColumns.map((col, index) => (
                <col key={col.id} style={{ width: columnWidths[index] }} />
              ))}
              <col />
              {showActionsColumn && <col style={{ width: actionColWidth }} />}
            </colgroup>
            <thead className="sticky top-0 z-[2]">
              {renderSummaryRow && (
                <tr className="bg-muted border-b border-border/80">
                  <th
                    className={cn(
                      "sticky left-0 z-[3] px-3 py-1.5 border-b border-r border-border/80 text-center text-xs font-medium",
                      "bg-muted border-l-2 border-l-primary/50 text-muted-foreground"
                    )}
                    style={{ width: TABLE_CHECKBOX_WIDTH, minWidth: TABLE_CHECKBOX_WIDTH, maxWidth: TABLE_CHECKBOX_WIDTH }}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <Sigma size={12} className="opacity-70 shrink-0" aria-hidden />
                      <span className="tabular-nums">{data.length > 0 ? data.length : '—'}</span>
                    </div>
                  </th>
                  {dataColumns.map((col, index) => {
                    const isSticky = index < stickyLeftCount;
                    // Bề rộng do <colgroup> quyết định (table-layout: fixed) — ô chỉ
                    // cần biết offset sticky.
                    const colStyle: React.CSSProperties = {};
                    if (isSticky) {
                      colStyle.left = stickyLeftOffsets[index];
                    }
                    return (
                      <th
                        key={col.id}
                        className={cn(
                          // Hàng tổng nằm trong thead sticky → nền phải ĐỤC, nếu không
                          // dòng dữ liệu cuộn bên dưới sẽ nhìn xuyên qua.
                          "px-4 py-1.5 text-xs font-medium text-muted-foreground border-b border-border/80 whitespace-nowrap bg-muted",
                          isSticky && "sticky z-[3] border-r border-border/80"
                        )}
                        style={colStyle}
                      >
                        <div className="min-w-0 overflow-hidden text-ellipsis">
                          {renderSummaryRow(col.id, data)}
                        </div>
                      </th>
                    );
                  })}
                  {/* Cột đệm: nuốt phần dư khi khung rộng hơn tổng bề rộng cột. */}
                  <th className="bg-muted border-b border-border/80" aria-hidden />

                  {showActionsColumn && (
                  <th
                    className="sticky right-0 z-[3] px-3 py-1.5 bg-muted border-b border-l border-border/80 text-center"
                    style={{ width: actionColWidth }}
                  >
                    {renderSummaryRow ? renderSummaryRow('actions', data) : null}
                  </th>
                  )}
                </tr>
              )}
              <tr className="bg-muted border-b border-border">
                <th className={cn("sticky left-0 z-[3] px-3 bg-muted border-b border-r border-border text-center", headerPy)} style={{ width: TABLE_CHECKBOX_WIDTH, minWidth: TABLE_CHECKBOX_WIDTH, maxWidth: TABLE_CHECKBOX_WIDTH }}>
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      ref={input => { if (input) input.indeterminate = isIndeterminate; }}
                      onChange={() => onToggleAll(currentPageIds)}
                      className="w-4 h-4 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer accent-primary transition-all"
                    />
                  </div>
                </th>

                {dataColumns.map((col, index) => {
                  const isSticky = index < stickyLeftCount;
                  const isSorted = sort?.column === col.id;
                  const sortable = !!onSort;
                  const colStyle: React.CSSProperties = {};
                  if (isSticky) {
                    colStyle.left = stickyLeftOffsets[index];
                  }
                  return (
                    <th
                      key={col.id}
                      ref={(el) => setHeaderCellRef(col.id, el)}
                      onClick={() => sortable && handleHeaderClick(col.id)}
                      className={cn(
                        "px-4 font-semibold text-foreground/80 border-b border-border text-xs whitespace-nowrap transition-colors select-none relative",
                        headerPy,
                        isSticky && "sticky z-[3] bg-muted border-r border-border",
                        sortable && "cursor-pointer hover:text-foreground group"
                      )}
                      style={colStyle}
                    >
                      <div className="flex items-center gap-1">
                        <span>{col.label}</span>
                        {sortable && (
                          <span className={cn("transition-opacity", isSorted ? "opacity-100" : "opacity-0 group-hover:opacity-40")}>
                            {isSorted && sort?.direction === 'desc'
                              ? <ArrowDown size={12} className="text-primary" />
                              : <ArrowUp size={12} className={isSorted ? "text-primary" : ""} />
                            }
                          </span>
                        )}
                      </div>
                      <ColumnResizeHandle col={col} onResizeColumn={onResizeColumn} />
                    </th>
                  );
                })}

                {/* Cột đệm: nuốt phần dư khi khung rộng hơn tổng bề rộng cột. */}
                <th className={cn("bg-muted border-b border-border", headerPy)} aria-hidden />

                {showActionsColumn && (
                <th className={cn("sticky right-0 z-[3] px-3 bg-muted border-b border-l border-border text-center font-semibold text-foreground/80 text-xs", headerPy)} style={{ width: actionColWidth }}>
                  {t('common.actions')}
                </th>
                )}
              </tr>
            </thead>

            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={bodyColSpan} className="py-16 text-center bg-card">
                    <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
                  </td>
                </tr>
              ) : (
                (() => {
                  const items = useVirtual ? rowVirtualizer.getVirtualItems() : paginatedData.map((_, i) => ({ index: i, size: rowHeight, start: 0 }));
                  const totalSize = useVirtual ? rowVirtualizer.getTotalSize() : 0;

                  return (
                    <>
                      {/* Spacer top khi dùng virtual scroll */}
                      {useVirtual && items.length > 0 && items[0].start > 0 && (
                        <tr><td colSpan={bodyColSpan} style={{ height: items[0].start, padding: 0, border: 'none' }} /></tr>
                      )}

                      {items.map((virtualRow) => {
                        const item = paginatedData[virtualRow.index];
                        if (!item) return null;
                        const itemId = keyExtractor(item);
                        const isSelected = selectedIds.has(itemId);

                        const rowClass = isSelected
                          ? 'bg-primary/[0.03] hover:bg-primary/[0.06]'
                          : 'bg-card even:bg-muted/15 hover:bg-accent transition-all duration-150';

                        // Sticky cells cần nền đặc (opaque) để không bị xuyên thấu khi cuộn ngang
                        const stickyCellClass = isSelected
                          ? 'bg-accent group-hover:bg-accent'
                          : 'bg-card group-hover:bg-accent transition-all duration-150';

                        return (
                          <tr
                            key={itemId}
                            data-index={virtualRow.index}
                            ref={useVirtual ? rowVirtualizer.measureElement : undefined}
                            onClick={() => onRowClick?.(item)}
                            className={`group cursor-pointer ${rowClass} [&>td]:border-b [&>td]:border-border`}
                          >
                            <td
                              className={`sticky left-0 z-[1] px-3 ${cellPy} border-r border-border text-center ${stickyCellClass}`}
                              style={{ width: TABLE_CHECKBOX_WIDTH, minWidth: TABLE_CHECKBOX_WIDTH, maxWidth: TABLE_CHECKBOX_WIDTH }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => onToggleSelection(itemId)}
                                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer accent-primary transition-all"
                                />
                              </div>
                            </td>

                            {dataColumns.map((col, index) => {
                              const isSticky = index < stickyLeftCount;
                              const tdStyle: React.CSSProperties = {};
                              if (isSticky) {
                                tdStyle.left = stickyLeftOffsets[index];
                              }
                              return (
                                <td
                                  key={col.id}
                                  className={cn(
                                    `px-4 ${cellPy}`,
                                    isSticky && `sticky z-[1] border-r border-border/50 ${stickyCellClass}`
                                  )}
                                  style={tdStyle}
                                >
                                  <div
                                    className={cn(
                                      'min-w-0 max-w-full overflow-hidden',
                                      usesColumnNoWrapPreset(col.id) && 'whitespace-nowrap tabular-nums'
                                    )}
                                  >
                                    {renderCell(col.id, item)}
                                  </div>
                                </td>
                              );
                            })}

                            <td aria-hidden />

                            {showActionsColumn && (
                            <td
                              className={`sticky right-0 z-[1] px-2 ${cellPy} border-l border-border/50 text-center ${stickyCellClass}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {renderCell('actions', item)}
                            </td>
                            )}
                          </tr>
                        );
                      })}

                      {/* Spacer bottom khi dùng virtual scroll */}
                      {useVirtual && items.length > 0 && (
                        <tr><td colSpan={bodyColSpan} style={{ height: totalSize - (items[items.length - 1].start + items[items.length - 1].size), padding: 0, border: 'none' }} /></tr>
                      )}
                    </>
                  );
                })()
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. MOBILE VIEW */}
      {/* Mobile: chỉ card có viền; px-1.5 + p-1.5 của Layout = ~12px tới mép màn hình */}
      <div className="md:hidden flex-1 min-h-0 space-y-3 overflow-y-auto pb-3 px-1.5 pt-1">
        {data.length === 0 ? (
          <div className="py-12"><EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} /></div>
        ) : (
          paginatedData.map((item) => {
            const itemId = keyExtractor(item);
            const isSelected = selectedIds.has(itemId);
            return (
              <div key={itemId} className="transition-all active:scale-[0.98]">
                {renderMobileCard(item, isSelected)}
              </div>
            );
          })
        )}
      </div>

      {/* 3. FOOTER */}
      {totalRecords > 0 && (
        <div className="border-t border-border bg-card md:bg-muted/10 px-1.5 md:px-4 py-1.5 flex items-center justify-between gap-2 shrink-0">

          {/* Left: Record summary + selected count */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
            {/* Desktop: full summary */}
            <span className="hidden sm:inline tabular-nums">
              <span className="font-semibold text-foreground">{totalRecords}</span> {t('common.table.records')}
              <span className="text-muted-foreground/60"> · {Math.min((page - 1) * pageSize + 1, totalRecords)}–{Math.min(page * pageSize, totalRecords)}</span>
            </span>
            {/* Mobile: compact range */}
            <span className="sm:hidden tabular-nums text-muted-foreground whitespace-nowrap">
              <span className="font-medium text-foreground">{Math.min((page - 1) * pageSize + 1, totalRecords)}–{Math.min(page * pageSize, totalRecords)}</span>
              <span className="text-muted-foreground/50"> / {totalRecords}</span>
            </span>

            {/* Selected count: badge on mobile, text on desktop */}
            {selectedIds.size > 0 && (
              <>
                <span className="text-primary font-medium hidden sm:inline">
                  {t('common.table.selectedCount', { count: selectedIds.size })}
                </span>
                <span className="sm:hidden inline-flex items-center justify-center h-5 min-w-[20px] px-1 rounded-full bg-primary/15 text-primary text-2xs font-bold tabular-nums">
                  {selectedIds.size}✓
                </span>
              </>
            )}

            {/* Desktop: page size select */}
            <div className="hidden sm:flex items-center gap-1.5 border-l border-border pl-2">
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="h-6 w-14 border border-border rounded bg-card px-1 text-xs font-medium text-foreground outline-none focus:ring-1 focus:ring-primary/20 transition-all cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={30}>30</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                {totalRecords > 100 && <option value={totalRecords}>{t('common.all')}</option>}
              </select>
              <span className="text-muted-foreground/60 text-2xs">/ trang</span>
            </div>
            {/* Mobile: page size select (compact, same options) */}
            <div className="sm:hidden flex items-center border-l border-border pl-2">
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="h-9 min-w-[3rem] border border-border rounded bg-card px-1.5 text-xs font-medium text-foreground outline-none focus:ring-1 focus:ring-primary/20 cursor-pointer"
                aria-label={t('common.table.pageSizeLabel')}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                {totalRecords > 100 && <option value={totalRecords}>{t('common.all')}</option>}
              </select>
            </div>
          </div>

          {/* Right: Pagination controls */}
          <div className="flex items-center gap-1 md:gap-0.5">
            <Tooltip content={t('common.firstPage')} placement="top">
              <Button
                variant="outline" size="sm"
                disabled={page === 1}
                onClick={() => onPageChange(1)}
                className="hidden md:inline-flex h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronsLeft size={13} />
              </Button>
            </Tooltip>
            <Tooltip content={t('common.prevPage')} placement="top">
              <Button
                variant="outline" size="sm"
                disabled={page === 1}
                onClick={() => onPageChange(page - 1)}
                className="h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronLeft size={13} />
              </Button>
            </Tooltip>

            <Tooltip content={t('common.table.dblClickPage')} placement="top">
              <div className="flex items-center gap-0.5 px-1">
                {editingPage ? (
                  <input
                    ref={pageInputRef}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
                    onBlur={handleGoToPage}
                    onKeyDown={(e) => e.key === 'Enter' && handleGoToPage()}
                    className="h-6 w-10 text-center text-xs font-bold border border-primary rounded bg-background text-foreground outline-none tabular-nums"
                    // eslint-disable-next-line jsx-a11y/no-autofocus -- ô nhập trang chỉ hiện khi người dùng chủ động bấm đúp, cần focus ngay
                    autoFocus
                  />
                ) : (
                  <span
                    role="button"
                    tabIndex={0}
                    onDoubleClick={() => { setEditingPage(true); setPageInput(String(page)); setTimeout(() => pageInputRef.current?.select(), 50); }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setEditingPage(true); setPageInput(String(page)); setTimeout(() => pageInputRef.current?.select(), 50);
                      }
                    }}
                    className="h-9 min-w-[36px] md:h-6 md:min-w-[24px] flex items-center justify-center rounded bg-primary text-white text-xs font-bold px-1 tabular-nums cursor-default"
                  >
                    {page}
                  </span>
                )}
                <span className="text-muted-foreground/40 text-xs">/</span>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">{totalPages || 1}</span>
              </div>
            </Tooltip>

            <Tooltip content="Trang sau" placement="top">
              <Button
                variant="outline" size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronRight size={13} />
              </Button>
            </Tooltip>
            <Tooltip content={t('common.lastPage')} placement="top">
              <Button
                variant="outline" size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(totalPages)}
                className="hidden md:inline-flex h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronsRight size={13} />
              </Button>
            </Tooltip>
          </div>
        </div>
      )}
    </div>
  );
}

export default GenericTable;
