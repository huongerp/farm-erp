import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';

import type { PanelRow } from '../../lib/table-core/group-rows';
import { cn } from '../../lib/utils';

const THUT_LE = 14;

export interface GroupTreePanelProps<T> {
  rows: PanelRow<T>[];
  totalCount: number;
  selectedPath: string | null;
  onSelectPath: (path: string | null) => void;
  expandedPaths: ReadonlySet<string>;
  onToggleExpand: (path: string) => void;
  className?: string;
}

function GroupTreePanel<T>({
  rows,
  totalCount,
  selectedPath,
  onSelectPath,
  expandedPaths,
  onToggleExpand,
  className,
}: GroupTreePanelProps<T>) {
  const { t } = useTranslation();
  return (
    <div className={cn('flex min-h-0 flex-col bg-card', className)}>
      <div className="shrink-0 border-b border-border bg-muted/30 px-3 py-2">
        <h3 className="text-xs font-medium text-muted-foreground">
          {t('common.group.panelTitle')}
        </h3>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-1.5">
        <button
          type="button"
          onClick={() => onSelectPath(null)}
          aria-current={selectedPath === null ? true : undefined}
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
            selectedPath === null
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-foreground hover:bg-muted/60'
          )}
        >
          <span className="min-w-0 flex-1 truncate">{t('common.group.all')}</span>
          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
            {totalCount}
          </span>
        </button>

        {rows.map(({ node, hasChildren }) => {
          const dangChon = node.path === selectedPath;
          const daMo = expandedPaths.has(node.path);
          return (
            <div
              key={node.path}
              className={cn(
                'flex items-center gap-0.5 rounded-md pr-2 transition-colors',
                dangChon ? 'bg-primary/10' : 'hover:bg-muted/60'
              )}
              style={{ paddingLeft: 4 + node.level * THUT_LE }}
            >
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => onToggleExpand(node.path)}
                  aria-expanded={daMo}
                  aria-label={t('common.group.toggleLevel')}
                  className="flex h-6 w-4 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ChevronRight
                    size={12}
                    className={cn('transition-transform', daMo && 'rotate-90')}
                  />
                </button>
              ) : (
                <span className="h-6 w-4 shrink-0" aria-hidden />
              )}

              <button
                type="button"
                onClick={() => onSelectPath(node.path)}
                aria-current={dangChon ? true : undefined}
                className={cn(
                  'min-w-0 flex-1 truncate py-1.5 text-left text-xs transition-colors',
                  dangChon ? 'font-medium text-primary' : 'text-foreground'
                )}
              >
                {node.label}
              </button>

              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {node.count}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { GroupTreePanel };
