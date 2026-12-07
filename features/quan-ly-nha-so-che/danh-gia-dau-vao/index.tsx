import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { List, Grid3x3, CalendarRange, BarChart3, PieChart } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import { useIsMobile } from '../../../lib/hooks/use-is-mobile';
import { useAuthStore } from '../../../store/useStore';
import DanhSachTab from './components/DanhSachTab';
import BangDanhGiaTab from './components/BangDanhGiaTab';
import TongHopTuanTab from './components/TongHopTuanTab';
import SoSanhThangTab from './components/SoSanhThangTab';
import TiLeLoiTab from './components/TiLeLoiTab';

const VALID_TABS = ['danh-sach', 'bang', 'tuan', 'thang', 'nhom-loi'] as const;
type TabId = (typeof VALID_TABS)[number];
/** Tab báo cáo chỉ super admin (`is_super_admin`) mới thấy; người khác chỉ có «Phiếu chuyến» + «Tổng hợp ngày». */
const TAB_CHI_SUPER_ADMIN: readonly TabId[] = ['tuan', 'thang', 'nhom-loi'];

/**
 * Đánh giá đầu vào: «Phiếu chuyến» (id `danh-sach`), «Tổng hợp ngày» (id `bang` — giữ cho link cũ từ Báo cáo
 * sơ chế / Dự báo), «Tổng hợp tuần», «So sánh tháng», «Tỷ lệ lỗi» (id `nhom-loi` — tỷ lệ lỗi theo nhóm
 * nguyên nhân). Cả trang nằm trong ModulePermissionGuard của route; ba tab cuối chỉ super admin thấy.
 */
const DanhGiaDauVaoPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const laSuperAdmin = useAuthStore((s) => s.user?.is_super_admin) === true;
  const tabFromUrl = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    VALID_TABS.includes(tabFromUrl as TabId) ? (tabFromUrl as TabId) : 'danh-sach'
  );
  // Tab trên URL đổi (back/forward, link) → đồng bộ tab đang mở, điều chỉnh ngay lúc render.
  const [prevTabFromUrl, setPrevTabFromUrl] = useState(tabFromUrl);
  if (tabFromUrl !== prevTabFromUrl) {
    setPrevTabFromUrl(tabFromUrl);
    if (VALID_TABS.includes(tabFromUrl as TabId)) setActiveTab(tabFromUrl as TabId);
  }

  // Link/URL trỏ thẳng tới tab bị khoá → rơi về «Phiếu chuyến».
  const tabHienThi: TabId = laSuperAdmin || !TAB_CHI_SUPER_ADMIN.includes(activeTab) ? activeTab : 'danh-sach';

  const handleTabChange = (id: string) => {
    if (!VALID_TABS.includes(id as TabId)) return;
    if (!laSuperAdmin && TAB_CHI_SUPER_ADMIN.includes(id as TabId)) return;
    setActiveTab(id as TabId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', id);
      return next;
    });
  };

  const tabs = useMemo(
    () => [
      // Điện thoại: nhãn ngắn một dòng (nhãn đầy đủ xuống 3 dòng trong 4 tab chia đều).
      { id: 'danh-sach', label: t(isMobile ? 'danhGiaDauVao.tabs.danhSachNgan' : 'danhGiaDauVao.tabs.danhSach'), icon: List },
      { id: 'bang', label: t(isMobile ? 'danhGiaDauVao.tabs.tongHopNgayNgan' : 'danhGiaDauVao.tabs.tongHopNgay'), icon: Grid3x3 },
      { id: 'tuan', label: t(isMobile ? 'danhGiaDauVao.tabs.tongHopTuanNgan' : 'danhGiaDauVao.tabs.tongHopTuan'), icon: CalendarRange },
      { id: 'thang', label: t(isMobile ? 'danhGiaDauVao.tabs.soSanhThangNgan' : 'danhGiaDauVao.tabs.soSanhThang'), icon: BarChart3 },
      { id: 'nhom-loi', label: t(isMobile ? 'danhGiaDauVao.tabs.tiLeLoiNgan' : 'danhGiaDauVao.tabs.tiLeLoi'), icon: PieChart },
    ].filter((tab) => laSuperAdmin || !TAB_CHI_SUPER_ADMIN.includes(tab.id as TabId)),
    [t, isMobile, laSuperAdmin]
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0">
        <TabGroup tabs={tabs} activeTab={tabHienThi} onChange={handleTabChange} />
      </div>
      <div className="flex-1 min-h-0 flex flex-col mt-1.5">
        {tabHienThi === 'danh-sach' && <DanhSachTab />}
        {tabHienThi === 'bang' && <BangDanhGiaTab />}
        {tabHienThi === 'tuan' && <TongHopTuanTab />}
        {tabHienThi === 'thang' && <SoSanhThangTab />}
        {tabHienThi === 'nhom-loi' && <TiLeLoiTab />}
      </div>
    </div>
  );
};

export default DanhGiaDauVaoPage;
