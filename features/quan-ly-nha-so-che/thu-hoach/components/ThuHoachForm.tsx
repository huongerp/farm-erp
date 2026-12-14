import React, { useEffect, useMemo, useRef } from 'react';
import type { PhieuTomTatTrung } from '../core/form-mappers';
import { useTranslation } from 'react-i18next';
import { useForm, useWatch, Controller, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sprout, Building2 } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import NumberInput from '../../../../components/ui/NumberInput';
import Select from '../../../../components/ui/Select';
import { thuHoachKeHoachFormSchema, type ThuHoachKeHoachFormValues } from '../core/schema';
import type { FarmThuHoach } from '../core/types';
import { sumKeHoachWeek } from '../core/utils';
import { formatNumberVN } from '../../../../lib/utils';
import { THU_HOACH_DAY_SUFFIXES } from '../core/types';
import {
  DAY_FORM_LABEL_KEY,
  defaultKeHoachFormValues,
  farmThuHoachToKeHoachForm,
  findThuHoachDuplicateByBranchYearWeek,
} from '../core/form-mappers';
import { thangCuaTuan } from '../core/ngay-thu-hoach';
import {
  useCreateThuHoach,
  useDuThuThang,
  useUpdateThuHoachKeHoach,
  useUpsertDuThuThang,
} from '../hooks/use-thu-hoach';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';
import { TRANG_THAI } from '../../../../lib/constants';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';

const THANG_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

interface Props {
  branches: Branch[];
  initialData?: FarmThuHoach | null;
  /** Chi nhánh mặc định khi tạo mới: từ bản ghi gần nhất do user hiện tại tạo */
  preferredBranch?: { id_chi_nhanh: string; ten_chi_nhanh: string } | null;
  /** Danh sách đã tải — dùng cảnh báo trùng farm/chi nhánh + năm + tuần khi tạo mới */
  /** Danh sách tóm tắt để chặn trùng tuần × chi nhánh (xem `getThuHoachTomTat`). */
  existingThuHoach?: PhieuTomTatTrung[];
  onClose: () => void;
}

const ThuHoachForm: React.FC<Props> = ({
  branches,
  initialData,
  preferredBranch,
  existingThuHoach = [],
  onClose,
}) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const isEdit = !!initialData;
  const createMutation = useCreateThuHoach(onClose);
  const updateMutation = useUpdateThuHoachKeHoach(onClose);

  // Tách giá trị nguyên thuỷ trước để deps của useMemo khớp đúng những gì thân hàm đọc.
  const initialIdChiNhanh = initialData?.id_chi_nhanh;
  const initialTenChiNhanh = initialData?.ten_chi_nhanh;
  const preferredIdChiNhanh = preferredBranch?.id_chi_nhanh;
  const preferredTenChiNhanh = preferredBranch?.ten_chi_nhanh;

  /** Danh sách chi nhánh từ module Hệ thống → Chi nhánh (chỉ đang hoạt động; khi sửa giữ option đã lưu nếu đã ngừng). */
  const branchComboboxOptions = useMemo(() => {
    /** Chi nhánh (fp_var_chi_nhanh) dùng TRANG_THAI: 'Đang dùng' | 'Ngừng' */
    const active = branches.filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG);
    const opts = active.map((b) => ({
      value: b.id,
      label: `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}`,
      subLabel: b.ma_chi_nhanh,
    }));
    if (initialIdChiNhanh && initialTenChiNhanh) {
      const idStr = String(initialIdChiNhanh);
      if (!opts.some((o) => String(o.value) === idStr)) {
        opts.unshift({
          value: idStr,
          label: `${initialTenChiNhanh} (${t('thuHoach.form.branchInactiveHint')})`,
          subLabel: idStr,
        });
      }
    }
    return opts;
  }, [branches, initialIdChiNhanh, initialTenChiNhanh, t]);

  const defaultValues = useMemo(() => {
    if (initialData) return farmThuHoachToKeHoachForm(initialData);
    const base = defaultKeHoachFormValues();
    if (preferredIdChiNhanh) {
      return {
        ...base,
        id_chi_nhanh: preferredIdChiNhanh,
        ten_chi_nhanh: preferredTenChiNhanh ?? '',
      };
    }
    return base;
  }, [initialData, preferredIdChiNhanh, preferredTenChiNhanh]);

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ThuHoachKeHoachFormValues>({
    resolver: zodResolver(thuHoachKeHoachFormSchema),
    defaultValues,
  });

  const idChiNhanh = useWatch({ control, name: 'id_chi_nhanh' });
  const nam = useWatch({ control, name: 'nam' });
  const tuan = useWatch({ control, name: 'tuan' });
  const thangKeHoach = useWatch({ control, name: 'thang_ke_hoach' });
  const watchedForm = useWatch({ control });
  const tongKeHoachTuan = useMemo(
    () => sumKeHoachWeek(watchedForm as unknown as Pick<FarmThuHoach, `ke_hoach_${(typeof THU_HOACH_DAY_SUFFIXES)[number]}`>),
    [watchedForm]
  );

  // ----- Dự thu tháng: dùng chung cho mọi tuần của (năm, tháng, chi nhánh) -----
  const upsertDuThuThang = useUpsertDuThuThang();
  const duThuQuery = useDuThuThang(nam, thangKeHoach, idChiNhanh);
  /** Người dùng đã tự chọn tháng → thôi tự đổi theo năm/tuần. */
  const thangTuChon = useRef(false);
  /** Số dự thu / huỷ ngoài đồng đã nạp từ DB cho khoá nào — để biết có đổi hay không khi lưu. */
  const duDaNap = useRef<{
    key: string;
    duThu: number | undefined;
    huy: number | undefined;
  } | null>(null);
  const duThuKey = `${nam}|${thangKeHoach}|${idChiNhanh}`;

  // Tháng mặc định theo Thứ 5 của tuần (đổi năm/tuần thì cập nhật lại nếu chưa tự chọn).
  useEffect(() => {
    if (thangTuChon.current) return;
    if (!Number.isInteger(nam) || !Number.isInteger(tuan) || tuan < 1 || tuan > 53) return;
    setValue('thang_ke_hoach', thangCuaTuan(nam, tuan).thang);
  }, [nam, tuan, setValue]);

  // Nạp số đang có khi khoá (năm, tháng, chi nhánh) đổi và dữ liệu đã về.
  useEffect(() => {
    if (!duThuQuery.isSuccess) {
      if (!duThuQuery.isFetching) duDaNap.current = null;
      return;
    }
    if (duThuQuery.isFetching || duDaNap.current?.key === duThuKey) return;
    const duThu = duThuQuery.data?.du_thu_thang ?? undefined;
    const huy = duThuQuery.data?.huy_ngoai_dong ?? undefined;
    duDaNap.current = { key: duThuKey, duThu, huy };
    setValue('du_thu_thang', duThu);
    setValue('huy_ngoai_dong', huy);
  }, [duThuQuery.isSuccess, duThuQuery.isFetching, duThuQuery.data, duThuKey, setValue]);

  useEffect(() => {
    // Không reset nếu người dùng đã bắt đầu sửa — cùng lý do đã sửa ở BaoCaoSoCheForm.
    if (isDirty) return;
    reset({
      ...defaultValues,
      du_thu_thang: duDaNap.current?.duThu,
      huy_ngoai_dong: duDaNap.current?.huy,
    });
  }, [defaultValues, reset, isDirty]);

  useEffect(() => {
    if (!idChiNhanh) {
      setValue('ten_chi_nhanh', '');
      return;
    }
    const b = branches.find((x) => String(x.id) === String(idChiNhanh));
    if (b) setValue('ten_chi_nhanh', b.ten_chi_nhanh);
  }, [idChiNhanh, branches, setValue]);

  /**
   * Lưu phiếu tuần xong mới ghi dự thu / huỷ ngoài đồng tháng. Chỉ gửi ô có giá trị và khác số đã
   * nạp (để trống thì không ghi, ô này không xoá ô kia).
   */
  const luuTuanRoiGhiThang = async (luuTuan: () => Promise<unknown>, data: ThuHoachKeHoachFormValues) => {
    try {
      await luuTuan();
    } catch {
      return; // hook đã báo lỗi bằng toast
    }
    const { thang_ke_hoach: thang, du_thu_thang: duThu, huy_ngoai_dong: huy } = data;
    if (thang == null) return;
    const keyMoi = `${data.nam}|${thang}|${data.id_chi_nhanh}`;
    const daNap = duDaNap.current?.key === keyMoi ? duDaNap.current : null;
    const duDoi = duThu != null && daNap?.duThu !== duThu;
    const huyDoi = huy != null && daNap?.huy !== huy;
    if (!duDoi && !huyDoi) return;
    const payload: {
      nam: number;
      thang: number;
      id_chi_nhanh: string;
      ten_chi_nhanh: string | null;
      du_thu_thang?: number;
      huy_ngoai_dong?: number;
    } = {
      nam: data.nam,
      thang,
      id_chi_nhanh: data.id_chi_nhanh,
      ten_chi_nhanh: data.ten_chi_nhanh ?? null,
    };
    if (duDoi) payload.du_thu_thang = duThu;
    if (huyDoi) payload.huy_ngoai_dong = huy;
    try {
      await upsertDuThuThang.mutateAsync(payload);
    } catch {
      // hook đã báo lỗi bằng toast
    }
  };

  const onSubmit: SubmitHandler<ThuHoachKeHoachFormValues> = async (data) => {
    if (isEdit && initialData) {
      await luuTuanRoiGhiThang(() => updateMutation.mutateAsync({ id: initialData.id, data }), data);
      return;
    }
    const dup = findThuHoachDuplicateByBranchYearWeek(
      existingThuHoach,
      data.id_chi_nhanh,
      data.nam,
      data.tuan
    );
    if (dup) {
      const branchLabel = data.ten_chi_nhanh?.trim() || dup.ten_chi_nhanh || data.id_chi_nhanh;
      confirm({
        title: t('thuHoach.form.duplicateWarningTitle'),
        message: t('thuHoach.form.duplicateWarningMessage', {
          branch: branchLabel,
          nam: data.nam,
          tuan: data.tuan,
        }),
        variant: 'warning',
        confirmText: t('thuHoach.form.duplicateWarningConfirm'),
        cancelText: t('common.cancel'),
        onConfirm: () => {
          void luuTuanRoiGhiThang(() => createMutation.mutateAsync(data), data);
        },
      });
      return;
    }
    await luuTuanRoiGhiThang(() => createMutation.mutateAsync(data), data);
  };

  const pending =
    isSubmitting || createMutation.isPending || updateMutation.isPending || upsertDuThuThang.isPending;

  return (
    <GenericDrawer
      title={isEdit ? t('thuHoach.form.titleEdit') : t('thuHoach.form.titleCreate')}
      subtitle={t('thuHoach.form.keHoachGroup')}
      icon={<Sprout className="text-emerald-600" size={22} />}
      onClose={onClose}
      isDirty={isDirty}
      maxWidthClass={DRAWER_WIDTH_FORM}
      footer={
        <FormDrawerFooter
          formId="thu-hoach-form"
          onCancel={onClose}
          isEdit={isEdit}
          isLoading={pending}
          saveLabel={t('common.save')}
          createLabel={t('common.create')}
          cancelLabel={t('common.cancel')}
        />
      }
    >
      <form id="thu-hoach-form" className="space-y-6 pb-4" onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <FormSection title={t('thuHoach.detail.title')}>
          <FormGrid cols={2}>
            <Controller
              name="nam"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  type="number"
                  label={t('thuHoach.form.nam')}
                  required
                  error={errors.nam?.message}
                  value={field.value === undefined ? '' : String(field.value)}
                  onChange={(e) => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
                />
              )}
            />
            <Controller
              name="tuan"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  type="number"
                  label={t('thuHoach.form.tuan')}
                  required
                  error={errors.tuan?.message}
                  value={field.value === undefined ? '' : String(field.value)}
                  onChange={(e) => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
                />
              )}
            />
          </FormGrid>
          <FormGrid cols={2} className="mt-3">
            <Controller
              name="thang_ke_hoach"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('thuHoach.form.thangKeHoach')}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value == null ? '' : String(field.value)}
                  onChange={(e) => {
                    thangTuChon.current = true;
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value));
                  }}
                  options={THANG_OPTIONS.map((m) => ({ value: String(m), label: t('thuHoach.form.thangOption', { thang: m }) }))}
                  error={errors.thang_ke_hoach?.message}
                />
              )}
            />
            <div className="space-y-3">
              <Controller
                name="du_thu_thang"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('thuHoach.form.duThuThang')}
                    value={field.value ?? 0}
                    // Ô trống = 0 = chưa nhập → không ghi bảng dự thu tháng.
                    onChange={(n) => field.onChange(n === 0 ? undefined : n)}
                    onBlur={field.onBlur}
                    min={0}
                    maxFractionDigits={2}
                    error={errors.du_thu_thang?.message}
                  />
                )}
              />
              <Controller
                name="huy_ngoai_dong"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('thuHoach.form.huyNgoaiDong')}
                    value={field.value ?? 0}
                    // Ô trống = 0 = chưa nhập → không ghi cột huỷ ngoài đồng tháng.
                    onChange={(n) => field.onChange(n === 0 ? undefined : n)}
                    onBlur={field.onBlur}
                    min={0}
                    maxFractionDigits={2}
                    error={errors.huy_ngoai_dong?.message}
                  />
                )}
              />
            </div>
          </FormGrid>
          {thangKeHoach != null && Number.isInteger(nam) && (
            <>
              <p className="mt-1.5 text-caption text-muted-foreground">
                {t('thuHoach.form.duThuThangHint', { thang: thangKeHoach, nam })}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {t('thuHoach.form.huyNgoaiDongHint', { thang: thangKeHoach, nam })}
              </p>
            </>
          )}
          <div className="mt-3">
            <Controller
              name="du_thu_tuan"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={t('thuHoach.form.duThuTuan')}
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  min={0}
                  maxFractionDigits={2}
                  showZeroFormatted
                  error={errors.du_thu_tuan?.message}
                />
              )}
            />
          </div>
          <div className="mt-3">
            <p className="text-sm font-medium text-foreground mb-2">{t('thuHoach.form.thuDuKien')}</p>
            <Controller
              name="thu_du_kien"
              control={control}
              render={({ field }) => (
                <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-lg border border-border bg-muted/20 px-3 py-2.5">
                  {THU_HOACH_DAY_SUFFIXES.map((s) => {
                    const checked = (field.value ?? []).includes(s);
                    return (
                      <label
                        key={s}
                        className="inline-flex items-center gap-2 cursor-pointer text-sm text-foreground select-none"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const cur = new Set(field.value ?? []);
                            if (e.target.checked) cur.add(s);
                            else cur.delete(s);
                            field.onChange(THU_HOACH_DAY_SUFFIXES.filter((d) => cur.has(d)));
                          }}
                          className="w-4 h-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                        />
                        <span>{t(DAY_FORM_LABEL_KEY[s])}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            />
          </div>
          <div className="mt-3">
            <Controller
              name="id_chi_nhanh"
              control={control}
              render={({ field: { onChange, onBlur, value } }) => (
                <div role="presentation" onBlur={onBlur}>
                  <Combobox
                    label={t('thuHoach.form.branch')}
                    placeholder={t('thuHoach.form.branchPlaceholder')}
                    required
                    icon={<Building2 size={16} className="text-muted-foreground" />}
                    options={branchComboboxOptions}
                    value={value || null}
                    onChange={(v: string | number | null) => onChange(v != null ? String(v) : '')}
                    error={errors.id_chi_nhanh?.message}
                  />
                </div>
              )}
            />
          </div>
          <div className="mt-3">
            <Controller
              name="ghi_chu"
              control={control}
              render={({ field }) => (
                <Textarea label={t('thuHoach.form.ghiChu')} {...field} value={field.value ?? ''} rows={2} />
              )}
            />
          </div>
        </FormSection>

        <FormSection title={t('thuHoach.form.keHoachGroup')}>
          <FormGrid cols={2}>
            {THU_HOACH_DAY_SUFFIXES.map((s) => (
              <Controller
                key={s}
                name={`ke_hoach_${s}` as keyof ThuHoachKeHoachFormValues}
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t(DAY_FORM_LABEL_KEY[s])}
                    value={field.value as number}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    min={0}
                    maxFractionDigits={2}
                    showZeroFormatted
                  />
                )}
              />
            ))}
          </FormGrid>
          <div className="mt-4 rounded-lg border border-border bg-muted/30 px-3 py-2.5 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">{t('thuHoach.form.tongTuanKeHoach')}</span>
            <span className="text-sm tabular-nums font-semibold text-primary">{formatNumberVN(tongKeHoachTuan)}</span>
          </div>
        </FormSection>
      </form>
    </GenericDrawer>
  );
};

export default ThuHoachForm;
