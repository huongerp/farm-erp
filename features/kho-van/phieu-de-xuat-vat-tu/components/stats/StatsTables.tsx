import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, Warehouse, User, UserCheck } from 'lucide-react';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { PhieuDeXuatVatTuStatsByTrangThai } from './usePhieuDeXuatVatTuStats';
import type { StatsChartItem } from './usePhieuDeXuatVatTuStats';

interface Props {
  byTrangThai: PhieuDeXuatVatTuStatsByTrangThai[];
  byNoiDeXuat: StatsChartItem[];
  byNguoiDeXuat: StatsChartItem[];
  byNguoiDuyet: StatsChartItem[];
}

function TableBlock({
  titleKey,
  icon: Icon,
  data,
  emptyMessageKey,
}: {
  titleKey: string;
  icon: React.ElementType;
  data: { name: string; value: number }[];
  emptyMessageKey: string;
}) {
  const { t } = useTranslation();
  type Row = { name: string; value: number };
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
      header: t('phieuDeXuatVatTu.stats.itemNameCol'),
      cell: (r) => <span title={r.name}>{r.name}</span>,
      className: 'text-foreground font-medium truncate max-w-[180px]',
    },
    {
      id: 'count',
      header: t('phieuDeXuatVatTu.stats.countCol'),
      cell: (r) => r.value,
      align: 'right',
      className: 'font-semibold tabular-nums',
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
        columns={columns}
        rows={data}
        getRowKey={(row, idx) => `${row.name}-${idx}`}
        empty={<span className="text-sm">{t(emptyMessageKey)}</span>}
        scrollClassName="max-h-[260px] overflow-y-auto"
        theadClassName="sticky top-0 bg-muted/95 z-[1]"
        headerRowClassName="bg-transparent"
        tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
      />
    </div>
  );
}

const StatsTables: React.FC<Props> = ({ byTrangThai, byNoiDeXuat, byNguoiDeXuat, byNguoiDuyet }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2">
              <Tag size={14} className="text-primary" />
              <h3 className="text-xs font-semibold text-foreground">
                {t('phieuDeXuatVatTu.stats.byStatus')}
              </h3>
            </div>
          </div>
          <ReportTable
            columns={[
              {
                id: 'ten',
                header: t('phieuDeXuatVatTu.stats.nameCol'),
                cell: (row: PhieuDeXuatVatTuStatsByTrangThai) => t(`phieuDeXuatVatTu.${row.ten}`),
                className: 'text-foreground',
              },
              {
                id: 'count',
                header: t('phieuDeXuatVatTu.stats.countCol'),
                cell: (row: PhieuDeXuatVatTuStatsByTrangThai) => row.count,
                align: 'right',
                headerClassName: 'px-3',
                className: 'px-3 font-semibold tabular-nums',
              },
            ]}
            rows={byTrangThai}
            getRowKey={(row) => row.id}
            empty={t('phieuDeXuatVatTu.stats.noData')}
            tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
          />
        </div>

        <TableBlock
          titleKey="phieuDeXuatVatTu.stats.byPlace"
          icon={Warehouse}
          data={byNoiDeXuat}
          emptyMessageKey="phieuDeXuatVatTu.stats.noData"
        />
        <TableBlock
          titleKey="phieuDeXuatVatTu.stats.byRequester"
          icon={User}
          data={byNguoiDeXuat}
          emptyMessageKey="phieuDeXuatVatTu.stats.noData"
        />
        <TableBlock
          titleKey="phieuDeXuatVatTu.stats.byApprover"
          icon={UserCheck}
          data={byNguoiDuyet}
          emptyMessageKey="phieuDeXuatVatTu.stats.noData"
        />
      </div>
    </div>
  );
};

export default StatsTables;
