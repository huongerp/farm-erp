/**
 * Chuỗi mặc định cho DM kế toán + Phân loại của dòng đơn đặt hàng.
 *
 * - DM kế toán: hàng hoá → danh mục hàng hoá cấp 2 → cấp 1 (danh mục nào có DM KT mặc định thì dùng).
 * - Phân loại: theo «Phân loại» của DM kế toán; chưa có DM KT thì theo luật từ khoá của file Excel
 *   kế toán áp lên tên danh mục hàng hoá (cấp 1 trước, cấp 2 sau).
 * - Chỉ thay ô khi đang trống hoặc đang mang đúng giá trị tự điền lần trước — giá trị người dùng
 *   tự chọn thì giữ.
 */
import type { PhanLoaiChuan } from './constants';

export type NguonDmKeToan = 'hang' | 'nhom' | 'nhom-cha';

export interface HangHoaDmKtLite {
  id_danh_muc_ke_toan?: string | null;
  danh_muc_id?: string | null;
  danh_muc_cha_id?: string | null;
}

/** id danh mục hàng hoá → id DM kế toán mặc định của danh mục đó. */
export type DmKtTheoDanhMuc = Record<string, string | null | undefined>;

export function dmKeToanMacDinh(
  hang: HangHoaDmKtLite | null | undefined,
  dmKtTheoDanhMuc: DmKtTheoDanhMuc
): { id: string | null; nguon: NguonDmKeToan | null } {
  if (!hang) return { id: null, nguon: null };
  if (hang.id_danh_muc_ke_toan) return { id: hang.id_danh_muc_ke_toan, nguon: 'hang' };
  const capHai = hang.danh_muc_id ? dmKtTheoDanhMuc[hang.danh_muc_id] : null;
  if (capHai) return { id: capHai, nguon: 'nhom' };
  const capMot = hang.danh_muc_cha_id ? dmKtTheoDanhMuc[hang.danh_muc_cha_id] : null;
  if (capMot) return { id: capMot, nguon: 'nhom-cha' };
  return { id: null, nguon: null };
}

interface LuatPhanLoai {
  phanLoai: PhanLoaiChuan;
  /** Chứa chuỗi con (không phân biệt hoa thường) — như hàm SEARCH của Excel. */
  chua: string[];
  /** Bằng đúng cả tên (dùng cho từ ngắn dễ khớp nhầm, vd «Điện» ≠ «Bình điện»). */
  bang?: string[];
}

/** Thứ tự = thứ tự IF lồng nhau trong công thức cột «Phân loại» của file Excel kế toán. */
const LUAT_PHAN_LOAI: LuatPhanLoai[] = [
  { phanLoai: 'Nhiên liệu', chua: ['nhiên liệu', 'xăng dầu', 'nhớt', 'tiền điện'], bang: ['điện'] },
  {
    phanLoai: 'Hạ tầng',
    chua: ['hạ tầng', 'htt', 'ròng rọc', 'chống đổ', 'công trình nhà thầu'],
  },
  { phanLoai: 'Cây giống', chua: ['cây giống'] },
  { phanLoai: 'Công tác', chua: ['công tác'] },
  { phanLoai: 'Chi phí khác', chua: ['chi khác'] },
  { phanLoai: 'Phân thuốc', chua: ['phân thuốc'] },
];

const chuan = (s: string | null | undefined) => (s ?? '').normalize('NFC').trim().toLocaleLowerCase('vi');

function khopLuat(ten: string): PhanLoaiChuan | null {
  if (!ten) return null;
  for (const luat of LUAT_PHAN_LOAI) {
    if (luat.bang?.includes(ten) || luat.chua.some((k) => ten.includes(k))) return luat.phanLoai;
  }
  return null;
}

/** Phân loại suy từ tên danh mục hàng hoá (khi dòng chưa có DM kế toán). */
export function phanLoaiTheoDanhMucHangHoa(
  cap1: string | null | undefined,
  cap2: string | null | undefined
): PhanLoaiChuan | null {
  const t1 = chuan(cap1);
  const t2 = chuan(cap2);
  const khop = khopLuat(t1) ?? khopLuat(t2);
  if (khop) return khop;
  // Nhóm «còn lại» của Excel (Vật tư, Thiết bị, Sửa chữa, Vận chuyển, Khác…) gần như phủ hết.
  return t1 || t2 ? 'Chi phí vận hành' : null;
}

export function phanLoaiMacDinh(
  dmKt: { phan_loai?: string | null } | null | undefined,
  cap1: string | null | undefined,
  cap2: string | null | undefined
): string | null {
  return dmKt?.phan_loai?.trim() || phanLoaiTheoDanhMucHangHoa(cap1, cap2);
}

/** Ô tự điền: thay khi trống hoặc khi đang là giá trị tự điền cũ; người dùng tự chọn thì giữ. */
export function thayTheoMacDinh<T extends string>(
  hienTai: T | null | undefined,
  macDinhCu: T | null | undefined,
  macDinhMoi: T | null | undefined
): T | null {
  if (!hienTai || hienTai === macDinhCu) return macDinhMoi ?? null;
  return hienTai;
}

export interface HangCanGhiDmKt {
  id_hang_hoa: string;
  id_dm_moi: string;
  id_dm_cu: string | null;
  /** Tick sẵn khi hàng chưa có DM KT; hàng đã có DM KT khác thì để người dùng tự quyết. */
  chonSan: boolean;
}

/**
 * Hàng hoá trên đơn có DM KT khác mặc định đang lưu ở hàng (hoặc hàng chưa có) — để hỏi
 * «lưu làm mặc định cho hàng hoá». Một hàng nằm nhiều dòng với DM KT khác nhau thì bỏ qua (không rõ chọn cái nào).
 */
export function gomHangCanGhiDmKt(
  dong: ReadonlyArray<{ id_hang_hoa: string; id_danh_muc_ke_toan?: string | null }>,
  dmKtCuaHang: (idHangHoa: string) => string | null | undefined
): HangCanGhiDmKt[] {
  const theoHang = new Map<string, Set<string>>();
  for (const d of dong) {
    if (!d.id_hang_hoa || !d.id_danh_muc_ke_toan) continue;
    const s = theoHang.get(d.id_hang_hoa) ?? new Set<string>();
    s.add(d.id_danh_muc_ke_toan);
    theoHang.set(d.id_hang_hoa, s);
  }
  const ketQua: HangCanGhiDmKt[] = [];
  for (const [id_hang_hoa, tap] of theoHang) {
    if (tap.size !== 1) continue;
    const [id_dm_moi] = tap;
    const id_dm_cu = dmKtCuaHang(id_hang_hoa) ?? null;
    if (id_dm_cu === id_dm_moi) continue;
    ketQua.push({ id_hang_hoa, id_dm_moi, id_dm_cu, chonSan: id_dm_cu == null });
  }
  return ketQua;
}
