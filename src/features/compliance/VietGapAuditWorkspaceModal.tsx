import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Icon } from '../../shared/components/Icon';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { getFarmById } from '../farm-management/api';
import {
  autoCheckRunApi,
  completeChecklistRunApi,
  exportAuditReportPdfApi,
} from './vietgapComplianceService';
import type { ChecklistRunResp, ChecklistResultItemResp } from './vietgapComplianceService';

import { AuditHeader } from './workspace/AuditHeader';
import { AuditCategorySidebar } from './workspace/AuditCategorySidebar';
import { AuditFilters } from './workspace/AuditFilters';
import type { StatusFilterKey, MethodFilterKey } from './workspace/AuditFilters';
import { ChecklistItemCard } from './workspace/ChecklistItemCard';
import { ChecklistDetailPanel } from './workspace/ChecklistDetailPanel';
import { AuditConfirmationModal } from './workspace/AuditConfirmationModal';
import { AUDIT_CATEGORIES, getCategoryMeta } from './workspace/types';
import { isAutoEvaluatedCriterion } from './workspace/vietgapCriteriaKnowledge';
import './workspace/vietgap-workspace.css';

interface VietGapAuditWorkspaceModalProps {
  run: ChecklistRunResp;
  farmId: number;
  onClose: () => void;
  onRunUpdated: (updated: ChecklistRunResp) => void;
}

export function VietGapAuditWorkspaceModal({
  run,
  farmId,
  onClose,
  onRunUpdated,
}: VietGapAuditWorkspaceModalProps) {
  const { lang } = useLanguage();
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const [currentRun, setCurrentRun] = useState<ChecklistRunResp>(run);
  const [items, setItems] = useState<ChecklistResultItemResp[]>(run.results ?? []);

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>('all'); // 'all' | 'priority' | categoryCode
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const [methodFilter, setMethodFilter] = useState<MethodFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Authoritative Selection State
  const [selectedResultId, setSelectedResultId] = useState<number | null>(
    run.results?.[0]?.resultId ?? null
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(false);

  // Action States
  const [isAutoChecking, setIsAutoChecking] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [isLocking, setIsLocking] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [farmMapUrl, setFarmMapUrl] = useState<string | null>(null);

  useEffect(() => {
    if (farmId) {
      getFarmById(farmId)
        .then((f) => setFarmMapUrl(f.farmMapUrl ?? null))
        .catch(() => {});
    }
  }, [farmId]);

  const isLocked = currentRun.runStatus === 'completed' || currentRun.runStatus === 'cancelled';

  // Computed Metrics
  const totalItems = items.length;
  const passedItems = items.filter((i) => i.resultStatus === 'pass').length;
  const failedItems = items.filter((i) => i.resultStatus === 'fail').length;
  const naItems = items.filter((i) => i.resultStatus === 'not_applicable').length;
  const pendingItems = items.filter((i) => i.resultStatus === 'pending').length;
  const completedItems = totalItems - pendingItems;
  const missingEvidenceCount = items.filter(
    (i) => i.resultStatus === 'pass' && i.isMissingEvidence
  ).length;

  // Keep existing compliance score semantics
  const compliancePercent =
    currentRun.compliancePercent ?? (totalItems > 0 ? (passedItems / totalItems) * 100 : 0);

  // Items scoped to the selected category (or all / priority)
  const categoryScopedItems = useMemo(() => {
    if (selectedCategory === 'all') return items;
    if (selectedCategory === 'priority') {
      return items.filter(
        (it) => it.resultStatus === 'fail' || (it.resultStatus === 'pass' && it.isMissingEvidence)
      );
    }
    return items.filter((it) => it.category === selectedCategory);
  }, [items, selectedCategory]);

  // Filter counts scoped to selected category
  const filterCounts = useMemo(() => {
    return {
      all: categoryScopedItems.length,
      pending: categoryScopedItems.filter((i) => i.resultStatus === 'pending').length,
      fail: categoryScopedItems.filter((i) => i.resultStatus === 'fail').length,
      missing_evidence: categoryScopedItems.filter(
        (i) => i.resultStatus === 'pass' && i.isMissingEvidence
      ).length,
      auto: categoryScopedItems.filter(
        (i) => isAutoEvaluatedCriterion(i.ruleCode) || i.isAutoEvaluated
      ).length,
      field: categoryScopedItems.filter(
        (i) => !isAutoEvaluatedCriterion(i.ruleCode) && !i.isAutoEvaluated
      ).length,
      pass: categoryScopedItems.filter((i) => i.resultStatus === 'pass').length,
    };
  }, [categoryScopedItems]);

  // Filtered criteria list
  const filteredItems = useMemo(() => {
    return categoryScopedItems.filter((item) => {
      if (statusFilter === 'pending' && item.resultStatus !== 'pending') return false;
      if (statusFilter === 'fail' && item.resultStatus !== 'fail') return false;
      if (
        statusFilter === 'missing_evidence' &&
        !(item.resultStatus === 'pass' && item.isMissingEvidence)
      ) {
        return false;
      }
      if (statusFilter === 'pass' && item.resultStatus !== 'pass') return false;

      const isAuto = isAutoEvaluatedCriterion(item.ruleCode) || item.isAutoEvaluated;
      if (methodFilter === 'auto' && !isAuto) return false;
      if (methodFilter === 'field' && isAuto) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const codeMatch = item.ruleCode?.toLowerCase().includes(query);
        const nameMatch = item.ruleName?.toLowerCase().includes(query);
        const notesMatch = item.notes?.toLowerCase().includes(query);
        if (!codeMatch && !nameMatch && !notesMatch) return false;
      }

      return true;
    });
  }, [categoryScopedItems, statusFilter, methodFilter, searchQuery]);

  // Synchronize selected criterion with visible filtered list
  useEffect(() => {
    if (filteredItems.length === 0) {
      if (selectedResultId !== null) setSelectedResultId(null);
      return;
    }
    const stillVisible = filteredItems.some((it) => it.resultId === selectedResultId);
    if (!stillVisible) {
      setSelectedResultId(filteredItems[0].resultId);
    }
  }, [filteredItems, selectedResultId]);

  const currentIndex = useMemo(() => {
    if (selectedResultId === null) return -1;
    return filteredItems.findIndex((it) => it.resultId === selectedResultId);
  }, [filteredItems, selectedResultId]);

  const selectedItem = currentIndex >= 0 ? filteredItems[currentIndex] : null;

  const activeCategoryLabel = useMemo(() => {
    if (selectedCategory === 'all') {
      return lang === 'en' ? 'All Criteria' : 'Tất cả tiêu chí';
    }
    if (selectedCategory === 'priority') {
      return lang === 'en' ? 'Needs Attention' : 'Cần xử lý ưu tiên';
    }
    const meta = getCategoryMeta(selectedCategory);
    return meta ? (lang === 'en' ? meta.nameEn : meta.nameVi) : selectedCategory;
  }, [selectedCategory, lang]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    statusFilter !== 'all' ||
    methodFilter !== 'all' ||
    Boolean(searchQuery.trim());

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setStatusFilter('all');
    setMethodFilter('all');
    setSearchQuery('');
  };

  const showToast = (msg: string, type: 'ok' | 'err') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSelectCriterion = useCallback((resultId: number) => {
    setSelectedResultId(resultId);
    setMobileDetailOpen(true);
  }, []);

  const scrollRowIntoView = useCallback((resultId: number) => {
    const rowEl = listScrollRef.current?.querySelector(`[data-result-id="${resultId}"]`);
    if (rowEl instanceof HTMLElement) {
      rowEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, []);

  const handlePrevCriterion = useCallback(() => {
    if (currentIndex <= 0) return;
    const prevId = filteredItems[currentIndex - 1].resultId;
    setSelectedResultId(prevId);
    scrollRowIntoView(prevId);
  }, [currentIndex, filteredItems, scrollRowIntoView]);

  const handleNextCriterion = useCallback(() => {
    if (currentIndex < 0 || currentIndex >= filteredItems.length - 1) return;
    const nextId = filteredItems[currentIndex + 1].resultId;
    setSelectedResultId(nextId);
    scrollRowIntoView(nextId);
  }, [currentIndex, filteredItems, scrollRowIntoView]);

  const handleCategoryChange = useCallback((code: string) => {
    setSelectedCategory(code);
    setMobileDetailOpen(false);
  }, []);

  // Actions
  const handleAutoCheck = async () => {
    if (isAutoChecking || isLocked) return;
    setIsAutoChecking(true);
    try {
      const updated = await autoCheckRunApi(farmId, currentRun.runId);
      setCurrentRun(updated);
      setItems(updated.results ?? []);
      onRunUpdated(updated);
      showToast(
        lang === 'en'
          ? 'Auto-check completed successfully'
          : 'Hệ thống đã hoàn tất quét đối soát tự động',
        'ok'
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Auto-check failed'
            : 'Quét tự động thất bại',
        'err'
      );
    } finally {
      setIsAutoChecking(false);
    }
  };

  const handleExportPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const blob = await exportAuditReportPdfApi(farmId, currentRun.runId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Bien_Ban_Tu_Danh_Gia_VietGAP_${currentRun.seasonName ?? 'VuMua'}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      showToast(
        lang === 'en'
          ? 'Official dossier PDF downloaded'
          : 'Đã xuất file biên bản thẩm định PDF',
        'ok'
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'PDF export failed'
            : 'Xuất PDF thất bại',
        'err'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmLock = async () => {
    if (isLocking) return;
    setIsLocking(true);
    try {
      const updated = await completeChecklistRunApi(farmId, currentRun.runId);
      setCurrentRun(updated);
      if (updated.results) {
        setItems(updated.results);
      }
      onRunUpdated(updated);
      setIsLockModalOpen(false);
      showToast(
        lang === 'en'
          ? 'Audit dossier locked successfully'
          : 'Hồ sơ đánh giá đã được đóng băng thành công',
        'ok'
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Failed to lock dossier'
            : 'Khóa hồ sơ thất bại',
        'err'
      );
    } finally {
      setIsLocking(false);
    }
  };

  const handleItemUpdate = useCallback((updated: ChecklistResultItemResp) => {
    setItems((prev) => prev.map((it) => (it.resultId === updated.resultId ? updated : it)));
  }, []);

  return (
    <div className="vgw-backdrop" onClick={onClose}>
      <div
        className="vgw-shell"
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'en' ? 'VietGAP Internal Checklist Workspace' : 'Không gian đánh giá VietGAP'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toast Notification */}
        {toast && (
          <div className={`vgw-toast ${toast.type === 'ok' ? 'vgw-toast--ok' : 'vgw-toast--err'}`}>
            <Icon name={toast.type === 'ok' ? 'check-circle' : 'warning'} size={15} />
            <span>{toast.msg}</span>
          </div>
        )}

        {/* 1. COMPACT 2-ROW STICKY HEADER */}
        <AuditHeader
          run={currentRun}
          totalItems={totalItems}
          completedItems={completedItems}
          passedItems={passedItems}
          failedItems={failedItems}
          naItems={naItems}
          pendingItems={pendingItems}
          missingEvidenceCount={missingEvidenceCount}
          compliancePercent={compliancePercent}
          isLocked={isLocked}
          isAutoChecking={isAutoChecking}
          isExporting={isExporting}
          onAutoCheck={() => void handleAutoCheck()}
          onExportPdf={() => void handleExportPdf()}
          onRequestLock={() => setIsLockModalOpen(true)}
          onClose={onClose}
        />

        {/* 2. THREE-COLUMN MASTER–DETAIL BODY */}
        <div className={`vgw-body ${mobileDetailOpen ? 'vgw-body--mobile-detail' : ''}`}>
          {/* Column 1: Category Sidebar */}
          <AuditCategorySidebar
            items={items}
            selectedCategory={selectedCategory}
            onSelectCategory={handleCategoryChange}
          />

          {/* Column 2: Compact Checklist Criteria List */}
          <section
            className="vgw-list-col"
            aria-label={lang === 'en' ? 'Checklist Criteria List' : 'Danh sách tiêu chí kiểm tra'}
          >
            {/* Tablet / Mobile category selector */}
            <div className="vgw-mobile-cat-bar">
              <select
                className="vgw-mobile-cat-select"
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                aria-label={lang === 'en' ? 'Select category' : 'Chọn danh mục đánh giá'}
              >
                <option value="all">
                  {lang === 'en' ? `All Criteria (${totalItems})` : `Tất cả tiêu chí (${totalItems})`}
                </option>
                <option value="priority">
                  {lang === 'en' ? 'Needs Attention' : 'Cần xử lý ưu tiên'}
                </option>
                {AUDIT_CATEGORIES.map((cat, idx) => {
                  const count = items.filter((it) => it.category === cat.code).length;
                  return (
                    <option key={cat.code} value={cat.code}>
                      {String(idx + 1).padStart(2, '0')}. {lang === 'en' ? cat.nameEn : cat.nameVi} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Single Compact Filter & Search Toolbar */}
            <AuditFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              methodFilter={methodFilter}
              onMethodFilterChange={setMethodFilter}
              counts={filterCounts}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
            />

            {/* Compact List Counter Bar */}
            <div className="vgw-list-meta">
              <span>
                <strong>{activeCategoryLabel}</strong>
              </span>
              <span>
                {lang === 'en'
                  ? `${filteredItems.length} / ${categoryScopedItems.length} criteria`
                  : `${filteredItems.length} / ${categoryScopedItems.length} tiêu chí`}
              </span>
            </div>

            {/* Independently Scrollable Compact Rows */}
            <div className="vgw-list-scroll" ref={listScrollRef}>
              {filteredItems.length === 0 ? (
                <div className="vgw-empty">
                  <Icon name="search" size={24} />
                  <p className="vgw-empty-title">
                    {lang === 'en'
                      ? 'No criteria match the selected filters'
                      : 'Không có tiêu chí nào khớp bộ lọc'}
                  </p>
                  <p className="vgw-empty-desc">
                    {lang === 'en'
                      ? 'Try clearing your search keyword or switching to another category.'
                      : 'Hãy thử xóa từ khóa tìm kiếm hoặc chọn nhóm danh mục khác.'}
                  </p>
                  {hasActiveFilters && (
                    <button type="button" className="vgw-btn" onClick={handleResetFilters}>
                      <Icon name="refresh" size={13} />
                      <span>{lang === 'en' ? 'Reset Filters' : 'Đặt lại bộ lọc'}</span>
                    </button>
                  )}
                </div>
              ) : (
                filteredItems.map((item) => (
                  <ChecklistItemCard
                    key={item.resultId}
                    item={item}
                    isSelected={item.resultId === selectedResultId}
                    onSelect={handleSelectCriterion}
                  />
                ))
              )}
            </div>
          </section>

          {/* Column 3: Persistent Right Criteria Detail Inspector */}
          <ChecklistDetailPanel
            item={selectedItem}
            currentIndex={currentIndex}
            totalFiltered={filteredItems.length}
            isLocked={isLocked}
            farmId={farmId}
            runId={currentRun.runId}
            farmMapUrl={farmMapUrl}
            onUpdate={handleItemUpdate}
            onPrev={handlePrevCriterion}
            onNext={handleNextCriterion}
            onBackToList={() => setMobileDetailOpen(false)}
          />
        </div>
      </div>

      {/* Confirmation Modal for Lock Assessment */}
      <AuditConfirmationModal
        isOpen={isLockModalOpen}
        pendingCount={pendingItems}
        isLoading={isLocking}
        onConfirm={() => void handleConfirmLock()}
        onClose={() => setIsLockModalOpen(false)}
      />
    </div>
  );
}
