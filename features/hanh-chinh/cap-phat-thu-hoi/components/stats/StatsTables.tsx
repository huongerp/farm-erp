import React from 'react';
import { useTranslation } from 'react-i18next';
import { Package, User } from 'lucide-react';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { StatsByType, StatsByGroup } from './usePhieuStats';

interface Props {
  byType: StatsByType[];
  byNguoiThucHien: StatsByGroup[];
}

const StatsTables: React.FC<Props> = ({ byType, byNguoiThucHien }) => {
  const { t } = useTranslation();

  const renderTable = (
    title: string,
    icon: React.ReactNode,
    data: { id: string; ten: string; count: number }[],
    emptyKey: string
  ) => {
    const rows = data.filter((r) => r.count > 0);
    const columns: ReportColumn<{ id: string; ten: string; count: number }>[] = [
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
    return (
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border">
          <div className="flex items-center gap-2">
            {icon}
            <h3 className="text-xs font-semibold text-foreground">{title}</h3>
          </div>
        </div>
        <ReportTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id}
          empty={t(emptyKey)}
          tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
        />
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {renderTable(
        t('capPhatThuHoi.stats.byType'),
        <Package size={14} className="text-primary" />,
        byType,
        'capPhatThuHoi.stats.noData'
      )}
      {renderTable(
        t('capPhatThuHoi.stats.byPerformer'),
        <User size={14} className="text-primary" />,
        byNguoiThucHien,
        'capPhatThuHoi.stats.noData'
      )}
    </div>
  );
};

export default StatsTables;
