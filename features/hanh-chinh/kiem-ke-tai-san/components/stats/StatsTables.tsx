import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from 'lucide-react';
import { ReportTable } from '../../../../../components/shared/ReportTable';
import type { KiemKeStatsByTrangThai } from './useKiemKeStats';

interface Props {
  byTrangThai: KiemKeStatsByTrangThai[];
}

const StatsTables: React.FC<Props> = ({ byTrangThai }) => {
  const { t } = useTranslation();

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Tag size={14} className="text-primary" />
          <h3 className="text-xs font-semibold text-foreground">
            {t('kiemKeTaiSan.stats.byStatus')}
          </h3>
        </div>
      </div>
      <ReportTable
        columns={[
          {
            id: 'ten',
            header: t('kiemKeTaiSan.stats.nameCol'),
            cell: (row: KiemKeStatsByTrangThai) => row.ten,
            className: 'text-foreground',
          },
          {
            id: 'count',
            header: t('kiemKeTaiSan.stats.countCol'),
            cell: (row: KiemKeStatsByTrangThai) => row.count,
            align: 'right',
            headerClassName: 'px-3',
            className: 'px-3 font-semibold tabular-nums',
          },
        ]}
        rows={byTrangThai}
        getRowKey={(row) => row.id}
        empty={t('kiemKeTaiSan.stats.noData')}
        tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
      />
    </div>
  );
};

export default StatsTables;
