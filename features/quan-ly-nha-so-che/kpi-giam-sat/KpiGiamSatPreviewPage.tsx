/**
 * Trang in «Bảng KPI giám sát». Route: /quan-ly-nha-so-che/kpi-giam-sat/in?nv=<id>&thang=yyyy-mm
 * Tháng đã chốt in từ ảnh chụp (bản chính thức); chưa chốt in số tính sống, dấu chìm «Bản nháp».
 * A4 ngang, 3 ô ký: Giám sát NSC & Kho TP · Quản lý nhà sơ chế · Ban giám đốc.
 */
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet } from 'lucide-react';
import PhieuInPage from '../../../components/shared/phieu-in/PhieuInPage';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../components/shared/phieu-in/PhieuInParts';
import { cn, formatYmdToDisplay } from '../../../lib/utils';
import { MA_TIEU_CHI, NHOM_TIEU_CHI } from './core/kpi-giam-sat';
import { duongDanInKpiGs } from './core/preview-url';
import { useBangKpi, useGiamSatOptions, useKpiGsPermissions, type BangKpi } from './hooks/use-kpi-giam-sat';
import { donViTieuChi, fmtGiaTri, fmtPct } from './utils/dinh-dang';
import { exportKpiGiamSatToXLSX } from './utils/export-kpi-giam-sat';

const MAC_DINH = { kho: 'a4', huong: 'ngang', leMm: 10 } as const;
const so = 'text-right tabular-nums whitespace-nowrap';

export const NoiDungKpiIn: React.FC<{ bang: BangKpi; thangHienThi: string; tenGiamSat: string }> = ({ bang, thangHienThi, tenGiamSat }) => {
  const { t } = useTranslation();
  const kq = bang.ketQua;
  if (!kq) return null;
  const tenFarm = kq.idChiNhanhs.map((id) => bang.tenFarm[id] ?? id);
  const dongTheoMa = new Map(kq.dong.map((d) => [d.ma, d]));
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
  const soCot = 8 + tenFarm.length;
  return (
    <KhungPhieu
      title={t('kpiGiamSat.in.tieuDe', { thang: thangHienThi })}
      subtitle={`${tenGiamSat} — ${tenFarm.join(' · ')}`}
      ngay={bang.chot ? formatYmdToDisplay(bang.chot.tgChot.slice(0, 10)) : undefined}
    >
      <table className="w-full border-collapse text-[0.9em]">
        <thead>
          <tr>
            <th className={cn(th, 'w-8 text-center')}>{t('kpiGiamSat.bang.colStt')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiGiamSat.bang.colTieuChi')}</th>
            <th className={cn(th, 'text-left')}>{t('kpiGiamSat.bang.colDonVi')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiGiamSat.bang.colTyTrong')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiGiamSat.bang.colChiTieu')}</th>
            {tenFarm.map((ten, i) => (
              <th key={i} className={cn(th, 'text-right')}>
                {t('kpiGiamSat.bang.colThucTe', { ten })}
              </th>
            ))}
            <th className={cn(th, 'text-right')}>{t('kpiGiamSat.bang.colChung')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiGiamSat.bang.colHoanThanh')}</th>
            <th className={cn(th, 'text-right')}>{t('kpiGiamSat.bang.colDiem')}</th>
          </tr>
        </thead>
        <tbody>
          {NHOM_TIEU_CHI.map((nhom) => (
            <React.Fragment key={nhom.ma}>
              <tr className="font-bold bg-gray-50">
                <td className={cn(td, 'text-center')}>{nhom.ma}</td>
                <td className={td} colSpan={soCot - 2}>
                  {t(`kpiGiamSat.nhom.${nhom.ma}`)}
                </td>
                <td className={cn(td, so)}>{fmtPct(kq.diemNhom[nhom.ma], 2)}</td>
              </tr>
              {nhom.tieuChi.map((ma) => {
                const d = dongTheoMa.get(ma);
                if (!d) return null;
                return (
                  <tr key={ma}>
                    <td className={cn(td, 'text-center')}>{MA_TIEU_CHI.indexOf(ma) + 1}</td>
                    <td className={td}>{t(`kpiGiamSat.tieuChi.${ma}`)}</td>
                    <td className={td}>{donViTieuChi(ma)}</td>
                    <td className={cn(td, so)}>{fmtPct(d.tyTrong, 0)}</td>
                    <td className={cn(td, so)}>{fmtGiaTri(ma, d.chiTieu)}</td>
                    {d.thucTe.map((v, i) => (
                      <td key={i} className={cn(td, so)}>
                        {fmtGiaTri(ma, v)}
                      </td>
                    ))}
                    <td className={cn(td, so)}>{d.chung == null ? t('kpiGiamSat.bang.thieuSoLieu') : fmtGiaTri(ma, d.chung)}</td>
                    <td className={cn(td, so)}>{fmtPct(d.hoanThanh, 1)}</td>
                    <td className={cn(td, so, 'font-semibold')}>{fmtPct(d.diem, 2)}</td>
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
          <tr className="font-bold bg-gray-50">
            <td className={td} colSpan={3}>
              {t('kpiGiamSat.bang.tong')}
            </td>
            <td className={cn(td, so)}>{fmtPct(kq.dong.reduce((s, d) => s + d.tyTrong, 0), 0)}</td>
            <td className={td} colSpan={soCot - 5} />
            <td className={cn(td, so)}>{fmtPct(kq.tongDiem, 2)}</td>
          </tr>
          <tr className="font-bold">
            <td className={td} colSpan={soCot - 1}>
              {t('kpiGiamSat.bang.xepLoai')}
            </td>
            <td className={cn(td, so)}>
              {kq.xepLoai} · {t('kpiGiamSat.bang.thuong', { pct: fmtPct(kq.pctThuong, 0) })}
            </td>
          </tr>
        </tbody>
      </table>
      <HangKyTen className="mt-5" labels={[t('kpiGiamSat.in.kyGiamSat'), t('kpiGiamSat.in.kyQuanLy'), t('kpiGiamSat.in.kyBanGiamDoc')]} />
    </KhungPhieu>
  );
};

const KpiGiamSatPreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const perm = useKpiGsPermissions();
  const gs = useGiamSatOptions();
  const thangParam = searchParams.get('thang') ?? '';
  const thang = /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : '';
  const nvParam = searchParams.get('nv') ?? '';
  const choPhep = perm.capCao || nvParam === perm.currentEmployeeId;
  const idNhanVien = choPhep ? nvParam : '';
  const bang = useBangKpi(thang, idNhanVien);
  const thangHienThi = thang ? `${thang.slice(5, 7)}/${thang.slice(0, 4)}` : '';
  const tenGiamSat = gs.tenTheoId.get(idNhanVien) ?? '';
  const isLoading = perm.isLoading || gs.isPending || bang.isLoading;
  const loi =
    !thang || (!perm.isLoading && !idNhanVien)
      ? t('kpiGiamSat.in.khongHopLe')
      : bang.isError
        ? t('kpiGiamSat.in.loiTai')
        : !isLoading && !bang.ketQua
          ? t('kpiGiamSat.bang.giamSatChuaCoFarm')
          : null;

  return (
    <PhieuInPage
      title={t('kpiGiamSat.in.tieuDe', { thang: thangHienThi }) + (tenGiamSat ? ` - ${tenGiamSat}` : '')}
      mauKey="kpi-giam-sat-thang"
      macDinh={MAC_DINH}
      tenFile={`kpi_giam_sat_${thang.replace('-', '_')}`}
      duongDanVe={`/quan-ly-nha-so-che/kpi-giam-sat?tab=bang-kpi&nv=${encodeURIComponent(nvParam)}&thang=${encodeURIComponent(thang)}`}
      duongDanGoc={thang && nvParam ? duongDanInKpiGs(nvParam, thang) : null}
      dauChim={bang.chot ? null : t('common.phieuIn.dauChim_nhap')}
      isLoading={isLoading}
      loi={loi}
      onRetry={bang.isError ? bang.refetch : undefined}
      taiThem={
        bang.ketQua
          ? [
              {
                key: 'xlsx',
                label: 'XLSX',
                icon: <FileSpreadsheet size={16} />,
                onClick: () => void exportKpiGiamSatToXLSX({ thang, tenGiamSat, bang }),
              },
            ]
          : undefined
      }
    >
      {bang.ketQua && <NoiDungKpiIn bang={bang} thangHienThi={thangHienThi} tenGiamSat={tenGiamSat} />}
    </PhieuInPage>
  );
};

export default KpiGiamSatPreviewPage;
