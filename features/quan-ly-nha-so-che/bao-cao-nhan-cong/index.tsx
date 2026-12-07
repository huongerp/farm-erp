import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { List, CalendarDays, Coins, Calculator } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import DanhSachTab from './components/DanhSachTab';
import TongHopNgayTab from './components/TongHopNgayTab';
import ThuongVuotThangTab from './components/ThuongVuotThangTab';
import LuongKhoanTab from './components/LuongKhoanTab';
import { useIsMobile } from '../../../lib/hooks/use-is-mobile';
import { useAuthStore } from '../../../store/useStore';

const VALID_TABS = ['list', 'tong-hop', 'thuong-vuot', 'luong-khoan'] as const;
type TabId = (typeof VALID_TABS)[number];
/** Tab báo cáo chỉ super admin (`is_super_admin`) mới thấy; người khác chỉ có «Danh sách phiếu». */
const TAB_CHI_SUPER_ADMIN: readonly TabId[] = ['tong-hop', 'thuong-vuot', 'luong-khoan'];

const BaoCaoNhanCongPage: React.FC = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const laSuperAdmin = useAuthStore((s) => s.user?.is_super_admin) === true;
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    VALID_TABS.includes(tabFromUrl as TabId) ? (tabFromUrl as TabId) : 'list'
  );
  // Tab trên URL đổi (back/forward, link) → đồng bộ tab đang mở, điều chỉnh ngay lúc render.
  const [prevTabFromUrl, setPrevTabFromUrl] = useState(tabFromUrl);
  if (tabFromUrl !== prevTabFromUrl) {
    setPrevTabFromUrl(tabFromUrl);
    if (VALID_TABS.includes(tabFromUrl as TabId)) setActiveTab(tabFromUrl as TabId);
  }

  // Link/URL trỏ thẳng tới tab bị khoá → rơi về «Danh sách phiếu».
  const tabHienThi: TabId = laSuperAdmin || !TAB_CHI_SUPER_ADMIN.includes(activeTab) ? activeTab : 'list';

  const handleTabChange = (id: string) => {
    if (!laSuperAdmin && TAB_CHI_SUPER_ADMIN.includes(id as TabId)) return;
    if (VALID_TABS.includes(id as TabId)) {
      setActiveTab(id as TabId);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', id);
        return next;
      });
    }
  };

  const tabs = useMemo(
    () => [
      { id: 'list', label: t(isMobile ? 'baoCaoNhanCong.tabs.listShort' : 'baoCaoNhanCong.tabs.list'), icon: List },
      { id: 'tong-hop', label: t(isMobile ? 'baoCaoNhanCong.tabs.tongHopShort' : 'baoCaoNhanCong.tabs.tongHop'), icon: CalendarDays },
      { id: 'thuong-vuot', label: t(isMobile ? 'baoCaoNhanCong.tabs.thuongVuotShort' : 'baoCaoNhanCong.tabs.thuongVuot'), icon: Coins },
      { id: 'luong-khoan', label: t(isMobile ? 'baoCaoNhanCong.tabs.luongKhoanShort' : 'baoCaoNhanCong.tabs.luongKhoan'), icon: Calculator },
    ].filter((tab) => laSuperAdmin || !TAB_CHI_SUPER_ADMIN.includes(tab.id as TabId)),
    [t, isMobile, laSuperAdmin]
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0">
        <TabGroup tabs={tabs} activeTab={tabHienThi} onChange={handleTabChange} />
      </div>

      <div className="flex-1 min-h-0 flex flex-col mt-1.5">
        {tabHienThi === 'list' && <DanhSachTab />}
        {tabHienThi === 'tong-hop' && <TongHopNgayTab />}
        {tabHienThi === 'thuong-vuot' && <ThuongVuotThangTab />}
        {tabHienThi === 'luong-khoan' && <LuongKhoanTab />}
      </div>
    </div>
  );
};

export default BaoCaoNhanCongPage;
