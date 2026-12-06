import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { XCircle, Info } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL } from '../../../../lib/button-labels';

interface Props {
  soPhieu: string;
  /** Tiêu đề thay thế — dùng cho không duyệt hàng loạt (một lý do chung cho nhiều phiếu). */
  title?: string;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (lyDo: string) => void;
}

/**
 * Popup nhập lý do không duyệt. Lý do BẮT BUỘC: người lập phiếu nhận thông báo
 * cần biết sai ở đâu (vd mua hàng mà không nhập kho) để làm lại cho đúng.
 * Chỉ mount khi đang mở (cha render có điều kiện) nên state tự sạch mỗi lần mở lại.
 */
const KhongDuyetDialog: React.FC<Props> = ({ soPhieu, title, isPending, onClose, onConfirm }) => {
  const { t } = useTranslation();
  const [lyDo, setLyDo] = useState('');
  const [touched, setTouched] = useState(false);

  const loi = touched && !lyDo.trim() ? t('thuChiQuy.khongDuyet.lyDoRequired') : undefined;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTouched(true);
    if (isPending || !lyDo.trim()) return;
    onConfirm(lyDo.trim());
  };

  return (
    <Modal
      onClose={onClose}
      closeDisabled={isPending}
      role="alertdialog"
      size="COMPACT"
      icon={<XCircle size={18} />}
      iconClassName="bg-red-500/10 text-red-600 dark:text-red-400"
      title={title ?? t('thuChiQuy.khongDuyet.title', { soPhieu })}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending} className="border border-border">
            {BTN_CANCEL()}
          </Button>
          <Button type="submit" className="bg-red-600 text-white hover:bg-red-700" disabled={isPending}>
            {t('thuChiQuy.khongDuyet.xacNhan')}
          </Button>
        </>
      }
    >
      <div className="flex gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
        <Info size={16} className="mt-0.5 shrink-0" />
        <p>{t('thuChiQuy.khongDuyet.hint')}</p>
      </div>

      <Textarea
        label={t('thuChiQuy.khongDuyet.lyDoLabel')}
        placeholder={t('thuChiQuy.khongDuyet.lyDoPlaceholder')}
        value={lyDo}
        onChange={(e) => setLyDo(e.target.value)}
        onBlur={() => setTouched(true)}
        rows={3}
        required
        error={loi}
        className="resize-none"
        disabled={isPending}
      />
    </Modal>
  );
};

export default KhongDuyetDialog;
