/**
 * Checklist đánh giá farm của 1 lượt audit (migration 141).
 * Logic thuần: dựng ảnh chụp từ danh mục tiêu chí, tổng hợp điểm / số lỗi / đủ hạng mục,
 * chuyển đổi jsonb snake_case ↔ kiểu TS camelCase. Không phụ thuộc React.
 */

export type KetQuaTieuChi = 'dat' | 'khong_dat' | 'na' | null;

/** 1 tiêu chí trong ảnh chụp của lượt audit (cột `checklist` của fp_farm_kpi_audit_luot). */
export interface ChecklistItem {
  idTieuChi: string;
  nhom: string;
  ten: string;
  cachKiem: string | null;
  trongYeu: boolean;
  ketQua: KetQuaTieuChi;
  ghiChu: string;
  /** Đường dẫn ảnh lỗi `/media/f/...`. */
  anh: string[];
}

/** 1 dòng danh mục tiêu chí (bảng fp_var_kpi_audit_tieu_chi). */
export interface TieuChiAudit {
  id: string;
  nhom: string;
  ten: string;
  cachKiem: string | null;
  trongYeu: boolean;
  thuTu: number;
  dangDung: boolean;
}

export interface TongHopChecklist {
  soDat: number;
  soKhongDat: number;
  soNa: number;
  soChuaCham: number;
  /** Điểm = Đạt / (Đạt + Không đạt) × 100, làm tròn 2 số; toàn N/A = 100; rỗng = 0. */
  diem: number;
  /** Đã chấm hết mọi tiêu chí. */
  chamHet: boolean;
  /** Đủ hạng mục = chấm hết VÀ mọi lỗi đều có ảnh (khớp KPI «đủ 20 mục kèm ảnh lỗi thực tế»). */
  du20Muc: boolean;
  /** Số lỗi CAPA = số tiêu chí Không đạt. */
  soLoi: number;
  soLoiCoBangChung: number;
}

/** Ảnh chụp checklist cho lượt mới: chỉ tiêu chí đang dùng, theo thứ tự, kết quả để trống. */
export function taoChecklistTuDanhMuc(danhMuc: readonly TieuChiAudit[]): ChecklistItem[] {
  return danhMuc
    .filter((x) => x.dangDung)
    .slice()
    .sort((a, b) => a.thuTu - b.thuTu)
    .map((x) => ({
      idTieuChi: x.id,
      nhom: x.nhom,
      ten: x.ten,
      cachKiem: x.cachKiem,
      trongYeu: x.trongYeu,
      ketQua: null,
      ghiChu: '',
      anh: [],
    }));
}

/**
 * Tổng hợp điểm / số lỗi / mức đầy đủ của 1 checklist.
 * DB tính lại y hệt khi lưu (trigger fn_kpi_audit_tinh_checklist, migration 143) — sửa công thức thì sửa cả hai.
 */
export function tongHopChecklist(items: readonly ChecklistItem[]): TongHopChecklist {
  let soDat = 0;
  let soKhongDat = 0;
  let soNa = 0;
  let soChuaCham = 0;
  let soLoiCoBangChung = 0;

  for (const it of items) {
    if (it.ketQua === 'dat') soDat += 1;
    else if (it.ketQua === 'khong_dat') {
      soKhongDat += 1;
      if (it.anh.length > 0) soLoiCoBangChung += 1;
    } else if (it.ketQua === 'na') soNa += 1;
    else soChuaCham += 1;
  }

  const mau = soDat + soKhongDat;
  const diem = mau > 0 ? Math.round((soDat / mau) * 10000) / 100 : items.length > 0 && soNa === items.length ? 100 : 0;
  const chamHet = items.length > 0 && soChuaCham === 0;

  return {
    soDat,
    soKhongDat,
    soNa,
    soChuaCham,
    diem,
    chamHet,
    du20Muc: chamHet && soKhongDat === soLoiCoBangChung,
    soLoi: soKhongDat,
    soLoiCoBangChung,
  };
}

// ---- Chuyển đổi jsonb (snake_case) ↔ TS (camelCase) -------------------------------

const chuoi = (v: unknown): string => (typeof v === 'string' ? v : '');

/** 1 phần tử jsonb → ChecklistItem; dữ liệu hỏng thì trả null (bỏ qua). */
export function mapChecklistItem(raw: unknown): ChecklistItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const ten = chuoi(o.ten);
  if (!ten) return null;
  const kq = o.ket_qua;
  return {
    idTieuChi: o.id_tieu_chi == null ? '' : String(o.id_tieu_chi),
    nhom: chuoi(o.nhom),
    ten,
    cachKiem: typeof o.cach_kiem === 'string' && o.cach_kiem !== '' ? o.cach_kiem : null,
    trongYeu: o.trong_yeu === true,
    ketQua: kq === 'dat' || kq === 'khong_dat' || kq === 'na' ? kq : null,
    ghiChu: chuoi(o.ghi_chu),
    anh: Array.isArray(o.anh) ? o.anh.filter((u): u is string => typeof u === 'string' && u !== '') : [],
  };
}

/** Cột jsonb → danh sách checklist; không phải mảng → []. */
export function mapChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(mapChecklistItem).filter((x): x is ChecklistItem => x != null);
}

/** Checklist → jsonb snake_case để ghi DB. */
export function checklistSangJson(items: readonly ChecklistItem[]): Record<string, unknown>[] {
  return items.map((x) => ({
    id_tieu_chi: x.idTieuChi,
    nhom: x.nhom,
    ten: x.ten,
    cach_kiem: x.cachKiem,
    trong_yeu: x.trongYeu,
    ket_qua: x.ketQua,
    ghi_chu: x.ghiChu,
    anh: x.anh,
  }));
}
