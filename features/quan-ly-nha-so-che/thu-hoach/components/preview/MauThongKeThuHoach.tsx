/**
 * Mẫu in báo cáo thống kê thu hoạch: hàng = farm (3 dòng KH / TT / CL, chế độ tháng thêm DT đầu),
 * cột = thứ / tuần / tháng.
 * Khổ / lề / cỡ chữ / bề rộng cột do khung PhieuInPage lo.
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumberVN } from '../../../../../lib/utils';
import { KhungPhieu } from '../../../../../components/shared/phieu-in/PhieuInParts';
import {
  aggRong,
  chenhLech,
  phanTramLech,
  type CheDoThongKe,
  type FarmDayAgg,
  type PivotThongKe,
} from '../../core/stats-pivot';

interface Props {
  tieuDe: string;
  moTaLoc: string;
  cheDo: CheDoThongKe;
  pivot: PivotThongKe;
  nhanCot: string[];
  tenFarm: (fk: string) => string;
  /** Chế độ tháng đang lọc theo Tuần: DT vẫn là dự thu cả tháng → ghi chú dưới bảng. */
  ghiChuKhThang?: boolean;
}

const RONG = aggRong();
const th = 'border border-gray-400 bg-gray-100 px-1.5 py-1 font-semibold align-middle';
const td = 'border border-gray-300 px-1.5 py-0.5 tabular-nums text-right';

function BaDong({
  nhan,
  o,
  tong,
  cot,
  cheDo,
  dam,
}: {
  nhan: React.ReactNode;
  o: (key: string) => FarmDayAgg;
  tong: FarmDayAgg;
  cot: string[];
  cheDo: CheDoThongKe;
  dam?: boolean;
}) {
  const { t } = useTranslation();
  const hien = (v: number | null) => (v === null ? '—' : formatNumberVN(v));
  const hienPct = (v: number | null) =>
    v === null ? '—' : `${formatNumberVN(v, { maxFractionDigits: 1, minFractionDigits: 1 })}%`;
  const chiTieu: [string, (a: FarmDayAgg) => number | null, (v: number | null) => string][] = [
    [t('thuHoach.stats.abbrKH'), (a) => a.keHoach, hien],
    [t('thuHoach.stats.abbrTT'), (a) => a.thucTe, hien],
    [t('thuHoach.stats.abbrCL'), (a) => chenhLech(a, cheDo), hien],
    [t('thuHoach.stats.abbrPct'), (a) => phanTramLech(a, cheDo), hienPct],
  ];
  if (cheDo === 'thang') {
    chiTieu.unshift([t('thuHoach.stats.abbrDT'), (a) => a.duThu, hien]);
    chiTieu.splice(1, 0, [t('thuHoach.stats.abbrHuy'), (a) => a.huy, hien]);
  }
  const iCl = chiTieu.length - 2;
  const iPct = chiTieu.length - 1;
  // Tháng: CL = DT (hoặc KH) − Huỷ − TT nên dương = còn thiếu (đỏ); thứ / tuần: dương = vượt kế hoạch (xanh).
  const dauThieu = cheDo === 'thang' ? 1 : -1;
  return (
    <>
      {chiTieu.map(([ten, gia, dinhDang], i) => (
        <tr key={ten} className={cn('break-inside-avoid', dam && 'font-semibold bg-gray-50', i === iPct && 'border-b-2 border-gray-400')}>
          {i === 0 && (
            <td rowSpan={chiTieu.length} className="border border-gray-300 px-1.5 py-0.5 align-top font-semibold">
              {nhan}
            </td>
          )}
          <td className="border border-gray-300 px-1.5 py-0.5 text-gray-600">{ten}</td>
          {cot.map((k) => {
            const v = gia(o(k));
            const toMau = (i === iCl || i === iPct) && v !== null;
            return (
              <td
                key={k}
                className={cn(
                  td,
                  toMau && v * dauThieu > 0 && 'text-red-600',
                  toMau && v * dauThieu < 0 && 'text-emerald-700'
                )}
              >
                {dinhDang(v)}
              </td>
            );
          })}
          <td className={cn(td, 'font-semibold bg-gray-50')}>{dinhDang(gia(tong))}</td>
        </tr>
      ))}
    </>
  );
}

const MauThongKeThuHoach: React.FC<Props> = ({ tieuDe, moTaLoc, cheDo, pivot, nhanCot, tenFarm, ghiChuKhThang }) => {
  const { t } = useTranslation();
  const keys = pivot.cot.map((c) => c.key);
  return (
    <KhungPhieu title={tieuDe} subtitle={moTaLoc}>
      {pivot.farmKeys.length === 0 ? (
        <p className="text-center italic text-gray-500 py-6">{t('thuHoach.inThongKe.trong')}</p>
      ) : (
        <table className="w-full border-collapse text-[0.9em]">
          <thead>
            <tr>
              <th className={cn(th, 'text-left')}>{t('thuHoach.stats.colFarm')}</th>
              <th className={cn(th, 'text-left')}>{t('thuHoach.stats.colChiTieu')}</th>
              {nhanCot.map((n, i) => (
                <th key={keys[i]} className={cn(th, 'text-right whitespace-nowrap')}>
                  {n}
                </th>
              ))}
              <th className={cn(th, 'text-right whitespace-nowrap')}>{t('thuHoach.stats.colTotalKy')}</th>
            </tr>
          </thead>
          <tbody>
            {pivot.farmKeys.map((fk) => {
              const line = pivot.matrix.get(fk)!;
              return (
                <BaDong
                  key={fk}
                  nhan={tenFarm(fk)}
                  o={(k) => line.get(k) ?? RONG}
                  tong={pivot.rowTotals.get(fk)!}
                  cot={keys}
                  cheDo={cheDo}
                />
              );
            })}
            <BaDong
              nhan={t(`thuHoach.stats.rowTotal.${cheDo}`)}
              o={(k) => pivot.colTotals.get(k) ?? RONG}
              tong={pivot.grandTotal}
              cot={keys}
              cheDo={cheDo}
              dam
            />
          </tbody>
        </table>
      )}
      {cheDo === 'thang' && pivot.farmKeys.length > 0 && (
        <p className="mt-2 text-[0.85em] italic text-gray-600">
          {t('thuHoach.stats.metricCLThang')}: {t('thuHoach.stats.ghiChuClThang')}
          {ghiChuKhThang ? ` ${t('thuHoach.stats.ghiChuKhThangLocTuan')}` : ''}
        </p>
      )}
    </KhungPhieu>
  );
};

export default MauThongKeThuHoach;
