import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL } from '../../../../lib/button-labels';
import ApproveOption, { APPROVE_OPTION_STYLE } from './ApproveOption';
import {
  TRANG_THAI_DA_DUYET,
  TRANG_THAI_DOI_DUYET,
  TRANG_THAI_KHONG_DUYET,
  trangThaiToI18nKey,
} from '../core/constants';
import type { TrangThaiPhieuKho } from '../core/types';

interface Props {
  /** Số phiếu thực sự được áp dụng (đã lọc). */
  count: number;
  /** Số phiếu bị bỏ qua vì đã có quyết định duyệt. */
  skipped: number;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (trangThai: TrangThaiPhieuKho, ghiChu: string) => void;
}

const TARGET_STATUSES: TrangThaiPhieuKho[] = [
  TRANG_THAI_DA_DUYET,
  TRANG_THAI_DOI_DUYET,
  TRANG_THAI_KHONG_DUYET,
];

/**
 * Duyệt hàng loạt: chọn trạng thái đích + ghi chú chung, rồi xác nhận.
 * Khác popup duyệt lẻ ở chỗ chọn trước — bấm một nút trạng thái không chạy ngay, tránh lỡ tay
 * đổi trạng thái cả lô.
 *
 * Chỉ được mount khi đang mở (cha render có điều kiện), nên state tự sạch mỗi lần mở lại — không
 * cần effect reset.
 */
const PhieuKhoBulkApproveDialog: React.FC<Props> = ({
  count,
  skipped,
  isPending,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [trangThai, setTrangThai] = useState<TrangThaiPhieuKho>(TRANG_THAI_DA_DUYET);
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
      title={t('phieuKho.bulkApproveDialog.title')}
      subtitle={t('phieuKho.bulkApproveDialog.subtitle', { count })}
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
              ? t('phieuKho.bulkApproveDialog.submitting')
              : t('phieuKho.approveDialog.submit')}
          </Button>
        </>
      }
    >
      {skipped > 0 && (
        <div className="flex gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>{t('phieuKho.bulkApproveDialog.skipped', { count: skipped })}</p>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
          {t('phieuKho.bulkApproveDialog.status')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {TARGET_STATUSES.map((status) => (
            <ApproveOption
              key={status}
              label={t(`phieuKho.status.${trangThaiToI18nKey(status)}`)}
              {...APPROVE_OPTION_STYLE[status]}
              selected={trangThai === status}
              onClick={() => setTrangThai(status)}
              disabled={isPending}
            />
          ))}
        </div>
      </div>

      <Textarea
        label={t('phieuKho.bulkApproveDialog.note')}
        placeholder={t('phieuKho.bulkApproveDialog.notePlaceholder')}
        value={ghiChu}
        onChange={(e) => setGhiChu(e.target.value)}
        rows={3}
        className="resize-none"
        disabled={isPending}
      />
    </Modal>
  );
};

export default PhieuKhoBulkApproveDialog;
