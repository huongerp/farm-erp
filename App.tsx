import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Toaster } from 'sonner';
import Layout from './components/layout/Layout';
import ResetPassword from './pages/ResetPassword';
import TrangTrangThai from './components/shared/TrangTrangThai';
import ConfirmDialog from './components/shared/ConfirmDialog';
import PwaRegister from './components/shared/PwaRegister';
import ModulePermissionGuard from './components/shared/ModulePermissionGuard';
import ErrorBoundary from './components/shared/ErrorBoundary';
import AppPermissionGate from './components/auth/AppPermissionGate';
import { queryClient } from './lib/query-client';
import { getCurrentRoleContext } from './features/he-thong/phan-quyen/services/phan-quyen-service';
import { CURRENT_ROLE_CONTEXT_KEY } from './features/he-thong/phan-quyen/hooks/use-phan-quyen';
import { COMPANY_INFO_QUERY_KEY } from './features/he-thong/thong-tin-cong-ty/hooks/use-thong-tin-cong-ty';

import { useAuthStore, useUIStore } from './store/useStore';
import {
  ThemeSynchronizer,
  MetadataSynchronizer,
  LanguageSynchronizer,
  useResolvedTheme,
} from './lib/app-sync';
import { getSessionBootstrap, employeeToUser } from './lib/auth';
import { dangKyKhiMatPhien, emailPhienHienTai } from './lib/token-store';
import { toast } from 'sonner';
import i18n from './lib/i18n';
import { lazyWithFeatureI18n } from './lib/lazy-with-feature-i18n';
import { loadGuideI18n } from './lib/feature-i18n';
import { KhoBienTheProvider } from './features/quan-ly-nha-so-che/kho-bien-the/KhoBienTheProvider';
import { BIEN_THE_PHAN_THUOC } from './features/quan-ly-nha-so-che/kho-bien-the/bien-the';

// Login dùng react-hook-form + zod: nạp lười để người đã đăng nhập không phải tải hai thư viện này.
const Login = lazy(() => import('./pages/Login'));
const Home = lazy(() => import('./pages/Home'));
const NotificationPage = lazy(() => import('./pages/NotificationPage'));
const SystemDashboard = lazy(() => import('./pages/dashboards/SystemDashboard'));
const SubmenuPage = lazy(() => import('./pages/SubmenuPage'));
// Nội dung hướng dẫn (53 KB locale) đi cùng trang, không nằm trong chunk chính.
const ModuleGuidePage = lazy(async () => {
  await loadGuideI18n();
  return import('./pages/ModuleGuidePage');
});
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));

const DepartmentPage = lazy(() => import('./features/he-thong/phong-ban/index'));
const PositionPage = lazy(() => import('./features/he-thong/chuc-vu/index'));
const JobLevelPage = lazy(() => import('./features/he-thong/cap-bac/index'));

const PayslipPreviewPage = lazyWithFeatureI18n(
  'bang-luong',
  () => import('./features/hanh-chinh/bang-luong/PayslipPreviewPage')
);
const EmployeeProfilePreviewPage = lazy(() => import('./features/he-thong/nhan-vien/EmployeeProfilePreviewPage'));
const CongViecPreviewPage = lazyWithFeatureI18n(
  'cong-viec',
  () => import('./features/hanh-chinh/cong-viec/CongViecPreviewPage')
);
const PhieuHanhChinhPreviewPage = lazyWithFeatureI18n(
  'phieu-hanh-chinh',
  () => import('./features/hanh-chinh/phieu-hanh-chinh/PhieuHanhChinhPreviewPage')
);
const DiemCongTruPreviewPage = lazyWithFeatureI18n(
  'diem-cong-tru',
  () => import('./features/hanh-chinh/diem-cong-tru/DiemCongTruPreviewPage')
);
const HoSoTaiSanPreviewPage = lazyWithFeatureI18n(
  'danh-muc-tai-san',
  () => import('./features/hanh-chinh/danh-muc-tai-san/HoSoTaiSanPreviewPage')
);
const PhieuBaoTriPreviewPage = lazyWithFeatureI18n(
  'bao-tri-sua-chua',
  () => import('./features/hanh-chinh/bao-tri-sua-chua/PhieuBaoTriPreviewPage')
);
const TrangInHangLoat = lazy(() => import('./components/shared/phieu-in/TrangInHangLoat'));
const PhieuCPTHPreviewPage = lazyWithFeatureI18n(
  'cap-phat-thu-hoi',
  () => import('./features/hanh-chinh/cap-phat-thu-hoi/PhieuCPTHPreviewPage')
);
const PhieuKiemKePreviewPage = lazyWithFeatureI18n(
  'kiem-ke-tai-san',
  () => import('./features/hanh-chinh/kiem-ke-tai-san/PhieuKiemKePreviewPage')
);
const PhieuKiemKeKhoPreviewPage = lazyWithFeatureI18n(
  'kiem-ke-kho',
  () => import('./features/kho-van/kiem-ke-kho/PhieuKiemKeKhoPreviewPage')
);
const PhieuKhoPreviewPage = lazyWithFeatureI18n(
  'phieu-kho',
  () => import('./features/kho-van/phieu-kho/PhieuKhoPreviewPage')
);
const PhieuKhoPTPreviewPage = lazyWithFeatureI18n(
  'phieu-kho-phan-thuoc',
  () => import('./features/quan-ly-nha-so-che/phieu-kho-phan-thuoc/PhieuKhoPTPreviewPage')
);
const PhieuKiemKePTPreviewPage = lazyWithFeatureI18n(
  'kiem-ke-kho-phan-thuoc',
  () => import('./features/quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc/PhieuKiemKePTPreviewPage')
);
const DeXuatMuaHangPreviewPage = lazyWithFeatureI18n(
  'de-xuat-mua-hang',
  () => import('./features/quan-ly-nha-so-che/de-xuat-mua-hang/DeXuatMuaHangPreviewPage')
);
const PhieuDeXuatVatTuPreviewPage = lazyWithFeatureI18n(
  'phieu-de-xuat-vat-tu',
  () => import('./features/kho-van/phieu-de-xuat-vat-tu/PhieuDeXuatVatTuPreviewPage')
);
const DonDatHangPreviewPage = lazyWithFeatureI18n(
  'don-dat-hang',
  () => import('./features/mua-hang/don-dat-hang/DonDatHangPreviewPage')
);
const ThanhToanDoiTacPreviewPage = lazyWithFeatureI18n(
  'thanh-toan-doi-tac',
  () => import('./features/mua-hang/thanh-toan-doi-tac/ThanhToanDoiTacPreviewPage')
);
const BaoCaoKhauHaoPreviewPage = lazyWithFeatureI18n(
  'khau-hao-tai-san',
  () => import('./features/hanh-chinh/khau-hao-tai-san/BaoCaoKhauHaoPreviewPage')
);
const BaoCaoNhanCongPreviewPage = lazyWithFeatureI18n(
  'bao-cao-nhan-cong',
  () => import('./features/quan-ly-nha-so-che/bao-cao-nhan-cong/BaoCaoNhanCongPreviewPage')
);
const ThuongVuotThangPreviewPage = lazyWithFeatureI18n(
  'bao-cao-nhan-cong',
  () => import('./features/quan-ly-nha-so-che/bao-cao-nhan-cong/ThuongVuotThangPreviewPage')
);
const LuongKhoanPreviewPage = lazyWithFeatureI18n(
  'bao-cao-nhan-cong',
  () => import('./features/quan-ly-nha-so-che/bao-cao-nhan-cong/LuongKhoanPreviewPage')
);
const KpiGiamSatPreviewPage = lazyWithFeatureI18n(
  'kpi-giam-sat',
  () => import('./features/quan-ly-nha-so-che/kpi-giam-sat/KpiGiamSatPreviewPage')
);
const KpiAuditPreviewPage = lazyWithFeatureI18n(
  'kpi-audit',
  () => import('./features/quan-ly-nha-so-che/kpi-audit/KpiAuditPreviewPage')
);
const KpiAuditLuotPreviewPage = lazyWithFeatureI18n(
  'kpi-audit',
  () => import('./features/quan-ly-nha-so-che/kpi-audit/KpiAuditLuotPreviewPage')
);
const DangKyNhanHangPreviewPage = lazyWithFeatureI18n(
  'dang-ky-nhan-hang',
  () => import('./features/quan-ly-nha-so-che/dang-ky-nhan-hang/DangKyNhanHangPreviewPage')
);
const DangKyNhanHangInDanhSachPage = lazyWithFeatureI18n(
  'dang-ky-nhan-hang',
  () => import('./features/quan-ly-nha-so-che/dang-ky-nhan-hang/DangKyNhanHangInDanhSachPage')
);
const ThuHoachInThongKePage = lazyWithFeatureI18n(
  'thu-hoach',
  () => import('./features/quan-ly-nha-so-che/thu-hoach/ThuHoachInThongKePage')
);
const DangKyThamQuanPreviewPage = lazyWithFeatureI18n(
  'dang-ky-tham-quan',
  () => import('./features/quan-ly-nha-so-che/dang-ky-tham-quan/DangKyThamQuanPreviewPage')
);
const GiamSatChatLuongPreviewPage = lazyWithFeatureI18n(
  'giam-sat-chat-luong',
  () => import('./features/quan-ly-nha-so-che/giam-sat-chat-luong/GiamSatChatLuongPreviewPage')
);
const NhatKyPhaPhenPreviewPage = lazyWithFeatureI18n(
  'nhat-ky-pha-phen',
  () => import('./features/quan-ly-nha-so-che/nhat-ky-pha-phen/NhatKyPhaPhenPreviewPage')
);
const NhatKyPhunCuiPreviewPage = lazyWithFeatureI18n(
  'nhat-ky-phun-cui',
  () => import('./features/quan-ly-nha-so-che/nhat-ky-phun-cui/NhatKyPhunCuiPreviewPage')
);
const PhieuOtPreviewPage = lazyWithFeatureI18n(
  'tang-ca',
  () => import('./features/quan-ly-nha-so-che/tang-ca/PhieuOtPreviewPage')
);
const ChecklistMauPreviewPage = lazyWithFeatureI18n(
  'checklist-mau',
  () => import('./features/quan-ly-nha-so-che/checklist-mau/ChecklistMauPreviewPage')
);
const ThietBiPreviewPage = lazyWithFeatureI18n(
  'bao-duong-thiet-bi',
  () => import('./features/quan-ly-nha-so-che/bao-duong-thiet-bi/ThietBiPreviewPage')
);
const LichBaoDuongInPage = lazyWithFeatureI18n(
  'bao-duong-thiet-bi',
  () => import('./features/quan-ly-nha-so-che/bao-duong-thiet-bi/LichBaoDuongInPage')
);
const ChecklistPreviewPage = lazyWithFeatureI18n(
  'checklist-ban-giao',
  () => import('./features/quan-ly-nha-so-che/checklist-ban-giao/ChecklistPreviewPage')
);
// Trang tra cứu công khai khi quét QR tem thùng mẫu — mở không cần đăng nhập.
const TraCuuTemPage = lazyWithFeatureI18n(
  'giam-sat-chat-luong',
  () => import('./features/quan-ly-nha-so-che/giam-sat-chat-luong/TraCuuTemPage')
);
const BaoCaoSoChePreviewPage = lazyWithFeatureI18n(
  'bao-cao-so-che',
  () => import('./features/quan-ly-nha-so-che/bao-cao-so-che/BaoCaoSoChePreviewPage')
);
const DanhGiaDauVaoPreviewPage = lazyWithFeatureI18n(
  'danh-gia-dau-vao',
  () => import('./features/quan-ly-nha-so-che/danh-gia-dau-vao/DanhGiaDauVaoPreviewPage')
);
const DgdvInTuanPage = lazyWithFeatureI18n(
  'danh-gia-dau-vao',
  () => import('./features/quan-ly-nha-so-che/danh-gia-dau-vao/DgdvInTuanPage')
);
const DuBaoSlDongThungPreviewPage = lazyWithFeatureI18n(
  'du-bao-sl-dong-thung',
  () => import('./features/quan-ly-nha-so-che/du-bao-sl-dong-thung/DuBaoSlDongThungPreviewPage')
);

const EmployeePage = lazy(() => import('./features/he-thong/nhan-vien/index'));
const CompanyInfoPage = lazy(() => import('./features/he-thong/thong-tin-cong-ty/index'));
const BranchPage = lazy(() => import('./features/he-thong/chi-nhanh/index'));
const SecurityPage = lazy(() => import('./features/he-thong/phan-quyen/index'));
const KetNoiGooglePage = lazyWithFeatureI18n('ket-noi-google', () => import('./features/he-thong/ket-noi-google/index'));

const PageFallback = () => (
  <div className="flex flex-col items-center justify-center min-h-[40vh]" aria-busy="true" aria-label="Đang mở trang">
    <div className="h-10 w-10 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

/**
 * Vùng nội dung trong Layout: lỗi render của một màn chỉ thay vùng này (menu/khung vẫn còn),
 * đổi route là tự hết lỗi nhờ `resetKey={pathname}`.
 */
const NoiDungTrongLayout = ({ children }: { children: React.ReactNode }) => {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary inline resetKey={pathname}>
      <Suspense fallback={<PageFallback />}>{children}</Suspense>
    </ErrorBoundary>
  );
};

const ProtectedRoute = ({ children }: { children?: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/dang-nhap" state={{ from: location }} replace />;
  return <>{children}</>;
};

const NavigateToMuaHangModule = () => {
  const { moduleId } = useParams<{ moduleId: string }>();
  const location = useLocation();
  const to = moduleId ? `/mua-hang/${moduleId}${location.pathname.endsWith('/huong-dan') ? '/huong-dan' : ''}` : '/mua-hang';
  return <Navigate to={to} replace />;
};

/**
 * Tương thích URL cũ: nhóm đổi tên /quan-ly-farm -> /quan-ly-nha-so-che.
 * Giữ nguyên phần đuôi để link trong thông báo cũ (fp_var_thong_bao.link) và bookmark còn dùng được.
 */
const NavigateToNhaSoChe = () => {
  const location = useLocation();
  const to = location.pathname.replace('/quan-ly-farm', '/quan-ly-nha-so-che') + location.search;
  return <Navigate to={to} replace />;
};

/** Dedupe StrictMode double mount: một promise bootstrap, không gọi RPC 2 lần (dev). */
let authBootstrapPromise: Promise<void> | null = null;

function useAuthSync() {
  useEffect(() => {
    if (authBootstrapPromise == null) {
      // 1 RPC duy nhất thay cho getSessionEmployee + prefetch getCurrentRoleContext (2 request)
      // + useCompanyInfo (1 request). Sau khi có dữ liệu, seed thẳng vào React Query cache &
      // UI store để các hook (useCurrentRoleContext / useCompanyInfo) không gọi lại API.
      authBootstrapPromise = (async () => {
        const { employee, roleContext, company, lockoutReason } = await getSessionBootstrap();
        const { login, logout } = useAuthStore.getState();
        const { setCompanyInfo } = useUIStore.getState();
        if (employee) {
          login(employeeToUser(employee));
          if (roleContext && employee.id_chuc_vu != null) {
            queryClient.setQueryData([CURRENT_ROLE_CONTEXT_KEY, String(employee.id_chuc_vu)], roleContext);
          } else if (employee.id_chuc_vu != null) {
            await queryClient.prefetchQuery({
              queryKey: [CURRENT_ROLE_CONTEXT_KEY, String(employee.id_chuc_vu)],
              queryFn: () => getCurrentRoleContext(String(employee.id_chuc_vu)),
            });
          }
          if (company) {
            queryClient.setQueryData(COMPANY_INFO_QUERY_KEY, company);
            setCompanyInfo(company);
          }
        } else {
          logout();
          if (lockoutReason === 'resigned') {
            toast.error(i18n.t('page.login.accountLocked'));
          } else if (emailPhienHienTai()) {
            // Có phiên hợp lệ nhưng không đọc được hồ sơ nhân viên nào trùng email.
            toast.info(i18n.t('page.login.googleNoEmployee'));
          }
        }
      })();
    }
    void authBootstrapPromise;
  }, []);

  // Phiên mất hiệu lực giữa lúc đang dùng (refresh token bị thu hồi, nhân viên
  // chuyển sang Nghỉ việc, hoặc đăng xuất ở tab khác) → đưa về trang đăng nhập.
  useEffect(
    () =>
      dangKyKhiMatPhien(() => {
        if (!useAuthStore.getState().isAuthenticated) return;
        useAuthStore.getState().logout();
        toast.info(i18n.t('page.login.sessionExpired'));
      }),
    [],
  );
}

const App = () => {
  useAuthSync();
  const resolvedTheme = useResolvedTheme();
  return (
    <>
      <ThemeSynchronizer />
      <MetadataSynchronizer />
      <LanguageSynchronizer />
      <ConfirmDialog />
      <PwaRegister />
      <Toaster position="top-right" richColors theme={resolvedTheme} />
      <Routes>
        <Route path="/dang-nhap" element={<Suspense fallback={<PageFallback />}><Login /></Suspense>} />
        <Route path="/dat-lai-mat-khau" element={<ResetPassword />} />
        <Route path="/qr/:maTem" element={<Suspense fallback={<PageFallback />}><TraCuuTemPage /></Suspense>} />
        <Route path="/login" element={<Navigate to="/dang-nhap" replace />} />
        <Route path="/phieu-luong/:id" element={<ProtectedRoute><ModulePermissionGuard moduleId="hanh-chinh/bang-luong"><Suspense fallback={<PageFallback />}><PayslipPreviewPage /></Suspense></ModulePermissionGuard></ProtectedRoute>} />
        <Route path="/ho-so-nhan-vien/:id" element={<ProtectedRoute><ModulePermissionGuard moduleId="he-thong/nhan-vien"><Suspense fallback={<PageFallback />}><EmployeeProfilePreviewPage /></Suspense></ModulePermissionGuard></ProtectedRoute>} />
        <Route path="/ho-so-tai-san/:id" element={<ProtectedRoute><ModulePermissionGuard moduleId="hanh-chinh/danh-sach-tai-san"><Suspense fallback={<PageFallback />}><HoSoTaiSanPreviewPage /></Suspense></ModulePermissionGuard></ProtectedRoute>} />
        <Route
          path="/hanh-chinh/cong-viec/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="hanh-chinh/cong-viec">
                <Suspense fallback={<PageFallback />}>
                  <CongViecPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/hanh-chinh/phieu-hanh-chinh/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="hanh-chinh/phieu-hanh-chinh">
                <Suspense fallback={<PageFallback />}>
                  <PhieuHanhChinhPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/hanh-chinh/chi-phi-tai-san/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="hanh-chinh/chi-phi-tai-san">
                <Suspense fallback={<PageFallback />}>
                  <PhieuBaoTriPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route path="/in-hang-loat" element={<ProtectedRoute><Suspense fallback={<PageFallback />}><TrangInHangLoat /></Suspense></ProtectedRoute>} />
        <Route path="/hanh-chinh/cap-phat-thu-hoi/preview/:id" element={<ProtectedRoute><ModulePermissionGuard moduleId="hanh-chinh/cap-phat-thu-hoi"><Suspense fallback={<PageFallback />}><PhieuCPTHPreviewPage /></Suspense></ModulePermissionGuard></ProtectedRoute>} />
        <Route
          path="/hanh-chinh/diem-cong-tru/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="hanh-chinh/diem-cong-tru">
                <Suspense fallback={<PageFallback />}>
                  <DiemCongTruPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route path="/phieu-kiem-ke/:id" element={<ProtectedRoute><ModulePermissionGuard moduleId="hanh-chinh/kiem-ke-tai-san"><Suspense fallback={<PageFallback />}><PhieuKiemKePreviewPage /></Suspense></ModulePermissionGuard></ProtectedRoute>} />
        <Route path="/mua-hang/kiem-ke-kho/preview/:id" element={<ProtectedRoute><Suspense fallback={<PageFallback />}><PhieuKiemKeKhoPreviewPage /></Suspense></ProtectedRoute>} />
        <Route path="/mua-hang/phieu-kho/preview/:id" element={<ProtectedRoute><Suspense fallback={<PageFallback />}><PhieuKhoPreviewPage /></Suspense></ProtectedRoute>} />
        <Route
          path="/quan-ly-nha-so-che/de-xuat-mua-hang/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/de-xuat-mua-hang">
                <Suspense fallback={<PageFallback />}>
                  <DeXuatMuaHangPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/phieu-kho-phan-thuoc/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/phieu-kho-phan-thuoc">
                <Suspense fallback={<PageFallback />}>
                  <PhieuKhoPTPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc">
                <Suspense fallback={<PageFallback />}>
                  <PhieuKiemKePTPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/phan-thuoc/de-xuat-mua-hang/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="phan-thuoc/de-xuat-mua-hang">
                <KhoBienTheProvider value={BIEN_THE_PHAN_THUOC}>
                  <Suspense fallback={<PageFallback />}>
                    <DeXuatMuaHangPreviewPage />
                  </Suspense>
                </KhoBienTheProvider>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/phan-thuoc/phieu-kho-phan-thuoc/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="phan-thuoc/phieu-kho-phan-thuoc">
                <KhoBienTheProvider value={BIEN_THE_PHAN_THUOC}>
                  <Suspense fallback={<PageFallback />}>
                    <PhieuKhoPTPreviewPage />
                  </Suspense>
                </KhoBienTheProvider>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/phan-thuoc/kiem-ke-kho-phan-thuoc/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="phan-thuoc/kiem-ke-kho-phan-thuoc">
                <KhoBienTheProvider value={BIEN_THE_PHAN_THUOC}>
                  <Suspense fallback={<PageFallback />}>
                    <PhieuKiemKePTPreviewPage />
                  </Suspense>
                </KhoBienTheProvider>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/bao-cao-nhan-cong/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/bao-cao-nhan-cong">
                <Suspense fallback={<PageFallback />}>
                  <BaoCaoNhanCongPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/bao-cao-nhan-cong/thuong-vuot-thang/in"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/bao-cao-nhan-cong">
                <Suspense fallback={<PageFallback />}>
                  <ThuongVuotThangPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/bao-cao-nhan-cong/luong-khoan/in"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/bao-cao-nhan-cong">
                <Suspense fallback={<PageFallback />}>
                  <LuongKhoanPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/kpi-giam-sat/in"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/kpi-giam-sat">
                <Suspense fallback={<PageFallback />}>
                  <KpiGiamSatPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/kpi-audit/in"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/kpi-audit">
                <Suspense fallback={<PageFallback />}>
                  <KpiAuditPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/kpi-audit/in-luot"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/kpi-audit">
                <Suspense fallback={<PageFallback />}>
                  <KpiAuditLuotPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/dang-ky-nhan-hang/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/dang-ky-nhan-hang">
                <Suspense fallback={<PageFallback />}>
                  <DangKyNhanHangPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/dang-ky-nhan-hang/in-danh-sach"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/dang-ky-nhan-hang">
                <Suspense fallback={<PageFallback />}>
                  <DangKyNhanHangInDanhSachPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/thu-hoach/in-thong-ke"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/thu-hoach">
                <Suspense fallback={<PageFallback />}>
                  <ThuHoachInThongKePage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/dang-ky-tham-quan/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/dang-ky-tham-quan">
                <Suspense fallback={<PageFallback />}>
                  <DangKyThamQuanPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/checklist-mau/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/checklist-mau">
                <Suspense fallback={<PageFallback />}>
                  <ChecklistMauPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/bao-duong-thiet-bi/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/bao-duong-thiet-bi">
                <Suspense fallback={<PageFallback />}>
                  <ThietBiPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/bao-duong-thiet-bi/in-lich"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/bao-duong-thiet-bi">
                <Suspense fallback={<PageFallback />}>
                  <LichBaoDuongInPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/checklist-ban-giao/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/checklist-ban-giao">
                <Suspense fallback={<PageFallback />}>
                  <ChecklistPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/giam-sat-chat-luong/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/giam-sat-chat-luong">
                <Suspense fallback={<PageFallback />}>
                  <GiamSatChatLuongPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/nhat-ky-pha-phen/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/nhat-ky-pha-phen">
                <Suspense fallback={<PageFallback />}>
                  <NhatKyPhaPhenPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/nhat-ky-phun-cui/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/nhat-ky-phun-cui">
                <Suspense fallback={<PageFallback />}>
                  <NhatKyPhunCuiPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/tang-ca/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/tang-ca">
                <Suspense fallback={<PageFallback />}>
                  <PhieuOtPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/bao-cao-so-che/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/bao-cao-so-che">
                <Suspense fallback={<PageFallback />}>
                  <BaoCaoSoChePreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/danh-gia-dau-vao/preview"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/danh-gia-dau-vao">
                <Suspense fallback={<PageFallback />}>
                  <DanhGiaDauVaoPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/danh-gia-dau-vao/in-tuan"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/danh-gia-dau-vao">
                <Suspense fallback={<PageFallback />}>
                  <DgdvInTuanPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quan-ly-nha-so-che/du-bao-sl-dong-thung/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="quan-ly-nha-so-che/du-bao-sl-dong-thung">
                <Suspense fallback={<PageFallback />}>
                  <DuBaoSlDongThungPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route path="/mua-hang/phieu-de-xuat-vat-tu/preview/:id" element={<ProtectedRoute><Suspense fallback={<PageFallback />}><PhieuDeXuatVatTuPreviewPage /></Suspense></ProtectedRoute>} />
        <Route
          path="/mua-hang/don-dat-hang/preview/:id"
          element={
            <ProtectedRoute>
              <ModulePermissionGuard moduleId="mua-hang/don-dat-hang">
                <Suspense fallback={<PageFallback />}>
                  <DonDatHangPreviewPage />
                </Suspense>
              </ModulePermissionGuard>
            </ProtectedRoute>
          }
        />
        <Route path="/mua-hang/thanh-toan-doi-tac/preview/:id" element={<ProtectedRoute><Suspense fallback={<PageFallback />}><ThanhToanDoiTacPreviewPage /></Suspense></ProtectedRoute>} />
        <Route path="/bao-cao-khau-hao/:id" element={<ProtectedRoute><Suspense fallback={<PageFallback />}><BaoCaoKhauHaoPreviewPage /></Suspense></ProtectedRoute>} />
        <Route path="/*" element={
            <ProtectedRoute>
              <AppPermissionGate>
              <Layout>
                <NoiDungTrongLayout>
                  <Routes>
                    <Route path="/" element={<Home />} />

                  <Route path="/hanh-chinh" element={<SubmenuPage />} />
                  <Route path="/hanh-chinh/:moduleId/huong-dan" element={<ModuleGuidePage />} />
                  <Route path="/hanh-chinh/:moduleId" element={<SubmenuPage />} />
                  <Route path="/mua-hang" element={<SubmenuPage />} />
                  <Route path="/mua-hang/:moduleId/huong-dan" element={<ModuleGuidePage />} />
                  <Route path="/mua-hang/:moduleId" element={<SubmenuPage />} />
                  <Route path="/quan-ly-nha-so-che" element={<SubmenuPage />} />
                  <Route path="/quan-ly-nha-so-che/:moduleId/huong-dan" element={<ModuleGuidePage />} />
                  <Route path="/quan-ly-nha-so-che/:moduleId" element={<SubmenuPage />} />
                  <Route path="/quan-ly-farm/*" element={<NavigateToNhaSoChe />} />
                  <Route path="/phan-thuoc" element={<SubmenuPage />} />
                  <Route path="/phan-thuoc/:moduleId/huong-dan" element={<ModuleGuidePage />} />
                  <Route path="/phan-thuoc/:moduleId" element={<SubmenuPage />} />
                  <Route path="/tai-chinh" element={<SubmenuPage />} />
                  <Route path="/tai-chinh/:moduleId/huong-dan" element={<ModuleGuidePage />} />
                  <Route path="/tai-chinh/:moduleId" element={<SubmenuPage />} />
                  <Route path="/kho-van" element={<Navigate to="/mua-hang" replace />} />
                  <Route path="/kho-van/:moduleId/huong-dan" element={<NavigateToMuaHangModule />} />
                  <Route path="/kho-van/:moduleId" element={<NavigateToMuaHangModule />} />

                  <Route path="/he-thong" element={<SystemDashboard />} />
                  <Route path="/nhan-vien" element={<ModulePermissionGuard moduleId="he-thong/nhan-vien"><EmployeePage /></ModulePermissionGuard>} />
                  <Route path="/phong-ban" element={<ModulePermissionGuard moduleId="he-thong/phong-ban"><DepartmentPage /></ModulePermissionGuard>} />
                  <Route path="/chuc-vu" element={<ModulePermissionGuard moduleId="he-thong/chuc-vu"><PositionPage /></ModulePermissionGuard>} />
                  <Route path="/cap-bac" element={<ModulePermissionGuard moduleId="he-thong/cap-bac"><JobLevelPage /></ModulePermissionGuard>} />
                  <Route path="/thong-tin-cong-ty" element={<ModulePermissionGuard moduleId="he-thong/thong-tin-cong-ty"><CompanyInfoPage /></ModulePermissionGuard>} />
                  <Route path="/chi-nhanh" element={<ModulePermissionGuard moduleId="he-thong/chi-nhanh"><BranchPage /></ModulePermissionGuard>} />
                  <Route path="/phan-quyen" element={<ModulePermissionGuard moduleId="he-thong/phan-quyen"><SecurityPage /></ModulePermissionGuard>} />
                  <Route path="/ket-noi-google" element={<ModulePermissionGuard moduleId="he-thong/ket-noi-google"><KetNoiGooglePage /></ModulePermissionGuard>} />

                  <Route path="/ho-so" element={<Profile />} />
                  <Route path="/cai-dat" element={<Settings />} />
                  <Route path="/thong-bao" element={<NotificationPage />} />
                  <Route path="*" element={<TrangTrangThai loai="404" />} />
                  </Routes>
                </NoiDungTrongLayout>
              </Layout>
              </AppPermissionGate>
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
};

export default App;
