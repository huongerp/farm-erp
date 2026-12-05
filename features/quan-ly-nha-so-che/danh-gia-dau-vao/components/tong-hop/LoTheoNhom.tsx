/**
 * Một nhóm lỗi (vd «Chăm sóc vườn») → các lô có lỗi thuộc nhóm + lỗi gì ở lô đó («Rệp sáp 5 · Trầy khô 2»).
 * Thẻ mỗi lô, xếp lô nhiều lỗi nhất trước. Số liệu `tongHopLyDoTheoLo` (core/nhom-loi).
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { formatNumberVN } from '../../../../../lib/utils';
import type { KqLyDoLo } from '../../core/nhom-loi';

interface Props {
  tenNhom: string;
  maMau: string;
  ds: KqLyDoLo[];
  tenLo: (idLo: string) => string;
  toTruong: (idLo: string) => string | null;
  onDong: () => void;
}

const LoTheoNhom: React.FC<Props> = ({ tenNhom, maMau, ds, tenLo, toTruong, onDong }) => {
  const { t } = useTranslation();
  return (
    <section className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: maMau }} />
            {t('danhGiaDauVao.lyDo.theoLoTitle', { nhom: tenNhom })}
          </h3>
          <p className="m-0 mt-0.5 text-caption text-muted-foreground">{t('danhGiaDauVao.lyDo.theoLoMoTa', { so: ds.length })}</p>
        </div>
        <button
          type="button"
          onClick={onDong}
          aria-label={t('danhGiaDauVao.lyDo.dongTheoLo')}
          className="inline-flex h-10 w-10 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <X size={16} />
        </button>
      </div>
      {ds.length === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">–</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {ds.map((lo) => {
            const tt = toTruong(lo.id_lo);
            return (
              <li key={`${lo.id_chi_nhanh}-${lo.id_lo}`} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-semibold text-foreground break-words">{tenLo(lo.id_lo)}</p>
                    {tt && <p className="m-0 text-caption text-muted-foreground break-words">{tt}</p>}
                  </div>
                  <span className="shrink-0 text-lg font-semibold tabular-nums text-rose-600">{formatNumberVN(lo.tong)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {lo.chiTiet.map((c) => (
                    <span key={c.ten} className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1 text-body-sm">
                      <span className="text-foreground">{c.ten}</span>
                      <span className="font-semibold tabular-nums text-rose-600">{formatNumberVN(c.soDanhGia + c.soHuy)}</span>
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default LoTheoNhom;
