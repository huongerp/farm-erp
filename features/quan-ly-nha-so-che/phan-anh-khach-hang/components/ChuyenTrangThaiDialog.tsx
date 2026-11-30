import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, X } from 'lucide-react';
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
  const [ghiChu, setGhiChu] = useState('');

  return createPortal(
    <div
      role="presentation"
      onKeyDown={(e) => e.key === 'Escape' && !isPending && onClose()}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && !isPending && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        className="bg-card rounded-2xl border border-border shadow-2xl max-w-md w-full overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isPending) onConfirm(ghiChu);
        }}
      >
        <div className="px-6 pt-5 pb-4 border-b border-border bg-muted/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <ArrowRightLeft size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-foreground truncate">{t('phanAnhKhachHang.chuyen.title')}</h3>
              <p className="text-sm text-muted-foreground truncate">
                {maVuViec}: {t(TRANG_THAI_META[tu].labelKey)} → {t(TRANG_THAI_META[den].labelKey)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
            aria-label={t('common.close')}
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-4 space-y-4">
          <Textarea
            label={t('phanAnhKhachHang.chuyen.ghiChu')}
            placeholder={t('phanAnhKhachHang.chuyen.ghiChuPlaceholder')}
            value={ghiChu}
            onChange={(e) => setGhiChu(e.target.value)}
            rows={3}
            className="resize-none"
            disabled={isPending}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isPending} className="border border-border">
              {t('common.cancel')}
            </Button>
            <Button type="submit" className="bg-primary text-white" isLoading={isPending}>
              {t('phanAnhKhachHang.chuyen.xacNhan')}
            </Button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
};

export default ChuyenTrangThaiDialog;
