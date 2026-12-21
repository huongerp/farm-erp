import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { ColumnConfig } from '../store/createGenericStore';

export const TABLE_DENSITY_LEVELS = ['compact', 'default', 'comfortable'] as const;

export type TableDensity = (typeof TABLE_DENSITY_LEVELS)[number];

export type ListViewMode = 'table' | 'card';

export type SummaryPosition = 'top' | 'bottom';

export interface SummaryPrefs {
  show: boolean;
  position: SummaryPosition;
}

export const TABLE_DENSITY = {
  compact: {
    rowPx: 32,
    cellPy: 'py-1',
    headerPy: 'py-1',
  },
  default: {
    rowPx: 38,
    cellPy: 'py-1.5',
    headerPy: 'py-1.5',
  },
  comfortable: {
    rowPx: 48,
    cellPy: 'py-3',
    headerPy: 'py-2',
  },
} as const satisfies Record<
  TableDensity,
  { rowPx: number; cellPy: string; headerPy: string }
>;

export function getTableDensity(density: TableDensity = 'default') {
  return TABLE_DENSITY[density];
}

export const DEFAULT_SUMMARY_PREFS: SummaryPrefs = { show: true, position: 'bottom' };

interface ListPrefsState {
  density: TableDensity;
  viewMode: ListViewMode;
  /** Cột gộp nhóm theo bảng (khoá suy từ danh sách cột). */
  groupByByTable: Record<string, string[]>;
  /** Bật/tắt + vị trí dòng tổng theo bảng. */
  summaryByTable: Record<string, SummaryPrefs>;
  /** Bảng nào có renderSummaryRow — để hộp Tuỳ chọn cột biết có hiện mục Dòng tổng không. */
  summaryTables: Record<string, boolean>;
  /** Bảng tải theo trang server (chỉ giữ 1 trang) — không gộp nhóm được. */
  serverPaginatedTables: Record<string, boolean>;
  setDensity: (density: TableDensity) => void;
  setViewMode: (mode: ListViewMode) => void;
  setGroupBy: (tableKey: string, columnIds: string[]) => void;
  setSummary: (tableKey: string, patch: Partial<SummaryPrefs>) => void;
  markSummaryTable: (tableKey: string, has: boolean) => void;
  markServerPaginatedTable: (tableKey: string, has: boolean) => void;
}

/** Khoá ổn định cho một bảng: chỉ phụ thuộc các id cột (đổi thứ tự/ẩn hiện không đổi khoá). */
export function tableKeyOf(columns: readonly Pick<ColumnConfig, 'id'>[]): string {
  return columns
    .map((c) => c.id)
    .sort()
    .join('|');
}

export const useListPrefsStore = create<ListPrefsState>()(
  persist(
    (set) => ({
      density: 'default',
      viewMode: 'table',
      groupByByTable: {},
      summaryByTable: {},
      summaryTables: {},
      serverPaginatedTables: {},
      setDensity: (density) => set({ density }),
      setViewMode: (viewMode) => set({ viewMode }),
      setGroupBy: (tableKey, columnIds) =>
        set((state) => ({
          groupByByTable: { ...state.groupByByTable, [tableKey]: columnIds },
        })),
      setSummary: (tableKey, patch) =>
        set((state) => ({
          summaryByTable: {
            ...state.summaryByTable,
            [tableKey]: {
              ...DEFAULT_SUMMARY_PREFS,
              ...state.summaryByTable[tableKey],
              ...patch,
            },
          },
        })),
      markSummaryTable: (tableKey, has) =>
        set((state) => {
          if (!!state.summaryTables[tableKey] === has) return state;
          const next = { ...state.summaryTables };
          if (has) next[tableKey] = true;
          else delete next[tableKey];
          return { summaryTables: next };
        }),
      markServerPaginatedTable: (tableKey, has) =>
        set((state) => {
          if (!!state.serverPaginatedTables[tableKey] === has) return state;
          const next = { ...state.serverPaginatedTables };
          if (has) next[tableKey] = true;
          else delete next[tableKey];
          return { serverPaginatedTables: next };
        }),
    }),
    {
      name: 'erp.list-prefs',
      version: 1,
      partialize: (state) => ({
        density: state.density,
        viewMode: state.viewMode,
        groupByByTable: state.groupByByTable,
        summaryByTable: state.summaryByTable,
      }),
    }
  )
);

