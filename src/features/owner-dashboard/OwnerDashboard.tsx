import { Link } from 'react-router-dom';
import { Icon } from '../../shared/components/Icon';
import { CropAreaChart, DemoTag, EnvironmentPanel, RecentActivityPanel, SeasonProgressPanel, UpcomingTasksPanel } from './OwnerDashboardPanels';
import { useCallback, useMemo } from 'react';
import { useLanguage } from '../../shared/i18n/LanguageContext';

import type { FarmSummary } from '../farm-management/api';
import { useApiData } from '../../shared/hooks/useApiData';

import { loadOwnerDashboard } from './dashboardApi';
import { areaInM2, formatArea } from './dashboardModel';

import '../../styles/owner-dashboard.css';

export function OwnerDashboard({ farm }: { farm: FarmSummary }) {
  const { lang, t: translate } = useLanguage();
  const load = useCallback((signal: AbortSignal) => loadOwnerDashboard(farm.id, signal), [farm.id]);
  const { data, loading, error, retry } = useApiData(load);
  const usableSeasons = useMemo(
    () => data?.seasons?.filter(season => ['active', 'planned', 'paused'].includes(season.seasonStatus.toLowerCase())) ?? [],
    [data?.seasons]
  );
  const seasons = usableSeasons;
  const activeSeasons = data?.seasons?.filter(season => season.seasonStatus.toLowerCase() === 'active').length ?? 0;
  const blocks = data?.blocks ? [...new Map(data.blocks.filter(block => block.status.toLowerCase() !== 'archived').map(block => [block.blockId, block])).values()] : [];
  const areas = blocks.map(block => areaInM2(block.areaValue, block.areaUnit));
  const totalArea = areas.reduce<number>((sum, area) => sum + (area ?? 0), 0);
  const staffCount = data?.staffCount ?? 0;
  const zonesCount = new Set((data?.zones ?? []).map(zone => zone.zoneId)).size;
  const crops = data?.crops ?? [];
  const tasks = data?.upcomingTasks ?? [];
  const recent = data?.recent ?? [];
  const address = data?.farm?.address?.trim() || [farm.district, farm.province].filter(Boolean).join(', ');
  const mainCrops = [...new Set(seasons.map(season => season.cropCategoryName).filter(Boolean))].slice(0, 2).join(', ');
  const metadata = [
    { icon: 'map-pin', label: 'Location', value: address || (lang === 'en' ? 'Not updated' : 'Chưa cập nhật'), demo: false },
    { icon: 'leaf', label: 'Scale', value: formatArea(totalArea, lang), demo: false },
    { icon: 'sprout', label: 'Main Crop', value: mainCrops || (lang === 'en' ? 'Not updated' : 'Chưa cập nhật'), demo: false },
    { icon: 'calendar', label: 'Active Crop Seasons', value: `${activeSeasons} ${lang === 'en' ? 'seasons' : 'mùa vụ'}`, demo: false },
  ];
  const stats = [
    { icon: 'gauge', label: 'Total Cultivated Area', value: formatArea(totalArea, lang), to: '/production-areas', sample: false, tone: 'green' },
    { icon: 'sprout', label: 'Active Crop Seasons', value: String(activeSeasons), to: '/crop-seasons', sample: false, tone: 'green' },
    { icon: 'users', label: 'Farm Workers', value: `${staffCount} ${lang === 'en' ? 'people' : 'người'}`, to: '/members', sample: false, tone: 'blue' },
    { icon: 'plots', label: 'Production Zones & Blocks', value: `${zonesCount} ${lang === 'en' ? 'zones' : 'khu'}`, to: '/production-areas', sample: false, tone: 'mint' },
  ];
  return <section className="owner-dashboard" aria-label={translate("Farm Overview")}>
    <header className="owner-hero">
      <Link to="/farm?edit=1" className="owner-edit-link ui-edit-action farm-edit-action"><Icon name="edit" size={16} />{lang === 'en' ? 'Edit Farm Information' : 'Chỉnh sửa thông tin trang trại'}</Link>
      <span className="owner-role-badge">{lang === 'en' ? 'FARM OWNER' : 'CHỦ TRANG TRẠI'}</span>
      <h1>{farm.farmName}<Icon name="leaf" size={30} /></h1>
      <p className="owner-hero-description">{lang === 'en' ? 'Sustainable farm management, aiming for clean and safe agricultural produce' : 'Quản lý trang trại bền vững, hướng đến nông sản sạch và an toàn'}</p>
      <div className="owner-hero-meta">{metadata.map(item => <div className="owner-meta-item" key={item.label}>
        <Icon name={item.icon} size={28} /><div><span>{translate(item.label)}</span>{loading ? <span className="owner-skeleton owner-meta-skeleton" /> : <strong>{item.value}{item.demo && <span className="owner-inline-demo">{translate('Sample Data')}</span>}</strong>}</div>
      </div>)}</div>
    </header>
    {(error || data?.issues.length) ? <div className="owner-data-notice" role="status"><Icon name="warning" size={15} /><span>{(lang === 'en' ? "Some data could not be loaded" : "Chưa tải được một số dữ liệu")}{data?.issues.length ? ': ' + data.issues.map(issue => issue).join(', ') : ''}.</span><button type="button" onClick={retry}>{(lang === 'en' ? "Retry" : "Thử lại")}</button></div> : null}
    <div className="owner-stat-grid">{stats.map(stat => <Link to={stat.to} className="owner-stat-card" key={stat.label}>
      <span className={'owner-stat-icon tone-' + stat.tone}><Icon name={stat.icon} size={28} /></span><div><span className="owner-stat-name">{translate(stat.label)}</span><div className="owner-stat-value-row">{loading ? <span className="owner-skeleton owner-stat-skeleton" /> : <strong>{stat.value}</strong>}{!loading && stat.sample && <DemoTag />}</div></div>
    </Link>)}</div>
    {loading ? <div className="owner-dashboard-loading" role="status"><span className="owner-sr-only">{(lang === 'en' ? "Loading farm overview..." : "Đang tải tổng quan trang trại...")}</span><div className="owner-skeleton" /><div className="owner-skeleton" /></div> : <>
      <div className="owner-middle-grid"><SeasonProgressPanel seasons={seasons} demo={false} /><CropAreaChart crops={crops} demo={false} /></div>
      <div className="owner-bottom-grid"><UpcomingTasksPanel tasks={tasks} demo={false} /><EnvironmentPanel environment={data?.environment ?? null} /><RecentActivityPanel records={recent} demo={false} /></div>
    </>}
  </section>;
}
