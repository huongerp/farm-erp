import { tuanFarmCuaNgay } from '../../danh-gia-dau-vao/core/tuan';

export type TdTrangThai = 'cho_dong_hang' | 'dang_luan_chuyen' | 'dang_dong_cont';

export interface TdChiNhanh { id: string; ten: string; ma: string; co_so_che: boolean; sua_duoc: boolean; cap_nhat_duoc: boolean; xoa_duoc: boolean }
export interface TdKho { id: string; chi_nhanh_id: string; ma: string; ten: string }
export interface TdHang { id: string; ma: string; ten: string; pham_cap: string | null; dvt: string | null }
export interface TdDong { id_hang_hoa: string; so_luong: number }
export interface TdPhieu {
  id: string; so_phieu: string; ngay: string; loai: 'nhập' | 'xuất' | 'chuyển'; trang_thai: string;
  kho_id: string; kho_den_id: string | null; id_dang_ky: string | null;
  ten_kho: string | null; ten_kho_den: string | null; dong: TdDong[];
}
export interface TdKeHoach {
  id: string; ngay_xuat_du_kien: string; tuan: number; nam_tuan: number; khach_hang: string; port: string | null;
  so_cont: number; kho_chinh_id: string | null; huong_dan: string | null; ghi_chu: string | null;
  trang_thai: TdTrangThai; so_cont_thuc: string | null; tg_xuat_thuc: string | null; 
}
export interface TdPhanBo {
  id: string; id_ke_hoach: string; id_hang_hoa: string; id_chi_nhanh: string; id_kho: string;
  so_luong: number; da_xuat_kho: number; con_lai: number;
}
export interface TdGiuChoTaiKho { id_phan_bo: string; id_kho: string; so_luong: number }
export interface TdChungTu {
  id: string; id_phan_bo: string; id_phieu_kho: string; id_hang_hoa: string; loai: 'chuyen' | 'xuat';
  id_kho_nguon: string; id_kho_den: string | null; so_luong: number; tg_tao: string;
}
export interface TdChuyenXe { id: string; id_ke_hoach: string; id_dang_ky: string; la_chuyen_cuoi: boolean }
export interface TdDangKy {
  id: string; id_chi_nhanh: string; ten_chi_nhanh: string | null; so_cont: string | null; so_xe: string | null;
  khach_hang: string | null; ngay_dang_ky: string; trang_thai: string; tg_ra_thuc_te: string | null;
}
export interface TdXuatHien { id_dang_ky: string; id_hang_hoa: string; so_luong: number }
export interface TdPhanAnh { id: string; ma_vu_viec: string; so_cont: string; ngay_nhan: string; ngay_xuat_cont: string | null; khach_hang: string | null; trang_thai: string; mo_ta: string | null; farm_dong: string | null; pham_cap: string | null }
export interface TdTon { id_chi_nhanh: string; id_kho: string; id_hang_hoa: string; ton: number; giu_cho: number; kha_dung: number }
export interface TdLienKetPa { id_ke_hoach: string; id_vu_viec: string }
export interface TdTonKy { id_kho: string; id_hang_hoa: string; ton_dau: number; nhap: number; xuat: number; chuyen_den: number; chuyen_di: number; ton_cuoi: number }
export interface TdNhuCau { id_chi_nhanh: string; id_hang_hoa: string; so_luong: number }
export interface TdThieuTon { id_chi_nhanh: string; id_hang_hoa: string; thieu: number }
export interface TdThieuPb { id_phan_bo: string; thieu: number }
export interface TdTongHop {
  tong_cont: number; tong_nhu_cau: number; sap_xuat_cont: number; da_xuat_cont: number;
  da_xuat_kho: number; canh_bao_cont: number; thieu: number;
}

export interface TdxcData {
  chi_nhanh: TdChiNhanh[]; kho: TdKho[]; hang_hoa: TdHang[]; ke_hoach: TdKeHoach[]; phan_bo: TdPhanBo[];
  giu_cho: TdGiuChoTaiKho[]; chung_tu: TdChungTu[]; chuyen_xe: TdChuyenXe[]; dang_ky: TdDangKy[];
  xuat_hien: TdXuatHien[]; phieu: TdPhieu[]; phan_anh: TdPhanAnh[]; lien_ket_pa: TdLienKetPa[]; ton: TdTon[];
  ton_ky: TdTonKy[]; nhu_cau: TdNhuCau[]; thieu_ton: TdThieuTon[]; thieu_pb: TdThieuPb[];
  co_thieu_pb: boolean; tong: number; tong_hop: TdTongHop;
}

export interface TdPhanBoView extends TdPhanBo { giu: TdGiuChoTaiKho[]; docs: TdChungTu[]; thieu: number; du: number }
export interface TdKeHoachView extends TdKeHoach {
  phan_bo: TdPhanBoView[]; thuc_xuat_at: string | null; thuc_so_cont: string | null; da_xuat: boolean;
  nhu_cau: number; da_xuat_kho: number; con_lai: number; thieu: number;
  xe: TdChuyenXe[]; thuc_xep: number; phan_anh: TdPhanAnh[];
}

export type TdInput = Omit<TdKeHoach, 'id' | 'kho_chinh_id' | 'so_cont_thuc' | 'tg_xuat_thuc'> & {
  id?: string; kho_chinh_id?: string | null; phan_bo?: { id_hang_hoa: string; id_chi_nhanh: string; id_kho: string; so_luong: number }[];
  huy_phan_bo?: boolean;
};

/** Dữ liệu RPC -> mảng có kiểu; mọi id chuẩn về chuỗi, số về number. */
export function docTdxcData(raw: unknown): TdxcData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const arr = (k: string, keys: string[]): Record<string, unknown>[] => {
    const v = Array.isArray(r[k]) ? (r[k] as unknown[]) : [];
    return v.map((x) => Object.fromEntries(keys.map((key) => [key, (x as Record<string, unknown>)[key]])));
  };
  const id = (v: unknown) => (v == null ? '' : String(v));
  const n = (v: unknown) => (v == null || v === '' ? 0 : Number(v) || 0);
  const s = (v: unknown) => (v == null ? '' : String(v));
  const sn = (v: unknown) => (v == null || v === '' ? null : String(v));
  return {
    chi_nhanh: arr('chi_nhanh', ['id','ten','ma','co_so_che','sua_duoc','cap_nhat_duoc','xoa_duoc']).map((x) => ({
      id: id(x.id), ten: s(x.ten), ma: s(x.ma), co_so_che: !!x.co_so_che, sua_duoc: !!x.sua_duoc, cap_nhat_duoc: !!x.cap_nhat_duoc, xoa_duoc: !!x.xoa_duoc,
    })),
    kho: arr('kho', ['id','chi_nhanh_id','ma','ten']).map((x) => ({ id: id(x.id), chi_nhanh_id: id(x.chi_nhanh_id), ma: s(x.ma), ten: s(x.ten) })),
    hang_hoa: arr('hang_hoa', ['id','ma','ten','pham_cap','dvt']).map((x) => ({ id: id(x.id), ma: s(x.ma), ten: s(x.ten), pham_cap: sn(x.pham_cap), dvt: sn(x.dvt) })),
    ke_hoach: arr('ke_hoach', ['id','ngay_xuat_du_kien','tuan','nam_tuan','khach_hang','port','so_cont','kho_chinh_id','huong_dan','ghi_chu','trang_thai','so_cont_thuc','tg_xuat_thuc']).map((x) => ({
      id: id(x.id), ngay_xuat_du_kien: s(x.ngay_xuat_du_kien), tuan: n(x.tuan), nam_tuan: n(x.nam_tuan), khach_hang: s(x.khach_hang), port: sn(x.port), so_cont: n(x.so_cont), kho_chinh_id: sn(x.kho_chinh_id), huong_dan: sn(x.huong_dan), ghi_chu: sn(x.ghi_chu), trang_thai: s(x.trang_thai) as TdTrangThai, so_cont_thuc: sn(x.so_cont_thuc), tg_xuat_thuc: sn(x.tg_xuat_thuc),
    })),
    phan_bo: arr('phan_bo', ['id','id_ke_hoach','id_hang_hoa','id_chi_nhanh','id_kho','so_luong','da_xuat_kho','con_lai']).map((x) => ({ id: id(x.id), id_ke_hoach: id(x.id_ke_hoach), id_hang_hoa: id(x.id_hang_hoa), id_chi_nhanh: id(x.id_chi_nhanh), id_kho: id(x.id_kho), so_luong: n(x.so_luong), da_xuat_kho: n(x.da_xuat_kho), con_lai: n(x.con_lai) })),
    giu_cho: arr('giu_cho', ['id_phan_bo','id_kho','so_luong']).map((x) => ({ id_phan_bo: id(x.id_phan_bo), id_kho: id(x.id_kho), so_luong: n(x.so_luong) })),
    chung_tu: arr('chung_tu', ['id','id_phan_bo','id_phieu_kho','id_hang_hoa','loai','id_kho_nguon','id_kho_den','so_luong','tg_tao']).map((x) => ({ id: id(x.id), id_phan_bo: id(x.id_phan_bo), id_phieu_kho: id(x.id_phieu_kho), id_hang_hoa: id(x.id_hang_hoa), loai: s(x.loai) as TdChungTu['loai'], id_kho_nguon: id(x.id_kho_nguon), id_kho_den: sn(x.id_kho_den), so_luong: n(x.so_luong), tg_tao: s(x.tg_tao) })),
    chuyen_xe: arr('chuyen_xe', ['id','id_ke_hoach','id_dang_ky','la_chuyen_cuoi']).map((x) => ({ id: id(x.id), id_ke_hoach: id(x.id_ke_hoach), id_dang_ky: id(x.id_dang_ky), la_chuyen_cuoi: !!x.la_chuyen_cuoi })),
    dang_ky: arr('dang_ky', ['id','id_chi_nhanh','ten_chi_nhanh','so_cont','so_xe','khach_hang','ngay_dang_ky','trang_thai','tg_ra_thuc_te']).map((x) => ({ id: id(x.id), id_chi_nhanh: id(x.id_chi_nhanh), ten_chi_nhanh: sn(x.ten_chi_nhanh), so_cont: sn(x.so_cont), so_xe: sn(x.so_xe), khach_hang: sn(x.khach_hang), ngay_dang_ky: s(x.ngay_dang_ky), trang_thai: s(x.trang_thai), tg_ra_thuc_te: sn(x.tg_ra_thuc_te) })),
    xuat_hien: arr('xuat_hien', ['id_dang_ky','id_hang_hoa','so_luong']).map((x) => ({ id_dang_ky: id(x.id_dang_ky), id_hang_hoa: id(x.id_hang_hoa), so_luong: n(x.so_luong) })),
    phieu: arr('phieu', ['id','so_phieu','ngay','loai','trang_thai','kho_id','kho_den_id','id_dang_ky','ten_kho','ten_kho_den','dong']).map((x) => ({ id: id(x.id), so_phieu: s(x.so_phieu), ngay: s(x.ngay), loai: s(x.loai) as TdPhieu['loai'], trang_thai: s(x.trang_thai), kho_id: id(x.kho_id), kho_den_id: sn(x.kho_den_id), id_dang_ky: sn(x.id_dang_ky), ten_kho: sn(x.ten_kho), ten_kho_den: sn(x.ten_kho_den), dong: (Array.isArray(x.dong) ? x.dong : []).map((d) => ({ id_hang_hoa: id((d as Record<string, unknown>).id_hang_hoa), so_luong: n((d as Record<string, unknown>).so_luong) })) })),
    phan_anh: arr('phan_anh', ['id','ma_vu_viec','so_cont','ngay_nhan','ngay_xuat_cont','khach_hang','trang_thai','mo_ta','farm_dong','pham_cap']).map((x) => ({ id: id(x.id), ma_vu_viec: s(x.ma_vu_viec), so_cont: s(x.so_cont), ngay_nhan: s(x.ngay_nhan), ngay_xuat_cont: sn(x.ngay_xuat_cont), khach_hang: sn(x.khach_hang), trang_thai: s(x.trang_thai), mo_ta: sn(x.mo_ta), farm_dong: sn(x.farm_dong), pham_cap: sn(x.pham_cap) })),
    lien_ket_pa: arr('lien_ket_pa', ['id_ke_hoach','id_vu_viec']).map((x) => ({ id_ke_hoach: id(x.id_ke_hoach), id_vu_viec: id(x.id_vu_viec) })),
    ton: arr('ton', ['id_chi_nhanh','id_kho','id_hang_hoa','ton','giu_cho','kha_dung']).map((x) => ({ id_chi_nhanh: id(x.id_chi_nhanh), id_kho: id(x.id_kho), id_hang_hoa: id(x.id_hang_hoa), ton: n(x.ton), giu_cho: n(x.giu_cho), kha_dung: n(x.kha_dung) })),
    ton_ky: arr('ton_ky', ['id_kho','id_hang_hoa','ton_dau','nhap','xuat','chuyen_den','chuyen_di','ton_cuoi']).map((x) => ({ id_kho: id(x.id_kho), id_hang_hoa: id(x.id_hang_hoa), ton_dau: n(x.ton_dau), nhap: n(x.nhap), xuat: n(x.xuat), chuyen_den: n(x.chuyen_den), chuyen_di: n(x.chuyen_di), ton_cuoi: n(x.ton_cuoi) })),
    nhu_cau: arr('nhu_cau', ['id_chi_nhanh','id_hang_hoa','so_luong']).map((x) => ({ id_chi_nhanh: id(x.id_chi_nhanh), id_hang_hoa: id(x.id_hang_hoa), so_luong: n(x.so_luong) })),
    thieu_ton: arr('thieu_ton', ['id_chi_nhanh','id_hang_hoa','thieu']).map((x) => ({ id_chi_nhanh: id(x.id_chi_nhanh), id_hang_hoa: id(x.id_hang_hoa), thieu: n(x.thieu) })),
    thieu_pb: arr('thieu_pb', ['id_phan_bo','thieu']).map((x) => ({ id_phan_bo: id(x.id_phan_bo), thieu: n(x.thieu) })),
    co_thieu_pb: Array.isArray(r.thieu_pb),
    tong: n(r.tong),
    tong_hop: (() => {
      const h = (r.tong_hop && typeof r.tong_hop === 'object' ? r.tong_hop : {}) as Record<string, unknown>;
      return { tong_cont: n(h.tong_cont), tong_nhu_cau: n(h.tong_nhu_cau), sap_xuat_cont: n(h.sap_xuat_cont), da_xuat_cont: n(h.da_xuat_cont), da_xuat_kho: n(h.da_xuat_kho), canh_bao_cont: n(h.canh_bao_cont), thieu: n(h.thieu) };
    })(),
  };
}

export const nhanTrangThai = (tt: TdTrangThai): string =>
  tt === 'cho_dong_hang' ? 'Chờ đóng hàng' : tt === 'dang_luan_chuyen' ? 'Đang luân chuyển' : 'Đang đóng cont';

export function tuanCuaNgay(ngay: string): { tuan: number; nam: number } {
  const w = tuanFarmCuaNgay(ngay);
  return { tuan: w.tuan, nam: w.nam };
}

/** Ghép dữ liệu nguồn thành hàng hiển thị; tính thiếu theo thứ tự ngày xuất, cùng ngày theo id. */
export function dungBangTienDo(data: TdxcData): TdKeHoachView[] {
  const hang = new Map(data.hang_hoa.map((h) => [h.id, h]));
  const dk = new Map(data.dang_ky.map((d) => [d.id, d]));
  const links = new Map<string, TdPhanAnh[]>();
  for (const l of data.lien_ket_pa) {
    const pa = data.phan_anh.find((x) => x.id === l.id_vu_viec);
    if (pa) links.set(l.id_ke_hoach, [...(links.get(l.id_ke_hoach) ?? []), pa]);
  }
  const xuatXe = new Map<string, number>();
  for (const x of data.xuat_hien) xuatXe.set(`${x.id_dang_ky}:${x.id_hang_hoa}`, (xuatXe.get(`${x.id_dang_ky}:${x.id_hang_hoa}`) ?? 0) + x.so_luong);
  const thieuPb = new Map(data.thieu_pb.map((x) => [x.id_phan_bo, x.thieu]));

  const ds: TdKeHoachView[] = data.ke_hoach.map((k) => {
    const pbs = data.phan_bo.filter((p) => p.id_ke_hoach === k.id);
    const xe = data.chuyen_xe.filter((x) => x.id_ke_hoach === k.id);
    const cuoi = xe.find((x) => x.la_chuyen_cuoi);
    const dkCuoi = cuoi ? dk.get(cuoi.id_dang_ky) : undefined;
    const tuXe = dkCuoi && dkCuoi.trang_thai === 'da_ra' && dkCuoi.tg_ra_thuc_te ? dkCuoi.tg_ra_thuc_te : null;
    const thuc_xuat_at = tuXe ?? k.tg_xuat_thuc;
    const thuc_so_cont = dkCuoi?.so_cont || k.so_cont_thuc || null;
    const phan_bo: TdPhanBoView[] = pbs.map((pb) => {
      const docs = data.chung_tu.filter((d) => d.id_phan_bo === pb.id);
      return { ...pb, giu: data.giu_cho.filter((g) => g.id_phan_bo === pb.id), docs, thieu: data.co_thieu_pb ? (thieuPb.get(pb.id) ?? 0) : 0, du: 0 };
    }).sort((a, b) => a.id_kho.localeCompare(b.id_kho) || (hang.get(a.id_hang_hoa)?.ma ?? '').localeCompare(hang.get(b.id_hang_hoa)?.ma ?? '', 'vi'));
    let thuc_xep = 0;
    for (const x of xe) for (const pb of phan_bo) thuc_xep += xuatXe.get(`${x.id_dang_ky}:${pb.id_hang_hoa}`) ?? 0;
    const paMap = new Map(links.get(k.id)?.map((p) => [p.id, p]) ?? []);
    for (const x of xe) {
      const sc = (dk.get(x.id_dang_ky)?.so_cont ?? '').trim().toUpperCase();
      if (sc) for (const pa of data.phan_anh) if (pa.so_cont.trim().toUpperCase() === sc) paMap.set(pa.id, pa);
    }
    const nhu_cau = phan_bo.reduce((s, p) => s + p.so_luong, 0);
    const da_xuat_kho = phan_bo.reduce((s, p) => s + p.da_xuat_kho, 0);
    return { ...k, phan_bo, xe, thuc_xuat_at, thuc_so_cont, da_xuat: !!thuc_xuat_at, nhu_cau, da_xuat_kho, con_lai: Math.max(0, nhu_cau - da_xuat_kho), thieu: 0, thuc_xep, phan_anh: [...paMap.values()] };
  }).sort((a, b) => b.ngay_xuat_du_kien.localeCompare(a.ngay_xuat_du_kien) || b.id.localeCompare(a.id, undefined, { numeric: true }));

  // Khi RPC trả thiếu đã tính trên toàn bộ kế hoạch, không tính lại từ tập trang hiện tại.
  if (!data.co_thieu_pb) {
    const conTon = new Map<string, number>();
    for (const t of data.ton) conTon.set(`${t.id_kho}:${t.id_hang_hoa}`, t.ton);
    const theoUuTien = [...ds].sort((a, b) => a.ngay_xuat_du_kien.localeCompare(b.ngay_xuat_du_kien) || a.id.localeCompare(b.id, undefined, { numeric: true }));
    for (const k of theoUuTien) {
      for (const pb of k.phan_bo) {
        const key = `${pb.id_kho}:${pb.id_hang_hoa}`;
        const co = Math.max(0, conTon.get(key) ?? 0);
        const kham = Math.min(co, pb.con_lai);
        pb.thieu = Math.max(0, pb.con_lai - kham);
        pb.du = Math.max(0, co - pb.con_lai);
        conTon.set(key, co - kham);
      }
      k.thieu = k.phan_bo.reduce((s, p) => s + p.thieu, 0);
    }
  } else {
    for (const k of ds) k.thieu = k.phan_bo.reduce((s, p) => s + p.thieu, 0);
  }
  return ds;
}

export function locKeHoach(ds: TdKeHoachView[], thamSo: {
  q: string; chiNhanh: string; tu: string; den: string; trangThai: string; chiThieu: boolean;
}): TdKeHoachView[] {
  const q = thamSo.q.trim().toLowerCase();
  return ds.filter((k) => {
    if (thamSo.chiNhanh && !k.phan_bo.some((p) => p.id_chi_nhanh === thamSo.chiNhanh)) return false;
    if (thamSo.tu && k.ngay_xuat_du_kien < thamSo.tu) return false;
    if (thamSo.den && k.ngay_xuat_du_kien > thamSo.den) return false;
    if (thamSo.trangThai === 'da_xuat' ? !k.da_xuat : thamSo.trangThai && (k.da_xuat || k.trang_thai !== thamSo.trangThai)) return false;
    if (thamSo.chiThieu && k.thieu <= 0) return false;
    if (q && !`${k.khach_hang} ${k.port ?? ''} ${k.id} ${k.thuc_so_cont ?? ''} ${k.phan_anh.map((p) => p.ma_vu_viec).join(' ')}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
