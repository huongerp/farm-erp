import { describe, expect, it } from 'vitest';
import { ngayCuaThu } from './ngay-thu-hoach';
import { THU_HOACH_DAY_SUFFIXES } from './types';
import {
  docSoKpi,
  docTonDauPhieuTruoc,
  dungBangKeHoachNhanSu,
  ghepBanNhap,
  gopDuThuNgay,
  gopNsThucTeNgay,
  gopTonDauTuPhieuTruoc,
  locDongNhapThayDoi,
  locNhaSoChe,
  docFarmAn,
  suaBanNhap,
  tachSoLieuBcscTheoChiNhanh,
  tinhNsDu,
  tinhTongKeHoachNhanSu,
  trangThaiDong,
  tuanIsoCuaNgay,
  type DongKeHoachTuan,
  type KeHoachNhanSuDong,
  type KeHoachNhanSuNhap,
  type PhieuCongNgay,
} from './ke-hoach-nhan-su';

describe('tuanIsoCuaNgay', () => {
  it('đi ngược đúng với ngayCuaThu, kể cả các ngày vắt năm', () => {
    const thu2 = ngayCuaThu(2026, 1, 't2');
    const cacNgayThu = ['2025-12-29', '2025-12-31', '2026-01-01'];
    for (const ngay of cacNgayThu) {
      const { nam, tuan, thu } = tuanIsoCuaNgay(ngay);
      expect(ngayCuaThu(nam, tuan, thu)).toBe(ngay);
      expect(thu2).toBe('2025-12-29');
    }
    for (const thu of THU_HOACH_DAY_SUFFIXES) {
      expect(tuanIsoCuaNgay(ngayCuaThu(2026, 51, thu)).tuan).toBe(51);
      expect(tuanIsoCuaNgay(ngayCuaThu(2026, 51, thu)).thu).toBe(thu);
    }
    expect(tuanIsoCuaNgay('2026-12-17')).toEqual({ nam: 2026, tuan: 51, thu: 't5' });
  });
});

describe('locNhaSoChe', () => {
  it('chỉ lấy farm đang dùng, có sơ chế, thuộc phạm vi và không bị bỏ chọn', () => {
    const farms = [
      { id: '1', ten: 'Farm BP', co_so_che: true, trang_thai: 'Đang dùng' },
      { id: '2', ten: 'Farm fp1', co_so_che: false, trang_thai: 'Đang dùng' },
      { id: '3', ten: 'Farm fp2', co_so_che: true, trang_thai: 'Ngừng' },
      { id: '4', ten: 'Farm fp3', co_so_che: true, trang_thai: 'Đang dùng' },
      { id: '5', ten: 'Farm fp4', co_so_che: true, trang_thai: 'Đang dùng' },
    ];
    expect(locNhaSoChe(farms, { viewAll: true, allowedIds: [], anIds: ['4'] })).toEqual([
      { id: '1', ten: 'Farm BP' },
      { id: '5', ten: 'Farm fp4' },
    ]);
    expect(locNhaSoChe(farms, { viewAll: false, allowedIds: ['1', '5'], anIds: [] })).toEqual([
      { id: '1', ten: 'Farm BP' },
      { id: '5', ten: 'Farm fp4' },
    ]);
  });
});

describe('docFarmAn', () => {
  it('đọc mảng id, bỏ trùng và trả rỗng khi dữ liệu hỏng', () => {
    expect(docFarmAn('["4"," 5 ","4",1,null]')).toEqual(['4', '5']);
    expect(docFarmAn('{')).toEqual([]);
    expect(docFarmAn(null)).toEqual([]);
  });
});

describe('gopDuThuNgay', () => {
  it('cộng kế hoạch đúng thứ theo chi nhánh, kể cả nhiều phiếu trùng farm và giá trị 0', () => {
    const rows: DongKeHoachTuan[] = [
      { id_chi_nhanh: 1, ke_hoach_t5: '400', ke_hoach_t6: 10 },
      { id_chi_nhanh: '1', ke_hoach_t5: 50 },
      { id_chi_nhanh: 2, ke_hoach_t5: 0 },
      { id_chi_nhanh: null, ke_hoach_t5: 999 },
    ];
    expect(gopDuThuNgay(rows, 't5')).toEqual([
      { id_chi_nhanh: '1', du_thu: 450 },
      { id_chi_nhanh: '2', du_thu: 0 },
    ]);
  });
});

describe('docSoKpi + tách Báo cáo sơ chế', () => {
  it('đọc số kiểu Việt Nam / quốc tế và bỏ qua chuỗi rỗng', () => {
    expect(docSoKpi('4.2848')).toBeCloseTo(4.2848);
    expect(docSoKpi('4,2848')).toBeCloseTo(4.2848);
    expect(docSoKpi(' 1.234,5 ')).toBeCloseTo(1234.5);
    expect(docSoKpi('')).toBeNull();
    expect(docSoKpi('—')).toBeNull();
  });

  it('lấy tồn đầu ngày, tổng thu hoạch và năng suất sơ chế theo từng chi nhánh', () => {
    const bcsc = tachSoLieuBcscTheoChiNhanh([
      {
        id_chi_nhanh: 1,
        ct: [
          { ma_chi_tieu: 'sl_buong_ton_dau_ngay', gia_tri: '48' },
          { ma_chi_tieu: 'tong_buong_thu_hoach', gia_tri: 570 },
        ],
        kpi: [
          { ten_hang_muc: 'Tỷ lệ nải chuỗi lỗi', thuc_te: '1' },
          { ten_hang_muc: 'Năng suất sơ chế', thuc_te: '2,1' },
        ],
      },
      {
        id_chi_nhanh: '2',
        ct: [{ ma_chi_tieu: 'sl_buong_ton_dau_ngay', gia_tri: 0 }],
        kpi: null,
      },
    ]);
    expect(bcsc).toEqual([
      { id_chi_nhanh: '1', ton_dau_ngay: 48, sl_thu_thuc_te: 570, nang_suat_sc: 2.1 },
      { id_chi_nhanh: '2', ton_dau_ngay: 0, sl_thu_thuc_te: null, nang_suat_sc: null },
    ]);
  });
});

const nhapGoc = (over: Partial<KeHoachNhanSuNhap> = {}): KeHoachNhanSuNhap => ({
  id_chi_nhanh: '1',
  ten_chi_nhanh: 'NSC FP1',
  tong_nhan_su: 25,
  ns_dk_lam_viec: 21,
  ns_ky_vong_sc: 18,
  ns_dam_bao_so_che: 22,
  ns_kho: 3,
  ns_can_bo_sung: 1,
  ns_du: 0,
  tang_cuong_nsc: 0,
  tang_cuong_lo: 0,
  ghi_chu: '1 ns fp5',
  ...over,
});

describe('gopTonDauTuPhieuTruoc', () => {
  it('đọc RPC tồn đầu phiếu trước: có phiếu thì lấy số, chưa có phiếu thì null', () => {
    expect(docTonDauPhieuTruoc([{ co_phieu_truoc: true, ton_dau: '34.0000', ngay_truoc: '2026-12-28' }])).toBe(34);
    expect(docTonDauPhieuTruoc([{ co_phieu_truoc: false, ton_dau: 0, ngay_truoc: null }])).toBeNull();
    expect(docTonDauPhieuTruoc(null)).toBeNull();
  });

  it('giữ tồn đầu cùng ngày; chi nhánh chưa có báo cáo lấy tồn cuối phiếu liền trước', () => {
    const homNay = [
      { id_chi_nhanh: '10', ton_dau_ngay: 0, sl_thu_thuc_te: 372, nang_suat_sc: null },
      { id_chi_nhanh: '12', ton_dau_ngay: null, sl_thu_thuc_te: 518, nang_suat_sc: 2 },
    ];
    const truoc = [
      { id_chi_nhanh: '10', ton_dau: 34 },
      { id_chi_nhanh: '12', ton_dau: 7 },
      { id_chi_nhanh: '11', ton_dau: 0 },
    ];
    expect(gopTonDauTuPhieuTruoc(homNay, truoc)).toEqual([
      { id_chi_nhanh: '10', ton_dau_ngay: 0, sl_thu_thuc_te: 372, nang_suat_sc: null },
      { id_chi_nhanh: '12', ton_dau_ngay: 7, sl_thu_thuc_te: 518, nang_suat_sc: 2 },
      { id_chi_nhanh: '11', ton_dau_ngay: 0, sl_thu_thuc_te: null, nang_suat_sc: null },
    ]);
  });
});

describe('gopNsThucTeNgay', () => {
  it('lấy Công QĐ: nửa ngày = 0,5, bỏ ngoại lệ; phiếu trống ra 0, thiếu chi nhánh thì bỏ', () => {
    const phieu = [
      {
        id_chi_nhanh: '10',
        chi_tiet: [
          { loai_chuyen: 'XAN_NAI', sl_cong_ngay: 5, sl_cong_nua: 3 },
          { loai_chuyen: 'CONG_TANG_CUONG', sl_cong_ngay: 4, sl_cong_nua: 0 },
          { loai_chuyen: 'NGOAI_LE', sl_cong_ngay: 9, sl_cong_nua: 0 },
        ],
      },
      { id_chi_nhanh: '11', chi_tiet: [] },
      { id_chi_nhanh: null, chi_tiet: [{ loai_chuyen: 'XAN_NAI', sl_cong_ngay: 3 }] },
    ] as unknown as PhieuCongNgay[];
    expect(gopNsThucTeNgay(phieu)).toEqual([
      { id_chi_nhanh: '10', ns_thuc_te: 10.5 },
      { id_chi_nhanh: '11', ns_thuc_te: 0 },
    ]);
  });
});

describe('dựng bảng + tổng cộng', () => {
  it('chép đúng cột nguồn, tự tính chênh lệch và để trống khi thiếu một nguồn', () => {
    const rows = dungBangKeHoachNhanSu(
      [
        { id: '1', ten: 'NSC FP1' },
        { id: '2', ten: 'NSC FP2' },
        { id: '3', ten: 'NSC FP7' },
      ],
      [
        { id_chi_nhanh: '1', du_thu: 400 },
        { id_chi_nhanh: '2', du_thu: 150 },
      ],
      [
        {
          id_chi_nhanh: '1',
          ton_dau_ngay: 0,
          sl_thu_thuc_te: 343,
          nang_suat_sc: 3.2,
        },
        {
          id_chi_nhanh: '2',
          ton_dau_ngay: 0,
          sl_thu_thuc_te: null,
          nang_suat_sc: 3,
        },
      ],
      [nhapGoc()],
      [
        { id_chi_nhanh: '1', ns_thuc_te: 21 },
        { id_chi_nhanh: '2', ns_thuc_te: 15 },
      ]
    );
    expect(rows[0]).toMatchObject({
      ten_nha_so_che: 'NSC FP1',
      du_thu: 400,
      sl_thu_thuc_te: 343,
      chenh_lech_th: -57,
      nang_suat_sc: 3.2,
      ns_thuc_te: 21,
      tong_nhan_su: 25,
      ns_dk_lam_viec: 21,
      ns_ky_vong_sc: 18,
      ns_kho: 3,
      ghi_chu: '1 ns fp5',
    });
    expect(rows[1]).toMatchObject({
      du_thu: 150,
      sl_thu_thuc_te: null,
      chenh_lech_th: null,
      nang_suat_sc: 3,
      ns_dk_lam_viec: 0,
      ns_ky_vong_sc: 0,
      ns_kho: 0,
    });
    expect(rows[2]).toMatchObject({ du_thu: null, ton_dau_ngay: null, chenh_lech_th: null, ns_thuc_te: null });

    expect(tinhTongKeHoachNhanSu(rows)).toEqual({
      ton_dau_ngay: 0,
      du_thu: 550,
      sl_thu_thuc_te: 343,
      chenh_lech_th: -57,
      ns_thuc_te: 36,
      tong_nhan_su: 25,
      ns_dk_lam_viec: 21,
      ns_ky_vong_sc: 18,
      ns_dam_bao_so_che: 22,
      ns_kho: 3,
      ns_can_bo_sung: 1,
      ns_du: 0,
      tang_cuong_nsc: 0,
      tang_cuong_lo: 0,
    });
  });

  it('tổng cột nguồn là null khi mọi dòng đều chưa có số', () => {
    const rows = dungBangKeHoachNhanSu([{ id: '7', ten: 'NSC FP7' }], [], [], [], []);
    const tong = tinhTongKeHoachNhanSu(rows);
    expect(tong.du_thu).toBeNull();
    expect(tong.ton_dau_ngay).toBeNull();
    expect(tong.chenh_lech_th).toBeNull();
  });
});

describe('locDongNhapThayDoi', () => {
  const dong = (over: Partial<KeHoachNhanSuDong> = {}): KeHoachNhanSuDong => ({
    id_chi_nhanh: '1',
    ten_nha_so_che: 'NSC FP1',
    ton_dau_ngay: 0,
    du_thu: 400,
    sl_thu_thuc_te: 343,
    chenh_lech_th: -57,
    ns_thuc_te: 21,
    nang_suat_sc: 3.2,
    tong_nhan_su: 25,
    ns_dk_lam_viec: 21,
    ns_ky_vong_sc: 18,
    ns_dam_bao_so_che: 22,
    ns_kho: 3,
    ns_can_bo_sung: 1,
    ns_du: 0,
    tang_cuong_nsc: 0,
    tang_cuong_lo: 0,
    ghi_chu: '1 ns fp5',
    ...over,
  });

  it('không gửi dòng chưa đổi; gửi đúng dòng đã sửa (kể cả xoá về 0)', () => {
    const draft = [dong()];
    expect(locDongNhapThayDoi(draft, [nhapGoc()])).toEqual([]);

    const daSua = [
      dong({ ns_dk_lam_viec: 20, ghi_chu: '  ghi chú mới  ' }),
      dong({
        id_chi_nhanh: '2',
        ten_nha_so_che: 'NSC FP2',
        tong_nhan_su: 0,
        ns_dk_lam_viec: 0,
        ns_ky_vong_sc: 0,
        ns_dam_bao_so_che: 0,
        ns_kho: 0,
        ns_can_bo_sung: 0,
        ghi_chu: '',
      }),
    ];
    expect(locDongNhapThayDoi(daSua, [nhapGoc()])).toEqual([
      {
        ...nhapGoc(),
        ns_dk_lam_viec: 20,
        ghi_chu: 'ghi chú mới',
      },
    ]);

    expect(locDongNhapThayDoi([dong({ ns_kho: 5 })], [nhapGoc()])).toEqual([
      { ...nhapGoc(), ns_kho: 5 },
    ]);

    expect(locDongNhapThayDoi([dong({ tong_nhan_su: 30 })], [nhapGoc()])).toEqual([
      { ...nhapGoc(), tong_nhan_su: 30 },
    ]);

    expect(locDongNhapThayDoi([dong({ ns_ky_vong_sc: 20 })], [nhapGoc()])).toEqual([
      { ...nhapGoc(), ns_ky_vong_sc: 20 },
    ]);
  });

  it('ngày mới không sinh dòng 0 nếu người dùng chưa nhập gì', () => {
    const chuaNhap = [
      dong({
        tong_nhan_su: 0,
        ns_dk_lam_viec: 0,
        ns_ky_vong_sc: 0,
        ns_dam_bao_so_che: 0,
        ns_kho: 0,
        ns_can_bo_sung: 0,
        ghi_chu: '   ',
      }),
    ];
    expect(locDongNhapThayDoi(chuaNhap, [])).toEqual([]);

    const daNhap = [
      dong({
        tong_nhan_su: 0,
        ns_dk_lam_viec: 5,
        ns_ky_vong_sc: 0,
        ns_dam_bao_so_che: 0,
        ns_kho: 0,
        ns_can_bo_sung: 0,
        ghi_chu: '',
      }),
    ];
    expect(locDongNhapThayDoi(daNhap, [])).toEqual([
      expect.objectContaining({ id_chi_nhanh: '1', ns_dk_lam_viec: 5, ghi_chu: null }),
    ]);
  });
});

describe('NS kỳ vọng SC tự tính', () => {
  const mocs = [{ id: '1', id_chi_nhanh: '1', tu_ngay: '2026-12-26', kg_moi_buong: 15, kg_moi_nguoi: 300 }];
  const bang = (nhap: KeHoachNhanSuNhap[], ngay = '2026-12-26') =>
    dungBangKeHoachNhanSu(
      [
        { id: '1', ten: 'NSC FP1' },
        { id: '2', ten: 'NSC FP2' },
      ],
      [
        { id_chi_nhanh: '1', du_thu: 400 },
        { id_chi_nhanh: '2', du_thu: 400 },
      ],
      [],
      nhap,
      [],
      { ngay, mocs }
    );

  it('nhà đã cài thì tính theo dự thu; nhà chưa cài và ngày trước mốc giữ số gõ tay', () => {
    const nhap = [nhapGoc(), nhapGoc({ id_chi_nhanh: '2' })];
    expect(bang(nhap).map((d) => d.ns_ky_vong_sc)).toEqual([20, 18]);
    expect(bang(nhap, '2026-12-25').map((d) => d.ns_ky_vong_sc)).toEqual([18, 18]);
  });

  it('đã chốt thì giữ số lúc chốt', () => {
    const d = bang([nhapGoc({ tg_nhap: 't1', tg_chot: 't2' })])[0];
    expect(d.ns_ky_vong_sc).toBe(18);
    expect(d.he_so_ky_vong).toBeNull();
  });

  it('riêng số tự tính đổi thì không có gì để lưu; sửa ô khác thì lưu kèm số vừa tính', () => {
    expect(locDongNhapThayDoi(bang([]), [])).toEqual([]);
    const dong = bang([nhapGoc()]);
    expect(locDongNhapThayDoi(dong.slice(0, 1), [nhapGoc()])).toEqual([]);
    expect(locDongNhapThayDoi([{ ...dong[0], ns_kho: 5 }], [nhapGoc()])).toEqual([
      { ...nhapGoc(), ten_chi_nhanh: 'NSC FP1', ns_ky_vong_sc: 20, ns_kho: 5 },
    ]);
  });

  it('số đang gõ dở không đè số tự tính', () => {
    expect(ghepBanNhap(bang([nhapGoc()]), { '1': { ns_ky_vong_sc: 9, ns_can_bo_sung: 4 } })[0]).toMatchObject({
      ns_ky_vong_sc: 20,
      ns_can_bo_sung: 4,
    });
  });
});

describe('NS dư tự tính', () => {
  const bang = (nhap: KeHoachNhanSuNhap[]) => dungBangKeHoachNhanSu([{ id: '1', ten: 'NSC FP1' }], [], [], nhap, []);

  it('tính = NS ĐK làm việc − NS đảm bảo SC − NS kho, không âm, bỏ qua số nhập tay cũ', () => {
    expect(tinhNsDu(18, 13, 2)).toBe(3);
    expect(tinhNsDu(19, 20, 2)).toBe(0);
    const d = bang([nhapGoc({ ns_dk_lam_viec: 18, ns_dam_bao_so_che: 13, ns_kho: 2, ns_du: 99 })])[0];
    expect(d.ns_du).toBe(3);
    expect(tinhTongKeHoachNhanSu([d]).ns_du).toBe(3);
  });

  it('sửa ô nhập thì tính lại ngay trong bản nháp', () => {
    const goc = bang([nhapGoc({ ns_dk_lam_viec: 18, ns_dam_bao_so_che: 13, ns_kho: 2 })])[0];
    const ban = suaBanNhap({}, goc, { ns_dk_lam_viec: 20 });
    expect(ghepBanNhap([goc], ban)[0].ns_du).toBe(5);
  });

  it('chỉ khác số nhập tay cũ không tính là thay đổi; sửa ô khác thì lưu kèm NS dư mới', () => {
    const goc = nhapGoc({ ns_dk_lam_viec: 18, ns_dam_bao_so_che: 13, ns_kho: 2, ns_du: 99 });
    const row = bang([goc])[0];
    expect(locDongNhapThayDoi([row], [goc])).toEqual([]);
    expect(locDongNhapThayDoi([{ ...row, ns_kho: 4 }], [goc])).toEqual([
      expect.objectContaining({ ns_kho: 4, ns_du: 1 }),
    ]);
  });
});

describe('bản nháp + chốt', () => {
  const bang = (over: Partial<KeHoachNhanSuNhap> = {}) =>
    dungBangKeHoachNhanSu([{ id: '1', ten: 'NSC FP1' }], [], [], [{ ...nhapGoc(), tg_nhap: 't1', ...over }], []);

  it('giữ ô đang sửa, ô khác lấy số mới farm vừa nhập', () => {
    const ban = suaBanNhap({}, bang()[0], { ns_can_bo_sung: 4 });
    expect(ghepBanNhap(bang({ ns_kho: 9 }), ban)[0]).toMatchObject({ ns_can_bo_sung: 4, ns_kho: 9 });
  });

  it('chỉ bấm vào ô rồi rời đi thì không tính là sửa', () => {
    const goc = bang()[0];
    expect(suaBanNhap({}, goc, { ns_kho: goc.ns_kho })).toEqual({});
    expect(suaBanNhap({ '1': { ns_can_bo_sung: 4 } }, goc, { ns_can_bo_sung: goc.ns_can_bo_sung })).toEqual({});
  });

  it('dòng bị chốt giữa chừng: hiện số đã chốt, không gửi lưu', () => {
    const ban = suaBanNhap({}, bang()[0], { ns_can_bo_sung: 4 });
    const daChot = ghepBanNhap(bang({ tg_chot: 't2' }), ban);
    expect(daChot[0].ns_can_bo_sung).toBe(nhapGoc().ns_can_bo_sung);
    expect(locDongNhapThayDoi([{ ...daChot[0], ns_can_bo_sung: 4 }], [nhapGoc()])).toEqual([]);
  });

  it('trạng thái dòng', () => {
    expect(trangThaiDong({})).toBe('chua_nhap');
    expect(trangThaiDong({ tg_nhap: 't1' })).toBe('da_nhap');
    expect(trangThaiDong({ tg_nhap: 't1', tg_chot: 't2' })).toBe('da_chot');
  });
});
