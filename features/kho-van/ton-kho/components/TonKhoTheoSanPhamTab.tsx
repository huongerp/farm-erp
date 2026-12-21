import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo, useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Package, Warehouse, History, AlertTriangle, FolderOpen } from 'lucide-react';
import { useAllTonKho, useDinhMucTonKho } from '../hooks/use-ton-kho';
import { useTonKhoTheoHangHoa, useLichSuNhapXuatByHangHoa } from '../hooks/use-ton-kho';
import { dinhMucKey } from '../../phieu-kho/services/ton-kho-service';
import type { TonKhoRecord } from '../../phieu-kho/services/ton-kho-service';
import { getKhoList } from '../../danh-sach-kho/services/kho-service';
import { useQuery } from '@tanstack/react-query';
import { useHangHoaRefQuery } from '../../../../lib/hooks/use-ref-queries';
import GenericDrawer, { DRAWER_WIDTH_DETAIL } from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import EmptyState from '../../../../components/shared/EmptyState';
import ListPageSkeleton from '../../../../components/shared/ListPageSkeleton';
import TablePaginationFooter from '../../../../components/shared/TablePaginationFooter';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import TonKhoToolbar from './TonKhoToolbar';
import TonKyMobileCard from './TonKyMobileCard';
import FilterChipMultiSelect from '../../../../components/shared/FilterChipMultiSelect';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import {
  useTonKhoByProductStore,
  mergeWarehouseColumns,
  isKhoColumnId,
  khoIdFromColumnId,
  DEFAULT_COLUMNS_BY_PRODUCT,
} from '../store/useTonKhoStore';
import type { TonKhoFilters } from '../store/useTonKhoStore';
import { useListWithFilter } from '../../../../lib/hooks';
import { getColumnCellStyle, getEffectiveColumnMinWidth } from '../../../../store/createGenericStore';
import type { ColumnConfig } from '../../../../store/createGenericStore';
import type { HangHoaRefLite } from '../../danh-sach-hang-hoa/services/hang-hoa-service';
import type { LichSuNhapXuatRow } from '../../phieu-kho/services/phieu-kho-service';
import { BTN_CLOSE } from '../../../../lib/button-labels';
import { cn, formatDateTime } from '../../../../lib/utils';
import { TonKhoLoaiBadge } from './TonKhoLoaiBadge';
import { computeTonSauByChiTiet } from '../utils/lich-su-ton-sau';
import { useKhoList } from '../../danh-sach-kho/hooks/use-kho';
import { createListSearchMatcher } from '../../../../lib/list-search-matcher';

/** Ô tìm kiếm quét MỌI cột của bảng, bỏ dấu tiếng Việt — xem lib/list-search-matcher.ts. */
const khopTimKiem = createListSearchMatcher({ columns: DEFAULT_COLUMNS_BY_PRODUCT });

/** Cột cố định bên trái khi cuộn ngang trên tab Theo sản phẩm. */
const STICKY_LEFT_COL_IDS = new Set(['ma_hang', 'ten_hang']);

function lichSuRowTouchesKho(row: LichSuNhapXuatRow, idKho: string): boolean {
  if (row.loai === 'chuyển') {
    return row.kho_id === idKho || (row.kho_den_id != null && row.kho_den_id === idKho);
  }
  return row.kho_id === idKho;
}

export type RowProduct = {
  id_hang_hoa: string;
  ma_hang: string;
  ten_hang: string;
  ten_danh_muc?: string;
  don_vi_tinh: string;
  tong_so_luong: number;
  ton_toi_thieu?: number | null;
  canh_bao: boolean;
  /** Số lượng tồn theo từng kho (id_kho → so_luong). */
  by_kho: Record<string, number>;
  /** Hàng không còn trong danh mục hàng hoá (phiếu cũ vẫn tham chiếu). */
  mo_coi: boolean;
};

function useProductRows(tonKhoListOverride?: TonKhoRecord[]) {
  const { t } = useTranslation();
  const { data: tonKhoListRaw = [], isLoading: tonLoading, isFetchingOverlay: tonFetching } = useAllTonKho();
  const tonKhoList = tonKhoListOverride !== undefined ? tonKhoListOverride : tonKhoListRaw;
  const { data: dinhMucMap, isLoading: loadingDinhMuc } = useDinhMucTonKho();
  const { data: hangHoaList = [], isLoading: loadingHangHoa } = useHangHoaRefQuery();
  const byProduct = useMemo(() => {
    const map = new Map<string, number>();
    tonKhoList.forEach((r) => {
      map.set(r.id_hang_hoa, (map.get(r.id_hang_hoa) ?? 0) + r.so_luong);
    });
    return map;
  }, [tonKhoList]);
  const hangHoaMap = useMemo(() => {
    const m: Record<string, HangHoaRefLite> = {};
    hangHoaList.forEach((h) => { m[h.id] = h; });
    return m;
  }, [hangHoaList]);
  const rows: RowProduct[] = useMemo(() => {
    const ids = new Set(byProduct.keys());
    const map = dinhMucMap ?? new Map<string, number>();
    return Array.from(ids)
      .map((id_hang_hoa) => {
        const h = hangHoaMap[id_hang_hoa];
        const tong_so_luong = byProduct.get(id_hang_hoa) ?? 0;
        const tonByKho = tonKhoList.filter((r) => r.id_hang_hoa === id_hang_hoa);
        const by_kho: Record<string, number> = {};
        let ton_toi_thieu: number | null = null;
        let canh_bao = false;
        tonByKho.forEach((r) => {
          by_kho[r.id_kho] = (by_kho[r.id_kho] ?? 0) + r.so_luong;
          const dm = map.get(dinhMucKey(r.id_kho, id_hang_hoa));
          if (dm != null) {
            if (ton_toi_thieu == null || dm < ton_toi_thieu) ton_toi_thieu = dm;
            if (r.so_luong < dm) canh_bao = true;
          }
        });
        return {
          id_hang_hoa,
          ma_hang: h?.ma_hang ?? `#${id_hang_hoa}`,
          ten_hang: h?.ten_hang ?? t('tonKho.hangDaXoa'),
          ten_danh_muc: h?.ten_danh_muc ?? undefined,
          don_vi_tinh: h?.don_vi_tinh ?? '—',
          tong_so_luong,
          ton_toi_thieu: ton_toi_thieu ?? undefined,
          canh_bao,
          by_kho,
          mo_coi: !h,
        };
      })
      .filter((r) => r.tong_so_luong !== 0)
      .sort((a, b) => b.tong_so_luong - a.tong_so_luong);
  }, [byProduct, hangHoaMap, tonKhoList, dinhMucMap, t]);
  return {
    rows,
    // Chờ cả danh mục hàng hoá — chưa có thì mọi dòng bị coi là hàng đã xoá.
    isLoading: tonLoading || loadingDinhMuc || loadingHangHoa,
    isFetchingOverlay: tonFetching && !loadingDinhMuc && !loadingHangHoa,
  };
}

/** Khung bảng con trong drawer: ≥ md là bảng cuộn, điện thoại là danh sách `mobile` (không cuộn ngang). */
function KhungBangCon({
  maxHeight,
  mobile,
  children,
}: {
  maxHeight: string;
  mobile: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="md:hidden space-y-1.5">{mobile}</div>
      <div className="hidden md:block rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto overflow-y-auto custom-scrollbar" style={{ maxHeight }}>
          <table className="w-full text-sm text-left border-collapse">{children}</table>
        </div>
      </div>
    </>
  );
}

function ProductDetailDrawer({
  row,
  onClose,
}: {
  row: RowProduct;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { id_hang_hoa, ma_hang, ten_hang, don_vi_tinh, tong_so_luong, ton_toi_thieu, canh_bao } = row;
  const { data: byKho = [], isLoading: loadingTonKho } = useTonKhoTheoHangHoa(id_hang_hoa);
  const { data: lichSu = [], isLoading: loadingLichSu } = useLichSuNhapXuatByHangHoa(id_hang_hoa);
  const [selectedKhoId, setSelectedKhoId] = useState<string | null>(null);
  // Đổi sản phẩm → bỏ chọn kho; chỉnh state ngay khi render thay vì effect.
  const [prevIdHangHoa, setPrevIdHangHoa] = useState(id_hang_hoa);
  if (prevIdHangHoa !== id_hang_hoa) {
    setPrevIdHangHoa(id_hang_hoa);
    setSelectedKhoId(null);
  }
  const lichSuFiltered = useMemo(() => {
    if (!selectedKhoId) return lichSu;
    return lichSu.filter((r) => lichSuRowTouchesKho(r, selectedKhoId));
  }, [lichSu, selectedKhoId]);
  const tonSauByChiTiet = useMemo(
    () =>
      computeTonSauByChiTiet(
        lichSu,
        selectedKhoId ? 'byProductAtKho' : 'byProductGlobal',
        selectedKhoId ?? undefined
      ),
    [lichSu, selectedKhoId]
  );
  const { data: khoList = [] } = useQuery({ queryKey: ['kho'], queryFn: getKhoList });
  const khoMap = useMemo(() => {
    const m: Record<string, string> = {};
    khoList.forEach((k) => { m[k.id] = k.ten_kho; });
    return m;
  }, [khoList]);
  const loading = loadingTonKho || loadingLichSu;

  return (
    <GenericDrawer
      title={t('tonKho.byProduct.detailTitle')}
      subtitle={`${ma_hang} - ${ten_hang}`}
      icon={<Package size={18} />}
      onClose={onClose}
      maxWidthClass={DRAWER_WIDTH_DETAIL}
      footer={
        <div className="flex justify-start w-full">
          <Button variant="outline" size="sm" onClick={onClose} className="border-border">
            {BTN_CLOSE()}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-border/80 bg-gradient-to-br from-muted/40 to-muted/20 p-2.5 sm:p-4 shadow-sm transition-shadow hover:shadow">
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex h-10 w-10 rounded-lg bg-primary/10 items-center justify-center shrink-0">
                <Package size={18} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-2xs sm:text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">
                  {t('tonKho.byProduct.detailMinStock')}
                </p>
                <p className="text-base sm:text-lg font-bold text-foreground tabular-nums mt-0.5 break-words">
                  {ton_toi_thieu != null ? ton_toi_thieu.toLocaleString('vi-VN') : '—'}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border/80 bg-gradient-to-br from-muted/40 to-muted/20 p-2.5 sm:p-4 shadow-sm transition-shadow hover:shadow">
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex h-10 w-10 rounded-lg bg-emerald-500/10 items-center justify-center shrink-0">
                <Warehouse size={18} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-2xs sm:text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">
                  {t('tonKho.byProduct.detailCurrentStock')}
                </p>
                <p className={cn('text-base sm:text-lg font-bold tabular-nums mt-0.5 break-words', tong_so_luong < 0 ? 'text-destructive' : 'text-foreground')}>
                  {tong_so_luong.toLocaleString('vi-VN')}
                  {don_vi_tinh && don_vi_tinh !== '—' ? (
                    <span className="ml-1 inline-block whitespace-nowrap text-xs font-medium text-muted-foreground">{don_vi_tinh}</span>
                  ) : null}
                </p>
              </div>
            </div>
          </div>
          <div className={cn(
            'rounded-xl border p-2.5 sm:p-4 shadow-sm transition-shadow hover:shadow',
            canh_bao
              ? 'border-amber-300/80 bg-gradient-to-br from-amber-50/80 to-amber-100/40 dark:from-amber-950/30 dark:to-amber-900/20'
              : 'border-border/80 bg-gradient-to-br from-muted/40 to-muted/20'
          )}>
            <div className="flex items-center gap-3">
              <div className={cn(
                'hidden sm:flex h-10 w-10 rounded-lg items-center justify-center shrink-0',
                canh_bao ? 'bg-amber-500/15' : 'bg-muted'
              )}>
                <AlertTriangle size={18} className={canh_bao ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-2xs sm:text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">
                  {t('tonKho.byProduct.detailAlert')}
                </p>
                <p className="mt-1">
                  {canh_bao ? (
                    <span className="inline-flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/30 text-xs font-semibold">
                      <AlertTriangle size={12} />
                      {t('tonKho.byProduct.filterBelowMin')}
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">—</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
        {ton_toi_thieu != null && ton_toi_thieu > 0 && (
          <div className="rounded-xl border border-border/80 bg-card/50 p-3">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              {t('tonKho.byProduct.detailMinStock')} / {t('tonKho.byProduct.detailCurrentStock')}
            </p>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  canh_bao ? 'bg-amber-500' : 'bg-emerald-500'
                )}
                style={{ width: `${Math.min(100, (tong_so_luong / ton_toi_thieu) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1.5 tabular-nums">
              {tong_so_luong.toLocaleString('vi-VN')} / {ton_toi_thieu.toLocaleString('vi-VN')}
              {canh_bao && (
                <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                  ({(Math.max(0, ton_toi_thieu - tong_so_luong)).toLocaleString('vi-VN')} {t('tonKho.byProduct.detailShort')})
                </span>
              )}
            </p>
          </div>
        )}
        <GenericSubTableSection
          title={t('tonKho.byProduct.sectionStockByLocation')}
          icon={<Warehouse size={14} className="text-primary" />}
          count={byKho.length}
          emptyTitle={t('tonKho.byProduct.empty')}
          loading={loading}
          loadingText={t('tonKho.loading')}
          contentMode="raw"
        >
          {byKho.length > 0 && (
            <KhungBangCon
              maxHeight="240px"
              mobile={byKho.map((r) => (
                <button
                  key={r.id_kho}
                  type="button"
                  onClick={() => setSelectedKhoId((prev) => (prev === r.id_kho ? null : r.id_kho))}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors',
                    selectedKhoId === r.id_kho ? 'border-primary/40 bg-primary/10' : 'border-border bg-card active:bg-muted/60'
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0 text-sm">
                    <Warehouse size={14} className="text-muted-foreground shrink-0" />
                    <span className="truncate">{khoMap[r.id_kho] ?? r.id_kho}</span>
                  </span>
                  <span className={cn('text-sm font-semibold tabular-nums shrink-0', r.so_luong < 0 && 'text-destructive')}>
                    {r.so_luong.toLocaleString('vi-VN')}
                    {don_vi_tinh && don_vi_tinh !== '—' ? (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">{don_vi_tinh}</span>
                    ) : null}
                  </span>
                </button>
              ))}
            >
              <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap w-10">#</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[180px]">{t('tonKho.byProduct.warehouse')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px] text-right">{t('tonKho.byProduct.quantity')}</th>
                </tr>
              </thead>
              <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
                {byKho.map((r, idx) => (
                  <tr
                    key={r.id_kho}
                    role="button"
                    tabIndex={0}
                    className={cn(
                      'transition-colors cursor-pointer',
                      selectedKhoId === r.id_kho
                        ? 'bg-primary/10 ring-1 ring-inset ring-primary/25'
                        : 'hover:bg-muted/60'
                    )}
                    onClick={() => setSelectedKhoId((prev) => (prev === r.id_kho ? null : r.id_kho))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedKhoId((prev) => (prev === r.id_kho ? null : r.id_kho));
                      }
                    }}
                  >
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-2.5 flex items-center gap-2">
                      <Warehouse size={14} className="text-muted-foreground shrink-0" />
                      {khoMap[r.id_kho] ?? r.id_kho}
                    </td>
                    <td className={cn('px-4 py-2.5 text-right font-medium tabular-nums', r.so_luong < 0 && 'text-destructive')}>{r.so_luong.toLocaleString('vi-VN')}</td>
                  </tr>
                ))}
              </tbody>
            </KhungBangCon>
          )}
        </GenericSubTableSection>

        <GenericSubTableSection
          title={t('tonKho.byProduct.sectionHistory')}
          icon={<History size={14} className="text-primary" />}
          count={lichSuFiltered.length}
          emptyTitle={lichSu.length === 0 ? t('tonKho.byProduct.emptyHistory') : t('tonKho.byProduct.historyFilteredEmpty')}
          loading={loading}
          loadingText={t('tonKho.loading')}
          contentMode="raw"
        >
          {lichSu.length > 0 && lichSuFiltered.length > 0 ? (
            <KhungBangCon
              maxHeight="280px"
              mobile={lichSuFiltered.map((histRow) => {
                const tonSau = tonSauByChiTiet.get(histRow.id_chi_tiet);
                return (
                  <div key={histRow.id_chi_tiet} className="px-3 py-2 rounded-lg border border-border bg-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <TonKhoLoaiBadge loai={histRow.loai} />
                        <span className="font-mono text-xs truncate">{histRow.so_phieu}</span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums shrink-0">
                        {histRow.so_luong.toLocaleString('vi-VN')}
                        {histRow.don_vi_tinh ? (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">{histRow.don_vi_tinh}</span>
                        ) : null}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1 text-xs text-muted-foreground">
                      <span className="truncate">
                        {formatDateTime(histRow.tg_tao ?? histRow.ngay) || '—'} · {histRow.ten_kho ?? '—'}
                        {histRow.ten_kho_den ? ` → ${histRow.ten_kho_den}` : ''}
                      </span>
                      <span className={cn('tabular-nums shrink-0', tonSau !== undefined && tonSau < 0 && 'text-destructive')}>
                        {t('tonKho.history.stockAfter')}: {tonSau !== undefined ? tonSau.toLocaleString('vi-VN') : '—'}
                      </span>
                    </div>
                    {histRow.ghi_chu ? (
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2 break-words">{histRow.ghi_chu}</p>
                    ) : null}
                  </div>
                );
              })}
            >
              <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[140px]">{t('tonKho.history.dateTime')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px]">{t('tonKho.history.voucherNo')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[80px]">{t('tonKho.history.type')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[120px]">{t('tonKho.history.warehouseFrom')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[120px]">{t('tonKho.history.warehouseTo')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[72px] text-right">{t('tonKho.history.quantity')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[80px] text-right">{t('tonKho.history.stockAfter')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[56px]">{t('tonKho.history.unit')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs text-left min-w-[min(420px,38vw)] w-[38%]">{t('tonKho.history.note')}</th>
                </tr>
              </thead>
              <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
                {lichSuFiltered.map((histRow) => {
                  const tonSau = tonSauByChiTiet.get(histRow.id_chi_tiet);
                  return (
                  <tr key={histRow.id_chi_tiet} className="hover:bg-muted/60 transition-colors">
                    <td className="px-4 py-2.5 text-sm tabular-nums">
                      {formatDateTime(histRow.tg_tao ?? histRow.ngay) || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{histRow.so_phieu}</td>
                    <td className="px-4 py-2.5">
                      <TonKhoLoaiBadge loai={histRow.loai} />
                    </td>
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">{histRow.ten_kho ?? '—'}</td>
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">{histRow.ten_kho_den ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums">{histRow.so_luong.toLocaleString('vi-VN')}</td>
                    <td className={cn('px-4 py-2.5 text-right font-medium tabular-nums', tonSau !== undefined && tonSau < 0 ? 'text-destructive' : 'text-muted-foreground')}>
                      {tonSau !== undefined ? tonSau.toLocaleString('vi-VN') : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{histRow.don_vi_tinh ?? '—'}</td>
                    <td className="px-4 py-2.5 text-sm text-muted-foreground align-top min-w-[min(420px,38vw)] w-[38%] max-w-[min(560px,42vw)] whitespace-normal break-words">
                      {histRow.ghi_chu ?? '—'}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </KhungBangCon>
          ) : null}
        </GenericSubTableSection>
      </div>
    </GenericDrawer>
  );
}

const TonKhoTheoSanPhamTab: React.FC = () => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useTonKhoByProductStore, 'table-ton-kho-theo-san-pham');
  const [detailProduct, setDetailProduct] = useState<RowProduct | null>(null);
  const searchTerm = useTonKhoByProductStore((s) => s.searchTerm);
  const commitSearchTerm = useTonKhoByProductStore((s) => s.commitSearchTerm);
  const filters = useTonKhoByProductStore((s) => s.filters);
  const setFilter = useTonKhoByProductStore((s) => s.setFilter);
  const columns = useTonKhoByProductStore((s) => s.columns);
  const toggleColumn = useTonKhoByProductStore((s) => s.toggleColumn);
  const reorderColumns = useTonKhoByProductStore((s) => s.reorderColumns);
  const resetColumns = useTonKhoByProductStore((s) => s.resetColumns);
  const resetColumnWidths = useTonKhoByProductStore((s) => s.resetColumnWidths);
  const setColumns = useTonKhoByProductStore((s) => s.setColumns);
  const pagination = useTonKhoByProductStore((s) => s.pagination);
  const setPage = useTonKhoByProductStore((s) => s.setPage);
  const setPageSize = useTonKhoByProductStore((s) => s.setPageSize);
  const resetState = useTonKhoByProductStore((s) => s.resetState);

  const { inputValue: searchInput, setInputValue: setSearchInput } = useSearchInputCommit({
    committedTerm: searchTerm,
    commit: commitSearchTerm,
  });

  const { rows, isLoading, isFetchingOverlay } = useProductRows();
  const { data: khoList = [] } = useKhoList();

  useEffect(() => {
    const next = mergeWarehouseColumns(columns, khoList);
    if (next !== columns) {
      setColumns(() => next);
    }
  }, [khoList, columns, setColumns]);

  const filterFn = useCallback((item: RowProduct, term: string, f: TonKhoFilters) => {
    if (!khopTimKiem(item, term)) return false;
    if (f.belowMinStock?.includes('Yes') && !item.canh_bao) return false;
    if ((f.categoryIds?.length ?? 0) > 0) {
      const cat = item.ten_danh_muc ?? '';
      if (!f.categoryIds!.includes(cat)) return false;
    }
    return true;
  }, []);

  const filteredList = useListWithFilter(rows, searchTerm, filters, filterFn);

  const belowMinCount = useMemo(() => rows.filter((r) => r.canh_bao).length, [rows]);
  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      const c = r.ten_danh_muc?.trim();
      if (c) set.add(c);
    });
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b))
      .map((label) => ({
        label,
        value: label,
        count: rows.filter((r) => (r.ten_danh_muc ?? '') === label).length,
      }));
  }, [rows]);
  const activeFilterCount =
    (searchInput.trim() ? 1 : 0) +
    (filters.belowMinStock?.length ?? 0) +
    (filters.categoryIds?.length ?? 0);
  const handleClearAllFilters = useCallback(() => {
    commitSearchTerm('');
    setFilter('belowMinStock', []);
    setFilter('categoryIds', []);
  }, [setFilter, commitSearchTerm]);
  const belowMinOptions = useMemo(
    () => [{ label: t('tonKho.byProduct.filterBelowMin'), value: 'Yes', count: belowMinCount }],
    [t, belowMinCount]
  );
  const renderFilters = (
    <div className="flex flex-wrap items-center gap-2">
      <FilterChipMultiSelect
        options={belowMinOptions}
        value={filters.belowMinStock ?? []}
        onChange={(val) => setFilter('belowMinStock', val)}
        placeholder={t('tonKho.byProduct.filterBelowMin')}
        className="w-full sm:w-[150px]"
      />
      <FilterChipMultiSelect
        options={categoryOptions}
        value={filters.categoryIds ?? []}
        onChange={(val) => setFilter('categoryIds', val)}
        placeholder={t('tonKho.byProduct.category')}
        className="w-full sm:w-[160px]"
      />
    </div>
  );
  const filterGroups = useMemo(
    () => [
      {
        key: 'belowMinStock',
        label: t('tonKho.byProduct.alert'),
        icon: AlertTriangle,
        options: belowMinOptions,
        value: filters.belowMinStock ?? [],
        onChange: (val: string[]) => setFilter('belowMinStock', val),
      },
      {
        key: 'categoryIds',
        label: t('tonKho.byProduct.category'),
        icon: FolderOpen,
        options: categoryOptions,
        value: filters.categoryIds ?? [],
        onChange: (val: string[]) => setFilter('categoryIds', val),
      },
    ],
    [t, belowMinOptions, categoryOptions, filters.belowMinStock, filters.categoryIds, setFilter]
  );

  useEffect(() => resetState, [resetState]);
  useEffect(() => setPage(1), [filteredList.length, setPage]);
  const maxPage = Math.max(1, Math.ceil(filteredList.length / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, pagination.pageSize, maxPage, setPage]);

  const visibleColumns = useMemo(
    () => columns.filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [columns]
  );

  /** left offset tích lũy cho cột sticky (mã hàng, tên hàng). */
  const stickyLeftById = useMemo(() => {
    const map = new Map<string, number>();
    let acc = 0;
    for (const col of visibleColumns) {
      if (!STICKY_LEFT_COL_IDS.has(col.id)) continue;
      map.set(col.id, acc);
      acc += col.width ?? getEffectiveColumnMinWidth(col, 120);
    }
    return map;
  }, [visibleColumns]);

  const lastStickyColId = useMemo(() => {
    let last: string | null = null;
    for (const col of visibleColumns) {
      if (STICKY_LEFT_COL_IDS.has(col.id)) last = col.id;
    }
    return last;
  }, [visibleColumns]);

  const tableMinWidth = useMemo(
    () =>
      visibleColumns.reduce(
        (sum, c) => sum + (c.width ?? getEffectiveColumnMinWidth(c, 120)),
        0
      ),
    [visibleColumns]
  );

  const paginatedData = useMemo(() => {
    const start = (pagination.page - 1) * pagination.pageSize;
    return filteredList.slice(start, start + pagination.pageSize);
  }, [filteredList, pagination.page, pagination.pageSize]);

  const renderCell = (item: RowProduct, col: ColumnConfig) => {
    const stickyLeft = stickyLeftById.get(col.id);
    const isSticky = stickyLeft !== undefined;
    const stickyClass = isSticky
      ? cn(
          'sticky z-[1] bg-card group-hover:bg-muted/50',
          col.id === lastStickyColId && 'border-r border-border'
        )
      : undefined;
    const baseStyle = {
      ...getColumnCellStyle(col),
      ...(isSticky ? { left: stickyLeft } : null),
    };

    if (isKhoColumnId(col.id)) {
      const qty = item.by_kho[khoIdFromColumnId(col.id)] ?? 0;
      return (
        <td key={col.id} className="px-4 py-3 text-right" style={baseStyle}>
          <span className={cn('font-medium tabular-nums text-sm', qty < 0 && 'text-destructive')}>
            {qty !== 0 ? qty.toLocaleString('vi-VN') : '—'}
          </span>
        </td>
      );
    }
    switch (col.id) {
      case 'ma_hang':
        return (
          <td key={col.id} className={cn('px-4 py-3', stickyClass)} style={baseStyle}>
            <span className="font-mono text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded border border-border">
              {item.ma_hang}
            </span>
          </td>
        );
      case 'ten_hang':
        return (
          <td key={col.id} className={cn('px-4 py-3', stickyClass)} style={baseStyle}>
            <span className={cn('font-medium', item.mo_coi ? 'text-muted-foreground italic' : 'text-foreground')}>
              {item.ten_hang}
            </span>
          </td>
        );
      case 'tong_so_luong':
        return (
          <td key={col.id} className="px-4 py-3 text-right" style={baseStyle}>
            <span className={cn('font-medium tabular-nums text-sm', item.tong_so_luong < 0 && 'text-destructive')}>{item.tong_so_luong.toLocaleString('vi-VN')}</span>
          </td>
        );
      case 'ten_danh_muc':
        return (
          <td key={col.id} className="px-4 py-3 text-muted-foreground" style={baseStyle}>
            {item.ten_danh_muc ?? '—'}
          </td>
        );
      case 'ton_toi_thieu':
        return (
          <td key={col.id} className="px-4 py-3 text-right tabular-nums text-sm" style={baseStyle}>
            {item.ton_toi_thieu != null ? item.ton_toi_thieu.toLocaleString('vi-VN') : '—'}
          </td>
        );
      case 'canh_bao':
        return (
          <td key={col.id} className="px-4 py-3" style={baseStyle}>
            {item.canh_bao ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-medium">
                {t('tonKho.byProduct.filterBelowMin')}
              </span>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </td>
        );
      case 'don_vi_tinh':
        return (
          <td key={col.id} className="px-4 py-3 text-muted-foreground" style={baseStyle}>
            {item.don_vi_tinh}
          </td>
        );
      default:
        return <td key={col.id} className="px-4 py-3" style={baseStyle} />;
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 flex flex-col mt-1.5 md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden relative z-0">
        <TonKhoToolbar
        {...savedViewProps}
          searchTerm={searchInput}
          onSearchChange={setSearchInput}
          columns={columns}
          onToggleColumn={toggleColumn}
          onReorderColumns={reorderColumns}
          onResetColumns={resetColumns}
          onResetColumnWidths={resetColumnWidths}
          filters={renderFilters}
          activeFilterCount={activeFilterCount}
          onClearAllFilters={handleClearAllFilters}
          filterGroups={filterGroups}
        />

        <div className="flex-1 min-h-0 flex flex-col md:bg-card overflow-hidden relative">
          {isFetchingOverlay && !isLoading ? (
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
          {isLoading ? (
            <ListPageSkeleton
              loadingText={t('tonKho.loading')}
              tableColumns={visibleColumns.length}
              tableRowCount={8}
              tableColumnWithSubline={0}
              cardCount={6}
            />
          ) : filteredList.length === 0 ? (
            <div className="flex-1 min-h-0 flex items-center justify-center p-4">
              <EmptyState
                icon={<Package size={40} className="text-muted-foreground opacity-20" />}
                title={t('tonKho.byProduct.empty')}
                description={t('tonKho.emptyHint')}
              />
            </div>
          ) : (
            <>
              <div className="md:hidden flex-1 min-h-0 overflow-y-auto px-1.5 py-2 space-y-2">
                {paginatedData.map((item) => (
                  <TonKyMobileCard
                    key={item.id_hang_hoa}
                    tenHang={item.ten_hang}
                    maHang={item.ma_hang}
                    donVi={item.don_vi_tinh}
                    danhMuc={item.ten_danh_muc}
                    moCoi={item.mo_coi}
                    soChinh={item.tong_so_luong}
                    nhanSoChinh={t('tonKho.mobile.tonHienTai')}
                    soChinhCanhBao={item.canh_bao}
                    canhBao={
                      item.canh_bao
                        ? item.ton_toi_thieu != null
                          ? t('tonKho.mobile.duoiDinhMuc', { dinhMuc: item.ton_toi_thieu.toLocaleString('vi-VN') })
                          : t('tonKho.byProduct.filterBelowMin')
                        : undefined
                    }
                    theoKho={khoList
                      .map((k) => ({ id: k.id, ten: k.ten_kho, so: item.by_kho[k.id] ?? 0 }))
                      .filter((k) => k.so !== 0)
                      .sort((a, b) => b.so - a.so)
                      .map((k) => ({ ...k, canhBao: k.so < 0 }))}
                    onClick={() => setDetailProduct(item)}
                  />
                ))}
              </div>
              <div className="hidden md:block flex-1 min-h-0 overflow-auto custom-scrollbar">
                <table
                  className="w-full text-sm text-left border-separate border-spacing-0"
                  style={{ minWidth: tableMinWidth }}
                >
                  <thead className="sticky top-0 z-10 bg-muted">
                    <tr>
                      {visibleColumns.map((col) => {
                        const isNumeric =
                          col.id === 'tong_so_luong' ||
                          col.id === 'ton_toi_thieu' ||
                          isKhoColumnId(col.id);
                        const stickyLeft = stickyLeftById.get(col.id);
                        const isSticky = stickyLeft !== undefined;
                        return (
                          <th
                            key={col.id}
                            className={cn(
                              'px-4 py-3 font-semibold text-muted-foreground text-xs whitespace-nowrap border-b border-border bg-muted',
                              isNumeric && 'text-right',
                              isSticky && 'sticky z-[11]',
                              isSticky && col.id === lastStickyColId && 'border-r border-border'
                            )}
                            style={{
                              ...getColumnCellStyle(col),
                              ...(isSticky ? { left: stickyLeft } : null),
                            }}
                          >
                            {col.label}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
                    {paginatedData.map((item) => (
                      <tr
                        key={item.id_hang_hoa}
                        className={cn('group hover:bg-muted/50 transition-colors cursor-pointer')}
                        onClick={() => setDetailProduct(item)}
                        onKeyDown={(e) => e.key === 'Enter' && setDetailProduct(item)}
                        role="button"
                        tabIndex={0}
                      >
                        {visibleColumns.map((col) => renderCell(item, col))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="shrink-0 border-t border-border bg-muted/30">
                <TablePaginationFooter
                  totalRecords={filteredList.length}
                  page={pagination.page}
                  pageSize={pagination.pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  selectedCount={0}
                  recordsLabel={t('tonKho.records')}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {detailProduct && (
        <ProductDetailDrawer row={detailProduct} onClose={() => setDetailProduct(null)} />
      )}
    </div>
  );
};

export default TonKhoTheoSanPhamTab;
