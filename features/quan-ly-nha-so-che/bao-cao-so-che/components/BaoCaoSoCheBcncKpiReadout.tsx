import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, type Control } from 'react-hook-form';
import { Users, Calculator } from 'lucide-react';
import type { FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';
import { formatNumberVN } from '../../../../lib/utils';
import NumberInput from '../../../../components/ui/NumberInput';
import {
  findBaoCaoNhanCongByBranchAndDate,
  extractLaborSnapshotFromBcnc,
  extractBcncTableGhiChuRows,
  computeBaoCaoSoCheKpis,
  gioTinhNangSuat,
  type BcscLaborFromBcncSnapshot,
} from '../core/bcsc-kpi';
import { BCSC_KPI_STT_OFFSET } from '../core/so-lieu-row-meta';
import type { BaoCaoSoCheFormValues } from '../core/schema';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import BcscMetricListMobile from './BcscMetricListMobile';

const ZERO_LABOR_SNAPSHOT: BcscLaborFromBcncSnapshot = {
  tongCongQuyDoiPhieu: 0,
  tongGioCnNgay: 0,
  congQdRowIV: 0,
  tongGioTcRowIV: 0,
  congQdTongNgay: 0,
};

interface Props {
  ngay: string;
  idChiNhanh: string;
  tongThungQD: number;
  tongKg?: number;
  tongLuong?: number;
  bcncList: FarmBaoCaoNhanCong[];
  /** Giờ chờ chuối đã duyệt cùng ngày × nhà (`useGioTruChoNgay`); null = chưa tải được. */
  gioChoChuoi: number | null;
  control?: Control<BaoCaoSoCheFormValues>;
  /** ĐVT phiếu sơ chế (buồng, thùng, …) — dùng cho cột ĐVT của KPI */
  donViTinh?: string | null;
  /** STT cột đầu tiên bắt đầu từ số này (để nối tiếp các section trên form/chi tiết). */
  sttOffset?: number;
  /** `full` = hai khối (mặc định); `bcnc` / `kpi` = chỉ một khối (dùng trong FormSection cha). */
  variant?: 'full' | 'bcnc' | 'kpi';
}

function fmtNum(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return formatNumberVN(n);
}

function MetricTable({
  headers,
  rows,
}: {
  headers: { stt: string; chiSo: string; dvt: string; giaTri: string; ghiChu: string };
  rows: {
    stt: number | string;
    chiSo: string;
    /** Tên đầy đủ (không viết tắt) cho điện thoại. */
    chiSoMobile?: string;
    dvt: string;
    giaTri: React.ReactNode;
    ghiChu: string;
    /** `giaTri` là ô nhập. */
    input?: boolean;
  }[];
}) {
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <BcscMetricListMobile
        items={rows.map((r) => ({
          key: `${r.stt}-${r.chiSo}`,
          stt: r.stt,
          label: r.chiSoMobile ?? r.chiSo,
          value: r.giaTri,
          dvt: r.dvt,
          ghiChu: r.ghiChu,
          input: r.input,
        }))}
      />
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <table className="w-full min-w-[520px] text-sm text-left border-collapse">
        <thead>
          <tr className="bg-muted/60 border-b border-border">
            <th className="px-2 py-2 font-medium text-xs whitespace-nowrap w-10 text-center">{headers.stt}</th>
            <th className="px-2 py-2 font-medium text-xs min-w-[10rem]">{headers.chiSo}</th>
            <th className="px-2 py-2 font-medium text-xs whitespace-nowrap w-24">{headers.dvt}</th>
            <th className="px-2 py-2 font-medium text-xs whitespace-nowrap w-28 text-right">{headers.giaTri}</th>
            <th className="px-2 py-2 font-medium text-xs min-w-[12rem]">{headers.ghiChu}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.stt}-${r.chiSo}`} className="border-b border-border last:border-b-0 hover:bg-muted/30">
              <td className="px-2 py-1.5 text-center text-xs text-muted-foreground tabular-nums">{r.stt}</td>
              <td className="px-2 py-1.5 text-xs text-foreground">{r.chiSo}</td>
              <td className="px-2 py-1.5 text-xs text-muted-foreground whitespace-nowrap">{r.dvt}</td>
              <td className="px-2 py-1.5 text-xs font-medium tabular-nums text-right">{r.giaTri}</td>
              <td className="px-2 py-1.5 text-xs text-muted-foreground leading-snug whitespace-pre-wrap">{r.ghiChu}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BaoCaoSoCheBcncKpiReadout: React.FC<Props> = ({
  ngay,
  idChiNhanh,
  tongThungQD,
  tongKg = 0,
  tongLuong = 0,
  bcncList,
  gioChoChuoi,
  control,
  sttOffset = 0,
  variant = 'full',
}) => {
  const { t } = useTranslation();

  const bcncSttBase = variant === 'bcnc' ? (sttOffset ?? 0) : 0;
  const kpiSttBase =
    variant === 'kpi' ? (sttOffset ?? 0) : variant === 'full' ? BCSC_KPI_STT_OFFSET : 0;

  const bcnc = useMemo(
    () => findBaoCaoNhanCongByBranchAndDate(bcncList, ngay, idChiNhanh),
    [bcncList, ngay, idChiNhanh]
  );
  const labor = useMemo(() => (bcnc ? extractLaborSnapshotFromBcnc(bcnc) : null), [bcnc]);

  const laborForBcncTable = useMemo(() => {
    if (!ngay || !idChiNhanh) return null;
    return labor ?? ZERO_LABOR_SNAPSHOT;
  }, [ngay, idChiNhanh, labor]);

  const bcncGhiChu = useMemo(() => extractBcncTableGhiChuRows(bcnc), [bcnc]);

  const kpis = useMemo(
    () => computeBaoCaoSoCheKpis(tongThungQD, bcnc, tongKg, tongLuong, gioChoChuoi),
    [tongThungQD, bcnc, tongKg, tongLuong, gioChoChuoi]
  );

  const th = useMemo(
    () => ({
      stt: t('baoCaoSoChe.store.colStt'),
      chiSo: t('baoCaoSoChe.readout.colChiSo'),
      dvt: t('baoCaoSoChe.readout.colDvt'),
      giaTri: t('baoCaoSoChe.readout.colGiaTri'),
      ghiChu: t('baoCaoSoChe.readout.colGhiChu'),
    }),
    [t]
  );

  const bcncRows = useMemo(() => {
    if (!laborForBcncTable) return [];
    const L = laborForBcncTable;
    const [g1, g2, g3, g4] = bcncGhiChu;
    const o = bcncSttBase;
    return [
      {
        stt: o + 1,
        chiSo: t('baoCaoSoChe.bcnc.tongCongNhanLamViec'),
        dvt: t('baoCaoSoChe.bcnc.dvt.nguoi'),
        giaTri: fmtNum(L.tongCongQuyDoiPhieu),
        ghiChu: g1,
      },
      {
        stt: o + 2,
        chiSo: t('baoCaoSoChe.bcnc.tongGioCnNgay'),
        dvt: t('baoCaoSoChe.bcnc.dvt.gio'),
        giaTri: fmtNum(L.tongGioCnNgay),
        ghiChu: g2,
      },
      {
        stt: o + 3,
        chiSo: t('baoCaoSoChe.bcnc.congQdRowIV'),
        dvt: t('baoCaoSoChe.bcnc.dvt.tongCong'),
        giaTri: fmtNum(L.congQdRowIV),
        ghiChu: g3,
      },
      {
        stt: o + 4,
        chiSo: t('baoCaoSoChe.bcnc.tongGioTcRowIV'),
        dvt: t('baoCaoSoChe.bcnc.dvt.gio'),
        giaTri: fmtNum(L.tongGioTcRowIV),
        ghiChu: g4,
      },
      {
        stt: `${o + 4}a`,
        chiSo: t('baoCaoSoChe.bcnc.gioChoChuoi'),
        dvt: t('baoCaoSoChe.bcnc.dvt.gio'),
        giaTri: fmtNum(gioChoChuoi),
        ghiChu: t('baoCaoSoChe.bcnc.gioChoChuoiGhiChu'),
      },
      {
        stt: `${o + 4}b`,
        chiSo: t('baoCaoSoChe.bcnc.gioTinhNangSuat'),
        dvt: t('baoCaoSoChe.bcnc.dvt.gio'),
        giaTri: fmtNum(gioTinhNangSuat(L, gioChoChuoi)),
        ghiChu: t('baoCaoSoChe.bcnc.gioTinhNangSuatGhiChu', { gio: o + 2, tc: o + 4, cho: `${o + 4}a` }),
      },
      {
        stt: o + 5,
        chiSo: t('baoCaoSoChe.bcnc.congQdTongNgay'),
        dvt: t('baoCaoSoChe.bcnc.dvt.tongCong'),
        giaTri: fmtNum(L.congQdTongNgay),
        ghiChu: '—',
      },
    ];
  }, [laborForBcncTable, bcncGhiChu, bcncSttBase, gioChoChuoi, t]);

  const kpiRows = useMemo(
    () => {
      const o = kpiSttBase;
      return [
        {
          stt: o + 1,
          chiSo: t('baoCaoSoChe.kpi.nsThungCongNgay'),
          chiSoMobile: t('baoCaoSoChe.kpi.mobileNsThungCongNgay'),
          dvt: t('baoCaoSoChe.kpi.dvt.perCong', { dvt: 'Thùng' }),
          giaTri: fmtNum(kpis.nsThungCongNgay),
          ghiChu: '—',
        },
        {
          stt: o + 2,
          chiSo: t('baoCaoSoChe.kpi.nsThungGioCong'),
          chiSoMobile: t('baoCaoSoChe.kpi.mobileNsThungGioCong'),
          dvt: t('baoCaoSoChe.kpi.dvt.perGio', { dvt: 'Thùng' }),
          giaTri: fmtNum(kpis.nsThungGioCong),
          ghiChu: '—',
        },
        {
          stt: o + 3,
          chiSo: t('baoCaoSoChe.kpi.nsBinhQuanNguoiGio'),
          chiSoMobile: t('baoCaoSoChe.kpi.mobileNsBinhQuanNguoiGio'),
          dvt: t('baoCaoSoChe.kpi.dvt.perGio', { dvt: 'kg' }),
          giaTri: fmtNum(kpis.nsBinhQuanNguoiGio),
          ghiChu: '—',
        },
        {
          stt: o + 4,
          chiSo: t('baoCaoSoChe.kpi.soThungTp'),
          dvt: 'Thùng',
          giaTri: fmtNum(kpis.thungThanhPham),
          ghiChu: '—',
        },
        {
          stt: o + 5,
          chiSo: t('baoCaoSoChe.kpi.tongLuong'),
          input: variant === 'kpi' && !!control,
          dvt: t('baoCaoSoChe.kpi.dvt.tongLuong'),
          giaTri:
            variant === 'kpi' && control ? (
              <Controller
                name="tong_luong"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    value={field.value ?? 0}
                    onChange={field.onChange}
                    min={0}
                    compact
                    showZeroFormatted
                    className="text-right w-full"
                  />
                )}
              />
            ) : (
              fmtNum(kpis.tongLuong)
            ),
          ghiChu: '—',
        },
        {
          stt: o + 6,
          chiSo: t('baoCaoSoChe.kpi.chiPhiNcPerKg'),
          dvt: t('baoCaoSoChe.kpi.dvt.chiPhiPerKg'),
          giaTri: fmtNum(kpis.chiPhiNhanCongPerKg),
          ghiChu: '—',
        },
      ];
    },
    [control, kpis, kpiSttBase, t, variant]
  );

  const bcncBlock = (
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
      {variant === 'full' ? (
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Users size={16} className="text-cyan-600 shrink-0" />
          {t('baoCaoSoChe.bcnc.sectionTitle')}
        </div>
      ) : null}
      {!ngay || !idChiNhanh ? (
        <p className="text-xs text-muted-foreground">{t('baoCaoSoChe.bcnc.needNgayChiNhanh')}</p>
      ) : (
        <MetricTable headers={th} rows={bcncRows} />
      )}
    </div>
  );

  const kpiBlock = (
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
      {variant === 'full' ? (
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Calculator size={16} className="text-primary shrink-0" />
          {t('baoCaoSoChe.kpi.sectionTitle')}
        </div>
      ) : null}
      <MetricTable headers={th} rows={kpiRows} />
    </div>
  );

  if (variant === 'bcnc') return bcncBlock;
  if (variant === 'kpi') return kpiBlock;

  return (
    <div className="space-y-4">
      {bcncBlock}
      {kpiBlock}
    </div>
  );
};

export default BaoCaoSoCheBcncKpiReadout;
