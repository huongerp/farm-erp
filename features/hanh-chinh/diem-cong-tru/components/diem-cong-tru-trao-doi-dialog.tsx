import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';

interface Props {
  open: boolean;
  initialValue: string;
  isSaving: boolean;
  onClose: () => void;
  onSave: (noiDung: string) => void;
}

/** Dialog nhỏ nhập nội dung "Quản lý trao đổi" (chỉ quản trị module / cấp bậc 1). */
const DiemCongTruTraoDoiDialog: React.FC<Props> = ({ open, initialValue, isSaving, onClose, onSave }) => {
  const { t } = useTranslation();
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
    // Chỉ nạp lại giá trị ban đầu mỗi lần mở.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={isSaving}
      size="MEDIUM"
      title={t('diemCongTru.detail.traoDoiTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving} className="h-9 rounded-md">
            {t('common.cancel')}
          </Button>
          <Button onClick={() => onSave(value)} isLoading={isSaving} className="h-9 rounded-md">
            {t('common.save')}
          </Button>
        </>
      }
    >
      <Textarea
        rows={5}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t('diemCongTru.detail.traoDoiPlaceholder')}
        disabled={isSaving}
      />
    </Modal>
  );
};

export default DiemCongTruTraoDoiDialog;
