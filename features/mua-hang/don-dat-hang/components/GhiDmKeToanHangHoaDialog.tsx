/**
 * Lúc lưu đơn: các hàng hoá có DM kế toán trên đơn khác mặc định đang lưu ở hàng (hoặc hàng chưa gắn)
 * → hỏi có ghi làm mặc định cho hàng hoá không, để lần sau lên đơn khỏi chọn lại.
 * Cả «Lưu làm mặc định» và «Bỏ qua» đều lưu đơn; «Quay lại» (Esc / bấm nền) trở về form.
 * Portal ra body vì mở chồng trên drawer form.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, X } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import { DIALOG_SIZE } from '../../../../lib/dialog-sizes';
import { cn } from '../../../../lib/utils';
import { usePresenceTransition } from '../../../../lib/usePresenceTransition';
import { pushOverlay, popOverlay, isTopOverlay } from '../../../../lib/overlay-stack';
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
  const { mounted, visible } = usePresenceTransition(open);
  const chonSanCua = (d: HangCanGhiDmKt[] | null) => new Set((d ?? []).filter((h) => h.chonSan).map((h) => h.id_hang_hoa));
  const [chon, setChon] = useState<Set<string>>(() => chonSanCua(ds));
  const onQuayLaiRef = useRef(onQuayLai);
  useEffect(() => {
    onQuayLaiRef.current = onQuayLai;
  }, [onQuayLai]);

  // Mỗi lần mở: tick sẵn hàng chưa gắn DM KT.
  const [dsDangMo, setDsDangMo] = useState(ds);
  if (dsDangMo !== ds) {
    setDsDangMo(ds);
    setChon(chonSanCua(ds));
  }

  useEffect(() => {
    if (!open) return;
    const id = pushOverlay();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !isTopOverlay(id)) return;
      onQuayLaiRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      popOverlay(id);
    };
  }, [open]);

  if (!mounted || !ds) return null;

  const doiChon = (id: string) =>
    setChon((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        role="presentation"
        onClick={onQuayLai}
        className={cn('absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-md presence-overlay', visible && 'presence-visible')}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ddh-ghi-dmkt-title"
        className={cn(
          'relative bg-card rounded-xl p-6 w-full shadow-2xl border border-border/40 outline-none presence-dialog',
          visible && 'presence-visible',
          DIALOG_SIZE.MEDIUM
        )}
      >
        <h3 id="ddh-ghi-dmkt-title" className="text-base font-semibold text-foreground mb-1 pr-8">
          {t('donDatHang.ghiDmKt.title')}
        </h3>
        <p className="text-sm text-muted-foreground mb-3">{t('donDatHang.ghiDmKt.moTa')}</p>
        <ul className="max-h-72 overflow-y-auto divide-y divide-border rounded-lg border border-border">
          {ds.map((h) => (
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
        <div className="flex gap-3 mt-5">
          <Button variant="outline" onClick={() => onXong([])} className="flex-1 h-9 rounded-md">
            {t('donDatHang.ghiDmKt.boQua')}
          </Button>
          <Button
            onClick={() => onXong(ds.filter((h) => chon.has(h.id_hang_hoa)))}
            disabled={chon.size === 0}
            className="flex-1 h-9 rounded-md"
          >
            {t('donDatHang.ghiDmKt.luu', { count: chon.size })}
          </Button>
        </div>
        <button
          onClick={onQuayLai}
          aria-label={t('common.back')}
          className="absolute top-4 right-4 p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors"
        >
          <X size={20} />
        </button>
      </div>
    </div>,
    document.body
  );
};

export default GhiDmKeToanHangHoaDialog;
