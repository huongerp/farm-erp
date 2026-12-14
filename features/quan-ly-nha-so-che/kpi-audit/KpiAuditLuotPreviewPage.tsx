/**
 * Trang in «Phiếu đánh giá audit farm» của 1 lượt audit.
 * Route: /quan-ly-nha-so-che/kpi-audit/in-luot?id=<id>
 * Nội dung: đầu phiếu (cơ sở, ngày, hình thức, người audit), bảng tiêu chí đã chấm,
 * lưới ảnh lỗi, tổng hợp điểm + tái kiểm, 3 ô ký.
 */
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PhieuInPage from '../../../components/shared/phieu-in/PhieuInPage';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../components/shared/phieu-in/PhieuInParts';
import { cn, formatYmdToDisplay } from '../../../lib/utils';
import { useGiamSatOptions, useNhaSoCheOptions } from '../kpi-giam-sat/hooks/use-kpi-giam-sat';
import { tongHopChecklist, type KetQuaTieuChi } from './core/checklist';
import type { LuotAudit } from './core/kpi-audit';
import { kpiAuditLuotPreviewUrl } from './core/preview-url';
import { useLuotAudit } from './hooks/use-kpi-audit';
import { fmtSo } from './utils/dinh-dang';

const MAC_DINH = { kho: 'a4', huong: 'doc', leMm: 10 } as const;

const ketQuaText = (kq: KetQuaTieuChi, t: (k: string) => string): string =>
  kq == null ? t('kpiAudit.inLuot.chuaCham') : t(`kpiAudit.checklist.${kq === 'khong_dat' ? 'khongDat' : kq}`);

export const NoiDungLuotIn: React.FC<{ luot: LuotAudit; tenCoSo: string; tenNv: string }> = ({ luot, tenCoSo, tenNv }) => {
  const { t } = useTranslation();
  const items = luot.checklist ?? [];
  const th = cn(TH_IN, 'px-1.5 py-1');
  const td = cn(TD_IN, 'px-1.5 py-1');
  const tongHop = tongHopChecklist(items);
  const daCham = tongHop.soDat + tongHop.soKhongDat + tongHop.soNa;
  const anh = items.flatMap((it) => it.anh.map((src) => ({ src, ten: it.ten })));
  const lech = luot.diemTaiKiem == null ? null : Math.abs(luot.diemAudit - luot.diemTaiKiem);

  return (
    <KhungPhieu title={t('kpiAudit.inLuot.tieuDe')} subtitle={t('kpiAudit.inLuot.phuDe')} ngay={formatYmdToDisplay(luot.ngay)}>
      <table className="w-full border-collapse text-[0.9em] mb-2" data-in-co-dinh>
        <tbody>
          <tr>
            <td className={cn(td, 'font-semibold w-[16%]')}>{t('kpiAudit.form.coSo')}</td>
            <td className={td}>{tenCoSo || '—'}</td>
            <td className={cn(td, 'font-semibold w-[16%]')}>{t('kpiAudit.form.ngay')}</td>
            <td className={td}>{formatYmdToDisplay(luot.ngay)}</td>
          </tr>
          <tr>
            <td className={cn(td, 'font-semibold')}>{t('kpiAudit.form.hinhThuc')}</td>
            <td className={td}>{t(`kpiAudit.nhatKy.hinhThuc.${luot.hinhThuc}`)}</td>
            <td className={cn(td, 'font-semibold')}>{t('kpiAudit.form.nhanVien')}</td>
            <td className={td}>{tenNv || '—'}</td>
          </tr>
        </tbody>
      </table>

      {items.length === 0 ? (
        <p className="m-0 italic text-gray-600">{t('kpiAudit.inLuot.khongCoChecklist')}</p>
      ) : (
        <table className="w-full border-collapse text-[0.9em]">
          <thead>
            <tr>
              <th className={cn(th, 'text-center w-[6%]')}>{t('kpiAudit.nhatKy.colStt')}</th>
              <th className={cn(th, 'text-left w-[16%]')}>{t('kpiAudit.caiDat.tieuChi.nhom')}</th>
              <th className={cn(th, 'text-left')}>{t('kpiAudit.caiDat.tieuChi.ten')}</th>
              <th className={cn(th, 'text-center w-[12%]')}>{t('kpiAudit.inLuot.colKetQua')}</th>
              <th className={cn(th, 'text-left w-[26%]')}>{t('kpiAudit.inLuot.colMoTaLoi')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={`${it.idTieuChi}-${i}`}>
                <td className={cn(td, 'text-center')}>{i + 1}</td>
                <td className={td}>{it.nhom || '—'}</td>
                <td className={td}>
                  {it.trongYeu && <span className="font-semibold">★ </span>}
                  {it.ten}
                  {it.cachKiem && <span className="block text-[0.85em] text-gray-600 whitespace-pre-wrap break-words">{it.cachKiem}</span>}
                </td>
                <td className={cn(td, 'text-center whitespace-nowrap', it.ketQua === 'khong_dat' && 'font-semibold')}>{ketQuaText(it.ketQua, t)}</td>
                <td className={td}>{it.ghiChu || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {anh.length > 0 && (
        <div className="mt-3 break-inside-avoid">
          <p className="m-0 mb-1 font-semibold">{t('kpiAudit.inLuot.anhLoi', { n: anh.length })}</p>
          <div className="grid grid-cols-3 gap-2">
            {anh.map((a, i) => (
              <figure key={`${a.src}-${i}`} className="m-0 break-inside-avoid">
                <img src={a.src} alt={a.ten} className="w-full h-auto border border-gray-300" />
                <figcaption className="text-[0.8em] text-gray-600 break-words">{a.ten}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 break-inside-avoid text-[0.95em]">
        <p className="m-0 font-semibold">
          {t('kpiAudit.inLuot.tongHop', {
            da: daCham,
            tong: items.length,
            dat: tongHop.soDat,
            khongDat: tongHop.soKhongDat,
            na: tongHop.soNa,
            diem: fmtSo(tongHop.diem, 2),
          })}
        </p>
        <p className="m-0 mt-0.5">
          {luot.diemTaiKiem == null
            ? t('kpiAudit.nhatKy.chuaTaiKiem')
            : t('kpiAudit.inLuot.taiKiem', {
                diem: fmtSo(luot.diemTaiKiem, 2),
                lech: fmtSo(lech, 2),
              })}
          {luot.boSotLoiNghiemTrong && ` · ${t('kpiAudit.nhatKy.boSotNt')}`}
        </p>
        {luot.ghiChu && <p className="m-0 mt-0.5 whitespace-pre-wrap break-words">{t('kpiAudit.form.ghiChu')}: {luot.ghiChu}</p>}
      </div>

      <HangKyTen className="mt-5" labels={[t('kpiAudit.inLuot.kyNguoiAudit'), t('kpiAudit.inLuot.kyDaiDienFarm'), t('kpiAudit.inLuot.kyQaQl')]} />
    </KhungPhieu>
  );
};

const KpiAuditLuotPreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id') ?? '';
  const luotQ = useLuotAudit(id);
  const nv = useGiamSatOptions();
  const cn_ = useNhaSoCheOptions(true);
  const luot = luotQ.data ?? null;

  const tenCoSo = luot ? (cn_.tenFarm.get(luot.idChiNhanh) ?? luot.idChiNhanh) : '';
  const tenNv = luot ? (nv.tenTheoId.get(luot.idNhanVien) ?? luot.idNhanVien) : '';
  const isLoading = luotQ.isPending || nv.isPending || cn_.isPending;
  const loi = !id
    ? t('kpiAudit.inLuot.khongHopLe')
    : luotQ.isError
      ? t('kpiAudit.inLuot.loiTai')
      : !isLoading && !luot
        ? t('kpiAudit.inLuot.khongCoDuLieu')
        : null;

  return (
    <PhieuInPage
      title={`${t('kpiAudit.inLuot.tieuDe')}${tenCoSo ? ` - ${tenCoSo}` : ''}`}
      mauKey="kpi-audit-luot"
      macDinh={MAC_DINH}
      tenFile={`phieu_audit_${luot?.ngay ?? id}`}
      duongDanVe="/quan-ly-nha-so-che/kpi-audit?tab=nhat-ky"
      duongDanGoc={id ? kpiAuditLuotPreviewUrl(id) : null}
      isLoading={isLoading}
      loi={loi}
      onRetry={luotQ.isError ? () => void luotQ.refetch() : undefined}
    >
      {luot && <NoiDungLuotIn luot={luot} tenCoSo={tenCoSo} tenNv={tenNv} />}
    </PhieuInPage>
  );
};

export default KpiAuditLuotPreviewPage;
