import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookText } from 'lucide-react';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import Combobox from '../../../../components/ui/Combobox';
import { DIALOG_SIZE } from '../../../../lib/dialog-sizes';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useDanhMucKeToanRef } from '../../danh-muc-ke-toan/hooks/use-danh-muc-ke-toan';
import { useGanDmKeToanHangLoat } from '../hooks/use-hang-hoa';

/** Gán DM kế toán hàng loạt cho các hàng đang chọn; để trống = bỏ gán. */
const GanDmKeToanDialog: React.FC<{ ids: string[]; onClose: () => void; onDone: () => void }> = ({
  ids,
  onClose,
  onDone,
}) => {
  const { t } = useTranslation();
  const { data: dsDmKt = [] } = useDanhMucKeToanRef();
  const [idDmKt, setIdDmKt] = useState<string>('');
  const mutation = useGanDmKeToanHangLoat();

  const options = useMemo(
    () =>
      dsDmKt
        .filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .map((d) => ({ value: d.id, label: d.ten, subLabel: d.ma_dm ?? undefined })),
    [dsDmKt]
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(
      { ids, idDmKt: idDmKt || null },
      {
        onSuccess: () => {
          onDone();
          onClose();
        },
      }
    );
  };

  return (
    <GenericDrawer
      title={t('hangHoa.ganDmKeToan.title')}
      subtitle={t('hangHoa.ganDmKeToan.subtitle', { count: ids.length })}
      icon={<BookText className="text-primary" size={22} />}
      onClose={onClose}
      variant="modal"
      maxWidthClass={DIALOG_SIZE.MEDIUM}
      footer={
        <FormDrawerFooter
          formId="gan-dm-ke-toan-form"
          onCancel={onClose}
          isEdit
          isLoading={mutation.isPending}
          saveLabel={t('hangHoa.ganDmKeToan.apply')}
          cancelLabel={t('common.cancel')}
        />
      }
    >
      <form id="gan-dm-ke-toan-form" className="space-y-3 pb-2 min-h-[220px]" onSubmit={submit}>
        <Combobox
          label={t('hangHoa.form.dmKeToan')}
          options={options}
          value={idDmKt}
          onChange={(v) => setIdDmKt(v ?? '')}
          placeholder={t('hangHoa.ganDmKeToan.placeholder')}
          icon={<BookText size={12} />}
          searchable
          clearable
          dropdownInPortal
        />
        <p className="text-xs text-muted-foreground">{t('hangHoa.ganDmKeToan.hint')}</p>
      </form>
    </GenericDrawer>
  );
};

export default GanDmKeToanDialog;
