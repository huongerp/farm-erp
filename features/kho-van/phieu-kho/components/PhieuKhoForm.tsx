import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useForm, useWatch, Controller, SubmitHandler, useFieldArray, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Calendar, Warehouse, ArrowRightLeft, Package, Trash2, AlertTriangle, Truck, ShoppingCart, Edit } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import NumberInput from '../../../../components/ui/NumberInput';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import { PhieuKhoFormValues, phieuKhoSchema, filterPhieuKhoChiTietForSave } from '../core/schema';
import type { PhieuKho, LoaiPhieuKhoTab } from '../core/types';
import { LOAI_TAB_TO_DB } from '../core/types';
import { formatNumberVN, getTodayISO } from '../../../../lib/utils';
import type { Kho } from '../../danh-sach-kho/core/types';
import type { HangHoa } from '../../danh-sach-hang-hoa/core/types';
import type { HangHoaRefLite } from '../../danh-sach-hang-hoa/services/hang-hoa-service';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useCreatePhieuKho, useUpdatePhieuKho, useTonKhoTheoKho } from '../hooks/use-phieu-kho';
import { useCanEditPhieuKhoNgay } from '../hooks/use-can-edit-phieu-kho-ngay';
import { getDaNhapTheoDonDatHang, getDongDonDatHang, getNextSoPhieu } from '../services/phieu-kho-service';
import { moTaDongVuot, timDongVuot } from '../../../../lib/thuc-hien-tung-phan';
import { useHangHoaRefQuery, useDoiTacRefQuery, useDonDatHangSoPoMinimalQuery } from '../../../../lib/hooks/use-ref-queries';
import type { DonDatHangSoPoOption } from '../../../mua-hang/don-dat-hang/services/don-dat-hang-db.service';
import { useAuthStore } from '../../../../store/useStore';
import { useXemGiaNhap } from '../../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import GenericDrawer, { DRAWER_WIDTH_PHIEU_KHO } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import { ReportCard } from '../../../../components/shared/ReportTable';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';

const ADD_KHO = '__add_kho__';
const ADD_KHO_DEN = '__add_kho_den__';
const ADD_NCC = '__add_ncc__';
const ADD_KH = '__add_kh__';
const ADD_HANG_HOA = '__add_hang_hoa__';

/** Giống nút Sửa cột thao tác trong `PhieuKhoList`, thu nhỏ (p-1 + icon 12) cho cùng cỡ với `text-xs` tiêu đề cột. */
const partnerFieldEditBtnClass =
  'inline-flex items-center justify-center p-1 text-primary hover:bg-primary/10 rounded-md transition-all';

interface Props {
  loai: LoaiPhieuKhoTab;
  khoList: Kho[];
  initialData?: PhieuKho | null;
  /** Giá trị điền sẵn khi tạo mới (ví dụ từ đơn đặt hàng). */
  prefillValues?: Partial<PhieuKhoFormValues>;
  /** Đơn đặt hàng bổ sung cho combobox (luôn hiện dù chưa có trong danh sách minimal). */
  donDatHangExtraOptions?: DonDatHangSoPoOption[];
  onClose: () => void;
  onRequestAddKho?: () => Promise<Kho | null>;
  onRequestAddHangHoa?: () => Promise<HangHoa | null>;
  onRequestAddNcc?: () => Promise<import('../../danh-sach-doi-tac/core/types').DoiTac | null>;
  onRequestAddKh?: () => Promise<import('../../danh-sach-doi-tac/core/types').DoiTac | null>;
  /** Mở form sửa đối tác đang chọn (NCC / KH). */
  onRequestEditNcc?: (id: string) => void;
  onRequestEditKh?: (id: string) => void;
  /** > 0 khi mở chồng lên drawer khác. */
  stackLevel?: number;
}

const today = () => getTodayISO();
/** Mặc định ỔN ĐỊNH khi danh mục hàng chưa tải: `= []` tạo mảng mới mỗi render → hangHoaMap mới →
 * effect reset chạy lại → useWatch setState → lặp vô hạn (Maximum update depth exceeded). */
const HANG_HOA_RONG: HangHoaRefLite[] = [];

const PhieuKhoForm: React.FC<Props> = ({
  loai,
  khoList,
  initialData,
  prefillValues,
  donDatHangExtraOptions = [],
  onClose,
  onRequestAddKho,
  onRequestAddHangHoa,
  onRequestAddNcc,
  onRequestAddKh,
  onRequestEditNcc,
  onRequestEditKh,
  stackLevel = 0,
}) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const xemGia = useXemGiaNhap();
  const user = useAuthStore((s) => s.user);
  const canEditNgay = useCanEditPhieuKhoNgay();
  const isEdit = !!initialData?.id;
  const createMutation = useCreatePhieuKho(loai, onClose);
  const updateMutation = useUpdatePhieuKho(onClose);
  const { data: hangHoaList = HANG_HOA_RONG, isLoading: isLoadingHangHoa, isError: isErrorHangHoa } = useHangHoaRefQuery();
  const { data: nhaCungCapList = [] } = useDoiTacRefQuery('nha_cung_cap');
  const { data: khachHangList = [] } = useDoiTacRefQuery('khach_hang');
  const { data: donDatHangMinimal = [] } = useDonDatHangSoPoMinimalQuery();

  // Chỉ dùng lúc mount (useForm) và làm nền khi reset — `ngay` luôn được ghi đè bằng today() lúc reset.
  const defaultValues = useMemo<Partial<PhieuKhoFormValues>>(
    () => ({
      so_phieu: '',
      ngay: today(),
      kho_id: '',
      kho_den_id: null,
      id_nha_cung_cap: null,
      id_khach_hang: null,
      id_don_dat_hang: null,
      id_chi_phi_tai_san: null,
      mo_ta: '',
      trang_thai: 'Chờ duyệt',
      chi_tiet: [],
    }),
    []
  );

  const { register, handleSubmit, formState: { errors, isDirty }, reset, control, setValue } = useForm<PhieuKhoFormValues>({
    resolver: zodResolver(phieuKhoSchema) as Resolver<PhieuKhoFormValues>,
    defaultValues,
  });

  const khoIdWatch = useWatch({ control, name: 'kho_id' });
  const idNhaCungCapWatch = useWatch({ control, name: 'id_nha_cung_cap' });
  const idKhachHangWatch = useWatch({ control, name: 'id_khach_hang' });
  const moTaWatch = useWatch({ control, name: 'mo_ta' });
  const chiTietWatch = useWatch({ control, name: 'chi_tiet' });

  const khoOptions = useMemo(
    () => [
      ...(onRequestAddKho ? [{ value: ADD_KHO, label: `➕ ${t('phieuKho.form.addWarehouse')}` }] : []),
      { value: '', label: t('phieuKho.form.warehousePlaceholder') },
      ...khoList.map((k) => ({ value: k.id, label: k.ten_kho })),
    ],
    [khoList, t, onRequestAddKho]
  );

  const khoDenOptionsWithAdd = useMemo(() => {
    const base = !khoIdWatch ? khoOptions : khoOptions.filter((o) => !o.value || o.value !== khoIdWatch);
    if (!onRequestAddKho) return base;
    const addOpt = { value: ADD_KHO_DEN, label: `➕ ${t('phieuKho.form.addWarehouse')}` };
    return [addOpt, ...base.filter((o) => o.value !== ADD_KHO)];
  }, [khoOptions, khoIdWatch, t, onRequestAddKho]);

  const nccOptionsWithAdd = useMemo(
    () => [
      ...(onRequestAddNcc ? [{ value: ADD_NCC, label: `➕ ${t('phieuKho.form.addSupplier')}` }] : []),
      { value: '', label: t('phieuKho.form.supplierPlaceholder') },
      ...nhaCungCapList.filter((n) => n.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG).map((n) => ({ value: n.id, label: `${n.ma_ncc} - ${n.ten_ncc}` })),
    ],
    [nhaCungCapList, t, onRequestAddNcc]
  );

  const khOptionsWithAdd = useMemo(
    () => [
      ...(onRequestAddKh ? [{ value: ADD_KH, label: `➕ ${t('phieuKho.form.addCustomer')}` }] : []),
      { value: '', label: t('phieuKho.form.customerPlaceholder') },
      ...khachHangList.filter((n) => n.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG).map((n) => ({ value: n.id, label: `${n.ma_ncc} - ${n.ten_ncc}` })),
    ],
    [khachHangList, t, onRequestAddKh]
  );

  const hangHoaComboboxOptions = useMemo(
    () =>
      hangHoaList
        .filter((h) => h.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .map((h) => ({
          value: h.id,
          label: `${h.ma_hang} - ${h.ten_hang}`,
          subLabel: h.don_vi_tinh ? `${t('phieuKho.form.unit')}: ${h.don_vi_tinh}` : undefined,
        })),
    [hangHoaList, t]
  );
  const hangHoaComboboxOptionsWithAdd = useMemo(
    () => [
      ...(onRequestAddHangHoa ? [{ value: ADD_HANG_HOA, label: `➕ ${t('phieuKho.form.addProduct')}`, subLabel: undefined }] : []),
      ...hangHoaComboboxOptions,
    ],
    [hangHoaComboboxOptions, onRequestAddHangHoa, t]
  );

  const phamCapComboboxOptions = useMemo(
    () =>
      [...new Set(hangHoaList.map((h) => h.pham_cap).filter((x): x is string => x != null && x.trim() !== ''))]
        .sort((a, b) => a.localeCompare(b))
        .map((p) => ({ value: p, label: p })),
    [hangHoaList]
  );

  const hangHoaMap = useMemo(() => {
    const m: Record<string, HangHoaRefLite> = {};
    hangHoaList.forEach((h) => { m[h.id] = h; });
    return m;
  }, [hangHoaList]);

  const { data: tonKhoList = [] } = useTonKhoTheoKho(khoIdWatch || undefined);

  const tonKhoMap = useMemo(() => {
    const m: Record<string, number> = {};
    (tonKhoList ?? []).forEach((r) => { m[r.id_hang_hoa] = r.so_luong; });
    return m;
  }, [tonKhoList]);

  const { fields, append, remove } = useFieldArray({ control, name: 'chi_tiet' });

  const renderAddOption = (opt: { value: string | number; label: string }) =>
    (opt.value === ADD_KHO || opt.value === ADD_KHO_DEN || opt.value === ADD_NCC || opt.value === ADD_KH || opt.value === ADD_HANG_HOA)
      ? <span className="text-primary font-medium">{opt.label}</span>
      : undefined;

  useEffect(() => {
    // Không reset nếu người dùng đã bắt đầu sửa — tránh ghi đè chữ đang gõ khi
    // bản đầy đủ (usePhieuKhoById) về sau bản summary ban đầu (cùng phiếu, identity đổi).
    if (isDirty) return;
    if (initialData) {
      reset({
        so_phieu: initialData.so_phieu,
        ngay: initialData.ngay,
        kho_id: initialData.kho_id,
        kho_den_id: initialData.kho_den_id ?? null,
        id_nha_cung_cap: initialData.id_nha_cung_cap ?? null,
        id_khach_hang: initialData.id_khach_hang ?? null,
        id_don_dat_hang: initialData.id_don_dat_hang ?? null,
        mo_ta: initialData.mo_ta ?? '',
        trang_thai: initialData.trang_thai,
        nguoi_tao_id: initialData.nguoi_tao_id ?? null,
        chi_tiet: (initialData.chi_tiet ?? []).map((ct) => ({
          id_hang_hoa: ct.id_hang_hoa,
          so_luong: ct.so_luong,
          don_gia: ct.don_gia,
          pham_cap: ct.pham_cap ?? hangHoaMap[ct.id_hang_hoa]?.pham_cap ?? '',
          so_lot: ct.so_lot ?? '',
          ghi_chu: ct.ghi_chu ?? '',
        })),
      });
      if (!initialData.id && user?.id) {
        setValue('nguoi_tao_id', Number(user.id));
      }
    } else {
      reset({
        ...defaultValues,
        ...prefillValues,
        ngay: prefillValues?.ngay ?? today(),
        id_don_dat_hang: prefillValues?.id_don_dat_hang ?? null,
        id_chi_phi_tai_san: prefillValues?.id_chi_phi_tai_san ?? null,
        chi_tiet: (prefillValues?.chi_tiet?.length ? prefillValues.chi_tiet : []).map((ct) => ({
          ...ct,
          pham_cap: ct.pham_cap ?? (ct.id_hang_hoa ? hangHoaMap[ct.id_hang_hoa]?.pham_cap ?? '' : ''),
        })),
      });
      if (user?.id) setValue('nguoi_tao_id', Number(user.id));
    }
  }, [initialData, prefillValues, defaultValues, reset, user?.id, setValue, hangHoaMap, isDirty]);

  const onSubmit: SubmitHandler<PhieuKhoFormValues> = async (data) => {
    if (loai === 'chuyen' && !data.kho_den_id) {
      toast.error(t('phieuKho.validation.warehouseToRequired'));
      return;
    }
    const validChiTiet = filterPhieuKhoChiTietForSave(data.chi_tiet);
    if (validChiTiet.length === 0) {
      toast.error(t('phieuKho.validation.atLeastOneItem'));
      return;
    }
    // Nhập theo đơn từng đợt: tổng các phiếu nhập không vượt số lượng đặt (cả khi chọn đơn ở combobox).
    const idDon = loai === 'nhap' && data.id_don_dat_hang ? String(data.id_don_dat_hang) : null;
    if (idDon) {
      try {
        const [nguon, daNhapKhac] = await Promise.all([
          getDongDonDatHang(idDon),
          getDaNhapTheoDonDatHang(idDon, isEdit ? initialData?.id : null),
        ]);
        const vuot = timDongVuot(nguon, daNhapKhac, validChiTiet, isEdit ? initialData?.chi_tiet : null);
        if (vuot.length > 0) {
          const soPo =
            [...donDatHangExtraOptions, ...donDatHangMinimal].find((d) => String(d.id) === idDon)?.so_po ?? `#${idDon}`;
          toast.error(
            t('common.tungPhan.vuotSoLuong', {
              soPhieu: soPo,
              chiTiet: moTaDongVuot(vuot, (id) => hangHoaMap[id]?.ten_hang ?? '', (ten, toiDa) =>
                t('common.tungPhan.vuotDong', { ten, toiDa: formatNumberVN(toiDa) })
              ),
            }),
            { duration: 8000 }
          );
          return;
        }
      } catch {
        toast.error(t('common.tungPhan.khongKiemTraDuoc'));
        return;
      }
    }
    let soPhieu = data.so_phieu?.trim() ?? '';
    if (!isEdit) {
      try {
        soPhieu = await getNextSoPhieu(LOAI_TAB_TO_DB[loai]);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t('phieuKho.validation.codeRequired'));
        return;
      }
    }
    const sanitized: PhieuKhoFormValues = {
      ...data,
      ngay: !canEditNgay && isEdit && initialData ? initialData.ngay : data.ngay,
      so_phieu: soPhieu || data.so_phieu?.trim() || '',
      kho_den_id: data.kho_den_id === '' || data.kho_den_id === undefined ? null : data.kho_den_id,
      id_nha_cung_cap: data.id_nha_cung_cap === '' || data.id_nha_cung_cap === undefined ? null : data.id_nha_cung_cap,
      id_khach_hang: data.id_khach_hang === '' || data.id_khach_hang === undefined ? null : data.id_khach_hang,
      id_don_dat_hang:
        isNhap && data.id_don_dat_hang !== '' && data.id_don_dat_hang != null ? data.id_don_dat_hang : null,
      // Liên kết phiếu chi phí tài sản chỉ đặt lúc tạo phiếu xuất từ drawer chi phí (service bỏ qua khi sửa).
      id_chi_phi_tai_san: loai === 'xuat' && !isEdit && data.id_chi_phi_tai_san ? data.id_chi_phi_tai_san : null,
      mo_ta: data.mo_ta?.trim() || undefined,
      chi_tiet: validChiTiet.map((c) => ({
        id_hang_hoa: c.id_hang_hoa.trim(),
        so_luong: Number(c.so_luong),
        don_gia: c.don_gia != null ? Number(c.don_gia) : undefined,
        pham_cap: c.pham_cap?.trim() || undefined,
        so_lot: c.so_lot?.trim() || undefined,
        ghi_chu: c.ghi_chu?.trim() || undefined,
      })),
    };
    if (isEdit && initialData) {
      updateMutation.mutate({ id: initialData.id, data: sanitized });
    } else {
      createMutation.mutate(sanitized);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;
  const isChuyen = loai === 'chuyen';
  const isNhap = loai === 'nhap';
  const isXuat = loai === 'xuat';

  const donDatHangComboboxOptions = useMemo(() => {
    if (!isNhap) return [{ value: '', label: t('phieuKho.form.linkPoPlaceholder') }];
    const byId = new Map<string, DonDatHangSoPoOption>();
    donDatHangMinimal.forEach((d) => byId.set(d.id, d));
    donDatHangExtraOptions.forEach((d) => byId.set(d.id, d));
    const merged = Array.from(byId.values()).sort((a, b) => Number(b.id) - Number(a.id));
    return [
      { value: '', label: t('phieuKho.form.linkPoPlaceholder') },
      ...merged.map((d) => ({
        value: d.id,
        label: d.so_po && d.ngay ? `${d.so_po} — ${d.ngay}` : d.so_po || d.id,
      })),
    ];
  }, [isNhap, donDatHangMinimal, donDatHangExtraOptions, t]);

  const showTonKhoWarning = loai === 'xuat' || loai === 'chuyen';
  const showSupplier = isNhap;
  const showCustomer = isXuat;
  const labelKho = isNhap ? t('phieuKho.form.warehouseTo') : t('phieuKho.form.warehouseFrom');

  const chiTietValues: { id_hang_hoa?: string; so_luong?: number; don_gia?: number; so_lot?: string; ghi_chu?: string }[] = Array.isArray(chiTietWatch) ? chiTietWatch : [];

  /** Chọn hàng ở một dòng chi tiết (dùng chung cho bảng desktop và thẻ điện thoại). */
  const chonHangHoa = (index: number, v: string | null | undefined, onChange: (v: string) => void) => {
    if (v === ADD_HANG_HOA) {
      onRequestAddHangHoa?.().then((h) => {
        if (h) {
          setValue(`chi_tiet.${index}.id_hang_hoa`, h.id);
          setValue(`chi_tiet.${index}.don_gia`, hangHoaMap[h.id]?.don_gia ?? 0);
          setValue(`chi_tiet.${index}.pham_cap`, h.pham_cap ?? hangHoaMap[h.id]?.pham_cap ?? '');
        }
      });
      return;
    }
    onChange(v ?? '');
    setValue(`chi_tiet.${index}.don_gia`, v ? (hangHoaMap[String(v)]?.don_gia ?? 0) : 0);
    setValue(`chi_tiet.${index}.pham_cap`, v ? (hangHoaMap[String(v)]?.pham_cap ?? '') : '');
  };

  return (
    <GenericDrawer
      title={isEdit ? t('phieuKho.form.editTitle') : t('phieuKho.form.createTitle')}
      icon={<FileText size={20} />}
      onClose={onClose}
      isDirty={isDirty}
      footer={
        <FormDrawerFooter
          formId="phieu-kho-form"
          onCancel={onClose}
          isLoading={isLoading}
          isEdit={isEdit}
          saveLabel={t('phieuKho.form.save')}
          createLabel={t('phieuKho.form.create')}
        />
      }
      maxWidthClass={DRAWER_WIDTH_PHIEU_KHO}
      stackLevel={stackLevel}
    >
      <form id="phieu-kho-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('phieuKho.detail.basicInfo')} icon={<FileText size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Input
              label={t('phieuKho.form.code')}
              placeholder={!isEdit ? t('phieuKho.form.autoCodePlaceholder') : t('phieuKho.form.codePlaceholder')}
              icon={<FileText size={12} />}
              required={isEdit}
              readOnly={!isEdit}
              disabled={!isEdit}
              {...register('so_phieu')}
              error={errors.so_phieu?.message}
            />
            <Input
              label={t('phieuKho.form.date')}
              type="date"
              icon={<Calendar size={12} />}
              required
              readOnly={!canEditNgay}
              disabled={!canEditNgay}
              title={!canEditNgay ? t('phieuKho.form.dateEditRestricted') : undefined}
              {...register('ngay')}
              error={errors.ngay?.message}
            />
            <div className={isChuyen ? '' : 'col-span-1 sm:col-span-2'}>
              <Controller
                name="kho_id"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={labelKho}
                    options={khoOptions}
                    value={field.value ?? ''}
                    onChange={(v) => {
                      if (v === ADD_KHO) {
                        onRequestAddKho?.().then((k) => { if (k) setValue('kho_id', k.id); });
                        return;
                      }
                      field.onChange(v ?? '');
                    }}
                    placeholder={t('phieuKho.form.warehousePlaceholder')}
                    searchable
                    dropdownInPortal
                    icon={<Warehouse size={12} />}
                    required
                    error={errors.kho_id?.message}
                    renderOption={renderAddOption}
                  />
                )}
              />
            </div>
            {isChuyen && (
              <Controller
                name="kho_den_id"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('phieuKho.form.warehouseTo')}
                    options={khoDenOptionsWithAdd}
                    value={field.value ?? ''}
                    onChange={(v) => {
                      if (v === ADD_KHO_DEN) {
                        onRequestAddKho?.().then((k) => { if (k) setValue('kho_den_id', k.id); });
                        return;
                      }
                      field.onChange(v === '' || v === null ? null : v);
                    }}
                    placeholder={t('phieuKho.form.warehousePlaceholder')}
                    searchable
                    dropdownInPortal
                    icon={<ArrowRightLeft size={12} />}
                    required
                    error={errors.kho_den_id?.message}
                    renderOption={renderAddOption}
                  />
                )}
              />
            )}
            {showSupplier && (
              <Controller
                name="id_nha_cung_cap"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('phieuKho.form.supplier')}
                    options={nccOptionsWithAdd}
                    value={field.value ?? ''}
                    onChange={(v) => {
                      if (v === ADD_NCC) {
                        onRequestAddNcc?.().then((d) => { if (d) setValue('id_nha_cung_cap', d.id); });
                        return;
                      }
                      field.onChange(v === '' || v === null ? null : v);
                    }}
                    placeholder={t('phieuKho.form.supplierPlaceholder')}
                    searchable
                    dropdownInPortal
                    icon={<Truck size={12} />}
                    labelEnd={
                      onRequestEditNcc && idNhaCungCapWatch != null && idNhaCungCapWatch !== '' ? (
                        <button
                          type="button"
                          className={partnerFieldEditBtnClass}
                          title={t('phieuKho.form.editSelectedSupplier')}
                          aria-label={t('phieuKho.form.editSelectedSupplier')}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onRequestEditNcc(String(idNhaCungCapWatch));
                          }}
                        >
                          <Edit size={12} className="shrink-0" aria-hidden />
                        </button>
                      ) : undefined
                    }
                    error={errors.id_nha_cung_cap?.message}
                    renderOption={renderAddOption}
                  />
                )}
              />
            )}
            {isNhap && (
              <Controller
                name="id_don_dat_hang"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('phieuKho.form.linkPo')}
                    options={donDatHangComboboxOptions}
                    value={field.value ?? ''}
                    onChange={(v) => field.onChange(v === '' || v == null ? null : String(v))}
                    placeholder={t('phieuKho.form.linkPoPlaceholder')}
                    icon={<ShoppingCart size={12} />}
                    error={errors.id_don_dat_hang?.message}
                    searchable
                    dropdownInPortal
                  />
                )}
              />
            )}
            {showCustomer && (
              <Controller
                name="id_khach_hang"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('phieuKho.form.customer')}
                    options={khOptionsWithAdd}
                    value={field.value ?? ''}
                    onChange={(v) => {
                      if (v === ADD_KH) {
                        onRequestAddKh?.().then((d) => { if (d) setValue('id_khach_hang', d.id); });
                        return;
                      }
                      field.onChange(v === '' || v === null ? null : v);
                    }}
                    placeholder={t('phieuKho.form.customerPlaceholder')}
                    searchable
                    dropdownInPortal
                    icon={<Truck size={12} />}
                    labelEnd={
                      onRequestEditKh && idKhachHangWatch != null && idKhachHangWatch !== '' ? (
                        <button
                          type="button"
                          className={partnerFieldEditBtnClass}
                          title={t('phieuKho.form.editSelectedCustomer')}
                          aria-label={t('phieuKho.form.editSelectedCustomer')}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onRequestEditKh(String(idKhachHangWatch));
                          }}
                        >
                          <Edit size={12} className="shrink-0" aria-hidden />
                        </button>
                      ) : undefined
                    }
                    error={errors.id_khach_hang?.message}
                    renderOption={renderAddOption}
                  />
                )}
              />
            )}
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                label={t('phieuKho.form.description')}
                placeholder={t('phieuKho.form.descriptionPlaceholder')}
                icon={<FileText size={12} />}
                {...register('mo_ta')}
                error={errors.mo_ta?.message}
                rows={2}
                autoResize
                resizeDep={moTaWatch}
              />
            </div>
          </FormGrid>
        </FormSection>

        {isErrorHangHoa && (
          <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
            {t('phieuKho.form.productLoadError', 'Không tải được danh sách hàng hoá. Vui lòng tải lại trang.')}
          </div>
        )}

        <GenericSubTableSection
          title={t('phieuKho.form.itemsSection')}
          icon={<Package size={14} className="text-primary" />}
          count={fields.length}
          addLabel={t('phieuKho.form.addRow')}
          onAdd={() => append({ id_hang_hoa: '', so_luong: 0, don_gia: 0, pham_cap: '', so_lot: '', ghi_chu: '' })}
          emptyTitle={t('phieuKho.form.noItems')}
          emptyDescription={t('phieuKho.form.noItemsHint')}
          maxTableHeight="360px"
          tableClassName="min-w-max"
          contentMode={isMobile ? 'raw' : 'table'}
        >
          {isMobile ? (
            <div className="rounded-xl border border-border overflow-hidden bg-card divide-y divide-border/50">
              {fields.length === 0 ? (
                <p className="px-4 py-6 text-center text-muted-foreground text-xs">{t('phieuKho.form.noItems')}</p>
              ) : (
                fields.map((field, index) => {
                  const idHangHoa = chiTietValues[index]?.id_hang_hoa ?? '';
                  const soLuong = Number(chiTietValues[index]?.so_luong) || 0;
                  const donGia = Number(chiTietValues[index]?.don_gia) || 0;
                  const thanhTien = soLuong * donGia;
                  const ton = idHangHoa ? (tonKhoMap[idHangHoa] ?? 0) : 0;
                  const isOverStock = showTonKhoWarning && idHangHoa && soLuong > ton;
                  const donVi = idHangHoa ? (hangHoaMap[idHangHoa]?.don_vi_tinh ?? '—') : '—';
                  return (
                    <ReportCard
                      key={field.id}
                      title={`#${index + 1}`}
                      actions={
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                          title={t('common.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                      }
                      fields={[
                        {
                          label: t('phieuKho.form.item'),
                          full: true,
                          value: (
                            <Controller
                              name={`chi_tiet.${index}.id_hang_hoa`}
                              control={control}
                              render={({ field: f }) => (
                                <Combobox
                                  options={hangHoaComboboxOptionsWithAdd}
                                  value={f.value || null}
                                  onChange={(v) => chonHangHoa(index, v, f.onChange)}
                                  placeholder={isLoadingHangHoa ? t('common.loading') : t('phieuKho.form.itemPlaceholder')}
                                  searchable
                                  disabled={isLoadingHangHoa}
                                  triggerClassName="h-9 text-sm border-border rounded-md"
                                  dropdownInPortal
                                  renderOption={renderAddOption}
                                />
                              )}
                            />
                          ),
                        },
                        {
                          label: t('phieuKho.form.phamCap'),
                          full: true,
                          value: (
                            <Controller
                              name={`chi_tiet.${index}.pham_cap`}
                              control={control}
                              render={({ field: f }) => (
                                <Combobox
                                  options={phamCapComboboxOptions}
                                  value={f.value || null}
                                  onChange={(v) => f.onChange(v ?? '')}
                                  placeholder={t('phieuKho.form.phamCapPlaceholder')}
                                  searchable
                                  creatable
                                  creatableLabel={t('hangHoa.form.creatableNew')}
                                  dropdownInPortal
                                  triggerClassName="h-9 text-sm border-border rounded-md"
                                />
                              )}
                            />
                          ),
                        },
                        {
                          label: t('phieuKho.form.quantity'),
                          value: (
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              inputMode="decimal"
                              className="h-9 text-sm border-border w-full tabular-nums"
                              {...register(`chi_tiet.${index}.so_luong`, { valueAsNumber: true })}
                            />
                          ),
                        },
                        ...(xemGia
                          ? [
                              {
                                label: t('phieuKho.form.unitPrice'),
                                value: (
                                  <Controller
                                    name={`chi_tiet.${index}.don_gia`}
                                    control={control}
                                    render={({ field }) => (
                                      <NumberInput
                                        compact
                                        value={field.value ?? 0}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        min={0}
                                        maxFractionDigits={2}
                                        className="text-sm border-border w-full"
                                      />
                                    )}
                                  />
                                ),
                              },
                              { label: t('phieuKho.form.amount'), value: formatNumberVN(thanhTien) },
                            ]
                          : []),
                        { label: t('phieuKho.form.unit'), value: donVi },
                        { label: t('phieuKho.form.stockAtWarehouse'), value: idHangHoa ? `${ton} ${donVi !== '—' ? donVi : ''}` : '—' },
                        {
                          label: t('phieuKho.preview.soLot'),
                          full: true,
                          value: (
                            <Input
                              placeholder={t('phieuKho.preview.soLot')}
                              className="h-9 text-sm border-border w-full"
                              {...register(`chi_tiet.${index}.so_lot`)}
                            />
                          ),
                        },
                        {
                          label: t('phieuKho.form.note'),
                          full: true,
                          value: (
                            <Textarea
                              placeholder={t('phieuKho.form.note')}
                              className="min-h-[52px] text-sm border-border w-full rounded-md"
                              rows={2}
                              autoResize
                              resizeDep={chiTietValues[index]?.ghi_chu}
                              {...register(`chi_tiet.${index}.ghi_chu`)}
                            />
                          ),
                        },
                        ...(showTonKhoWarning && isOverStock
                          ? [
                              {
                                label: t('phieuKho.form.warning'),
                                full: true,
                                value: (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20">
                                    <AlertTriangle size={12} />
                                    {t('phieuKho.form.overStock')}
                                  </span>
                                ),
                              },
                            ]
                          : []),
                      ]}
                    />
                  );
                })
              )}
              {fields.length > 0 && (() => {
                const tongSoLuong = chiTietValues.reduce((s, r) => s + (Number(r?.so_luong) || 0), 0);
                const tongTien = chiTietValues.reduce((s, r) => {
                  const sl = Number(r?.so_luong) || 0;
                  const dg = Number(r?.don_gia) || 0;
                  return s + sl * dg;
                }, 0);
                return (
                  <ReportCard
                    highlight
                    title={t('donDatHang.stats.totalRow')}
                    fields={[
                      { label: t('phieuKho.form.quantity'), value: formatNumberVN(tongSoLuong) },
                      ...(xemGia ? [{ label: t('phieuKho.form.amount'), value: formatNumberVN(tongTien) }] : []),
                    ]}
                  />
                );
              })()}
            </div>
          ) : (
          <>
          <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
            <tr>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap w-10">#</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">{t('phieuKho.form.item')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[120px]">{t('phieuKho.form.phamCap')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[110px]">{t('phieuKho.form.quantity')}</th>
              {xemGia && (
                <>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px]">{t('phieuKho.form.unitPrice')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[110px]">{t('phieuKho.form.amount')}</th>
                </>
              )}
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[64px]">{t('phieuKho.form.unit')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[90px]">{t('phieuKho.form.stockAtWarehouse')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[160px]">{t('phieuKho.preview.soLot')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">{t('phieuKho.form.note')}</th>
              {showTonKhoWarning && (
                <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px]">{t('phieuKho.form.warning')}</th>
              )}
              <th className="sticky right-0 z-[2] px-4 py-2 font-semibold text-foreground/80 text-xs text-center w-16 bg-muted border-l border-border">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
            {fields.length === 0 ? (
              <tr>
                <td colSpan={(showTonKhoWarning ? 12 : 11) - (xemGia ? 0 : 2)} className="px-4 py-6 text-center text-muted-foreground text-xs">
                  {t('phieuKho.form.noItems')}
                </td>
              </tr>
            ) : (
              fields.map((field, index) => {
                const idHangHoa = chiTietValues[index]?.id_hang_hoa ?? '';
                const soLuong = Number(chiTietValues[index]?.so_luong) || 0;
                const donGia = Number(chiTietValues[index]?.don_gia) || 0;
                const thanhTien = soLuong * donGia;
                const ton = idHangHoa ? (tonKhoMap[idHangHoa] ?? 0) : 0;
                const isOverStock = showTonKhoWarning && idHangHoa && soLuong > ton;
                const donVi = idHangHoa ? (hangHoaMap[idHangHoa]?.don_vi_tinh ?? '—') : '—';
                return (
                  <tr key={field.id} className="hover:bg-muted/60 transition-colors">
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{index + 1}</td>
                    <td className="px-4 py-2.5 min-w-0 align-top">
                      <Controller
                        name={`chi_tiet.${index}.id_hang_hoa`}
                        control={control}
                        render={({ field: f }) => (
                          <Combobox
                            options={hangHoaComboboxOptionsWithAdd}
                            value={f.value || null}
                            onChange={(v) => chonHangHoa(index, v, f.onChange)}
                            placeholder={isLoadingHangHoa ? t('common.loading') : t('phieuKho.form.itemPlaceholder')}
                            searchable
                            disabled={isLoadingHangHoa}
                            triggerClassName="h-9 text-sm border-border rounded-md"
                            dropdownInPortal
                            renderOption={renderAddOption}
                          />
                        )}
                      />
                    </td>
                    <td className="px-4 py-2.5 min-w-[120px] align-top">
                      <Controller
                        name={`chi_tiet.${index}.pham_cap`}
                        control={control}
                        render={({ field: f }) => (
                          <Combobox
                            options={phamCapComboboxOptions}
                            value={f.value || null}
                            onChange={(v) => f.onChange(v ?? '')}
                            placeholder={t('phieuKho.form.phamCapPlaceholder')}
                            searchable
                            creatable
                            creatableLabel={t('hangHoa.form.creatableNew')}
                            dropdownInPortal
                            triggerClassName="h-9 text-sm border-border rounded-md"
                          />
                        )}
                      />
                    </td>
                    <td className="px-4 py-2.5 min-w-[100px] align-top">
                      <Input
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        className="h-9 text-sm border-border w-full min-w-[6rem] max-w-[10rem] tabular-nums"
                        {...register(`chi_tiet.${index}.so_luong`, { valueAsNumber: true })}
                      />
                    </td>
                    {/* Ẩn ô giá khi không xem được giá nhập; giá vẫn nằm trong form state (tự điền ngầm / giữ giá cũ khi sửa). */}
                    {xemGia && (
                      <>
                        <td className="px-4 py-2.5 min-w-[100px] align-top">
                          <Controller
                            name={`chi_tiet.${index}.don_gia`}
                            control={control}
                            render={({ field }) => (
                              <NumberInput
                                compact
                                value={field.value ?? 0}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                min={0}
                                maxFractionDigits={2}
                                className="text-sm border-border min-w-[6rem] max-w-[10rem]"
                              />
                            )}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">
                          {formatNumberVN(thanhTien)}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{donVi}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">
                      {idHangHoa ? `${ton} ${donVi !== '—' ? donVi : ''}` : '—'}
                    </td>
                    <td className="px-4 py-2.5 min-w-[160px] align-top">
                      <Input
                        placeholder={t('phieuKho.preview.soLot')}
                        className="h-9 text-sm border-border w-full min-w-[10rem]"
                        {...register(`chi_tiet.${index}.so_lot`)}
                      />
                    </td>
                    <td className="px-4 py-2.5 min-w-[200px] align-top">
                      <Textarea
                        placeholder={t('phieuKho.form.note')}
                        className="min-h-[52px] text-sm border-border w-full rounded-md"
                        rows={2}
                        autoResize
                        resizeDep={chiTietValues[index]?.ghi_chu}
                        {...register(`chi_tiet.${index}.ghi_chu`)}
                      />
                    </td>
                    {showTonKhoWarning && (
                      <td className="px-4 py-2.5">
                        {isOverStock && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20">
                            <AlertTriangle size={12} />
                            {t('phieuKho.form.overStock')}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="sticky right-0 z-[1] px-4 py-2.5 text-center bg-card border-l border-border/50">
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                        title={t('common.delete')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
            {fields.length > 0 && (() => {
              const tongSoLuong = chiTietValues.reduce((s, r) => s + (Number(r?.so_luong) || 0), 0);
              const tongTien = chiTietValues.reduce((s, r) => {
                const sl = Number(r?.so_luong) || 0;
                const dg = Number(r?.don_gia) || 0;
                return s + sl * dg;
              }, 0);
              return (
                <tr key="totals" className="bg-muted/50 border-t-2 border-border font-medium">
                  <td colSpan={3} className="px-4 py-2.5 text-muted-foreground text-xs" />
                  <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(tongSoLuong)}</td>
                  {xemGia && (
                    <>
                      <td className="px-4 py-2.5 text-xs" />
                      <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(tongTien)}</td>
                    </>
                  )}
                  <td colSpan={showTonKhoWarning ? 7 : 6} className="px-4 py-2.5 text-xs" />
                </tr>
              );
            })()}
          </tbody>
          </>
          )}
        </GenericSubTableSection>
      </form>
    </GenericDrawer>
  );
};

export default PhieuKhoForm;
