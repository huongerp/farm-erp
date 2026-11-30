import React from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useFieldArray, useWatch, type Control, type FieldErrors, type UseFormSetValue } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import NumberInput from '../../../../components/ui/NumberInput';
import Select from '../../../../components/ui/Select';
import { formatNumberVN } from '../../../../lib/utils';
import { LOAI_DON_VI, LOAI_DON_VI_LABEL_KEY } from '../core/constants';
import { dongLoiTrong, type VuViecFormInput, type VuViecFormValues } from '../core/schema';

interface Option {
  value: string;
  label: string;
}

interface Props {
  control: Control<VuViecFormInput, unknown, VuViecFormValues>;
  setValue: UseFormSetValue<VuViecFormInput>;
  errors: FieldErrors<VuViecFormInput>;
  disabled: boolean;
  nhomOptions: Option[];
  loaiLoiOptions: Option[];
  farmOptions: Option[];
}

const DongLoiEditor: React.FC<Props> = ({ control, setValue, errors, disabled, nhomOptions, loaiLoiOptions, farmOptions }) => {
  const { t } = useTranslation();
  const { fields, append, remove } = useFieldArray({ control, name: 'dong_loi', keyName: 'rhfKey' });
  const dong = useWatch({ control, name: 'dong_loi' }) ?? [];

  const donViOptions = LOAI_DON_VI.map((v) => ({ value: v, label: t(LOAI_DON_VI_LABEL_KEY[v]) }));
  const errMsg = (i: number, key: string) =>
    (errors.dong_loi?.[i] as Record<string, { message?: string } | undefined> | undefined)?.[key]?.message;

  return (
    <div className="space-y-3">
      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground italic m-0">{t('phanAnhKhachHang.form.chuaCoDongLoi')}</p>
      )}
      {fields.map((f, i) => {
        const cur = dong[i];
        const xuat = Number(cur?.sl_thung_xuat) || 0;
        const loi = Number(cur?.sl_thung_loi) || 0;
        const tyLe = xuat > 0 ? (loi / xuat) * 100 : 0;
        const laFarm = (cur?.loai_don_vi ?? 'farm') === 'farm';
        return (
          <div key={f.rhfKey} className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                {t('phanAnhKhachHang.form.dongSo', { n: i + 1 })}
              </span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                  aria-label={t('phanAnhKhachHang.form.xoaDong')}
                  title={t('phanAnhKhachHang.form.xoaDong')}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Controller
                name={`dong_loi.${i}.loai_don_vi`}
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('phanAnhKhachHang.col.donViChiuTn')}
                    required
                    options={donViOptions}
                    value={field.value ?? 'farm'}
                    disabled={disabled}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                      if (e.target.value !== 'farm') setValue(`dong_loi.${i}.id_chi_nhanh`, null, { shouldDirty: true });
                    }}
                  />
                )}
              />
              {laFarm && (
                <Controller
                  name={`dong_loi.${i}.id_chi_nhanh`}
                  control={control}
                  render={({ field }) => (
                    <Combobox
                      label={t('phanAnhKhachHang.form.farmChiuTn')}
                      required
                      options={farmOptions}
                      value={field.value || null}
                      disabled={disabled}
                      onChange={(v: string | number | null) => field.onChange(v != null ? String(v) : null)}
                      error={errMsg(i, 'id_chi_nhanh')}
                    />
                  )}
                />
              )}
              <Controller
                name={`dong_loi.${i}.id_nhom_nguyen_nhan`}
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('phanAnhKhachHang.col.nhomNguyenNhan')}
                    required
                    options={nhomOptions}
                    placeholder={t('phanAnhKhachHang.form.chon')}
                    value={field.value ?? ''}
                    disabled={disabled}
                    onChange={(e) => field.onChange(e.target.value)}
                    error={errMsg(i, 'id_nhom_nguyen_nhan')}
                  />
                )}
              />
              <Controller
                name={`dong_loi.${i}.id_loai_loi`}
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('phanAnhKhachHang.col.loaiLoi')}
                    required
                    options={loaiLoiOptions}
                    placeholder={t('phanAnhKhachHang.form.chon')}
                    value={field.value ?? ''}
                    disabled={disabled}
                    onChange={(e) => field.onChange(e.target.value)}
                    error={errMsg(i, 'id_loai_loi')}
                  />
                )}
              />
              <Controller
                name={`dong_loi.${i}.sl_thung_xuat`}
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('phanAnhKhachHang.col.thungXuat')}
                    value={field.value as number | string | undefined}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    maxFractionDigits={0}
                    disabled={disabled}
                    showZeroFormatted
                    error={errMsg(i, 'sl_thung_xuat')}
                  />
                )}
              />
              <Controller
                name={`dong_loi.${i}.sl_thung_loi`}
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('phanAnhKhachHang.col.thungLoi')}
                    value={field.value as number | string | undefined}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    maxFractionDigits={0}
                    disabled={disabled}
                    showZeroFormatted
                    error={errMsg(i, 'sl_thung_loi')}
                  />
                )}
              />
              <div>
                <div className="text-xs font-medium mb-1.5">{t('phanAnhKhachHang.col.tyLeLoi')}</div>
                <div className="h-10 flex items-center px-3 rounded-lg border border-border bg-muted/40 text-sm tabular-nums text-muted-foreground">
                  {formatNumberVN(tyLe, { maxFractionDigits: 2 })}%
                </div>
              </div>
              <Controller
                name={`dong_loi.${i}.boi_thuong_usd`}
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('phanAnhKhachHang.col.boiThuongUsd')}
                    value={field.value as number | string | undefined}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    maxFractionDigits={2}
                    disabled={disabled}
                    showZeroFormatted
                    error={errMsg(i, 'boi_thuong_usd')}
                  />
                )}
              />
              <Controller
                name={`dong_loi.${i}.ghi_chu`}
                control={control}
                render={({ field }) => (
                  <div className="sm:col-span-2">
                    <Input
                      label={t('phanAnhKhachHang.col.ghiChu')}
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      onChange={field.onChange}
                      value={field.value ?? ''}
                      disabled={disabled}
                    />
                  </div>
                )}
              />
            </div>
          </div>
        );
      })}
      {!disabled && (
        <Button type="button" variant="outline" size="sm" onClick={() => append(dongLoiTrong())}>
          <Plus size={14} className="mr-1.5" /> {t('phanAnhKhachHang.form.themDongLoi')}
        </Button>
      )}
    </div>
  );
};

export default DongLoiEditor;
