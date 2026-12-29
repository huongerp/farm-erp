import type { LucideIcon } from 'lucide-react';
import { Sprout, Truck, PackagePlus, Package, BookOpen, Users, Layers, Boxes, BarChart3, ClipboardList, ClipboardCheck, ClipboardPen, Settings, BadgeCheck, UserCheck, ListChecks, Wrench, FlaskConical, SprayCan, MessageSquareWarning, Clock, ShieldCheck, Scale } from 'lucide-react';
import type { ModuleItem } from '../components/dashboard/SubModuleCard';
import type { ModuleGroup } from '../components/dashboard/ModuleDashboardLayout';

const BASE_PATH = '/quan-ly-nha-so-che';

export interface QuanLyNhaSoCheModuleConfig {
  slug: string;
  titleKey: string;
  descKey: string;
  icon: LucideIcon;
  color: string;
}

function slugToTitleKey(slug: string): string {
  return slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

export function getQuanLyNhaSoCheModuleTitleKeyBySlug(slug: string): string {
  const key = slugToTitleKey(slug);
  return `page.quanLyNhaSoChe.modules.${key}`;
}

/** Slug module Quản lý nhà sơ chế (dashboard, breadcrumb, hướng dẫn). Kho phân thuốc dùng slug riêng để không trùng kho vận /mua-hang. */
export const QUAN_LY_NHA_SO_CHE_MODULE_SLUGS: string[] = [
  'dang-ky-nhan-hang',
  'dang-ky-tham-quan',
  'nhat-ky-pha-phen',
  'nhat-ky-phun-cui',
  'giam-sat-chat-luong',
  'danh-gia-dau-vao',
  'phan-anh-khach-hang',
  'thu-hoach',
  'bao-cao-nhan-cong',
  'bao-cao-so-che',
  'kpi-giam-sat',
  'kpi-audit',
  'du-bao-sl-dong-thung',
  'tien-do-xuat-cont',
  'thong-ke-san-xuat',
  'tang-ca',
  'de-xuat-mua-hang',
  'phieu-kho-phan-thuoc',
  'kiem-ke-kho-phan-thuoc',
  'ton-kho-phan-thuoc',
  'dinh-bien-vat-tu',
  'hang-hoa-phan-thuoc',
  'thiet-lap-de-xuat-mua-hang',
  'checklist-ban-giao',
  'bao-duong-thiet-bi',
  'checklist-mau',
];

function buildItem(
  config: QuanLyNhaSoCheModuleConfig,
  t: (key: string) => string,
  navigate: (path: string) => void
): ModuleItem {
  return {
    title: t(config.titleKey),
    description: t(config.descKey),
    icon: config.icon,
    color: config.color,
    action: () => navigate(`${BASE_PATH}/${config.slug}`),
    moduleId: `${BASE_PATH}/${config.slug}`,
  };
}

/**
 * Nhóm và module cho submenu Quản lý nhà sơ chế.
 */
export function getQuanLyNhaSoCheGroups(
  t: (key: string) => string,
  navigate: (path: string) => void
): ModuleGroup[] {
  const item = (c: QuanLyNhaSoCheModuleConfig) => buildItem(c, t, navigate);

  return [
    {
      groupTitle: t('page.quanLyNhaSoChe.groupPhieu'),
      items: [
        item({
          slug: 'dang-ky-nhan-hang',
          titleKey: 'page.quanLyNhaSoChe.modules.dangKyNhanHang',
          descKey: 'page.quanLyNhaSoChe.descs.dangKyNhanHang',
          icon: Truck,
          color: 'bg-sky-600',
        }),
        item({
          slug: 'dang-ky-tham-quan',
          titleKey: 'page.quanLyNhaSoChe.modules.dangKyThamQuan',
          descKey: 'page.quanLyNhaSoChe.descs.dangKyThamQuan',
          icon: UserCheck,
          color: 'bg-rose-500',
        }),
        item({
          slug: 'nhat-ky-pha-phen',
          titleKey: 'page.quanLyNhaSoChe.modules.nhatKyPhaPhen',
          descKey: 'page.quanLyNhaSoChe.descs.nhatKyPhaPhen',
          icon: FlaskConical,
          color: 'bg-blue-600',
        }),
        item({
          slug: 'nhat-ky-phun-cui',
          titleKey: 'page.quanLyNhaSoChe.modules.nhatKyPhunCui',
          descKey: 'page.quanLyNhaSoChe.descs.nhatKyPhunCui',
          icon: SprayCan,
          color: 'bg-amber-600',
        }),
      ],
    },
    {
      groupTitle: t('page.quanLyNhaSoChe.groupChatLuong'),
      items: [
        item({
          slug: 'giam-sat-chat-luong',
          titleKey: 'page.quanLyNhaSoChe.modules.giamSatChatLuong',
          descKey: 'page.quanLyNhaSoChe.descs.giamSatChatLuong',
          icon: BadgeCheck,
          color: 'bg-teal-600',
        }),
        item({
          slug: 'danh-gia-dau-vao',
          titleKey: 'page.quanLyNhaSoChe.modules.danhGiaDauVao',
          descKey: 'page.quanLyNhaSoChe.descs.danhGiaDauVao',
          icon: ClipboardPen,
          color: 'bg-fuchsia-600',
        }),
        item({
          slug: 'phan-anh-khach-hang',
          titleKey: 'page.quanLyNhaSoChe.modules.phanAnhKhachHang',
          descKey: 'page.quanLyNhaSoChe.descs.phanAnhKhachHang',
          icon: MessageSquareWarning,
          color: 'bg-rose-600',
        }),
      ],
    },
    {
      groupTitle: t('page.quanLyNhaSoChe.groupKeHoach'),
      items: [
        item({
          slug: 'thu-hoach',
          titleKey: 'page.quanLyNhaSoChe.modules.thuHoach',
          descKey: 'page.quanLyNhaSoChe.descs.thuHoach',
          icon: Sprout,
          color: 'bg-emerald-500',
        }),
        item({
          slug: 'bao-cao-nhan-cong',
          titleKey: 'page.quanLyNhaSoChe.modules.baoCaoNhanCong',
          descKey: 'page.quanLyNhaSoChe.descs.baoCaoNhanCong',
          icon: Users,
          color: 'bg-cyan-600',
        }),
        item({
          slug: 'bao-cao-so-che',
          titleKey: 'page.quanLyNhaSoChe.modules.baoCaoSoChe',
          descKey: 'page.quanLyNhaSoChe.descs.baoCaoSoChe',
          icon: Layers,
          color: 'bg-sky-600',
        }),
        item({
          slug: 'kpi-giam-sat',
          titleKey: 'page.quanLyNhaSoChe.modules.kpiGiamSat',
          descKey: 'page.quanLyNhaSoChe.descs.kpiGiamSat',
          icon: ClipboardCheck,
          color: 'bg-indigo-600',
        }),
        item({
          slug: 'kpi-audit',
          titleKey: 'page.quanLyNhaSoChe.modules.kpiAudit',
          descKey: 'page.quanLyNhaSoChe.descs.kpiAudit',
          icon: ShieldCheck,
          color: 'bg-teal-600',
        }),
        item({
          slug: 'du-bao-sl-dong-thung',
          titleKey: 'page.quanLyNhaSoChe.modules.duBaoSlDongThung',
          descKey: 'page.quanLyNhaSoChe.descs.duBaoSlDongThung',
          icon: Boxes,
          color: 'bg-violet-600',
        }),
        item({
          slug: 'tien-do-xuat-cont',
          titleKey: 'page.quanLyNhaSoChe.modules.tienDoXuatCont',
          descKey: 'page.quanLyNhaSoChe.descs.tienDoXuatCont',
          icon: Truck,
          color: 'bg-blue-600',
        }),
        item({
          slug: 'thong-ke-san-xuat',
          titleKey: 'page.quanLyNhaSoChe.modules.thongKeSanXuat',
          descKey: 'page.quanLyNhaSoChe.descs.thongKeSanXuat',
          icon: BarChart3,
          color: 'bg-indigo-600',
        }),
        item({
          slug: 'tang-ca',
          titleKey: 'page.quanLyNhaSoChe.modules.tangCa',
          descKey: 'page.quanLyNhaSoChe.descs.tangCa',
          icon: Clock,
          color: 'bg-amber-600',
        }),
      ],
    },
    {
      groupTitle: t('page.quanLyNhaSoChe.groupChecklist'),
      items: [
        item({
          slug: 'checklist-ban-giao',
          titleKey: 'page.quanLyNhaSoChe.modules.checklistBanGiao',
          descKey: 'page.quanLyNhaSoChe.descs.checklistBanGiao',
          icon: ClipboardCheck,
          color: 'bg-emerald-600',
        }),
        item({
          slug: 'bao-duong-thiet-bi',
          titleKey: 'page.quanLyNhaSoChe.modules.baoDuongThietBi',
          descKey: 'page.quanLyNhaSoChe.descs.baoDuongThietBi',
          icon: Wrench,
          color: 'bg-green-700',
        }),
        item({
          slug: 'checklist-mau',
          titleKey: 'page.quanLyNhaSoChe.modules.checklistMau',
          descKey: 'page.quanLyNhaSoChe.descs.checklistMau',
          icon: ListChecks,
          color: 'bg-lime-700',
        }),
      ],
    },
    {
      groupTitle: t('page.quanLyNhaSoChe.groupKhoPhanThuoc'),
      items: [
        item({
          slug: 'de-xuat-mua-hang',
          titleKey: 'page.quanLyNhaSoChe.modules.deXuatMuaHang',
          descKey: 'page.quanLyNhaSoChe.descs.deXuatMuaHang',
          icon: ClipboardList,
          color: 'bg-orange-500',
        }),
        item({
          slug: 'phieu-kho-phan-thuoc',
          titleKey: 'page.quanLyNhaSoChe.modules.phieuKhoPhanThuoc',
          descKey: 'page.quanLyNhaSoChe.descs.phieuKhoPhanThuoc',
          icon: PackagePlus,
          color: 'bg-lime-600',
        }),
        item({
          slug: 'kiem-ke-kho-phan-thuoc',
          titleKey: 'page.quanLyNhaSoChe.modules.kiemKeKhoPhanThuoc',
          descKey: 'page.quanLyNhaSoChe.descs.kiemKeKhoPhanThuoc',
          icon: ClipboardCheck,
          color: 'bg-rose-600',
        }),
        item({
          slug: 'ton-kho-phan-thuoc',
          titleKey: 'page.quanLyNhaSoChe.modules.tonKhoPhanThuoc',
          descKey: 'page.quanLyNhaSoChe.descs.tonKhoPhanThuoc',
          icon: Package,
          color: 'bg-teal-600',
        }),
        item({
          slug: 'dinh-bien-vat-tu',
          titleKey: 'page.quanLyNhaSoChe.modules.dinhBienVatTu',
          descKey: 'page.quanLyNhaSoChe.descs.dinhBienVatTu',
          icon: Scale,
          color: 'bg-indigo-600',
        }),
        item({
          slug: 'hang-hoa-phan-thuoc',
          titleKey: 'page.quanLyNhaSoChe.modules.hangHoaPhanThuoc',
          descKey: 'page.quanLyNhaSoChe.descs.hangHoaPhanThuoc',
          icon: BookOpen,
          color: 'bg-amber-600',
        }),
        item({
          slug: 'thiet-lap-de-xuat-mua-hang',
          titleKey: 'page.quanLyNhaSoChe.modules.thietLapDeXuatMuaHang',
          descKey: 'page.quanLyNhaSoChe.descs.thietLapDeXuatMuaHang',
          icon: Settings,
          color: 'bg-slate-500',
        }),
      ],
    },
  ];
}
