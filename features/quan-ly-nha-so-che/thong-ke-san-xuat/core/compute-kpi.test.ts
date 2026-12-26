import { describe, it, expect } from 'vitest';
import {
  computeBaoCaoSoCheKpis,
  buildBaoCaoSoCheKpiThuongPresetSources,
  enrichBaoCaoSoCheKpiThuongRows,
  computeTyLeXuatKhauPct,
} from '../../bao-cao-so-che/core/bcsc-kpi';
import { BCSC_MUC_THUONG_GOC } from '../../bao-cao-so-che/core/kpi-thuong-cong-thuc';
import { BCSC_KPI_THUONG_PRESETS } from '../../bao-cao-so-che/core/kpi-thuong-presets';
import { sumPhamCapDisplayTotals } from '../../bao-cao-so-che/core/pham-cap-derived';
import type { FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';
import type { FarmBaoCaoSoChe } from '../../bao-cao-so-che/core/types';
import type { FarmDuBaoSlDongThung } from '../../du-bao-sl-dong-thung/core/types';
import { mergeThongKeSanXuatRows, computeThongKeSanXuatSummary } from './compute';

const NGAY = '2025-05-01';
const ID_CN = 'cn-1';

function kpiRow(
  index: number,
  overrides: Partial<FarmBaoCaoSoChe['kpi_thuong'][number]> = {}
): FarmBaoCaoSoChe['kpi_thuong'][number] {
  const preset = BCSC_KPI_THUONG_PRESETS[index] ?? {
    ten_hang_muc: 'Khác',
    don_vi_tinh: '',
    muc_tieu: '0',
  };
  return {
    id: String(index + 1),
    id_bao_cao: 'bcsc-1',
    thu_tu: index + 1,
    ten_hang_muc: preset.ten_hang_muc,
    don_vi_tinh: preset.don_vi_tinh,
    muc_tieu: preset.muc_tieu,
    thuc_te: '1',
    phan_tram: 50,
    danh_gia: 'Không đạt',
    tien_thuong: 0,
    thuong_ql: 0,
    thuong_nhom_tia: 0,
    thuong_nhom_cp: 0,
    ghi_chu: null,
    ...overrides,
  };
}

const KHONG_CHO: ReadonlyMap<string, number> = new Map();

function minimalBcnc(overrides: Partial<FarmBaoCaoNhanCong> = {}): FarmBaoCaoNhanCong {
  return {
    id: 'bcnc-1',
    ngay: NGAY,
    id_chi_nhanh: ID_CN,
    ten_chi_nhanh: 'Farm A',
    ghi_chu: null,
    hinh_anh_urls: [],
    id_nguoi_tao: null,
    ten_nguoi_tao: null,
    trang_thai: 'mo',
    tg_tao: '',
    tg_cap_nhat: '',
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
        sub_by_loai: {
          CN_NGAY: [
            {
              id: 's1',
              id_bcnc_ct: 'ct-1',
              loai_chi_tieu: 'CN_NGAY',
              thu_tu: 1,
              sl_cong: 8,
              so_gio: 8,
              ghi_chu: null,
            },
          ],
          CN_NUA: [],
          TANG_CA: [],
        },
      },
    ],
    ...overrides,
  };
}

function minimalBcsc(overrides: Partial<FarmBaoCaoSoChe> = {}): FarmBaoCaoSoChe {
  return {
    id: 'bcsc-1',
    ngay: NGAY,
    id_chi_nhanh: ID_CN,
    ten_chi_nhanh: 'Farm A',
    don_vi_tinh: 'buồng',
    sl_buong_ton_dau_ngay: 0,
    tong_buong_thu_hoach: 0,
    tong_buong_khong_so_che: 0,
    tong_buong_so_che: 0,
    sl_buong_ton_cuoi_ngay: 0,
    danh_gia_loi_qc_pct: 0.5,
    tong_luong: 0,
    pham_cap: [
      {
        id: 'pc-1',
        id_bao_cao: 'bcsc-1',
        ten_pham_cap: 'TP',
        so_tham_chieu: 10,
        so_thung: 35,
        so_thung_quy_doi: 35,
        ghi_chu: '',
        thu_tu: 1,
      },
    ],
    kpi_thuong: [kpiRow(0), kpiRow(1), kpiRow(2)],
    ghi_chu: null,
    id_nguoi_tao: null,
    ten_nguoi_tao: null,
    trang_thai: 'mo',
    tg_tao: '',
    tg_cap_nhat: '',
    ...overrides,
  };
}

function minimalDbdt(overrides: Partial<FarmDuBaoSlDongThung> = {}): FarmDuBaoSlDongThung {
  return {
    id: 'dbdt-1',
    ngay: NGAY,
    id_chi_nhanh: ID_CN,
    ten_chi_nhanh: 'Farm A',
    so_buong_can_mau: 1,
    tong_can_nang_mau: 10,
    tong_buong_nhap_ke_hoach: 0,
    ty_le_thu_hoi_ke_hoach: 0.85,
    quy_cach_dong_thung_ke_hoach: 10,
    tong_buong_nhap_thuc_te: 0,
    sl_buong_ton_dau_ngay: 0,
    sl_buong_ton_cuoi_ngay: 0,
    so_buong_ksc: 0,
    ty_le_thu_hoi_thuc_te: 0.88,
    quy_cach_dong_thung_thuc_te: 10,
    can_nang_binh_quan_buong: null,
    tong_khoi_luong_ke_hoach: 0,
    tong_so_thung_ke_hoach: 0,
    tong_khoi_luong_thuc_te: 0,
    tong_so_thung_thuc_te: 0,
    ghi_chu: null,
    id_nguoi_tao: null,
    ten_nguoi_tao: null,
    trang_thai: 'mo',
    tg_tao: '',
    tg_cap_nhat: '',
    ...overrides,
  };
}

function expectedEnrichedRows(bcsc: FarmBaoCaoSoChe, bcnc: FarmBaoCaoNhanCong | null) {
  const phamCapTotals = sumPhamCapDisplayTotals(bcsc.pham_cap ?? []);
  const tongThungQD = phamCapTotals.so_thung_quy_doi;
  const tongKg = phamCapTotals.tong_kg;
  const kpis = computeBaoCaoSoCheKpis(tongThungQD, bcnc, tongKg, bcsc.tong_luong, 0);
  const presetSources = buildBaoCaoSoCheKpiThuongPresetSources(
    kpis,
    Number.isFinite(Number(bcsc.danh_gia_loi_qc_pct)) ? Number(bcsc.danh_gia_loi_qc_pct) : null,
    computeTyLeXuatKhauPct(bcsc.pham_cap),
    null,
    null,
    null,
    BCSC_MUC_THUONG_GOC
  );
  // Thống kê bỏ dòng 4 «Tỷ lệ thu hồi» (dành cho thưởng vượt công nhân).
  return enrichBaoCaoSoCheKpiThuongRows(bcsc.kpi_thuong ?? [], presetSources).slice(0, 3);
}

describe('mergeThongKeSanXuatRows — KPI enrich', () => {
  it('giờ chờ chuối đã duyệt trừ khỏi mẫu số năng suất, chỉ đúng ngày × nhà', () => {
    const ns = (gioTru: ReadonlyMap<string, number>) =>
      mergeThongKeSanXuatRows([minimalBcnc()], [minimalBcsc()], [], gioTru)[0].kpiSnapshot?.rows[0].thuc_te;
    expect(ns(KHONG_CHO)).toBe('0.5469'); // 35 thùng ÷ 64 giờ
    expect(ns(new Map([[`${NGAY}|${ID_CN}`, 14]]))).toBe('0.7'); // 35 ÷ (64 − 14)
    expect(ns(new Map([[`${NGAY}|khac`, 14]]))).toBe('0.5469');
  });

  it('giờ chờ ≥ tổng giờ hoặc chưa tải được → không có năng suất, không chia cho 0', () => {
    expect(computeBaoCaoSoCheKpis(35, minimalBcnc(), 350, 0, 64).nsThungGioCong).toBeNull();
    expect(computeBaoCaoSoCheKpis(35, minimalBcnc(), 350, 0, null)).toMatchObject({
      nsThungCongNgay: null,
      nsThungGioCong: null,
      nsBinhQuanNguoiGio: null,
      thungThanhPham: 35,
    });
  });

  it('dùng thực tế tính live thay vì giá trị stale trong DB khi BCNC thay đổi', () => {
    const bcnc = minimalBcnc();
    const bcsc = minimalBcsc();
    const dbdt = minimalDbdt();

    const [row] = mergeThongKeSanXuatRows([bcnc], [bcsc], [dbdt], KHONG_CHO);
    const expected = expectedEnrichedRows(bcsc, bcnc);

    expect(row.kpiSnapshot?.rows[0].thuc_te).toBe(expected[0].thuc_te);
    expect(row.kpiSnapshot?.rows[1].thuc_te).toBe(expected[1].thuc_te);
    expect(row.kpiSnapshot?.rows[2].thuc_te).toBe(expected[2].thuc_te);
    expect(row.kpiSnapshot?.rows[0].thuc_te).not.toBe('1');
    // Thùng xuất khẩu: phẩm cấp chỉ có «TP» (không Nải/CP) → 0%, mục tiêu cố định 85%
    expect(row.kpiSnapshot?.rows[2].thuc_te).toBe('0');
    expect(row.kpiSnapshot?.rows[2].muc_tieu).toBe('85');
    expect(row.kpiSnapshot?.rows[2].phan_tram).toBe(0);
    expect(row.kpiSnapshot?.rows[2].danh_gia).toBe('Không đạt');
    expect(row.kpiSnapshot?.rows[1].thuc_te).toBe('0.5');
  });

  it('dòng 3 «Số lượng thùng xuất khẩu» = % Nải + % CP theo kg, mục tiêu 85%, Đạt + thưởng từ 80%', () => {
    const pc = (ten: string, soThung: number, thuTu: number) => ({
      id: `pc-${thuTu}`,
      id_bao_cao: 'bcsc-1',
      ten_pham_cap: ten,
      so_tham_chieu: 13,
      so_thung: soThung,
      so_thung_quy_doi: soThung,
      ghi_chu: '',
      thu_tu: thuTu,
    });
    // kg: Nải 650 + CP 390 = 1.040 / tổng 1.300 → 80%
    const bcsc = minimalBcsc({
      pham_cap: [pc('Nải', 50, 1), pc('CP', 30, 2), pc('Nội địa', 20, 3)],
      kpi_thuong: [kpiRow(0), kpiRow(1), kpiRow(2, { ten_hang_muc: 'Tỷ lệ thu hồi', don_vi_tinh: 'thùng' })],
    });

    const [row] = mergeThongKeSanXuatRows([minimalBcnc()], [bcsc], [minimalDbdt()], KHONG_CHO);
    const kpi3 = row.kpiSnapshot?.rows[2];

    expect(kpi3?.ten_hang_muc).toBe('Số lượng thùng xuất khẩu');
    expect(kpi3?.don_vi_tinh).toBe('%');
    expect(kpi3?.muc_tieu).toBe('85');
    expect(kpi3?.thuc_te).toBe('80');
    expect(kpi3?.phan_tram).toBeCloseTo((80 / 85) * 100, 4);
    expect(kpi3?.danh_gia).toBe('Đạt');
    expect(kpi3?.thuong_ql).toBe(Math.round((80 / 85) * 12143));
    expect(kpi3?.thuong_nhom_tia).toBe(Math.round((80 / 85) * 21429));
    expect(kpi3?.thuong_nhom_cp).toBe(0);
  });
});

describe('mergeThongKeSanXuatRows — tách 4 nhóm thưởng', () => {
  // Fixture: NS 35 thùng / 64 giờ ≈ 0,55 so 3,5 (<85%) → 3 cột thưởng dòng 1 = 0;
  // lỗi 0,5 so 1 → % đạt = 1 ÷ 0,5 = 200% → QL dòng 2 = 12.143, CP dòng 2 = 21.429; dự báo 0 thùng → dòng 3 = 0.
  // Số thưởng nhập tay ở cột công thức bị ghi đè; chỉ tien_thuong giữ nguyên.
  const bcscFp2 = () =>
    minimalBcsc({
      kpi_thuong: [
        kpiRow(0, { tien_thuong: 34607, thuong_ql: 34500, thuong_nhom_tia: 20000, thuong_nhom_cp: 15000 }),
        kpiRow(1, { tien_thuong: 0, thuong_ql: 10000, thuong_nhom_tia: 0, thuong_nhom_cp: 35000 }),
        kpiRow(2, { tien_thuong: 12140, thuong_ql: 5000, thuong_nhom_tia: 30000, thuong_nhom_cp: 0 }),
      ],
    });

  it('snapshot cộng riêng từng nhóm theo công thức, net = cả 4 nhóm', () => {
    const [row] = mergeThongKeSanXuatRows([minimalBcnc()], [bcscFp2()], [minimalDbdt()], KHONG_CHO);
    const k = row.kpiSnapshot!;
    expect(k.tongTienThuong).toBe(46747);
    expect(k.tongThuongQl).toBe(12143);
    expect(k.tongThuongNhomTia).toBe(0);
    expect(k.tongThuongNhomCp).toBe(21429);
    expect(k.tongThuongNet).toBe(80319);
  });

  it('tiền thưởng KPI âm (phạt) trừ vào net', () => {
    const bcsc = minimalBcsc({
      kpi_thuong: [kpiRow(0, { tien_thuong: -20000 }), kpiRow(1), kpiRow(2)],
    });
    const [row] = mergeThongKeSanXuatRows([minimalBcnc()], [bcsc], [minimalDbdt()], KHONG_CHO);
    expect(row.kpiSnapshot!.tongTienThuong).toBe(-20000);
    expect(row.kpiSnapshot!.tongThuongNet).toBe(-20000 + 12143 + 21429);
  });

  it('dòng thêm tay chỉ có thưởng nhóm (tien_thuong = 0) vẫn được tính vào tổng', () => {
    const bcsc = minimalBcsc({
      kpi_thuong: [
        kpiRow(0),
        kpiRow(1),
        kpiRow(2),
        kpiRow(4, { danh_gia: null, tien_thuong: 0, thuong_ql: 0, thuong_nhom_tia: 0, thuong_nhom_cp: 7000 }),
      ],
    });
    const [row] = mergeThongKeSanXuatRows([minimalBcnc()], [bcsc], [minimalDbdt()], KHONG_CHO);
    expect(row.kpiSnapshot!.tongThuongNhomCp).toBe(21429 + 7000);
    expect(row.kpiSnapshot!.tongThuongNet).toBe(12143 + 21429 + 7000);
  });

  it('summary cộng từng nhóm qua các ngày', () => {
    const rows = mergeThongKeSanXuatRows(
      [minimalBcnc(), minimalBcnc({ id: 'bcnc-2', ngay: '2025-05-02' })],
      [bcscFp2(), { ...bcscFp2(), id: 'bcsc-2', ngay: '2025-05-02' }],
      [],
      KHONG_CHO
    );
    const s = computeThongKeSanXuatSummary(rows);
    expect(s.tongTienThuong).toBe(93494);
    expect(s.tongThuongQl).toBe(24286);
    expect(s.tongThuongNhomTia).toBe(0);
    expect(s.tongThuongNhomCp).toBe(42858);
    expect(s.tongThuongNet).toBe(160638);
  });
});
