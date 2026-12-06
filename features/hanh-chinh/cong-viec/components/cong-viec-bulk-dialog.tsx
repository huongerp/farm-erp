import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, User } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL } from '../../../../lib/button-labels';
import { useEmployeesRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { getTrangThaiOptions } from '../core/constants';
import { buildEmployeeOptions } from '../utils/employee-options';
import type { CongViecTrangThai } from '../core/types';

export type CongViecBulkMode = 'trang_thai' | 'trach_nhiem';

interface Props {
  mode: CongViecBulkMode;
  count: number;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (value: CongViecTrangThai | number) => void;
}

/**
 * Popup chọn một giá trị áp cho mọi công việc đã chọn: trạng thái mới hoặc người phụ trách mới.
 * Chỉ mount khi đang mở nên state tự sạch mỗi lần mở lại.
 */
const CongViecBulkDialog: React.FC<Props> = ({ mode, count, isPending, onClose, onConfirm }) => {
  const { t } = useTranslation();
  const { data: employees = [] } = useEmployeesRefQuery();
  const [value, setValue] = useState<string | null>(null);

  const isTrangThai = mode === 'trang_thai';
  const options = useMemo(
    () =>
      isTrangThai
        ? getTrangThaiOptions(t)
        : buildEmployeeOptions(employees).map((o) => ({ label: o.label, value: String(o.value) })),
    [isTrangThai, t, employees]
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isPending || !value) return;
    onConfirm(isTrangThai ? (value as CongViecTrangThai) : Number(value));
  };

  return (
    <Modal
      onClose={onClose}
      closeDisabled={isPending}
      size="COMPACT"
      title={t(isTrangThai ? 'congViec.bulk.trangThaiTitle' : 'congViec.bulk.giaoLaiTitle', { count })}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending} className="border border-border">
            {BTN_CANCEL()}
          </Button>
          <Button type="submit" className="bg-primary text-white" disabled={isPending || !value}>
            {t('congViec.bulk.apDung')}
          </Button>
        </>
      }
    >
      <Combobox
        label={t(isTrangThai ? 'congViec.form.trangThai' : 'congViec.form.trachNhiem')}
        icon={isTrangThai ? <Tag size={16} /> : <User size={16} />}
        options={options}
        value={value}
        onChange={(v: string | null) => setValue(v ? String(v) : null)}
        searchable={!isTrangThai}
        required
        disabled={isPending}
      />
      {!isTrangThai && <p className="text-xs text-muted-foreground">{t('congViec.bulk.giaoLaiHint')}</p>}
    </Modal>
  );
};

export default CongViecBulkDialog;
