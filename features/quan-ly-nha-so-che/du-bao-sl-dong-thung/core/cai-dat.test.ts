import { describe, expect, it } from 'vitest';
import { apCaiDatVaoDuBaoForm, caiDatDuBaoTheoNgay, DU_BAO_CAI_DAT_DU_PHONG, type OTheoCaiDat } from './cai-dat';
import { defaultFormValues } from './form-mappers';
import { duBaoCaiDatFormSchema } from './schema';

const moc = (tu_ngay: string, id_chi_nhanh: string | null, thuHoi: number) => ({
  tu_ngay,
  id_chi_nhanh,
  ty_le_thu_hoi_pct: thuHoi,
  quy_cach_dong_thung: 13,
  ty_le_quy_doi_4_5_nai_pct: 65,
});
const mocs = [
  moc('2000-01-01', null, 95),
  moc('2027-02-01', null, 92),
  moc('2027-01-10', '10', 90),
  moc('2027-01-20', '10', 88),
];
const thuHoi = (ngay: string, nha: string | null) => caiDatDuBaoTheoNgay(mocs, ngay, nha).ty_le_thu_hoi_pct;

describe('caiDatDuBaoTheoNgay', () => {
  it('nhà có mốc riêng: lấy mốc gần nhất ≤ ngày phiếu, tính cả đúng ngày mốc', () => {
    expect(thuHoi('2027-01-10', '10')).toBe(90);
    expect(thuHoi('2027-01-19', '10')).toBe(90);
    expect(thuHoi('2027-01-20', '10')).toBe(88);
  });

  it('mốc riêng thắng mốc chung mới hơn', () => {
    expect(thuHoi('2027-02-15', '10')).toBe(88);
  });

  it('trước mốc riêng đầu tiên, nhà khác, hoặc chưa chọn nhà → mốc chung', () => {
    expect(thuHoi('2027-01-09', '10')).toBe(95);
    expect(thuHoi('2027-01-25', '11')).toBe(95);
    expect(thuHoi('2027-02-01', '11')).toBe(92);
    expect(thuHoi('2027-02-01', '')).toBe(92);
  });

  it('không có mốc nào ≤ ngày → số dự phòng', () => {
    expect(caiDatDuBaoTheoNgay([], '2027-01-01', '10')).toEqual(DU_BAO_CAI_DAT_DU_PHONG);
  });
});

describe('apCaiDatVaoDuBaoForm', () => {
  const caiDat = { ty_le_thu_hoi_pct: 90, quy_cach_dong_thung: 18, ty_le_quy_doi_4_5_nai_pct: 60 };

  it('điền cả KH lẫn TT, chừa ô người dùng đã sửa', () => {
    const v = { ...defaultFormValues(), ty_le_thu_hoi_thuc_te_pct: 80 };
    const kq = apCaiDatVaoDuBaoForm(v, caiDat, new Set<OTheoCaiDat>(['ty_le_thu_hoi_thuc_te_pct']));
    expect(kq).toMatchObject({
      ty_le_thu_hoi_ke_hoach_pct: 90,
      ty_le_thu_hoi_thuc_te_pct: 80,
      quy_cach_dong_thung_ke_hoach: 18,
      quy_cach_dong_thung_thuc_te: 18,
      ty_le_quy_doi_4_5_nai_pct: 60,
    });
  });

  it('không có cài đặt (sửa phiếu cũ) → giữ nguyên số đã lưu', () => {
    const v = defaultFormValues();
    expect(apCaiDatVaoDuBaoForm(v, null, new Set())).toBe(v);
  });
});

describe('duBaoCaiDatFormSchema', () => {
  const nhap = (o: object) =>
    duBaoCaiDatFormSchema.safeParse({
      tu_ngay: '2027-01-01',
      id_chi_nhanh: '',
      ty_le_thu_hoi_pct: '92,5',
      quy_cach_dong_thung: '13',
      ty_le_quy_doi_4_5_nai_pct: 65,
      ...o,
    });

  it('nhận dấu phẩy thập phân; ô nhà trống = mốc chung', () => {
    const kq = nhap({});
    expect(kq.success && kq.data).toMatchObject({ ty_le_thu_hoi_pct: 92.5, quy_cach_dong_thung: 13, id_chi_nhanh: null });
  });

  it('ô số trống, 0 hoặc quá 100% → báo lỗi, không ghi thành 0', () => {
    expect(nhap({ quy_cach_dong_thung: '' }).success).toBe(false);
    expect(nhap({ ty_le_thu_hoi_pct: '0' }).success).toBe(false);
    expect(nhap({ ty_le_quy_doi_4_5_nai_pct: '101' }).success).toBe(false);
  });
});
