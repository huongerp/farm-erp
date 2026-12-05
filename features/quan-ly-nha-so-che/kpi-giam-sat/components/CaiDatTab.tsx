import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Save } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { MA_TIEU_CHI, tongTyTrong, type KpiGsCauHinh, type MaTieuChi, type XepLoai } from '../core/kpi-giam-sat';
import { thangHienTai, useCauHinhHieuLuc, useKpiGsPermissions, useLuuCauHinh } from '../hooks/use-kpi-giam-sat';
import { laTieuChiTyLe } from '../utils/dinh-dang';
import ThanhChonThang from './ThanhChonThang';

const LOAI: XepLoai[] = ['A', 'B', 'C', 'D'];

/** Số hiển thị trong ô nhập: ×100 nếu là %, dấu phẩy thập phân. */
const hien = (v: number, pct: boolean) => String(Math.round((pct ? v * 100 : v) * 10000) / 10000).replace('.', ',');
const doc = (s: string, pct: boolean): number | null => {
  const v = s.trim().replace(',', '.');
  if (v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? (pct ? n / 100 : n) : null;
};

interface FormState {
  tyTrong: Record<MaTieuChi, string>;
  chiTieu: Record<MaTieuChi, string>;
  tran: string;
  nguongLech: string;
  truLech: string;
  truGscl: string;
  nguong: Record<'A' | 'B' | 'C', string>;
  thuong: Record<XepLoai, string>;
}

function tuCauHinh(c: KpiGsCauHinh): FormState {
  const tyTrong = {} as FormState['tyTrong'];
  const chiTieu = {} as FormState['chiTieu'];
  for (const ma of MA_TIEU_CHI) {
    tyTrong[ma] = hien(c.tieuChi[ma].tyTrong, true);
    chiTieu[ma] = hien(c.tieuChi[ma].chiTieu, laTieuChiTyLe(ma));
  }
  return {
    tyTrong,
    chiTieu,
    tran: hien(c.tranHoanThanh, true),
    nguongLech: hien(c.nguongLechNangSuat, false),
    truLech: hien(c.truLechNangSuat, true),
    truGscl: hien(c.mucTruGscl, true),
    nguong: { A: hien(c.nguongXepLoai.A, true), B: hien(c.nguongXepLoai.B, true), C: hien(c.nguongXepLoai.C, true) },
    thuong: { A: hien(c.thuongTheoLoai.A, true), B: hien(c.thuongTheoLoai.B, true), C: hien(c.thuongTheoLoai.C, true), D: hien(c.thuongTheoLoai.D, true) },
  };
}

/** Form → cấu hình; ô nào sai / trống (hoặc chỉ tiêu ≤ 0) → null. */
function sangCauHinh(f: FormState): KpiGsCauHinh | null {
  const tieuChi = {} as KpiGsCauHinh['tieuChi'];
  for (const ma of MA_TIEU_CHI) {
    const tyTrong = doc(f.tyTrong[ma], true);
    const chiTieu = doc(f.chiTieu[ma], laTieuChiTyLe(ma));
    if (tyTrong == null || chiTieu == null || chiTieu <= 0) return null;
    tieuChi[ma] = { tyTrong, chiTieu };
  }
  const tran = doc(f.tran, true);
  const nguongLech = doc(f.nguongLech, false);
  const truLech = doc(f.truLech, true);
  const truGscl = doc(f.truGscl, true);
  const a = doc(f.nguong.A, true);
  const b = doc(f.nguong.B, true);
  const c = doc(f.nguong.C, true);
  const tA = doc(f.thuong.A, true);
  const tB = doc(f.thuong.B, true);
  const tC = doc(f.thuong.C, true);
  const tD = doc(f.thuong.D, true);
  const tatCa = [tran, nguongLech, truLech, truGscl, a, b, c, tA, tB, tC, tD];
  if (tatCa.some((v) => v == null)) return null;
  return {
    tieuChi,
    tranHoanThanh: tran!,
    nguongLechNangSuat: nguongLech!,
    truLechNangSuat: truLech!,
    mucTruGscl: truGscl!,
    nguongXepLoai: { A: a!, B: b!, C: c! },
    thuongTheoLoai: { A: tA!, B: tB!, C: tC!, D: tD! },
  };
}

const Truong: React.FC<{ label: string; value: string; onChange: (v: string) => void; suffix: string; disabled: boolean }> = ({ label, value, onChange, suffix, disabled }) => (
  <div className="flex items-end gap-1.5">
    <Input label={label} inputMode="decimal" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    <span className="pb-2.5 text-sm text-muted-foreground">{suffix}</span>
  </div>
);

const Form: React.FC<{ initial: KpiGsCauHinh; sua: boolean }> = ({ initial, sua }) => {
  const { t } = useTranslation();
  const [f, setF] = useState<FormState>(() => tuCauHinh(initial));
  const [tuThang, setTuThang] = useState(thangHienTai());
  const isMobile = useIsMobile();
  const luuM = useLuuCauHinh();
  const cauHinh = useMemo(() => sangCauHinh(f), [f]);
  const tong = cauHinh ? tongTyTrong(cauHinh) : null;
  const lech = tong != null && Math.abs(tong - 1) > 1e-6;
  const dat = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiGiamSat.caiDat.tieuChiTieuDe')}</h4>
        {isMobile ? (
          <div className="space-y-2">
            {MA_TIEU_CHI.map((ma, i) => (
              <div key={ma} className="rounded-xl border border-border bg-card p-3.5">
                <p className="m-0 mb-2 text-sm font-medium">
                  {i + 1}. {t(`kpiGiamSat.tieuChi.${ma}`)}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="m-0 mb-1 text-caption text-muted-foreground">{t('kpiGiamSat.caiDat.tyTrongPct')}</p>
                    <Input aria-label={t('kpiGiamSat.caiDat.tyTrongPct')} inputMode="decimal" value={f.tyTrong[ma]} disabled={!sua} onChange={(e) => dat('tyTrong', { ...f.tyTrong, [ma]: e.target.value })} />
                  </div>
                  <div>
                    <p className="m-0 mb-1 text-caption text-muted-foreground">{t('kpiGiamSat.bang.colChiTieu')}</p>
                    <div className="flex items-center gap-1.5">
                      <Input aria-label={t('kpiGiamSat.bang.colChiTieu')} inputMode="decimal" value={f.chiTieu[ma]} disabled={!sua} onChange={(e) => dat('chiTieu', { ...f.chiTieu, [ma]: e.target.value })} />
                      <span className="text-sm text-muted-foreground whitespace-nowrap">{laTieuChiTyLe(ma) ? '%' : t('kpiGiamSat.donViKgBuong')}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                <th className="px-3 py-2 text-left font-medium">{t('kpiGiamSat.bang.colTieuChi')}</th>
                <th className="px-3 py-2 text-left font-medium">{t('kpiGiamSat.caiDat.tyTrongPct')}</th>
                <th className="px-3 py-2 text-left font-medium">{t('kpiGiamSat.bang.colChiTieu')}</th>
              </tr>
            </thead>
            <tbody>
              {MA_TIEU_CHI.map((ma, i) => (
                <tr key={ma} className="border-t border-border/60">
                  <td className="px-3 py-2">
                    {i + 1}. {t(`kpiGiamSat.tieuChi.${ma}`)}
                  </td>
                  <td className="px-3 py-1.5 w-40">
                    <Input aria-label={t('kpiGiamSat.caiDat.tyTrongPct')} inputMode="decimal" value={f.tyTrong[ma]} disabled={!sua} onChange={(e) => dat('tyTrong', { ...f.tyTrong, [ma]: e.target.value })} />
                  </td>
                  <td className="px-3 py-1.5 w-48">
                    <div className="flex items-center gap-1.5">
                      <Input aria-label={t('kpiGiamSat.bang.colChiTieu')} inputMode="decimal" value={f.chiTieu[ma]} disabled={!sua} onChange={(e) => dat('chiTieu', { ...f.chiTieu, [ma]: e.target.value })} />
                      <span className="text-sm text-muted-foreground whitespace-nowrap">{laTieuChiTyLe(ma) ? '%' : t('kpiGiamSat.donViKgBuong')}</span>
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
            {t('kpiGiamSat.caiDat.canhBaoTong', { tong: String(Math.round((tong ?? 0) * 10000) / 100).replace('.', ',') })}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiGiamSat.caiDat.quyTacTieuDe')}</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Truong label={t('kpiGiamSat.caiDat.tranHoanThanh')} value={f.tran} onChange={(v) => dat('tran', v)} suffix="%" disabled={!sua} />
          <Truong label={t('kpiGiamSat.caiDat.nguongLech')} value={f.nguongLech} onChange={(v) => dat('nguongLech', v)} suffix={t('kpiGiamSat.donViKgBuong')} disabled={!sua} />
          <Truong label={t('kpiGiamSat.caiDat.truLech')} value={f.truLech} onChange={(v) => dat('truLech', v)} suffix="%" disabled={!sua} />
          <Truong label={t('kpiGiamSat.caiDat.mucTruGscl')} value={f.truGscl} onChange={(v) => dat('truGscl', v)} suffix="%" disabled={!sua} />
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiGiamSat.caiDat.xepLoaiTieuDe')}</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(['A', 'B', 'C'] as const).map((l) => (
            <Truong key={l} label={t('kpiGiamSat.caiDat.nguongLoai', { loai: l })} value={f.nguong[l]} onChange={(v) => dat('nguong', { ...f.nguong, [l]: v })} suffix="%" disabled={!sua} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {LOAI.map((l) => (
            <Truong key={l} label={t('kpiGiamSat.caiDat.thuongLoai', { loai: l })} value={f.thuong[l]} onChange={(v) => dat('thuong', { ...f.thuong, [l]: v })} suffix="%" disabled={!sua} />
          ))}
        </div>
      </section>

      {sua && (
        <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
          <div>
            <p className="m-0 mb-1.5 text-xs font-medium">{t('kpiGiamSat.caiDat.apDungTuThang')}</p>
            <ThanhChonThang value={tuThang} onChange={setTuThang} label={t('kpiGiamSat.caiDat.apDungTuThang')} />
          </div>
          <Button type="button" disabled={!cauHinh} isLoading={luuM.isPending} onClick={() => cauHinh && luuM.mutate({ hieuLucTu: tuThang, cauHinh })}>
            <Save size={14} className="mr-1.5" />
            {t('common.save')}
          </Button>
          {!cauHinh && <span className="pb-2 text-caption text-rose-600">{t('kpiGiamSat.caiDat.soKhongHopLe')}</span>}
        </div>
      )}
    </div>
  );
};

/** Tab «Cài đặt» (chỉ quản trị): tỷ trọng, chỉ tiêu, mức trừ, ngưỡng xếp loại — áp dụng từ 1 tháng trở đi. */
const CaiDatTab: React.FC = () => {
  const { t } = useTranslation();
  const perm = useKpiGsPermissions();
  const cd = useCauHinhHieuLuc(thangHienTai());
  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="flex-1 min-h-0 overflow-auto p-4">
        {cd.isPending ? (
          <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />
        ) : (
          <>
            <p className="m-0 mb-4 text-caption text-muted-foreground">
              {cd.hieuLucTu ? t('kpiGiamSat.caiDat.dangApDung', { thang: `${cd.hieuLucTu.slice(5, 7)}/${cd.hieuLucTu.slice(0, 4)}` }) : t('kpiGiamSat.caiDat.dangMacDinh')}
            </p>
            <Form key={cd.hieuLucTu ?? 'mac-dinh'} initial={cd.cauHinh} sua={perm.canAdmin} />
          </>
        )}
      </div>
    </div>
  );
};

export default CaiDatTab;
