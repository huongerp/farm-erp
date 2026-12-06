import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, Building2, Building, Folder } from 'lucide-react';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { ThanhToanDoiTacStatsByTrangThai } from './useThanhToanDoiTacStats';
import type { StatsChartItemAmount } from './useThanhToanDoiTacStats';

function formatVnd(value: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value);
}

function TableBlock({
  titleKey,
  icon: Icon,
  data,
  emptyMessageKey,
  showAmount,
}: {
  titleKey: string;
  icon: React.ElementType;
  data: { name: string; value: number; amount?: number }[];
  emptyMessageKey: string;
  showAmount?: boolean;
}) {
  const { t } = useTranslation();
  type Row = { name: string; value: number; amount?: number };
  const columns: ReportColumn<Row>[] = [
    {
      id: 'stt',
      header: '#',
      cell: (_r, idx) => idx + 1,
      headerClassName: 'w-8',
      className: 'text-muted-foreground tabular-nums',
      hideOnMobile: true,
    },
    {
      id: 'name',
      header: t('thanhToanDoiTac.stats.nameCol'),
      cell: (r) => <span title={r.name}>{r.name}</span>,
      className: 'text-foreground font-medium truncate max-w-[180px]',
    },
    {
      id: 'count',
      header: t('thanhToanDoiTac.stats.countCol'),
      cell: (r) => r.value,
      align: 'right',
      className: 'font-semibold tabular-nums',
    },
    {
      id: 'amount',
      header: t('thanhToanDoiTac.stats.amountCol'),
      cell: (r) => (r.amount != null ? formatVnd(r.amount) : null),
      align: 'right',
      className: 'font-medium tabular-nums text-muted-foreground',
    },
  ];
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <Icon size={14} className="text-primary" />
          <h3 className="text-xs font-semibold text-foreground">{t(titleKey)}</h3>
        </div>
      </div>
      <ReportTable
        columns={showAmount ? columns : columns.filter((c) => c.id !== 'amount')}
        rows={data}
        getRowKey={(row, idx) => `${row.name}-${idx}`}
        empty={<span className="text-sm">{t(emptyMessageKey)}</span>}
        mobileMode={showAmount ? 'cards' : 'scroll'}
        scrollClassName="max-h-[260px] overflow-y-auto"
        theadClassName="sticky top-0 bg-muted/95 z-[1]"
        headerRowClassName="bg-transparent"
      />
    </div>
  );
}

interface Props {
  byTrangThai: ThanhToanDoiTacStatsByTrangThai[];
  byDoiTac: StatsChartItemAmount[];
  byDonVi: StatsChartItemAmount[];
  byNhom: StatsChartItemAmount[];
}

const StatsTables: React.FC<Props> = ({ byTrangThai, byDoiTac, byDonVi, byNhom }) => {
  const { t } = useTranslation();

  const doiTacTableData = byDoiTac.map((r) => ({ name: r.name, value: r.value, amount: r.amount }));
  const donViTableData = byDonVi.map((r) => ({ name: r.name, value: r.value, amount: r.amount }));
  const nhomTableData = byNhom.map((r) => ({ name: r.name, value: r.value, amount: r.amount }));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <Tag size={14} className="text-primary" />
            <h3 className="text-xs font-semibold text-foreground">{t('thanhToanDoiTac.stats.byStatus')}</h3>
          </div>
        </div>
        <ReportTable
          columns={[
            {
              id: 'ten',
              header: t('thanhToanDoiTac.stats.nameCol'),
              cell: (row: ThanhToanDoiTacStatsByTrangThai) => row.ten,
              className: 'text-foreground',
            },
            {
              id: 'count',
              header: t('thanhToanDoiTac.stats.countCol'),
              cell: (row: ThanhToanDoiTacStatsByTrangThai) => row.count,
              align: 'right',
              headerClassName: 'px-3',
              className: 'px-3 font-semibold tabular-nums',
            },
            {
              id: 'amount',
              header: t('thanhToanDoiTac.stats.amountCol'),
              cell: (row: ThanhToanDoiTacStatsByTrangThai) => formatVnd(row.amount),
              align: 'right',
              headerClassName: 'px-3',
              className: 'px-3 tabular-nums text-muted-foreground',
            },
          ]}
          rows={byTrangThai}
          getRowKey={(row) => row.id}
          empty={t('thanhToanDoiTac.stats.noData')}
          mobileMode="cards"
        />
      </div>
      <TableBlock titleKey="thanhToanDoiTac.stats.byNhomDoiTac" icon={Folder} data={nhomTableData} emptyMessageKey="thanhToanDoiTac.stats.noData" showAmount />
      <TableBlock titleKey="thanhToanDoiTac.stats.byDoiTac" icon={Building2} data={doiTacTableData} emptyMessageKey="thanhToanDoiTac.stats.noData" showAmount />
      <TableBlock titleKey="thanhToanDoiTac.stats.byDonVi" icon={Building} data={donViTableData} emptyMessageKey="thanhToanDoiTac.stats.noData" showAmount />
    </div>
  );
};

export default StatsTables;
