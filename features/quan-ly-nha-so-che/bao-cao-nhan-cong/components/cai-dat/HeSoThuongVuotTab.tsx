import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Save, Trash2 } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import Input from '../../../../../components/ui/Input';
import Select from '../../../../../components/ui/Select';
import { CHUYEN_PRODUCTION_CODES, type LoaiChuyen } from '../../core/types';
import { SO_NHOM_TOI_DA } from '../../core/tong-hop-nhom';
import { CACH_TINH_THUONG_VUOT, docHeSo, type CachTinhThuongVuot, type CaiDatThuongVuot } from '../../core/thuong-vuot-thung';
import { caiDatTaiNgay, heSoThat, mocKeTiep, mocTaiNgay, TU_NGAY_TU_DAU } from '../../core/lich-cai-dat';
import {
  useLichCaiDatThuongVuot,
  useLuuMocCaiDatThuongVuot,
  useNhaSoCheTrongPhamVi,
  useXoaMocCaiDatThuongVuot,
} from '../../hooks/use-thuong-vuot';
import { useBaoCaoNhanCongPermissions } from '../../hooks/use-bao-cao-nhan-cong-permissions';
import { useViTriSoChe } from '../../hooks/use-bao-cao-nhan-cong';
import { CHUYEN_SIET } from '../../core/siet-chuyen';
import { khoaTen } from '../../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { formatNumberVN, formatYmdToDisplay, getTodayISO } from '../../../../../lib/utils';
import { useConfirmStore } from '../../../../../store/useConfirmStore';

const NHOM = Array.from({ length: SO_NHOM_TOI_DA }, (_, i) => i + 1);
const hienSo = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','));

/** "yyyy-mm-dd" lùi một ngày (ngày cuối của mốc trước mốc kế tiếp). */
function ngayTruoc(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Ô đang gõ của cả bảng; ô trống hệ số vị trí luôn có nghĩa không áp hệ số riêng. */
type Nhap = Record<string, string>;

function caiDatSangNhap(cd: CaiDatThuongVuot): Nhap {
  const out: Nhap = {
    donGia: hienSo(cd.donGia),
    nguong: hienSo(cd.nguongPct),
    gioCong: hienSo(cd.donGiaGioCong),
    gioTc: hienSo(cd.donGiaGioTc),
    gioCongQl: hienSo(cd.donGiaGioCongQl),
    gioTcQl: hienSo(cd.donGiaGioTcQl),
    gioCongNt: hienSo(cd.donGiaGioCongNt),
    gioTcNt: hienSo(cd.donGiaGioTcNt),
    cachTinh: cd.cachTinh,
  };
  for (const loai of CHUYEN_PRODUCTION_CODES) {
    out[`${loai}|0`] = hienSo(cd.heSoChuyen[loai]);
    for (const n of NHOM) out[`${loai}|${n}`] = hienSo(cd.heSoNhom[loai]?.[String(n)]);
  }
  for (const [ten, hs] of Object.entries(cd.heSoViTri)) out[`vt|${ten}`] = hienSo(hs);
  for (const loai of CHUYEN_SIET) {
    out[`ct|${loai}|tyLe`] = hienSo(cd.chuyenThuong[loai]?.tyLePct);
    out[`ct|${loai}|dinhBien`] = hienSo(cd.chuyenThuong[loai]?.dinhBien);
  }
  out.tranHsNs = hienSo(cd.tranHsNs);
  return out;
}

/** Ô tiền (đ): «30.000» → 30000; trống → 0 khi `trongLa0`, ngược lại null; sai → null. */
function docTien(raw: string | undefined, trongLa0 = false): number | null {
  const s = (raw ?? '').trim();
  if (s === '') return trongLa0 ? 0 : null;
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function nhapSangCaiDat(nhap: Nhap): CaiDatThuongVuot | null {
  const donGia = Number((nhap.donGia ?? '').trim().replace(/\./g, '').replace(',', '.'));
  const nguong = Number((nhap.nguong ?? '').trim().replace(',', '.'));
  if (!Number.isFinite(donGia) || donGia < 0 || (nhap.donGia ?? '').trim() === '') return null;
  if (!Number.isFinite(nguong) || nguong <= 0 || nguong > 200) return null;
  const donGiaGioCong = docTien(nhap.gioCong, true);
  const donGiaGioTc = docTien(nhap.gioTc, true);
  const donGiaGioCongQl = docTien(nhap.gioCongQl, true);
  const donGiaGioTcQl = docTien(nhap.gioTcQl, true);
  const donGiaGioCongNt = docTien(nhap.gioCongNt, true);
  const donGiaGioTcNt = docTien(nhap.gioTcNt, true);
  if (
    donGiaGioCong == null ||
    donGiaGioTc == null ||
    donGiaGioCongQl == null ||
    donGiaGioTcQl == null ||
    donGiaGioCongNt == null ||
    donGiaGioTcNt == null
  )
    return null;
  const cachTinh: CachTinhThuongVuot = nhap.cachTinh === 'nhan_thang' || nhap.cachTinh === 'siet_chuyen' ? nhap.cachTinh : 'chia_quy';
  const kq: CaiDatThuongVuot = {
    donGia,
    cachTinh,
    nguongPct: nguong,
    heSoChuyen: {},
    heSoNhom: {},
    heSoViTri: {},
    chuyenThuong: {},
    tranHsNs: null,
    chuyenTheoViTri: {},
    donGiaGioCong,
    donGiaGioTc,
    donGiaGioCongQl,
    donGiaGioTcQl,
    donGiaGioCongNt,
    donGiaGioTcNt,
  };
  for (const loai of CHUYEN_PRODUCTION_CODES) {
    const raw = (nhap[`${loai}|0`] ?? '').trim();
    if (raw !== '') {
      const hs = docHeSo(raw);
      if (hs == null) return null;
      kq.heSoChuyen[loai] = hs;
    }
    for (const n of NHOM) {
      const r = (nhap[`${loai}|${n}`] ?? '').trim();
      if (r === '') continue;
      const hs = docHeSo(r);
      if (hs == null) return null;
      kq.heSoNhom[loai] = { ...kq.heSoNhom[loai], [String(n)]: hs };
    }
  }
  const tranRaw = (nhap.tranHsNs ?? '').trim();
  if (tranRaw !== '') {
    const tran = Number(tranRaw.replace(',', '.'));
    if (!Number.isFinite(tran) || tran <= 0) return null;
    kq.tranHsNs = tran;
  }
  for (const loai of CHUYEN_SIET) {
    const tyLeRaw = (nhap[`ct|${loai}|tyLe`] ?? '').trim();
    const dinhRaw = (nhap[`ct|${loai}|dinhBien`] ?? '').trim();
    if (tyLeRaw === '' && dinhRaw === '') continue;
    const tyLePct = Number(tyLeRaw.replace(',', '.'));
    const dinhBien = dinhRaw === '' ? null : Number(dinhRaw.replace(',', '.'));
    if (!Number.isFinite(tyLePct) || tyLePct < 0 || tyLePct > 100 || (dinhBien != null && (!Number.isFinite(dinhBien) || dinhBien < 0))) return null;
    kq.chuyenThuong[loai] = { tyLePct, dinhBien };
  }
  for (const [k, raw] of Object.entries(nhap)) {
    if (!k.startsWith('vt|') || raw.trim() === '') continue;
    const hs = docHeSo(raw);
    if (hs == null) return null;
    kq.heSoViTri[k.slice(3)] = hs;
  }
  return kq;
}

/** Bảng nhập một mốc cài đặt của một nhà sơ chế — remount khi đổi nhà / mốc / tải xong để lấy giá trị ban đầu. */
const BangHeSo: React.FC<{ idChiNhanh: string; tuNgay: string; caiDat: CaiDatThuongVuot; coQuyen: boolean; viTri: readonly { ten: string; dang_dung: boolean }[]; onDaLuu: () => void }> = ({
  idChiNhanh,
  tuNgay,
  caiDat,
  coQuyen,
  viTri,
  onDaLuu,
}) => {
  const { t } = useTranslation();
  const [nhap, setNhap] = useState<Nhap>(() => caiDatSangNhap(caiDat));
  const [nhom, setNhom] = useState(1);
  const luu = useLuuMocCaiDatThuongVuot(onDaLuu);
  const ketQua = nhapSangCaiDat(nhap);
  const doi = (k: string, v: string) => setNhap((d) => ({ ...d, [k]: v }));
  const o = (k: string, label: string) => (
    <Input
      type="text"
      inputMode="decimal"
      value={nhap[k] ?? ''}
      placeholder="1"
      onChange={(e) => doi(k, e.target.value)}
      disabled={!coQuyen}
      aria-label={label}
      className={`h-8 w-16 px-1.5 text-right ${(nhap[k] ?? '').trim() !== '' && docHeSo(nhap[k]) == null ? 'border-rose-500' : ''}`}
    />
  );
  const tenChuyen = (loai: LoaiChuyen) => t(`baoCaoNhanCong.chuyen.${loai}`);
  const laSiet = nhap.cachTinh === 'siet_chuyen';
  const tongTyLe = CHUYEN_SIET.reduce((s, loai) => s + (Number((nhap[`ct|${loai}|tyLe`] ?? '').replace(',', '.')) || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Input label={t('baoCaoNhanCong.vuot.donGia')} inputMode="decimal" value={nhap.donGia ?? ''} onChange={(e) => doi('donGia', e.target.value)} disabled={!coQuyen} />
        </div>
        <div className="w-40">
          <Input label={t('baoCaoNhanCong.vuot.nguongPct')} inputMode="decimal" value={nhap.nguong ?? ''} onChange={(e) => doi('nguong', e.target.value)} disabled={!coQuyen} />
        </div>
        <div className="w-40">
          <Input label={t('baoCaoNhanCong.vuot.donGiaGioCong')} inputMode="decimal" placeholder="0" value={nhap.gioCong ?? ''} onChange={(e) => doi('gioCong', e.target.value)} disabled={!coQuyen} />
        </div>
        <div className="w-40">
          <Input label={t('baoCaoNhanCong.vuot.donGiaGioTc')} inputMode="decimal" placeholder="0" value={nhap.gioTc ?? ''} onChange={(e) => doi('gioTc', e.target.value)} disabled={!coQuyen} />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {(
          [
            ['gioCongQl', 'donGiaGioCongQl'],
            ['gioTcQl', 'donGiaGioTcQl'],
            ['gioCongNt', 'donGiaGioCongNt'],
            ['gioTcNt', 'donGiaGioTcNt'],
          ] as const
        ).map(([k, key]) => (
          <div key={k} className="w-40">
            <Input label={t(`baoCaoNhanCong.vuot.${key}`)} inputMode="decimal" placeholder="0" value={nhap[k] ?? ''} onChange={(e) => doi(k, e.target.value)} disabled={!coQuyen} />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.vuot.donGiaGioHint')}</p>

      <div className="max-w-md">
        <Select
          label={t('baoCaoNhanCong.vuot.cachTinh')}
          options={CACH_TINH_THUONG_VUOT.map((c) => ({ value: c, label: t(`baoCaoNhanCong.vuot.cachTinh_${c}`) }))}
          value={nhap.cachTinh ?? 'chia_quy'}
          onChange={(e) => doi('cachTinh', e.target.value)}
          disabled={!coQuyen}
        />
      </div>

      {laSiet ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3 items-end"><div className="w-40"><Input label={t('baoCaoNhanCong.vuot.tranHsNs')} inputMode="decimal" placeholder={t('baoCaoNhanCong.vuot.khongTran')} value={nhap.tranHsNs ?? ''} onChange={(e) => doi('tranHsNs', e.target.value)} disabled={!coQuyen} /></div><span className={`text-xs ${tongTyLe === 100 ? 'text-muted-foreground' : 'text-amber-700 dark:text-amber-400'}`}>{t('baoCaoNhanCong.vuot.tongTyLe', { pct: hienSo(tongTyLe) })}</span></div>
          <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-sm"><thead className="bg-muted/40 text-caption text-muted-foreground"><tr><th className="px-2 py-1.5 text-left">{t('baoCaoNhanCong.nsNhom.colChuyen')}</th><th className="px-2 py-1.5">{t('baoCaoNhanCong.vuot.tyLePct')}</th><th className="px-2 py-1.5">{t('baoCaoNhanCong.vuot.dinhBien')}</th></tr></thead><tbody>{CHUYEN_SIET.map((loai) => <tr key={loai} className="border-t border-border"><td className="px-2 py-1">{tenChuyen(loai)}</td><td className="px-2 py-1">{o(`ct|${loai}|tyLe`, `${tenChuyen(loai)} tỷ lệ`)}</td><td className="px-2 py-1">{o(`ct|${loai}|dinhBien`, `${tenChuyen(loai)} định biên`)}</td></tr>)}</tbody></table></div>
        </div>
      ) : <>
      {/* Chọn một nhóm rồi nhập hệ số của nhóm đó cho từng chuyền — thay bảng 9 cột phải kéo ngang trên điện thoại. */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.vuot.chonNhomNhap')}</p>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {NHOM.map((n) => {
            const dangChon = n === nhom;
            const daNhap = CHUYEN_PRODUCTION_CODES.some((loai) => (nhap[`${loai}|${n}`] ?? '').trim() !== '');
            return (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={dangChon}
                onClick={() => setNhom(n)}
                className={`relative h-10 sm:h-8 min-w-[4.5rem] rounded-full border px-3 text-xs font-medium ${
                  dangChon ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/50'
                }`}
              >
                {t('baoCaoNhanCong.vuot.hsNangLucN', { n })}
                {daNhap && !dangChon && <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary" aria-hidden />}
              </button>
            );
          })}
        </div>
      </div>

      <p className="m-0 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
        {t(nhap.cachTinh === 'nhan_thang' ? 'baoCaoNhanCong.vuot.heSoGiaiThichNhanThang' : 'baoCaoNhanCong.vuot.heSoGiaiThich')}
      </p>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-caption text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">{t('baoCaoNhanCong.nsNhom.colChuyen')}</th>
              <th className="px-1 py-1.5 font-medium w-[4.5rem]">{t('baoCaoNhanCong.vuot.heSoChuyen')}</th>
              <th className="px-1 py-1.5 font-medium w-[4.5rem] text-primary">{t('baoCaoNhanCong.vuot.heSoNhomN', { n: nhom })}</th>
              <th className="px-2 py-1.5 font-medium w-[5.5rem] text-right" title={t('baoCaoNhanCong.vuot.heSoThatHint')}>
                {t('baoCaoNhanCong.vuot.heSoThat')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {CHUYEN_PRODUCTION_CODES.map((loai) => (
              <tr key={loai}>
                <td className="px-2 py-1 text-xs">{tenChuyen(loai)}</td>
                <td className="px-1 py-1">{o(`${loai}|0`, `${tenChuyen(loai)} — ${t('baoCaoNhanCong.vuot.heSoChuyen')}`)}</td>
                <td className="px-1 py-1">{o(`${loai}|${nhom}`, `${tenChuyen(loai)} — ${t('baoCaoNhanCong.vuot.heSoNhomN', { n: nhom })}`)}</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {(() => {
                    const hsChuyen = docHeSo(nhap[`${loai}|0`]);
                    const hsNhom = docHeSo(nhap[`${loai}|${nhom}`]);
                    // Cả hai cùng khác 1 → nhân chồng (1,25 × 1,25 = 1,56): tô nổi cho người cài thấy.
                    const chong = hsChuyen != null && hsNhom != null && hsChuyen !== 1 && hsNhom !== 1;
                    return (
                      <span className={chong ? 'rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'text-muted-foreground'}>
                        {formatNumberVN(heSoThat(hsChuyen, hsNhom), { maxFractionDigits: 3 })}
                      </span>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>}

      <div className="space-y-1.5"><p className="m-0 text-sm font-medium">{t('baoCaoNhanCong.vuot.heSoViTri')}</p><div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-sm"><thead className="bg-muted/40 text-caption text-muted-foreground"><tr><th className="px-2 py-1.5 text-left">{t('baoCaoNhanCong.vuot.colViTri')}</th><th className="px-2 py-1.5">{t('baoCaoNhanCong.vuot.heSoViTri')}</th></tr></thead><tbody>{viTri.filter((v) => v.dang_dung).map((v) => <tr key={v.ten} className="border-t border-border"><td className="px-2 py-1">{v.ten}</td><td className="px-2 py-1">{o(`vt|${khoaTen(v.ten)}`, v.ten)}</td></tr>)}</tbody></table></div></div>

      {coQuyen && (
        <div className="flex items-center justify-end gap-2">
          {!ketQua && <span className="text-xs text-rose-600">{t('baoCaoNhanCong.vuot.loiNhap')}</span>}
          <Button type="button" size="sm" disabled={!ketQua || luu.isPending} onClick={() => ketQua && luu.mutate({ idChiNhanh, tuNgay, caiDat: ketQua })}>
            <Save size={14} className="mr-1.5" />
            {t('common.save')}
          </Button>
        </div>
      )}
    </div>
  );
};

const nhanMoc = (t: (k: string, o?: Record<string, unknown>) => string, tuNgay: string) =>
  tuNgay === TU_NGAY_TU_DAU ? t('baoCaoNhanCong.vuot.mocTuDau') : t('baoCaoNhanCong.vuot.mocTuNgay', { ngay: formatYmdToDisplay(tuNgay) });

/**
 * Tab «Hệ số thưởng vượt»: đơn giá, ngưỡng, lương giờ và hệ số chuyền / nhóm mặc định, riêng từng nhà sơ chế,
 * theo các mốc «áp dụng từ ngày» — đổi giữa tháng không tính lại các ngày đã qua.
 */
const HeSoThuongVuotTab: React.FC = () => {
  const { t } = useTranslation();
  const { options, isLoading } = useNhaSoCheTrongPhamVi();
  const { data: viTri = [] } = useViTriSoChe();
  const { canUpdate, canAdmin } = useBaoCaoNhanCongPermissions();
  const coQuyen = canUpdate || canAdmin;
  const confirm = useConfirmStore((s) => s.confirm);
  const [chon, setChon] = useState('');
  const idChiNhanh = chon || options[0]?.value || '';
  const { lich, isPending, dataUpdatedAt } = useLichCaiDatThuongVuot(idChiNhanh);
  /** Mốc đang xem (tu_ngay); null → mốc đang áp dụng hôm nay. */
  const [mocChon, setMocChon] = useState<string | null>(null);
  /** Mốc mới chưa lưu (tu_ngay) — bảng nhập chép giá trị đang áp dụng ngày đó. */
  const [mocMoi, setMocMoi] = useState<string | null>(null);
  const [ngayMocMoi, setNgayMocMoi] = useState('');
  const xoaMoc = useXoaMocCaiDatThuongVuot(() => setMocChon(null));

  const homNay = getTodayISO();
  const dangApDung = mocTaiNgay(lich, homNay)?.tuNgay ?? TU_NGAY_TU_DAU;
  const dsMoc = lich.length > 0 ? lich.map((m) => m.tuNgay) : [TU_NGAY_TU_DAU];
  const tuNgay = mocMoi ?? (mocChon && dsMoc.includes(mocChon) ? mocChon : dangApDung);
  const caiDatMoc = mocMoi ? caiDatTaiNgay(lich, mocMoi) : (lich.find((m) => m.tuNgay === tuNgay)?.caiDat ?? caiDatTaiNgay(lich, tuNgay));
  const keTiep = mocKeTiep(lich, tuNgay);
  const phamVi =
    tuNgay === TU_NGAY_TU_DAU
      ? keTiep
        ? t('baoCaoNhanCong.vuot.mocPhamViTuDauDen', { den: formatYmdToDisplay(ngayTruoc(keTiep.tuNgay)) })
        : t('baoCaoNhanCong.vuot.mocPhamViTuDauMo')
      : keTiep
        ? t('baoCaoNhanCong.vuot.mocPhamViDen', { tu: formatYmdToDisplay(tuNgay), den: formatYmdToDisplay(ngayTruoc(keTiep.tuNgay)) })
        : t('baoCaoNhanCong.vuot.mocPhamViMo', { tu: formatYmdToDisplay(tuNgay) });

  const doiNha = (id: string) => {
    setChon(id);
    setMocChon(null);
    setMocMoi(null);
  };
  const taoMoc = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayMocMoi)) return;
    // Trùng ngày một mốc có sẵn → mở mốc đó để sửa.
    if (dsMoc.includes(ngayMocMoi)) {
      setMocChon(ngayMocMoi);
      setMocMoi(null);
    } else setMocMoi(ngayMocMoi);
    setNgayMocMoi('');
  };
  const hoiXoaMoc = () =>
    confirm({
      title: t('baoCaoNhanCong.vuot.xoaMocTieuDe'),
      message: t('baoCaoNhanCong.vuot.xoaMocNoiDung', { ngay: formatYmdToDisplay(tuNgay) }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaMoc.mutateAsync({ idChiNhanh, tuNgay }).then(() => undefined),
    });
  const coTheXoa = coQuyen && !mocMoi && tuNgay !== TU_NGAY_TU_DAU && lich.some((m) => m.tuNgay === tuNgay);

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.vuot.caiDatGioiThieu')}</p>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.loading')}</p>
      ) : options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.vuot.chuaCoNhaSoChe')}</p>
      ) : (
        <>
          <div className="max-w-sm">
            <Select label={t('baoCaoNhanCong.vuot.nhaSoChe')} options={options} value={idChiNhanh} onChange={(e) => doiNha(e.target.value)} />
          </div>
          {isPending ? (
            <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.loading')}</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.vuot.mocGioiThieu')}</p>
                <div className="flex flex-wrap items-center gap-1.5" role="tablist">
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
                        {nhanMoc(t, m)}
                        {m === dangApDung && <span className={`ml-1.5 font-normal ${dangChon ? 'opacity-90' : 'text-emerald-600 dark:text-emerald-400'}`}>· {t('baoCaoNhanCong.vuot.mocDangApDung')}</span>}
                      </button>
                    );
                  })}
                  {mocMoi && (
                    <span className="h-10 sm:h-8 inline-flex items-center rounded-full border border-dashed border-primary bg-primary/10 px-3 text-xs font-medium text-primary">
                      {nhanMoc(t, mocMoi)} · {t('baoCaoNhanCong.vuot.mocChuaLuu')}
                    </span>
                  )}
                </div>
                {coQuyen && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-44">
                      <Input type="date" label={t('baoCaoNhanCong.vuot.mocApDungTuNgay')} value={ngayMocMoi} onChange={(e) => setNgayMocMoi(e.target.value)} />
                    </div>
                    <Button type="button" size="sm" variant="outline" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(ngayMocMoi)} onClick={taoMoc}>
                      <Plus size={14} className="mr-1.5" />
                      {t('baoCaoNhanCong.vuot.mocMoi')}
                    </Button>
                    {mocMoi && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => setMocMoi(null)}>
                        {t('common.cancel')}
                      </Button>
                    )}
                    {coTheXoa && (
                      <Button type="button" size="sm" variant="ghost" className="text-rose-600" disabled={xoaMoc.isPending} onClick={hoiXoaMoc}>
                        <Trash2 size={14} className="mr-1.5" />
                        {t('baoCaoNhanCong.vuot.xoaMoc')}
                      </Button>
                    )}
                  </div>
                )}
                <p className="text-xs m-0 font-medium text-foreground">
                  {mocMoi ? t('baoCaoNhanCong.vuot.mocMoiChuaLuu', { ngay: formatYmdToDisplay(mocMoi) }) : phamVi}
                </p>
              </div>
              <BangHeSo
                key={`${idChiNhanh}-${tuNgay}-${mocMoi ? 'moi' : ''}-${dataUpdatedAt}`}
                idChiNhanh={idChiNhanh}
                tuNgay={tuNgay}
                caiDat={caiDatMoc}
                coQuyen={coQuyen}
                viTri={viTri}
                onDaLuu={() => {
                  setMocChon(tuNgay);
                  setMocMoi(null);
                }}
              />
            </>
          )}
        </>
      )}
    </div>
  );
};

export default HeSoThuongVuotTab;
