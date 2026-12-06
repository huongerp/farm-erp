import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL } from '../../../../lib/button-labels';
// Dùng lại ô chọn trạng thái của phiếu kho: hai module cùng nhóm kho-van, cùng bộ giá trị trạng
// thái text và cùng cách trình bày popup duyệt — tách bản sao ở đây sẽ lệch nhau theo thời gian.
import ApproveOption, { APPROVE_OPTION_STYLE } from '../../phieu-kho/components/ApproveOption';
import {
  TRANG_THAI_DA_DUYET,
  TRANG_THAI_DOI_DUYET,
  TRANG_THAI_KHONG_DUYET,
  trangThaiToI18nKey,
  type TrangThaiPhieuDeXuatVatTu,
} from '../core/constants';

interface Props {
  /** Số phiếu thực sự được áp dụng (đã lọc). */
  count: number;
  /** Số phiếu bị bỏ qua vì đã có quyết định duyệt. */
  skipped: number;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (trangThai: TrangThaiPhieuDeXuatVatTu, ghiChu: string) => void;
}

const TARGET_STATUSES: TrangThaiPhieuDeXuatVatTu[] = [
  TRANG_THAI_DA_DUYET,
  TRANG_THAI_DOI_DUYET,
  TRANG_THAI_KHONG_DUYET,
];

/**
 * Duyệt hàng loạt: chọn trạng thái đích + ghi chú chung rồi xác nhận.
 * Chỉ mount khi đang mở (cha render có điều kiện) nên state tự sạch mỗi lần mở lại.
 */
const PhieuDeXuatBulkApproveDialog: React.FC<Props> = ({
  count,
  skipped,
  isPending,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [trangThai, setTrangThai] = useState<TrangThaiPhieuDeXuatVatTu>(TRANG_THAI_DA_DUYET);
  const [ghiChu, setGhiChu] = useState('');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isPending || count === 0) return;
    onConfirm(trangThai, ghiChu.trim());
  };

  return (
    <Modal
      onClose={onClose}
      closeDisabled={isPending}
      size="COMPACT"
      icon={<CheckCircle size={18} />}
      title={t('phieuDeXuatVatTu.bulkApproveDialog.title')}
      subtitle={t('phieuDeXuatVatTu.bulkApproveDialog.subtitle', { count })}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isPending}
            className="border border-border"
          >
            {BTN_CANCEL()}
          </Button>
          <Button type="submit" className="bg-primary text-white" disabled={isPending || count === 0}>
            {isPending
              ? t('phieuDeXuatVatTu.bulkApproveDialog.submitting')
              : t('phieuDeXuatVatTu.bulkApproveDialog.submit')}
          </Button>
        </>
      }
    >
      {skipped > 0 && (
        <div className="flex gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>{t('phieuDeXuatVatTu.bulkApproveDialog.skipped', { count: skipped })}</p>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
          {t('phieuDeXuatVatTu.bulkApproveDialog.status')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {TARGET_STATUSES.map((status) => (
            <ApproveOption
              key={status}
              label={t(`phieuDeXuatVatTu.status.${trangThaiToI18nKey(status)}`)}
              {...APPROVE_OPTION_STYLE[status]}
              selected={trangThai === status}
              onClick={() => setTrangThai(status)}
              disabled={isPending}
            />
          ))}
        </div>
      </div>

      <Textarea
        label={t('phieuDeXuatVatTu.bulkApproveDialog.note')}
        placeholder={t('phieuDeXuatVatTu.bulkApproveDialog.notePlaceholder')}
        value={ghiChu}
        onChange={(e) => setGhiChu(e.target.value)}
        rows={3}
        className="resize-none"
        disabled={isPending}
      />
    </Modal>
  );
};

export default PhieuDeXuatBulkApproveDialog;
