import { describe, expect, it, vi } from 'vitest';

// Hàm thuần không đụng DB; chặn lib/db (dựng PostgrestClient cần `window`).
vi.mock('./db', () => ({ db: {} }));

import { chunkBy, writeEachImportRow, INSERT_CHUNK } from './import-bulk';

describe('chunkBy', () => {
  it('chia đúng lô, lô cuối là phần dư', () => {
    expect(chunkBy([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it('mảng rỗng → không lô nào', () => {
    expect(chunkBy([], 500)).toEqual([]);
  });
  it('đúng bội số của size → không sinh lô rỗng', () => {
    expect(chunkBy([1, 2, 3, 4], 2)).toHaveLength(2);
  });
  it('size lớn hơn số phần tử → một lô', () => {
    expect(chunkBy([1, 2], INSERT_CHUNK)).toEqual([[1, 2]]);
  });
});

describe('writeEachImportRow', () => {
  const mk = (row: number, data: number) => ({ row, values: { a: row }, data });

  it('đếm số dòng tạo thành công', async () => {
    const r = await writeEachImportRow([mk(2, 1), mk(3, 2)], async () => undefined);
    expect(r).toEqual({ created: 2, errors: [] });
  });
  it('lỗi gắn đúng dòng Excel + dữ liệu gốc, các dòng sau vẫn chạy', async () => {
    const r = await writeEachImportRow([mk(2, 1), mk(3, 2), mk(4, 3)], async (d) => {
      if (d === 2) throw new Error('trùng mã');
    });
    expect(r.created).toBe(2);
    expect(r.errors).toEqual([{ row: 3, msg: 'trùng mã', values: { a: 3 } }]);
  });
  it('throw giá trị không phải Error vẫn thành chuỗi', async () => {
    const r = await writeEachImportRow([mk(2, 1)], async () => {
      throw 'lỗi chuỗi';
    });
    expect(r.errors[0].msg).toBe('lỗi chuỗi');
  });
  it('ghi tuần tự theo thứ tự đầu vào', async () => {
    const seen: number[] = [];
    await writeEachImportRow([mk(2, 10), mk(3, 20)], async (d) => {
      seen.push(d);
    });
    expect(seen).toEqual([10, 20]);
  });
});
