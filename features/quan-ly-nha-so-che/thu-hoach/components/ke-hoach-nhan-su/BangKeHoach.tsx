import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import ColumnResizeHandle from '../../../../../components/shared/column-header/ColumnResizeHandle';
import { useSubTableWidths } from '../../../../../components/shared/sub-table/use-sub-table-widths';
import { saoChepVanBan } from '../../../../../lib/clipboard';
import { cn } from '../../../../../lib/utils';
import { tinhTongKeHoachNhanSu, type KeHoachNhanSuDong } from '../../core/ke-hoach-nhan-su';
import { COT_KE_HOACH, WIDTHS_TABLE_KEY, type CotKeHoach } from './cot';
import { NhanTrangThai, NutChotDong, OGhiChu, OSo, mauChenhLech, soTuDong, type HienThiKeHoachProps } from './o-nhap';

const vien = 'border-b border-r border-border/60';
const oSo = 'px-2.5 py-2 text-right tabular-nums whitespace-nowrap';

/** Bảng desktop: đầu bảng, dòng tổng và cột tên dính khi cuộn; tiêu đề dài tự xuống dòng. */
const BangKeHoach: React.FC<HienThiKeHoachProps> = ({ dong, canNhap, onSua, ...chot }) => {
  const { t } = useTranslation();
  const { widths, setWidth } = useSubTableWidths(WIDTHS_TABLE_KEY);
  const tong = useMemo(() => tinhTongKeHoachNhanSu(dong), [dong]);
  const rong = (c: CotKeHoach) => widths[c.id] ?? c.rong;
  const tongRong = COT_KE_HOACH.reduce((s, c) => s + rong(c), 0);

  const chepDong = (d: KeHoachNhanSuDong) => {
    const giaTri = COT_KE_HOACH.flatMap((c) => {
      if (c.id === 'nha_so_che') return [d.ten_nha_so_che];
      if (c.id === 'trang_thai') return [];
      if (c.id === 'ghi_chu') return [d.ghi_chu.replace(/\n/g, ' ')];
      return [soTuDong(d[c.id])];
    });
    void saoChepVanBan(giaTri.join('\t')).then((ok) => {
      if (ok) toast.success(t('common.copyRowSuccess'));
      else toast.error(t('common.copyFailed'));
    });
  };

  const veO = (c: CotKeHoach, d: KeHoachNhanSuDong) => {
    const suaDuoc = canNhap && !d.tg_chot;
    if (c.loai === 'nguon') {
      const v = d[c.id];
      return (
        <td
          key={c.id}
          className={cn(
            vien,
            oSo,
            'bg-muted/20',
            v == null && 'text-muted-foreground/60',
            c.id === 'chenh_lech_th' && cn('font-medium', mauChenhLech(v))
          )}
        >
          {soTuDong(v)}
        </td>
      );
    }
    if (c.loai === 'nhap') {
      return (
        <td
          key={c.id}
          className={cn(vien, suaDuoc ? 'p-1.5' : oSo, c.toMau && 'bg-sky-50 dark:bg-sky-950/30')}
        >
          <OSo d={d} truong={c.id} suaDuoc={suaDuoc} onSua={onSua} toMau={c.toMau} />
        </td>
      );
    }
    if (c.id === 'nha_so_che') {
      return (
        <td key={c.id} className={cn(vien, 'sticky left-0 z-[1] bg-card px-2.5 py-2 font-medium')}>
          {d.ten_nha_so_che}
        </td>
      );
    }
    if (c.id === 'trang_thai') {
      return (
        <td key={c.id} className={cn(vien, 'px-2.5 py-2')}>
          <div className="flex flex-col items-start gap-1.5">
            <NhanTrangThai d={d} />
            <NutChotDong d={d} {...chot} />
          </div>
        </td>
      );
    }
    return (
      <td key={c.id} className={cn(vien, suaDuoc ? 'p-1.5' : 'px-2.5 py-2')}>
        <OGhiChu d={d} suaDuoc={suaDuoc} onSua={onSua} />
      </td>
    );
  };

  const veTong = (c: CotKeHoach) => {
    if (c.loai === 'rieng') {
      return (
        <td key={c.id} className={cn(vien, 'bg-muted px-2.5 py-2 whitespace-nowrap', c.id === 'nha_so_che' && 'sticky left-0 z-[1]')}>
          {c.id === 'nha_so_che' && t('thuHoach.keHoachNhanSu.tongCong')}
        </td>
      );
    }
    const v = c.id === 'nang_suat_sc' ? null : tong[c.id];
    return (
      <td
        key={c.id}
        className={cn(
          vien,
          oSo,
          c.toMau ? 'bg-sky-100 dark:bg-sky-900/40' : 'bg-muted',
          c.id === 'chenh_lech_th' && mauChenhLech(v),
          c.id === 'ns_du' && (v ?? 0) > 0 && 'text-destructive'
        )}
      >
        {soTuDong(v)}
      </td>
    );
  };

  return (
    <div className="min-h-0 overflow-auto custom-scrollbar rounded-lg border border-border">
      <table
        data-list-table="true"
        className="border-separate border-spacing-0 text-sm"
        style={{ minWidth: tongRong, width: '100%', tableLayout: 'fixed' }}
      >
        <colgroup>
          {COT_KE_HOACH.map((c) => (
            <col key={c.id} style={{ width: rong(c) }} />
          ))}
          <col />
        </colgroup>
        <thead className="sticky top-0 z-[3]">
          <tr>
            {COT_KE_HOACH.map((c, i) => (
              <th
                key={c.id}
                className={cn(
                  'relative bg-muted border-b border-r border-border px-2.5 py-2 text-xs leading-4 font-semibold text-muted-foreground align-middle',
                  c.loai === 'rieng' ? 'text-left' : 'text-right',
                  c.id === 'nha_so_che' && 'sticky left-0 z-[1]',
                  c.toMau && 'bg-sky-100 dark:bg-sky-900/50 text-sky-900 dark:text-sky-100',
                  c.id === 'ns_dam_bao_so_che' && 'text-destructive'
                )}
              >
                {t(c.labelKey)}
                <ColumnResizeHandle
                  col={{ id: c.id, label: t(c.labelKey), visible: true, order: i, width: rong(c), minWidth: c.min, maxWidth: c.max }}
                  onResizeColumn={setWidth}
                />
              </th>
            ))}
            <th className="bg-muted border-b border-border" aria-hidden />
          </tr>
        </thead>
        <tbody>
          {dong.map((d) => (
            <tr
              key={d.id_chi_nhanh}
              className="hover:bg-muted/20"
              onContextMenu={(e) => {
                const tag = (e.target as HTMLElement).tagName;
                if (tag === 'INPUT' || tag === 'TEXTAREA') return;
                e.preventDefault();
                chepDong(d);
              }}
            >
              {COT_KE_HOACH.map((c) => veO(c, d))}
              <td className="border-b border-border/60" aria-hidden />
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 z-[2] font-semibold">
          <tr>
            {COT_KE_HOACH.map(veTong)}
            <td className="bg-muted" aria-hidden />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default BangKeHoach;
