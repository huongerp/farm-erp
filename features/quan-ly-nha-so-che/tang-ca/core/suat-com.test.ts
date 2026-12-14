import { describe, expect, it } from 'vitest';
import { bangSuatComThang, cacNgayCuaThang, caiDatTheoNgay, thucTeOtTuChuyen } from './suat-com';
import type { ChuyenTangCaInput } from './tong-hop-tuan';

const ct = (loai_chuyen: string, sl: number, gio: number, sub: [number, number][] = []): ChuyenTangCaInput => ({
  loai_chuyen,
  sl_tang_ca: sl,
  so_gio_tc: gio,
  sub_tang_ca: sub.map(([sl_cong, so_gio]) => ({ sl_cong, so_gio })),
});

describe('thucTeOtTuChuyen', () => {
  it('suất theo từng nhóm giờ của dòng con; giờ OT = lớn nhất chuyền SX; bỏ ngoại lệ', () => {
    const r = thucTeOtTuChuyen(
      [
        ct('CAN_TEM_DONG_THUNG', 19, 3.42, [
          [12, 3.5],
          [7, 3.25],
        ]),
        ct('XAN_NAI', 5, 3.4, [
          [3, 4],
          [2, 2.5],
        ]),
        ct('KHO_HUT_CHAN_KHONG', 2, 4.25, [[2, 4.25]]),
        ct('CONG_DINH_BIEN_KHONG_SAN_XUAT', 2, 2, []),
        ct('NGOAI_LE', 9, 5, []),
      ],
      3
    );
    expect(r).toEqual({ quanSo: 28, gioOt: 4, suat: 12 + 7 + 3 + 2 });
  });
  it('chuyền chưa tách dòng con: sl × giờ cả chuyền; đúng 3,0 giờ là đủ', () => {
    expect(thucTeOtTuChuyen([ct('TIA_DANH_GIA', 6, 3)], 3)).toEqual({ quanSo: 6, gioOt: 3, suat: 6 });
    expect(thucTeOtTuChuyen([ct('TIA_DANH_GIA', 6, 2)], 3).suat).toBe(0);
  });
  it('chỉ có dòng QL / NS tăng ca → giờ OT lấy từ các dòng đó', () => {
    expect(thucTeOtTuChuyen([ct('CONG_DINH_BIEN_KHONG_SAN_XUAT', 1, 4)], 3)).toEqual({ quanSo: 1, gioOt: 4, suat: 1 });
  });
});

describe('caiDatTheoNgay', () => {
  const moc = [
    { tu_ngay: '2026-01-01', nguong_gio_com: 3, don_gia_suat_com: 25000, ns_chuan: 3.3 },
    { tu_ngay: '2026-12-10', nguong_gio_com: 3, don_gia_suat_com: 30000, ns_chuan: 3.3 },
  ];
  it('mốc lớn nhất ≤ ngày; trước mọi mốc → mặc định', () => {
    expect(caiDatTheoNgay(moc, '2026-12-09').don_gia_suat_com).toBe(25000);
    expect(caiDatTheoNgay(moc, '2026-12-10').don_gia_suat_com).toBe(30000);
    expect(caiDatTheoNgay(moc, '2025-12-31')).toEqual({ nguong_gio_com: 3, don_gia_suat_com: 0, ns_chuan: 3.3 });
  });
});

describe('cacNgayCuaThang', () => {
  it('đủ số ngày, kể cả tháng 2 năm nhuận', () => {
    expect(cacNgayCuaThang('2026-12')).toHaveLength(31);
    expect(cacNgayCuaThang('2028-02').at(-1)).toBe('2028-02-29');
  });
});

describe('bangSuatComThang', () => {
  it('chỉ ngày có phiếu OT đã duyệt mới tính tiền; còn lại vào suatChuaDuyet; đơn giá theo mốc', () => {
    const b = bangSuatComThang(
      '2026-12',
      {
        bcnc: [
          { ngay: '2026-12-07', chi_tiet: [ct('XAN_NAI', 5, 3)] },
          { ngay: '2026-12-07', chi_tiet: [ct('KHO_HUT_CHAN_KHONG', 2, 3.5)] },
          { ngay: '2026-12-08', chi_tiet: [ct('XAN_NAI', 4, 3)] },
          { ngay: '2026-12-11', chi_tiet: [ct('XAN_NAI', 4, 3)] },
          { ngay: '2026-12-09', chi_tiet: [ct('XAN_NAI', 4, 2)] },
        ],
        phieuOt: [
          { ngay: '2026-12-07', trang_thai: 'da_duyet' },
          { ngay: '2026-12-08', trang_thai: 'cho_duyet' },
          { ngay: '2026-12-09', trang_thai: 'da_duyet' },
          { ngay: '2026-12-11', trang_thai: 'da_duyet' },
        ],
      },
      [
        { tu_ngay: '2026-01-01', nguong_gio_com: 3, don_gia_suat_com: 25000, ns_chuan: 3.3 },
        { tu_ngay: '2026-12-10', nguong_gio_com: 3, don_gia_suat_com: 30000, ns_chuan: 3.3 },
      ]
    );
    const d = (ngay: string) => b.ngay.find((x) => x.ngay === ngay)!;
    expect(d('2026-12-07')).toMatchObject({ suat: 7, suatChuaDuyet: 0, gioOt: 3, tien: 175000 });
    expect(d('2026-12-08')).toMatchObject({ suat: 0, suatChuaDuyet: 4, tien: 0 });
    expect(d('2026-12-09')).toMatchObject({ suat: 0, suatChuaDuyet: 0 });
    expect(d('2026-12-11')).toMatchObject({ suat: 4, donGia: 30000, tien: 120000 });
    expect(b).toMatchObject({ tongSuat: 11, tongSuatChuaDuyet: 4, tongTien: 295000 });
    expect(b.ngay).toHaveLength(31);
  });
});
