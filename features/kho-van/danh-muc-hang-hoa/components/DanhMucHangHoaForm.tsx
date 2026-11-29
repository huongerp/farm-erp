import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, Controller, SubmitHandler, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { List, FileText, ArrowUpFromLine, Power, Folder, BookText } from 'lucide-react';
import Combobox from '../../../../components/ui/Combobox';
import { useDanhMucKeToanRef } from '../../danh-muc-ke-toan/hooks/use-danh-muc-ke-toan';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import StatusToggle from '../../../../components/ui/StatusToggle';
import ParentSelect from '../../../../components/ui/ParentSelect';
import { danhMucHangHoaSchema, type DanhMucHangHoaFormValues } from '../core/schema';
import type { DanhMucHangHoa } from '../core/types';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useCreateDanhMucHangHoa, useUpdateDanhMucHangHoa } from '../hooks/use-danh-muc-hang-hoa';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';

function getLevel(item: DanhMucHangHoa): number {
  return item.id_cha ? 2 : 1;
}

interface Props {
  initialData?: DanhMucHangHoa | null;
  allDanhMuc: DanhMucHangHoa[];
  /** Khi tạo mới: thứ tự mặc định (tự tăng từ max + 1). */
  defaultThuTu?: number;
  onClose: () => void;
  defaultParentId?: string | null;
}

const DanhMucHangHoaForm: React.FC<Props> = ({
  initialData,
  allDanhMuc,
  defaultThuTu,
  onClose,
  defaultParentId,
}) => {
  const { t } = useTranslation();
  const isEdit = !!initialData;
  const createMutation = useCreateDanhMucHangHoa(onClose);
  const updateMutation = useUpdateDanhMucHangHoa(onClose);

  const defaultValues = useMemo<Partial<DanhMucHangHoaFormValues>>(
    () => ({
      ma_danh_muc: '',
      ten_danh_muc: '',
      id_cha: '',
      thu_tu: defaultThuTu ?? 1,
      mo_ta: '',
      id_danh_muc_ke_toan: '',
      trang_thai: TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
    }),
    [defaultThuTu]
  );

  const { register, handleSubmit, formState: { errors, isDirty }, reset, control } = useForm<
    DanhMucHangHoaFormValues
  >({
    resolver: zodResolver(danhMucHangHoaSchema) as Resolver<DanhMucHangHoaFormValues>,
    defaultValues,
  });

  useEffect(() => {
    if (initialData) {
      reset({
        ma_danh_muc: initialData.ma_danh_muc,
        ten_danh_muc: initialData.ten_danh_muc,
        id_cha: initialData.id_cha || '',
        thu_tu: initialData.thu_tu,
        mo_ta: initialData.mo_ta ?? '',
        id_danh_muc_ke_toan: initialData.id_danh_muc_ke_toan ?? '',
        trang_thai: initialData.trang_thai,
      });
    } else {
      reset({
        ...defaultValues,
        id_cha: defaultParentId ?? '',
        thu_tu: defaultThuTu ?? 1,
      });
    }
  }, [initialData, defaultParentId, defaultThuTu, defaultValues, allDanhMuc, reset]);

  const onSubmit: SubmitHandler<DanhMucHangHoaFormValues> = (data) => {
    const sanitizedData = {
      ...data,
      id_cha: data.id_cha && data.id_cha.trim() ? data.id_cha : null,
      mo_ta: data.mo_ta?.trim() || undefined,
      id_danh_muc_ke_toan: data.id_danh_muc_ke_toan || null,
    };
    if (isEdit && initialData) {
      updateMutation.mutate({ id: initialData.id, data: sanitizedData });
    } else {
      createMutation.mutate(sanitizedData);
    }
  };

  const { data: dsDmKt = [] } = useDanhMucKeToanRef();
  const dmKtOptions = useMemo(
    () =>
      dsDmKt
        .filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG || d.id === initialData?.id_danh_muc_ke_toan)
        .map((d) => ({ value: d.id, label: d.ten, subLabel: d.ma_dm ?? undefined })),
    [dsDmKt, initialData?.id_danh_muc_ke_toan]
  );

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <GenericDrawer
      isDirty={isDirty}
      title={isEdit ? t('danhMucHangHoa.form.editTitle') : t('danhMucHangHoa.form.createTitle')}
      icon={<List size={20} />}
      onClose={onClose}
      footer={
        <FormDrawerFooter
          formId="dmhh-form"
          onCancel={onClose}
          isLoading={isLoading}
          isEdit={isEdit}
          saveLabel={t('danhMucHangHoa.form.save')}
          createLabel={t('danhMucHangHoa.form.create')}
        />
      }
      maxWidthClass={DRAWER_WIDTH_FORM}
    >
      <form id="dmhh-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('danhMucHangHoa.detail.basicInfo')} icon={<List size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Input
              label={t('danhMucHangHoa.form.code')}
              placeholder={t('danhMucHangHoa.form.codePlaceholder')}
              icon={<List size={12} />}
              required
              {...register('ma_danh_muc')}
              error={errors.ma_danh_muc?.message}
              onChange={(e) => {
                e.target.value = e.target.value.toUpperCase();
                register('ma_danh_muc').onChange(e);
              }}
            />
            <Input
              label={t('danhMucHangHoa.form.name')}
              placeholder={t('danhMucHangHoa.form.namePlaceholder')}
              icon={<List size={12} />}
              required
              {...register('ten_danh_muc')}
              error={errors.ten_danh_muc?.message}
            />
            <div className="col-span-1 sm:col-span-2">
              <Controller
                name="id_cha"
                control={control}
                render={({ field }) => (
                  <ParentSelect<DanhMucHangHoa>
                    items={allDanhMuc}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                    excludeId={initialData?.id}
                    getId={(d) => d.id}
                    getParentId={(d) => d.id_cha}
                    getLevel={getLevel}
                    getOptionLabel={(d) => d.ten_danh_muc}
                    label={t('danhMucHangHoa.form.parent')}
                    icon={<Folder size={12} />}
                    placeholder={t('danhMucHangHoa.form.parentNone')}
                    hint={t('danhMucHangHoa.form.parentHint')}
                  />
                )}
              />
            </div>
            <Input
              type="number"
              label={t('danhMucHangHoa.detail.order')}
              icon={<ArrowUpFromLine size={12} />}
              required
              {...register('thu_tu')}
              error={errors.thu_tu?.message}
            />
            <div className="col-span-1 sm:col-span-2">
              <Controller
                name="id_danh_muc_ke_toan"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('danhMucHangHoa.form.dmKeToan')}
                    options={dmKtOptions}
                    value={field.value ?? ''}
                    onChange={(v) => field.onChange(v ?? '')}
                    placeholder={t('danhMucHangHoa.form.dmKeToanPlaceholder')}
                    icon={<BookText size={12} />}
                    searchable
                    clearable
                    dropdownInPortal
                  />
                )}
              />
              <p className="mt-1 text-xs text-muted-foreground">{t('danhMucHangHoa.form.dmKeToanHint')}</p>
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                {...register('mo_ta')}
                label={t('danhMucHangHoa.detail.description')}
                placeholder={t('danhMucHangHoa.form.descriptionPlaceholder')}
                icon={<FileText size={12} />}
                rows={3}
                className="resize-y min-h-[80px]"
                error={errors.mo_ta?.message}
              />
            </div>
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

export default DanhMucHangHoaForm;
