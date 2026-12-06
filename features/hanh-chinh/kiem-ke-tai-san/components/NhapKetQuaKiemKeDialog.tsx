/**
 * Dialog nhập kết quả kiểm cho một dòng chi tiết: nơi lưu thực tế, người giữ thực tế, trạng thái thực tế, ghi chú.
 */
import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { useAssetStorageLocations } from '../../thiet-lap-tai-san/hooks/use-noi-luu';
import { useAssetStatuses } from '../../thiet-lap-tai-san/hooks/use-trang-thai';
import { useEmployeesRefQuery } from '@/lib/hooks/use-ref-queries';
import type { ChiTietKiemKe, ChiTietKiemKeUpdate } from '../core/types';

interface Props {
  open: boolean;
  row: ChiTietKiemKe | null;
  onClose: () => void;
  onSave: (data: ChiTietKiemKeUpdate) => void;
  isLoading?: boolean;
}

const NhapKetQuaKiemKeDialog: React.FC<Props> = ({
  open,
  row,
  onClose,
  onSave,
  isLoading = false,
}) => {
  const { t } = useTranslation();
  const [id_noi_luu_thuc_te, setIdNoiLuuThucTe] = useState<string>('');
  const [id_nguoi_giu_thuc_te, setIdNguoiGiuThucTe] = useState<string>('');
  const [id_trang_thai_thuc_te, setIdTrangThaiThucTe] = useState<string>('');
  const [ghi_chu_dong, setGhiChuDong] = useState<string>('');

  const { data: locations = [] } = useAssetStorageLocations();
  const { data: statuses = [] } = useAssetStatuses();
  const { data: employees = [] } = useEmployeesRefQuery();

  const locationOptions = locations
    .filter((l) => l.trang_thai === 'Đang hoạt động')
    .map((l) => ({ label: l.ten_noi_luu, value: l.id, subLabel: l.ma_noi_luu }));
  const statusOptions = statuses
    .filter((s) => s.trang_thai === 'Đang hoạt động')
    .map((s) => ({ label: s.ten, value: s.id, subLabel: s.ma }));
  const employeeOptions = employees.map((e) => ({
    label: e.ho_ten,
    value: e.id,
    subLabel: e.ma_nhan_vien,
  }));

  /**
   * Pre-fill: ưu tiên thực tế đã nhập, chưa có thì lấy từ sổ để chỉnh nhanh.
   * Chạy khi open/row đổi — chỉnh state ngay lúc render (mẫu "adjust state while rendering").
   */
  const [prevPrefill, setPrevPrefill] = useState<{ open: boolean; row: ChiTietKiemKe | null } | null>(null);
  if (!prevPrefill || prevPrefill.open !== open || prevPrefill.row !== row) {
    setPrevPrefill({ open, row });
    if (open && row) {
      setIdNoiLuuThucTe(row.id_noi_luu_thuc_te ?? row.id_noi_luu_so ?? '');
      setIdNguoiGiuThucTe(row.id_nguoi_giu_thuc_te ?? row.id_nguoi_giu_so ?? '');
      setIdTrangThaiThucTe(row.id_trang_thai_thuc_te ?? row.id_trang_thai_so ?? '');
      setGhiChuDong(row.ghi_chu_dong ?? '');
    }
  }

  const handleGiongSo = useCallback(() => {
    if (!row) return;
    setIdNoiLuuThucTe(row.id_noi_luu_so ?? '');
    setIdNguoiGiuThucTe(row.id_nguoi_giu_so ?? '');
    setIdTrangThaiThucTe(row.id_trang_thai_so ?? '');
  }, [row]);

  const handleSave = useCallback(() => {
    onSave({
      id_noi_luu_thuc_te: id_noi_luu_thuc_te || null,
      id_nguoi_giu_thuc_te: id_nguoi_giu_thuc_te || null,
      id_trang_thai_thuc_te: id_trang_thai_thuc_te || null,
      ghi_chu_dong: ghi_chu_dong.trim() || null,
    });
  }, [id_noi_luu_thuc_te, id_nguoi_giu_thuc_te, id_trang_thai_thuc_te, ghi_chu_dong, onSave]);

  const handleClose = useCallback(() => {
    if (isLoading) return;
    onClose();
  }, [isLoading, onClose]);

  const taiSanLabel = row ? (row.ten_tai_san || row.ma_tai_san || '—') : '';

  return (
    <Modal
      open={open}
      onClose={handleClose}
      closeDisabled={isLoading}
      icon={<ClipboardCheck size={18} />}
      title={t('kiemKeTaiSan.nhapKetQua.title')}
      subtitle={taiSanLabel ? <span title={taiSanLabel}>{taiSanLabel}</span> : undefined}
      footer={
        <>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSave} isLoading={isLoading} className="bg-primary text-white">
            {t('kiemKeTaiSan.nhapKetQua.save')}
          </Button>
        </>
      }
    >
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
      {row && (
        <Button
          type="button"
          variant="outline"
          className="w-full border-dashed border-primary/50 text-primary hover:bg-primary/5"
          onClick={handleGiongSo}
          disabled={isLoading}
        >
          {t('kiemKeTaiSan.nhapKetQua.giongSo')}
        </Button>
      )}
    </Modal>
  );
};

export default NhapKetQuaKiemKeDialog;
