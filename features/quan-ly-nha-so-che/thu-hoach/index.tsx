import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { List, BarChart3, Users } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import DanhSachTab from './components/DanhSachTab';
import ThongKeTab from './components/ThongKeTab';
import KeHoachNhanSuTab from './components/KeHoachNhanSuTab';
import { useKeHoachNhanSuQuyen } from './hooks/use-ke-hoach-nhan-su';

const VALID_TABS = ['nhap-lieu', 'stats', 'ke-hoach-nhan-su'] as const;
type TabId = (typeof VALID_TABS)[number];

const ThuHoachPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const quyenNhanSu = useKeHoachNhanSuQuyen();
  const hienNhanSu = quyenNhanSu.canView || quyenNhanSu.isLoading;
  const tabFromUrl = searchParams.get('tab');
  const [tabDaChon, setActiveTab] = useState<TabId>(() =>
    VALID_TABS.includes(tabFromUrl as TabId) ? (tabFromUrl as TabId) : 'nhap-lieu'
  );
  // Tab trên URL đổi (back/forward, link) → đồng bộ tab đang mở, điều chỉnh ngay lúc render.
  const [prevTabFromUrl, setPrevTabFromUrl] = useState(tabFromUrl);
  if (tabFromUrl !== prevTabFromUrl) {
    setPrevTabFromUrl(tabFromUrl);
    if (VALID_TABS.includes(tabFromUrl as TabId)) setActiveTab(tabFromUrl as TabId);
  }

  const handleTabChange = (id: string) => {
    if (VALID_TABS.includes(id as TabId)) {
      setActiveTab(id as TabId);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', id);
        return next;
      });
    }
  };

  // Không có quyền xem tab nhân sự (link cũ / bị thu quyền) → về Nhập liệu.
  const activeTab: TabId = tabDaChon === 'ke-hoach-nhan-su' && !hienNhanSu ? 'nhap-lieu' : tabDaChon;

  const tabs = useMemo(
    () => [
      { id: 'nhap-lieu', label: t('thuHoach.tabs.nhapLieu'), icon: List },
      { id: 'stats', label: t('thuHoach.tabs.thongKe'), icon: BarChart3 },
      ...(hienNhanSu ? [{ id: 'ke-hoach-nhan-su', label: t('thuHoach.tabs.keHoachNhanSu'), icon: Users }] : []),
    ],
    [t, hienNhanSu]
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0">
        <TabGroup tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />
      </div>

      <div className="flex-1 min-h-0 flex flex-col mt-1.5">
        {activeTab === 'nhap-lieu' && <DanhSachTab />}
        {activeTab === 'stats' && (
          <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
            <ThongKeTab />
          </div>
        )}
        {activeTab === 'ke-hoach-nhan-su' && (
          <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
            <KeHoachNhanSuTab />
          </div>
        )}
      </div>
    </div>
  );
};

export default ThuHoachPage;
