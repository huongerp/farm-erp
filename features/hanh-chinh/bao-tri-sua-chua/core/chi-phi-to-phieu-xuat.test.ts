import { describe, expect, it } from 'vitest';
import { chiPhiTaiSanToPhieuXuatPrefill, khoMacDinhTheoChiNhanh, moTaPhieuXuatSuaChua } from './chi-phi-to-phieu-xuat';

const HD = 'Đang hoạt động';
const kho = [
  { id: '1', id_chi_nhanh: null, trang_thai: HD, thu_tu: 1 },
  { id: '3', id_chi_nhanh: '2', trang_thai: HD, thu_tu: 5 },
  { id: '9', id_chi_nhanh: '2', trang_thai: 'Ngừng hoạt động', thu_tu: 0 },
  { id: '4', id_chi_nhanh: '2', trang_thai: HD, thu_tu: 2 },
];

describe('khoMacDinhTheoChiNhanh', () => {
  it('lấy kho đang hoạt động cùng chi nhánh, thu_tu nhỏ nhất', () => {
    expect(khoMacDinhTheoChiNhanh('2', kho, HD)).toBe('4');
  });
  it('không có chi nhánh / không có kho khớp → rỗng', () => {
    expect(khoMacDinhTheoChiNhanh(null, kho, HD)).toBe('');
    expect(khoMacDinhTheoChiNhanh('7', kho, HD)).toBe('');
  });
});

describe('chiPhiTaiSanToPhieuXuatPrefill', () => {
  const phieu = { id: '21', ma_phieu: 'CPTS-0021', ma_tai_san: 'TS02-CHICHBAP05', ten_tai_san: 'Bình chích bắp', id_chi_nhanh: null };

  it('gắn id phiếu chi phí, mô tả, chờ duyệt; chi nhánh dự phòng theo tài sản', () => {
    const out = chiPhiTaiSanToPhieuXuatPrefill(phieu, {
      khoList: kho, trangThaiHoatDong: HD, idChiNhanhDuPhong: '2', tienToMoTa: 'Sửa chữa', ngay: '2026-11-29',
    });
    expect(out).toMatchObject({
      id_chi_phi_tai_san: '21',
      kho_id: '4',
      ngay: '2026-11-29',
      trang_thai: 'Chờ duyệt',
      mo_ta: 'Sửa chữa TS02-CHICHBAP05 – Bình chích bắp (CPTS-0021)',
      chi_tiet: [],
    });
  });

  it('mô tả bỏ phần thiếu', () => {
    expect(moTaPhieuXuatSuaChua({ ma_phieu: 'CPTS-1', ma_tai_san: undefined, ten_tai_san: 'Xe' }, 'Sửa chữa')).toBe('Sửa chữa Xe (CPTS-1)');
  });
});
