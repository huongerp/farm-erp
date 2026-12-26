import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm, useWatch, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, CalendarClock, Repeat, Wrench } from 'lucide-react';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import Input from '../../../../components/ui/Input';
import NumberInput from '../../../../components/ui/NumberInput';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import { useEmployeesRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { getTodayISO } from '../../../../lib/utils';
import { useTaiSanList } from '../../danh-muc-tai-san/hooks/use-danh-muc-tai-san';
import type { LichBaoDuong } from '../core/lich-bao-duong';
import { lichBaoDuongSchema, type LichBaoDuongFormValues } from '../core/lich-bao-duong-schema';
import { useLuuLichBaoDuong } from '../hooks/use-lich-bao-duong';

interface Props {
  initialData?: LichBaoDuong | null;
  onClose: () => void;
}

const FORM_ID = 'lich-bao-duong-tai-san-form';

const LichBaoDuongFormDrawer: React.FC<Props> = ({ initialData, onClose }) => {
  const { t } = useTranslation();
  const isEdit = !!initialData;
  const luu = useLuuLichBaoDuong(onClose);
  const { data: taiSan = [] } = useTaiSanList();
  const { data: nhanVien = [] } = useEmployeesRefQuery();

  const { control, register, handleSubmit, formState: { errors, isDirty } } = useForm<LichBaoDuongFormValues>({
    resolver: zodResolver(lichBaoDuongSchema) as never,
    defaultValues: {
      id_tai_san: initialData?.id_tai_san ?? '',
      noi_dung: initialData?.noi_dung ?? '',
      chu_ky_ngay: initialData?.chu_ky_ngay ?? 0,
      chu_ky_km: initialData?.chu_ky_km ?? 0,
      moc_ngay: initialData?.moc_ngay ?? getTodayISO(),
      moc_km: initialData?.moc_km ?? 0,
      nhac_truoc_ngay: initialData?.nhac_truoc_ngay ?? 7,
      nhac_truoc_km: initialData?.nhac_truoc_km ?? 500,
      id_nguoi_phu_trach: initialData?.id_nguoi_phu_trach ?? '',
      ghi_chu: initialData?.ghi_chu ?? '',
      dang_dung: initialData?.dang_dung ?? true,
    },
  });
  const [idTaiSan, chuKyKm] = useWatch({ control, name: ['id_tai_san', 'chu_ky_km'] });
  const nguoiGiu = taiSan.find((a) => a.id === idTaiSan)?.ten_nhan_vien_dang_giu ?? null;

  const taiSanOptions = useMemo(() => {
    const ds = taiSan.map((a) => ({
      value: a.id,
      label: `${a.ma_tai_san} - ${a.ten_tai_san}`,
      subLabel: a.ten_chi_nhanh ?? undefined,
    }));
    if (initialData && !ds.some((o) => o.value === initialData.id_tai_san)) {
      ds.unshift({
        value: initialData.id_tai_san,
        label: `${initialData.ma_tai_san ?? ''} - ${initialData.ten_tai_san ?? ''}`,
        subLabel: undefined,
      });
    }
    return ds;
  }, [taiSan, initialData]);
  const nhanVienOptions = useMemo(
    () => nhanVien.map((n) => ({ value: String(n.id), label: n.ho_ten })),
    [nhanVien]
  );

  const onSubmit: SubmitHandler<LichBaoDuongFormValues> = (v) => {
    luu.mutate({
      id: initialData?.id ?? null,
      data: {
        id_tai_san: v.id_tai_san,
        noi_dung: v.noi_dung,
        chu_ky_ngay: v.chu_ky_ngay || null,
        chu_ky_km: v.chu_ky_km || null,
        moc_ngay: v.moc_ngay,
        moc_km: v.chu_ky_km > 0 ? v.moc_km : null,
        nhac_truoc_ngay: v.nhac_truoc_ngay,
        nhac_truoc_km: v.nhac_truoc_km,
        id_nguoi_phu_trach: v.id_nguoi_phu_trach || null,
        ghi_chu: v.ghi_chu?.trim() || null,
        dang_dung: v.dang_dung,
      },
    });
  };

  const oSo = (name: 'chu_ky_ngay' | 'chu_ky_km' | 'moc_km' | 'nhac_truoc_ngay' | 'nhac_truoc_km', khoa: string, required = false) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <NumberInput
          label={t(`baoTriSuaChua.lich.form.${khoa}`)}
          required={required}
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
          maxFractionDigits={0}
          showZeroFormatted={name.startsWith('nhac_truoc')}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <GenericDrawer
      title={t(isEdit ? 'baoTriSuaChua.lich.form.titleEdit' : 'baoTriSuaChua.lich.form.titleCreate')}
      subtitle={initialData?.ten_tai_san ?? undefined}
      icon={<CalendarClock size={20} />}
      onClose={onClose}
      isDirty={isDirty}
      maxWidthClass={DRAWER_WIDTH_FORM}
      footer={
        <FormDrawerFooter
          formId={FORM_ID}
          onCancel={onClose}
          isEdit={isEdit}
          isLoading={luu.isPending}
          createLabel={t('baoTriSuaChua.lich.them')}
        />
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <FormSection title={t('baoTriSuaChua.lich.form.sectionViec')} icon={<Wrench size={18} />} variant="primary">
          <FormGrid cols={1}>
            <Controller
              name="id_tai_san"
              control={control}
              render={({ field }) => (
                <Combobox
                  label={t('baoTriSuaChua.form.taiSan')}
                  required
                  // Đổi tài sản thì phiếu đã gắn thành sai xe → muốn đổi thì thêm lịch mới.
                  disabled={isEdit}
                  value={field.value}
                  onChange={(v) => field.onChange(String(v ?? ''))}
                  options={taiSanOptions}
                  placeholder={t('baoTriSuaChua.form.taiSanPlaceholder')}
                  error={errors.id_tai_san?.message}
                />
              )}
            />
            <Input
              {...register('noi_dung')}
              label={t('baoTriSuaChua.lich.form.noiDung')}
              required
              placeholder={t('baoTriSuaChua.lich.form.noiDungPlaceholder')}
              error={errors.noi_dung?.message}
            />
          </FormGrid>
        </FormSection>

        <FormSection title={t('baoTriSuaChua.lich.form.sectionChuKy')} icon={<Repeat size={18} />}>
          <FormGrid cols={2}>
            {oSo('chu_ky_ngay', 'chuKyNgay')}
            {oSo('chu_ky_km', 'chuKyKm')}
            <p className="sm:col-span-2 text-xs text-muted-foreground m-0">{t('baoTriSuaChua.lich.form.chuKyHint')}</p>
            <Input
              {...register('moc_ngay')}
              type="date"
              label={t('baoTriSuaChua.lich.form.mocNgay')}
              required
              error={errors.moc_ngay?.message}
            />
            {chuKyKm > 0 && oSo('moc_km', 'mocKm', true)}
            <p className="sm:col-span-2 text-xs text-muted-foreground m-0">{t('baoTriSuaChua.lich.form.mocHint')}</p>
          </FormGrid>
        </FormSection>

        <FormSection title={t('baoTriSuaChua.lich.form.sectionNhac')} icon={<Bell size={18} />}>
          <FormGrid cols={2}>
            <div className="sm:col-span-2">
              <Controller
                name="id_nguoi_phu_trach"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('baoTriSuaChua.lich.form.nguoiPhuTrach')}
                    value={field.value ?? ''}
                    onChange={(v) => field.onChange(String(v ?? ''))}
                    options={nhanVienOptions}
                    placeholder={
                      nguoiGiu
                        ? t('baoTriSuaChua.lich.form.nguoiPhuTrachMacDinh', { ten: nguoiGiu })
                        : t('baoTriSuaChua.lich.form.nguoiPhuTrachPlaceholder')
                    }
                  />
                )}
              />
              {idTaiSan && taiSan.length > 0 && !nguoiGiu && (
                <p className="text-xs text-muted-foreground mt-1 mb-0">{t('baoTriSuaChua.lich.form.chuaCoNguoiGiu')}</p>
              )}
            </div>
            {oSo('nhac_truoc_ngay', 'nhacTruocNgay')}
            {chuKyKm > 0 && oSo('nhac_truoc_km', 'nhacTruocKm')}
            <div className="sm:col-span-2">
              <Textarea {...register('ghi_chu')} label={t('baoTriSuaChua.form.ghiChu')} rows={2} />
            </div>
            {isEdit && (
              <Controller
                name="dang_dung"
                control={control}
                render={({ field }) => (
                  <ToggleSwitch
                    className="sm:col-span-2"
                    checked={field.value}
                    onChange={field.onChange}
                    label={t('baoTriSuaChua.lich.form.dangDung')}
                    description={t('baoTriSuaChua.lich.form.dangDungHint')}
                  />
                )}
              />
            )}
          </FormGrid>
        </FormSection>
      </form>
    </GenericDrawer>
  );
};

export default LichBaoDuongFormDrawer;
