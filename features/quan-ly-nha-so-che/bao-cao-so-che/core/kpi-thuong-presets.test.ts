import { describe, expect, it } from 'vitest';
import type { FarmBaoCaoKpiThuongRow } from '../../shared/kpi-thuong/types';
import {
  BCSC_KPI_INDEX_THU_HOI,
  BCSC_KPI_THUONG_PRESETS,
  boSungDongThuHoi,
  defaultBcscKpiThuongRows,
  normalizeBcscKpiThuongToForm,
} from './kpi-thuong-presets';

const dbRow = (ten: string, tien: unknown = 0): FarmBaoCaoKpiThuongRow => ({
  id: '1',
  id_bao_cao: '9',
  thu_tu: 0,
  ten_hang_muc: ten,
  don_vi_tinh: null,
  muc_tieu: null,
  thuc_te: null,
  phan_tram: null,
  danh_gia: null,
  tien_thuong: tien as number,
  thuong_ql: 0,
  thuong_nhom_tia: 0,
  thuong_nhom_cp: 0,
  ghi_chu: null,
});

describe('defaultBcscKpiThuongRows', () => {
  it('đủ số preset, đánh giá mặc định «Không đạt», tiền thưởng 0', () => {
    const rows = defaultBcscKpiThuongRows();
    expect(rows).toHaveLength(BCSC_KPI_THUONG_PRESETS.length);
    expect(rows.every((r) => r.danh_gia === 'Không đạt' && r.tien_thuong === 0 && r.thuc_te === null)).toBe(true);
  });
  it('dòng «Tỷ lệ thu hồi» nằm đúng chỉ số khai báo', () => {
    expect(defaultBcscKpiThuongRows()[BCSC_KPI_INDEX_THU_HOI].ten_hang_muc).toBe('Tỷ lệ thu hồi');
  });
});

describe('boSungDongThuHoi', () => {
  const taoDong = (m: { ten_hang_muc: string }) => ({ ten_hang_muc: m.ten_hang_muc });

  it('phiếu cũ 3 dòng → thêm dòng thu hồi ở vị trí 4', () => {
    const rows = [{ ten_hang_muc: 'a' }, { ten_hang_muc: 'b' }, { ten_hang_muc: 'c' }];
    const out = boSungDongThuHoi(rows, taoDong);
    expect(out.map((r) => r.ten_hang_muc)).toEqual(['a', 'b', 'c', 'Tỷ lệ thu hồi']);
  });
  it('dòng tự thêm sau 3 dòng preset được đẩy xuống sau dòng thu hồi', () => {
    const rows = [{ ten_hang_muc: 'a' }, { ten_hang_muc: 'b' }, { ten_hang_muc: 'c' }, { ten_hang_muc: 'tự thêm' }];
    expect(boSungDongThuHoi(rows, taoDong).map((r) => r.ten_hang_muc)).toEqual(['a', 'b', 'c', 'Tỷ lệ thu hồi', 'tự thêm']);
  });
  it('đã có dòng thu hồi (kể cả thừa khoảng trắng) → giữ nguyên', () => {
    const rows = [{ ten_hang_muc: 'a' }, { ten_hang_muc: 'b' }, { ten_hang_muc: 'c' }, { ten_hang_muc: ' Tỷ lệ thu hồi ' }];
    expect(boSungDongThuHoi(rows, taoDong)).toHaveLength(4);
  });
  it('ít hơn 3 dòng (đã xoá bớt) → giữ nguyên, không chèn', () => {
    expect(boSungDongThuHoi([{ ten_hang_muc: 'a' }], taoDong)).toHaveLength(1);
  });
});

describe('normalizeBcscKpiThuongToForm', () => {
  it('null / rỗng → preset mặc định', () => {
    expect(normalizeBcscKpiThuongToForm(null)).toHaveLength(BCSC_KPI_THUONG_PRESETS.length);
    expect(normalizeBcscKpiThuongToForm([])).toHaveLength(BCSC_KPI_THUONG_PRESETS.length);
  });
  it('phiếu DB 3 dòng → bổ sung dòng thu hồi, tiền thưởng ép số', () => {
    const out = normalizeBcscKpiThuongToForm([dbRow('x', '1500'), dbRow('y'), dbRow('z')]);
    expect(out).toHaveLength(4);
    expect(out[0].tien_thuong).toBe(1500);
    expect(out[3].ten_hang_muc).toBe('Tỷ lệ thu hồi');
  });
});
