/**
 * Dialog chọn phạm vi (kho, danh mục, hàng hóa) trước khi tạo danh sách kiểm kê kho.
 */
import React, { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { List } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import MultiSelect from '../../../../components/ui/MultiSelect';
import Modal from '../../../../components/shared/Modal';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { getAllDanhMucHangHoa } from '../../danh-muc-hang-hoa/services/danh-muc-hang-hoa-service';
import { useQuery } from '@tanstack/react-query';
import { useHangHoaRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { useKhoList } from '../../danh-sach-kho/hooks/use-kho';
import type { TaoDanhSachKiemKeKhoFilters } from '../services/kiem-ke-kho-service';

interface Props {
  open: boolean;
  onClose: () => void;
  /** (id_dot_kiem_ke_kho, filters) — luôn truyền id đợt khi xác nhận để tránh state cũ. */
  onConfirm: (id_dot_kiem_ke_kho: string, filters: TaoDanhSachKiemKeKhoFilters | undefined) => void;
  isLoading?: boolean;
  /** Id đợt kiểm kê đang mở (bắt buộc khi tạo danh sách). */
  dotId: string | null;
  /** Kho thuộc đợt (để chọn phạm vi). Để trống = tất cả kho. */
  idKhoOfDot?: string[];
}

const TaoDanhSachKiemKeDialog: React.FC<Props> = ({
  open,
  onClose,
  onConfirm,
  isLoading = false,
  dotId,
  idKhoOfDot = [],
}) => {
  const { t } = useTranslation();
  const [id_kho, setIdKho] = useState<string[]>([]);
  const [id_danh_muc, setIdDanhMuc] = useState<string[]>([]);
  const [id_hang_hoa, setIdHangHoa] = useState<string[]>([]);

  const { data: khoList = [] } = useKhoList();
  const { data: hangHoaList = [] } = useHangHoaRefQuery();
  const { data: danhMucList = [] } = useQuery({
    queryKey: ['danhMucHangHoa'],
    queryFn: getAllDanhMucHangHoa,
    enabled: open,
  });

  const khoOptions = useMemo(() => {
    const ids = idKhoOfDot.length > 0 ? idKhoOfDot : khoList.map((k) => k.id);
    return khoList
      .filter((k) => ids.includes(k.id) && k.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
      .map((k) => ({ label: k.ten_kho, value: k.id, subLabel: k.ma_kho }));
  }, [khoList, idKhoOfDot]);

  const hangHoaOptions = hangHoaList
    .filter((h) => h.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
    .map((h) => ({ label: h.ten_hang ?? h.ten_hang_hoa, value: h.id, subLabel: h.ma_hang ?? h.ma_hang_hoa }));
  const danhMucOptions = danhMucList
    .filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
    .map((d) => ({ label: d.ten_danh_muc, value: d.id, subLabel: d.ma_danh_muc }));

  const handleConfirm = useCallback(() => {
    if (!dotId) return;
    const hasAny = id_kho.length > 0 || id_danh_muc.length > 0 || id_hang_hoa.length > 0;
    const filters: TaoDanhSachKiemKeKhoFilters | undefined = hasAny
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
      title={t('kiemKeKho.taoDanhSachDialog.title')}
      subtitle={t('kiemKeKho.taoDanhSachDialog.hint')}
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
            {t('kiemKeKho.taoDanhSachDialog.confirm')}
          </Button>
        </>
      }
    >
      {khoOptions.length > 0 && (
        <MultiSelect
          label={t('kiemKeKho.taoDanhSachDialog.kho')}
          options={khoOptions}
          value={id_kho}
          onChange={setIdKho}
          placeholder={t('kiemKeKho.taoDanhSachDialog.khoPlaceholder')}
        />
      )}
      <MultiSelect
        label={t('kiemKeKho.taoDanhSachDialog.danhMuc')}
        options={danhMucOptions}
        value={id_danh_muc}
        onChange={setIdDanhMuc}
        placeholder={t('kiemKeKho.taoDanhSachDialog.danhMucPlaceholder')}
      />
      <MultiSelect
        label={t('kiemKeKho.taoDanhSachDialog.hangHoa')}
        options={hangHoaOptions}
        value={id_hang_hoa}
        onChange={setIdHangHoa}
        placeholder={t('kiemKeKho.taoDanhSachDialog.hangHoaPlaceholder')}
      />
    </Modal>
  );
};

export default TaoDanhSachKiemKeDialog;
