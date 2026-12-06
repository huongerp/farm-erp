import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownToLine, ArrowUpFromLine, ArrowRightLeft } from 'lucide-react';
import Modal from '../../../../components/shared/Modal';
import { cn } from '../../../../lib/utils';
import type { LoaiPhieuKhoTab } from '../core/types';

interface Props {
  soPhieu: string;
  /** Loại của phiếu đang sao chép — đánh dấu "cùng loại". */
  loaiHienTai: LoaiPhieuKhoTab;
  onChon: (loai: LoaiPhieuKhoTab) => void;
  onClose: () => void;
}

const LUA_CHON: { loai: LoaiPhieuKhoTab; icon: React.ReactNode; mau: string }[] = [
  { loai: 'nhap', icon: <ArrowDownToLine size={18} />, mau: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  { loai: 'xuat', icon: <ArrowUpFromLine size={18} />, mau: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  { loai: 'chuyen', icon: <ArrowRightLeft size={18} />, mau: 'bg-sky-500/15 text-sky-600 dark:text-sky-400' },
];

/**
 * Popup chọn loại phiếu khi "Sao chép phiếu": bấm một loại là mở ngay form tạo phiếu mới loại đó
 * với kho + hàng + SL + đơn giá của phiếu gốc (vd. vừa nhập xong → xuất luôn).
 * Render cạnh drawer chi tiết như popup Duyệt (Modal portal vào body).
 */
const ChonLoaiSaoChepDialog: React.FC<Props> = ({ soPhieu, loaiHienTai, onChon, onClose }) => {
  const { t } = useTranslation();
  return (
    <Modal
      onClose={onClose}
      size="CONFIRM"
      title={t('phieuKho.saoChep.title')}
      subtitle={soPhieu}
      bodyClassName="p-4 space-y-2"
    >
      <p className="text-sm text-muted-foreground">{t('phieuKho.saoChep.hint')}</p>
      {LUA_CHON.map(({ loai, icon, mau }) => (
        <button
          key={loai}
          type="button"
          onClick={() => onChon(loai)}
          className={cn(
            'w-full flex items-center gap-3 rounded-xl border border-border px-3 py-3 text-left transition-all',
            'hover:bg-muted/60 hover:shadow-sm active:scale-[0.99]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
        >
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', mau)}>{icon}</span>
          <span className="flex-1 font-medium text-foreground">{t(`phieuKho.tabs.${loai}`)}</span>
          {loai === loaiHienTai && (
            <span className="text-xs text-muted-foreground">{t('phieuKho.saoChep.cungLoai')}</span>
          )}
        </button>
      ))}
    </Modal>
  );
};

export default ChonLoaiSaoChepDialog;
