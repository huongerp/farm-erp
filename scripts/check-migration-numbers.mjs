#!/usr/bin/env node
// Chặn hai migration mới trùng số trong docs/migrations/ (NNN-<mo-ta>.sql).
// Các số trùng cũ đã chạy trên VPS thì không đổi tên được nữa → liệt kê ở DA_TRUNG_TU_TRUOC.
// Chạy kèm `npm run lint`.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DA_TRUNG_TU_TRUOC = new Set(['016', '064', '071', '073', '074', '099', '101', '106', '118']);

const thuMuc = fileURLToPath(new URL('../docs/migrations/', import.meta.url));
const theoSo = new Map();
for (const ten of readdirSync(thuMuc)) {
  if (!ten.endsWith('.sql')) continue;
  const m = /^(\d{3})-/.exec(ten);
  if (!m) {
    console.error(`✖ migration sai tên (cần NNN-<mo-ta>.sql): ${ten}`);
    process.exitCode = 1;
    continue;
  }
  const ds = theoSo.get(m[1]) ?? [];
  ds.push(ten);
  theoSo.set(m[1], ds);
}

for (const [so, ds] of theoSo) {
  if (ds.length > 1 && !DA_TRUNG_TU_TRUOC.has(so)) {
    console.error(`✖ trùng số migration ${so}: ${ds.join(', ')} — đổi số file mới thành số kế tiếp.`);
    process.exitCode = 1;
  }
}
