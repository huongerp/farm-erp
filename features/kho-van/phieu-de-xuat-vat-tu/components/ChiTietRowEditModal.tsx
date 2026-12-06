import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL, BTN_SAVE } from '../../../../lib/button-labels';
import type { PhieuDeXuatVatTuChiTietRow } from '../core/types';
import { useTienDoMuaHangList } from '../../../mua-hang/thiet-lap-de-xuat-vat-tu/hooks/use-tien-do-mua-hang';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';

export interface ChiTietRowEditPayload {
  so_luong: number;
  thong_so: string;
  ghi_chu: string;
  id_tien_do_mh: string | null;
  ten_tien_do_mh: string | null;
}

interface Props {
  open: boolean;
  initialData: PhieuDeXuatVatTuChiTietRow | null;
  onClose: () => void;
  onSave: (payload: ChiTietRowEditPayload) => void;
}

const ChiTietRowEditModal: React.FC<Props> = ({ open, initialData, onClose, onSave }) => {
  const { t } = useTranslation();
  const { data: tienDoMuaHangList = [] } = useTienDoMuaHangList();
  const [soLuong, setSoLuong] = useState('');
  const [thongSo, setThongSo] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [idTienDoMh, setIdTienDoMh] = useState<string | null>(null);
  const [tenTienDoMh, setTenTienDoMh] = useState<string | null>(null);

  const tienDoOptions = useMemo(
    () =>
      tienDoMuaHangList
        .filter((t) => t.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .sort((a, b) => a.thu_tu - b.thu_tu)
        .map((t) => ({ value: t.id, label: t.ten })),
    [tienDoMuaHangList]
  );

  // Mở modal / đổi dòng → nạp lại giá trị; chỉnh state ngay khi render thay vì effect.
  // Khởi tạo prev = đóng để lần render đầu (đã mở sẵn) cũng nạp giá trị như trước.
  const [prevSync, setPrevSync] = useState<{ open: boolean; initialData: PhieuDeXuatVatTuChiTietRow | null }>({
    open: false,
    initialData: null,
  });
  if (prevSync.open !== open || prevSync.initialData !== initialData) {
    setPrevSync({ open, initialData });
    if (open && initialData) {
      setSoLuong(String(initialData.so_luong ?? ''));
      setThongSo(initialData.thong_so ?? '');
      setGhiChu(initialData.ghi_chu ?? '');
      setIdTienDoMh(initialData.id_tien_do_mh ?? null);
      setTenTienDoMh(initialData.ten_tien_do_mh ?? null);
    }
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const num = Number(soLuong);
    if (Number.isNaN(num) || num <= 0) {
      return;
    }
    onSave({
      so_luong: num,
      thong_so: thongSo.trim(),
      ghi_chu: ghiChu.trim(),
      id_tien_do_mh: idTienDoMh,
      ten_tien_do_mh: tenTienDoMh,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="COMPACT"
      title={t('phieuDeXuatVatTu.chiTietTab.editLineTitle')}
      subtitle={
        initialData
          ? `${initialData.so_phieu ?? '—'} · ${initialData.ma_hang ?? initialData.ten_hang ?? '—'}`
          : undefined
      }
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} className="border border-border">
            {BTN_CANCEL()}
          </Button>
          <Button type="submit" className="bg-primary text-white">
            {BTN_SAVE()}
          </Button>
        </>
      }
    >
      <Input
        label={t('phieuDeXuatVatTu.form.quantity')}
        type="number"
        step="any"
        min={0.0001}
        value={soLuong}
        onChange={(e) => setSoLuong(e.target.value)}
        required
      />
      <Textarea
        label={t('phieuDeXuatVatTu.form.specs')}
        placeholder={t('phieuDeXuatVatTu.form.specsPlaceholder')}
        value={thongSo}
        onChange={(e) => setThongSo(e.target.value)}
        rows={2}
      />
      <Textarea
        label={t('phieuDeXuatVatTu.form.note')}
        placeholder={t('phieuDeXuatVatTu.form.notePlaceholder')}
        value={ghiChu}
        onChange={(e) => setGhiChu(e.target.value)}
        rows={2}
      />
      <Combobox
        label={t('phieuDeXuatVatTu.form.tienDoMh')}
        options={tienDoOptions}
        value={idTienDoMh}
        onChange={(v) => {
          const item = tienDoMuaHangList.find((t) => t.id === v);
          setIdTienDoMh(v ?? null);
          setTenTienDoMh(item?.ten ?? null);
        }}
        placeholder={t('phieuDeXuatVatTu.form.tienDoMhPlaceholder')}
        searchable
      />
    </Modal>
  );
};

export default ChiTietRowEditModal;
