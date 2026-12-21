import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight, Columns3, ListFilter, Save, Tractor } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import Textarea from '../../../../components/ui/Textarea';
import NumberInput from '../../../../components/ui/NumberInput';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import ColumnResizeHandle from '../../../../components/shared/column-header/ColumnResizeHandle';
import Tooltip from '../../../../components/ui/Tooltip';
import { useSubTableWidths, useSubTableWidthsStore } from '../../../../components/shared/sub-table/use-sub-table-widths';
import { saoChepVanBan } from '../../../../lib/clipboard';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { TRANG_THAI } from '../../../../lib/constants';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import type { ColumnConfig } from '../../../../store/createGenericStore';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import {
  KE_HOACH_NHAN_SU_TRUONG_SO,
  addCalendarDaysIso,
  dungBangKeHoachNhanSu,
  homNayYmd,
  laNgayYmdHopLe,
  locDongNhapThayDoi,
  locNhaSoChe,
  docFarmAn,
  tinhTongKeHoachNhanSu,
  type FarmSoCheNguon,
  type KeHoachNhanSuDong,
  type KeHoachNhanSuNhap,
  type KeHoachNhanSuTruongSo,
} from '../core/ke-hoach-nhan-su';
import { useThuHoachViewScope } from '../hooks/use-thu-hoach-view-scope';
import { useKeHoachNhanSuNgay, useLuuKeHoachNhanSu } from '../hooks/use-ke-hoach-nhan-su';
import ChonFarmDrawer from './ChonFarmDrawer';
import QuanLyFarmDrawer from './QuanLyFarmDrawer';

const FARM_AN_STORAGE_KEY = 'erp.ke-hoach-nhan-su.farm-an';
const WIDTHS_TABLE_KEY = 'thu-hoach.ke-hoach-nhan-su';

interface CotKeHoach {
  id: string;
  labelKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
}

/** Thứ tự + bề rộng mặc định/sàn/trần của từng cột bảng kế hoạch nhân sự. */
const COT_KE_HOACH: CotKeHoach[] = [
  { id: 'nha_so_che', labelKey: 'thuHoach.keHoachNhanSu.col.nhaSoChe', defaultWidth: 140, minWidth: 110, maxWidth: 260 },
  { id: 'tong_nhan_su', labelKey: 'thuHoach.keHoachNhanSu.col.tongNhanSu', defaultWidth: 110, minWidth: 84, maxWidth: 180 },
  { id: 'ton_dau_ngay', labelKey: 'thuHoach.keHoachNhanSu.col.tonDauNgay', defaultWidth: 96, minWidth: 72, maxWidth: 160 },
  { id: 'du_thu', labelKey: 'thuHoach.keHoachNhanSu.col.duThu', defaultWidth: 92, minWidth: 72, maxWidth: 160 },
  { id: 'sl_thu_thuc_te', labelKey: 'thuHoach.keHoachNhanSu.col.slThuThucTe', defaultWidth: 104, minWidth: 76, maxWidth: 160 },
  { id: 'chenh_lech_th', labelKey: 'thuHoach.keHoachNhanSu.col.chenhLechTh', defaultWidth: 104, minWidth: 76, maxWidth: 160 },
  { id: 'ns_dk_lam_viec', labelKey: 'thuHoach.keHoachNhanSu.col.nsDkLamViec', defaultWidth: 110, minWidth: 84, maxWidth: 180 },
  { id: 'ns_dam_bao_so_che', labelKey: 'thuHoach.keHoachNhanSu.col.nsDamBaoSoChe', defaultWidth: 132, minWidth: 90, maxWidth: 220 },
  { id: 'ns_kho', labelKey: 'thuHoach.keHoachNhanSu.col.nsKho', defaultWidth: 108, minWidth: 80, maxWidth: 180 },
  { id: 'ns_can_bo_sung', labelKey: 'thuHoach.keHoachNhanSu.col.nsCanBoSung', defaultWidth: 108, minWidth: 80, maxWidth: 180 },
  { id: 'ns_du', labelKey: 'thuHoach.keHoachNhanSu.col.nsDu', defaultWidth: 92, minWidth: 72, maxWidth: 180 },
  { id: 'tang_cuong_nsc', labelKey: 'thuHoach.keHoachNhanSu.col.tangCuongNsc', defaultWidth: 108, minWidth: 80, maxWidth: 180 },
  { id: 'tang_cuong_lo', labelKey: 'thuHoach.keHoachNhanSu.col.tangCuongLo', defaultWidth: 108, minWidth: 80, maxWidth: 180 },
  { id: 'nang_suat_sc', labelKey: 'thuHoach.keHoachNhanSu.col.nangSuatSc', defaultWidth: 108, minWidth: 80, maxWidth: 180 },
  { id: 'ghi_chu', labelKey: 'thuHoach.keHoachNhanSu.col.ghiChu', defaultWidth: 224, minWidth: 180, maxWidth: 600 },
];

function docFarmAnDaLuu(): string[] {
  try {
    return docFarmAn(localStorage.getItem(FARM_AN_STORAGE_KEY));
  } catch {
    return [];
  }
}

interface TrangThaiNhap {
  ngay: string;
  /** Khoá danh sách farm đang hiển thị — đổi farm thì dựng lại bảng. */
  khoa: string;
  dong: KeHoachNhanSuDong[];
  goc: KeHoachNhanSuNhap[];
}

const th =
  'px-2.5 py-2 text-xs font-semibold text-muted-foreground whitespace-nowrap border-b border-r border-border align-bottom';
const thL = cn(th, 'text-left');
const td = 'px-2.5 py-2 text-sm text-right tabular-nums whitespace-nowrap border-b border-r border-border/60';
const tdL = cn(td, 'text-left font-medium');
const colDinh = 'sticky left-0 z-[1] bg-card border-r border-border';

function soTuDong(n: number | null): string {
  return n == null ? '—' : formatNumberVN(n, { maxFractionDigits: 4 });
}

function soNhanSu(n: number): string {
  return formatNumberVN(n, { maxFractionDigits: 0 });
}

/** Ô nhập số nhân sự (nguyên, không âm). */
const OSoNhanSu: React.FC<{
  value: number;
  onChange: (v: number) => void;
  disabled: boolean;
  /** Cảnh báo khi có giá trị cần chú ý (vd. nhân sự dư > 0). */
  canhBao?: boolean;
}> = ({ value, onChange, disabled, canhBao = false }) => (
  <NumberInput
    value={value}
    onChange={onChange}
    min={0}
    max={999_999}
    maxFractionDigits={0}
    compact
    placeholder="—"
    disabled={disabled}
    className={cn(
      'h-9 text-right',
      canhBao
        ? 'bg-red-50 dark:bg-red-950/30 text-destructive font-semibold'
        : 'bg-amber-50/60 dark:bg-amber-950/20'
    )}
  />
);

/** Tab Kế hoạch nhân sự sơ chế: chọn ngày, xem bảng nhu cầu theo nhà sơ chế, nhập tay & lưu. */
const KeHoachNhanSuTab: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete } = useModulePermissionFromContext();
  const coQuyenLuu = canCreate || canUpdate;
  const confirm = useConfirmStore((s) => s.confirm);
  const { widths: widthsDaNhap, setWidth } = useSubTableWidths(WIDTHS_TABLE_KEY);
  const cot = useMemo<ColumnConfig[]>(
    () =>
      COT_KE_HOACH.map((c, i) => ({
        id: c.id,
        label: t(c.labelKey),
        visible: true,
        order: i,
        width: widthsDaNhap[c.id] ?? c.defaultWidth,
        minWidth: c.minWidth,
        maxWidth: c.maxWidth,
      })),
    [t, widthsDaNhap]
  );
  const tongBeRong = useMemo(
    () => cot.reduce((sum, c) => sum + (c.width ?? c.minWidth ?? 120), 0),
    [cot]
  );
  const resetColumnWidths = () => {
    useSubTableWidthsStore.getState().resetTable(WIDTHS_TABLE_KEY);
  };
  const [farmAn, setFarmAn] = useState<string[]>(docFarmAnDaLuu);
  const [moChonFarm, setMoChonFarm] = useState(false);
  const [moQuanLyFarm, setMoQuanLyFarm] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const ngayParam = searchParams.get('ngay');
  const ngay = laNgayYmdHopLe(ngayParam) ? ngayParam : homNayYmd();

  const doiNgay = (next: string) => {
    if (!laNgayYmdHopLe(next)) return;
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('ngay', next);
        return p;
      },
      { replace: true }
    );
  };

  const viewScope = useThuHoachViewScope();
  const { data: branches = [], isLoading: dangTaiChiNhanh } = useBranches();

  const allowed = useMemo(() => new Set(viewScope.allowedBranchIds.map(String)), [viewScope.allowedBranchIds]);
  const farmsTrongPhamVi = useMemo(
    () => branches.filter((b) => viewScope.viewAll || allowed.has(String(b.id))),
    [branches, viewScope.viewAll, allowed]
  );
  const farmsNguon = useMemo<FarmSoCheNguon[]>(
    () =>
      farmsTrongPhamVi.map((b) => ({
        id: String(b.id),
        ten: b.ten_chi_nhanh,
        co_so_che: b.co_so_che,
        trang_thai: b.trang_thai,
      })),
    [farmsTrongPhamVi]
  );
  const farmCoSoChe = useMemo(
    () => farmsNguon.filter((f) => f.trang_thai === TRANG_THAI.DANG_DUNG && f.co_so_che),
    [farmsNguon]
  );
  const nhaSoChe = useMemo(
    () => locNhaSoChe(farmsNguon, { viewAll: true, allowedIds: [], anIds: farmAn }),
    [farmsNguon, farmAn]
  );
  const khoaNhaSoChe = useMemo(() => nhaSoChe.map((f) => `${f.id}:${f.ten}`).join('|'), [nhaSoChe]);

  const dangChuanBi = viewScope.isLoading || dangTaiChiNhanh;
  const duLieu = useKeHoachNhanSuNgay(ngay, !dangChuanBi && nhaSoChe.length > 0);
  const data = duLieu.data;
  const [trangThai, setTrangThai] = useState<TrangThaiNhap | null>(null);
  const boNhap =
    trangThai && trangThai.ngay === ngay && trangThai.khoa === khoaNhaSoChe ? trangThai : null;

  // Ngày mới (hoặc lần đầu có dữ liệu / đổi danh sách farm): dựng bảng từ nguồn + phần nhập tay đã lưu.
  // Cùng ngày mà query tự tải lại (sau khi lưu) thì giữ bản nháp để không mất thao tác đang gõ.
  if (data && !boNhap) {
    setTrangThai({
      ngay,
      khoa: khoaNhaSoChe,
      dong: dungBangKeHoachNhanSu(nhaSoChe, data.duThu, data.bcsc, data.nhap),
      goc: data.nhap,
    });
  }

  const dong = useMemo(
    () => boNhap?.dong ?? (data ? dungBangKeHoachNhanSu(nhaSoChe, data.duThu, data.bcsc, data.nhap) : []),
    [boNhap?.dong, data, nhaSoChe]
  );
  const goc = useMemo(() => boNhap?.goc ?? data?.nhap ?? [], [boNhap?.goc, data?.nhap]);
  const tong = useMemo(() => tinhTongKeHoachNhanSu(dong), [dong]);
  const rowsCanLuu = useMemo(() => locDongNhapThayDoi(dong, goc), [dong, goc]);
  const coThayDoi = rowsCanLuu.length > 0;

  const luu = useLuuKeHoachNhanSu();

  const xinDoiNgay = (next: string) => {
    if (!laNgayYmdHopLe(next) || next === ngay) return;
    if (!coThayDoi) {
      doiNgay(next);
      return;
    }
    confirm({
      title: t('thuHoach.keHoachNhanSu.boThayDoiTitle'),
      message: t('thuHoach.keHoachNhanSu.boThayDoiMessage'),
      variant: 'warning',
      confirmText: t('common.discard'),
      cancelText: t('common.cancel'),
      onConfirm: () => doiNgay(next),
    });
  };

  const apDungChonFarm = (nextAn: string[]) => {
    const truoc = new Set(farmAn);
    const sau = new Set(nextAn);
    const doi = truoc.size !== sau.size || [...truoc].some((id) => !sau.has(id));
    if (!doi) {
      setMoChonFarm(false);
      return;
    }
    const ap = () => {
      setFarmAn(nextAn);
      try {
        localStorage.setItem(FARM_AN_STORAGE_KEY, JSON.stringify(nextAn));
      } catch {
        /* trình duyệt chặn bộ nhớ cục bộ — chỉ mất lựa chọn sau khi tải lại */
      }
      setTrangThai(null);
      setMoChonFarm(false);
    };
    if (!coThayDoi) {
      ap();
      return;
    }
    confirm({
      title: t('thuHoach.keHoachNhanSu.boThayDoiTitle'),
      message: t('thuHoach.keHoachNhanSu.boThayDoiChonFarm'),
      variant: 'warning',
      confirmText: t('common.discard'),
      cancelText: t('common.cancel'),
      onConfirm: ap,
    });
  };

  const moQuanLy = () => {
    if (!coThayDoi) {
      setMoQuanLyFarm(true);
      return;
    }
    confirm({
      title: t('thuHoach.keHoachNhanSu.boThayDoiTitle'),
      message: t('thuHoach.keHoachNhanSu.boThayDoiQuanLyFarm'),
      variant: 'warning',
      confirmText: t('common.discard'),
      cancelText: t('common.cancel'),
      onConfirm: () => {
        setTrangThai(null);
        setMoQuanLyFarm(true);
      },
    });
  };

  const capNhat = (id: string, patch: Partial<KeHoachNhanSuDong>) => {
    setTrangThai((prev) => {
      if (!prev || prev.ngay !== ngay) return prev;
      return {
        ...prev,
        dong: prev.dong.map((d) => (d.id_chi_nhanh === id ? { ...d, ...patch } : d)),
      };
    });
  };

  const luuThayDoi = async () => {
    if (!coQuyenLuu || !coThayDoi || luu.isPending) return;
    try {
      const daLuu = await luu.mutateAsync({ ngay, rows: rowsCanLuu });
      const map = new Map(daLuu.map((r) => [String(r.id_chi_nhanh), r]));
      setTrangThai((prev) => {
        if (!prev || prev.ngay !== ngay) return prev;
        return {
          ...prev,
          dong: prev.dong.map((d) => {
            const s = map.get(String(d.id_chi_nhanh));
            if (!s) return d;
            return {
              ...d,
              tong_nhan_su: s.tong_nhan_su,
              ns_dk_lam_viec: s.ns_dk_lam_viec,
              ns_dam_bao_so_che: s.ns_dam_bao_so_che,
              ns_kho: s.ns_kho,
              ns_can_bo_sung: s.ns_can_bo_sung,
              ns_du: s.ns_du,
              tang_cuong_nsc: s.tang_cuong_nsc,
              tang_cuong_lo: s.tang_cuong_lo,
              ghi_chu: s.ghi_chu ?? '',
            };
          }),
          goc: [...prev.goc.filter((g) => !map.has(String(g.id_chi_nhanh))), ...daLuu],
        };
      });
    } catch {
      /* hook đã hiện toast lỗi */
    }
  };

  const chepDongKeHoach = (d: KeHoachNhanSuDong) => {
    const giaTri = [
      d.ten_nha_so_che,
      soTuDong(d.ton_dau_ngay),
      soTuDong(d.du_thu),
      soTuDong(d.sl_thu_thuc_te),
      soTuDong(d.chenh_lech_th),
      ...KE_HOACH_NHAN_SU_TRUONG_SO.map((k) => soNhanSu(d[k])),
      soTuDong(d.nang_suat_sc),
      (d.ghi_chu ?? '').replace(/\n/g, ' '),
    ];
    void saoChepVanBan(giaTri.join('\t')).then((ok) => {
      if (ok) toast.success(t('common.copyRowSuccess'));
      else toast.error(t('common.copyFailed'));
    });
  };

  const renderBody = () => {
    if (dangChuanBi) {
      return <LoadingSpinnerWithText text={t('thuHoach.loading')} className="py-10" />;
    }
    if (farmCoSoChe.length === 0) {
      return <EmptyState title={t('thuHoach.keHoachNhanSu.empty')} />;
    }
    if (nhaSoChe.length === 0) {
      return (
        <EmptyState
          title={t('thuHoach.keHoachNhanSu.chonFarm.emptyChon')}
          action={
            <Button variant="outline" size="sm" onClick={() => setMoChonFarm(true)}>
              <ListFilter size={16} />
              <span className="ml-1">{t('thuHoach.keHoachNhanSu.chonFarm.button')}</span>
            </Button>
          }
        />
      );
    }
    if (duLieu.isError) {
      return <ErrorState onRetry={() => duLieu.refetch()} />;
    }
    if (!data) {
      return <LoadingSpinnerWithText text={t('thuHoach.loading')} className="py-10" />;
    }

    return (
      <div className="flex flex-col gap-3">
        <p className="text-caption text-muted-foreground">{t('thuHoach.keHoachNhanSu.hint')}</p>
        <div className={cn('overflow-x-auto rounded-lg border border-border transition-opacity', duLieu.isFetching && 'opacity-60')}>
          <table
            data-list-table="true"
            className="w-full border-collapse text-sm"
            style={{ minWidth: tongBeRong, width: '100%', tableLayout: 'fixed' }}
          >
            <colgroup>
              {cot.map((c) => (
                <col key={c.id} style={{ width: c.width }} />
              ))}
              <col />
            </colgroup>
            <thead className="bg-muted">
              <tr>
                {cot.map((c) => (
                  <th
                    key={c.id}
                    className={cn(
                      c.id === 'nha_so_che' ? thL : th,
                      c.id === 'nha_so_che' && 'sticky left-0 z-[2] bg-muted',
                      c.id === 'ns_dam_bao_so_che' && 'text-destructive',
                      'relative'
                    )}
                  >
                    {c.label}
                    <ColumnResizeHandle
                      col={c}
                      onResizeColumn={(id, width) => setWidth(id, width)}
                    />
                  </th>
                ))}
                <th className={th} aria-hidden />
              </tr>
            </thead>
            <tbody>
              {dong.map((d) => {
                const cl = d.chenh_lech_th;
                const mauCl =
                  cl == null
                    ? 'text-muted-foreground/60'
                    : cl > 0
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : cl < 0
                        ? 'text-destructive font-medium'
                        : '';
                return (
                  <tr
                    key={d.id_chi_nhanh}
                    className="hover:bg-muted/20"
                    onContextMenu={(e) => {
                      const tag = (e.target as HTMLElement).tagName;
                      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
                      e.preventDefault();
                      chepDongKeHoach(d);
                    }}
                  >
                    <td className={cn(tdL, colDinh, 'whitespace-nowrap')}>{d.ten_nha_so_che}</td>
                    <td className="p-1.5 border-b border-r border-border/60">
                      <OSoNhanSu
                        value={d.tong_nhan_su}
                        onChange={(v) => capNhat(d.id_chi_nhanh, { tong_nhan_su: v })}
                        disabled={!coQuyenLuu}
                      />
                    </td>
                    <td className={cn(td, 'bg-muted/20', d.ton_dau_ngay == null && 'text-muted-foreground/60')}>
                      {soTuDong(d.ton_dau_ngay)}
                    </td>
                    <td className={cn(td, 'bg-muted/20', d.du_thu == null && 'text-muted-foreground/60')}>
                      {soTuDong(d.du_thu)}
                    </td>
                    <td className={cn(td, 'bg-muted/20', d.sl_thu_thuc_te == null && 'text-muted-foreground/60')}>
                      {soTuDong(d.sl_thu_thuc_te)}
                    </td>
                    <td className={cn(td, 'bg-muted/20', mauCl)}>{soTuDong(cl)}</td>
                    {KE_HOACH_NHAN_SU_TRUONG_SO.filter((k) => k !== 'tong_nhan_su').map(
                      (k: KeHoachNhanSuTruongSo) => (
                        <td key={k} className="p-1.5 border-b border-r border-border/60">
                          <OSoNhanSu
                            value={d[k]}
                            onChange={(v) => capNhat(d.id_chi_nhanh, { [k]: v })}
                            disabled={!coQuyenLuu}
                            canhBao={k === 'ns_du' && d[k] > 0}
                          />
                        </td>
                      )
                    )}
                    <td className={cn(td, 'bg-muted/20', d.nang_suat_sc == null && 'text-muted-foreground/60')}>
                      {soTuDong(d.nang_suat_sc)}
                    </td>
                    <td className="p-1.5 border-b border-r border-border/60">
                      <Textarea
                        value={d.ghi_chu}
                        onChange={(e) => capNhat(d.id_chi_nhanh, { ghi_chu: e.target.value })}
                        disabled={!coQuyenLuu}
                        placeholder="—"
                        rows={1}
                        autoResize
                        aria-label={`${t('thuHoach.keHoachNhanSu.col.ghiChu')} ${d.ten_nha_so_che}`}
                        className="min-h-9 w-full min-w-0 py-1.5 leading-5 text-body-sm bg-amber-50/60 dark:bg-amber-950/20"
                      />
                    </td>
                    <td aria-hidden />
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/60 font-semibold">
                <td className={cn(tdL, 'sticky left-0 z-[1] bg-muted')}>
                  {t('thuHoach.keHoachNhanSu.tongCong')}
                </td>
                <td className={td}>{soNhanSu(tong.tong_nhan_su)}</td>
                <td className={td}>{soTuDong(tong.ton_dau_ngay)}</td>
                <td className={td}>{soTuDong(tong.du_thu)}</td>
                <td className={td}>{soTuDong(tong.sl_thu_thuc_te)}</td>
                <td
                  className={cn(
                    td,
                    tong.chenh_lech_th != null &&
                      tong.chenh_lech_th > 0 &&
                      'text-emerald-600 dark:text-emerald-400',
                    tong.chenh_lech_th != null && tong.chenh_lech_th < 0 && 'text-destructive'
                  )}
                >
                  {soTuDong(tong.chenh_lech_th)}
                </td>
                {KE_HOACH_NHAN_SU_TRUONG_SO.filter((k) => k !== 'tong_nhan_su').map((k) => (
                  <td
                    key={k}
                    className={cn(td, k === 'ns_du' && tong[k] > 0 && 'text-destructive bg-red-50 dark:bg-red-950/30')}
                  >
                    {soNhanSu(tong[k])}
                  </td>
                ))}
                <td className={td}>—</td>
                <td className="border-b border-r border-border/60 bg-muted/60" />
                <td aria-hidden className="bg-muted/60" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{t('thuHoach.keHoachNhanSu.title')}</h2>
          <p className="text-xs text-muted-foreground">{t('thuHoach.keHoachNhanSu.subtitle')}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t('thuHoach.keHoachNhanSu.ngayLamViec')}:{' '}
            <span className="font-semibold text-destructive tabular-nums">{formatYmdToDisplay(ngay)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {coThayDoi && (
            <span className="text-caption text-amber-600 dark:text-amber-400 mr-1">
              {t('thuHoach.keHoachNhanSu.coThayDoi')}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => xinDoiNgay(addCalendarDaysIso(ngay, -1))}
            aria-label={t('thuHoach.keHoachNhanSu.ngayTruoc')}
          >
            <ChevronLeft size={16} />
          </Button>
          <div className="relative w-[150px]">
            <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="date"
              value={ngay}
              onChange={(e) => xinDoiNgay(e.target.value)}
              aria-label={t('thuHoach.keHoachNhanSu.ngayLamViec')}
              className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => xinDoiNgay(addCalendarDaysIso(ngay, 1))}
            aria-label={t('thuHoach.keHoachNhanSu.ngaySau')}
          >
            <ChevronRight size={16} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => xinDoiNgay(homNayYmd())}
            disabled={ngay === homNayYmd()}
          >
            {t('thuHoach.keHoachNhanSu.homNay')}
          </Button>
          <Tooltip content={t('common.resetColumnWidths')} placement="bottom">
            <Button
              variant="outline"
              size="sm"
              onClick={resetColumnWidths}
              aria-label={t('common.resetColumnWidths')}
            >
              <Columns3 size={16} />
            </Button>
          </Tooltip>
          <Button
            size="sm"
            onClick={luuThayDoi}
            isLoading={luu.isPending}
            disabled={!coQuyenLuu || !coThayDoi}
          >
            <Save size={16} />
            <span className="ml-1">{t('common.save')}</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMoChonFarm(true)}
            disabled={farmCoSoChe.length === 0}
          >
            <ListFilter size={16} />
            <span className="ml-1">{t('thuHoach.keHoachNhanSu.chonFarm.button')}</span>
            <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-caption tabular-nums text-muted-foreground">
              {nhaSoChe.length}/{farmCoSoChe.length}
            </span>
          </Button>
          <span className="min-w-0 flex-1 truncate text-caption text-muted-foreground">
            {nhaSoChe.length > 0
              ? nhaSoChe.map((f) => f.ten).join(', ')
              : t('thuHoach.keHoachNhanSu.chonFarm.emptyChon')}
          </span>
          <Button variant="outline" size="sm" onClick={moQuanLy}>
            <Tractor size={16} />
            <span className="ml-1">{t('thuHoach.keHoachNhanSu.farm.manageButton')}</span>
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">{renderBody()}</div>

      {moChonFarm && (
        <ChonFarmDrawer
          farms={farmCoSoChe}
          anIds={farmAn}
          onApply={apDungChonFarm}
          onClose={() => setMoChonFarm(false)}
        />
      )}
      {moQuanLyFarm && (
        <QuanLyFarmDrawer
          farms={farmsTrongPhamVi}
          canCreate={canCreate && viewScope.viewAll}
          canUpdate={canUpdate}
          canDelete={canDelete}
          onClose={() => setMoQuanLyFarm(false)}
        />
      )}
    </div>
  );
};

export default KeHoachNhanSuTab;
