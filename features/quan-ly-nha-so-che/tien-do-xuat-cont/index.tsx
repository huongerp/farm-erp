import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Boxes, Warehouse } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import NoiDungTienDo from './components/NoiDungTienDo';

export default function TienDoXuatContPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'ton-kho' ? 'ton-kho' : 'tien-do';
  const doi = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', id); return n; }, { replace: true });
  return (
    <div className="relative flex h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] flex-col md:h-[calc(100dvh-4.5rem)]">
      <div className="z-0 flex shrink-0 items-center justify-between gap-2">
        <TabGroup tabs={[
          { id: 'tien-do', label: t('tienDoXuatCont.tabs.tienDo'), icon: Boxes },
          { id: 'ton-kho', label: t('tienDoXuatCont.tabs.tonKho'), icon: Warehouse },
        ]} activeTab={tab} onChange={doi} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col"><NoiDungTienDo /></div>
    </div>
  );
}
