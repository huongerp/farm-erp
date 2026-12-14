/**
 * Tab «Tổng hợp các farm» (sheet 2 file mẫu): mỗi nhà sơ chế một dòng của một ngày — chốt 15h,
 * đề xuất OT trên phiếu, giờ / suất cơm thực tế từ Báo cáo nhân công, TP đóng thêm thực tế
 * = thùng thành phẩm cả ngày (Báo cáo sơ chế) − TP đã làm lúc 15h.
 */
import { soGioOtDuKien, trangThaiAnh, type TrangThaiAnh } from './phieu-ot';
import { thucTeOtTuChuyen } from './suat-com';
import type { ChuyenTangCaInput } from './tong-hop-tuan';
import type { FarmTangCaDangKy, TrangThaiOt } from './types';

export interface FarmBiet {
  id: string;
  ten: string;
}

export interface DongTongHopFarm {
  idChiNhanh: string;
  tenChiNhanh: string;
  idPhieu: string | null;
  trangThai: TrangThaiOt | null;
  tpThung15h: number;
  buongTon15h: number;
  thungDuKienThem: number;
  quanSoDeXuat: number;
  gioOtDeXuat: number;
  /** null = chưa có Báo cáo nhân công ngày này */
  gioOtThucTe: number | null;
  quanSoThucTe: number | null;
  anh: TrangThaiAnh | null;
  /** Suất cơm theo giờ thực tế; chỉ tính khi phiếu đã duyệt. */
  suatCom: number;
  /** TP đóng thêm thực tế; null = chưa có phiếu OT hoặc chưa có thùng cả ngày. */
  tpDongThemThucTe: number | null;
}

export interface KetQuaTongHopFarm {
  dong: DongTongHopFarm[];
  tong: {
    tpThung15h: number;
    buongTon15h: number;
    thungDuKienThem: number;
    quanSoDeXuat: number;
    /** Trung bình các nhà có phiếu (như Excel) */
    gioOtDeXuatTb: number | null;
    gioOtThucTeTb: number | null;
    soDuAnh: number;
    soCoPhieu: number;
    suatCom: number;
    tpDongThemThucTe: number;
  };
}

type PhieuTongHop = Pick<
  FarmTangCaDangKy,
  | 'id'
  | 'id_chi_nhanh'
  | 'trang_thai'
  | 'tp_thung_15h'
  | 'buong_ton_nha_cho'
  | 'buong_sap_ve'
  | 'thung_du_kien_them'
  | 'qs_san_xuat'
  | 'qs_ngoai_sx'
  | 'gio_bat_dau_du_kien'
  | 'gio_ket_thuc_du_kien'
  | 'anh_nghi_8h_urls'
  | 'anh_vao_ot_urls'
>;

const num = (v: unknown): number => {
  if (v == null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const tb = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function tongHopCacFarm(args: {
  farms: FarmBiet[];
  phieuOt: PhieuTongHop[];
  /** Chuyền BCNC trong ngày, theo id chi nhánh (đã gộp nhiều phiếu). */
  bcncTheoFarm: Map<string, ChuyenTangCaInput[]>;
  /** Thùng thành phẩm quy đổi cả ngày theo id chi nhánh (Báo cáo sơ chế). */
  thungCaNgayTheoFarm: Map<string, number>;
  nguongGio: number;
}): KetQuaTongHopFarm {
  const { farms, phieuOt, bcncTheoFarm, thungCaNgayTheoFarm, nguongGio } = args;
  const phieuTheoFarm = new Map(phieuOt.map((p) => [String(p.id_chi_nhanh), p]));
  const tenTheoId = new Map(farms.map((f) => [f.id, f.ten]));
  for (const p of phieuOt) if (!tenTheoId.has(String(p.id_chi_nhanh))) tenTheoId.set(String(p.id_chi_nhanh), String(p.id_chi_nhanh));

  const dong = [...tenTheoId.entries()]
    .map(([id, ten]): DongTongHopFarm => {
      const p = phieuTheoFarm.get(id) ?? null;
      const chuyen = bcncTheoFarm.get(id);
      const tt = chuyen ? thucTeOtTuChuyen(chuyen, nguongGio) : null;
      const thungCaNgay = thungCaNgayTheoFarm.get(id);
      return {
        idChiNhanh: id,
        tenChiNhanh: ten,
        idPhieu: p ? String(p.id) : null,
        trangThai: p?.trang_thai ?? null,
        tpThung15h: num(p?.tp_thung_15h),
        buongTon15h: num(p?.buong_ton_nha_cho) + num(p?.buong_sap_ve),
        thungDuKienThem: num(p?.thung_du_kien_them),
        quanSoDeXuat: num(p?.qs_san_xuat) + num(p?.qs_ngoai_sx),
        gioOtDeXuat: p ? soGioOtDuKien(p.gio_bat_dau_du_kien, p.gio_ket_thuc_du_kien) : 0,
        gioOtThucTe: tt ? tt.gioOt : null,
        quanSoThucTe: tt ? tt.quanSo : null,
        anh: p ? trangThaiAnh(p) : null,
        suatCom: p?.trang_thai === 'da_duyet' && tt ? tt.suat : 0,
        tpDongThemThucTe:
          p && thungCaNgay != null ? Math.max(0, Math.round(thungCaNgay - num(p.tp_thung_15h))) : null,
      };
    })
    .sort((a, b) => a.tenChiNhanh.localeCompare(b.tenChiNhanh, 'vi'));

  const coPhieu = dong.filter((d) => d.idPhieu);
  return {
    dong,
    tong: {
      tpThung15h: coPhieu.reduce((s, d) => s + d.tpThung15h, 0),
      buongTon15h: coPhieu.reduce((s, d) => s + d.buongTon15h, 0),
      thungDuKienThem: coPhieu.reduce((s, d) => s + d.thungDuKienThem, 0),
      quanSoDeXuat: coPhieu.reduce((s, d) => s + d.quanSoDeXuat, 0),
      gioOtDeXuatTb: tb(coPhieu.map((d) => d.gioOtDeXuat)),
      gioOtThucTeTb: tb(coPhieu.filter((d) => d.gioOtThucTe != null).map((d) => d.gioOtThucTe as number)),
      soDuAnh: coPhieu.filter((d) => d.anh === 'du').length,
      soCoPhieu: coPhieu.length,
      suatCom: dong.reduce((s, d) => s + d.suatCom, 0),
      tpDongThemThucTe: dong.reduce((s, d) => s + (d.tpDongThemThucTe ?? 0), 0),
    },
  };
}
