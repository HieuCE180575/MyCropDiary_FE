import { memo } from 'react';
import { Icon } from '../../../shared/components/Icon';
import { useLanguage } from '../../../shared/i18n/LanguageContext';
import type { ChecklistResultItemResp } from '../vietgapComplianceService';
import { isAutoEvaluatedCriterion } from './vietgapCriteriaKnowledge';
import { getLocalizedCriterionName } from './vietgapCriteriaI18n';
import {
  getResultStatusShortLabel,
  getRuleLevelKey,
  getRuleLevelLabel,
} from './types';

interface ChecklistItemCardProps {
  item: ChecklistResultItemResp;
  isSelected: boolean;
  onSelect: (resultId: number) => void;
}

function ChecklistItemRowInner({
  item,
  isSelected,
  onSelect,
}: ChecklistItemCardProps) {
  const { lang } = useLanguage();

  const isAuto = isAutoEvaluatedCriterion(item.ruleCode) || Boolean(item.isAutoEvaluated);
  const statusKey =
    item.resultStatus === 'pass' ||
    item.resultStatus === 'fail' ||
    item.resultStatus === 'not_applicable'
      ? item.resultStatus
      : 'pending';

  const levelKey = getRuleLevelKey(item.ruleLevel);
  const showMissingEvidence = item.resultStatus === 'pass' && Boolean(item.isMissingEvidence);

  return (
    <button
      type="button"
      data-result-id={item.resultId}
      className={`vgw-row ${isSelected ? 'vgw-row--selected' : ''}`}
      aria-pressed={isSelected}
      onClick={() => onSelect(item.resultId)}
    >
      {/* Line 1: Criterion code + optional subtle priority indicator */}
      <div className="vgw-row-line1">
        <span className="vgw-row-code">{item.ruleCode ?? '—'}</span>
        {item.ruleLevel && (
          <span className={`vgw-priority-tag vgw-priority-tag--${levelKey}`}>
            {getRuleLevelLabel(item.ruleLevel, lang)}
          </span>
        )}
      </div>

      {/* Line 2: Criterion name */}
      <div className="vgw-row-name">
        {getLocalizedCriterionName(item.ruleCode, item.ruleName, lang)}
      </div>

      {/* Line 3: Assessment type + missing evidence warning + status */}
      <div className="vgw-row-line3">
        <span className="vgw-row-method">
          <Icon name={isAuto ? 'zap' : 'camera'} size={12} />
          <span>
            {isAuto
              ? lang === 'en'
                ? 'Auto-checked'
                : 'Tự đối soát'
              : lang === 'en'
                ? 'Field inspection'
                : 'Hiện trường'}
          </span>
        </span>

        <span className="vgw-row-right-meta">
          {showMissingEvidence && (
            <span
              className="vgw-missing-indicator"
              title={lang === 'en' ? 'Missing evidence photo' : 'Thiếu ảnh minh chứng'}
            >
              <Icon name="warning" size={12} />
              <span>{lang === 'en' ? 'No photo' : 'Thiếu ảnh'}</span>
            </span>
          )}

          <span className={`vgw-status-pill vgw-status-pill--${statusKey}`}>
            <span className="vgw-status-dot" />
            <span>{getResultStatusShortLabel(item.resultStatus, lang)}</span>
          </span>
        </span>
      </div>
    </button>
  );
}

export const ChecklistItemCard = memo(ChecklistItemRowInner);
