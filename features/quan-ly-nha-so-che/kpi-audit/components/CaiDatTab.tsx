import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useNhaSoCheOptions } from '../../kpi-giam-sat/hooks/use-kpi-giam-sat';
import ThanhChonThang from '../../kpi-giam-sat/components/ThanhChonThang';
import { KIEU_KPI, MA_KPI, tongTyTrong, type KpiAuditCauHinh, type MaKpi, type XepLoai } from '../core/kpi-audit';
import {
  thangHienTai,
  useCauHinhAudit,
  useKpiAuditPermissions,
  useLuuCauHinhAudit,
  useNhanVienAuditList,
  useXoaNhanVienAudit,
  type NhanVienAuditView,
} from '../hooks/use-kpi-audit';
import { docSoThapPhan, hienPhanTram, laKpiTyLe, soKpi } from '../utils/dinh-dang';
import NhanVienAuditDialog from './NhanVienAuditDialog';
import TieuChiAuditKhoi from './TieuChiAuditKhoi';

const LOAI: XepLoai[] = ['A', 'B', 'C', 'D'];

const hien = (v: number, pct: boolean) => (pct ? hienPhanTram(v) : String(Math.round(v * 10000) / 10000).replace('.', ','));
const doc = (s: string, pct: boolean): number | null => {
  const v = docSoThapPhan(s);
  return v == null ? null : pct ? v / 100 : v;
};

interface FormState {
  tyTrong: Record<MaKpi, string>;
  chiTieu: Record<MaKpi, string>;
  nguongLech: string;
  heSoLoiLap: string;
  nguong: Record<'A' | 'B' | 'C', string>;
  thuong: Record<XepLoai, string>;
  capaB: string;
}

function tuCauHinh(c: KpiAuditCauHinh): FormState {
  const tyTrong = {} as FormState['tyTrong'];
  const chiTieu = {} as FormState['chiTieu'];
  for (const ma of MA_KPI) {
    tyTrong[ma] = hien(c.kpi[ma].tyTrong, true);
    chiTieu[ma] = hien(c.kpi[ma].chiTieu, laKpiTyLe(ma));
  }
  return {
    tyTrong,
    chiTieu,
    nguongLech: hien(c.nguongLechDiem, false),
    heSoLoiLap: hien(c.heSoTruLoiLap, true),
    nguong: { A: hien(c.nguongXepLoai.A, true), B: hien(c.nguongXepLoai.B, true), C: hien(c.nguongXepLoai.C, true) },
    thuong: { A: hien(c.thuongTheoLoai.A, true), B: hien(c.thuongTheoLoai.B, true), C: hien(c.thuongTheoLoai.C, true), D: hien(c.thuongTheoLoai.D, true) },
    capaB: hien(c.capaToiThieuHangB, true),
  };
}

/** Form → cấu hình; ô sai / trống (hoặc chỉ tiêu ≤ 0 với KPI chia cho chỉ tiêu) → null. */
function sangCauHinh(f: FormState): KpiAuditCauHinh | null {
  const kpi = {} as KpiAuditCauHinh['kpi'];
  for (const ma of MA_KPI) {
    const tyTrong = doc(f.tyTrong[ma], true);
    const chiTieu = doc(f.chiTieu[ma], laKpiTyLe(ma));
    if (tyTrong == null || chiTieu == null) return null;
    const canDuong = KIEU_KPI[ma] === 'ty_le' || KIEU_KPI[ma] === 'dem';
    if (canDuong && chiTieu <= 0) return null;
    kpi[ma] = { tyTrong, chiTieu };
  }
  const nguongLech = doc(f.nguongLech, false);
  const heSo = doc(f.heSoLoiLap, true);
  const a = doc(f.nguong.A, true);
  const b = doc(f.nguong.B, true);
  const c = doc(f.nguong.C, true);
  const tA = doc(f.thuong.A, true);
  const tB = doc(f.thuong.B, true);
  const tC = doc(f.thuong.C, true);
  const tD = doc(f.thuong.D, true);
  const capaB = doc(f.capaB, true);
  if ([nguongLech, heSo, a, b, c, tA, tB, tC, tD, capaB].some((v) => v == null)) return null;
  return {
    kpi,
    nguongLechDiem: nguongLech!,
    heSoTruLoiLap: heSo!,
    nguongXepLoai: { A: a!, B: b!, C: c! },
    thuongTheoLoai: { A: tA!, B: tB!, C: tC!, D: tD! },
    capaToiThieuHangB: capaB!,
  };
}

const Truong: React.FC<{ label: string; value: string; onChange: (v: string) => void; suffix: string; disabled: boolean }> = ({ label, value, onChange, suffix, disabled }) => (
  <div className="flex items-end gap-1.5">
    <Input label={label} inputMode="decimal" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    <span className="pb-2.5 text-sm text-muted-foreground whitespace-nowrap">{suffix}</span>
  </div>
);

const FormCauHinh: React.FC<{ initial: KpiAuditCauHinh; sua: boolean }> = ({ initial, sua }) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [f, setF] = useState<FormState>(() => tuCauHinh(initial));
  const [tuThang, setTuThang] = useState(thangHienTai());
  const luuM = useLuuCauHinhAudit();
  const cauHinh = useMemo(() => sangCauHinh(f), [f]);
  const tong = cauHinh ? tongTyTrong(cauHinh) : null;
  const lech = tong != null && Math.abs(tong - 1) > 1e-6;
  const dat = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const donVi = (ma: MaKpi) => (laKpiTyLe(ma) ? '%' : t(`kpiAudit.kpi.${ma}.donVi`));

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiAudit.caiDat.kpiTieuDe')}</h4>
        {isMobile ? (
          <div className="space-y-2">
            {MA_KPI.map((ma) => (
              <div key={ma} className="rounded-xl border border-border bg-card p-3.5">
                <p className="m-0 mb-2 text-sm font-medium">
                  {t('kpiAudit.bang.maKpi', { so: String(soKpi(ma, MA_KPI)).padStart(2, '0') })} · {t(`kpiAudit.kpi.${ma}.ten`)}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Truong label={t('kpiAudit.caiDat.tyTrongPct')} value={f.tyTrong[ma]} suffix="%" disabled={!sua} onChange={(v) => dat('tyTrong', { ...f.tyTrong, [ma]: v })} />
                  <Truong label={t('kpiAudit.caiDat.chiTieuLabel')} value={f.chiTieu[ma]} suffix={donVi(ma)} disabled={!sua} onChange={(v) => dat('chiTieu', { ...f.chiTieu, [ma]: v })} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground">
                  <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.colKpi')}</th>
                  <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.tyTrongPct')}</th>
                  <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.chiTieuLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {MA_KPI.map((ma) => (
                  <tr key={ma} className="border-t border-border/60">
                    <td className="px-3 py-2">
                      {t('kpiAudit.bang.maKpi', { so: String(soKpi(ma, MA_KPI)).padStart(2, '0') })} · {t(`kpiAudit.kpi.${ma}.ten`)}
                    </td>
                    <td className="px-3 py-1.5 w-40">
                      <div className="flex items-center gap-1.5">
                        <Input aria-label={t('kpiAudit.caiDat.tyTrongPct')} inputMode="decimal" value={f.tyTrong[ma]} disabled={!sua} onChange={(e) => dat('tyTrong', { ...f.tyTrong, [ma]: e.target.value })} />
                        <span className="text-sm text-muted-foreground">%</span>
                      </div>
                    </td>
                    <td className="px-3 py-1.5 w-52">
                      <div className="flex items-center gap-1.5">
                        <Input aria-label={t('kpiAudit.caiDat.chiTieuLabel')} inputMode="decimal" value={f.chiTieu[ma]} disabled={!sua} onChange={(e) => dat('chiTieu', { ...f.chiTieu, [ma]: e.target.value })} />
                        <span className="text-sm text-muted-foreground whitespace-nowrap">{donVi(ma)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {lech && (
          <p className="m-0 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle size={14} className="shrink-0" />
            {t('kpiAudit.caiDat.canhBaoTong', { tong: String(Math.round((tong ?? 0) * 10000) / 100).replace('.', ',') })}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiAudit.caiDat.quyTacTieuDe')}</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Truong label={t('kpiAudit.caiDat.nguongLechDiem')} value={f.nguongLech} suffix={t('kpiAudit.caiDat.donViDiem')} disabled={!sua} onChange={(v) => dat('nguongLech', v)} />
          <Truong label={t('kpiAudit.caiDat.heSoTruLoiLap')} value={f.heSoLoiLap} suffix="%" disabled={!sua} onChange={(v) => dat('heSoLoiLap', v)} />
          <Truong label={t('kpiAudit.caiDat.capaHangB')} value={f.capaB} suffix="%" disabled={!sua} onChange={(v) => dat('capaB', v)} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(['A', 'B', 'C'] as const).map((l) => (
            <Truong key={l} label={t('kpiAudit.caiDat.nguongLoai', { loai: l })} value={f.nguong[l]} suffix="%" disabled={!sua} onChange={(v) => dat('nguong', { ...f.nguong, [l]: v })} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {LOAI.map((l) => (
            <Truong key={l} label={t('kpiAudit.caiDat.thuongLoai', { loai: l })} value={f.thuong[l]} suffix="%" disabled={!sua} onChange={(v) => dat('thuong', { ...f.thuong, [l]: v })} />
          ))}
        </div>
      </section>

      {sua && (
        <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
          <div>
            <p className="m-0 mb-1.5 text-xs font-medium">{t('kpiAudit.caiDat.apDungTuThang')}</p>
            <ThanhChonThang value={tuThang} onChange={setTuThang} label={t('kpiAudit.caiDat.apDungTuThang')} />
          </div>
          <Button type="button" disabled={!cauHinh} isLoading={luuM.isPending} onClick={() => cauHinh && luuM.mutate({ hieuLucTu: tuThang, cauHinh })}>
            <Save size={14} className="mr-1.5" />
            {t('common.save')}
          </Button>
          {!cauHinh && <span className="pb-2 text-caption text-rose-600">{t('kpiAudit.caiDat.soKhongHopLe')}</span>}
        </div>
      )}
    </div>
  );
};

/** Danh sách nhân viên audit: bảng + thêm / sửa / xoá. */
const DanhSachNhanVien: React.FC<{ sua: boolean }> = ({ sua }) => {
  const { t } = useTranslation();
  const nvQ = useNhanVienAuditList();
  const cn = useNhaSoCheOptions(true);
  const xoaM = useXoaNhanVienAudit();
  const confirm = useConfirmStore((s) => s.confirm);
  const [form, setForm] = useState<{ nv: NhanVienAuditView | null } | null>(null);
  const maGoiY = `AUD-${String(nvQ.ds.length + 1).padStart(2, '0')}`;
  const tenCoSo = (ids: string[]) => ids.map((id) => cn.tenFarm.get(id) ?? id).join(', ') || '—';

  const hoiXoa = (nv: NhanVienAuditView) =>
    confirm({
      title: t('kpiAudit.caiDat.xoaNhanVienTieuDe'),
      message: t('kpiAudit.caiDat.xoaNhanVienNoiDung', { ten: nv.hoTen }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaM.mutateAsync(nv.id).then(() => undefined),
    });

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiAudit.caiDat.nhanVienTieuDe')}</h4>
          <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.caiDat.nhanVienGhiChu')}</p>
        </div>
        {sua && (
          <Button type="button" size="sm" onClick={() => setForm({ nv: null })}>
            <Plus size={14} className="mr-1.5" />
            {t('kpiAudit.caiDat.themNhanVien')}
          </Button>
        )}
      </div>
      {nvQ.isPending ? (
        <LoadingSpinnerWithText text={t('common.loading')} className="py-6" />
      ) : nvQ.ds.length === 0 ? (
        <EmptyState title={t('kpiAudit.caiDat.nhanVienTrong')} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.colMa')}</th>
                <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.colHoTen')}</th>
                <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.colPhamVi')}</th>
                <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.colQuanLy')}</th>
                <th className="px-3 py-2 text-left font-medium">{t('kpiAudit.caiDat.colTrangThai')}</th>
                {sua && <th className="px-3 py-2" />}
              </tr>
            </thead>
            <tbody>
              {nvQ.ds.map((nv) => (
                <tr key={nv.id} className="border-t border-border/60 align-top">
                  <td className="px-3 py-2 whitespace-nowrap">{nv.maAudit || '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap font-medium">{nv.hoTen}</td>
                  <td className="px-3 py-2 min-w-[12rem]">{tenCoSo(nv.idChiNhanhIds)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{nv.tenQuanLy ?? '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{nv.dangDung ? t('kpiAudit.caiDat.dangDung') : t('kpiAudit.caiDat.ngungDung')}</td>
                  {sua && (
                    <td className="px-3 py-2 whitespace-nowrap">
                      <button type="button" aria-label={t('common.edit')} onClick={() => setForm({ nv })} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                        <Pencil size={14} />
                      </button>
                      <button type="button" aria-label={t('common.delete')} onClick={() => hoiXoa(nv)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-rose-600">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {form && <NhanVienAuditDialog nv={form.nv} maGoiY={maGoiY} onClose={() => setForm(null)} />}
    </section>
  );
};

/** Tab «Cài đặt» (chỉ quản trị): nhân viên audit + tỷ trọng / chỉ tiêu / ngưỡng xếp loại áp dụng từ 1 tháng trở đi. */
const CaiDatTab: React.FC = () => {
  const { t } = useTranslation();
  const perm = useKpiAuditPermissions();
  const cd = useCauHinhAudit(thangHienTai());
  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="flex-1 min-h-0 space-y-6 overflow-auto p-4">
        <DanhSachNhanVien sua={perm.canAdmin} />
        <TieuChiAuditKhoi sua={perm.canAdmin} />
        {cd.isPending ? (
          <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />
        ) : (
          <div>
            <p className="m-0 mb-4 text-caption text-muted-foreground">
              {cd.hieuLucTu ? t('kpiAudit.caiDat.dangApDung', { thang: `${cd.hieuLucTu.slice(5, 7)}/${cd.hieuLucTu.slice(0, 4)}` }) : t('kpiAudit.caiDat.dangMacDinh')}
            </p>
            <FormCauHinh key={cd.hieuLucTu ?? 'mac-dinh'} initial={cd.cauHinh} sua={perm.canAdmin} />
          </div>
        )}
      </div>
    </div>
  );
};

export default CaiDatTab;
