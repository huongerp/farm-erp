import React, { useEffect, useMemo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, useWatch, Controller, type SubmitHandler, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Boxes } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import NumberInput from '../../../../components/ui/NumberInput';
import { duBaoSlDongThungFormSchema, type DuBaoSlDongThungFormValues } from '../core/schema';
import type { FarmDuBaoSlDongThung } from '../core/types';
import { cn, formatNumberVN } from '../../../../lib/utils';
import {
  apBuong45DgdvVaoDuBaoForm,
  apCanMauDgdvVaoDuBaoForm,
  apTongThuDgdvVaoDuBaoForm,
  tinhBuongNhapThucTe,
  defaultFormValues,
  farmDuBaoSlDongThungToForm,
  computeKpiFromForm,
} from '../core/form-mappers';
import { apCaiDatVaoDuBaoForm, caiDatDuBaoTheoNgay, type OTheoCaiDat } from '../core/cai-dat';
import { useDuBaoCaiDat } from '../hooks/use-du-bao-cai-dat';
import { DGDV_BANG_DANH_GIA_URL, useDgdvBuong45NaiNgay, useDgdvCanMauNgay } from '../../danh-gia-dau-vao/hooks/use-dgdv-tong-ngay';
import {
  useCreateDuBaoSlDongThung,
  useDuBaoThuKscNgay,
  useDuBaoTonNgay,
  useUpdateDuBaoSlDongThung,
} from '../hooks/use-du-bao-sl-dong-thung';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';
import { TRANG_THAI } from '../../../../lib/constants';
import GenericDrawer, { DRAWER_WIDTH_BAO_CAO_NHAN_CONG } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';

interface Props {
  branches: Branch[];
  initialData?: FarmDuBaoSlDongThung | null;
  preferredBranch?: { id_chi_nhanh: string; ten_chi_nhanh: string } | null;
  onClose: () => void;
}

const inputCell = 'bg-amber-50/80 dark:bg-amber-950/25';

const DuBaoSlDongThungForm: React.FC<Props> = ({ branches, initialData, preferredBranch, onClose }) => {
  const { t } = useTranslation();
  const isEdit = !!initialData;
  const createMutation = useCreateDuBaoSlDongThung(onClose);
  const updateMutation = useUpdateDuBaoSlDongThung(onClose);

  // Tách giá trị nguyên thuỷ trước để deps của useMemo khớp đúng những gì thân hàm đọc.
  const initialIdChiNhanh = initialData?.id_chi_nhanh;
  const initialTenChiNhanh = initialData?.ten_chi_nhanh;
  const preferredIdChiNhanh = preferredBranch?.id_chi_nhanh;
  const preferredTenChiNhanh = preferredBranch?.ten_chi_nhanh;

  const branchComboboxOptions = useMemo(() => {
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
          label: `${initialTenChiNhanh} (${t('duBaoSlDongThung.form.branchInactiveHint')})`,
          subLabel: '',
        });
      }
    }
    return opts;
  }, [branches, initialIdChiNhanh, initialTenChiNhanh, t]);

  const defaultValues = useMemo(() => {
    if (initialData) return farmDuBaoSlDongThungToForm(initialData);
    const base = defaultFormValues();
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
  } = useForm<DuBaoSlDongThungFormValues>({
    resolver: zodResolver(duBaoSlDongThungFormSchema) as Resolver<DuBaoSlDongThungFormValues>,
    defaultValues,
  });

  const idChiNhanh = useWatch({ control, name: 'id_chi_nhanh' });
  const ngay = useWatch({ control, name: 'ngay' });
  const giaTriForm = useWatch({ control }) as DuBaoSlDongThungFormValues;
  // Phiếu MỚI: thu hồi / quy cách / quy đổi theo Cài đặt của ngày + nhà đang chọn, trừ ô người dùng đã sửa.
  // Tính lúc render (như số ĐGĐV bên dưới) nên đổi ngày / nhà là đổi theo. Sửa phiếu cũ: giữ số đã lưu.
  const { data: mocCaiDat, isPending: dangTaiCaiDat, isError: caiDatLoi } = useDuBaoCaiDat(!isEdit);
  const [oDaSua, setODaSua] = useState<ReadonlySet<OTheoCaiDat>>(() => new Set());
  const caiDat = !isEdit && mocCaiDat ? caiDatDuBaoTheoNgay(mocCaiDat, ngay ?? '', idChiNhanh) : null;
  const watched = apCaiDatVaoDuBaoForm(giaTriForm, caiDat, oDaSua);
  const suaOTheoCaiDat = (o: OTheoCaiDat, n: number) => {
    // NumberInput gọi onChange cả khi rời ô mà không gõ gì → số không đổi thì không tính là đã sửa.
    if (n === watched[o]) return;
    setODaSua((cu) => new Set(cu).add(o));
    setValue(o, n, { shouldDirty: true });
  };
  // Dòng 10 khoá: tồn đầu + Tổng thu ĐGĐV + KSC − tồn cuối (tồn theo Báo cáo sơ chế cùng ngày), live;
  // dòng 11, 13, 15 tính lại theo số này.
  // Thu / KSC: theo ĐGĐV, ngày chưa có ĐGĐV thì theo Báo cáo sơ chế (migration 102).
  const { data: tongDgdv, isError: dgdvLoi } = useDuBaoThuKscNgay(ngay, idChiNhanh);
  const { data: tonNgay, isError: tonLoi } = useDuBaoTonNgay(ngay, idChiNhanh);
  // Dòng 1–2: từ mốc áp dụng (cột ap_dung) lấy Σ cân mẫu mọi chuyến trong ngày, DB trigger ghi đè khi lưu.
  const { data: canMauDgdv, isError: canMauLoi } = useDgdvCanMauNgay(ngay, idChiNhanh);
  const canMauKhoa = canMauDgdv?.ap_dung === true;
  const tongThuDgdv = tongDgdv?.tong_thu ?? null;
  const kscDgdv = tongDgdv?.ksc ?? 0;
  const buongNhapThucTe = tongThuDgdv != null && tonNgay ? tinhBuongNhapThucTe(tongThuDgdv, tonNgay, kscDgdv) : null;
  // Dòng 10.1: buồng 4-5 nải theo ĐGĐV cùng ngày (trừ huỷ), DB trigger ghi đè khi lưu; dòng 10.2, 11, 13, 15 tính lại theo số này.
  const { data: buong45Dgdv, isError: buong45Loi } = useDgdvBuong45NaiNgay(ngay, idChiNhanh);
  const apSoLieuDgdv = (v: DuBaoSlDongThungFormValues) =>
    apBuong45DgdvVaoDuBaoForm(
      apTongThuDgdvVaoDuBaoForm(apCanMauDgdvVaoDuBaoForm(v, canMauDgdv), tongThuDgdv, tonNgay, kscDgdv),
      buong45Dgdv
    );
  const kpi = computeKpiFromForm(apSoLieuDgdv(watched));
  const buong45Hien = apBuong45DgdvVaoDuBaoForm(watched, buong45Dgdv).so_buong_4_5_nai;

  useEffect(() => {
    // Không reset nếu người dùng đã bắt đầu sửa — cùng lý do đã sửa ở BaoCaoSoCheForm.
    if (isDirty) return;
    reset(defaultValues);
  }, [defaultValues, reset, isDirty]);

  useEffect(() => {
    if (!idChiNhanh) {
      setValue('ten_chi_nhanh', '');
      return;
    }
    const b = branches.find((x) => String(x.id) === String(idChiNhanh));
    if (b) setValue('ten_chi_nhanh', b.ten_chi_nhanh);
  }, [idChiNhanh, branches, setValue]);

  const onSubmit: SubmitHandler<DuBaoSlDongThungFormValues> = (raw) => {
    // Gửi đúng số đang hiện ở dòng 10 (DB trigger vẫn ghi đè theo ĐGĐV + Báo cáo sơ chế dù gửi gì);
    // dòng 1–2 từ mốc áp dụng cũng theo ĐGĐV (trigger ghi đè).
    const data = apSoLieuDgdv(apCaiDatVaoDuBaoForm(raw, caiDat, oDaSua));
    if (isEdit && initialData) {
      updateMutation.mutate({ id: initialData.id, data });
      return;
    }
    createMutation.mutate(data);
  };

  const readOnlyNum = useCallback((n: number | null, bold?: boolean) => {
    const text = n == null ? '—' : formatNumberVN(n);
    return (
      <span
        className={cn(
          'block w-full text-right tabular-nums text-sm py-1.5 px-2',
          bold ? 'font-bold text-primary' : 'font-medium text-foreground'
        )}
      >
        {text}
      </span>
    );
  }, []);

  return (
    <GenericDrawer
      onClose={onClose}
      isDirty={isDirty}
      title={isEdit ? t('duBaoSlDongThung.form.editTitle') : t('duBaoSlDongThung.form.createTitle')}
      maxWidthClass={DRAWER_WIDTH_BAO_CAO_NHAN_CONG}
      icon={<Boxes size={18} />}
      footer={
        <FormDrawerFooter
          onCancel={onClose}
          formId="dbdt-form"
          isLoading={isSubmitting || (!isEdit && dangTaiCaiDat) || createMutation.isPending || updateMutation.isPending}
          saveLabel={t('common.save')}
          createLabel={t('common.create')}
          cancelLabel={t('common.cancel')}
          isEdit={isEdit}
        />
      }
    >
      <form id="dbdt-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('duBaoSlDongThung.form.ngay')} icon={<Building2 size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Controller
              name="ngay"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  type="date"
                  label={t('duBaoSlDongThung.form.ngay')}
                  required
                  error={errors.ngay?.message}
                />
              )}
            />
            <Controller
              name="id_chi_nhanh"
              control={control}
              render={({ field }) => (
                <Combobox
                  label={t('duBaoSlDongThung.form.branch')}
                  options={branchComboboxOptions}
                  value={field.value ?? ''}
                  onChange={(v) => field.onChange(v ? String(v) : '')}
                  placeholder={t('duBaoSlDongThung.form.branchPlaceholder')}
                  required
                  error={errors.id_chi_nhanh?.message as string | undefined}
                />
              )}
            />
          </FormGrid>
          <Controller
            name="ghi_chu"
            control={control}
            render={({ field }) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                label={t('duBaoSlDongThung.form.ghiChuPhieu')}
                rows={4}
                className="mt-3 min-h-[6rem] whitespace-pre-wrap w-full max-w-none"
              />
            )}
          />
        </FormSection>

        <FormSection title={t('duBaoSlDongThung.form.sectionBangTinh')} icon={<Boxes size={14} />} variant="primary">
          {caiDatLoi && !mocCaiDat && (
            <p className="mb-2 text-xs text-destructive">{t('duBaoSlDongThung.form.caiDatLoi')}</p>
          )}
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm md:min-w-[42rem] max-md:block">
              <thead className="max-md:hidden">
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-center px-2 py-2 font-medium w-12">{t('duBaoSlDongThung.form.colStt')}</th>
                  <th className="text-left px-3 py-2 font-medium min-w-[12rem]">{t('duBaoSlDongThung.form.colHangMuc')}</th>
                  <th className="text-right px-2 py-2 font-medium min-w-[8rem]">{t('duBaoSlDongThung.form.colGiaTri')}</th>
                  <th className="text-left px-2 py-2 font-medium w-28">{t('duBaoSlDongThung.form.colDonVi')}</th>
                  <th className="text-left px-2 py-2 font-medium min-w-[14rem]">{t('duBaoSlDongThung.form.colGhiChu')}</th>
                </tr>
              </thead>
              <tbody className="max-md:block">
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">1</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row1')}</td>
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', !canMauKhoa && inputCell)}>
                    {canMauKhoa ? (
                      readOnlyNum(canMauDgdv?.so_buong ?? 0)
                    ) : (
                      <Controller
                        name="so_buong_can_mau"
                        control={control}
                        render={({ field }) => (
                          <NumberInput
                            compact
                            value={field.value}
                            onChange={(n) => field.onChange(Math.max(0, Math.floor(n)))}
                            maxFractionDigits={0}
                            className="border-0 bg-transparent shadow-none"
                          />
                        )}
                      />
                    )}
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitBuong')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">
                    {canMauKhoa ? (
                      <a
                        href={DGDV_BANG_DANH_GIA_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t('duBaoSlDongThung.form.row1NoteKhoaTitle')}
                        className="text-primary hover:underline"
                      >
                        {t('duBaoSlDongThung.form.row1NoteKhoa')}
                      </a>
                    ) : (
                      t('duBaoSlDongThung.form.row1Note')
                    )}
                    {canMauLoi && <span className="block text-destructive">{t('duBaoSlDongThung.form.dgdvLoi')}</span>}
                  </td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">2</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row2')}</td>
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', !canMauKhoa && inputCell)}>
                    {canMauKhoa ? (
                      readOnlyNum(canMauDgdv?.tong_kg ?? 0)
                    ) : (
                      <Controller
                        name="tong_can_nang_mau"
                        control={control}
                        render={({ field }) => (
                          <NumberInput
                            compact
                            value={field.value}
                            onChange={field.onChange}
                            maxFractionDigits={4}
                            className="border-0 bg-transparent shadow-none"
                          />
                        )}
                      />
                    )}
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKg')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">
                    {canMauKhoa ? (
                      <a
                        href={DGDV_BANG_DANH_GIA_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t('duBaoSlDongThung.form.row2NoteKhoaTitle')}
                        className="text-primary hover:underline"
                      >
                        {t('duBaoSlDongThung.form.row2NoteKhoa')}
                      </a>
                    ) : (
                      t('duBaoSlDongThung.form.row2Note')
                    )}
                  </td>
                </tr>
                <tr className="border-b border-border/80 bg-muted/20 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">3</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row3')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.can_nang_binh_quan_buong)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKgPerBuong')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row3Note')}</td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">4</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row4')}</td>
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', inputCell)}>
                    <Controller
                      name="tong_buong_nhap_ke_hoach"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          compact
                          value={field.value}
                          onChange={(n) => field.onChange(Math.max(0, Math.floor(n)))}
                          maxFractionDigits={0}
                          className="border-0 bg-transparent shadow-none"
                        />
                      )}
                    />
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitBuong')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row4Note')}</td>
                </tr>
                <tr className="border-b border-border/80 bg-muted/20 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">5</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row5')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.tong_khoi_luong_ke_hoach)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKg')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row5Note')}</td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">6</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row6')}</td>
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', inputCell)}>
                    <NumberInput
                      compact
                      value={watched.ty_le_thu_hoi_ke_hoach_pct}
                      onChange={(n) => suaOTheoCaiDat('ty_le_thu_hoi_ke_hoach_pct', Math.min(100, Math.max(0, n)))}
                      max={100}
                      maxFractionDigits={2}
                      className="border-0 bg-transparent shadow-none"
                    />
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitPercent')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row6Note')}</td>
                </tr>
                <tr className="border-b border-border/80 bg-muted/20 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">7</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row7')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.khoi_luong_dong_thung_ke_hoach)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKg')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row7Note')}</td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">8</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row8')}</td>
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', inputCell)}>
                    <NumberInput
                      compact
                      value={watched.quy_cach_dong_thung_ke_hoach}
                      onChange={(n) => suaOTheoCaiDat('quy_cach_dong_thung_ke_hoach', n)}
                      maxFractionDigits={4}
                      className="border-0 bg-transparent shadow-none"
                    />
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKgPerThung')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row8Note')}</td>
                </tr>
                <tr className="border-b border-border/80 bg-primary/10 dark:bg-primary/15 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center font-bold text-primary tabular-nums max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">9</td>
                  <td className="px-3 py-2 font-bold text-primary max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row9')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.tong_so_thung_ke_hoach, true)}</td>
                  <td className="px-2 py-2 font-medium text-primary max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitThung')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row9Note')}</td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">10</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row10')}</td>
                  {/* Ô khoá: số do DB ghi đè theo ĐGĐV + Báo cáo sơ chế, không cho nhập tay (kể cả quản trị). */}
                  <td className="px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(buongNhapThucTe)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitBuong')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">
                    <a
                      href={DGDV_BANG_DANH_GIA_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('duBaoSlDongThung.form.row10NoteTitle')}
                      className="text-primary hover:underline"
                    >
                      {tongThuDgdv != null && tonNgay
                        ? t('duBaoSlDongThung.form.row10NoteChiTiet', {
                            tonDau: formatNumberVN(tonNgay.ton_dau),
                            thu: formatNumberVN(tongThuDgdv),
                            ksc: formatNumberVN(kscDgdv),
                            tonCuoi: formatNumberVN(tonNgay.ton_cuoi),
                          })
                        : t('duBaoSlDongThung.form.row10Note')}
                    </a>
                    {tongDgdv && !tongDgdv.tu_dgdv && (
                      <span className="block text-amber-600 dark:text-amber-400">
                        {t('duBaoSlDongThung.form.row10ThuTheoBcsc')}
                      </span>
                    )}
                    {dgdvLoi && <span className="block text-destructive">{t('duBaoSlDongThung.form.dgdvLoi')}</span>}
                    {tonLoi && <span className="block text-destructive">{t('duBaoSlDongThung.form.tonLoi')}</span>}
                  </td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">10.1</td>
                  <td className="px-3 py-2 pl-6 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row10_1')}</td>
                  {/* Ô khoá: số do DB ghi đè theo ĐGĐV, không cho nhập tay. */}
                  <td className="px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(buong45Hien)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitBuong')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">
                    <a
                      href={DGDV_BANG_DANH_GIA_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('duBaoSlDongThung.form.row10_1NoteTitle')}
                      className="text-primary hover:underline"
                    >
                      {t('duBaoSlDongThung.form.row10_1Note')}
                    </a>
                    {buong45Loi && <span className="block text-destructive">{t('duBaoSlDongThung.form.dgdvLoi')}</span>}
                  </td>
                </tr>
                <tr className="border-b border-border/80 bg-muted/20 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">10.2</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row10_2')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.tong_buong_quy_doi_thuc_te)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitBuong')}</td>
                  {/* % quy đổi: người sửa được phiếu tự chỉnh (cùng quyền với tỷ lệ thu hồi thực tế ở dòng 12). */}
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1">{t('duBaoSlDongThung.form.row10_2Note')}</span>
                      <div className={cn('w-24 shrink-0 rounded-md border border-border', inputCell)} title={t('duBaoSlDongThung.form.tyLeQuyDoi')}>
                        <NumberInput
                          compact
                          value={watched.ty_le_quy_doi_4_5_nai_pct}
                          onChange={(n) => suaOTheoCaiDat('ty_le_quy_doi_4_5_nai_pct', Math.min(100, Math.max(0, n)))}
                          max={100}
                          maxFractionDigits={2}
                          className="border-0 bg-transparent shadow-none"
                        />
                      </div>
                      <span className="shrink-0">{t('duBaoSlDongThung.form.unitPercent')}</span>
                    </div>
                  </td>
                </tr>
                <tr className="border-b border-border/80 bg-muted/20 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">11</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row11')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.tong_khoi_luong_thuc_te)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKg')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row11Note')}</td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">12</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row12')}</td>
                  {/* Người sửa được phiếu tự chỉnh % (chuối không đạt → giảm để mục tiêu thu hồi sát thực tế). */}
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', inputCell)}>
                    <NumberInput
                      compact
                      value={watched.ty_le_thu_hoi_thuc_te_pct}
                      onChange={(n) => suaOTheoCaiDat('ty_le_thu_hoi_thuc_te_pct', Math.min(100, Math.max(0, n)))}
                      max={100}
                      maxFractionDigits={2}
                      className="border-0 bg-transparent shadow-none"
                    />
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitPercent')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row12Note')}</td>
                </tr>
                <tr className="border-b border-border/80 bg-muted/20 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">13</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row13')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.khoi_luong_dong_thung_thuc_te)}</td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKg')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row13Note')}</td>
                </tr>
                <tr className="border-b border-border/80 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center tabular-nums text-muted-foreground max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">14</td>
                  <td className="px-3 py-2 text-muted-foreground max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row14')}</td>
                  <td className={cn('px-1 py-1 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10', inputCell)}>
                    <NumberInput
                      compact
                      value={watched.quy_cach_dong_thung_thuc_te}
                      onChange={(n) => suaOTheoCaiDat('quy_cach_dong_thung_thuc_te', n)}
                      maxFractionDigits={4}
                      className="border-0 bg-transparent shadow-none"
                    />
                  </td>
                  <td className="px-2 py-2 text-muted-foreground max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitKgPerThung')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row14Note')}</td>
                </tr>
                <tr className="border-b border-border/80 bg-primary/15 dark:bg-primary/20 last:border-0 max-md:grid max-md:grid-cols-[1.75rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:p-3.5">
                  <td className="px-2 py-2 text-center font-bold text-primary tabular-nums max-md:col-start-1 max-md:p-0 max-md:text-xs max-md:pt-0.5">15</td>
                  <td className="px-3 py-2 font-bold text-primary max-md:col-span-2 max-md:p-0 max-md:text-sm">{t('duBaoSlDongThung.form.row15')}</td>
                  <td className="px-2 py-2 max-md:col-start-2 max-md:p-0 max-md:[&_input]:h-10">{readOnlyNum(kpi.tong_so_thung_thuc_te, true)}</td>
                  <td className="px-2 py-2 font-medium text-primary max-md:col-start-3 max-md:p-0 max-md:self-center max-md:text-xs">{t('duBaoSlDongThung.form.unitThung')}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground leading-snug max-md:col-start-2 max-md:col-span-2 max-md:p-0">{t('duBaoSlDongThung.form.row15Note')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </FormSection>
      </form>
    </GenericDrawer>
  );
};

export default DuBaoSlDongThungForm;
