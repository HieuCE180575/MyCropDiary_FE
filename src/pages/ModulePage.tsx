import { Navigate } from 'react-router-dom';
import { Icon } from '../shared/components/Icon';
import { UserProfilePanel } from '../features/auth/UserProfilePanel';
import { FarmInfoPage } from './FarmInfoPage';
import { ManageFarmsPage } from './ManageFarmsPage';
import { KnowledgePage } from './KnowledgePage';
import { StaffManagementPage } from '../features/staff/StaffManagementPage';
import { ZoneListPage } from './zone';
import { FarmingActivitiesPage } from '../features/operations/FarmingActivitiesPage';
import { MaterialUsagePage } from '../features/operations/MaterialUsagePage';
import { HarvestPage } from '../features/operations/HarvestPage';
import { InputPurchasesPage } from '../features/operations/InputPurchasesPage';
import { SuppliersPage } from '../features/operations/SuppliersPage';
import { WarehouseInventoryPage } from '../features/inventory/WarehouseInventoryPage';
import { ExpensesPage } from '../features/operations/ExpensesPage';
import { CropSeasonsPage } from '../features/operations/CropSeasonsPage';
import { TasksPage } from '../features/operations/TasksPage';
import { VietGAPCompliancePage } from '../features/compliance/VietGAPCompliancePage';
import { VietGapStandardsPage } from '../features/compliance/VietGapStandardsPage';
import { InternalCriteriaPage } from '../features/compliance/InternalAssessmentCriteriaManager';
import { ReportsPage } from '../features/reports/ReportsPage';
import { AIAssistantPage } from '../features/ai/AIAssistantPage';

import { useLanguage } from '../shared/i18n/LanguageContext';
import type { ModuleDefinition } from '../shared/types/module';

import { useAuth } from '../features/auth';

export function ModulePage({ module }: { module: ModuleDefinition }) {
  const { lang } = useLanguage();
  const { user } = useAuth();
  if (module.key === 'password') return <Navigate to="/profile" replace />;

  if (module.key === 'farm') return <ManageFarmsPage />;
  if (module.key === 'farm-registration') return <FarmInfoPage defaultTab="register" />;
  if (module.key === 'knowledge') return <KnowledgePage />;
  if (module.key === 'members') return <StaffManagementPage />;
  if (module.key === 'production') return <ZoneListPage />;
  if (module.key === 'activities') return <FarmingActivitiesPage />;
  if (module.key === 'materials') return <MaterialUsagePage />;
  if (module.key === 'harvests') return <HarvestPage />;
  if (module.key === 'seasons') return <CropSeasonsPage />;
  if (module.key === 'tasks') return <TasksPage />;
  if (module.key === 'checklists' || module.key === 'assessments') return <VietGAPCompliancePage initialTab="checklists" />;
  if (module.key === 'internal-criteria') return <InternalCriteriaPage />;
  if (module.key === 'standards' || module.key === 'vietgap-standards') return <VietGapStandardsPage />;
  if (module.key === 'environment') return <VietGAPCompliancePage initialTab="environment" />;
  if (module.key === 'training') return <VietGAPCompliancePage initialTab="training" />;
  if (module.key === 'waste') return <VietGAPCompliancePage initialTab="waste" />;
  if (module.key === 'equipment') return <VietGAPCompliancePage initialTab="equipment" />;
  if (module.key === 'complaints') return <VietGAPCompliancePage initialTab="complaints" />;
  if (module.key === 'reports') return <ReportsPage />;
  if (module.key === 'expenses') return <ExpensesPage />;
  if (module.key === 'purchases') return <InputPurchasesPage />;
  if (module.key === 'suppliers') return <SuppliersPage />;
  if (module.key === 'warehouses') return <WarehouseInventoryPage />;
  if (module.key === 'ai') return <AIAssistantPage initialTab="ai" />;
  if (module.key === 'ai-history') return <AIAssistantPage initialTab="ai-history" />;
  if (module.key === 'ai-feedback') return <AIAssistantPage initialTab="ai-feedback" />;
  if (module.key === 'ai-drafts') return <AIAssistantPage initialTab="ai-drafts" />;

  const displayName = user?.fullName?.trim() || user?.email || (lang === 'en' ? "VietGAP user" : 'Người dùng VietGAP');

  return (
    <section className="profile-page-section">
      <div className="profile-container">
        {/* Profile Hero Card */}
        <div className="profile-hero-card">
          <div className="profile-hero-avatar-wrap">
            <span className="profile-hero-avatar">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={displayName}
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              ) : (
                <Icon name="user" />
              )}
            </span>
          </div>
          <div className="profile-hero-info">
            <div className="profile-hero-badges">
              <span className="profile-tag-pill">{lang === 'en' ? 'Personal profile' : 'Hồ sơ cá nhân'}</span>
            </div>
            <h2 className="profile-hero-name">{displayName}</h2>
            <p className="profile-hero-email"><Icon name="mail" />{user?.email || (lang === 'en' ? 'No email provided' : 'Chưa cập nhật email')}</p>
          </div>
        </div>

        <div className="profile-layout">
          <UserProfilePanel />
        </div>
      </div>
    </section>
  );
}
