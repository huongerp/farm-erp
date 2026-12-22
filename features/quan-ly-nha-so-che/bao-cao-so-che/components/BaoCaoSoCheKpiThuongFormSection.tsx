import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Plus, Trash2 } from 'lucide-react';
import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type UseFormSetValue,
} from 'react-hook-form';
import Input from '../../../../components/ui/Input';
import NumberInput from '../../../../components/ui/NumberInput';
import FormSection from '../../../../components/shared/FormSection';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { cn, formatDate, formatNumberVN } from '../../../../lib/utils';
import { computeKpiPhanTram, KPI_COT_THUONG_THEM, sumCotKpiThuong } from '../../shared/kpi-thuong/types';
import { defaultKpiThuongFormRow } from '../../shared/kpi-thuong/form-mappers';
import type { KpiThuongFormRow } from '../../shared/kpi-thuong/types';
import type { BaoCaoSoCheFormValues } from '../core/schema';
import type { BcscKpiThuongPresetSource } from '../core/bcsc-kpi';
import { resolveBcscPresetKpiDerivedFields } from '../core/bcsc-kpi';
import { computeBcscThuongTheoCongThuc } from '../core/kpi-thuong-cong-thuc';
import { BCSC_KPI_THUONG_PRESETS } from '../core/kpi-thuong-presets';

/** Số hàng preset cố định (NS, lỗi, thùng xuất khẩu, thu hồi). */
const PRESET_COUNT = BCSC_KPI_THUONG_PRESETS.length;

const DANH_GIA_DAT = 'Đạt';
const DANH_GIA_KHONG_DAT = 'Không đạt';

/** Badge màu cho cột Đánh giá */
export function DanhGiaKpiBadge({ value }: { value: string | null | undefined }) {
  if (!value?.trim()) return <span className="text-muted-foreground text-xs opacity-50">—</span>;
  if (value === DANH_GIA_DAT) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 whitespace-nowrap">
        {value}
      </span>
    );
  }
  if (value === DANH_GIA_KHONG_DAT) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 whitespace-nowrap">
        {value}
      </span>
    );
  }
  return <span className="text-xs">{value}</span>;
}

/** Ô có nhãn nhỏ phía trên trong thẻ mobile; `readOnly` = số tự tính, nền xám nhạt. */
function KpiMobileField({
  label,
  readOnly = false,
  className,
  children,
}: {
  label: string;
  readOnly?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="mb-1 text-caption text-muted-foreground">{label}</div>
      {readOnly ? (
        <div className="flex min-h-10 items-center rounded-lg bg-muted/40 px-2.5 py-1.5 text-sm tabular-nums">
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

interface Props {
  control: Control<BaoCaoSoCheFormValues>;
  setValue: UseFormSetValue<BaoCaoSoCheFormValues>;
  i18nPrefix: string;
  /**
   * 4 nguồn tự tính cho 4 hàng preset (index 0 → NS sơ chế, 1 → lỗi QC, 2 → số lượng thùng xuất khẩu,
   * 3 → tỷ lệ thu hồi cho thưởng vượt công nhân).
   */
  presetSources: readonly BcscKpiThuongPresetSource[];
  disabled?: boolean;
  /** Ngày hiệu lực của mục tiêu cài đặt đang áp (dòng Năng suất / Lỗi khoá theo cài đặt). */
  mucTieuApDungTu?: string | null;
}

const BaoCaoSoCheKpiThuongFormSection: React.FC<Props> = ({
  control,
  setValue,
  i18nPrefix,
  presetSources,
  disabled = false,
  mucTieuApDungTu = null,
}) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const k = (s: string) => t(`${i18nPrefix}.${s}`);

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'kpi_thuong',
  });

  const kpiRows = useWatch({ control, name: 'kpi_thuong' }) as KpiThuongFormRow[] | undefined;
  const presetMucTieuKey = (kpiRows ?? [])
    .slice(0, PRESET_COUNT)
    .map((r) => r?.muc_tieu ?? '')
    .join('\0');

  /* ── Tự động đồng bộ thực tế + đánh giá cho các hàng preset ── */
  useEffect(() => {
    const rows = kpiRows ?? [];
    presetSources.forEach((source, index) => {
      if (index >= PRESET_COUNT) return;
      const { thucTeStr, mucTieuStr, phanTram, danhGia, tyLeDat } = resolveBcscPresetKpiDerivedFields(
        source,
        rows[index]?.muc_tieu ?? null
      );
      // Thưởng QL / nhóm tỉa / nhóm CP theo quy chế — lưu DB khớp với số hiển thị
      const thuong = computeBcscThuongTheoCongThuc(index, tyLeDat, source.mucThuong, source.thucTeValue, source.nguongDat);
      for (const [key, value] of Object.entries(thuong) as [keyof typeof thuong, number][]) {
        setValue(`kpi_thuong.${index}.${key}`, value, { shouldDirty: false, shouldTouch: false });
      }
      if (source.tenHangMuc && rows[index]?.ten_hang_muc !== source.tenHangMuc) {
        setValue(`kpi_thuong.${index}.ten_hang_muc`, source.tenHangMuc, { shouldDirty: false, shouldTouch: false });
      }
      if (source.donViTinh) {
        setValue(`kpi_thuong.${index}.don_vi_tinh`, source.donViTinh, { shouldDirty: false, shouldTouch: false });
      }
      if ('mucTieuValue' in source) {
        // Tỷ lệ thu hồi: mục tiêu = số thùng dự báo ĐBĐT (tự lấy), % = chênh lệch so mục tiêu.
        setValue(`kpi_thuong.${index}.muc_tieu`, mucTieuStr, { shouldDirty: false, shouldTouch: false });
        setValue(`kpi_thuong.${index}.phan_tram`, phanTram, { shouldDirty: false, shouldTouch: false });
      } else if (mucTieuStr != null && mucTieuStr !== (rows[index]?.muc_tieu ?? null)) {
        // Mục tiêu theo cài đặt farm × ngày hiệu lực → ghi đè số nhập tay để lưu khớp.
        setValue(`kpi_thuong.${index}.muc_tieu`, mucTieuStr, { shouldDirty: false, shouldTouch: false });
      }
      if (thucTeStr == null) {
        // Dòng tự tính (xuất khẩu / thu hồi) chưa có số phẩm cấp → xoá số cũ để khỏi lẫn đơn vị.
        if (source.tenHangMuc) {
          setValue(`kpi_thuong.${index}.thuc_te`, null, { shouldDirty: false, shouldTouch: false });
          setValue(`kpi_thuong.${index}.phan_tram`, null, { shouldDirty: false, shouldTouch: false });
        }
        return;
      }
      setValue(`kpi_thuong.${index}.thuc_te`, thucTeStr, { shouldDirty: false, shouldTouch: false });
      if (phanTram != null) {
        setValue(`kpi_thuong.${index}.phan_tram`, phanTram, { shouldDirty: false, shouldTouch: false });
      }
      setValue(`kpi_thuong.${index}.danh_gia`, danhGia, { shouldDirty: false, shouldTouch: false });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- kpiRows đọc từ closure khi presetSources / presetMucTieuKey đổi
  }, [presetSources, presetMucTieuKey, setValue]);

  const tongTienThuong = sumCotKpiThuong(kpiRows, 'tien_thuong');

  const rowsNode = fields.map((field, index) => {
                const isPreset = index < PRESET_COUNT;
                const source = isPreset ? presetSources[index] : null;
                const row = (kpiRows ?? [])[index];

                const presetDerived = isPreset
                  ? resolveBcscPresetKpiDerivedFields(source!, row?.muc_tieu ?? null)
                  : null;

                /* Thực tế hiển thị cho hàng preset — lấy thẳng từ nguồn tính, không qua form state */
                const thucTeDisplay = isPreset
                  ? presetDerived!.thucTeStr != null
                    ? formatNumberVN(Math.round(Number(presetDerived!.thucTeStr) * 10000) / 10000)
                    : '—'
                  : null;

                /* Mục tiêu cố định theo quy chế (thùng xuất khẩu 85%) hoặc tự lấy từ ĐBĐT (thu hồi) → chỉ đọc */
                const mucTieuAuto =
                  isPreset &&
                  source != null &&
                  ('mucTieuValue' in source || (!!source.tenHangMuc && presetDerived!.mucTieuStr != null));
                /* Mục tiêu theo cài đặt (super admin cài theo farm × ngày hiệu lực) → chỉ đọc */
                const mucTieuCaiDat = isPreset && !mucTieuAuto && presetDerived!.mucTieuStr != null;
                const mucTieuDisplay = mucTieuAuto || mucTieuCaiDat
                  ? presetDerived!.mucTieuStr != null
                    ? formatNumberVN(Number(presetDerived!.mucTieuStr))
                    : '—'
                  : null;

                const danhGiaPreset = isPreset ? presetDerived!.danhGia : null;
                /* Cột thưởng tự tính theo quy chế → chỉ đọc (dòng thêm tay vẫn nhập) */
                const thuongCongThuc = source
                  ? computeBcscThuongTheoCongThuc(index, presetDerived!.tyLeDat, source.mucThuong, source.thucTeValue, source.nguongDat)
                  : {};
                const pctPreset = isPreset
                  ? presetDerived!.phanTram
                  : computeKpiPhanTram(row?.muc_tieu, row?.thuc_te);

                const cHangMuc = (
                  <>
                      {isPreset ? (
                        <span className="text-xs text-foreground leading-snug">{row?.ten_hang_muc || '—'}</span>
                      ) : (
                        <Controller
                          name={`kpi_thuong.${index}.ten_hang_muc`}
                          control={control}
                          render={({ field: f }) => (
                            <Input {...f} value={f.value ?? ''} className="text-xs w-full min-w-[8rem]" placeholder="—" disabled={disabled} />
                          )}
                        />
                      )}
                  </>
                );
                const cDvt = (
                  <>
                      {isPreset ? (
                        <span className="text-xs text-muted-foreground">{source?.donViTinh || row?.don_vi_tinh || '—'}</span>
                      ) : (
                        <Controller
                          name={`kpi_thuong.${index}.don_vi_tinh`}
                          control={control}
                          render={({ field: f }) => (
                            <Input {...f} value={f.value ?? ''} className="text-xs w-full" placeholder="—" disabled={disabled} />
                          )}
                        />
                      )}
                  </>
                );
                const cMucTieu = (
                  <>
                      {mucTieuAuto ? (
                        <div className="flex flex-col leading-tight">
                          <span className={cn(
                            'text-xs tabular-nums font-medium',
                            mucTieuDisplay === '—' ? 'text-muted-foreground opacity-50' : 'text-foreground'
                          )}>
                            {mucTieuDisplay}
                          </span>
                          {source?.nguongDat != null ? (
                            <span className="text-caption text-muted-foreground whitespace-nowrap">
                              {t('baoCaoSoChe.caiDatKpi.datTu', { nguong: formatNumberVN(source.nguongDat) })}
                            </span>
                          ) : null}
                        </div>
                      ) : mucTieuCaiDat ? (
                        <div className="flex flex-col leading-tight">
                          <span className="text-xs tabular-nums font-medium text-foreground">{mucTieuDisplay}</span>
                          {mucTieuApDungTu ? (
                            <span className="text-caption text-muted-foreground whitespace-nowrap">
                              {t('baoCaoSoChe.caiDatKpi.theoCaiDatTu', { ngay: formatDate(mucTieuApDungTu) })}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <Controller
                          name={`kpi_thuong.${index}.muc_tieu`}
                          control={control}
                          render={({ field: f }) => (
                            <Input
                              {...f}
                              value={f.value ?? ''}
                              className="text-xs w-full tabular-nums"
                              placeholder="—"
                              disabled={disabled}
                            />
                          )}
                        />
                      )}
                  </>
                );
                const cThucTe = (
                  <>
                      {isPreset ? (
                        <span className={cn(
                          'text-xs tabular-nums font-medium',
                          thucTeDisplay === '—' ? 'text-muted-foreground opacity-50' : 'text-foreground'
                        )}>
                          {thucTeDisplay}
                        </span>
                      ) : (
                        <Controller
                          name={`kpi_thuong.${index}.thuc_te`}
                          control={control}
                          render={({ field: f }) => (
                            <Input {...f} value={f.value ?? ''} className="text-xs w-full" placeholder="—" disabled={disabled} />
                          )}
                        />
                      )}
                  </>
                );
                const cPct = (
                  <>
                      {pctPreset == null
                        ? <span className="opacity-40">—</span>
                        : `${formatNumberVN(pctPreset)}%`}
                  </>
                );
                const cDanhGia = (
                  <>
                      {isPreset ? (
                        <DanhGiaKpiBadge value={danhGiaPreset} />
                      ) : (
                        <Controller
                          name={`kpi_thuong.${index}.danh_gia`}
                          control={control}
                          render={({ field: f }) => (
                            <Input {...f} value={f.value ?? ''} className="text-xs w-full" placeholder="—" disabled={disabled} />
                          )}
                        />
                      )}
                  </>
                );
                const cTienThuong = (
                  <>
                      <Controller
                        name={`kpi_thuong.${index}.tien_thuong`}
                        control={control}
                        render={({ field: f }) => (
                          <NumberInput
                            value={f.value ?? 0}
                            onChange={f.onChange}
                            min={-1e15}
                            max={1e15}
                            maxFractionDigits={0}
                            showZeroFormatted
                            className="w-full text-right"
                            disabled={disabled}
                          />
                        )}
                      />
                  </>
                );
                const cGhiChu = (
                  <>
                      <Controller
                        name={`kpi_thuong.${index}.ghi_chu`}
                        control={control}
                        render={({ field: f }) => (
                          <Input {...f} value={f.value ?? ''} className="text-xs w-full min-w-[5rem]" placeholder="—" disabled={disabled} />
                        )}
                      />
                  </>
                );
                const cXoa = (
                  <>
                      {!isPreset && !disabled && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                          title={t('common.delete')}
                          aria-label={t('common.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                  </>
                );
                const cExtra = (c: (typeof KPI_COT_THUONG_THEM)[number]) => (
                  <>
                        {thuongCongThuc[c.key] != null ? (
                          <span
                            className={cn(
                              'block text-right text-xs tabular-nums font-medium py-2',
                              thuongCongThuc[c.key]! < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
                            )}
                          >
                            {formatNumberVN(thuongCongThuc[c.key]!)}
                          </span>
                        ) : (
                        <Controller
                          name={`kpi_thuong.${index}.${c.key}`}
                          control={control}
                          render={({ field: f }) => (
                            <NumberInput
                              value={f.value ?? 0}
                              onChange={f.onChange}
                              min={-1e15}
                              max={1e15}
                              maxFractionDigits={0}
                              showZeroFormatted
                              className="w-full text-right"
                              disabled={disabled}
                            />
                          )}
                        />
                        )}
                  </>
                );

                if (isMobile) {
                  const mucTieuRo = mucTieuAuto || mucTieuCaiDat;
                  return (
                    <div key={field.id} className="bg-card rounded-xl border border-border p-3.5 space-y-3">
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-1.5 text-caption font-semibold tabular-nums text-muted-foreground">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 text-caption text-muted-foreground">{k('colHangMuc')}</div>
                          {cHangMuc}
                        </div>
                        {cXoa}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <KpiMobileField label={k('colDvt')} readOnly={isPreset}>{cDvt}</KpiMobileField>
                        <KpiMobileField label={k('colMucTieu')} readOnly={mucTieuRo}>{cMucTieu}</KpiMobileField>
                        <KpiMobileField label={k('colThucTe')} readOnly={isPreset}>{cThucTe}</KpiMobileField>
                        <KpiMobileField label={k('colPhanTram')} readOnly>{cPct}</KpiMobileField>
                        <KpiMobileField label={k('colDanhGia')} readOnly={isPreset}>{cDanhGia}</KpiMobileField>
                        <KpiMobileField label={k('colTienThuong')}>{cTienThuong}</KpiMobileField>
                        {KPI_COT_THUONG_THEM.map((c) => (
                          <KpiMobileField key={c.key} label={k(c.labelKey)} readOnly={thuongCongThuc[c.key] != null}>
                            {cExtra(c)}
                          </KpiMobileField>
                        ))}
                        <KpiMobileField label={k('colGhiChu')} className="col-span-2">{cGhiChu}</KpiMobileField>
                      </div>
                    </div>
                  );
                }

                return (
                  <tr key={field.id} className="border-b border-border/80">
                    <td className="px-1 py-2 text-center tabular-nums text-muted-foreground align-top text-xs">
                      {index + 1}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      {cHangMuc}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      {cDvt}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      {cMucTieu}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      {cThucTe}
                    </td>
                    <td className="px-2 py-2 align-top text-right tabular-nums text-xs text-muted-foreground">
                      {cPct}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      {cDanhGia}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      {cTienThuong}
                    </td>
                    {KPI_COT_THUONG_THEM.map((c) => (
                      <td key={c.key} className="px-2 py-1.5 align-top">
                        {cExtra(c)}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 align-top">
                      {cGhiChu}
                    </td>
                    <td className="px-1 py-1.5 align-top text-center">
                      {cXoa}
                    </td>
                  </tr>
                );
  });

  return (
    <FormSection title={k('sectionTitle')} icon={<Award size={14} />} variant="primary">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="text-xs text-muted-foreground">{k('hint')}</p>
        {!disabled && (
          <button
            type="button"
            onClick={() => append(defaultKpiThuongFormRow() as never)}
            className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-border hover:bg-muted/50"
          >
            <Plus size={13} /> {k('addRow')}
          </button>
        )}
      </div>

      {isMobile ? (
        <div className="space-y-2.5">
          {fields.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{k('empty')}</p>
          ) : (
            rowsNode
          )}
          {fields.length > 0 && (
            <div className="rounded-xl border border-primary/30 bg-primary/10 p-3.5 dark:bg-primary/15">
              <div className="mb-2 text-sm font-bold text-primary">{k('rowTongThuong')}</div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <div className="mb-1 text-caption text-muted-foreground">{k('colTienThuong')}</div>
                  <div className="font-bold tabular-nums text-primary">{formatNumberVN(tongTienThuong)}</div>
                </div>
                {KPI_COT_THUONG_THEM.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <div className="mb-1 text-caption text-muted-foreground">{k(c.labelKey)}</div>
                    <div className="font-bold tabular-nums text-primary">
                      {formatNumberVN(sumCotKpiThuong(kpiRows, c.key))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm min-w-[80rem]">
          <thead>
            <tr className="bg-muted/50 border-b border-border">
              <th className="text-center px-1 py-2 font-medium w-10">{k('colTt')}</th>
              <th className="text-left px-2 py-2 font-medium min-w-[9rem]">{k('colHangMuc')}</th>
              <th className="text-left px-2 py-2 font-medium w-[5rem]">{k('colDvt')}</th>
              <th className="text-left px-2 py-2 font-medium w-[5.5rem]">{k('colMucTieu')}</th>
              <th className="text-left px-2 py-2 font-medium w-[5.5rem]">{k('colThucTe')}</th>
              <th className="text-right px-2 py-2 font-medium w-[5rem]">{k('colPhanTram')}</th>
              <th className="text-left px-2 py-2 font-medium w-[7rem]">{k('colDanhGia')}</th>
              <th className="text-right px-2 py-2 font-medium w-[8.5rem]">{k('colTienThuong')}</th>
              {KPI_COT_THUONG_THEM.map((c) => (
                <th key={c.key} className="text-right px-2 py-2 font-medium w-[8.5rem]">{k(c.labelKey)}</th>
              ))}
              <th className="text-left px-2 py-2 font-medium min-w-[6rem]">{k('colGhiChu')}</th>
              <th className="w-10 px-1" />
            </tr>
          </thead>
          <tbody>
            {fields.length === 0 ? (
              <tr>
                <td colSpan={13} className="px-3 py-6 text-center text-muted-foreground text-sm">
                  {k('empty')}
                </td>
              </tr>
            ) : (
              rowsNode
            )}

            {fields.length > 0 && (
              <tr className="bg-primary/10 dark:bg-primary/15 border-t border-border">
                <td colSpan={7} className="px-3 py-2 text-right font-bold text-primary tabular-nums text-sm">
                  {k('rowTongThuong')}
                </td>
                <td className="px-2 py-2 text-right font-bold text-primary tabular-nums text-sm">
                  {formatNumberVN(tongTienThuong)}
                </td>
                {KPI_COT_THUONG_THEM.map((c) => (
                  <td key={c.key} className="px-2 py-2 text-right font-bold text-primary tabular-nums text-sm">
                    {formatNumberVN(sumCotKpiThuong(kpiRows, c.key))}
                  </td>
                ))}
                <td colSpan={2} />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      )}
    </FormSection>
  );
};

export default BaoCaoSoCheKpiThuongFormSection;
