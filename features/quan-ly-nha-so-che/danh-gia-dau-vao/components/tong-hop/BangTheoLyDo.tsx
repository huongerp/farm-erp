/**
 * Số buồng theo TỪNG lý do (mọi lý do ô Đánh giá + Lý do huỷ — «Rệp sáp 7», «6 nải 4»…), dùng ở tab
 * «Tỷ lệ lỗi» và Detail tổng ngày. Chip lọc theo nhóm. Desktop: bảng; điện thoại: danh sách thẻ gọn.
 * Số liệu tính sẵn ở `core/nhom-loi` (`tongHopTheoLyDo`).
 */
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumberVN } from '../../../../../lib/utils';
import { MAU_CHUA_PHAN_LOAI, type KqLyDo } from '../../core/nhom-loi';
import type { VarDgdvNhomLoi } from '../../core/types';
import { BangTongHop } from './BangTongHop';
import { TD, TH, fmtO } from './bang-tong-hop';

const KHOA_TAT_CA = '*';
const KHOA_CHUA = '';

const pt = (v: number | null) => (v == null ? '–' : `${formatNumberVN(v, { maxFractionDigits: 1 })}%`);

interface Props {
  ds: KqLyDo[];
  dsNhom: readonly VarDgdvNhomLoi[];
  /** ẩn cột / dòng % tổng thu (Detail ngày đã có KSC %) */
  anTiLe?: boolean;
}

const BangTheoLyDo: React.FC<Props> = ({ ds, dsNhom, anTiLe = false }) => {
  const { t } = useTranslation();
  const [loc, setLoc] = useState(KHOA_TAT_CA);

  const nhomTheoId = useMemo(() => new Map(dsNhom.map((n) => [n.id, n])), [dsNhom]);
  const tenNhom = (id: string | null) => (id ? nhomTheoId.get(id)?.ten ?? '' : t('danhGiaDauVao.tiLeLoi.chuaPhanLoai'));
  const mauNhom = (id: string | null) => (id ? nhomTheoId.get(id)?.ma_mau ?? MAU_CHUA_PHAN_LOAI : MAU_CHUA_PHAN_LOAI);

  /** Chip: chỉ nhóm có lý do trong kỳ, xếp theo thu_tu; «Chưa phân loại» cuối. */
  const chips = useMemo(() => {
    const coId = new Set(ds.map((d) => d.idNhom ?? KHOA_CHUA));
    const kq = dsNhom
      .filter((n) => coId.has(n.id))
      .slice()
      .sort((a, b) => a.thu_tu - b.thu_tu || a.ten.localeCompare(b.ten, 'vi'))
      .map((n) => ({ khoa: n.id, ten: n.ten, mau: n.ma_mau }));
    if (coId.has(KHOA_CHUA)) kq.push({ khoa: KHOA_CHUA, ten: t('danhGiaDauVao.tiLeLoi.chuaPhanLoai'), mau: MAU_CHUA_PHAN_LOAI });
    return kq;
  }, [ds, dsNhom, t]);

  const hien = loc === KHOA_TAT_CA ? ds : ds.filter((d) => (d.idNhom ?? KHOA_CHUA) === loc);
  const tong = hien.reduce((s, d) => s + d.tong, 0);

  if (ds.length === 0) return <p className="m-0 text-sm text-muted-foreground">{t('danhGiaDauVao.lyDo.khongCo')}</p>;

  return (
    <div className="space-y-2">
      {chips.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
          {[{ khoa: KHOA_TAT_CA, ten: t('danhGiaDauVao.lyDo.tatCa'), mau: '' }, ...chips].map((c) => (
            <button
              key={c.khoa || 'chua'}
              type="button"
              onClick={() => setLoc(c.khoa)}
              aria-pressed={loc === c.khoa}
              className={cn(
                'inline-flex h-9 sm:h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-body-sm transition-colors',
                loc === c.khoa ? 'border-primary bg-primary/10 text-primary font-medium' : 'border-border bg-card text-muted-foreground hover:bg-muted'
              )}
            >
              {c.mau && <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: c.mau }} />}
              {c.ten}
            </button>
          ))}
        </div>
      )}

      {/* Điện thoại: thẻ gọn — tên + nhóm bên trái, tổng bên phải, dòng phụ ĐG / Huỷ / %. */}
      <ul className="md:hidden m-0 list-none p-0 divide-y divide-border rounded-lg border border-border">
        {hien.map((d) => (
          <li key={d.ten} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="m-0 text-sm font-medium text-foreground break-words">{d.ten}</p>
              <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: mauNhom(d.idNhom) }} />
                  {tenNhom(d.idNhom)}
                </span>
                {d.soDanhGia > 0 && <span>{t('danhGiaDauVao.lyDo.dg', { so: formatNumberVN(d.soDanhGia) })}</span>}
                {d.soHuy > 0 && <span className="text-rose-600">{t('danhGiaDauVao.lyDo.huy', { so: formatNumberVN(d.soHuy) })}</span>}
                {!anTiLe && <span>{pt(d.tiLeTrenThu)}</span>}
              </p>
            </div>
            <span className="shrink-0 text-lg font-semibold tabular-nums text-foreground">{formatNumberVN(d.tong)}</span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 bg-muted/30 px-3 py-2.5">
          <span className="text-sm font-semibold text-primary">{t('danhGiaDauVao.lyDo.tongCong')}</span>
          <span className="text-lg font-semibold tabular-nums text-primary">{formatNumberVN(tong)}</span>
        </li>
      </ul>

      <div className="hidden md:block">
        <BangTongHop>
          <thead>
            <tr>
              <th className={cn(TH, 'text-left min-w-[12rem]')}>{t('danhGiaDauVao.lyDo.colLyDo')}</th>
              <th className={cn(TH, 'text-left min-w-[9rem]')}>{t('danhGiaDauVao.tiLeLoi.colNhom')}</th>
              <th className={cn(TH, 'min-w-[5.5rem]')}>{t('danhGiaDauVao.tiLeLoi.colDanhGia')}</th>
              <th className={cn(TH, 'min-w-[4.5rem]')}>{t('danhGiaDauVao.tiLeLoi.colHuy')}</th>
              <th className={cn(TH, 'min-w-[4.5rem]')}>{t('danhGiaDauVao.tiLeLoi.colTong')}</th>
              {!anTiLe && <th className={cn(TH, 'min-w-[5.5rem]')}>{t('danhGiaDauVao.tiLeLoi.colTiLeThu')}</th>}
            </tr>
          </thead>
          <tbody>
            {hien.map((d) => (
              <tr key={d.ten} className="hover:bg-muted/40">
                <td className={cn(TD, 'text-left font-medium')}>{d.ten}</td>
                <td className={cn(TD, 'text-left text-muted-foreground')}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: mauNhom(d.idNhom) }} />
                    {tenNhom(d.idNhom)}
                  </span>
                </td>
                <td className={cn(TD, 'text-right tabular-nums')}>{fmtO(d.soDanhGia)}</td>
                <td className={cn(TD, 'text-right tabular-nums text-rose-600')}>{fmtO(d.soHuy)}</td>
                <td className={cn(TD, 'text-right tabular-nums font-semibold')}>{fmtO(d.tong)}</td>
                {!anTiLe && <td className={cn(TD, 'text-right tabular-nums')}>{pt(d.tiLeTrenThu)}</td>}
              </tr>
            ))}
            <tr className="bg-muted/30">
              <td className={cn(TD, 'font-semibold text-primary')} colSpan={4}>
                {t('danhGiaDauVao.lyDo.tongCong')}
              </td>
              <td className={cn(TD, 'text-right tabular-nums font-semibold text-primary')}>{formatNumberVN(tong)}</td>
              {!anTiLe && <td className={TD} />}
            </tr>
          </tbody>
        </BangTongHop>
      </div>
      <p className="m-0 text-caption text-muted-foreground">{t('danhGiaDauVao.lyDo.chuThich')}</p>
    </div>
  );
};

export default BangTheoLyDo;
