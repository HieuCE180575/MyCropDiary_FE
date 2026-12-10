import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../../shared/components/Icon';
import { useLanguage } from '../../../shared/i18n/LanguageContext';
import { updateChecklistItemApi } from '../vietgapComplianceService';
import type {
  ChecklistResultItemResp,
  UpdateChecklistItemPayload,
} from '../vietgapComplianceService';
import { isAutoEvaluatedCriterion } from './vietgapCriteriaKnowledge';
import {
  getLocalizedCriterionKnowledge,
  getLocalizedCriterionName,
  localizeChecklistNote,
} from './vietgapCriteriaI18n';
import {
  getCategoryDisplayName,
  getResultStatusLabel,
  getRuleLevelKey,
  getRuleLevelLabel,
} from './types';

interface ChecklistDetailPanelProps {
  item: ChecklistResultItemResp | null;
  currentIndex: number;
  totalFiltered: number;
  isLocked: boolean;
  farmId: number;
  runId: number;
  farmMapUrl?: string | null;
  onUpdate: (updated: ChecklistResultItemResp) => void;
  onPrev: () => void;
  onNext: () => void;
  onBackToList?: () => void;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function ChecklistDetailPanel({
  item,
  currentIndex,
  totalFiltered,
  isLocked,
  farmId,
  runId,
  farmMapUrl,
  onUpdate,
  onPrev,
  onNext,
  onBackToList,
}: ChecklistDetailPanelProps) {
  const { lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const [savingStatus, setSavingStatus] = useState<SaveState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [guidanceOpen, setGuidanceOpen] = useState<boolean>(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);

  // Preserve unsaved note drafts per resultId so switching criteria never loses user input
  const [draftNotesById, setDraftNotesById] = useState<Record<number, string>>({});

  useEffect(() => {
    setSavingStatus('idle');
    setErrorMessage(null);
    setIsLightboxOpen(false);
    setGuidanceOpen(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [item?.resultId]);

  if (!item) {
    return (
      <section className="vgw-inspector" aria-label={lang === 'en' ? 'Criterion Details' : 'Chi tiết tiêu chí'}>
        <div className="vgw-empty">
          <Icon name="check" size={28} />
          <p className="vgw-empty-title">
            {lang === 'en' ? 'No criterion selected' : 'Chưa có tiêu chí nào được chọn'}
          </p>
          <p className="vgw-empty-desc">
            {lang === 'en'
              ? 'Select a criterion from the list or adjust your filters to inspect details and record evidence.'
              : 'Chọn một tiêu chí từ danh sách hoặc điều chỉnh bộ lọc để xem chi tiết và cập nhật minh chứng.'}
          </p>
        </div>
      </section>
    );
  }

  const knowledge = getLocalizedCriterionKnowledge(item.ruleCode, lang);
  const displayRuleName = getLocalizedCriterionName(item.ruleCode, item.ruleName, lang);
  const isAuto = isAutoEvaluatedCriterion(item.ruleCode) || Boolean(item.isAutoEvaluated);
  const levelKey = getRuleLevelKey(item.ruleLevel);
  const statusKey =
    item.resultStatus === 'pass' ||
    item.resultStatus === 'fail' ||
    item.resultStatus === 'not_applicable'
      ? item.resultStatus
      : 'pending';

  const savedNotes = item.notes ?? '';
  const hasDraft = Object.prototype.hasOwnProperty.call(draftNotesById, item.resultId);
  const currentNotes = hasDraft ? draftNotesById[item.resultId] : savedNotes;
  const isNotesDirty = currentNotes !== savedNotes;
  const showMissingEvidenceWarning = item.resultStatus === 'pass' && Boolean(item.isMissingEvidence);

  const performUpdate = async (
    patch: Partial<UpdateChecklistItemPayload>,
    previousItem: ChecklistResultItemResp
  ) => {
    if (isLocked) return;
    setSavingStatus('saving');
    setErrorMessage(null);

    const payload: UpdateChecklistItemPayload = {
      resultStatus: (patch.resultStatus ??
        previousItem.resultStatus) as UpdateChecklistItemPayload['resultStatus'],
      notes: patch.notes !== undefined ? patch.notes : (previousItem.notes ?? null),
      evidenceImageUrl:
        patch.evidenceImageUrl !== undefined
          ? patch.evidenceImageUrl
          : (previousItem.evidenceImageUrl ?? null),
      evidenceReferenceType: previousItem.evidenceReferenceType ?? null,
      evidenceReferenceId: previousItem.evidenceReferenceId ?? null,
    };

    try {
      const updated = await updateChecklistItemApi(farmId, runId, previousItem.resultId, payload);
      onUpdate(updated);
      setSavingStatus('saved');
      setTimeout(() => {
        setSavingStatus((curr) => (curr === 'saved' ? 'idle' : curr));
      }, 2000);
    } catch (err) {
      onUpdate(previousItem);
      setSavingStatus('error');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Update failed, reverted changes.'
            : 'Cập nhật thất bại, đã khôi phục trạng thái.'
      );
    }
  };

  const handleStatusChange = (newStatus: UpdateChecklistItemPayload['resultStatus']) => {
    if (item.resultStatus === newStatus || isLocked || savingStatus === 'saving') return;
    const prev = { ...item };
    const optimistic: ChecklistResultItemResp = { ...item, resultStatus: newStatus };
    onUpdate(optimistic);
    void performUpdate({ resultStatus: newStatus }, prev);
  };

  const handleNotesChange = (value: string) => {
    setDraftNotesById((prev) => ({ ...prev, [item.resultId]: value }));
  };

  const handleSaveNotes = async () => {
    if (isLocked || savingStatus === 'saving') return;
    const prev = { ...item };
    const nextNotes = currentNotes.trim() ? currentNotes : null;
    onUpdate({ ...item, notes: nextNotes });
    await performUpdate({ notes: nextNotes }, prev);
    setDraftNotesById((d) => {
      const copy = { ...d };
      delete copy[item.resultId];
      return copy;
    });
  };

  const handleCancelNotes = () => {
    setDraftNotesById((d) => {
      const copy = { ...d };
      delete copy[item.resultId];
      return copy;
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isLocked) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(
        lang === 'en'
          ? 'Image file size exceeds 5MB limit.'
          : 'Kích thước ảnh vượt quá giới hạn 5MB.'
      );
      setSavingStatus('error');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        const prev = { ...item };
        onUpdate({ ...item, evidenceImageUrl: dataUrl });
        void performUpdate({ evidenceImageUrl: dataUrl }, prev);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveEvidence = () => {
    if (isLocked || savingStatus === 'saving') return;
    if (!window.confirm(lang === 'en' ? 'Remove this evidence photo?' : 'Xóa ảnh minh chứng này?')) {
      return;
    }
    const prev = { ...item };
    onUpdate({ ...item, evidenceImageUrl: null });
    void performUpdate({ evidenceImageUrl: null }, prev);
  };

  const positionLabel = `${String(currentIndex + 1).padStart(2, '0')} / ${String(totalFiltered).padStart(2, '0')}`;

  return (
    <section
      className="vgw-inspector"
      aria-label={lang === 'en' ? 'Criterion Detail Inspector' : 'Chi tiết tiêu chí đánh giá'}
    >
      {/* Mobile Back Bar */}
      <div className="vgw-inspector-mobile-bar">
        <button type="button" className="vgw-btn" onClick={onBackToList}>
          <Icon name="arrow-left" size={14} />
          <span>{lang === 'en' ? 'Back to List' : 'Quay lại danh sách'}</span>
        </button>
        <span className="vgw-nav-counter">{positionLabel}</span>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="vgw-inspector-scroll" ref={scrollContainerRef}>
        {/* 1. Criterion Heading */}
        <div className="vgw-inspector-head">
          <div className="vgw-inspector-badges">
            <span className="vgw-inspector-code">{item.ruleCode ?? '—'}</span>

            {knowledge?.tcvnClause && (
              <span className="vgw-chip vgw-chip--emerald">{knowledge.tcvnClause}</span>
            )}

            {item.ruleLevel && (
              <span className={`vgw-priority-tag vgw-priority-tag--${levelKey}`}>
                {getRuleLevelLabel(item.ruleLevel, lang)}
              </span>
            )}

            <span className="vgw-chip vgw-chip--neutral">
              <Icon name={isAuto ? 'zap' : 'camera'} size={11} />
              <span>
                {isAuto
                  ? lang === 'en'
                    ? 'Auto-checked'
                    : 'Tự đối soát'
                  : lang === 'en'
                    ? 'Field inspection'
                    : 'Thẩm định hiện trường'}
              </span>
            </span>

            <span className={`vgw-status-pill vgw-status-pill--${statusKey}`}>
              <span className="vgw-status-dot" />
              <span>{getResultStatusLabel(item.resultStatus, lang)}</span>
            </span>
          </div>

          <h3 className="vgw-inspector-title">
            {displayRuleName}
          </h3>

          <div className="vgw-inspector-submeta">
            <span>{getCategoryDisplayName(item.category, lang)}</span>
            {item.checkedByName && (
              <>
                <span>·</span>
                <span>
                  {lang === 'en' ? 'Checked by: ' : 'Đánh giá bởi: '}
                  <strong>{item.checkedByName}</strong>
                </span>
              </>
            )}
            {item.checkedAt && (
              <>
                <span>·</span>
                <span>{item.checkedAt.replace('T', ' ').slice(0, 16)}</span>
              </>
            )}
          </div>
        </div>

        {/* 2. Status Controls */}
        <div className="vgw-section">
          <div className="vgw-section-header">
            <h4 className="vgw-section-title">
              <Icon name="check-circle" size={13} />
              <span>{lang === 'en' ? 'Evaluation Status' : 'Kết quả đánh giá'}</span>
            </h4>

            {savingStatus === 'saving' && (
              <span className="vgw-save-feedback vgw-save-feedback--saving">
                <Icon name="loader" size={13} className="spin" />
                <span>{lang === 'en' ? 'Saving...' : 'Đang lưu...'}</span>
              </span>
            )}
            {savingStatus === 'saved' && (
              <span className="vgw-save-feedback vgw-save-feedback--saved">
                <Icon name="check-circle" size={13} />
                <span>{lang === 'en' ? 'Saved' : 'Đã lưu'}</span>
              </span>
            )}
            {savingStatus === 'error' && (
              <span className="vgw-save-feedback vgw-save-feedback--error" title={errorMessage ?? undefined}>
                <Icon name="warning" size={13} />
                <span>{errorMessage || (lang === 'en' ? 'Save failed' : 'Lưu thất bại')}</span>
              </span>
            )}
          </div>

          <div
            className="vgw-status-control"
            role="group"
            aria-label={lang === 'en' ? 'Select evaluation status' : 'Chọn kết quả đánh giá'}
          >
            {(
              [
                { status: 'pass', vi: 'Đạt', en: 'Pass' },
                { status: 'fail', vi: 'Chưa đạt', en: 'Fail' },
                { status: 'not_applicable', vi: 'Không áp dụng', en: 'Not Applicable' },
                { status: 'pending', vi: 'Chờ đánh giá', en: 'Pending' },
              ] as const
            ).map((btn) => {
              const isActive = item.resultStatus === btn.status;
              return (
                <button
                  key={btn.status}
                  type="button"
                  disabled={isLocked || savingStatus === 'saving'}
                  className={`vgw-status-btn ${isActive ? `vgw-status-btn--active vgw-status-btn--active-${btn.status}` : ''}`}
                  onClick={() => handleStatusChange(btn.status)}
                >
                  {lang === 'en' ? btn.en : btn.vi}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Auto-check Result (when automatically evaluated) */}
        {item.isAutoEvaluated && (
          <div className="vgw-section">
            <div
              className={`vgw-callout ${
                item.resultStatus === 'fail'
                  ? 'vgw-callout--fail'
                  : item.resultStatus === 'pass'
                    ? 'vgw-callout--pass'
                    : ''
              }`}
            >
              <div className="vgw-callout-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Icon name="zap" size={14} />
                  <span>
                    {lang === 'en'
                      ? 'Automatic Evaluation Result'
                      : 'Kết quả đối soát tự động từ hệ thống'}
                  </span>
                </span>
                <span>{getResultStatusLabel(item.resultStatus, lang)}</span>
              </div>
              {item.notes ? (
                <p style={{ margin: 0 }}>{localizeChecklistNote(item.notes, lang)}</p>
              ) : (
                <p style={{ margin: 0 }}>
                  {lang === 'en'
                    ? 'Evaluated automatically from recorded farm logs and compliance data.'
                    : 'Đã được hệ thống đối soát tự động từ dữ liệu nhật ký và hồ sơ trang trại.'}
                </p>
              )}
            </div>
          </div>
        )}

        {/* 4. Standard Requirement & Collapsible Inspection Guidance */}
        <div className="vgw-section">
          <h4 className="vgw-section-title">
            <Icon name="book" size={13} />
            <span>{lang === 'en' ? 'Standard Requirement' : 'Yêu cầu tiêu chuẩn'}</span>
          </h4>

          <div className="vgw-callout">
            <p style={{ margin: 0 }}>
              {knowledge?.requirement ??
                (lang === 'en'
                  ? 'General VietGAP TCVN 11892-1:2017 requirement applies.'
                  : 'Áp dụng yêu cầu chung theo tiêu chuẩn VietGAP TCVN 11892-1:2017.')}
            </p>
            {knowledge?.evidenceRequired && (
              <div style={{ fontSize: '12.5px', color: '#475569' }}>
                <strong>{lang === 'en' ? 'Required Evidence: ' : 'Minh chứng yêu cầu: '}</strong>
                {knowledge.evidenceRequired}
              </div>
            )}
          </div>

          {/* Special case: VG-CS-04 Farm Layout Map */}
          {item.ruleCode === 'VG-CS-04' && (
            <div>
              {farmMapUrl ? (
                <a
                  href={farmMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vgw-map-link"
                >
                  <Icon name="plots" size={14} />
                  <span>{lang === 'en' ? 'Open Farm Layout Map' : 'Xem sơ đồ mặt bằng trang trại'}</span>
                  <Icon name="external-link" size={12} />
                </a>
              ) : (
                <div className="vgw-callout vgw-callout--warning">
                  <div className="vgw-callout-head">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Icon name="warning" size={14} />
                      <span>
                        {lang === 'en'
                          ? 'No farm layout map uploaded in Farm Profile yet.'
                          : 'Trang trại chưa tải lên sơ đồ mặt bằng trong Hồ sơ trang trại.'}
                      </span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Field Inspection Guidance */}
          {knowledge && knowledge.checkpoints.length > 0 && (
            <div className="vgw-guidance-box">
              <button
                type="button"
                className="vgw-guidance-toggle"
                onClick={() => setGuidanceOpen((prev) => !prev)}
                aria-expanded={guidanceOpen}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Icon name="help" size={14} />
                  <span>
                    {lang === 'en'
                      ? `Inspection Guidance (${knowledge.checkpoints.length} checkpoints)`
                      : `Hướng dẫn kiểm tra hiện trường (${knowledge.checkpoints.length} điểm cần kiểm tra)`}
                  </span>
                </span>
                <Icon name={guidanceOpen ? 'chevron-up' : 'chevron-down'} size={15} />
              </button>

              {guidanceOpen && (
                <div className="vgw-guidance-body">
                  <ol className="vgw-guidance-list">
                    {knowledge.checkpoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 5. Evidence Management */}
        <div className="vgw-section">
          <h4 className="vgw-section-title">
            <Icon name="camera" size={13} />
            <span>{lang === 'en' ? 'Photographic Evidence' : 'Ảnh chụp minh chứng'}</span>
          </h4>

          {showMissingEvidenceWarning && (
            <div className="vgw-callout vgw-callout--warning">
              <div className="vgw-callout-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Icon name="warning" size={14} />
                  <span>
                    {lang === 'en'
                      ? 'Evidence photo is required for this passed criterion before locking.'
                      : 'Tiêu chí đã đạt nhưng đang thiếu ảnh minh chứng bắt buộc trước khi khóa hồ sơ.'}
                  </span>
                </span>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={isLocked}
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />

          {item.evidenceImageUrl ? (
            <div className="vgw-evidence-preview-card">
              <img
                src={item.evidenceImageUrl}
                alt={lang === 'en' ? 'Evidence thumbnail' : 'Ảnh minh chứng'}
                className="vgw-evidence-thumb"
                onClick={() => setIsLightboxOpen(true)}
                title={lang === 'en' ? 'Click to enlarge' : 'Nhấn để phóng to'}
              />

              <div className="vgw-evidence-meta">
                <span className="vgw-evidence-title">
                  {lang === 'en' ? 'Attached Evidence Photo' : 'Đã đính kèm ảnh minh chứng'}
                </span>
                <span className="vgw-evidence-sub">
                  {lang === 'en'
                    ? 'Click thumbnail to view full resolution.'
                    : 'Nhấn vào ảnh để xem kích thước đầy đủ.'}
                </span>
              </div>

              <div className="vgw-evidence-actions">
                <button
                  type="button"
                  className="vgw-btn"
                  onClick={() => setIsLightboxOpen(true)}
                >
                  <Icon name="eye" size={13} />
                  <span>{lang === 'en' ? 'Preview' : 'Xem ảnh'}</span>
                </button>
                {!isLocked && (
                  <>
                    <button
                      type="button"
                      className="vgw-btn"
                      disabled={savingStatus === 'saving'}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Icon name="camera" size={13} />
                      <span>{lang === 'en' ? 'Replace' : 'Đổi ảnh'}</span>
                    </button>
                    <button
                      type="button"
                      className="vgw-btn vgw-btn--danger-subtle"
                      disabled={savingStatus === 'saving'}
                      onClick={handleRemoveEvidence}
                    >
                      <Icon name="trash" size={13} />
                      <span>{lang === 'en' ? 'Delete' : 'Xóa'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={isLocked ? -1 : 0}
              className={`vgw-evidence-dropzone ${isLocked ? 'vgw-evidence-dropzone--locked' : ''}`}
              onClick={() => !isLocked && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (!isLocked && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
            >
              <div className="vgw-evidence-dropzone-cta">
                <Icon name="camera" size={15} />
                <span>
                  {lang === 'en'
                    ? 'Take Photo or Upload Image from Device'
                    : 'Chụp ảnh từ camera hoặc Tải ảnh từ thiết bị'}
                </span>
              </div>
              <p className="vgw-evidence-dropzone-hint">
                {lang === 'en'
                  ? 'Supports JPG, PNG up to 5MB. Photo is sealed upon locking.'
                  : 'Hỗ trợ JPG, PNG tối đa 5MB. Ảnh sẽ được niêm phong khi khóa hồ sơ.'}
              </p>
            </div>
          )}
        </div>

        {/* 6. Auditor Notes */}
        <div className="vgw-section">
          <div className="vgw-section-header">
            <h4 className="vgw-section-title">
              <Icon name="edit" size={13} />
              <span>{lang === 'en' ? 'Auditor Notes' : 'Ghi chú kiểm tra'}</span>
            </h4>
            {isNotesDirty && !isLocked && (
              <span className="vgw-notes-hint">
                {lang === 'en' ? 'Unsaved changes' : 'Có thay đổi chưa lưu'}
              </span>
            )}
          </div>

          <textarea
            className="vgw-notes-textarea"
            value={currentNotes}
            disabled={isLocked || savingStatus === 'saving'}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Enter field observations, verification details, or corrective actions...'
                : 'Nhập ghi nhận thực tế tại hiện trường, chi tiết đối soát hoặc biện pháp khắc phục...'
            }
            aria-label={lang === 'en' ? 'Auditor notes' : 'Ghi chú kiểm tra'}
          />

          {!isLocked && isNotesDirty && (
            <div className="vgw-notes-actions">
              <span className="vgw-notes-hint">
                {lang === 'en'
                  ? 'Draft is kept if you switch criteria before saving.'
                  : 'Bản nháp được giữ lại nếu bạn chuyển sang tiêu chí khác.'}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="vgw-btn"
                  disabled={savingStatus === 'saving'}
                  onClick={handleCancelNotes}
                >
                  {lang === 'en' ? 'Cancel' : 'Hủy'}
                </button>
                <button
                  type="button"
                  className="vgw-btn vgw-btn--primary"
                  disabled={savingStatus === 'saving'}
                  onClick={() => void handleSaveNotes()}
                >
                  <Icon name="save" size={13} />
                  <span>{lang === 'en' ? 'Save Note' : 'Lưu ghi chú'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Anchored Previous / Next Navigation Footer */}
      <footer className="vgw-inspector-footer">
        <button
          type="button"
          className="vgw-btn"
          disabled={currentIndex <= 0}
          onClick={onPrev}
        >
          <Icon name="arrow-left" size={14} />
          <span>{lang === 'en' ? 'Previous Criterion' : 'Tiêu chí trước'}</span>
        </button>

        <span className="vgw-nav-counter">{positionLabel}</span>

        <button
          type="button"
          className="vgw-btn"
          disabled={currentIndex >= totalFiltered - 1}
          onClick={onNext}
        >
          <span>{lang === 'en' ? 'Next Criterion' : 'Tiêu chí tiếp theo'}</span>
          <Icon name="arrow" size={14} />
        </button>
      </footer>

      {/* Evidence Lightbox Modal */}
      {isLightboxOpen && item.evidenceImageUrl && (
        <div
          className="vgw-lightbox-backdrop"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div className="vgw-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="vgw-lightbox-header">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="vgw-inspector-code">{item.ruleCode}</span>
                  {knowledge?.tcvnClause && (
                    <span className="vgw-chip vgw-chip--emerald">{knowledge.tcvnClause}</span>
                  )}
                  <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>{displayRuleName}</strong>
                </div>
                {knowledge?.evidenceRequired && (
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    {lang === 'en' ? 'Required Evidence: ' : 'Yêu cầu minh chứng: '}
                    {knowledge.evidenceRequired}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="vgw-btn vgw-btn--icon"
                onClick={() => setIsLightboxOpen(false)}
                aria-label={lang === 'en' ? 'Close preview' : 'Đóng xem ảnh'}
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="vgw-lightbox-img-wrap">
              <img
                src={item.evidenceImageUrl}
                alt={lang === 'en' ? 'Enlarged evidence' : 'Ảnh minh chứng phóng to'}
                className="vgw-lightbox-img"
              />
            </div>

            <div className="vgw-lightbox-footer">
              <div>
                {item.notes ? (
                  <span>
                    <strong>{lang === 'en' ? 'Notes: ' : 'Ghi chú: '}</strong>
                    {localizeChecklistNote(item.notes, lang)}
                  </span>
                ) : (
                  <span>
                    {lang === 'en'
                      ? 'Evidence attached to VietGAP internal assessment record.'
                      : 'Minh chứng đính kèm hồ sơ tự đánh giá VietGAP.'}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <a
                  href={item.evidenceImageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="vgw-btn"
                  style={{ textDecoration: 'none' }}
                >
                  <Icon name="external-link" size={13} />
                  <span>{lang === 'en' ? 'Open in new tab' : 'Mở trong tab mới'}</span>
                </a>
                <button
                  type="button"
                  className="vgw-btn vgw-btn--primary"
                  onClick={() => setIsLightboxOpen(false)}
                >
                  {lang === 'en' ? 'Close' : 'Đóng'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
