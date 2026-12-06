import React from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, FileCheck, CheckCircle2, Banknote } from 'lucide-react';
import { useIsMobile } from '../../../../../lib/hooks/use-is-mobile';
import { ReportTableScroll } from '../../../../../components/shared/ReportTable';
import { fmt1, fmtInt, fmtCur, fmtCurSigned, fmtPct, buildKpiRows } from './stats-format';
import { tongHopChiNhanh, tongHopSoCheThung } from './stats-totals';
import { MobileStatsShell, ByChiNhanhCards, KpiAnalysisCards, SoCheThungCards } from './StatsTablesMobile';
import type { ThongKeSanXuatStats, ByChiNhanhRow, KpiAnalysis } from './useThongKeSanXuatStats';

// ─── Shared components ────────────────────────────────────────────────────────

function TableShell({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border flex items-center gap-2">
        {icon}
        <h3 className="text-xs font-semibold text-foreground">{title}</h3>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

const TH = ({ children, right, center }: { children: React.ReactNode; right?: boolean; center?: boolean }) => (
  <th className={`px-3 py-2 text-caption font-medium text-muted-foreground bg-muted/30 border-b border-border whitespace-nowrap${right ? ' text-right' : center ? ' text-center' : ' text-left'}`}>
    {children}
  </th>
);
const TD = ({ children, right, center, cls }: { children: React.ReactNode; right?: boolean; center?: boolean; cls?: string }) => (
  <td className={`px-3 py-2 text-xs border-b border-border/40 whitespace-nowrap${right ? ' text-right tabular-nums' : center ? ' text-center' : ''} ${cls ?? ''}`}>
    {children}
  </td>
);

// ─── Table 1: Tổng hợp theo chi nhánh ────────────────────────────────────────

function TableByChiNhanh({ rows }: { rows: ByChiNhanhRow[] }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <MobileStatsShell title={t('thongKeSanXuat.stats.byChiNhanh')} icon={<Building2 size={14} className="text-primary" />}>
        <ByChiNhanhCards rows={rows} />
      </MobileStatsShell>
    );
  }
  return (
    <TableShell title={t('thongKeSanXuat.stats.byChiNhanh')} icon={<Building2 size={14} className="text-primary" />}>
      <table className="w-full text-xs min-w-[1000px]">
        <thead>
          <tr>
            <TH>{t('thongKeSanXuat.stats.chiNhanh')}</TH>
            <TH right>{t('thongKeSanXuat.stats.soNgay')}</TH>
            <TH right>{t('thongKeSanXuat.stats.congQDTong')}</TH>
            <TH right>{t('thongKeSanXuat.stats.congQDTbNgay')}</TH>
            <TH right>{t('thongKeSanXuat.stats.gioTC')}</TH>
            <TH right>{t('thongKeSanXuat.stats.kpiDatBcsc')}</TH>
            <TH right>% KPI</TH>
            <TH right>{t('thongKeSanXuat.thuong.kpi')}</TH>
            <TH right>{t('thongKeSanXuat.thuong.ql')}</TH>
            <TH right>{t('thongKeSanXuat.thuong.nhomTia')}</TH>
            <TH right>{t('thongKeSanXuat.thuong.nhomCp')}</TH>
            <TH right>{t('thongKeSanXuat.stats.tienPhat')}</TH>
            <th title={t('thongKeSanXuat.thuong.netTitle')} className="px-3 py-2 text-caption font-medium text-muted-foreground bg-muted/30 border-b border-border whitespace-nowrap text-right">Net</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {rows.length === 0 ? (
            <tr><td colSpan={13} className="px-4 py-6 text-center text-muted-foreground text-xs">{t('thongKeSanXuat.stats.chuaCoDuLieu')}</td></tr>
          ) : rows.map((r) => (
            <tr key={r.id} className="hover:bg-muted/20 transition-colors">
              <TD cls="font-medium text-foreground">{r.ten}</TD>
              <TD right>{fmtInt(r.tongNgay)}</TD>
              <TD right cls="font-semibold">{fmt1(r.tongCongQuyDoi)}</TD>
              <TD right>{fmt1(r.tbCongQuyDoiNgay)}</TD>
              <TD right cls={r.tongGioTangCaTich > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-muted-foreground'}>{r.tongGioTangCaTich > 0 ? fmt1(r.tongGioTangCaTich) : '—'}</TD>
              <TD right>{r.ngayCoBcsc > 0 ? `${r.ngayDatKpi}/${r.ngayCoBcsc}` : '—'}</TD>
              <TD right cls={r.kpiRate != null ? (r.kpiRate >= 80 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : r.kpiRate < 50 ? 'text-red-500' : '') : ''}>{fmtPct(r.kpiRate)}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{r.tienThuongDuong > 0 ? fmtCur(r.tienThuongDuong) : '—'}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{fmtCur(r.tongThuongQl)}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{fmtCur(r.tongThuongNhomTia)}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{fmtCur(r.tongThuongNhomCp)}</TD>
              <TD right cls="text-red-500 dark:text-red-400">{r.tienThuongAm < 0 ? fmtCur(Math.abs(r.tienThuongAm)) : '—'}</TD>
              <TD right cls={r.tongTienThuong > 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : r.tongTienThuong < 0 ? 'text-red-500 font-semibold' : 'text-muted-foreground'}>{r.tongTienThuong !== 0 ? fmtCurSigned(r.tongTienThuong) : '—'}</TD>
            </tr>
          ))}
        </tbody>
        {rows.length > 1 && (() => {
          const { tongNgay: totNgay, tongCongQD: totCongQD, tongGioTC: totGioTC, ngayDat: totDat, ngayCoBcsc: totBcsc,
            tienThuongDuong: totDuong, tienThuongAm: totAm, thuongQl: totQl, thuongNhomTia: totTia, thuongNhomCp: totCp, net: totNet, kpiRate } = tongHopChiNhanh(rows);
          return (
            <tfoot>
              <tr className="bg-muted/40 font-semibold border-t border-border">
                <TD cls="font-semibold text-foreground">{t('thongKeSanXuat.stats.tongCong')}</TD>
                <TD right>{fmtInt(totNgay)}</TD>
                <TD right cls="font-bold text-foreground">{fmt1(totCongQD)}</TD>
                <TD right>—</TD>
                <TD right cls={totGioTC > 0 ? 'text-orange-600 dark:text-orange-400' : ''}>{totGioTC > 0 ? fmt1(totGioTC) : '—'}</TD>
                <TD right>{totBcsc > 0 ? `${totDat}/${totBcsc}` : '—'}</TD>
                <TD right cls="text-foreground">{fmtPct(kpiRate)}</TD>
                <TD right cls="text-emerald-600 dark:text-emerald-400">{totDuong > 0 ? fmtCur(totDuong) : '—'}</TD>
                <TD right cls="text-emerald-600 dark:text-emerald-400">{fmtCur(totQl)}</TD>
                <TD right cls="text-emerald-600 dark:text-emerald-400">{fmtCur(totTia)}</TD>
                <TD right cls="text-emerald-600 dark:text-emerald-400">{fmtCur(totCp)}</TD>
                <TD right cls="text-red-500 dark:text-red-400">{totAm < 0 ? fmtCur(Math.abs(totAm)) : '—'}</TD>
                <TD right cls={totNet > 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : totNet < 0 ? 'text-red-500 font-bold' : ''}>{totNet !== 0 ? fmtCurSigned(totNet) : '—'}</TD>
              </tr>
            </tfoot>
          );
        })()}
      </table>
    </TableShell>
  );
}

// ─── Table 2: KPI & Thưởng/Phạt ─────────────────────────────────────────────

function TableKpiAnalysis({ a }: { a: KpiAnalysis }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <MobileStatsShell title={t('thongKeSanXuat.stats.kpiAnalysis')} icon={<CheckCircle2 size={14} className="text-primary" />}>
        <KpiAnalysisCards a={a} />
      </MobileStatsShell>
    );
  }
  const kpiRows = buildKpiRows(a);

  return (
    <TableShell title={t('thongKeSanXuat.stats.kpiAnalysis')} icon={<CheckCircle2 size={14} className="text-primary" />}>
      <table className="w-full text-xs min-w-[820px]">
        <thead>
          <tr>
            <TH>{t('thongKeSanXuat.stats.chiTieu')}</TH>
            <TH right>{t('thongKeSanXuat.stats.soNgay')}</TH>
            <TH right>{t('thongKeSanXuat.stats.tyLe')}</TH>
            <TH right>{t('thongKeSanXuat.thuong.kpi')} (+)</TH>
            <TH right>{t('thongKeSanXuat.thuong.ql')}</TH>
            <TH right>{t('thongKeSanXuat.thuong.nhomTia')}</TH>
            <TH right>{t('thongKeSanXuat.thuong.nhomCp')}</TH>
            <TH right>{t('thongKeSanXuat.stats.tienPhatTru')}</TH>
            <th title={t('thongKeSanXuat.thuong.netTitle')} className="px-3 py-2 text-caption font-medium text-muted-foreground bg-muted/30 border-b border-border whitespace-nowrap text-right">Net</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {kpiRows.map((r, i) => (
            <tr key={i} className="hover:bg-muted/20 transition-colors">
              <TD cls={`font-medium ${r.cls}`}>{r.label}</TD>
              <TD right cls="font-semibold">{fmtInt(r.count)}</TD>
              <TD right cls="text-muted-foreground">{r.pct}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{r.tienThuong}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{r.thuongQl}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{r.thuongNhomTia}</TD>
              <TD right cls="text-emerald-600 dark:text-emerald-400">{r.thuongNhomCp}</TD>
              <TD right cls="text-red-500 dark:text-red-400">{r.tienPhat}</TD>
              <TD right cls={r.net.startsWith('+') ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : r.net.startsWith('-') ? 'text-red-500 font-semibold' : 'text-muted-foreground'}>{r.net}</TD>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-muted/40 font-semibold border-t border-border">
            <TD cls="font-semibold text-foreground">{t('thongKeSanXuat.stats.tongCong')}</TD>
            <TD right>{fmtInt(a.tongNgayCoBcsc + a.ngayKhongCoBcsc)}</TD>
            <TD right>—</TD>
            <TD right cls="text-emerald-600 dark:text-emerald-400 font-bold">{a.tienThuongDuong > 0 ? fmtCurSigned(a.tienThuongDuong) : '—'}</TD>
            <TD right cls="text-emerald-600 dark:text-emerald-400 font-bold">{fmtCurSigned(a.thuongQl)}</TD>
            <TD right cls="text-emerald-600 dark:text-emerald-400 font-bold">{fmtCurSigned(a.thuongNhomTia)}</TD>
            <TD right cls="text-emerald-600 dark:text-emerald-400 font-bold">{fmtCurSigned(a.thuongNhomCp)}</TD>
            <TD right cls="text-red-500 dark:text-red-400 font-bold">{a.tienThuongAm < 0 ? fmtCurSigned(a.tienThuongAm) : '—'}</TD>
            <TD right cls={a.tienThuongNet > 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold text-sm' : a.tienThuongNet < 0 ? 'text-red-500 font-bold text-sm' : ''}>{a.tienThuongNet !== 0 ? fmtCurSigned(a.tienThuongNet) : '—'}</TD>
          </tr>
        </tfoot>
      </table>
    </TableShell>
  );
}

// ─── Table 3: Trạng thái BC ───────────────────────────────────────────────────

function TableBcStatus({ rows }: { rows: ThongKeSanXuatStats['bcStatusRows'] }) {
  const { t } = useTranslation();
  return (
    <TableShell title={t('thongKeSanXuat.stats.bcStatus')} icon={<FileCheck size={14} className="text-primary" />}>
      <ReportTableScroll>
        <table className="w-full text-xs">
          <thead>
            <tr><TH>{t('thongKeSanXuat.stats.chiTieu')}</TH><TH right>{t('thongKeSanXuat.stats.soNgay')}</TH><TH right>{t('thongKeSanXuat.stats.tyLe')}</TH></tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-muted/20 transition-colors">
                <TD cls={i === 0 ? 'font-semibold text-foreground' : 'text-foreground'}>{r.label}</TD>
                <TD right cls="font-semibold">{fmtInt(r.count)}</TD>
                <TD right cls={i === 0 ? 'text-primary font-semibold' : 'text-muted-foreground'}>{r.pct}</TD>
              </tr>
            ))}
          </tbody>
        </table>
      </ReportTableScroll>
    </TableShell>
  );
}

// ─── Table 4: Sơ chế & Đóng thùng ────────────────────────────────────────────

function TableSoCheThung({ rows }: { rows: ByChiNhanhRow[] }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const visible = rows.filter((r) => r.tongBuongSoChe > 0 || r.tongThungKH > 0 || r.tongThungTT > 0);
  if (visible.length === 0) return null;
  if (isMobile) {
    return (
      <MobileStatsShell title={t('thongKeSanXuat.stats.soCheThung')} icon={<Banknote size={14} className="text-primary" />}>
        <SoCheThungCards rows={visible} />
      </MobileStatsShell>
    );
  }
  return (
    <TableShell title={t('thongKeSanXuat.stats.soCheThung')} icon={<Banknote size={14} className="text-primary" />}>
      <table className="w-full text-xs min-w-[480px]">
        <thead>
          <tr><TH>{t('thongKeSanXuat.stats.chiNhanh')}</TH><TH right>{t('thongKeSanXuat.stats.buongSoChe')}</TH><TH right>{t('thongKeSanXuat.stats.thungKH')}</TH><TH right>{t('thongKeSanXuat.stats.thungTT')}</TH><TH right>TT/KH</TH></tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {visible.map((r) => (
            <tr key={r.id} className="hover:bg-muted/20 transition-colors">
              <TD cls="font-medium text-foreground">{r.ten}</TD>
              <TD right>{r.tongBuongSoChe > 0 ? fmtInt(r.tongBuongSoChe) : '—'}</TD>
              <TD right>{r.tongThungKH > 0 ? fmtInt(r.tongThungKH) : '—'}</TD>
              <TD right cls="font-semibold text-indigo-600 dark:text-indigo-400">{r.tongThungTT > 0 ? fmtInt(r.tongThungTT) : '—'}</TD>
              <TD right cls={r.tongThungKH > 0 && r.tongThungTT >= r.tongThungKH ? 'text-emerald-600 dark:text-emerald-400' : ''}>{r.tongThungKH > 0 ? fmtPct((r.tongThungTT / r.tongThungKH) * 100) : '—'}</TD>
            </tr>
          ))}
        </tbody>
        {visible.length > 1 && (() => {
          const { tongBuongSoChe: totSC, tongThungKH: totKH, tongThungTT: totTT, tyLeTTKH } = tongHopSoCheThung(visible);
          return (
            <tfoot>
              <tr className="bg-muted/40 border-t border-border">
                <TD cls="font-semibold text-foreground">{t('thongKeSanXuat.stats.tongCong')}</TD>
                <TD right cls="font-bold">{totSC > 0 ? fmtInt(totSC) : '—'}</TD>
                <TD right cls="font-bold">{totKH > 0 ? fmtInt(totKH) : '—'}</TD>
                <TD right cls="font-bold text-indigo-600 dark:text-indigo-400">{totTT > 0 ? fmtInt(totTT) : '—'}</TD>
                <TD right cls="font-semibold">{fmtPct(tyLeTTKH)}</TD>
              </tr>
            </tfoot>
          );
        })()}
      </table>
    </TableShell>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

interface Props {
  stats: ThongKeSanXuatStats;
}

const StatsTables: React.FC<Props> = ({ stats }) => {
  return (
    <div className="space-y-3">
      <TableByChiNhanh rows={stats.byChiNhanh} />
      <TableKpiAnalysis a={stats.kpiAnalysis} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <TableBcStatus rows={stats.bcStatusRows} />
        <TableSoCheThung rows={stats.byChiNhanh} />
      </div>
    </div>
  );
};

export default StatsTables;
