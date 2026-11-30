import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import { TRANG_THAI } from '../../../../lib/constants';
import { cn, formatNumberVN } from '../../../../lib/utils';
import { KPI_MAX_DONG } from '../services/phan-anh-khach-hang-service';
import { tongHopTheoDonVi, tongHopTheoLoaiLoi, type DonViGoc, type XepLoai } from '../core/kpi';
import { LOAI_DON_VI_LABEL_KEY } from '../core/constants';
import { usePakhBaoCao } from '../hooks/use-pakh-bao-cao';
import KyBaoCaoToolbar from './KyBaoCaoToolbar';

const XEP_LOAI_CLASS: Record<XepLoai, string> = {
  dat_chuan: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  can_khac_phuc: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  canh_bao_do: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
};

const pct = (v: number) => `${formatNumberVN(v * 100, { maxFractionDigits: 2 })}%`;
const TH = 'px-3 py-2 text-xs font-semibold text-muted-foreground text-left whitespace-nowrap';
const TD = 'px-3 py-2 text-sm';

const KpiFarmTab: React.FC = () => {
  const { t } = useTranslation();
  const bc = usePakhBaoCao();

  const donViCoDinh = useMemo<DonViGoc[]>(() => {
    // Người xem theo chi nhánh chỉ thấy farm của mình (dòng Vận tải / Khách quan không thuộc phạm vi của họ).
    const allowed = new Set(bc.phamVi.chiNhanhIds.map(String));
    const farms: DonViGoc[] = bc.branches
      .filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG)
      .filter((b) => !bc.phamVi.gioiHan || allowed.has(b.id))
      .sort((a, b) => a.ten_chi_nhanh.localeCompare(b.ten_chi_nhanh, 'vi'))
      .map((b) => ({ loai_don_vi: 'farm', id_chi_nhanh: b.id, ten: b.ten_chi_nhanh }));
    if (bc.phamVi.gioiHan) return farms;
    return [
      ...farms,
      { loai_don_vi: 'van_tai_cang', id_chi_nhanh: null, ten: t(LOAI_DON_VI_LABEL_KEY.van_tai_cang) },
      { loai_don_vi: 'khach_quan', id_chi_nhanh: null, ten: t(LOAI_DON_VI_LABEL_KEY.khach_quan) },
    ];
  }, [bc.branches, bc.phamVi, t]);

  const donVi = useMemo(() => tongHopTheoDonVi(bc.dong, bc.nguongPct, donViCoDinh), [bc.dong, bc.nguongPct, donViCoDinh]);
  const loaiLoi = useMemo(
    () =>
      tongHopTheoLoaiLoi(
        bc.dong,
        bc.danhMuc.filter((d) => d.loai === 'loai_loi' && d.dang_dung).map((d) => ({ id: d.id, ten: d.ten }))
      ),
    [bc.dong, bc.danhMuc]
  );

  return (
    <div className="flex flex-col h-full">
      <KyBaoCaoToolbar preset={bc.preset} customFrom={bc.customFrom} customEnd={bc.customEnd} onChange={bc.setKy} />
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar print:overflow-visible">
        <div className="p-3 sm:p-4 pb-4 space-y-4">
          {bc.isError ? (
            <p className="text-sm text-destructive">{t('phanAnhKhachHang.loadError')}</p>
          ) : bc.isLoading ? (
            <LoadingSpinnerWithText text={t('common.loading')} centered />
          ) : bc.dong.length === 0 ? (
            <EmptyState title={t('phanAnhKhachHang.kpi.noData')} description={t('phanAnhKhachHang.kpi.noDataHint')} />
          ) : (
            <>
              {bc.catBot && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
                  {t('phanAnhKhachHang.kpi.catBot', { n: KPI_MAX_DONG })}
                </div>
              )}

              <section className="rounded-xl border border-border bg-card overflow-hidden">
                <h3 className="px-4 py-3 text-sm font-semibold text-primary border-b border-border">
                  {t('phanAnhKhachHang.kpi.bang1')}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted/40">
                      <tr>
                        <th className={TH}>{t('phanAnhKhachHang.kpi.donVi')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.soVu')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.tongThungXuat')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.tongThungLoi')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.tyLe')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.boiThuong')}</th>
                        <th className={TH}>{t('phanAnhKhachHang.kpi.danhGia')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {donVi.rows.map((r) => (
                        <tr key={r.key} className="border-t border-border/60">
                          <td className={cn(TD, 'font-medium')}>
                            {r.ten || t(LOAI_DON_VI_LABEL_KEY[r.loai_don_vi])}
                          </td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{r.so_vu}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(r.thung_xuat, { maxFractionDigits: 0 })}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(r.thung_loi, { maxFractionDigits: 0 })}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{pct(r.ty_le_loi)}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(r.boi_thuong_usd, { maxFractionDigits: 2 })}</td>
                          <td className={TD}>
                            <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap', XEP_LOAI_CLASS[r.xep_loai])}>
                              {t(`phanAnhKhachHang.xepLoai.${r.xep_loai}`)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-border bg-muted/30 font-semibold">
                        <td className={TD}>{t('phanAnhKhachHang.kpi.tongCong')}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{donVi.tong.so_vu}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(donVi.tong.thung_xuat, { maxFractionDigits: 0 })}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(donVi.tong.thung_loi, { maxFractionDigits: 0 })}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{pct(donVi.tong.ty_le_loi)}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(donVi.tong.boi_thuong_usd, { maxFractionDigits: 2 })}</td>
                        <td className={TD} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="px-4 py-2 text-xs text-muted-foreground border-t border-border/60">
                  {t('phanAnhKhachHang.kpi.nguongGhiChu', { pct: formatNumberVN(bc.nguongPct, { maxFractionDigits: 2 }) })}
                </p>
              </section>

              <section className="rounded-xl border border-border bg-card overflow-hidden">
                <h3 className="px-4 py-3 text-sm font-semibold text-primary border-b border-border">
                  {t('phanAnhKhachHang.kpi.bang2')}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted/40">
                      <tr>
                        <th className={TH}>{t('phanAnhKhachHang.col.loaiLoi')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.soVu')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.thungLoi')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.tyTrong')}</th>
                        <th className={cn(TH, 'text-right')}>{t('phanAnhKhachHang.kpi.boiThuong')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loaiLoi.rows.map((r) => (
                        <tr key={r.key} className="border-t border-border/60">
                          <td className={cn(TD, 'font-medium')}>{r.ten || '—'}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{r.so_vu}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(r.thung_loi, { maxFractionDigits: 0 })}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{pct(r.ty_trong)}</td>
                          <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(r.boi_thuong_usd, { maxFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-border bg-muted/30 font-semibold">
                        <td className={TD}>{t('phanAnhKhachHang.kpi.tongCong')}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{loaiLoi.tong.so_vu}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(loaiLoi.tong.thung_loi, { maxFractionDigits: 0 })}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{pct(loaiLoi.tong.ty_trong)}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{formatNumberVN(loaiLoi.tong.boi_thuong_usd, { maxFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default KpiFarmTab;
