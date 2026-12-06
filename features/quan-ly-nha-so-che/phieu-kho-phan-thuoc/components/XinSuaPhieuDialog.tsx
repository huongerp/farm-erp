import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilePen, Info } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL } from '../../../../lib/button-labels';

interface Props {
  soPhieu: string;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (lyDo: string) => void;
}

/**
 * Popup nhập lý do xin sửa phiếu kho đã duyệt. Lý do BẮT BUỘC: cấp cao nhận thông báo ở xa,
 * không có lý do thì chỉ thấy "ai đó xin sửa phiếu nào đó".
 * Chỉ mount khi đang mở (cha render có điều kiện) nên state tự sạch mỗi lần mở lại.
 */
const XinSuaPhieuDialog: React.FC<Props> = ({ soPhieu, isPending, onClose, onConfirm }) => {
  const { t } = useTranslation();
  const [lyDo, setLyDo] = useState('');
  const [touched, setTouched] = useState(false);

  const loi = touched && !lyDo.trim() ? t('phieuKhoPhanThuoc.xinSua.lyDoRequired') : undefined;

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
      icon={<FilePen size={18} />}
      iconClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
      title={t('phieuKhoPhanThuoc.xinSua.title', { soPhieu })}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending} className="border border-border">
            {BTN_CANCEL()}
          </Button>
          <Button type="submit" className="bg-primary text-white hover:bg-primary/90" disabled={isPending}>
            {t('phieuKhoPhanThuoc.xinSua.gui')}
          </Button>
        </>
      }
    >
      <div className="flex gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
        <Info size={16} className="mt-0.5 shrink-0" />
        <p>{t('phieuKhoPhanThuoc.xinSua.hint')}</p>
      </div>

      <Textarea
        label={t('phieuKhoPhanThuoc.xinSua.lyDoLabel')}
        placeholder={t('phieuKhoPhanThuoc.xinSua.lyDoPlaceholder')}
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

export default XinSuaPhieuDialog;
