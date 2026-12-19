import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight, CheckCircle2, Minus } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { formatDateShort, formatNumberVN } from '../../../../lib/utils';
import {
  normalizeChiTietForDisplay,
  chuyenTtLabelByThuTu,
  tongCongQuyDoiNgayVaNua,
  tongGioTangCaTichMotDong,
} from '../../bao-cao-nhan-cong/core/types';
import { displayLoaiTotalsOnCt } from '../../bao-cao-nhan-cong/core/ct-sub';
import type { ThongKeSanXuatRow } from '../core/types';
import { kpiThucTeDisplay } from '../core/kpi-display';
import { n, pct, pctDirect, currency, KPI_BADGE } from '../utils/format-thong-ke';
import { sumCotKpiThuong } from '../../shared/kpi-thuong/types';
import type { KpiCotThuongKey } from '../../shared/kpi-thuong/types';

/** 4 cột tiền của bảng KPI/thưởng: KPI (âm = phạt) rồi QL / nhóm tỉa / nhóm CP. */
const KPI_COT_TIEN: { key: KpiCotThuongKey; labelKey: string }[] = [
  { key: 'tien_thuong', labelKey: 'thongKeSanXuat.thuong.kpi' },
  { key: 'thuong_ql', labelKey: 'thongKeSanXuat.thuong.ql' },
  { key: 'thuong_nhom_tia', labelKey: 'thongKeSanXuat.thuong.nhomTia' },
  { key: 'thuong_nhom_cp', labelKey: 'thongKeSanXuat.thuong.nhomCp' },
];

function TienThuongCell({ value }: { value: number }) {
  if (value === 0) return <>—</>;
  return (
    <span className={value > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
      {currency(value)}
    </span>
  );
}

// ─── Th / Td helpers ─────────────────────────────────────────────────────────

function Th({
  children,
  className,
  colSpan,
  rowSpan,
  title,
}: {
  children?: React.ReactNode;
  className?: string;
  colSpan?: number;
  rowSpan?: number;
  title?: string;
}) {
  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      title={title}
      className={cn(
        'px-2 py-1.5 text-caption font-semibold text-muted-foreground whitespace-nowrap border-b border-border/60 bg-muted/40',
        className
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <td
      className={cn(
        'px-2 py-1.5 text-xs text-foreground whitespace-nowrap border-b border-border/40',
        className
      )}
    >
      {children}
    </td>
  );
}

// ─── Cột ghim bên trái ──────────────────────────────────────────────────────
// Độ rộng và vị trí `left` phải khớp nhau giữa <thead> và <tbody>, nếu lệch
// thì khi cuộn ngang chữ của cột bên phải sẽ lọt qua khe giữa các cột ghim.
// Nền phải là màu đặc (bg-card): nền trong suốt/semi sẽ để chữ cuộn bên dưới
// xuyên qua và đè lên ngày, tên chi nhánh.
const STICKY_TOGGLE = 'sticky left-0 z-10 w-8 min-w-[32px] max-w-[32px] bg-card';
const STICKY_NGAY = 'sticky left-8 z-10 w-20 min-w-[80px] max-w-[80px] bg-card';
const STICKY_CHI_NHANH =
  'sticky left-28 z-10 w-[120px] min-w-[120px] max-w-[120px] bg-card border-r border-border/60';

// ─── BC badge ────────────────────────────────────────────────────────────────

export function BcBadge({ has, label }: { has: boolean; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-2xs font-medium',
        has
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
          : 'bg-muted text-muted-foreground/50'
      )}
    >
      {has ? <CheckCircle2 size={9} /> : <Minus size={9} />}
      {label}
    </span>
  );
}

// ─── KPI badges ──────────────────────────────────────────────────────────────

export function KpiBadges({ kpiSnapshot }: { kpiSnapshot: ThongKeSanXuatRow['kpiSnapshot'] }) {
  if (!kpiSnapshot || kpiSnapshot.tongKpi === 0) return <span className="text-muted-foreground/40">—</span>;
  return (
    <div className="flex flex-wrap gap-0.5">
      {kpiSnapshot.rows.slice(0, 3).map((r, i) => {
        const badge = r.danh_gia ? KPI_BADGE[r.danh_gia] : null;
        return badge ? (
          <span
            key={i}
            title={r.ten_hang_muc}
            className={cn('inline-block rounded px-1 py-0.5 text-2xs font-medium', badge.cls)}
          >
            {badge.label}
          </span>
        ) : (
          <span key={i} className="inline-block rounded px-1 py-0.5 text-2xs bg-muted text-muted-foreground/50">
            —
          </span>
        );
      })}
    </div>
  );
}

// ─── Expanded row: chi tiết chuyền ───────────────────────────────────────────

function ExpandedBcncDetail({ row }: { row: ThongKeSanXuatRow }) {
  const { t } = useTranslation();
  if (!row.bcnc) return null;
  const { production, vRow } = normalizeChiTietForDisplay(row.bcnc.chi_tiet ?? []);
  const allRows = [...production, vRow];

  return (
    <tr>
      <td colSpan={100} className="bg-muted/20 border-b border-border/40 p-0">
        <div className="px-4 py-3">
          <p className="text-caption font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            {t('thongKeSanXuat.table.detailTitle')} — {t('thongKeSanXuat.table.groupNhanCong')}
          </p>
          <div className="overflow-x-auto">
            <table className="text-xs border-collapse w-auto min-w-[480px]">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">
                    {t('thongKeSanXuat.table.chuyen')}
                  </th>
                  <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">
                    {t('thongKeSanXuat.table.colCnNgay')}
                  </th>
                  <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">
                    {t('thongKeSanXuat.table.colCnNua')}
                  </th>
                  <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">
                    {t('thongKeSanXuat.table.colTangCa')}
                  </th>
                  <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">
                    {t('thongKeSanXuat.table.colCongQD')}
                  </th>
                  <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">
                    {t('thongKeSanXuat.table.colGioTC')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {allRows.map((ct, idx) => {
                  const isV = ct.loai_chuyen === 'CONG_DINH_BIEN_KHONG_SAN_XUAT';
                  const label = isV ? t('thongKeSanXuat.table.vDinhBien') : `${chuyenTtLabelByThuTu(ct.thu_tu)}`;
                  const congQD = tongCongQuyDoiNgayVaNua(ct);
                  const gioTC = tongGioTangCaTichMotDong(ct);
                  const cnNgay = displayLoaiTotalsOnCt(ct, 'CN_NGAY').nhanSu;
                  const cnNua = displayLoaiTotalsOnCt(ct, 'CN_NUA').nhanSu;
                  const cnTC = displayLoaiTotalsOnCt(ct, 'TANG_CA').nhanSu;
                  return (
                    <tr
                      key={idx}
                      className={cn(
                        isV && 'bg-amber-50/50 dark:bg-amber-900/10 font-medium'
                      )}
                    >
                      <td className="px-2 py-1 border border-border/40 text-foreground">{label}</td>
                      <td className="px-2 py-1 border border-border/40 text-right tabular-nums">{cnNgay || '—'}</td>
                      <td className="px-2 py-1 border border-border/40 text-right tabular-nums">{cnNua || '—'}</td>
                      <td className="px-2 py-1 border border-border/40 text-right tabular-nums">{cnTC || '—'}</td>
                      <td className="px-2 py-1 border border-border/40 text-right tabular-nums">
                        {formatNumberVN(congQD, { maxFractionDigits: 1 })}
                      </td>
                      <td className="px-2 py-1 border border-border/40 text-right tabular-nums">
                        {gioTC > 0 ? formatNumberVN(gioTC, { maxFractionDigits: 1 }) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* KPI detail */}
          {row.kpiSnapshot && row.kpiSnapshot.rows.length > 0 && (
            <div className="mt-3">
              <p className="text-caption font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                {t('thongKeSanXuat.table.kpi')} — {t('thongKeSanXuat.table.groupSoChe')}
              </p>
              <div className="overflow-x-auto">
                <table className="text-xs border-collapse w-auto min-w-[500px]">
                  <thead>
                    <tr>
                      <th className="px-2 py-1 text-left text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t('thongKeSanXuat.table.hangMuc')}</th>
                      <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t('thongKeSanXuat.table.dvt')}</th>
                      <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t('thongKeSanXuat.table.mucTieu')}</th>
                      <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t('thongKeSanXuat.table.thucTe')}</th>
                      <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">%</th>
                      <th className="px-2 py-1 text-center text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t('thongKeSanXuat.table.danhGia')}</th>
                      <th className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t('thongKeSanXuat.thuong.kpi')}</th>
                      {KPI_COT_TIEN.slice(1).map((c) => (
                        <th key={c.key} className="px-2 py-1 text-right text-caption font-semibold text-muted-foreground border border-border/40 bg-muted/60">{t(c.labelKey)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {row.kpiSnapshot.rows.map((r, idx) => {
                      const badge = r.danh_gia ? KPI_BADGE[r.danh_gia] : null;
                      return (
                        <tr key={idx}>
                          <td className="px-2 py-1 border border-border/40">{r.ten_hang_muc}</td>
                          <td className="px-2 py-1 border border-border/40 text-right tabular-nums text-muted-foreground">{r.don_vi_tinh ?? '—'}</td>
                          <td className="px-2 py-1 border border-border/40 text-right tabular-nums">{r.muc_tieu ?? '—'}</td>
                          <td className="px-2 py-1 border border-border/40 text-right tabular-nums">{r.thuc_te ?? '—'}</td>
                          <td className="px-2 py-1 border border-border/40 text-right tabular-nums">
                            {r.phan_tram != null ? `${formatNumberVN(r.phan_tram, { maxFractionDigits: 1 })}%` : '—'}
                          </td>
                          <td className="px-2 py-1 border border-border/40 text-center">
                            {badge ? (
                              <span className={cn('rounded px-1.5 py-0.5 text-2xs font-medium', badge.cls)}>
                                {r.danh_gia}
                              </span>
                            ) : '—'}
                          </td>
                          {KPI_COT_TIEN.map((c) => (
                            <td key={c.key} className="px-2 py-1 border border-border/40 text-right tabular-nums">
                              <TienThuongCell value={Number(r[c.key] ?? 0)} />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                    <tr className="bg-muted/40 font-semibold">
                      <td colSpan={6} className="px-2 py-1 border border-border/40 text-right">{t('thongKeSanXuat.thuong.tongCong')}</td>
                      {KPI_COT_TIEN.map((c) => (
                        <td key={c.key} className="px-2 py-1 border border-border/40 text-right tabular-nums">
                          <TienThuongCell value={sumCotKpiThuong(row.kpiSnapshot!.rows, c.key)} />
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Phẩm cấp */}
          {row.bcsc && (row.bcsc.pham_cap ?? []).some((p) => p.so_thung > 0) && (
            <div className="mt-3">
              <p className="text-caption font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                {t('thongKeSanXuat.table.phamCapSoChe', { group: t('thongKeSanXuat.table.groupSoChe') })}
              </p>
              <div className="flex flex-wrap gap-2">
                {(row.bcsc.pham_cap ?? [])
                  .filter((p) => p.so_thung > 0)
                  .map((p, i) => (
                    <div
                      key={i}
                      className="bg-muted/40 rounded-lg px-3 py-1.5 text-xs border border-border/40 tabular-nums"
                    >
                      <span className="font-medium text-foreground">{p.ten_pham_cap}</span>
                      <span className="text-muted-foreground ml-1.5">
                        {formatNumberVN(p.so_thung, { maxFractionDigits: 0 })} {t('thongKeSanXuat.table.thung')}
                        {p.so_tham_chieu > 0 && ` × ${p.so_tham_chieu}kg`}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Main table row ───────────────────────────────────────────────────────────

function TableRow({
  row,
  expanded,
  onToggle,
}: {
  row: ThongKeSanXuatRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const s = row.bcncSnapshot;
  const k = row.kpiSnapshot;
  const d = row.dbdtKpi;
  const bcsc = row.bcsc;
  const dbdt = row.dbdt;

  const hasBcnc = !!row.bcnc;
  const hasBcsc = !!row.bcsc;
  const hasDbdt = !!row.dbdt;

  return (
    <>
      <tr
        className={cn(
          'group cursor-pointer transition-colors',
          expanded ? 'bg-primary/5' : 'hover:bg-muted/40'
        )}
        onClick={onToggle}
      >
        {/* Expand toggle */}
        <Td className={cn(STICKY_TOGGLE, 'pr-1')}>
          <span className="text-muted-foreground group-hover:text-foreground">
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
        </Td>

        {/* Ngày */}
        <Td className={cn(STICKY_NGAY, 'font-medium tabular-nums')}>
          {formatDateShort(row.ngay)}
        </Td>

        {/* Chi nhánh */}
        <Td className={STICKY_CHI_NHANH}>
          <span className="block truncate" title={row.ten_chi_nhanh}>
            {row.ten_chi_nhanh}
          </span>
        </Td>

        {/* BC badges */}
        <Td>
          <div className="flex gap-0.5">
            <BcBadge has={hasBcnc} label={t('thongKeSanXuat.badge.bcnc')} />
            <BcBadge has={hasBcsc} label={t('thongKeSanXuat.badge.bcsc')} />
            <BcBadge has={hasDbdt} label={t('thongKeSanXuat.badge.dbdt')} />
          </div>
        </Td>

        {/* ── Nhân công ── */}
        <Td className="text-right tabular-nums">{s ? n(s.cnSanXuatNgay) : '—'}</Td>
        <Td className="text-right tabular-nums">{s ? n(s.cnSanXuatNua) : '—'}</Td>
        <Td className="text-right tabular-nums">{s ? n(s.cnTangCa) : '—'}</Td>
        <Td className="text-right tabular-nums font-medium">{s ? n(s.tongCongQuyDoi, 1) : '—'}</Td>
        <Td className="text-right tabular-nums">
          {s ? (
            <span className={cn(s.cnDinhBien > 0 ? 'text-amber-600 dark:text-amber-400 font-medium' : '')}>
              {n(s.cnDinhBien)}
            </span>
          ) : '—'}
        </Td>
        <Td className="text-right tabular-nums">
          {s?.kDinhBien != null ? (
            <span className={cn(s.kDinhBien >= 5 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : s.kDinhBien >= 3 ? '' : 'text-amber-600')}>
              {n(s.kDinhBien, 2)}
            </span>
          ) : '—'}
        </Td>
        <Td className="text-right tabular-nums">
          {s && s.tongGioTangCaTich > 0 ? (
            <span className="text-orange-600 dark:text-orange-400">{n(s.tongGioTangCaTich, 1)}</span>
          ) : s ? '0' : '—'}
        </Td>

        {/* ── Sơ chế ── */}
        <Td className="text-right tabular-nums">{bcsc ? n(bcsc.tong_buong_thu_hoach) : '—'}</Td>
        <Td className="text-right tabular-nums font-medium">{bcsc ? n(bcsc.tong_buong_so_che) : '—'}</Td>
        <Td className="text-right tabular-nums">{bcsc ? n(bcsc.sl_buong_ton_cuoi_ngay) : '—'}</Td>
        <Td className="text-right tabular-nums">
          {bcsc ? (
            <span className={cn((bcsc.danh_gia_loi_qc_pct ?? 0) > 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
              {pctDirect(bcsc.danh_gia_loi_qc_pct)}
            </span>
          ) : '—'}
        </Td>
        <Td className="text-right tabular-nums">{kpiThucTeDisplay(k, 0)}</Td>
        <Td className="text-right tabular-nums">{kpiThucTeDisplay(k, 1)}</Td>
        <Td className="text-right tabular-nums">{kpiThucTeDisplay(k, 2)}</Td>
        <Td>
          <KpiBadges kpiSnapshot={k} />
        </Td>
        <Td className="text-right tabular-nums">
          {k && k.tongThuongNet !== 0 ? (
            <span
              title={t('thongKeSanXuat.thuong.netTitle')}
              className={cn(
                'font-medium',
                k.tongThuongNet > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {currency(k.tongThuongNet)}
            </span>
          ) : k ? '0' : '—'}
        </Td>

        {/* ── Đóng thùng ── */}
        <Td className="text-right tabular-nums">
          {d?.can_nang_binh_quan_buong != null
            ? n(d.can_nang_binh_quan_buong * 1000, 0)
            : '—'}
        </Td>
        <Td className="text-right tabular-nums">{dbdt ? n(dbdt.tong_buong_nhap_ke_hoach) : '—'}</Td>
        <Td className="text-right tabular-nums">{dbdt ? n(dbdt.tong_buong_nhap_thuc_te) : '—'}</Td>
        <Td className="text-right tabular-nums font-medium">{d ? n(d.tong_so_thung_ke_hoach) : '—'}</Td>
        <Td className="text-right tabular-nums font-medium">
          {d ? (
            <span className="text-indigo-600 dark:text-indigo-400">{n(d.tong_so_thung_thuc_te)}</span>
          ) : '—'}
        </Td>
        <Td className="text-right tabular-nums">{dbdt ? pct(dbdt.ty_le_thu_hoi_ke_hoach) : '—'}</Td>
        <Td className="text-right tabular-nums">{dbdt ? pct(dbdt.ty_le_thu_hoi_thuc_te) : '—'}</Td>
      </tr>

      {expanded && <ExpandedBcncDetail row={row} />}
    </>
  );
}

// ─── Main table ───────────────────────────────────────────────────────────────

interface Props {
  rows: ThongKeSanXuatRow[];
}

const ThongKeSanXuatTable: React.FC<Props> = ({ rows }) => {
  const { t } = useTranslation();
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const toggle = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
        <Minus size={32} className="opacity-30" />
        <p className="text-sm">{t('thongKeSanXuat.table.empty')}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border/60 shadow-sm bg-card">
      <table className="w-max min-w-full text-xs border-collapse">
        <thead>
          {/* Row 1: group headers */}
          <tr>
            <Th rowSpan={2} className={cn(STICKY_TOGGLE, 'z-20')} />
            <Th rowSpan={2} className={cn(STICKY_NGAY, 'z-20 text-left')}>
              {t('thongKeSanXuat.table.ngay')}
            </Th>
            <Th rowSpan={2} className={cn(STICKY_CHI_NHANH, 'z-20 text-left')}>
              {t('thongKeSanXuat.table.chiNhanh')}
            </Th>
            <Th rowSpan={2} className="text-left min-w-[110px]">
              {t('thongKeSanXuat.table.bc')}
            </Th>

            {/* Nhân công group */}
            <Th
              colSpan={7}
              className="text-center border-l border-blue-200/60 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400"
            >
              {t('thongKeSanXuat.table.groupNhanCong')}
            </Th>

            {/* Sơ chế group */}
            <Th
              colSpan={9}
              className="text-center border-l border-sky-200/60 dark:border-sky-900/40 bg-sky-50/50 dark:bg-sky-950/20 text-sky-700 dark:text-sky-400"
            >
              {t('thongKeSanXuat.table.groupSoChe')}
            </Th>

            {/* Đóng thùng group */}
            <Th
              colSpan={7}
              className="text-center border-l border-indigo-200/60 dark:border-indigo-900/40 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400"
            >
              {t('thongKeSanXuat.table.groupDongThung')}
            </Th>
          </tr>

          {/* Row 2: individual column headers */}
          <tr>
            {/* Nhân công */}
            <Th className="border-l border-blue-200/60 dark:border-blue-900/40 text-right">{t('thongKeSanXuat.table.cnNgay')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.cnNua')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.cnTangCa')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.congQD')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipCnDinhBien')}>{t('thongKeSanXuat.table.cnDinhBien')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipKDinhBien')}>{t('thongKeSanXuat.table.kDinhBien')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipGioTangCa')}>{t('thongKeSanXuat.table.gioTangCa')}</Th>

            {/* Sơ chế */}
            <Th className="border-l border-sky-200/60 dark:border-sky-900/40 text-right">{t('thongKeSanXuat.table.buongThuHoach')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.buongSoChe')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipBuongTonCuoi')}>{t('thongKeSanXuat.table.buongTonCuoi')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.loiQcPct')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.kpiNsSoCheTitle')}>
              {t('thongKeSanXuat.table.kpiNsSoChe')}
            </Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.kpiLoiNaiChuoiTitle')}>
              {t('thongKeSanXuat.table.kpiLoiNaiChuoi')}
            </Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.kpiTyLeThuHoiTitle')}>
              {t('thongKeSanXuat.table.kpiTyLeThuHoi')}
            </Th>
            <Th className="text-left" title={t('thongKeSanXuat.table.tipKpi')}>{t('thongKeSanXuat.table.kpi')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.thuong.netTitle')}>{t('thongKeSanXuat.table.tienThuong')}</Th>

            {/* Đóng thùng */}
            <Th className="border-l border-indigo-200/60 dark:border-indigo-900/40 text-right" title={t('thongKeSanXuat.table.tipCanBqBuong')}>{t('thongKeSanXuat.table.canBqBuong')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipBuongNhapKH')}>{t('thongKeSanXuat.table.buongNhapKH')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipBuongNhapTT')}>{t('thongKeSanXuat.table.buongNhapTT')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.thungKH')}</Th>
            <Th className="text-right">{t('thongKeSanXuat.table.thungTT')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipTlThuHoiKH')}>{t('thongKeSanXuat.table.tlThuHoiKH')}</Th>
            <Th className="text-right" title={t('thongKeSanXuat.table.tipTlThuHoiTT')}>{t('thongKeSanXuat.table.tlThuHoiTT')}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <TableRow
              key={row.key}
              row={row}
              expanded={expandedKeys.has(row.key)}
              onToggle={() => toggle(row.key)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ThongKeSanXuatTable;
