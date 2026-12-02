import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { formatYmdToDisplay, getTodayISODate } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import type { KpiGsLoi } from '../core/types';
import {
  thangHienTai,
  useGiamSatOptions,
  useKpiGsPermissions,
  useLoiThang,
  useNhapThang,
  useNhaSoCheOptions,
  useXoaLoi,
} from '../hooks/use-kpi-giam-sat';
import { fmtPct } from '../utils/dinh-dang';
import LoiFormDialog from './LoiFormDialog';
import NhapThangKhoi from './NhapThangKhoi';
import ThanhChonThang from './ThanhChonThang';

const th = 'px-3 py-2 font-medium text-left whitespace-nowrap border-b border-border';

/** Tab «Nhật ký lỗi»: lỗi vận hành / kho TP theo nhóm KPI 4–8 (mỗi dòng trừ điểm) + số nhập tháng theo farm. */
const NhatKyLoiTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const perm = useKpiGsPermissions();
  const thangParam = searchParams.get('thang');
  const thang = thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const farmParam = searchParams.get('cn') ?? '';
  const farms = useNhaSoCheOptions(false);
  const gs = useGiamSatOptions();
  const idChiNhanh = farms.ds.some((b) => b.id === farmParam) ? farmParam : '';
  const loiQ = useLoiThang(thang, idChiNhanh);
  const farmHienThi = useMemo(
    () => (idChiNhanh ? farms.ds.filter((b) => b.id === idChiNhanh) : farms.ds).map((b) => ({ id: b.id, ten: b.ten_chi_nhanh })),
    [farms.ds, idChiNhanh]
  );
  const nhapQ = useNhapThang(thang, farmHienThi.map((f) => f.id));
  const xoaM = useXoaLoi();
  const confirm = useConfirmStore((s) => s.confirm);
  const [form, setForm] = useState<{ loi: KpiGsLoi | null } | null>(null);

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
  const optFarm = useMemo(() => farms.ds.map((b) => ({ value: b.id, label: b.ten_chi_nhanh })), [farms.ds]);
  const ngayMacDinh = thang === thangHienTai() ? getTodayISODate() : `${thang}-01`;

  const hoiXoa = (l: KpiGsLoi) =>
    confirm({
      title: t('kpiGiamSat.loi.xoaTieuDe'),
      message: t('kpiGiamSat.loi.xoaNoiDung', { moTa: l.moTa }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaM.mutateAsync(l.id).then(() => undefined),
    });

  const renderLoi = () => {
    if (loiQ.isPending || farms.isPending) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (loiQ.isError) return <ErrorState onRetry={() => void loiQ.refetch()} />;
    const ds = loiQ.data ?? [];
    if (ds.length === 0) return <EmptyState title={t('kpiGiamSat.loi.trong')} />;
    return (
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className={th}>{t('kpiGiamSat.loi.colNgay')}</th>
              <th className={th}>{t('kpiGiamSat.loi.colFarm')}</th>
              <th className={th}>{t('kpiGiamSat.loi.colNhom')}</th>
              <th className={th}>{t('kpiGiamSat.loi.colMaDoiTuong')}</th>
              <th className={th}>{t('kpiGiamSat.loi.colMoTa')}</th>
              <th className={`${th} text-right`}>{t('kpiGiamSat.loi.colMucTru')}</th>
              <th className={th}>{t('kpiGiamSat.loi.colAnh')}</th>
              <th className={th}>{t('kpiGiamSat.loi.colNguoiXacNhan')}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {ds.map((l) => (
              <tr key={l.id} className="border-b border-border/60 align-top">
                <td className="px-3 py-2 whitespace-nowrap">{formatYmdToDisplay(l.ngay)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{farms.tenFarm.get(l.idChiNhanh) ?? l.idChiNhanh}</td>
                <td className="px-3 py-2">{t(`kpiGiamSat.loi.nhom.${l.nhomKpi}`)}</td>
                <td className="px-3 py-2">{l.maDoiTuong || '—'}</td>
                <td className="px-3 py-2 min-w-[14rem]">{l.moTa}</td>
                <td className="px-3 py-2 text-right tabular-nums font-semibold">{fmtPct(l.mucTru, 1)}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    {l.hinhAnhUrls.map((u) => (
                      <a key={u} href={u} target="_blank" rel="noreferrer">
                        <img src={u} alt="" loading="lazy" className="h-9 w-9 rounded border border-border object-cover" />
                      </a>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{l.idNguoiXacNhan ? (gs.tenTheoId.get(l.idNguoiXacNhan) ?? l.idNguoiXacNhan) : '—'}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {perm.canUpdate && (
                    <button type="button" aria-label={t('common.edit')} onClick={() => setForm({ loi: l })} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Pencil size={14} />
                    </button>
                  )}
                  {perm.canDelete && (
                    <button type="button" aria-label={t('common.delete')} onClick={() => hoiXoa(l)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-rose-600">
                      <Trash2 size={14} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <ThanhChonThang value={thang} onChange={(v) => datParam('thang', v)} label={t('kpiGiamSat.thang')} />
          <div className="w-full sm:w-64">
            <Select options={optFarm} value={idChiNhanh} onChange={(e) => datParam('cn', e.target.value)} placeholder={t('kpiGiamSat.loi.tatCaFarm')} aria-label={t('kpiGiamSat.loi.colFarm')} />
          </div>
        </div>
        {perm.canCreate && (
          <Button type="button" size="sm" onClick={() => setForm({ loi: null })}>
            <Plus size={14} className="mr-1.5" />
            {t('kpiGiamSat.loi.them')}
          </Button>
        )}
      </div>
      <div className="flex-1 min-h-0 space-y-4 overflow-auto p-4">
        <NhapThangKhoi thang={thang} farms={farmHienThi} du={nhapQ.data ?? []} sua={perm.canUpdate} />
        {renderLoi()}
      </div>
      {form && <LoiFormDialog loi={form.loi} idChiNhanhMacDinh={idChiNhanh} ngayMacDinh={ngayMacDinh} onClose={() => setForm(null)} />}
    </div>
  );
};

export default NhatKyLoiTab;
