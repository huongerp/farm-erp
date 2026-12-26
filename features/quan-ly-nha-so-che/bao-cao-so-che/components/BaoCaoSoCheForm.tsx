import React, { useEffect, useMemo } from 'react';
import type { PhieuTomTatTrung } from '../core/form-mappers';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useForm, useWatch, Controller, type SubmitHandler, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Calculator, Layers, MessageSquare, Users } from 'lucide-react';
import BaoCaoSoCheKpiThuongFormSection from './BaoCaoSoCheKpiThuongFormSection';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import { baoCaoSoCheFormSchema, type BaoCaoSoCheFormValues } from '../core/schema';
import type { FarmBaoCaoSoChe } from '../core/types';
import {
  apTiLeLoiGsclVaoBcscForm,
  apTongDgdvVaoBcscForm,
  defaultFormValues,
  farmBaoCaoSoCheToForm,
  findBaoCaoSoCheDuplicateByBranchAndDate,
} from '../core/form-mappers';
import { useDgdvCoPhieuNgay, useDgdvTongNgay } from '../../danh-gia-dau-vao/hooks/use-dgdv-tong-ngay';
import { useBcscTonDauNgay } from '../hooks/use-ton-dau-ngay';
import { useGsclTiLeLoiNgay } from '../../giam-sat-chat-luong/hooks/use-gscl-ti-le-loi-ngay';
import { BCSC_KPI_STT_OFFSET, BCSC_SO_LIEU_STT_OFFSET, deriveDonViTinhSlipFromSoLieuMeta } from '../core/so-lieu-row-meta';
import { useCreateBaoCaoSoChe, useUpdateBaoCaoSoChe } from '../hooks/use-bao-cao-so-che';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';
import { TRANG_THAI } from '../../../../lib/constants';
import GenericDrawer, { DRAWER_WIDTH_BAO_CAO_SO_CHE } from '../../../../components/shared/GenericDrawer';
import FormSection from '../../../../components/shared/FormSection';
import FormGrid from '../../../../components/shared/FormGrid';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import { useGioTruChoNgay } from '../../tang-ca/hooks/use-gio-tru-cho';
import { useBaoCaoNhanCongList } from '../../bao-cao-nhan-cong/hooks/use-bao-cao-nhan-cong';
import BaoCaoSoCheBcncKpiReadout from './BaoCaoSoCheBcncKpiReadout';
import BaoCaoSoCheSoLieuBuongFormTable from './BaoCaoSoCheSoLieuBuongFormTable';
import { BaoCaoSoChePhamCapFormSection } from './BaoCaoSoChePhamCapTables';
import { sumPhamCapDisplayTotals } from '../core/pham-cap-derived';
import {
  findBaoCaoNhanCongByBranchAndDate,
  computeTyLeXuatKhauPct,
  findDuBaoSlDongThungByBranchAndDate,
  computeBaoCaoSoCheKpis,
  buildBaoCaoSoCheKpiThuongPresetSources,
} from '../core/bcsc-kpi';
import { usePhieuNhapPhamCapRef } from '../hooks/use-phieu-nhap-pham-cap-ref';
import { useKpiMucTieuCaiDat } from '../hooks/use-kpi-muc-tieu';
import { useMucThuongCaiDat } from '../hooks/use-muc-thuong';
import { mucTieuKpiTheoNgay } from '../core/kpi-muc-tieu-cai-dat';
import { mucThuongTheoNgay } from '../core/muc-thuong-cai-dat';
import { useDuBaoSlDongThungList } from '../../du-bao-sl-dong-thung/hooks/use-du-bao-sl-dong-thung';

interface Props {
  branches: Branch[];
  initialData?: FarmBaoCaoSoChe | null;
  preferredBranch?: { id_chi_nhanh: string; ten_chi_nhanh: string } | null;
  /** Danh sách tóm tắt để chặn trùng ngày × chi nhánh (xem `getBaoCaoSoCheTomTat`). */
  existingList: PhieuTomTatTrung[];
  onClose: () => void;
  /** Chỉ quản trị mới được thao tác section Phẩm cấp và KPI/thưởng. */
  canAdmin?: boolean;
}

const BaoCaoSoCheForm: React.FC<Props> = ({
  branches,
  initialData,
  preferredBranch,
  existingList,
  onClose,
  canAdmin = false,
}) => {
  const { t } = useTranslation();
  const isEdit = !!initialData;
  const createMutation = useCreateBaoCaoSoChe(onClose);
  const updateMutation = useUpdateBaoCaoSoChe(onClose);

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
          label: `${initialTenChiNhanh} (${t('baoCaoSoChe.form.branchInactiveHint')})`,
          subLabel: '',
        });
      }
    }
    return opts;
  }, [branches, initialIdChiNhanh, initialTenChiNhanh, t]);

  const defaultValues = useMemo(() => {
    if (initialData) return farmBaoCaoSoCheToForm(initialData);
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
  } = useForm<BaoCaoSoCheFormValues>({
    resolver: zodResolver(baoCaoSoCheFormSchema) as Resolver<BaoCaoSoCheFormValues>,
    defaultValues,
  });

  const idChiNhanh = useWatch({ control, name: 'id_chi_nhanh' });
  const ngay = useWatch({ control, name: 'ngay' });
  const phamCap = useWatch({ control, name: 'pham_cap' });
  const danhGiaLoiQcPct = useWatch({ control, name: 'danh_gia_loi_qc_pct' });
  const tongLuong = useWatch({ control, name: 'tong_luong' });
  const phamCapTotals = useMemo(
    () => sumPhamCapDisplayTotals(phamCap ?? []),
    [phamCap]
  );
  const tongThungQD = phamCapTotals.so_thung_quy_doi;
  const tongKg = phamCapTotals.tong_kg;
  const soLieuMeta = useWatch({ control, name: 'so_lieu_row_meta' });
  const donViTinhKpi = useMemo(
    () => deriveDonViTinhSlipFromSoLieuMeta(soLieuMeta),
    [soLieuMeta]
  );
  const { data: bcncList = [] } = useBaoCaoNhanCongList();
  const { data: phieuNhapByPhamCap = {}, isLoading: phieuNhapRefLoading } = usePhieuNhapPhamCapRef(
    ngay,
    idChiNhanh
  );

  // 2 chỉ tiêu khoá (Tổng thu hoạch / Không sơ chế) lấy live theo Đánh giá đầu vào của ngày + chi nhánh.
  const { data: tongDgdv, isError: dgdvLoi } = useDgdvTongNgay(ngay, idChiNhanh);
  // Ngày chưa có phiếu ĐGĐV (trước khi dùng app) → 2 ô này nhập tay, DB không ghi đè (migration 101).
  const { data: coPhieuDgdv } = useDgdvCoPhieuNgay(ngay, idChiNhanh);
  const dgdvNhapTay = coPhieuDgdv === false;
  const giaTriTuDgdv = useMemo(
    () => ({
      tong_buong_thu_hoach: tongDgdv?.tong_thu ?? null,
      tong_buong_khong_so_che: tongDgdv?.ksc ?? null,
    }),
    [tongDgdv]
  );

  // Mục 6 tồn đầu = tồn cuối phiếu liền trước cùng chi nhánh (migration 100); phiếu đầu tiên nhập tay.
  const { data: tonDauTuPhieuTruoc } = useBcscTonDauNgay(ngay, idChiNhanh);

  // % nải lỗi QC khoá theo Giám sát chất lượng của ngày + chi nhánh.
  const { data: qcGscl, isError: gsclLoi } = useGsclTiLeLoiNgay(ngay, idChiNhanh);

  const bcnc = useMemo(
    () => findBaoCaoNhanCongByBranchAndDate(bcncList, ngay ?? '', idChiNhanh ?? ''),
    [bcncList, ngay, idChiNhanh]
  );
  // Giờ chờ chuối đã duyệt trừ khỏi mẫu số năng suất (migration 162).
  const { gioCho: gioChoChuoi, isError: loiGioCho, refetch: taiLaiGioCho } = useGioTruChoNgay(idChiNhanh, ngay);
  const kpis = useMemo(
    () => computeBaoCaoSoCheKpis(tongThungQD, bcnc, tongKg, Number(tongLuong) || 0, gioChoChuoi),
    [tongThungQD, bcnc, tongKg, tongLuong, gioChoChuoi]
  );

  // KPI «Tỷ lệ thu hồi» (cho thưởng vượt công nhân): mục tiêu = số thùng dự kiến ĐBĐT cùng ngày + nhà sơ chế.
  const { data: dbsdtList = [] } = useDuBaoSlDongThungList();
  const dbsdtRecord = useMemo(
    () => findDuBaoSlDongThungByBranchAndDate(dbsdtList, ngay ?? '', idChiNhanh ?? ''),
    [dbsdtList, ngay, idChiNhanh]
  );

  // Mục tiêu KPI theo cài đặt farm × ngày hiệu lực (super admin cài, migration 103); null = chưa cài → nhập tay.
  const { data: kpiMucTieuCaiDat } = useKpiMucTieuCaiDat();
  const mucTieuCaiDat = useMemo(
    () => mucTieuKpiTheoNgay(kpiMucTieuCaiDat, idChiNhanh, ngay),
    [kpiMucTieuCaiDat, idChiNhanh, ngay]
  );
  // Mức thưởng/ngày + ngưỡng có thưởng theo ngày phiếu (migration 152).
  const { data: mucThuongCaiDat, isError: loiMucThuong, refetch: taiLaiMucThuong } = useMucThuongCaiDat();
  const mucThuong = useMemo(() => mucThuongTheoNgay(mucThuongCaiDat, ngay), [mucThuongCaiDat, ngay]);

  // KPI «Số lượng thùng xuất khẩu» = % (theo kg) các phẩm cấp XK của farm (mặc định Nải + CP) ở bảng đang nhập.
  const phamCapXuatKhau = mucTieuCaiDat?.phamCapXuatKhau ?? null;
  const tyLeXuatKhauPct = useMemo(
    () => computeTyLeXuatKhauPct(phamCap, phamCapXuatKhau),
    [phamCap, phamCapXuatKhau]
  );

  /* 4 nguồn tự tính cho section Đánh giá KPI/thưởng */
  const kpiPresetSources = useMemo(
    () =>
      buildBaoCaoSoCheKpiThuongPresetSources(
        kpis,
        // Ưu tiên số sống từ GSCL (null = chưa đạt kiểm tra); chưa tải được thì dùng số đã lưu.
        qcGscl !== undefined
          ? qcGscl.ti_le
          : Number.isFinite(Number(danhGiaLoiQcPct))
            ? Number(danhGiaLoiQcPct)
            : null,
        tyLeXuatKhauPct,
        dbsdtRecord,
        phamCapTotals.so_thung,
        mucTieuCaiDat,
        mucThuong
      ),
    [kpis, qcGscl, danhGiaLoiQcPct, tyLeXuatKhauPct, dbsdtRecord, phamCapTotals.so_thung, mucTieuCaiDat, mucThuong]
  );

  useEffect(() => {
    // Không reset nếu người dùng đã bắt đầu sửa — defaultValues đổi identity khi
    // useBaoCaoSoCheById trả bản đầy đủ về sau (cùng bản ghi), không nên ghi đè chữ đang gõ.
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

  const onSubmit: SubmitHandler<BaoCaoSoCheFormValues> = (raw) => {
    // Chưa đọc được mức thưởng thì ô thưởng đang tính theo mức gốc — không cho lưu số có thể sai.
    if (!mucThuongCaiDat) {
      toast.error(t('baoCaoSoChe.validation.chuaTaiMucThuong'));
      if (loiMucThuong) void taiLaiMucThuong();
      return;
    }
    // Tương tự: chưa biết giờ chờ chuối thì năng suất chưa đúng — không lưu.
    if (gioChoChuoi == null) {
      toast.error(t('baoCaoSoChe.validation.chuaTaiGioCho'));
      if (loiGioCho) void taiLaiGioCho();
      return;
    }
    // Gửi đúng số đang hiện ở các ô khoá (DB trigger vẫn ghi đè theo nguồn dù gửi gì).
    const data = apTiLeLoiGsclVaoBcscForm(apTongDgdvVaoBcscForm(raw, coPhieuDgdv === true ? tongDgdv : null), qcGscl?.ti_le);
    const dup = findBaoCaoSoCheDuplicateByBranchAndDate(
      existingList,
      data.ngay,
      data.id_chi_nhanh,
      initialData?.id
    );
    if (dup) {
      toast.error(t('baoCaoSoChe.validation.duplicateNgayChiNhanh'));
      return;
    }
    if (isEdit && initialData) {
      updateMutation.mutate({ id: initialData.id, data });
      return;
    }
    createMutation.mutate(data);
  };

  return (
    <GenericDrawer
      onClose={onClose}
      isDirty={isDirty}
      title={isEdit ? t('baoCaoSoChe.form.editTitle') : t('baoCaoSoChe.form.createTitle')}
      maxWidthClass={DRAWER_WIDTH_BAO_CAO_SO_CHE}
      icon={<Layers size={18} />}
      footer={
        <FormDrawerFooter
          onCancel={onClose}
          formId="bcsc-form"
          isLoading={isSubmitting || createMutation.isPending || updateMutation.isPending}
          saveLabel={t('common.save')}
          createLabel={t('common.create')}
          cancelLabel={t('common.cancel')}
          isEdit={isEdit}
        />
      }
    >
      <form id="bcsc-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <FormSection title={t('baoCaoSoChe.form.sectionChungTitle')} icon={<Building2 size={14} />} variant="primary">
          <FormGrid cols={2}>
            <Controller
              name="ngay"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  type="date"
                  label={t('baoCaoSoChe.form.ngay')}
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
                  label={t('baoCaoSoChe.form.branch')}
                  options={branchComboboxOptions}
                  value={field.value ?? ''}
                  onChange={(v) => field.onChange(v ? String(v) : '')}
                  placeholder={t('baoCaoSoChe.form.branchPlaceholder')}
                  required
                  error={errors.id_chi_nhanh?.message as string | undefined}
                />
              )}
            />
          </FormGrid>
        </FormSection>

        <FormSection title={t('baoCaoSoChe.form.ghiChuPhieu')} icon={<MessageSquare size={14} />} variant="primary">
          <Controller
            name="ghi_chu"
            control={control}
            render={({ field }) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                rows={4}
                className="min-h-[6rem] whitespace-pre-wrap w-full max-w-none"
              />
            )}
          />
        </FormSection>

        <FormSection title={t('baoCaoSoChe.form.sectionBcncTitle')} icon={<Users size={14} />} variant="primary">
          <BaoCaoSoCheBcncKpiReadout
            variant="bcnc"
            ngay={ngay ?? ''}
            idChiNhanh={idChiNhanh ?? ''}
            tongThungQD={tongThungQD}
            tongKg={tongKg}
            tongLuong={Number(tongLuong) || 0}
            bcncList={bcncList}
            gioChoChuoi={gioChoChuoi}
            donViTinh={donViTinhKpi}
          />
        </FormSection>

        <FormSection title={t('baoCaoSoChe.form.sectionSoCheTitle')} icon={<Layers size={14} />} variant="primary">
          <div className="mt-0">
            <BaoCaoSoCheSoLieuBuongFormTable
              control={control}
              errors={errors}
              sttOffset={BCSC_SO_LIEU_STT_OFFSET}
              giaTriTuDgdv={giaTriTuDgdv}
              dgdvLoi={dgdvLoi}
              dgdvNhapTay={dgdvNhapTay}
              tonDauTuPhieuTruoc={tonDauTuPhieuTruoc}
              qcGscl={qcGscl}
              gsclLoi={gsclLoi}
            />
          </div>
        </FormSection>

        <BaoCaoSoChePhamCapFormSection
          control={control}
          errors={errors}
          khoaCauTruc={!canAdmin}
          phieuNhapByPhamCap={phieuNhapByPhamCap}
          phieuNhapRefLoading={phieuNhapRefLoading}
          setValue={setValue}
          autoFillHeSo={!isEdit}
          idChiNhanh={idChiNhanh ?? ''}
          canAdmin={canAdmin}
        />

        <FormSection title={t('baoCaoSoChe.form.sectionNsLuongTitle')} icon={<Calculator size={14} />} variant="primary">
          <BaoCaoSoCheBcncKpiReadout
            variant="kpi"
            ngay={ngay ?? ''}
            idChiNhanh={idChiNhanh ?? ''}
            tongThungQD={tongThungQD}
            tongKg={tongKg}
            tongLuong={Number(tongLuong) || 0}
            bcncList={bcncList}
            gioChoChuoi={gioChoChuoi}
            donViTinh={donViTinhKpi}
            sttOffset={BCSC_KPI_STT_OFFSET}
            control={control}
          />
        </FormSection>

        <BaoCaoSoCheKpiThuongFormSection
          control={control}
          setValue={setValue}
          i18nPrefix="baoCaoSoChe.kpiThuong"
          presetSources={kpiPresetSources}
          mucTieuApDungTu={mucTieuCaiDat?.apDungTu ?? null}
          disabled={!canAdmin}
        />
      </form>
    </GenericDrawer>
  );
};

export default BaoCaoSoCheForm;
