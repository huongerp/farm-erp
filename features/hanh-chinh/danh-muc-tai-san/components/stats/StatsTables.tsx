import React from 'react';
import { useTranslation } from 'react-i18next';
import { Layers, MapPin, Tag } from 'lucide-react';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { StatsByGroup } from './useTaiSanStats';

interface Props {
  byNhom: StatsByGroup[];
  byNoiLuu: StatsByGroup[];
  byTrangThai: StatsByGroup[];
}

const StatsTables: React.FC<Props> = ({ byNhom, byNoiLuu, byTrangThai }) => {
  const { t } = useTranslation();

  const columns: ReportColumn<StatsByGroup>[] = [
    {
      id: 'ten',
      header: t('danhSachTaiSan.stats.nameCol'),
      cell: (row) => row.ten,
      className: 'text-foreground',
    },
    {
      id: 'count',
      header: t('danhSachTaiSan.stats.countCol'),
      cell: (row) => row.count,
      align: 'right',
      headerClassName: 'px-3',
      className: 'px-3 font-semibold tabular-nums',
    },
  ];

  const renderTable = (
    title: string,
    icon: React.ReactNode,
    data: StatsByGroup[],
    emptyKey: string
  ) => (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="text-xs font-semibold text-foreground">{title}</h3>
        </div>
      </div>
      <ReportTable
        columns={columns}
        rows={data}
        getRowKey={(row) => row.id}
        empty={t(emptyKey)}
        tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
      />
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {renderTable(
        t('danhSachTaiSan.stats.byGroup'),
        <Layers size={14} className="text-primary" />,
        byNhom,
        'danhSachTaiSan.stats.noData'
      )}
      {renderTable(
        t('danhSachTaiSan.stats.byLocation'),
        <MapPin size={14} className="text-primary" />,
        byNoiLuu,
        'danhSachTaiSan.stats.noData'
      )}
      {renderTable(
        t('danhSachTaiSan.stats.byStatus'),
        <Tag size={14} className="text-primary" />,
        byTrangThai,
        'danhSachTaiSan.stats.noData'
      )}
    </div>
  );
};

export default StatsTables;
