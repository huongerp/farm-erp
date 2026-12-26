import { describe, expect, it } from 'vitest';
import {
  gioTruTheoNgayNha,
  hanhDongChoChuoi,
  khoaNgayNha,
  phieuTrungGio,
  tinhGioCho,
  tinhGioTru,
  tongHopChoChuoi,
  type FarmChoChuoi,
} from './cho-chuoi';

const phieu = (p: Partial<FarmChoChuoi>): FarmChoChuoi => ({
  id: '1',
  ngay: '2026-12-25',
  id_chi_nhanh: '10',
  ten_chi_nhanh: 'NSC fp1',
  trang_thai: 'da_duyet',
  khau: 'cp',
  so_nguoi: 19,
  gio_bat_dau: '09:30',
  gio_ket_thuc: '10:15',
  ly_do: 'xe_ve_tre',
  ty_le_tru: 100,
  tong_gio_cho: 14.25,
  gio_tru: 14.25,
  anh_bat_dau_urls: [],
  anh_ket_thuc_urls: [],
  ghi_chu: null,
  tg_gui_duyet: null,
  id_nguoi_duyet: null,
  tg_duyet: null,
  ly_do_khong_duyet: null,
  id_nguoi_tao: null,
  ...p,
});

describe('giờ chờ', () => {
  it('đúng file mẫu: 19 người × 45 phút + 10 người × 30 phút = 19,25', () => {
    expect(tinhGioCho(19, '09:30', '10:15') + tinhGioCho(10, '14:00', '14:30')).toBe(19.25);
  });
  it('thiếu giờ / kết thúc trước bắt đầu → 0; tỷ lệ trừ nhân sau', () => {
    expect(tinhGioCho(5, '10:15', '09:30')).toBe(0);
    expect(tinhGioCho(5, '', '09:30')).toBe(0);
    expect(tinhGioTru(5, 50)).toBe(2.5);
    expect(tinhGioTru(5, '')).toBe(0);
  });
  it('chỉ cộng phiếu đã duyệt, tách theo ngày × nhà', () => {
    const m = gioTruTheoNgayNha([
      phieu({}),
      phieu({ id: '2', gio_tru: 5 }),
      phieu({ id: '3', trang_thai: 'cho_duyet', gio_tru: 100 }),
      phieu({ id: '4', trang_thai: 'khong_duyet', gio_tru: 100 }),
      phieu({ id: '5', id_chi_nhanh: '11', gio_tru: 3 }),
    ]);
    expect(m.get(khoaNgayNha('2026-12-25', '10'))).toBe(19.25);
    expect(m.get(khoaNgayNha('2026-12-25', 11))).toBe(3);
  });
});

describe('phieuTrungGio', () => {
  const dang = { id: null, khau: 'cp' as const, gio_bat_dau: '10:00', gio_ket_thuc: '10:30' };
  it('chồng giờ cùng khâu hoặc toàn chuyền; nối tiếp / khác khâu / bị từ chối thì không', () => {
    expect(phieuTrungGio(dang, [phieu({})])).toHaveLength(1);
    expect(phieuTrungGio(dang, [phieu({ khau: 'toan_chuyen' })])).toHaveLength(1);
    expect(phieuTrungGio(dang, [phieu({ khau: 'cat_tia_nai' })])).toHaveLength(0);
    expect(phieuTrungGio(dang, [phieu({ gio_ket_thuc: '10:00' })])).toHaveLength(0);
    expect(phieuTrungGio(dang, [phieu({ trang_thai: 'khong_duyet' })])).toHaveLength(0);
    expect(phieuTrungGio({ ...dang, id: '1' }, [phieu({})])).toHaveLength(0);
  });
});

describe('hanhDongChoChuoi', () => {
  const lap = { duocDuyet: false, canCreate: true, canUpdate: true, canDelete: true };
  it('người lập không đụng được phiếu đã duyệt; không tự duyệt', () => {
    expect(Object.values(hanhDongChoChuoi('da_duyet', lap)).some(Boolean)).toBe(false);
    expect(hanhDongChoChuoi('cho_duyet', lap)).toMatchObject({ suaHet: true, duyet: false, khongDuyet: false });
  });
  it('người duyệt mở lại / sửa phiếu đã duyệt', () => {
    expect(hanhDongChoChuoi('da_duyet', { ...lap, duocDuyet: true })).toMatchObject({ suaHet: true, moLai: true, xoa: true });
  });
});

describe('tongHopChoChuoi', () => {
  const goc = new Map([[khoaNgayNha('2026-12-25', '10'), 161]]);
  it('ghi nhận gồm phiếu chờ duyệt, thực trừ chỉ phiếu đã duyệt; trên 10% cảnh báo', () => {
    const kq = tongHopChoChuoi(
      [phieu({}), phieu({ id: '2', trang_thai: 'cho_duyet', tong_gio_cho: 5, gio_tru: 5 }), phieu({ id: '3', trang_thai: 'nhap' })],
      goc
    );
    expect(kq.dong[0]).toMatchObject({ gioGoc: 161, gioCho: 19.25, gioTru: 14.25, gioSauTru: 146.75, canhBao: true });
    expect(kq).toMatchObject({ soLanCho: 2, soDaDuyet: 1 });
  });
  it('chưa có Báo cáo nhân công → không tính %, không cảnh báo', () => {
    expect(tongHopChoChuoi([phieu({})], new Map()).dong[0]).toMatchObject({ gioGoc: null, gioSauTru: null, phanTramCho: null, canhBao: false });
  });
});
