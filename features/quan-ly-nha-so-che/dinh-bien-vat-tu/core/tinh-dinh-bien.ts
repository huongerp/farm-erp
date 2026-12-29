/**
 * Định biên vật tư — công thức đối chiếu (thay file Excel «Theo Dõi Định Biên Vật Tư»).
 *
 *   Thực tế dùng = tồn đầu + nhận trong tháng − tồn cuối          (ĐVT kho, rồi × hệ số ra ĐVT sử dụng)
 *   Định mức     = Σ sản lượng × định mức của từng loại sản lượng (ĐVT sử dụng)
 *   Tỷ lệ        = (thực tế − định mức) / định mức
 */
import type { DinhMucDong, DongKho, LoaiSanLuong, SoSanLuong, TonDem, VatTu } from './types';

/** Dùng thấp hơn định mức quá mức này (%) thì nhiều khả năng sót phiếu xuất, không coi là «Đạt». */
export const NGUONG_THAP_PCT = 10;

export type DanhGia = 'dat' | 'vuot' | 'thap' | 'chua_du';

/** Khử sai số dấu phẩy động khi cộng trừ số lẻ (0,1 + 0,2). */
const tron = (n: number) => Math.round(n * 1e6) / 1e6;

/** 'YYYY-MM' hoặc 'YYYY-MM-DD' → 'YYYY-MM-01'. */
export const dauThang = (thang: string) => `${thang.slice(0, 7)}-01`;

/** Tháng liền trước, dạng 'YYYY-MM-01'. */
export function thangTruoc(thang: string): string {
  const [y, m] = thang.split('-').map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
}

/** Bộ định mức áp cho tháng: trọn bộ dòng của mốc gần nhất ≤ tháng (mốc sau không cộng với mốc trước). */
export function dinhMucHieuLuc(dinhMuc: readonly DinhMucDong[], thang: string): DinhMucDong[] {
  const khoa = dauThang(thang);
  const moc = dinhMuc.reduce<string>((max, d) => (d.hieuLucTu <= khoa && d.hieuLucTu > max ? d.hieuLucTu : max), '');
  return moc ? dinhMuc.filter((d) => d.hieuLucTu === moc) : [];
}

/** Tên các vật tư có khai định mức theo loại sản lượng này, kể cả ở mốc cũ — còn dùng thì không xoá loại được. */
export function vatTuDungLoai(vatTu: readonly VatTu[], idSanLuong: string): string[] {
  return vatTu.filter((v) => v.dinhMuc.some((d) => d.idSanLuong === idSanLuong)).map((v) => v.ten);
}

export interface OSanLuong {
  loai: LoaiSanLuong;
  /** Số dùng để tính (số gõ tay đè số tự lấy); null = chưa có số nào. */
  so: number | null;
  /** Số tự lấy từ Báo cáo sơ chế; null = không có. */
  tuDong: number | null;
  /** Có ít nhất một chi nhánh dùng số gõ tay. */
  suaTay: boolean;
  /** Sản lượng từng tháng trong kỳ (để áp định mức theo mốc hiệu lực của từng tháng). */
  theoThang: { thang: string; so: number | null }[];
}

/** Gộp sản lượng các chi nhánh đang xem; ở từng chi nhánh số gõ tay đè số tự lấy. */
export function gopSanLuong(
  loai: readonly LoaiSanLuong[],
  chiNhanhIds: readonly string[],
  tuDong: readonly SoSanLuong[],
  nhapTay: readonly SoSanLuong[]
): OSanLuong[] {
  const khoa = (cn: string, sl: string, thang: string) => `${cn}|${sl}|${thang}`;
  const mTuDong = new Map(tuDong.map((r) => [khoa(r.idChiNhanh, r.idSanLuong, r.thang ?? ''), r.soLuong]));
  const mTay = new Map(nhapTay.map((r) => [khoa(r.idChiNhanh, r.idSanLuong, r.thang ?? ''), r.soLuong]));
  const cong = (a: number | null, b: number | undefined) => (b === undefined ? a : tron((a ?? 0) + b));
  const congDs = (ds: readonly (number | null)[]) => ds.reduce<number | null>((a, b) => (b == null ? a : tron((a ?? 0) + b)), null);
  return loai.map((l) => {
    const thangs = [
      ...new Set(
        [...tuDong, ...nhapTay].filter((r) => r.idSanLuong === l.id && chiNhanhIds.includes(r.idChiNhanh)).map((r) => r.thang ?? '')
      ),
    ].sort();
    const theoThang: { thang: string; so: number | null }[] = [];
    const dsTuDong: (number | null)[] = [];
    let suaTay = false;
    for (const thang of thangs) {
      let so: number | null = null;
      let auto: number | null = null;
      for (const cn of chiNhanhIds) {
        const k = khoa(cn, l.id, thang);
        const td = l.nguon === 'nhap_tay' ? undefined : mTuDong.get(k);
        const tay = mTay.get(k);
        auto = cong(auto, td);
        so = cong(so, tay ?? td);
        if (tay !== undefined) suaTay = true;
      }
      theoThang.push({ thang, so });
      dsTuDong.push(auto);
    }
    return { loai: l, so: congDs(theoThang.map((x) => x.so)), tuDong: congDs(dsTuDong), suaTay, theoThang };
  });
}

export interface SoKho {
  tonDau: number;
  nhan: number;
  /** Tổng phiếu xuất trong tháng (không gồm chuyển kho, kiểm kê). Chỉ để đối chiếu, không vào công thức `thucTe`. */
  xuat: number;
  tonCuoi: number;
  thucTe: number;
}

/**
 * Số kho của 1 vật tư ở 1 chi nhánh trong tháng.
 *
 * - Điều chỉnh kiểm kê TĂNG = hàng đã nhận mà chưa ghi phiếu nhập → tính vào «nhận».
 *   Điều chỉnh GIẢM = hàng đã dùng / hao hụt mà chưa ghi phiếu xuất → tự rơi vào «thực tế dùng».
 * - Có tồn đếm tháng trước: phần lệch sổ đã tính vào tháng trước. Phiếu điều chỉnh tháng này sửa đúng phần
 *   lệch đó thì không tính lần nữa; chưa sửa thì tồn cuối theo sổ phải mang phần lệch theo.
 */
export function tinhSoKho(dong: readonly DongKho[], demThangTruoc: number | null, demThangNay: number | null): SoKho {
  const tong = (lay: (d: DongKho) => number) => dong.reduce((s, d) => s + lay(d), 0);
  const soDau = tong((d) => d.tonDau);
  const soCuoi = tong((d) => d.tonCuoi);
  const dieuChinh = tong((d) => d.dieuChinh);

  const lech = demThangTruoc == null ? 0 : demThangTruoc - soDau;
  const daSua = lech * dieuChinh > 0 ? Math.sign(lech) * Math.min(Math.abs(lech), Math.abs(dieuChinh)) : 0;

  const tonDau = demThangTruoc ?? soDau;
  const nhan = tong((d) => d.nhap + d.chuyenDen - d.chuyenDi) + Math.max(dieuChinh - daSua, 0);
  const tonCuoi = demThangNay ?? soCuoi + (lech - daSua);
  return { tonDau: tron(tonDau), nhan: tron(nhan), xuat: tron(tong((d) => d.xuat)), tonCuoi: tron(tonCuoi), thucTe: tron(tonDau + nhan - tonCuoi) };
}

export function danhGia(thucTe: number, dinhMuc: number | null, nguongPct: number): { tyLe: number | null; ketQua: DanhGia } {
  if (dinhMuc == null || dinhMuc <= 0) return { tyLe: null, ketQua: 'chua_du' };
  const tyLe = (thucTe - dinhMuc) / dinhMuc;
  const pct = tron(tyLe * 100);
  return { tyLe, ketQua: pct > nguongPct ? 'vuot' : pct < -NGUONG_THAP_PCT ? 'thap' : 'dat' };
}

export interface DongDinhBien {
  vatTu: VatTu;
  dinhMuc: { loai: LoaiSanLuong; dinhMuc: number; sanLuong: number | null }[];
  kho: SoKho;
  /** Thực tế dùng theo ĐVT sử dụng. */
  thucTeSuDung: number;
  dinhMucSuDung: number | null;
  chenh: number | null;
  tyLe: number | null;
  ketQua: DanhGia;
  /** Tồn đếm + ghi chú tháng này (chỉ khi xem đúng một chi nhánh). */
  tonDem: number | null;
  ghiChuThang: string;
  /** Có chi nhánh đang dùng tồn đếm thay tồn sổ. */
  coTonDem: boolean;
  chiTiet: DongKho[];
}

export interface DuLieuDinhBien {
  /** Kỳ xem [tu, den] (YYYY-MM-DD); rỗng = không giới hạn đầu/cuối. */
  tu: string;
  den: string;
  chiNhanhIds: readonly string[];
  vatTu: readonly VatTu[];
  loaiSanLuong: readonly LoaiSanLuong[];
  kho: readonly DongKho[];
  tuDong: readonly SoSanLuong[];
  nhapTay: readonly SoSanLuong[];
  /** Tồn đếm của tháng cuối kỳ và tháng liền trước đầu kỳ (nếu đầu kỳ là ngày 1). */
  tonDem: readonly TonDem[];
}

/** Tháng có hàng ra vào, có tồn đếm hoặc có định mức thì mới đáng hiện (tồn nằm yên thì ẩn). */
function coPhatSinh(d: DongDinhBien): boolean {
  return (
    d.coTonDem ||
    d.ghiChuThang !== '' ||
    (d.dinhMucSuDung ?? 0) > 0 ||
    d.kho.thucTe !== 0 ||
    d.chiTiet.some((r) => r.nhap !== 0 || r.chuyenDen !== 0 || r.chuyenDi !== 0 || r.xuat !== 0 || r.dieuChinh !== 0)
  );
}

export function tinhDinhBien(p: DuLieuDinhBien): { sanLuong: OSanLuong[]; dong: DongDinhBien[]; soDongAn: number } {
  const thangDen = p.den ? p.den.slice(0, 7) : '';
  const thangTu = p.tu ? p.tu.slice(0, 7) : '';
  // Tồn đếm là số đếm cuối tháng: dùng số của tháng cuối kỳ làm tồn cuối, số tháng trước làm
  // tồn đầu chỉ khi đầu kỳ đúng ngày 1 (đầu tháng); kỳ bắt đầu giữa tháng thì để tồn sổ.
  const khoaDen = thangDen ? dauThang(thangDen) : '';
  const khoaTruocTu = p.tu && p.tu === `${thangTu}-01` ? thangTruoc(dauThang(thangTu)) : '';
  const khoaNhap = p.tu && p.den && thangTu === thangDen ? dauThang(thangTu) : '';
  const thangAnchor = thangDen || thangTu;
  const sanLuong = gopSanLuong(p.loaiSanLuong, p.chiNhanhIds, p.tuDong, p.nhapTay);
  const slTheoId = new Map(sanLuong.map((o) => [o.loai.id, o]));
  const thangCua = (t: string) => t || thangAnchor;
  const thangs = new Set<string>();
  for (const o of sanLuong) for (const x of o.theoThang) thangs.add(thangCua(x.thang));
  if (thangs.size === 0 && thangAnchor) thangs.add(thangAnchor);
  const dsThang = [...thangs].sort();
  const motNoi = p.chiNhanhIds.length === 1;
  const timDem = (thang: string, cn: string, vt: string) =>
    p.tonDem.find((r) => r.thang === thang && r.idChiNhanh === cn && r.idVatTu === vt);

  const tatCa = p.vatTu.map((vt): DongDinhBien => {
    const chiTiet = p.kho.filter((r) => r.idVatTu === vt.id && p.chiNhanhIds.includes(r.idChiNhanh));
    const kho: SoKho = { tonDau: 0, nhan: 0, xuat: 0, tonCuoi: 0, thucTe: 0 };
    let coTonDem = false;
    for (const cn of p.chiNhanhIds) {
      const nay = khoaDen ? (timDem(khoaDen, cn, vt.id)?.tonDem ?? null) : null;
      const truoc = khoaTruocTu ? (timDem(khoaTruocTu, cn, vt.id)?.tonDem ?? null) : null;
      const s = tinhSoKho(chiTiet.filter((r) => r.idChiNhanh === cn), truoc, nay);
      kho.tonDau = tron(kho.tonDau + s.tonDau);
      kho.nhan = tron(kho.nhan + s.nhan);
      kho.xuat = tron(kho.xuat + s.xuat);
      kho.tonCuoi = tron(kho.tonCuoi + s.tonCuoi);
      kho.thucTe = tron(kho.thucTe + s.thucTe);
      if (nay != null) coTonDem = true;
    }

    // Định mức có thể đổi theo mốc tháng: cộng từng tháng theo định mức hiệu lực của tháng đó.
    const gopDm = new Map<string, { loai: LoaiSanLuong; dinhMuc: number; sanLuong: number | null }>();
    for (const thang of dsThang) {
      for (const d of dinhMucHieuLuc(vt.dinhMuc, thang)) {
        const o = slTheoId.get(d.idSanLuong);
        if (!o) continue;
        const sl = o.theoThang.find((x) => thangCua(x.thang) === thang)?.so ?? null;
        const k = `${d.idSanLuong}|${d.dinhMuc}`;
        const cu = gopDm.get(k);
        if (cu) {
          if (sl != null) cu.sanLuong = tron((cu.sanLuong ?? 0) + sl);
        } else {
          gopDm.set(k, { loai: o.loai, dinhMuc: d.dinhMuc, sanLuong: sl });
        }
      }
    }
    const dinhMuc = [...gopDm.values()];
    const coSanLuong = dinhMuc.some((d) => d.sanLuong != null);
    const dinhMucSuDung = coSanLuong ? tron(dinhMuc.reduce((s, d) => s + (d.sanLuong ?? 0) * d.dinhMuc, 0)) : null;
    const thucTeSuDung = tron(kho.thucTe * vt.heSoQuyDoi);
    const kq = danhGia(thucTeSuDung, dinhMucSuDung, vt.nguongPct);
    const oNhap = motNoi && khoaNhap ? timDem(khoaNhap, p.chiNhanhIds[0], vt.id) : undefined;
    return {
      vatTu: vt,
      dinhMuc,
      kho,
      thucTeSuDung,
      dinhMucSuDung,
      chenh: kq.tyLe == null || dinhMucSuDung == null ? null : tron(thucTeSuDung - dinhMucSuDung),
      tyLe: kq.tyLe,
      ketQua: kq.ketQua,
      tonDem: oNhap?.tonDem ?? null,
      ghiChuThang: oNhap?.ghiChu ?? '',
      coTonDem,
      chiTiet,
    };
  });
  const dong = tatCa.filter(coPhatSinh);
  return { sanLuong, dong, soDongAn: tatCa.length - dong.length };
}

export function demKetQua(dong: readonly DongDinhBien[]): Record<DanhGia, number> {
  const kq: Record<DanhGia, number> = { dat: 0, vuot: 0, thap: 0, chua_du: 0 };
  for (const d of dong) kq[d.ketQua] += 1;
  return kq;
}
