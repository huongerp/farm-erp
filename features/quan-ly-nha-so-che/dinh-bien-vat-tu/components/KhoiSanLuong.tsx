import React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import type { OSanLuong } from '../core/tinh-dinh-bien';
import { fmtSo } from '../utils/dinh-dang';
import ONhapSo from './ONhapSo';

interface Props {
  sanLuong: OSanLuong[];
  /** Sửa được khi có quyền và đang xem đúng một nơi. */
  onLuu: ((idSanLuong: string, soLuong: number | null) => Promise<unknown>) | null;
}

/** Bước 1 trong Excel: sản lượng thực tế trong tháng. */
const KhoiSanLuong: React.FC<Props> = ({ sanLuong, onLuu }) => {
  const { t } = useTranslation();
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-foreground">{t('dinhBienVatTu.sanLuong.tieuDe')}</h3>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {sanLuong.map((o) => {
          const nhapTay = o.loai.nguon === 'nhap_tay';
          return (
            <div key={o.loai.id} className="min-w-0 rounded-lg border border-border bg-background px-3 py-2">
              <p className="truncate text-caption text-muted-foreground" title={o.loai.ten}>
                {o.loai.ten}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                {onLuu ? (
                  <ONhapSo
                    value={o.suaTay ? o.so : null}
                    placeholder={o.tuDong == null ? undefined : fmtSo(o.tuDong)}
                    label={o.loai.ten}
                    onLuu={(v) => onLuu(o.loai.id, v)}
                    className="min-w-0 flex-1"
                  />
                ) : (
                  <span className="text-base font-semibold tabular-nums text-foreground">{fmtSo(o.so)}</span>
                )}
                <span className="shrink-0 text-caption text-muted-foreground">{o.loai.dvt}</span>
                {onLuu && o.suaTay && !nhapTay && (
                  <button
                    type="button"
                    onClick={() => void onLuu(o.loai.id, null).catch(() => undefined)}
                    title={t('dinhBienVatTu.sanLuong.traTuDong')}
                    aria-label={t('dinhBienVatTu.sanLuong.traTuDong')}
                    className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <RotateCcw size={14} />
                  </button>
                )}
              </div>
              <p className="mt-1 truncate text-caption text-muted-foreground">
                {nhapTay
                  ? t('dinhBienVatTu.sanLuong.nhapTay')
                  : o.suaTay
                    ? t('dinhBienVatTu.sanLuong.suaTay', { so: fmtSo(o.tuDong) })
                    : t(o.tuDong == null ? 'dinhBienVatTu.sanLuong.khongCo' : 'dinhBienVatTu.sanLuong.tuDong')}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default KhoiSanLuong;
