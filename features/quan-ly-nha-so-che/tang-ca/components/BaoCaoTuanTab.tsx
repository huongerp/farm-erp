import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { toast } from 'sonner';
import { formatDbError } from '../../../../lib/db';
import { soSanhTuan, tuanKeTiep } from '../../danh-gia-dau-vao/core/tuan';
import { useTangCaTuan } from '../hooks/use-tang-ca-tuan';
import { xuatExcelTangCaTuan } from '../utils/export-tang-ca-tuan';
import type { SoLieuTangCa } from '../core/tong-hop-tuan';

const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const thL = cn(th, 'text-left');
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const colDinh = 'sticky left-0 z-[1] text-left';

const gio = (n: number) => formatNumberVN(n, { minFractionDigits: 1, maxFractionDigits: 2 });
const so = (n: number) => formatNumberVN(n, { maxFractionDigits: 0 });

/** Ô số của một dòng (ngày / tuần / tổng): giờ NSC, QL, NS, tổng, chuối treo. */
const OGio: React.FC<{ s: SoLieuTangCa; dam?: boolean }> = ({ s, dam }) => (
  <>
    <td className={td}>{gio(s.gioNsc)}</td>
    <td className={td}>{gio(s.gioQl)}</td>
    <td className={td}>{gio(s.gioNs)}</td>
    <td className={cn(td, 'font-semibold', dam && 'text-emerald-600 dark:text-emerald-400')}>{gio(s.tongGio)}</td>
    <td className={td}>{so(s.chuoiTreo)}</td>
  </>
);

/** Tab chỉ đọc: tăng ca theo ngày của một nhà sơ chế trong tuần + nhật ký các tuần. */
const BaoCaoTuanTab: React.FC = () => {
  const { t } = useTranslation();
  const { isLoadingFarm, farmOptions, farm, setFarmId, tuan, tuanHienTai, setTuan, nguon, ketQuaTuan, nhatKy } =
    useTangCaTuan();
  const [dangXuat, setDangXuat] = useState(false);
  const { dong, tong } = ketQuaTuan;

  const xuat = async () => {
    if (!farm) return;
    setDangXuat(true);
    try {
      await xuatExcelTangCaTuan({ tenFarm: farm.ten, tuan, tuanHienTai, ketQuaTuan, nhatKy });
    } catch (err) {
      toast.error(formatDbError(err));
    } finally {
      setDangXuat(false);
    }
  };

  const renderBody = () => {
    if (isLoadingFarm) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (!farm) return <EmptyState title={t('tangCa.tuan.chuaCoFarm')} />;
    if (nguon.isError) return <ErrorState onRetry={() => nguon.refetch()} />;
    if (nguon.isPending) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    return (
      <div className={cn('flex flex-col gap-5 transition-opacity', nguon.isFetching && 'opacity-60')}>
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">{t('tangCa.tuan.bang1')}</h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground">
                  <th className={cn(thL, colDinh, 'bg-muted')}>{t('tangCa.col.thu')}</th>
                  <th className={thL}>{t('tangCa.col.ngay')}</th>
                  <th className={th}>{t('tangCa.col.soNguoiNsc')}</th>
                  <th className={th}>{t('tangCa.col.gioNsc')}</th>
                  <th className={th}>{t('tangCa.col.gioQl')}</th>
                  <th className={th}>{t('tangCa.col.gioNs')}</th>
                  <th className={th}>{t('tangCa.col.tongGio')}</th>
                  <th className={th}>{t('tangCa.col.chuoiTreo')}</th>
                </tr>
              </thead>
              <tbody>
                {dong.map((d) => {
                  const trong = !d.coBaoCaoNhanCong && !d.coBaoCaoSoChe;
                  return (
                    <tr
                      key={d.ngay}
                      className={cn('border-b border-border/60', trong && 'text-muted-foreground/70')}
                      title={trong ? t('tangCa.tuan.chuaBaoCao') : undefined}
                    >
                      <td className={cn('px-3 py-2 font-medium bg-card', colDinh)}>{t(`tangCa.thu.${d.thuIndex}`)}</td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatYmdToDisplay(d.ngay)}</td>
                      <td className={td}>{so(d.soNguoiNsc)}</td>
                      <OGio s={d} />
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-muted/60 font-semibold">
                  <td className={cn('px-3 py-2 bg-muted', colDinh)} colSpan={2}>
                    {t('tangCa.tuan.tongCongTuan')}
                  </td>
                  <td className={td}>{so(tong.soNguoiNsc)}</td>
                  <OGio s={tong} dam />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">{t('tangCa.tuan.bang2')}</h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground">
                  <th className={cn(thL, colDinh, 'bg-muted')}>{t('tangCa.col.tuan')}</th>
                  <th className={thL}>{t('tangCa.col.tuNgay')}</th>
                  <th className={thL}>{t('tangCa.col.denNgay')}</th>
                  <th className={th}>{t('tangCa.col.tongGioNsc')}</th>
                  <th className={th}>{t('tangCa.col.tongGioQl')}</th>
                  <th className={th}>{t('tangCa.col.tongGioNs')}</th>
                  <th className={th}>{t('tangCa.col.tongGio')}</th>
                  <th className={th}>{t('tangCa.col.tongChuoiTreo')}</th>
                </tr>
              </thead>
              <tbody>
                {nhatKy.map((w) => {
                  const dangXem = soSanhTuan(w.tuan, tuan) === 0;
                  const hienTai = soSanhTuan(w.tuan, tuanHienTai) === 0;
                  return (
                    <tr
                      key={`${w.tuan.nam}-${w.tuan.tuan}`}
                      onClick={() => setTuan(w.tuan)}
                      className={cn(
                        'border-b border-border/60 cursor-pointer hover:bg-muted/40',
                        dangXem && 'bg-primary/5 font-semibold'
                      )}
                    >
                      <td className={cn('px-3 py-2 whitespace-nowrap', colDinh, dangXem ? 'bg-primary/5' : 'bg-card')}>
                        {t('tangCa.col.tuan')} {w.tuan.tuan}
                        {hienTai && <span className="ml-1 text-primary">{t('tangCa.tuan.hienTai')}</span>}
                      </td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatYmdToDisplay(w.tuNgay)}</td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatYmdToDisplay(w.denNgay)}</td>
                      <OGio s={w} />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <p className="text-caption text-muted-foreground">{t('tangCa.tuan.ghiChu')}</p>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
        <h2 className="text-sm font-semibold text-foreground">
          {t('tangCa.tuan.nhanTuan', {
            tuan: tuan.tuan,
            nam: tuan.nam,
            tu: formatYmdToDisplay(dong[0].ngay),
            den: formatYmdToDisplay(dong[6].ngay),
          })}
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="w-[180px]">
            <Select
              aria-label={t('tangCa.tuan.farm')}
              value={farm?.id ?? ''}
              onChange={(e) => setFarmId(e.target.value)}
              placeholder={t('tangCa.tuan.chonFarm')}
              options={farmOptions.map((f) => ({ value: f.id, label: f.ten }))}
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => setTuan(tuanKeTiep(tuan, -1))} aria-label={t('tangCa.tuan.tuanTruoc')}>
            <ChevronLeft size={16} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTuan(tuanHienTai)}
            disabled={soSanhTuan(tuan, tuanHienTai) === 0}
          >
            {t('tangCa.tuan.tuanHienTai')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setTuan(tuanKeTiep(tuan, 1))} aria-label={t('tangCa.tuan.tuanSau')}>
            <ChevronRight size={16} />
          </Button>
          <Button variant="outline" size="sm" onClick={xuat} disabled={!farm || !nguon.data || dangXuat}>
            <Download size={16} />
            <span className="ml-1">{t('tangCa.tuan.xuatExcel')}</span>
          </Button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4">{renderBody()}</div>
    </div>
  );
};

export default BaoCaoTuanTab;
