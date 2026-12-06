import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Package } from 'lucide-react';
import type { TonKhoStats } from './useTonKhoStats';
import { formatNumberVN } from '../../../../../lib/utils';
import { ReportTable } from '../../../../../components/shared/ReportTable';

type TonKhoRow = { name: string; value: number };

interface Props {
  byWarehouse: TonKhoStats['byWarehouse'];
  topProducts: TonKhoStats['topProducts'];
}

const StatsTables: React.FC<Props> = ({ byWarehouse, topProducts }) => {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-primary" />
            <h3 className="text-xs font-semibold text-foreground">
              {t('tonKho.stats.byWarehouse')}
            </h3>
          </div>
        </div>
        {/* Điện thoại: không cuộn lồng trong trang cuộn — để bảng dài theo nội dung. */}
        <ReportTable
          columns={[
            {
              id: 'stt',
              header: '#',
              cell: (_r: TonKhoRow, idx: number) => idx + 1,
              className: 'text-muted-foreground tabular-nums',
              hideOnMobile: true,
            },
            {
              id: 'name',
              header: t('tonKho.stats.warehouseCol'),
              cell: (row: TonKhoRow) => row.name,
              className: 'text-foreground font-medium',
            },
            {
              id: 'qty',
              header: t('tonKho.stats.qtyCol'),
              cell: (row: TonKhoRow) => formatNumberVN(row.value, { maxFractionDigits: 2 }),
              align: 'right',
              className: 'font-semibold tabular-nums whitespace-nowrap',
            },
          ]}
          rows={byWarehouse}
          getRowKey={(row) => row.name}
          empty={<span className="text-sm">{t('tonKho.stats.noData')}</span>}
          scrollClassName="md:max-h-[280px] md:overflow-y-auto"
          theadClassName="sticky top-0 bg-muted z-[1]"
          headerRowClassName="bg-transparent"
          tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
        />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <Package size={14} className="text-primary" />
            <h3 className="text-xs font-semibold text-foreground">
              {t('tonKho.stats.topProducts')}
            </h3>
          </div>
        </div>
        {/* Điện thoại: không cuộn lồng trong trang cuộn — để bảng dài theo nội dung. */}
        <ReportTable
          columns={[
            {
              id: 'stt',
              header: '#',
              cell: (_r: TonKhoRow, idx: number) => idx + 1,
              className: 'text-muted-foreground tabular-nums',
              hideOnMobile: true,
            },
            {
              id: 'name',
              header: t('tonKho.stats.productCol'),
              cell: (row: TonKhoRow) => <span title={row.name}>{row.name}</span>,
              className: 'text-foreground font-medium truncate max-w-[140px] sm:max-w-[200px]',
            },
            {
              id: 'qty',
              header: t('tonKho.stats.qtyCol'),
              cell: (row: TonKhoRow) => formatNumberVN(row.value, { maxFractionDigits: 2 }),
              align: 'right',
              className: 'font-semibold tabular-nums whitespace-nowrap',
            },
          ]}
          rows={topProducts}
          getRowKey={(row, idx) => `${row.name}-${idx}`}
          empty={<span className="text-sm">{t('tonKho.stats.noData')}</span>}
          scrollClassName="md:max-h-[280px] md:overflow-y-auto"
          theadClassName="sticky top-0 bg-muted z-[1]"
          headerRowClassName="bg-transparent"
          tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
        />
      </div>
    </div>
  );
};

export default StatsTables;
