import React, { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft } from 'lucide-react';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import { TRANG_THAI_META } from '../core/constants';
import type { TrangThaiPakh } from '../core/types';

interface Props {
  maVuViec: string;
  tu: TrangThaiPakh;
  den: TrangThaiPakh;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (ghiChu: string) => void;
}

/**
 * Hộp thoại chuyển trạng thái (ghi chú tuỳ chọn). Đặt qua portal vì được gọi từ trong GenericDrawer
 * (drawer có transform → `fixed` bên trong bị kẹp theo drawer).
 */
const ChuyenTrangThaiDialog: React.FC<Props> = ({ maVuViec, tu, den, isPending, onClose, onConfirm }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [ghiChu, setGhiChu] = useState('');

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t('phanAnhKhachHang.chuyen.title')}
      subtitle={`${maVuViec}: ${t(TRANG_THAI_META[tu].labelKey)} → ${t(TRANG_THAI_META[den].labelKey)}`}
      icon={<ArrowRightLeft size={18} />}
      maxWidthClass="max-w-md"
      onClose={() => !isPending && onClose()}
      isDirty={ghiChu.trim() !== ''}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending} className="h-10 border border-border sm:h-auto">
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} className="h-10 bg-primary text-white sm:h-auto" isLoading={isPending}>
            {t('phanAnhKhachHang.chuyen.xacNhan')}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (!isPending) onConfirm(ghiChu);
        }}
      >
        <Textarea
          label={t('phanAnhKhachHang.chuyen.ghiChu')}
          placeholder={t('phanAnhKhachHang.chuyen.ghiChuPlaceholder')}
          value={ghiChu}
          onChange={(e) => setGhiChu(e.target.value)}
          rows={3}
          className="resize-none"
          disabled={isPending}
        />
      </form>
    </GenericDrawer>,
    document.body
  );
};

export default ChuyenTrangThaiDialog;
