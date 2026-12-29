import React, { lazy, Suspense } from 'react';
import i18n from '../lib/i18n';
import {
  loadFeatureI18nForSubmenuSlug,
  wrapModuleImportWithFeatureI18n,
} from '../lib/feature-i18n';

const RAW_SUBMENU_MODULE_IMPORTS = {
  'thiet-lap-cong-luong': () => import('../features/hanh-chinh/thiet-lap-cong-luong'),
  'phieu-hanh-chinh': () => import('../features/hanh-chinh/phieu-hanh-chinh'),
  'diem-cong-tru': () => import('../features/hanh-chinh/diem-cong-tru'),
  'bang-luong': () => import('../features/hanh-chinh/bang-luong'),
  'cong-viec': () => import('../features/hanh-chinh/cong-viec'),
  'noi-quan-ly': () => import('../features/hanh-chinh/noi-quan-ly'),
  'thiet-lap-tai-san': () => import('../features/hanh-chinh/thiet-lap-tai-san'),
  'danh-sach-tai-san': () => import('../features/hanh-chinh/danh-muc-tai-san'),
  'cap-phat-thu-hoi': () => import('../features/hanh-chinh/cap-phat-thu-hoi'),
  'chi-phi-tai-san': () => import('../features/hanh-chinh/bao-tri-sua-chua'),
  'kiem-ke-tai-san': () => import('../features/hanh-chinh/kiem-ke-tai-san'),
  'khau-hao-tai-san': () => import('../features/hanh-chinh/khau-hao-tai-san'),
  'danh-muc-hang-hoa': () => import('../features/kho-van/danh-muc-hang-hoa'),
  'danh-muc-ke-toan': () => import('../features/kho-van/danh-muc-ke-toan'),
  'danh-sach-kho': () => import('../features/kho-van/danh-sach-kho'),
  'danh-sach-hang-hoa': () => import('../features/kho-van/danh-sach-hang-hoa'),
  'danh-sach-doi-tac': () => import('../features/kho-van/danh-sach-doi-tac'),
  'phieu-kho': () => import('../features/kho-van/phieu-kho'),
  'phieu-de-xuat-vat-tu': () => import('../features/kho-van/phieu-de-xuat-vat-tu'),
  'ton-kho': () => import('../features/kho-van/ton-kho'),
  'bao-cao-nhap-xuat-ton': () => import('../features/kho-van/bao-cao-nhap-xuat-ton'),
  'kiem-ke-kho': () => import('../features/kho-van/kiem-ke-kho'),
  'don-dat-hang': () => import('../features/mua-hang/don-dat-hang'),
  'thiet-lap-de-xuat-vat-tu': () => import('../features/mua-hang/thiet-lap-de-xuat-vat-tu'),
  'thanh-toan-doi-tac': () => import('../features/mua-hang/thanh-toan-doi-tac'),
  'quan-ly-hop-dong': () => import('../features/mua-hang/quan-ly-hop-dong'),
  'bao-cao-de-xuat-vat-tu': () => import('../features/mua-hang/bao-cao-de-xuat-vat-tu'),
  'giam-sat-chat-luong': () => import('../features/quan-ly-nha-so-che/giam-sat-chat-luong'),
  'dang-ky-nhan-hang': () => import('../features/quan-ly-nha-so-che/dang-ky-nhan-hang'),
  'dang-ky-tham-quan': () => import('../features/quan-ly-nha-so-che/dang-ky-tham-quan'),
  'nhat-ky-pha-phen': () => import('../features/quan-ly-nha-so-che/nhat-ky-pha-phen'),
  'nhat-ky-phun-cui': () => import('../features/quan-ly-nha-so-che/nhat-ky-phun-cui'),
  'danh-gia-dau-vao': () => import('../features/quan-ly-nha-so-che/danh-gia-dau-vao'),
  'phan-anh-khach-hang': () => import('../features/quan-ly-nha-so-che/phan-anh-khach-hang'),
  'thu-hoach': () => import('../features/quan-ly-nha-so-che/thu-hoach'),
  'bao-cao-nhan-cong': () => import('../features/quan-ly-nha-so-che/bao-cao-nhan-cong'),
  'kpi-giam-sat': () => import('../features/quan-ly-nha-so-che/kpi-giam-sat'),
  'kpi-audit': () => import('../features/quan-ly-nha-so-che/kpi-audit'),
  'bao-cao-so-che': () => import('../features/quan-ly-nha-so-che/bao-cao-so-che'),
  'du-bao-sl-dong-thung': () => import('../features/quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  'tien-do-xuat-cont': () => import('../features/quan-ly-nha-so-che/tien-do-xuat-cont'),
  'thong-ke-san-xuat': () => import('../features/quan-ly-nha-so-che/thong-ke-san-xuat'),
  'tang-ca': () => import('../features/quan-ly-nha-so-che/tang-ca'),
  'checklist-ban-giao': () => import('../features/quan-ly-nha-so-che/checklist-ban-giao'),
  'checklist-mau': () => import('../features/quan-ly-nha-so-che/checklist-mau'),
  'bao-duong-thiet-bi': () => import('../features/quan-ly-nha-so-che/bao-duong-thiet-bi'),
  'hang-hoa-phan-thuoc': () => import('../features/quan-ly-nha-so-che/hang-hoa-phan-thuoc'),
  'de-xuat-mua-hang': () => import('../features/quan-ly-nha-so-che/de-xuat-mua-hang'),
  'thiet-lap-de-xuat-mua-hang': () => import('../features/quan-ly-nha-so-che/thiet-lap-de-xuat-mua-hang'),
  'phieu-kho-phan-thuoc': () => import('../features/quan-ly-nha-so-che/phieu-kho-phan-thuoc'),
  'kiem-ke-kho-phan-thuoc': () => import('../features/quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc'),
  'ton-kho-phan-thuoc': () => import('../features/quan-ly-nha-so-che/ton-kho-phan-thuoc'),
  'dinh-bien-vat-tu': () => import('../features/quan-ly-nha-so-che/dinh-bien-vat-tu'),
  'thiet-lap-quy': () => import('../features/tai-chinh/thiet-lap-quy'),
  'thu-chi-quy': () => import('../features/tai-chinh/thu-chi-quy'),
  'thong-ke-quy': () => import('../features/tai-chinh/thong-ke-quy'),
} as const;

/** Hàm import thuần — dùng cho prefetch (hover) trước khi React.lazy chạy. */
export const SUBMENU_MODULE_IMPORTS = Object.fromEntries(
  Object.entries(RAW_SUBMENU_MODULE_IMPORTS).map(([slug, loader]) => [
    slug,
    wrapModuleImportWithFeatureI18n(slug, loader),
  ])
) as {
  [K in keyof typeof RAW_SUBMENU_MODULE_IMPORTS]: (typeof RAW_SUBMENU_MODULE_IMPORTS)[K];
};

export type SubmenuLazySlug = keyof typeof SUBMENU_MODULE_IMPORTS;

/** Prefetch chunk JS + locale feature của một module (gọi khi hover / focus vào thẻ). */
export function prefetchSubmenuModuleSlug(slug: string): void {
  const fn = SUBMENU_MODULE_IMPORTS[slug as SubmenuLazySlug];
  if (fn) void fn();
  void loadFeatureI18nForSubmenuSlug(slug);
}

const DASHBOARD_IMPORTS = {
  '/hanh-chinh': () => import('./dashboards/HanhChinhDashboard'),
  '/mua-hang': () => import('./dashboards/MuaHangDashboard'),
  '/quan-ly-nha-so-che': () => import('./dashboards/QuanLyNhaSoCheDashboard'),
  '/phan-thuoc': () => import('./dashboards/PhanThuocDashboard'),
  '/tai-chinh': () => import('./dashboards/TaiChinhDashboard'),
} as const;

export function prefetchSubmenuDashboardForBase(basePath: keyof typeof DASHBOARD_IMPORTS): void {
  void DASHBOARD_IMPORTS[basePath]();
}

/** Skeleton full vùng nội dung — cảm giác đã chuyển trang ngay (không chỉ spinner nhỏ). */
export const SubmenuChunkFallback = () => (
  <div
    className="flex flex-col min-h-[calc(100dvh-7rem)] w-full animate-in fade-in duration-150"
    aria-busy="true"
    aria-label={i18n.t('common.openingModule')}
  >
    <div className="shrink-0 h-10 w-48 max-w-[60%] rounded-lg bg-muted/80 animate-pulse mb-6" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1 content-start">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="rounded-xl border border-border/60 bg-card p-4 space-y-3">
          <div className="h-11 w-11 rounded-xl bg-muted animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-muted/90 animate-pulse" />
          <div className="h-3 w-full rounded bg-muted/70 animate-pulse" />
          <div className="h-3 w-5/6 rounded bg-muted/60 animate-pulse" />
        </div>
      ))}
    </div>
  </div>
);

export const LazyHanhChinhDashboard = lazy(() => import('./dashboards/HanhChinhDashboard'));
export const LazyMuaHangDashboard = lazy(() => import('./dashboards/MuaHangDashboard'));
export const LazyQuanLyNhaSoCheDashboard = lazy(() => import('./dashboards/QuanLyNhaSoCheDashboard'));
export const LazyPhanThuocDashboard = lazy(() => import('./dashboards/PhanThuocDashboard'));
export const LazyTaiChinhDashboard = lazy(() => import('./dashboards/TaiChinhDashboard'));

export const SUBMENU_MODULE_LAZY = Object.fromEntries(
  (Object.entries(SUBMENU_MODULE_IMPORTS) as [SubmenuLazySlug, (typeof SUBMENU_MODULE_IMPORTS)[SubmenuLazySlug]][]).map(
    ([k, loader]) => [k, lazy(loader)]
  )
) as { [K in SubmenuLazySlug]: React.LazyExoticComponent<React.FC> };

export function renderLazySubmenuModule(slug: string): React.ReactNode {
  const Comp = SUBMENU_MODULE_LAZY[slug as SubmenuLazySlug];
  if (!Comp) return null;
  return (
    <Suspense fallback={<SubmenuChunkFallback />}>
      <Comp />
    </Suspense>
  );
}
