// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { TdxcData } from '../core/tien-do';
import { docFileKeHoach, goiNhap, kiemTraNhap } from './xlsx';

const data = (): TdxcData => ({
  chi_nhanh: [{ id: '1', ma: 'fp1', ten: 'Farm 1', co_so_che: true, sua_duoc: true, cap_nhat_duoc: true, xoa_duoc: true }],
  kho: [{ id: '11', chi_nhanh_id: '1', ma: 'K1', ten: 'Kho 1' }],
  hang_hoa: [{ id: '101', ma: 'A 8', ten: 'A 8', pham_cap: 'A 8', dvt: 'thùng' }, { id: '102', ma: 'LCP13', ten: 'LCP13 (1.360-1440gr)', pham_cap: null, dvt: 'thùng' }, { id: '103', ma: 'LCP28', ten: 'LCP28 (600-850gr)', pham_cap: null, dvt: 'thùng' }],
  ke_hoach: [], phan_bo: [], giu_cho: [], chung_tu: [], chuyen_xe: [], dang_ky: [], xuat_hien: [], phieu: [], phan_anh: [], lien_ket_pa: [], ton: [],
  ton_ky: [], nhu_cau: [], thieu_ton: [], thieu_pb: [], co_thieu_pb: false, tong: 0,
  tong_hop: { tong_cont: 0, tong_nhu_cau: 0, sap_xuat_cont: 0, da_xuat_cont: 0, da_xuat_kho: 0, canh_bao_cont: 0, thieu: 0 },
});

describe('Nhập Excel kế hoạch xuất cont', () => {
  it('đọc đúng ngày, tuần farm, nhiều mã trong một dòng và bắt buộc chia đủ farm/kho', async () => {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([
      ['Tuần', 'Khách Hàng', 'Phẩm Cấp & Quy Cách', 'Chi Tiết Số Thùng', 'Số Lượng Cont', 'Port', 'Farm Đóng', 'Nội Dung Xuất Hàng', 'Ngày Xuất Cont', 'Trạng Thái'],
      [50, 'TQ5', 'A 8', 'A 8: 1.080 thùng', 1, 'DL', '4 farms', 'DÁN THÙNG 055/ 0282', '30/12/2026', 'Đang đóng cont'],
      [53, 'NB2', 'Thùng 18kg', 'LCP13 (1.360-1440gr): 324 thùng | LCP28 (600-850gr): 756 thùng', 1, 'HCM', '4 farms', 'fp6', '03/01/2027', 'Chờ đóng hàng'],
    ]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Tien_Do_Dong_Hang_2026');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const kq = await docFileKeHoach(new File([buf], 'mau.xlsx'), data());
    expect(kq.loiFile).toEqual([]);
    expect(kq.ds).toHaveLength(2);
    expect(kq.ds[0].ngay_xuat_du_kien).toBe('2026-12-30');
    expect(kq.ds[0].tuan).toBe(1);
    expect(kq.ds[0].nam_tuan).toBe(2027);
    expect(kq.ds[0].canh_bao.join(' ')).toContain('Tuần Excel 50');
    expect(kq.ds[0].so_cont).toBe(1);
    expect(kq.ds[1].dong.map((d) => d.so_luong)).toEqual([324, 756]);
    expect(kq.ds[1].dong.map((d) => d.id_hang_hoa)).toEqual(['102', '103']);
    const ds = kq.ds;
    expect(kiemTraNhap(ds, data(), () => true).length).toBeGreaterThan(0);
    for (const k of ds) for (const d of k.dong) { d.id_chi_nhanh = '1'; d.id_kho = '11'; }
    expect(kiemTraNhap(ds, data(), () => true)).toEqual([]);
    ds[0].dong = [...ds[0].dong, { ...ds[0].dong[0], key: 'chia-1', so_luong: 0 }];
    ds[0].dong[0].so_luong = 500; ds[0].dong[1].so_luong = 500;
    expect(kiemTraNhap(ds, data(), () => true).join(' ')).toContain('cần chia đủ 1.080');
    ds[0].dong[1].so_luong = 580;
    expect(kiemTraNhap(ds, data(), () => true)).toEqual([]);
    expect(goiNhap(ds)[0].phan_bo).toHaveLength(2);
  });
});
