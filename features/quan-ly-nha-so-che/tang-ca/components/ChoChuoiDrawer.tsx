import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import dayjs from 'dayjs';
import { Camera, Hourglass, RefreshCw, Timer } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import Textarea from '../../../../components/ui/Textarea';
import MultiImageInput, { type ImageItem } from '../../../../components/ui/MultiImageInput';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import Modal from '../../../../components/shared/Modal';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { uploadAnh } from '../../../../lib/media-upload';
import { formatDateTimeShort, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { choChuoiFormSchema, type ChoChuoiFormInput, type ChoChuoiFormValues } from '../core/schema';
import {
  hanhDongChoChuoi,
  KHAU_CHO,
  LY_DO_CHO,
  phieuTrungGio,
  tinhGioCho,
  tinhGioTru,
  trangThaiAnhCho,
  type FarmChoChuoi,
  type KhauCho,
} from '../core/cho-chuoi';
import { useTangCaPermissions } from '../hooks/use-phieu-ot';
import { useFarmTangCa } from '../hooks/use-tong-hop-tang-ca';
import {
  useChoChuoiById,
  useChoChuoiCungNgay,
  useDoiTrangThaiChoChuoi,
  useLuuChoChuoi,
  useTinhLaiNangSuat,
  useXoaChoChuoi,
} from '../hooks/use-cho-chuoi';

const urlsToItems = (urls: string[]): ImageItem[] => urls.map((src) => ({ id: src, src }));
const itemsToUrls = (items: ImageItem[]): string[] =>
  items.map((i) => i.src).filter((s): s is string => typeof s === 'string' && s.trim().length > 0);
const so2 = (n: number) => formatNumberVN(n, { maxFractionDigits: 2 });
const clsCanhBao =
  'rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-100';

interface Props {
  /** null = tạo mới. */
  id: string | null;
  onClose: () => void;
}

const ChoChuoiDrawer: React.FC<Props> = ({ id, onClose }) => {
  const { t } = useTranslation();
  const q = useChoChuoiById(id);
  if (id && !q.data) {
    return (
      <GenericDrawer title={t('tangCa.choChuoi.form.titleSua')} onClose={onClose} maxWidthClass={DRAWER_WIDTH_FORM}>
        {q.isPending ? (
          <LoadingSpinnerWithText text={t('tangCa.phieu.form.dangTai')} className="py-10" />
        ) : (
          <EmptyState title={t('tangCa.phieu.form.khongThay')} />
        )}
      </GenericDrawer>
    );
  }
  return <ChoChuoiForm key={q.data?.id ?? 'moi'} phieu={q.data ?? null} onClose={onClose} />;
};

export const ChoChuoiForm: React.FC<{ phieu: FarmChoChuoi | null; onClose: () => void }> = ({ phieu, onClose }) => {
  const { t } = useTranslation();
  const perm = useTangCaPermissions();
  const { farms } = useFarmTangCa();
  const isNew = !phieu;

  const defaults = useMemo<ChoChuoiFormInput>(
    () => ({
      ngay: phieu?.ngay ?? dayjs().format('YYYY-MM-DD'),
      // Người chỉ thuộc một nhà thì điền sẵn nhà đó.
      id_chi_nhanh: phieu?.id_chi_nhanh ?? (farms.length === 1 ? farms[0].id : ''),
      ten_chi_nhanh: phieu?.ten_chi_nhanh ?? null,
      khau: phieu?.khau ?? 'toan_chuyen',
      so_nguoi: phieu?.so_nguoi ?? '',
      gio_bat_dau: phieu?.gio_bat_dau ?? '',
      gio_ket_thuc: phieu?.gio_ket_thuc ?? '',
      ly_do: phieu?.ly_do ?? 'xe_ve_tre',
      ty_le_tru: phieu?.ty_le_tru ?? 100,
      anh_bat_dau_urls: phieu?.anh_bat_dau_urls ?? [],
      anh_ket_thuc_urls: phieu?.anh_ket_thuc_urls ?? [],
      ghi_chu: phieu?.ghi_chu ?? null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ChoChuoiFormInput, unknown, ChoChuoiFormValues>({
    resolver: zodResolver(choChuoiFormSchema) as unknown as Resolver<ChoChuoiFormInput, unknown, ChoChuoiFormValues>,
    defaultValues: defaults,
  });
  const w = useWatch({ control });
  const ngay = (w.ngay as string) || '';
  const idFarm = (w.id_chi_nhanh as string) || '';
  const batDau = (w.gio_bat_dau as string) || '';
  const ketThuc = (w.gio_ket_thuc as string) || '';

  const hanh = hanhDongChoChuoi(phieu?.trang_thai ?? 'nhap', {
    duocDuyet: perm.duocDuyet,
    canCreate: perm.canCreate,
    canDelete: perm.canDelete,
    canUpdate: isNew ? perm.canCreate : perm.canUpdate,
  });
  const khoa = !hanh.suaHet;

  const gioCho = tinhGioCho(w.so_nguoi, batDau, ketThuc);
  const gioTru = tinhGioTru(gioCho, w.ty_le_tru);
  const cungNgay = useChoChuoiCungNgay(idFarm, ngay);
  const trung = phieuTrungGio(
    { id: phieu?.id ?? null, khau: w.khau as KhauCho, gio_bat_dau: batDau, gio_ket_thuc: ketThuc },
    cungNgay.data ?? []
  );
  const anh = trangThaiAnhCho({
    anh_bat_dau_urls: (w.anh_bat_dau_urls as string[]) ?? [],
    anh_ket_thuc_urls: (w.anh_ket_thuc_urls as string[]) ?? [],
  });

  const luu = useLuuChoChuoi(onClose);
  const doiTrangThai = useDoiTrangThaiChoChuoi(onClose);
  const xoa = useXoaChoChuoi(onClose);
  const tinhLai = useTinhLaiNangSuat();
  const dangLam = luu.isPending || doiTrangThai.isPending || xoa.isPending || tinhLai.isPending;
  const [hoiLyDo, setHoiLyDo] = useState(false);
  const [lyDo, setLyDo] = useState('');

  const farmOptions = useMemo(() => {
    const m = new Map(farms.map((f) => [f.id, f.ten]));
    if (phieu && !m.has(phieu.id_chi_nhanh)) m.set(phieu.id_chi_nhanh, phieu.ten_chi_nhanh ?? phieu.id_chi_nhanh);
    return [...m.entries()].map(([value, label]) => ({ value, label }));
  }, [farms, phieu]);

  const guiForm = (guiDuyet: boolean) =>
    handleSubmit((values) => {
      const ten = farmOptions.find((o) => o.value === values.id_chi_nhanh)?.label ?? phieu?.ten_chi_nhanh ?? null;
      luu.mutate({ phieu, values: { ...values, ten_chi_nhanh: ten }, guiDuyet });
    })();

  const xacNhanXoa = () => {
    if (!phieu) return;
    useConfirmStore.getState().confirm({
      title: t('tangCa.choChuoi.xoa.tieuDe'),
      message: t('tangCa.choChuoi.xoa.noiDung', { ngay: formatYmdToDisplay(phieu.ngay), farm: phieu.ten_chi_nhanh ?? '' }),
      variant: 'danger',
      onConfirm: async () => {
        await xoa.mutateAsync(phieu);
      },
    });
  };

  const upload = useCallback((file: File) => uploadAnh(file, 'bao-cao-nhan-cong'), []);

  const gioInput = (name: 'gio_bat_dau' | 'gio_ket_thuc', label: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Input
          type="time"
          label={label}
          required
          value={(field.value as string) ?? ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
          disabled={khoa}
          error={errors[name]?.message}
        />
      )}
    />
  );
  const soInput = (name: 'so_nguoi' | 'ty_le_tru', label: string, max: number) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          max={max}
          step="any"
          label={label}
          required
          value={(field.value as string | number) ?? ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
          disabled={khoa}
          error={errors[name]?.message as string | undefined}
        />
      )}
    />
  );
  const chon = (name: 'khau' | 'ly_do', label: string, ds: readonly string[]) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Select
          label={label}
          required
          value={field.value ?? ''}
          onChange={(e) => field.onChange(e.target.value)}
          options={ds.map((v) => ({ value: v, label: t(`tangCa.choChuoi.${name === 'khau' ? 'khau' : 'lyDo'}.${v}`) }))}
          disabled={khoa}
          error={errors[name]?.message}
        />
      )}
    />
  );
  const anhInput = (name: 'anh_bat_dau_urls' | 'anh_ket_thuc_urls', label: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <MultiImageInput
          label={label}
          icon={<Camera className="w-4 h-4 text-muted-foreground" />}
          value={urlsToItems((field.value as string[]) ?? [])}
          onChange={(items) => field.onChange(itemsToUrls(items))}
          uploadFile={upload}
          hint={t('tangCa.choChuoi.f.anhHint')}
          maxFiles={10}
          maxSizeMB={15}
          columns={3}
          disabled={khoa}
          error={errors[name]?.message as string | undefined}
        />
      )}
    />
  );
  const o = (nhan: string, giaTri: string, noiBat = false) => (
    <div className="rounded-lg bg-muted/40 px-3 py-2">
      <div className="text-xs text-muted-foreground">{nhan}</div>
      <div className={`text-base font-semibold tabular-nums ${noiBat ? 'text-primary' : ''}`}>{giaTri}</div>
    </div>
  );
  const dongTt = (nhan: string, giaTri: string) => (
    <div>
      <span className="text-xs text-muted-foreground">{nhan}: </span>
      <span className="font-medium">{giaTri}</span>
    </div>
  );

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-2">
        {!isNew && hanh.xoa && (
          <Button variant="destructive" size="sm" onClick={xacNhanXoa} disabled={dangLam}>
            {t('tangCa.phieu.nut.xoa')}
          </Button>
        )}
        {hanh.moLai && phieu && (
          <>
            <Button variant="outline" size="sm" disabled={dangLam} onClick={() => doiTrangThai.mutate({ phieu, trangThai: 'cho_duyet' })}>
              {t('tangCa.phieu.nut.moLai')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={dangLam}
              title={t('tangCa.choChuoi.nut.tinhLaiHint')}
              onClick={() => tinhLai.mutate(phieu)}
            >
              <RefreshCw size={14} className="mr-1.5" />
              {t('tangCa.choChuoi.nut.tinhLai')}
            </Button>
          </>
        )}
        {hanh.khongDuyet && (
          <Button variant="outline" size="sm" disabled={dangLam} onClick={() => setHoiLyDo(true)}>
            {t('tangCa.phieu.nut.khongDuyet')}
          </Button>
        )}
        {hanh.duyet && phieu && (
          <Button
            variant="secondary"
            size="sm"
            disabled={dangLam || isDirty}
            title={isDirty ? t('tangCa.choChuoi.nut.luuTruocKhiDuyet') : undefined}
            onClick={() => doiTrangThai.mutate({ phieu, trangThai: 'da_duyet' })}
          >
            {t('tangCa.phieu.nut.duyet')}
          </Button>
        )}
      </div>
      <div className="flex gap-2">
        {hanh.suaHet && (
          <Button variant="outline" size="sm" disabled={dangLam} onClick={() => guiForm(false)}>
            {!phieu || phieu.trang_thai === 'nhap' ? t('tangCa.phieu.nut.luuNhap') : t('tangCa.phieu.nut.luu')}
          </Button>
        )}
        {hanh.guiDuyet && (
          <Button size="sm" isLoading={dangLam} disabled={dangLam} onClick={() => guiForm(true)}>
            {t('tangCa.phieu.nut.guiDuyet')}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <GenericDrawer
      onClose={onClose}
      isDirty={isDirty}
      title={t(isNew ? 'tangCa.choChuoi.form.titleMoi' : 'tangCa.choChuoi.form.titleSua')}
      subtitle={phieu ? `${phieu.ten_chi_nhanh ?? ''} · ${formatYmdToDisplay(phieu.ngay)}` : undefined}
      icon={<Hourglass size={18} />}
      maxWidthClass={DRAWER_WIDTH_FORM}
      footer={footer}
    >
      <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
        {khoa && (
          <p className={clsCanhBao}>
            {t(phieu?.trang_thai === 'da_duyet' ? 'tangCa.choChuoi.form.daDuyetKhoa' : 'tangCa.phieu.form.khongQuyenSua')}
          </p>
        )}

        <FormSection title={t('tangCa.choChuoi.form.mucLanCho')} icon={<Timer size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Controller
              name="ngay"
              control={control}
              render={({ field }) => (
                <Input
                  type="date"
                  label={t('tangCa.phieu.form.ngay')}
                  required
                  value={(field.value as string) ?? ''}
                  onChange={field.onChange}
                  disabled={!isNew}
                  error={errors.ngay?.message}
                />
              )}
            />
            <Controller
              name="id_chi_nhanh"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('tangCa.phieu.form.farm')}
                  required
                  value={(field.value as string) ?? ''}
                  onChange={(e) => field.onChange(e.target.value)}
                  placeholder={t('tangCa.phieu.form.chonFarm')}
                  options={farmOptions}
                  disabled={!isNew}
                  error={errors.id_chi_nhanh?.message}
                />
              )}
            />
            {chon('khau', t('tangCa.choChuoi.f.khau'), KHAU_CHO)}
            {soInput('so_nguoi', t('tangCa.choChuoi.f.soNguoi'), 1000)}
            {gioInput('gio_bat_dau', t('tangCa.choChuoi.f.gioBatDau'))}
            {gioInput('gio_ket_thuc', t('tangCa.choChuoi.f.gioKetThuc'))}
            {chon('ly_do', t('tangCa.choChuoi.f.lyDo'), LY_DO_CHO)}
            {soInput('ty_le_tru', t('tangCa.choChuoi.f.tyLeTru'), 100)}
          </FormGrid>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {o(t('tangCa.choChuoi.f.gioCho'), so2(gioCho))}
            {o(t('tangCa.choChuoi.f.gioTru'), so2(gioTru), true)}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">{t('tangCa.choChuoi.f.congThuc')}</p>
          {trung.length > 0 && (
            <p className={`mt-3 ${clsCanhBao}`}>
              {t('tangCa.choChuoi.form.trungGio', {
                ds: trung.map((p) => `${t(`tangCa.choChuoi.khau.${p.khau}`)} ${p.gio_bat_dau}–${p.gio_ket_thuc}`).join('; '),
              })}
            </p>
          )}
          <Controller
            name="ghi_chu"
            control={control}
            render={({ field }) => (
              <Textarea
                label={t('tangCa.phieu.f.ghiChu')}
                rows={3}
                className="mt-3"
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value)}
                disabled={khoa}
                error={errors.ghi_chu?.message}
              />
            )}
          />
        </FormSection>

        <FormSection title={t('tangCa.choChuoi.form.mucAnh')} icon={<Camera size={14} />} variant="primary">
          {anh !== 'du' && <p className={`mb-3 ${clsCanhBao}`}>{t(`tangCa.choChuoi.anhCanhBao.${anh}`)}</p>}
          <FormGrid cols={2}>
            {anhInput('anh_bat_dau_urls', t('tangCa.choChuoi.f.anhBatDau'))}
            {anhInput('anh_ket_thuc_urls', t('tangCa.choChuoi.f.anhKetThuc'))}
          </FormGrid>
        </FormSection>

        {phieu && (
          <FormSection title={t('tangCa.choChuoi.form.mucDuyet')} icon={<Hourglass size={14} />} variant="muted">
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              {dongTt(t('tangCa.phieu.form.trangThai'), t(`tangCa.trangThai.${phieu.trang_thai}`))}
              {phieu.id_nguoi_tao && dongTt(t('tangCa.choChuoi.form.nguoiLap'), phieu.ten_nguoi_tao || phieu.id_nguoi_tao)}
              {phieu.tg_gui_duyet && dongTt(t('tangCa.phieu.form.tgGui'), formatDateTimeShort(phieu.tg_gui_duyet))}
              {phieu.id_nguoi_duyet && dongTt(t('tangCa.phieu.form.nguoiDuyet'), phieu.ten_nguoi_duyet || phieu.id_nguoi_duyet)}
              {phieu.tg_duyet && dongTt(t('tangCa.phieu.form.tgDuyet'), formatDateTimeShort(phieu.tg_duyet))}
              {phieu.ly_do_khong_duyet && dongTt(t('tangCa.phieu.form.lyDo'), phieu.ly_do_khong_duyet)}
            </div>
          </FormSection>
        )}
      </form>

      {hoiLyDo && phieu && (
        <Modal
          open
          size="COMPACT"
          title={t('tangCa.choChuoi.khongDuyetTieuDe')}
          onClose={() => setHoiLyDo(false)}
          closeDisabled={doiTrangThai.isPending}
          footer={
            <div className="flex w-full justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setHoiLyDo(false)} disabled={doiTrangThai.isPending}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                isLoading={doiTrangThai.isPending}
                onClick={() => doiTrangThai.mutate({ phieu, trangThai: 'khong_duyet', lyDo })}
              >
                {t('tangCa.phieu.khongDuyet.xacNhan')}
              </Button>
            </div>
          }
        >
          <Textarea label={t('tangCa.phieu.khongDuyet.lyDo')} rows={4} value={lyDo} onChange={(e) => setLyDo(e.target.value)} />
        </Modal>
      )}
    </GenericDrawer>
  );
};

export default ChoChuoiDrawer;
