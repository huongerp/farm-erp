import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3 } from 'lucide-react';
import { useNXTByPeriod } from '../hooks/use-bao-cao-nxt';
import type { NXTByProductRow, NXTByWarehouseRow, NXTReportFilters } from '../core/types';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import NXTSummaryCards from './NXTSummaryCards';
import { ReportTable, type ReportColumn } from '../../../../components/shared/ReportTable';

/** Class chung của hai bảng tổng hợp (giữ đúng giao diện desktop cũ). */
const NXT_TABLE_PROPS = {
  className: 'w-full text-sm',
  cellPadding: 'px-4 py-3',
  headerRowClassName: 'bg-muted/50',
  tbodyClassName: 'divide-y-0',
  rowClassName: () => 'border-b border-border/60 hover:bg-muted/40 transition-colors',
} as const;
const TH = 'font-semibold text-foreground/90 whitespace-nowrap';
const fmt = (n: number) => n.toLocaleString('vi-VN');


interface TongHopNXTKyTabProps {
  filters: NXTReportFilters | null;
  onClearFilters?: () => void;
}

const TongHopNXTKyTab: React.FC<TongHopNXTKyTabProps> = ({ filters, onClearFilters }) => {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useNXTByPeriod(filters);

  const summary = useMemo(() => {
    const byProduct = data?.byProduct ?? [];
    return {
      tonDauKy: byProduct.reduce((s, r) => s + r.ton_dau_ky, 0),
      tongNhap: byProduct.reduce((s, r) => s + r.tong_nhap, 0),
      tongXuat: byProduct.reduce((s, r) => s + r.tong_xuat, 0),
      tonCuoiKy: byProduct.reduce((s, r) => s + r.ton_cuoi_ky, 0),
    };
  }, [data?.byProduct]);

  if (isError) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <p className="text-sm text-destructive">{t('common.error') || 'Có lỗi khi tải dữ liệu.'}</p>
      </div>
    );
  }

  if (isLoading || !filters?.dateFrom || !filters?.dateTo) {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <div className="shrink-0 py-6 px-4">
          <LoadingSpinnerWithText
            text={!filters?.dateFrom || !filters?.dateTo ? t('baoCaonhapXuatTon.selectPeriod') : t('baoCaonhapXuatTon.loading')}
            centered
          />
        </div>
      </div>
    );
  }

  const byWarehouse = data?.byWarehouse ?? [];
  const byProduct = data?.byProduct ?? [];
  const hasData = byWarehouse.length > 0 || byProduct.length > 0;

  // Bốn cột số dùng chung cho hai bảng (kho / hàng hoá).
  const soCols = <R extends NXTByWarehouseRow | NXTByProductRow>(h: [string, string, string, string]): ReportColumn<R>[] => [
    { id: 'dau', header: h[0], align: 'right', headerClassName: TH, className: 'tabular-nums', cell: (r) => fmt(r.ton_dau_ky) },
    { id: 'nhap', header: h[1], align: 'right', headerClassName: TH, className: 'tabular-nums text-emerald-600 dark:text-emerald-400', cell: (r) => fmt(r.tong_nhap) },
    { id: 'xuat', header: h[2], align: 'right', headerClassName: TH, className: 'tabular-nums text-amber-600 dark:text-amber-400', cell: (r) => fmt(r.tong_xuat) },
    { id: 'cuoi', header: h[3], align: 'right', headerClassName: TH, className: 'tabular-nums font-semibold', cell: (r) => fmt(r.ton_cuoi_ky) },
  ];
  const warehouseColumns: ReportColumn<NXTByWarehouseRow>[] = [
    { id: 'ma', header: t('baoCaonhapXuatTon.byWarehouse.maKho'), headerClassName: TH, className: 'font-mono text-xs text-muted-foreground', cell: (r) => r.ma_kho, hideInCard: true },
    { id: 'ten', header: t('baoCaonhapXuatTon.byWarehouse.tenKho'), headerClassName: TH, className: 'font-medium', cell: (r) => r.ten_kho, hideInCard: true },
    ...soCols<NXTByWarehouseRow>([
      t('baoCaonhapXuatTon.byWarehouse.tonDauKy'),
      t('baoCaonhapXuatTon.byWarehouse.tongNhap'),
      t('baoCaonhapXuatTon.byWarehouse.tongXuat'),
      t('baoCaonhapXuatTon.byWarehouse.tonCuoiKy'),
    ]),
  ];
  const productColumns: ReportColumn<NXTByProductRow>[] = [
    { id: 'ma', header: t('baoCaonhapXuatTon.byProduct.maHang'), headerClassName: TH, className: 'font-mono text-xs text-muted-foreground', cell: (r) => r.ma_hang, hideInCard: true },
    { id: 'ten', header: t('baoCaonhapXuatTon.byProduct.tenHang'), headerClassName: TH, className: 'font-medium', cell: (r) => r.ten_hang, hideInCard: true },
    { id: 'dm', header: t('baoCaonhapXuatTon.byProduct.danhMuc'), headerClassName: TH, className: 'text-muted-foreground', cell: (r) => r.ten_danh_muc ?? '—' },
    { id: 'dvt', header: t('baoCaonhapXuatTon.byProduct.donViTinh'), align: 'center', headerClassName: TH, className: 'text-muted-foreground', cell: (r) => r.don_vi_tinh },
    ...soCols<NXTByProductRow>([
      t('baoCaonhapXuatTon.byProduct.tonDauKy'),
      t('baoCaonhapXuatTon.byProduct.tongNhap'),
      t('baoCaonhapXuatTon.byProduct.tongXuat'),
      t('baoCaonhapXuatTon.byProduct.tonCuoiKy'),
    ]),
  ];

  if (!hasData) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <EmptyState
          title={t('baoCaonhapXuatTon.empty')}
          description={t('baoCaonhapXuatTon.emptyHint')}
          icon={<BarChart3 size={48} className="text-muted-foreground/30" />}
          action={
            onClearFilters ? (
              <button
                type="button"
                onClick={onClearFilters}
                className="text-sm font-medium text-primary hover:underline"
              >
                {t('common.clearFilters', { count: 1 })}
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
      <div className="p-3 sm:p-4 space-y-4 print:overflow-visible">
        {byWarehouse.length > 0 && (
          <>
            <NXTSummaryCards summary={summary} />
            <section className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
              <h3 className="px-4 py-3 text-sm font-semibold text-foreground border-b border-border bg-muted/30">
                {t('baoCaonhapXuatTon.byWarehouse.tenKho')} – {t('baoCaonhapXuatTon.tabs.tongHop')}
              </h3>
              <ReportTable
                columns={warehouseColumns}
                rows={byWarehouse}
                getRowKey={(row) => row.id_kho}
                mobileMode="cards"
                cardTitle={(row) => row.ten_kho}
                cardSubtitle={(row) => row.ma_kho}
                {...NXT_TABLE_PROPS}
              />
            </section>
          </>
        )}

        {byProduct.length > 0 && (
          <section className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
            <h3 className="px-4 py-3 text-sm font-semibold text-foreground border-b border-border bg-muted/30">
              {t('baoCaonhapXuatTon.byProduct.tenHang')} – {t('baoCaonhapXuatTon.tabs.tongHop')}
            </h3>
            <ReportTable
              columns={productColumns}
              rows={byProduct}
              getRowKey={(row) => row.id_hang_hoa}
              mobileMode="cards"
              cardTitle={(row) => row.ten_hang}
              cardSubtitle={(row) => row.ma_hang}
              {...NXT_TABLE_PROPS}
              scrollClassName="max-h-[420px] overflow-y-auto"
              theadClassName="sticky top-0 z-[1] bg-muted/95 backdrop-blur"
              headerRowClassName="bg-transparent border-b-0"
            />
          </section>
        )}
      </div>
    </div>
  );
};

export default TongHopNXTKyTab;
