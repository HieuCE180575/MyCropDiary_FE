import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { FarmRegistrationNewPage } from '../pages/FarmRegistrationNewPage';
import { FarmRegistrationDetailPage } from '../pages/FarmRegistrationDetailPage';
import { FarmDetailRoute, LegacyFarmRoute } from '../pages/FarmRoutes';
import { KnowledgePage } from '../pages/KnowledgePage';
import { KnowledgeDetailPage } from '../pages/KnowledgeDetailPage';
import { LoginPage } from '../pages/LoginPage';
import { HomePage } from '../pages/HomePage';
import { AboutPage } from '../pages/AboutPage';
import { FeaturesPage } from '../pages/FeaturesPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ModulePage } from '../pages/ModulePage';
import { InternalAssessmentDetailPage } from '../features/compliance/InternalAssessmentDetailPage';
import { InternalAssessmentCreatePage } from '../features/compliance/InternalAssessmentCreatePage';
import { TrainingDetailPage } from '../features/compliance/TrainingDetailPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProtectedRoute } from '../features/auth';
import { ModuleAccess } from '../features/auth/ModuleAccess';
import { AdminPage } from '../features/admin/AdminPage';
import { ZoneListPage, ZoneFormPage, ZoneDetailPage, BlockDetailPage } from '../pages/zone';
import { CropSeasonsPage } from '../features/operations/CropSeasonsPage';
import { LanguageProvider } from '../shared/i18n/LanguageContext';
import { FormErrorVisibility } from '../shared/components/FormErrorVisibility';

import { moduleDefinitions } from './routes/moduleDefinitions';

const farmModule = moduleDefinitions.find(module => module.key === 'farm')!;

export function App() {
  return (
    <LanguageProvider>
      <FormErrorVisibility />
      <Routes>
        {/* Public pages wrapped in shared PublicLayout */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/knowledge" element={<KnowledgePage />} />
          <Route path="/knowledge/:id" element={<KnowledgeDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
        </Route>

        {/* Protected pages */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route
              path="/dashboard"
              element={<DashboardPage />}
            />

            <Route path="/farm-registration" element={<Navigate to="/farms/new" replace />} />
            <Route path="/farm" element={<LegacyFarmRoute />} />
            <Route path="/farms/new" element={<ModuleAccess module={farmModule}><FarmRegistrationNewPage /></ModuleAccess>} />
            <Route path="/farms/registrations/:registrationId" element={<ModuleAccess module={farmModule}><FarmRegistrationDetailPage /></ModuleAccess>} />
            <Route path="/farms/:farmId" element={<ModuleAccess module={farmModule}><FarmDetailRoute /></ModuleAccess>} />
            <Route path="/workers" element={<Navigate to="/members" replace />} />
            <Route path="/harvest" element={<Navigate to="/harvests" replace />} />
            <Route path="/zones" element={<ZoneListPage />} />
            <Route path="/zones/new" element={<ZoneFormPage mode="create" />} />
            <Route path="/zones/:zoneId" element={<ZoneDetailPage />} />
            <Route path="/zones/:zoneId/edit" element={<ZoneFormPage mode="edit" />} />
            <Route path="/zones/:zoneId/blocks/:blockId" element={<BlockDetailPage />} />

            <Route path="/blocks" element={<ZoneListPage />} />
            <Route path="/blocks/:blockId" element={<BlockDetailPage />} />
            <Route path="/crop-seasons/:cropSeasonId" element={<CropSeasonsPage />} />

            <Route path="/production-areas" element={<ZoneListPage />} />
            <Route path="/production-areas/new" element={<ZoneFormPage mode="create" />} />
            <Route path="/production-areas/:productionAreaId" element={<ZoneDetailPage />} />

            {/* Standard modules rendered through unified container */}
            <Route path="/training/:trainingId" element={<ModuleAccess module={moduleDefinitions.find(module => module.key === 'training')!}><TrainingDetailPage /></ModuleAccess>} />
            <Route path="/assessments/:assessmentId" element={<ModuleAccess module={moduleDefinitions.find(module => module.key === 'assessments')!}><InternalAssessmentDetailPage /></ModuleAccess>} />
            <Route path="/assessments/new" element={<ModuleAccess module={moduleDefinitions.find(module => module.key === 'assessments')!}><InternalAssessmentCreatePage /></ModuleAccess>} />
            {moduleDefinitions.map((module) => (
              <Route
                key={module.key}
                path={module.path}
                element={
                  <ModuleAccess module={module}>
                    {module.group === 'admin' ? (
                      <AdminPage moduleKey={module.key} />
                    ) : (
                      <ModulePage module={module} />
                    )}
                  </ModuleAccess>
                }
              />
            ))}
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </LanguageProvider>
  );
}
