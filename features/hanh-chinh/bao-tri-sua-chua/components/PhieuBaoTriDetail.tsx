import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Wrench, User, FileText, Power, Printer } from 'lucide-react';
import GenericDrawer, { DRAWER_WIDTH_DETAIL } from '../../../../components/shared/GenericDrawer';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import ThuChiLienQuanSection from '../../../tai-chinh/thu-chi-quy/components/shared/ThuChiLienQuanSection';
import VatTuXuatKhoSection from './VatTuXuatKhoSection';
import DetailToolbar, { type DetailToolbarAction } from '../../../../components/shared/DetailToolbar';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import Combobox from '../../../../components/ui/Combobox';
import Textarea from '../../../../components/ui/Textarea';
import { CONFIRM_YES } from '../../../../lib/button-labels';
import { formatDateTimeShort, formatDate, formatCurrency } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { usePhieuBaoTriById, useUpdatePhieuBaoTri } from '../hooks/use-bao-tri-sua-chua';
import { useLichBaoDuongList } from '../hooks/use-lich-bao-duong';
import type { PhieuBaoTriSuaChua, PhieuBaoTriSuaChuaCreate, TrangThaiPhieu } from '../core/types';
import { getTrangThaiLabel, TRANG_THAI_OPTIONS } from '../core/constants';
import { getPhieuBaoTriPreviewUrl } from '../core/preview-url';
import { thongTinDuyet } from '../core/duyet';
import { useAuthStore } from '../../../../store/useStore';

function toUpdatePayload(p: PhieuBaoTriSuaChua): PhieuBaoTriSuaChuaCreate {
  return {
    ngay: p.ngay,
    id_tai_san: p.id_tai_san,
    id_chi_nhanh: p.id_chi_nhanh ?? null,
    ten_chi_nhanh: p.ten_chi_nhanh ?? null,
    id_hang_muc: p.id_hang_muc,
    ten_hang_muc: p.ten_hang_muc ?? null,
    mo_ta: p.mo_ta,
    so_tien: p.so_tien,
    // Service ghi cả dòng: thiếu cột nào ở đây là đổi trạng thái sẽ xoá mất cột đó.
    so_lit: p.so_lit ?? null,
    so_km: p.so_km ?? null,
    id_lich_bao_duong: p.id_lich_bao_duong ?? null,
    ngay_bao_duong_xong: p.ngay_bao_duong_xong ?? null,
    id_nha_cung_cap: p.id_nha_cung_cap ?? null,
    ten_nha_cung_cap: p.ten_nha_cung_cap ?? null,
    ghi_chu: p.ghi_chu ?? null,
    trang_thai: p.trang_thai,
  };
}

interface ChangeStatusSyncRef {
  current: { trang_thai: TrangThaiPhieu; ghi_chu: string };
}

/** Form trong dialog xác nhận: đồng bộ giá trị vào ref để onConfirm đọc */
const ChangeTrangThaiChiPhiForm: React.FC<{
  initial: PhieuBaoTriSuaChua;
  syncRef: ChangeStatusSyncRef;
  t: TFunction;
}> = ({ initial, syncRef, t }) => {
  const [trangThai, setTrangThai] = useState<TrangThaiPhieu>(initial.trang_thai);
  const [ghiChu, setGhiChu] = useState(initial.ghi_chu ?? '');

  useEffect(() => {
    syncRef.current = { trang_thai: trangThai, ghi_chu: ghiChu };
  }, [trangThai, ghiChu, syncRef]);

  const comboboxOptions = useMemo(
    () =>
      TRANG_THAI_OPTIONS.map((o) => ({
        value: o.value,
        label: t(o.labelKey),
      })),
    [t]
  );

  return (
    <div className="space-y-4 text-left py-2">
      <p className="text-sm text-muted-foreground">{t('baoTriSuaChua.detail.changeStatusMessage')}</p>
      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">
          {t('baoTriSuaChua.detail.changeStatusTrangThaiLabel')}
        </label>
        <Combobox
          value={trangThai}
          onChange={(v) => setTrangThai(String(v) as TrangThaiPhieu)}
          options={comboboxOptions}
          placeholder={t('baoTriSuaChua.detail.changeStatusTrangThaiPlaceholder')}
          searchable={false}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">
          {t('baoTriSuaChua.detail.changeStatusGhiChuLabel')}
        </label>
        <Textarea
          value={ghiChu}
          onChange={(e) => setGhiChu(e.target.value)}
          placeholder={t('baoTriSuaChua.detail.changeStatusGhiChuPlaceholder')}
          rows={3}
        />
      </div>
    </div>
  );
};

interface Props {
  data: PhieuBaoTriSuaChua;
  onClose: () => void;
  onEdit?: (item: PhieuBaoTriSuaChua) => void;
  onDelete?: (id: string) => void;
  /** Chỉ quản trị (admin | all trên module) mới đổi trạng thái từ toolbar */
  canAdmin?: boolean;
  /** Chi nhánh suy từ tài sản — prefill khi lập phiếu thu chi quỹ liên quan. */
  idChiNhanhTaiSan?: string | null;
}

const PhieuBaoTriDetail: React.FC<Props> = ({
  data,
  onClose,
  onEdit,
  onDelete,
  canAdmin = false,
  idChiNhanhTaiSan,
}) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const { data: fresh } = usePhieuBaoTriById(data.id);
  const displayData = fresh ?? data;
  const updateMutation = useUpdatePhieuBaoTri();
  const { data: lichList } = useLichBaoDuongList();
  const lich = lichList?.find((l) => l.id === displayData.id_lich_bao_duong);
  const user = useAuthStore((s) => s.user);
  const nguoiDung = useMemo(
    () => ({ id: String(user?.id ?? ''), hoTen: user?.ho_va_ten?.trim() || user?.full_name?.trim() || null }),
    [user]
  );

  const handleChangeStatus = useCallback(() => {
    const syncRef: ChangeStatusSyncRef = {
      current: {
        trang_thai: displayData.trang_thai,
        ghi_chu: displayData.ghi_chu ?? '',
      },
    };
    confirm({
      title: t('baoTriSuaChua.detail.changeStatusTitle'),
      message: <ChangeTrangThaiChiPhiForm initial={displayData} syncRef={syncRef} t={t} />,
      variant: 'info',
      confirmText: CONFIRM_YES(),
      onConfirm: () => {
        const { trang_thai, ghi_chu } = syncRef.current;
        updateMutation.mutate({
          id: displayData.id,
          data: {
            ...toUpdatePayload(displayData),
            trang_thai,
            ghi_chu: ghi_chu.trim() || null,
            duyet: thongTinDuyet(displayData.trang_thai, trang_thai, nguoiDung, new Date()),
          },
        });
      },
    });
  }, [confirm, displayData, t, updateMutation, nguoiDung]);

  const toolbarActions: DetailToolbarAction[] = useMemo(() => {
    const inPhieu: DetailToolbarAction = {
      label: t('baoTriSuaChua.detail.printPhieu'),
      icon: <Printer size={16} />,
      onClick: () => window.open(getPhieuBaoTriPreviewUrl(displayData.id), '_blank', 'noopener,noreferrer'),
    };
    if (!canAdmin) return [inPhieu];
    return [
      inPhieu,
      {
        label: t('baoTriSuaChua.detail.changeStatus'),
        icon: <Power size={16} />,
        onClick: handleChangeStatus,
        variant: 'info',
        disabled: updateMutation.isPending,
      },
    ];
  }, [canAdmin, t, handleChangeStatus, updateMutation.isPending, displayData.id]);

  const footer = (
    <DetailDrawerFooter
      onClose={onClose}
      onEdit={onEdit ? () => { onClose(); onEdit(displayData); } : undefined}
      onDelete={onDelete ? () => { onDelete(displayData.id); onClose(); } : undefined}
    />
  );

  return (
    <GenericDrawer
      title={t('baoTriSuaChua.detail.title')}
      icon={<Wrench size={20} />}
      subtitle={[displayData.ma_phieu, displayData.ten_tai_san, displayData.ten_hang_muc].filter(Boolean).join(' · ')}
      onClose={onClose}
      footer={footer}
      maxWidthClass={DRAWER_WIDTH_DETAIL}
    >
      <div className="space-y-5">
        <DetailToolbar actions={toolbarActions} className="bg-card rounded-xl border border-border" />

        <DetailSection
          title={t('baoTriSuaChua.detail.sectionGeneral')}
          icon={<Wrench size={18} />}
          variant="primary"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DetailField label={t('baoTriSuaChua.store.maPhieuCol')} value={displayData.ma_phieu} />
            <DetailField label={t('baoTriSuaChua.store.ngayCol')} value={formatDate(displayData.ngay)} />
            <DetailField label={t('baoTriSuaChua.store.hangMucCol')} value={displayData.ten_hang_muc ?? displayData.id_hang_muc} />
            <DetailField label={t('baoTriSuaChua.store.chiNhanhCol')} value={displayData.ten_chi_nhanh || '—'} />
            <DetailField label={t('baoTriSuaChua.store.maTaiSanCol')} value={displayData.ma_tai_san || '—'} />
            <DetailField label={t('baoTriSuaChua.store.tenTaiSanCol')} value={displayData.ten_tai_san || '—'} />
            <DetailField label={t('baoTriSuaChua.store.soTienCol')} value={formatCurrency(displayData.so_tien)} />
            {displayData.so_lit != null && (
              <DetailField
                label={t('baoTriSuaChua.store.soLitCol')}
                value={`${displayData.so_lit.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} ${t('baoTriSuaChua.donViLit')}`}
              />
            )}
            {displayData.so_km != null && (
              <DetailField
                label={t('baoTriSuaChua.store.soKmCol')}
                value={`${displayData.so_km.toLocaleString('vi-VN')} ${t('baoTriSuaChua.donViKm')}`}
              />
            )}
            {displayData.id_lich_bao_duong && (
              <>
                <DetailField label={t('baoTriSuaChua.detail.lich')} value={lich?.noi_dung ?? '—'} />
                <DetailField
                  label={t('baoTriSuaChua.detail.ngayXong')}
                  value={
                    displayData.ngay_bao_duong_xong
                      ? formatDate(displayData.ngay_bao_duong_xong)
                      : t('baoTriSuaChua.lich.detail.chuaXong')
                  }
                />
              </>
            )}
            <DetailField label={t('baoTriSuaChua.store.nhaCungCapCol')} value={displayData.ten_nha_cung_cap || '—'} />
            <DetailField
              label={t('baoTriSuaChua.store.trangThaiCol')}
              value={getTrangThaiLabel(displayData.trang_thai, t)}
            />
            <DetailField label={t('baoTriSuaChua.store.createdCol')} value={formatDateTimeShort(displayData.tg_tao)} />
            <DetailField label={t('baoTriSuaChua.store.updatedCol')} value={formatDateTimeShort(displayData.tg_cap_nhat)} />
          </div>
        </DetailSection>

        <DetailSection
          title={t('baoTriSuaChua.detail.sectionPeople')}
          icon={<User size={18} />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DetailField label={t('baoTriSuaChua.store.nguoiTaoCol')} value={displayData.ten_nguoi_tao || '—'} />
            <DetailField label={t('baoTriSuaChua.store.nguoiDuyetCol')} value={displayData.nguoi_duyet || '—'} />
            <DetailField
              label={t('baoTriSuaChua.detail.tgDuyet')}
              value={displayData.tg_duyet ? formatDateTimeShort(displayData.tg_duyet) : '—'}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t('baoTriSuaChua.detail.sectionContent')}
          icon={<FileText size={18} />}
        >
          <div className="grid grid-cols-1 gap-4">
            <DetailField label={t('baoTriSuaChua.store.moTaCol')} value={displayData.mo_ta || '—'} />
            <DetailField label={t('baoTriSuaChua.store.ghiChuCol')} value={displayData.ghi_chu || '—'} />
          </div>
        </DetailSection>

        <VatTuXuatKhoSection phieu={displayData} idChiNhanhTaiSan={idChiNhanhTaiSan ?? null} />

        <ThuChiLienQuanSection
          loaiChungTu="chi_phi_tai_san"
          idChungTu={displayData.id}
          soChungTu={displayData.ma_phieu}
          idChiNhanhMacDinh={idChiNhanhTaiSan ?? null}
          ngayMacDinh={displayData.ngay}
          dienGiaiMacDinh={[
            t('baoTriSuaChua.detail.thuChiPrefix'),
            displayData.ma_phieu,
            displayData.ten_tai_san ? `- ${displayData.ten_tai_san}` : '',
          ]
            .filter(Boolean)
            .join(' ')
            .trim()}
          soTienGoiY={displayData.so_tien ?? null}
        />
      </div>
    </GenericDrawer>
  );
};

export default PhieuBaoTriDetail;
