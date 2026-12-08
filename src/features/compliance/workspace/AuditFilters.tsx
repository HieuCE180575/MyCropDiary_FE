import { Icon } from '../../../shared/components/Icon';
import { useLanguage } from '../../../shared/i18n/LanguageContext';

export type StatusFilterKey = 'all' | 'pending' | 'fail' | 'missing_evidence' | 'pass';
export type MethodFilterKey = 'all' | 'auto' | 'field';

interface AuditFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: StatusFilterKey;
  onStatusFilterChange: (status: StatusFilterKey) => void;
  methodFilter: MethodFilterKey;
  onMethodFilterChange: (method: MethodFilterKey) => void;
  counts: {
    all: number;
    pending: number;
    fail: number;
    missing_evidence: number;
    auto: number;
    field: number;
    pass: number;
  };
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export function AuditFilters({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  methodFilter,
  onMethodFilterChange,
  counts,
  onResetFilters,
  hasActiveFilters,
}: AuditFiltersProps) {
  const { lang } = useLanguage();

  return (
    <div className="vgw-toolbar">
      {/* Search input */}
      <div className="vgw-search-wrap">
        <span className="vgw-search-icon">
          <Icon name="search" size={14} />
        </span>
        <input
          type="text"
          className="vgw-search-input"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={
            lang === 'en'
              ? 'Search code, criterion name, or notes...'
              : 'Tìm mã, tên tiêu chí hoặc ghi chú...'
          }
          aria-label={lang === 'en' ? 'Search criteria' : 'Tìm kiếm tiêu chí'}
        />
        {searchQuery && (
          <button
            type="button"
            className="vgw-search-clear"
            onClick={() => onSearchChange('')}
            aria-label={lang === 'en' ? 'Clear search' : 'Xóa tìm kiếm'}
          >
            <Icon name="close" size={12} />
          </button>
        )}
      </div>

      {/* Status dropdown + Assessment type segmented toggle + Reset */}
      <div className="vgw-filter-controls">
        <select
          className="vgw-filter-select"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value as StatusFilterKey)}
          aria-label={lang === 'en' ? 'Filter by status' : 'Lọc theo trạng thái'}
        >
          <option value="all">
            {lang === 'en' ? `All Statuses (${counts.all})` : `Tất cả trạng thái (${counts.all})`}
          </option>
          <option value="pending">
            {lang === 'en' ? `Pending (${counts.pending})` : `Chờ đánh giá (${counts.pending})`}
          </option>
          <option value="fail">
            {lang === 'en' ? `Fail (${counts.fail})` : `Chưa đạt (${counts.fail})`}
          </option>
          <option value="pass">
            {lang === 'en' ? `Pass (${counts.pass})` : `Đạt (${counts.pass})`}
          </option>
          <option value="missing_evidence">
            {lang === 'en'
              ? `Missing Evidence (${counts.missing_evidence})`
              : `Thiếu minh chứng (${counts.missing_evidence})`}
          </option>
        </select>

        <div
          className="vgw-method-toggle"
          role="group"
          aria-label={lang === 'en' ? 'Assessment type filter' : 'Lọc theo hình thức đánh giá'}
        >
          {(
            [
              { key: 'all', labelVi: 'Tất cả', labelEn: 'All' },
              { key: 'auto', labelVi: 'Tự đối soát', labelEn: 'Auto' },
              { key: 'field', labelVi: 'Hiện trường', labelEn: 'Field' },
            ] as const
          ).map((m) => (
            <button
              key={m.key}
              type="button"
              className={`vgw-method-btn ${methodFilter === m.key ? 'vgw-method-btn--active' : ''}`}
              onClick={() => onMethodFilterChange(m.key)}
            >
              {lang === 'en' ? m.labelEn : m.labelVi}
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="vgw-reset-btn"
            onClick={onResetFilters}
            title={lang === 'en' ? 'Reset all filters' : 'Đặt lại bộ lọc'}
          >
            <Icon name="refresh" size={11} />
            <span>{lang === 'en' ? 'Reset' : 'Đặt lại'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
