import { describe, expect, it } from 'vitest';
import {
  gioTangCaMotChuyen,
  soLieuTuPhieu,
  tongHopNhieuTuan,
  tongHopTangCaTuan,
  type ChuyenTangCaInput,
  type PhieuNhanCongTangCa,
} from './tong-hop-tuan';

const ct = (loai_chuyen: string, sl: number, gio: number, sub: [number, number][] = []): ChuyenTangCaInput => ({
  loai_chuyen,
  sl_tang_ca: sl,
  so_gio_tc: gio,
  sub_tang_ca: sub.map(([sl_cong, so_gio]) => ({ sl_cong, so_gio })),
});

/** NSC fp1 ngày 07/12/2026 — số thật đối chiếu SQL. */
const fp1_0712: PhieuNhanCongTangCa = {
  ngay: '2026-12-07',
  chi_tiet: [
    ct('XAN_NAI', 3, 1.5, [[3, 1.5]]),
    ct('TIA_DANH_GIA', 2, 1.5, [[2, 1.5]]),
    ct('CAN_TEM_DONG_THUNG', 8, 1.75, [[4, 2], [4, 1.5]]),
    ct('CONG_TANG_CUONG', 5, 1.5, [[5, 1.5]]),
    ct('KHO_HUT_CHAN_KHONG', 2, 2, [[2, 2]]),
    ct('CONG_DINH_BIEN_KHONG_SAN_XUAT', 2, 3.75, [[1, 4], [1, 3.5]]),
    ct('NGOAI_LE', 4, 3, [[4, 3]]),
  ],
};

describe('gioTangCaMotChuyen', () => {
  it('ưu tiên dòng con TANG_CA (Σ sl × giờ)', () => {
    expect(gioTangCaMotChuyen(ct('CAN_TEM_DONG_THUNG', 8, 1.75, [[4, 2], [4, 1.5]]))).toBe(14);
  });
  it('không có dòng con → sl × giờ; chuỗi rỗng / null = 0', () => {
    expect(gioTangCaMotChuyen(ct('XAN_NAI', 3, 2))).toBe(6);
    expect(gioTangCaMotChuyen({ loai_chuyen: 'XAN_NAI', sl_tang_ca: '', so_gio_tc: null, sub_tang_ca: [] })).toBe(0);
  });
});

describe('soLieuTuPhieu', () => {
  it('chia NSC / QL / NS, bỏ Ngoại lệ — khớp số thật fp1 07/12', () => {
    expect(soLieuTuPhieu([fp1_0712])).toEqual({
      soNguoiNsc: 18,
      gioNsc: 29,
      gioQl: 4,
      gioNs: 7.5,
      tongGio: 40.5,
      chuoiTreo: 0,
    });
  });
  it('nhiều phiếu cùng ngày thì cộng dồn', () => {
    const s = soLieuTuPhieu([fp1_0712, { ngay: '2026-12-07', chi_tiet: [ct('XAN_NAI', 1, 2)] }]);
    expect(s.soNguoiNsc).toBe(19);
    expect(s.gioNsc).toBe(31);
    expect(s.tongGio).toBe(42.5);
  });
});

describe('tongHopTangCaTuan', () => {
  it('đủ 7 ngày T2 → CN của tuần farm 50/2026, ngày trống = 0, cộng chuối treo', () => {
    const { dong, tong } = tongHopTangCaTuan(
      { nam: 2026, tuan: 50 },
      [fp1_0712, { ngay: '2026-12-09', chi_tiet: [ct('KHO_HUT_CHAN_KHONG', 1, 1.5)] }],
      [
        { ngay: '2026-12-07', so_buong: '452.0000' },
        { ngay: '2026-12-13', so_buong: 100 },
      ]
    );
    expect(dong.map((d) => d.ngay)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
    expect(dong[0]).toMatchObject({ thuIndex: 0, tongGio: 40.5, chuoiTreo: 452, coBaoCaoNhanCong: true });
    expect(dong[1]).toMatchObject({ tongGio: 0, chuoiTreo: 0, coBaoCaoNhanCong: false, coBaoCaoSoChe: false });
    expect(dong[6]).toMatchObject({ thuIndex: 6, chuoiTreo: 100, coBaoCaoSoChe: true });
    expect(tong).toEqual({ soNguoiNsc: 18, gioNsc: 29, gioQl: 5.5, gioNs: 7.5, tongGio: 42, chuoiTreo: 552 });
  });

  it('bỏ phiếu ngoài tuần', () => {
    const { tong } = tongHopTangCaTuan({ nam: 2026, tuan: 51 }, [fp1_0712], [{ ngay: '2026-12-07', so_buong: 9 }]);
    expect(tong.tongGio).toBe(0);
    expect(tong.chuoiTreo).toBe(0);
  });
});

describe('tongHopNhieuTuan', () => {
  it('mỗi tuần một dòng tổng kèm khoảng ngày', () => {
    const rows = tongHopNhieuTuan(
      [
        { nam: 2026, tuan: 49 },
        { nam: 2026, tuan: 50 },
      ],
      [fp1_0712],
      []
    );
    expect(rows[0]).toMatchObject({ tuNgay: '2026-11-30', denNgay: '2026-12-06', tongGio: 0 });
    expect(rows[1]).toMatchObject({ tuNgay: '2026-12-07', denNgay: '2026-12-13', gioNsc: 29, tongGio: 40.5 });
  });
});
