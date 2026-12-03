import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Lock, LockOpen, Printer } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { formatDateTime } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import type { MaTieuChi } from '../core/kpi-giam-sat';
import { soFarmHopLe } from '../core/phan-cong';
import { duongDanInKpiGs } from '../core/preview-url';
import {
  thangHienTai,
  useBangKpi,
  useChotKpiMutation,
  useGiamSatOptions,
  useKpiGsPermissions,
  useMoChotKpiMutation,
  usePhanCong,
} from '../hooks/use-kpi-giam-sat';
import { exportKpiGiamSatToXLSX } from '../utils/export-kpi-giam-sat';
import BangKpiBang from './BangKpiBang';
import ChiTietTieuChiDialog from './ChiTietTieuChiDialog';
import ThanhChonThang from './ThanhChonThang';

/** Tab «Bảng KPI»: KPI 8 tiêu chí của 1 giám sát trong tháng (tính sống hoặc ảnh chụp đã chốt). */
const BangKpiTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const perm = useKpiGsPermissions();
  const thangParam = searchParams.get('thang');
  const thang = thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const datParam = (k: string, v: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set(k, v);
        return p;
      },
      { replace: true }
    );

  const gs = useGiamSatOptions();
  const pcQ = usePhanCong(thang);
  // Chỉ liệt kê giám sát có phân công trong tháng; người chỉ có quyền xem → chỉ chính mình.
  const options = useMemo(() => {
    const ids = new Set((pcQ.data ?? []).map((r) => r.idNhanVien));
    return gs.ds.filter((o) => ids.has(o.value) && (perm.capCao || o.value === perm.currentEmployeeId));
  }, [gs.ds, pcQ.data, perm.capCao, perm.currentEmployeeId]);
  const nvParam = searchParams.get('nv') ?? '';
  const idNhanVien = options.some((o) => o.value === nvParam) ? nvParam : (options[0]?.value ?? '');
  const tenGiamSat = options.find((o) => o.value === idNhanVien)?.label ?? '';

  const bang = useBangKpi(thang, idNhanVien);
  const { chot, ketQua } = bang;
  const daChot = chot != null;
  const soFarmDu = soFarmHopLe(bang.idChiNhanhs.length);
  const chotM = useChotKpiMutation();
  const moChotM = useMoChotKpiMutation();
  const confirm = useConfirmStore((s) => s.confirm);
  const [dongMo, setDongMo] = useState<MaTieuChi | null>(null);
  const thangHienThi = `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;
  const dangTai = gs.isPending || pcQ.isPending || perm.isLoading || bang.isLoading;

  const hoiChot = () => {
    if (!ketQua) return;
    confirm({
      title: t('kpiGiamSat.bang.chotTieuDe', { thang: thangHienThi }),
      message: t('kpiGiamSat.bang.chotNoiDung', { ten: tenGiamSat, diem: `${Math.round(ketQua.tongDiem * 10000) / 100}%`, loai: ketQua.xepLoai }),
      variant: 'warning',
      confirmText: t('kpiGiamSat.bang.chotThang'),
      onConfirm: () =>
        chotM
          .mutateAsync({
            thang,
            idNhanVien,
            tongDiem: ketQua.tongDiem,
            xepLoai: ketQua.xepLoai,
            duLieu: { cauHinh: bang.cauHinh, soLieu: bang.soLieu, ketQua, tenFarm: bang.tenFarm },
          })
          .then(() => undefined),
    });
  };
  const hoiMoChot = () =>
    confirm({
      title: t('kpiGiamSat.bang.moChotTieuDe', { thang: thangHienThi }),
      message: t('kpiGiamSat.bang.moChotNoiDung'),
      variant: 'danger',
      confirmText: t('kpiGiamSat.bang.moChot'),
      onConfirm: () => moChotM.mutateAsync({ thang, idNhanVien }).then(() => undefined),
    });

  const renderBody = () => {
    if (dangTai) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (options.length === 0) return <EmptyState title={t('kpiGiamSat.bang.chuaPhanCong')} />;
    if (bang.isError) return <ErrorState onRetry={bang.refetch} />;
    if (!ketQua) return <EmptyState title={t('kpiGiamSat.bang.giamSatChuaCoFarm')} />;
    return <BangKpiBang bang={bang} onChonDong={setDongMo} />;
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <ThanhChonThang value={thang} onChange={(v) => datParam('thang', v)} label={t('kpiGiamSat.thang')} />
          {options.length > 0 && (
            <div className="w-full sm:w-64">
              <Select options={options} value={idNhanVien} onChange={(e) => datParam('nv', e.target.value)} aria-label={t('kpiGiamSat.giamSat')} disabled={!perm.capCao} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {perm.isSuperAdmin && ketQua && !daChot && (
            <Button
              type="button"
              size="sm"
              disabled={chotM.isPending || bang.isLoading || !soFarmDu}
              title={soFarmDu ? undefined : t('kpiGiamSat.bang.chuaDuSoFarm', { n: bang.idChiNhanhs.length })}
              onClick={hoiChot}
            >
              <Lock size={14} className="mr-1.5" />
              {t('kpiGiamSat.bang.chotThang')}
            </Button>
          )}
          {perm.isSuperAdmin && daChot && (
            <Button type="button" variant="outline" size="sm" disabled={moChotM.isPending} onClick={hoiMoChot}>
              <LockOpen size={14} className="mr-1.5" />
              {t('kpiGiamSat.bang.moChot')}
            </Button>
          )}
          {ketQua && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => navigate(duongDanInKpiGs(idNhanVien, thang))}>
                <Printer size={14} className="mr-1.5" />
                {t('kpiGiamSat.bang.in')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void exportKpiGiamSatToXLSX({ thang, tenGiamSat, bang })}>
                <FileSpreadsheet size={14} className="mr-1.5" />
                {t('kpiGiamSat.bang.xuatExcel')}
              </Button>
            </>
          )}
        </div>
      </div>
      {daChot && (
        <p className="shrink-0 m-0 mx-4 mt-3 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Lock size={14} className="shrink-0" />
          <span className="rounded bg-emerald-600 px-1.5 text-caption font-semibold text-white">{t('kpiGiamSat.bang.daChotBadge')}</span>
          {t('kpiGiamSat.bang.daChotBoi', { nguoi: chot.nguoiChot ?? '—', luc: formatDateTime(chot.tgChot) })}
        </p>
      )}
      {!daChot && ketQua && !soFarmDu && (
        <p className="shrink-0 m-0 mx-4 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {t('kpiGiamSat.bang.chuaDuSoFarm', { n: bang.idChiNhanhs.length })}
        </p>
      )}
      <p className="shrink-0 m-0 px-4 pt-2 text-caption text-muted-foreground">{t('kpiGiamSat.bang.ghiChu')}</p>
      <div className="flex-1 min-h-0 overflow-auto p-4">{renderBody()}</div>
      {dongMo && <ChiTietTieuChiDialog ma={dongMo} bang={bang} onClose={() => setDongMo(null)} />}
    </div>
  );
};

export default BangKpiTab;
