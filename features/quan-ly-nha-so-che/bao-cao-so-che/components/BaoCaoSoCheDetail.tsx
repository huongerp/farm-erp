import React, { useMemo, useState } from 'react';
import type { PhieuTomTatTrung } from '../core/form-mappers';
import { useTranslation } from 'react-i18next';
import { Copy, ChevronDown, Boxes, Layers, Lock, MessageSquare, Printer, Unlock, Users, Calculator, Package } from 'lucide-react';
import type { FarmBaoCaoSoChe } from '../core/types';
import { TRANG_THAI_BAO_CAO_SO_CHE } from '../core/types';
import { cn, formatDateTimeShort, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import GenericDrawer, { DRAWER_WIDTH_BAO_CAO_SO_CHE } from '../../../../components/shared/GenericDrawer';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import DetailFieldGrid from '../../../../components/shared/DetailFieldGrid';
import DetailToolbar, { type DetailToolbarAction } from '../../../../components/shared/DetailToolbar';
import { CONFIRM_YES } from '../../../../lib/button-labels';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useCopyBaoCaoSoCheToNextDay, useUpdateBaoCaoSoCheTrangThai } from '../hooks/use-bao-cao-so-che';
import { useGioTruChoNgay } from '../../tang-ca/hooks/use-gio-tru-cho';
import { useBaoCaoNhanCongList } from '../../bao-cao-nhan-cong/hooks/use-bao-cao-nhan-cong';
import { useDuBaoSlDongThungList } from '../../du-bao-sl-dong-thung/hooks/use-du-bao-sl-dong-thung';
import { usePhieuNhapPhamCapRef } from '../hooks/use-phieu-nhap-pham-cap-ref';
import { useKpiMucTieuCaiDat } from '../hooks/use-kpi-muc-tieu';
import { useMucThuongCaiDat } from '../hooks/use-muc-thuong';
import { mucTieuKpiTheoNgay } from '../core/kpi-muc-tieu-cai-dat';
import { mucThuongTheoNgay } from '../core/muc-thuong-cai-dat';
import BaoCaoNhanCongChuyenTable from '../../bao-cao-nhan-cong/components/BaoCaoNhanCongChuyenTable';
import DuBaoSlDongThungBangTinhTable from '../../du-bao-sl-dong-thung/components/DuBaoSlDongThungBangTinhTable';
import BaoCaoSoCheBcncKpiReadout from './BaoCaoSoCheBcncKpiReadout';
import BaoCaoKpiThuongDetailSection from '../../shared/kpi-thuong/BaoCaoKpiThuongDetailSection';
import { BaoCaoSoChePhamCapDetailTable } from './BaoCaoSoChePhamCapTables';
import { sumPhamCapDisplayTotals } from '../core/pham-cap-derived';
import ChonMauInDialog from './ChonMauInDialog';
import {
  bcscSoLieuColChiSo,
  bcscSoLieuColDvt,
  bcscSoLieuColGiaTri,
  bcscSoLieuColTt,
  bcscSoLieuTableClass,
  bcscSoLieuTdChiSo,
  bcscSoLieuTdDvt,
  bcscSoLieuTdGiaTri,
  bcscSoLieuTdTt,
  bcncColGhiChu,
  bcncTdGhiChu,
} from '../core/bcsc-so-lieu-table';
import {
  BCSC_KPI_STT_OFFSET,
  BCSC_SO_LIEU_STT_OFFSET,
  deriveDonViTinhSlipFromSoLieuMeta,
  mergeSoLieuMetaToForm,
  SO_LIEU_BUONG_ROW_DEFS,
  SO_LIEU_ROW_DVT_DEFAULT,
} from '../core/so-lieu-row-meta';
import {
  findBaoCaoNhanCongByBranchAndDate,
  findDuBaoSlDongThungByBranchAndDate,
  computeBaoCaoSoCheKpis,
  buildBaoCaoSoCheKpiThuongPresetSources,
  computeTyLeXuatKhauPct,
  enrichBaoCaoSoCheKpiThuongRows,
} from '../core/bcsc-kpi';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import BcscMetricListMobile from './BcscMetricListMobile';

interface Props {
  data: FarmBaoCaoSoChe;
  /** Danh sách tóm tắt để chặn trùng ngày × chi nhánh (xem `getBaoCaoSoCheTomTat`). */
  existingList: PhieuTomTatTrung[];
  onClose: () => void;
  onEdit?: (item: FarmBaoCaoSoChe) => void;
  onDelete?: (id: string) => void;
  onAfterCopyToNextDay?: (newItem: FarmBaoCaoSoChe) => void;
  canUpdate?: boolean;
  canDelete?: boolean;
  canCopyNextDay?: boolean;
  canToggleTrangThai?: boolean;
}

const BaoCaoSoCheDetail: React.FC<Props> = ({
  data,
  existingList,
  onClose,
  onEdit,
  onDelete,
  onAfterCopyToNextDay,
  canUpdate = true,
  canDelete = true,
  canCopyNextDay = true,
  canToggleTrangThai = false,
}) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const copyMutation = useCopyBaoCaoSoCheToNextDay();
  const trangThaiMutation = useUpdateBaoCaoSoCheTrangThai();
  const { data: bcncList = [] } = useBaoCaoNhanCongList();
  const { data: dbsdtList = [] } = useDuBaoSlDongThungList();

  const [showBcncDetail, setShowBcncDetail] = useState(false);
  const [showChonMauIn, setShowChonMauIn] = useState(false);
  const isMobile = useIsMobile();

  const soLieuMetaForm = useMemo(() => mergeSoLieuMetaToForm(data.so_lieu_row_meta), [data.so_lieu_row_meta]);
  const donViTinhKpi = useMemo(() => deriveDonViTinhSlipFromSoLieuMeta(soLieuMetaForm), [soLieuMetaForm]);
  const phamCapTotals = useMemo(
    () => sumPhamCapDisplayTotals(data.pham_cap ?? []),
    [data.pham_cap]
  );
  const tongThungQD = phamCapTotals.so_thung_quy_doi;
  const tongKg = phamCapTotals.tong_kg;

  const idChiNhanhStr = data.id_chi_nhanh != null ? String(data.id_chi_nhanh) : '';
  const { data: phieuNhapByPhamCap = {}, isLoading: phieuNhapRefLoading } = usePhieuNhapPhamCapRef(
    data.ngay,
    idChiNhanhStr
  );

  const bcnc = useMemo(
    () => findBaoCaoNhanCongByBranchAndDate(bcncList, data.ngay, idChiNhanhStr),
    [bcncList, data.ngay, idChiNhanhStr]
  );
  const { gioCho: gioChoChuoi } = useGioTruChoNgay(idChiNhanhStr, data.ngay);
  const kpis = useMemo(
    () => computeBaoCaoSoCheKpis(tongThungQD, bcnc, tongKg, data.tong_luong, gioChoChuoi),
    [tongThungQD, bcnc, tongKg, data.tong_luong, gioChoChuoi]
  );

  const dbsdtRecord = useMemo(
    () => findDuBaoSlDongThungByBranchAndDate(dbsdtList, data.ngay, idChiNhanhStr),
    [dbsdtList, data.ngay, idChiNhanhStr]
  );

  /**
   * Enrich 4 preset KPI rows with live-computed thực tế + đánh giá.
   * This ensures the detail always shows correct values regardless of what is stored in DB.
   */
  // Mục tiêu KPI theo cài đặt farm × ngày — giống form, để chi tiết không lệch mục tiêu với form.
  const { data: kpiMucTieuCaiDat } = useKpiMucTieuCaiDat();
  const mucTieuCaiDat = useMemo(
    () => mucTieuKpiTheoNgay(kpiMucTieuCaiDat, idChiNhanhStr, data.ngay),
    [kpiMucTieuCaiDat, idChiNhanhStr, data.ngay]
  );
  const { data: mucThuongCaiDat } = useMucThuongCaiDat();
  const mucThuong = useMemo(() => mucThuongTheoNgay(mucThuongCaiDat, data.ngay), [mucThuongCaiDat, data.ngay]);

  const kpiPresetSources = useMemo(
    () =>
      buildBaoCaoSoCheKpiThuongPresetSources(
        kpis,
        data.danh_gia_loi_qc_pct,
        computeTyLeXuatKhauPct(data.pham_cap, mucTieuCaiDat?.phamCapXuatKhau),
        dbsdtRecord,
        phamCapTotals.so_thung,
        mucTieuCaiDat,
        mucThuong
      ),
    [kpis, data.danh_gia_loi_qc_pct, data.pham_cap, dbsdtRecord, phamCapTotals.so_thung, mucTieuCaiDat, mucThuong]
  );

  const enrichedKpiRows = useMemo(() => {
    const rows = data.kpi_thuong ?? [];
    return enrichBaoCaoSoCheKpiThuongRows(rows, kpiPresetSources);
  }, [data.kpi_thuong, kpiPresetSources]);

  const renderFooter = (
    <DetailDrawerFooter
      onClose={onClose}
      canUpdate={canUpdate}
      canDelete={canDelete}
      onEdit={onEdit ? () => { onEdit(data);
              onClose(); } : undefined}
      onDelete={onDelete ? () => { onDelete(data.id);
              onClose(); } : undefined}
    />
  );

  const toolbarActions: DetailToolbarAction[] = [
    {
      label: t('baoCaoSoChe.detail.printReport'),
      icon: <Printer size={16} />,
      variant: 'primary',
      onClick: () => setShowChonMauIn(true),
    },
  ];
  if (canCopyNextDay) {
    toolbarActions.push({
      label: t('baoCaoSoChe.detail.copyNextDay'),
      icon: <Copy size={16} />,
      variant: 'outline',
      disabled: copyMutation.isPending || trangThaiMutation.isPending,
      onClick: () => {
        copyMutation.mutate(
          { source: data, existingList },
          {
            onSuccess: (newItem) => {
              onAfterCopyToNextDay?.(newItem);
            },
          }
        );
      },
    });
  }
  if (canToggleTrangThai) {
    const locked = data.trang_thai === TRANG_THAI_BAO_CAO_SO_CHE.KHOA;
    toolbarActions.push({
      label: locked ? t('baoCaoSoChe.detail.toggleUnlock') : t('baoCaoSoChe.detail.toggleLock'),
      icon: locked ? <Unlock size={16} /> : <Lock size={16} />,
      variant: 'outline',
      disabled: trangThaiMutation.isPending || copyMutation.isPending,
      onClick: () => {
        if (locked) {
          confirm({
            title: t('baoCaoSoChe.confirmUnlockTitle'),
            message: t('baoCaoSoChe.confirmUnlockMessage'),
            variant: 'warning',
            confirmText: CONFIRM_YES(),
            onConfirm: () => {
              trangThaiMutation.mutate({
                id: data.id,
                trang_thai: TRANG_THAI_BAO_CAO_SO_CHE.MO,
              });
            },
          });
        } else {
          confirm({
            title: t('baoCaoSoChe.confirmLockTitle'),
            message: t('baoCaoSoChe.confirmLockMessage'),
            variant: 'warning',
            confirmText: CONFIRM_YES(),
            onConfirm: () => {
              trangThaiMutation.mutate({
                id: data.id,
                trang_thai: TRANG_THAI_BAO_CAO_SO_CHE.KHOA,
              });
            },
          });
        }
      },
    });
  }

  return (
    <GenericDrawer
      title={t('baoCaoSoChe.detail.title')}
      subtitle={[formatYmdToDisplay(data.ngay), data.ten_chi_nhanh].filter(Boolean).join(' · ')}
      icon={<Layers className="text-emerald-600" size={22} />}
      onClose={onClose}
      maxWidthClass={DRAWER_WIDTH_BAO_CAO_SO_CHE}
      footer={renderFooter}
    >
      <div className="space-y-4 pb-2">
        {toolbarActions.length > 0 && (
          <DetailToolbar actions={toolbarActions} className="bg-card rounded-xl border border-border" />
        )}
        <DetailSection title={t('baoCaoSoChe.detail.sectionOverview')} icon={<Layers size={14} />} variant="primary">
          <DetailFieldGrid cols={2}>
            <DetailField label={t('baoCaoSoChe.form.ngay')} value={formatYmdToDisplay(data.ngay)} />
            <DetailField label={t('baoCaoSoChe.form.branch')} value={data.ten_chi_nhanh ?? '—'} />
            <DetailField
              label={t('baoCaoSoChe.store.colTrangThai')}
              value={
                <span
                  className={cn(
                    'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium tabular-nums',
                    data.trang_thai === TRANG_THAI_BAO_CAO_SO_CHE.KHOA
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100'
                      : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100'
                  )}
                >
                  {data.trang_thai === TRANG_THAI_BAO_CAO_SO_CHE.KHOA
                    ? t('baoCaoSoChe.trangThai.khoa')
                    : t('baoCaoSoChe.trangThai.mo')}
                </span>
              }
            />
            <DetailField label={t('baoCaoSoChe.store.colNguoiTao')} value={data.ten_nguoi_tao ?? '—'} />
            <DetailField label={t('baoCaoSoChe.store.colTgTao')} value={formatDateTimeShort(data.tg_tao)} />
            <DetailField label={t('baoCaoSoChe.store.colUpdated')} value={formatDateTimeShort(data.tg_cap_nhat)} />
          </DetailFieldGrid>
        </DetailSection>

        <DetailSection title={t('baoCaoSoChe.form.ghiChuPhieu')} icon={<MessageSquare size={14} />} variant="primary">
          {data.ghi_chu?.trim() ? (
            <div className="whitespace-pre-wrap text-body-sm text-foreground leading-relaxed">{data.ghi_chu}</div>
          ) : (
            <p className="text-sm text-muted-foreground">—</p>
          )}
        </DetailSection>

        <DetailSection
          title={t('baoCaoSoChe.form.sectionBcncTitle')}
          icon={<Users size={14} />}
          variant="primary"
          action={
            bcnc ? (
              <button
                type="button"
                onClick={() => setShowBcncDetail((v) => !v)}
                className={cn(
                  'size-6 inline-flex items-center justify-center rounded-md border transition-colors',
                  showBcncDetail
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-muted/40 text-muted-foreground hover:border-primary/30 hover:text-primary'
                )}
                title={showBcncDetail ? t('baoCaoSoChe.detail.hideBcncTable') : t('baoCaoSoChe.detail.showBcncTable')}
                aria-expanded={showBcncDetail}
              >
                <ChevronDown size={13} className={cn('transition-transform', showBcncDetail && 'rotate-180')} />
              </button>
            ) : undefined
          }
        >
          <BaoCaoSoCheBcncKpiReadout
            variant="bcnc"
            ngay={data.ngay}
            idChiNhanh={idChiNhanhStr}
            tongThungQD={tongThungQD}
            tongKg={tongKg}
            tongLuong={data.tong_luong}
            bcncList={bcncList}
            gioChoChuoi={gioChoChuoi}
            donViTinh={donViTinhKpi}
          />
          {showBcncDetail && bcnc && (
            <div className="mt-3 pt-3 border-t border-border/60">
              <p className="text-caption font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                {t('baoCaoNhanCong.form.sectionChuyen')}
              </p>
              <BaoCaoNhanCongChuyenTable data={bcnc} />
            </div>
          )}
        </DetailSection>

        <DetailSection title={t('baoCaoSoChe.form.sectionSoCheTitle')} icon={<Layers size={14} />} variant="primary">
          {isMobile ? (
            <div className="rounded-xl border border-border bg-card px-3">
              <BcscMetricListMobile
                items={SO_LIEU_BUONG_ROW_DEFS.map((def, idx) => {
                  const meta = soLieuMetaForm[def.key];
                  return {
                    key: def.key,
                    stt: BCSC_SO_LIEU_STT_OFFSET + idx + 1,
                    label: t(def.labelKey),
                    value: data[def.key] == null ? t('baoCaoSoChe.qc.chuaDatKiemTra') : formatNumberVN(data[def.key] as number),
                    dvt: meta.don_vi_tinh_phu?.trim() || SO_LIEU_ROW_DVT_DEFAULT,
                    ghiChu: meta.ghi_chu,
                  };
                })}
              />
            </div>
          ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-muted/10">
            <table className={bcscSoLieuTableClass}>
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className={`text-center px-1 py-2 font-medium text-xs whitespace-nowrap ${bcscSoLieuColTt}`}>
                    {t('baoCaoSoChe.readout.colTt')}
                  </th>
                  <th className={`text-left px-2 py-2 font-medium text-xs ${bcscSoLieuColChiSo}`}>
                    {t('baoCaoSoChe.readout.colChiSo')}
                  </th>
                  <th className={`text-right px-1 py-2 font-medium text-xs ${bcscSoLieuColGiaTri}`}>
                    {t('baoCaoSoChe.readout.colGiaTri')}
                  </th>
                  <th className={`text-left px-1 py-2 font-medium text-xs ${bcscSoLieuColDvt}`}>
                    {t('baoCaoSoChe.readout.colDvtDong')}
                  </th>
                  <th className={`text-left px-2 py-2 font-medium text-xs ${bcncColGhiChu}`}>
                    {t('baoCaoSoChe.readout.colGhiChu')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {SO_LIEU_BUONG_ROW_DEFS.map((def, idx) => {
                  const val = data[def.key] as number | null;
                  const meta = soLieuMetaForm[def.key];
                  const dvtDong = meta.don_vi_tinh_phu?.trim() || SO_LIEU_ROW_DVT_DEFAULT;
                  const ghi = meta.ghi_chu?.trim();
                  return (
                    <tr key={def.key} className="border-b border-border/80 last:border-b-0">
                      <td className={`${bcscSoLieuTdTt} font-medium text-muted-foreground tabular-nums text-xs`}>
                        {BCSC_SO_LIEU_STT_OFFSET + idx + 1}
                      </td>
                      <td className={`${bcscSoLieuTdChiSo} text-muted-foreground text-xs leading-snug`}>
                        {t(def.labelKey)}
                      </td>
                      <td className={`${bcscSoLieuTdGiaTri} text-xs font-medium tabular-nums text-right`}>
                        {val == null ? (
                          <span className="text-amber-600 dark:text-amber-400" title={t('baoCaoSoChe.qc.chuaDatKiemTraTitle')}>
                            {t('baoCaoSoChe.qc.chuaDatKiemTra')}
                          </span>
                        ) : (
                          formatNumberVN(val)
                        )}
                      </td>
                      <td className={`${bcscSoLieuTdDvt} text-xs text-muted-foreground whitespace-nowrap`}>
                        {dvtDong}
                      </td>
                      <td className={`${bcncTdGhiChu} text-xs text-muted-foreground font-normal`}>
                        {ghi ? (
                          <p className="whitespace-pre-wrap text-sm leading-snug m-0">{ghi}</p>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </DetailSection>

        <DetailSection title={t('baoCaoSoChe.form.sectionPhamCapTitle')} icon={<Package size={14} />} variant="primary">
          <BaoCaoSoChePhamCapDetailTable
            rows={data.pham_cap}
            phieuNhapByPhamCap={phieuNhapByPhamCap}
            phieuNhapRefLoading={phieuNhapRefLoading}
          />
        </DetailSection>

        <DetailSection title={t('baoCaoSoChe.form.sectionNsLuongTitle')} icon={<Calculator size={14} />} variant="primary">
          <BaoCaoSoCheBcncKpiReadout
            variant="kpi"
            ngay={data.ngay}
            idChiNhanh={idChiNhanhStr}
            tongThungQD={tongThungQD}
            tongKg={tongKg}
            tongLuong={data.tong_luong}
            bcncList={bcncList}
            gioChoChuoi={gioChoChuoi}
            donViTinh={donViTinhKpi}
            sttOffset={BCSC_KPI_STT_OFFSET}
          />
        </DetailSection>

        <BaoCaoKpiThuongDetailSection rows={enrichedKpiRows} i18nPrefix="baoCaoSoChe.kpiThuong" />

        {dbsdtRecord && (
          <DetailSection
            title={t('duBaoSlDongThung.form.sectionBangTinh')}
            icon={<Boxes size={14} />}
            variant="primary"
          >
            <DuBaoSlDongThungBangTinhTable data={dbsdtRecord} />
          </DetailSection>
        )}
      </div>
      {showChonMauIn && <ChonMauInDialog idPhieu={data.id} onClose={() => setShowChonMauIn(false)} />}
      </GenericDrawer>
  );
};

export default BaoCaoSoCheDetail;
