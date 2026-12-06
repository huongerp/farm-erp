import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, User, Layers, BookText, Filter } from 'lucide-react';
import { formatNumberVN } from '../../../../../lib/utils';
import { ReportTable, type ReportColumn } from '../../../../../components/shared/ReportTable';
import type { DonDatHangStatsByTrangThai, StatsAmountItem, StatsChartItem } from './useDonDatHangStats';

interface Props {
  byTrangThai: DonDatHangStatsByTrangThai[];
  byBuyer: StatsChartItem[];
  /** Theo DM kế toán của dòng PO, kèm số tiền. */
  byDanhMucKeToan?: StatsAmountItem[];
  /** Theo nhóm chi tiết (= danh mục hàng hoá cấp 2), kèm số tiền. */
  byNhomChiTiet?: StatsAmountItem[];
  byPhanLoai?: StatsChartItem[];
}

function TableBlock({
  titleKey,
  icon: Icon,
  data,
  emptyMessageKey,
  showAmount = false,
}: {
  titleKey: string;
  icon: React.ElementType;
  data: { name: string; value: number; amount?: number }[];
  emptyMessageKey: string;
  /** Hiện cột Số tiền + dòng tổng cộng. */
  showAmount?: boolean;
}) {
  const { t } = useTranslation();
  const totalCount = showAmount ? data.reduce((s, r) => s + r.value, 0) : 0;
  const totalAmount = showAmount ? data.reduce((s, r) => s + (r.amount ?? 0), 0) : 0;
  type Row = { name: string; value: number; amount?: number };
  const columns: ReportColumn<Row>[] = [
    {
      id: 'stt',
      header: '#',
      cell: (_r, idx) => idx + 1,
      headerClassName: 'w-8',
      className: 'text-muted-foreground tabular-nums',
      footer: '',
      hideOnMobile: true,
    },
    {
      id: 'name',
      header: t('donDatHang.stats.itemNameCol'),
      cell: (r) => <span title={r.name}>{r.name}</span>,
      className: 'text-foreground font-medium truncate max-w-[180px]',
      footer: t('donDatHang.stats.totalRow'),
      footerClassName: 'text-foreground',
    },
    {
      id: 'count',
      header: t('donDatHang.stats.countCol'),
      cell: (r) => r.value,
      align: 'right',
      className: 'font-semibold tabular-nums',
      footer: totalCount,
      footerClassName: 'tabular-nums',
    },
    ...(showAmount
      ? [
          {
            id: 'amount',
            header: t('donDatHang.stats.amountCol'),
            cell: (r: Row) => formatNumberVN(r.amount ?? 0),
            align: 'right' as const,
            className: 'font-semibold tabular-nums whitespace-nowrap',
            footer: formatNumberVN(totalAmount),
            footerClassName: 'font-bold tabular-nums whitespace-nowrap text-primary',
          },
        ]
      : []),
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
        columns={showAmount ? columns : columns.map((c) => ({ ...c, footer: undefined }))}
        rows={data}
        getRowKey={(r, idx) => `${r.name}-${idx}`}
        empty={<span className="text-sm">{t(emptyMessageKey)}</span>}
        scrollClassName="max-h-[260px] overflow-y-auto"
        theadClassName="sticky top-0 bg-muted/95 z-[1]"
        headerRowClassName="bg-transparent"
        tfootClassName="sticky bottom-0 bg-muted/95"
      />
    </div>
  );
}

const StatsTables: React.FC<Props> = ({ byTrangThai, byBuyer, byDanhMucKeToan, byNhomChiTiet, byPhanLoai }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2">
              <Tag size={14} className="text-primary" />
              <h3 className="text-xs font-semibold text-foreground">{t('donDatHang.stats.byStatus')}</h3>
            </div>
          </div>
          <ReportTable
            columns={[
              {
                id: 'name',
                header: t('donDatHang.stats.nameCol'),
                cell: (row: DonDatHangStatsByTrangThai) => t(`donDatHang.${row.ten}`),
                className: 'text-foreground',
              },
              {
                id: 'count',
                header: t('donDatHang.stats.countCol'),
                cell: (row: DonDatHangStatsByTrangThai) => row.count,
                align: 'right',
                headerClassName: 'px-3',
                className: 'px-3 font-semibold tabular-nums',
              },
            ]}
            rows={byTrangThai}
            getRowKey={(row) => row.id}
            empty={t('donDatHang.stats.noData')}
          />
        </div>
        <TableBlock
          titleKey="donDatHang.stats.byBuyer"
          icon={User}
          data={byBuyer}
          emptyMessageKey="donDatHang.stats.noData"
        />
        <TableBlock
          titleKey="donDatHang.stats.byPhanLoai"
          icon={Filter}
          data={byPhanLoai ?? []}
          emptyMessageKey="donDatHang.stats.noData"
        />
      </div>

      {(byDanhMucKeToan || byNhomChiTiet) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TableBlock
            titleKey="donDatHang.stats.byDanhMucKeToan"
            icon={BookText}
            data={byDanhMucKeToan ?? []}
            emptyMessageKey="donDatHang.stats.noData"
            showAmount
          />
          <TableBlock
            titleKey="donDatHang.stats.byNhomChiTiet"
            icon={Layers}
            data={byNhomChiTiet ?? []}
            emptyMessageKey="donDatHang.stats.noData"
            showAmount
          />
        </div>
      )}
    </div>
  );
};

export default StatsTables;
