import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Modal } from '../../shared/components/Modal';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { DeleteErrorToast } from '../../shared/components/DeleteErrorToast';
import { EmptyState } from '../../shared/components/EmptyState';
import {
  VietGapCriterionResp,
  fetchVietGapCriteriaApi,
  createVietGapCriterionApi,
  importTcvnCriteriaApi,
  updateVietGapCriterionApi,
  deleteVietGapCriterionApi,
} from './vietgapComplianceService';

interface InternalAssessmentCriteriaManagerProps {
  farmId: number;
  isOwner: boolean;
}

type StatusFilter = 'all' | 'active' | 'inactive';

interface CriterionFormState {
  criterionName: string;
  maxScore: string;
  description: string;
  evaluationMethod: string;
  isActive: boolean;
}

const EMPTY_FORM: CriterionFormState = {
  criterionName: '',
  maxScore: '100',
  description: '',
  evaluationMethod: '',
  isActive: true,
};

export function InternalAssessmentCriteriaManager({
  farmId,
  isOwner,
}: InternalAssessmentCriteriaManagerProps) {
  const { lang } = useLanguage();

  const [criteria, setCriteria] = useState<VietGapCriterionResp[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Create / Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState<VietGapCriterionResp | null>(null);
  const [formState, setFormState] = useState<CriterionFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Import TCVN confirmation state
  const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);

  // Toggle active loading id
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Delete confirmation state
  const [criterionToDelete, setCriterionToDelete] = useState<VietGapCriterionResp | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCriteria = useCallback(async () => {
    if (!farmId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchVietGapCriteriaApi(farmId, {
        keyword: keyword.trim() || undefined,
      });
      setCriteria(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Unable to load internal assessment criteria.'
            : 'Không thể tải danh sách tiêu chí đánh giá nội bộ.'
      );
    } finally {
      setLoading(false);
    }
  }, [farmId, keyword, lang]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCriteria();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [loadCriteria]);

  const filteredCriteria = useMemo(() => {
    if (statusFilter === 'active') return criteria.filter((c) => c.isActive);
    if (statusFilter === 'inactive') return criteria.filter((c) => !c.isActive);
    return criteria;
  }, [criteria, statusFilter]);

  const openCreateModal = () => {
    setEditingCriterion(null);
    setFormState(EMPTY_FORM);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: VietGapCriterionResp) => {
    setEditingCriterion(item);
    setFormState({
      criterionName: item.criterionName || '',
      maxScore: String(item.maxScore ?? 100),
      description: item.description || '',
      evaluationMethod: item.evaluationMethod || '',
      isActive: Boolean(item.isActive),
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSaveCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formState.criterionName.trim();
    if (!trimmedName) {
      setFormError(
        lang === 'en' ? 'Criterion name is required.' : 'Tên tiêu chí không được để trống.'
      );
      return;
    }
    if (trimmedName.length > 160) {
      setFormError(
        lang === 'en'
          ? 'Criterion name must not exceed 160 characters.'
          : 'Tên tiêu chí không được vượt quá 160 ký tự.'
      );
      return;
    }
    const parsedScore = Number(formState.maxScore);
    if (!Number.isFinite(parsedScore) || parsedScore < 0.01) {
      setFormError(
        lang === 'en'
          ? 'Maximum score must be greater than 0.'
          : 'Điểm tối đa phải lớn hơn 0 (tối thiểu 0.01).'
      );
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      if (editingCriterion) {
        await updateVietGapCriterionApi(editingCriterion.criterionId, {
          criterionName: trimmedName,
          maxScore: parsedScore,
          description: formState.description.trim(),
          evaluationMethod: formState.evaluationMethod.trim(),
          isActive: formState.isActive,
        });
        setToast({
          type: 'success',
          text:
            lang === 'en'
              ? 'Internal assessment criterion updated successfully.'
              : 'Đã cập nhật tiêu chí đánh giá nội bộ.',
        });
      } else {
        await createVietGapCriterionApi(farmId, {
          criterionName: trimmedName,
          maxScore: parsedScore,
          description: formState.description.trim() || undefined,
          evaluationMethod: formState.evaluationMethod.trim() || undefined,
          isActive: formState.isActive,
        });
        setToast({
          type: 'success',
          text:
            lang === 'en'
              ? 'New internal assessment criterion created.'
              : 'Đã thêm mới tiêu chí đánh giá nội bộ.',
        });
      }
      setIsFormOpen(false);
      await loadCriteria();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Unable to save criterion.'
            : 'Không thể lưu tiêu chí đánh giá.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmImportTcvn = async () => {
    setImporting(true);
    setToast(null);
    try {
      const imported = await importTcvnCriteriaApi(farmId);
      const count = imported.length;
      setIsImportConfirmOpen(false);
      setToast({
        type: 'success',
        text:
          count > 0
            ? lang === 'en'
              ? `Imported ${count} TCVN sample criteria (${10 - count} duplicate criteria skipped).`
              : `Đã nạp thành công ${count} tiêu chí mẫu TCVN (bỏ qua ${10 - count} tiêu chí đã tồn tại).`
            : lang === 'en'
              ? 'All 10 TCVN sample criteria already exist in this farm.'
              : 'Cả 10 tiêu chí mẫu TCVN đều đã tồn tại trong trang trại.',
      });
      await loadCriteria();
    } catch (err) {
      setIsImportConfirmOpen(false);
      setToast({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Unable to import TCVN sample criteria.'
              : 'Không thể nhập bộ tiêu chí mẫu TCVN.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleQuickToggleActive = async (item: VietGapCriterionResp) => {
    setTogglingId(item.criterionId);
    setToast(null);
    try {
      const nextActive = !item.isActive;
      await updateVietGapCriterionApi(item.criterionId, { isActive: nextActive });
      setCriteria((prev) =>
        prev.map((c) => (c.criterionId === item.criterionId ? { ...c, isActive: nextActive } : c))
      );
      setToast({
        type: 'success',
        text: nextActive
          ? lang === 'en'
            ? `Activated "${item.criterionName}".`
            : `Đã kích hoạt lại tiêu chí "${item.criterionName}".`
          : lang === 'en'
            ? `Deactivated "${item.criterionName}".`
            : `Đã chuyển tiêu chí "${item.criterionName}" sang Ngừng áp dụng.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Unable to update criterion status.'
              : 'Không thể cập nhật trạng thái tiêu chí.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!criterionToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteVietGapCriterionApi(criterionToDelete.criterionId);
      setToast({
        type: 'success',
        text:
          lang === 'en'
            ? `Deleted criterion "${criterionToDelete.criterionName}".`
            : `Đã xóa tiêu chí "${criterionToDelete.criterionName}".`,
      });
      setCriterionToDelete(null);
      await loadCriteria();
    } catch (err) {
      setCriterionToDelete(null);
      setDeleteError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Unable to delete criterion.'
            : 'Không thể xóa tiêu chí này.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section
      id="internal-criteria"
      className="panel"
      style={{ padding: '24px', borderRadius: '14px', border: '1px solid #e2e8f0', background: '#ffffff' }}
    >
      {deleteError && <DeleteErrorToast text={deleteError} onClose={() => setDeleteError(null)} />}

      <div
        className="panel-title"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}
      >
        <div>
          <p className="eyebrow" style={{ margin: '0 0 4px' }}>
            {lang === 'en' ? 'FARM INTERNAL SCORING RUBRIC' : 'PHIẾU CHẤM ĐIỂM ĐÁNH GIÁ NỘI BỘ'}
          </p>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            {lang === 'en' ? 'Internal Assessment Criteria' : 'Tiêu chí đánh giá nội bộ của trang trại'}
          </h3>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
            {lang === 'en'
              ? 'Flexible scoring rubric (0 to max score) configured by the farm owner for internal scoring sessions.'
              : 'Bộ tiêu chí chấm điểm linh hoạt theo nhu cầu quản trị riêng của trang trại (thang điểm từ 0 đến điểm tối đa).'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <Link
            to="/assessments/new"
            className="ui-button ui-button--secondary"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Icon name="clipboard-check" size={15} />
            {lang === 'en' ? 'Score Internal Assessment' : 'Chấm điểm nội bộ'}
          </Link>

          {isOwner && (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsImportConfirmOpen(true)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Icon name="download" size={15} />
                {lang === 'en' ? 'Import 10 TCVN Samples' : 'Nhập 10 tiêu chí mẫu TCVN'}
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={openCreateModal}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Icon name="plus" size={15} />
                {lang === 'en' ? 'Add Criterion' : 'Thêm tiêu chí'}
              </Button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={toast.type === 'success' ? 'alert-success' : 'alert-error'}
          role="status"
          style={{ marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
        >
          <span>{toast.text}</span>
          <Button type="button" variant="secondary" size="compact" onClick={() => setToast(null)}>
            {lang === 'en' ? 'Close' : 'Đóng'}
          </Button>
        </div>
      )}

      {/* Search & Status Filter Bar */}
      <div
        className="zone-clean-filter-bar"
        style={{ padding: '0 0 16px', borderBottom: 'none', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}
      >
        <div style={{ flex: '1 1 260px', minWidth: '200px' }}>
          <input
            type="search"
            className="ui-input"
            aria-label={lang === 'en' ? 'Search internal criteria' : 'Tìm kiếm tiêu chí nội bộ'}
            placeholder={lang === 'en' ? 'Search by criterion name or requirement...' : 'Tìm theo tên tiêu chí hoặc mô tả yêu cầu...'}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ flex: '0 0 200px' }}>
          <select
            className="ui-select"
            aria-label={lang === 'en' ? 'Filter by status' : 'Lọc theo trạng thái'}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            style={{ width: '100%' }}
          >
            <option value="all">{lang === 'en' ? 'All statuses' : 'Tất cả trạng thái'}</option>
            <option value="active">{lang === 'en' ? 'Active' : 'Đang áp dụng'}</option>
            <option value="inactive">{lang === 'en' ? 'Inactive' : 'Ngừng áp dụng'}</option>
          </select>
        </div>
      </div>

      {loadError && (
        <p role="alert" className="form-error-banner" style={{ marginBottom: '14px' }}>
          {loadError}
        </p>
      )}

      {loading ? (
        <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
          {lang === 'en' ? 'Loading internal assessment criteria...' : 'Đang tải danh sách tiêu chí đánh giá nội bộ...'}
        </div>
      ) : filteredCriteria.length === 0 ? (
        <EmptyState
          title={
            lang === 'en'
              ? 'No internal assessment criteria yet'
              : 'Chưa có tiêu chí đánh giá nội bộ nào'
          }
          description={
            isOwner
              ? lang === 'en'
                ? 'Add your own scoring criteria or import the 10 TCVN 11892-1:2017 sample criteria to start scoring.'
                : 'Chủ trang trại có thể tự thêm tiêu chí chấm điểm hoặc nhập nhanh bộ 10 tiêu chí mẫu TCVN 11892-1:2017.'
              : lang === 'en'
                ? 'The farm owner has not configured internal assessment criteria yet.'
                : 'Chủ trang trại chưa cấu hình tiêu chí đánh giá nội bộ cho trang trại này.'
          }
          action={
            isOwner ? (
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <Button type="button" variant="secondary" onClick={() => setIsImportConfirmOpen(true)}>
                  <Icon name="download" size={15} />{' '}
                  {lang === 'en' ? 'Import 10 TCVN Samples' : 'Nhập 10 tiêu chí mẫu TCVN'}
                </Button>
                <Button type="button" variant="primary" onClick={openCreateModal}>
                  <Icon name="plus" size={15} /> {lang === 'en' ? 'Add Criterion' : 'Thêm tiêu chí'}
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className="zone-table-wrap ui-table-scroll" tabIndex={0}>
          <table className="ui-data-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th scope="col" style={{ minWidth: '220px' }}>
                  {lang === 'en' ? 'Criterion Name' : 'Tên tiêu chí'}
                </th>
                <th scope="col" style={{ minWidth: '220px' }}>
                  {lang === 'en' ? 'Requirement Description' : 'Mô tả yêu cầu'}
                </th>
                <th scope="col" style={{ minWidth: '180px' }}>
                  {lang === 'en' ? 'Evaluation Method' : 'Phương pháp đánh giá'}
                </th>
                <th scope="col" style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                  {lang === 'en' ? 'Max Score' : 'Điểm tối đa'}
                </th>
                <th scope="col" style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                  {lang === 'en' ? 'Status' : 'Trạng thái'}
                </th>
                {isOwner && (
                  <th scope="col" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {lang === 'en' ? 'Actions' : 'Thao tác'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {filteredCriteria.map((item) => (
                <tr key={item.criterionId}>
                  <td style={{ fontWeight: 600, color: '#0f172a' }}>{item.criterionName}</td>
                  <td style={{ color: '#475569', fontSize: '13.5px' }}>
                    {item.description || <span className="muted">—</span>}
                  </td>
                  <td style={{ color: '#475569', fontSize: '13.5px' }}>
                    {item.evaluationMethod || <span className="muted">—</span>}
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700, color: '#065f46', whiteSpace: 'nowrap' }}>
                    {item.maxScore}
                  </td>
                  <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                    <span
                      className="status-badge"
                      style={{
                        background: item.isActive ? '#ecfdf5' : '#f1f5f9',
                        color: item.isActive ? '#059669' : '#64748b',
                        border: `1px solid ${item.isActive ? '#a7f3d0' : '#cbd5e1'}`,
                        padding: '3px 10px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 600,
                      }}
                    >
                      {item.isActive
                        ? lang === 'en'
                          ? 'Active'
                          : 'Đang áp dụng'
                        : lang === 'en'
                          ? 'Inactive'
                          : 'Ngừng áp dụng'}
                    </span>
                  </td>
                  {isOwner && (
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div className="table-action-btns" style={{ justifyContent: 'flex-end', gap: '6px' }}>
                        <button
                          type="button"
                          className="table-icon-btn"
                          disabled={togglingId === item.criterionId}
                          title={
                            item.isActive
                              ? lang === 'en'
                                ? 'Deactivate criterion'
                                : 'Ngừng áp dụng tiêu chí'
                              : lang === 'en'
                                ? 'Activate criterion'
                                : 'Kích hoạt lại tiêu chí'
                          }
                          aria-label={
                            item.isActive
                              ? lang === 'en'
                                ? `Deactivate ${item.criterionName}`
                                : `Ngừng áp dụng ${item.criterionName}`
                              : lang === 'en'
                                ? `Activate ${item.criterionName}`
                                : `Kích hoạt ${item.criterionName}`
                          }
                          onClick={() => void handleQuickToggleActive(item)}
                        >
                          <Icon name={item.isActive ? 'eye-off' : 'check'} size={15} />
                        </button>
                        <button
                          type="button"
                          className="table-icon-btn edit"
                          title={lang === 'en' ? 'Edit criterion' : 'Chỉnh sửa tiêu chí'}
                          aria-label={`${lang === 'en' ? 'Edit' : 'Chỉnh sửa'} ${item.criterionName}`}
                          onClick={() => openEditModal(item)}
                        >
                          <Icon name="edit" size={15} />
                        </button>
                        <button
                          type="button"
                          className="table-icon-btn danger"
                          title={lang === 'en' ? 'Delete criterion' : 'Xóa tiêu chí'}
                          aria-label={`${lang === 'en' ? 'Delete' : 'Xóa'} ${item.criterionName}`}
                          onClick={() => setCriterionToDelete(item)}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        structured
        open={isFormOpen}
        onClose={() => !submitting && setIsFormOpen(false)}
        title={
          editingCriterion
            ? lang === 'en'
              ? 'Update Internal Assessment Criterion'
              : 'Cập nhật tiêu chí đánh giá nội bộ'
            : lang === 'en'
              ? 'Add Internal Assessment Criterion'
              : 'Thêm tiêu chí đánh giá nội bộ'
        }
      >
        <form onSubmit={handleSaveCriterion} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {formError && (
            <p role="alert" className="form-error-banner">
              {formError}
            </p>
          )}

          <div className="structured-field-card">
            <div className="structured-field-header">
              <label htmlFor="criterion-name-input" className="structured-field-label">
                {lang === 'en' ? 'Criterion Name' : 'Tên tiêu chí'}{' '}
                <span style={{ color: 'var(--color-danger)' }}>*</span>
              </label>
              <span className="structured-field-badge">
                {formState.criterionName.length}/160
              </span>
            </div>
            <input
              id="criterion-name-input"
              className="ui-input"
              type="text"
              required
              maxLength={160}
              value={formState.criterionName}
              onChange={(e) => setFormState((p) => ({ ...p, criterionName: e.target.value }))}
              placeholder={
                lang === 'en'
                  ? 'e.g., Irrigation water quality control'
                  : 'Ví dụ: Kiểm soát chất lượng nguồn nước tưới'
              }
              style={{ width: '100%' }}
            />
          </div>

          <div className="structured-field-card">
            <div className="structured-field-header">
              <label htmlFor="criterion-max-score-input" className="structured-field-label">
                {lang === 'en' ? 'Maximum Score' : 'Điểm tối đa'}{' '}
                <span style={{ color: 'var(--color-danger)' }}>*</span>
              </label>
              <span className="structured-field-badge">{lang === 'en' ? 'Required' : 'Bắt buộc'}</span>
            </div>
            <input
              id="criterion-max-score-input"
              className="ui-input"
              type="number"
              required
              min="0.01"
              step="0.01"
              value={formState.maxScore}
              onChange={(e) => setFormState((p) => ({ ...p, maxScore: e.target.value }))}
              style={{ width: '100%' }}
            />
          </div>

          <div className="structured-field-card">
            <div className="structured-field-header">
              <label htmlFor="criterion-desc-input" className="structured-field-label">
                {lang === 'en' ? 'Requirement Description' : 'Mô tả yêu cầu'}
              </label>
              <span className="structured-field-badge">{lang === 'en' ? 'Optional' : 'Tùy chọn'}</span>
            </div>
            <textarea
              id="criterion-desc-input"
              className="ui-textarea"
              rows={3}
              value={formState.description}
              onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
              placeholder={
                lang === 'en'
                  ? 'Describe compliance requirements and standards to check...'
                  : 'Mô tả chi tiết yêu cầu cần đáp ứng của tiêu chí...'
              }
              style={{ width: '100%', resize: 'vertical' }}
            />
          </div>

          <div className="structured-field-card">
            <div className="structured-field-header">
              <label htmlFor="criterion-method-input" className="structured-field-label">
                {lang === 'en' ? 'Inspection / Evaluation Method' : 'Phương pháp kiểm tra / đánh giá'}
              </label>
              <span className="structured-field-badge">{lang === 'en' ? 'Optional' : 'Tùy chọn'}</span>
            </div>
            <textarea
              id="criterion-method-input"
              className="ui-textarea"
              rows={2}
              value={formState.evaluationMethod}
              onChange={(e) => setFormState((p) => ({ ...p, evaluationMethod: e.target.value }))}
              placeholder={
                lang === 'en'
                  ? 'How should staff verify this criterion (records, field check, lab report)?'
                  : 'Cách kiểm tra thực tế (đối chiếu sổ sách, kiểm tra thực địa, phiếu xét nghiệm)...'
              }
              style={{ width: '100%', resize: 'vertical' }}
            />
          </div>

          <label
            htmlFor="criterion-active-toggle"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 600,
              color: '#0f172a',
            }}
          >
            <input
              id="criterion-active-toggle"
              type="checkbox"
              checked={formState.isActive}
              onChange={(e) => setFormState((p) => ({ ...p, isActive: e.target.checked }))}
            />
            {lang === 'en'
              ? 'Active (include in new internal assessment scoring forms)'
              : 'Đang áp dụng (hiển thị trong các đợt chấm điểm nội bộ mới)'}
          </label>

          <div className="confirm-dialog-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setIsFormOpen(false)}
            >
              {lang === 'en' ? 'Cancel' : 'Hủy'}
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {submitting
                ? lang === 'en'
                  ? 'Saving...'
                  : 'Đang lưu...'
                : editingCriterion
                  ? lang === 'en'
                    ? 'Save Changes'
                    : 'Lưu thay đổi'
                  : lang === 'en'
                    ? 'Create Criterion'
                    : 'Tạo tiêu chí'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Import 10 TCVN Sample Criteria */}
      <ConfirmDialog
        open={isImportConfirmOpen}
        title={
          lang === 'en'
            ? 'Import 10 TCVN 11892-1:2017 Sample Criteria'
            : 'Nhập bộ 10 tiêu chí mẫu TCVN 11892-1:2017'
        }
        description={
          lang === 'en'
            ? 'The system will add 10 standard VietGAP internal scoring criteria (100 points each) to this farm. Any criteria with duplicate names will be automatically skipped.'
            : 'Hệ thống sẽ nạp 10 tiêu chí đánh giá nội bộ chuẩn VietGAP TCVN 11892-1:2017 (thang điểm 100) vào trang trại. Các tiêu chí đã tồn tại sẽ được tự động bỏ qua.'
        }
        confirmLabel={lang === 'en' ? 'Import Now' : 'Nhập ngay'}
        cancelLabel={lang === 'en' ? 'Cancel' : 'Hủy'}
        loading={importing}
        onConfirm={() => void handleConfirmImportTcvn()}
        onClose={() => !importing && setIsImportConfirmOpen(false)}
      />

      {/* Confirm Delete Criterion */}
      <ConfirmDialog
        open={Boolean(criterionToDelete)}
        title={lang === 'en' ? 'Delete Internal Criterion' : 'Xác nhận xóa tiêu chí nội bộ'}
        description={
          lang === 'en' ? (
            <>
              Are you sure you want to permanently delete{' '}
              <strong>{criterionToDelete?.criterionName}</strong>? Criteria already used in past
              assessments cannot be deleted and should be deactivated instead.
            </>
          ) : (
            <>
              Bạn có chắc muốn xóa vĩnh viễn tiêu chí{' '}
              <strong>{criterionToDelete?.criterionName}</strong>? Nếu tiêu chí đã có lịch sử chấm
              điểm, hệ thống sẽ từ chối xóa để bảo toàn dữ liệu — hãy dùng nút Ngừng áp dụng thay thế.
            </>
          )
        }
        confirmLabel={lang === 'en' ? 'Delete' : 'Xóa tiêu chí'}
        cancelLabel={lang === 'en' ? 'Cancel' : 'Hủy'}
        tone="danger"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => !deleting && setCriterionToDelete(null)}
      />
    </section>
  );
}
