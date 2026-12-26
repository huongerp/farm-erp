import React from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck } from 'lucide-react';
import GenericTable from '../../../../components/shared/GenericTable';
import { cn, formatYmdToDisplay } from '../../../../lib/utils';
import type { LichBaoDuong } from '../core/lich-bao-duong';
import { useLichBaoDuongStore } from '../store/useLichBaoDuongStore';
import TinhTrangLichBadge, { chuKyLabel, soVN } from './TinhTrangLichBadge';

interface Props {
  data: LichBaoDuong[];
  total: number;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
  onView: (item: LichBaoDuong) => void;
  /** false = ẩn nút Ghi nhận (thiếu quyền / lịch đã ngừng). */
  coTheGhiNhan: (item: LichBaoDuong) => boolean;
  onGhiNhan: (item: LichBaoDuong) => void;
}

const LichBaoDuongList: React.FC<Props> = ({
  data,
  total,
  isLoading,
  isFetching,
  isError,
  onRetry,
  onView,
  coTheGhiNhan,
  onGhiNhan,
}) => {
  const { t } = useTranslation();
  const { columns, resizeColumn, selectedIds, toggleSelection, toggleAllSelection, pagination, setPage, setPageSize } =
    useLichBaoDuongStore();

  /** Hai dòng ngày / km — lịch chỉ theo một mốc thì một dòng. */
  const ngayVaKm = (ngay: string | null, km: number | null) => (
    <div className="text-sm tabular-nums whitespace-nowrap text-muted-foreground">
      {ngay && <div>{formatYmdToDisplay(ngay)}</div>}
      {km != null && <div>{t('baoTriSuaChua.lich.moiKm', { n: soVN(km) })}</div>}
      {!ngay && km == null && '—'}
    </div>
  );

  const phieuDangLam = (item: LichBaoDuong) =>
    item.ma_phieu_dang_lam ? (
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {t('baoTriSuaChua.lich.dangXuLy', { ma: item.ma_phieu_dang_lam })}
      </span>
    ) : null;

  const nutGhiNhan = (item: LichBaoDuong, className: string, nhan: string) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onGhiNhan(item);
      }}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 text-xs font-semibold text-primary hover:bg-primary/10 active:scale-95 transition-all',
        className
      )}
    >
      <ClipboardCheck size={15} className="shrink-0" />
      {nhan}
    </button>
  );

  const renderCell = (colId: string, item: LichBaoDuong) => {
    switch (colId) {
      case 'tai_san':
        return (
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{item.ten_tai_san ?? '—'}</div>
            <div className="text-xs text-muted-foreground truncate">
              {[item.ma_tai_san, item.ten_chi_nhanh].filter(Boolean).join(' · ')}
            </div>
          </div>
        );
      case 'noi_dung':
        return <span className="block truncate text-sm">{item.noi_dung}</span>;
      case 'chu_ky':
        return <span className="block truncate text-sm tabular-nums">{chuKyLabel(item, t)}</span>;
      case 'lan_gan_nhat':
        return ngayVaKm(item.lan_gan_nhat, item.chu_ky_km != null ? item.km_gan_nhat : null);
      case 'han':
        return ngayVaKm(item.han_ngay, item.han_km);
      case 'tinh_trang':
        return (
          <div className="flex flex-col items-start gap-0.5">
            <TinhTrangLichBadge lich={item} />
            {phieuDangLam(item)}
          </div>
        );
      case 'nguoi_nhac':
        return <span className="block truncate text-sm">{item.ten_nguoi_nhac ?? '—'}</span>;
      case 'actions':
        return coTheGhiNhan(item) ? (
          <div className="flex justify-end">{nutGhiNhan(item, 'h-8 px-2.5', t('baoTriSuaChua.lich.ghiNhanNgan'))}</div>
        ) : null;
      default:
        return null;
    }
  };

  const renderMobileCard = (item: LichBaoDuong, isSelected: boolean) => (
    <div
      className={cn(
        'bg-card rounded-xl border p-3.5 shadow-sm transition-all',
        isSelected ? 'border-primary ring-2 ring-primary/10' : 'border-border'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold truncate">{item.ten_tai_san ?? '—'}</h4>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {[item.ma_tai_san, item.ten_chi_nhanh].filter(Boolean).join(' · ')}
          </p>
        </div>
        <TinhTrangLichBadge lich={item} />
      </div>
      <p className="text-sm mt-1.5">{item.noi_dung}</p>
      <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
        {t('baoTriSuaChua.lich.col.han')}:{' '}
        {[
          item.han_ngay && formatYmdToDisplay(item.han_ngay),
          item.han_km != null && t('baoTriSuaChua.lich.moiKm', { n: soVN(item.han_km) }),
        ]
          .filter(Boolean)
          .join(' / ')}
        {item.ten_nguoi_nhac ? ` · ${item.ten_nguoi_nhac}` : ''}
      </p>
      {phieuDangLam(item)}
      {coTheGhiNhan(item) && (
        <div className="mt-2.5">{nutGhiNhan(item, 'h-9 w-full', t('baoTriSuaChua.lich.ghiNhan'))}</div>
      )}
    </div>
  );

  return (
    <GenericTable<LichBaoDuong>
      data={data}
      columns={columns}
      isLoading={isLoading}
      isFetching={isFetching}
      isError={isError}
      onRetry={onRetry}
      selectedIds={selectedIds}
      onToggleSelection={toggleSelection}
      onToggleAll={toggleAllSelection}
      page={pagination.page}
      pageSize={pagination.pageSize}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
      totalRecordsOverride={total}
      onResizeColumn={resizeColumn}
      renderCell={renderCell}
      renderMobileCard={renderMobileCard}
      onRowClick={onView}
      keyExtractor={(item) => item.id}
      actionsColumnWidth={116}
      loadingText={t('baoTriSuaChua.loading')}
      emptyTitle={t('baoTriSuaChua.lich.empty')}
      emptyDescription={t('baoTriSuaChua.lich.emptyHint')}
    />
  );
};

export default LichBaoDuongList;
