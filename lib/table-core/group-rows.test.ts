import { describe, expect, it } from 'vitest';

import {
  buildGroupTree,
  collectGroupRows,
  findGroupNode,
  flattenGroupPanel,
  flattenGroupTree,
  type GroupLevelSpec,
  type GroupNode,
} from './group-rows';

interface NV {
  id: string;
  phong: string;
  phongTen: string;
  cap: string;
}

const NHAN_SU: NV[] = [
  { id: '1', phong: 'KT', phongTen: 'Kỹ thuật', cap: 'TP' },
  { id: '2', phong: 'KT', phongTen: 'Kỹ thuật', cap: 'TP' },
  { id: '3', phong: 'KT', phongTen: 'Kỹ thuật', cap: 'NV' },
  { id: '4', phong: 'KD', phongTen: 'Kinh doanh', cap: 'NV' },
  { id: '5', phong: '', phongTen: '', cap: 'NV' },
];

const theoPhong: GroupLevelSpec<NV> = {
  keyOf: (r) => ({ key: r.phong, label: r.phongTen || '(Trống)' }),
};
const theoCap: GroupLevelSpec<NV> = {
  keyOf: (r) => ({ key: r.cap, label: r.cap }),
};

/** Mọi nút của cây, theo thứ tự duyệt trước. */
function moiNut<T>(nodes: readonly GroupNode<T>[]): GroupNode<T>[] {
  return nodes.flatMap((n) => [n, ...moiNut(n.children)]);
}

describe('buildGroupTree', () => {
  it('một cấp: mỗi giá trị một nhóm, tổng count bằng số bản ghi', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong]);
    expect(cay).toHaveLength(3);
    expect(cay.reduce((s, n) => s + n.count, 0)).toBe(NHAN_SU.length);
    expect(cay.flatMap((n) => n.rows)).toHaveLength(NHAN_SU.length);
  });

  it('count của nút cha là tổng bản ghi CẢ NHÁNH, không phải số con', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong, theoCap]);
    const kt = cay.find((n) => n.key === 'KT');
    expect(kt?.children).toHaveLength(2); // TP, NV
    expect(kt?.count).toBe(3); // ba người, không phải hai nhóm con
  });

  it('nhóm "(Trống)" xếp cuối ở mọi cấp', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong]);
    expect(cay.at(-1)?.key).toBe('');

    // Cấp 2 cũng vậy: thêm một người không có cấp bậc trong phòng KT.
    const themTrong = [...NHAN_SU, { id: '6', phong: 'KT', phongTen: 'Kỹ thuật', cap: '' }];
    const kt = buildGroupTree(themTrong, [theoPhong, theoCap]).find((n) => n.key === 'KT');
    expect(kt?.children.at(-1)?.key).toBe('');
  });

  it('hai khoá khác nhau nhưng TRÙNG NHÃN vẫn là hai nhóm riêng', () => {
    // Hai phòng ban cùng tên là chuyện có thật; gộp theo nhãn sẽ nhập chúng làm một.
    const rows: NV[] = [
      { id: '1', phong: 'A', phongTen: 'Kinh doanh', cap: 'NV' },
      { id: '2', phong: 'B', phongTen: 'Kinh doanh', cap: 'NV' },
    ];
    const cay = buildGroupTree(rows, [theoPhong]);
    expect(cay).toHaveLength(2);
    expect(new Set(cay.map((n) => n.path)).size).toBe(2);
  });

  it('có `order` thì theo đúng thứ tự đó, khoá lạ xuống sau', () => {
    const cay = buildGroupTree(NHAN_SU, [
      { ...theoCap, order: ['NV', 'TP'] },
    ]);
    expect(cay.map((n) => n.key)).toEqual(['NV', 'TP']);

    const coLa = buildGroupTree(NHAN_SU, [{ ...theoCap, order: ['TP'] }]);
    expect(coLa.map((n) => n.key)).toEqual(['TP', 'NV']);
  });

  it('không có `order` thì sắp theo nhãn tiếng Việt', () => {
    const rows: NV[] = [
      { id: '1', phong: 'c', phongTen: 'Đà Nẵng', cap: 'NV' },
      { id: '2', phong: 'a', phongTen: 'An Giang', cap: 'NV' },
      { id: '3', phong: 'b', phongTen: 'Hà Nội', cap: 'NV' },
    ];
    expect(buildGroupTree(rows, [theoPhong]).map((n) => n.label)).toEqual([
      'An Giang',
      'Đà Nẵng',
      'Hà Nội',
    ]);
  });

  it('khoá chứa dấu / không làm hai nhánh đụng path nhau', () => {
    const rows: NV[] = [
      { id: '1', phong: 'a/b', phongTen: 'A trên B', cap: 'x' },
      { id: '2', phong: 'a', phongTen: 'A', cap: 'b' },
    ];
    const paths = moiNut(buildGroupTree(rows, [theoPhong, theoCap])).map((n) => n.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('không cấp nào thì không gộp gì', () => {
    expect(buildGroupTree(NHAN_SU, [])).toEqual([]);
  });

  it('giữ nguyên thứ tự dòng bên trong một nhóm', () => {
    const daoNguoc = [...NHAN_SU].reverse();
    const kt = buildGroupTree(daoNguoc, [theoPhong]).find((n) => n.key === 'KT');
    expect(kt?.rows.map((r) => r.id)).toEqual(['3', '2', '1']);
  });
});

describe('flattenGroupTree', () => {
  it('phát đủ hàng nhóm lẫn hàng dữ liệu', () => {
    const { rows, dataCount } = flattenGroupTree(buildGroupTree(NHAN_SU, [theoPhong]));
    expect(dataCount).toBe(NHAN_SU.length);
    expect(rows.filter((r) => r.kind === 'group')).toHaveLength(3);
    expect(rows.filter((r) => r.kind === 'data')).toHaveLength(NHAN_SU.length);
  });

  it('thu một nhánh thì dataCount giảm đúng bằng count của nhánh đó', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong, theoCap]);
    const kt = cay.find((n) => n.key === 'KT');
    const { rows, dataCount } = flattenGroupTree(cay, {
      isCollapsed: (p) => p === kt?.path,
    });
    expect(dataCount).toBe(NHAN_SU.length - (kt?.count ?? 0));
    // Hàng tiêu đề của nhánh bị thu vẫn còn — để còn chỗ bấm mở lại.
    expect(rows.some((r) => r.kind === 'group' && r.node.path === kt?.path)).toBe(true);
    // Nhưng con của nó thì không.
    expect(rows.some((r) => r.kind === 'group' && r.node.level === 1 && r.node.path.startsWith(`${kt?.path}/`))).toBe(false);
  });

  it('hàng nhóm luôn đứng trước dòng của chính nó', () => {
    const { rows } = flattenGroupTree(buildGroupTree(NHAN_SU, [theoPhong]));
    expect(rows[0]?.kind).toBe('group');
  });
});

describe('flattenGroupPanel', () => {
  it('chưa mở gì thì chỉ có cấp ngoài cùng', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong, theoCap]);
    const panel = flattenGroupPanel(cay, new Set());
    expect(panel).toHaveLength(3);
    expect(panel.every((r) => r.node.level === 0)).toBe(true);
    expect(panel.find((r) => r.node.key === 'KT')?.hasChildren).toBe(true);
  });

  it('mở một nhánh thì chỉ nhánh đó sổ con', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong, theoCap]);
    const kt = cay.find((n) => n.key === 'KT');
    const panel = flattenGroupPanel(cay, new Set([kt?.path ?? '']));
    const con = panel.filter((r) => r.node.level === 1);
    expect(con).toHaveLength(2);
    expect(con.every((r) => r.node.path.startsWith(`${kt?.path}/`))).toBe(true);
  });
});

describe('findGroupNode / collectGroupRows', () => {
  it('path không tồn tại trả null', () => {
    expect(findGroupNode(buildGroupTree(NHAN_SU, [theoPhong]), 'khong-co')).toBeNull();
  });

  it('tìm được nút ở cấp sâu', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong, theoCap]);
    const kt = cay.find((n) => n.key === 'KT');
    const tp = kt?.children.find((n) => n.key === 'TP');
    expect(findGroupNode(cay, tp?.path ?? '')?.key).toBe('TP');
  });

  it('gom đủ bản ghi dưới một nút trong', () => {
    const cay = buildGroupTree(NHAN_SU, [theoPhong, theoCap]);
    const kt = cay.find((n) => n.key === 'KT');
    expect(collectGroupRows(kt as GroupNode<NV>).map((r) => r.id).sort()).toEqual(['1', '2', '3']);
  });
});
