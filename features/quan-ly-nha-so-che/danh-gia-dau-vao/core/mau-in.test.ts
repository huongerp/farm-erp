import { describe, expect, it } from 'vitest';
import { congPhieuTheoNgay, dungLuoiNgay, taoMapMau } from './bang-tinh';
import { dungCanMauIn, dungDanhGiaIn } from './mau-in';
import type { DgdvLoDayDu, DgdvPhieuDayDu, FarmDgdvCot, FarmDgdvMauBuong, VarDgdvLyDo } from './types';

const NGAY = '2026-12-25';
const lyDo = (ten: string) => ({ id: ten, ten, loai: 'danh_gia', id_nhom_loi: null }) as VarDgdvLyDo;
const dsLyDo = ['Trầy khô', 'Côn trùng, sâu bọ'].map(lyDo);

const cot = (p: string, mau: string, tuan: number): FarmDgdvCot =>
  ({ id: `${p}-${mau}`, id_phieu: p, stt: tuan, th_nam: 2026, th_tuan: tuan, id_mau_1: mau, id_mau_2: null, xe_doi: false }) as FarmDgdvCot;

type O = [mau: string, sl: number, danhGia: string | null, huy?: number, lyDoHuy?: string];
function lo(p: string, ten: string, ds: O[], dutDay = 0): DgdvLoDayDu {
  const id = `${p}-${ten}`;
  return {
    id, id_phieu: p, id_lo: ten, ten_lo: ten, to_truong: 'Hà Thị Bình', ghi_chu: null, stt: 1,
    lo_ngay: dutDay ? [{ id: `${id}-n`, id_phieu_lo: id, ngay: NGAY, dut_day: dutDay }] : [],
    dong: ds.map(([mau, so_luong, danh_gia, so_luong_huy = 0, ly_do_huy = null], i) => ({
      id: `${id}-${i}`, id_phieu_lo: id, id_cot: `${p}-${mau}`, ngay: NGAY, stt_dong: i + 1, so_luong, danh_gia, so_luong_huy, ly_do_huy,
    })),
  };
}
function phieu(chuyen: number, dsLo: (p: string) => DgdvLoDayDu[], extra: Partial<DgdvPhieuDayDu> = {}): DgdvPhieuDayDu {
  const p = `p${chuyen}`;
  return {
    id: p, ngay: NGAY, chuyen, nam: 2026, tuan: 52, id_chi_nhanh: '1', ghi_chu: null, gio_can_mau: null, so_buong_can_mau: 0,
    tong_can_nang_mau: 0, qll: null, trang_thai: 'mo', id_nguoi_tao: null, tg_tao: '', tg_cap_nhat: '',
    cot: [cot(p, 'den', 49), cot(p, 'trang', 50), cot(p, 'xanh', 51), cot(p, 'tim', 52)], lo: dsLo(p), mau_buong: [], ...extra,
  };
}
const luoi = (p: DgdvPhieuDayDu) => dungLuoiNgay(p, taoMapMau([]), { nhanXeDoi: '' });
const buong = (id_mau_1: string, so_nai: number | null, so_ky: number | null = null) =>
  ({ id_mau_1, id_mau_2: null, so_nai, so_ky, size_dau: null, size_cuoi: null }) as FarmDgdvMauBuong;

/** Lô A2, chuyến 1 NSC FP1 ngày 25/12/2026 (số thật của phiếu mẫu khách gửi). */
const A2: O[] = [
  ['tim', 1, 'Trầy khô'], ['tim', 1, null],
  ['trang', 2, 'Côn trùng, sâu bọ'], ['trang', 4, 'Trầy khô'], ['trang', 2, 'Nhọn đầu trái'], ['trang', 3, 'Đổ mới'],
  ['trang', 2, 'Trầy tươi'], ['trang', 3, 'Nấm xanh'], ['trang', 8, ''],
  ['xanh', 1, 'Đổ mới'], ['xanh', 3, 'trầy  khô'], ['xanh', 1, 'Trầy tươi'], ['xanh', 3, 'Nấm xanh'], ['xanh', 7, null],
];

describe('dungDanhGiaIn', () => {
  it('lô A2 khớp phiếu mẫu: gộp cùng đánh giá giữa các màu, ô trống xếp cuối, bỏ màu không có số', () => {
    const kq = dungDanhGiaIn(luoi(phieu(1, (p) => [lo(p, 'A2', A2)])), dsLyDo);
    expect(kq.idsCot).toEqual(['p1-trang', 'p1-xanh', 'p1-tim']);
    expect(kq.lo[0].dong.map((d) => [d.ten, d.tong])).toEqual([
      ['Trầy khô', 8], ['Nấm xanh', 6], ['Đổ mới', 4], ['Trầy tươi', 3], ['Côn trùng, sâu bọ', 2], ['Nhọn đầu trái', 2], [null, 16],
    ]);
    expect(kq.lo[0].theoCot).toEqual({ 'p1-trang': 24, 'p1-xanh': 15, 'p1-tim': 2 });
    expect(kq.lo[0].tong).toBe(41);
  });

  it('buồng huỷ tách dòng riêng, tổng lô + đứt dây = SL buồng', () => {
    const l = luoi(phieu(1, (p) => [lo(p, 'A1', [['trang', 10, 'Trầy khô', 3, 'Thiếu size'], ['xanh', 2, null, 2]], 4)]));
    const kq = dungDanhGiaIn(l, dsLyDo);
    expect(kq.lo[0].dong.map((d) => [d.loai, d.ten, d.tong])).toEqual([
      ['danh_gia', 'Trầy khô', 7], ['huy', 'Thiếu size', 3], ['huy', null, 2],
    ]);
    expect(kq.lo[0].tong + 4).toBe(l.nhomToTruong[0].lo[0].slBuong);
  });

  it('tổng ngày cộng các chuyến; ô ghép nhiều lý do là một dòng, không đếm trùng', () => {
    const [ngay] = congPhieuTheoNgay([
      phieu(1, (p) => [lo(p, 'A2', A2)]),
      phieu(2, (p) => [lo(p, 'A2', [['trang', 5, 'Trầy khô']]), lo(p, 'A1', [['trang', 6, 'Trầy khô 4,Nấm xanh 6']]), lo(p, 'B', [])]),
    ]);
    const kq = dungDanhGiaIn(luoi(ngay), dsLyDo);
    expect(kq.lo.map((x) => [x.ten_lo, x.tong])).toEqual([['A2', 46], ['A1', 6]]);
    expect(kq.lo[1].dong.map((d) => [d.ten, d.tong])).toEqual([['Trầy khô, Nấm xanh', 6]]);
    expect(kq.tatCa.tong).toBe(52);
    expect(kq.tatCa.dong[0]).toMatchObject({ ten: 'Trầy khô', tong: 13 });
  });
});

describe('dungCanMauIn', () => {
  it('ghép cân mẫu + mẫu buồng theo chuyến; chỉ có QLL thì bỏ, chỉ cân gộp hoặc chỉ đo nải thì giữ', () => {
    const [ngay] = congPhieuTheoNgay([
      phieu(3, () => [], { qll: 'An' }),
      phieu(2, () => [], { mau_buong: [buong('trang', 8), buong('trang', 9), buong('xanh', 7)], qll: 'Bình' }),
      phieu(1, () => [], { so_buong_can_mau: 6, tong_can_nang_mau: 123, gio_can_mau: '07:11' }),
    ]);
    const kq = dungCanMauIn(luoi(ngay));
    expect(kq.map((c) => [c.chuyen, c.qll, c.gio, c.soBuong, c.tongKg, c.mau.map((m) => m.soBuong)])).toEqual([
      [1, null, '07:11', 6, 123, []],
      [2, 'Bình', null, 0, 0, [2, 1]],
    ]);
  });
});
