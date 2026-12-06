import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Modal from '../../../../components/shared/Modal';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useKhoList } from '../../../kho-van/danh-sach-kho/hooks/use-kho';
import { useQuery } from '@tanstack/react-query';
import { getFarmHangHoaRef } from '../../hang-hoa-phan-thuoc/services/farm-hang-hoa-service';
import Select from '../../../../components/ui/Select';
import ErrorState from '../../../../components/shared/ErrorState';
import { formatDbError } from '../../../../lib/db-errors';
import type { ChiTietKiemKePT } from '../core/types';
import { useKhoBienThe } from '../../kho-bien-the/KhoBienTheProvider';

const ALL_KHO_VALUE = '__ALL__';

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: (id_kho_list: string[], id_hang_hoa: string) => void;
  isLoading?: boolean;
  idKhoOfDot: string[];
  chiTiet: ChiTietKiemKePT[];
}

const ThemDongKiemKePTDialog: React.FC<Props> = ({
  open,
  onClose,
  onConfirm,
  isLoading = false,
  idKhoOfDot,
  chiTiet,
}) => {
  const bt = useKhoBienThe();
  const { t } = useTranslation();
  const [id_hang_hoa, setIdHangHoa] = useState('');
  const [id_kho, setIdKho] = useState('');

  const { data: khoList = [] } = useKhoList();
  const {
    data: hangHoaList = [],
    isError: hangHoaError,
    error: hangHoaErr,
    refetch: refetchHangHoa,
  } = useQuery({
    queryKey: ['farmHangHoaRef', bt.key],
    queryFn: () => getFarmHangHoaRef(bt),
    enabled: open,
  });

  const existingKeys = useMemo(
    () => new Set(chiTiet.map((c) => `${c.id_kho}|${c.id_hang_hoa}`)),
    [chiTiet]
  );

  const khoOptions = useMemo(() => {
    return khoList
      .filter((k) => idKhoOfDot.includes(k.id) && k.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
      .map((k) => ({ value: k.id, label: `${k.ten_kho} (${k.ma_kho})` }));
  }, [khoList, idKhoOfDot]);

  const isSingleKho = khoOptions.length === 1;

  // Mở dialog (hoặc danh sách kho đổi khi đang mở) → đặt lại lựa chọn, điều chỉnh state ngay lúc render.
  // So theo nội dung (chuỗi id kho) thay vì tham chiếu mảng: khoList mặc định `[]` tạo mảng mới
  // mỗi render khi đang tải, so tham chiếu sẽ thành vòng lặp render.
  const khoOptionsKey = khoOptions.map((k) => k.value).join('|');
  const [prevResetDeps, setPrevResetDeps] = useState<{
    open: boolean;
    isSingleKho: boolean;
    khoOptionsKey: string;
  } | null>(null);
  if (
    !prevResetDeps ||
    prevResetDeps.open !== open ||
    prevResetDeps.isSingleKho !== isSingleKho ||
    prevResetDeps.khoOptionsKey !== khoOptionsKey
  ) {
    setPrevResetDeps({ open, isSingleKho, khoOptionsKey });
    if (open) {
      setIdHangHoa('');
      if (isSingleKho) {
        setIdKho(khoOptions[0].value);
      } else {
        setIdKho(ALL_KHO_VALUE);
      }
    }
  }

  const resolvedKhoIds = useMemo(() => {
    if (id_kho === ALL_KHO_VALUE) return khoOptions.map((k) => k.value);
    if (id_kho) return [id_kho];
    return [];
  }, [id_kho, khoOptions]);

  // fp_farm_danh_sach_hang_hoa không còn cột trang_thai → không lọc theo trạng thái.
  const hangHoaOptions = useMemo(
    () =>
      hangHoaList
        .filter((h) => resolvedKhoIds.some((kId) => !existingKeys.has(`${kId}|${h.id}`)))
        .map((h) => ({
          value: h.id,
          label: `${h.ten_hang_hoa} (${h.ma_hang_hoa})`,
        })),
    [hangHoaList, resolvedKhoIds, existingKeys]
  );

  const targetKhoIds = useMemo(() => {
    if (!id_hang_hoa) return [];
    return resolvedKhoIds.filter(
      (kId) => !existingKeys.has(`${kId}|${id_hang_hoa}`)
    );
  }, [id_hang_hoa, resolvedKhoIds, existingKeys]);

  const canSubmit = id_hang_hoa && targetKhoIds.length > 0;

  const handleConfirm = useCallback(() => {
    if (!canSubmit) return;
    onConfirm(targetKhoIds, id_hang_hoa);
  }, [canSubmit, targetKhoIds, id_hang_hoa, onConfirm]);

  const handleClose = useCallback(() => {
    if (isLoading) return;
    onClose();
  }, [isLoading, onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      closeDisabled={isLoading}
      size="COMPACT"
      icon={<Plus size={18} />}
      title={t('kiemKeKhoPT.detail.addLine')}
      footer={
        <>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!canSubmit || isLoading}
            isLoading={isLoading}
            className="bg-primary text-white"
          >
            {t('kiemKeKhoPT.table.themDong')}
            {targetKhoIds.length > 1 && ` (${targetKhoIds.length})`}
          </Button>
        </>
      }
    >
      {hangHoaError ? (
        // Tải danh sách hàng hoá lỗi → báo lỗi kèm thử lại thay vì dropdown rỗng
        <ErrorState
          message={formatDbError(hangHoaErr)}
          onRetry={() => void refetchHangHoa()}
        />
      ) : (
        <Select
          label={t('kiemKeKhoPT.store.hangHoaCol')}
          value={id_hang_hoa}
          onChange={(e) => setIdHangHoa(e.target.value)}
          options={[
            { value: '', label: t('kiemKeKhoPT.themDong.hangHoaPlaceholder') },
            ...hangHoaOptions,
          ]}
        />
      )}
      {!isSingleKho && (
        <Select
          label={t('kiemKeKhoPT.store.khoCol')}
          value={id_kho}
          onChange={(e) => {
            setIdKho(e.target.value);
            setIdHangHoa('');
          }}
          options={[
            { value: ALL_KHO_VALUE, label: t('kiemKeKhoPT.themDong.tatCaKho') },
            ...khoOptions,
          ]}
        />
      )}
      {canSubmit && targetKhoIds.length > 1 && (
        <p className="text-xs text-muted-foreground">
          {t('kiemKeKhoPT.themDong.multiKhoHint', { count: targetKhoIds.length })}
        </p>
      )}
    </Modal>
  );
};

export default ThemDongKiemKePTDialog;
