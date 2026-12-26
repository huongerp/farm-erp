import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import GenericDrawer from '../../../../../components/shared/GenericDrawer';
import Button from '../../../../../components/ui/Button';
import Input from '../../../../../components/ui/Input';
import NumberInput from '../../../../../components/ui/NumberInput';
import { formatNumberVN, formatYmdToDisplay } from '../../../../../lib/utils';
import { useConfirmStore } from '../../../../../store/useConfirmStore';
import { laNgayYmdHopLe, type NhaSoCheNguon } from '../../core/ke-hoach-nhan-su';
import {
  locMocThayDoi,
  mocTheoNgay,
  TRAN_HE_SO,
  type HeSoKyVong,
  type MocKyVong,
  type NhapHeSo,
} from '../../core/ke-hoach-nhan-su-cai-dat';
import { useLuuMocKyVong, useMocKyVong, useXoaMocKyVong } from '../../hooks/use-ke-hoach-nhan-su';

const L = 'thuHoach.keHoachNhanSu.congThuc.';
const TRUONG = ['kg_moi_buong', 'kg_moi_nguoi'] as const;
const so = (n: number, le = 4) => formatNumberVN(n, { maxFractionDigits: le });

interface Props {
  nhaSoChe: readonly NhaSoCheNguon[];
  /** Ngày đang xem trên bảng — ngày áp dụng mặc định. */
  ngay: string;
  onClose: () => void;
}

/** Cài công thức NS kỳ vọng SC: mỗi nhà sơ chế hai số, áp dụng từ một ngày trở đi. */
const CaiDatKyVongDialog: React.FC<Props> = ({ nhaSoChe, ngay, onClose }) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const { data: mocs = [], isPending, error } = useMocKyVong();
  const [tuNgay, setTuNgay] = useState(ngay);
  /** Chỉ giữ nhà đang sửa; nhà khác hiện số đang áp dụng tới ngày đã chọn. */
  const [nhap, setNhap] = useState<NhapHeSo>({});
  const luu = useLuuMocKyVong(() => setNhap({}));
  const xoa = useXoaMocKyVong();

  const tenNha = (id: string) => nhaSoChe.find((n) => n.id === id)?.ten ?? `#${id}`;
  const heSo = (id: string): HeSoKyVong =>
    nhap[id] ?? mocTheoNgay(mocs, id, tuNgay) ?? { kg_moi_buong: 0, kg_moi_nguoi: 0 };
  const ngayHopLe = laNgayYmdHopLe(tuNgay);
  const { rows, thieu } = locMocThayDoi(nhap, mocs, tuNgay);

  const bamLuu = () => {
    if (thieu.length > 0) {
      toast.error(t(`${L}thieuSo`, { ds: thieu.map(tenNha).join(', ') }));
      return;
    }
    luu.mutate(rows);
  };

  const hoiXoa = (m: MocKyVong) =>
    confirm({
      title: t(`${L}xoaTieuDe`),
      message: t(`${L}xoaNoiDung`, { nha: tenNha(m.id_chi_nhanh), ngay: formatYmdToDisplay(m.tu_ngay) }),
      variant: 'danger',
      confirmText: t(`${L}xoa`),
      onConfirm: () => xoa.mutateAsync(m.id).catch(() => undefined),
    });

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t(`${L}tieuDe`)}
      icon={<SlidersHorizontal size={18} />}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} className="h-10 border border-border sm:h-auto">
            {t('common.close')}
          </Button>
          <Button
            type="button"
            onClick={bamLuu}
            isLoading={luu.isPending}
            disabled={!ngayHopLe || (rows.length === 0 && thieu.length === 0)}
            className="h-10 sm:h-auto"
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">{t(`${L}phepTinh`)}</p>
          <p className="text-xs text-muted-foreground">{t(`${L}ghiChu`)}</p>
        </div>
        {error ? (
          <p className="text-sm text-destructive">{error.message}</p>
        ) : isPending ? (
          <p className="text-sm text-muted-foreground">{t('thuHoach.loading')}</p>
        ) : (
          <>
            <div className="w-full sm:w-56">
              <Input
                type="date"
                label={t(`${L}tuNgay`)}
                required
                value={tuNgay}
                onChange={(e) => setTuNgay(e.target.value)}
              />
            </div>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-muted text-xs text-muted-foreground">
                    <th className="px-3 py-2 text-left font-medium">{t('thuHoach.keHoachNhanSu.col.nhaSoChe')}</th>
                    <th className="px-2 py-2 text-right font-medium">{t(`${L}kg_moi_buong`)}</th>
                    <th className="px-2 py-2 text-right font-medium">{t(`${L}kg_moi_nguoi`)}</th>
                    <th className="hidden sm:table-cell px-3 py-2 text-right font-medium">{t(`${L}buongMoiNguoi`)}</th>
                  </tr>
                </thead>
                <tbody>
                  {nhaSoChe.map((n) => {
                    const h = heSo(n.id);
                    return (
                      <tr key={n.id} className="border-t border-border/60">
                        <td className="px-3 py-1.5 font-medium whitespace-nowrap">{n.ten}</td>
                        {TRUONG.map((k) => (
                          <td key={k} className="w-32 px-2 py-1.5">
                            <NumberInput
                              value={h[k]}
                              onChange={(v) => {
                                // Bấm vào rồi rời ô cũng gọi onChange: số không đổi thì không tính là sửa.
                                if (v !== h[k]) setNhap((p) => ({ ...p, [n.id]: { ...h, ...p[n.id], [k]: v } }));
                              }}
                              max={TRAN_HE_SO[k]}
                              compact
                              placeholder="—"
                              className="h-10 sm:h-9 text-right"
                            />
                          </td>
                        ))}
                        <td className="hidden sm:table-cell px-3 py-1.5 text-right tabular-nums text-muted-foreground">
                          {h.kg_moi_buong > 0 && h.kg_moi_nguoi > 0 ? so(h.kg_moi_nguoi / h.kg_moi_buong, 1) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {mocs.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold">{t(`${L}daCai`)}</h4>
                <ul className="divide-y divide-border/60 rounded-lg border border-border text-sm">
                  {mocs.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-3 py-1">
                      <span className="w-24 shrink-0 tabular-nums">{formatYmdToDisplay(m.tu_ngay)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{tenNha(m.id_chi_nhanh)}</span>
                        <span className="ml-2 text-muted-foreground tabular-nums">
                          {t(`${L}moc`, { buong: so(m.kg_moi_buong), nguoi: so(m.kg_moi_nguoi) })}
                        </span>
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => hoiXoa(m)}
                        aria-label={`${t(`${L}xoa`)} ${tenNha(m.id_chi_nhanh)} ${formatYmdToDisplay(m.tu_ngay)}`}
                      >
                        <Trash2 size={14} className="text-destructive" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </GenericDrawer>,
    document.body
  );
};

export default CaiDatKyVongDialog;
