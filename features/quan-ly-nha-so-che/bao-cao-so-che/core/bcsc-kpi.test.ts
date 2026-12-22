import { describe, it, expect } from 'vitest';
import {
  buildBaoCaoSoCheKpiThuongPresetSources,
  computeTyLeXuatKhauPct,
  enrichBaoCaoSoCheKpiThuongRows,
  extractLaborSnapshotFromBcnc,
  resolveBcscPresetKpiDerivedFields,
} from './bcsc-kpi';
import { BCSC_MUC_THUONG_GOC } from './kpi-thuong-cong-thuc';
import type { FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';
import type { FarmDuBaoSlDongThung } from '../../du-bao-sl-dong-thung/core/types';
import type { FarmBaoCaoKpiThuongRow } from '../../shared/kpi-thuong/types';
import * as dbdtKpi from '../../du-bao-sl-dong-thung/core/kpi';
import { sumPhamCapDisplayTotals } from './pham-cap-derived';
import { vi } from 'vitest';

function minimalBcnc(overrides: Partial<FarmBaoCaoNhanCong> = {}): FarmBaoCaoNhanCong {
  return {
    id: 'bcnc-1',
    ngay: '2025-05-01',
    id_chi_nhanh: 'cn-1',
    ten_chi_nhanh: 'Farm A',
    ghi_chu: null,
    hinh_anh_urls: [],
    id_nguoi_tao: null,
    ten_nguoi_tao: null,
    trang_thai: 'mo',
    tg_tao: '',
    tg_cap_nhat: '',
    chi_tiet: [],
    ...overrides,
  };
}

describe('extractLaborSnapshotFromBcnc — tongGioCnNgay', () => {
  it('dùng Σ(sl×giờ) từ sub CN ngày + CN nửa (5 chuyền SX), không nhân cố định 8/4', () => {
    const bcnc = minimalBcnc({
      chi_tiet: [
        {
          id: 'ct-1',
          id_bao_cao: 'bcnc-1',
          loai_chuyen: 'XAN_NAI',
          sl_cong_ngay: 3,
          sl_cong_nua: 2,
          sl_tang_ca: 0,
          so_gio_tc: 0,
          ghi_chu: null,
          thu_tu: 1,
          sub_by_loai: {
            CN_NGAY: [{ id: 's1', id_bcnc_ct: 'ct-1', loai_chi_tieu: 'CN_NGAY', thu_tu: 1, sl_cong: 3, so_gio: 7.5, ghi_chu: null }],
            CN_NUA: [{ id: 's2', id_bcnc_ct: 'ct-1', loai_chi_tieu: 'CN_NUA', thu_tu: 1, sl_cong: 2, so_gio: 3.5, ghi_chu: null }],
            TANG_CA: [],
          },
        },
      ],
    });

    const snap = extractLaborSnapshotFromBcnc(bcnc);
    expect(snap.tongGioCnNgay).toBe(29.5);
    expect(snap.tongGioCnNgay).not.toBe(3 * 8 + 2 * 4);
  });

  it('không có sub → tongGioCnNgay = 0 dù sl_cong_ngay > 0 (khớp cột Tổng giờ BCNC)', () => {
    const bcnc = minimalBcnc({
      chi_tiet: [
        {
          id: 'ct-1',
          id_bao_cao: 'bcnc-1',
          loai_chuyen: 'XAN_NAI',
          sl_cong_ngay: 8,
          sl_cong_nua: 0,
          sl_tang_ca: 0,
          so_gio_tc: 0,
          ghi_chu: null,
          thu_tu: 1,
        },
      ],
    });

    const snap = extractLaborSnapshotFromBcnc(bcnc);
    expect(snap.tongGioCnNgay).toBe(0);
  });
});

describe('extractLaborSnapshotFromBcnc — congQdTongNgay', () => {
  it('cộng cả dòng V (định biên không SX), còn congQdRowIV chỉ 5 chuyền SX', () => {
    const ct = (id: string, loai_chuyen: FarmBaoCaoNhanCong['chi_tiet'][number]['loai_chuyen'], sl_cong_ngay: number, sl_cong_nua: number, thu_tu: number) => ({
      id, id_bao_cao: 'bcnc-1', loai_chuyen, sl_cong_ngay, sl_cong_nua, sl_tang_ca: 0, so_gio_tc: 0, ghi_chu: null, thu_tu,
    });
    const bcnc = minimalBcnc({
      chi_tiet: [
        ct('ct-1', 'XAN_NAI', 3, 0, 1),
        ct('ct-2', 'TIA_DANH_GIA', 6, 2, 2),
        ct('ct-6', 'CONG_DINH_BIEN_KHONG_SAN_XUAT', 6, 0, 6),
        // Ngoại lệ không vào cả công QĐ tổng ngày, kể cả đầu vào còn số tổng nhập sót.
        ct('ct-7', 'NGOAI_LE', 30, 8, 7),
      ],
    });

    const snap = extractLaborSnapshotFromBcnc(bcnc);
    expect(snap.congQdRowIV).toBe(10);
    expect(snap.congQdTongNgay).toBe(16);
  });
});

describe('computeTyLeXuatKhauPct — % Nải + % CP theo kg', () => {
  const pc = (ten_pham_cap: string, so_thung: number, so_tham_chieu = 13) => ({ ten_pham_cap, so_thung, so_tham_chieu });

  it('phiếu 26/11: Nải 7.761 kg + CP 4.719 kg / 15.626 kg → 79,87%', () => {
    const r = computeTyLeXuatKhauPct([
      pc('Nải', 597),
      pc('CP', 363),
      pc('CL', 0),
      pc('Nội địa', 194),
      pc('Nội địa 8kg', 104, 6),
      pc('18KG', 0),
    ]);
    expect(r).toBeCloseTo(((7761 + 4719) / 15626) * 100, 6);
  });

  it('khớp tên không phân biệt hoa thường / khoảng trắng / dạng dấu tổ hợp (NFD)', () => {
    const r = computeTyLeXuatKhauPct([pc(' NẢI '.normalize('NFD'), 10), pc('cp', 10), pc('Nội địa', 20)]);
    expect(r).toBeCloseTo(50, 6);
  });

  it('chưa có kg nào → null; có kg nhưng không có Nải/CP → 0', () => {
    expect(computeTyLeXuatKhauPct([])).toBeNull();
    expect(computeTyLeXuatKhauPct([pc('Nải', 0), pc('CP', 0)])).toBeNull();
    expect(computeTyLeXuatKhauPct([pc('Nội địa', 10)])).toBe(0);
  });

  it('danh sách phẩm cấp theo cài đặt farm: Nải + CP + CL + 18KG (khác hoa thường); rỗng / null → mặc định Nải + CP + CP 18kg (= 18KG)', () => {
    const rows = [pc('Nải', 10), pc('CP', 10), pc('cl', 10), pc('18kg', 10), pc('Nội địa', 10)];
    expect(computeTyLeXuatKhauPct(rows, ['Nải', 'CP', 'CL', '18KG'])).toBeCloseTo(80, 6);
    expect(computeTyLeXuatKhauPct(rows, ['CL'])).toBeCloseTo(20, 6);
    expect(computeTyLeXuatKhauPct(rows, [])).toBeCloseTo(60, 6);
    expect(computeTyLeXuatKhauPct(rows, null)).toBeCloseTo(60, 6);
  });

  it('cài đặt farm còn lưu «18KG» vẫn tính dòng «CP 18kg» (dòng mặc định đã đổi tên)', () => {
    const rows = [pc('Nải', 10), pc('CP', 10), pc('CP 18kg', 10), pc('Nội địa', 10)];
    expect(computeTyLeXuatKhauPct(rows, ['Nải', 'CP', '18KG'])).toBeCloseTo(75, 6);
    expect(computeTyLeXuatKhauPct(rows, null)).toBeCloseTo(75, 6);
  });

  it('mặc định: farm tách «CP lớn» + «CP nhỏ» cho % bằng khi gộp «CP»', () => {
    const gop = [pc('Nải', 10), pc('CP', 10), pc('Nội địa', 20)];
    const tach = [pc('Nải', 10), pc('CP lớn', 6), pc('CP nhỏ', 4), pc('Nội địa', 20)];
    expect(computeTyLeXuatKhauPct(tach)).toBeCloseTo(50, 6);
    expect(computeTyLeXuatKhauPct(tach)).toBeCloseTo(computeTyLeXuatKhauPct(gop) as number, 6);
  });
});

describe('dòng 3 «Số lượng thùng xuất khẩu» — mục tiêu 85%, Đạt từ 80%', () => {
  const kpis = {
    thungThanhPham: null,
    nsThungCongNgay: null,
    nsThungGioCong: null,
    nsBinhQuanNguoiGio: null,
    tongLuong: null,
    chiPhiNhanCongPerKg: null,
  };
  const dong3 = (tyLe: number | null) => {
    const src = buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, tyLe, null, null, null, BCSC_MUC_THUONG_GOC)[2];
    return resolveBcscPresetKpiDerivedFields(src, 'cũ');
  };

  it('79,87% → % đạt = 79,87 ÷ 85, Không đạt', () => {
    const r = dong3(79.87);
    expect(r.mucTieuStr).toBe('85');
    expect(r.phanTram).toBeCloseTo((79.87 / 85) * 100, 4);
    expect(r.danhGia).toBe('Không đạt');
  });

  it('đúng 80% → Đạt (dù dưới mục tiêu 85%)', () => {
    expect(dong3(80).danhGia).toBe('Đạt');
  });

  it('chưa có phẩm cấp → không có thực tế / % / đánh giá, mục tiêu vẫn 85', () => {
    expect(dong3(null)).toEqual({ thucTeStr: null, mucTieuStr: '85', phanTram: null, danhGia: null, tyLeDat: null });
  });
});

describe('resolveBcscPresetKpiDerivedFields — Tỷ lệ lỗi (càng thấp càng tốt, % đạt = mục tiêu ÷ thực tế)', () => {
  const src = (tt: number | null) => ({ thucTeValue: tt, isHigherBetter: false });

  it('mục tiêu 5, thực tế 10,28 → 48,64%, Không đạt', () => {
    const r = resolveBcscPresetKpiDerivedFields(src(10.28), '5');
    expect(r.phanTram).toBeCloseTo((5 / 10.28) * 100, 6);
    expect(r.tyLeDat).toBeCloseTo((5 / 10.28) * 100, 6);
    expect(r.danhGia).toBe('Không đạt');
  });
  it('lỗi thấp hơn mục tiêu → trần 100%, Đạt', () => {
    const r = resolveBcscPresetKpiDerivedFields(src(4), '5');
    expect(r.phanTram).toBe(100);
    expect(r.danhGia).toBe('Đạt');
    // phiếu thật CN 10 ngày 17/11: 3 lỗi / 555 nải = 0,54% → không còn 925,93%
    expect(resolveBcscPresetKpiDerivedFields(src(0.54), '5').tyLeDat).toBe(100);
  });
  it('không có lỗi (thực tế 0) → 100%, không chia 0', () => {
    const r = resolveBcscPresetKpiDerivedFields(src(0), '5');
    expect(r.phanTram).toBe(100);
    expect(r.tyLeDat).toBe(100);
  });
  it('mục tiêu trống/0 → không tính %', () => {
    expect(resolveBcscPresetKpiDerivedFields(src(3), '').tyLeDat).toBeNull();
    expect(resolveBcscPresetKpiDerivedFields(src(3), '0').tyLeDat).toBeNull();
  });
});

describe('dòng 4 «Tỷ lệ thu hồi» — thực tế = số thùng thật (không quy đổi), mục tiêu = số thùng dự báo ĐBĐT', () => {
  const kpis = {
    // Thùng quy đổi hệ số — KHÔNG dùng cho dòng thu hồi (chốt 03/12/2026).
    thungThanhPham: 230.15,
    nsThungCongNgay: null,
    nsThungGioCong: null,
    nsBinhQuanNguoiGio: null,
    tongLuong: null,
    chiPhiNhanCongPerKg: null,
  };
  const dbdt = { id: 'd1' } as unknown as FarmDuBaoSlDongThung;
  const voiDuBao = (thung: number) =>
    vi.spyOn(dbdtKpi, 'computeDuBaoSlDongThungKpiFromFarm').mockReturnValue({
      tong_so_thung_thuc_te: thung,
    } as ReturnType<typeof dbdtKpi.computeDuBaoSlDongThungKpiFromFarm>);

  it('225 dự báo, 236,8 thực tế → % chênh lệch 5,2444, Đạt, tên/ĐVT cố định', () => {
    voiDuBao(225);
    const src = buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, null, dbdt, 236.8, null, BCSC_MUC_THUONG_GOC)[3];
    expect(src.tenHangMuc).toBe('Tỷ lệ thu hồi');
    expect(src.donViTinh).toBe('thùng');
    const r = resolveBcscPresetKpiDerivedFields(src, null);
    expect(r.mucTieuStr).toBe('225');
    expect(r.thucTeStr).toBe('236.8');
    expect(r.phanTram).toBeCloseTo(5.2444, 3);
    expect(r.danhGia).toBe('Đạt');
  });

  it('thực tế lấy Σ «Số thùng» phẩm cấp, không lấy số thùng quy đổi hệ số', () => {
    voiDuBao(1557);
    const tong = sumPhamCapDisplayTotals([
      { ten_pham_cap: 'Nải', so_tham_chieu: 13, so_thung: 632, so_thung_quy_doi: 0, he_so_quy_doi: 1, ghi_chu: '' },
      { ten_pham_cap: 'CP', so_tham_chieu: 13, so_thung: 464, so_thung_quy_doi: 0, he_so_quy_doi: 1.1, ghi_chu: '' },
      { ten_pham_cap: 'Nội địa', so_tham_chieu: 13, so_thung: 207, so_thung_quy_doi: 0, he_so_quy_doi: 0.85, ghi_chu: '' },
      { ten_pham_cap: 'Nội địa 8kg', so_tham_chieu: 6, so_thung: 60, so_thung_quy_doi: 0, he_so_quy_doi: 0.5, ghi_chu: '' },
    ]);
    expect(tong.so_thung_quy_doi).toBeCloseTo(1348.35, 4);
    const src = buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, null, dbdt, tong.so_thung, null, BCSC_MUC_THUONG_GOC)[3];
    expect(resolveBcscPresetKpiDerivedFields(src, null).thucTeStr).toBe('1363');
  });

  it('thực tế thấp hơn dự báo → Không đạt, % âm', () => {
    voiDuBao(250);
    const r = resolveBcscPresetKpiDerivedFields(buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, null, dbdt, 236.8, null, BCSC_MUC_THUONG_GOC)[3], null);
    expect(r.danhGia).toBe('Không đạt');
    expect(r.phanTram!).toBeLessThan(0);
  });

  it('chưa có ĐBĐT → không mục tiêu, không %, không đánh giá', () => {
    const r = resolveBcscPresetKpiDerivedFields(buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, null, null, 236.8, null, BCSC_MUC_THUONG_GOC)[3], '225');
    expect(r.mucTieuStr).toBeNull();
    expect(r.phanTram).toBeNull();
    expect(r.danhGia).toBeNull();
  });

  const dong = (thu_tu: number, ten: string): FarmBaoCaoKpiThuongRow => ({
    id: String(thu_tu), id_bao_cao: 'b1', thu_tu, ten_hang_muc: ten, don_vi_tinh: null, muc_tieu: null,
    thuc_te: null, phan_tram: null, danh_gia: null, tien_thuong: 0, thuong_ql: 0, thuong_nhom_tia: 0,
    thuong_nhom_cp: 0, ghi_chu: null,
  });

  it('phiếu cũ 3 dòng → chi tiết hiện thêm dòng 4 tính sống, không thưởng QL / tỉa / CP', () => {
    voiDuBao(225);
    const rows = [dong(1, 'Năng suất sơ chế'), dong(2, 'Tỷ lệ nải chuỗi lỗi'), dong(3, 'Tỷ lệ thu hồi')];
    const out = enrichBaoCaoSoCheKpiThuongRows(rows, buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, null, dbdt, 236.8, null, BCSC_MUC_THUONG_GOC));
    expect(out.map((r) => r.ten_hang_muc)).toEqual([
      'Năng suất sơ chế', 'Tỷ lệ nải chuỗi lỗi', 'Số lượng thùng xuất khẩu', 'Tỷ lệ thu hồi',
    ]);
    expect(out[3]).toMatchObject({ muc_tieu: '225', thuc_te: '236.8', danh_gia: 'Đạt', thuong_ql: 0, thuong_nhom_tia: 0, thuong_nhom_cp: 0 });
  });

  it('dòng tự thêm ở vị trí 4 → chèn dòng thu hồi trước nó, không đè', () => {
    voiDuBao(225);
    const rows = [dong(1, 'Năng suất sơ chế'), dong(2, 'Tỷ lệ nải chuỗi lỗi'), dong(3, 'Số lượng thùng xuất khẩu'), dong(4, 'Khác')];
    const out = enrichBaoCaoSoCheKpiThuongRows(rows, buildBaoCaoSoCheKpiThuongPresetSources(kpis, null, null, dbdt, 236.8, null, BCSC_MUC_THUONG_GOC));
    expect(out.map((r) => r.ten_hang_muc)).toEqual([
      'Năng suất sơ chế', 'Tỷ lệ nải chuỗi lỗi', 'Số lượng thùng xuất khẩu', 'Tỷ lệ thu hồi', 'Khác',
    ]);
  });
});
