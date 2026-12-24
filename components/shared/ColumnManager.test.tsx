import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ColumnConfig } from '../../store/createGenericStore';
import ColumnManager from './ColumnManager';

const COT: ColumnConfig[] = [
  { id: 'so_phieu', label: 'Số phiếu', visible: true, order: 0 },
  { id: 'ngay', label: 'Ngày', visible: false, order: 1 },
];

describe('ColumnManager', () => {
  // Bug 24/12/2026: selector trả `?? []` mới mỗi lần → lặp render vô hạn, sập trang khi bấm Tuỳ chọn cột.
  it('mở được ở bảng chưa từng lưu gộp nhóm', () => {
    render(
      <ColumnManager columns={COT} onToggleColumn={vi.fn()} onReorderColumns={vi.fn()} onResetColumns={vi.fn()} />
    );
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });
});
