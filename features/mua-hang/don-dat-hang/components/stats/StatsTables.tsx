import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, User, Layers, BookText, Filter } from 'lucide-react';
import { formatNumberVN } from '../../../../../lib/utils';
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
  const colCount = showAmount ? 4 : 3;
  const totalCount = showAmount ? data.reduce((s, r) => s + r.value, 0) : 0;
  const totalAmount = showAmount ? data.reduce((s, r) => s + (r.amount ?? 0), 0) : 0;
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <Icon size={14} className="text-primary" />
          <h3 className="text-xs font-semibold text-foreground">{t(titleKey)}</h3>
        </div>
      </div>
      <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted/95 z-[1]">
            <tr className="border-b border-border">
              <th className="text-left px-4 py-2 font-medium text-muted-foreground w-8">#</th>
              <th className="text-left px-4 py-2 font-medium text-muted-foreground">{t('donDatHang.stats.itemNameCol')}</th>
              <th className="text-right px-4 py-2 font-medium text-muted-foreground">{t('donDatHang.stats.countCol')}</th>
              {showAmount && (
                <th className="text-right px-4 py-2 font-medium text-muted-foreground">{t('donDatHang.stats.amountCol')}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {data.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="px-4 py-6 text-center text-muted-foreground text-sm">
                  {t(emptyMessageKey)}
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr key={`${row.name}-${idx}`} className="hover:bg-muted/20">
                  <td className="px-4 py-2 text-muted-foreground tabular-nums">{idx + 1}</td>
                  <td className="px-4 py-2 text-foreground font-medium truncate max-w-[180px]" title={row.name}>
                    {row.name}
                  </td>
                  <td className="px-4 py-2 text-right font-semibold tabular-nums">{row.value}</td>
                  {showAmount && (
                    <td className="px-4 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatNumberVN(row.amount ?? 0)}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
          {showAmount && data.length > 0 && (
            <tfoot className="sticky bottom-0 bg-muted/95">
              <tr className="border-t border-border">
                <td />
                <td className="px-4 py-2 font-semibold text-foreground">{t('donDatHang.stats.totalRow')}</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums">{totalCount}</td>
                <td className="px-4 py-2 text-right font-bold tabular-nums whitespace-nowrap text-primary">
                  {formatNumberVN(totalAmount)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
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
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-muted/30 border-b border-border">
                  <th className="text-left px-4 py-2 font-medium text-muted-foreground">{t('donDatHang.stats.nameCol')}</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground">{t('donDatHang.stats.countCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {byTrangThai.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-6 text-center text-muted-foreground">
                      {t('donDatHang.stats.noData')}
                    </td>
                  </tr>
                ) : (
                  byTrangThai.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2 text-foreground">{t(`donDatHang.${row.ten}`)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{row.count}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
