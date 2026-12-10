import { useState } from 'react';
import { useLanguage } from '../../../shared/i18n/LanguageContext';

export interface RiskTypePreset {
  vi: string;
  en: string;
}

export const VIETGAP_RISK_TYPE_PRESETS: RiskTypePreset[] = [
  {
    vi: 'Ô nhiễm hóa học / Thuốc trôi từ ruộng kế bên',
    en: 'Chemical Contamination / Spray Drift',
  },
  {
    vi: 'Mầm bệnh sinh học tồn lưu trong đất',
    en: 'Soil-borne Biological Pathogens',
  },
  {
    vi: 'Ô nhiễm nguồn nước tưới / Nước thải',
    en: 'Irrigation Water / Runoff Contamination',
  },
  {
    vi: 'Dịch hại & Côn trùng xâm nhập',
    en: 'Pest & Insect Intrusion',
  },
  {
    vi: 'Ngập úng / Thời tiết cực đoan',
    en: 'Flooding / Extreme Weather',
  },
  {
    vi: 'Ô nhiễm vật lý / Rác thải & Kim loại nặng',
    en: 'Physical / Heavy Metal Contamination',
  },
];

interface RiskTypeSelectorProps {
  id: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function RiskTypeSelector({ id, value, disabled = false, onChange }: RiskTypeSelectorProps) {
  const { lang } = useLanguage();
  const [customMode, setCustomMode] = useState(false);

  const trimmed = (value || '').trim();
  const matchedPreset = VIETGAP_RISK_TYPE_PRESETS.find(
    (p) => p.vi.toLowerCase() === trimmed.toLowerCase() || p.en.toLowerCase() === trimmed.toLowerCase()
  );

  const selectValue = customMode
    ? '__CUSTOM__'
    : matchedPreset
      ? (lang === 'en' ? matchedPreset.en : matchedPreset.vi)
      : trimmed
        ? '__CUSTOM__'
        : '';

  const showCustomInput = customMode || (!matchedPreset && trimmed.length > 0);

  return (
    <div className="form-field" style={{ marginBottom: 0 }}>
      <select
        id={id}
        className="ui-select"
        value={selectValue}
        disabled={disabled}
        required={!showCustomInput}
        onChange={(e) => {
          const next = e.target.value;
          if (next === '__CUSTOM__') {
            setCustomMode(true);
            if (matchedPreset) onChange('');
          } else {
            setCustomMode(false);
            onChange(next);
          }
        }}
      >
        <option value="">
          {lang === 'en' ? '-- Select standard VietGAP risk type --' : '-- Chọn loại rủi ro chuẩn VietGAP --'}
        </option>
        {VIETGAP_RISK_TYPE_PRESETS.map((preset) => {
          const label = lang === 'en' ? preset.en : preset.vi;
          return (
            <option key={preset.en} value={label}>
              {label}
            </option>
          );
        })}
        <option value="__CUSTOM__">
          {lang === 'en' ? '+ Enter another risk type...' : '+ Nhập loại rủi ro khác...'}
        </option>
      </select>

      {showCustomInput && (
        <input
          id={`${id}-custom`}
          className="ui-input"
          type="text"
          style={{ marginTop: '8px' }}
          value={value}
          disabled={disabled}
          required
          placeholder={lang === 'en' ? 'Enter custom risk type...' : 'Nhập tên loại rủi ro cụ thể...'}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
