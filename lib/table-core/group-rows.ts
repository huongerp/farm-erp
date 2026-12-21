/**
 * Gộp nhóm cho bảng danh sách: danh sách phẳng → cây nhóm → danh sách phẳng
 * có xen hàng nhóm. Thuần, không React, nhận sẵn hàm `keyOf` đã bind.
 */

export const MAX_GROUP_LEVELS = 3;

function noiPath(prefix: string, key: string): string {
  const doan = encodeURIComponent(key);
  return prefix ? `${prefix}/${doan}` : doan;
}

export interface GroupNode<T> {
  path: string;
  key: string;
  label: string;
  level: number;
  count: number;
  children: GroupNode<T>[];
  rows: T[];
}

export interface GroupKeyLabel {
  key: string;
  label: string;
}

export interface GroupLevelSpec<T> {
  keyOf: (row: T) => GroupKeyLabel;
  order?: readonly string[];
}

interface NodeDang<T> {
  key: string;
  label: string;
  rows: T[];
  con: Map<string, NodeDang<T>>;
}

function taoNode<T>(key: string, label: string): NodeDang<T> {
  return { key, label, rows: [], con: new Map() };
}

function sapXep<T>(nodes: NodeDang<T>[], order?: readonly string[]): NodeDang<T>[] {
  return [...nodes].sort((a, b) => {
    if (a.key === '' || b.key === '') return a.key === '' ? (b.key === '' ? 0 : 1) : -1;
    if (order?.length) {
      const ia = order.indexOf(a.key);
      const ib = order.indexOf(b.key);
      if (ia !== -1 || ib !== -1) return ia === -1 ? 1 : ib === -1 ? -1 : ia - ib;
    }
    return a.label.localeCompare(b.label, 'vi');
  });
}

function dungCay<T>(
  dang: NodeDang<T>[],
  levels: readonly GroupLevelSpec<T>[],
  level: number,
  prefix: string
): GroupNode<T>[] {
  return sapXep(dang, levels[level]?.order).map((n) => {
    const path = noiPath(prefix, n.key);
    const laLa = level === levels.length - 1;
    const children = laLa ? [] : dungCay([...n.con.values()], levels, level + 1, path);
    return {
      path,
      key: n.key,
      label: n.label,
      level,
      count: laLa ? n.rows.length : children.reduce((s, c) => s + c.count, 0),
      children,
      rows: laLa ? n.rows : [],
    };
  });
}

export function buildGroupTree<T>(
  rows: readonly T[],
  levels: readonly GroupLevelSpec<T>[]
): GroupNode<T>[] {
  if (levels.length === 0) return [];

  const goc = new Map<string, NodeDang<T>>();
  for (const row of rows) {
    let muc = goc;
    let node: NodeDang<T> | undefined;
    for (const level of levels) {
      const { key, label } = level.keyOf(row);
      node = muc.get(key);
      if (!node) {
        node = taoNode<T>(key, label);
        muc.set(key, node);
      }
      muc = node.con;
    }
    node?.rows.push(row);
  }

  return dungCay([...goc.values()], levels, 0, '');
}

export type GroupedRow<T> = { kind: 'group'; node: GroupNode<T> } | { kind: 'data'; row: T };

export interface FlattenOptions {
  isCollapsed?: (path: string) => boolean;
}

export function flattenGroupTree<T>(
  nodes: readonly GroupNode<T>[],
  opts: FlattenOptions = {}
): { rows: GroupedRow<T>[]; dataCount: number } {
  const rows: GroupedRow<T>[] = [];
  let dataCount = 0;

  const duyet = (ds: readonly GroupNode<T>[]): void => {
    for (const node of ds) {
      rows.push({ kind: 'group', node });
      if (opts.isCollapsed?.(node.path)) continue;
      for (const row of node.rows) {
        rows.push({ kind: 'data', row });
        dataCount += 1;
      }
      duyet(node.children);
    }
  };

  duyet(nodes);
  return { rows, dataCount };
}

export interface PanelRow<T> {
  node: GroupNode<T>;
  hasChildren: boolean;
}

export function flattenGroupPanel<T>(
  nodes: readonly GroupNode<T>[],
  expanded: ReadonlySet<string>
): PanelRow<T>[] {
  const out: PanelRow<T>[] = [];
  const duyet = (ds: readonly GroupNode<T>[]): void => {
    for (const node of ds) {
      out.push({ node, hasChildren: node.children.length > 0 });
      if (node.children.length > 0 && expanded.has(node.path)) duyet(node.children);
    }
  };
  duyet(nodes);
  return out;
}

export function findGroupNode<T>(nodes: readonly GroupNode<T>[], path: string): GroupNode<T> | null {
  for (const node of nodes) {
    if (node.path === path) return node;
    if (path.startsWith(`${node.path}/`)) {
      const trong = findGroupNode(node.children, path);
      if (trong) return trong;
    }
  }
  return null;
}

export function collectGroupRows<T>(node: GroupNode<T>): T[] {
  if (node.children.length === 0) return [...node.rows];
  return node.children.flatMap(collectGroupRows);
}
