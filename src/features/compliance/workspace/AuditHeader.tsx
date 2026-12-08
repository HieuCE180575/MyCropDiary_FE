import { Icon } from '../../../shared/components/Icon';
import { useLanguage } from '../../../shared/i18n/LanguageContext';
import type { ChecklistRunResp } from '../vietgapComplianceService';
import { getRunStatusLabel } from './types';

interface AuditHeaderProps {
  run: ChecklistRunResp;
  totalItems: number;
  completedItems: number;
  passedItems: number;
  failedItems: number;
  naItems?: number;
  pendingItems: number;
  missingEvidenceCount: number;
  compliancePercent: number;
  isLocked: boolean;
  isAutoChecking: boolean;
  isExporting: boolean;
  onAutoCheck: () => void;
  onExportPdf: () => void;
  onRequestLock: () => void;
  onClose: () => void;
}

export function AuditHeader({
  run,
  totalItems,
  completedItems,
  passedItems,
  failedItems,
  naItems = 0,
  pendingItems,
  missingEvidenceCount,
  compliancePercent,
  isLocked,
  isAutoChecking,
  isExporting,
  onAutoCheck,
  onExportPdf,
  onRequestLock,
  onClose,
}: AuditHeaderProps) {
  const { lang } = useLanguage();

  const completionPercent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
  const roundedCompliance = Math.round(compliancePercent);
  const clampedCompliance = Math.min(Math.max(roundedCompliance, 0), 100);
  const hasFailures = failedItems > 0;
  const dateDisplay = (run.completedAt || run.scheduledAt || run.createdAt)?.split('T')[0];

  const runStatusKey =
    run.runStatus === 'completed' || run.runStatus === 'in_progress' || run.runStatus === 'cancelled'
      ? run.runStatus
      : 'open';

  return (
    <header className="vgw-header">
      {/* Row 1: Season information and primary actions */}
      <div className="vgw-header-row1">
        <div className="vgw-identity">
          <div className="vgw-brand-icon">
            <Icon name="shield" size={20} />
          </div>

          <div className="vgw-identity-body">
            <div className="vgw-breadcrumb">
              <span>{lang === 'en' ? 'VietGAP Compliance' : 'Tuân thủ VietGAP'}</span>
              <span>/</span>
              <span>{lang === 'en' ? 'Assessment' : 'Đánh giá nội bộ'}</span>
              <span className={`vgw-run-status vgw-run-status--${runStatusKey}`}>
                <span className="vgw-run-status-dot" />
                <span>{getRunStatusLabel(run.runStatus, lang)}</span>
              </span>
            </div>

            <div className="vgw-title-line">
              <h2 className="vgw-title">
                {run.seasonName || (lang === 'en' ? 'General Crop Season' : 'Mùa vụ chung')}
              </h2>

              {run.blockName && <span className="vgw-chip vgw-chip--neutral">{run.blockName}</span>}

              {run.assignedToName && (
                <>
                  <span className="vgw-meta-sep">·</span>
                  <span className="vgw-meta-text">
                    {lang === 'en' ? 'Auditor: ' : 'Người đánh giá: '}
                    <strong>{run.assignedToName}</strong>
                  </span>
                </>
              )}

              {dateDisplay && (
                <>
                  <span className="vgw-meta-sep">·</span>
                  <span className="vgw-meta-text">{dateDisplay}</span>
                </>
              )}

              <span
                className="vgw-chip vgw-chip--version"
                title={
                  lang === 'en'
                    ? 'Checklist criteria version locked for this run'
                    : 'Phiên bản bộ tiêu chí được chốt cho đợt đánh giá này'
                }
              >
                {lang === 'en' ? 'Version' : 'Phiên bản'}: {run.checklistVersion || 'V1'}
              </span>

              <span className="vgw-chip vgw-chip--emerald">TCVN 11892-1:2017</span>
            </div>
          </div>
        </div>

        <div className="vgw-header-actions">
          <button
            type="button"
            className="vgw-btn"
            disabled={isAutoChecking || isLocked}
            onClick={onAutoCheck}
            title={
              lang === 'en'
                ? 'Run automatic evaluation rules'
                : 'Quét đối soát tự động từ dữ liệu nhật ký'
            }
          >
            <Icon name={isAutoChecking ? 'loader' : 'refresh'} size={14} className={isAutoChecking ? 'spin' : undefined} />
            <span>
              {isAutoChecking
                ? lang === 'en'
                  ? 'Scanning...'
                  : 'Đang quét...'
                : lang === 'en'
                  ? 'Auto-check'
                  : 'Quét tự động'}
            </span>
          </button>

          <button
            type="button"
            className="vgw-btn"
            disabled={isExporting}
            onClick={onExportPdf}
            title={lang === 'en' ? 'Export official A4 dossier' : 'Xuất biên bản thẩm định khổ A4'}
          >
            <Icon name={isExporting ? 'loader' : 'file-text'} size={14} className={isExporting ? 'spin' : undefined} />
            <span>
              {isExporting
                ? lang === 'en'
                  ? 'Exporting...'
                  : 'Đang xuất...'
                : lang === 'en'
                  ? 'Export PDF'
                  : 'Xuất PDF'}
            </span>
          </button>

          {!isLocked ? (
            <button
              type="button"
              className="vgw-btn vgw-btn--primary"
              onClick={onRequestLock}
              title={lang === 'en' ? 'Lock and freeze dossier' : 'Đóng băng hồ sơ tự đánh giá'}
            >
              <Icon name="lock" size={14} />
              <span>{lang === 'en' ? 'Lock Assessment' : 'Khóa hồ sơ'}</span>
            </button>
          ) : (
            <span className="vgw-chip vgw-chip--neutral">
              <Icon name="lock" size={12} />
              <span>{lang === 'en' ? 'Locked' : 'Đã khóa'}</span>
            </span>
          )}

          <span className="vgw-header-divider" aria-hidden="true" />

          <button
            type="button"
            className="vgw-btn vgw-btn--icon modal-close"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close workspace' : 'Đóng'}
            title={lang === 'en' ? 'Close' : 'Đóng'}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      </div>

      {/* Row 2: Evaluation progress, compliance score, and compact status summary */}
      <div className="vgw-header-row2">
        <div className="vgw-progress-group">
          <div className="vgw-progress-item">
            <div className="vgw-progress-label">
              <span>{lang === 'en' ? 'Evaluation Progress' : 'Tiến độ đánh giá'}</span>
              <span className="vgw-progress-value">
                {completedItems}/{totalItems} ({completionPercent}%)
              </span>
            </div>
            <div className="vgw-progress-track">
              <div
                className={`vgw-progress-fill ${completionPercent === 100 ? 'vgw-progress-fill--emerald' : 'vgw-progress-fill--blue'}`}
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>

          <div className="vgw-progress-item">
            <div className="vgw-progress-label">
              <span>{lang === 'en' ? 'Compliance Score' : 'Mức độ tuân thủ'}</span>
              <span className={`vgw-progress-value ${hasFailures ? 'vgw-progress-value--fail' : 'vgw-progress-value--pass'}`}>
                {roundedCompliance}%
                {!isLocked && (
                  <span className="vgw-progress-est">
                    {lang === 'en' ? '(est.)' : '(tạm tính)'}
                  </span>
                )}
              </span>
            </div>
            <div className="vgw-progress-track">
              <div
                className={`vgw-progress-fill ${hasFailures ? 'vgw-progress-fill--fail' : 'vgw-progress-fill--emerald'}`}
                style={{ width: `${clampedCompliance}%` }}
              />
            </div>
          </div>
        </div>

        <div className="vgw-summary-counts">
          <span className="vgw-stat-pill vgw-stat-pill--pass">
            {passedItems} {lang === 'en' ? 'Pass' : 'Đạt'}
          </span>
          <span className={`vgw-stat-pill ${failedItems > 0 ? 'vgw-stat-pill--fail' : ''}`}>
            {failedItems} {lang === 'en' ? 'Fail' : 'Chưa đạt'}
          </span>
          <span className={`vgw-stat-pill ${pendingItems > 0 ? 'vgw-stat-pill--pending' : ''}`}>
            {pendingItems} {lang === 'en' ? 'Pending' : 'Chờ'}
          </span>
          <span className="vgw-stat-pill vgw-stat-pill--na">
            {naItems} {lang === 'en' ? 'N/A' : 'K.áp dụng'}
          </span>
          {missingEvidenceCount > 0 && (
            <span className="vgw-stat-pill vgw-stat-pill--missing">
              <Icon name="camera" size={12} />
              <span>
                {missingEvidenceCount} {lang === 'en' ? 'Missing Evidence' : 'Thiếu minh chứng'}
              </span>
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
