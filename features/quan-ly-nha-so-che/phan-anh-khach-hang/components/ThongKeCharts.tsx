import React from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, PieChart as PieIcon, TrendingUp, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartTooltip from '../../../../components/ui/ChartTooltip';
import type { KpiLoaiLoiRow } from '../core/kpi';
import type { NhomThongKe } from '../core/thong-ke';

const CHART_HEIGHT = 260;
const COLORS = ['#6366f1', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];
const TICK = { fontSize: 10, fill: 'var(--muted-foreground)' };

interface Props {
  theoTuan: NhomThongKe[];
  loaiLoi: KpiLoaiLoiRow[];
  theoNhom: NhomThongKe[];
  theoKhach: NhomThongKe[];
}

const Card: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <div className="bg-card rounded-xl border border-border p-3.5">
    <div className="flex items-center gap-2 mb-3">
      {icon}
      <h3 className="text-xs font-semibold text-foreground">{title}</h3>
    </div>
    {children}
  </div>
);

const ThongKeCharts: React.FC<Props> = ({ theoTuan, loaiLoi, theoNhom, theoKhach }) => {
  const { t } = useTranslation();
  const pie = loaiLoi.filter((r) => r.thung_loi > 0).map((r) => ({ name: r.ten || '—', value: r.thung_loi }));

  const barNgang = (data: NhomThongKe[]) => (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, left: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
        <XAxis type="number" tick={TICK} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis type="category" dataKey="ten" width={130} tick={{ ...TICK, fontSize: 9 }} axisLine={false} tickLine={false} />
        <Tooltip content={<ChartTooltip />} />
        <Bar dataKey="thung_loi" name={t('phanAnhKhachHang.stats.thungLoi')} radius={[0, 6, 6, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={t('phanAnhKhachHang.stats.chartTuan')} icon={<TrendingUp size={14} className="text-primary" />}>
          <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
            <ComposedChart data={theoTuan} margin={{ top: 4, right: 8, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
              <XAxis dataKey="ten" tick={TICK} axisLine={false} tickLine={false} />
              <YAxis yAxisId="vu" tick={TICK} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis yAxisId="loi" orientation="right" tick={TICK} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar yAxisId="vu" dataKey="so_vu" name={t('phanAnhKhachHang.stats.soVu')} fill="#6366f1" radius={[6, 6, 0, 0]} />
              <Line yAxisId="loi" type="monotone" dataKey="thung_loi" name={t('phanAnhKhachHang.stats.thungLoi')} stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>

        <Card title={t('phanAnhKhachHang.stats.chartLoaiLoi')} icon={<PieIcon size={14} className="text-primary" />}>
          {pie.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{t('phanAnhKhachHang.stats.khongCoLoi')}</p>
          ) : (
            <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
              <PieChart>
                <Pie data={pie} cx="50%" cy="50%" outerRadius={85} innerRadius={42} paddingAngle={2} dataKey="value" stroke="none">
                  {pie.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(value: string) => <span className="text-muted-foreground">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={t('phanAnhKhachHang.stats.chartNhom')} icon={<BarChart3 size={14} className="text-primary" />}>
          {barNgang(theoNhom.slice(0, 8))}
        </Card>
        <Card title={t('phanAnhKhachHang.stats.chartKhach')} icon={<Users size={14} className="text-primary" />}>
          {barNgang(theoKhach.slice(0, 10))}
        </Card>
      </div>
    </div>
  );
};

export default ThongKeCharts;
