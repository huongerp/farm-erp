import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Copy, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { formatDbError } from '../../../../lib/db-errors';
import { congThang, giamSatSaiSoFarm, xoayVongPhanCong, type PhanCongDong } from '../core/phan-cong';
import {
  thangHienTai,
  useGiamSatOptions,
  useKpiGsPermissions,
  useLuuPhanCong,
  useNhaSoCheOptions,
  usePhanCong,
} from '../hooks/use-kpi-giam-sat';
import { getPhanCong } from '../services/kpi-giam-sat.service';
import ThanhChonThang from './ThanhChonThang';

/** Tab «Phân công»: mỗi nhà sơ chế do 1 giám sát phụ trách trong tháng (thường 2 farm / giám sát, xoay vòng). */
const PhanCongTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const perm = useKpiGsPermissions();
  const thangParam = searchParams.get('thang');
  const thang = thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const [tatCa, setTatCa] = useState(false);
  const farms = useNhaSoCheOptions(tatCa);
  const gs = useGiamSatOptions();
  const pcQ = usePhanCong(thang);
  const luuM = useLuuPhanCong();
  const [draft, setDraft] = useState<{ thang: string; map: Record<string, string> } | null>(null);
  const [dangSaoChep, setDangSaoChep] = useState(false);

  const serverMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const r of pcQ.data ?? []) m[r.idChiNhanh] = r.idNhanVien;
    return m;
  }, [pcQ.data]);
  const map = draft && draft.thang === thang ? draft.map : serverMap;
  const farmIds = useMemo(() => farms.ds.map((b) => b.id), [farms.ds]);
  const rows: PhanCongDong[] = useMemo(
    () => farmIds.filter((id) => map[id]).map((id) => ({ idChiNhanh: id, idNhanVien: map[id] })),
    [farmIds, map]
  );
  const luaChon = useMemo(() => [{ label: t('kpiGiamSat.phanCong.chuaPhanCong'), value: '' }, ...gs.ds.map((o) => ({ label: o.label, value: o.value }))], [gs.ds, t]);
  const canhBao = useMemo(() => giamSatSaiSoFarm(rows), [rows]);
  const coThayDoi = draft != null && draft.thang === thang;
  const sua = perm.canUpdate;

  const datThang = (v: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('thang', v);
        return p;
      },
      { replace: true }
    );
  const datMap = (m: Record<string, string>) => setDraft({ thang, map: m });
  const chon = (idChiNhanh: string, idNv: string) => datMap({ ...map, [idChiNhanh]: idNv });

  const layThangTruoc = async (): Promise<PhanCongDong[] | null> => {
    setDangSaoChep(true);
    try {
      return (await getPhanCong(congThang(thang, -1))).filter((r) => farmIds.includes(r.idChiNhanh));
    } catch (e) {
      toast.error(formatDbError(e));
      return null;
    } finally {
      setDangSaoChep(false);
    }
  };
  const apDung = (ds: PhanCongDong[] | null) => {
    if (!ds) return;
    if (ds.length === 0) {
      toast.info(t('kpiGiamSat.phanCong.thangTruocTrong'));
      return;
    }
    datMap(Object.fromEntries(ds.map((r) => [r.idChiNhanh, r.idNhanVien])));
  };
  const saoChep = async () => apDung(await layThangTruoc());
  const xoayVong = async () => {
    const truoc = await layThangTruoc();
    apDung(truoc && xoayVongPhanCong(truoc, farmIds));
  };
  const luu = () => luuM.mutate({ thang, rows, farmIds }, { onSuccess: () => setDraft(null) });

  const tenGs = (id: string) => gs.tenTheoId.get(id) ?? id;

  const renderBody = () => {
    if (farms.isPending || gs.isPending || pcQ.isPending) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (pcQ.isError) return <ErrorState onRetry={() => void pcQ.refetch()} />;
    if (farms.ds.length === 0) return <EmptyState title={t('kpiGiamSat.phanCong.khongCoNhaSoChe')} />;
    return (
      <div className="space-y-3">
        {canhBao.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <div>
              {canhBao.map((c) => (
                <p key={c.idNhanVien} className="m-0">
                  {t('kpiGiamSat.phanCong.canhBaoSoFarm', { ten: tenGs(c.idNhanVien), n: c.soFarm })}
                </p>
              ))}
            </div>
          </div>
        )}
        <div className="overflow-hidden rounded-lg border border-border">
          {farms.ds.map((b, i) => (
            <div key={b.id} className={`flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 ${i > 0 ? 'border-t border-border/60' : ''}`}>
              <div className="sm:w-1/2 min-w-0">
                <p className="m-0 truncate text-sm font-medium">{b.ten_chi_nhanh}</p>
                <p className="m-0 text-caption text-muted-foreground">{b.ma_chi_nhanh}</p>
              </div>
              <div className="sm:w-1/2">
                {sua ? (
                  <Combobox
                    options={luaChon}
                    value={map[b.id] ?? ''}
                    onChange={(v: string) => chon(b.id, v)}
                    searchPlaceholder={t('common.search')}
                    placeholder={t('kpiGiamSat.phanCong.chuaPhanCong')}
                  />
                ) : (
                  <span className="text-sm">{map[b.id] ? tenGs(map[b.id]) : '—'}</span>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="m-0 text-caption text-muted-foreground">{t('kpiGiamSat.phanCong.ghiChu', { n: farms.ds.length })}</p>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <ThanhChonThang value={thang} onChange={datThang} label={t('kpiGiamSat.thang')} />
          <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={tatCa} onChange={(e) => setTatCa(e.target.checked)} className="h-4 w-4 accent-primary" />
            {t('kpiGiamSat.phanCong.hienTatCa')}
          </label>
        </div>
        {sua && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={dangSaoChep || luuM.isPending} onClick={() => void saoChep()}>
              <Copy size={14} className="mr-1.5" />
              {t('kpiGiamSat.phanCong.saoChepThangTruoc')}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={dangSaoChep || luuM.isPending} onClick={() => void xoayVong()}>
              <RefreshCw size={14} className="mr-1.5" />
              {t('kpiGiamSat.phanCong.xoayVong')}
            </Button>
            <Button type="button" size="sm" disabled={!coThayDoi} isLoading={luuM.isPending} onClick={luu}>
              <Save size={14} className="mr-1.5" />
              {t('common.save')}
            </Button>
          </div>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-4">{renderBody()}</div>
    </div>
  );
};

export default PhanCongTab;
