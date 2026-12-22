import { describe, expect, it } from 'vitest';
import { khoaTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { chiaSietChuyen, chuyenTinhThuong, congQuyDoi, heSoNhanSu, type ChuyenSiet, type NguoiSiet } from './siet-chuyen';
import { caiDatThuongVuotMacDinh, thuongVuotCuaPhieu, type CaiDatThuongVuot, type KpiSoCheNgay } from './thuong-vuot-thung';
import type { FarmBaoCaoNhanCongNv, LoaiChuyen } from './types';

/** Người làm cả ngày (7,5h), hệ số 1. */
const p = (ten: string, chuyen: ChuyenSiet, patch: Partial<NguoiSiet<string>> = {}): NguoiSiet<string> => ({
  nv: ten,
  chuyen,
  gioCong: 7.5,
  gioTc: 0,
  heSo: 1,
  ...patch,
});
const tienCua = (kq: ReturnType<typeof chiaSietChuyen<string>>, ten: string) => kq.nguoi.find((n) => n.nv === ten)?.tien ?? 0;
const tongChuyen = (kq: ReturnType<typeof chiaSietChuyen<string>>, c: ChuyenSiet) => kq.chuyen.find((x) => x.chuyen === c)?.tien ?? 0;

describe('chuyền tính thưởng của một người', () => {
  const map: Record<string, ChuyenSiet> = {
    [khoaTen('Đóng thùng, hút chân không')]: 'CAN_TEM_DONG_THUNG',
    [khoaTen('Nhóm trưởng cắt tỉa')]: 'TIA_DANH_GIA',
    [khoaTen('Cân + tia')]: 'TIA_DANH_GIA',
  };

  it('dòng I.1 / I.2 / I.3 → theo dòng, kể cả khi vị trí gán chuyền khác', () => {
    expect(chuyenTinhThuong('TIA_DANH_GIA', 'Cắt tỉa', map)).toBe('TIA_DANH_GIA');
    expect(chuyenTinhThuong('CAN_TEM_DONG_THUNG', 'Cân + tia', map)).toBe('CAN_TEM_DONG_THUNG');
  });

  it('dòng II / III → theo chuyền của vị trí; vị trí chưa gán → null', () => {
    expect(chuyenTinhThuong('CONG_TANG_CUONG', '  đóng thùng, hút chân không ', map)).toBe('CAN_TEM_DONG_THUNG');
    expect(chuyenTinhThuong('KHO_HUT_CHAN_KHONG', 'Nhóm trưởng cắt tỉa', map)).toBe('TIA_DANH_GIA');
    expect(chuyenTinhThuong('KHO_HUT_CHAN_KHONG', 'QL NSC', map)).toBeNull();
    expect(chuyenTinhThuong('CONG_TANG_CUONG', null, map)).toBeNull();
  });

  it('dòng V và Ngoài lô không tính', () => {
    expect(chuyenTinhThuong('CONG_DINH_BIEN_KHONG_SAN_XUAT' as LoaiChuyen, 'Đóng thùng, hút chân không', map)).toBeNull();
    expect(chuyenTinhThuong('NGOAI_LE' as LoaiChuyen, 'Đóng thùng, hút chân không', map)).toBeNull();
  });
});

describe('công quy đổi và HS nhân sự', () => {
  it('cả ngày 1, nửa buổi 0,5, quá giờ chuẩn vẫn 1, không giờ 0', () => {
    expect(congQuyDoi(7.5, 7.5)).toBe(1);
    expect(congQuyDoi(3.75, 7.5)).toBe(0.5);
    expect(congQuyDoi(9, 7.5)).toBe(1);
    expect(congQuyDoi(0, 7.5)).toBe(0);
  });

  it('đổi giờ chuẩn sang 8: làm đủ 8h mới tròn 1 công, 7,5h thành 0,9375 công', () => {
    expect(congQuyDoi(8, 8)).toBe(1);
    expect(congQuyDoi(4, 8)).toBe(0.5);
    expect(congQuyDoi(7.5, 8)).toBe(0.9375);
  });

  it('định biên ÷ công thực tế, chặn trần; định biên trống / 0 hoặc chưa có người → 1', () => {
    expect(heSoNhanSu(4, 3, null)).toBeCloseTo(4 / 3, 10);
    expect(heSoNhanSu(4, 5, null)).toBeCloseTo(0.8, 10);
    expect(heSoNhanSu(4, 3, 1.2)).toBe(1.2);
    expect(heSoNhanSu(4, 5, 1.2)).toBeCloseTo(0.8, 10);
    expect(heSoNhanSu(null, 3, null)).toBe(1);
    expect(heSoNhanSu(0, 3, null)).toBe(1);
    expect(heSoNhanSu(4, 0, null)).toBe(1);
  });
});

describe('chia quỹ theo chuyền có siết nhân sự', () => {
  const cauHinh = {
    XAN_NAI: { tyLePct: 30, dinhBien: 4 },
    TIA_DANH_GIA: { tyLePct: 40, dinhBien: 4 },
    CAN_TEM_DONG_THUNG: { tyLePct: 30, dinhBien: 4 },
  };
  const ds = [
    ...['a1', 'a2', 'a3', 'a4'].map((t) => p(t, 'XAN_NAI')),
    ...['b1', 'b2', 'b3'].map((t) => p(t, 'TIA_DANH_GIA')),
    ...['c1', 'c2', 'c3', 'c4', 'c5'].map((t) => p(t, 'CAN_TEM_DONG_THUNG')),
  ];

  it('ví dụ của chị: 42 thùng, 30/40/30%, định biên 4 → 12,6 / 22,4 / 10,08 thùng', () => {
    const kq = chiaSietChuyen(ds, 42_000, cauHinh, null, 7.5);
    expect(tongChuyen(kq, 'XAN_NAI')).toBeCloseTo(12_600, 6);
    expect(tongChuyen(kq, 'TIA_DANH_GIA')).toBeCloseTo(22_400, 6);
    expect(tongChuyen(kq, 'CAN_TEM_DONG_THUNG')).toBeCloseTo(10_080, 6);
    expect(kq.chuyen.find((x) => x.chuyen === 'CAN_TEM_DONG_THUNG')).toMatchObject({ congThucTe: 5, hsNs: 0.8 });
    expect(tienCua(kq, 'b1')).toBeCloseTo(22_400 / 3, 6);
    expect(kq.nguoi.find((n) => n.nv === 'b1')).toMatchObject({ chuyen: 'TIA_DANH_GIA' });
    expect(kq.nguoi.find((n) => n.nv === 'b1')?.hsNs).toBeCloseTo(4 / 3, 10);
  });

  it('trần 1,2 chặn chuyền chạy ít người', () => {
    const kq = chiaSietChuyen(ds, 42_000, cauHinh, 1.2, 7.5);
    expect(tongChuyen(kq, 'TIA_DANH_GIA')).toBeCloseTo(42_000 * 0.4 * 1.2, 6);
    expect(tongChuyen(kq, 'CAN_TEM_DONG_THUNG')).toBeCloseTo(10_080, 6);
  });

  it('nửa buổi tính 0,5 công khi đếm nhân sự', () => {
    const nua = [p('x1', 'XAN_NAI'), p('x2', 'XAN_NAI'), p('x3', 'XAN_NAI', { gioCong: 3.75 }), p('x4', 'XAN_NAI', { gioCong: 3.75 })];
    const kq = chiaSietChuyen(nua, 10_000, { XAN_NAI: { tyLePct: 100, dinhBien: 4 } }, null, 7.5);
    expect(kq.chuyen.find((x) => x.chuyen === 'XAN_NAI')).toMatchObject({ congThucTe: 3 });
    expect(tongChuyen(kq, 'XAN_NAI')).toBeCloseTo(10_000 * (4 / 3), 6);
  });

  it('trong chuyền chia theo (giờ công + TC) × hệ số vị trí; hệ số 0 không nhận, không đếm', () => {
    const trong = [
      p('a', 'CAN_TEM_DONG_THUNG', { gioTc: 1.5 }),
      p('b', 'CAN_TEM_DONG_THUNG'),
      p('c', 'CAN_TEM_DONG_THUNG', { heSo: 0.5 }),
      p('ql', 'CAN_TEM_DONG_THUNG', { heSo: 0 }),
    ];
    const kq = chiaSietChuyen(trong, 10_000, { CAN_TEM_DONG_THUNG: { tyLePct: 100, dinhBien: 3 } }, null, 7.5);
    expect(kq.chuyen.find((x) => x.chuyen === 'CAN_TEM_DONG_THUNG')).toMatchObject({ congThucTe: 3, hsNs: 1 });
    const w = 9 + 7.5 + 3.75;
    expect(tienCua(kq, 'a')).toBeCloseTo((10_000 * 9) / w, 6);
    expect(tienCua(kq, 'b')).toBeCloseTo((10_000 * 7.5) / w, 6);
    expect(tienCua(kq, 'c')).toBeCloseTo((10_000 * 3.75) / w, 6);
    expect(tienCua(kq, 'ql')).toBe(0);
  });

  it('chuyền chưa cài tỷ lệ hoặc không có người → 0, không dồn sang chuyền khác', () => {
    const kq = chiaSietChuyen([p('a', 'XAN_NAI'), p('t', 'TIA_DANH_GIA')], 10_000, { XAN_NAI: { tyLePct: 50, dinhBien: null }, CAN_TEM_DONG_THUNG: { tyLePct: 50, dinhBien: 2 } }, null, 7.5);
    expect(tienCua(kq, 'a')).toBeCloseTo(5_000, 6);
    expect(tienCua(kq, 't')).toBe(0);
    expect(tongChuyen(kq, 'CAN_TEM_DONG_THUNG')).toBe(0);
  });
});

describe('thuongVuotCuaPhieu với cách tính siet_chuyen', () => {
  const nv = (ho_ten: string, vi_tri: string | null, so_nhom: number | null, patch: Partial<FarmBaoCaoNhanCongNv> = {}): FarmBaoCaoNhanCongNv => ({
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
    ...patch,
  });
  const caiDat: CaiDatThuongVuot = {
    ...caiDatThuongVuotMacDinh(),
    cachTinh: 'siet_chuyen',
    heSoChuyen: { KHO_HUT_CHAN_KHONG: 0.75 },
    heSoViTri: { [khoaTen('QL NSC')]: 0 },
    chuyenThuong: {
      XAN_NAI: { tyLePct: 20, dinhBien: 2 },
      TIA_DANH_GIA: { tyLePct: 30, dinhBien: 2 },
      CAN_TEM_DONG_THUNG: { tyLePct: 50, dinhBien: 1 },
    },
    tranHsNs: null,
    chuyenTheoViTri: {
      [khoaTen('Nhóm trưởng cắt tỉa')]: 'TIA_DANH_GIA',
      [khoaTen('Đóng thùng, hút chân không')]: 'CAN_TEM_DONG_THUNG',
    },
  };
  const kpi: KpiSoCheNgay = { thuHoiThucTe: 210, thuHoiMucTieu: 200, nsThucTe: 3, nsMucTieu: 3 };
  const phieu = {
    chi_tiet: [
      { loai_chuyen: 'XAN_NAI' as LoaiChuyen, nhan_vien: [nv('Xa', 'Xắn nải', null), nv('Xb', 'Xắn nải', null)] },
      { loai_chuyen: 'TIA_DANH_GIA' as LoaiChuyen, nhan_vien: [nv('Ta', 'Cắt tỉa', 3)] },
      { loai_chuyen: 'CAN_TEM_DONG_THUNG' as LoaiChuyen, nhan_vien: [nv('Ca', 'Dán tem', null)] },
      { loai_chuyen: 'KHO_HUT_CHAN_KHONG' as LoaiChuyen, nhan_vien: [nv('Ql', 'QL NSC', null), nv('Nt', 'Nhóm trưởng cắt tỉa', 1)] },
      { loai_chuyen: 'CONG_TANG_CUONG' as LoaiChuyen, nhan_vien: [nv('Tc', 'Đóng thùng, hút chân không', null), nv('Lv', 'Việc lạ', null)] },
    ],
  };
  const kq = thuongVuotCuaPhieu(phieu, kpi, caiDat, new Set<string>());
  const nguoi = kq.chuyen.flatMap((c) => c.nhom.flatMap((g) => g.nguoi.map((n) => ({ ...n, loai: c.loai_chuyen, soNhom: g.soNhom }))));
  const cua = (ten: string) => nguoi.find((n) => n.nv.ho_ten === ten);

  it('quỹ 10.000đ chia 20/30/50% × HS_NS; người chưa chia nhóm vẫn nhận (nhóm 0)', () => {
    expect(kq.quy?.quy).toBe(10_000);
    expect(cua('Xa')?.tien).toBeCloseTo(1_000, 6);
    expect(cua('Xa')?.soNhom).toBe(0);
    expect(cua('Ta')?.tien).toBeCloseTo(1_500, 6);
    // CAN: định biên 1, thực tế 2 (Ca + tăng cường Tc) → HS 0,5 → 2.500đ chia đôi.
    expect(cua('Ca')?.tien).toBeCloseTo(1_250, 6);
    expect(cua('Ca')?.hsNs).toBeCloseTo(0.5, 10);
    expect(cua('Tc')?.tien).toBeCloseTo(1_250, 6);
    expect(cua('Tc')?.chuyenThuong).toBe('CAN_TEM_DONG_THUNG');
    expect(cua('Tc')?.loai).toBe('CONG_TANG_CUONG');
  });

  it('NT cắt tỉa ở dòng II vào chuyền tỉa (bỏ HS chuyền 0,75 cũ); QL HS 0 và vị trí chưa gán chuyền không nhận', () => {
    expect(cua('Nt')?.tien).toBeCloseTo(1_500, 6);
    expect(cua('Nt')?.chuyenThuong).toBe('TIA_DANH_GIA');
    expect(cua('Ql')?.tien ?? 0).toBe(0);
    expect(cua('Lv')?.tien ?? 0).toBe(0);
    expect(nguoi.reduce((s, n) => s + n.tien, 0)).toBeCloseTo(7_500, 6);
  });

  it('giờ chuẩn của ngày đổi → công thực tế và HS nhân sự đổi theo; không truyền = 7,5', () => {
    const cong = (cd: CaiDatThuongVuot) =>
      thuongVuotCuaPhieu(phieu, kpi, cd, new Set<string>()).sietChuyen?.find((c) => c.chuyen === 'XAN_NAI')?.congThucTe;
    expect(cong(caiDat)).toBe(2);
    expect(cong({ ...caiDat, gioCongChuan: 7.5 })).toBe(2);
    expect(cong({ ...caiDat, gioCongChuan: 10 })).toBe(1.5);
  });
});
