/**
 * Dialog chọn phạm vi (kho, danh mục, hàng hóa) trước khi tạo danh sách kiểm kê kho.
 */
import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { List } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import MultiSelect from '../../../../components/ui/MultiSelect';
import Modal from '../../../../components/shared/Modal';
import ErrorState from '../../../../components/shared/ErrorState';
import { formatDbError } from '../../../../lib/db-errors';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useQuery } from '@tanstack/react-query';
import { getAllFarmDanhMuc } from '../../hang-hoa-phan-thuoc/services/farm-danh-muc-service';
import { getFarmHangHoaRef } from '../../hang-hoa-phan-thuoc/services/farm-hang-hoa-service';
import { useKhoList } from '../../../kho-van/danh-sach-kho/hooks/use-kho';
import type { TaoDanhSachKiemKePTFilters } from '../core/types';
import { useKhoBienThe } from '../../kho-bien-the/KhoBienTheProvider';
import { locHangHoaChoChon } from '../../hang-hoa-phan-thuoc/core/trang-thai';

interface Props {
  open: boolean;
  onClose: () => void;
  /** (id_dot, filters) — luôn truyền id đợt khi xác nhận để tránh state cũ. */
  onConfirm: (id_dot: string, filters: TaoDanhSachKiemKePTFilters | undefined) => void;
  isLoading?: boolean;
  /** Id đợt kiểm kê đang mở (bắt buộc khi tạo danh sách). */
  dotId: string | null;
  /** Kho thuộc đợt (để chọn phạm vi). Để trống = tất cả kho. */
  idKhoOfDot?: string[];
}

const TaoDanhSachKiemKePTDialog: React.FC<Props> = ({
  open,
  onClose,
  onConfirm,
  isLoading = false,
  dotId,
  idKhoOfDot = [],
}) => {
  const bt = useKhoBienThe();
  const { t } = useTranslation();
  const [id_kho, setIdKho] = useState<string[]>([]);
  const [id_danh_muc, setIdDanhMuc] = useState<string[]>([]);
  const [id_hang_hoa, setIdHangHoa] = useState<string[]>([]);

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
  const {
    data: danhMucList = [],
    isError: danhMucError,
    error: danhMucErr,
    refetch: refetchDanhMuc,
  } = useQuery({
    queryKey: ['farmDanhMucHangHoa', bt.key],
    queryFn: () => getAllFarmDanhMuc(bt),
    enabled: open,
  });

  const khoOptions = useMemo(() => {
    const ids = idKhoOfDot.length > 0 ? idKhoOfDot : khoList.map((k) => k.id);
    return khoList
      .filter((k) => ids.includes(k.id) && k.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
      .map((k) => ({ label: k.ten_kho, value: k.id, subLabel: k.ma_kho }));
  }, [khoList, idKhoOfDot]);

  // Chỉ hàng đang hoạt động; hàng ngừng còn tồn vẫn được service đưa vào khi để trống ô này.
  const hangHoaOptions = locHangHoaChoChon(hangHoaList).map((h) => ({
    label: h.ten_hang_hoa,
    value: h.id,
    subLabel: h.ma_hang_hoa,
  }));
  const danhMucOptions = danhMucList.map((d) => ({ label: d.ten_danh_muc, value: d.id }));

  // Hai danh sách chính của hộp thoại (hàng hoá + danh mục): lỗi ở bên nào thì báo bên đó, thử lại bên lỗi
  const loiTai = hangHoaError || danhMucError;
  const loiTaiErr = hangHoaError ? hangHoaErr : danhMucErr;
  const thuLaiTai = () => {
    if (hangHoaError) void refetchHangHoa();
    if (danhMucError) void refetchDanhMuc();
  };

  const handleConfirm = useCallback(() => {
    if (!dotId) return;
    const hasAny = id_kho.length > 0 || id_danh_muc.length > 0 || id_hang_hoa.length > 0;
    const filters: TaoDanhSachKiemKePTFilters | undefined = hasAny
      ? {
          ...(id_kho.length > 0 && { id_kho }),
          ...(id_danh_muc.length > 0 && { id_danh_muc }),
          ...(id_hang_hoa.length > 0 && { id_hang_hoa }),
        }
      : undefined;
    onConfirm(dotId, filters);
  }, [dotId, id_kho, id_danh_muc, id_hang_hoa, onConfirm]);

  const handleClose = useCallback(() => {
    if (isLoading) return;
    setIdKho([]);
    setIdDanhMuc([]);
    setIdHangHoa([]);
    onClose();
  }, [isLoading, onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      closeDisabled={isLoading}
      size="XLARGE"
      icon={<List size={18} />}
      title={t('kiemKeKhoPT.taoDanhSachDialog.title')}
      subtitle={t('kiemKeKhoPT.taoDanhSachDialog.hint')}
      bodyClassName="p-4 sm:p-5 space-y-5 min-h-[320px]"
      footer={
        <>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!dotId}
            isLoading={isLoading}
            className="bg-primary text-white"
          >
            {t('kiemKeKhoPT.taoDanhSachDialog.confirm')}
          </Button>
        </>
      }
    >
      {khoOptions.length > 0 && (
        <MultiSelect
          label={t('kiemKeKhoPT.taoDanhSachDialog.kho')}
          options={khoOptions}
          value={id_kho}
          onChange={setIdKho}
          placeholder={t('kiemKeKhoPT.taoDanhSachDialog.khoPlaceholder')}
        />
      )}
      {loiTai ? (
        <ErrorState message={formatDbError(loiTaiErr)} onRetry={thuLaiTai} />
      ) : (
        <>
          <MultiSelect
            label={t('kiemKeKhoPT.taoDanhSachDialog.danhMuc')}
            options={danhMucOptions}
            value={id_danh_muc}
            onChange={setIdDanhMuc}
            placeholder={t('kiemKeKhoPT.taoDanhSachDialog.danhMucPlaceholder')}
          />
          <MultiSelect
            label={t('kiemKeKhoPT.taoDanhSachDialog.hangHoa')}
            options={hangHoaOptions}
            value={id_hang_hoa}
            onChange={setIdHangHoa}
            placeholder={t('kiemKeKhoPT.taoDanhSachDialog.hangHoaPlaceholder')}
          />
        </>
      )}
    </Modal>
  );
};

export default TaoDanhSachKiemKePTDialog;
