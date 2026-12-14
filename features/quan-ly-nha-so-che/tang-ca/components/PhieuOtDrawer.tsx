import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { Camera, ClipboardList, Gauge, Printer, Timer } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import Textarea from '../../../../components/ui/Textarea';
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import MultiImageInput, { type ImageItem } from '../../../../components/ui/MultiImageInput';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import Modal from '../../../../components/shared/Modal';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { uploadAnh } from '../../../../lib/media-upload';
import { cn, formatDateTimeShort, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { phieuOtFormSchema, type PhieuOtFormInput, type PhieuOtFormValues } from '../core/schema';
import type { FarmTangCaDangKy } from '../core/types';
import {
  goiYGioOt,
  hanhDongPhieuOt,
  laNopTre,
  soGioOtDuKien,
  suatComTheoGio,
  thungDuKienThem,
  thungMoiBuongTuDuBao,
} from '../core/phieu-ot';
import {
  useChotThangTangCa,
  useDoiTrangThaiPhieuOt,
  useDuBaoThungBuong,
  useLuuPhieuOt,
  usePhieuOtById,
  useTangCaPermissions,
  useThucTePhieuOt,
  useXoaPhieuOt,
} from '../hooks/use-phieu-ot';
import { useFarmTangCa } from '../hooks/use-tong-hop-tang-ca';
import { timPhieuOtTrung } from '../services/phieu-ot.service';

const urlsToItems = (urls: string[]): ImageItem[] => urls.map((src) => ({ id: src, src }));
const itemsToUrls = (items: ImageItem[]): string[] =>
  items.map((i) => i.src).filter((s): s is string => typeof s === 'string' && s.trim().length > 0);

const so = (n: number | null | undefined, max = 1) => (n == null ? '—' : formatNumberVN(n, { maxFractionDigits: max }));
const num = (v: unknown) => {
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return Number.isFinite(n) ? n : 0;
};

export interface PhieuOtDrawerProps {
  /** null = tạo mới. */
  id: string | null;
  khoiTao: { farm: string | null; ngay: string | null };
  onClose: () => void;
  /** Mở phiếu khác (khi tạo mới mà đã có phiếu trùng). */
  onMoPhieu: (id: string) => void;
}

const PhieuOtDrawer: React.FC<PhieuOtDrawerProps> = ({ id, khoiTao, onClose, onMoPhieu }) => {
  const { t } = useTranslation();
  const q = usePhieuOtById(id);
  if (id && !q.data) {
    return (
      <GenericDrawer title={t('tangCa.phieu.form.titleSua')} onClose={onClose} maxWidthClass={DRAWER_WIDTH_FORM}>
        {q.isPending ? (
          <LoadingSpinnerWithText text={t('tangCa.phieu.form.dangTai')} className="py-10" />
        ) : (
          <EmptyState title={t('tangCa.phieu.form.khongThay')} />
        )}
      </GenericDrawer>
    );
  }
  return (
    <PhieuOtForm
      key={q.data?.id ?? 'moi'}
      phieu={q.data ?? null}
      khoiTao={khoiTao}
      onClose={onClose}
      onMoPhieu={onMoPhieu}
    />
  );
};

interface FormProps extends Omit<PhieuOtDrawerProps, 'id'> {
  phieu: FarmTangCaDangKy | null;
}

const PhieuOtForm: React.FC<FormProps> = ({ phieu, khoiTao, onClose, onMoPhieu }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const perm = useTangCaPermissions();
  const { farms } = useFarmTangCa();
  const isNew = !phieu;

  const defaults = useMemo<PhieuOtFormInput>(
    () =>
      phieu
        ? {
            ngay: phieu.ngay,
            id_chi_nhanh: phieu.id_chi_nhanh,
            ten_chi_nhanh: phieu.ten_chi_nhanh,
            tp_thung_15h: phieu.tp_thung_15h,
            buong_ton_nha_cho: phieu.buong_ton_nha_cho,
            buong_sap_ve: phieu.buong_sap_ve,
            thung_moi_buong: phieu.thung_moi_buong,
            ns_chuan: phieu.ns_chuan,
            gio_bat_dau_du_kien: phieu.gio_bat_dau_du_kien ?? '',
            gio_ket_thuc_du_kien: phieu.gio_ket_thuc_du_kien ?? '',
            qs_san_xuat: phieu.qs_san_xuat,
            qs_ngoai_sx: phieu.qs_ngoai_sx,
            gio_nghi_8h: phieu.gio_nghi_8h ?? '',
            anh_nghi_8h_urls: phieu.anh_nghi_8h_urls,
            gio_vao_ot: phieu.gio_vao_ot ?? '',
            anh_vao_ot_urls: phieu.anh_vao_ot_urls,
            giam_sat_xac_nhan: phieu.giam_sat_xac_nhan,
            ghi_chu: phieu.ghi_chu,
          }
        : {
            ngay: khoiTao.ngay && /^\d{4}-\d{2}-\d{2}$/.test(khoiTao.ngay) ? khoiTao.ngay : dayjs().format('YYYY-MM-DD'),
            id_chi_nhanh: khoiTao.farm ?? '',
            ten_chi_nhanh: null,
            tp_thung_15h: '',
            buong_ton_nha_cho: '',
            buong_sap_ve: '',
            thung_moi_buong: 0,
            ns_chuan: 0,
            gio_bat_dau_du_kien: '',
            gio_ket_thuc_du_kien: '',
            qs_san_xuat: '',
            qs_ngoai_sx: '',
            gio_nghi_8h: '',
            anh_nghi_8h_urls: [],
            gio_vao_ot: '',
            anh_vao_ot_urls: [],
            giam_sat_xac_nhan: false,
            ghi_chu: null,
          },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    getFieldState,
    formState: { errors, isDirty },
  } = useForm<PhieuOtFormInput, unknown, PhieuOtFormValues>({
    resolver: zodResolver(phieuOtFormSchema) as unknown as Resolver<PhieuOtFormInput, unknown, PhieuOtFormValues>,
    defaultValues: defaults,
  });

  const w = useWatch({ control });
  const ngay = (w.ngay as string) || '';
  const idFarm = (w.id_chi_nhanh as string) || '';

  // ── Quyền / nút ──────────────────────────────────────────────────────────
  const chot = useChotThangTangCa(ngay.slice(0, 7), ngay.length >= 7);
  const daChot = !!idFarm && (chot.data ?? []).some((c) => String(c.id_chi_nhanh) === idFarm);
  const hanh = hanhDongPhieuOt(
    phieu?.trang_thai ?? 'nhap',
    {
      duocDuyet: perm.duocDuyet,
      canCreate: perm.canCreate,
      canDelete: perm.canDelete,
      canUpdate: isNew ? perm.canCreate : perm.canUpdate,
    },
    daChot
  );
  const khoaMuc1 = !hanh.suaHet;
  const khoaMuc2 = !(hanh.suaHet || hanh.suaMuc2);
  const khongXoa = isNew || !hanh.xoa;

  // ── Tự tính ──────────────────────────────────────────────────────────────
  const duBao = useDuBaoThungBuong(idFarm || null, ngay || null);
  const thungTuDuBao = thungMoiBuongTuDuBao(duBao.data);
  // Phiếu đã lưu giữ số thùng/buồng lúc lập (đề xuất đã gửi duyệt) — chỉ tự điền khi tạo mới hoặc ô đang 0.
  useEffect(() => {
    if (khoaMuc1 || thungTuDuBao == null) return;
    if (!isNew && num(getValues('thung_moi_buong')) > 0) return;
    setValue('thung_moi_buong', thungTuDuBao, { shouldDirty: false });
  }, [thungTuDuBao, khoaMuc1, setValue, getValues, isNew]);
  const choNhapTayThung = !khoaMuc1 && !duBao.isPending && thungTuDuBao == null && !!idFarm;

  const thucTe = useThucTePhieuOt(idFarm || null, ngay || null);
  const daGanNs = useRef(!isNew);
  useEffect(() => {
    if (daGanNs.current || thucTe.nsChuanMacDinh <= 0) return;
    daGanNs.current = true;
    if (!getFieldState('ns_chuan').isDirty) setValue('ns_chuan', thucTe.nsChuanMacDinh);
  }, [thucTe.nsChuanMacDinh, setValue, getFieldState]);

  const tongBuongRot = num(w.buong_ton_nha_cho) + num(w.buong_sap_ve);
  const thungThem = thungDuKienThem(w.buong_ton_nha_cho, w.buong_sap_ve, w.thung_moi_buong);
  const soGio = soGioOtDuKien(w.gio_bat_dau_du_kien as string, w.gio_ket_thuc_du_kien as string);
  const goiY = goiYGioOt(thungThem, w.ns_chuan, w.qs_san_xuat);
  const tongQs = num(w.qs_san_xuat) + num(w.qs_ngoai_sx);
  const suat = suatComTheoGio(soGio, tongQs, thucTe.nguongGio);
  const tpThemThucTe = thucTe.thungCaNgay != null ? thucTe.thungCaNgay - num(w.tp_thung_15h) : null;

  // ── Lưu / đổi trạng thái ─────────────────────────────────────────────────
  const luu = useLuuPhieuOt(onClose);
  const doiTrangThai = useDoiTrangThaiPhieuOt(onClose);
  const xoa = useXoaPhieuOt(onClose);
  const [hoiLyDo, setHoiLyDo] = useState(false);
  const [lyDo, setLyDo] = useState('');
  const [dangKiemTra, setDangKiemTra] = useState(false);

  const farmOptions = useMemo(() => {
    const m = new Map(farms.map((f) => [f.id, f.ten]));
    if (phieu && !m.has(phieu.id_chi_nhanh)) m.set(phieu.id_chi_nhanh, phieu.ten_chi_nhanh ?? phieu.id_chi_nhanh);
    return [...m.entries()].map(([value, label]) => ({ value, label }));
  }, [farms, phieu]);

  const guiForm = (guiDuyet: boolean) =>
    handleSubmit(async (values) => {
      const ten = farmOptions.find((o) => o.value === values.id_chi_nhanh)?.label ?? phieu?.ten_chi_nhanh ?? null;
      const v = { ...values, ten_chi_nhanh: ten };
      if (isNew) {
        setDangKiemTra(true);
        try {
          const trung = await timPhieuOtTrung(v.id_chi_nhanh, v.ngay);
          if (trung) {
            toast.error(t('tangCa.phieu.trung', { ngay: formatYmdToDisplay(v.ngay).slice(0, 5) }));
            onMoPhieu(trung);
            return;
          }
        } catch (err) {
          toast.error((err as Error).message);
          return;
        } finally {
          setDangKiemTra(false);
        }
      }
      luu.mutate({
        id: phieu?.id ?? null,
        values: v,
        guiDuyet,
        chiMuc2: !hanh.suaHet && hanh.suaMuc2,
        trangThaiHienTai: phieu?.trang_thai,
      });
    })();

  const xacNhanXoa = () => {
    if (!phieu) return;
    useConfirmStore.getState().confirm({
      title: t('tangCa.phieu.xoa.tieuDe'),
      message: t('tangCa.phieu.xoa.noiDung', {
        ngay: formatYmdToDisplay(phieu.ngay),
        farm: phieu.ten_chi_nhanh ?? '',
      }),
      variant: 'danger',
      onConfirm: async () => {
        await xoa.mutateAsync(phieu.id);
      },
    });
  };

  const upload = useCallback((file: File) => uploadAnh(file, 'bao-cao-nhan-cong'), []);
  const dangLam = luu.isPending || doiTrangThai.isPending || xoa.isPending || dangKiemTra;
  const choSua = hanh.suaHet || hanh.suaMuc2;

  const ro = (label: string, value: string, hint?: string, className?: string) => (
    <div className={className}>
      <Input label={label} value={value} readOnly disabled className="tabular-nums font-semibold" />
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  const soInput = (name: 'tp_thung_15h' | 'buong_ton_nha_cho' | 'buong_sap_ve' | 'ns_chuan' | 'qs_san_xuat' | 'qs_ngoai_sx', label: string, step = '1') => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          label={label}
          value={(field.value as string | number) ?? ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
          disabled={khoaMuc1}
          error={errors[name]?.message as string | undefined}
        />
      )}
    />
  );
  const gioInput = (name: 'gio_bat_dau_du_kien' | 'gio_ket_thuc_du_kien' | 'gio_nghi_8h' | 'gio_vao_ot', label: string, khoa: boolean) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Input
          type="time"
          label={label}
          value={(field.value as string) ?? ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
          disabled={khoa}
          error={errors[name]?.message as string | undefined}
        />
      )}
    />
  );
  const anhInput = (name: 'anh_nghi_8h_urls' | 'anh_vao_ot_urls', label: string) => (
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
          hint={t('tangCa.phieu.f.anhHint')}
          maxFiles={10}
          maxSizeMB={15}
          columns={3}
          disabled={khoaMuc2}
          error={errors[name]?.message as string | undefined}
        />
      )}
    />
  );

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex gap-2">
        {phieu && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/quan-ly-nha-so-che/tang-ca/preview/${phieu.id}`)}
          >
            <Printer size={14} className="mr-1.5" />
            {t('tangCa.phieu.nut.inPhieu')}
          </Button>
        )}
        {!khongXoa && (
          <Button variant="destructive" size="sm" onClick={xacNhanXoa} disabled={dangLam}>
            {t('tangCa.phieu.nut.xoa')}
          </Button>
        )}
        {hanh.moLai && phieu && (
          <Button
            variant="outline"
            size="sm"
            disabled={dangLam}
            onClick={() => doiTrangThai.mutate({ id: phieu.id, trangThai: 'cho_duyet' })}
          >
            {t('tangCa.phieu.nut.moLai')}
          </Button>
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
            disabled={dangLam}
            onClick={() => doiTrangThai.mutate({ id: phieu.id, trangThai: 'da_duyet' })}
          >
            {t('tangCa.phieu.nut.duyet')}
          </Button>
        )}
      </div>
      <div className="flex gap-2">
        {choSua && (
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

  const thongBao = daChot
    ? t('tangCa.phieu.form.daChot')
    : !hanh.suaHet && hanh.suaMuc2
      ? t('tangCa.phieu.form.chiMuc2')
      : !choSua
        ? t('tangCa.phieu.form.khongQuyenSua')
        : null;

  return (
    <GenericDrawer
      onClose={onClose}
      isDirty={isDirty}
      title={isNew ? t('tangCa.phieu.form.titleMoi') : t('tangCa.phieu.form.titleSua')}
      subtitle={phieu ? `${phieu.ten_chi_nhanh ?? ''} · ${formatYmdToDisplay(phieu.ngay)}` : undefined}
      icon={<ClipboardList size={18} />}
      maxWidthClass={DRAWER_WIDTH_FORM}
      footer={footer}
    >
      <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
        {thongBao && (
          <p className="rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            {thongBao}
          </p>
        )}

        <FormSection title={t('tangCa.phieu.tieuDe')} icon={<ClipboardList size={14} />} variant="primary">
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
          </FormGrid>
          {phieu && (
            <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs text-muted-foreground">{t('tangCa.phieu.form.trangThai')}: </span>
                <span className="font-medium">{t(`tangCa.trangThai.${phieu.trang_thai}`)}</span>
                {laNopTre(phieu.ngay, phieu.tg_gui_duyet) && (
                  <span
                    className={cn('ml-2 rounded-md bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-900 dark:bg-rose-950/50 dark:text-rose-100')}
                    title={t('tangCa.phieu.noTreHint')}
                  >
                    {t('tangCa.phieu.noTre')}
                  </span>
                )}
              </div>
              {phieu.tg_gui_duyet && (
                <div>
                  <span className="text-xs text-muted-foreground">{t('tangCa.phieu.form.tgGui')}: </span>
                  <span className="tabular-nums">{formatDateTimeShort(phieu.tg_gui_duyet)}</span>
                </div>
              )}
              {phieu.id_nguoi_duyet && (
                <>
                  <div>
                    <span className="text-xs text-muted-foreground">{t('tangCa.phieu.form.nguoiDuyet')}: </span>
                    <span>{phieu.ten_nguoi_duyet || phieu.id_nguoi_duyet}</span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">{t('tangCa.phieu.form.tgDuyet')}: </span>
                    <span className="tabular-nums">{formatDateTimeShort(phieu.tg_duyet)}</span>
                  </div>
                </>
              )}
              {phieu.ly_do_khong_duyet && (
                <div className="sm:col-span-2">
                  <span className="text-xs text-muted-foreground">{t('tangCa.phieu.form.lyDo')}: </span>
                  <span>{phieu.ly_do_khong_duyet}</span>
                </div>
              )}
            </div>
          )}
        </FormSection>

        <FormSection title={t('tangCa.phieu.muc1')} icon={<Gauge size={14} />} variant="primary">
          <FormGrid cols={2}>
            {soInput('tp_thung_15h', t('tangCa.phieu.f.tp15h'), 'any')}
            {soInput('buong_ton_nha_cho', t('tangCa.phieu.f.buongTon'))}
            {soInput('buong_sap_ve', t('tangCa.phieu.f.buongSapVe'))}
            {ro(t('tangCa.phieu.f.tongBuongRot'), so(tongBuongRot, 0))}
            {choNhapTayThung ? (
              <div>
                <Controller
                  name="thung_moi_buong"
                  control={control}
                  render={({ field }) => (
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      label={t('tangCa.phieu.f.thungMoiBuong')}
                      value={(field.value as string | number) ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.thung_moi_buong?.message as string | undefined}
                    />
                  )}
                />
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{t('tangCa.phieu.f.thungMoiBuongKhongDuBao')}</p>
              </div>
            ) : (
              ro(
                t('tangCa.phieu.f.thungMoiBuong'),
                so(num(w.thung_moi_buong), 4),
                duBao.data && thungTuDuBao != null
                  ? t('tangCa.phieu.f.thungMoiBuongTheoDuBao', { ngay: formatYmdToDisplay(duBao.data.ngay) })
                  : undefined
              )
            )}
            {ro(t('tangCa.phieu.f.thungDuKienThem'), so(thungThem, 0))}
            {soInput('ns_chuan', t('tangCa.phieu.f.nsChuan'), 'any')}
            <div />
            {gioInput('gio_bat_dau_du_kien', t('tangCa.phieu.f.gioBatDau'), khoaMuc1)}
            {gioInput('gio_ket_thuc_du_kien', t('tangCa.phieu.f.gioKetThuc'), khoaMuc1)}
            {ro(t('tangCa.phieu.f.soGioOt'), so(soGio))}
            {ro(t('tangCa.phieu.f.goiYGioOt'), so(goiY), t('tangCa.phieu.f.goiYHint'))}
            {soInput('qs_san_xuat', t('tangCa.phieu.f.qsSx'))}
            {soInput('qs_ngoai_sx', t('tangCa.phieu.f.qsNgoaiSx'))}
            {ro(t('tangCa.phieu.f.tongQuanSo'), so(tongQs, 0))}
            {ro(
              t('tangCa.phieu.f.suatCom'),
              so(suat, 0),
              t('tangCa.phieu.f.suatComHint', { gio: formatNumberVN(thucTe.nguongGio) })
            )}
          </FormGrid>
        </FormSection>

        <FormSection title={t('tangCa.phieu.muc2')} icon={<Camera size={14} />} variant="primary">
          <FormGrid cols={2}>
            <div className="space-y-3">
              {gioInput('gio_nghi_8h', t('tangCa.phieu.f.gioNghi8h'), khoaMuc2)}
              {anhInput('anh_nghi_8h_urls', t('tangCa.phieu.f.anhNghi8h'))}
            </div>
            <div className="space-y-3">
              {gioInput('gio_vao_ot', t('tangCa.phieu.f.gioVaoOt'), khoaMuc2)}
              {anhInput('anh_vao_ot_urls', t('tangCa.phieu.f.anhVaoOt'))}
            </div>
          </FormGrid>
          <Controller
            name="giam_sat_xac_nhan"
            control={control}
            render={({ field }) => (
              <ToggleSwitch
                className="mt-3"
                label={t('tangCa.phieu.f.giamSat')}
                checked={!!field.value}
                onChange={field.onChange}
                disabled={khoaMuc2}
              />
            )}
          />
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
                disabled={khoaMuc2}
              />
            )}
          />
        </FormSection>

        <FormSection title={t('tangCa.phieu.muc3')} icon={<Timer size={14} />} variant="muted">
          {!idFarm || !ngay ? null : thucTe.isLoading ? (
            <LoadingSpinnerWithText text={t('tangCa.phieu.form.dangTai')} className="py-3" />
          ) : (
            <>
              {!thucTe.coBcnc && (
                <p className="mb-2 text-xs text-muted-foreground">{t('tangCa.phieu.tt.chuaBcnc')}</p>
              )}
              <FormGrid cols={2}>
                {ro(t('tangCa.phieu.tt.quanSo'), thucTe.coBcnc ? so(thucTe.quanSo, 0) : t('tangCa.phieu.tt.chuaCo'))}
                {ro(t('tangCa.phieu.tt.gioOt'), thucTe.coBcnc ? so(thucTe.gioOt) : t('tangCa.phieu.tt.chuaCo'))}
                {ro(t('tangCa.phieu.tt.suat'), thucTe.coBcnc ? so(thucTe.suat, 0) : t('tangCa.phieu.tt.chuaCo'))}
                {ro(
                  t('tangCa.phieu.tt.thungCaNgay'),
                  thucTe.thungCaNgay != null ? so(thucTe.thungCaNgay, 0) : t('tangCa.phieu.tt.chuaCo')
                )}
                {ro(
                  t('tangCa.phieu.tt.tpThem'),
                  tpThemThucTe != null ? so(tpThemThucTe, 0) : t('tangCa.phieu.tt.chuaCo'),
                  t('tangCa.phieu.tt.tpThemHint')
                )}
              </FormGrid>
            </>
          )}
        </FormSection>
      </form>

      {hoiLyDo && phieu && (
        <Modal
          open
          size="COMPACT"
          title={t('tangCa.phieu.khongDuyet.tieuDe')}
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
                onClick={() => doiTrangThai.mutate({ id: phieu.id, trangThai: 'khong_duyet', lyDo })}
              >
                {t('tangCa.phieu.khongDuyet.xacNhan')}
              </Button>
            </div>
          }
        >
          <Textarea
            label={t('tangCa.phieu.khongDuyet.lyDo')}
            rows={4}
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
          />
        </Modal>
      )}
    </GenericDrawer>
  );
};

export default PhieuOtDrawer;
