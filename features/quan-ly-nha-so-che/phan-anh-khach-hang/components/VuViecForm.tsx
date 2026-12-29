import React, { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm, useWatch, type Resolver, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertTriangle, ImagePlus, Search } from 'lucide-react';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import MultiImageInput from '../../../../components/ui/MultiImageInput';
import Textarea from '../../../../components/ui/Textarea';
import { useEmployeesRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { TRANG_THAI } from '../../../../lib/constants';
import { uploadAnh } from '../../../../lib/media-upload';
import { getTodayISO } from '../../../../lib/utils';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import { dongLoiTrong, vuViecFormSchema, type VuViecFormInput, type VuViecFormValues } from '../core/schema';
import { suaDuocNoiDung, type QuyenNguoiDung } from '../core/trang-thai';
import { tuanIso } from '../core/thong-ke';
import type { DongLoiPakh, VuViecPakh } from '../core/types';
import {
  traContPakh,
  useCreatePakhVuViec,
  usePakhDanhMuc,
  useUpdatePakhVuViec,
} from '../hooks/use-phan-anh-khach-hang';
import { lienKetPhanAnh, type PrefillPhanAnh } from '../../tien-do-xuat-cont/services/tien-do.service';
import DongLoiEditor from './DongLoiEditor';

const MAX_ANH = 20;
const uploadAnhPakh = (file: File) => uploadAnh(file, 'phan-anh-kh');

interface Props {
  /** null = tạo mới. `dongLoi` đã tải xong (cha chỉ mount form khi có). */
  initial: { vu: VuViecPakh; dongLoi: DongLoiPakh[] } | null;
  quyen: QuyenNguoiDung;
  onClose: () => void;
  /** Điền sẵn từ kế hoạch xuất cont; chỉ gợi ý, người dùng kiểm tra mới lưu. */
  prefill?: Pick<PrefillPhanAnh, 'id_ke_hoach' | 'so_cont' | 'so_xe' | 'khach_hang' | 'ngay_xuat_cont' | 'pham_cap' | 'port' | 'farm_dong'> | null;
}

function toForm(vu: VuViecPakh, dong: DongLoiPakh[]): VuViecFormInput {
  return {
    ngay_nhan: vu.ngay_nhan,
    so_cont: vu.so_cont,
    so_xe: vu.so_xe ?? '',
    khach_hang: vu.khach_hang ?? '',
    ngay_xuat_cont: vu.ngay_xuat_cont ?? '',
    pham_cap: vu.pham_cap ?? '',
    port: vu.port ?? '',
    so_ngay_neo: vu.so_ngay_neo ?? '',
    farm_dong: vu.farm_dong ?? '',
    mo_ta: vu.mo_ta ?? '',
    hinh_anh_urls: vu.hinh_anh_urls,
    nguyen_nhan_goc: vu.nguyen_nhan_goc ?? '',
    bien_phap_khac_phuc: vu.bien_phap_khac_phuc ?? '',
    han_khac_phuc: vu.han_khac_phuc ?? '',
    id_nguoi_phu_trach: vu.id_nguoi_phu_trach ?? '',
    dong_loi: dong.map((d) => ({
      id: d.id,
      loai_don_vi: d.loai_don_vi,
      id_chi_nhanh: d.id_chi_nhanh,
      id_nhom_nguyen_nhan: d.id_nhom_nguyen_nhan ?? '',
      id_loai_loi: d.id_loai_loi ?? '',
      sl_thung_xuat: d.sl_thung_xuat,
      sl_thung_loi: d.sl_thung_loi,
      boi_thuong_usd: d.boi_thuong_usd,
      ghi_chu: d.ghi_chu ?? '',
    })),
  };
}

function formTrong(): VuViecFormInput {
  return {
    ngay_nhan: getTodayISO(),
    so_cont: '',
    so_xe: '',
    khach_hang: '',
    ngay_xuat_cont: '',
    pham_cap: '',
    port: '',
    so_ngay_neo: '',
    farm_dong: '',
    mo_ta: '',
    hinh_anh_urls: [],
    nguyen_nhan_goc: '',
    bien_phap_khac_phuc: '',
    han_khac_phuc: '',
    id_nguoi_phu_trach: '',
    dong_loi: [dongLoiTrong()],
  };
}

const VuViecForm: React.FC<Props> = ({ initial, quyen, onClose, prefill }) => {
  const { t } = useTranslation();
  const isEdit = !!initial;
  // Vụ đã chốt + không phải quản trị: chỉ sửa khối Khắc phục (DB cũng chặn).
  const khoa = isEdit && !suaDuocNoiDung(initial.vu.trang_thai, quyen);
  const createMutation = useCreatePakhVuViec(async (id) => {
    if (prefill?.id_ke_hoach) {
      try { await lienKetPhanAnh(prefill.id_ke_hoach, id); }
      catch (e) { toast.warning(`Đã lưu phản ánh nhưng chưa gắn được kế hoạch xuất cont: ${e instanceof Error ? e.message : ''}`); }
    }
    onClose();
  });
  const updateMutation = useUpdatePakhVuViec(onClose);
  const { data: danhMuc = [] } = usePakhDanhMuc();
  const { data: branches = [] } = useBranches();
  const { data: employees = [] } = useEmployeesRefQuery();

  const defaultValues = useMemo(() => (initial ? toForm(initial.vu, initial.dongLoi) : prefill ? {
    ...formTrong(), so_cont: prefill.so_cont ?? '', so_xe: prefill.so_xe ?? '', khach_hang: prefill.khach_hang ?? '',
    ngay_xuat_cont: prefill.ngay_xuat_cont ?? '', pham_cap: prefill.pham_cap ?? '', port: prefill.port ?? '', farm_dong: prefill.farm_dong ?? '',
  } : formTrong()), [initial, prefill]);
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<VuViecFormInput, unknown, VuViecFormValues>({
    // Schema có .default() nên kiểu input/output của zodResolver lệch nhẹ với useForm — ép về đúng cặp.
    resolver: zodResolver(vuViecFormSchema) as unknown as Resolver<VuViecFormInput, unknown, VuViecFormValues>,
    defaultValues,
  });

  const ngayXuat = useWatch({ control, name: 'ngay_xuat_cont' });
  const tuanText = useMemo(() => {
    const w = ngayXuat ? tuanIso(ngayXuat) : null;
    return w ? `T${w.tuan}/${w.nam}` : '';
  }, [ngayXuat]);

  const [dangTra, setDangTra] = useState(false);
  const [khongThay, setKhongThay] = useState(false);
  const lastTra = useRef<string>(initial?.vu.so_cont.trim().toUpperCase() ?? '');

  /** Tra số cont trong Đăng ký nhận hàng: chỉ điền ô đang trống, trừ khi bấm «Tra» (force) thì ghi đè. */
  const traCont = async (force: boolean) => {
    const so = String(getValues('so_cont') ?? '').trim();
    if (!so || khoa) return;
    lastTra.current = so.toUpperCase();
    setDangTra(true);
    try {
      const kq = await traContPakh(so);
      setKhongThay(!kq);
      if (!kq) return;
      const dien = (name: 'so_xe' | 'khach_hang' | 'ngay_xuat_cont' | 'farm_dong', v: string | null) => {
        if (!v) return;
        if (force || !String(getValues(name) ?? '').trim()) setValue(name, v, { shouldDirty: true });
      };
      dien('so_xe', kq.so_xe);
      dien('khach_hang', kq.khach_hang);
      dien('ngay_xuat_cont', kq.ngay_xuat);
      dien('farm_dong', kq.farm_dong);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDangTra(false);
    }
  };

  const usedIds = useMemo(() => {
    const s = new Set<string>();
    for (const d of initial?.dongLoi ?? []) {
      if (d.id_nhom_nguyen_nhan) s.add(d.id_nhom_nguyen_nhan);
      if (d.id_loai_loi) s.add(d.id_loai_loi);
    }
    return s;
  }, [initial]);
  const optsDanhMuc = (loai: 'nhom_nguyen_nhan' | 'loai_loi') =>
    danhMuc.filter((d) => d.loai === loai && (d.dang_dung || usedIds.has(d.id))).map((d) => ({ value: d.id, label: d.ten }));
  const nhomOptions = useMemo(() => optsDanhMuc('nhom_nguyen_nhan'), [danhMuc, usedIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const loaiLoiOptions = useMemo(() => optsDanhMuc('loai_loi'), [danhMuc, usedIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const farmOptions = useMemo(() => {
    const dung = new Set((initial?.dongLoi ?? []).map((d) => d.id_chi_nhanh).filter(Boolean));
    return branches
      .filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG || dung.has(b.id))
      .map((b) => ({ value: b.id, label: b.ten_chi_nhanh }));
  }, [branches, initial]);

  const nguoiOptions = useMemo(
    () => employees.map((e) => ({ value: e.id, label: e.ho_ten, subLabel: e.ma_nhan_vien })),
    [employees]
  );

  const pending = isSubmitting || createMutation.isPending || updateMutation.isPending;

  const onSubmit: SubmitHandler<VuViecFormValues> = (values) => {
    if (initial) {
      updateMutation.mutate({
        id: initial.vu.id,
        values,
        idDongCu: initial.dongLoi.map((d) => d.id),
        chiKhacPhuc: khoa,
      });
    } else {
      createMutation.mutate(values);
    }
  };

  const text = (
    name: 'so_xe' | 'khach_hang' | 'pham_cap' | 'port' | 'farm_dong',
    labelKey: string,
    extra?: React.InputHTMLAttributes<HTMLInputElement>
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Input
          {...field}
          {...extra}
          value={field.value ?? ''}
          label={t(labelKey)}
          disabled={khoa}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <GenericDrawer
      title={t(isEdit ? 'phanAnhKhachHang.form.titleEdit' : 'phanAnhKhachHang.form.titleCreate')}
      subtitle={isEdit ? initial.vu.ma_vu_viec : t('phanAnhKhachHang.form.subtitle')}
      icon={<AlertTriangle className="text-primary" size={22} />}
      onClose={onClose}
      isDirty={isDirty}
      maxWidthClass={DRAWER_WIDTH_FORM}
      footer={
        <FormDrawerFooter
          formId="phan-anh-khach-hang-form"
          onCancel={onClose}
          isEdit={isEdit}
          isLoading={pending}
          saveLabel={t('common.save')}
          createLabel={t('common.create')}
          cancelLabel={t('common.cancel')}
        />
      }
    >
      <form id="phan-anh-khach-hang-form" className="space-y-6 pb-4" onSubmit={handleSubmit(onSubmit)}>
        {khoa && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-800 dark:text-amber-200">
            {t('phanAnhKhachHang.form.daChotHint')}
          </div>
        )}

        <FormSection title={t('phanAnhKhachHang.form.khoiThongTinCont')}>
          <FormGrid cols={2}>
            <div>
              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <Controller
                    name="so_cont"
                    control={control}
                    render={({ field }) => (
                      <Input
                        {...field}
                        value={field.value ?? ''}
                        label={t('phanAnhKhachHang.col.soCont')}
                        required
                        disabled={khoa}
                        autoCapitalize="characters"
                        placeholder="EMCU 547xxxx"
                        onBlur={() => {
                          field.onBlur();
                          const so = String(field.value ?? '').trim().toUpperCase();
                          if (so && so !== lastTra.current) void traCont(false);
                        }}
                        error={errors.so_cont?.message}
                      />
                    )}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void traCont(true)}
                  isLoading={dangTra}
                  disabled={khoa}
                  className="h-10 shrink-0"
                >
                  <Search size={14} className="mr-1.5" /> {t('phanAnhKhachHang.form.tra')}
                </Button>
              </div>
              {khongThay && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">{t('phanAnhKhachHang.form.khongThayCont')}</p>
              )}
            </div>
            <Controller
              name="ngay_nhan"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  type="date"
                  label={t('phanAnhKhachHang.col.ngayNhan')}
                  required
                  disabled={khoa}
                  error={errors.ngay_nhan?.message}
                />
              )}
            />
            {text('so_xe', 'phanAnhKhachHang.col.soXe')}
            {text('khach_hang', 'phanAnhKhachHang.col.khachHang')}
            <Controller
              name="ngay_xuat_cont"
              control={control}
              render={({ field }) => (
                <Input {...field} value={field.value ?? ''} type="date" label={t('phanAnhKhachHang.col.ngayXuatCont')} disabled={khoa} />
              )}
            />
            <Input label={t('phanAnhKhachHang.col.tuan')} value={tuanText} readOnly disabled placeholder="—" />
            {text('pham_cap', 'phanAnhKhachHang.col.phamCap')}
            {text('port', 'phanAnhKhachHang.col.port')}
            <Controller
              name="so_ngay_neo"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  value={(field.value ?? '') as string | number}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  label={t('phanAnhKhachHang.col.soNgayNeo')}
                  disabled={khoa}
                  error={errors.so_ngay_neo?.message}
                />
              )}
            />
            {text('farm_dong', 'phanAnhKhachHang.col.farmDong')}
          </FormGrid>
          <div className="mt-3">
            <Controller
              name="mo_ta"
              control={control}
              render={({ field }) => (
                <Textarea label={t('phanAnhKhachHang.col.moTa')} {...field} value={field.value ?? ''} rows={3} disabled={khoa} />
              )}
            />
          </div>
        </FormSection>

        <FormSection title={t('phanAnhKhachHang.form.khoiDongLoi')}>
          <DongLoiEditor
            control={control}
            setValue={setValue}
            errors={errors}
            disabled={khoa}
            nhomOptions={nhomOptions}
            loaiLoiOptions={loaiLoiOptions}
            farmOptions={farmOptions}
          />
        </FormSection>

        <FormSection title={t('phanAnhKhachHang.form.khoiKhacPhuc')}>
          <div className="space-y-3">
            <Controller
              name="nguyen_nhan_goc"
              control={control}
              render={({ field }) => (
                <Textarea label={t('phanAnhKhachHang.form.nguyenNhanGoc')} {...field} value={field.value ?? ''} rows={3} />
              )}
            />
            <Controller
              name="bien_phap_khac_phuc"
              control={control}
              render={({ field }) => (
                <Textarea label={t('phanAnhKhachHang.form.bienPhap')} {...field} value={field.value ?? ''} rows={3} />
              )}
            />
            <FormGrid cols={2}>
              <Controller
                name="han_khac_phuc"
                control={control}
                render={({ field }) => (
                  <Input {...field} value={field.value ?? ''} type="date" label={t('phanAnhKhachHang.form.hanKhacPhuc')} />
                )}
              />
              <Controller
                name="id_nguoi_phu_trach"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('phanAnhKhachHang.form.nguoiPhuTrach')}
                    options={nguoiOptions}
                    value={field.value || null}
                    onChange={(v: string | number | null) => field.onChange(v != null ? String(v) : '')}
                    clearable
                  />
                )}
              />
            </FormGrid>
            <Controller
              name="hinh_anh_urls"
              control={control}
              render={({ field }) => (
                <MultiImageInput
                  icon={<ImagePlus size={12} />}
                  value={(field.value ?? []).map((src) => ({ id: src, src }))}
                  onChange={(items) =>
                    field.onChange(items.map((i) => i.src).filter((s): s is string => typeof s === 'string' && s.trim().length > 0))
                  }
                  uploadFile={uploadAnhPakh}
                  maxFiles={MAX_ANH}
                  maxSizeMB={8}
                  columns={4}
                  hint={t('phanAnhKhachHang.anh.hint')}
                />
              )}
            />
          </div>
        </FormSection>
      </form>
    </GenericDrawer>
  );
};

export default VuViecForm;
