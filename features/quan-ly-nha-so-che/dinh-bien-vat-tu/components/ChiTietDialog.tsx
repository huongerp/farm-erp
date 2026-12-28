import React from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../../components/shared/Modal';
import { cn } from '../../../../lib/utils';
import type { DongDinhBien } from '../core/tinh-dinh-bien';
import { fmtChenh, fmtDinhMuc, fmtSo, fmtTyLe } from '../utils/dinh-dang';
import type { LuuDong } from './BangDinhBien';
import NhanDanhGia from './NhanDanhGia';
import OGhiChu from './OGhiChu';
import ONhapSo from './ONhapSo';

interface Props {
  dong: DongDinhBien;
  tenNoi: ReadonlyMap<string, string>;
  luu: LuuDong | null;
  onClose: () => void;
}

const COT = ['tonDau', 'nhap', 'chuyenDen', 'chuyenDi', 'xuat', 'dieuChinh', 'tonCuoi'] as const;
const th = 'px-2 py-2 text-right font-medium align-bottom border-b border-border';
const td = 'px-2 py-1.5 text-right tabular-nums whitespace-nowrap';

/** Con số của 1 vật tư ra từ đâu: phép tính kho, định mức, và từng mã hàng. */
const ChiTietDialog: React.FC<Props> = ({ dong: d, tenNoi, luu, onClose }) => {
  const { t } = useTranslation();
  const { vatTu, kho } = d;
  const maTheoId = new Map(vatTu.hangHoa.map((h) => [h.id, h]));
  const chiTiet = d.chiTiet.filter((r) => COT.some((c) => r[c] !== 0));
  return (
    <Modal onClose={onClose} title={vatTu.ten} subtitle={vatTu.ghiChu || undefined} size="XLARGE">
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-lg border border-border p-3 text-body-sm">
          <h4 className="mb-2 font-semibold text-foreground">{t('dinhBienVatTu.chiTiet.thucTe')}</h4>
          <dl className="space-y-1 tabular-nums">
            {[
              [t('dinhBienVatTu.chiTiet.tonDau'), fmtSo(kho.tonDau)],
              [t('dinhBienVatTu.chiTiet.nhan'), `+ ${fmtSo(kho.nhan)}`],
              [t(d.coTonDem ? 'dinhBienVatTu.chiTiet.tonCuoiDem' : 'dinhBienVatTu.chiTiet.tonCuoi'), `− ${fmtSo(kho.tonCuoi)}`],
              [t('dinhBienVatTu.chiTiet.daDung'), `${fmtSo(kho.thucTe)} ${vatTu.dvtKho}`],
              [t('dinhBienVatTu.chiTiet.quyDoi', { heSo: fmtDinhMuc(vatTu.heSoQuyDoi) }), `${fmtSo(d.thucTeSuDung)} ${vatTu.dvtSuDung}`],
              [t('dinhBienVatTu.chiTiet.xuat'), `${fmtSo(kho.xuat)} ${vatTu.dvtKho}`],
            ].map(([nhan, so]) => (
              <div key={nhan} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{nhan}</dt>
                <dd className="text-foreground">{so}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="rounded-lg border border-border p-3 text-body-sm">
          <h4 className="mb-2 font-semibold text-foreground">{t('dinhBienVatTu.chiTiet.dinhMuc')}</h4>
          {d.dinhMuc.length === 0 ? (
            <p className="text-muted-foreground">{t('dinhBienVatTu.chiTiet.chuaCoDinhMuc')}</p>
          ) : (
            <dl className="space-y-1 tabular-nums">
              {d.dinhMuc.map((m) => (
                <div key={m.loai.id} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{m.loai.ten}</dt>
                  <dd className="text-foreground">
                    {fmtSo(m.sanLuong)} × {fmtDinhMuc(m.dinhMuc)}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{t('dinhBienVatTu.bang.tieuHao')}</dt>
                <dd className="text-foreground">
                  {fmtSo(d.dinhMucSuDung)} {vatTu.dvtSuDung}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{t('dinhBienVatTu.bang.chenh')}</dt>
                <dd className="flex items-center gap-2 font-semibold text-foreground">
                  {fmtChenh(d.chenh)} ({fmtTyLe(d.tyLe)})
                  <NhanDanhGia ketQua={d.ketQua} />
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>

      {luu && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-medium">{t('dinhBienVatTu.chiTiet.nhapTonDem', { dvt: vatTu.dvtKho })}</p>
            <ONhapSo
              value={d.tonDem}
              placeholder={fmtSo(kho.tonCuoi)}
              label={t('dinhBienVatTu.bang.nhapTonDem', { ten: vatTu.ten })}
              onLuu={(v) => luu.tonDem(vatTu.id, v)}
              className="h-10 w-full"
            />
            <p className="mt-1 text-caption text-muted-foreground">{t('dinhBienVatTu.chiTiet.tonDemHint')}</p>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium">{t('dinhBienVatTu.bang.ghiChu')}</p>
            <OGhiChu
              value={d.ghiChuThang}
              label={t('dinhBienVatTu.bang.nhapGhiChu', { ten: vatTu.ten })}
              onLuu={(v) => luu.ghiChu(vatTu.id, v)}
              className="h-10 w-full"
            />
          </div>
        </div>
      )}

      <section>
        <h4 className="mb-2 text-sm font-semibold text-foreground">{t('dinhBienVatTu.chiTiet.theoMa', { dvt: vatTu.dvtKho })}</h4>
        {chiTiet.length === 0 ? (
          <p className="text-body-sm text-muted-foreground">
            {t(vatTu.hangHoa.length === 0 ? 'dinhBienVatTu.chiTiet.chuaGanMa' : 'dinhBienVatTu.chiTiet.khongPhatSinh')}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-body-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className={cn(th, 'text-left')}>{t('dinhBienVatTu.chiTiet.noi')}</th>
                  <th className={cn(th, 'text-left')}>{t('dinhBienVatTu.chiTiet.maHang')}</th>
                  {COT.map((c) => (
                    <th key={c} className={th}>
                      {t(`dinhBienVatTu.chiTiet.cot.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chiTiet.map((r) => {
                  const ma = maTheoId.get(r.idMaHangGan);
                  return (
                    <tr key={`${r.idChiNhanh}-${r.idMaHangGan}`} className="border-b border-border last:border-0">
                      <td className={cn(td, 'text-left')}>{tenNoi.get(r.idChiNhanh) ?? r.idChiNhanh}</td>
                      <td className={cn(td, 'text-left')}>
                        {ma?.ma || '—'}
                        <span className="ml-1.5 text-caption text-muted-foreground">{ma ? t(`dinhBienVatTu.nguonHang.${ma.nguon}`) : ''}</span>
                      </td>
                      {COT.map((c) => (
                        <td key={c} className={cn(td, r[c] < 0 && c !== 'dieuChinh' && 'text-destructive')}>
                          {r[c] === 0 ? '' : fmtSo(r[c])}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {chiTiet.some((r) => r.dieuChinh !== 0) && <p className="mt-2 text-caption text-muted-foreground">{t('dinhBienVatTu.chiTiet.dieuChinhHint')}</p>}
      </section>
    </Modal>
  );
};

export default ChiTietDialog;
