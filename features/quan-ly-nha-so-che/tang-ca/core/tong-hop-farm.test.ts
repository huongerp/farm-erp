import { describe, expect, it } from 'vitest';
import { tongHopCacFarm } from './tong-hop-farm';
import type { ChuyenTangCaInput } from './tong-hop-tuan';

const chuyen = (loai_chuyen: string, sl: number, gio: number): ChuyenTangCaInput => ({
  loai_chuyen,
  sl_tang_ca: sl,
  so_gio_tc: gio,
  sub_tang_ca: [],
});

const phieu = (id: string, cn: string, o: Record<string, unknown> = {}) => ({
  id,
  id_chi_nhanh: cn,
  trang_thai: 'da_duyet' as const,
  tp_thung_15h: 420,
  buong_ton_nha_cho: 85,
  buong_sap_ve: 65,
  thung_du_kien_them: 110,
  qs_san_xuat: 12,
  qs_ngoai_sx: 3,
  gio_bat_dau_du_kien: '17:00',
  gio_ket_thuc_du_kien: '20:00',
  anh_nghi_8h_urls: ['a'],
  anh_vao_ot_urls: ['b'],
  ...o,
});

describe('tongHopCacFarm', () => {
  const kq = tongHopCacFarm({
    farms: [
      { id: '1', ten: 'NSC fp1' },
      { id: '2', ten: 'NSC fp2' },
      { id: '3', ten: 'NSC fp3' },
    ],
    phieuOt: [
      phieu('10', '1'),
      phieu('11', '2', {
        trang_thai: 'cho_duyet',
        tp_thung_15h: 380,
        gio_ket_thuc_du_kien: '19:00',
        anh_vao_ot_urls: [],
      }),
    ],
    bcncTheoFarm: new Map([
      ['1', [chuyen('CAN_TEM_DONG_THUNG', 12, 3), chuyen('CONG_DINH_BIEN_KHONG_SAN_XUAT', 3, 3)]],
      ['2', [chuyen('XAN_NAI', 10, 3)]],
    ]),
    thungCaNgayTheoFarm: new Map([
      ['1', 525],
      ['3', 300],
    ]),
    nguongGio: 3,
  });

  it('dòng đủ dữ liệu như sheet 2 (FP1)', () => {
    expect(kq.dong[0]).toMatchObject({
      tenChiNhanh: 'NSC fp1',
      idPhieu: '10',
      tpThung15h: 420,
      buongTon15h: 150,
      thungDuKienThem: 110,
      quanSoDeXuat: 15,
      gioOtDeXuat: 3,
      gioOtThucTe: 3,
      quanSoThucTe: 15,
      anh: 'du',
      suatCom: 15,
      tpDongThemThucTe: 105,
    });
  });

  it('phiếu chưa duyệt không có suất cơm; thiếu ảnh vào; chưa có thùng cả ngày → TP thêm null', () => {
    expect(kq.dong[1]).toMatchObject({ suatCom: 0, anh: 'thieu_vao', gioOtDeXuat: 2, tpDongThemThucTe: null });
  });

  it('nhà chưa nộp phiếu vẫn hiện dòng trống, không vào tổng', () => {
    expect(kq.dong[2]).toMatchObject({ idPhieu: null, trangThai: null, tpDongThemThucTe: null, gioOtThucTe: null });
    expect(kq.tong).toMatchObject({
      tpThung15h: 800,
      quanSoDeXuat: 30,
      gioOtDeXuatTb: 2.5,
      gioOtThucTeTb: 3,
      soDuAnh: 1,
      soCoPhieu: 2,
      suatCom: 15,
      tpDongThemThucTe: 105,
    });
  });
});
