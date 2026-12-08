import { Icon } from '../../../shared/components/Icon';
import { useLanguage } from '../../../shared/i18n/LanguageContext';
import { AUDIT_CATEGORIES } from './types';
import type { ChecklistResultItemResp } from '../vietgapComplianceService';

interface AuditCategorySidebarProps {
  items: ChecklistResultItemResp[];
  selectedCategory: string; // 'all' | 'priority' | categoryCode
  onSelectCategory: (code: string) => void;
}

export function AuditCategorySidebar({
  items,
  selectedCategory,
  onSelectCategory,
}: AuditCategorySidebarProps) {
  const { lang } = useLanguage();

  const totalItems = items.length;
  const priorityItemsCount = items.filter(
    (it) => it.resultStatus === 'fail' || (it.resultStatus === 'pass' && it.isMissingEvidence)
  ).length;

  return (
    <aside className="vgw-sidebar" aria-label={lang === 'en' ? 'Assessment Categories' : 'Danh mục đánh giá'}>
      <div>
        <div className="vgw-sidebar-section-title">
          <span>{lang === 'en' ? 'Overview' : 'Tổng quan'}</span>
        </div>

        <nav className="vgw-nav-list">
          <button
            type="button"
            className={`vgw-nav-item ${selectedCategory === 'all' ? 'vgw-nav-item--active' : ''}`}
            onClick={() => onSelectCategory('all')}
          >
            <div className="vgw-nav-row">
              <div className="vgw-nav-main">
                <Icon name="check" size={14} />
                <span className="vgw-nav-label">
                  {lang === 'en' ? 'All Criteria' : 'Tất cả tiêu chí'}
                </span>
              </div>
              <span className="vgw-nav-count">{totalItems}</span>
            </div>
          </button>

          <button
            type="button"
            className={`vgw-nav-item ${selectedCategory === 'priority' ? 'vgw-nav-item--priority-active' : ''}`}
            onClick={() => onSelectCategory('priority')}
          >
            <div className="vgw-nav-row">
              <div className="vgw-nav-main">
                <Icon name="warning" size={14} />
                <span className="vgw-nav-label">
                  {lang === 'en' ? 'Needs Attention' : 'Cần xử lý ưu tiên'}
                </span>
              </div>
              <span className={`vgw-nav-count ${priorityItemsCount > 0 ? 'vgw-nav-count--alert' : ''}`}>
                {priorityItemsCount}
              </span>
            </div>
          </button>
        </nav>
      </div>

      <div>
        <div className="vgw-sidebar-section-title">
          <span>{lang === 'en' ? 'Assessment Categories' : 'Danh mục đánh giá'}</span>
          <span>7</span>
        </div>

        <nav className="vgw-nav-list">
          {AUDIT_CATEGORIES.map((cat, idx) => {
            const catItems = items.filter((it) => it.category === cat.code);
            const totalInCat = catItems.length;
            const processedInCat = catItems.filter((it) => it.resultStatus !== 'pending').length;
            const failedInCat = catItems.filter((it) => it.resultStatus === 'fail').length;
            const isSelected = selectedCategory === cat.code;
            const progressPercent = totalInCat > 0 ? Math.round((processedInCat / totalInCat) * 100) : 0;
            const numLabel = String(idx + 1).padStart(2, '0');

            return (
              <button
                key={cat.code}
                type="button"
                className={`vgw-nav-item ${isSelected ? 'vgw-nav-item--active' : ''}`}
                onClick={() => onSelectCategory(cat.code)}
              >
                <div className="vgw-nav-row">
                  <div className="vgw-nav-main">
                    <span className="vgw-nav-num">{numLabel}</span>
                    <span className="vgw-nav-label">
                      {lang === 'en' ? cat.nameEn : cat.nameVi}
                    </span>
                  </div>
                  <span className="vgw-nav-count">
                    {processedInCat}/{totalInCat}
                  </span>
                </div>

                <div className="vgw-nav-progress-row">
                  <div className="vgw-nav-mini-bar">
                    <div
                      className={`vgw-nav-mini-fill ${failedInCat > 0 ? 'vgw-nav-mini-fill--fail' : ''}`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  {failedInCat > 0 && (
                    <span className="vgw-nav-fail-dot">
                      {failedInCat} {lang === 'en' ? 'fail' : 'lỗi'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
