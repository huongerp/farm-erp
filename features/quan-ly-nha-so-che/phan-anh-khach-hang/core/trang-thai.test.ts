import { describe, expect, it } from 'vitest';
import { cacTrangThaiDich, daKhoa, duocChuyen, quyenCanDeChuyen, suaDuocNoiDung, xoaDuoc } from './trang-thai';

const SUA = { canUpdate: true, canApprove: false, canAdmin: false };
const DUYET = { canUpdate: false, canApprove: true, canAdmin: false };
const QT = { canUpdate: false, canApprove: false, canAdmin: true };

describe('quyenCanDeChuyen — khớp trigger fn_pakh_kiem_sua (migration 114)', () => {
  it('tiến được nhảy bước; đích ≥ đã chốt cần duyệt', () => {
    expect(quyenCanDeChuyen('moi_tiep_nhan', 'dang_dieu_tra')).toBe('update');
    expect(quyenCanDeChuyen('moi_tiep_nhan', 'da_chot_boi_thuong')).toBe('approve');
    expect(quyenCanDeChuyen('dang_dieu_tra', 'hoan_tat')).toBe('approve');
  });

  it('lùi đúng 1 bước; từ hoàn tất cần quản trị', () => {
    expect(quyenCanDeChuyen('dang_dieu_tra', 'moi_tiep_nhan')).toBe('update');
    expect(quyenCanDeChuyen('da_chot_boi_thuong', 'dang_dieu_tra')).toBe('approve');
    expect(quyenCanDeChuyen('hoan_tat', 'da_chot_boi_thuong')).toBe('admin');
    expect(quyenCanDeChuyen('da_chot_boi_thuong', 'moi_tiep_nhan')).toBeNull();
    expect(quyenCanDeChuyen('hoan_tat', 'hoan_tat')).toBeNull();
  });
});

describe('cacTrangThaiDich', () => {
  it('người chỉ có quyền sửa: chỉ qua lại giữa mới tiếp nhận ↔ đang điều tra', () => {
    expect(cacTrangThaiDich('moi_tiep_nhan', SUA)).toEqual(['dang_dieu_tra']);
    expect(cacTrangThaiDich('da_chot_boi_thuong', SUA)).toEqual([]);
  });

  it('người duyệt chốt / hoàn tất / mở lại vụ đã chốt, không mở lại vụ hoàn tất', () => {
    expect(cacTrangThaiDich('dang_dieu_tra', DUYET)).toEqual(['moi_tiep_nhan', 'da_chot_boi_thuong', 'hoan_tat']);
    expect(cacTrangThaiDich('hoan_tat', DUYET)).toEqual([]);
    expect(duocChuyen('hoan_tat', 'da_chot_boi_thuong', QT)).toBe(true);
  });
});

describe('khoá sửa / xoá', () => {
  it('đã chốt trở đi khoá nội dung, trừ quản trị', () => {
    expect(daKhoa('dang_dieu_tra')).toBe(false);
    expect(daKhoa('da_chot_boi_thuong')).toBe(true);
    expect(suaDuocNoiDung('da_chot_boi_thuong', DUYET)).toBe(false);
    expect(suaDuocNoiDung('hoan_tat', QT)).toBe(true);
    expect(suaDuocNoiDung('dang_dieu_tra', SUA)).toBe(true);
  });

  it('chỉ xoá vụ mới tiếp nhận (quản trị xoá mọi lúc)', () => {
    expect(xoaDuoc('moi_tiep_nhan', true, false)).toBe(true);
    expect(xoaDuoc('dang_dieu_tra', true, false)).toBe(false);
    expect(xoaDuoc('hoan_tat', false, true)).toBe(true);
  });
});
