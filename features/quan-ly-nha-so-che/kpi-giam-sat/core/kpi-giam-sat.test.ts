import { describe, expect, it } from 'vitest';
import {
  KPI_GS_CAU_HINH_MAC_DINH as MD,
  chuanHoaCauHinh,
  mapSoLieuFarm,
  tinhKpiGiamSat,
  tongTyTrong,
  type SoLieuFarm,
} from './kpi-giam-sat';

const loi = (o: Partial<Record<4 | 5 | 6 | 7 | 8, number>> = {}) => ({ 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, ...o });

function farm(o: Partial<SoLieuFarm> & { idChiNhanh: string }): SoLieuFarm {
  return {
    soNgayBaoCao: 30,
    thungThucTe: 0,
    thungDuKien: 0,
    soNgayThuHoi: 30,
    kgXuatKhau: 0,
    buongSoChe: 0,
    contXuat: 0,
    contPhanAnh: 0,
    gsclKhongDat: 0,
    loiSoLan: loi(),
    loiTongTru: loi(),
    pctThungHuKho: null,
    pctVuotVatTu: null,
    ...o,
  };
}

/** Bộ số mẫu của file Excel (sheet Du_Lieu_He_Thong). */
const NSC1 = farm({
  idChiNhanh: '1',
  thungThucTe: 138000,
  thungDuKien: 150000,
  kgXuatKhau: 138000,
  buongSoChe: 8360,
  contXuat: 8,
  contPhanAnh: 0,
  loiTongTru: loi({ 5: 0.05, 6: 0.05 }),
  pctThungHuKho: 0.005,
  pctVuotVatTu: 0.02,
});
const NSC2 = farm({
  idChiNhanh: '2',
  thungThucTe: 117000,
  thungDuKien: 130000,
  kgXuatKhau: 117000,
  buongSoChe: 7400,
  contXuat: 7,
  contPhanAnh: 1,
  loiTongTru: loi({ 4: 0.05, 5: 0.05, 6: 0.1, 8: 0.05 }),
  pctThungHuKho: 0.01,
  pctVuotVatTu: 0.04,
});

describe('tinhKpiGiamSat', () => {
  it('khớp bảng KPI mẫu Excel: 94,43% → loại B', () => {
    const kq = tinhKpiGiamSat([NSC1, NSC2], MD);
    const diem = Object.fromEntries(kq.dong.map((d) => [d.ma, d.diem]));
    expect(diem.thu_hoi_thung).toBeCloseTo(0.10119, 4);
    expect(diem.nang_suat_buong).toBeCloseTo(0.15169, 4);
    expect(diem.cont_dat_chuan).toBeCloseTo(0.17143, 4);
    expect(diem.kho_thanh_pham).toBeCloseTo(0.141, 6);
    expect(diem.hau_kiem_qc).toBeCloseTo(0.095, 6);
    expect(diem.ve_sinh_5s).toBeCloseTo(0.045, 6);
    expect(diem.vat_tu).toBeCloseTo(0.144, 6);
    expect(diem.so_lieu_dieu_phoi).toBeCloseTo(0.095, 6);
    expect(kq.diemNhom.I).toBeCloseTo(0.25288, 4);
    expect(kq.diemNhom.II).toBeCloseTo(0.45243, 4);
    expect(kq.diemNhom.III).toBeCloseTo(0.239, 6);
    expect(kq.tongDiem).toBeCloseTo(0.94431, 4);
    expect(kq.xepLoai).toBe('B');
    expect(kq.pctThuong).toBe(1);
  });

  it('KPI 2: 2 xưởng lệch > 1 kg/buồng → trần 100% rồi trừ 5%', () => {
    const a = { ...NSC1, kgXuatKhau: 18 * 1000, buongSoChe: 1000 };
    const b = { ...NSC2, kgXuatKhau: 16.5 * 1000, buongSoChe: 1000 };
    const d = tinhKpiGiamSat([a, b], MD).dong.find((x) => x.ma === 'nang_suat_buong')!;
    expect(d.biTruLech).toBe(true);
    expect(d.hoanThanh).toBeCloseTo(0.95, 9);
  });

  it('3 farm: KPI 2 lệch tính max − min, KPI 3–8 lấy MIN cả 3', () => {
    const a = { ...NSC1, idChiNhanh: 'a', kgXuatKhau: 16.2 * 1000, buongSoChe: 1000 };
    const b = { ...NSC2, idChiNhanh: 'b', kgXuatKhau: 16.0 * 1000, buongSoChe: 1000 };
    const c = { ...NSC1, idChiNhanh: 'c', kgXuatKhau: 17.5 * 1000, buongSoChe: 1000, loiTongTru: loi({ 8: 0.2 }) };
    const kq = tinhKpiGiamSat([a, b, c], MD);
    const ns = kq.dong.find((x) => x.ma === 'nang_suat_buong')!;
    expect(ns.thucTe).toHaveLength(3);
    expect(ns.biTruLech).toBe(true); // 17,5 − 16,0 = 1,5 > 1 dù a–b chỉ lệch 0,2
    expect(kq.dong.find((x) => x.ma === 'so_lieu_dieu_phoi')!.chung).toBeCloseTo(0.8, 9);
    expect(kq.idChiNhanhs).toEqual(['a', 'b', 'c']);
  });

  it('KPI 1: trần 120%', () => {
    const a = { ...NSC1, thungThucTe: 300, thungDuKien: 100 };
    const d = tinhKpiGiamSat([a], MD).dong.find((x) => x.ma === 'thu_hoi_thung')!;
    expect(d.hoanThanh).toBe(1.2);
  });

  it('thiếu số liệu KPI 1/2 → 0 điểm; không xuất cont → KPI 3 = 100%; điểm trừ không âm', () => {
    const f = farm({ idChiNhanh: '9', loiTongTru: loi({ 8: 1.5 }) });
    const kq = tinhKpiGiamSat([f], MD);
    const by = Object.fromEntries(kq.dong.map((d) => [d.ma, d]));
    expect(by.thu_hoi_thung.chung).toBeNull();
    expect(by.thu_hoi_thung.diem).toBe(0);
    expect(by.nang_suat_buong.diem).toBe(0);
    expect(by.cont_dat_chuan.chung).toBe(1);
    expect(by.so_lieu_dieu_phoi.chung).toBe(0);
  });

  it('KPI 5 cộng phiếu GSCL không đạt × mức trừ với nhật ký', () => {
    const f = farm({ idChiNhanh: '1', gsclKhongDat: 2, loiTongTru: loi({ 5: 0.05 }) });
    const d = tinhKpiGiamSat([f], MD).dong.find((x) => x.ma === 'hau_kiem_qc')!;
    expect(d.chung).toBeCloseTo(0.85, 9);
  });

  it('xếp loại theo ngưỡng', () => {
    const tot = farm({ idChiNhanh: '1', thungThucTe: 120, thungDuKien: 100, kgXuatKhau: 1700, buongSoChe: 100 });
    expect(tinhKpiGiamSat([tot], MD).xepLoai).toBe('A');
    const kem = farm({ idChiNhanh: '1', thungThucTe: 0, thungDuKien: 100, kgXuatKhau: 0, buongSoChe: 100, contXuat: 1, contPhanAnh: 1 });
    const kq = tinhKpiGiamSat([kem], MD);
    expect(kq.xepLoai).toBe('D');
    expect(kq.pctThuong).toBe(0);
  });
});

describe('chuanHoaCauHinh', () => {
  it('rỗng → mặc định, tổng tỷ trọng 100%', () => {
    expect(chuanHoaCauHinh(null)).toEqual(MD);
    expect(tongTyTrong(MD)).toBeCloseTo(1, 9);
  });
  it('giữ khoá hợp lệ, bỏ giá trị sai', () => {
    const ch = chuanHoaCauHinh({
      tieuChi: { thu_hoi_thung: { tyTrong: '0.2', chiTieu: 0 }, vat_tu: { tyTrong: -1 } },
      nguongXepLoai: { C: 0.7 },
    });
    expect(ch.tieuChi.thu_hoi_thung).toEqual({ tyTrong: 0.2, chiTieu: 0.9 });
    expect(ch.tieuChi.vat_tu.tyTrong).toBe(0.15);
    expect(ch.nguongXepLoai).toEqual({ A: 1, B: 0.9, C: 0.7 });
  });
});

describe('mapSoLieuFarm', () => {
  it('đọc numeric dạng chuỗi và jsonb theo nhóm', () => {
    const s = mapSoLieuFarm({
      id_chi_nhanh: 5,
      thung_thuc_te: '120.5',
      loi_so_lan: { '4': 2 },
      loi_tong_tru: { '4': '0.1' },
      pct_thung_hu_kho: null,
      pct_vuot_vat_tu: '0.03',
    });
    expect(s.idChiNhanh).toBe('5');
    expect(s.thungThucTe).toBe(120.5);
    expect(s.loiSoLan[4]).toBe(2);
    expect(s.loiTongTru).toEqual({ 4: 0.1, 5: 0, 6: 0, 7: 0, 8: 0 });
    expect(s.pctThungHuKho).toBeNull();
    expect(s.pctVuotVatTu).toBe(0.03);
  });
});
