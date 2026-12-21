import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import i18n from '../lib/i18n';
import { useListPrefsStore, type TableDensity } from '../lib/list-prefs';
import { createViewId, loadViews, saveViews, type SavedView } from '../lib/saved-views';
import type { ColumnConfig, GenericState, SortState } from '../store/createGenericStore';

interface UseSavedViewsControllerOptions<TFilters> {
  storageKey: string;
  filters: TFilters;
  sort: SortState;
  columns: ColumnConfig[];
  density: TableDensity;
  searchTerm: string;
  applyView: (view: {
    filters: TFilters;
    sort: SortState;
    columns: Pick<ColumnConfig, 'id' | 'visible' | 'order' | 'width'>[];
    searchTerm: string;
    density: TableDensity;
  }) => void;
}

export function useSavedViewsController<TFilters>({
  storageKey,
  filters,
  sort,
  columns,
  density,
  searchTerm,
  applyView,
}: UseSavedViewsControllerOptions<TFilters>) {
  const [views, setViews] = useState<SavedView<TFilters>[]>(() => loadViews<TFilters>(storageKey));
  const [activeViewId, setActiveViewId] = useState<string | null>(null);

  const onSaveView = useCallback(
    (name: string) => {
      const view: SavedView<TFilters> = {
        id: createViewId(),
        name,
        filters,
        searchTerm,
        sort,
        density,
        columns: columns.map((c) => ({
          id: c.id,
          visible: c.visible,
          order: c.order,
          width: c.width,
        })),
      };
      setViews((prev) => {
        const next = [...prev, view];
        saveViews(storageKey, next);
        return next;
      });
      setActiveViewId(view.id);
      toast.success(i18n.t('common.viewSaved'));
    },
    [storageKey, filters, searchTerm, sort, density, columns]
  );

  const onApplyView = useCallback(
    (view: SavedView<TFilters>) => {
      applyView({
        filters: view.filters,
        sort: view.sort,
        columns: view.columns,
        searchTerm: view.searchTerm,
        density: view.density,
      });
      useListPrefsStore.getState().setDensity(view.density);
      setActiveViewId(view.id);
      toast.success(i18n.t('common.viewApplied'));
    },
    [applyView]
  );

  const onDeleteView = useCallback(
    (id: string) => {
      setViews((prev) => {
        const next = prev.filter((v) => v.id !== id);
        saveViews(storageKey, next);
        return next;
      });
      setActiveViewId((prev) => (prev === id ? null : prev));
      toast.success(i18n.t('common.viewDeleted'));
    },
    [storageKey]
  );

  return { views, activeViewId, onApplyView, onSaveView, onDeleteView };
}


type StoreHook<TFilters> = {
  <U>(selector: (state: GenericState<TFilters>) => U): U;
};

/**
 * Nối Saved Views với một store `createGenericStore` sẵn có: chỉ cần truyền
 * hook store và storageKey của module, trải kết quả vào `GenericToolbar`.
 */
export function useStoreSavedViews<TFilters>(
  useStore: StoreHook<TFilters>,
  storageKey: string
) {
  const filters = useStore((s) => s.filters);
  const sort = useStore((s) => s.sort);
  const columns = useStore((s) => s.columns);
  const searchTerm = useStore((s) => s.searchTerm);
  const applyView = useStore((s) => s.applyView);
  const density = useListPrefsStore((s) => s.density);

  const { views, activeViewId, onApplyView, onSaveView, onDeleteView } =
    useSavedViewsController<TFilters>({
      storageKey,
      filters,
      sort,
      columns,
      density,
      searchTerm,
      applyView: (view) =>
        applyView({
          filters: view.filters,
          searchTerm: view.searchTerm,
          sort: view.sort,
          columns: view.columns,
        }),
    });

  return {
    savedViews: views as readonly SavedView<unknown>[],
    activeViewId,
    onApplyView: (view: SavedView<unknown>) => onApplyView(view as SavedView<TFilters>),
    onSaveView,
    onDeleteView,
  };
}
