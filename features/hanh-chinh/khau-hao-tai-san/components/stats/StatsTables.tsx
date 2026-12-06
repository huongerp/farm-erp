import React from 'react';
import { useTranslation } from 'react-i18next';
import { Layers } from 'lucide-react';
import { formatCurrency } from '../../../../../lib/utils';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { KhauHaoStatsByNhom } from './useKhauHaoStats';

interface Props {
  byNhom: KhauHaoStatsByNhom[];
}

const StatsTables: React.FC<Props> = ({ byNhom }) => {
  const { t } = useTranslation();

  const columns: ReportColumn<KhauHaoStatsByNhom>[] = [
    {
      id: 'tenNhom',
      header: t('khauHaoTaiSan.stats.nameCol'),
      cell: (row) => row.tenNhom,
      className: 'text-foreground',
    },
    {
      id: 'count',
      header: t('khauHaoTaiSan.stats.countCol'),
      cell: (row) => row.count,
      align: 'right',
      headerClassName: 'px-3',
      className: 'px-3 font-semibold tabular-nums',
    },
    {
      id: 'nguyenGia',
      header: t('khauHaoTaiSan.detail.nguyenGiaCol'),
      cell: (row) => formatCurrency(row.nguyenGia),
      align: 'right',
      headerClassName: 'px-3',
      className: 'px-3 tabular-nums',
    },
    {
      id: 'khauHaoLuyKe',
      header: t('khauHaoTaiSan.detail.khauHaoLuyKeCol'),
      cell: (row) => formatCurrency(row.khauHaoLuyKe),
      align: 'right',
      headerClassName: 'px-3',
      className: 'px-3 tabular-nums',
    },
    {
      id: 'giaTriConLai',
      header: t('khauHaoTaiSan.detail.giaTriCuoiKyCol'),
      cell: (row) => formatCurrency(row.giaTriConLai),
      align: 'right',
      headerClassName: 'px-3',
      className: 'px-3 tabular-nums',
    },
  ];

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Layers size={14} className="text-primary" />
          <h3 className="text-xs font-semibold text-foreground">
            {t('khauHaoTaiSan.stats.byGroup')}
          </h3>
        </div>
      </div>
      <ReportTable
        columns={columns}
        rows={byNhom}
        getRowKey={(row) => row.id}
        empty={t('khauHaoTaiSan.stats.noData')}
        mobileMode="cards"
        tbodyClassName="divide-y divide-border/50 [&>tr:last-child>td]:border-b [&>tr:last-child>td]:border-border/50"
      />
    </div>
  );
};

export default StatsTables;
