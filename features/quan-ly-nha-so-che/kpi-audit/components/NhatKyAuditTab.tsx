import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { cn, formatYmdToDisplay, getTodayISODate } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useNhaSoCheOptions } from '../../kpi-giam-sat/hooks/use-kpi-giam-sat';
import ThanhChonThang from '../../kpi-giam-sat/components/ThanhChonThang';
import { tongHopNhatKy, type LuotAudit } from '../core/kpi-audit';
import { kpiAuditLuotPreviewUrl } from '../core/preview-url';
import { thangHienTai, useCauHinhAudit, useKpiAuditPermissions, useLuotThang, useNhanVienAuditList, useXoaLuot } from '../hooks/use-kpi-audit';
import { fmtPct, fmtSo, trangThaiLech } from '../utils/dinh-dang';
import LuotAuditFormDialog from './LuotAuditFormDialog';

const th = 'px-3 py-2 font-medium text-left whitespace-nowrap border-b border-border';
const so = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';

const Tick: React.FC<{ ok: boolean }> = ({ ok }) =>
  ok ? <Check size={14} className="inline text-emerald-600" /> : <X size={14} className="inline text-rose-600" />;

/** Tab «Nhật ký audit»: từng lượt đi audit + tái kiểm trong tháng, kèm dòng tổng hợp / trung bình. */
const NhatKyAuditTab: React.FC = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const perm = useKpiAuditPermissions();
  const thangParam = searchParams.get('thang');
  const thang = thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const nvParam = searchParams.get('nv') ?? '';
  const nvQ = useNhanVienAuditList();
  const cn_ = useNhaSoCheOptions(true);
  const cdQ = useCauHinhAudit(thang);
  const optNv = useMemo(() => nvQ.ds.map((r) => ({ value: r.idNhanVien, label: r.hoTen })), [nvQ.ds]);
  const tenNv = useMemo(() => new Map(nvQ.ds.map((r) => [r.idNhanVien, r.hoTen])), [nvQ.ds]);
  // Người thường chỉ xem của mình; cấp cao lọc 1 NV hoặc tất cả ('').
  const idNhanVien = perm.capCao ? (optNv.some((o) => o.value === nvParam) ? nvParam : '') : (perm.currentEmployeeId ?? '');
  const hienCotNv = perm.capCao && idNhanVien === '';
  const luotQ = useLuotThang(thang, idNhanVien);
  const xoaM = useXoaLuot();
  const confirm = useConfirmStore((s) => s.confirm);
  const [form, setForm] = useState<{ luot: LuotAudit | null } | null>(null);
  const nguong = cdQ.cauHinh.nguongLechDiem;
  const ds = useMemo(() => luotQ.data ?? [], [luotQ.data]);
  const tongHop = useMemo(() => tongHopNhatKy(ds, nguong), [ds, nguong]);
  const ngayMacDinh = thang === thangHienTai() ? getTodayISODate() : `${thang}-01`;
  const tenCoSo = (id: string) => cn_.tenFarm.get(id) ?? id;

  const datParam = (k: string, v: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (v) p.set(k, v);
        else p.delete(k);
        return p;
      },
      { replace: true }
    );

  const laCuaMinh = (l: LuotAudit) => l.idNhanVien === perm.currentEmployeeId;
  const duocSua = (l: LuotAudit) => perm.quanLy || (perm.canCreate && laCuaMinh(l));
  const duocXoa = (l: LuotAudit) => perm.canDelete && (perm.quanLy || (laCuaMinh(l) && l.diemTaiKiem == null));

  const hoiXoa = (l: LuotAudit) =>
    confirm({
      title: t('kpiAudit.nhatKy.xoaTieuDe'),
      message: t('kpiAudit.nhatKy.xoaNoiDung', { ngay: formatYmdToDisplay(l.ngay), coSo: tenCoSo(l.idChiNhanh) }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaM.mutateAsync(l.id).then(() => undefined),
    });

  const thaoTac = (l: LuotAudit, lon?: boolean) => {
    const cls = lon ? 'flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted' : 'rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground';
    const icon = lon ? 16 : 14;
    return (
      <>
        <button type="button" aria-label={t('kpiAudit.nhatKy.inPhieu')} title={t('kpiAudit.nhatKy.inPhieu')} onClick={() => navigate(kpiAuditLuotPreviewUrl(l.id))} className={cls}>
          <Printer size={icon} />
        </button>
        {duocSua(l) && (
          <button type="button" aria-label={t('common.edit')} onClick={() => setForm({ luot: l })} className={cls}>
            <Pencil size={icon} />
          </button>
        )}
        {duocXoa(l) && (
          <button type="button" aria-label={t('common.delete')} onClick={() => hoiXoa(l)} className={cn(cls, 'hover:text-rose-600')}>
            <Trash2 size={icon} />
          </button>
        )}
      </>
    );
  };

  const oLech = (l: LuotAudit) => {
    const tl = trangThaiLech(l, nguong);
    if (tl.lech == null) return <span className="text-muted-foreground">{t('kpiAudit.nhatKy.chuaTaiKiem')}</span>;
    const xau = tl.lechQua || tl.boSot;
    return (
      <span className={cn('inline-flex flex-wrap items-center justify-end gap-1', xau && 'font-semibold text-rose-600 dark:text-rose-400')} title={tl.lechQua ? t('kpiAudit.nhatKy.lechQuaNguong', { n: fmtSo(nguong, 1) }) : undefined}>
        {fmtSo(tl.lech, 1)}
        {tl.boSot && (
          <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1 text-caption font-medium text-rose-800 dark:bg-rose-950 dark:text-rose-300" title={t('kpiAudit.nhatKy.boSotNtHint')}>
            <AlertTriangle size={10} />
            {t('kpiAudit.nhatKy.boSotNt')}
          </span>
        )}
      </span>
    );
  };

  const capaDungHan = tongHop.tongLoi > 0 ? t('kpiAudit.nhatKy.capaDungHan', { pct: fmtPct(tongHop.tongLoiDongDungHan / tongHop.tongLoi, 1) }) : '—';

  const renderDs = () => {
    if (luotQ.isPending || cn_.isPending || nvQ.isPending) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (luotQ.isError) return <ErrorState onRetry={() => void luotQ.refetch()} />;
    if (ds.length === 0) return <EmptyState title={t('kpiAudit.nhatKy.trong')} />;
    if (isMobile) {
      return (
        <div className="space-y-2.5">
          {ds.map((l) => (
            <div key={l.id} className="rounded-xl border border-border bg-card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold">{tenCoSo(l.idChiNhanh)}</p>
                  <p className="m-0 truncate text-caption text-muted-foreground">
                    {formatYmdToDisplay(l.ngay)} · {t(`kpiAudit.nhatKy.hinhThuc.${l.hinhThuc}`)}
                    {hienCotNv ? ` · ${tenNv.get(l.idNhanVien) ?? l.idNhanVien}` : ''}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-muted/40 px-2 py-1 text-sm font-semibold tabular-nums">{fmtSo(l.diemAudit, 1)}</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-caption text-muted-foreground">
                <span>
                  {t('kpiAudit.nhatKy.colDiemTaiKiem')}: {l.diemTaiKiem == null ? t('kpiAudit.nhatKy.chuaTaiKiem') : fmtSo(l.diemTaiKiem, 1)}
                </span>
                <span>
                  {t('kpiAudit.nhatKy.colDoLech')}: {oLech(l)}
                </span>
                <span>
                  {t('kpiAudit.nhatKy.colDu20Muc')}: <Tick ok={l.du20Muc && l.guiBcDungHan} />
                </span>
                <span>
                  {t('kpiAudit.nhatKy.colSoLoi')}: {l.soLoi}
                </span>
                <span>
                  {t('kpiAudit.nhatKy.colCoBangChung')}: {l.soLoiCoBangChung}
                </span>
                <span>
                  {t('kpiAudit.nhatKy.colDongDungHan')}: {l.soLoiDongDungHan}
                </span>
                <span>
                  {t('kpiAudit.nhatKy.colLoiLap')}: {l.soLoiLapLai}
                </span>
              </div>
              {l.ghiChu && <p className="m-0 mt-2 whitespace-pre-wrap break-words text-sm">{l.ghiChu}</p>}
              <div className="mt-1 flex justify-end gap-1">
                {thaoTac(l, true)}
              </div>
            </div>
          ))}
          <div className="rounded-xl border border-border bg-muted/60 p-3.5 text-sm font-semibold">
            <p className="m-0">
              {t('kpiAudit.nhatKy.tongHop')} · {t('kpiAudit.nhatKy.soLuot', { n: tongHop.soLuot })}
            </p>
            <p className="m-0 mt-1 text-caption font-normal text-muted-foreground">
              {t('kpiAudit.nhatKy.colDiemAudit')}: {fmtSo(tongHop.tbDiemAudit, 1)} · {t('kpiAudit.nhatKy.colDiemTaiKiem')}: {fmtSo(tongHop.tbDiemTaiKiem, 1)} · {t('kpiAudit.nhatKy.colDoLech')}: {fmtSo(tongHop.tbDoLech, 1)}
            </p>
            <p className="m-0 text-caption font-normal text-muted-foreground">
              {t('kpiAudit.nhatKy.colSoLoi')}: {tongHop.tongLoi} · {t('kpiAudit.nhatKy.colDongDungHan')}: {tongHop.tongLoiDongDungHan} · {capaDungHan}
            </p>
          </div>
        </div>
      );
    }
    return (
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className={th}>{t('kpiAudit.nhatKy.colStt')}</th>
              <th className={th}>{t('kpiAudit.nhatKy.colNgay')}</th>
              {hienCotNv && <th className={th}>{t('kpiAudit.nhatKy.colNhanVien')}</th>}
              <th className={th}>{t('kpiAudit.nhatKy.colCoSo')}</th>
              <th className={th}>{t('kpiAudit.nhatKy.colHinhThuc')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDiemAudit')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDiemTaiKiem')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDoLech')}</th>
              <th className={cn(th, 'text-center')}>{t('kpiAudit.nhatKy.colDu20Muc')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colSoLoi')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colCoBangChung')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colDongDungHan')}</th>
              <th className={cn(th, 'text-right')}>{t('kpiAudit.nhatKy.colLoiLap')}</th>
              <th className={th}>{t('kpiAudit.nhatKy.colGhiChu')}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {ds.map((l, i) => (
              <tr key={l.id} className="border-b border-border/60 align-top">
                <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                <td className="px-3 py-2 whitespace-nowrap">{formatYmdToDisplay(l.ngay)}</td>
                {hienCotNv && <td className="px-3 py-2 whitespace-nowrap">{tenNv.get(l.idNhanVien) ?? l.idNhanVien}</td>}
                <td className="px-3 py-2">{tenCoSo(l.idChiNhanh)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{t(`kpiAudit.nhatKy.hinhThuc.${l.hinhThuc}`)}</td>
                <td className={so}>{fmtSo(l.diemAudit, 1)}</td>
                <td className={so}>{l.diemTaiKiem == null ? <span className="text-muted-foreground">{t('kpiAudit.nhatKy.chuaTaiKiem')}</span> : fmtSo(l.diemTaiKiem, 1)}</td>
                <td className={so}>
                  {oLech(l)}
                </td>
                <td className="px-3 py-2 text-center">
                  <Tick ok={l.du20Muc && l.guiBcDungHan} />
                </td>
                <td className={so}>{l.soLoi}</td>
                <td className={so}>{l.soLoiCoBangChung}</td>
                <td className={so}>{l.soLoiDongDungHan}</td>
                <td className={so}>{l.soLoiLapLai}</td>
                <td className="px-3 py-2 min-w-[10rem]">{l.ghiChu}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {thaoTac(l)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-muted/60 font-semibold">
              <td className="px-3 py-2" colSpan={hienCotNv ? 5 : 4}>
                {t('kpiAudit.nhatKy.tongHop')} ({t('kpiAudit.nhatKy.soLuot', { n: tongHop.soLuot })})
              </td>
              <td className={so}>{fmtSo(tongHop.tbDiemAudit, 1)}</td>
              <td className={so}>{fmtSo(tongHop.tbDiemTaiKiem, 1)}</td>
              <td className={so}>{fmtSo(tongHop.tbDoLech, 1)}</td>
              <td />
              <td className={so}>{tongHop.tongLoi}</td>
              <td className={so}>{tongHop.tongLoiBangChung}</td>
              <td className={so}>{tongHop.tongLoiDongDungHan}</td>
              <td className={so}>{tongHop.tongLoiLapLai}</td>
              <td className="px-3 py-2 whitespace-nowrap" colSpan={2}>
                {capaDungHan}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <ThanhChonThang value={thang} onChange={(v) => datParam('thang', v)} label={t('kpiAudit.thang')} />
          {perm.capCao && (
            <div className="w-full sm:w-64">
              <Select options={optNv} value={idNhanVien} onChange={(e) => datParam('nv', e.target.value)} placeholder={t('kpiAudit.tatCaNhanVien')} aria-label={t('kpiAudit.nhanVien')} />
            </div>
          )}
        </div>
        {perm.canCreate && (
          <Button type="button" size="sm" onClick={() => setForm({ luot: null })}>
            <Plus size={14} className="mr-1.5" />
            {t('kpiAudit.nhatKy.them')}
          </Button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-4">{renderDs()}</div>
      {form && <LuotAuditFormDialog luot={form.luot} idNhanVienMacDinh={idNhanVien} ngayMacDinh={ngayMacDinh} onClose={() => setForm(null)} />}
    </div>
  );
};

export default NhatKyAuditTab;
