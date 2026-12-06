/**
 * Dialog thêm dòng "tài sản có thực tế" (phát hiện khi kiểm, chưa có trong danh sách đợt).
 */
import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { PackagePlus } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { useTaiSanList } from '../../danh-muc-tai-san/hooks/use-danh-muc-tai-san';
import { useAssetStorageLocations } from '../../thiet-lap-tai-san/hooks/use-noi-luu';
import { useAssetStatuses } from '../../thiet-lap-tai-san/hooks/use-trang-thai';
import { useEmployeesRefQuery } from '@/lib/hooks/use-ref-queries';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import type { ThemChiTietPhatHienPayload } from '../services/kiem-ke-tai-san-service';

interface Props {
  open: boolean;
  existingTaiSanIds: Set<string>;
  onClose: () => void;
  onConfirm: (payload: ThemChiTietPhatHienPayload) => void;
  isLoading?: boolean;
}

const ThemTaiSanThucTeDialog: React.FC<Props> = ({
  open,
  existingTaiSanIds,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  const { t } = useTranslation();
  const [id_tai_san, setIdTaiSan] = useState<string>('');
  const [id_noi_luu_thuc_te, setIdNoiLuuThucTe] = useState<string>('');
  const [id_nguoi_giu_thuc_te, setIdNguoiGiuThucTe] = useState<string>('');
  const [id_trang_thai_thuc_te, setIdTrangThaiThucTe] = useState<string>('');
  const [ghi_chu_dong, setGhiChuDong] = useState<string>('');

  const { data: assets = [] } = useTaiSanList();
  const { data: locations = [] } = useAssetStorageLocations();
  const { data: statuses = [] } = useAssetStatuses();
  const { data: employees = [] } = useEmployeesRefQuery();

  const assetOptions = assets
    .filter((a) => !existingTaiSanIds.has(a.id))
    .map((a) => ({
      label: a.ten_tai_san || a.ma_tai_san || a.id,
      value: a.id,
      subLabel: a.ma_tai_san,
    }));
  const locationOptions = locations
    .filter((l) => l.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
    .map((l) => ({ label: l.ten_noi_luu, value: l.id, subLabel: l.ma_noi_luu }));
  const statusOptions = statuses
    .filter((s) => s.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
    .map((s) => ({ label: s.ten, value: s.id, subLabel: s.ma }));
  const employeeOptions = employees.map((e) => ({
    label: e.ho_ten,
    value: e.id,
    subLabel: e.ma_nhan_vien,
  }));

  const handleConfirm = useCallback(() => {
    if (!id_tai_san) return;
    onConfirm({
      id_tai_san,
      id_noi_luu_thuc_te: id_noi_luu_thuc_te || null,
      id_nguoi_giu_thuc_te: id_nguoi_giu_thuc_te || null,
      id_trang_thai_thuc_te: id_trang_thai_thuc_te || null,
      ghi_chu_dong: ghi_chu_dong.trim() || null,
    });
  }, [id_tai_san, id_noi_luu_thuc_te, id_nguoi_giu_thuc_te, id_trang_thai_thuc_te, ghi_chu_dong, onConfirm]);

  const handleClose = useCallback(() => {
    if (isLoading) return;
    setIdTaiSan('');
    setIdNoiLuuThucTe('');
    setIdNguoiGiuThucTe('');
    setIdTrangThaiThucTe('');
    setGhiChuDong('');
    onClose();
  }, [isLoading, onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      closeDisabled={isLoading}
      icon={<PackagePlus size={18} />}
      title={t('kiemKeTaiSan.themTaiSanThucTe')}
      subtitle={t('kiemKeTaiSan.themTaiSanThucTeHint')}
      footer={
        <>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleConfirm} isLoading={isLoading} disabled={!id_tai_san} className="bg-primary text-white">
            {t('kiemKeTaiSan.nhapKetQua.save')}
          </Button>
        </>
      }
    >
      <Combobox
        label={t('kiemKeTaiSan.store.taiSanCol')}
        options={assetOptions}
        value={id_tai_san || null}
        onChange={(v) => setIdTaiSan(v ? String(v) : '')}
        placeholder={t('kiemKeTaiSan.themTaiSanThucTe.placeholderTaiSan')}
      />
      <Combobox
        label={t('kiemKeTaiSan.nhapKetQua.noiLuuThucTe')}
        options={locationOptions}
        value={id_noi_luu_thuc_te || null}
        onChange={(v) => setIdNoiLuuThucTe(v ? String(v) : '')}
        placeholder={t('kiemKeTaiSan.nhapKetQua.placeholderNoiLuu')}
      />
      <Combobox
        label={t('kiemKeTaiSan.nhapKetQua.nguoiGiuThucTe')}
        options={employeeOptions}
        value={id_nguoi_giu_thuc_te || null}
        onChange={(v) => setIdNguoiGiuThucTe(v ? String(v) : '')}
        placeholder={t('kiemKeTaiSan.nhapKetQua.placeholderNguoiGiu')}
      />
      <Combobox
        label={t('kiemKeTaiSan.nhapKetQua.trangThaiThucTe')}
        options={statusOptions}
        value={id_trang_thai_thuc_te || null}
        onChange={(v) => setIdTrangThaiThucTe(v ? String(v) : '')}
        placeholder={t('kiemKeTaiSan.nhapKetQua.placeholderTrangThai')}
      />
      <Textarea
        label={t('kiemKeTaiSan.nhapKetQua.ghiChuDong')}
        value={ghi_chu_dong}
        onChange={(e) => setGhiChuDong(e.target.value)}
        rows={2}
        className="resize-none"
      />
    </Modal>
  );
};

export default ThemTaiSanThucTeDialog;
