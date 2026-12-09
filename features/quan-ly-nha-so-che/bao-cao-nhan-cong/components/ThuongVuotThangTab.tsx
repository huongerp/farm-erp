import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, ChevronDown, ChevronRight, FileSpreadsheet, Lock, LockOpen, Printer } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { cn, formatDateTime, formatNumberVN, formatYmdToDisplay, nowTz } from '../../../../lib/utils';
import { getStatusBadgeClass } from '../../../../lib/status-badge';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import {
  bangThuongNgay,
  cacNgayCoDuLieu,
  docHeSo,
  lyDoChuaTinhVuot,
  quyVuotNgay,
  type DongLuongQlNt,
  type DongThuongThang,
} from '../core/thuong-vuot-thung';
import { tongThuongThang } from '../core/chot-thuong-thang';
import { laNgayYmdHopLe } from '../core/tong-hop-ngay';
import { duongDanInThuongThang } from '../core/preview-url';
import {
  useBangThuongThang,
  useChotThangMutation,
  useLuuHeSoLoiThang,
  useMoChotThangMutation,
  useNhaSoCheTrongPhamVi,
} from '../hooks/use-thuong-vuot';
import { useBaoCaoNhanCongPermissions } from '../hooks/use-bao-cao-nhan-cong-permissions';
import {
  chuoiDongQuyThang,
  exportThuongVuotNgayToXLSX,
  exportThuongVuotThangToXLSX,
  tinhQuyGoc,
  tongLuongQlNt,
} from '../utils/export-thuong-vuot-thang';
import ThuongVuotNgayBang from './ThuongVuotNgayBang';

const KI_TOI_DA = 2;
const th = 'px-3 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const thangHienTai = () => nowTz().format('YYYY-MM');
const homNay = () => nowTz().format('YYYY-MM-DD');
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
/** Số thùng quy đổi: 1 chữ số thập phân. */
const fmt1 = (v: number) => formatNumberVN(v, { maxFractionDigits: 1 });

/** Badge «QL» / «NT» của khối Quản lý · Nhóm trưởng. */
const BadgeNhomLuong: React.FC<{ d: DongLuongQlNt }> = ({ d }) => {
  const { t } = useTranslation();
  return (
    <span
      title={t(`baoCaoNhanCong.vuot.nhomLuong_${d.nhomLuong}`)}
      className={cn(
        'inline-flex shrink-0 items-center rounded-md border px-1.5 text-caption font-semibold',
        getStatusBadgeClass(d.nhomLuong === 'quan_ly' ? 'info' : 'waiting')
      )}
    >
      {t(`baoCaoNhanCong.vuot.nhomLuongNgan_${d.nhomLuong}`)}
    </span>
  );
};

/** Ô Ki: gõ «0,95» rồi rời ô / Enter mới lưu; trống = về 1. */
const OKi: React.FC<{ dong: DongThuongThang; disabled: boolean; onLuu: (ki: number | null) => void }> = ({ dong, disabled, onLuu }) => {
  const { t } = useTranslation();
  const [go, setGo] = useState<string | null>(null);
  const gia = go ?? String(dong.ki).replace('.', ',');
  const v = gia.trim() === '' ? 1 : docHeSo(gia);
  const loi = v == null || v > KI_TOI_DA;
  const xong = () => {
    if (go == null) return;
    setGo(null);
    if (!loi && v !== dong.ki) onLuu(v === 1 ? null : v);
  };
  if (disabled) return <span>{fmt2(dong.ki)}</span>;
  return (
    <input
      type="text"
      inputMode="decimal"
      value={gia}
      onChange={(e) => setGo(e.target.value)}
      onBlur={xong}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      onClick={(e) => e.stopPropagation()}
      aria-label={`${t('baoCaoNhanCong.vuot.colKi')} — ${dong.ho_ten}`}
      className={cn('h-10 sm:h-8 w-20 sm:w-16 rounded-md border bg-background px-1.5 text-right text-sm', loi ? 'border-rose-500' : 'border-border', dong.ki !== 1 && 'font-semibold text-amber-700 dark:text-amber-400')}
    />
  );
};

/**
 * Tab «Thưởng vượt tháng»: cộng thưởng vượt thùng từng ngày của mỗi công nhân trong tháng × Ki, kèm lương / tiền TC
 * theo đơn giá giờ. Chế độ «Ngày» (`?xem=ngay&ngay=yyyy-mm-dd`) cắt bảng tháng ra một ngày để đưa công nhân xem.
 */
const ThuongVuotThangTab: React.FC = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const thangParam = searchParams.get('thang');
  const xemNgay = searchParams.get('xem') === 'ngay';
  const ngayParam = searchParams.get('ngay');
  const ngay = laNgayYmdHopLe(ngayParam) ? ngayParam : homNay();
  const thang = xemNgay ? ngay.slice(0, 7) : thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const { options, scope, isLoading: dangTaiNha } = useNhaSoCheTrongPhamVi();
  const cnParam = searchParams.get('cn') ?? '';
  const idChiNhanh = options.some((o) => o.value === cnParam) ? cnParam : (options[0]?.value ?? '');
  const tenNhaSoChe = options.find((o) => o.value === idChiNhanh)?.label ?? '';

  const datParams = (doi: Record<string, string | null>) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(doi)) {
          if (v == null) p.delete(k);
          else p.set(k, v);
        }
        return p;
      },
      { replace: true }
    );
  const datParam = (k: string, v: string) => datParams({ [k]: v });

  const { canUpdate, canAdmin, canChotThuongThang, canMoChotThuongThang } = useBaoCaoNhanCongPermissions();
  const bang = useBangThuongThang(idChiNhanh, thang, scope);
  const { ds, dsQlNt, chot, caiDat } = bang;
  const daChot = chot != null;
  const coQuyenKi = (canUpdate || canAdmin) && !daChot;
  const luuKi = useLuuHeSoLoiThang();
  const chotM = useChotThangMutation();
  const moChotM = useMoChotThangMutation();
  const confirm = useConfirmStore((s) => s.confirm);
  const navigate = useNavigate();
  const [moRong, setMoRong] = useState<string | null>(null);

  const tong = useMemo(() => tongThuongThang(ds), [ds]);
  /** Cột «Số thùng» chỉ có nghĩa khi hệ số nhân thẳng số thùng từng người (cách tính `nhan_thang`). */
  const hienSoThung = bang.nhanThang;
  /** Số cột bảng tháng desktop (colSpan dòng chi tiết / khối QL · NT). */
  const soCot = hienSoThung ? 12 : 11;
  const tongQl = useMemo(() => tongLuongQlNt(dsQlNt), [dsQlNt]);
  const dsNgay = useMemo(() => bangThuongNgay(ds, ngay), [ds, ngay]);
  const nhanThangNgay = bang.caiDatNgay(ngay).cachTinh === 'nhan_thang';
  /** Quỹ gốc (trước hệ số) cho dòng quỹ khi nhân thẳng; tháng đã chốt không có KPI → null. */
  const quyGocThang = useMemo(
    () => (bang.nhanThang ? tinhQuyGoc(cacNgayCoDuLieu(ds), bang.kpiTheoNgay, bang.caiDatNgay) : null),
    [bang.nhanThang, ds, bang.kpiTheoNgay, bang.caiDatNgay]
  );
  /** Σ tiền (trước Ki) của mọi người theo ngày — «sau hệ số» ở mô tả quỹ ngày nhân thẳng. */
  const tienTheoNgay = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of ds) for (const n of d.ngay) m.set(n.ngay, (m.get(n.ngay) ?? 0) + n.tien);
    return m;
  }, [ds]);
  /** Xem ngày → cài đặt hiệu lực ngày đó; xem tháng → mốc hiện hành của tháng. */
  const caiDatGhiChu = xemNgay ? bang.caiDatNgay(ngay) : caiDat;
  /** Sang chế độ Ngày: tháng đang xem có hôm nay → hôm nay, không thì ngày cuối có dữ liệu. */
  const moXemNgay = (n?: string) => {
    const homNayYmd = homNay();
    const macDinh = homNayYmd.startsWith(thang) ? homNayYmd : (cacNgayCoDuLieu(ds).at(-1) ?? `${thang}-01`);
    datParams({ xem: 'ngay', ngay: n ?? macDinh });
  };
  const moXemThang = () => datParams({ xem: null, ngay: null, thang });
  /** Tóm tắt quỹ của một ngày từ KPI Báo cáo sơ chế (tháng đã chốt không tải KPI → «—»). */
  const moTaQuyNgay = (ngay: string) => {
    if (!bang.kpiTheoNgay) return '—';
    const kpi = bang.kpiTheoNgay.get(ngay);
    const cdNgay = bang.caiDatNgay(ngay);
    const quy = quyVuotNgay(kpi, cdNgay);
    if (!quy) {
      const lyDo = lyDoChuaTinhVuot(kpi);
      return t(lyDo === 'chuaCoDuBao' ? 'baoCaoNhanCong.vuot.quyNgayChuaCoDuBao' : lyDo === 'chuaCoThucTe' ? 'baoCaoNhanCong.vuot.quyNgayChuaCoThucTe' : 'baoCaoNhanCong.vuot.quyNgayChuaCo');
    }
    // Làm tròn theo kết quả đạt/không: 84,6% làm tròn thường thành 85 sẽ hiện «85% < 85%» → không đạt lấy floor, đạt không hiện dưới ngưỡng.
    const ns =
      quy.nsTyLe == null
        ? '—'
        : String(quy.datNs ? Math.max(Math.round(quy.nsTyLe), Math.ceil(cdNgay.nguongPct)) : Math.floor(quy.nsTyLe));
    const moTa = t(quy.datNs ? 'baoCaoNhanCong.vuot.quyNgayDat' : 'baoCaoNhanCong.vuot.quyNgayKhongDat', {
      vuot: formatNumberVN(quy.thungVuot, { maxFractionDigits: 2 }),
      donGia: formatNumberVN(cdNgay.donGia),
      tien: formatNumberVN(quy.quy),
      ns,
      nguong: formatNumberVN(cdNgay.nguongPct, { maxFractionDigits: 2 }),
    });
    // Nhân thẳng: hệ số nhân vào từng người nên tổng chi > quỹ — ghi thêm số thật chi ra.
    if (!quy.datNs || cdNgay.cachTinh !== 'nhan_thang') return moTa;
    return `${moTa} · ${t('baoCaoNhanCong.vuot.quyNgaySauHeSo', { tongChi: formatNumberVN(Math.round(tienTheoNgay.get(ngay) ?? 0)) })}`;
  };
  const isLoading = dangTaiNha || bang.isLoading;
  const thangHienThi = `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;

  const hoiChot = () =>
    confirm({
      title: t('baoCaoNhanCong.vuot.chotTieuDe', { thang: thangHienThi }),
      message: t('baoCaoNhanCong.vuot.chotNoiDung', {
        nhaSoChe: tenNhaSoChe,
        n: ds.length,
        tien: formatNumberVN(tong.tien),
      }),
      variant: 'warning',
      confirmText: t('baoCaoNhanCong.vuot.chotThang'),
      onConfirm: () => chotM.mutateAsync({ idChiNhanh, thang, caiDat, ds }).then(() => undefined),
    });
  const hoiMoChot = () =>
    confirm({
      title: t('baoCaoNhanCong.vuot.moChotTieuDe', { thang: thangHienThi }),
      message: t('baoCaoNhanCong.vuot.moChotNoiDung'),
      variant: 'danger',
      confirmText: t('baoCaoNhanCong.vuot.moChot'),
      onConfirm: () => moChotM.mutateAsync({ idChiNhanh, thang }).then(() => undefined),
    });

  const renderBody = () => {
    if (isLoading) return <LoadingSpinnerWithText text={t('baoCaoNhanCong.loading')} className="py-10" />;
    if (options.length === 0) return <EmptyState title={t('baoCaoNhanCong.vuot.chuaCoNhaSoChe')} />;
    if (bang.isError) return <ErrorState onRetry={bang.refetch} />;
    if (ds.length === 0) return <EmptyState title={t('baoCaoNhanCong.vuot.thangTrong')} />;
    if (xemNgay) {
      return (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm">
            <span className="text-muted-foreground">{t('baoCaoNhanCong.vuot.colQuyNgay')}: </span>
            <span className="font-medium">{moTaQuyNgay(ngay)}</span>
          </p>
          {dsNgay.length === 0 ? (
            <EmptyState title={t('baoCaoNhanCong.vuot.ngayTrong')} />
          ) : (
            <ThuongVuotNgayBang
              ds={dsNgay}
              isMobile={isMobile}
              isFetching={bang.isFetching}
              hienSoThung={nhanThangNgay}
            />
          )}
        </div>
      );
    }
    if (isMobile) {
      const o = (nhan: string, giaTri: string) => (
        <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
          <div className="text-caption text-muted-foreground">{nhan}</div>
          <div className="text-sm font-medium tabular-nums">{giaTri}</div>
        </div>
      );
      return (
        <div className={cn('flex flex-col gap-2.5 transition-opacity', bang.isFetching && 'opacity-60')}>
          {ds.map((d, i) => {
            const mo = moRong === d.khoa;
            return (
              <div key={d.khoa} className="bg-card rounded-xl border p-3.5">
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-2 text-left"
                  onClick={() => setMoRong(mo ? null : d.khoa)}
                  aria-expanded={mo}
                >
                  <span className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold">
                      {mo ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      {i + 1}. {d.ho_ten}
                    </span>
                    <span className="block text-caption text-muted-foreground">
                      {[d.vi_tri, d.chuyen.map((l) => t(`baoCaoNhanCong.chuyen.${l}`)).join(' · ')].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatNumberVN(d.tien)}
                  </span>
                </button>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(d.luong))}
                  {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(d.tienTc))}
                  {o(t('baoCaoNhanCong.vuot.colSoNgay'), String(d.soNgay))}
                  {o(t('baoCaoNhanCong.vuot.colGioTinh'), fmt2(d.gioCong))}
                  {hienSoThung && o(t('baoCaoNhanCong.vuot.colSoThung'), fmt1(d.thungVuotQuyDoi))}
                  {o(t('baoCaoNhanCong.vuot.colTruocKi'), formatNumberVN(Math.round(d.tienTruocKi)))}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-sm font-semibold">
                  <span>{t('baoCaoNhanCong.vuot.colTongThuNhap')}</span>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(d.tongThuNhap)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-caption text-muted-foreground">{t('baoCaoNhanCong.vuot.colKi')}</span>
                  <OKi
                    dong={d}
                    disabled={!coQuyenKi}
                    onLuu={(ki) => luuKi.mutate({ idChiNhanh, thang, khoa: d.khoa, hoTen: d.ho_ten, idNhanVien: d.id_nhan_vien, heSoLoi: ki })}
                  />
                </div>
                {mo && (
                  <div className="mt-2.5 flex flex-col gap-1.5 border-t border-border/60 pt-2.5">
                    {d.ngay.map((n, j) => (
                      <div key={j} className="rounded-lg bg-muted/30 px-2.5 py-1.5 text-caption">
                        <div className="flex items-center justify-between gap-2 font-medium">
                          <span>
                            <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => moXemNgay(n.ngay)}>
                              {formatYmdToDisplay(n.ngay)}
                            </button>{' '}
                            · {t(`baoCaoNhanCong.chuyen.${n.loai_chuyen}`)} · {n.soNhom === 0 ? t('baoCaoNhanCong.preview.chuaChiaNhom') : t('baoCaoNhanCong.nsNhom.nhomN', { n: n.soNhom })}
                          </span>
                          <span className="tabular-nums">{formatNumberVN(Math.round(n.tien))}</span>
                        </div>
                        <div className="text-muted-foreground">{moTaQuyNgay(n.ngay)}</div>
                        <div className="tabular-nums text-muted-foreground">
                          {t('baoCaoNhanCong.vuot.colGioTinh')}: {fmt2(n.gioCong)}
                        </div>
                        <div className="tabular-nums text-muted-foreground">
                          {t('baoCaoNhanCong.vuot.colLuong')}: {formatNumberVN(Math.round(n.luong ?? 0))} · {t('baoCaoNhanCong.vuot.colTienTc')}: {formatNumberVN(Math.round(n.tienTc ?? 0))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <div className="rounded-xl border bg-muted/60 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{t('baoCaoNhanCong.vuot.tongCongNhan', { n: ds.length })}</span>
              <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumberVN(tong.tien)}</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(tong.luong))}
              {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(tong.tienTc))}
              {o(t('baoCaoNhanCong.vuot.colTongThuNhap'), formatNumberVN(tong.tongThuNhap))}
              {o(t('baoCaoNhanCong.vuot.colGioTinh'), fmt2(tong.gio))}
              {hienSoThung && o(t('baoCaoNhanCong.vuot.colSoThung'), fmt1(tong.thung))}
              {o(t('baoCaoNhanCong.vuot.colTruocKi'), formatNumberVN(Math.round(tong.truocKi)))}
            </div>
          </div>
          {dsQlNt.length > 0 && (
            <>
              <h3 className="m-0 mt-2 text-caption sm:text-xs font-semibold uppercase tracking-wide text-primary">{t('baoCaoNhanCong.vuot.khoiQlNt')}</h3>
              {dsQlNt.map((d, i) => (
                <div key={d.khoa} className="bg-card rounded-xl border p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <span className="truncate">
                          {i + 1}. {d.ho_ten}
                        </span>
                        <BadgeNhomLuong d={d} />
                      </span>
                      {d.vi_tri && <span className="block text-caption text-muted-foreground">{d.vi_tri}</span>}
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{formatNumberVN(d.tong)}</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(d.luong))}
                    {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(d.tienTc))}
                    {o(t('baoCaoNhanCong.vuot.colSoNgay'), String(d.soNgay))}
                    {o(t('baoCaoNhanCong.vuot.colGioCong'), fmt2(d.gioLam))}
                    {o(t('baoCaoNhanCong.vuot.colGioTc'), fmt2(d.gioTc))}
                  </div>
                </div>
              ))}
              <div className="rounded-xl border bg-muted/60 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{t('baoCaoNhanCong.vuot.congQlNt')}</span>
                  <span className="text-sm font-semibold tabular-nums">{formatNumberVN(tongQl.tong)}</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(tongQl.luong))}
                  {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(tongQl.tienTc))}
                </div>
              </div>
              <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t('baoCaoNhanCong.vuot.tongCongTatCa')}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{formatNumberVN(tong.tongThuNhap + tongQl.tong)}</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {o(t('baoCaoNhanCong.vuot.colLuong'), formatNumberVN(tong.luong + tongQl.luong))}
                  {o(t('baoCaoNhanCong.vuot.colTienTc'), formatNumberVN(tong.tienTc + tongQl.tienTc))}
                </div>
              </div>
            </>
          )}
        </div>
      );
    }
    return (
      <div className={cn('overflow-x-auto rounded-lg border border-border transition-opacity', bang.isFetching && 'opacity-60')}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className={cn(th, 'text-left w-10')}>{t('baoCaoNhanCong.vuot.colStt')}</th>
              <th className={cn(th, 'text-left sticky left-0 z-[1] bg-muted min-w-[10rem]')}>{t('baoCaoNhanCong.nsNhom.colHoTen')}</th>
              <th className={cn(th, 'text-left')}>{t('baoCaoNhanCong.vuot.colViTri')}</th>
              <th className={th}>{t('baoCaoNhanCong.vuot.colLuong')}</th>
              <th className={th}>{t('baoCaoNhanCong.vuot.colTienTc')}</th>
              <th className={th}>{t('baoCaoNhanCong.vuot.colSoNgay')}</th>
              <th className={th}>{t('baoCaoNhanCong.vuot.colGioTinh')}</th>
              {hienSoThung && (
                <th className={th} title={t('baoCaoNhanCong.vuot.colSoThungHint')}>
                  {t('baoCaoNhanCong.vuot.colSoThung')}
                </th>
              )}
              <th className={th}>{t('baoCaoNhanCong.vuot.colTruocKi')}</th>
              <th className={th} title={t('baoCaoNhanCong.vuot.kiHint')}>{t('baoCaoNhanCong.vuot.colKi')}</th>
              <th className={cn(th, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{t('baoCaoNhanCong.vuot.colThuong')}</th>
              <th className={cn(th, 'font-semibold')}>{t('baoCaoNhanCong.vuot.colTongThuNhap')}</th>
            </tr>
          </thead>
          <tbody>
            {ds.map((d, i) => {
              const mo = moRong === d.khoa;
              return (
                <React.Fragment key={d.khoa}>
                  <tr className="border-b border-border/60 cursor-pointer hover:bg-muted/30" onClick={() => setMoRong(mo ? null : d.khoa)}>
                    <td className={cn(td, 'text-left text-muted-foreground')}>{i + 1}</td>
                    <td className="px-3 py-2 sticky left-0 z-[1] bg-card">
                      <span className="inline-flex items-center gap-1 font-medium">
                        {mo ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        {d.ho_ten}
                      </span>
                      <span className="block text-caption text-muted-foreground">{d.chuyen.map((l) => t(`baoCaoNhanCong.chuyen.${l}`)).join(' · ')}</span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{d.vi_tri ?? '—'}</td>
                    <td className={td}>{formatNumberVN(d.luong)}</td>
                    <td className={td}>{formatNumberVN(d.tienTc)}</td>
                    <td className={td}>{d.soNgay}</td>
                    <td className={td}>{fmt2(d.gioCong)}</td>
                    {hienSoThung && <td className={td}>{fmt1(d.thungVuotQuyDoi)}</td>}
                    <td className={td}>{formatNumberVN(Math.round(d.tienTruocKi))}</td>
                    <td className={td}>
                      <OKi
                        dong={d}
                        disabled={!coQuyenKi}
                        onLuu={(ki) => luuKi.mutate({ idChiNhanh, thang, khoa: d.khoa, hoTen: d.ho_ten, idNhanVien: d.id_nhan_vien, heSoLoi: ki })}
                      />
                    </td>
                    <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(d.tien)}</td>
                    <td className={cn(td, 'font-semibold')}>{formatNumberVN(d.tongThuNhap)}</td>
                  </tr>
                  {mo && (
                    <tr className="bg-muted/20">
                      <td />
                      <td colSpan={soCot - 1} className="px-3 py-2">
                        <table className="text-xs">
                          <thead className="text-muted-foreground">
                            <tr>
                              <th className="pr-4 text-left font-medium">{t('baoCaoNhanCong.vuot.colNgay')}</th>
                              <th className="pr-4 text-left font-medium">{t('baoCaoNhanCong.nsNhom.colChuyen')}</th>
                              <th className="pr-4 text-left font-medium">{t('baoCaoNhanCong.nsNhom.colNhom')}</th>
                              <th className="pr-4 text-left font-medium">{t('baoCaoNhanCong.vuot.colQuyNgay')}</th>
                              <th className="pr-4 text-right font-medium">{t('baoCaoNhanCong.vuot.colGioTinh')}</th>
                              <th className="pr-4 text-right font-medium">{t('baoCaoNhanCong.vuot.colLuong')}</th>
                              <th className="pr-4 text-right font-medium">{t('baoCaoNhanCong.vuot.colTienTc')}</th>
                              <th className="text-right font-medium">{t('baoCaoNhanCong.vuot.colTruocKi')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {d.ngay.map((n, j) => (
                              <tr key={j}>
                                <td className="pr-4">
                                  <button
                                    type="button"
                                    className="text-primary underline-offset-2 hover:underline"
                                    title={t('baoCaoNhanCong.vuot.xemNgayNay')}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moXemNgay(n.ngay);
                                    }}
                                  >
                                    {formatYmdToDisplay(n.ngay)}
                                  </button>
                                </td>
                                <td className="pr-4">{t(`baoCaoNhanCong.chuyen.${n.loai_chuyen}`)}</td>
                                <td className="pr-4">{n.soNhom === 0 ? t('baoCaoNhanCong.preview.chuaChiaNhom') : t('baoCaoNhanCong.nsNhom.nhomN', { n: n.soNhom })}</td>
                                <td className="pr-4">{moTaQuyNgay(n.ngay)}</td>
                                <td className="pr-4 text-right tabular-nums">{fmt2(n.gioCong)}</td>
                                <td className="pr-4 text-right tabular-nums">{formatNumberVN(Math.round(n.luong ?? 0))}</td>
                                <td className="pr-4 text-right tabular-nums">{formatNumberVN(Math.round(n.tienTc ?? 0))}</td>
                                <td className="text-right tabular-nums">{formatNumberVN(Math.round(n.tien))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
          {/* Dòng tổng công nhân để trong tbody (không tfoot) để khối QL · NT nằm ngay dưới nó. */}
          <tbody>
            <tr className="bg-muted/60 font-semibold">
              <td className="px-3 py-2" />
              <td className="px-3 py-2 sticky left-0 z-[1] bg-muted" colSpan={2}>
                {t('baoCaoNhanCong.vuot.tongCongNhan', { n: ds.length })}
              </td>
              <td className={td}>{formatNumberVN(tong.luong)}</td>
              <td className={td}>{formatNumberVN(tong.tienTc)}</td>
              <td />
              <td className={td}>{fmt2(tong.gio)}</td>
              {hienSoThung && <td className={td}>{fmt1(tong.thung)}</td>}
              <td className={td}>{formatNumberVN(Math.round(tong.truocKi))}</td>
              <td />
              <td className={cn(td, 'text-emerald-600 dark:text-emerald-400')}>{formatNumberVN(tong.tien)}</td>
              <td className={td}>{formatNumberVN(tong.tongThuNhap)}</td>
            </tr>
          </tbody>
          {dsQlNt.length > 0 && (
            <>
              <tbody>
                <tr>
                  <td className="px-3 pt-4 pb-1.5 text-left text-caption sm:text-xs font-semibold uppercase tracking-wide text-primary" colSpan={soCot}>
                    {t('baoCaoNhanCong.vuot.khoiQlNt')}
                  </td>
                </tr>
                {dsQlNt.map((d, i) => (
                  <tr key={d.khoa} className="border-b border-border/60">
                    <td className={cn(td, 'text-left text-muted-foreground')}>{i + 1}</td>
                    <td className="px-3 py-2 sticky left-0 z-[1] bg-card font-medium">{d.ho_ten}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <BadgeNhomLuong d={d} />
                        {d.vi_tri}
                      </span>
                    </td>
                    <td className={td}>{formatNumberVN(d.luong)}</td>
                    <td className={td}>{formatNumberVN(d.tienTc)}</td>
                    <td className={td}>{d.soNgay}</td>
                    <td className={td} title={`${t('baoCaoNhanCong.vuot.colGioCong')}: ${fmt2(d.gioLam)} · ${t('baoCaoNhanCong.vuot.colGioTc')}: ${fmt2(d.gioTc)}`}>
                      {fmt2(d.gioLam + d.gioTc)}
                    </td>
                    {hienSoThung && <td className={cn(td, 'text-muted-foreground')}>—</td>}
                    <td className={cn(td, 'text-muted-foreground')}>—</td>
                    <td className={cn(td, 'text-muted-foreground')}>—</td>
                    <td className={cn(td, 'text-muted-foreground')}>—</td>
                    <td className={cn(td, 'font-semibold')}>{formatNumberVN(d.tong)}</td>
                  </tr>
                ))}
                <tr className="bg-muted/60 font-semibold">
                  <td className="px-3 py-2" />
                  <td className="px-3 py-2 sticky left-0 z-[1] bg-muted" colSpan={2}>
                    {t('baoCaoNhanCong.vuot.congQlNt')}
                  </td>
                  <td className={td}>{formatNumberVN(tongQl.luong)}</td>
                  <td className={td}>{formatNumberVN(tongQl.tienTc)}</td>
                  <td colSpan={soCot - 6} />
                  <td className={td}>{formatNumberVN(tongQl.tong)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-muted font-bold">
                  <td className="px-3 py-2" />
                  <td className="px-3 py-2 sticky left-0 z-[1] bg-muted" colSpan={2}>
                    {t('baoCaoNhanCong.vuot.tongCongTatCa')}
                  </td>
                  <td className={td}>{formatNumberVN(tong.luong + tongQl.luong)}</td>
                  <td className={td}>{formatNumberVN(tong.tienTc + tongQl.tienTc)}</td>
                  <td colSpan={soCot - 6} />
                  <td className={td}>{formatNumberVN(tong.tongThuNhap + tongQl.tong)}</td>
                </tr>
              </tfoot>
            </>
          )}
        </table>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <div className="inline-flex h-9 rounded-lg border border-border/60 bg-muted/40 p-0.5" role="tablist" aria-label={t('baoCaoNhanCong.vuot.cheDoXem')}>
            {([
              ['thang', t('baoCaoNhanCong.vuot.xemThang')],
              ['ngay', t('baoCaoNhanCong.vuot.xemNgay')],
            ] as const).map(([k, nhan]) => {
              const chon = (k === 'ngay') === xemNgay;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={chon}
                  onClick={() => (k === 'ngay' ? !xemNgay && moXemNgay() : xemNgay && moXemThang())}
                  className={cn('rounded-md px-3 text-sm font-medium', chon ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                >
                  {nhan}
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-[160px]">
            <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            {xemNgay ? (
              <input
                type="date"
                value={ngay}
                onChange={(e) => laNgayYmdHopLe(e.target.value) && datParam('ngay', e.target.value)}
                aria-label={t('baoCaoNhanCong.vuot.colNgay')}
                className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            ) : (
              <input
                type="month"
                value={thang}
                onChange={(e) => e.target.value && datParam('thang', e.target.value)}
                aria-label={t('baoCaoNhanCong.vuot.thang')}
                className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            )}
          </div>
          {options.length > 0 && (
            <div className="w-full sm:w-64">
              <Select options={options} value={idChiNhanh} onChange={(e) => datParam('cn', e.target.value)} aria-label={t('baoCaoNhanCong.vuot.nhaSoChe')} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!xemNgay && !daChot && canChotThuongThang && (
            <Button type="button" size="sm" disabled={ds.length === 0 || isLoading || chotM.isPending} onClick={hoiChot}>
              <Lock size={14} className="mr-1.5" />
              {t('baoCaoNhanCong.vuot.chotThang')}
            </Button>
          )}
          {!xemNgay && daChot && canMoChotThuongThang && (
            <Button type="button" variant="outline" size="sm" disabled={moChotM.isPending} onClick={hoiMoChot}>
              <LockOpen size={14} className="mr-1.5" />
              {t('baoCaoNhanCong.vuot.moChot')}
            </Button>
          )}
          {(xemNgay ? dsNgay.length > 0 : ds.length > 0) && idChiNhanh !== '' && (
            <Button type="button" variant="outline" size="sm" onClick={() => navigate(duongDanInThuongThang(idChiNhanh, thang, xemNgay ? ngay : undefined))}>
              <Printer size={14} className="mr-1.5" />
              {t('baoCaoNhanCong.vuot.inBangThuong')}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={xemNgay ? dsNgay.length === 0 : ds.length === 0}
            onClick={() =>
              void (xemNgay
                ? exportThuongVuotNgayToXLSX({
                    ds: dsNgay,
                    ngay,
                    tenNhaSoChe,
                    caiDat: bang.caiDatNgay(ngay),
                    nhanThang: nhanThangNgay,
                    quyGoc: nhanThangNgay ? tinhQuyGoc([ngay], bang.kpiTheoNgay, bang.caiDatNgay) : null,
                  })
                : exportThuongVuotThangToXLSX({
                    ds,
                    thang,
                    tenNhaSoChe,
                    caiDat,
                    nhieuDonGia: bang.nhieuDonGia,
                    nhanThang: bang.nhanThang,
                    quyGoc: quyGocThang,
                    dsQlNt,
                  }))
            }
          >
            <FileSpreadsheet size={14} className="mr-1.5" />
            {t('baoCaoNhanCong.vuot.xuatExcel')}
          </Button>
        </div>
      </div>
      {daChot && (
        <p className="shrink-0 m-0 mx-4 mt-3 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Lock size={14} className="shrink-0" />
          {t('baoCaoNhanCong.vuot.daChotBoi', {
            nguoi: chot.nguoiChot ?? '—',
            luc: formatDateTime(chot.tgChot),
          })}
        </p>
      )}
      {!daChot && idChiNhanh !== '' && !isLoading && caiDat.donGiaGioCong === 0 && caiDat.donGiaGioTc === 0 && (
        <p className="shrink-0 m-0 mx-4 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {t('baoCaoNhanCong.vuot.chuaCaiDonGiaGio')}
        </p>
      )}
      <p className="shrink-0 m-0 px-4 pt-2 text-caption text-muted-foreground">
        {t(caiDatGhiChu.cachTinh === 'siet_chuyen' ? 'baoCaoNhanCong.vuot.ghiChuSietChuyen' : xemNgay ? 'baoCaoNhanCong.vuot.ghiChuNgay' : 'baoCaoNhanCong.vuot.ghiChuThang', {
          nguongPct: formatNumberVN(caiDatGhiChu.nguongPct, { maxFractionDigits: 2 }),
          donGia: formatNumberVN(caiDatGhiChu.donGia),
          donGiaGioCong: formatNumberVN(caiDatGhiChu.donGiaGioCong),
          donGiaGioTc: formatNumberVN(caiDatGhiChu.donGiaGioTc),
        })}
      </p>
      {!xemNgay && ds.length > 0 && (
        <p className="shrink-0 m-0 px-4 pt-1 text-caption text-muted-foreground">
          {chuoiDongQuyThang(tong, caiDat.donGia, bang.nhieuDonGia, bang.nhanThang, quyGocThang)}
        </p>
      )}
      <div className="flex-1 min-h-0 overflow-auto p-4">{renderBody()}</div>
    </div>
  );
};

export default ThuongVuotThangTab;
