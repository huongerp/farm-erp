
import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import { HANH_CHINH_MODULE_SLUGS, getModuleTitleKeyBySlug } from '../../lib/hanh-chinh-menu';
import { MUA_HANG_MODULE_SLUGS, getMuaHangModuleTitleKeyBySlug } from '../../lib/mua-hang-menu';
import { QUAN_LY_NHA_SO_CHE_MODULE_SLUGS, getQuanLyNhaSoCheModuleTitleKeyBySlug } from '../../lib/quan-ly-nha-so-che-menu';
import { TAI_CHINH_MODULE_SLUGS, getTaiChinhModuleTitleKeyBySlug } from '../../lib/tai-chinh-menu';
import { PHAN_THUOC_MODULE_SLUGS, getPhanThuocModuleTitleKeyBySlug } from '../../lib/phan-thuoc-menu';

interface RouteConfig {
  label: string;
  parentPath?: string;
  icon?: React.ReactNode;
}

// Cấu hình đường dẫn – uses t() for i18n
  const getRouteConfig = (t: TFunction): Record<string, RouteConfig> => {
  const hanhChinhModuleRoutes = Object.fromEntries(
    HANH_CHINH_MODULE_SLUGS.map((slug) => [
      `/hanh-chinh/${slug}`,
      { label: t(getModuleTitleKeyBySlug(slug)), parentPath: '/hanh-chinh' },
    ])
  );
  const muaHangModuleRoutes = Object.fromEntries(
    MUA_HANG_MODULE_SLUGS.map((slug) => [
      `/mua-hang/${slug}`,
      { label: t(getMuaHangModuleTitleKeyBySlug(slug)), parentPath: '/mua-hang' },
    ])
  );
  const quanLyNhaSoCheModuleRoutes = Object.fromEntries(
    QUAN_LY_NHA_SO_CHE_MODULE_SLUGS.map((slug) => [
      `/quan-ly-nha-so-che/${slug}`,
      { label: t(getQuanLyNhaSoCheModuleTitleKeyBySlug(slug)), parentPath: '/quan-ly-nha-so-che' },
    ])
  );
  const phanThuocModuleRoutes = Object.fromEntries(
    PHAN_THUOC_MODULE_SLUGS.map((slug) => [
      `/phan-thuoc/${slug}`,
      { label: t(getPhanThuocModuleTitleKeyBySlug(slug)), parentPath: '/phan-thuoc' },
    ])
  );
  const taiChinhModuleRoutes = Object.fromEntries(
    TAI_CHINH_MODULE_SLUGS.map((slug) => [
      `/tai-chinh/${slug}`,
      { label: t(getTaiChinhModuleTitleKeyBySlug(slug)), parentPath: '/tai-chinh' },
    ])
  );
  return {
    // --- GỐC ---
    '/': { label: t('breadcrumb.home') },

    // --- DASHBOARDS / SUBMENU (parent = Trang chủ) ---
    '/he-thong': { label: t('breadcrumb.systemAdmin'), parentPath: '/' },
    '/hanh-chinh': { label: t('breadcrumb.hanhChinh'), parentPath: '/' },
    '/mua-hang': { label: t('breadcrumb.muaHang'), parentPath: '/' },
    '/quan-ly-nha-so-che': { label: t('breadcrumb.quanLyNhaSoChe'), parentPath: '/' },
    '/phan-thuoc': { label: t('breadcrumb.phanThuoc'), parentPath: '/' },
    '/tai-chinh': { label: t('breadcrumb.taiChinh'), parentPath: '/' },

    // --- HỆ THỐNG ---
    '/nhan-vien': { label: t('breadcrumb.employee'), parentPath: '/he-thong' },
    '/phong-ban': { label: t('breadcrumb.department'), parentPath: '/he-thong' },
    '/chuc-vu': { label: t('breadcrumb.position'), parentPath: '/he-thong' },
    '/cap-bac': { label: t('breadcrumb.jobLevel'), parentPath: '/he-thong' },
    '/thong-tin-cong-ty': { label: t('breadcrumb.companyInfo'), parentPath: '/he-thong' },
    '/chi-nhanh': { label: t('breadcrumb.branch'), parentPath: '/he-thong' },
    '/phan-quyen': { label: t('breadcrumb.permission'), parentPath: '/he-thong' },
    '/ket-noi-google': { label: t('breadcrumb.googleConnection'), parentPath: '/he-thong' },

    // --- HÀNH CHÍNH (module con) ---
    ...hanhChinhModuleRoutes,

    // --- MUA HÀNG (module con, gồm cả quản lý kho) ---
    ...muaHangModuleRoutes,

    // --- QUẢN LÝ FARM (module con) ---
    ...quanLyNhaSoCheModuleRoutes,

    // --- PHÂN THUỐC (module con) ---
    ...phanThuocModuleRoutes,

    // --- TÀI CHÍNH (module con) ---
    ...taiChinhModuleRoutes,

    // --- KHÁC ---
    '/ho-so': { label: t('breadcrumb.profile') },
    '/cai-dat': { label: t('breadcrumb.settings') },
    '/thong-bao': { label: t('notification.title') },
  };
};

/** Trả về parent path của pathname (để nút Back bottom nav). Trang chủ (/) trả về undefined. */
export function getParentPath(pathname: string, t: TFunction): string | undefined {
  if (pathname === '/') return undefined;
  const config = getRouteConfig(t);
  const exact = config[pathname]?.parentPath;
  if (exact !== undefined) return exact;
  if (pathname.endsWith('/huong-dan')) return pathname.replace(/\/huong-dan$/, '');
  return undefined;
}

interface BreadcrumbItem {
  label: string;
  to: string;
  isLast: boolean;
}

const Breadcrumbs: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();

  const ROUTE_CONFIG = useMemo(() => getRouteConfig(t), [t]);

  const breadcrumbs = useMemo<BreadcrumbItem[]>(() => {
    const currentPath = location.pathname;
    const items: BreadcrumbItem[] = [];

    let currentConfig = ROUTE_CONFIG[currentPath];
    if (!currentConfig && currentPath.endsWith('/huong-dan')) {
      currentConfig = {
        label: t('guide.breadcrumbLabel'),
        parentPath: currentPath.replace(/\/huong-dan$/, ''),
      };
    }

    if (currentConfig) {
      items.unshift({
        label: currentConfig.label,
        to: currentPath,
        isLast: true
      });

      if (currentConfig.parentPath) {
        const parentConfig = ROUTE_CONFIG[currentConfig.parentPath];
        if (parentConfig) {
          items.unshift({
            label: parentConfig.label,
            to: currentConfig.parentPath,
            isLast: false
          });
        }
      }
    } else {
      const pathnames = currentPath.split('/').filter((x) => x);
      pathnames.forEach((value, index) => {
        const to = `/${pathnames.slice(0, index + 1).join('/')}`;
        const label = ROUTE_CONFIG[to]?.label || value.charAt(0).toUpperCase() + value.slice(1).replace(/-/g, ' ');
        items.push({
          label,
          to,
          isLast: index === pathnames.length - 1
        });
      });
      // Thêm Trang chủ vào đầu nếu segment đầu có parentPath: '/'
      if (items.length > 0) {
        const firstPath = items[0].to;
        const firstConfig = ROUTE_CONFIG[firstPath];
        if (firstConfig?.parentPath === '/' && ROUTE_CONFIG['/']) {
          items.unshift({
            label: ROUTE_CONFIG['/'].label,
            to: '/',
            isLast: false
          });
        }
      }
    }

    return items;
  }, [location.pathname, ROUTE_CONFIG, t]);

  // Trang chủ - icon Home + Trang chủ theo pattern
  if (location.pathname === '/') {
    return (
      <nav aria-label={t('breadcrumb.label')}>
        <ol className="flex items-center gap-1 flex-nowrap overflow-hidden">
          <li className="flex items-center gap-1.5">
            <span className="flex items-center justify-center w-6 h-6 rounded-md text-primary" aria-hidden>
              <Home size={14} />
            </span>
            <span
              className="px-2 py-0.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold flex items-center whitespace-nowrap shadow-sm shadow-primary/20"
              aria-current="page"
            >
              {t('breadcrumb.home')}
            </span>
          </li>
        </ol>
      </nav>
    );
  }

  return (
    <nav aria-label={t('breadcrumb.label')}>
      <ol className="flex min-w-0 items-center gap-1 flex-nowrap overflow-hidden">
        {/* Home Icon */}
        <li className={`flex items-center ${breadcrumbs.length > 1 ? 'hidden md:flex' : 'flex'}`}>
          <Link 
            to="/" 
            className="flex items-center justify-center w-6 h-6 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/5 transition-all"
            title={t('breadcrumb.goHome')}
          >
            <Home size={14} />
          </Link>
        </li>

        {breadcrumbs.map((crumb, index) => {
          // Điện thoại: chỉ giữ tên trang hiện tại (cắt «…» nếu dài) — lên cấp trên đã có nút Back ở thanh dưới.
          const isHiddenOnMobile = breadcrumbs.length > 1 && !crumb.isLast;

          let separatorClass = "text-muted-foreground shrink-0";
          if (breadcrumbs.length > 1) {
              separatorClass += " hidden md:block";
          }

          return (
            <li 
              key={crumb.to} 
              className={`items-center gap-1 ${crumb.isLast ? 'min-w-0' : 'shrink-0'} ${isHiddenOnMobile ? 'hidden md:flex' : 'flex'}`}
            >
              <ChevronRight size={12} className={separatorClass} />
              
              {crumb.isLast ? (
                <span 
                  className="min-w-0 truncate px-2 py-0.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold whitespace-nowrap shadow-sm shadow-primary/20"
                  aria-current="page"
                  title={crumb.label}
                >
                  {crumb.label}
                </span>
              ) : (
                <Link
                  to={crumb.to}
                  className="px-2 py-0.5 rounded-md text-muted-foreground hover:text-primary text-xs font-normal transition-all whitespace-nowrap"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default React.memo(Breadcrumbs);
