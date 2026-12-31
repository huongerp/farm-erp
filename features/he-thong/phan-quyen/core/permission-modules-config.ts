/**
 * Cấu hình module phân quyền theo 3 cấp: Chức năng → Nhóm module → Module.
 * Chỉ giữ các module đang hiển thị trên submenu: hanh-chinh, mua-hang (gồm kho-van), quan-ly-nha-so-che,
 * tai-chinh (quỹ farm), he-thong.
 * Các module đã ẩn (nhan-su, kinh-doanh, marketing, dieu-hanh) đã được xoá.
 */

export interface PermissionModuleItem {
  id: string;
  nameKey: string;
}

export interface PermissionModuleGroup {
  groupTitleKey: string;
  modules: PermissionModuleItem[];
}

export interface PermissionFunction {
  id: string;
  nameKey: string;
  color: string;
  groups: PermissionModuleGroup[];
}

/** 6 quyền dùng cho tất cả module: Xem, Thêm, Sửa, Xoá, Quản trị, Tất cả */
export const PERMISSION_ACTIONS = ['view', 'create', 'update', 'delete', 'admin', 'all'] as const;
export type PermissionActionType = (typeof PERMISSION_ACTIONS)[number];

/** Quyền phê duyệt – chỉ hiển thị cho module có chức năng phê duyệt */
export const APPROVE_ACTION = 'approve' as const;

/** Module có chức năng phê duyệt (nút Duyệt/Phê duyệt trên giao diện) */
export const MODULES_WITH_APPROVE = new Set<string>([
  'kho-van/phieu-kho',
  'quan-ly-nha-so-che/phieu-kho-phan-thuoc',
  'quan-ly-nha-so-che/de-xuat-mua-hang',
  /** Phản ánh khách hàng: Duyệt = chốt bồi thường / hoàn tất vụ (trigger fn_pakh_kiem_sua, migration 114). */
  'quan-ly-nha-so-che/phan-anh-khach-hang',
  /** KPI Audit: Duyệt = chốt tháng (rpc_kpi_audit_chot_thang, migration 137); mở chốt cần admin/all. */
  'quan-ly-nha-so-che/kpi-audit',
  /** Kế hoạch nhân sự sơ chế: Duyệt = chốt / mở chốt từng farm (rpc_khns_chot, migration 158). */
  'quan-ly-nha-so-che/ke-hoach-nhan-su',
  'phan-thuoc/phieu-kho-phan-thuoc',
  'phan-thuoc/de-xuat-mua-hang',
  /** Phiếu đề xuất vật tư: module_id trong phân quyền là mua-hang/... (URL /mua-hang/phieu-de-xuat-vat-tu) */
  'mua-hang/phieu-de-xuat-vat-tu',
  'mua-hang/don-dat-hang',
  'mua-hang/thanh-toan-doi-tac',
]);

export function hasApproveFeature(moduleId: string): boolean {
  return MODULES_WITH_APPROVE.has(moduleId);
}

const BASE = (path: string, slug: string) => `${path}/${slug}`;

/** Cấu hình Chức năng → Nhóm → Module (không dùng t(), chỉ key i18n) */
export const PERMISSION_FUNCTIONS: PermissionFunction[] = [
  {
    id: 'hanh-chinh',
    nameKey: 'nav.hanhChinh',
    color: 'amber',
    groups: [
      { groupTitleKey: 'page.hanhChinh.groupCongLuong', modules: [
        { id: BASE('hanh-chinh', 'cong-viec'), nameKey: 'page.hanhChinh.modules.congViec' },
        { id: BASE('hanh-chinh', 'phieu-hanh-chinh'), nameKey: 'page.hanhChinh.modules.phieuHanhChinh' },
        { id: BASE('hanh-chinh', 'bang-luong'), nameKey: 'page.hanhChinh.modules.bangLuong' },
        { id: BASE('hanh-chinh', 'diem-cong-tru'), nameKey: 'page.hanhChinh.modules.diemCongTru' },
        { id: BASE('hanh-chinh', 'thiet-lap-cong-luong'), nameKey: 'page.hanhChinh.modules.thietLapCongLuong' },
      ]},
      { groupTitleKey: 'page.hanhChinh.groupTaiSan', modules: [
        { id: BASE('hanh-chinh', 'danh-sach-tai-san'), nameKey: 'page.hanhChinh.modules.danhSachTaiSan' },
        { id: BASE('hanh-chinh', 'cap-phat-thu-hoi'), nameKey: 'page.hanhChinh.modules.capPhatThuHoi' },
        { id: BASE('hanh-chinh', 'chi-phi-tai-san'), nameKey: 'page.hanhChinh.modules.baoTriSuaChua' },
        { id: BASE('hanh-chinh', 'kiem-ke-tai-san'), nameKey: 'page.hanhChinh.modules.kiemKeTaiSan' },
        { id: BASE('hanh-chinh', 'khau-hao-tai-san'), nameKey: 'page.hanhChinh.modules.khauHaoTaiSan' },
        { id: BASE('hanh-chinh', 'noi-quan-ly'), nameKey: 'page.hanhChinh.modules.noiQuanLy' },
        { id: BASE('hanh-chinh', 'thiet-lap-tai-san'), nameKey: 'page.hanhChinh.modules.thietLapTaiSan' },
      ]},
    ],
  },
  {
    id: 'mua-hang',
    nameKey: 'nav.muaHang',
    color: 'orange',
    groups: [
      { groupTitleKey: 'page.muaHang.groupDeXuatVatTu', modules: [
        { id: BASE('mua-hang', 'phieu-de-xuat-vat-tu'), nameKey: 'page.muaHang.modules.phieuDeXuatVatTu' },
        { id: BASE('mua-hang', 'don-dat-hang'), nameKey: 'page.muaHang.modules.donDatHang' },
        { id: BASE('mua-hang', 'thanh-toan-doi-tac'), nameKey: 'page.muaHang.modules.thanhToanDoiTac' },
        { id: BASE('mua-hang', 'quan-ly-hop-dong'), nameKey: 'page.muaHang.modules.quanLyHopDong' },
        { id: BASE('mua-hang', 'bao-cao-de-xuat-vat-tu'), nameKey: 'page.muaHang.modules.baoCaoDeXuatVatTu' },
        { id: BASE('mua-hang', 'thiet-lap-de-xuat-vat-tu'), nameKey: 'page.muaHang.modules.thietLapDeXuatVatTu' },
      ]},
      { groupTitleKey: 'page.khoVan.groupNhapXuatKho', modules: [
        { id: BASE('kho-van', 'phieu-kho'), nameKey: 'page.khoVan.modules.phieuKho' },
        { id: BASE('kho-van', 'kiem-ke-kho'), nameKey: 'page.khoVan.modules.kiemKeKho' },
      ]},
      { groupTitleKey: 'page.khoVan.groupBaoCao', modules: [
        { id: BASE('kho-van', 'ton-kho'), nameKey: 'page.khoVan.modules.tonKho' },
        { id: BASE('kho-van', 'bao-cao-nhap-xuat-ton'), nameKey: 'page.khoVan.modules.baoCaoNhapXuatTon' },
      ]},
      { groupTitleKey: 'page.khoVan.groupThietLapVaDanhMuc', modules: [
        { id: BASE('kho-van', 'danh-muc-hang-hoa'), nameKey: 'page.khoVan.modules.danhMucHangHoa' },
        { id: BASE('kho-van', 'danh-sach-hang-hoa'), nameKey: 'page.khoVan.modules.danhSachHangHoa' },
        { id: BASE('kho-van', 'danh-muc-ke-toan'), nameKey: 'page.khoVan.modules.danhMucKeToan' },
        { id: BASE('kho-van', 'danh-sach-kho'), nameKey: 'page.khoVan.modules.danhSachKho' },
        { id: BASE('kho-van', 'danh-sach-doi-tac'), nameKey: 'page.khoVan.modules.danhSachDoiTac' },
      ]},
    ],
  },
  {
    id: 'quan-ly-nha-so-che',
    nameKey: 'nav.quanLyNhaSoChe',
    color: 'emerald',
    groups: [
      { groupTitleKey: 'page.quanLyNhaSoChe.groupPhieu', modules: [
        { id: BASE('quan-ly-nha-so-che', 'dang-ky-nhan-hang'), nameKey: 'page.quanLyNhaSoChe.modules.dangKyNhanHang' },
        { id: BASE('quan-ly-nha-so-che', 'dang-ky-tham-quan'), nameKey: 'page.quanLyNhaSoChe.modules.dangKyThamQuan' },
        { id: BASE('quan-ly-nha-so-che', 'nhat-ky-pha-phen'), nameKey: 'page.quanLyNhaSoChe.modules.nhatKyPhaPhen' },
        { id: BASE('quan-ly-nha-so-che', 'nhat-ky-phun-cui'), nameKey: 'page.quanLyNhaSoChe.modules.nhatKyPhunCui' },
      ]},
      /** Chất lượng: QC tại nhà sơ chế + phản ánh của khách sau xuất hàng (module_id giữ nguyên khi chuyển nhóm). */
      { groupTitleKey: 'page.quanLyNhaSoChe.groupChatLuong', modules: [
        { id: BASE('quan-ly-nha-so-che', 'giam-sat-chat-luong'), nameKey: 'page.quanLyNhaSoChe.modules.giamSatChatLuong' },
        { id: BASE('quan-ly-nha-so-che', 'danh-gia-dau-vao'), nameKey: 'page.quanLyNhaSoChe.modules.danhGiaDauVao' },
        { id: BASE('quan-ly-nha-so-che', 'phan-anh-khach-hang'), nameKey: 'page.quanLyNhaSoChe.modules.phanAnhKhachHang' },
      ]},
      { groupTitleKey: 'page.quanLyNhaSoChe.groupKeHoach', modules: [
        { id: BASE('quan-ly-nha-so-che', 'thu-hoach'), nameKey: 'page.quanLyNhaSoChe.modules.thuHoach' },
        /** Tab «Kế hoạch nhân sự» trong Thu hoạch: cần thêm quyền Xem Thu hoạch để mở trang. */
        { id: BASE('quan-ly-nha-so-che', 'ke-hoach-nhan-su'), nameKey: 'page.quanLyNhaSoChe.modules.keHoachNhanSu' },
        /** BCNC: quyền Sửa/Xóa thường chỉ áp dụng cho phiếu mình tạo và chưa khóa; quản trị sửa/xóa tất cả. */
        { id: BASE('quan-ly-nha-so-che', 'bao-cao-nhan-cong'), nameKey: 'page.quanLyNhaSoChe.modules.baoCaoNhanCong' },
        { id: BASE('quan-ly-nha-so-che', 'bao-cao-so-che'), nameKey: 'page.quanLyNhaSoChe.modules.baoCaoSoChe' },
        { id: BASE('quan-ly-nha-so-che', 'kpi-giam-sat'), nameKey: 'page.quanLyNhaSoChe.modules.kpiGiamSat' },
        { id: BASE('quan-ly-nha-so-che', 'kpi-audit'), nameKey: 'page.quanLyNhaSoChe.modules.kpiAudit' },
        { id: BASE('quan-ly-nha-so-che', 'du-bao-sl-dong-thung'), nameKey: 'page.quanLyNhaSoChe.modules.duBaoSlDongThung' },
        { id: BASE('quan-ly-nha-so-che', 'tien-do-xuat-cont'), nameKey: 'page.quanLyNhaSoChe.modules.tienDoXuatCont' },
        { id: BASE('quan-ly-nha-so-che', 'thong-ke-san-xuat'), nameKey: 'page.quanLyNhaSoChe.modules.thongKeSanXuat' },
        /** Tăng ca: báo cáo tuần chỉ đọc; số liệu còn chịu RLS của Báo cáo nhân công / sơ chế. */
        { id: BASE('quan-ly-nha-so-che', 'tang-ca'), nameKey: 'page.quanLyNhaSoChe.modules.tangCa' },
      ]},
      /**
       * Checklist công đoạn (migration 073). Khâu kiểm tra lại xét theo CHỨC VỤ ghi trên mẫu (không theo
       * cột Duyệt): chức vụ khâu sau chỉ cần quyền "xem" phiếu là tích / nhận / trả lại được.
       * admin/all trên checklist-ban-giao = cấp cao: sửa mọi lúc, mở lại phiếu đã nhận.
       */
      { groupTitleKey: 'page.quanLyNhaSoChe.groupChecklist', modules: [
        { id: BASE('quan-ly-nha-so-che', 'checklist-ban-giao'), nameKey: 'page.quanLyNhaSoChe.modules.checklistBanGiao' },
        { id: BASE('quan-ly-nha-so-che', 'bao-duong-thiet-bi'), nameKey: 'page.quanLyNhaSoChe.modules.baoDuongThietBi' },
        { id: BASE('quan-ly-nha-so-che', 'checklist-mau'), nameKey: 'page.quanLyNhaSoChe.modules.checklistMau' },
      ]},
      /**
       * Kho nhà sơ chế (vật tư, thành phẩm) — bố cục nhóm giống Kho vận (Mua hàng): nhập xuất / báo cáo / danh mục.
       * Slug giữ hậu tố "-phan-thuoc" vì module_id đã nằm trong fp_var_phan_quyen (tránh migrate quyền).
       * Bản Phân thuốc (bảng fp_pt_* riêng) nằm ở khối `phan-thuoc` bên dưới, dùng chung component.
       *
       * Gợi ý gán quyền (view / create / update / delete / admin / all; approve chỉ cho phiếu):
       * - Thủ kho farm: phiếu — view+create+update+approve (+ delete nếu quy trình cho); tồn/NXT — view; hàng — view+create+update.
       * - Kế toán / chỉ đọc báo cáo: phiếu — view; tồn/NXT — view (+ export theo nội quy); hàng — view.
       * - Quản trị: all (hoặc admin) trên cả ba module.
       * - Giám sát: view trên cả ba.
       *
       * Dữ liệu kho chung: UI tồn/NXT farm đọc danh sách kho từ Kho vận — nếu cần hạn chế sửa “danh mục kho”,
       * gán thêm quyền kho-van/danh-sach-kho (submenu Mua hàng), không nằm trong các module farm dưới đây.
       */
      { groupTitleKey: 'page.quanLyNhaSoChe.groupKhoPhanThuocNhapXuat', modules: [
        { id: BASE('quan-ly-nha-so-che', 'de-xuat-mua-hang'), nameKey: 'page.quanLyNhaSoChe.modules.deXuatMuaHang' },
        { id: BASE('quan-ly-nha-so-che', 'phieu-kho-phan-thuoc'), nameKey: 'page.quanLyNhaSoChe.modules.phieuKhoPhanThuoc' },
        { id: BASE('quan-ly-nha-so-che', 'kiem-ke-kho-phan-thuoc'), nameKey: 'page.quanLyNhaSoChe.modules.kiemKeKhoPhanThuoc' },
      ]},
      { groupTitleKey: 'page.quanLyNhaSoChe.groupKhoPhanThuocBaoCao', modules: [
        { id: BASE('quan-ly-nha-so-che', 'ton-kho-phan-thuoc'), nameKey: 'page.quanLyNhaSoChe.modules.tonKhoPhanThuoc' },
        { id: BASE('quan-ly-nha-so-che', 'dinh-bien-vat-tu'), nameKey: 'page.quanLyNhaSoChe.modules.dinhBienVatTu' },
      ]},
      { groupTitleKey: 'page.quanLyNhaSoChe.groupKhoPhanThuocDanhMuc', modules: [
        { id: BASE('quan-ly-nha-so-che', 'hang-hoa-phan-thuoc'), nameKey: 'page.quanLyNhaSoChe.modules.hangHoaPhanThuoc' },
        { id: BASE('quan-ly-nha-so-che', 'thiet-lap-de-xuat-mua-hang'), nameKey: 'page.quanLyNhaSoChe.modules.thietLapDeXuatMuaHang' },
      ]},
    ],
  },
  {
    /**
     * Phân thuốc — phân bón, thuốc BVTV. Cùng component với nhóm Kho của Nhà sơ chế (biến thể
     * `phan-thuoc`, features/quan-ly-nha-so-che/kho-bien-the), dữ liệu riêng ở bảng fp_pt_* (migration 029).
     * Migration 029 đã chép quyền từ nhóm Kho của Sơ chế sang các module_id dưới đây.
     */
    id: 'phan-thuoc',
    nameKey: 'nav.phanThuoc',
    color: 'lime',
    groups: [
      { groupTitleKey: 'page.phanThuoc.groupNhapXuat', modules: [
        { id: BASE('phan-thuoc', 'de-xuat-mua-hang'), nameKey: 'page.phanThuoc.modules.deXuatMuaHang' },
        { id: BASE('phan-thuoc', 'phieu-kho-phan-thuoc'), nameKey: 'page.phanThuoc.modules.phieuKhoPhanThuoc' },
        { id: BASE('phan-thuoc', 'kiem-ke-kho-phan-thuoc'), nameKey: 'page.phanThuoc.modules.kiemKeKhoPhanThuoc' },
      ]},
      { groupTitleKey: 'page.phanThuoc.groupBaoCao', modules: [
        { id: BASE('phan-thuoc', 'ton-kho-phan-thuoc'), nameKey: 'page.phanThuoc.modules.tonKhoPhanThuoc' },
      ]},
      { groupTitleKey: 'page.phanThuoc.groupDanhMuc', modules: [
        { id: BASE('phan-thuoc', 'hang-hoa-phan-thuoc'), nameKey: 'page.phanThuoc.modules.hangHoaPhanThuoc' },
        { id: BASE('phan-thuoc', 'thiet-lap-de-xuat-mua-hang'), nameKey: 'page.phanThuoc.modules.thietLapDeXuatMuaHang' },
      ]},
    ],
  },
  {
    id: 'tai-chinh',
    nameKey: 'nav.taiChinh',
    color: 'cyan',
    groups: [
      /**
       * Quỹ farm — sổ quỹ tiền mặt theo CHI NHÁNH (không theo kho).
       * Phạm vi xem: farm nào xem farm đó (chi_nhanh_ids của nhân viên);
       * cap_bac = 1 hoặc quyền admin/all trên module → xem mọi chi nhánh.
       * Không có luồng duyệt nên không khai trong MODULES_WITH_APPROVE.
       */
      { groupTitleKey: 'page.taiChinh.groupQuyFarm', modules: [
        { id: BASE('tai-chinh', 'thu-chi-quy'), nameKey: 'page.taiChinh.modules.thuChiQuy' },
        { id: BASE('tai-chinh', 'thong-ke-quy'), nameKey: 'page.taiChinh.modules.thongKeQuy' },
        { id: BASE('tai-chinh', 'thiet-lap-quy'), nameKey: 'page.taiChinh.modules.thietLapQuy' },
      ]},
    ],
  },
  {
    id: 'he-thong',
    nameKey: 'nav.system',
    color: 'slate',
    groups: [
      { groupTitleKey: 'page.systemDashboard.orgChartGroup', modules: [
        { id: 'he-thong/phong-ban', nameKey: 'permission.module.departmentChart' },
        { id: 'he-thong/cap-bac', nameKey: 'permission.module.jobLevel' },
        { id: 'he-thong/chuc-vu', nameKey: 'permission.module.positionRole' },
        { id: 'he-thong/nhan-vien', nameKey: 'permission.module.employeeList' },
      ]},
      { groupTitleKey: 'page.systemDashboard.securityGroup', modules: [
        { id: 'he-thong/thong-tin-cong-ty', nameKey: 'permission.module.companyInfo' },
        { id: 'he-thong/chi-nhanh', nameKey: 'permission.module.branch' },
        { id: 'he-thong/phan-quyen', nameKey: 'permission.module.permission' },
        { id: 'he-thong/ket-noi-google', nameKey: 'permission.module.googleConnection' },
      ]},
    ],
  },
];

/** Danh sách phẳng tất cả module (id, nameKey) cho service / quyen_han */
export function getAllPermissionModules(): { id: string; nameKey: string }[] {
  const list: { id: string; nameKey: string }[] = [];
  PERMISSION_FUNCTIONS.forEach((fn) => {
    fn.groups.forEach((gr) => {
      gr.modules.forEach((m) => list.push({ id: m.id, nameKey: m.nameKey }));
    });
  });
  return list;
}

/** Path submenu có phân quyền (khớp với SIDEBAR_MENU) */
const SUBMENU_PATHS_WITH_PERMISSION = ['/hanh-chinh', '/mua-hang', '/quan-ly-nha-so-che', '/phan-thuoc', '/tai-chinh', '/he-thong'] as const;

/**
 * Lấy danh sách module id thuộc một submenu theo path (vd: /hanh-chinh -> [hanh-chinh/cong-viec, ...]).
 * Path không có trong PERMISSION_FUNCTIONS thì trả về [].
 */
export function getModuleIdsBySubmenuPath(path: string): string[] {
  const normalized = path.startsWith('/') ? path.slice(1) : path;
  const fn = PERMISSION_FUNCTIONS.find((f) => f.id === normalized);
  if (!fn) return [];
  const ids: string[] = [];
  fn.groups.forEach((gr) => {
    gr.modules.forEach((m) => ids.push(m.id));
  });
  return ids;
}

/** Trả về true nếu path là submenu dùng phân quyền (ẩn khi không có quyền xem module nào). */
export function isSubmenuWithPermission(path: string): boolean {
  return SUBMENU_PATHS_WITH_PERMISSION.includes(path as (typeof SUBMENU_PATHS_WITH_PERMISSION)[number]);
}

/** Slug thuộc nhóm kho-van trong config (URL /mua-hang nhưng module_id là kho-van/...) */
const KHO_VAN_SLUGS = new Set([
  'phieu-kho', 'kiem-ke-kho', 'ton-kho', 'bao-cao-nhap-xuat-ton',
  'danh-muc-hang-hoa', 'danh-sach-hang-hoa', 'danh-muc-ke-toan', 'danh-sach-kho', 'danh-sach-doi-tac',
]);

/**
 * Resolve (basePath, moduleSlug) từ URL sang permission module id.
 * VD: ('/hanh-chinh','cong-viec') -> 'hanh-chinh/cong-viec'; ('/mua-hang','phieu-kho') -> 'kho-van/phieu-kho'.
 */
export function getPermissionModuleId(basePath: string, moduleSlug: string): string {
  const base = basePath.startsWith('/') ? basePath.slice(1) : basePath;
  if (base === 'mua-hang' && KHO_VAN_SLUGS.has(moduleSlug)) return `kho-van/${moduleSlug}`;
  // Định biên vật tư: một trang, hai lối vào, chung một quyền.
  if (base === 'mua-hang' && moduleSlug === 'dinh-bien-vat-tu') return 'quan-ly-nha-so-che/dinh-bien-vat-tu';
  return `${base}/${moduleSlug}`;
}

/**
 * Từ path module (vd: '/hanh-chinh/cong-viec', '/mua-hang/phieu-kho') trả về permission module id.
 * Dùng để lọc thẻ dashboard theo quyền xem.
 */
export function getPermissionModuleIdFromPath(path: string): string {
  const normalized = path.startsWith('/') ? path.slice(1) : path;
  const parts = normalized.split('/');
  if (parts.length < 2) return '';
  return getPermissionModuleId(`/${parts[0]}`, parts[1]);
}
