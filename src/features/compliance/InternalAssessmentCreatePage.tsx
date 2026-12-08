import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { useFarmWorkspace } from '../farm-management/FarmWorkspace';
import { farmRole } from '../auth/accessPolicy';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { FileUpload } from '../../shared/components/FileUpload';
import {
  fetchVietGapCriteriaApi,
  conductInternalAssessmentApi,
  importTcvnCriteriaApi,
  type VietGapCriterionResp,
} from './vietgapComplianceService';

export function InternalAssessmentCreatePage() {
 const { lang } = useLanguage();
 const { selectedFarm } = useFarmWorkspace();
 const isOwner = farmRole(selectedFarm) === 'OWNER';
 const navigate = useNavigate();
 const [assessmentError, setAssessmentError] = useState<string | null>(null);
  const [farmCriteria, setFarmCriteria] = useState<VietGapCriterionResp[]>([]);
  const [loadingCriteria, setLoadingCriteria] = useState(false);
  const [importingSamples, setImportingSamples] = useState(false);
  const [conductForm, setConductForm] = useState({
    title: '',
    notes: '',
    imageUrl: '',
    itemScores: {} as Record<number, { score: number; notes: string; evidenceImageUrl: string }>,
  });
  const [expandedOverallEvidence, setExpandedOverallEvidence] = useState(false);
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<Record<number, boolean>>({});
  const [submittingAssessment, setSubmittingAssessment] = useState(false);
  const handleOpenConductModal = async () => {
    if (!selectedFarm?.id) return;
    setAssessmentError(null);
    setLoadingCriteria(true);
    try {
      const crit = await fetchVietGapCriteriaApi(selectedFarm.id, { isActiveOnly: true });
      setFarmCriteria(crit);
      const initialScores: Record<number, { score: number; notes: string; evidenceImageUrl: string }> = {};
      crit.forEach((c) => {
        initialScores[c.criterionId] = { score: c.maxScore || 100, notes: '', evidenceImageUrl: '' };
      });
      const quarter = Math.floor((new Date().getMonth() + 3) / 3);
      const year = new Date().getFullYear();
      setConductForm({
        title:
          lang === 'en'
            ? `Internal VietGAP Assessment - Q${quarter}/${year}`
            : `Đánh giá nội bộ VietGAP - Quý ${quarter}/${year}`,
        notes:
          lang === 'en'
            ? 'All cultivation blocks and packing areas comply with food safety standards.'
            : 'Toàn bộ khu vực canh tác và nhà đóng gói tuân thủ các chỉ tiêu an toàn thực phẩm.',
        imageUrl: '',
        itemScores: initialScores,
      });
    } catch (err) {
      setFarmCriteria([]);
      setAssessmentError(err instanceof Error ? err.message : 'Unable to load criteria.');
    } finally {
      setLoadingCriteria(false);
    }
  };

  const handleQuickImportSamples = async () => {
    if (!selectedFarm?.id || importingSamples) return;
    setAssessmentError(null);
    setImportingSamples(true);
    try {
      await importTcvnCriteriaApi(selectedFarm.id);
      await handleOpenConductModal();
    } catch (err) {
      setAssessmentError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Unable to import TCVN sample criteria.'
            : 'Không thể nhập nhanh bộ 10 tiêu chí mẫu TCVN.'
      );
    } finally {
      setImportingSamples(false);
    }
  };

  const handleSubmitConduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarm?.id || !conductForm.title.trim() || !farmCriteria.length || submittingAssessment) return;
    setAssessmentError(null);
    setSubmittingAssessment(true);
    try {
      const itemsPayload = farmCriteria.map((c) => ({
        assessmentCriterionId: c.criterionId,
        score: conductForm.itemScores[c.criterionId]?.score ?? c.maxScore,
        resultNotes: conductForm.itemScores[c.criterionId]?.notes || undefined,
        evidenceImageUrl: conductForm.itemScores[c.criterionId]?.evidenceImageUrl?.trim() || undefined,
      }));
      const created = await conductInternalAssessmentApi(selectedFarm.id, {
        assessmentTitle: conductForm.title.trim(),
        notes: conductForm.notes.trim() || undefined,
        evidenceImageUrl: conductForm.imageUrl.trim() || undefined,
        items: itemsPayload,
      });
      navigate(`/assessments/${created.internalAssessmentId}`);
    } catch (err) {
      setAssessmentError((lang === 'en' ? err instanceof Error ? err.message : "Unable to save internal assessment." : err instanceof Error ? err.message : 'Không thể lưu đợt đánh giá nội bộ.'));
    } finally {
      setSubmittingAssessment(false);
    }
  };


 useEffect(() => { void handleOpenConductModal(); }, [selectedFarm?.id]);
 return <div>
 <Link to="/internal-criteria" className="ui-button ui-button--secondary ui-back-action" style={{ marginBottom: 20 }}>{lang === 'en' ? 'Back to internal assessments' : 'Quay lại đánh giá nội bộ'}</Link>
 <section className="panel" style={{ padding: 24 }}>
 <h1 style={{ fontSize: 24, margin: '0 0 20px' }}>{lang === 'en' ? 'Conduct VietGAP assessment' : 'Tiến hành đánh giá VietGAP'}</h1>
                <form onSubmit={handleSubmitConduct}>
{assessmentError && <p role="alert" style={{ color: 'var(--color-danger)' }}>{assessmentError}</p>}
                  <div className="assessment-form-fields" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div className="structured-field-card">
                      <div className="structured-field-header">
                      <label htmlFor="assessment-title" className="structured-field-label">
                        {lang === 'en' ? 'Assessment title' : 'Tiêu đề đợt đánh giá'} <span style={{ color: 'var(--color-danger)' }}>*</span>
                      </label>
                      </div>
                      <input
                        id="assessment-title"
                        className="ui-input"
                        type="text"
                        required
                        value={conductForm.title}
                        onChange={(e) => setConductForm((p) => ({ ...p, title: e.target.value }))}
                      />
                    </div>
                    <div className="structured-field-card">
                      <div className="structured-field-header">
                      <label htmlFor="assessment-notes" className="structured-field-label">
                        {(lang === 'en' ? "Comments & Overall conclusion" : "Nhận xét & Kết luận tổng quát")}
                      </label>
                      <span className="structured-field-badge">{lang === 'en' ? 'Optional' : 'Tùy chọn'}</span>
                      </div>
                      <textarea
                        id="assessment-notes"
                        className="ui-textarea"
                        rows={3}
                        value={conductForm.notes}
                        onChange={(e) => setConductForm((p) => ({ ...p, notes: e.target.value }))}
                      />
                    </div>

                    <div className="structured-field-card">
                      <div className="structured-field-header" style={{ alignItems: 'center' }}>
                        <span className="structured-field-label">
                          {lang === 'en' ? 'Overall Evidence Photo / Document' : 'Ảnh / Tài liệu minh chứng chung của đợt đánh giá'}
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <span className="structured-field-badge">{lang === 'en' ? 'Optional' : 'Tùy chọn'}</span>
                          <Button
                            type="button"
                            variant="secondary"
                            size="compact"
                            onClick={() => setExpandedOverallEvidence((prev) => !prev)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                          >
                            <Icon name="camera" size={14} />
                            {expandedOverallEvidence
                              ? lang === 'en'
                                ? 'Collapse'
                                : 'Thu gọn'
                              : conductForm.imageUrl
                                ? lang === 'en'
                                  ? 'Evidence attached'
                                  : 'Đã đính kèm minh chứng'
                                : lang === 'en'
                                  ? 'Attach evidence'
                                  : 'Đính kèm ảnh / tệp'}
                          </Button>
                        </div>
                      </div>
                      {expandedOverallEvidence && (
                        <div style={{ marginTop: 12 }}>
                          <FileUpload
                            value={conductForm.imageUrl}
                            onChange={(url) => setConductForm((p) => ({ ...p, imageUrl: url }))}
                            folder="mycropdiary/assessments/internal"
                            disabled={submittingAssessment}
                          />
                        </div>
                      )}
                    </div>

                    <h4 style={{ margin: '10px 0 4px', fontSize: '14px', color: '#0f172a' }}>{(lang === 'en' ? "Score internal assessment criteria" : "Chấm điểm các tiêu chí đánh giá nội bộ")}</h4>
                    {loadingCriteria ? (
                      <p style={{ color: '#64748b', fontSize: '13px' }}>{(lang === 'en' ? "Loading active assessment criteria..." : "Đang nạp danh mục tiêu chí đang áp dụng...")}</p>
                    ) : farmCriteria.length === 0 ? (
                      <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <p style={{ margin: 0, color: '#475569', fontSize: '13.5px' }}>
                          {isOwner
                            ? lang === 'en'
                              ? 'No active internal assessment criteria found for this farm. Import the 10 TCVN sample criteria now or add custom criteria to begin scoring.'
                              : 'Trang trại chưa có tiêu chí đánh giá nội bộ nào đang áp dụng. Bạn có thể nhập nhanh 10 tiêu chí mẫu TCVN ngay tại đây hoặc sang trang quản lý để tự thêm tiêu chí.'
                            : lang === 'en'
                              ? 'No active criteria available for assessment. Please contact the farm owner to configure criteria.'
                              : 'Chưa có tiêu chí nào đang áp dụng để chấm điểm. Vui lòng liên hệ chủ trang trại để cấu hình tiêu chí.'}
                        </p>
                        {isOwner && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            <Button
                              type="button"
                              variant="primary"
                              loading={importingSamples}
                              onClick={() => void handleQuickImportSamples()}
                            >
                              {importingSamples
                                ? lang === 'en'
                                  ? 'Importing...'
                                  : 'Đang nhập...'
                                : lang === 'en'
                                  ? 'Import 10 TCVN Sample Criteria'
                                  : 'Nhập nhanh 10 tiêu chí mẫu TCVN'}
                            </Button>
                            <Link
                              to="/internal-criteria?tab=criteria"
                              className="ui-button ui-button--secondary"
                              style={{ textDecoration: 'none' }}
                            >
                              {lang === 'en' ? 'Manage Internal Criteria' : 'Thêm / Quản lý tiêu chí nội bộ'}
                            </Link>
                          </div>
                        )}
                      </div>
                    ) : (
                      farmCriteria.map((c) => (
                        <div key={c.criterionId} className="structured-field-card">
                          <div className="structured-field-header">
                            <strong className="structured-field-label">{c.criterionName}</strong>
                            <span className="structured-field-badge" style={{ whiteSpace: 'nowrap' }}>{lang === 'en' ? 'Maximum: ' : 'Tối đa: '}{c.maxScore}{lang === 'en' ? ' points' : ' điểm'}</span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                            <input
                              className="ui-input"
                              aria-label={`${lang === 'en' ? 'Score' : 'Điểm'}: ${c.criterionName}`}
                              type="number"
                              min="0"
                              max={c.maxScore}
                              value={conductForm.itemScores[c.criterionId]?.score ?? c.maxScore}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setConductForm((p) => ({
                                  ...p,
                                  itemScores: {
                                    ...p.itemScores,
                                    [c.criterionId]: {
                                      score: val,
                                      notes: p.itemScores[c.criterionId]?.notes || '',
                                      evidenceImageUrl: p.itemScores[c.criterionId]?.evidenceImageUrl || '',
                                    },
                                  },
                                }));
                              }}
                              style={{ width: 100 }}
                            />
                            <input
                              className="ui-input"
                              aria-label={`${lang === 'en' ? 'Assessment notes' : 'Ghi chú đánh giá'}: ${c.criterionName}`}
                              type="text"
                              placeholder={(lang === 'en' ? "Assessment notes / evidence..." : "Ghi chú đánh giá / minh chứng...")}
                              value={conductForm.itemScores[c.criterionId]?.notes || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setConductForm((p) => ({
                                  ...p,
                                  itemScores: {
                                    ...p.itemScores,
                                    [c.criterionId]: {
                                      score: p.itemScores[c.criterionId]?.score ?? c.maxScore,
                                      notes: val,
                                      evidenceImageUrl: p.itemScores[c.criterionId]?.evidenceImageUrl || '',
                                    },
                                  },
                                }));
                              }}
                              style={{ flex: '1 1 220px', minWidth: 0 }}
                            />
                            <Button
                              type="button"
                              variant="secondary"
                              size="compact"
                              onClick={() =>
                                setExpandedEvidenceIds((prev) => ({
                                  ...prev,
                                  [c.criterionId]: !prev[c.criterionId],
                                }))
                              }
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                            >
                              <Icon name="camera" size={14} />
                              {conductForm.itemScores[c.criterionId]?.evidenceImageUrl
                                ? lang === 'en'
                                  ? 'Evidence attached'
                                  : 'Đã đính kèm minh chứng'
                                : lang === 'en'
                                  ? 'Attach evidence'
                                  : 'Đính kèm ảnh / tệp'}
                            </Button>
                          </div>
                          {expandedEvidenceIds[c.criterionId] && (
                            <div style={{ marginTop: 12 }}>
                              <FileUpload
                                value={conductForm.itemScores[c.criterionId]?.evidenceImageUrl || ''}
                                onChange={(url) =>
                                  setConductForm((p) => ({
                                    ...p,
                                    itemScores: {
                                      ...p.itemScores,
                                      [c.criterionId]: {
                                        score: p.itemScores[c.criterionId]?.score ?? c.maxScore,
                                        notes: p.itemScores[c.criterionId]?.notes || '',
                                        evidenceImageUrl: url,
                                      },
                                    },
                                  }))
                                }
                                folder="mycropdiary/assessments/internal"
                                disabled={submittingAssessment}
                              />
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="confirm-actions" style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 12, marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--color-border)' }}>
                    <Button className={'ui-cancel-button'} variant="secondary" onClick={() => navigate('/internal-criteria')}>
                      {(lang === 'en' ? "Cancel" : "Hủy")}
                    </Button>
                    <Button type="submit" variant="primary" disabled={loadingCriteria || !farmCriteria.length || submittingAssessment}>
                      {(lang === 'en' ? submittingAssessment ? "Saving..." : "Save assessment" : submittingAssessment ? 'Đang lưu...' : 'Lưu đợt đánh giá')}
                    </Button>
                  </div>
                </form>
 </section></div>;
}
