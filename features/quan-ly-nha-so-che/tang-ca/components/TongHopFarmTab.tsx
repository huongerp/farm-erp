import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import EnumBadge, { type BadgeConfig } from '../../../../components/ui/EnumBadge';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { formatDbError } from '../../../../lib/db';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { addCalendarDaysIso } from '../../bao-cao-nhan-cong/core/form-mappers';
import { homNayYmd, laNgayYmdHopLe } from '../../bao-cao-nhan-cong/core/tong-hop-ngay';
import { caiDatTheoNgay } from '../core/suat-com';
import { TRANG_THAI_OT } from '../core/types';
import type { TrangThaiAnh } from '../core/phieu-ot';
import { useTongHopFarmNgay } from '../hooks/use-tong-hop-tang-ca';
import { useCaiDatTangCa } from '../hooks/use-phieu-ot';
import { xuatExcelTongHopFarm } from '../utils/export-tong-hop-farm';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const thL = cn(th, 'text-left');
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const tdTrong = 'px-3 py-2 text-right text-muted-foreground/60';
const colDinh = 'sticky left-0 z-[1] text-left';

const so = (n: number) => formatNumberVN(n, { maxFractionDigits: 0 });
const so2 = (n: number) => formatNumberVN(n, { minFractionDigits: 1, maxFractionDigits: 2 });
const soHoacGach = (n: number | null, dinhDang = so) => (n == null ? '—' : dinhDang(n));

const MAU_TRANG_THAI = { nhap: 'slate', cho_duyet: 'amber', da_duyet: 'emerald', khong_duyet: 'rose' } as const;
const MAU_ANH: Record<TrangThaiAnh, 'emerald' | 'amber' | 'rose'> = {
  du: 'emerald',
  thieu_nghi: 'amber',
  thieu_vao: 'amber',
  thieu_ca_hai: 'rose',
};

/** Tab: tổng hợp chốt 15h00, giờ tăng ca và suất cơm của các nhà sơ chế trong một ngày. */
const TongHopFarmTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const ngayParam = searchParams.get('ngay');
  const ngay = laNgayYmdHopLe(ngayParam) ? ngayParam : homNayYmd();
  const { nguon, ketQua, isLoading } = useTongHopFarmNgay(ngay);
  const caiDat = useCaiDatTangCa();
  const nguongGio = caiDatTheoNgay(caiDat.data ?? [], ngay).nguong_gio_com;
  const [dangXuat, setDangXuat] = useState(false);
  const { dong, tong } = ketQua;

  const setNgay = (next: string) => {
    if (!laNgayYmdHopLe(next)) return;
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('ngay', next);
        return p;
      },
      { replace: true }
    );
  };

  const moPhieu = (params: Record<string, string>) =>
    setSearchParams(() => new URLSearchParams({ tab: 'phieu', ...params }));

  const cfgTrangThai = useMemo<BadgeConfig>(
    () =>
      Object.fromEntries(
        TRANG_THAI_OT.map((s) => [s, { label: t(`tangCa.trangThai.${s}`), color: MAU_TRANG_THAI[s] }])
      ),
    [t]
  );
  const cfgAnh = useMemo<BadgeConfig>(
    () =>
      Object.fromEntries(
        (Object.keys(MAU_ANH) as TrangThaiAnh[]).map((s) => [s, { label: t(`tangCa.anh.${s}`), color: MAU_ANH[s] }])
      ),
    [t]
  );

  const xuat = async () => {
    setDangXuat(true);
    try {
      await xuatExcelTongHopFarm({ ngay, nguongGio, ketQua });
    } catch (err) {
      toast.error(formatDbError(err));
    } finally {
      setDangXuat(false);
    }
  };

  const renderBody = () => {
    if (isLoading) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (nguon.isError) return <ErrorState onRetry={() => nguon.refetch()} />;
    if (dong.length === 0) return <EmptyState title={t('tangCa.tuan.chuaCoFarm')} />;
    return (
      <div className={cn('flex flex-col gap-3 transition-opacity', nguon.isFetching && 'opacity-60')}>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground align-bottom">
                <th className={cn(thL, colDinh, 'bg-muted')}>{t('tangCa.tongHop.col.farm')}</th>
                <th className={th}>{t('tangCa.tongHop.col.tpThung15h')}</th>
                <th className={th}>{t('tangCa.tongHop.col.buongTon')}</th>
                <th className={th}>{t('tangCa.tongHop.col.thungThem')}</th>
                <th className={th}>{t('tangCa.tongHop.col.quanSo')}</th>
                <th className={th}>{t('tangCa.tongHop.col.gioDeXuat')}</th>
                <th className={th}>{t('tangCa.tongHop.col.gioThucTe')}</th>
                <th className={thL}>{t('tangCa.tongHop.col.anh')}</th>
                <th className={th}>{t('tangCa.tongHop.col.suatCom', { n: nguongGio })}</th>
                <th className={th}>{t('tangCa.tongHop.col.tpDongThem')}</th>
                <th className={thL}>{t('tangCa.tongHop.col.trangThai')}</th>
              </tr>
            </thead>
            <tbody>
              {dong.map((d) => {
                const coPhieu = d.idPhieu != null;
                return (
                  <tr
                    key={d.idChiNhanh}
                    onClick={coPhieu ? () => moPhieu({ id: d.idPhieu as string }) : undefined}
                    className={cn(
                      'border-b border-border/60',
                      coPhieu ? 'cursor-pointer hover:bg-muted/40' : 'text-muted-foreground opacity-70'
                    )}
                  >
                    <td className={cn('px-3 py-2 font-medium bg-card whitespace-nowrap', colDinh)}>{d.tenChiNhanh}</td>
                    {coPhieu ? (
                      <>
                        <td className={td}>{so2(d.tpThung15h)}</td>
                        <td className={td}>{so(d.buongTon15h)}</td>
                        <td className={td}>{so(d.thungDuKienThem)}</td>
                        <td className={td}>{so(d.quanSoDeXuat)}</td>
                        <td className={td}>{so2(d.gioOtDeXuat)}</td>
                        <td className={td}>{soHoacGach(d.gioOtThucTe, so2)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <EnumBadge value={d.anh} config={cfgAnh} />
                        </td>
                        <td className={cn(td, 'font-semibold')}>{so(d.suatCom)}</td>
                        <td className={td}>{soHoacGach(d.tpDongThemThucTe)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <EnumBadge value={d.trangThai} config={cfgTrangThai} />
                        </td>
                      </>
                    ) : (
                      <>
                        {Array.from({ length: 8 }, (_, i) => (
                          <td key={i} className={tdTrong}>
                            —
                          </td>
                        ))}
                        <td className="px-3 py-2 whitespace-nowrap">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              moPhieu({ moi: '1', farm: d.idChiNhanh, ngay });
                            }}
                          >
                            <Plus size={14} />
                            <span className="ml-1">{t('tangCa.tongHop.lapPhieu')}</span>
                          </Button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/60 font-semibold">
                <td className={cn('px-3 py-2 bg-muted whitespace-nowrap', colDinh)}>{t('tangCa.tongHop.tongCong')}</td>
                <td className={td}>{so2(tong.tpThung15h)}</td>
                <td className={td}>{so(tong.buongTon15h)}</td>
                <td className={td}>{so(tong.thungDuKienThem)}</td>
                <td className={td}>{so(tong.quanSoDeXuat)}</td>
                <td className={td}>{soHoacGach(tong.gioOtDeXuatTb, so2)}</td>
                <td className={td}>{soHoacGach(tong.gioOtThucTeTb, so2)}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {t('tangCa.tongHop.duAnh', { du: tong.soDuAnh, tong: tong.soCoPhieu })}
                </td>
                <td className={td}>{so(tong.suatCom)}</td>
                <td className={td}>{so(tong.tpDongThemThucTe)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="text-caption text-muted-foreground">{t('tangCa.tongHop.quyDinh', { n: nguongGio })}</p>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{t('tangCa.tongHop.tieuDe')}</h2>
          <p className="text-xs text-muted-foreground">{t('tangCa.tongHop.nhanNgay', { ngay: formatYmdToDisplay(ngay) })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setNgay(addCalendarDaysIso(ngay, -1))} aria-label={t('tangCa.tongHop.ngayTruoc')}>
            <ChevronLeft size={16} />
          </Button>
          <div className="relative w-[150px]">
            <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="date"
              value={ngay}
              onChange={(e) => setNgay(e.target.value)}
              aria-label={t('tangCa.tongHop.ngay')}
              className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => setNgay(addCalendarDaysIso(ngay, 1))} aria-label={t('tangCa.tongHop.ngaySau')}>
            <ChevronRight size={16} />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setNgay(homNayYmd())} disabled={ngay === homNayYmd()}>
            {t('tangCa.tongHop.homNay')}
          </Button>
          <Button variant="outline" size="sm" onClick={xuat} disabled={isLoading || dong.length === 0 || dangXuat}>
            <Download size={16} />
            <span className="ml-1">{t('tangCa.tuan.xuatExcel')}</span>
          </Button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4">{renderBody()}</div>
    </div>
  );
};

export default TongHopFarmTab;
