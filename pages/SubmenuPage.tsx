import React, { Suspense } from 'react';
import { useParams, useLocation, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '../components/shared/ErrorBoundary';
import ModulePermissionGuard from '../components/shared/ModulePermissionGuard';
import { getPermissionModuleId, getAllPermissionModules } from '../features/he-thong/phan-quyen/core/permission-modules-config';
import SubmenuPlaceholder from '../components/placeholder/SubmenuPlaceholder';
import ModulePlaceholder from '../components/placeholder/ModulePlaceholder';
import TrangTrangThai from '../components/shared/TrangTrangThai';
import {
  LazyHanhChinhDashboard,
  LazyMuaHangDashboard,
  LazyQuanLyNhaSoCheDashboard,
  LazyPhanThuocDashboard,
  LazyTaiChinhDashboard,
  renderLazySubmenuModule,
  SubmenuChunkFallback,
} from './submenu-lazy-registry';
import { SUBMENU_PATHS, SIDEBAR_MENU } from '../lib/sidebar-menu';
import { HANH_CHINH_MODULE_SLUGS } from '../lib/hanh-chinh-menu';
import { getQuanLyNhaSoCheModuleTitleKeyBySlug, QUAN_LY_NHA_SO_CHE_MODULE_SLUGS } from '../lib/quan-ly-nha-so-che-menu';
import { getTaiChinhModuleTitleKeyBySlug, TAI_CHINH_MODULE_SLUGS } from '../lib/tai-chinh-menu';
import { PHAN_THUOC_MODULE_SLUGS } from '../lib/phan-thuoc-menu';
import { KhoBienTheProvider } from '../features/quan-ly-nha-so-che/kho-bien-the/KhoBienTheProvider';
import { BIEN_THE_PHAN_THUOC } from '../features/quan-ly-nha-so-che/kho-bien-the/bien-the';

const PATH_TO_BREADCRUMB_KEY: Record<string, string> = {
  '/hanh-chinh': 'breadcrumb.hanhChinh',
  '/mua-hang': 'breadcrumb.muaHang',
  '/quan-ly-nha-so-che': 'breadcrumb.quanLyNhaSoChe',
  '/phan-thuoc': 'breadcrumb.phanThuoc',
  '/tai-chinh': 'breadcrumb.taiChinh',
  '/kho-van': 'breadcrumb.khoVan',
};

function getMenuIcon(path: string) {
  return SIDEBAR_MENU.find((m) => m.path === path)?.icon;
}

const PERMISSION_MODULE_IDS = new Set(getAllPermissionModules().map((m) => m.id));

function wrapWithPermission(basePath: string, slug: string, node: React.ReactNode): React.ReactNode {
  const id = getPermissionModuleId(basePath, slug);
  if (!PERMISSION_MODULE_IDS.has(id)) return node;
  return <ModulePermissionGuard moduleId={id}>{node}</ModulePermissionGuard>;
}

const SubmenuPage: React.FC = () => {
  const { t } = useTranslation();
  const { moduleId } = useParams<{ moduleId?: string }>();
  const location = useLocation();
  const pathname = location.pathname;
  const basePath = SUBMENU_PATHS.find((p) => pathname === p || pathname.startsWith(p + '/'));
  const titleKey = basePath ? PATH_TO_BREADCRUMB_KEY[basePath] : null;
  const title = titleKey ? t(titleKey) : pathname;
  const icon = basePath ? getMenuIcon(basePath) : undefined;

  if (basePath === '/hanh-chinh' && !moduleId) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<SubmenuChunkFallback />}>
          <LazyHanhChinhDashboard />
        </Suspense>
      </ErrorBoundary>
    );
  }
  if (basePath === '/mua-hang' && !moduleId) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<SubmenuChunkFallback />}>
          <LazyMuaHangDashboard />
        </Suspense>
      </ErrorBoundary>
    );
  }
  if (basePath === '/quan-ly-nha-so-che' && !moduleId) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<SubmenuChunkFallback />}>
          <LazyQuanLyNhaSoCheDashboard />
        </Suspense>
      </ErrorBoundary>
    );
  }
  if (basePath === '/phan-thuoc' && !moduleId) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<SubmenuChunkFallback />}>
          <LazyPhanThuocDashboard />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (basePath === '/tai-chinh' && !moduleId) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<SubmenuChunkFallback />}>
          <LazyTaiChinhDashboard />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (moduleId) {
    const decodedSlug = decodeURIComponent(moduleId);

    if ((basePath === '/kho-van' || basePath === '/mua-hang') && decodedSlug === 'danh-sach-nha-cung-cap') {
      return <Navigate to="/mua-hang/danh-sach-doi-tac" replace />;
    }
    if (basePath === '/hanh-chinh') {
      if (decodedSlug === 'giao-viec' || decodedSlug === 'theo-doi-tien-do') {
        return <Navigate to="/hanh-chinh/cong-viec" replace />;
      }
    }
    if (basePath === '/quan-ly-nha-so-che' && decodedSlug === 'thuong-kpi') {
      return <Navigate to="/quan-ly-nha-so-che" replace />;
    }
    if (basePath === '/quan-ly-nha-so-che' && QUAN_LY_NHA_SO_CHE_MODULE_SLUGS.includes(decodedSlug)) {
      if (decodedSlug === 'checklist-ban-giao' || decodedSlug === 'checklist-mau' || decodedSlug === 'bao-duong-thiet-bi') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule(decodedSlug)}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'giam-sat-chat-luong') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('giam-sat-chat-luong')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'dang-ky-nhan-hang') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('dang-ky-nhan-hang')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'dang-ky-tham-quan') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('dang-ky-tham-quan')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'nhat-ky-pha-phen' || decodedSlug === 'nhat-ky-phun-cui') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule(decodedSlug)}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'danh-gia-dau-vao') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('danh-gia-dau-vao')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'thu-hoach') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('thu-hoach')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'bao-cao-nhan-cong') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('bao-cao-nhan-cong')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'bao-cao-so-che') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('bao-cao-so-che')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'du-bao-sl-dong-thung') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('du-bao-sl-dong-thung')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'thong-ke-san-xuat') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('thong-ke-san-xuat')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'hang-hoa-phan-thuoc') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('hang-hoa-phan-thuoc')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'de-xuat-mua-hang') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('de-xuat-mua-hang')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'thiet-lap-de-xuat-mua-hang') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('thiet-lap-de-xuat-mua-hang')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'phieu-kho-phan-thuoc') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('phieu-kho-phan-thuoc')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'kiem-ke-kho-phan-thuoc') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('kiem-ke-kho-phan-thuoc')}</ErrorBoundary>
        ));
      }
      if (decodedSlug === 'ton-kho-phan-thuoc') {
        return wrapWithPermission(basePath ?? '', decodedSlug, (
          <ErrorBoundary>{renderLazySubmenuModule('ton-kho-phan-thuoc')}</ErrorBoundary>
        ));
      }
      const farmTitle = t(getQuanLyNhaSoCheModuleTitleKeyBySlug(decodedSlug));
      return wrapWithPermission(basePath ?? '', decodedSlug, (
        <ErrorBoundary>
          <ModulePlaceholder
            submenuPath={basePath ?? '/'}
            submenuTitle={title}
            moduleTitle={farmTitle}
            icon={icon}
          />
        </ErrorBoundary>
      ));
    }
    // Phân thuốc: cùng component module kho của Nhà sơ chế, chạy biến thể phan-thuoc (bảng fp_pt_*).
    if (basePath === '/phan-thuoc' && PHAN_THUOC_MODULE_SLUGS.includes(decodedSlug)) {
      return wrapWithPermission(basePath, decodedSlug, (
        <KhoBienTheProvider value={BIEN_THE_PHAN_THUOC}>
          <ErrorBoundary>{renderLazySubmenuModule(decodedSlug)}</ErrorBoundary>
        </KhoBienTheProvider>
      ));
    }
    if (basePath === '/tai-chinh' && TAI_CHINH_MODULE_SLUGS.includes(decodedSlug)) {
      const body = renderLazySubmenuModule(decodedSlug);
      if (body) {
        return wrapWithPermission(basePath, decodedSlug, <ErrorBoundary>{body}</ErrorBoundary>);
      }
      const taiChinhTitle = t(getTaiChinhModuleTitleKeyBySlug(decodedSlug));
      return wrapWithPermission(basePath, decodedSlug, (
        <ErrorBoundary>
          <ModulePlaceholder
            submenuPath={basePath}
            submenuTitle={title}
            moduleTitle={taiChinhTitle}
            icon={icon}
          />
        </ErrorBoundary>
      ));
    }
    if (basePath === '/hanh-chinh' && HANH_CHINH_MODULE_SLUGS.includes(decodedSlug)) {
      const wrapLazy = () => (
        <ErrorBoundary>{renderLazySubmenuModule(decodedSlug)}</ErrorBoundary>
      );
      if (decodedSlug === 'thiet-lap-cong-luong') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'phieu-hanh-chinh') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'diem-cong-tru') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'bang-luong') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'cong-viec') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'cong-viec-cua-toi' || decodedSlug === 'cong-viec-toi-quan-ly') {
        const search = location.search || '';
        return <Navigate to={`/hanh-chinh/cong-viec${search}`} replace />;
      }
      if (decodedSlug === 'noi-quan-ly') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'thiet-lap-tai-san') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'danh-sach-tai-san') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'cap-phat-thu-hoi') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'chi-phi-tai-san') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'kiem-ke-tai-san') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
      if (decodedSlug === 'khau-hao-tai-san') {
        return wrapWithPermission(basePath ?? '', decodedSlug, wrapLazy());
      }
    }
    const isKhoVanModule =
      decodedSlug === 'danh-muc-hang-hoa' ||
      decodedSlug === 'danh-sach-kho' ||
      decodedSlug === 'danh-muc-ke-toan' ||
      decodedSlug === 'danh-sach-hang-hoa' ||
      decodedSlug === 'danh-sach-doi-tac' ||
      decodedSlug === 'phieu-kho' ||
      decodedSlug === 'phieu-de-xuat-vat-tu' ||
      decodedSlug === 'ton-kho' ||
      decodedSlug === 'bao-cao-nhap-xuat-ton' ||
      decodedSlug === 'kiem-ke-kho';
    if ((basePath === '/kho-van' || basePath === '/mua-hang') && isKhoVanModule) {
      const wrap = (node: React.ReactNode) => wrapWithPermission(basePath === '/kho-van' ? '/kho-van' : '/mua-hang', decodedSlug, node);
      const body = renderLazySubmenuModule(decodedSlug);
      if (body) {
        return wrap(<ErrorBoundary>{body}</ErrorBoundary>);
      }
    }
    if (basePath === '/mua-hang' && decodedSlug === 'don-dat-hang') {
      return wrapWithPermission(basePath ?? '', decodedSlug, (
        <ErrorBoundary>{renderLazySubmenuModule('don-dat-hang')}</ErrorBoundary>
      ));
    }
    if (basePath === '/mua-hang' && decodedSlug === 'thiet-lap-de-xuat-vat-tu') {
      return wrapWithPermission(basePath ?? '', decodedSlug, (
        <ErrorBoundary>{renderLazySubmenuModule('thiet-lap-de-xuat-vat-tu')}</ErrorBoundary>
      ));
    }
    if (basePath === '/mua-hang' && decodedSlug === 'thanh-toan-doi-tac') {
      return wrapWithPermission(basePath ?? '', decodedSlug, (
        <ErrorBoundary>{renderLazySubmenuModule('thanh-toan-doi-tac')}</ErrorBoundary>
      ));
    }
    if (basePath === '/mua-hang' && decodedSlug === 'quan-ly-hop-dong') {
      return wrapWithPermission(basePath ?? '', decodedSlug, (
        <ErrorBoundary>{renderLazySubmenuModule('quan-ly-hop-dong')}</ErrorBoundary>
      ));
    }
    if (basePath === '/mua-hang' && decodedSlug === 'bao-cao-de-xuat-vat-tu') {
      return wrapWithPermission(basePath ?? '', decodedSlug, (
        <ErrorBoundary>{renderLazySubmenuModule('bao-cao-de-xuat-vat-tu')}</ErrorBoundary>
      ));
    }
    return <TrangTrangThai loai="404" veTrang={basePath ?? '/'} />;
  }

  return <SubmenuPlaceholder title={title} icon={icon} />;
};

export default SubmenuPage;
