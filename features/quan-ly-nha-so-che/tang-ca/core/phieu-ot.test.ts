import { describe, expect, it } from 'vitest';
import {
  goiYGioOt,
  hanhDongPhieuOt,
  laNopTre,
  soGioOtDuKien,
  suatComTheoGio,
  thungDuKienThem,
  thungMoiBuongTuDuBao,
  trangThaiAnh,
} from './phieu-ot';

describe('soGioOtDuKien', () => {
  it('17:00 → 20:00 = 3 giờ (như file mẫu)', () => {
    expect(soGioOtDuKien('17:00', '20:00')).toBe(3);
    expect(soGioOtDuKien('17:00:00', '19:45:00')).toBe(2.8);
  });
  it('qua nửa đêm cộng 24h; thiếu / sai giờ → 0', () => {
    expect(soGioOtDuKien('22:30', '01:00')).toBe(2.5);
    expect(soGioOtDuKien(null, '20:00')).toBe(0);
    expect(soGioOtDuKien('25:00', '20:00')).toBe(0);
  });
});

describe('thùng dự kiến tự tính', () => {
  it('thùng/buồng từ Dự báo SL đóng thùng — fp1 07/12: 26,0833 × 0,95 ÷ 13', () => {
    expect(
      thungMoiBuongTuDuBao({ can_nang_binh_quan_buong: '26.0833', ty_le_thu_hoi_ke_hoach: '0.95', quy_cach_dong_thung_ke_hoach: '13' })
    ).toBe(1.9061);
  });
  it('thiếu dự báo / quy cách 0 → null', () => {
    expect(thungMoiBuongTuDuBao(null)).toBeNull();
    expect(
      thungMoiBuongTuDuBao({ can_nang_binh_quan_buong: 20, ty_le_thu_hoi_ke_hoach: 0.95, quy_cach_dong_thung_ke_hoach: 0 })
    ).toBeNull();
  });
  it('thùng dự kiến = round((tồn + sắp về) × thùng/buồng) — khớp cột GENERATED (85 + 65) × 1,9 = 285', () => {
    expect(thungDuKienThem(85, 65, 1.9)).toBe(285);
    expect(thungDuKienThem('', null, 2)).toBe(0);
  });
  it('gợi ý giờ OT = thùng ÷ (NS chuẩn × quân số SX): 110 ÷ (3,3 × 12) ≈ 2,8', () => {
    expect(goiYGioOt(110, 3.3, 12)).toBe(2.8);
    expect(goiYGioOt(110, 3.3, 0)).toBeNull();
  });
});

describe('suatComTheoGio', () => {
  it('≥ 3 giờ có suất bằng quân số, 2 giờ không hỗ trợ', () => {
    expect(suatComTheoGio(3, 15, 3)).toBe(15);
    expect(suatComTheoGio(2.9, 15, 3)).toBe(0);
    expect(suatComTheoGio(0, 15, 0)).toBe(0);
  });
});

describe('laNopTre', () => {
  it('hạn 16h00 giờ Việt Nam của ngày phiếu', () => {
    expect(laNopTre('2026-12-14', '2026-12-14T08:59:00Z')).toBe(false); // 15:59 VN
    expect(laNopTre('2026-12-14', '2026-12-14T09:01:00Z')).toBe(true); // 16:01 VN
    expect(laNopTre('2026-12-14', null)).toBe(false);
  });
});

describe('trangThaiAnh', () => {
  it('đủ / thiếu từng mốc', () => {
    expect(trangThaiAnh({ anh_nghi_8h_urls: ['a'], anh_vao_ot_urls: ['b'] })).toBe('du');
    expect(trangThaiAnh({ anh_nghi_8h_urls: ['a'], anh_vao_ot_urls: [] })).toBe('thieu_vao');
    expect(trangThaiAnh({ anh_nghi_8h_urls: [], anh_vao_ot_urls: ['b'] })).toBe('thieu_nghi');
    expect(trangThaiAnh({ anh_nghi_8h_urls: [], anh_vao_ot_urls: [] })).toBe('thieu_ca_hai');
  });
});

describe('hanhDongPhieuOt — khớp trigger migration 138', () => {
  const toTruong = { duocDuyet: false, canCreate: true, canUpdate: true, canDelete: true };
  const superAdmin = { duocDuyet: true, canCreate: true, canUpdate: true, canDelete: true };
  const chiXem = { duocDuyet: false, canCreate: false, canUpdate: false, canDelete: false };

  it('nháp: tổ trưởng sửa + gửi duyệt, không tự duyệt', () => {
    expect(hanhDongPhieuOt('nhap', toTruong)).toMatchObject({ suaHet: true, guiDuyet: true, duyet: false, xoa: true });
  });
  it('chờ duyệt: chỉ super admin duyệt / không duyệt', () => {
    expect(hanhDongPhieuOt('cho_duyet', toTruong)).toMatchObject({ duyet: false, khongDuyet: false, guiDuyet: false });
    expect(hanhDongPhieuOt('cho_duyet', superAdmin)).toMatchObject({ duyet: true, khongDuyet: true });
  });
  it('không duyệt: sửa rồi gửi lại', () => {
    expect(hanhDongPhieuOt('khong_duyet', toTruong)).toMatchObject({ suaHet: true, guiDuyet: true });
  });
  it('đã duyệt: tổ trưởng chỉ sửa mục 2, không xoá / mở lại; super admin mở lại + xoá', () => {
    expect(hanhDongPhieuOt('da_duyet', toTruong)).toMatchObject({ suaHet: false, suaMuc2: true, xoa: false, moLai: false });
    expect(hanhDongPhieuOt('da_duyet', superAdmin)).toMatchObject({ suaHet: true, suaMuc2: false, moLai: true, xoa: true });
  });
  it('chỉ xem / tháng đã chốt: không nút nào', () => {
    expect(Object.values(hanhDongPhieuOt('nhap', chiXem)).some(Boolean)).toBe(false);
    expect(Object.values(hanhDongPhieuOt('cho_duyet', superAdmin, true)).some(Boolean)).toBe(false);
  });
});
