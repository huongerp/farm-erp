/**
 * Ghi dữ liệu: tạo, sửa, đổi trạng thái, xoá, import.
 * (Tách từ phieu-kho-pt-db.service.ts — file gốc là barrel re-export.)
 */
import { db, throwDbError } from '../../../../lib/db';
import type { PhieuKhoPT, LoaiPhieuKhoPT, TrangThaiPhieuKhoPT, HanhDongXinSuaPhieuKhoPT } from '../core/types';
import type { PhieuKhoPTFormValues } from '../core/schema';
import { trangThaiSauKhiSua } from '../core/quyen-sua-phieu';
import i18n from '../../../../lib/i18n';
import { getKhoRef } from '../../../kho-van/danh-sach-kho/services/kho-service';
import { getAllFarmHangHoa } from '../../hang-hoa-phan-thuoc/services/farm-hang-hoa-service';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { formatDbError } from '../../../../lib/db-errors';
import { chunkBy } from '../../../../lib/import-bulk';
import { normalizeText } from '../../../../lib/import-common';
import type { ImportErrorRow } from '../../../../lib/import-types';
import { planPhieuKhoPTImport, type ExistingSoPhieu, type PhieuKhoPTImportRow } from '../utils/import-phieu-kho-pt';
import { applyDelta, buildTonMap, findDuoiDinhMuc, findVuotTon, khoCanKiemTra, phieuDelta, type DuoiDinhMuc, type TonMap, type VuotTon } from '../utils/ton-kho-check';
import { getTonKhoPTMatrixByKhoIds } from '../../ton-kho-phan-thuoc/services/farm-ton-kho-pt';
import type { KhoBienThe } from '../../kho-bien-the/bien-the';
import { PHIEU_PT_HEADER_ROW_SELECT, PhieuKhoPTDbRow } from './phieu-kho-pt-db-mappers';
import { getNextSoPhieuFarmPtDb, getPhieuKhoPTByIdDb } from './phieu-kho-pt-db-queries';

type HangHoaSnapshot = Record<string, { ten_hang_hoa: string; don_vi_tinh?: string; pham_cap?: string | null }>;

async function getHangHoaSnapshotMap(bt: KhoBienThe): Promise<{
  map: HangHoaSnapshot;
  tenById: Record<string, string>;
  dinhMucById: Record<string, number | null>;
}> {
  const hangHoaList = await getAllFarmHangHoa(bt);
  const map: HangHoaSnapshot = {};
  const tenById: Record<string, string> = {};
  const dinhMucById: Record<string, number | null> = {};
  hangHoaList.forEach((h) => {
    map[h.id] = { ten_hang_hoa: h.ten_hang_hoa ?? '', don_vi_tinh: h.dvt ?? undefined, pham_cap: h.pham_cap ?? null };
    tenById[h.id] = h.ma_hang_hoa ? `${h.ma_hang_hoa} – ${h.ten_hang_hoa ?? ''}` : (h.ten_hang_hoa ?? h.id);
    dinhMucById[h.id] = h.dinh_muc;
  });
  return { map, tenById, dinhMucById };
}

/** Dòng chi tiết hợp lệ của form (bỏ dòng trống / số lượng 0 như trước). */
function validChiTiet(data: PhieuKhoPTFormValues) {
  return (data.chi_tiet ?? []).filter((c) => c.id_hang_hoa?.trim() && Number(c.so_luong) > 0);
}

function buildChiTietRows(
  idPhieu: number,
  chiTiet: ReturnType<typeof validChiTiet>,
  hangHoaMap: HangHoaSnapshot,
  nguoiTaoId: number | null,
  tenNguoiTao: string | null
) {
  return chiTiet.map((c) => {
    const h = hangHoaMap[c.id_hang_hoa.trim()];
    const sl = Number(c.so_luong);
    const dg = c.don_gia != null ? Number(c.don_gia) : 0;
    return {
      id_phieu_kho: idPhieu,
      id_hang_hoa: Number(c.id_hang_hoa),
      ten_hang_hoa: h?.ten_hang_hoa ?? null,
      don_vi_tinh: h?.don_vi_tinh ?? null,
      // Để trống trên form → lấy phẩm cấp của danh mục hàng hóa (snapshot lúc lập phiếu).
      pham_cap: c.pham_cap?.trim() || h?.pham_cap || null,
      // Hạng mục KHÔNG suy từ hàng hóa — chỉ lấy những gì người lập gõ/chọn trên dòng.
      hang_muc: c.hang_muc?.trim() || null,
      so_luong: sl,
      don_gia: dg,
      thanh_tien: sl * dg,
      so_lot: c.so_lot?.trim() || null,
      ghi_chu: c.ghi_chu?.trim() || null,
      nguoi_tao_id: nguoiTaoId,
      ten_nguoi_tao: tenNguoiTao,
    };
  });
}

function formatSoLuongTon(n: number): string {
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
}

/** Thông điệp cảnh báo tồn âm liệt kê từng hàng × kho — chỉ cảnh báo, không chặn lưu. */
function vuotTonMessage(
  items: VuotTon[],
  khoMap: Record<string, string>,
  hangTenById: Record<string, string>
): string {
  const detail = items
    .map((v) =>
      i18n.t('phieuKhoPhanThuoc.service.vuotTonItem', {
        hang: hangTenById[v.id_hang_hoa] ?? `#${v.id_hang_hoa}`,
        kho: khoMap[v.id_kho] ?? `#${v.id_kho}`,
        ton: formatSoLuongTon(v.ton),
        can: formatSoLuongTon(v.can),
      })
    )
    .join('; ');
  return i18n.t('phieuKhoPhanThuoc.service.canhBaoTonAm', { detail });
}

/**
 * Gộp cảnh báo tồn âm + dưới định mức thành một câu toast (null = không có gì để báo).
 * Ô đã báo âm thì bỏ khỏi danh sách dưới định mức để không lặp.
 */
function canhBaoTonMessage(
  vuot: VuotTon[],
  duoi: DuoiDinhMuc[],
  khoMap: Record<string, string>,
  hangTenById: Record<string, string>
): string | null {
  const daBaoAm = new Set(vuot.map((v) => `${v.id_kho}|${v.id_hang_hoa}`));
  const conLai = duoi.filter((d) => !daBaoAm.has(`${d.id_kho}|${d.id_hang_hoa}`));
  const parts: string[] = [];
  if (vuot.length > 0) parts.push(vuotTonMessage(vuot, khoMap, hangTenById));
  if (conLai.length > 0) {
    const detail = conLai
      .map((d) =>
        i18n.t('phieuKhoPhanThuoc.service.duoiDinhMucItem', {
          hang: hangTenById[d.id_hang_hoa] ?? `#${d.id_hang_hoa}`,
          kho: khoMap[d.id_kho] ?? `#${d.id_kho}`,
          sau: formatSoLuongTon(d.sau),
          dinhMuc: formatSoLuongTon(d.dinh_muc),
        })
      )
      .join('; ');
    parts.push(i18n.t('phieuKhoPhanThuoc.service.canhBaoDuoiDinhMuc', { detail }));
  }
  return parts.length > 0 ? parts.join('. ') : null;
}

/** Tồn hiện tại của các kho mà phiếu làm giảm (một request). */
async function loadTonForDeltas(bt: KhoBienThe, ...deltas: TonMap[]): Promise<TonMap> {
  const khoIds = khoCanKiemTra(...deltas);
  if (khoIds.length === 0) return new Map();
  return buildTonMap(await getTonKhoPTMatrixByKhoIds(bt, khoIds));
}

function formToDeltaInput(data: PhieuKhoPTFormValues, lines: ReturnType<typeof validChiTiet>) {
  return {
    loai: data.loai as LoaiPhieuKhoPT,
    kho_id: data.kho_id,
    kho_den_id: data.loai === 'chuyển' ? data.kho_den_id : null,
    trang_thai: data.trang_thai,
    lines: lines.map((c) => ({ id_hang_hoa: c.id_hang_hoa.trim(), so_luong: Number(c.so_luong) })),
  };
}

function headerPayloadFromForm(
  data: PhieuKhoPTFormValues,
  khoMap: Record<string, string>,
  nguoiTaoId: number | null,
  tenNguoiTao: string | null,
  trangThai: string = data.trang_thai
) {
  const loai = data.loai as LoaiPhieuKhoPT;
  return {
    so_phieu: data.so_phieu.trim(),
    ngay: data.ngay.trim(),
    loai,
    kho_id: Number(data.kho_id),
    ten_kho: khoMap[String(data.kho_id)] ?? null,
    kho_den_id: loai === 'chuyển' && data.kho_den_id ? Number(data.kho_den_id) : null,
    ten_kho_den: loai === 'chuyển' && data.kho_den_id ? (khoMap[String(data.kho_den_id)] ?? null) : null,
    trang_thai: trangThai,
    mo_ta: data.mo_ta?.trim() || null,
    nguoi_tao_id: nguoiTaoId,
    ten_nguoi_tao: tenNguoiTao,
    id_de_xuat_mua_hang: data.id_de_xuat_mua_hang ? Number(data.id_de_xuat_mua_hang) : null,
    so_phieu_de_xuat: data.so_phieu_de_xuat?.trim() || null,
  };
}

async function loadKhoNvMaps() {
  const [khoList, employees] = await Promise.all([getKhoRef(), getEmployeesRef()]);
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => {
    khoMap[k.id] = k.ten_kho;
  });
  const nvMap: Record<string, string> = {};
  employees.forEach((e) => {
    nvMap[e.id] = e.ho_ten;
  });
  return { khoMap, nvMap };
}

/** Kết quả lưu phiếu: kèm cảnh báo tồn âm (nếu có) để hook hiện toast — phiếu vẫn được ghi. */
export interface PhieuKhoPTSaveResult {
  phieu: PhieuKhoPT;
  canhBaoTon: string | null;
}

export async function createPhieuKhoPTDb(bt: KhoBienThe, data: PhieuKhoPTFormValues): Promise<PhieuKhoPTSaveResult> {
  const loai = data.loai as LoaiPhieuKhoPT;
  const soPhieu = data.so_phieu.trim();
  const { data: existing } = await db.from(bt.bang.phieuKho).select('id').eq('so_phieu', soPhieu).eq('loai', loai).maybeSingle();
  if (existing) throw new Error(i18n.t('phieuKhoPhanThuoc.service.duplicateCode'));

  const chiTiet = validChiTiet(data);
  const newDelta = phieuDelta(formToDeltaInput(data, chiTiet));
  const [{ khoMap, nvMap }, { map: hangHoaMap, tenById, dinhMucById }, ton] = await Promise.all([
    loadKhoNvMaps(),
    getHangHoaSnapshotMap(bt),
    loadTonForDeltas(bt, newDelta),
  ]);
  const canhBaoTon = canhBaoTonMessage(
    findVuotTon(ton, newDelta),
    findDuoiDinhMuc(ton, newDelta, new Map(), dinhMucById),
    khoMap,
    tenById
  );

  const nguoiTaoId = data.nguoi_tao_id != null ? Number(data.nguoi_tao_id) : null;
  const tenNguoiTao = nguoiTaoId != null ? (nvMap[String(nguoiTaoId)] ?? null) : null;

  const { data: inserted, error } = await db
    .from(bt.bang.phieuKho)
    .insert(headerPayloadFromForm(data, khoMap, nguoiTaoId, tenNguoiTao))
    .select(PHIEU_PT_HEADER_ROW_SELECT)
    .single();
  if (error) throwDbError(error);
  const idPhieu = (inserted as PhieuKhoPTDbRow).id;

  if (chiTiet.length > 0) {
    const { error: errCt } = await db
      .from(bt.bang.phieuKhoChiTiet)
      .insert(buildChiTietRows(idPhieu, chiTiet, hangHoaMap, nguoiTaoId, tenNguoiTao));
    if (errCt) {
      // Bù trừ: không để lại phiếu rỗng khi ghi dòng lỗi.
      await db.from(bt.bang.phieuKho).delete().eq('id', idPhieu);
      throwDbError(errCt);
    }
  }

  const got = await getPhieuKhoPTByIdDb(bt, String(idPhieu));
  if (!got) throw new Error(i18n.t('phieuKhoPhanThuoc.service.notFound'));
  return { phieu: got, canhBaoTon };
}

/**
 * Sửa phiếu theo thứ tự an toàn: ghi dòng MỚI trước, xong mới xoá dòng CŨ theo id.
 * Bước nào lỗi thì hoàn lại header + bỏ dòng mới → phiếu giữ nguyên như trước khi sửa,
 * không còn ca "xoá hết dòng rồi insert lỗi" làm phiếu mất dòng.
 *
 * `capCao` quyết định trạng thái sau khi sửa: người được cấp quyền sửa phiếu đã duyệt thì
 * phiếu về 'Chờ duyệt' (core/quyen-sua-phieu.ts — trigger DB cũng ép như vậy).
 */
export async function updatePhieuKhoPTDb(
  bt: KhoBienThe,
  id: string,
  data: PhieuKhoPTFormValues,
  capCao: boolean
): Promise<PhieuKhoPTSaveResult> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('phieuKhoPhanThuoc.service.notFound'));

  const [{ data: oldRow, error: fetchErr }, { data: oldLines, error: oldLinesErr }] = await Promise.all([
    db.from(bt.bang.phieuKho).select(PHIEU_PT_HEADER_ROW_SELECT).eq('id', idNum).maybeSingle(),
    db.from(bt.bang.phieuKhoChiTiet).select('id, id_hang_hoa, so_luong').eq('id_phieu_kho', idNum),
  ]);
  if (fetchErr || !oldRow) throw new Error(i18n.t('phieuKhoPhanThuoc.service.notFound'));
  if (oldLinesErr) throwDbError(oldLinesErr);
  const old = oldRow as PhieuKhoPTDbRow;
  const oldCt = (oldLines ?? []) as { id: number; id_hang_hoa: number; so_luong: number | string }[];

  const soPhieu = data.so_phieu.trim();
  const loaiForUnique = data.loai as LoaiPhieuKhoPT;
  const { data: other } = await db
    .from(bt.bang.phieuKho)
    .select('id')
    .eq('so_phieu', soPhieu)
    .eq('loai', loaiForUnique)
    .neq('id', idNum)
    .maybeSingle();
  if (other) throw new Error(i18n.t('phieuKhoPhanThuoc.service.duplicateCode'));

  const chiTiet = validChiTiet(data);
  const newDelta = phieuDelta(formToDeltaInput(data, chiTiet));
  const oldDelta = phieuDelta({
    loai: old.loai as LoaiPhieuKhoPT,
    kho_id: String(old.kho_id),
    kho_den_id: old.kho_den_id != null ? String(old.kho_den_id) : null,
    trang_thai: old.trang_thai,
    lines: oldCt.map((c) => ({ id_hang_hoa: String(c.id_hang_hoa), so_luong: Number(c.so_luong) })),
  });
  const [{ khoMap, nvMap }, { map: hangHoaMap, tenById, dinhMucById }, ton] = await Promise.all([
    loadKhoNvMaps(),
    getHangHoaSnapshotMap(bt),
    loadTonForDeltas(bt, newDelta, oldDelta),
  ]);
  const canhBaoTon = canhBaoTonMessage(
    findVuotTon(ton, newDelta, oldDelta),
    findDuoiDinhMuc(ton, newDelta, oldDelta, dinhMucById),
    khoMap,
    tenById
  );

  const nguoiTaoId = data.nguoi_tao_id != null ? Number(data.nguoi_tao_id) : null;
  const tenNguoiTao = nguoiTaoId != null ? (nvMap[String(nguoiTaoId)] ?? null) : null;

  const trangThaiMoi = trangThaiSauKhiSua(old.trang_thai as TrangThaiPhieuKhoPT, capCao);
  const { error: updateErr } = await db
    .from(bt.bang.phieuKho)
    .update(headerPayloadFromForm(data, khoMap, nguoiTaoId, tenNguoiTao, trangThaiMoi))
    .eq('id', idNum);
  if (updateErr) throwDbError(updateErr);

  const restoreHeader = () =>
    db
      .from(bt.bang.phieuKho)
      .update({
        so_phieu: old.so_phieu,
        ngay: old.ngay,
        loai: old.loai,
        kho_id: old.kho_id,
        ten_kho: old.ten_kho,
        kho_den_id: old.kho_den_id,
        ten_kho_den: old.ten_kho_den,
        trang_thai: old.trang_thai,
        mo_ta: old.mo_ta ?? null,
        nguoi_tao_id: old.nguoi_tao_id,
        ten_nguoi_tao: old.ten_nguoi_tao,
        id_de_xuat_mua_hang: old.id_de_xuat_mua_hang ?? null,
        so_phieu_de_xuat: old.so_phieu_de_xuat ?? null,
      })
      .eq('id', idNum);

  let newIds: number[] = [];
  if (chiTiet.length > 0) {
    const { data: insertedCt, error: errCt } = await db
      .from(bt.bang.phieuKhoChiTiet)
      .insert(buildChiTietRows(idNum, chiTiet, hangHoaMap, nguoiTaoId, tenNguoiTao))
      .select('id');
    if (errCt) {
      await restoreHeader();
      throwDbError(errCt);
    }
    newIds = ((insertedCt ?? []) as { id: number }[]).map((r) => r.id);
  }

  const oldIds = oldCt.map((c) => c.id);
  if (oldIds.length > 0) {
    const { error: delErr } = await db.from(bt.bang.phieuKhoChiTiet).delete().in('id', oldIds);
    if (delErr) {
      if (newIds.length > 0) await db.from(bt.bang.phieuKhoChiTiet).delete().in('id', newIds);
      await restoreHeader();
      throwDbError(delErr);
    }
  }

  const got = await getPhieuKhoPTByIdDb(bt, id);
  if (!got) throw new Error(i18n.t('phieuKhoPhanThuoc.service.notFound'));
  return { phieu: got, canhBaoTon };
}

// ---------------------------------------------------------------------------
// IMPORT
// ---------------------------------------------------------------------------

export interface ImportPhieuKhoPTResult {
  created: number;
  errors: ImportErrorRow[];
  /** Phiếu đã tạo nhưng làm tồn kho âm — "<số phiếu>: <chi tiết>" để toast cảnh báo. */
  warnings: string[];
}

/** Số phiếu đã có trong DB (chỉ những số mà file có điền) — theo lô để URL `.in()` không quá dài. */
async function getExistingSoPhieuPT(bt: KhoBienThe, soPhieuList: string[]): Promise<ExistingSoPhieu[]> {
  const out: ExistingSoPhieu[] = [];
  for (const group of chunkBy([...new Set(soPhieuList)], 200)) {
    const { data, error } = await db.from(bt.bang.phieuKho).select('so_phieu, loai').in('so_phieu', group);
    if (error) throwDbError(error);
    out.push(...((data ?? []) as ExistingSoPhieu[]));
  }
  return out;
}

/**
 * Import phiếu từ Excel phẳng (1 dòng = 1 dòng hàng). Validate toàn bộ ở `planPhieuKhoPTImport`
 * trước khi ghi; mỗi phiếu ghi header → dòng, dòng lỗi thì xoá header vừa tạo để không còn phiếu rỗng.
 * Trạng thái luôn "Chờ duyệt" — import không được đi tắt luồng duyệt.
 */
export async function importPhieuKhoPTDb(
  bt: KhoBienThe,
  rows: PhieuKhoPTImportRow[],
  nguoiTao: { id: number | null; ten: string | null }
): Promise<ImportPhieuKhoPTResult> {
  const soPhieuFile = rows.map((r) => normalizeText(r.so_phieu)).filter(Boolean);
  const [khoList, hangHoaList, existingSoPhieu] = await Promise.all([
    getKhoRef(),
    getAllFarmHangHoa(bt),
    soPhieuFile.length > 0 ? getExistingSoPhieuPT(bt, soPhieuFile) : Promise.resolve([]),
  ]);

  const { phieus, errors } = planPhieuKhoPTImport(rows, {
    khoList,
    hangHoaList: hangHoaList.map((h) => ({
      id: h.id,
      ma_hang_hoa: h.ma_hang_hoa ?? '',
      ten_hang_hoa: h.ten_hang_hoa ?? '',
      dvt: h.dvt ?? null,
      pham_cap: h.pham_cap ?? null,
      don_gia: h.don_gia != null ? Number(h.don_gia) : null,
    })),
    existingSoPhieu,
  });

  // Tồn chạy dồn qua từng phiếu: phiếu sau thấy phần phiếu trước trong file đã lấy.
  const deltas = phieus.map((p) =>
    phieuDelta({ loai: p.loai, kho_id: p.kho_id, kho_den_id: p.kho_den_id, lines: p.lines })
  );
  const ton = await loadTonForDeltas(bt, ...deltas);
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => {
    khoMap[k.id] = k.ten_kho;
  });
  const hangTenById: Record<string, string> = {};
  const dinhMucById: Record<string, number | null> = {};
  hangHoaList.forEach((h) => {
    hangTenById[h.id] = h.ma_hang_hoa ? `${h.ma_hang_hoa} – ${h.ten_hang_hoa ?? ''}` : (h.ten_hang_hoa ?? h.id);
    dinhMucById[h.id] = h.dinh_muc;
  });

  let created = 0;
  const warnings: string[] = [];
  for (const [i, p] of phieus.entries()) {
    // Tồn âm chỉ cảnh báo, không bỏ qua phiếu — tính trước applyDelta để đúng tồn trước phiếu này.
    const canhBao = canhBaoTonMessage(
      findVuotTon(ton, deltas[i]),
      findDuoiDinhMuc(ton, deltas[i], new Map(), dinhMucById),
      khoMap,
      hangTenById
    );
    let idPhieu: number | null = null;
    try {
      const soPhieu = p.so_phieu ?? (await getNextSoPhieuFarmPtDb(bt, p.loai));
      const { data: inserted, error } = await db
        .from(bt.bang.phieuKho)
        .insert({
          so_phieu: soPhieu,
          ngay: p.ngay,
          loai: p.loai,
          kho_id: p.kho_id,
          ten_kho: p.ten_kho,
          kho_den_id: p.kho_den_id,
          ten_kho_den: p.ten_kho_den,
          trang_thai: 'Chờ duyệt',
          mo_ta: p.mo_ta,
          nguoi_tao_id: nguoiTao.id,
          ten_nguoi_tao: nguoiTao.ten,
        })
        .select('id')
        .single();
      if (error) throw error;
      idPhieu = (inserted as { id: number }).id;

      const { error: errCt } = await db.from(bt.bang.phieuKhoChiTiet).insert(
        p.lines.map((l) => ({
          id_phieu_kho: idPhieu,
          id_hang_hoa: l.id_hang_hoa,
          ten_hang_hoa: l.ten_hang_hoa,
          don_vi_tinh: l.don_vi_tinh,
          pham_cap: l.pham_cap,
          hang_muc: l.hang_muc,
          so_luong: l.so_luong,
          don_gia: l.don_gia,
          thanh_tien: l.so_luong * l.don_gia,
          so_lot: l.so_lot,
          ghi_chu: l.ghi_chu,
          nguoi_tao_id: nguoiTao.id,
          ten_nguoi_tao: nguoiTao.ten,
        }))
      );
      if (errCt) throw errCt;
      created++;
      applyDelta(ton, deltas[i]);
      if (canhBao) warnings.push(`${soPhieu}: ${canhBao}`);
    } catch (err) {
      if (idPhieu != null) await db.from(bt.bang.phieuKho).delete().eq('id', idPhieu);
      const msg = i18n.t('phieuKhoPhanThuoc.import.errWriteFailed', { msg: formatDbError(err) });
      p.sourceRows.forEach((r) => errors.push({ row: r.row, msg, values: r.values }));
    }
  }

  errors.sort((a, b) => a.row - b.row);
  return { created, errors, warnings };
}

function formatPhieuKhoPTTraoDoiTimestamp(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export interface UpdatePhieuKhoPTTrangThaiOptions {
  ghi_chu?: string;
  id_nguoi_duyet?: number | null;
  ten_nguoi_duyet_hien_thi?: string;
}

/** Bỏ NaN/không hữu hạn — dùng chung cho duyệt lẻ và duyệt hàng loạt. */
function normalizeNguoiDuyetIdPT(id?: number | null): number | null {
  return id != null && Number.isFinite(id) && !Number.isNaN(id) ? id : null;
}

/** Dòng log nối vào cột trao_doi. Duyệt lẻ và duyệt hàng loạt phải ra cùng định dạng. */
function buildTraoDoiEntryPT(
  trang_thai: TrangThaiPhieuKhoPT,
  idNguoiDuyet: number | null,
  options?: UpdatePhieuKhoPTTrangThaiOptions
): string {
  const ts = formatPhieuKhoPTTraoDoiTimestamp();
  const who =
    options?.ten_nguoi_duyet_hien_thi?.trim() ||
    (idNguoiDuyet != null ? `Nhân viên #${idNguoiDuyet}` : 'Người dùng');
  const actionVerb =
    trang_thai === 'Đã duyệt' ? 'đã duyệt' : trang_thai === 'Chờ duyệt' ? 'trả phiếu về chờ duyệt' : 'không duyệt';
  const ghi_chu = options?.ghi_chu;
  return ghi_chu?.trim()
    ? `${ts} — ${who} ${actionVerb}. Ghi chú: ${ghi_chu.trim()}`
    : `${ts} — ${who} ${actionVerb}.`;
}

function appendTraoDoiPT(existing: string | null | undefined, entry: string): string {
  return existing ? existing + '\n' + entry : entry;
}

export async function updatePhieuKhoPTTrangThaiDb(
  bt: KhoBienThe,
  id: string,
  trang_thai: TrangThaiPhieuKhoPT,
  options?: UpdatePhieuKhoPTTrangThaiOptions
): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('phieuKhoPhanThuoc.service.notFound'));
  const idNguoiDuyet = normalizeNguoiDuyetIdPT(options?.id_nguoi_duyet);

  const { data: row } = await db.from(bt.bang.phieuKho).select('trao_doi').eq('id', idNum).maybeSingle();
  const existing = (row as { trao_doi?: string } | null)?.trao_doi ?? '';
  const newTraoDoi = appendTraoDoiPT(existing, buildTraoDoiEntryPT(trang_thai, idNguoiDuyet, options));
  const { error } = await db
    .from(bt.bang.phieuKho)
    .update({ trang_thai, trao_doi: newTraoDoi, id_nguoi_duyet: idNguoiDuyet })
    .eq('id', idNum);
  if (error) throwDbError(error);
}

export interface UpdatePhieuKhoPTTrangThaiManyResult {
  okIds: string[];
  failed: { id: string; message: string }[];
}

/**
 * Đổi trạng thái hàng loạt. Cột trao_doi là log nối thêm riêng từng phiếu nên không gộp được
 * thành một `update().in()`: gom log cũ bằng 1 SELECT, PATCH tuần tự và gom lỗi thay vì dừng lô.
 */
export async function updatePhieuKhoPTTrangThaiManyDb(
  bt: KhoBienThe,
  ids: string[],
  trang_thai: TrangThaiPhieuKhoPT,
  options?: UpdatePhieuKhoPTTrangThaiOptions
): Promise<UpdatePhieuKhoPTTrangThaiManyResult> {
  const numIds = ids.map((id) => Number(id)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return { okIds: [], failed: [] };

  const idNguoiDuyet = normalizeNguoiDuyetIdPT(options?.id_nguoi_duyet);
  const { data, error: selErr } = await db.from(bt.bang.phieuKho).select('id,trao_doi').in('id', numIds);
  if (selErr) throwDbError(selErr);
  const traoDoiById = new Map<number, string>();
  ((data ?? []) as { id: number; trao_doi?: string | null }[]).forEach((row) => {
    traoDoiById.set(Number(row.id), row.trao_doi ?? '');
  });

  const entry = buildTraoDoiEntryPT(trang_thai, idNguoiDuyet, options);
  const okIds: string[] = [];
  const failed: { id: string; message: string }[] = [];

  for (const idNum of numIds) {
    try {
      const { error } = await db
        .from(bt.bang.phieuKho)
        .update({
          trang_thai,
          trao_doi: appendTraoDoiPT(traoDoiById.get(idNum), entry),
          id_nguoi_duyet: idNguoiDuyet,
        })
        .eq('id', idNum);
      if (error) throwDbError(error);
      okIds.push(String(idNum));
    } catch (err) {
      failed.push({ id: String(idNum), message: err instanceof Error ? err.message : String(err) });
    }
  }

  return { okIds, failed };
}

// ---------------------------------------------------------------------------
// XIN SỬA PHIẾU ĐÃ DUYỆT (RPC migration 035 — kiểm quyền ở server)
// ---------------------------------------------------------------------------

export async function xinSuaPhieuKhoPTDb(bt: KhoBienThe, id: string, lyDo: string): Promise<void> {
  const { error } = await db.rpc(bt.rpc.xinSuaPhieuKho, { p_id: Number(id), p_ly_do: lyDo.trim() });
  if (error) throwDbError(error);
}

export async function xuLyXinSuaPhieuKhoPTDb(
  bt: KhoBienThe,
  id: string,
  hanhDong: HanhDongXinSuaPhieuKhoPT
): Promise<void> {
  const { error } = await db.rpc(bt.rpc.xuLyXinSuaPhieuKho, { p_id: Number(id), p_hanh_dong: hanhDong });
  if (error) throwDbError(error);
}

/** Kho đến xác nhận đã nhận hàng (phiếu chuyển) — RPC migration 075. */
export async function xacNhanNhanPhieuKhoPTDb(bt: KhoBienThe, id: string): Promise<void> {
  const { error } = await db.rpc(bt.rpc.xacNhanNhan, { p_id: Number(id) });
  if (error) throwDbError(error);
}

/** Ghi đè cột trao_doi của phiếu — RPC migration 075 (optimistic lock qua `p_trao_doi_cu`). */
export async function suaTraoDoiPhieuKhoPTDb(
  bt: KhoBienThe,
  id: string,
  traoDoi: string | null,
  traoDoiCu: string | null
): Promise<void> {
  const { error } = await db.rpc(bt.rpc.suaTraoDoi, { p_id: Number(id), p_trao_doi: traoDoi, p_trao_doi_cu: traoDoiCu });
  if (error) throwDbError(error);
}

export async function deletePhieuKhoPTDb(bt: KhoBienThe, id: string): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('phieuKhoPhanThuoc.service.notFound'));
  const { error } = await db.from(bt.bang.phieuKho).delete().eq('id', idNum);
  if (error) throwDbError(error);
}

export async function deletePhieuKhoPTManyDb(bt: KhoBienThe, ids: string[]): Promise<void> {
  const numIds = ids.map((id) => Number(id)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return;
  const { error } = await db.from(bt.bang.phieuKho).delete().in('id', numIds);
  if (error) throwDbError(error);
}
