import type { DinhMucDong } from './types';
import { dauThang, dinhMucHieuLuc } from './tinh-dinh-bien';

/**
 * Đọc số gõ tay kiểu Việt: '' → null; không phải số / số âm → NaN.
 * Dấu chấm: «1.500» là 1500 (nhóm nghìn), còn «0.8» / «12.5» là số lẻ — không để gõ 0.8 thành 8.
 */
export function docSo(s: string): number | null {
  const v = s.trim().replace(/\s/g, '');
  if (v === '') return null;
  let chuan: string;
  if (v.includes(',')) {
    if (!/^(\d+|[1-9]\d{0,2}(\.\d{3})+),\d*$/.test(v)) return NaN;
    chuan = v.replace(/\./g, '').replace(',', '.');
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(v)) {
    chuan = v.replace(/\./g, '');
  } else if (/^\d+(\.\d*)?$/.test(v)) {
    chuan = v;
  } else {
    return NaN;
  }
  return Number(chuan);
}

type DinhMucO = { idSanLuong: string; dinhMuc: number };

const khoaBo = (ds: readonly DinhMucO[]) =>
  ds
    .map((d) => `${d.idSanLuong}:${d.dinhMuc}`)
    .sort()
    .join('|');

/**
 * Bộ định mức thật sự ghi xuống khi bấm Lưu ở mốc `thang`:
 * - Không đổi gì so với bộ đang áp dụng → ghi lại đúng mốc cũ (không đẻ thêm mốc trùng).
 * - Bỏ hết định mức → ghi các loại cũ với số 0, vì mốc rỗng sẽ bị bộ cũ hơn thay chỗ.
 */
export function dinhMucGhi(cu: readonly DinhMucDong[], thang: string, moi: readonly DinhMucO[]): { hieuLucTu: string; dinhMuc: DinhMucO[] } {
  const dangAp = dinhMucHieuLuc(cu, thang);
  const boCu = dangAp.map(({ idSanLuong, dinhMuc }) => ({ idSanLuong, dinhMuc }));
  if (dangAp.length > 0 && khoaBo(boCu) === khoaBo(moi)) return { hieuLucTu: dangAp[0].hieuLucTu, dinhMuc: boCu };
  if (moi.length === 0) return { hieuLucTu: dauThang(thang), dinhMuc: boCu.map((d) => ({ ...d, dinhMuc: 0 })) };
  return { hieuLucTu: dauThang(thang), dinhMuc: [...moi] };
}
