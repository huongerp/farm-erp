import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Edit, Trash2 } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import type { DanhMucKeToan } from '../core/types';
import GenericTable from '../../../../components/shared/GenericTable';
import type { ColumnConfig } from '../../../../store/createGenericStore';

interface Props {
  data: DanhMucKeToan[];
  columns: ColumnConfig[];
  onResizeColumn?: (id: string, width: number) => void;
  selectedIds: Set<string>;
  onToggleSelection: (id: string) => void;
  onToggleAllSelection: (ids: string[]) => void;
  isLoading: boolean;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onEdit?: (item: DanhMucKeToan) => void;
  onDelete?: (id: string) => void;
  onView?: (item: DanhMucKeToan) => void;
}

const DanhMucKeToanList: React.FC<Props> = ({
  data,
  columns,
  onResizeColumn,
  selectedIds,
  onToggleSelection,
  onToggleAllSelection,
  isLoading,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onEdit,
  onDelete,
  onView,
}) => {
  const { t } = useTranslation();

  const visibleColumns = useMemo(
    () => columns.filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [columns]
  );

  const statusBadge = (item: DanhMucKeToan) =>
    item.trang_thai === 'Đang hoạt động' ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
        {t('danhMucKeToan.active')}
      </span>
    ) : (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
        {t('danhMucKeToan.inactive')}
      </span>
    );

  const renderCell = (colId: string, item: DanhMucKeToan) => {
    switch (colId) {
      case 'ma_dm':
        return item.ma_dm ? (
          <span className="font-mono text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded border border-border">
            {item.ma_dm}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        );
      case 'ten':
        return <span className="font-medium text-foreground">{item.ten}</span>;
      case 'phan_loai':
        return <span className="text-sm text-muted-foreground">{item.phan_loai || '—'}</span>;
      case 'so_hang_hoa':
        return <span className="text-sm tabular-nums text-muted-foreground">{item.so_hang_hoa ?? 0}</span>;
      case 'thu_tu':
        return <span className="text-sm text-muted-foreground">{item.thu_tu}</span>;
      case 'trang_thai':
        return statusBadge(item);
      case 'mo_ta':
        return <span className="text-xs text-muted-foreground line-clamp-2">{item.mo_ta || '—'}</span>;
      case 'actions':
        return (
          <div className="flex items-center justify-end gap-0.5">
            {onEdit && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(item); }} className="p-1.5 text-primary hover:bg-primary/10 rounded-md" title={t('common.edit')} aria-label={t('common.edit')}>
                <Edit size={14} />
              </button>
            )}
            {onDelete && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(item.id); }} className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md" title={t('common.delete')} aria-label={t('common.delete')}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        );
      default:
        return null;
    }
  };

  const renderMobileCard = (item: DanhMucKeToan, isSelected: boolean) => (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onView?.(item)}
      onKeyDown={(e) => e.key === 'Enter' && onView?.(item)}
      className={cn(
        'bg-card rounded-xl border p-3.5 shadow-sm transition-all active:scale-[0.98]',
        isSelected ? 'border-primary ring-2 ring-primary/10' : 'border-border'
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-mono text-xs font-medium text-muted-foreground">{item.ma_dm || '—'}</span>
        {statusBadge(item)}
      </div>
      <div className="font-medium text-foreground text-sm mb-1">{item.ten}</div>
      <div className="text-xs text-muted-foreground mb-2">
        {item.phan_loai || '—'} · {t('danhMucKeToan.store.soHangHoaCol')}: {item.so_hang_hoa ?? 0}
      </div>
      <div className="flex justify-end gap-1 pt-2 border-t border-border">
        {onEdit && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(item); }} className="p-2 text-primary hover:bg-primary/10 rounded-lg" aria-label={t('common.edit')}>
            <Edit size={14} />
          </button>
        )}
        {onDelete && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(item.id); }} className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg" aria-label={t('common.delete')}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <GenericTable<DanhMucKeToan>
      data={data}
      columns={visibleColumns}
      onResizeColumn={onResizeColumn}
      isLoading={isLoading}
      loadingText={t('danhMucKeToan.loading')}
      selectedIds={selectedIds}
      onToggleSelection={onToggleSelection}
      onToggleAll={onToggleAllSelection}
      page={page}
      pageSize={pageSize}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      renderCell={renderCell}
      renderMobileCard={renderMobileCard}
      keyExtractor={(item) => item.id}
      onRowClick={onView}
      emptyTitle={t('danhMucKeToan.empty')}
      emptyDescription={t('danhMucKeToan.emptyHint')}
    />
  );
};

export default DanhMucKeToanList;
