import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sigma,
  Copy,
  ChevronRight as ChevronRightIcon,
} from 'lucide-react';
import Button from '../ui/Button';
import Tooltip from '../ui/Tooltip';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingSpinnerWithText from './LoadingSpinnerWithText';
import { GroupTreePanel } from './GroupTreePanel';
import { cn } from '../../lib/utils';
import type { ColumnConfig, SortState } from '../../store/createGenericStore';
import { getColumnCellStyle, usesColumnNoWrapPreset } from '../../store/createGenericStore';
import { resolveAutoFitWidth } from '../../lib/table-core/column-autofit';
import { useAutoFitColumns } from '../../lib/table-core/use-auto-fit-columns';
import ColumnResizeHandle from './column-header/ColumnResizeHandle';
import { saoChepVanBan } from '../../lib/clipboard';
import { rowToTsv } from '../../lib/table-core/table-clipboard';
import {
  buildGroupTree,
  collectGroupRows,
  findGroupNode,
  flattenGroupPanel,
  flattenGroupTree,
  type GroupedRow,
  type GroupLevelSpec,
} from '../../lib/table-core/group-rows';
import {
  DEFAULT_SUMMARY_PREFS,
  getTableDensity,
  tableKeyOf,
  useListPrefsStore,
  type ListViewMode,
  type SummaryPosition,
  type TableDensity,
} from '../../lib/list-prefs';

/** Ngưỡng kích hoạt virtual scroll tự động (số dòng trên trang) */
const VIRTUAL_THRESHOLD = 50;
/** Chiều rộng cột checkbox (px) */
const TABLE_CHECKBOX_WIDTH = 44;
/** Chiều rộng mặc định cột Thao tác (px) */
const DEFAULT_TABLE_ACTION_COLUMN_WIDTH = 80;

export type SummaryScope = 'all' | 'selected' | 'group';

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

  selectedIds: Set<string>;
  onToggleSelection: (id: string) => void;
  onToggleAll: (ids: string[]) => void;

  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Khi có: `data` là một trang đã lọc từ server; tổng bản ghi dùng giá trị này (không slice trong bảng). */
  totalRecordsOverride?: number;

  sort?: SortState;
  onSort?: (column: string | null, direction: 'asc' | 'desc' | null) => void;

  renderCell: (colId: string, item: T) => React.ReactNode;
  renderMobileCard: (item: T, isSelected: boolean) => React.ReactNode;
  /** Text thuần của một ô — dùng cho sao chép hàng. Không truyền thì lấy text từ DOM. */
  getCellText?: (colId: string, item: T) => string;
  /** Lấy nhãn gộp nhóm cho một dòng. Không truyền thì lấy theo giá trị cột `item[colId]`. */
  getGroupValue?: (colId: string, item: T) => { key: string; label: string } | null;

  onRowClick?: (item: T) => void;
  keyExtractor: (item: T) => string;

  /** Dòng đang mở chi tiết / đang xem — tô sáng và tự cuộn tới. Không truyền: tự nhớ dòng vừa bấm. */
  activeId?: string | null;

  density?: TableDensity;
  /** Chế độ xem; không truyền thì dùng cài đặt chung của app. */
  viewMode?: ListViewMode;
  enableVirtualScroll?: boolean;

  onResizeColumn?: (id: string, width: number) => void;
  stickyLeftCount?: number;

  loadingText?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;

  /**
   * Hàng tổng. `rows` là tập đang tính: cả danh sách đã lọc (`all`), các dòng
   * đang tick (`selected`), hoặc các dòng của một nhóm (`group`).
   */
  renderSummaryRow?: (colId: string, rows: T[], scope: SummaryScope) => React.ReactNode;
  renderSummaryMobile?: (rows: T[], scope: SummaryScope) => React.ReactNode;
  summaryPosition?: SummaryPosition;

  showActionsColumn?: boolean;
  actionsColumnWidth?: number;
}

/*
 * Z-INDEX HIERARCHY (within table scroll container):
 *   z-[1]  : body sticky cells (left/right columns)
 *   z-[2]  : thead row (sticky top) · tfoot dòng tổng (sticky bottom)
 *   z-[3]  : thead/tfoot sticky corners (left+top / right+top / left+bottom / right+bottom)
 */

function GenericTable<T>({
  data,
  columns,
  isLoading,
  isFetching = false,
  isError = false,
  onRetry,
  selectedIds,
  onToggleSelection,
  onToggleAll,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  totalRecordsOverride,
  sort,
  onSort,
  renderCell,
  renderMobileCard,
  getCellText,
  getGroupValue,
  onRowClick,
  keyExtractor,
  activeId,
  density,
  viewMode,
  enableVirtualScroll = true,
  onResizeColumn,
  stickyLeftCount = 1,
  loadingText: loadingTextProp,
  emptyTitle,
  emptyDescription,
  emptyAction,
  renderSummaryRow,
  renderSummaryMobile,
  summaryPosition: summaryPositionProp,
  showActionsColumn = true,
  actionsColumnWidth = DEFAULT_TABLE_ACTION_COLUMN_WIDTH,
}: GenericTableProps<T>) {
  const { t } = useTranslation();
  const loadingText = loadingTextProp ?? t('common.loadingData');

  // Cài đặt hiển thị dùng chung (mật độ, bảng/thẻ) + cấu hình theo bảng
  const tableKey = useMemo(() => tableKeyOf(columns), [columns]);
  const prefDensity = useListPrefsStore((s) => s.density);
  const prefViewMode = useListPrefsStore((s) => s.viewMode);
  const prefGroupBy = useListPrefsStore((s) => s.groupByByTable[tableKey]);
  const prefSummary = useListPrefsStore((s) => s.summaryByTable[tableKey]);
  const markSummaryTable = useListPrefsStore((s) => s.markSummaryTable);
  const markServerPaginatedTable = useListPrefsStore((s) => s.markServerPaginatedTable);
  const resolvedDensity = density ?? prefDensity;
  const resolvedViewMode = viewMode ?? prefViewMode;

  const hasSummaryRow = !!renderSummaryRow;
  useEffect(() => {
    markSummaryTable(tableKey, hasSummaryRow);
    return () => markSummaryTable(tableKey, false);
  }, [tableKey, hasSummaryRow, markSummaryTable]);

  const isServerPage = totalRecordsOverride != null;
  useEffect(() => {
    markServerPaginatedTable(tableKey, isServerPage);
    return () => markServerPaginatedTable(tableKey, false);
  }, [tableKey, isServerPage, markServerPaginatedTable]);

  const visibleColumns = useMemo(
    () => [...columns].filter((c) => c.visible).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [columns]
  );

  /** Cột dữ liệu (bỏ 'actions') – cột Thao tác luôn render riêng cố định bên phải */
  const dataColumns = useMemo(
    () => visibleColumns.filter((col) => col.id !== 'actions'),
    [visibleColumns]
  );

  const actionColWidth = showActionsColumn ? actionsColumnWidth : 0;
  const bodyColSpan = dataColumns.length + 2 + (showActionsColumn ? 1 : 0);

  /** Bề rộng thật của từng cột dữ liệu (px) — nguồn duy nhất cho `<colgroup>`. */
  const { autoWidths, setHeaderCellRef } = useAutoFitColumns(
    !isLoading && data.length > 0,
    dataColumns.map((c) => c.id).join('|')
  );
  const columnWidths = useMemo(
    () => dataColumns.map((col) => resolveAutoFitWidth(col, autoWidths.get(col.id))),
    [dataColumns, autoWidths]
  );

  const tableMinWidth = useMemo(
    () => TABLE_CHECKBOX_WIDTH + columnWidths.reduce((sum, w) => sum + w, 0) + actionColWidth,
    [columnWidths, actionColWidth]
  );

  const stickyLeftOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = TABLE_CHECKBOX_WIDTH - 1;
    for (let i = 0; i < stickyLeftCount && i < columnWidths.length; i++) {
      offsets.push(acc);
      acc += columnWidths[i];
    }
    return offsets;
  }, [columnWidths, stickyLeftCount]);

  const totalRecords = totalRecordsOverride ?? data.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  const paginatedData = useMemo(() => {
    if (isServerPage) return data;
    const start = (page - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, page, pageSize, isServerPage]);

  // ---------------------------------------------------------------------------
  // Gộp nhóm (1 cấp: hàng tiêu đề xen trong bảng; ≥2 cấp: khung cây bên trái)
  // Grouping chỉ áp dụng cho list đã tải đủ ở client.
  // ---------------------------------------------------------------------------
  const groupByIds = useMemo(() => prefGroupBy ?? [], [prefGroupBy]);
  const groupEnabled = groupByIds.length > 0 && !isServerPage && data.length > 0;

  const groupSpecs = useMemo((): GroupLevelSpec<T>[] => {
    if (!groupEnabled) return [];
    const colById = new Map(columns.map((c) => [c.id, c]));
    return groupByIds.flatMap((colId) => {
      const col = colById.get(colId);
      if (!col) return [];
      return [
        {
          keyOf: (row: T) => {
            const custom = getGroupValue?.(colId, row);
            if (custom) return custom;
            const obj = row as Record<string, unknown>;
            const raw = obj[colId];
            if (raw == null || raw === '') return { key: '', label: t('common.group.empty') };
            const s = String(raw);
            const nhanLienKet =
              obj[`${colId}_label`] ??
              obj[`${colId}_text`] ??
              (colId.startsWith('id_') ? obj[`ten_${colId.slice(3)}`] : undefined);
            return {
              key: s,
              label: typeof nhanLienKet === 'string' && nhanLienKet ? nhanLienKet : s,
            };
          },
        },
      ];
    });
  }, [groupEnabled, groupByIds, columns, getGroupValue, t]);

  const groupTree = useMemo(
    () => (groupSpecs.length > 0 ? buildGroupTree(data, groupSpecs) : []),
    [data, groupSpecs]
  );
  const groupEnabledReal = groupEnabled && groupSpecs.length > 0;
  const showGroupPanel = groupEnabledReal && groupSpecs.length >= 2;

  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(new Set());
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(new Set());
  const [selectedGroupPath, setSelectedGroupPath] = useState<string | null>(null);
  const [groupLevelsKey, setGroupLevelsKey] = useState(groupByIds.join('|'));
  if (groupLevelsKey !== groupByIds.join('|')) {
    setGroupLevelsKey(groupByIds.join('|'));
    setCollapsedGroups(new Set());
    setExpandedGroups(new Set());
    setSelectedGroupPath(null);
  }

  const scopeGroupNodes = useMemo(() => {
    if (!selectedGroupPath) return groupTree;
    const found = findGroupNode(groupTree, selectedGroupPath);
    return found ? [found] : groupTree;
  }, [groupTree, selectedGroupPath]);

  const { flatRows, visibleData } = useMemo(() => {
    if (!groupEnabledReal) {
      return { flatRows: [] as GroupedRow<T>[], visibleData: paginatedData };
    }
    if (showGroupPanel) {
      const rows = scopeGroupNodes.flatMap((node) => collectGroupRows(node));
      return {
        flatRows: rows.map((row) => ({ kind: 'data', row }) as GroupedRow<T>),
        visibleData: rows,
      };
    }
    const { rows } = flattenGroupTree(scopeGroupNodes, {
      isCollapsed: (path) => collapsedGroups.has(path),
    });
    return {
      flatRows: rows,
      visibleData: rows.flatMap((r) => (r.kind === 'data' ? [r.row] : [])),
    };
  }, [groupEnabledReal, paginatedData, showGroupPanel, scopeGroupNodes, collapsedGroups]);

  const panelRows = useMemo(
    () => (showGroupPanel ? flattenGroupPanel(groupTree, expandedGroups) : []),
    [showGroupPanel, groupTree, expandedGroups]
  );

  const groupSummaryRows = useMemo(() => {
    if (!groupEnabledReal || showGroupPanel || !renderSummaryRow) return null;
    const map = new Map<string, T[]>();
    for (const r of flatRows) {
      if (r.kind === 'group') map.set(r.node.path, collectGroupRows(r.node));
    }
    return map;
  }, [groupEnabledReal, showGroupPanel, renderSummaryRow, flatRows]);

  // ---------------------------------------------------------------------------
  // Dòng tổng
  // ---------------------------------------------------------------------------
  const summaryPrefs = prefSummary ?? DEFAULT_SUMMARY_PREFS;
  const summaryPosition = summaryPositionProp ?? summaryPrefs.position;
  const summaryOn = hasSummaryRow && summaryPrefs.show && data.length > 0;
  const selectedSummaryRows = useMemo(() => {
    if (!summaryOn || selectedIds.size === 0) return null;
    const rows = data.filter((item) => selectedIds.has(keyExtractor(item)));
    return rows.length > 0 ? rows : null;
  }, [summaryOn, selectedIds, data, keyExtractor]);
  const summaryRows = selectedSummaryRows ?? data;
  const summaryScope: SummaryScope = selectedSummaryRows ? 'selected' : 'all';

  const currentPageIds = (groupEnabledReal ? visibleData : paginatedData).map(keyExtractor);
  const isAllSelected = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.has(id));
  const isIndeterminate = currentPageIds.some((id) => selectedIds.has(id)) && !isAllSelected;

  // ---------------------------------------------------------------------------
  // Virtual scroll
  // ---------------------------------------------------------------------------
  const useVirtual =
    enableVirtualScroll && !groupEnabledReal && paginatedData.length > VIRTUAL_THRESHOLD;
  const virtualParentRef = useRef<HTMLDivElement>(null);
  const densityTokens = getTableDensity(resolvedDensity);
  const rowHeight = densityTokens.rowPx;
  // eslint-disable-next-line react-hooks/incompatible-library -- thư viện chưa tương thích React Compiler; app không bật compiler
  const rowVirtualizer = useVirtualizer({
    count: useVirtual ? paginatedData.length : 0,
    getScrollElement: () => virtualParentRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
  });

  // ---------------------------------------------------------------------------
  // Scroll shadows
  // ---------------------------------------------------------------------------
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
    return () => {
      el.removeEventListener('scroll', updateScrollShadow);
      ro.disconnect();
    };
  }, [updateScrollShadow, isLoading]);

  useEffect(() => {
    updateScrollShadow();
  }, [isFetching, updateScrollShadow, resolvedViewMode, resolvedDensity, groupByIds]);

  // ---------------------------------------------------------------------------
  // Dòng đang xem: tô sáng + tự cuộn vào tầm nhìn
  // ---------------------------------------------------------------------------
  const [internalActiveId, setInternalActiveId] = useState<string | null>(null);
  const currentActiveId = activeId !== undefined ? activeId : internalActiveId;

  const lastScrolledRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentActiveId) {
      lastScrolledRef.current = null;
      return;
    }
    if (lastScrolledRef.current === currentActiveId) return;
    const list = groupEnabledReal ? visibleData : paginatedData;
    const index = list.findIndex((item) => keyExtractor(item) === currentActiveId);
    if (index < 0) return;
    lastScrolledRef.current = currentActiveId;
    if (useVirtual) {
      rowVirtualizer.scrollToIndex(index, { align: 'auto' });
      return;
    }
    const rowEl = scrollRef.current?.querySelector(
      `tr[data-row-id="${CSS.escape(currentActiveId)}"]`
    ) as HTMLElement | null;
    rowEl?.scrollIntoView({ block: 'nearest' });
  }, [currentActiveId, visibleData, paginatedData, groupEnabledReal, useVirtual, rowVirtualizer, keyExtractor]);

  // ---------------------------------------------------------------------------
  // Mobile: tải thêm khi cuộn
  // ---------------------------------------------------------------------------
  const mobileListRef = useRef<HTMLDivElement>(null);
  const mobileSentinelRef = useRef<HTMLDivElement>(null);
  const [mobilePagesLoaded, setMobilePagesLoaded] = useState(1);
  const [mobileServer, setMobileServer] = useState<{ page: number; rows: T[] }>(() => ({
    page: 1,
    rows: data,
  }));
  const mobileReqRef = useRef<number | null>(null);

  const lastServerDataRef = useRef<T[]>(data);
  useEffect(() => {
    if (!isServerPage) return;
    const dataChanged = lastServerDataRef.current !== data;
    lastServerDataRef.current = data;
    if (page === 1) {
      mobileReqRef.current = null;
      if (dataChanged) setMobileServer({ page: 1, rows: data });
      return;
    }
    if (mobileReqRef.current !== null && page === mobileReqRef.current && dataChanged) {
      mobileReqRef.current = null;
      setMobileServer((prev) => {
        const daCo = new Set(prev.rows.map((r) => keyExtractor(r)));
        const them = data.filter((r) => !daCo.has(keyExtractor(r)));
        return { page, rows: [...prev.rows, ...them] };
      });
    }
  }, [isServerPage, page, data, keyExtractor]);

  const mobileData = useMemo(() => {
    if (groupEnabledReal) return visibleData;
    if (isServerPage) return mobileServer.rows.length > 0 ? mobileServer.rows : data;
    return data.slice(0, mobilePagesLoaded * pageSize);
  }, [groupEnabledReal, visibleData, isServerPage, mobileServer.rows, data, mobilePagesLoaded, pageSize]);

  const mobileHasMore = isServerPage
    ? page < totalPages
    : mobileData.length < data.length;

  const loadMoreMobile = useCallback(() => {
    if (isFetching || isLoading || !mobileHasMore) return;
    if (isServerPage) {
      if (mobileReqRef.current !== null) return;
      mobileReqRef.current = page + 1;
      onPageChange(page + 1);
    } else {
      setMobilePagesLoaded((n) => n + 1);
    }
  }, [isFetching, isLoading, mobileHasMore, isServerPage, page, onPageChange]);

  useEffect(() => {
    const el = mobileSentinelRef.current;
    const root = mobileListRef.current;
    if (!el || !root || !mobileHasMore || isFetching) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const ob = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreMobile();
      },
      { root, rootMargin: '0px 0px 220px 0px' }
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, [mobileHasMore, isFetching, mobileData.length, loadMoreMobile]);

  // ---------------------------------------------------------------------------
  // Sao chép hàng (menu chuột phải)
  // ---------------------------------------------------------------------------
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
    };
  }, [contextMenu]);

  const openContextMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>, item: T) => {
      e.preventDefault();
      let text: string;
      if (getCellText) {
        text = rowToTsv(dataColumns, item, getCellText);
      } else {
        const tds = Array.from(e.currentTarget.querySelectorAll<HTMLTableCellElement>(':scope > td'));
        text = tds.length > 0
          ? tds
              .slice(1, 1 + dataColumns.length)
              .map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim())
              .join('\t')
          : (e.currentTarget.innerText || '').replace(/\s+/g, ' ').trim();
      }
      const x = Math.min(e.clientX, Math.max(8, window.innerWidth - 190));
      const y = Math.min(e.clientY, Math.max(8, window.innerHeight - 80));
      setContextMenu({ x, y, text });
    },
    [dataColumns, getCellText]
  );

  const copyContextRow = useCallback(async () => {
    if (!contextMenu) return;
    const text = contextMenu.text;
    setContextMenu(null);
    const ok = await saoChepVanBan(text);
    if (ok) toast.success(t('common.copyRowSuccess'));
    else toast.error(t('common.copyFailed'));
  }, [contextMenu, t]);

  // ---------------------------------------------------------------------------
  // Sort + pagination + density
  // ---------------------------------------------------------------------------
  const [editingPage, setEditingPage] = useState(false);
  const [pageInput, setPageInput] = useState('');
  const pageInputRef = useRef<HTMLInputElement>(null);

  const handleGoToPage = useCallback(() => {
    const p = parseInt(pageInput);
    if (p >= 1 && p <= totalPages) onPageChange(p);
    setEditingPage(false);
  }, [pageInput, totalPages, onPageChange]);

  const handleHeaderClick = useCallback(
    (colId: string) => {
      if (!onSort) return;
      if (sort?.column === colId) {
        if (sort.direction === 'asc') onSort(colId, 'desc');
        else if (sort.direction === 'desc') onSort(null, null);
        else onSort(colId, 'asc');
      } else {
        onSort(colId, 'asc');
      }
    },
    [onSort, sort]
  );

  const cellPy = densityTokens.cellPy;
  const headerPy = densityTokens.headerPy;

  const toggleGroup = useCallback((path: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const toggleExpandGroup = useCallback((path: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleRowClick = useCallback(
    (item: T) => {
      if (activeId === undefined) setInternalActiveId(keyExtractor(item));
      onRowClick?.(item);
    },
    [activeId, keyExtractor, onRowClick]
  );

  const renderSummaryTr = (position: SummaryPosition) => {
    if (!summaryOn || !renderSummaryRow) return null;
    const Cell = position === 'top' ? 'th' : 'td';
    const daChon = summaryScope === 'selected';
    const vien = position === 'top' ? 'border-b-2' : 'border-t-2';
    const soDong = summaryRows.length;
    return (
      <tr data-summary-row className="bg-muted">
        <Cell
          className={cn(
            'sticky left-0 z-[3] px-1 py-1.5 bg-muted border-r border-border text-center text-[11px] font-semibold leading-none whitespace-nowrap tabular-nums',
            vien,
            daChon ? 'text-primary shadow-[inset_2px_0_0_var(--color-primary)]' : 'text-foreground'
          )}
          style={{
            width: TABLE_CHECKBOX_WIDTH,
            minWidth: TABLE_CHECKBOX_WIDTH,
            maxWidth: TABLE_CHECKBOX_WIDTH,
          }}
          title={
            daChon
              ? t('common.summary.selectedCount', { count: soDong })
              : t('common.summary.title')
          }
        >
          <span className="sr-only">
            {daChon
              ? t('common.summary.selectedCount', { count: soDong })
              : t('common.summary.title')}
          </span>
          <span aria-hidden className="inline-flex items-center gap-0.5">
            <Sigma size={10} className="opacity-70" />
            {soDong}
          </span>
        </Cell>
        {dataColumns.map((col, index) => {
          const isSticky = index < stickyLeftCount;
          return (
            <Cell
              key={col.id}
              className={cn(
                'px-4 py-1.5 bg-muted text-xs font-semibold text-foreground text-left whitespace-nowrap border-border',
                vien,
                isSticky && 'sticky z-[3] border-r'
              )}
              style={isSticky ? { left: stickyLeftOffsets[index] } : undefined}
            >
              <div className="min-w-0 overflow-hidden text-ellipsis">
                {renderSummaryRow(col.id, summaryRows, summaryScope)}
              </div>
            </Cell>
          );
        })}
        <Cell aria-hidden className={cn('bg-muted border-border', vien)} />
        {showActionsColumn && (
          <Cell
            className={cn(
              'sticky right-0 z-[3] px-3 py-1.5 bg-muted border-l border-border',
              vien
            )}
            style={{ width: actionColWidth }}
          >
            {renderSummaryRow('actions', summaryRows, summaryScope)}
          </Cell>
        )}
      </tr>
    );
  };

  // ---------------------------------------------------------------------------
  // Lỗi / Đang tải
  // ---------------------------------------------------------------------------
  if (isError && !isLoading) {
    return (
      <div className="flex flex-col h-full bg-card overflow-hidden items-center justify-center">
        <ErrorState onRetry={onRetry} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className="flex flex-col h-full md:bg-card overflow-hidden"
        aria-live="polite"
        aria-busy="true"
        aria-label={loadingText}
      >
        <div className="shrink-0 py-3 px-3 sm:px-4 border-b border-border/50 bg-muted/20">
          <LoadingSpinnerWithText text={loadingText} centered />
        </div>
        <div className="hidden md:block flex-1 min-h-0 overflow-hidden">
          <table className="w-full text-body-sm border-separate border-spacing-0">
            <thead>
              <tr className="bg-muted/30 border-b border-border">
                <th className="w-[44px] px-3 py-2 border-b border-border">
                  <div className="w-4 h-4 bg-muted rounded animate-pulse" />
                </th>
                {dataColumns.map((col) => (
                  <th
                    key={col.id}
                    className="px-4 py-2 border-b border-border min-w-0"
                    style={getColumnCellStyle(col)}
                  >
                    <div className="h-3 w-16 bg-muted rounded animate-pulse" />
                  </th>
                ))}
                {showActionsColumn && (
                  <th
                    className="px-3 py-2 border-b border-border"
                    style={{ width: actionsColumnWidth, minWidth: actionsColumnWidth }}
                  >
                    <div className="h-3 w-12 bg-muted rounded animate-pulse mx-auto" />
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="[&>td]:border-b [&>td]:border-border">
                  <td className="px-3 py-2.5">
                    <div className="w-4 h-4 bg-muted/60 rounded animate-pulse" />
                  </td>
                  {dataColumns.map((col) => (
                    <td key={col.id} className="px-4 py-2.5">
                      <div className="space-y-1.5">
                        <div
                          className={cn(
                            'h-3 bg-muted/60 rounded animate-pulse',
                            i % 2 === 0 ? 'w-3/4' : 'w-1/2'
                          )}
                        />
                        {col.id === 'ho_ten' && (
                          <div className="h-2.5 w-1/3 bg-muted/40 rounded animate-pulse" />
                        )}
                      </div>
                    </td>
                  ))}
                  {showActionsColumn && (
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1 justify-center">
                        {[1, 2, 3].map((n) => (
                          <div key={n} className="w-6 h-6 bg-muted/40 rounded animate-pulse" />
                        ))}
                      </div>
                    </td>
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
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 bg-muted rounded" />
                  <div className="h-2.5 w-1/3 bg-muted/60 rounded" />
                </div>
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

  const renderDataRow = (item: T, index: number, virtualRef?: (el: HTMLElement | null) => void) => {
    const itemId = keyExtractor(item);
    const isSelected = selectedIds.has(itemId);
    const isActive = currentActiveId != null && itemId === currentActiveId;

    const rowClass = isActive
      ? 'bg-primary/[0.07] hover:bg-primary/[0.1]'
      : isSelected
        ? 'bg-primary/[0.03] hover:bg-primary/[0.06]'
        : 'bg-card even:bg-muted/15 hover:bg-accent transition-all duration-150';

    const stickyCellClass =
      isActive || isSelected
        ? 'bg-accent group-hover:bg-accent'
        : 'bg-card group-hover:bg-accent transition-all duration-150';

    return (
      <tr
        key={itemId}
        data-index={index}
        data-row-id={itemId}
        ref={virtualRef}
        onClick={() => handleRowClick(item)}
        onContextMenu={(e) => openContextMenu(e, item)}
        className={`group cursor-pointer ${rowClass} [&>td]:border-b [&>td]:border-border`}
      >
        <td
          data-print-hide="true"
          className={cn(
            `sticky left-0 z-[1] px-3 ${cellPy} border-r border-border text-center ${stickyCellClass}`,
            isActive && 'shadow-[inset_3px_0_0_var(--color-primary)]'
          )}
          style={{
            width: TABLE_CHECKBOX_WIDTH,
            minWidth: TABLE_CHECKBOX_WIDTH,
            maxWidth: TABLE_CHECKBOX_WIDTH,
          }}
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

        {dataColumns.map((col, colIndex) => {
          const isSticky = colIndex < stickyLeftCount;
          const tdStyle: React.CSSProperties = {};
          if (isSticky) tdStyle.left = stickyLeftOffsets[colIndex];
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
            data-print-hide="true"
            className={`sticky right-0 z-[1] px-2 ${cellPy} border-l border-border/50 text-center ${stickyCellClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            {renderCell('actions', item)}
          </td>
        )}
      </tr>
    );
  };

  const renderGroupRow = (node: (typeof groupTree)[number], flatIndex: number) => {
    const collapsed = collapsedGroups.has(node.path);
    const rowsNhom = groupSummaryRows?.get(node.path);
    const toggleBtn = (
      <button
        type="button"
        onClick={() => toggleGroup(node.path)}
        aria-expanded={!collapsed}
        title={`${node.label} (${node.count})`}
        className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-primary"
      >
        <ChevronRightIcon
          size={12}
          className={cn('shrink-0 transition-transform', !collapsed && 'rotate-90')}
        />
        <span className="truncate">{node.label}</span>
        <span className="font-normal tabular-nums text-primary/70">({node.count})</span>
      </button>
    );

    const groupBg = 'bg-primary/10';

    if (summaryOn && rowsNhom) {
      return (
        <tr key={`group:${node.path}`} data-index={flatIndex} className={groupBg}>
          <td
            className={cn(
              `sticky left-0 z-[1] px-3 py-1.5 border-r border-b border-border ${groupBg}`
            )}
            style={{
              width: TABLE_CHECKBOX_WIDTH,
              minWidth: TABLE_CHECKBOX_WIDTH,
              maxWidth: TABLE_CHECKBOX_WIDTH,
            }}
          />
          {dataColumns.map((col, index) => {
            const isSticky = index < stickyLeftCount;
            const tong = renderSummaryRow!(col.id, rowsNhom, 'group');
            return (
              <td
                key={col.id}
                className={cn(
                  `px-4 py-1.5 text-xs font-medium text-primary border-b border-border whitespace-nowrap ${groupBg}`,
                  isSticky && `sticky z-[1] border-r border-border/50 ${groupBg}`
                )}
                style={isSticky ? { left: stickyLeftOffsets[index] } : undefined}
              >
                {index === 0 ? (
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="min-w-0 shrink">{toggleBtn}</div>
                    {tong && <div className="min-w-0 overflow-hidden">{tong}</div>}
                  </div>
                ) : (
                  <div className="min-w-0 overflow-hidden">{tong}</div>
                )}
              </td>
            );
          })}
          <td aria-hidden className="border-b border-border" />
          {showActionsColumn && (
            <td
              className={cn(
                `sticky right-0 z-[1] px-2 py-1.5 border-l border-b border-border ${groupBg}`
              )}
            />
          )}
        </tr>
      );
    }

    return (
      <tr key={`group:${node.path}`} data-index={flatIndex} className={groupBg}>
        <td
          className={cn(
            `sticky left-0 z-[1] px-3 py-1.5 border-r border-b border-border ${groupBg}`
          )}
          style={{
            width: TABLE_CHECKBOX_WIDTH,
            minWidth: TABLE_CHECKBOX_WIDTH,
            maxWidth: TABLE_CHECKBOX_WIDTH,
          }}
        />
        <td
          colSpan={dataColumns.length + 1}
          className={`p-0 border-b border-border ${groupBg}`}
        >
          <div className="sticky left-0 z-[1] w-fit max-w-full px-3 py-1.5">{toggleBtn}</div>
        </td>
        {showActionsColumn && (
          <td
            className={cn(
              `sticky right-0 z-[1] px-2 py-1.5 border-l border-b border-border ${groupBg}`
            )}
          />
        )}
      </tr>
    );
  };

  const emptyBlock = (
    <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
  );

  const renderDesktopTable = () => {
    if (resolvedViewMode === 'card') {
      return (
        <div className="h-full overflow-auto custom-scrollbar p-4">
          {visibleData.length === 0 ? (
            <div className="py-12">{emptyBlock}</div>
          ) : (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
              {visibleData.map((item) => {
                const itemId = keyExtractor(item);
                const isSelected = selectedIds.has(itemId);
                return (
                  <div
                    key={itemId}
                    role="button"
                    tabIndex={0}
                    className={cn(
                      'transition-all cursor-pointer',
                      isSelected && 'ring-2 ring-primary/30 rounded-xl'
                    )}
                    onClick={() => handleRowClick(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleRowClick(item);
                      }
                    }}
                    onContextMenu={(e) => openContextMenu(e, item)}
                  >
                    {renderMobileCard(item, isSelected)}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        ref={(el) => {
          scrollRef.current = el;
          virtualParentRef.current = el;
        }}
        className="h-full overflow-auto custom-scrollbar"
        style={{ overscrollBehavior: 'contain' }}
      >
        <table
          data-list-table="true"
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
            {summaryPosition === 'top' && renderSummaryTr('top')}
            <tr className="bg-muted border-b border-border">
              <th
                data-print-hide="true"
                className={cn(
                  'sticky left-0 z-[3] px-3 bg-muted border-b border-r border-border text-center',
                  headerPy
                )}
                style={{
                  width: TABLE_CHECKBOX_WIDTH,
                  minWidth: TABLE_CHECKBOX_WIDTH,
                  maxWidth: TABLE_CHECKBOX_WIDTH,
                }}
              >
                <div className="flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(input) => {
                      if (input) input.indeterminate = isIndeterminate;
                    }}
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
                if (isSticky) colStyle.left = stickyLeftOffsets[index];
                return (
                  <th
                    key={col.id}
                    ref={(el) => setHeaderCellRef(col.id, el)}
                    onClick={() => sortable && handleHeaderClick(col.id)}
                    className={cn(
                      'px-4 font-semibold text-foreground/80 border-b border-border text-xs whitespace-nowrap transition-colors select-none relative',
                      headerPy,
                      isSticky && 'sticky z-[3] bg-muted border-r border-border',
                      sortable && 'cursor-pointer hover:text-foreground group'
                    )}
                    style={colStyle}
                  >
                    <div className="flex items-center gap-1">
                      <span>{col.label}</span>
                      {sortable && (
                        <span
                          className={cn(
                            'transition-opacity',
                            isSorted ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
                          )}
                        >
                          {isSorted && sort?.direction === 'desc' ? (
                            <ArrowDown size={12} className="text-primary" />
                          ) : (
                            <ArrowUp size={12} className={isSorted ? 'text-primary' : ''} />
                          )}
                        </span>
                      )}
                    </div>
                    <ColumnResizeHandle col={col} onResizeColumn={onResizeColumn} />
                  </th>
                );
              })}

              <th className={cn('bg-muted border-b border-border', headerPy)} aria-hidden />

              {showActionsColumn && (
                <th
                  data-print-hide="true"
                  className={cn(
                    'sticky right-0 z-[3] px-3 bg-muted border-b border-l border-border text-center font-semibold text-foreground/80 text-xs',
                    headerPy
                  )}
                  style={{ width: actionColWidth }}
                >
                  {t('common.actions')}
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {groupEnabledReal ? (
              flatRows.length === 0 ? (
                <tr>
                  <td colSpan={bodyColSpan} className="py-16 text-center bg-card">
                    {emptyBlock}
                  </td>
                </tr>
              ) : (
                flatRows.map((row, flatIndex) => {
                  if (row.kind === 'group') return renderGroupRow(row.node, flatIndex);
                  return renderDataRow(row.row, flatIndex);
                })
              )
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={bodyColSpan} className="py-16 text-center bg-card">
                  {emptyBlock}
                </td>
              </tr>
            ) : (
              (() => {
                const items = useVirtual
                  ? rowVirtualizer.getVirtualItems()
                  : paginatedData.map((_, i) => ({ index: i, size: rowHeight, start: 0 }));
                const totalSize = useVirtual ? rowVirtualizer.getTotalSize() : 0;

                return (
                  <>
                    {useVirtual && items.length > 0 && items[0].start > 0 && (
                      <tr>
                        <td
                          colSpan={bodyColSpan}
                          style={{ height: items[0].start, padding: 0, border: 'none' }}
                        />
                      </tr>
                    )}

                    {items.map((virtualRow) => {
                      const item = paginatedData[virtualRow.index];
                      if (!item) return null;
                      return renderDataRow(
                        item,
                        virtualRow.index,
                        useVirtual ? rowVirtualizer.measureElement : undefined
                      );
                    })}

                    {useVirtual && items.length > 0 && (
                      <tr>
                        <td
                          colSpan={bodyColSpan}
                          style={{
                            height:
                              totalSize -
                              (items[items.length - 1].start + items[items.length - 1].size),
                            padding: 0,
                            border: 'none',
                          }}
                        />
                      </tr>
                    )}
                  </>
                );
              })()
            )}
          </tbody>
          {summaryPosition === 'bottom' && summaryOn && (
            <tfoot className="sticky bottom-0 z-[2]">{renderSummaryTr('bottom')}</tfoot>
          )}
        </table>
      </div>
    );
  };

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
      <div className="hidden md:flex flex-1 min-h-0">
        {showGroupPanel && (
          <GroupTreePanel
            rows={panelRows}
            totalCount={data.length}
            selectedPath={selectedGroupPath}
            onSelectPath={setSelectedGroupPath}
            expandedPaths={expandedGroups}
            onToggleExpand={toggleExpandGroup}
            className="w-[240px] shrink-0 border-r border-border"
          />
        )}
        <div className="relative flex-1 min-w-0">
          <div
            className={cn(
              'absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-card/80 to-transparent z-[4] pointer-events-none transition-opacity',
              scrollShadow.left ? 'opacity-100' : 'opacity-0'
            )}
          />
          <div
            className={cn(
              'absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-card/80 to-transparent z-[4] pointer-events-none transition-opacity',
              scrollShadow.right ? 'opacity-100' : 'opacity-0'
            )}
          />
          {renderDesktopTable()}
        </div>
      </div>

      {/* 2. MOBILE VIEW */}
      <div
        ref={mobileListRef}
        className="md:hidden flex-1 min-h-0 space-y-3 overflow-y-auto pb-3 px-1.5 pt-1"
      >
        {mobileData.length === 0 ? (
          <div className="py-12">{emptyBlock}</div>
        ) : (
          <>
            {mobileData.map((item) => {
              const itemId = keyExtractor(item);
              const isSelected = selectedIds.has(itemId);
              return (
                <div key={itemId} className="transition-all active:scale-[0.98]">
                  {renderMobileCard(item, isSelected)}
                </div>
              );
            })}
            <div ref={mobileSentinelRef} className="min-h-10 flex items-center justify-center py-2">
              {isFetching ? (
                <span className="text-xs text-muted-foreground">
                  {t('common.mobile.loadingMore')}
                </span>
              ) : mobileHasMore ? (
                <button
                  type="button"
                  onClick={loadMoreMobile}
                  className="h-9 w-full rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-muted"
                >
                  {t('common.mobile.loadMoreProgress', {
                    shown: mobileData.length,
                    total: isServerPage ? totalRecords : data.length,
                  })}
                </button>
              ) : (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t('common.mobile.allLoaded', {
                    count: isServerPage ? totalRecords : data.length,
                  })}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Mobile summary strip */}
      {summaryOn && renderSummaryMobile && (
        <div className="md:hidden shrink-0 border-t border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">
          {renderSummaryMobile(summaryRows, summaryScope)}
        </div>
      )}

      {/* 3. FOOTER — desktop (mobile đã có "Xem thêm" khi cuộn) */}
      {totalRecords > 0 && (
        <div className="hidden sm:flex border-t border-border bg-card md:bg-muted/10 px-1.5 md:px-4 py-1.5 items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
            <span className="hidden sm:inline tabular-nums">
              <span className="font-semibold text-foreground">
                {groupEnabledReal ? visibleData.length : totalRecords}
              </span>{' '}
              {t('common.table.records')}
              {!groupEnabledReal && (
                <span className="text-muted-foreground/60">
                  {' '}
                  · {Math.min((page - 1) * pageSize + 1, totalRecords)}–
                  {Math.min(page * pageSize, totalRecords)}
                </span>
              )}
            </span>
            <span className="sm:hidden tabular-nums text-muted-foreground whitespace-nowrap">
              <span className="font-medium text-foreground">
                {Math.min((page - 1) * pageSize + 1, totalRecords)}–
                {Math.min(page * pageSize, totalRecords)}
              </span>
              <span className="text-muted-foreground/50"> / {totalRecords}</span>
            </span>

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
          </div>

          <div className="flex items-center gap-1 md:gap-0.5">
            <Tooltip content={t('common.firstPage')} placement="top">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1 || groupEnabledReal}
                onClick={() => onPageChange(1)}
                className="hidden md:inline-flex h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronsLeft size={13} />
              </Button>
            </Tooltip>
            <Tooltip content={t('common.prevPage')} placement="top">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1 || groupEnabledReal}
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
                    onDoubleClick={() => {
                      if (groupEnabledReal) return;
                      setEditingPage(true);
                      setPageInput(String(page));
                      setTimeout(() => pageInputRef.current?.select(), 50);
                    }}
                    onKeyDown={(e) => {
                      if (groupEnabledReal) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setEditingPage(true);
                        setPageInput(String(page));
                        setTimeout(() => pageInputRef.current?.select(), 50);
                      }
                    }}
                    className="h-9 min-w-[36px] md:h-6 md:min-w-[24px] flex items-center justify-center rounded bg-primary text-white text-xs font-bold px-1 tabular-nums cursor-default"
                  >
                    {page}
                  </span>
                )}
                <span className="text-muted-foreground/40 text-xs">/</span>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {groupEnabledReal ? 1 : totalPages || 1}
                </span>
              </div>
            </Tooltip>

            <Tooltip content={t('common.nextPage')} placement="top">
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || groupEnabledReal}
                onClick={() => onPageChange(page + 1)}
                className="h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronRight size={13} />
              </Button>
            </Tooltip>
            <Tooltip content={t('common.lastPage')} placement="top">
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || groupEnabledReal}
                onClick={() => onPageChange(totalPages)}
                className="hidden md:inline-flex h-9 w-9 md:h-6 md:w-6 p-0 border-border rounded hover:bg-primary hover:text-white hover:border-primary transition-all"
              >
                <ChevronsRight size={13} />
              </Button>
            </Tooltip>
          </div>
        </div>
      )}

      {/* Context menu */}
      {contextMenu && (
        <div
          role="menu"
          tabIndex={-1}
          className="fixed z-[60] min-w-[160px] bg-card border border-border rounded-lg shadow-xl overflow-hidden py-1"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => void copyContextRow()}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-foreground hover:bg-muted transition-colors text-left"
          >
            <Copy size={12} />
            {t('common.copyRow')}
          </button>
        </div>
      )}
    </div>
  );
}

export default GenericTable;
