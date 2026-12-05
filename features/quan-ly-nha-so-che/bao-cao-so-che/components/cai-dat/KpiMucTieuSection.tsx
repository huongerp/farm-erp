import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Save, Target } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import Input from '../../../../../components/ui/Input';
import { useIsMobile } from '../../../../../lib/hooks/use-is-mobile';
import { cn, formatDate, formatNumberVN, getTodayISO } from '../../../../../lib/utils';
import { useConfirmStore } from '../../../../../store/useConfirmStore';
import { parseHeSo } from '../../core/he-so-quy-doi';
import { BCSC_KPI_THUONG_PRESETS } from '../../core/kpi-thuong-presets';
import { banCaiDatCuaFarm, docDanhSachPhamCap, mucTieuKpiTheoNgay, phamCapXuatKhauDeLuu } from '../../core/kpi-muc-tieu-cai-dat';
import { BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH, chuanHoaTenPhamCap } from '../../core/bcsc-kpi';
import { PHAM_CAP_PRESETS } from '../../core/pham-cap';
import { BCSC_XUAT_KHAU } from '../../core/kpi-thuong-cong-thuc';
import { useKpiMucTieuCaiDat, useLuuKpiMucTieu } from '../../hooks/use-kpi-muc-tieu';
import { demPhieuAnhHuong } from '../../services/kpi-muc-tieu.service';

const hienSo = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','));

/** Ô trống = không cài dòng đó (null); sai / ≤ 0 = undefined (lỗi nhập). */
function docMucTieu(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  const n = parseHeSo(text);
  return n != null && n > 0 ? n : undefined;
}

/** Như `docMucTieu` nhưng cho phần trăm 0–100 (ngưỡng nhận cả 0). */
function docPhanTram(text: string, choPhepKhong: boolean): number | null | undefined {
  if (text.trim() === '') return null;
  const n = parseHeSo(text);
  if (n == null || n > 100) return undefined;
  return choPhepKhong ? (n >= 0 ? n : undefined) : n > 0 ? n : undefined;
}

const hienSoBang = (v: number | string | null | undefined, macDinh?: number) =>
  v != null && v !== '' ? formatNumberVN(Number(v)) : macDinh != null ? `${formatNumberVN(macDinh)}*` : '—';

/** Tên phẩm cấp hiện trong bảng lịch sử: null = mặc định (có dấu *). */
const hienPhamCap = (v: string[] | null | undefined) => {
  const ds = docDanhSachPhamCap(v);
  return ds ? ds.join(', ') : `${BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH.join(', ')}*`;
};

interface Props {
  idChiNhanh: string;
  /** Mọi farm đang dùng — cho ô «Áp dụng cho tất cả farm». */
  tatCaFarmIds: string[];
  tenFarm: (id: string) => string;
  /** Chỉ super admin (`is_super_admin`) mới sửa. */
  coQuyen: boolean;
}

/**
 * Mục tiêu KPI theo farm × ngày hiệu lực (dòng Năng suất sơ chế, Tỷ lệ nải chuỗi lỗi, Số lượng thùng xuất khẩu
 * + ngưỡng có thưởng).
 * Lưu → ghi bản cài đặt + tính lại các phiếu đã lưu trong khoảng hiệu lực (hỏi xác nhận kèm số phiếu).
 */
const KpiMucTieuSection: React.FC<Props> = ({ idChiNhanh, tatCaFarmIds, tenFarm, coQuyen }) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const k = (s: string, o?: Record<string, unknown>) => t(`baoCaoSoChe.caiDatKpi.${s}`, o);
  const { data: caiDat = [], isPending } = useKpiMucTieuCaiDat();
  const luu = useLuuKpiMucTieu();
  const confirm = useConfirmStore((s) => s.confirm);

  const homNay = getTodayISO();
  const dangApDung = useMemo(() => mucTieuKpiTheoNgay(caiDat, idChiNhanh, homNay), [caiDat, idChiNhanh, homNay]);
  const lichSu = useMemo(() => [...banCaiDatCuaFarm(caiDat, idChiNhanh)].reverse(), [caiDat, idChiNhanh]);

  const [nangSuatText, setNangSuatText] = useState<string | null>(null);
  const [loiText, setLoiText] = useState<string | null>(null);
  const [xkText, setXkText] = useState<string | null>(null);
  const [nguongXkText, setNguongXkText] = useState<string | null>(null);
  /** null = chưa tick gì → theo bản đang áp (chưa có → Nải + CP). */
  const [phamCapChon, setPhamCapChon] = useState<string[] | null>(null);
  const [apDungTu, setApDungTu] = useState(homNay);
  const [tatCaFarm, setTatCaFarm] = useState(false);
  const [dangDem, setDangDem] = useState(false);

  // Chưa gõ gì → hiện mục tiêu đang áp của farm (đổi farm thì tự đổi theo).
  const nsText = nangSuatText ?? hienSo(dangApDung?.nangSuat);
  const lText = loiText ?? hienSo(dangApDung?.loi);
  const ns = docMucTieu(nsText);
  const loi = docMucTieu(lText);
  const loiNs = ns === undefined;
  const loiLoi = loi === undefined;
  const xText = xkText ?? hienSo(dangApDung?.xuatKhau);
  const ngText = nguongXkText ?? hienSo(dangApDung?.nguongXuatKhau);
  const xk = docPhanTram(xText, false);
  const nguongXk = docPhanTram(ngText, true);
  const loiXk = xk === undefined;
  const loiNguongXk = nguongXk === undefined;
  const nguongVuotMucTieu =
    !loiXk && !loiNguongXk && (nguongXk ?? BCSC_XUAT_KHAU.nguongThucTePct) > (xk ?? BCSC_XUAT_KHAU.mucTieuPct);
  // Ô tick: 6 phẩm cấp mặc định + tên lạ đã cài trước đó (nếu có).
  const phamCapDangChon = phamCapChon ?? dangApDung?.phamCapXuatKhau ?? [...BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH];
  const tapDangChon = new Set(phamCapDangChon.map(chuanHoaTenPhamCap));
  const phamCapLuaChon = [
    ...PHAM_CAP_PRESETS.map((p) => p.ten),
    ...phamCapDangChon.filter((ten) => !PHAM_CAP_PRESETS.some((p) => chuanHoaTenPhamCap(p.ten) === chuanHoaTenPhamCap(ten))),
  ];
  const togglePhamCap = (ten: string, chon: boolean) => {
    const key = chuanHoaTenPhamCap(ten);
    // Giữ thứ tự theo danh sách lựa chọn.
    setPhamCapChon(
      phamCapLuaChon.filter((t) => (chuanHoaTenPhamCap(t) === key ? chon : tapDangChon.has(chuanHoaTenPhamCap(t))))
    );
  };
  const loiPhamCap = tapDangChon.size === 0;
  const phamCapLuu = phamCapXuatKhauDeLuu(phamCapDangChon);
  const thieuSo = ns == null && loi == null && xk == null && nguongXk == null && phamCapLuu == null;
  const coLoi = loiNs || loiLoi || loiXk || loiNguongXk || nguongVuotMucTieu || loiPhamCap || thieuSo || !apDungTu;

  const handleLuu = async () => {
    if (!coQuyen || coLoi || ns === undefined || loi === undefined || xk === undefined || nguongXk === undefined) return;
    const farmIds = tatCaFarm ? tatCaFarmIds : [idChiNhanh];
    setDangDem(true);
    let soPhieu: number;
    try {
      soPhieu = await demPhieuAnhHuong(caiDat, farmIds, apDungTu);
    } catch (e) {
      toast.error((e as Error).message);
      return;
    } finally {
      setDangDem(false);
    }
    confirm({
      title: k('xacNhanTitle'),
      variant: 'warning',
      message: k('xacNhanMessage', {
        farm: tatCaFarm ? k('tatCaFarmSo', { so: farmIds.length }) : tenFarm(idChiNhanh),
        ngay: formatDate(apDungTu),
        soPhieu,
      }),
      confirmText: k('xacNhanNut'),
      onConfirm: async () => {
        await luu.mutateAsync({
          caiDat,
          idChiNhanhList: farmIds,
          apDungTu,
          nangSuat: ns,
          loi,
          xuatKhau: xk,
          nguongXuatKhau: nguongXk,
          phamCapXuatKhau: phamCapLuu,
        });
        setNangSuatText(null);
        setLoiText(null);
        setXkText(null);
        setNguongXkText(null);
        setPhamCapChon(null);
      },
    });
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex items-center gap-2">
        <Target size={16} className="text-primary" aria-hidden />
        <h3 className="m-0 text-sm font-semibold">{k('title')}</h3>
      </div>
      <p className="m-0 text-xs text-muted-foreground">{k('goiY')}</p>
      {!coQuyen ? <p className="m-0 text-xs text-muted-foreground">{k('chiSuperAdmin')}</p> : null}

      {isPending ? (
        <p className="text-sm text-muted-foreground">{t('baoCaoSoChe.loading')}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label={`${BCSC_KPI_THUONG_PRESETS[0].ten_hang_muc} (${BCSC_KPI_THUONG_PRESETS[0].don_vi_tinh})`}
              inputMode="decimal"
              value={nsText}
              onChange={(e) => setNangSuatText(e.target.value)}
              placeholder="3,5"
              disabled={!coQuyen}
              className={cn('text-right tabular-nums', loiNs && 'border-rose-500')}
            />
            <Input
              label={`${BCSC_KPI_THUONG_PRESETS[1].ten_hang_muc} (${BCSC_KPI_THUONG_PRESETS[1].don_vi_tinh})`}
              inputMode="decimal"
              value={lText}
              onChange={(e) => setLoiText(e.target.value)}
              placeholder="1"
              disabled={!coQuyen}
              className={cn('text-right tabular-nums', loiLoi && 'border-rose-500')}
            />
            <Input
              label={`${BCSC_XUAT_KHAU.tenHangMuc} (%)`}
              inputMode="decimal"
              value={xText}
              onChange={(e) => setXkText(e.target.value)}
              placeholder={String(BCSC_XUAT_KHAU.mucTieuPct)}
              disabled={!coQuyen}
              className={cn('text-right tabular-nums', (loiXk || nguongVuotMucTieu) && 'border-rose-500')}
            />
            <Input
              label={k('nguongXuatKhau')}
              inputMode="decimal"
              value={ngText}
              onChange={(e) => setNguongXkText(e.target.value)}
              placeholder={String(BCSC_XUAT_KHAU.nguongThucTePct)}
              disabled={!coQuyen}
              className={cn('text-right tabular-nums', (loiNguongXk || nguongVuotMucTieu) && 'border-rose-500')}
            />
            <Input
              type="date"
              label={k('apDungTu')}
              value={apDungTu}
              onChange={(e) => setApDungTu(e.target.value)}
              disabled={!coQuyen}
            />
          </div>

          <fieldset className="m-0 min-w-0 space-y-1.5 border-0 p-0">
            <legend className="mb-1.5 p-0 text-xs font-medium">{k('phamCapXuatKhau')}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {phamCapLuaChon.map((ten) => (
                <label key={ten} className={cn('inline-flex items-center gap-2 text-xs', coQuyen && 'cursor-pointer')}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={tapDangChon.has(chuanHoaTenPhamCap(ten))}
                    onChange={(e) => togglePhamCap(ten, e.target.checked)}
                    disabled={!coQuyen}
                  />
                  {ten}
                </label>
              ))}
            </div>
          </fieldset>

          {coQuyen ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={tatCaFarm}
                  onChange={(e) => setTatCaFarm(e.target.checked)}
                />
                {k('tatCaFarm', { so: tatCaFarmIds.length })}
              </label>
              <div className="flex items-center gap-2">
                {loiNs || loiLoi ? <span className="text-xs text-rose-600">{k('loiNhap')}</span> : null}
                {loiXk || loiNguongXk ? <span className="text-xs text-rose-600">{k('loiNhapPhanTram')}</span> : null}
                {nguongVuotMucTieu ? <span className="text-xs text-rose-600">{k('loiNguongVuot')}</span> : null}
                {loiPhamCap ? <span className="text-xs text-rose-600">{k('loiChonPhamCap')}</span> : null}
                <Button
                  type="button"
                  size="sm"
                  disabled={coLoi || luu.isPending || dangDem}
                  onClick={() => void handleLuu()}
                >
                  <Save size={14} className="mr-1.5" />
                  {k('luu')}
                </Button>
              </div>
            </div>
          ) : null}

          {isMobile ? (
            <div className="space-y-2.5">
              {lichSu.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">{k('chuaCai')}</p>
              ) : (
                lichSu.map((r) => {
                  const dangAp = dangApDung?.apDungTu === String(r.ap_dung_tu).slice(0, 10);
                  const o = (label: string, v: React.ReactNode) => (
                    <div className="min-w-0 rounded-lg bg-muted/40 px-2.5 py-1.5">
                      <div className="text-caption text-muted-foreground">{label}</div>
                      <div className="text-sm font-medium tabular-nums">{v}</div>
                    </div>
                  );
                  return (
                    <div
                      key={String(r.id ?? r.ap_dung_tu)}
                      className={cn('rounded-xl border border-border bg-card p-3.5 space-y-2.5', dangAp && 'border-primary/40 bg-primary/5')}
                    >
                      <div className="text-sm font-semibold">
                        {k('apDungTu')}: {formatDate(r.ap_dung_tu)}
                        {dangAp ? <span className="ml-1.5 text-primary">· {k('dangApDung')}</span> : null}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {o(BCSC_KPI_THUONG_PRESETS[0].ten_hang_muc, r.muc_tieu_nang_suat != null ? formatNumberVN(Number(r.muc_tieu_nang_suat)) : '—')}
                        {o(BCSC_KPI_THUONG_PRESETS[1].ten_hang_muc, r.muc_tieu_loi != null ? formatNumberVN(Number(r.muc_tieu_loi)) : '—')}
                        {o(k('cotXuatKhau'), hienSoBang(r.muc_tieu_xuat_khau, BCSC_XUAT_KHAU.mucTieuPct))}
                        {o(k('cotNguongXuatKhau'), hienSoBang(r.nguong_xuat_khau, BCSC_XUAT_KHAU.nguongThucTePct))}
                      </div>
                      <div className="text-xs text-muted-foreground break-words">
                        {k('cotPhamCap')}: {hienPhamCap(r.pham_cap_xuat_khau)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <div className="min-w-[38rem]">
            <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr_1.6fr] gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-caption font-medium text-muted-foreground">
              <span>{k('apDungTu')}</span>
              <span className="text-right">{BCSC_KPI_THUONG_PRESETS[0].ten_hang_muc}</span>
              <span className="text-right">{BCSC_KPI_THUONG_PRESETS[1].ten_hang_muc}</span>
              <span className="text-right">{k('cotXuatKhau')}</span>
              <span className="text-right">{k('cotNguongXuatKhau')}</span>
              <span>{k('cotPhamCap')}</span>
            </div>
            {lichSu.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">{k('chuaCai')}</p>
            ) : (
              <div className="divide-y divide-border/70">
                {lichSu.map((r) => {
                  const dangAp = dangApDung?.apDungTu === String(r.ap_dung_tu).slice(0, 10);
                  return (
                    <div
                      key={String(r.id ?? r.ap_dung_tu)}
                      className={cn('grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr_1.6fr] gap-2 px-3 py-1.5 text-xs tabular-nums', dangAp && 'bg-primary/5 font-medium')}
                    >
                      <span>
                        {formatDate(r.ap_dung_tu)}
                        {dangAp ? <span className="ml-1.5 text-primary">· {k('dangApDung')}</span> : null}
                      </span>
                      <span className="text-right">{r.muc_tieu_nang_suat != null ? formatNumberVN(Number(r.muc_tieu_nang_suat)) : '—'}</span>
                      <span className="text-right">{r.muc_tieu_loi != null ? formatNumberVN(Number(r.muc_tieu_loi)) : '—'}</span>
                      <span className="text-right">{hienSoBang(r.muc_tieu_xuat_khau, BCSC_XUAT_KHAU.mucTieuPct)}</span>
                      <span className="text-right">{hienSoBang(r.nguong_xuat_khau, BCSC_XUAT_KHAU.nguongThucTePct)}</span>
                      <span className="break-words">{hienPhamCap(r.pham_cap_xuat_khau)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
          </div>
          )}
          {lichSu.length > 0 ? <p className="m-0 text-caption text-muted-foreground">{k('macDinhGhiChu')}</p> : null}
        </>
      )}
    </div>
  );
};

export default KpiMucTieuSection;
