import { describe, expect, it } from 'vitest';
import { batBuocSoKm, nhanTinhTrang, soSanhLich, trongPhamViLich, type LichBaoDuong } from './lich-bao-duong';

const lich = (p: Partial<LichBaoDuong>): LichBaoDuong =>
  ({ dang_dung: true, muc: 'con_han', con_ngay: null, con_km: null, nhac_truoc_ngay: 7, ...p }) as LichBaoDuong;

describe('nhanTinhTrang nêu đúng mốc gây ra mức hạn', () => {
  it('quá hạn theo km dù ngày vẫn còn', () => {
    expect(nhanTinhTrang(lich({ muc: 'qua_han', con_ngay: 40, con_km: -200 }))).toEqual({ khoa: 'quaKm', n: 200 });
  });
  it('quá hạn theo ngày', () => {
    expect(nhanTinhTrang(lich({ muc: 'qua_han', con_ngay: -3, con_km: 900 }))).toEqual({ khoa: 'quaNgay', n: 3 });
  });
  it('sắp tới vì km, không nói số ngày còn xa', () => {
    expect(nhanTinhTrang(lich({ muc: 'sap_toi', con_ngay: 40, con_km: 300 }))).toEqual({ khoa: 'conKm', n: 300 });
  });
  it('ngừng dùng thắng mọi mức', () => {
    expect(nhanTinhTrang(lich({ dang_dung: false, muc: 'qua_han', con_ngay: -3 }))).toEqual({ khoa: 'ngungDung' });
  });
});

it('soSanhLich: quá hạn lâu nhất lên đầu, ngừng dùng xuống cuối', () => {
  const ds = [
    lich({ id: 'con', con_ngay: 60 }),
    lich({ id: 'ngung', dang_dung: false, muc: 'qua_han', con_ngay: -99 }),
    lich({ id: 'qua3', muc: 'qua_han', con_ngay: -3 }),
    lich({ id: 'quaKm', muc: 'qua_han', con_km: -5 }),
    lich({ id: 'qua9', muc: 'qua_han', con_ngay: -9 }),
    lich({ id: 'den', muc: 'den_han', con_ngay: 0 }),
  ];
  expect(ds.sort(soSanhLich).map((x) => x.id)).toEqual(['qua9', 'qua3', 'quaKm', 'den', 'con', 'ngung']);
});

describe('trongPhamViLich', () => {
  const l = { id_nguoi_nhac: '5', id_nguoi_giu: '6' };
  it('quản trị thấy hết; người phụ trách và người giữ thấy; người khác không', () => {
    expect(trongPhamViLich(l, true, null)).toBe(true);
    expect(trongPhamViLich(l, false, '5')).toBe(true);
    expect(trongPhamViLich(l, false, '6')).toBe(true);
    expect(trongPhamViLich(l, false, '7')).toBe(false);
  });
  it('chưa có người giữ và chưa biết người dùng thì không khớp null với null', () => {
    expect(trongPhamViLich({ id_nguoi_nhac: null, id_nguoi_giu: null }, false, null)).toBe(false);
  });
});

describe('batBuocSoKm', () => {
  const theoKm = { chu_ky_km: 5000 };
  const theoNgay = { chu_ky_km: null };
  it('phiếu nhiên liệu chỉ bắt buộc khi tài sản có lịch theo km', () => {
    expect(batBuocSoKm({ laNhienLieu: true, lichCuaTaiSan: [theoNgay, theoKm], lichChon: null, ngayXong: '' })).toBe(true);
    expect(batBuocSoKm({ laNhienLieu: true, lichCuaTaiSan: [theoNgay], lichChon: null, ngayXong: '' })).toBe(false);
  });
  it('ghi làm xong lịch theo km thì bắt buộc; mới đề xuất thì chưa', () => {
    expect(batBuocSoKm({ laNhienLieu: false, lichCuaTaiSan: [theoKm], lichChon: theoKm, ngayXong: '2026-12-26' })).toBe(true);
    expect(batBuocSoKm({ laNhienLieu: false, lichCuaTaiSan: [theoKm], lichChon: theoKm, ngayXong: '' })).toBe(false);
    expect(batBuocSoKm({ laNhienLieu: false, lichCuaTaiSan: [theoNgay], lichChon: theoNgay, ngayXong: '2026-12-26' })).toBe(false);
  });
});
