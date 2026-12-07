import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Edit, Trash2 } from 'lucide-react';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import GenericTable from '../../../../components/shared/GenericTable';
import type { ColumnConfig } from '../../../../store/createGenericStore';
import type { VuViecPakh } from '../core/types';
import TrangThaiBadge from './TrangThaiBadge';

interface Props {
  data: VuViecPakh[];
  columns: ColumnConfig[];
  onResizeColumn?: (id: string, width: number) => void;
  selectedIds: Set<string>;
  onToggleSelection: (id: string) => void;
  onToggleAllSelection: (ids: string[]) => void;
  isLoading: boolean;
  isFetching?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onView: (item: VuViecPakh) => void;
  canEditItem?: (item: VuViecPakh) => boolean;
  canDeleteItem?: (item: VuViecPakh) => boolean;
  onEdit?: (item: VuViecPakh) => void;
  onDelete?: (item: VuViecPakh) => void;
  serverTotalCount: number;
}

const Muted: React.FC<{ children: React.ReactNode; title?: string }> = ({ children, title }) => (
  <span className="text-sm text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis block max-w-full" title={title}>
    {children}
  </span>
);

const VuViecList: React.FC<Props> = ({
  data,
  columns,
  onResizeColumn,
  selectedIds,
  onToggleSelection,
  onToggleAllSelection,
  isLoading,
  isFetching,
  isError,
  onRetry,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onView,
  canEditItem,
  canDeleteItem,
  onEdit,
  onDelete,
  serverTotalCount,
}) => {
  const { t } = useTranslation();
  const visibleColumns = useMemo(() => columns.filter((c) => c.visible).sort((a, b) => a.order - b.order), [columns]);

  const tyLe = (v: number | null) => (v == null ? '—' : `${formatNumberVN(v * 100, { maxFractionDigits: 2 })}%`);
  const tuanText = (it: VuViecPakh) => (it.tuan != null ? `T${it.tuan}${it.nam_tuan ? `/${it.nam_tuan}` : ''}` : '—');

  const renderCell = (colId: string, it: VuViecPakh): React.ReactNode => {
    switch (colId) {
      case 'ma_vu_viec':
        return (
          <span className="font-mono text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded border border-border">
            {it.ma_vu_viec}
          </span>
        );
      case 'ngay_nhan':
        return <Muted>{formatYmdToDisplay(it.ngay_nhan)}</Muted>;
      case 'so_cont':
        return <span className="font-mono text-sm text-foreground whitespace-nowrap">{it.so_cont}</span>;
      case 'khach_hang':
        return <Muted title={it.khach_hang ?? ''}>{it.khach_hang ?? '—'}</Muted>;
      case 'tuan':
        return <Muted>{tuanText(it)}</Muted>;
      case 'farm_dong':
        return <Muted title={it.farm_dong ?? ''}>{it.farm_dong ?? '—'}</Muted>;
      case 'don_vi_chiu_tn':
        return <Muted title={it.don_vi_chiu_tn ?? ''}>{it.don_vi_chiu_tn ?? '—'}</Muted>;
      case 'loai_loi':
        return <Muted title={it.loai_loi ?? ''}>{it.loai_loi ?? '—'}</Muted>;
      case 'tong_thung_loi':
        return <span className="text-sm tabular-nums text-foreground">{formatNumberVN(it.tong_thung_loi, { maxFractionDigits: 0 })}</span>;
      case 'ty_le_loi':
        return <span className="text-sm tabular-nums text-foreground">{tyLe(it.ty_le_loi)}</span>;
      case 'tong_boi_thuong_usd':
        return <span className="text-sm tabular-nums text-foreground">{formatNumberVN(it.tong_boi_thuong_usd, { maxFractionDigits: 2 })}</span>;
      case 'trang_thai':
        return <TrangThaiBadge value={it.trang_thai} />;
      case 'actions': {
        const coSua = !!onEdit && (!canEditItem || canEditItem(it));
        const coXoa = !!onDelete && (!canDeleteItem || canDeleteItem(it));
        return (
          <div className="flex items-center justify-end gap-0.5">
            {coSua && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onEdit?.(it); }} className="p-1.5 text-primary hover:bg-primary/10 rounded-md" title={t('common.edit')} aria-label={t('common.edit')}>
                <Edit size={14} />
              </button>
            )}
            {coXoa && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onDelete?.(it); }} className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md" title={t('common.delete')} aria-label={t('common.delete')}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        );
      }
      default:
        return null;
    }
  };

  const renderMobileActions = (it: VuViecPakh) => {
    const coSua = !!onEdit && (!canEditItem || canEditItem(it));
    const coXoa = !!onDelete && (!canDeleteItem || canDeleteItem(it));
    if (!coSua && !coXoa) return null;
    return (
      <div className="flex justify-end gap-3 mt-2.5 pt-2.5 border-t border-border">
        {coSua && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEdit?.(it); }}
            className="h-10 w-10 flex items-center justify-center text-primary bg-primary/5 hover:bg-primary/10 rounded-lg transition-all active:scale-90"
            aria-label={t('common.edit')}
          >
            <Edit size={16} />
          </button>
        )}
        {coXoa && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDelete?.(it); }}
            className="h-10 w-10 flex items-center justify-center text-rose-500 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 rounded-lg transition-all active:scale-90"
            aria-label={t('common.delete')}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    );
  };

  const renderMobileCard = (it: VuViecPakh, isSelected: boolean) => (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onView(it)}
      onKeyDown={(e) => e.key === 'Enter' && onView(it)}
      className={cn('bg-card rounded-xl border p-3.5 shadow-sm transition-all', isSelected ? 'border-primary ring-2 ring-primary/10' : 'border-border')}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-foreground text-sm font-mono truncate">{it.so_cont}</h4>
          <p className="text-xs text-muted-foreground truncate mt-0.5 tabular-nums">
            {it.ma_vu_viec} · {formatYmdToDisplay(it.ngay_nhan)}
          </p>
        </div>
        <TrangThaiBadge value={it.trang_thai} className="shrink-0" />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
        {it.khach_hang && (
          <div className="min-w-0 col-span-2">
            <div className="text-xs text-muted-foreground">{t('phanAnhKhachHang.col.khachHang')}</div>
            <div className="font-medium truncate">{it.khach_hang}</div>
          </div>
        )}
        <div>
          <div className="text-xs text-muted-foreground">{t('phanAnhKhachHang.col.tongThungLoi')}</div>
          <div className="font-semibold tabular-nums">
            {formatNumberVN(it.tong_thung_loi, { maxFractionDigits: 0 })} ({tyLe(it.ty_le_loi)})
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">{t('phanAnhKhachHang.col.tongBoiThuong')}</div>
          <div className="font-semibold tabular-nums">{formatNumberVN(it.tong_boi_thuong_usd, { maxFractionDigits: 2 })}</div>
        </div>
        {it.don_vi_chiu_tn && (
          <div className="min-w-0 col-span-2">
            <div className="text-xs text-muted-foreground">{t('phanAnhKhachHang.col.donViChiuTn')}</div>
            <div className="truncate">{it.don_vi_chiu_tn}</div>
          </div>
        )}
      </div>
      {renderMobileActions(it)}
    </div>
  );

  return (
    <GenericTable<VuViecPakh>
      data={data}
      columns={visibleColumns}
      onResizeColumn={onResizeColumn}
      isLoading={isLoading}
      isFetching={isFetching}
      isError={isError}
      onRetry={onRetry}
      loadingText={t('phanAnhKhachHang.loading')}
      selectedIds={selectedIds}
      onToggleSelection={onToggleSelection}
      onToggleAll={onToggleAllSelection}
      page={page}
      pageSize={pageSize}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      totalRecordsOverride={serverTotalCount}
      renderCell={renderCell}
      renderMobileCard={renderMobileCard}
      keyExtractor={(it) => it.id}
      onRowClick={onView}
      emptyTitle={t('phanAnhKhachHang.empty')}
      emptyDescription={t('phanAnhKhachHang.emptyHint')}
    />
  );
};

export default VuViecList;
