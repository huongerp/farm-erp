import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useForm, useWatch, Controller, SubmitHandler, useFieldArray, type Resolver } from 'react-hook-form';
import { locHangHoaChoChon } from '../../hang-hoa-phan-thuoc/core/trang-thai';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Calendar, Warehouse, ArrowRightLeft, Package, Trash2 } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import NumberInput from '../../../../components/ui/NumberInput';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import { phieuKhoPTSchema, type PhieuKhoPTFormValues } from '../core/schema';
import type { PhieuKhoPT, LoaiPhieuKhoPT } from '../core/types';
import { cn, formatNumberVN, getTodayISO } from '../../../../lib/utils';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import type { FarmHangHoa } from '../../hang-hoa-phan-thuoc/core/types';
import { useCreatePhieuKhoPT, useUpdatePhieuKhoPT, useHangMucDangDung } from '../hooks/use-phieu-kho-pt';
import { usePhieuKhoPTCapCao } from '../hooks/use-phieu-kho-pt-cap-cao';
import { getDaNhapTheoDeXuat, getDongDeXuat, getNextSoPhieuFarmPt } from '../services/phieu-kho-pt-service';
import { moTaDongVuot, timDongVuot } from '../../../../lib/thuc-hien-tung-phan';
import { useFarmHangHoaList } from '../../hang-hoa-phan-thuoc/hooks/use-farm-hang-hoa';
import { useFarmTonKhoPTTheoKho } from '../../ton-kho-phan-thuoc/hooks/use-farm-ton-kho-pt';
import { buildTonMap, laDuoiDinhMuc, phieuDelta, tonSauPhieu, type TonMap } from '../utils/ton-kho-check';
import { useXemGiaNhap } from '../../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import { useAuthStore } from '../../../../store/useStore';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import { ReportCard } from '../../../../components/shared/ReportTable';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { useKhoBienThe } from '../../kho-bien-the/KhoBienTheProvider';

const ADD_KHO = '__add_kho__';
const ADD_KHO_DEN = '__add_kho_den__';
const ADD_HANG_HOA = '__add_hang_hoa__';

interface Props {
  /** Kho được chọn làm kho lập phiếu (đã lọc theo phạm vi xem). */
  khoList: Kho[];
  /** Kho đến của phiếu chuyển — mặc định = `khoList`; truyền toàn bộ kho để chuyển sang chi nhánh khác. */
  khoDenList?: Kho[];
  initialData?: PhieuKhoPT | null;
  /** Giá trị điền sẵn khi tạo mới từ module khác (Đề xuất mua hàng → "Tạo phiếu kho"). */
  prefillValues?: Partial<PhieuKhoPTFormValues>;
  onClose: () => void;
  onRequestAddKho?: () => Promise<Kho | null>;
  onRequestAddHangHoa?: () => Promise<FarmHangHoa | null>;
  /** Tầng drawer khi mở chồng lên drawer khác (vd sửa phiếu từ drawer Đề xuất mua hàng). */
  stackLevel?: number;
}

// Ngày theo múi giờ công ty — toISOString() là UTC, trước 7h sáng ra ngày hôm qua mà người
// thường không tự sửa được (ô ngày khoá, chỉ cấp cao đổi).
const today = () => getTodayISO();

/**
 * Mặc định ổn định khi danh mục hàng hoá chưa tải xong: `= []` tạo mảng mới mỗi render → hangHoaMap
 * mới → effect reset chạy lại → useWatch setState → lặp vô hạn ("Maximum update depth exceeded").
 */
const HANG_HOA_RONG: FarmHangHoa[] = [];

const LOAI_OPTIONS: { value: LoaiPhieuKhoPT; labelKey: string }[] = [
  { value: 'nhập', labelKey: 'phieuKhoPhanThuoc.tabs.nhap' },
  { value: 'xuất', labelKey: 'phieuKhoPhanThuoc.tabs.xuat' },
  { value: 'chuyển', labelKey: 'phieuKhoPhanThuoc.tabs.chuyen' },
];

const PhieuKhoPTForm: React.FC<Props> = ({
  khoList,
  khoDenList,
  initialData,
  prefillValues,
  onClose,
  onRequestAddKho,
  onRequestAddHangHoa,
  stackLevel,
}) => {
  const bt = useKhoBienThe();
  // Không xem được giá nhập: ẩn ô giá/thành tiền nhưng giá vẫn nằm trong form state (RHF không shouldUnregister).
  const xemGia = useXemGiaNhap();
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const user = useAuthStore((s) => s.user);
  const isEdit = !!initialData?.id;
  const createMutation = useCreatePhieuKhoPT(onClose);
  const updateMutation = useUpdatePhieuKhoPT(onClose);
  // Cấp cao: sửa phiếu đã duyệt không phải duyệt lại (xem trangThaiSauKhiSua). Ngày phiếu ai sửa phiếu cũng đổi được (migration 111).
  const capCao = usePhieuKhoPTCapCao();
  const { data: hangHoaList = HANG_HOA_RONG, isLoading: isLoadingHangHoa, isError: isErrorHangHoa } = useFarmHangHoaList();
  const { data: hangMucDangDung = [] } = useHangMucDangDung();

  // Giữ nguyên tham chiếu suốt vòng đời form để effect reset không chạy lại mỗi lần render.
  const defaultValues = useMemo<Partial<PhieuKhoPTFormValues>>(
    () => ({
      so_phieu: '',
      ngay: today(),
      loai: 'nhập',
      kho_id: '',
      kho_den_id: null,
      mo_ta: '',
      trang_thai: 'Chờ duyệt',
      chi_tiet: [],
    }),
    []
  );

  const { register, handleSubmit, formState: { errors, isDirty }, reset, control, setValue } = useForm<PhieuKhoPTFormValues>({
    resolver: zodResolver(phieuKhoPTSchema) as Resolver<PhieuKhoPTFormValues>,
    defaultValues,
  });

  const khoIdWatch = useWatch({ control, name: 'kho_id' });
  const loaiWatch = useWatch({ control, name: 'loai' }) as LoaiPhieuKhoPT;
  const chiTietWatch = useWatch({ control, name: 'chi_tiet' });
  const trangThaiWatch = useWatch({ control, name: 'trang_thai' });
  const khoDenIdWatch = useWatch({ control, name: 'kho_den_id' });

  // Tồn của kho lập phiếu (kho nhập / kho xuất / kho nguồn của phiếu chuyển) để người lập soi từng dòng.
  const { data: tonRows, isFetching: isFetchingTon } = useFarmTonKhoPTTheoKho(khoIdWatch || null);
  const tonMap = useMemo(() => buildTonMap(tonRows ?? []), [tonRows]);

  const khoOptions = useMemo(() => {
    const opts = khoList.map((k) => ({ value: k.id, label: k.ten_kho }));
    // Sửa phiếu mình lập ở kho ngoài phạm vi: giữ lại option của giá trị hiện tại.
    const cur = initialData?.kho_id;
    if (cur && !opts.some((o) => o.value === cur)) opts.push({ value: cur, label: initialData?.ten_kho ?? cur });
    return [
      ...(onRequestAddKho ? [{ value: ADD_KHO, label: `➕ ${t('phieuKhoPhanThuoc.form.addWarehouse')}` }] : []),
      { value: '', label: t('phieuKhoPhanThuoc.form.warehousePlaceholder') },
      ...opts,
    ];
  }, [khoList, initialData?.kho_id, initialData?.ten_kho, t, onRequestAddKho]);

  const khoDenOptionsWithAdd = useMemo(() => {
    const base = [
      { value: '', label: t('phieuKhoPhanThuoc.form.warehousePlaceholder') },
      ...(khoDenList ?? khoList)
        .filter((k) => !khoIdWatch || k.id !== khoIdWatch)
        .map((k) => ({ value: k.id, label: k.ten_kho })),
    ];
    if (!onRequestAddKho) return base;
    return [{ value: ADD_KHO_DEN, label: `➕ ${t('phieuKhoPhanThuoc.form.addWarehouse')}` }, ...base];
  }, [khoDenList, khoList, khoIdWatch, t, onRequestAddKho]);

  // Hàng ngừng hoạt động không hiện ở ô chọn, trừ mã đang nằm trên phiếu (sửa phiếu cũ).
  const idsHangDangChon = (Array.isArray(chiTietWatch) ? chiTietWatch : [])
    .map((c) => c?.id_hang_hoa ?? '')
    .join('|');
  const hangHoaComboboxOptions = useMemo(
    () =>
      locHangHoaChoChon(hangHoaList, idsHangDangChon.split('|')).map((h) => ({
        value: h.id,
        label: `${h.ma_hang_hoa ?? h.ma_hang} — ${h.ten_hang_hoa ?? h.ten_hang}`,
        subLabel: h.dvt ? `${t('phieuKhoPhanThuoc.form.unit')}: ${h.dvt}` : undefined,
      })),
    [hangHoaList, idsHangDangChon, t]
  );

  const hangHoaComboboxOptionsWithAdd = useMemo(
    () => [
      ...(onRequestAddHangHoa
        ? [{ value: ADD_HANG_HOA, label: `➕ ${t('phieuKhoPhanThuoc.form.addProduct')}`, subLabel: undefined }]
        : []),
      ...hangHoaComboboxOptions,
    ],
    [hangHoaComboboxOptions, onRequestAddHangHoa, t]
  );

  const hangHoaMap = useMemo(() => {
    const m: Record<string, { don_vi_tinh?: string; don_gia?: number; pham_cap?: string; dinh_muc?: number | null }> = {};
    hangHoaList.forEach((h) => {
      m[h.id] = {
        don_vi_tinh: h.dvt ?? undefined,
        don_gia: h.don_gia != null ? Number(h.don_gia) : undefined,
        pham_cap: h.pham_cap ?? undefined,
        dinh_muc: h.dinh_muc,
      };
    });
    return m;
  }, [hangHoaList]);

  /** Phần phiếu đang nhập đóng góp vào tồn — cùng công thức service dùng khi cảnh báo lúc lưu. */
  const newDelta = useMemo<TonMap>(
    () =>
      phieuDelta({
        loai: loaiWatch,
        kho_id: khoIdWatch ?? '',
        kho_den_id: loaiWatch === 'chuyển' ? khoDenIdWatch : null,
        trang_thai: trangThaiWatch,
        lines: (Array.isArray(chiTietWatch) ? chiTietWatch : [])
          .filter((c) => c?.id_hang_hoa)
          .map((c) => ({ id_hang_hoa: c.id_hang_hoa, so_luong: Number(c.so_luong) || 0 })),
      }),
    [loaiWatch, khoIdWatch, khoDenIdWatch, trangThaiWatch, chiTietWatch]
  );

  /** Khi sửa: phần của phiếu cũ đang nằm sẵn trong tồn, phải trừ ra trước. */
  const oldDelta = useMemo<TonMap>(
    () =>
      initialData?.id
        ? phieuDelta({
            loai: initialData.loai,
            kho_id: initialData.kho_id,
            kho_den_id: initialData.kho_den_id ?? null,
            trang_thai: initialData.trang_thai,
            lines: (initialData.chi_tiet ?? []).map((c) => ({ id_hang_hoa: c.id_hang_hoa, so_luong: Number(c.so_luong) || 0 })),
          })
        : new Map(),
    [initialData]
  );

  /** Gợi ý phẩm cấp: gom các giá trị đã có trong danh mục hàng hóa farm. */
  const phamCapComboboxOptions = useMemo(
    () =>
      [...new Set(hangHoaList.map((h) => h.pham_cap).filter((x): x is string => x != null && x.trim() !== ''))]
        .sort((a, b) => a.localeCompare(b, 'vi'))
        .map((v) => ({ value: v, label: v })),
    [hangHoaList]
  );

  /** Gợi ý hạng mục: các hạng mục đang dùng trong hệ thống + giá trị người lập đang gõ (creatable). */
  const hangMucComboboxOptions = useMemo(() => {
    const dangDung = (hangMucDangDung ?? []).filter((x): x is string => x != null && x.trim() !== '');
    const dangGo = (Array.isArray(chiTietWatch) ? chiTietWatch : [])
      .map((c) => c?.hang_muc?.trim() ?? '')
      .filter(Boolean);
    return [...new Set([...dangDung, ...dangGo])]
      .sort((a, b) => a.localeCompare(b, 'vi'))
      .map((v) => ({ value: v, label: v }));
  }, [hangMucDangDung, chiTietWatch]);

  const { fields, append, remove } = useFieldArray({ control, name: 'chi_tiet' });

  const renderAddOption = (opt: { value: string | number; label: string }) =>
    opt.value === ADD_KHO || opt.value === ADD_KHO_DEN || opt.value === ADD_HANG_HOA ? (
      <span className="text-primary font-medium">{opt.label}</span>
    ) : undefined;

  useEffect(() => {
    // Không reset nếu người dùng đã bắt đầu sửa — cùng lý do đã sửa ở PhieuKhoForm.
    if (isDirty) return;
    if (initialData) {
      reset({
        so_phieu: initialData.so_phieu,
        ngay: initialData.ngay,
        loai: initialData.loai,
        kho_id: initialData.kho_id,
        kho_den_id: initialData.kho_den_id ?? null,
        mo_ta: initialData.mo_ta ?? '',
        trang_thai: initialData.trang_thai,
        nguoi_tao_id: initialData.nguoi_tao_id ?? null,
        // Giữ liên kết đề xuất khi sửa — thiếu thì lưu xong phiếu mất liên kết, số "đã nhập" sai.
        id_de_xuat_mua_hang: initialData.id_de_xuat_mua_hang ?? null,
        so_phieu_de_xuat: initialData.so_phieu_de_xuat ?? null,
        chi_tiet: (initialData.chi_tiet ?? []).map((ct) => ({
          id_hang_hoa: ct.id_hang_hoa,
          so_luong: ct.so_luong,
          don_gia: ct.don_gia,
          pham_cap: ct.pham_cap ?? hangHoaMap[ct.id_hang_hoa]?.pham_cap ?? '',
          hang_muc: ct.hang_muc ?? '',
          so_lot: ct.so_lot ?? '',
          ghi_chu: ct.ghi_chu ?? '',
        })),
      });
      if (!initialData.id && user?.id) {
        setValue('nguoi_tao_id', Number(user.id));
      }
    } else {
      // Dòng điền sẵn (từ Đề xuất mua hàng) chưa có phẩm cấp → lấy của danh mục hàng hóa
      // để người lập thấy ngay trước khi lưu, vẫn sửa lẻ được.
      const prefillChiTiet = prefillValues?.chi_tiet?.map((c) => ({
        ...c,
        pham_cap: c.pham_cap?.trim() || hangHoaMap[c.id_hang_hoa]?.pham_cap || '',
      }));
      reset({
        ...defaultValues,
        ngay: today(),
        loai: 'nhập',
        ...prefillValues,
        ...(prefillChiTiet ? { chi_tiet: prefillChiTiet } : {}),
      });
      if (user?.id) setValue('nguoi_tao_id', Number(user.id));
    }
  }, [initialData, prefillValues, hangHoaMap, reset, user?.id, setValue, isDirty, defaultValues]);

  useEffect(() => {
    if (loaiWatch !== 'chuyển') {
      setValue('kho_den_id', null);
    }
  }, [loaiWatch, setValue]);

  const labelKho =
    loaiWatch === 'nhập'
      ? t('phieuKhoPhanThuoc.form.warehouseTo')
      : loaiWatch === 'xuất'
        ? t('phieuKhoPhanThuoc.form.warehouseFrom')
        : t('phieuKhoPhanThuoc.form.warehouseFrom');

  const onSubmit: SubmitHandler<PhieuKhoPTFormValues> = async (data) => {
    if (data.loai === 'chuyển' && !data.kho_den_id) {
      toast.error(t('phieuKhoPhanThuoc.validation.warehouseDestRequired'));
      return;
    }
    const validChiTiet = (data.chi_tiet ?? []).filter((c) => c.id_hang_hoa?.trim() && Number(c.so_luong) > 0);
    if (!isEdit && validChiTiet.length === 0) {
      toast.error(t('phieuKhoPhanThuoc.validation.atLeastOneItem'));
      return;
    }
    // Nhập kho từng phần theo đề xuất: tổng các phiếu nhập không vượt số lượng đề xuất.
    const idDeXuat = data.id_de_xuat_mua_hang ?? prefillValues?.id_de_xuat_mua_hang ?? null;
    if (idDeXuat && data.loai === 'nhập') {
      try {
        const [nguon, daNhapKhac] = await Promise.all([
          getDongDeXuat(bt, idDeXuat),
          getDaNhapTheoDeXuat(bt, idDeXuat, isEdit ? initialData?.id : null),
        ]);
        const vuot = timDongVuot(nguon, daNhapKhac, validChiTiet, isEdit ? initialData?.chi_tiet : null);
        if (vuot.length > 0) {
          const tenHang = (id: string) => hangHoaList.find((h) => String(h.id) === id)?.ten_hang ?? '';
          toast.error(
            t('common.tungPhan.vuotSoLuong', {
              soPhieu: data.so_phieu_de_xuat ?? prefillValues?.so_phieu_de_xuat ?? '',
              chiTiet: moTaDongVuot(vuot, tenHang, (ten, toiDa) =>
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
        soPhieu = await getNextSoPhieuFarmPt(bt, data.loai as LoaiPhieuKhoPT);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t('phieuKhoPhanThuoc.validation.codeRequired'));
        return;
      }
    }
    const sanitized: PhieuKhoPTFormValues = {
      ...data,
      so_phieu: soPhieu || data.so_phieu?.trim() || '',
      ngay: data.ngay,
      kho_den_id: data.kho_den_id === '' || data.kho_den_id === undefined ? null : data.kho_den_id,
      mo_ta: data.mo_ta?.trim() || undefined,
      // Liên kết đề xuất: giữ nguyên qua submit dù không có input nào hiển thị.
      id_de_xuat_mua_hang: data.id_de_xuat_mua_hang ?? prefillValues?.id_de_xuat_mua_hang ?? null,
      so_phieu_de_xuat: data.so_phieu_de_xuat ?? prefillValues?.so_phieu_de_xuat ?? null,
      chi_tiet: validChiTiet.map((c) => ({
        id_hang_hoa: c.id_hang_hoa.trim(),
        so_luong: Number(c.so_luong),
        don_gia: c.don_gia != null ? Number(c.don_gia) : undefined,
        pham_cap: c.pham_cap?.trim() || undefined,
        hang_muc: c.hang_muc?.trim() || undefined,
        so_lot: c.so_lot?.trim() || undefined,
        ghi_chu: c.ghi_chu?.trim() || undefined,
      })),
    };
    if (isEdit && initialData) {
      updateMutation.mutate({ id: initialData.id, data: sanitized, capCao });
    } else {
      createMutation.mutate(sanitized);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;
  const isChuyen = loaiWatch === 'chuyển';

  const chiTietValues: { id_hang_hoa?: string; so_luong?: number; don_gia?: number; pham_cap?: string | null; hang_muc?: string | null; so_lot?: string; ghi_chu?: string }[] =
    Array.isArray(chiTietWatch) ? chiTietWatch : [];

  const loaiComboboxOptions = useMemo(
    () => LOAI_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) })),
    [t]
  );

  /** Chọn hàng ở một dòng chi tiết (dùng chung cho bảng desktop và thẻ điện thoại). */
  const chonHangHoa = (index: number, v: string | null | undefined, onChange: (v: string) => void) => {
    if (v === ADD_HANG_HOA) {
      onRequestAddHangHoa?.().then((h) => {
        if (h) {
          setValue(`chi_tiet.${index}.id_hang_hoa`, h.id);
          const dg = hangHoaMap[h.id]?.don_gia;
          setValue(`chi_tiet.${index}.don_gia`, dg != null ? dg : 0);
          setValue(`chi_tiet.${index}.pham_cap`, h.pham_cap ?? hangHoaMap[h.id]?.pham_cap ?? '');
        }
      });
      return;
    }
    onChange(v ?? '');
    const dg = v ? hangHoaMap[String(v)]?.don_gia : undefined;
    setValue(`chi_tiet.${index}.don_gia`, dg != null ? dg : 0);
    setValue(`chi_tiet.${index}.pham_cap`, v ? (hangHoaMap[String(v)]?.pham_cap ?? '') : '');
  };

  return (
    <GenericDrawer
      title={isEdit ? t('phieuKhoPhanThuoc.form.editTitle') : t('phieuKhoPhanThuoc.form.createTitle')}
      icon={<FileText size={20} />}
      onClose={onClose}
      isDirty={isDirty}
      stackLevel={stackLevel}
      footer={
        <FormDrawerFooter
          formId="phieu-kho-pt-form"
          onCancel={onClose}
          isLoading={isLoading}
          isEdit={isEdit}
          saveLabel={t('phieuKhoPhanThuoc.form.save')}
          createLabel={t('phieuKhoPhanThuoc.form.create')}
        />
      }
      maxWidthClass={DRAWER_WIDTH_FORM}
    >
      <form id="phieu-kho-pt-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('phieuKhoPhanThuoc.detail.basicInfo')} icon={<FileText size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Input
              label={t('phieuKhoPhanThuoc.form.code')}
              placeholder={!isEdit ? t('phieuKhoPhanThuoc.form.autoCodePlaceholder') : t('phieuKhoPhanThuoc.form.codePlaceholder')}
              icon={<FileText size={12} />}
              required={isEdit}
              readOnly={!isEdit}
              disabled={!isEdit}
              {...register('so_phieu')}
              error={errors.so_phieu?.message}
            />
            <Input
              label={t('phieuKhoPhanThuoc.form.date')}
              type="date"
              icon={<Calendar size={12} />}
              required
              {...register('ngay')}
              error={errors.ngay?.message}
            />
            <div className="col-span-1 sm:col-span-2">
              <Controller
                name="loai"
                control={control}
                render={({ field }) => (
                  <Combobox
                    label={t('phieuKhoPhanThuoc.form.loai')}
                    icon={<ArrowRightLeft size={12} />}
                    options={loaiComboboxOptions}
                    value={field.value}
                    onChange={(v) => field.onChange((v ?? 'nhập') as LoaiPhieuKhoPT)}
                    placeholder={t('phieuKhoPhanThuoc.form.loaiPlaceholder')}
                    searchable={false}
                    dropdownInPortal
                    required
                    error={errors.loai?.message as string | undefined}
                  />
                )}
              />
            </div>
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
                        onRequestAddKho?.().then((k) => {
                          if (k) setValue('kho_id', k.id);
                        });
                        return;
                      }
                      field.onChange(v ?? '');
                    }}
                    placeholder={t('phieuKhoPhanThuoc.form.warehousePlaceholder')}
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
                    label={t('phieuKhoPhanThuoc.form.warehouseTo')}
                    options={khoDenOptionsWithAdd}
                    value={field.value ?? ''}
                    onChange={(v) => {
                      if (v === ADD_KHO_DEN) {
                        onRequestAddKho?.().then((k) => {
                          if (k) setValue('kho_den_id', k.id);
                        });
                        return;
                      }
                      field.onChange(v === '' || v === null ? null : v);
                    }}
                    placeholder={t('phieuKhoPhanThuoc.form.warehousePlaceholder')}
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
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                label={t('phieuKhoPhanThuoc.form.description')}
                placeholder={t('phieuKhoPhanThuoc.form.descriptionPlaceholder')}
                icon={<FileText size={12} />}
                {...register('mo_ta')}
                error={errors.mo_ta?.message}
                rows={2}
              />
            </div>
          </FormGrid>
        </FormSection>

        {isErrorHangHoa && (
          <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
            {t('phieuKhoPhanThuoc.form.productLoadError')}
          </div>
        )}

        <GenericSubTableSection
          title={t('phieuKhoPhanThuoc.form.itemsSection')}
          icon={<Package size={14} className="text-primary" />}
          count={fields.length}
          addLabel={t('phieuKhoPhanThuoc.form.addRow')}
          onAdd={() => append({ id_hang_hoa: '', so_luong: 0, don_gia: 0, pham_cap: '', hang_muc: '', so_lot: '', ghi_chu: '' })}
          emptyTitle={t('phieuKhoPhanThuoc.form.noItems')}
          emptyDescription={t('phieuKhoPhanThuoc.form.noItemsHint')}
          maxTableHeight="320px"
          contentMode={isMobile ? 'raw' : 'table'}
        >
          {isMobile ? (
            <div className="rounded-xl border border-border overflow-hidden bg-card divide-y divide-border/50">
              {fields.length === 0 ? (
                <p className="px-4 py-6 text-center text-muted-foreground text-xs">{t('phieuKhoPhanThuoc.form.noItems')}</p>
              ) : (
                fields.map((field, index) => {
                  const idHangHoa = chiTietValues[index]?.id_hang_hoa ?? '';
                  const soLuong = Number(chiTietValues[index]?.so_luong) || 0;
                  const donGia = Number(chiTietValues[index]?.don_gia) || 0;
                  const thanhTien = soLuong * donGia;
                  const donVi = idHangHoa ? (hangHoaMap[idHangHoa]?.don_vi_tinh ?? '—') : '—';
                  const coTon = !!khoIdWatch && !!idHangHoa;
                  const tonDong = coTon ? tonSauPhieu(tonMap, newDelta, oldDelta, khoIdWatch, idHangHoa) : null;
                  const dinhMuc = idHangHoa ? hangHoaMap[idHangHoa]?.dinh_muc : null;
                  const tonDo = tonDong != null && (tonDong.sau < 0 || laDuoiDinhMuc(tonDong.sau, dinhMuc));
                  const tonTitle =
                    tonDong == null
                      ? undefined
                      : tonDong.sau < 0
                        ? t('phieuKhoPhanThuoc.form.tonAmHint')
                        : dinhMuc
                          ? t('phieuKhoPhanThuoc.form.dinhMucHint', { dinhMuc: formatNumberVN(dinhMuc) })
                          : undefined;
                  const hienTon = (n: number) => (isFetchingTon && !tonRows ? '…' : formatNumberVN(n));
                  return (
                    <ReportCard
                      key={field.id}
                      title={`#${index + 1}`}
                      actions={
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                      }
                      fields={[
                        {
                          label: t('phieuKhoPhanThuoc.form.item'),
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
                                  placeholder={isLoadingHangHoa ? t('common.loading') : t('phieuKhoPhanThuoc.form.itemPlaceholder')}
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
                          label: t('phieuKhoPhanThuoc.form.phamCap'),
                          value: (
                            <Controller
                              name={`chi_tiet.${index}.pham_cap`}
                              control={control}
                              render={({ field: f }) => (
                                <Combobox
                                  options={phamCapComboboxOptions}
                                  value={f.value || null}
                                  onChange={(v) => f.onChange(v ?? '')}
                                  placeholder={t('phieuKhoPhanThuoc.form.phamCapPlaceholder')}
                                  searchable
                                  creatable
                                  creatableLabel={t('phieuKhoPhanThuoc.form.phamCapCreatableLabel')}
                                  dropdownInPortal
                                  triggerClassName="h-9 text-sm border-border rounded-md"
                                />
                              )}
                            />
                          ),
                        },
                        {
                          label: t('phieuKhoPhanThuoc.form.hangMuc'),
                          value: (
                            <Controller
                              name={`chi_tiet.${index}.hang_muc`}
                              control={control}
                              render={({ field: f }) => (
                                <Combobox
                                  options={hangMucComboboxOptions}
                                  value={f.value || null}
                                  onChange={(v) => f.onChange(v ?? '')}
                                  placeholder={t('phieuKhoPhanThuoc.form.hangMucPlaceholder')}
                                  searchable
                                  creatable
                                  creatableLabel={t('phieuKhoPhanThuoc.form.hangMucCreatableLabel')}
                                  dropdownInPortal
                                  triggerClassName="h-9 text-sm border-border rounded-md"
                                />
                              )}
                            />
                          ),
                        },
                        {
                          label: t('phieuKhoPhanThuoc.form.quantity'),
                          value: (
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              {...register(`chi_tiet.${index}.so_luong`, { valueAsNumber: true })}
                              className="h-9 w-full"
                            />
                          ),
                        },
                        { label: t('phieuKhoPhanThuoc.form.tonKho'), value: tonDong ? hienTon(tonDong.truoc) : '—' },
                        {
                          label: t('phieuKhoPhanThuoc.form.tonSauPhieu'),
                          value: (
                            <span
                              className={cn(tonDo ? 'text-destructive font-semibold' : 'text-foreground')}
                              title={tonTitle}
                            >
                              {tonDong ? hienTon(tonDong.sau) : '—'}
                            </span>
                          ),
                        },
                        ...(xemGia
                          ? [
                              {
                                label: t('phieuKhoPhanThuoc.form.unitPrice'),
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
                                      />
                                    )}
                                  />
                                ),
                              },
                              { label: t('phieuKhoPhanThuoc.form.amount'), value: formatNumberVN(thanhTien) },
                            ]
                          : []),
                        { label: t('phieuKhoPhanThuoc.form.unit'), value: donVi },
                        {
                          label: t('phieuKhoPhanThuoc.preview.soLot'),
                          value: <Input {...register(`chi_tiet.${index}.so_lot`)} className="h-9 w-full" />,
                        },
                        {
                          label: t('phieuKhoPhanThuoc.form.note'),
                          full: true,
                          value: <Input {...register(`chi_tiet.${index}.ghi_chu`)} className="h-9 w-full" />,
                        },
                      ]}
                    />
                  );
                })
              )}
            </div>
          ) : (
          <>
          <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
            <tr>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap w-10">#</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">
                {t('phieuKhoPhanThuoc.form.item')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[120px]">
                {t('phieuKhoPhanThuoc.form.phamCap')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[120px]">
                {t('phieuKhoPhanThuoc.form.hangMuc')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[110px]">
                {t('phieuKhoPhanThuoc.form.quantity')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[90px] text-right">
                {t('phieuKhoPhanThuoc.form.tonKho')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px] text-right">
                {t('phieuKhoPhanThuoc.form.tonSauPhieu')}
              </th>
              {xemGia && (
                <>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px]">
                    {t('phieuKhoPhanThuoc.form.unitPrice')}
                  </th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[110px]">
                    {t('phieuKhoPhanThuoc.form.amount')}
                  </th>
                </>
              )}
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[64px]">
                {t('phieuKhoPhanThuoc.form.unit')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[90px]">
                {t('phieuKhoPhanThuoc.preview.soLot')}
              </th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">
                {t('phieuKhoPhanThuoc.form.note')}
              </th>
              <th className="sticky right-0 z-[2] px-4 py-2 font-semibold text-foreground/80 text-xs text-center w-16 bg-muted border-l border-border">
                {t('common.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
            {fields.length === 0 ? (
              <tr>
                <td colSpan={xemGia ? 13 : 11}className="px-4 py-6 text-center text-muted-foreground text-xs">
                  {t('phieuKhoPhanThuoc.form.noItems')}
                </td>
              </tr>
            ) : (
              fields.map((field, index) => {
                const idHangHoa = chiTietValues[index]?.id_hang_hoa ?? '';
                const soLuong = Number(chiTietValues[index]?.so_luong) || 0;
                const donGia = Number(chiTietValues[index]?.don_gia) || 0;
                const thanhTien = soLuong * donGia;
                const donVi = idHangHoa ? (hangHoaMap[idHangHoa]?.don_vi_tinh ?? '—') : '—';
                const coTon = !!khoIdWatch && !!idHangHoa;
                const tonDong = coTon ? tonSauPhieu(tonMap, newDelta, oldDelta, khoIdWatch, idHangHoa) : null;
                const dinhMuc = idHangHoa ? hangHoaMap[idHangHoa]?.dinh_muc : null;
                const tonDo = tonDong != null && (tonDong.sau < 0 || laDuoiDinhMuc(tonDong.sau, dinhMuc));
                const tonTitle =
                  tonDong == null
                    ? undefined
                    : tonDong.sau < 0
                      ? t('phieuKhoPhanThuoc.form.tonAmHint')
                      : dinhMuc
                        ? t('phieuKhoPhanThuoc.form.dinhMucHint', { dinhMuc: formatNumberVN(dinhMuc) })
                        : undefined;
                const hienTon = (n: number) => (isFetchingTon && !tonRows ? '…' : formatNumberVN(n));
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
                            placeholder={isLoadingHangHoa ? t('common.loading') : t('phieuKhoPhanThuoc.form.itemPlaceholder')}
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
                            placeholder={t('phieuKhoPhanThuoc.form.phamCapPlaceholder')}
                            searchable
                            creatable
                            creatableLabel={t('phieuKhoPhanThuoc.form.phamCapCreatableLabel')}
                            dropdownInPortal
                            triggerClassName="h-9 text-sm border-border rounded-md"
                          />
                        )}
                      />
                    </td>
                    <td className="px-4 py-2.5 min-w-[120px] align-top">
                      <Controller
                        name={`chi_tiet.${index}.hang_muc`}
                        control={control}
                        render={({ field: f }) => (
                          <Combobox
                            options={hangMucComboboxOptions}
                            value={f.value || null}
                            onChange={(v) => f.onChange(v ?? '')}
                            placeholder={t('phieuKhoPhanThuoc.form.hangMucPlaceholder')}
                            searchable
                            creatable
                            creatableLabel={t('phieuKhoPhanThuoc.form.hangMucCreatableLabel')}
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
                        {...register(`chi_tiet.${index}.so_luong`, { valueAsNumber: true })}
                        className="h-9"
                      />
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-sm text-right text-muted-foreground align-middle">
                      {tonDong ? hienTon(tonDong.truoc) : '—'}
                    </td>
                    <td
                      className={cn(
                        'px-4 py-2.5 tabular-nums text-sm text-right align-middle',
                        tonDo ? 'text-destructive font-semibold bg-destructive/10' : 'text-foreground'
                      )}
                      title={tonTitle}
                    >
                      {tonDong ? hienTon(tonDong.sau) : '—'}
                    </td>
                    {/* Không xem được giá nhập: không render ô giá; giá vẫn nằm trong form state (tự điền ngầm / giữ giá cũ khi sửa). */}
                    {xemGia && (
                      <>
                        <td className="px-4 py-2.5 min-w-[90px] align-top">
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
                              />
                            )}
                          />
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-sm text-muted-foreground align-middle">{formatNumberVN(thanhTien)}</td>
                      </>
                    )}
                    <td className="px-4 py-2.5 text-xs text-muted-foreground align-middle">{donVi}</td>
                    <td className="px-4 py-2.5 align-top">
                      <Input {...register(`chi_tiet.${index}.so_lot`)} className="h-9" />
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <Input {...register(`chi_tiet.${index}.ghi_chu`)} className="h-9" />
                    </td>
                    <td className="sticky right-0 z-[2] px-2 py-2 bg-card border-l border-border align-middle">
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          </>
          )}
        </GenericSubTableSection>
      </form>
    </GenericDrawer>
  );
};

export default PhieuKhoPTForm;
