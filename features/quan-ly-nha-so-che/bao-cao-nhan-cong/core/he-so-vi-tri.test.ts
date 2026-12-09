import { describe, expect, it } from 'vitest';
import { khoaTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { caiDatThuongVuotMacDinh, thuongVuotCuaPhieu, type CaiDatThuongVuot, type KpiSoCheNgay } from './thuong-vuot-thung';
import { caiDatTaiNgay, lichCaiDatTuDb } from './lich-cai-dat';
import type { FarmBaoCaoNhanCongNv, LoaiChuyen } from './types';

const nv = (ho_ten: string, vi_tri: string, so_nhom: number | null): FarmBaoCaoNhanCongNv => ({
  id: ho_ten,
  id_bcnc_ct: 'ct',
  id_nhan_vien: null,
  ho_ten,
  vi_tri,
  so_nhom,
  cham_cong: 'CA_NGAY',
  so_gio_cong: 7.5,
  so_gio_tc: 0,
  ghi_chu: null,
  thu_tu: 0,
});

const kpi: KpiSoCheNgay = { thuHoiThucTe: 210, thuHoiMucTieu: 200, nsThucTe: 3, nsMucTieu: 3 };
const phieu = {
  chi_tiet: [
    {
      loai_chuyen: 'TIA_DANH_GIA' as LoaiChuyen,
      nhan_vien: [nv('A', 'Cắt tỉa', 1), nv('B', 'Nhóm trưởng cắt tỉa', 1), nv('C', 'QL NSC', 1)],
    },
  ],
};
const caiDat = (patch: Partial<CaiDatThuongVuot>): CaiDatThuongVuot => ({
  ...caiDatThuongVuotMacDinh(),
  heSoChuyen: { TIA_DANH_GIA: 1.25 },
  heSoViTri: { [khoaTen('Nhóm trưởng cắt tỉa')]: 1, [khoaTen('QL NSC')]: 0 },
  ...patch,
});
const tien = (cd: CaiDatThuongVuot) => {
  const ds = thuongVuotCuaPhieu(phieu, kpi, cd, new Set<string>()).chuyen.flatMap((c) => c.nhom.flatMap((g) => g.nguoi));
  return (ten: string) => ds.find((n) => n.nv.ho_ten === ten)?.tien ?? 0;
};

describe('hệ số theo vị trí thay hệ số chuyền × nhóm', () => {
  it('nhan_thang: NT cắt tỉa nhân 1 thay 1,25; QL hệ số 0 bị loại khỏi Σ giờ', () => {
    const t = tien(caiDat({ cachTinh: 'nhan_thang' }));
    expect(t('A')).toBeCloseTo((10_000 * 7.5) / 15 * 1.25, 6);
    expect(t('B')).toBeCloseTo((10_000 * 7.5) / 15, 6);
    expect(t('C')).toBe(0);
  });

  it('chia_quy: trọng số giờ × hệ số từng người, tổng vẫn = quỹ', () => {
    const t = tien(caiDat({ cachTinh: 'chia_quy' }));
    const w = 7.5 * 1.25 + 7.5;
    expect(t('A')).toBeCloseTo((10_000 * 7.5 * 1.25) / w, 6);
    expect(t('B')).toBeCloseTo((10_000 * 7.5) / w, 6);
    expect(t('C')).toBe(0);
    expect(t('A') + t('B')).toBeCloseTo(10_000, 6);
  });

  it('mốc chưa cài hệ số vị trí → như cũ (cả 3 người × 1,25)', () => {
    const t = tien(caiDat({ cachTinh: 'nhan_thang', heSoViTri: {} }));
    expect(t('B')).toBeCloseTo((10_000 * 7.5) / 22.5 * 1.25, 6);
    expect(t('C')).toBeCloseTo((10_000 * 7.5) / 22.5 * 1.25, 6);
  });
});

describe('lịch cài đặt đọc 2 bảng mới', () => {
  it('mốc chỉ có ở bảng chuyền / hệ số vị trí vẫn thành mốc; số dạng chuỗi được đọc, ô trống → null', () => {
    const lich = lichCaiDatTuDb(
      [{ tu_ngay: '2026-12-01', don_gia_vuot: 1000, nguong_ns_pct: 85, cach_tinh: 'nhan_thang' }],
      [],
      {
        heSoViTri: [{ tu_ngay: '2026-12-09', vi_tri_ten: 'Nhóm trưởng đóng gói', he_so: '0' }],
        chuyenThuong: [
          { tu_ngay: '2026-12-09', loai_chuyen: 'XAN_NAI', ty_le_pct: '15', dinh_bien: '3' },
          { tu_ngay: '2026-12-09', loai_chuyen: 'TIA_DANH_GIA', ty_le_pct: 35, dinh_bien: null },
        ],
        chuyenTheoViTri: { [khoaTen('Nhóm trưởng cắt tỉa')]: 'TIA_DANH_GIA' },
      }
    );
    expect(lich.map((m) => m.tuNgay)).toEqual(['2026-12-01', '2026-12-09']);
    const cd = caiDatTaiNgay(lich, '2026-12-10');
    expect(cd.heSoViTri).toEqual({ [khoaTen('Nhóm trưởng đóng gói')]: 0 });
    expect(cd.chuyenThuong).toEqual({ XAN_NAI: { tyLePct: 15, dinhBien: 3 }, TIA_DANH_GIA: { tyLePct: 35, dinhBien: null } });
    expect(cd.chuyenTheoViTri).toEqual({ [khoaTen('Nhóm trưởng cắt tỉa')]: 'TIA_DANH_GIA' });
    // Mốc 01/12 không có dòng mới → rỗng, nhưng danh mục vị trí → chuyền là chung mọi mốc.
    const cu = caiDatTaiNgay(lich, '2026-12-05');
    expect(cu.heSoViTri).toEqual({});
    expect(cu.chuyenThuong).toEqual({});
    expect(cu.chuyenTheoViTri).toEqual({ [khoaTen('Nhóm trưởng cắt tỉa')]: 'TIA_DANH_GIA' });
  });

  it('cach_tinh siet_chuyen và trần HS_NS đọc từ dòng cài đặt; trần trống / sai → null', () => {
    const lich = lichCaiDatTuDb(
      [
        { tu_ngay: '2026-12-09', don_gia_vuot: 1000, nguong_ns_pct: 85, cach_tinh: 'siet_chuyen', tran_hs_ns: '1,5' },
        { tu_ngay: '2026-12-20', don_gia_vuot: 1000, nguong_ns_pct: 85, cach_tinh: 'siet_chuyen', tran_hs_ns: null },
      ],
      []
    );
    expect(caiDatTaiNgay(lich, '2026-12-10')).toMatchObject({ cachTinh: 'siet_chuyen', tranHsNs: 1.5 });
    expect(caiDatTaiNgay(lich, '2026-12-21')).toMatchObject({ cachTinh: 'siet_chuyen', tranHsNs: null });
  });
});
