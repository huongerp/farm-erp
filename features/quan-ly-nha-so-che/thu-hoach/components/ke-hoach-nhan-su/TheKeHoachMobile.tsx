import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../../../lib/utils';
import { tinhTongKeHoachNhanSu } from '../../core/ke-hoach-nhan-su';
import { COT_KE_HOACH } from './cot';
import { NhanTrangThai, NutChotDong, OGhiChu, OSo, mauChenhLech, soTuDong, type HienThiKeHoachProps } from './o-nhap';

const nhan = 'text-caption text-muted-foreground';

/** Điện thoại: mỗi nhà sơ chế một thẻ, ô nhập hai cột — khỏi vuốt ngang bảng 17 cột. */
const TheKeHoachMobile: React.FC<HienThiKeHoachProps> = ({ dong, canNhap, onSua, ...chot }) => {
  const { t } = useTranslation();
  const tong = useMemo(() => tinhTongKeHoachNhanSu(dong), [dong]);

  return (
    <div className="flex flex-col gap-2.5">
      {dong.map((d) => {
        const suaDuoc = canNhap && !d.tg_chot;
        return (
          <section key={d.id_chi_nhanh} className="rounded-xl border border-border bg-card p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">{d.ten_nha_so_che}</h3>
              <div className="flex items-center gap-2">
                <NhanTrangThai d={d} />
                <NutChotDong d={d} {...chot} />
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 px-2.5 py-2">
              {COT_KE_HOACH.map((c) =>
                c.loai === 'nguon' ? (
                  <div key={c.id}>
                    <dt className={nhan}>{t(c.labelKey)}</dt>
                    <dd className={cn('text-sm font-medium tabular-nums', c.id === 'chenh_lech_th' && mauChenhLech(d[c.id]))}>
                      {soTuDong(d[c.id])}
                    </dd>
                  </div>
                ) : null
              )}
            </dl>
            <div className="grid grid-cols-2 gap-x-2.5 gap-y-2">
              {COT_KE_HOACH.map((c) =>
                c.loai === 'nhap' ? (
                  <label key={c.id} className={cn('flex flex-col gap-1', c.toMau && 'rounded-md bg-sky-50 p-1 dark:bg-sky-950/30')}>
                    <span
                      className={cn(
                        nhan,
                        c.toMau && 'text-sky-800 dark:text-sky-200',
                        c.id === 'ns_dam_bao_so_che' && 'text-destructive'
                      )}
                    >
                      {t(c.labelKey)}
                    </span>
                    <OSo d={d} truong={c.id} suaDuoc={suaDuoc} onSua={onSua} toMau={c.toMau} />
                  </label>
                ) : null
              )}
            </div>
            <div className="flex flex-col gap-1 text-sm">
              <span className={nhan}>{t('thuHoach.keHoachNhanSu.col.ghiChu')}</span>
              <OGhiChu d={d} suaDuoc={suaDuoc} onSua={onSua} />
            </div>
          </section>
        );
      })}
      {dong.length > 1 && (
        <section className="rounded-xl border border-border bg-muted/60 p-3.5">
          <h3 className="text-sm font-semibold mb-2">{t('thuHoach.keHoachNhanSu.tongCong')}</h3>
          <dl className="grid grid-cols-3 gap-2">
            {COT_KE_HOACH.map((c) =>
              c.loai === 'rieng' || c.id === 'nang_suat_sc' ? null : (
                <div key={c.id}>
                  <dt className={nhan}>{t(c.labelKey)}</dt>
                  <dd
                    className={cn(
                      'text-sm font-semibold tabular-nums',
                      c.id === 'chenh_lech_th' && mauChenhLech(tong[c.id]),
                      c.id === 'ns_du' && tong.ns_du > 0 && 'text-destructive'
                    )}
                  >
                    {soTuDong(tong[c.id])}
                  </dd>
                </div>
              )
            )}
          </dl>
        </section>
      )}
    </div>
  );
};

export default TheKeHoachMobile;
