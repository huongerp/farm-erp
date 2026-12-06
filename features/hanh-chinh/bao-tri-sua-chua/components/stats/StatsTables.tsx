import React from 'react';
import { useTranslation } from 'react-i18next';
import { Wrench, Package, MapPin, Truck } from 'lucide-react';
import { formatCurrency } from '../../../../../lib/utils';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { NhomThongKe } from '../../core/thong-ke';

interface Props {
  byHangMuc: NhomThongKe[];
  byChiNhanh: NhomThongKe[];
  byNhaCungCap: NhomThongKe[];
  byTaiSan: NhomThongKe[];
}

const StatsTables: React.FC<Props> = ({ byHangMuc, byChiNhanh, byNhaCungCap, byTaiSan }) => {
  const { t } = useTranslation();

  const columns: ReportColumn<NhomThongKe>[] = [
    {
      id: 'ten',
      header: t('baoTriSuaChua.stats.nameCol'),
      cell: (row) => row.ten,
      className: 'text-foreground',
    },
    {
      id: 'soPhieu',
      header: t('baoTriSuaChua.stats.countCol'),
      cell: (row) => row.soPhieu.toLocaleString('vi-VN'),
      align: 'right',
      headerClassName: 'px-3',
      className: 'px-3 tabular-nums',
    },
    {
      id: 'tongTien',
      header: t('baoTriSuaChua.stats.amountCol'),
      cell: (row) => formatCurrency(row.tongTien),
      align: 'right',
      className: 'font-semibold tabular-nums',
    },
  ];

  const renderTable = (title: string, icon: React.ReactNode, rows: NhomThongKe[]) => (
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
        getRowKey={(row) => row.id || '__trong'}
        empty={t('baoTriSuaChua.stats.noData')}
        mobileMode="cards"
        scrollClassName="max-h-80 overflow-y-auto custom-scrollbar"
        theadClassName="sticky top-0 bg-card"
      />
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {renderTable(t('baoTriSuaChua.stats.byHangMuc'), <Wrench size={14} className="text-primary" />, byHangMuc)}
      {renderTable(t('baoTriSuaChua.stats.byChiNhanh'), <MapPin size={14} className="text-primary" />, byChiNhanh)}
      {renderTable(t('baoTriSuaChua.stats.byNhaCungCap'), <Truck size={14} className="text-primary" />, byNhaCungCap)}
      {renderTable(t('baoTriSuaChua.stats.byTaiSan'), <Package size={14} className="text-primary" />, byTaiSan)}
    </div>
  );
};

export default StatsTables;
