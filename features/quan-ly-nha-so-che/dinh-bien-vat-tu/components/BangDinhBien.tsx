import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../../lib/utils';
import type { DongDinhBien } from '../core/tinh-dinh-bien';
import { fmtChenh, fmtDinhMuc, fmtSo, fmtTyLe } from '../utils/dinh-dang';
import NhanDanhGia from './NhanDanhGia';
import OGhiChu from './OGhiChu';
import ONhapSo from './ONhapSo';

export interface LuuDong {
  tonDem: (idVatTu: string, v: number | null) => Promise<unknown>;
  ghiChu: (idVatTu: string, v: string) => Promise<unknown>;
}

interface Props {
  dong: DongDinhBien[];
  /** null = chỉ xem (không có quyền nhập hoặc đang xem nhiều nơi). */
  luu: LuuDong | null;
  onChon: (idVatTu: string) => void;
}

const th = 'px-2 py-2 min-w-[4.25rem] font-medium text-right border-b border-border align-bottom';
const td = 'px-2 py-1.5 text-right tabular-nums whitespace-nowrap';
/** Vạch ngăn giữa ba nhóm A / B / C như file Excel. */
const vach = 'border-l border-border';

const mauChenh = (d: DongDinhBien) => (d.ketQua === 'vuot' ? 'font-semibold text-rose-600 dark:text-rose-400' : undefined);

/** Bảng đối chiếu theo thứ tự cột file Excel (máy tính; ĐVT + hệ số gộp một cột cho vừa màn) + thẻ (điện thoại). */
const BangDinhBien: React.FC<Props> = ({ dong, luu, onChon }) => {
  const { t } = useTranslation();
  const k = (s: string) => t(`dinhBienVatTu.bang.${s}`);
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-body-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr className="text-caption">
              <th colSpan={4} className="border-b border-border px-3 py-1.5 text-left font-semibold">{k('nhomA')}</th>
              <th colSpan={4} className={cn('border-b border-border px-3 py-1.5 text-left font-semibold', vach)}>{k('nhomB')}</th>
              <th colSpan={7} className={cn('border-b border-border px-3 py-1.5 text-left font-semibold', vach)}>{k('nhomC')}</th>
            </tr>
            <tr>
              <th className={cn(th, 'sticky left-0 z-10 min-w-[10rem] bg-muted pl-3 text-left')}>{k('vatTu')}</th>
              <th className={cn(th, 'text-left')}>{k('quyDoi')}</th>
              <th className={cn(th, 'text-left')}>{k('loaiSanLuong')}</th>
              <th className={th}>{k('dinhMuc')}</th>
              <th className={cn(th, vach)}>{k('tonDau')}</th>
              <th className={th}>{k('nhan')}</th>
              <th className={th}>{k('xuat')}</th>
              <th className={th}>{k('tonCuoi')}</th>
              <th className={cn(th, vach)}>{k('thucTeKho')}</th>
              <th className={th}>{k('thucTeSuDung')}</th>
              <th className={th}>{k('tieuHao')}</th>
              <th className={th}>{k('chenh')}</th>
              <th className={th}>{k('tyLe')}</th>
              <th className={cn(th, 'sticky right-0 z-10 bg-muted text-left')}>{k('danhGia')}</th>
              <th className={cn(th, 'text-left')}>{k('ghiChu')}</th>
            </tr>
          </thead>
          <tbody>
            {dong.map((d) => {
              const soCuoi = d.chiTiet.reduce((s, r) => s + r.tonCuoi, 0);
              return (
                <tr key={d.vatTu.id} className="group border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="sticky left-0 z-10 bg-card px-3 py-1.5 group-hover:bg-muted">
                    <button type="button" onClick={() => onChon(d.vatTu.id)} className="text-left font-medium text-foreground hover:text-primary hover:underline">
                      {d.vatTu.ten}
                    </button>
                  </td>
                  <td className={cn(td, 'text-left')}>
                    {t('dinhBienVatTu.caiDat.quyDoi', { kho: d.vatTu.dvtKho, heSo: fmtDinhMuc(d.vatTu.heSoQuyDoi), sd: d.vatTu.dvtSuDung })}
                  </td>
                  <td className={cn(td, 'text-left')}>
                    {d.dinhMuc.length === 0 ? '—' : d.dinhMuc.map((m) => <div key={m.loai.id}>{m.loai.ten}</div>)}
                  </td>
                  <td className={td}>{d.dinhMuc.length === 0 ? '—' : d.dinhMuc.map((m) => <div key={m.loai.id}>{fmtDinhMuc(m.dinhMuc)}</div>)}</td>
                  <td className={cn(td, vach, d.kho.tonDau < 0 && 'text-destructive')}>{fmtSo(d.kho.tonDau)}</td>
                  <td className={td}>{fmtSo(d.kho.nhan)}</td>
                  <td className={td}>{fmtSo(d.kho.xuat)}</td>
                  <td className={td}>
                    {luu ? (
                      <ONhapSo
                        value={d.tonDem}
                        placeholder={fmtSo(d.kho.tonCuoi)}
                        label={t('dinhBienVatTu.bang.nhapTonDem', { ten: d.vatTu.ten })}
                        onLuu={(v) => luu.tonDem(d.vatTu.id, v)}
                      />
                    ) : (
                      <span className={cn(d.kho.tonCuoi < 0 && 'text-destructive')}>{fmtSo(d.kho.tonCuoi)}</span>
                    )}
                    {d.coTonDem && <div className="text-caption text-muted-foreground">{t('dinhBienVatTu.bang.daDem', { so: fmtSo(soCuoi) })}</div>}
                  </td>
                  <td className={cn(td, vach)}>{fmtSo(d.kho.thucTe)}</td>
                  <td className={cn(td, 'font-semibold')}>{fmtSo(d.thucTeSuDung)}</td>
                  <td className={td}>{fmtSo(d.dinhMucSuDung)}</td>
                  <td className={cn(td, mauChenh(d))}>{fmtChenh(d.chenh)}</td>
                  <td className={cn(td, mauChenh(d))}>{fmtTyLe(d.tyLe)}</td>
                  {/* Kết luận luôn nằm trong tầm nhìn khi bảng phải cuộn ngang. */}
                  <td className={cn(td, 'sticky right-0 z-10 bg-card text-left group-hover:bg-muted')}>
                    <NhanDanhGia ketQua={d.ketQua} />
                  </td>
                  <td className={cn(td, 'text-left')}>
                    {luu ? (
                      <OGhiChu
                        value={d.ghiChuThang}
                        placeholder={d.vatTu.ghiChu}
                        label={t('dinhBienVatTu.bang.nhapGhiChu', { ten: d.vatTu.ten })}
                        onLuu={(v) => luu.ghiChu(d.vatTu.id, v)}
                      />
                    ) : (
                      <span className="block max-w-[16rem] truncate text-muted-foreground" title={d.ghiChuThang || d.vatTu.ghiChu}>
                        {d.ghiChuThang || d.vatTu.ghiChu}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 md:hidden">
        {dong.map((d) => (
          <button
            key={d.vatTu.id}
            type="button"
            onClick={() => onChon(d.vatTu.id)}
            className="block w-full rounded-lg border border-border bg-background px-3 py-2.5 text-left"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 text-sm font-semibold text-foreground">{d.vatTu.ten}</span>
              <NhanDanhGia ketQua={d.ketQua} />
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-body-sm tabular-nums">
              {[
                { nhan: t('dinhBienVatTu.the.thucTe', { dvt: d.vatTu.dvtSuDung }), so: fmtSo(d.thucTeSuDung) },
                { nhan: t('dinhBienVatTu.the.dinhMuc'), so: fmtSo(d.dinhMucSuDung) },
                { nhan: t('dinhBienVatTu.the.chenh'), so: d.tyLe == null ? '—' : `${fmtChenh(d.chenh)} (${fmtTyLe(d.tyLe)})`, mau: mauChenh(d) },
              ].map((o) => (
                <div key={o.nhan} className="min-w-0">
                  <p className="text-caption text-muted-foreground">{o.nhan}</p>
                  <p className={cn('text-foreground', o.mau)}>{o.so}</p>
                </div>
              ))}
            </div>
          </button>
        ))}
      </div>
    </>
  );
};

export default BangDinhBien;
