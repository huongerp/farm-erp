import React from 'react';
import { Edit, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';

interface NutThaoTacTheProps {
  onEdit?: () => void;
  onDelete?: () => void;
  /** Mặc định true; false thì ẩn nút sửa. */
  canEdit?: boolean;
  canDelete?: boolean;
  /** Nút bổ sung (in, ghi nhận…), đặt trước nút sửa/xoá. */
  extra?: React.ReactNode;
  /** `lg` (≥40px) cho thẻ mobile; `sm` cho bảng desktop. */
  size?: 'lg' | 'sm';
  className?: string;
}

/** Cụm nút sửa/xoá trên thẻ mobile. Đã `stopPropagation` vì thẻ thường bấm được để mở chi tiết. */
const NutThaoTacThe: React.FC<NutThaoTacTheProps> = ({
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
  extra,
  size = 'lg',
  className,
}) => {
  const { t } = useTranslation();
  const lon = size === 'lg';
  const base = lon
    ? 'h-10 w-10 flex items-center justify-center rounded-lg transition-all active:scale-90'
    : 'p-1.5 rounded-md';
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      {extra}
      {onEdit && canEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className={cn(base, 'text-primary', lon ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-primary/10')}
          title={t('common.edit')}
          aria-label={t('common.edit')}
        >
          <Edit size={lon ? 16 : 14} />
        </button>
      )}
      {onDelete && canDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className={cn(
            base,
            'text-rose-500',
            lon ? 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50' : 'hover:bg-rose-50 dark:hover:bg-rose-950/30'
          )}
          title={t('common.delete')}
          aria-label={t('common.delete')}
        >
          <Trash2 size={lon ? 16 : 14} />
        </button>
      )}
    </div>
  );
};

export default NutThaoTacThe;
