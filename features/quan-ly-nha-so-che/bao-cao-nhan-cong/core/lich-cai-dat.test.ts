import { describe, expect, it } from 'vitest';
import { caiDatTaiNgay, heSoThat, lichCaiDatTuDb, mocKeTiep, mocTaiNgay, mocTrongKhoang, TU_NGAY_TU_DAU } from './lich-cai-dat';

const cd = (tu_ngay: string | undefined, don_gia_vuot: number) => ({ tu_ngay, don_gia_vuot, nguong_ns_pct: 90 });
const hs = (tu_ngay: string | undefined, so_nhom: number | null, he_so: number) => ({ tu_ngay, loai_chuyen: 'TIA_DANH_GIA', so_nhom, he_so });

describe('lịch cài đặt thưởng vượt theo mốc «áp dụng từ ngày»', () => {
  const lich = lichCaiDatTuDb(
    [cd('2026-12-08', 1000), cd(TU_NGAY_TU_DAU, 1500)],
    [hs(TU_NGAY_TU_DAU, null, 1.25), hs(TU_NGAY_TU_DAU, 1, 1.25), hs('2026-12-08', 1, 1.1)]
  );

  it('mốc sắp tăng dần; hệ số mỗi mốc chỉ lấy dòng cùng ngày (mốc mới không thừa hưởng hệ số chuyền cũ)', () => {
    expect(lich.map((m) => m.tuNgay)).toEqual([TU_NGAY_TU_DAU, '2026-12-08']);
    expect(lich[0].caiDat).toMatchObject({ donGia: 1500, heSoChuyen: { TIA_DANH_GIA: 1.25 }, heSoNhom: { TIA_DANH_GIA: { '1': 1.25 } } });
    expect(lich[1].caiDat).toMatchObject({ donGia: 1000, heSoChuyen: {}, heSoNhom: { TIA_DANH_GIA: { '1': 1.1 } } });
  });

  it('ngày D dùng mốc có tuNgay lớn nhất ≤ D; ngày đổi mốc dùng mốc mới', () => {
    expect(caiDatTaiNgay(lich, '2026-12-07').donGia).toBe(1500);
    expect(caiDatTaiNgay(lich, '2026-12-08').donGia).toBe(1000);
    expect(caiDatTaiNgay(lich, '2027-01-01').donGia).toBe(1000);
  });

  it('trước mọi mốc / lịch rỗng → mặc định; DB chưa có cột tu_ngay → mốc «từ đầu»', () => {
    const chiMoi = lichCaiDatTuDb([cd('2026-12-08', 1000)], []);
    expect(caiDatTaiNgay(chiMoi, '2026-12-01')).toMatchObject({ donGia: 1000, nguongPct: 90, heSoChuyen: {} });
    expect(mocTaiNgay(chiMoi, '2026-12-01')).toBeNull();
    expect(caiDatTaiNgay([], '2026-12-01').donGia).toBe(1000);
    expect(lichCaiDatTuDb([cd(undefined, 2000)], [hs(undefined, 1, 1.2)])).toMatchObject([
      { tuNgay: TU_NGAY_TU_DAU, caiDat: { donGia: 2000, heSoNhom: { TIA_DANH_GIA: { '1': 1.2 } } } },
    ]);
  });

  it('mốc trong khoảng tháng gồm mốc đang áp từ đầu tháng + mốc đổi giữa tháng; mốc kế tiếp', () => {
    expect(mocTrongKhoang(lich, '2026-12-01', '2026-12-31').map((m) => m.tuNgay)).toEqual([TU_NGAY_TU_DAU, '2026-12-08']);
    expect(mocTrongKhoang(lich, '2027-01-01', '2027-01-31').map((m) => m.tuNgay)).toEqual(['2026-12-08']);
    expect(mocKeTiep(lich, TU_NGAY_TU_DAU)?.tuNgay).toBe('2026-12-08');
    expect(mocKeTiep(lich, '2026-12-08')).toBeNull();
  });

  it('hệ số thật = chuyền × nhóm, ô trống = 1', () => {
    expect(heSoThat(1.25, 1.25)).toBeCloseTo(1.5625);
    expect(heSoThat(undefined, 1.1)).toBe(1.1);
    expect(heSoThat(undefined, undefined)).toBe(1);
  });
});
