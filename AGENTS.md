# AGENTS.md — farm-erp

Quy ước của repo này nằm ở **`CLAUDE.md`** (cùng thư mục). Đọc hết file đó trước khi sửa code.
File này chỉ trỏ đường, không chép lại nội dung — `CLAUDE.md` đổi thì không phải sửa ở đây.

Đọc thêm theo mảng đang sửa:

| Sửa file khớp | Đọc thêm |
| --- | --- |
| `components/shared/GenericTable.tsx`, `components/shared/HierarchyTable.tsx`, `components/shared/GenericToolbar.tsx`, `components/shared/DashboardToolbar.tsx`, `components/shared/ResponsiveFilterChips.tsx`, `components/shared/StatsToolbar.tsx`, `components/shared/FilterOverflowDropdown.tsx`, `components/ui/MobileFilterSheet.tsx`, `lib/table-core/**`, `lib/list-search-matcher.ts`, `lib/filter-chip-split.ts`, `store/createGenericStore.ts` | `.claude/rules/bang-va-toolbar-loc.md` |
| `features/**/services/*-list-query.ts`, `features/**/services/*-db.service.ts`, `lib/postgrest-search.ts`, `lib/postgrest-or-ilike.ts`, `lib/list-query-key.ts`, `features/quan-ly-nha-so-che/bao-cao-nhan-cong/**` | `.claude/rules/danh-sach-phan-trang-server.md` |
| `components/shared/phieu-in/**`, `lib/phieu-in/**`, `features/**/*PreviewPage.tsx`, `features/**/in-hang-loat.ts*` | `.claude/rules/phieu-in.md` |
| `features/tai-chinh/**` | `.claude/rules/so-quy-thu-chi.md` |

Lệnh chuẩn (dev, test, typecheck, build, DB) nằm ở bảng đầu `CLAUDE.md`.
