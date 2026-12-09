import { describe, expect, it } from 'vitest';
import {
  bangThuongNgay,
  cacNgayCoDuLieu,
  caiDatThuongVuotMacDinh,
  caiDatTuDb,
  chuanHoaHeSoNhom,
  chuoiKhoangHeSo,
  ganHeSoNhom,
  khoangHeSo,
  heSoHieuLuc,
  gioTinhThuong,
  khoaNguoi,
  kpiSoCheTuDong,
  luongQlNtThang,
  lyDoChuaTinhVuot,
  phanLoaiNhomLuong,
  quyVuotNgay,
  thuongVuotCuaPhieu,
  tongBangNgay,
  tongHopThuongThang,
  viTriKhongThuongVuot,
  type CaiDatThuongVuot,
  type KpiSoCheNgay,
} from './thuong-vuot-thung';
import { caiDatTaiNgay, TU_NGAY_TU_DAU } from './lich-cai-dat';
import type { FarmBaoCaoNhanCong, FarmBaoCaoNhanCongCt, FarmBaoCaoNhanCongNv, LoaiChuyen } from './types';

const nv = (ho_ten: string, so_nhom: number | null, patch: Partial<FarmBaoCaoNhanCongNv> = {}): FarmBaoCaoNhanCongNv => ({
  id: ho_ten,
  id_bcnc_ct: 'ct',
  id_nhan_vien: null,
  ho_ten,
  vi_tri: null,
  so_nhom,
  cham_cong: 'CA_NGAY',
  so_gio_cong: 7.5,
  so_gio_tc: 0,
  ghi_chu: null,
  thu_tu: 0,
  ...patch,
});

const caiDat = (patch: Partial<CaiDatThuongVuot> = {}): CaiDatThuongVuot => ({ ...caiDatThuongVuotMacDinh(), ...patch });
const KHONG_LOAI = new Set<string>();

describe('quỹ ngày từ KPI Báo cáo sơ chế', () => {
  const kpi = (patch: Partial<KpiSoCheNgay> = {}): KpiSoCheNgay => ({ thuHoiThucTe: 211, thuHoiMucTieu: 196, nsThucTe: 2.8, nsMucTieu: 3, ...patch });

  it('vượt 15 thùng, NS 93% ≥ 90% → quỹ 15.000đ', () => {
    expect(quyVuotNgay(kpi(), caiDat())).toMatchObject({ thungVuot: 15, datNs: true, quy: 15_000 });
  });

  it('NS sơ chế dưới ngưỡng (58,6%) → quỹ 0 dù có vượt', () => {
    expect(quyVuotNgay(kpi({ nsThucTe: 1.7583 }), caiDat())).toMatchObject({ thungVuot: 15, datNs: false, quy: 0 });
  });

  it('thu hồi thấp hơn mục tiêu → 0 (không âm); chưa có NS → không đạt', () => {
    expect(quyVuotNgay(kpi({ thuHoiThucTe: 180 }), caiDat())).toMatchObject({ thungVuot: 0, quy: 0 });
    expect(quyVuotNgay(kpi({ nsThucTe: null }), caiDat())).toMatchObject({ nsTyLe: null, datNs: false, quy: 0 });
  });

  it('chưa có báo cáo / thiếu số thu hồi / mục tiêu 0 → null', () => {
    expect(quyVuotNgay(null, caiDat())).toBeNull();
    expect(quyVuotNgay(kpi({ thuHoiThucTe: null }), caiDat())).toBeNull();
    expect(quyVuotNgay(kpi({ thuHoiMucTieu: 0 }), caiDat())).toBeNull();
  });

  it('lý do chưa tính: thiếu báo cáo / thiếu dự báo (mục tiêu trống, 0) / thiếu phẩm cấp; đủ số → null', () => {
    expect(lyDoChuaTinhVuot(null)).toBe('chuaCoBcsc');
    expect(lyDoChuaTinhVuot(kpi({ thuHoiMucTieu: null }))).toBe('chuaCoDuBao');
    expect(lyDoChuaTinhVuot(kpi({ thuHoiMucTieu: 0 }))).toBe('chuaCoDuBao');
    expect(lyDoChuaTinhVuot(kpi({ thuHoiThucTe: null }))).toBe('chuaCoThucTe');
    expect(lyDoChuaTinhVuot(kpi())).toBeNull();
  });

  it('kpiSoCheTuDong khớp theo tên hạng mục (không theo thứ tự), đọc số có dấu phẩy', () => {
    const k = kpiSoCheTuDong([
      { ten_hang_muc: ' tỷ lệ  thu hồi ', muc_tieu: '196', thuc_te: '211' },
      { ten_hang_muc: 'Năng suất sơ chế', muc_tieu: '3', thuc_te: '1,7583' },
      { ten_hang_muc: 'Tỷ lệ nải chuỗi lỗi', muc_tieu: '5', thuc_te: '0.93' },
    ]);
    expect(k).toEqual({ thuHoiThucTe: 211, thuHoiMucTieu: 196, nsThucTe: 1.7583, nsMucTieu: 3 });
    expect(kpiSoCheTuDong([])).toBeNull();
  });
});

describe('giờ tính thưởng (công + TC)', () => {
  it('nhóm có tăng ca: người không TC vẫn tính giờ công; người TC tính công + TC', () => {
    const r = gioTinhThuong([nv('A', 1, { so_gio_tc: 2 }), nv('B', 1), nv('C', 1, { cham_cong: 'NGHI', so_gio_cong: 0 })]);
    expect(r.map((p) => p.gio)).toEqual([9.5, 7.5, 0]);
  });

  it('nhóm không ai tăng ca: tính đủ giờ công', () => {
    const r = gioTinhThuong([nv('A', 1), nv('B', 1, { cham_cong: 'SANG', so_gio_cong: 3.75 })]);
    expect(r.map((p) => p.gio)).toEqual([7.5, 3.75]);
  });
});

describe('hệ số', () => {
  it('nhóm sửa trên phiếu → mặc định Cài đặt → 1', () => {
    const cd = caiDat({ heSoChuyen: { TIA_DANH_GIA: 1.2 }, heSoNhom: { TIA_DANH_GIA: { '1': 1.1 } } });
    expect(heSoHieuLuc(cd, 'TIA_DANH_GIA', 1)).toEqual({ heSoChuyen: 1.2, heSoNhom: 1.1, nhomTuPhieu: false });
    expect(heSoHieuLuc(cd, 'TIA_DANH_GIA', 1, { '1': 1.3 })).toEqual({ heSoChuyen: 1.2, heSoNhom: 1.3, nhomTuPhieu: true });
    expect(heSoHieuLuc(cd, 'XAN_NAI', 2)).toEqual({ heSoChuyen: 1, heSoNhom: 1, nhomTuPhieu: false });
  });

  it('ô hệ số nhóm: «1,25» nhận, trống / sai bỏ khoá; jsonb lạ bị lọc', () => {
    expect(ganHeSoNhom({}, 2, '1,25')).toEqual({ '2': 1.25 });
    expect(ganHeSoNhom({ '2': 1.25 }, 2, '')).toEqual({});
    expect(ganHeSoNhom({ '2': 1.25 }, 2, 'abc')).toEqual({});
    expect(chuanHoaHeSoNhom({ '1': 1.2, '0': 2, x: 1, '3': -1, '4': '0,9' })).toEqual({ '1': 1.2, '4': 0.9 });
  });

  it('caiDatTuDb: dòng so_nhom NULL = hệ số chuyền, bỏ chuyền lạ; thiếu cài đặt = 1.000đ / 90%', () => {
    const cd = caiDatTuDb(null, [
      { loai_chuyen: 'TIA_DANH_GIA', so_nhom: null, he_so: '1.200' },
      { loai_chuyen: 'TIA_DANH_GIA', so_nhom: 2, he_so: 1.1 },
      { loai_chuyen: 'NGOAI_LE', so_nhom: null, he_so: 5 },
    ]);
    expect(cd).toEqual({
      donGia: 1000,
      cachTinh: 'chia_quy',
      nguongPct: 90,
      heSoChuyen: { TIA_DANH_GIA: 1.2 },
      heSoNhom: { TIA_DANH_GIA: { '2': 1.1 } },
      heSoViTri: {},
      chuyenThuong: {},
      tranHsNs: null,
      chuyenTheoViTri: {},
      donGiaGioCong: 0,
      donGiaGioTc: 0,
      donGiaGioCongQl: 0,
      donGiaGioTcQl: 0,
      donGiaGioCongNt: 0,
      donGiaGioTcNt: 0,
    });
    expect(
      caiDatTuDb(
        {
          don_gia_vuot: 1000,
          nguong_ns_pct: 90,
          don_gia_gio_cong_ql: '50000.00',
          don_gia_gio_tc_ql: 60_000,
          don_gia_gio_cong_nt: '40000',
          don_gia_gio_tc_nt: -5,
        },
        []
      )
    ).toMatchObject({ donGiaGioCongQl: 50_000, donGiaGioTcQl: 60_000, donGiaGioCongNt: 40_000, donGiaGioTcNt: 0 });
    expect(caiDatTuDb({ don_gia_vuot: '1500.00', nguong_ns_pct: '95' }, []).donGia).toBe(1500);
    expect(caiDatTuDb({ don_gia_vuot: 1000, nguong_ns_pct: 90, don_gia_gio_cong: '30000.00', don_gia_gio_tc: 45000 }, [])).toMatchObject({
      donGiaGioCong: 30_000,
      donGiaGioTc: 45_000,
    });
    expect(caiDatTuDb({ don_gia_vuot: 1000, nguong_ns_pct: 90, don_gia_gio_cong: -1, don_gia_gio_tc: null }, [])).toMatchObject({
      donGiaGioCong: 0,
      donGiaGioTc: 0,
    });
    expect(caiDatTuDb({ don_gia_vuot: 1000, nguong_ns_pct: 90, cach_tinh: 'nhan_thang' }, []).cachTinh).toBe('nhan_thang');
    expect(caiDatTuDb({ don_gia_vuot: 1000, nguong_ns_pct: 90, cach_tinh: 'la' }, []).cachTinh).toBe('chia_quy');
  });
});

describe('thuongVuotCuaPhieu', () => {
  const KPI_DAT: KpiSoCheNgay = { thuHoiThucTe: 211, thuHoiMucTieu: 196, nsThucTe: 3, nsMucTieu: 3 }; // quỹ 15.000
  const ct = (loai: LoaiChuyen, nhan_vien: FarmBaoCaoNhanCongNv[], he_so_nhom: Record<string, number> = {}) => ({ loai_chuyen: loai, nhan_vien, he_so_nhom });

  it('chia quỹ về nhóm theo giờ × hệ số, trong nhóm theo giờ; người buổi sáng nhận nửa', () => {
    const r = thuongVuotCuaPhieu(
      {
        chi_tiet: [
          ct('TIA_DANH_GIA', [nv('A', 1), nv('B', 1, { cham_cong: 'SANG', so_gio_cong: 3.75 })]), // 11,25h × 1
          ct('XAN_NAI', [nv('C', 1)], { '1': 2 }), // 7,5h × 2 = 15
        ],
      },
      KPI_DAT,
      caiDat(),
      KHONG_LOAI
    );
    const [tia, xan] = r.chuyen;
    expect(r.quy?.quy).toBe(15_000);
    expect(tia.nhom[0].tien).toBeCloseTo((15_000 * 11.25) / 26.25);
    expect(xan.nhom[0].tien).toBeCloseTo((15_000 * 15) / 26.25);
    expect(tia.nhom[0].nguoi.map((p) => Math.round(p.tien))).toEqual([4286, 2143]);
  });

  it('nhân thẳng: thùng vượt chia đều theo giờ rồi × hệ số từng nhóm — tổng vượt quỹ, nhóm hệ số 1 không bị giảm', () => {
    const r = thuongVuotCuaPhieu(
      {
        chi_tiet: [
          ct('TIA_DANH_GIA', [nv('A', 1), nv('B', 1)], { '1': 1.2 }), // 15h, chuyền 1,2 × nhóm 1,2 = 1,44
          ct('XAN_NAI', [nv('C', 1)]), // 7,5h × 1
        ],
      },
      KPI_DAT, // 15 thùng vượt × 1.000đ
      caiDat({ cachTinh: 'nhan_thang', heSoChuyen: { TIA_DANH_GIA: 1.2 } }),
      KHONG_LOAI
    );
    const [tia, xan] = r.chuyen;
    // Mỗi người 7,5h / 22,5h × 15 thùng = 5 thùng; người tỉa × 1,44 = 7,2 thùng.
    expect(tia.nhom[0].nguoi.map((p) => p.thungVuotQuyDoi)).toEqual([7.2, 7.2].map((v) => expect.closeTo(v, 9)));
    expect(xan.nhom[0].nguoi[0].thungVuotQuyDoi).toBeCloseTo(5);
    expect(xan.nhom[0].nguoi[0].tien).toBeCloseTo(5_000);
    expect(tia.nhom[0].tien + xan.nhom[0].tien).toBeCloseTo(19_400); // > quỹ 15.000
    expect(r.quy?.quy).toBe(15_000);
  });

  it('nhóm có TC: người không TC vẫn nhận theo giờ công; nhóm trưởng không tính', () => {
    const loai = viTriKhongThuongVuot([{ ten: 'NT TỈA', khong_thuong_vuot: true }]);
    const r = thuongVuotCuaPhieu(
      {
        chi_tiet: [
          ct('TIA_DANH_GIA', [nv('A', 1, { so_gio_tc: 2 }), nv('B', 1)]),
          ct('XAN_NAI', [nv('NT', 1, { vi_tri: 'nt tỉa', so_gio_tc: 2 }), nv('C', 1)]),
        ],
      },
      KPI_DAT,
      caiDat(),
      loai
    );
    const [tia, xan] = r.chuyen;
    expect(tia.nhom[0]).toMatchObject({ gioCong: 17 });
    expect(tia.nhom[0].nguoi.map((p) => [p.nv.ho_ten, p.gioCong])).toEqual([['A', 9.5], ['B', 7.5]]);
    expect(tia.nhom[0].nguoi[1].tien).toBeCloseTo((15_000 * 7.5) / 24.5);
    expect(xan.nhom[0].nguoi.map((p) => [p.nv.ho_ten, p.gioCong])).toEqual([['C', 7.5]]);
    expect(tia.nhom[0].tien + xan.nhom[0].tien).toBeCloseTo(15_000);
  });

  it('NS không đạt → mọi người 0đ nhưng vẫn liệt kê; chưa có KPI → quỹ null', () => {
    const p = { chi_tiet: [ct('TIA_DANH_GIA', [nv('A', 1)])] };
    const khongDat = thuongVuotCuaPhieu(p, { ...KPI_DAT, nsThucTe: 1.7583 }, caiDat(), KHONG_LOAI);
    expect(khongDat.chuyen[0].nhom[0].nguoi[0].tien).toBe(0);
    expect(thuongVuotCuaPhieu(p, null, caiDat(), KHONG_LOAI).quy).toBeNull();
  });

  it('người chưa chia nhóm bị bỏ; dòng V / Ngoài lô không tính; idx là vị trí trong chi_tiet', () => {
    const r = thuongVuotCuaPhieu(
      { chi_tiet: [ct('CONG_DINH_BIEN_KHONG_SAN_XUAT', [nv('V', 1)]), ct('TIA_DANH_GIA', [nv('A', 1), nv('X', null)])] },
      KPI_DAT,
      caiDat(),
      KHONG_LOAI
    );
    expect(r.chuyen).toHaveLength(1);
    expect(r.chuyen[0].idx).toBe(1);
    expect(r.chuyen[0].nhom[0].nguoi.map((p) => p.nv.ho_ten)).toEqual(['A']);
    expect(r.chuyen[0].nhom[0].tien).toBeCloseTo(15_000);
  });
});

describe('tongHopThuongThang', () => {
  const ct = (loai: LoaiChuyen, nhan_vien: FarmBaoCaoNhanCongNv[]): FarmBaoCaoNhanCongCt => ({
    id: loai,
    id_bao_cao: 'p',
    loai_chuyen: loai,
    sl_cong_ngay: 0,
    sl_cong_nua: 0,
    sl_tang_ca: 0,
    so_gio_tc: 0,
    ghi_chu: null,
    thu_tu: 1,
    nhan_vien,
    he_so_nhom: {},
  });
  const phieu = (ngay: string, chi_tiet: FarmBaoCaoNhanCongCt[]): Pick<FarmBaoCaoNhanCong, 'ngay' | 'chi_tiet'> => ({ ngay, chi_tiet });
  const kpi = (vuot: number, nsThucTe = 3): KpiSoCheNgay => ({ thuHoiThucTe: 100 + vuot, thuHoiMucTieu: 100, nsThucTe, nsMucTieu: 3 });

  it('gộp một người qua nhiều ngày / chuyền theo id danh mục, nhân Ki rồi làm tròn', () => {
    const a = (p: Partial<FarmBaoCaoNhanCongNv> = {}) => nv('Lan', 1, { id_nhan_vien: '7', ...p });
    const ds = tongHopThuongThang(
      [
        phieu('2026-11-02', [ct('TIA_DANH_GIA', [a()])]), // vượt 10 → 10.000
        phieu('2026-11-01', [ct('XAN_NAI', [a({ ho_ten: 'lan ' })])]), // vượt 5 → 5.000
        phieu('2026-11-03', [ct('TIA_DANH_GIA', [a()])]), // NS không đạt → 0
      ],
      new Map([
        ['2026-11-02', kpi(10)],
        ['2026-11-01', kpi(5)],
        ['2026-11-03', kpi(20, 2)],
      ]),
      caiDat(),
      KHONG_LOAI,
      { 'nv:7': 0.95 }
    );
    expect(ds).toHaveLength(1);
    expect(ds[0]).toMatchObject({ khoa: 'nv:7', ho_ten: 'Lan', soNgay: 3, gioCong: 22.5, ki: 0.95, tien: 14_250, chuyen: ['XAN_NAI', 'TIA_DANH_GIA'] });
    expect(ds[0].tienTruocKi).toBeCloseTo(15_000);
    expect(ds[0].ngay.map((d) => d.ngay)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03']);
  });

  it('ngày chưa có Báo cáo sơ chế vẫn liệt kê người với 0đ; chưa gắn danh mục thì gộp theo tên', () => {
    const ds = tongHopThuongThang([phieu('2026-11-01', [ct('TIA_DANH_GIA', [nv('Hoa  Thị', 2)])])], new Map(), caiDat(), KHONG_LOAI);
    expect(ds).toMatchObject([{ khoa: 'ten:hoa thị', ho_ten: 'Hoa Thị', tien: 0, ki: 1 }]);
    expect(khoaNguoi({ id_nhan_vien: null, ho_ten: ' Hoa  Thị ' })).toBe('ten:hoa thị');
  });

  it('mang hệ số chuyền / nhóm từng ngày; cột tháng hiện một số hoặc khoảng, bỏ ngày giờ 0', () => {
    const a = (p: Partial<FarmBaoCaoNhanCongNv> = {}) => nv('Lan', 1, { id_nhan_vien: '7', ...p });
    const ds = tongHopThuongThang(
      [
        phieu('2026-11-01', [ct('TIA_DANH_GIA', [a()])]),
        phieu('2026-11-02', [{ ...ct('TIA_DANH_GIA', [a()]), he_so_nhom: { '1': 1.2 } }]),
        phieu('2026-11-03', [{ ...ct('TIA_DANH_GIA', [a({ so_gio_cong: 0 })]), he_so_nhom: { '1': 2 } }]), // giờ 0 → bỏ
      ],
      new Map(),
      caiDat({ heSoChuyen: { TIA_DANH_GIA: 1.1 } }),
      KHONG_LOAI
    );
    expect(ds[0].ngay[1]).toMatchObject({ heSoChuyen: 1.1, heSoNhom: 1.2 });
    const fmt = (v: number) => String(v);
    expect(chuoiKhoangHeSo(ds[0].ngay, 'heSoChuyen', fmt)).toBe('1.1');
    expect(chuoiKhoangHeSo(ds[0].ngay, 'heSoNhom', fmt)).toBe('1–1.2');
    expect(khoangHeSo([{ ngay: '2026-11-01', loai_chuyen: 'TIA_DANH_GIA', soNhom: 1, gioCong: 7.5, thungVuotQuyDoi: 0, tien: 0 }], 'heSoNhom')).toBeNull();
    expect(chuoiKhoangHeSo([], 'heSoNhom', fmt)).toBe('—');
  });

  it('lương = giờ công × đơn giá, tiền TC = giờ TC × đơn giá TC; tổng = lương + TC + thưởng sau Ki', () => {
    const a = (p: Partial<FarmBaoCaoNhanCongNv> = {}) => nv('Lan', 1, { id_nhan_vien: '7', ...p });
    const ds = tongHopThuongThang(
      [phieu('2026-12-01', [ct('TIA_DANH_GIA', [a({ so_gio_tc: 2 })])]), phieu('2026-12-02', [ct('TIA_DANH_GIA', [a({ cham_cong: 'SANG', so_gio_cong: 3.75 })])])],
      new Map([['2026-12-01', kpi(10)]]),
      caiDat({ donGiaGioCong: 25_000, donGiaGioTc: 37_500.5 }),
      KHONG_LOAI,
      { 'nv:7': 0.5 }
    );
    expect(ds[0].ngay.map((n) => [n.gioLam, n.gioTc, n.luong, n.tienTc])).toEqual([
      [7.5, 2, 187_500, 75_001],
      [3.75, 0, 93_750, 0],
    ]);
    expect(ds[0]).toMatchObject({ luong: 281_250, tienTc: 75_001, tien: 5_000, tongThuNhap: 361_251 });
  });

  it('cài đặt theo mốc «áp dụng từ ngày»: ngày trước mốc tính đơn giá cũ, từ mốc tính đơn giá mới', () => {
    const lich = [
      { tuNgay: TU_NGAY_TU_DAU, caiDat: caiDat() },
      { tuNgay: '2026-11-15', caiDat: caiDat({ donGia: 2_000, donGiaGioCong: 10_000 }) },
    ];
    const a = nv('Lan', 1, { id_nhan_vien: '7' });
    const ds = tongHopThuongThang(
      [phieu('2026-11-20', [ct('TIA_DANH_GIA', [a])]), phieu('2026-11-10', [ct('TIA_DANH_GIA', [a])])],
      new Map([
        ['2026-11-10', kpi(10)],
        ['2026-11-20', kpi(10)],
      ]),
      (ngay) => caiDatTaiNgay(lich, ngay),
      KHONG_LOAI
    );
    expect(ds[0].ngay.map((n) => [n.ngay, n.tien, n.luong])).toEqual([
      ['2026-11-10', 10_000, 0],
      ['2026-11-20', 20_000, 75_000],
    ]);
    expect(ds[0]).toMatchObject({ tien: 30_000, luong: 75_000, tongThuNhap: 105_000 });
  });
});

describe('nhóm lương QL / NT', () => {
  const MUC = caiDat({
    donGiaGioCong: 25_000,
    donGiaGioTc: 30_000,
    donGiaGioCongQl: 50_000,
    donGiaGioTcQl: 60_000,
    donGiaGioCongNt: 40_000,
    donGiaGioTcNt: 45_000,
  });
  const ct = (loai: string, nhan_vien: FarmBaoCaoNhanCongNv[]) => ({ loai_chuyen: loai as LoaiChuyen, nhan_vien, he_so_nhom: {} });
  const phieu = (ngay: string, chi_tiet: ReturnType<typeof ct>[]) => ({ ngay, chi_tiet }) as Parameters<typeof luongQlNtThang>[0][number];
  const DM = [
    { ten: 'Quản lý ca', nhom_luong: 'quan_ly' },
    { ten: 'Nhóm trưởng', nhom_luong: null },
    { ten: 'NT tỉa', nhom_luong: 'nhom_truong' },
  ];

  it('phanLoaiNhomLuong: trong danh mục theo nhom_luong (null = công nhân, không đoán); ngoài danh mục đoán theo tên', () => {
    const loai = phanLoaiNhomLuong(DM);
    expect(loai('quản lý ca')).toBe('quan_ly');
    expect(loai('NT Tỉa')).toBe('nhom_truong');
    expect(loai('Nhóm trưởng')).toBeNull(); // có trong danh mục, nhom_luong null → không đoán theo tên
    expect(loai('Nhóm trưởng chuyền 2')).toBe('nhom_truong');
    expect(loai('Quản lý ca đêm')).toBe('quan_ly');
    expect(loai('QL')).toBe('quan_ly');
    expect(loai('ql kho')).toBe('quan_ly');
    expect(loai('Qlkho')).toBeNull();
    expect(loai('Công nhân')).toBeNull();
    expect(loai(null)).toBeNull();
  });

  it('luongQlNtThang: QL 7,5h công + 1h TC → lương 375.000, TC 60.000, tổng 435.000', () => {
    const [r] = luongQlNtThang(
      [phieu('2026-12-01', [ct('TIA_DANH_GIA', [nv('Minh', null, { vi_tri: 'QL kho', so_gio_tc: 1 })])])],
      MUC,
      phanLoaiNhomLuong([]),
      new Set()
    );
    expect(r).toMatchObject({ nhomLuong: 'quan_ly', soNgay: 1, gioLam: 7.5, gioTc: 1, luong: 375_000, tienTc: 60_000, tong: 435_000 });
  });

  it('luongQlNtThang: bỏ người đã có dòng thưởng, dòng ngoài 5 chuyền sản xuất và công nhân; QL xếp trước NT', () => {
    const r = luongQlNtThang(
      [
        phieu('2026-12-01', [
          ct('XAN_NAI', [nv('An', null, { vi_tri: 'Nhóm trưởng chuyền 1' }), nv('Zed', null, { vi_tri: 'Quản lý ca' }), nv('Cúc', 1)]),
          ct('NGOAI_LE', [nv('Bình', null, { vi_tri: 'Quản lý ca' })]),
          ct('XAN_NAI', [nv('Dũng', null, { vi_tri: 'Quản lý ca' })]),
        ]),
      ],
      MUC,
      phanLoaiNhomLuong([]),
      new Set(['ten:dũng'])
    );
    expect(r.map((d) => [d.ho_ten, d.nhomLuong, d.luong])).toEqual([
      ['Zed', 'quan_ly', 375_000],
      ['An', 'nhom_truong', 300_000],
    ]);
  });

  it('tongHopThuongThang có nhomLuong: nhóm trưởng trong pool thưởng lấy mức NT, công nhân mức thường', () => {
    const nt = nv('Tâm', 1, { id_nhan_vien: '1', vi_tri: 'Nhóm trưởng chuyền 1', so_gio_tc: 2 });
    const cn = nv('Hà', 1, { id_nhan_vien: '2' });
    const ds = tongHopThuongThang(
      [
        {
          ngay: '2026-12-01',
          chi_tiet: [{ id: 'x', id_bao_cao: 'p', loai_chuyen: 'XAN_NAI', sl_cong_ngay: 0, sl_cong_nua: 0, sl_tang_ca: 0, so_gio_tc: 0, ghi_chu: null, thu_tu: 1, nhan_vien: [nt, cn], he_so_nhom: {} }],
        },
      ],
      new Map(),
      MUC,
      KHONG_LOAI,
      {},
      phanLoaiNhomLuong([])
    );
    expect(ds.find((d) => d.khoa === 'nv:1')).toMatchObject({ luong: 300_000, tienTc: 90_000 });
    expect(ds.find((d) => d.khoa === 'nv:2')).toMatchObject({ luong: 187_500, tienTc: 0 });
  });
});

describe('bangThuongNgay', () => {
  const ngay = (n: string, patch: object = {}) => ({ ngay: n, loai_chuyen: 'TIA_DANH_GIA' as LoaiChuyen, soNhom: 1, gioCong: 7.5, thungVuotQuyDoi: 1.2, tien: 1200.4, gioLam: 7.5, gioTc: 0, luong: 187_500, tienTc: 0, ...patch });
  const dong = (khoa: string, ngays: ReturnType<typeof ngay>[]) =>
    ({ khoa, ho_ten: khoa, id_nhan_vien: null, vi_tri: 'Tỉa', chuyen: ['TIA_DANH_GIA'], soNgay: 1, gioCong: 0, thungVuotQuyDoi: 0, tienTruocKi: 0, ki: 1, tien: 0, luong: 0, tienTc: 0, tongThuNhap: 0, ngay: ngays }) as Parameters<typeof bangThuongNgay>[0][number];

  it('chỉ người làm ngày đó; gộp 2 chuyền cùng ngày; thưởng trước Ki làm tròn; tổng = lương + TC + thưởng', () => {
    const ds = [
      dong('A', [ngay('2026-12-01'), ngay('2026-12-02')]),
      dong('B', [ngay('2026-12-02', { soNhom: 2, gioTc: 2, tienTc: 75_000 }), ngay('2026-12-02', { loai_chuyen: 'XAN_NAI', gioLam: 2, gioCong: 2, luong: 50_000, tien: 300 })]),
      dong('C', [ngay('2026-12-02', { gioLam: 0, gioCong: 0, luong: 0, tien: 0 })]), // nghỉ → bỏ
    ];
    const r = bangThuongNgay(ds, '2026-12-02');
    expect(r.map((d) => d.khoa)).toEqual(['A', 'B']);
    expect(r[1]).toMatchObject({ gioLam: 9.5, gioTc: 2, luong: 237_500, tienTc: 75_000, thuong: 1500, tong: 314_000 });
    expect(r[1].viec).toEqual([{ loai_chuyen: 'TIA_DANH_GIA', soNhom: 2 }, { loai_chuyen: 'XAN_NAI', soNhom: 1 }]);
    // Thưởng thô 1200,4 + 1500,4 = 2700,8 → làm tròn giữ tổng ra 2701.
    expect(tongBangNgay(r)).toMatchObject({ luong: 425_000, thuong: 2701, tong: 502_701 });
    expect(cacNgayCoDuLieu(ds)).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('ảnh chụp cũ không có giờ gốc / lương: giờ công lấy giờ tính thưởng, lương 0', () => {
    const cu = { ngay: '2026-11-03', loai_chuyen: 'TIA_DANH_GIA' as LoaiChuyen, soNhom: 1, gioCong: 7.5, thungVuotQuyDoi: 0, tien: 0 };
    const [r] = bangThuongNgay([{ ...dong('A', []), ngay: [cu] }], '2026-11-03');
    expect(r).toMatchObject({ gioLam: 7.5, gioTc: 0, luong: 0, tienTc: 0, tong: 0 });
  });
});
