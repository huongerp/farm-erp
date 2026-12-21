import type { TableDensity } from '../lib/list-prefs';
import type { ColumnConfig, SortState } from '../store/createGenericStore';

export interface SavedView<TFilters> {
  id: string;
  name: string;
  filters: TFilters;
  searchTerm: string;
  sort: SortState;
  columns: Pick<ColumnConfig, 'id' | 'visible' | 'order' | 'width'>[];
  density: TableDensity;
}

function storageKeyFor(baseKey: string): string {
  return `${baseKey}:views`;
}

export function loadViews<TFilters>(baseKey: string): SavedView<TFilters>[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKeyFor(baseKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedView<TFilters>[]) : [];
  } catch {
    return [];
  }
}

export function saveViews<TFilters>(baseKey: string, views: SavedView<TFilters>[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKeyFor(baseKey), JSON.stringify(views));
  } catch {
    /* đầy quota hoặc bị chặn — bỏ qua */
  }
}

export function createViewId(): string {
  return `view-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
