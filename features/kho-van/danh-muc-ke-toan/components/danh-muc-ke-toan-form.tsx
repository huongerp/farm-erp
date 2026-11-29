import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, Controller, SubmitHandler, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calculator, FileText, ArrowUpFromLine, Power, Layers } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import StatusToggle from '../../../../components/ui/StatusToggle';
import { DanhMucKeToanFormValues, danhMucKeToanSchema } from '../core/schema';
import type { DanhMucKeToan } from '../core/types';
import { gopPhanLoai } from '../core/phan-loai';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useCreateDanhMucKeToan, useUpdateDanhMucKeToan, useDanhMucKeToanList } from '../hooks/use-danh-muc-ke-toan';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';

interface Props {
  initialData?: DanhMucKeToan | null;
  /** Khi tạo mới: thứ tự mặc định (tự tăng từ max + 1). */
  defaultThuTu?: number;
  onClose: () => void;
}

const DanhMucKeToanForm: React.FC<Props> = ({ initialData, defaultThuTu, onClose }) => {
  const { t } = useTranslation();
  const isEdit = !!initialData;
  const createMutation = useCreateDanhMucKeToan(onClose);
  const updateMutation = useUpdateDanhMucKeToan(onClose);
  const { data: danhSach = [] } = useDanhMucKeToanList();

  const phanLoaiOptions = useMemo(
    () => gopPhanLoai(danhSach).map((p) => ({ value: p, label: p })),
    [danhSach]
  );

  const defaultValues = useMemo<Partial<DanhMucKeToanFormValues>>(
    () => ({
      ma_dm: '',
      ten: '',
      phan_loai: '',
      mo_ta: '',
      trang_thai: TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
      thu_tu: defaultThuTu ?? 1,
    }),
    [defaultThuTu]
  );

  const { register, handleSubmit, formState: { errors, isDirty }, reset, control } = useForm<DanhMucKeToanFormValues>({
    resolver: zodResolver(danhMucKeToanSchema) as Resolver<DanhMucKeToanFormValues>,
    defaultValues,
  });

  useEffect(() => {
    if (initialData) {
      reset({
        ma_dm: initialData.ma_dm ?? '',
        ten: initialData.ten,
        phan_loai: initialData.phan_loai ?? '',
        mo_ta: initialData.mo_ta ?? '',
        trang_thai: initialData.trang_thai,
        thu_tu: initialData.thu_tu,
      });
    } else {
      reset({ ...defaultValues, thu_tu: defaultThuTu ?? 1 });
    }
  }, [initialData, defaultThuTu, defaultValues, reset]);

  const onSubmit: SubmitHandler<DanhMucKeToanFormValues> = (data) => {
    if (isEdit && initialData) updateMutation.mutate({ id: initialData.id, data });
    else createMutation.mutate(data);
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <GenericDrawer
      isDirty={isDirty}
      title={isEdit ? t('danhMucKeToan.form.editTitle') : t('danhMucKeToan.form.createTitle')}
      icon={<Calculator size={20} />}
      onClose={onClose}
      footer={
        <FormDrawerFooter
          formId="danh-muc-ke-toan-form"
          onCancel={onClose}
          isLoading={isLoading}
          isEdit={isEdit}
          saveLabel={t('danhMucKeToan.form.save')}
          createLabel={t('danhMucKeToan.form.create')}
        />
      }
      maxWidthClass={DRAWER_WIDTH_FORM}
    >
      <form id="danh-muc-ke-toan-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('danhMucKeToan.detail.basicInfo')} icon={<Calculator size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Input
              label={t('danhMucKeToan.form.code')}
              placeholder={t('danhMucKeToan.form.codePlaceholder')}
              icon={<Calculator size={12} />}
              {...register('ma_dm')}
              error={errors.ma_dm?.message}
            />
            <Input
              label={t('danhMucKeToan.form.name')}
              placeholder={t('danhMucKeToan.form.namePlaceholder')}
              icon={<Calculator size={12} />}
              required
              {...register('ten')}
              error={errors.ten?.message}
            />
            <div className="col-span-1 sm:col-span-2">
              <Controller
                name="phan_loai"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('danhMucKeToan.form.phanLoai')}
                    icon={<Layers size={12} />}
                    options={phanLoaiOptions}
                    value={field.value ?? ''}
                    onChange={(v) => field.onChange(v ?? '')}
                    placeholder={t('danhMucKeToan.form.phanLoaiPlaceholder')}
                    creatable
                    creatableLabel={t('danhMucKeToan.form.phanLoaiCreate')}
                    searchable
                    dropdownInPortal
                    error={errors.phan_loai?.message}
                  />
                )}
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                {...register('mo_ta')}
                label={t('danhMucKeToan.detail.description')}
                placeholder={t('danhMucKeToan.form.descriptionPlaceholder')}
                icon={<FileText size={12} />}
                rows={3}
                className="resize-y min-h-[80px]"
                error={errors.mo_ta?.message}
              />
            </div>
            <Input
              type="number"
              label={t('danhMucKeToan.detail.order')}
              icon={<ArrowUpFromLine size={12} />}
              required
              {...register('thu_tu')}
              error={errors.thu_tu?.message}
            />
            <Controller
              name="trang_thai"
              control={control}
              render={({ field }) => (
                <StatusToggle
                  label={t('common.status')}
                  value={field.value}
                  onChange={field.onChange}
                  activeValue={TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG}
                  inactiveValue={TRANG_THAI_HOAT_DONG.NGUNG_HOAT_DONG}
                  activeLabel={t('common.activeStatus')}
                  inactiveLabel={t('common.inactiveStatus')}
                  icon={<Power size={12} />}
                  required
                />
              )}
            />
          </FormGrid>
        </FormSection>
      </form>
    </GenericDrawer>
  );
};

export default DanhMucKeToanForm;
