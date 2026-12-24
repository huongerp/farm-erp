import React, { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, RotateCcw, GripVertical, Columns3, Layers, Plus, X, Sigma } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ColumnConfig } from '../../store/createGenericStore';
import Tooltip from '../ui/Tooltip';
import {
  TABLE_DENSITY_LEVELS,
  tableKeyOf,
  useListPrefsStore,
  type TableDensity,
} from '../../lib/list-prefs';
import { MAX_GROUP_LEVELS } from '../../lib/table-core/group-rows';

interface ColumnManagerProps {
  columns: ColumnConfig[];
  onToggleColumn: (id: string) => void;
  onReorderColumns: (fromIndex: number, toIndex: number) => void;
  onResetColumns: () => void;
  /** Trả cột về bề rộng tự tính; không truyền thì ẩn nút. */
  onResetColumnWidths?: () => void;
}

const SEARCH_THRESHOLD = 12;
/** Hằng dùng chung: selector zustand trả `[]` mới mỗi lần sẽ lặp render vô hạn. */
const CHUA_GOP_NHOM: string[] = [];

function MiniSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        checked ? 'bg-primary' : 'bg-muted-foreground/30'
      )}
    >
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-card shadow transition-transform',
          checked && 'translate-x-3'
        )}
      />
    </button>
  );
}

const ColumnManager: React.FC<ColumnManagerProps> = ({
  columns,
  onToggleColumn,
  onReorderColumns,
  onResetColumns,
  onResetColumnWidths,
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragNode = useRef<HTMLDivElement | null>(null);

  const tableKey = tableKeyOf(columns);
  const density = useListPrefsStore((s) => s.density);
  const setDensity = useListPrefsStore((s) => s.setDensity);
  const groupBy = useListPrefsStore((s) => s.groupByByTable[tableKey]) ?? CHUA_GOP_NHOM;
  const setGroupBy = useListPrefsStore((s) => s.setGroupBy);
  const summary = useListPrefsStore((s) => s.summaryByTable[tableKey]);
  const setSummary = useListPrefsStore((s) => s.setSummary);
  const hasSummary = useListPrefsStore((s) => !!s.summaryTables[tableKey]);
  const groupDisabled = useListPrefsStore((s) => !!s.serverPaginatedTables[tableKey]);

  const sorted = useMemo(
    () => [...columns].sort((a, b) => a.order - b.order),
    [columns]
  );
  const visibleCount = sorted.filter((c) => c.visible).length;

  const searchable = sorted.length > SEARCH_THRESHOLD;
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? sorted.filter((c) => c.label.toLowerCase().includes(needle))
    : sorted;

  const groupable = useMemo(
    () => sorted.filter((c) => c.id !== 'actions' && c.id !== 'checkbox'),
    [sorted]
  );
  const conLai = groupable.filter((c) => !groupBy.includes(c.id));
  const nhanCot = (id: string) => sorted.find((c) => c.id === id)?.label ?? id;
  const summaryPrefs = summary ?? { show: true, position: 'bottom' as const };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDragId(id);
    dragNode.current = e.currentTarget as HTMLDivElement;
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => {
      if (dragNode.current) dragNode.current.style.opacity = '0.4';
    }, 0);
  };

  const handleDragEnd = () => {
    if (dragNode.current) dragNode.current.style.opacity = '1';
    if (dragId && dragOverId && dragId !== dragOverId) {
      const fromIndex = sorted.findIndex((c) => c.id === dragId);
      const toIndex = sorted.findIndex((c) => c.id === dragOverId);
      if (fromIndex !== -1 && toIndex !== -1) onReorderColumns(fromIndex, toIndex);
    }
    setDragId(null);
    setDragOverId(null);
    dragNode.current = null;
  };

  const themCap = (colId: string) => {
    if (!colId || groupBy.length >= MAX_GROUP_LEVELS) return;
    setGroupBy(tableKey, [...groupBy, colId]);
    // select về placeholder
  };
  const boCap = (colId: string) =>
    setGroupBy(
      tableKey,
      groupBy.filter((id) => id !== colId)
    );

  return (
    <div className="w-64 overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border bg-muted/30 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h4 className="text-xs font-medium text-muted-foreground">
            {t('common.columnDisplay')}
          </h4>
          <span className="text-2xs tabular-nums text-muted-foreground/60 bg-muted px-1.5 py-0.5 rounded-full font-medium">
            {visibleCount}/{sorted.length}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          {onResetColumnWidths && (
            <Tooltip content={t('common.resetColumnWidths')} placement="bottom">
              <button
                type="button"
                onClick={onResetColumnWidths}
                aria-label={t('common.resetColumnWidths')}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
              >
                <Columns3 size={12} />
              </button>
            </Tooltip>
          )}
          <Tooltip content={t('common.reset')} placement="bottom">
            <button
              type="button"
              onClick={onResetColumns}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            >
              <RotateCcw size={12} />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Mật độ bảng */}
      <div className="px-3 py-2 border-b border-border flex items-center gap-1 bg-muted/10">
        {TABLE_DENSITY_LEVELS.map((level: TableDensity) => (
          <button
            key={level}
            type="button"
            onClick={() => setDensity(level)}
            className={cn(
              'flex-1 text-xs py-1 rounded-md transition-all font-medium',
              density === level
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted'
            )}
          >
            {t(`common.density${level.charAt(0).toUpperCase()}${level.slice(1)}`)}
          </button>
        ))}
      </div>

      {/* Dòng tổng */}
      {hasSummary && (
        <div className="space-y-1.5 border-b border-border bg-muted/10 px-3 py-2">
          <div className="flex items-center gap-2 text-xs">
            <Sigma size={12} className="shrink-0 text-muted-foreground" />
            <span className="font-medium text-muted-foreground">{t('common.summary.title')}</span>
            <div
              className={cn(
                'ml-auto flex items-center gap-0.5',
                !summaryPrefs.show && 'pointer-events-none opacity-40'
              )}
            >
              {(['top', 'bottom'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSummary(tableKey, { position: p })}
                  aria-pressed={summaryPrefs.position === p}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                    summaryPrefs.position === p
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted'
                  )}
                >
                  {t(p === 'top' ? 'common.summary.positionTop' : 'common.summary.positionBottom')}
                </button>
              ))}
            </div>
            <MiniSwitch
              checked={summaryPrefs.show}
              onChange={(show) => setSummary(tableKey, { show })}
              label={t('common.summary.show')}
            />
          </div>
        </div>
      )}

      {/* Gộp nhóm */}
      {groupable.length > 0 && (
        <div className="border-b border-border bg-muted/10 px-3 py-2 space-y-1.5">
          <div className="flex items-center gap-2 text-xs">
            <Layers size={12} className="shrink-0 text-muted-foreground" />
            <span className="font-medium text-muted-foreground">{t('common.group.title')}</span>
            <span className="ml-auto min-w-0 truncate text-right text-muted-foreground">
              {groupBy.length
                ? groupBy.map(nhanCot).join(` ${t('common.group.separator')} `)
                : t('common.group.none')}
            </span>
          </div>
          {groupDisabled && (
            <p className="text-[11px] leading-snug text-muted-foreground">
              {t('common.group.disabledServer')}
            </p>
          )}
          {!groupDisabled && groupBy.map((id, index) => (
            <div key={id} className="flex items-center gap-1.5">
              <span className="w-3 shrink-0 text-[10px] tabular-nums text-muted-foreground">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs text-foreground">
                {nhanCot(id)}
              </span>
              <button
                type="button"
                onClick={() => boCap(id)}
                aria-label={t('common.group.removeLevel')}
                title={t('common.group.removeLevel')}
                className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X size={12} />
              </button>
            </div>
          ))}
          {!groupDisabled && groupBy.length < MAX_GROUP_LEVELS && conLai.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Plus size={12} className="w-3 shrink-0 text-muted-foreground" />
              <select
                value=""
                aria-label={t('common.group.addLevel')}
                onChange={(e) => {
                  themCap(e.target.value);
                  e.target.value = '';
                }}
                className="min-w-0 flex-1 h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="">{t('common.group.addLevel')}</option>
                {conLai.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Lọc theo tên cột */}
      {searchable && (
        <div className="px-2 py-2 border-b border-border bg-muted/10">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('common.searchColumns')}
            aria-label={t('common.columnDisplay')}
            className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
      )}

      {/* Column List */}
      <div className="p-1.5 max-h-[320px] overflow-y-auto custom-scrollbar">
        {shown.map((col) => (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- kéo thả HTML5 chỉ dùng chuột; bật/tắt cột bằng bàn phím qua checkbox bên trong
          <div
            key={col.id}
            draggable
            onDragStart={(e) => handleDragStart(e, col.id)}
            onDragEnter={() => {
              if (dragId && dragId !== col.id) setDragOverId(col.id);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragEnd={handleDragEnd}
            className={cn(
              'flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-grab active:cursor-grabbing select-none transition-all group',
              dragOverId === col.id && 'bg-primary/10 border border-primary/20 border-dashed',
              dragId === col.id ? 'opacity-40' : 'hover:bg-muted/50'
            )}
          >
            {/* Drag handle */}
            <GripVertical
              size={12}
              className="text-muted-foreground/40 group-hover:text-muted-foreground shrink-0 transition-colors"
            />

            {/* Visibility checkbox */}
            <button
              type="button"
              role="checkbox"
              aria-checked={col.visible}
              aria-label={col.label}
              onClick={(e) => {
                e.stopPropagation();
                onToggleColumn(col.id);
              }}
              className={cn(
                'w-4 h-4 p-0 rounded border-2 flex items-center justify-center transition-all shrink-0 cursor-pointer',
                col.visible
                  ? 'bg-primary border-primary text-white'
                  : 'border-border bg-background group-hover:border-primary/50'
              )}
            >
              {col.visible && <Check size={10} className="stroke-[3px]" />}
            </button>

            {/* Label */}
            <span
              className={cn(
                'text-xs flex-1 truncate',
                col.visible ? 'text-foreground font-medium' : 'text-muted-foreground'
              )}
            >
              {col.label}
            </span>
          </div>
        ))}
        {shown.length === 0 && (
          <p className="px-2 py-3 text-center text-xs text-muted-foreground">
            {t('common.noResults')}
          </p>
        )}
      </div>
    </div>
  );
};

export default ColumnManager;
