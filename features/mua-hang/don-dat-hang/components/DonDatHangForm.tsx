import React, { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useForm, useWatch, Controller, SubmitHandler, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Calendar, Building2, Warehouse, User, Package, CreditCard, Edit, Trash2, Tag, Percent, Calculator } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import NumberInput from '../../../../components/ui/NumberInput';
import Button from '../../../../components/ui/Button';
import { DonDatHangFormValues, getDonDatHangSchema, type DonDatHangChiTietFormItem } from '../core/schema';
import { mapDongChonToDonDatHangLines, mapPhieuDeXuatChiTietToDonDatHangLines } from '../core/don-dat-hang-to-form-values';
import {
  getDaDatTheoPhieuDeXuat,
  getDongPhieuDeXuatVatTu,
  getDaDatTheoDeXuatNsc,
  getDongDeXuatNsc,
} from '../services/don-dat-hang-service';
import { moTaDongVuot, timDongVuot, tinhConLai } from '../../../../lib/thuc-hien-tung-phan';
import { TRANG_THAI_CHO_DUYET, TRANG_THAI_HUY, type DonDatHang } from '../core/types';
import { MUC_VAT_GOI_Y, coVat, nhanPhanTramVat, tinhVatDon } from '../core/vat';
import { dienMacDinhDong, doiDmKeToanTrenDong, doiHangTrenDong } from '../core/dong-mac-dinh';
import { gomHangCanGhiDmKt, type HangCanGhiDmKt } from '../../../kho-van/danh-muc-ke-toan/core/mac-dinh';
import { PHAN_LOAI_CHUAN } from '../../../kho-van/danh-muc-ke-toan/core/constants';
import type { DanhMucKeToanRef } from '../../../kho-van/danh-muc-ke-toan/services/danh-muc-ke-toan-service';
import { useDanhMucKeToanRef } from '../../../kho-van/danh-muc-ke-toan/hooks/use-danh-muc-ke-toan';
import { useModulePermission } from '../../../he-thong/phan-quyen/hooks/use-module-permission';
import GhiDmKeToanHangHoaDialog from './GhiDmKeToanHangHoaDialog';
import { ghiDmKeToanMacDinhHangHoa } from '../services/ghi-dm-ke-toan-hang-hoa';
import { useQueryClient } from '@tanstack/react-query';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import type { EmployeeRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import type { DoiTacRefLite } from '../../../kho-van/danh-sach-doi-tac/services/doi-tac-service';
import type { HangHoaRefLite } from '../../../kho-van/danh-sach-hang-hoa/services/hang-hoa-service';
import type { PhieuDeXuatSoPhieuOption } from '../../../kho-van/phieu-de-xuat-vat-tu/services/phieu-de-xuat-vat-tu-db.service';
import { usePhieuDeXuatVatTuById } from '../../../kho-van/phieu-de-xuat-vat-tu/hooks/use-phieu-de-xuat-vat-tu';
import { useCreateDonDatHang, useUpdateDonDatHang, useNextSoPoDonDatHang, usePhanLoaiDonDatHangChiTiet } from '../hooks/use-don-dat-hang';
import { useDoiTacRefQuery, useHangHoaRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { getTodayISO, getEndOfMonthISO, formatNumberVN } from '../../../../lib/utils';
import GenericDrawer, { DRAWER_WIDTH_FORM } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import { ReportCard } from '../../../../components/shared/ReportTable';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';

interface ChiTietLineDrawerProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialData: DonDatHangChiTietFormItem;
  hangHoaOptions: Array<{ value: string; label: string; subLabel?: string }>;
  phanLoaiOptions: Array<{ value: string; label: string }>;
  hangHoaMap: Record<string, HangHoaRefLite>;
  dmKeToanOptions: Array<{ value: string; label: string; subLabel?: string }>;
  dmKeToanTheoId: Record<string, DanhMucKeToanRef>;
  onClose: () => void;
  onSave: (value: DonDatHangChiTietFormItem) => void;
}

const EMPTY_LINE: DonDatHangChiTietFormItem = {
  id_hang_hoa: '',
  phan_loai: null,
  id_danh_muc_ke_toan: null,
  muc_dich_su_dung: null,
  so_luong: 0,
  don_gia: undefined,
  ghi_chu: '',
};

const ChiTietLineDrawer: React.FC<ChiTietLineDrawerProps> = ({
  open,
  mode,
  initialData,
  hangHoaOptions,
  phanLoaiOptions,
  hangHoaMap,
  dmKeToanOptions,
  dmKeToanTheoId,
  onClose,
  onSave,
}) => {
  const { t } = useTranslation();
  const [formValue, setFormValue] = useState<DonDatHangChiTietFormItem>(initialData);
  const [submitted, setSubmitted] = useState(false);

  // Chỉ nạp lại form lúc drawer VỪA MỞ (đóng → mở). Không theo dõi `initialData`: form cha dựng
  // object mới mỗi lần render, theo nó thì mỗi lần cha render lại (ref tải xong, đổi số PO…) là
  // xoá mất phần người dùng đang nhập. Drawer phủ lên form cha nên lúc đang mở không đổi được
  // sang dòng khác — giá trị lúc mở là đủ.
  const [dangMo, setDangMo] = useState(open);
  if (dangMo !== open) {
    setDangMo(open);
    if (open) {
      setFormValue(initialData);
      setSubmitted(false);
    }
  }

  if (!open) return null;

  const selectedHangHoa = formValue.id_hang_hoa ? hangHoaMap[formValue.id_hang_hoa] : null;
  const soLuong = Number(formValue.so_luong) || 0;
  const donGia = Number(formValue.don_gia) || 0;
  const thanhTien = soLuong * donGia;
  // Gợi ý nguồn của DM KT khi ô đang đúng giá trị mặc định (theo hàng hoá / theo danh mục).
  const dangTheoMacDinh =
    !!selectedHangHoa?.id_danh_muc_ke_toan_mac_dinh &&
    formValue.id_danh_muc_ke_toan === selectedHangHoa.id_danh_muc_ke_toan_mac_dinh;
  const goiYDmKeToan = !dangTheoMacDinh
    ? selectedHangHoa && formValue.id_danh_muc_ke_toan && formValue.id_danh_muc_ke_toan !== selectedHangHoa.id_danh_muc_ke_toan
      ? t('donDatHang.form.dmKeToanKhacHang')
      : null
    : selectedHangHoa?.nguon_dm_ke_toan === 'hang'
      ? t('donDatHang.form.dmKeToanTheoHang')
      : t('donDatHang.form.dmKeToanTheoDanhMuc', {
          ten:
            selectedHangHoa?.nguon_dm_ke_toan === 'nhom'
              ? selectedHangHoa?.ten_danh_muc_cap2
              : selectedHangHoa?.ten_danh_muc_cap1,
        });
  const itemInvalid = submitted && !formValue.id_hang_hoa;
  const quantityInvalid = submitted && soLuong <= 0;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!formValue.id_hang_hoa || soLuong <= 0) return;
    onSave({
      id_hang_hoa: formValue.id_hang_hoa,
      phan_loai: formValue.phan_loai?.trim() || null,
      id_danh_muc_ke_toan: formValue.id_danh_muc_ke_toan || null,
      muc_dich_su_dung: formValue.muc_dich_su_dung?.trim() || null,
      so_luong: soLuong,
      don_gia: formValue.don_gia != null ? Number(formValue.don_gia) : undefined,
      ghi_chu: formValue.ghi_chu?.trim() || undefined,
    });
  };

  return (
    <GenericDrawer
      title={mode === 'add' ? t('donDatHang.form.addLineTitle') : t('donDatHang.form.editLineTitle')}
      icon={<Package size={18} />}
      onClose={onClose}
      maxWidthClass={DRAWER_WIDTH_FORM}
      stackLevel={1}
      footer={
        <div className="flex items-center justify-between w-full">
          <Button type="button" variant="ghost" size="sm" onClick={onClose} className="border border-border">
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="don-dat-hang-line-form" size="sm" className="bg-primary text-white hover:bg-primary/90">
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form id="don-dat-hang-line-form" className="space-y-4" onSubmit={handleSubmit}>
        <FormSection title={t('donDatHang.form.itemsSection')} icon={<Package size={14} />} variant="primary">
          <FormGrid cols={2}>
            <div className="col-span-1 sm:col-span-2">
              <Combobox
                label={t('donDatHang.form.item')}
                options={hangHoaOptions}
                value={formValue.id_hang_hoa || null}
                onChange={(v) => {
                  const id = v ? String(v) : '';
                  const h = id ? hangHoaMap[id] : null;
                  setFormValue((prev) => ({
                    ...doiHangTrenDong(prev, prev.id_hang_hoa ? hangHoaMap[prev.id_hang_hoa] : null, h, dmKeToanTheoId),
                    id_hang_hoa: id,
                    don_gia: h?.don_gia ?? 0,
                  }));
                }}
                placeholder={t('donDatHang.form.itemPlaceholder')}
                searchable
                dropdownInPortal
                error={itemInvalid ? t('donDatHang.validation.itemRequired') : undefined}
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Combobox
                label={t('donDatHang.chiTietTab.dmKeToanCol')}
                icon={<Calculator size={12} />}
                options={dmKeToanOptions}
                value={formValue.id_danh_muc_ke_toan || null}
                onChange={(v) => {
                  const idDm = v ? String(v) : null;
                  setFormValue((prev) => doiDmKeToanTrenDong(prev, idDm, selectedHangHoa, dmKeToanTheoId));
                }}
                placeholder={t('donDatHang.form.dmKeToanPlaceholder')}
                searchable
                dropdownInPortal
              />
              {goiYDmKeToan && <p className="mt-1 text-xs text-muted-foreground italic">{goiYDmKeToan}</p>}
            </div>
            <Input
              label={t('donDatHang.chiTietTab.categoryLevel1Col')}
              value={selectedHangHoa?.ten_danh_muc_cap1 ?? ''}
              readOnly
              placeholder="—"
            />
            <Input
              label={t('donDatHang.chiTietTab.categoryLevel2Col')}
              value={selectedHangHoa?.ten_danh_muc_cap2 ?? ''}
              readOnly
              placeholder="—"
            />
            <Combobox
              label={t('donDatHang.chiTietTab.classificationCol')}
              icon={<Tag size={12} />}
              options={phanLoaiOptions}
              value={formValue.phan_loai ?? ''}
              onChange={(v) => setFormValue((prev) => ({ ...prev, phan_loai: typeof v === 'string' ? v : String(v ?? '') }))}
              placeholder={t('donDatHang.form.classificationPlaceholder')}
              creatable
              creatableLabel={t('donDatHang.form.creatableNew')}
              searchable
              dropdownInPortal
            />
            <Input
              label={t('donDatHang.chiTietTab.itemCodeCol')}
              value={selectedHangHoa?.ma_hang ?? selectedHangHoa?.ma_hang_hoa ?? ''}
              readOnly
              placeholder="—"
            />
            <Input
              label={t('donDatHang.chiTietTab.itemNameCol')}
              value={selectedHangHoa?.ten_hang ?? selectedHangHoa?.ten_hang_hoa ?? ''}
              readOnly
              placeholder="—"
            />
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {t('donDatHang.form.quantity')} <span className="text-destructive">*</span>
              </label>
              <NumberInput
                value={formValue.so_luong}
                onChange={(v) => setFormValue((prev) => ({ ...prev, so_luong: v }))}
                min={0}
                maxFractionDigits={4}
                className="w-full border-border h-9 text-sm"
                compact
              />
              {quantityInvalid && (
                <p className="text-xs text-destructive mt-1">{t('donDatHang.validation.quantityMin')}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {t('donDatHang.form.unitPrice')}
              </label>
              <NumberInput
                value={formValue.don_gia}
                onChange={(v) => setFormValue((prev) => ({ ...prev, don_gia: v }))}
                min={0}
                maxFractionDigits={4}
                className="w-full border-border h-9 text-sm"
                compact
              />
            </div>
            <Input
              label={t('donDatHang.form.amount')}
              value={formatNumberVN(thanhTien)}
              readOnly
            />
            <Input
              label={t('donDatHang.form.unit')}
              value={selectedHangHoa?.dvt ?? selectedHangHoa?.don_vi_tinh ?? ''}
              readOnly
              placeholder="—"
            />
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                label={t('donDatHang.chiTietTab.purposeOfUseCol')}
                value={formValue.muc_dich_su_dung ?? ''}
                onChange={(e) => setFormValue((prev) => ({ ...prev, muc_dich_su_dung: e.target.value }))}
                placeholder={t('donDatHang.form.purposeOfUsePlaceholder')}
                rows={2}
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                label={t('donDatHang.form.note')}
                value={formValue.ghi_chu ?? ''}
                onChange={(e) => setFormValue((prev) => ({ ...prev, ghi_chu: e.target.value }))}
                placeholder={t('donDatHang.form.notePlaceholder')}
                rows={3}
              />
            </div>
          </FormGrid>
        </FormSection>
      </form>
    </GenericDrawer>
  );
};

interface Props {
  /** Truyền từ ngoài hoặc form tự gọi useDoiTacRefQuery('nha_cung_cap') */
  supplierList?: DoiTacRefLite[];
  khoList: Kho[];
  employees: EmployeeRef[];
  phieuDeXuatList?: PhieuDeXuatSoPhieuOption[];
  initialData?: DonDatHang | null;
  /** Giá trị điền sẵn khi tạo mới (ví dụ: từ phiếu đề xuất vật tư) */
  prefillValues?: Partial<DonDatHangFormValues>;
  /** Số phiếu Đề xuất mua hàng NSC khi đơn lập từ NSC (hiện chỉ-đọc thay ô chọn phiếu đề xuất). */
  soPhieuDeXuatNsc?: string | null;
  onClose: () => void;
}

const DonDatHangForm: React.FC<Props> = ({
  supplierList: supplierListProp,
  khoList,
  employees,
  phieuDeXuatList = [],
  initialData,
  prefillValues,
  soPhieuDeXuatNsc,
  onClose,
}) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const isEdit = !!initialData;
  /** Đơn gắn Đề xuất mua hàng NSC: số phiếu truyền vào (tạo mới) hoặc đọc từ đơn đang sửa. */
  const soDeXuatNsc =
    soPhieuDeXuatNsc ?? (initialData?.id_farm_de_xuat_mua_hang ? (initialData.so_phieu_de_xuat ?? `#${initialData.id_farm_de_xuat_mua_hang}`) : null);
  const createMutation = useCreateDonDatHang(onClose);
  const updateMutation = useUpdateDonDatHang(onClose);
  const { data: nextSoPo, isLoading: loadingSoPo } = useNextSoPoDonDatHang(!isEdit);
  const { data: hangHoaList = [] } = useHangHoaRefQuery();
  const { data: phanLoaiList = [] } = usePhanLoaiDonDatHangChiTiet();
  const { data: supplierListFromHook = [] } = useDoiTacRefQuery('nha_cung_cap');
  const supplierList = (supplierListProp?.length ? supplierListProp : supplierListFromHook) as DoiTacRefLite[];

  const supplierOptions = useMemo(
    () =>
      supplierList
        .filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .map((d) => ({ value: d.id, label: `${d.ma_ncc} - ${d.ten_ncc}` })),
    [supplierList]
  );

  const khoOptions = useMemo(() => {
    const activeKho = khoList.filter((k) => k.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG);
    const base = [
      { value: '' as const, label: t('donDatHang.form.warehousePlaceholder') },
      ...activeKho.map((k) => ({ value: String(k.id), label: k.ten_kho })),
    ];
    // Khi sửa: nếu kho đã chọn không còn trong danh sách (vd. đã ẩn/xóa), vẫn hiển thị tên từ ten_kho_nhan
    if (initialData?.id_kho_nhan && initialData.ten_kho_nhan) {
      const idStr = String(initialData.id_kho_nhan);
      if (!activeKho.some((k) => String(k.id) === idStr)) {
        base.push({ value: idStr, label: initialData.ten_kho_nhan });
      }
    }
    return base;
  }, [khoList, t, initialData?.id_kho_nhan, initialData?.ten_kho_nhan]);

  const phieuDeXuatOptions = useMemo(
    () => [
      { value: '', label: t('donDatHang.form.linkRequestPlaceholder') },
      ...phieuDeXuatList.map((p) => ({ value: p.id, label: `${p.so_phieu} - ${p.ngay}` })),
    ],
    [phieuDeXuatList, t]
  );

  const buyerOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: `${e.ma_nhan_vien ?? ''} - ${e.ho_ten}`,
      })),
    [employees]
  );

  const hangHoaComboboxOptions = useMemo(
    () =>
      hangHoaList
        .filter((h) => h.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .map((h) => {
          const ma = h.ma_hang ?? h.ma_hang_hoa ?? '';
          const ten = h.ten_hang ?? h.ten_hang_hoa ?? '';
          const dvt = h.don_vi_tinh ?? h.dvt ?? '';
          return {
            value: h.id,
            label: ma && ten ? `${ma} - ${ten}` : ten || ma || h.id,
            subLabel: dvt ? `${t('donDatHang.form.unit')}: ${dvt}` : undefined,
          };
        }),
    [hangHoaList, t]
  );

  const hangHoaMap = useMemo(() => {
    const m: Record<string, HangHoaRefLite> = {};
    hangHoaList.forEach((h) => { m[h.id] = h; });
    return m;
  }, [hangHoaList]);

  // Phân loại chuẩn (file kế toán) đứng đầu, sau đó các giá trị đã gõ trên đơn cũ.
  const phanLoaiOptions = useMemo(
    () =>
      [...new Set<string>([...PHAN_LOAI_CHUAN, ...phanLoaiList])].map((value) => ({ value, label: value })),
    [phanLoaiList]
  );

  const { data: dmKeToanList = [] } = useDanhMucKeToanRef();
  const dmKeToanTheoId = useMemo(() => {
    const m: Record<string, DanhMucKeToanRef> = {};
    dmKeToanList.forEach((d) => { m[d.id] = d; });
    return m;
  }, [dmKeToanList]);
  const dmKeToanOptions = useMemo(
    () =>
      dmKeToanList
        .filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .map((d) => ({ value: d.id, label: d.ten, subLabel: d.phan_loai ?? undefined })),
    [dmKeToanList]
  );
  const { canUpdate: coQuyenSuaHangHoa } = useModulePermission('kho-van/danh-sach-hang-hoa');
  /** Chờ người dùng chọn có ghi DM KT làm mặc định cho hàng hoá không, rồi mới lưu đơn. */
  const [choGhiDmKt, setChoGhiDmKt] = useState<{ ds: HangCanGhiDmKt[]; luu: (chon: HangCanGhiDmKt[]) => void } | null>(null);

  const defaultValues: Partial<DonDatHangFormValues> = {
    so_po: '',
    ngay_dat: getTodayISO().slice(0, 10),
    ngay_giao_dk: getEndOfMonthISO(),
    id_nha_cung_cap: '',
    id_kho_nhan: null,
    id_phieu_de_xuat_vat_tu: null,
    id_farm_de_xuat_mua_hang: null,
    id_nguoi_dat: '',
    id_nguoi_duyet: null,
    dieu_khoan_thanh_toan: '',
    vat_phan_tram: null,
    ghi_chu: '',
    trang_thai: TRANG_THAI_CHO_DUYET,
    chi_tiet: [],
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- t cố ý làm dep: schema đọc i18n.t toàn cục bên trong, phải tạo lại khi ngôn ngữ / namespace dịch đổi
  const donDatHangSchema = useMemo(() => getDonDatHangSchema(), [t]);

  const { register, handleSubmit, formState: { errors, isDirty }, reset, control, setValue } = useForm<DonDatHangFormValues>({
    resolver: zodResolver(donDatHangSchema),
    defaultValues,
  });

  const { fields, append, remove, replace, update } = useFieldArray({ control, name: 'chi_tiet' });

  const [autoFillPhieuId, setAutoFillPhieuId] = useState<string | null>(null);
  const [editingLineIndex, setEditingLineIndex] = useState<number | null>(null);
  const [lineDrawerOpen, setLineDrawerOpen] = useState(false);
  const { data: phieuForAutoFill } = usePhieuDeXuatVatTuById(
    !isEdit ? (autoFillPhieuId ?? undefined) : undefined
  );
  const appliedPhieuIdRef = useRef<string | null>(null);
  const chiTietValues = useWatch({ control, name: 'chi_tiet' }) ?? [];
  const vatPhanTram = useWatch({ control, name: 'vat_phan_tram' });

  useEffect(() => {
    if (!isEdit && nextSoPo) {
      setValue('so_po', nextSoPo);
    }
  }, [isEdit, nextSoPo, setValue]);

  useEffect(() => {
    if (!isEdit && prefillValues?.id_phieu_de_xuat_vat_tu) {
      appliedPhieuIdRef.current = prefillValues.id_phieu_de_xuat_vat_tu;
    }
  }, [isEdit, prefillValues?.id_phieu_de_xuat_vat_tu]);

  useEffect(() => {
    if (!phieuForAutoFill) return;
    if (phieuForAutoFill.id === appliedPhieuIdRef.current) return;
    appliedPhieuIdRef.current = phieuForAutoFill.id;
    const phieuGhiChu = phieuForAutoFill.ghi_chu?.trim();
    if (phieuGhiChu) {
      setValue('ghi_chu', phieuGhiChu);
    }
    if (phieuForAutoFill.chi_tiet?.length) {
      // Đặt hàng từng phần: chỉ điền phần CÒN LẠI (trừ các đơn khác đã lập từ phiếu, bỏ đơn Hủy).
      const phieu = phieuForAutoFill;
      getDaDatTheoPhieuDeXuat(phieu.id)
        .then((daDat) => {
          if (appliedPhieuIdRef.current !== phieu.id) return;
          const conLai = tinhConLai(phieu.chi_tiet, daDat)
            .filter((r) => r.con_lai > 0)
            .map((r) => ({ id_hang_hoa: r.id_hang_hoa, so_luong: r.con_lai }));
          replace(mapDongChonToDonDatHangLines(phieu.chi_tiet, conLai));
        })
        .catch(() => {
          // Không đọc được số đã đặt → điền đủ, lúc lưu vẫn bị chặn nếu vượt.
          if (appliedPhieuIdRef.current === phieu.id) replace(mapPhieuDeXuatChiTietToDonDatHangLines(phieu.chi_tiet));
        });
    }
  }, [phieuForAutoFill, replace, setValue]);

  // Đọc defaultValues / prefillValues mới nhất mà không làm effect dưới chạy lại mỗi render.
  const resetTheoPrefill = useEffectEvent(() => {
    reset({
      ...defaultValues,
      ...prefillValues,
      ngay_dat: getTodayISO().slice(0, 10),
      ngay_giao_dk: prefillValues?.ngay_giao_dk ?? getEndOfMonthISO(),
    });
  });

  useEffect(() => {
    // Không reset nếu người dùng đã bắt đầu sửa — tránh ghi đè chữ đang gõ khi
    // bản đầy đủ (editingPoFull) về sau bản summary ban đầu (cùng id, identity đổi).
    if (isDirty) return;
    if (initialData) {
      reset({
        so_po: initialData.so_po,
        ngay_dat: initialData.ngay_dat,
        ngay_giao_dk: initialData.ngay_giao_dk,
        id_nha_cung_cap: initialData.id_nha_cung_cap,
        id_kho_nhan: initialData.id_kho_nhan ?? null,
        id_phieu_de_xuat_vat_tu: initialData.id_phieu_de_xuat_vat_tu ?? null,
        id_farm_de_xuat_mua_hang: initialData.id_farm_de_xuat_mua_hang ?? null,
        id_nguoi_dat: initialData.id_nguoi_dat,
        id_nguoi_duyet: initialData.id_nguoi_duyet ?? null,
        dieu_khoan_thanh_toan: initialData.dieu_khoan_thanh_toan ?? '',
        vat_phan_tram: initialData.vat_phan_tram ?? null,
        ghi_chu: initialData.ghi_chu ?? '',
        trang_thai: initialData.trang_thai,
        chi_tiet: (initialData.chi_tiet ?? []).map((ct) => ({
          id_hang_hoa: ct.id_hang_hoa,
          phan_loai: ct.phan_loai ?? null,
          id_danh_muc_ke_toan: ct.id_danh_muc_ke_toan ?? null,
          muc_dich_su_dung: ct.muc_dich_su_dung ?? null,
          so_luong: ct.so_luong,
          don_gia: ct.don_gia,
          ghi_chu: ct.ghi_chu ?? '',
          id_hang_hoa_nguon: ct.id_hang_hoa_nguon ?? null,
        })),
      });
    } else {
      resetTheoPrefill();
    }
  }, [initialData, reset, isDirty]);

  const onSubmit: SubmitHandler<DonDatHangFormValues> = async (data) => {
    const validChiTiet = (data.chi_tiet ?? []).filter(
      (c) => c.id_hang_hoa?.trim() && Number(c.so_luong) > 0
    );
    if (validChiTiet.length === 0) {
      toast.error(t('donDatHang.validation.atLeastOneItem'));
      return;
    }
    // Đặt hàng từng phần theo phiếu đề xuất: tổng các đơn (trừ đơn Hủy) không vượt SL đề xuất.
    const idPhieuDeXuat = data.id_phieu_de_xuat_vat_tu ? String(data.id_phieu_de_xuat_vat_tu) : null;
    if (idPhieuDeXuat && data.trang_thai !== TRANG_THAI_HUY) {
      try {
        const [nguon, daDatKhac] = await Promise.all([
          getDongPhieuDeXuatVatTu(idPhieuDeXuat),
          getDaDatTheoPhieuDeXuat(idPhieuDeXuat, isEdit ? initialData?.id : null),
        ]);
        const vuot = timDongVuot(nguon, daDatKhac, validChiTiet, isEdit ? initialData?.chi_tiet : null);
        if (vuot.length > 0) {
          const soPhieu = phieuDeXuatList.find((p) => String(p.id) === idPhieuDeXuat)?.so_phieu ?? `#${idPhieuDeXuat}`;
          toast.error(
            t('common.tungPhan.vuotSoLuong', {
              soPhieu,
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
    // Đơn lập từ Đề xuất mua hàng NSC: đối chiếu theo HÀNG NSC gốc của dòng (id_hang_hoa_nguon);
    // dòng thêm tay (không có nguồn) không tính vào đề xuất.
    const idDeXuatNsc = data.id_farm_de_xuat_mua_hang ? String(data.id_farm_de_xuat_mua_hang) : null;
    if (idDeXuatNsc && data.trang_thai !== TRANG_THAI_HUY) {
      const theoNguon = (rows: readonly { id_hang_hoa_nguon?: string | null; so_luong: number | string }[] | null | undefined) =>
        (rows ?? []).map((r) => ({ id_hang_hoa: r.id_hang_hoa_nguon ?? null, so_luong: r.so_luong }));
      try {
        const [nguon, daDatKhac] = await Promise.all([
          getDongDeXuatNsc(idDeXuatNsc),
          getDaDatTheoDeXuatNsc(idDeXuatNsc, isEdit ? initialData?.id : null),
        ]);
        const vuot = timDongVuot(nguon, daDatKhac, theoNguon(validChiTiet), isEdit ? theoNguon(initialData?.chi_tiet) : null);
        if (vuot.length > 0) {
          const tenTheoNguon = new Map(validChiTiet.map((c) => [String(c.id_hang_hoa_nguon ?? ''), c.id_hang_hoa]));
          toast.error(
            t('common.tungPhan.vuotSoLuong', {
              soPhieu: soDeXuatNsc ?? `#${idDeXuatNsc}`,
              chiTiet: moTaDongVuot(vuot, (id) => hangHoaMap[tenTheoNguon.get(id) ?? '']?.ten_hang ?? '', (ten, toiDa) =>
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
    const sanitized: DonDatHangFormValues = {
      ...data,
      id_kho_nhan: data.id_kho_nhan === '' || data.id_kho_nhan === undefined ? null : data.id_kho_nhan,
      id_phieu_de_xuat_vat_tu: data.id_phieu_de_xuat_vat_tu === '' || data.id_phieu_de_xuat_vat_tu === undefined ? null : data.id_phieu_de_xuat_vat_tu,
      id_farm_de_xuat_mua_hang: data.id_farm_de_xuat_mua_hang || null,
      id_nguoi_duyet: data.id_nguoi_duyet === '' || data.id_nguoi_duyet === undefined ? null : data.id_nguoi_duyet,
      dieu_khoan_thanh_toan: data.dieu_khoan_thanh_toan?.trim() || undefined,
      ghi_chu: data.ghi_chu?.trim() || undefined,
      // Ô DM KT / Phân loại còn trống (dòng điền sẵn từ phiếu đề xuất, đơn cũ) → lưu đúng giá trị
      // mặc định đang hiện mờ trên bảng.
      chi_tiet: validChiTiet.map((c) => {
        const dong = dienMacDinhDong(
          { phan_loai: c.phan_loai?.trim() || null, id_danh_muc_ke_toan: c.id_danh_muc_ke_toan || null },
          hangHoaMap[c.id_hang_hoa.trim()],
          dmKeToanTheoId
        );
        return {
          id_hang_hoa: c.id_hang_hoa.trim(),
          phan_loai: dong.phan_loai,
          id_danh_muc_ke_toan: dong.id_danh_muc_ke_toan,
          muc_dich_su_dung: c.muc_dich_su_dung?.trim() || null,
          so_luong: Number(c.so_luong),
          don_gia: c.don_gia,
          ghi_chu: c.ghi_chu?.trim() || undefined,
          id_hang_hoa_nguon: c.id_hang_hoa_nguon || null,
        };
      }),
    };
    const luuDon = async (ghiHang: HangCanGhiDmKt[]) => {
      setChoGhiDmKt(null);
      try {
        if (isEdit && initialData) await updateMutation.mutateAsync({ id: initialData.id, data: sanitized });
        else await createMutation.mutateAsync(sanitized);
      } catch {
        return; // toast lỗi đã hiện ở hook
      }
      if (ghiHang.length === 0) return;
      try {
        await ghiDmKeToanMacDinhHangHoa(ghiHang);
        void queryClient.invalidateQueries({ queryKey: ['hangHoa'] });
        toast.success(t('donDatHang.ghiDmKt.daGhi', { count: ghiHang.length }));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    const canGhi = coQuyenSuaHangHoa
      ? gomHangCanGhiDmKt(sanitized.chi_tiet ?? [], (id) => hangHoaMap[id]?.id_danh_muc_ke_toan)
      : [];
    if (canGhi.length > 0) setChoGhiDmKt({ ds: canGhi, luu: luuDon });
    else await luuDon([]);
  };

  const handleAddLine = () => {
    setEditingLineIndex(null);
    setLineDrawerOpen(true);
  };

  const handleEditLine = (index: number) => {
    setEditingLineIndex(index);
    setLineDrawerOpen(true);
  };

  const handleSaveLine = (value: DonDatHangChiTietFormItem) => {
    if (editingLineIndex == null) {
      append(value);
    } else {
      // Drawer dòng không biết hàng NSC gốc → giữ lại để còn đếm đã đặt theo đề xuất NSC.
      update(editingLineIndex, { ...value, id_hang_hoa_nguon: chiTietValues[editingLineIndex]?.id_hang_hoa_nguon ?? null });
    }
    setLineDrawerOpen(false);
    setEditingLineIndex(null);
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;
  const lineDrawerInitialData =
    editingLineIndex != null
      ? dienMacDinhDong(
          {
            id_hang_hoa: chiTietValues[editingLineIndex]?.id_hang_hoa ?? '',
            phan_loai: chiTietValues[editingLineIndex]?.phan_loai ?? null,
            id_danh_muc_ke_toan: chiTietValues[editingLineIndex]?.id_danh_muc_ke_toan ?? null,
            muc_dich_su_dung: chiTietValues[editingLineIndex]?.muc_dich_su_dung ?? null,
            so_luong: Number(chiTietValues[editingLineIndex]?.so_luong) || 0,
            don_gia: chiTietValues[editingLineIndex]?.don_gia,
            ghi_chu: chiTietValues[editingLineIndex]?.ghi_chu ?? '',
          },
          hangHoaMap[chiTietValues[editingLineIndex]?.id_hang_hoa ?? ''],
          dmKeToanTheoId
        )
      : EMPTY_LINE;

  return (
    <>
      <GenericDrawer
        title={isEdit ? t('donDatHang.form.editTitle') : t('donDatHang.form.createTitle')}
        icon={<FileText size={20} />}
        onClose={onClose}
        isDirty={isDirty}
        footer={
          <FormDrawerFooter
            formId="don-dat-hang-form"
            onCancel={onClose}
            isLoading={isLoading}
            isEdit={isEdit}
            saveLabel={t('donDatHang.form.save')}
            createLabel={t('donDatHang.form.create')}
          />
        }
        maxWidthClass={DRAWER_WIDTH_FORM}
      >
      <form id="don-dat-hang-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('donDatHang.detail.basicInfo')} icon={<FileText size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Input
              label={t('donDatHang.form.code')}
              placeholder={!isEdit && loadingSoPo ? t('donDatHang.form.codeLoading') : t('donDatHang.form.codePlaceholder')}
              icon={<FileText size={12} />}
              required
              {...register('so_po')}
              error={errors.so_po?.message}
            />
            <Input
              label={t('donDatHang.form.orderDate')}
              type="date"
              icon={<Calendar size={12} />}
              required
              {...register('ngay_dat')}
              error={errors.ngay_dat?.message}
            />
            <Input
              label={t('donDatHang.form.deliveryDate')}
              type="date"
              icon={<Calendar size={12} />}
              required
              {...register('ngay_giao_dk')}
              error={errors.ngay_giao_dk?.message}
            />
            <Controller
              name="id_nha_cung_cap"
              control={control}
              render={({ field }) => (
                <Combobox
                  label={t('donDatHang.form.supplier')}
                  options={supplierOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('donDatHang.form.supplierPlaceholder')}
                  icon={<Building2 size={12} />}
                  required
                  error={errors.id_nha_cung_cap?.message}
                  searchable
                  dropdownInPortal
                />
              )}
            />
            <Controller
              name="id_kho_nhan"
              control={control}
              render={({ field }) => (
                <Combobox
                  label={t('donDatHang.form.warehouse')}
                  options={khoOptions}
                  value={field.value != null ? String(field.value) : ''}
                  onChange={(v) => field.onChange(v === '' || v == null ? null : String(v))}
                  placeholder={t('donDatHang.form.warehousePlaceholder')}
                  icon={<Warehouse size={12} />}
                  error={errors.id_kho_nhan?.message}
                  searchable
                  dropdownInPortal
                />
              )}
            />
            {soDeXuatNsc ? (
              <Input
                label={t('donDatHang.form.linkRequestNsc')}
                value={soDeXuatNsc}
                readOnly
                disabled
                icon={<FileText size={12} />}
              />
            ) : (
            <Controller
              name="id_phieu_de_xuat_vat_tu"
              control={control}
              render={({ field }) => (
                <Combobox
                  label={t('donDatHang.form.linkRequest')}
                  options={phieuDeXuatOptions}
                  value={field.value ?? ''}
                  onChange={(v) => {
                    field.onChange(v === '' ? null : v);
                    if (!isEdit) setAutoFillPhieuId(v || null);
                  }}
                  placeholder={t('donDatHang.form.linkRequestPlaceholder')}
                  icon={<FileText size={12} />}
                  disabled={isEdit}
                  error={errors.id_phieu_de_xuat_vat_tu?.message}
                  searchable
                  dropdownInPortal
                />
              )}
            />
            )}
            <Controller
              name="id_nguoi_dat"
              control={control}
              render={({ field }) => (
                <Combobox
                  label={t('donDatHang.form.buyer')}
                  options={buyerOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('donDatHang.form.buyerPlaceholder')}
                  icon={<User size={12} />}
                  required
                  error={errors.id_nguoi_dat?.message}
                  searchable
                  dropdownInPortal
                />
              )}
            />
            <Input
              label={t('donDatHang.form.paymentTerms')}
              placeholder={t('donDatHang.form.paymentTermsPlaceholder')}
              icon={<CreditCard size={12} />}
              {...register('dieu_khoan_thanh_toan')}
              error={errors.dieu_khoan_thanh_toan?.message}
            />
            <div>
              {/* Gõ số bất kỳ hoặc chọn mức gợi ý (datalist); để trống = không VAT. */}
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="any"
                list="ddh-muc-vat"
                label={t('donDatHang.form.vat')}
                placeholder={t('donDatHang.form.vatPlaceholder')}
                icon={<Percent size={12} />}
                {...register('vat_phan_tram')}
                error={errors.vat_phan_tram?.message}
              />
              <datalist id="ddh-muc-vat">
                {MUC_VAT_GOI_Y.map((m) => (
                  <option key={m} value={m}>{`${m}%`}</option>
                ))}
              </datalist>
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Textarea
                label={t('donDatHang.form.notes')}
                placeholder={t('donDatHang.form.notesPlaceholder')}
                icon={<FileText size={12} />}
                {...register('ghi_chu')}
                error={errors.ghi_chu?.message}
                rows={2}
              />
            </div>
          </FormGrid>
        </FormSection>

        <GenericSubTableSection
          title={t('donDatHang.form.itemsSection')}
          icon={<Package size={14} className="text-primary" />}
          count={fields.length}
          addLabel={t('donDatHang.form.addRow')}
          onAdd={handleAddLine}
          emptyTitle={t('donDatHang.form.noItems')}
          emptyDescription={t('donDatHang.form.noItemsHint')}
          maxTableHeight="320px"
          contentMode={isMobile ? 'raw' : 'table'}
        >
          {isMobile ? (
            <div className="rounded-xl border border-border overflow-hidden bg-card divide-y divide-border/50">
              {fields.length === 0 ? (
                <p className="px-4 py-6 text-center text-muted-foreground text-xs">{t('donDatHang.form.noItems')}</p>
              ) : (
                fields.map((field, index) => {
                  const idHangHoa = chiTietValues[index]?.id_hang_hoa ?? '';
                  const h = idHangHoa ? hangHoaMap[idHangHoa] : null;
                  const donVi = h ? (h.dvt ?? h.don_vi_tinh ?? '—') : '—';
                  const maHang = h ? (h.ma_hang ?? h.ma_hang_hoa ?? '—') : '—';
                  const tenHang = h ? (h.ten_hang ?? h.ten_hang_hoa ?? '—') : '—';
                  const soLuong = Number(chiTietValues[index]?.so_luong) || 0;
                  const donGia = Number(chiTietValues[index]?.don_gia) || 0;
                  const thanhTien = soLuong * donGia;
                  const idDmLuu = chiTietValues[index]?.id_danh_muc_ke_toan || null;
                  const phanLoaiLuu = chiTietValues[index]?.phan_loai?.trim() || null;
                  const macDinh = dienMacDinhDong({ id_danh_muc_ke_toan: idDmLuu, phan_loai: phanLoaiLuu }, h, dmKeToanTheoId);
                  const tenDmKt = macDinh.id_danh_muc_ke_toan ? dmKeToanTheoId[macDinh.id_danh_muc_ke_toan]?.ten : null;
                  return (
                    <ReportCard
                      key={field.id}
                      title={tenHang}
                      subtitle={maHang}
                      actions={
                        <>
                          <button
                            type="button"
                            onClick={() => handleEditLine(index)}
                            className="p-1.5 text-primary hover:bg-primary/10 rounded-md"
                            title={t('common.edit')}
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                            title={t('common.delete')}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      }
                      fields={[
                        { label: t('donDatHang.chiTietTab.dmKeToanCol'), value: tenDmKt || '—' },
                        { label: t('donDatHang.chiTietTab.categoryLevel1Col'), value: h?.ten_danh_muc_cap1 ?? '—' },
                        { label: t('donDatHang.chiTietTab.categoryLevel2Col'), value: h?.ten_danh_muc_cap2 ?? '—' },
                        { label: t('donDatHang.chiTietTab.classificationCol'), value: macDinh.phan_loai || '—' },
                        { label: t('donDatHang.form.quantity'), value: formatNumberVN(soLuong) },
                        { label: t('donDatHang.form.unit'), value: donVi },
                        { label: t('donDatHang.form.unitPrice'), value: formatNumberVN(donGia) },
                        { label: t('donDatHang.form.amount'), value: formatNumberVN(thanhTien) },
                        { label: t('donDatHang.chiTietTab.purposeOfUseCol'), value: chiTietValues[index]?.muc_dich_su_dung?.trim() || '—', full: true },
                        { label: t('donDatHang.form.note'), value: chiTietValues[index]?.ghi_chu || '—', full: true },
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
                const { tienVat, tongSauVat } = tinhVatDon(tongTien, vatPhanTram);
                const hienVat = coVat(vatPhanTram);
                return (
                  <>
                    <ReportCard
                      highlight
                      title={t('donDatHang.stats.totalRow')}
                      fields={[
                        { label: t('donDatHang.form.quantity'), value: formatNumberVN(tongSoLuong) },
                        { label: t('donDatHang.form.amount'), value: formatNumberVN(tongTien) },
                      ]}
                    />
                    {hienVat && (
                      <>
                        <ReportCard
                          highlight
                          title={t('donDatHang.vat.dongVat', { phanTram: nhanPhanTramVat(vatPhanTram) })}
                          fields={[{ label: t('donDatHang.form.amount'), value: formatNumberVN(tienVat) }]}
                        />
                        <ReportCard
                          highlight
                          title={t('donDatHang.vat.tongSauVat')}
                          fields={[{ label: t('donDatHang.form.amount'), value: formatNumberVN(tongSauVat) }]}
                        />
                      </>
                    )}
                  </>
                );
              })()}
            </div>
          ) : (
          <>
          <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
            <tr>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap w-10">#</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[150px]">{t('donDatHang.chiTietTab.dmKeToanCol')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[140px]">{t('donDatHang.chiTietTab.categoryLevel1Col')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[140px]">{t('donDatHang.chiTietTab.categoryLevel2Col')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[150px]">{t('donDatHang.chiTietTab.classificationCol')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[112px]">{t('donDatHang.chiTietTab.itemCodeCol')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[260px]">{t('donDatHang.chiTietTab.itemNameCol')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[112px]">{t('donDatHang.form.quantity')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[104px]">{t('donDatHang.form.unitPrice')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[116px]">{t('donDatHang.form.amount')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[88px]">{t('donDatHang.form.unit')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">{t('donDatHang.chiTietTab.purposeOfUseCol')}</th>
              <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">{t('donDatHang.form.note')}</th>
              <th className="sticky right-0 z-[2] px-4 py-2 font-semibold text-foreground/80 text-xs text-center min-w-[88px] bg-muted border-l border-border">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
            {fields.length === 0 ? (
              <tr>
                <td colSpan={14} className="px-4 py-6 text-center text-muted-foreground text-xs">
                  {t('donDatHang.form.noItems')}
                </td>
              </tr>
            ) : (
              fields.map((field, index) => {
                const idHangHoa = chiTietValues[index]?.id_hang_hoa ?? '';
                const h = idHangHoa ? hangHoaMap[idHangHoa] : null;
                const donVi = h ? (h.dvt ?? h.don_vi_tinh ?? '—') : '—';
                const maHang = h ? (h.ma_hang ?? h.ma_hang_hoa ?? '—') : '—';
                const tenHang = h ? (h.ten_hang ?? h.ten_hang_hoa ?? '—') : '—';
                const soLuong = Number(chiTietValues[index]?.so_luong) || 0;
                const donGia = Number(chiTietValues[index]?.don_gia) || 0;
                const thanhTien = soLuong * donGia;
                // Ô trống → hiện mặc định (chữ nghiêng mờ) — lúc lưu sẽ ghi đúng giá trị này.
                const idDmLuu = chiTietValues[index]?.id_danh_muc_ke_toan || null;
                const phanLoaiLuu = chiTietValues[index]?.phan_loai?.trim() || null;
                const macDinh = dienMacDinhDong({ id_danh_muc_ke_toan: idDmLuu, phan_loai: phanLoaiLuu }, h, dmKeToanTheoId);
                const tenDmKt = macDinh.id_danh_muc_ke_toan ? dmKeToanTheoId[macDinh.id_danh_muc_ke_toan]?.ten : null;
                return (
                  <tr key={field.id} className="hover:bg-muted/60 transition-colors">
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{index + 1}</td>
                    <td className={`px-4 py-2.5 text-xs max-w-[180px] truncate ${idDmLuu ? 'text-foreground' : 'text-muted-foreground italic'}`} title={tenDmKt ?? ''}>
                      {tenDmKt || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{h?.ten_danh_muc_cap1 ?? '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{h?.ten_danh_muc_cap2 ?? '—'}</td>
                    <td className={`px-4 py-2.5 text-xs max-w-[180px] truncate ${phanLoaiLuu ? 'text-muted-foreground' : 'text-muted-foreground/70 italic'}`} title={macDinh.phan_loai ?? ''}>
                      {macDinh.phan_loai || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{maHang}</td>
                    <td className="px-4 py-2.5 text-sm min-w-[12rem] max-w-md truncate" title={tenHang}>{tenHang}</td>
                    <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(soLuong)}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">{formatNumberVN(donGia)}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">
                      {formatNumberVN(thanhTien)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{donVi}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-xs truncate" title={chiTietValues[index]?.muc_dich_su_dung ?? ''}>
                      {chiTietValues[index]?.muc_dich_su_dung?.trim() || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-sm truncate" title={chiTietValues[index]?.ghi_chu ?? ''}>
                      {chiTietValues[index]?.ghi_chu || '—'}
                    </td>
                    <td className="sticky right-0 z-[1] px-4 py-2.5 bg-card border-l border-border/50">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditLine(index)}
                          className="p-1.5 text-primary hover:bg-primary/10 rounded-md"
                          title={t('common.edit')}
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                          title={t('common.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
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
              const { tienVat, tongSauVat } = tinhVatDon(tongTien, vatPhanTram);
              const hienVat = coVat(vatPhanTram);
              return (
                <>
                  <tr key="totals" className="bg-muted/50 border-t-2 border-border font-medium">
                    <td colSpan={7} className="px-4 py-2.5 text-muted-foreground text-xs" />
                    <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(tongSoLuong)}</td>
                    <td className="px-4 py-2.5 text-xs" />
                    <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(tongTien)}</td>
                    <td colSpan={3} className="px-4 py-2.5 text-xs" />
                  </tr>
                  {hienVat && (
                    <>
                      <tr key="vat" className="bg-muted/50 font-medium">
                        <td colSpan={9} className="px-4 py-2.5 text-right text-muted-foreground text-xs">
                          {t('donDatHang.vat.dongVat', { phanTram: nhanPhanTramVat(vatPhanTram) })}
                        </td>
                        <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(tienVat)}</td>
                        <td colSpan={3} className="px-4 py-2.5 text-xs" />
                      </tr>
                      <tr key="sau-vat" className="bg-muted/50 font-semibold">
                        <td colSpan={9} className="px-4 py-2.5 text-right text-xs">{t('donDatHang.vat.tongSauVat')}</td>
                        <td className="px-4 py-2.5 text-xs tabular-nums">{formatNumberVN(tongSauVat)}</td>
                        <td colSpan={3} className="px-4 py-2.5 text-xs" />
                      </tr>
                    </>
                  )}
                </>
              );
            })()}
          </tbody>
          </>
          )}
        </GenericSubTableSection>
      </form>
      </GenericDrawer>

      <ChiTietLineDrawer
        open={lineDrawerOpen}
        mode={editingLineIndex == null ? 'add' : 'edit'}
        initialData={lineDrawerInitialData}
        hangHoaOptions={hangHoaComboboxOptions}
        phanLoaiOptions={phanLoaiOptions}
        hangHoaMap={hangHoaMap}
        dmKeToanOptions={dmKeToanOptions}
        dmKeToanTheoId={dmKeToanTheoId}
        onClose={() => {
          setLineDrawerOpen(false);
          setEditingLineIndex(null);
        }}
        onSave={handleSaveLine}
      />

      <GhiDmKeToanHangHoaDialog
        ds={choGhiDmKt?.ds ?? null}
        tenHang={(id) => {
          const h = hangHoaMap[id];
          return h ? [h.ma_hang, h.ten_hang].filter(Boolean).join(' - ') : id;
        }}
        tenDm={(id) => (id ? dmKeToanTheoId[id]?.ten ?? id : '')}
        onQuayLai={() => setChoGhiDmKt(null)}
        onXong={(chon) => void choGhiDmKt?.luu(chon)}
      />
    </>
  );
};

export default DonDatHangForm;
