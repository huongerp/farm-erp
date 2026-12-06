import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL, BTN_SAVE } from '../../../../lib/button-labels';
import type { DeXuatMuaHangChiTietRow } from '../core/types';
import { useFarmTienDoMuaHangList } from '../../thiet-lap-de-xuat-mua-hang/hooks/use-farm-tien-do-mua-hang';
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
  initialData: DeXuatMuaHangChiTietRow | null;
  onClose: () => void;
  onSave: (payload: ChiTietRowEditPayload) => void;
}

const ChiTietRowEditModal: React.FC<Props> = ({ open, initialData, onClose, onSave }) => {
  const { t } = useTranslation();
  const { data: tienDoMuaHangList = [] } = useFarmTienDoMuaHangList();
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

  // Mở modal / đổi dòng → nạp lại giá trị của dòng, điều chỉnh state ngay lúc render.
  const [prevOpenData, setPrevOpenData] = useState<{ open: boolean; initialData: typeof initialData } | null>(null);
  if (!prevOpenData || prevOpenData.open !== open || prevOpenData.initialData !== initialData) {
    setPrevOpenData({ open, initialData });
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
      title={t('deXuatMuaHang.chiTietTab.editLineTitle')}
      subtitle={
        initialData ? (
          <>
            {initialData.so_phieu ?? '—'} · {initialData.ma_hang ?? initialData.ten_hang ?? '—'}
          </>
        ) : undefined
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
        label={t('deXuatMuaHang.form.quantity')}
        type="number"
        step="any"
        min={0.0001}
        value={soLuong}
        onChange={(e) => setSoLuong(e.target.value)}
        required
      />
      <Textarea
        label={t('deXuatMuaHang.form.specs')}
        placeholder={t('deXuatMuaHang.form.specsPlaceholder')}
        value={thongSo}
        onChange={(e) => setThongSo(e.target.value)}
        rows={2}
      />
      <Textarea
        label={t('deXuatMuaHang.form.note')}
        placeholder={t('deXuatMuaHang.form.notePlaceholder')}
        value={ghiChu}
        onChange={(e) => setGhiChu(e.target.value)}
        rows={2}
      />
      <Combobox
        label={t('deXuatMuaHang.form.tienDoMh')}
        options={tienDoOptions}
        value={idTienDoMh}
        onChange={(v) => {
          const item = tienDoMuaHangList.find((t) => t.id === v);
          setIdTienDoMh(v ?? null);
          setTenTienDoMh(item?.ten ?? null);
        }}
        placeholder={t('deXuatMuaHang.form.tienDoMhPlaceholder')}
        searchable
      />
    </Modal>
  );
};

export default ChiTietRowEditModal;
