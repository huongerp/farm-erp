import { describe, expect, it } from 'vitest';
import {
  KPI_AUDIT_CAU_HINH_MAC_DINH as MD,
  NHAP_THANG_TRONG,
  chuanHoaCauHinh,
  diemKpi,
  mapLuotAudit,
  tinhKpiAudit,
  tongHopNhatKy,
  tongTyTrong,
  type LuotAudit,
  type NhapThangAudit,
} from './kpi-audit';

let seq = 0;
function luot(o: Partial<LuotAudit> = {}): LuotAudit {
  seq += 1;
  return {
    id: String(seq),
    ngay: '2026-12-03',
    idNhanVien: '7',
    idChiNhanh: '10',
    hinhThuc: 'dinh_ky',
    diemAudit: 90,
    diemTaiKiem: 90,
    idNguoiTaiKiem: null,
    boSotLoiNghiemTrong: false,
    du20Muc: true,
    guiBcDungHan: true,
    soLoi: 0,
    soLoiCoBangChung: 0,
    soLoiDongDungHan: 0,
    soLoiLapLai: 0,
    ghiChu: '',
    ...o,
  };
}
const nhap = (o: Partial<NhapThangAudit> = {}): NhapThangAudit => ({
  ...NHAP_THANG_TRONG,
  soLuotKeHoach: 4,
  soDeXuatCaiTien: 1,
  ...o,
});

/** 4 lượt mẫu của sheet «Nhật Ký Audit Tháng». */
const MAU_EXCEL = [
  luot({ diemAudit: 92, diemTaiKiem: 91, soLoi: 3, soLoiCoBangChung: 3, soLoiDongDungHan: 3 }),
  luot({ diemAudit: 88, diemTaiKiem: 88, soLoi: 4, soLoiCoBangChung: 4, soLoiDongDungHan: 4 }),
  luot({ hinhThuc: 'dot_xuat', diemAudit: 84, diemTaiKiem: 86, soLoi: 5, soLoiCoBangChung: 5, soLoiDongDungHan: 4 }),
  luot({ diemAudit: 95, diemTaiKiem: 94, soLoi: 2, soLoiCoBangChung: 2, soLoiDongDungHan: 2 }),
];

describe('diemKpi — công thức cột «Điểm quy đổi» Excel', () => {
  it('số mẫu bảng KPI Excel → tổng 98,53%', () => {
    const tong =
      diemKpi('lich_audit', 1, MD) +
      diemKpi('du_20_muc', 1, MD) +
      diemKpi('chinh_xac_tai_kiem', 0.95, MD) +
      diemKpi('bang_chung', 1, MD) +
      diemKpi('capa', 0.92, MD) +
      diemKpi('loi_lap', 1, MD) +
      diemKpi('bao_cao_su_co', 0, MD) +
      diemKpi('de_xuat', 1, MD);
    expect(tong).toBeCloseTo(0.9852631579, 8);
  });

  it('tỷ lệ vượt chỉ tiêu bị chặn ở tỷ trọng', () => {
    expect(diemKpi('capa', 1, MD)).toBeCloseTo(0.15);
    expect(diemKpi('de_xuat', 3, MD)).toBeCloseTo(0.05);
  });

  it('lỗi lặp: ≤ chỉ tiêu đủ điểm, mỗi lỗi vượt trừ 25%, không âm', () => {
    expect(diemKpi('loi_lap', 0, MD)).toBeCloseTo(0.1);
    expect(diemKpi('loi_lap', 2, MD)).toBeCloseTo(0.075);
    expect(diemKpi('loi_lap', 5, MD)).toBe(0);
    expect(diemKpi('loi_lap', 9, MD)).toBe(0);
  });

  it('vi phạm quy trình: 0 lần đủ điểm, ≥ 1 lần mất hết', () => {
    expect(diemKpi('bao_cao_su_co', 0, MD)).toBeCloseTo(0.1);
    expect(diemKpi('bao_cao_su_co', 1, MD)).toBe(0);
  });

  it('chưa có số → 0 điểm', () => {
    expect(diemKpi('lich_audit', null, MD)).toBe(0);
  });
});

describe('tongHopNhatKy — dòng tổng sheet nhật ký', () => {
  it('khớp số mẫu Excel: TB 89,75 · lệch TB 1 · 14 lỗi · 13 đúng hạn', () => {
    const th = tongHopNhatKy(MAU_EXCEL, 3);
    expect(th.tbDiemAudit).toBeCloseTo(89.75);
    expect(th.tbDiemTaiKiem).toBeCloseTo(89.75);
    expect(th.tbDoLech).toBeCloseTo(1);
    expect(th.tongLoi).toBe(14);
    expect(th.tongLoiDongDungHan).toBe(13);
  });

  it('chỉ tính lượt đã tái kiểm vào KPI 3; bỏ sót lỗi nghiêm trọng là lượt không đạt', () => {
    const th = tongHopNhatKy(
      [
        luot({ diemAudit: 90, diemTaiKiem: null }),
        luot({ diemAudit: 90, diemTaiKiem: 86 }),
        luot({ diemAudit: 90, diemTaiKiem: 87 }),
        luot({ diemAudit: 90, diemTaiKiem: 90, boSotLoiNghiemTrong: true }),
      ],
      3
    );
    expect(th.soLuotTaiKiem).toBe(3);
    expect(th.soLuotTaiKiemDat).toBe(1);
    expect(th.coBoSotNghiemTrong).toBe(true);
  });
});

describe('tinhKpiAudit', () => {
  it('nhật ký mẫu Excel + kế hoạch 4 lượt → CAPA 92,86%, hạng A', () => {
    const kq = tinhKpiAudit(MAU_EXCEL, nhap(), MD);
    const capa = kq.dong.find((d) => d.ma === 'capa')!;
    expect(capa.thucDat).toBeCloseTo(13 / 14);
    expect(capa.diem).toBeCloseTo((0.15 * (13 / 14)) / 0.95);
    expect(kq.tongDiem).toBeCloseTo(0.85 + (0.15 * (13 / 14)) / 0.95);
    expect(kq.xepLoai).toBe('A');
    expect(kq.pctThuong).toBe(1.2);
    expect(kq.lyDoTutHang).toEqual([]);
    expect(kq.thieuDeChot).toEqual([]);
  });

  it('KPI 2: lượt thiếu 20 mục hoặc gửi báo cáo trễ đều không đạt', () => {
    const kq = tinhKpiAudit(
      [luot(), luot({ du20Muc: false }), luot({ guiBcDungHan: false }), luot()],
      nhap(),
      MD
    );
    expect(kq.dong.find((d) => d.ma === 'du_20_muc')!.thucDat).toBeCloseTo(0.5);
  });

  it('chưa nhập kế hoạch → KPI 1 = 0 điểm, chưa chốt được', () => {
    const kq = tinhKpiAudit(MAU_EXCEL, nhap({ soLuotKeHoach: null }), MD);
    const d = kq.dong.find((x) => x.ma === 'lich_audit')!;
    expect(d.thucDat).toBeNull();
    expect(d.diem).toBe(0);
    expect(d.ghiChu).toBe('chua_ke_hoach');
    expect(kq.thieuDeChot).toEqual(['chua_ke_hoach']);
  });

  it('mẫu số 0 (không lỗi, chưa tái kiểm) → coi đạt, có ghi chú', () => {
    const kq = tinhKpiAudit([luot({ diemTaiKiem: null })], nhap({ soLuotKeHoach: 1 }), MD);
    const ma = (m: string) => kq.dong.find((d) => d.ma === m)!;
    expect(ma('chinh_xac_tai_kiem').thucDat).toBe(1);
    expect(ma('chinh_xac_tai_kiem').ghiChu).toBe('chua_tai_kiem');
    expect(ma('capa').ghiChu).toBe('khong_co_loi');
    expect(kq.tongDiem).toBeCloseTo(1);
  });

  it('điểm đủ A nhưng chưa hoàn thành lịch → tụt xuống C (B cũng cần hoàn thành lịch)', () => {
    // 4/5 lượt = 80% → KPI 1 = 0,12; tổng 0,97 → A theo điểm.
    const kq = tinhKpiAudit(MAU_EXCEL, nhap({ soLuotKeHoach: 5 }), MD);
    expect(kq.xepLoaiTheoDiem).toBe('A');
    expect(kq.xepLoai).toBe('C');
    expect(kq.lyDoTutHang).toEqual(['chua_hoan_thanh_lich']);
  });

  it('A theo điểm nhưng bỏ sót lỗi nghiêm trọng → B', () => {
    const ds = [...MAU_EXCEL.slice(0, 3), luot({ diemAudit: 95, diemTaiKiem: 94, boSotLoiNghiemTrong: true })];
    const kq = tinhKpiAudit(ds, nhap({ soLuotKeHoach: 4 }), {
      ...MD,
      nguongXepLoai: { A: 0.9, B: 0.85, C: 0.7 },
    });
    expect(kq.xepLoaiTheoDiem).toBe('A');
    expect(kq.xepLoai).toBe('B');
    expect(kq.lyDoTutHang).toEqual(['bo_sot_loi_nghiem_trong']);
  });

  it('B theo điểm nhưng CAPA < 90% → C', () => {
    const ds = [luot({ soLoi: 10, soLoiCoBangChung: 10, soLoiDongDungHan: 8 })];
    const kq = tinhKpiAudit(ds, nhap({ soLuotKeHoach: 1, soDeXuatCaiTien: 0 }), MD);
    // 0,15+0,1+0,2+0,15+0,15·0,8/0,95+0,1+0,1+0 ≈ 0,926 → B
    expect(kq.xepLoaiTheoDiem).toBe('B');
    expect(kq.xepLoai).toBe('C');
    expect(kq.lyDoTutHang).toEqual(['capa_duoi_nguong']);
    expect(kq.pctThuong).toBe(0.7);
  });

  it('vi phạm nghiêm trọng → ép D, 0% thưởng', () => {
    const kq = tinhKpiAudit(MAU_EXCEL, nhap({ viPhamNghiemTrong: true }), MD);
    expect(kq.xepLoai).toBe('D');
    expect(kq.lyDoTutHang).toEqual(['vi_pham_nghiem_trong']);
    expect(kq.pctThuong).toBe(0);
  });

  it('ngưỡng xếp loại theo Excel: 95 / 85 / 70', () => {
    const base = nhap({ soLuotKeHoach: 1 });
    const mot = [luot()];
    const voiDeXuat = (n: number) => tinhKpiAudit(mot, { ...base, soDeXuatCaiTien: n }, MD).xepLoaiTheoDiem;
    expect(voiDeXuat(1)).toBe('A');
    expect(voiDeXuat(0)).toBe('A'); // 95% đúng ngưỡng
    const viPham = tinhKpiAudit(mot, { ...base, soDeXuatCaiTien: 0, soViPhamQuyTrinh: 1 }, MD);
    expect(viPham.tongDiem).toBeCloseTo(0.85);
    expect(viPham.xepLoaiTheoDiem).toBe('B');
  });
});

describe('chuanHoaCauHinh / map', () => {
  it('jsonb rỗng hoặc sai → mặc định; tổng tỷ trọng 100%', () => {
    expect(chuanHoaCauHinh(null)).toEqual(MD);
    expect(chuanHoaCauHinh({ kpi: 'x', nguongLechDiem: -1 })).toEqual(MD);
    expect(tongTyTrong(MD)).toBeCloseTo(1);
  });

  it('chỉ tiêu 0 chỉ hợp lệ với KPI lỗi lặp / vi phạm', () => {
    const ch = chuanHoaCauHinh({ kpi: { capa: { chiTieu: 0 }, loi_lap: { chiTieu: 0 } } });
    expect(ch.kpi.capa.chiTieu).toBe(0.95);
    expect(ch.kpi.loi_lap.chiTieu).toBe(0);
  });

  it('mapLuotAudit: numeric chuỗi → số, tái kiểm trống → null', () => {
    const l = mapLuotAudit({ id: 5, diem_audit: '92.50', diem_tai_kiem: null, so_loi: '3', hinh_thuc: 'dot_xuat' });
    expect(l.id).toBe('5');
    expect(l.diemAudit).toBe(92.5);
    expect(l.diemTaiKiem).toBeNull();
    expect(l.soLoi).toBe(3);
    expect(l.hinhThuc).toBe('dot_xuat');
  });
});
