import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Package } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Modal from '../../../../components/shared/Modal';
import { BTN_CANCEL } from '../../../../lib/button-labels';
import { useFarmTienDoMuaHangList } from '../../thiet-lap-de-xuat-mua-hang/hooks/use-farm-tien-do-mua-hang';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import TienDoMhBadge from './TienDoMhBadge';

export interface ChuyenTienDoResult {
  id_tien_do_mh: string;
  ten_tien_do_mh: string;
  ghi_chu: string;
  /** Ngày cần mới của phiếu; null = giữ nguyên ngày cần hiện tại. */
  ngay_can: string | null;
}

interface Props {
  open: boolean;
  selectedCount: number;
  /** Ngày cần hiện tại của các dòng đã chọn (chỉ khi mọi dòng cùng một ngày). */
  defaultNgayCan?: string | null;
  /**
   * Tiến độ hiện tại của các dòng đã chọn: cùng một tiến độ → `{ id, ten }` (ten rỗng = chưa có),
   * khác nhau → `null`. Dùng để hiện cho người dùng và chọn sẵn trong ô Tiến độ MH.
   */
  tienDoHienTai?: { id: string | null; ten: string | null } | null;
  onClose: () => void;
  onConfirm: (result: ChuyenTienDoResult) => void;
}

const ChuyenTienDoModal: React.FC<Props> = ({ open, selectedCount, defaultNgayCan, tienDoHienTai, onClose, onConfirm }) => {
  const { t } = useTranslation();
  const { data: tienDoMuaHangList = [], isPending: dangTaiTienDo } = useFarmTienDoMuaHangList();
  const [idTienDo, setIdTienDo] = useState<string | null>(null);
  const [ghiChu, setGhiChu] = useState('');
  const [ngayCan, setNgayCan] = useState('');

  const options = useMemo(
    () =>
      tienDoMuaHangList
        .filter((x) => x.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .sort((a, b) => a.thu_tu - b.thu_tu)
        .map((x) => ({ value: x.id, label: x.ten })),
    [tienDoMuaHangList]
  );

  // Chọn sẵn tiến độ hiện tại nếu mọi dòng cùng một tiến độ còn hoạt động, không thì tiến độ đầu tiên.
  const idTienDoHienTai = tienDoHienTai?.id != null ? String(tienDoHienTai.id) : null;
  const tienDoMacDinh =
    (idTienDoHienTai && options.find((o) => String(o.value) === idTienDoHienTai)?.value) || (options[0]?.value ?? null);

  // Mở modal (hoặc danh sách tiến độ / ngày cần đổi khi đang mở) → đặt lại form, điều chỉnh
  // state ngay lúc render. So danh sách theo nội dung (chuỗi id) vì list mặc định `[]` tạo mảng
  // mới mỗi render khi đang tải — so tham chiếu sẽ thành vòng lặp render.
  const optionsKey = options.map((o) => o.value).join('|');
  const [prevResetDeps, setPrevResetDeps] = useState<{
    open: boolean;
    optionsKey: string;
    defaultNgayCan: string | null | undefined;
    tienDoMacDinh: string | null;
  } | null>(null);
  if (
    !prevResetDeps ||
    prevResetDeps.open !== open ||
    prevResetDeps.optionsKey !== optionsKey ||
    prevResetDeps.defaultNgayCan !== defaultNgayCan ||
    prevResetDeps.tienDoMacDinh !== tienDoMacDinh
  ) {
    setPrevResetDeps({ open, optionsKey, defaultNgayCan, tienDoMacDinh });
    if (open) {
      setIdTienDo(tienDoMacDinh);
      setGhiChu('');
      setNgayCan(defaultNgayCan ?? '');
    }
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const item = tienDoMuaHangList.find((x) => x.id === idTienDo);
    if (!item) return;
    const ngayCanTrimmed = ngayCan.trim();
    onConfirm({
      id_tien_do_mh: item.id,
      ten_tien_do_mh: item.ten,
      ghi_chu: ghiChu.trim(),
      ngay_can: ngayCanTrimmed && ngayCanTrimmed !== (defaultNgayCan ?? '') ? ngayCanTrimmed : null,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="COMPACT"
      icon={<Package size={18} />}
      title={t('deXuatMuaHang.chiTietTab.chuyenTienDoTitle')}
      subtitle={t('deXuatMuaHang.chiTietTab.chuyenTienDoSubtitle', { count: selectedCount })}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} className="border border-border">
            {BTN_CANCEL()}
          </Button>
          <Button type="submit" className="bg-primary text-white" disabled={!idTienDo}>
            {t('deXuatMuaHang.chiTietTab.chuyenTienDoConfirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t('deXuatMuaHang.chiTietTab.tienDoHienTai')}</span>
        {tienDoHienTai === null ? (
          <span className="text-foreground">{t('deXuatMuaHang.chiTietTab.tienDoHienTaiKhacNhau')}</span>
        ) : tienDoHienTai?.ten ? (
          <TienDoMhBadge ten={tienDoHienTai.ten} id={tienDoHienTai.id} />
        ) : (
          <span className="text-muted-foreground">{t('deXuatMuaHang.chiTietTab.tienDoHienTaiTrong')}</span>
        )}
      </div>
      <div>
        <Combobox
          label={t('deXuatMuaHang.form.tienDoMh')}
          options={options}
          value={idTienDo}
          onChange={(v) => setIdTienDo(v ?? null)}
          placeholder={t('deXuatMuaHang.form.tienDoMhPlaceholder')}
          searchable
          required
        />
        {!dangTaiTienDo && options.length === 0 && (
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
            {t('deXuatMuaHang.chiTietTab.chuaThietLapTienDo')}
          </p>
        )}
      </div>
      <div>
        <Input
          label={t('deXuatMuaHang.form.requiredDate')}
          type="date"
          icon={<Calendar size={12} />}
          value={ngayCan}
          onChange={(e) => setNgayCan(e.target.value)}
        />
        <p className="text-xs text-muted-foreground mt-1">
          {t('deXuatMuaHang.chiTietTab.ngayCanHint')}
        </p>
      </div>
      <Textarea
        label={t('deXuatMuaHang.chiTietTab.traoDoiLabel')}
        placeholder={t('deXuatMuaHang.chiTietTab.traoDoiPlaceholder')}
        value={ghiChu}
        onChange={(e) => setGhiChu(e.target.value)}
        rows={3}
      />
    </Modal>
  );
};

export default ChuyenTienDoModal;
