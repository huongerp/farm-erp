import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Save, Trash2 } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import Input from '../../../../../components/ui/Input';
import Select from '../../../../../components/ui/Select';
import ToggleSwitch from '../../../../../components/ui/ToggleSwitch';
import { normalizePhamCapKey } from '../../../bao-cao-so-che/core/pham-cap';
import { gonTen } from '../../../danh-gia-dau-vao/core/chuan-hoa-ten';
import {
  docDonGiaNhap,
  donGiaKhoanTaiNgay,
  donGiaNhapSangDb,
  PHAM_CAP_GOI_Y,
  type MocDonGiaKhoan,
  type TuyChonKhoan,
} from '../../core/luong-khoan';
import { useNhaSoCheTrongPhamVi } from '../../hooks/use-thuong-vuot';
import {
  useKhoanCaiDat,
  useLichDonGiaKhoan,
  useLuuKhoanCaiDat,
  useLuuMocDonGiaKhoan,
  useTenPhamCapDaGap,
  useXoaMocDonGiaKhoan,
} from '../../hooks/use-luong-khoan';
import { useBaoCaoNhanCongPermissions } from '../../hooks/use-bao-cao-nhan-cong-permissions';
import { formatYmdToDisplay, getTodayISO } from '../../../../../lib/utils';
import { useConfirmStore } from '../../../../../store/useConfirmStore';

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;
const hienGia = (v: number | undefined) => (v == null ? '' : String(v).replace('.', ','));

/** "yyyy-mm-dd" lùi một ngày (ngày cuối của mốc trước mốc kế tiếp). */
function ngayTruoc(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Danh sách dòng (khoá → tên hiển thị) = gợi ý sẵn ∪ tên trong mốc ∪ tên đã gặp; trùng khoá giữ cách viết đầu tiên. */
function dsDong(moc: MocDonGiaKhoan | null, tenDaGap: readonly string[]): { khoa: string; ten: string }[] {
  const m = new Map<string, string>();
  const them = (ten: string | null | undefined) => {
    const g = gonTen(ten);
    const k = normalizePhamCapKey(g);
    if (g && k !== '' && !m.has(k)) m.set(k, g);
  };
  PHAM_CAP_GOI_Y.forEach(them);
  Object.values(moc?.tenGoc ?? {}).forEach(them);
  tenDaGap.forEach(them);
  return [...m.entries()].map(([khoa, ten]) => ({ khoa, ten }));
}

/** Bảng nhập đơn giá một mốc — remount khi đổi nhà / mốc / tải xong để lấy giá trị ban đầu. */
const BangDonGia: React.FC<{
  idChiNhanh: string;
  tuNgay: string;
  moc: MocDonGiaKhoan | null;
  tenDaGap: readonly string[];
  coQuyen: boolean;
  onDaLuu: () => void;
}> = ({ idChiNhanh, tuNgay, moc, tenDaGap, coQuyen, onDaLuu }) => {
  const { t } = useTranslation();
  const [dong, setDong] = useState(() => dsDong(moc, tenDaGap));
  const [nhap, setNhap] = useState<Record<string, string>>(() =>
    Object.fromEntries(dsDong(moc, tenDaGap).map((d) => [d.khoa, hienGia(moc?.donGia[d.khoa])]))
  );
  const [tenMoi, setTenMoi] = useState('');
  const luu = useLuuMocDonGiaKhoan(onDaLuu);
  const tenTheoKhoa = Object.fromEntries(dong.map((d) => [d.khoa, d.ten]));
  const ketQua = donGiaNhapSangDb(tenTheoKhoa, nhap);

  const themTen = () => {
    const g = gonTen(tenMoi);
    const k = normalizePhamCapKey(g);
    if (!g || k === '') return;
    if (!dong.some((d) => d.khoa === k)) {
      setDong((ds) => [...ds, { khoa: k, ten: g }]);
      setNhap((n) => ({ ...n, [k]: '' }));
    }
    setTenMoi('');
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-border max-w-md">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">{t('baoCaoNhanCong.khoan.colPhamCap')}</th>
              <th className="px-2 py-1.5 text-right font-medium w-36">{t('baoCaoNhanCong.khoan.colDonGiaKg')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {dong.map((d) => {
              const raw = nhap[d.khoa] ?? '';
              const loi = docDonGiaNhap(raw) === 'loi';
              return (
                <tr key={d.khoa}>
                  <td className="px-2 py-1">{d.ten}</td>
                  <td className="px-2 py-1">
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={raw}
                      placeholder={t('baoCaoNhanCong.khoan.chuaCoGia')}
                      onChange={(e) => setNhap((n) => ({ ...n, [d.khoa]: e.target.value }))}
                      disabled={!coQuyen}
                      aria-label={`${d.ten} — ${t('baoCaoNhanCong.khoan.colDonGiaKg')}`}
                      className={`h-8 px-1.5 text-right ${loi ? 'border-rose-500' : ''}`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {coQuyen && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-56">
            <Input
              label={t('baoCaoNhanCong.khoan.themPhamCap')}
              value={tenMoi}
              placeholder={t('baoCaoNhanCong.khoan.themPhamCapPlaceholder')}
              onChange={(e) => setTenMoi(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  themTen();
                }
              }}
            />
          </div>
          <Button type="button" size="sm" variant="outline" disabled={gonTen(tenMoi) == null} onClick={themTen}>
            <Plus size={14} className="mr-1.5" />
            {t('baoCaoNhanCong.khoan.them')}
          </Button>
        </div>
      )}
      <p className="m-0 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
        {t('baoCaoNhanCong.khoan.donGiaHint')}
      </p>
      {coQuyen && (
        <div className="flex items-center justify-end gap-2">
          {!ketQua && <span className="text-xs text-rose-600">{t('baoCaoNhanCong.khoan.loiNhap')}</span>}
          <Button type="button" size="sm" disabled={!ketQua || luu.isPending} onClick={() => ketQua && luu.mutate({ idChiNhanh, tuNgay, donGia: ketQua })}>
            <Save size={14} className="mr-1.5" />
            {t('common.save')}
          </Button>
        </div>
      )}
    </div>
  );
};

/** Bảng tuỳ chọn lương khoán của một nhà sơ chế — remount khi đổi nhà / tải lại để lấy giá trị ban đầu. */
const TuyChonKhoanForm: React.FC<{
  idChiNhanh: string;
  tuyChon: TuyChonKhoan;
  coQuyen: boolean;
}> = ({ idChiNhanh, tuyChon, coQuyen }) => {
  const { t } = useTranslation();
  const [boQl, setBoQl] = useState(tuyChon.boQl);
  const [thuongXepLoai, setThuongXepLoai] = useState(tuyChon.thuongXepLoai);
  const [mucA, setMucA] = useState(String(tuyChon.mucA));
  const [mucB, setMucB] = useState(String(tuyChon.mucB));
  const luu = useLuuKhoanCaiDat();

  const docMuc = (raw: string): number | null => {
    const v = docDonGiaNhap(raw);
    if (v === 'trong' || v === 'loi') return null;
    return Math.round(v);
  };
  const soA = docMuc(mucA);
  const soB = docMuc(mucB);
  const hopLe = soA != null && soB != null;

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-medium m-0">{t('baoCaoNhanCong.khoan.tuyChon.tieuDe')}</p>
        <p className="text-xs text-muted-foreground m-0 mt-0.5">{t('baoCaoNhanCong.khoan.tuyChon.moTa')}</p>
      </div>
      <ToggleSwitch
        checked={boQl}
        onChange={setBoQl}
        disabled={!coQuyen}
        label={t('baoCaoNhanCong.khoan.tuyChon.boQl')}
        description={t('baoCaoNhanCong.khoan.tuyChon.boQlMoTa')}
      />
      <ToggleSwitch
        checked={thuongXepLoai}
        onChange={setThuongXepLoai}
        disabled={!coQuyen}
        label={t('baoCaoNhanCong.khoan.tuyChon.thuongXepLoai')}
        description={t('baoCaoNhanCong.khoan.tuyChon.thuongXepLoaiMoTa')}
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Input
            label={t('baoCaoNhanCong.khoan.tuyChon.mucA')}
            inputMode="decimal"
            value={mucA}
            disabled={!coQuyen || !thuongXepLoai}
            onChange={(e) => setMucA(e.target.value)}
            aria-label={t('baoCaoNhanCong.khoan.tuyChon.mucA')}
          />
        </div>
        <div className="w-48">
          <Input
            label={t('baoCaoNhanCong.khoan.tuyChon.mucB')}
            inputMode="decimal"
            value={mucB}
            disabled={!coQuyen || !thuongXepLoai}
            onChange={(e) => setMucB(e.target.value)}
            aria-label={t('baoCaoNhanCong.khoan.tuyChon.mucB')}
          />
        </div>
      </div>
      {coQuyen && (
        <div className="flex items-center justify-end gap-2">
          {!hopLe && <span className="text-xs text-rose-600">{t('baoCaoNhanCong.khoan.tuyChon.loiNhap')}</span>}
          <Button
            type="button"
            size="sm"
            disabled={!hopLe || luu.isPending}
            onClick={() =>
              soA != null &&
              soB != null &&
              luu.mutate({ idChiNhanh, tuyChon: { boQl, thuongXepLoai, mucA: soA, mucB: soB } })
            }
          >
            <Save size={14} className="mr-1.5" />
            {t('common.save')}
          </Button>
        </div>
      )}
    </div>
  );
};

const TuyChonKhoanSection: React.FC<{ idChiNhanh: string; coQuyen: boolean }> = ({ idChiNhanh, coQuyen }) => {
  const { t } = useTranslation();
  const q = useKhoanCaiDat(idChiNhanh);
  if (q.isPending) return <p className="text-sm text-muted-foreground m-0">{t('baoCaoNhanCong.loading')}</p>;
  return (
    <TuyChonKhoanForm
      key={`${idChiNhanh}-${q.dataUpdatedAt}`}
      idChiNhanh={idChiNhanh}
      tuyChon={q.tuyChon}
      coQuyen={coQuyen}
    />
  );
};

/**
 * Tab «Đơn giá khoán»: đ/kg theo phẩm cấp, riêng từng nhà sơ chế, theo các mốc «áp dụng từ ngày» (ngày D dùng mốc
 * gần nhất ≤ D). Chỉ dùng cho tab Lương khoán (so sánh), không ảnh hưởng lương / thưởng.
 */
const DonGiaKhoanTab: React.FC = () => {
  const { t } = useTranslation();
  const { options, isLoading } = useNhaSoCheTrongPhamVi();
  const { canUpdate, canAdmin } = useBaoCaoNhanCongPermissions();
  const coQuyen = canUpdate || canAdmin;
  const confirm = useConfirmStore((s) => s.confirm);
  const [chon, setChon] = useState('');
  const idChiNhanh = chon || options[0]?.value || '';
  const { lich, isPending, dataUpdatedAt } = useLichDonGiaKhoan(idChiNhanh);
  const tenQ = useTenPhamCapDaGap(idChiNhanh);
  /** Mốc đang xem (tu_ngay); null → mốc đang áp dụng hôm nay (chưa có → mốc đầu). */
  const [mocChon, setMocChon] = useState<string | null>(null);
  /** Mốc mới chưa lưu — bảng nhập chép giá đang áp dụng ngày đó. */
  const [mocMoi, setMocMoi] = useState<string | null>(null);
  const [ngayMocMoi, setNgayMocMoi] = useState('');
  const xoaMoc = useXoaMocDonGiaKhoan(() => setMocChon(null));

  const homNay = getTodayISO();
  const dangApDung = donGiaKhoanTaiNgay(lich, homNay)?.tuNgay ?? null;
  const dsMoc = lich.map((m) => m.tuNgay);
  const tuNgayDaLuu = mocChon && dsMoc.includes(mocChon) ? mocChon : (dangApDung ?? dsMoc[0] ?? null);
  const tuNgay = mocMoi ?? tuNgayDaLuu;
  const moc = mocMoi ? donGiaKhoanTaiNgay(lich, mocMoi) : (lich.find((m) => m.tuNgay === tuNgay) ?? null);
  const keTiep = tuNgay ? (lich.find((m) => m.tuNgay > tuNgay) ?? null) : null;

  const doiNha = (id: string) => {
    setChon(id);
    setMocChon(null);
    setMocMoi(null);
  };
  const taoMoc = () => {
    if (!RE_NGAY.test(ngayMocMoi)) return;
    // Trùng ngày một mốc có sẵn → mở mốc đó để sửa.
    if (dsMoc.includes(ngayMocMoi)) {
      setMocChon(ngayMocMoi);
      setMocMoi(null);
    } else setMocMoi(ngayMocMoi);
    setNgayMocMoi('');
  };
  const hoiXoaMoc = () => {
    if (!tuNgay) return;
    confirm({
      title: t('baoCaoNhanCong.khoan.xoaMocTieuDe'),
      message: t('baoCaoNhanCong.khoan.xoaMocNoiDung', { ngay: formatYmdToDisplay(tuNgay) }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaMoc.mutateAsync({ idChiNhanh, tuNgay }).then(() => undefined),
    });
  };
  const coTheXoa = coQuyen && !mocMoi && tuNgay != null && dsMoc.includes(tuNgay);
  const phamVi = !tuNgay
    ? null
    : mocMoi
      ? t('baoCaoNhanCong.khoan.mocMoiChuaLuu', { ngay: formatYmdToDisplay(mocMoi) })
      : keTiep
        ? t('baoCaoNhanCong.khoan.mocPhamViDen', { tu: formatYmdToDisplay(tuNgay), den: formatYmdToDisplay(ngayTruoc(keTiep.tuNgay)) })
        : t('baoCaoNhanCong.khoan.mocPhamViMo', { tu: formatYmdToDisplay(tuNgay) });

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.khoan.caiDatGioiThieu')}</p>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.loading')}</p>
      ) : options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.khoan.chuaCoNhaSoChe')}</p>
      ) : (
        <>
          <div className="max-w-sm">
            <Select label={t('baoCaoNhanCong.khoan.nhaSoChe')} options={options} value={idChiNhanh} onChange={(e) => doiNha(e.target.value)} />
          </div>
          {isPending || tenQ.isPending ? (
            <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.loading')}</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.khoan.mocGioiThieu')}</p>
                <div className="flex flex-wrap items-center gap-1.5" role="tablist">
                  {dsMoc.length === 0 && !mocMoi && <span className="text-xs text-amber-700 dark:text-amber-400">{t('baoCaoNhanCong.khoan.chuaCoMoc')}</span>}
                  {dsMoc.map((m) => {
                    const dangChon = !mocMoi && m === tuNgay;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="tab"
                        aria-selected={dangChon}
                        onClick={() => {
                          setMocChon(m);
                          setMocMoi(null);
                        }}
                        className={`h-10 sm:h-8 rounded-full border px-3 text-xs font-medium ${
                          dangChon ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/50'
                        }`}
                      >
                        {t('baoCaoNhanCong.khoan.mocTuNgay', { ngay: formatYmdToDisplay(m) })}
                        {m === dangApDung && (
                          <span className={`ml-1.5 font-normal ${dangChon ? 'opacity-90' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            · {t('baoCaoNhanCong.khoan.mocDangApDung')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {mocMoi && (
                    <span className="h-10 sm:h-8 inline-flex items-center rounded-full border border-dashed border-primary bg-primary/10 px-3 text-xs font-medium text-primary">
                      {t('baoCaoNhanCong.khoan.mocTuNgay', { ngay: formatYmdToDisplay(mocMoi) })} · {t('baoCaoNhanCong.khoan.mocChuaLuu')}
                    </span>
                  )}
                </div>
                {coQuyen && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-44">
                      <Input type="date" label={t('baoCaoNhanCong.khoan.mocApDungTuNgay')} value={ngayMocMoi} onChange={(e) => setNgayMocMoi(e.target.value)} />
                    </div>
                    <Button type="button" size="sm" variant="outline" disabled={!RE_NGAY.test(ngayMocMoi)} onClick={taoMoc}>
                      <Plus size={14} className="mr-1.5" />
                      {t('baoCaoNhanCong.khoan.mocMoi')}
                    </Button>
                    {mocMoi && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => setMocMoi(null)}>
                        {t('common.cancel')}
                      </Button>
                    )}
                    {coTheXoa && (
                      <Button type="button" size="sm" variant="ghost" className="text-rose-600" disabled={xoaMoc.isPending} onClick={hoiXoaMoc}>
                        <Trash2 size={14} className="mr-1.5" />
                        {t('baoCaoNhanCong.khoan.xoaMoc')}
                      </Button>
                    )}
                  </div>
                )}
                {phamVi && <p className="text-xs m-0 font-medium text-foreground">{phamVi}</p>}
              </div>
              {tuNgay && (
                <BangDonGia
                  key={`${idChiNhanh}-${tuNgay}-${mocMoi ? 'moi' : ''}-${dataUpdatedAt}`}
                  idChiNhanh={idChiNhanh}
                  tuNgay={tuNgay}
                  moc={moc}
                  tenDaGap={tenQ.data ?? []}
                  coQuyen={coQuyen}
                  onDaLuu={() => {
                    setMocChon(tuNgay);
                    setMocMoi(null);
                  }}
                />
              )}
            </>
          )}
          <TuyChonKhoanSection idChiNhanh={idChiNhanh} coQuyen={coQuyen} />
        </>
      )}
    </div>
  );
};

export default DonGiaKhoanTab;
