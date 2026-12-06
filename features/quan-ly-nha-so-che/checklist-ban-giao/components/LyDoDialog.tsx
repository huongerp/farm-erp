import React, { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import GenericDrawer from '../../../../components/shared/GenericDrawer';

interface Props {
  open: boolean;
  title: string;
  placeholder: string;
  /** Bắt buộc nhập lý do (Trả lại / Mở lại); Huỷ có thể bỏ trống. */
  batBuoc: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (lyDo: string) => void;
}

/** Dialog nhập lý do (trả lại / huỷ / mở lại phiếu) — portal ra body vì mở chồng trên drawer. */
const LyDoDialog: React.FC<Props> = ({ open, title, placeholder, batBuoc, isSaving, onClose, onSave }) => {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [err, setErr] = useState<string | null>(null);
  // Mở lại dialog → xoá nội dung cũ. Điều chỉnh ngay khi render (so với lần trước) thay vì setState trong effect.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setValue('');
      setErr(null);
    }
  }

  const requestClose = useCallback(() => {
    if (!isSaving) onClose();
  }, [isSaving, onClose]);

  const submit = () => {
    if (batBuoc && !value.trim()) {
      setErr(t('checklistBanGiao.lyDo.required'));
      return;
    }
    onSave(value.trim());
  };

  if (!open) return null;

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={title}
      maxWidthClass="max-w-md"
      onClose={requestClose}
      footer={
        <>
          <Button variant="outline" onClick={requestClose} disabled={isSaving} className="w-full sm:flex-1 h-10 sm:h-9 rounded-md">
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} isLoading={isSaving} className="w-full sm:flex-1 h-10 sm:h-9 rounded-md">
            {t('common.confirm')}
          </Button>
        </>
      }
    >
      <Textarea
        rows={4}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setErr(null);
        }}
        placeholder={placeholder}
        disabled={isSaving}
        error={err ?? undefined}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- ô nhập duy nhất của dialog vừa mở, focus ngay để gõ
        autoFocus
      />
    </GenericDrawer>,
    document.body
  );
};

export default LyDoDialog;
