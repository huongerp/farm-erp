/**
 * Lúc lưu đơn: các hàng hoá có DM kế toán trên đơn khác mặc định đang lưu ở hàng (hoặc hàng chưa gắn)
 * → hỏi có ghi làm mặc định cho hàng hoá không, để lần sau lên đơn khỏi chọn lại.
 * Cả «Lưu làm mặc định» và «Bỏ qua» đều lưu đơn; «Quay lại» (Esc / bấm nền) trở về form.
 * Dùng Modal dùng chung (portal ra body vì mở chồng trên drawer form).
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Modal from '../../../../components/shared/Modal';
import type { HangCanGhiDmKt } from '../../../kho-van/danh-muc-ke-toan/core/mac-dinh';

interface Props {
  ds: HangCanGhiDmKt[] | null;
  tenHang: (idHangHoa: string) => string;
  tenDm: (idDm: string | null) => string;
  onQuayLai: () => void;
  onXong: (chon: HangCanGhiDmKt[]) => void;
}

const GhiDmKeToanHangHoaDialog: React.FC<Props> = ({ ds, tenHang, tenDm, onQuayLai, onXong }) => {
  const { t } = useTranslation();
  const open = !!ds && ds.length > 0;
  const chonSanCua = (d: HangCanGhiDmKt[] | null) => new Set((d ?? []).filter((h) => h.chonSan).map((h) => h.id_hang_hoa));
  const [chon, setChon] = useState<Set<string>>(() => chonSanCua(ds));

  // Mỗi lần mở: tick sẵn hàng chưa gắn DM KT.
  const [dsDangMo, setDsDangMo] = useState(ds);
  if (dsDangMo !== ds) {
    setDsDangMo(ds);
    setChon(chonSanCua(ds));
  }

  const doiChon = (id: string) =>
    setChon((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Modal
      open={open}
      onClose={onQuayLai}
      title={t('donDatHang.ghiDmKt.title')}
      role="alertdialog"
      footer={
        <>
          <Button variant="outline" onClick={() => onXong([])} className="flex-1 h-9 rounded-md">
            {t('donDatHang.ghiDmKt.boQua')}
          </Button>
          <Button
            onClick={() => onXong((ds ?? []).filter((h) => chon.has(h.id_hang_hoa)))}
            disabled={chon.size === 0}
            className="flex-1 h-9 rounded-md"
          >
            {t('donDatHang.ghiDmKt.luu', { count: chon.size })}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">{t('donDatHang.ghiDmKt.moTa')}</p>
      <ul className="max-h-72 overflow-y-auto divide-y divide-border rounded-lg border border-border">
        {(ds ?? []).map((h) => (
          <li key={h.id_hang_hoa}>
            <label className="flex items-start gap-3 px-3 py-2 cursor-pointer hover:bg-muted/60">
              <input
                type="checkbox"
                aria-label={tenHang(h.id_hang_hoa)}
                className="mt-1 h-4 w-4 accent-primary"
                checked={chon.has(h.id_hang_hoa)}
                onChange={() => doiChon(h.id_hang_hoa)}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-foreground break-words">{tenHang(h.id_hang_hoa)}</span>
                <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <span>{h.id_dm_cu ? tenDm(h.id_dm_cu) : t('donDatHang.ghiDmKt.chuaGan')}</span>
                  <ArrowRight size={12} />
                  <span className="font-medium text-foreground">{tenDm(h.id_dm_moi)}</span>
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Modal>
  );
};

export default GhiDmKeToanHangHoaDialog;
