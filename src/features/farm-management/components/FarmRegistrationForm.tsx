import { Button } from '../../../shared/components/Button';
import { FarmGoongMap } from './FarmGoongMap';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  hasFormErrors,
  validateFarmRegistrationForm,
} from '../validation';
import type { FarmRegistrationFormErrors, FarmRegistrationFormValues } from '../types';
import {
  VIETNAM_PROVINCES,
  calculatePolygonAreaM2,
  fetchDistrictsForProvince,
  fetchWardsForDistrict,
  findProvinceOption,
  formatAdminLocationName,
  generateSampleFarmPolygon,
  geocodeAddress,
  normalizeVietnamese,
  parseBoundaryCoordinates,
  stringifyBoundaryCoordinates,
  type DistrictOption,
  type GoongGeocodeResult,
  type LatLngPoint,
  type WardOption,
} from '../goongMapService';
import { useLanguage } from '../../../shared/i18n/LanguageContext';
import { FileUpload } from '../../../shared/components/FileUpload';
import { parseEvidenceFiles, uploadFileToCloudinary, type EvidenceFileItem } from '../../../shared/api/fileUploadService';

const INITIAL_VALUES: FarmRegistrationFormValues = {
  proposedFarmName: '',
  address: '',
  province: '',
  district: '',
  ward: '',
  latitude: null,
  longitude: null,
  boundaryCoordinates: '',
  documentUrl: '',
  description: '',
};

interface FarmRegistrationFormProps {
  initialValues?: Partial<FarmRegistrationFormValues>;
  submitLabel?: string;
  submittingLabel?: string;
  submitting: boolean;
  submitError: string | null;
  onSubmit: (values: FarmRegistrationFormValues) => void;
  onCancel?: () => void;
}

type FieldName = keyof FarmRegistrationFormValues;

export function FarmRegistrationForm({
  initialValues,
  submitLabel,
  submittingLabel,
  submitting,
  submitError,
  onSubmit,
  onCancel,
}: FarmRegistrationFormProps) {
  const { lang, t: translate } = useLanguage();
  const [values, setValues] = useState<FarmRegistrationFormValues>(() => ({
    ...INITIAL_VALUES,
    ...initialValues,
  }));
  const [errors, setErrors] = useState<FarmRegistrationFormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [localUploadError, setLocalUploadError] = useState<string | null>(null);
  const [boundaryError, setBoundaryError] = useState<string | null>(null);

  // Cascading options state (Tỉnh/TP -> Quận/Huyện -> Phường/Xã)
  const [districtOptions, setDistrictOptions] = useState<DistrictOption[]>([]);
  const [wardOptions, setWardOptions] = useState<WardOption[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);

  // Dropdown open states & filter keyword (gõ phím để filter danh sách thay vì điền tay tự do)
  const [openDropdown, setOpenDropdown] = useState<'province' | 'district' | 'ward' | null>(null);
  const [filterKeyword, setFilterKeyword] = useState('');

  const formRef = useRef<HTMLFormElement | null>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (formRef.current && !formRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
        setFilterKeyword('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Tải danh sách Quận/Huyện khi Tỉnh/Thành phố thay đổi
  useEffect(() => {
    const prov = values.province?.trim();
    if (!prov) {
      setDistrictOptions([]);
      setWardOptions([]);
      return;
    }
    const matchedProvince = findProvinceOption(prov);
    if (!matchedProvince) {
      return;
    }
    let cancelled = false;
    setLoadingDistricts(true);
    void fetchDistrictsForProvince(matchedProvince.code)
      .then((list) => {
        if (!cancelled) setDistrictOptions(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingDistricts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [values.province]);

  // Tải danh sách Phường/Xã khi Quận/Huyện thay đổi
  useEffect(() => {
    const prov = values.province?.trim();
    const dist = values.district?.trim();
    if (!prov || !dist) {
      setWardOptions([]);
      return;
    }
    let cancelled = false;
    setLoadingWards(true);
    void fetchWardsForDistrict(prov, dist)
      .then((list) => {
        if (!cancelled) setWardOptions(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingWards(false);
      });
    return () => {
      cancelled = true;
    };
  }, [values.province, values.district]);

  function updateField<K extends FieldName>(field: K, value: FarmRegistrationFormValues[K]) {
    setValues((prev) => {
      const nextValues = { ...prev, [field]: value };
      if (touched[field]) {
        setErrors(validateFarmRegistrationForm(nextValues));
      }
      return nextValues;
    });
  }

  function handleBlur(field: FieldName) {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors(validateFarmRegistrationForm(values));
  }

  // Hỗ trợ gõ phím để lọc nhanh danh sách trong dropdown (không cho điền tay tự do)
  function handleFilterKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    dropdownType: 'province' | 'district' | 'ward'
  ) {
    if (event.key === 'Tab') {
      setOpenDropdown(null);
      setFilterKeyword('');
      return;
    }
    if (event.key === 'Escape') {
      setOpenDropdown(null);
      setFilterKeyword('');
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      setOpenDropdown(dropdownType);
      setFilterKeyword((prev) => prev.slice(0, -1));
      return;
    }
    if (event.key === 'Enter' && openDropdown === dropdownType) {
      event.preventDefault();
      if (dropdownType === 'province' && filteredProvinces.length > 0) {
        const first = filteredProvinces[0];
        handleSelectProvince(first.name, first.lat, first.lng);
      } else if (dropdownType === 'district' && filteredDistricts.length > 0) {
        handleSelectDistrict(filteredDistricts[0].name);
      } else if (dropdownType === 'ward' && filteredWards.length > 0) {
        handleSelectWard(filteredWards[0].name);
      }
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      setOpenDropdown(dropdownType);
      setFilterKeyword((prev) => prev + event.key);
    }
  }

  // Chọn Tỉnh/Thành phố từ bộ lọc Goong Map
  function handleSelectProvince(provinceName: string, lat: number, lng: number) {
    setFilterKeyword('');
    setValues((prev) => {
      const boundaryPts = parseBoundaryCoordinates(prev.boundaryCoordinates);
      const nextBoundary =
        boundaryPts.length > 0
          ? prev.boundaryCoordinates
          : stringifyBoundaryCoordinates(generateSampleFarmPolygon({ lat, lng }));
      const next: FarmRegistrationFormValues = {
        ...prev,
        province: provinceName,
        district: '',
        ward: '',
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        boundaryCoordinates: nextBoundary,
      };
      setErrors(validateFarmRegistrationForm(next));
      return next;
    });
    setOpenDropdown('district');
  }

  // Chọn Quận/Huyện từ bộ lọc của Tỉnh/Thành phố đã chọn
  function handleSelectDistrict(districtName: string) {
    const currentProvince = values.province || '';
    setFilterKeyword('');
    setValues((prev) => {
      const next: FarmRegistrationFormValues = {
        ...prev,
        district: districtName,
        ward: '',
      };
      setErrors(validateFarmRegistrationForm(next));
      return next;
    });
    setOpenDropdown('ward');

    void geocodeAddress('', { province: currentProvince, district: districtName }).then((geo) => {
      if (geo) {
        setValues((prev) => ({
          ...prev,
          latitude: geo.lat,
          longitude: geo.lng,
          boundaryCoordinates: stringifyBoundaryCoordinates(
            generateSampleFarmPolygon({ lat: geo.lat, lng: geo.lng })
          ),
        }));
      }
    });
  }

  // Chọn Phường/Xã từ bộ lọc của Quận/Huyện đã chọn
  function handleSelectWard(wardName: string) {
    const currentProvince = values.province || '';
    const currentDistrict = values.district || '';
    setFilterKeyword('');
    setValues((prev) => {
      const next: FarmRegistrationFormValues = {
        ...prev,
        ward: wardName,
      };
      setErrors(validateFarmRegistrationForm(next));
      return next;
    });
    setOpenDropdown(null);

    void geocodeAddress('', { province: currentProvince, district: currentDistrict, ward: wardName }).then((geo) => {
      if (geo) {
        setValues((prev) => ({
          ...prev,
          latitude: geo.lat,
          longitude: geo.lng,
          boundaryCoordinates: stringifyBoundaryCoordinates(
            generateSampleFarmPolygon({ lat: geo.lat, lng: geo.lng })
          ),
        }));
      }
    });
  }

  // Khi người dùng ghim tọa độ hoặc kéo marker trên bản đồ Goong Map
  function handleMapLocationChange(lat: number, lng: number, reverseResult?: GoongGeocodeResult | null) {
    setValues((prev) => {
      const matchedProv = reverseResult?.province ? findProvinceOption(reverseResult.province) : undefined;
      const existingBoundary = parseBoundaryCoordinates(prev.boundaryCoordinates);
      const nextBoundary =
        existingBoundary.length >= 3
          ? prev.boundaryCoordinates
          : stringifyBoundaryCoordinates(generateSampleFarmPolygon({ lat, lng }));

      const next: FarmRegistrationFormValues = {
        ...prev,
        latitude: lat,
        longitude: lng,
        boundaryCoordinates: nextBoundary,
        province: matchedProv?.name || reverseResult?.province || prev.province,
        district: reverseResult?.district || prev.district,
        ward: reverseResult?.ward || prev.ward,
        address: prev.address.trim() ? prev.address : reverseResult?.addressLine || prev.address,
      };
      return next;
    });
  }

  function handleMapBoundaryChange(points: LatLngPoint[]) {
    setBoundaryError(null);
    setValues((prev) => ({
      ...prev,
      boundaryCoordinates: stringifyBoundaryCoordinates(points),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalUploadError(null);
    setBoundaryError(null);

    const nextErrors = validateFarmRegistrationForm(values);
    setErrors(nextErrors);
    setTouched({
      proposedFarmName: true,
      address: true,
      description: true,
      province: true,
      district: true,
      ward: true,
      documentUrl: true,
    });

    const pts = parseBoundaryCoordinates(values.boundaryCoordinates);
    const polyArea = calculatePolygonAreaM2(pts);
    if (pts.length > 0 && (pts.length < 3 || polyArea <= 0)) {
      setBoundaryError(
        lang === 'en'
          ? 'Farm boundary area on the map must be greater than 0 m² (at least 3 valid vertices).'
          : 'Diện tích vùng ranh giới trang trại trên bản đồ phải lớn hơn 0 m² (cần ít nhất 3 điểm hợp lệ).'
      );
      return;
    }

    if (hasFormErrors(nextErrors)) return;

    const existingEvidence = parseEvidenceFiles(values.documentUrl);
    if (pendingFiles.length === 0 && existingEvidence.length === 0) {
      setLocalUploadError(
        lang === 'en'
          ? 'Please attach at least one supporting farm document or image.'
          : 'Vui lòng đính kèm ít nhất một tài liệu hoặc hình ảnh chứng minh trang trại.'
      );
      return;
    }

    let finalValues = values;
    if (pendingFiles.length > 0) {
      setUploadingFiles(true);
      try {
        const existingItems = parseEvidenceFiles(values.documentUrl);
        const uploadedItems: EvidenceFileItem[] = [];
        for (const file of pendingFiles) {
          const res = await uploadFileToCloudinary(file, 'mycropdiary/evidence');
          uploadedItems.push({
            name: file.name,
            url: res.url,
            size: file.size,
            type: file.type,
            publicId: res.publicId,
          });
        }
        const merged = [...existingItems, ...uploadedItems];
        finalValues = { ...values, documentUrl: JSON.stringify(merged) };
        setValues(finalValues);
        setPendingFiles([]);
      } catch (err) {
        setLocalUploadError(
          err instanceof Error
            ? err.message
            : (lang === 'en' ? 'Failed to upload supporting documents. Please try again.' : 'Tải tài liệu minh chứng lên thất bại. Vui lòng thử lại.')
        );
        setUploadingFiles(false);
        return;
      } finally {
        setUploadingFiles(false);
      }
    }

    onSubmit(finalValues);
  }

  const normFilter = normalizeVietnamese(filterKeyword);
  const filteredProvinces = VIETNAM_PROVINCES.filter((p) =>
    !normFilter ? true : normalizeVietnamese(p.name).includes(normFilter)
  );
  const filteredDistricts = districtOptions.filter((d) =>
    !normFilter ? true : normalizeVietnamese(d.name).includes(normFilter)
  );
  const filteredWards = wardOptions.filter((w) =>
    !normFilter ? true : normalizeVietnamese(w.name).includes(normFilter)
  );

  const boundaryPoints = parseBoundaryCoordinates(values.boundaryCoordinates);

  return (
    <form ref={formRef} className="panel farm-registration-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-title">
        <div>
          <h2>{lang === 'en' ? 'Farm Registration Information' : 'Thông tin đăng ký trang trại'}</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--color-muted)' }}>
            {lang === 'en' ? 'Select Province / City, District, Ward / Commune and trace farm boundaries on the map.' : 'Chọn Tỉnh/Thành phố, Quận/Huyện, Phường/Xã và vẽ vùng tọa độ trang trại trên bản đồ.'}
          </p>
        </div>
      </div>

      {submitError ? <p role="alert" className="form-error-banner">{translate(submitError)}</p> : null}

      <label className="form-field structured-field-card">
        <span>{lang === 'en' ? 'Proposed Farm Name' : 'Tên trang trại dự kiến'} <span style={{ color: 'var(--color-danger)' }}>*</span></span>
        <input className="ui-input"
          type="text"
          maxLength={160}
          value={values.proposedFarmName}
          onChange={(event) => updateField('proposedFarmName', event.target.value)}
          onBlur={() => handleBlur('proposedFarmName')}
          placeholder={lang === 'en' ? "e.g. Can Tho Green Farm" : "VD: Trang trại Xanh Cần Thơ"}
        />
        {errors.proposedFarmName ? <small className="field-error">{translate(errors.proposedFarmName)}</small> : null}
      </label>

      {/* Địa chỉ chi tiết */}
      <label className="form-field structured-field-card">
        <span>{lang === 'en' ? 'Detailed Address' : 'Địa chỉ chi tiết'} <span style={{ color: 'var(--color-danger)' }}>*</span></span>
        <input className="ui-input"
          type="text"
          value={values.address}
          maxLength={300}
          onChange={(event) => updateField('address', event.target.value)}
          onBlur={() => handleBlur('address')}
          placeholder={lang === 'en' ? "House number, street name, hamlet..." : "Số nhà, tên đường, thôn/ấp..."}
        />
        {errors.address ? <small className="field-error">{translate(errors.address)}</small> : null}
      </label>

      {/* Bộ lọc phân cấp Tỉnh / Thành phố -> Quận / Huyện -> Phường / Xã */}
      <div className="farm-registration-location-fields">
        {/* 1. Tỉnh / Thành phố */}
        <div className="form-field" style={{ position: 'relative' }}>
          <label className="structured-field-card" style={{ display: 'grid', gap: '6px' }}>
            <span>{lang === 'en' ? 'Province / City' : 'Tỉnh / thành phố'}</span>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input className="ui-input"
                type="text"
                readOnly
                value={formatAdminLocationName(values.province ?? '', lang)}
                maxLength={100}
                onFocus={() => {
                  setOpenDropdown('province');
                  setFilterKeyword('');
                }}
                onClick={() => {
                  setOpenDropdown('province');
                  setFilterKeyword('');
                }}
                onKeyDown={(e) => handleFilterKeyDown(e, 'province')}
                onChange={(event) => {
                  const val = event.target.value;
                  setValues((prev) => ({
                    ...prev,
                    province: val,
                    district: '',
                    ward: '',
                  }));
                }}
                onBlur={() => handleBlur('province')}
                placeholder={lang === 'en' ? "-- Select Province / City --" : "-- Chọn Tỉnh / Thành phố --"}
                autoComplete="off"
                style={{ width: '100%', paddingRight: '30px', cursor: 'pointer' }}
              />
              <span
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFilterKeyword('');
                  setOpenDropdown((cur) => (cur === 'province' ? null : 'province'));
                }}
                style={{ position: 'absolute', right: '10px', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '12px' }}
              >
                ▼
              </span>
            </div>
          </label>
          {errors.province && <small className="field-error">{translate(errors.province)}</small>}

          {openDropdown === 'province' && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 45,
                marginTop: '4px',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-primary-text)',
                borderRadius: '10px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                maxHeight: '250px',
                overflowY: 'auto',
              }}
            >
              <div style={{ padding: '7px 12px', background: 'var(--color-success-bg)', borderBottom: '1px solid var(--color-success-bg)', fontSize: '12px', color: 'var(--color-success)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{(lang === 'en' ? filterKeyword ? `🔍 Filtering: "${filterKeyword}"` : "Type to filter provinces/cities" : filterKeyword ? `🔍 Đang lọc: "${filterKeyword}"` : 'Gõ phím bất kỳ để lọc nhanh Tỉnh/TP')}</span>
                {filterKeyword && (
                  <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFilterKeyword('');
                        }}
                        style={{ border: 0, background: 'transparent', color: 'var(--color-danger)', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600 }}
                      >
                    {(lang === 'en' ? "Clear filter" : "Xóa lọc")}
                  </button>
                )}
              </div>
              {filteredProvinces.length === 0 ? (
                <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-muted)' }}>
                  {(lang === 'en' ? "No matching province / city" : "Không tìm thấy Tỉnh / Thành phố phù hợp")}
                </div>
              ) : (
                filteredProvinces.map((prov) => (
                  <div
                    key={prov.code}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectProvince(prov.name, prov.lat, prov.lng);
                    }}
                    style={{
                      padding: '9px 12px',
                      fontSize: '13.5px',
                      cursor: 'pointer',
                      background: values.province === prov.name ? 'var(--color-success-bg)' : 'var(--color-surface)',
                      color: values.province === prov.name ? 'var(--color-primary-text)' : 'var(--color-text)',
                      fontWeight: values.province === prov.name ? 700 : 500,
                      borderBottom: '1px solid var(--color-page)',
                    }}
                  >
                    {formatAdminLocationName(prov.name, lang)}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* 2. Quận / Huyện (chỉ hiển thị các Quận/Huyện thuộc Tỉnh/TP đã chọn) */}
        <div className="form-field" style={{ position: 'relative' }}>
          <label className="structured-field-card" style={{ display: 'grid', gap: '6px' }}>
            <span>{lang === 'en' ? 'District' : 'Quận / huyện'}</span>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input className="ui-input"
                type="text"
                readOnly
                value={formatAdminLocationName(values.district ?? '', lang)}
                maxLength={100}
                onFocus={() => {
                  setOpenDropdown('district');
                  setFilterKeyword('');
                }}
                onClick={() => {
                  setOpenDropdown('district');
                  setFilterKeyword('');
                }}
                onKeyDown={(e) => handleFilterKeyDown(e, 'district')}
                onChange={(event) => {
                  const val = event.target.value;
                  setValues((prev) => ({
                    ...prev,
                    district: val,
                    ward: '',
                  }));
                }}
                onBlur={() => handleBlur('district')}
                placeholder={values.province ? (lang === 'en' ? '-- Select District --' : '-- Chọn Quận / Huyện --') : (lang === 'en' ? 'Select Province / City first' : 'Chọn Tỉnh / Thành phố trước')}
                autoComplete="off"
                style={{ width: '100%', paddingRight: '30px', cursor: values.province ? 'pointer' : 'not-allowed' }}
              />
              <span
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFilterKeyword('');
                  setOpenDropdown((cur) => (cur === 'district' ? null : 'district'));
                }}
                style={{ position: 'absolute', right: '10px', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '12px' }}
              >
                ▼
              </span>
            </div>
          </label>
          {errors.district && <small className="field-error">{translate(errors.district)}</small>}

          {openDropdown === 'district' && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 45,
                marginTop: '4px',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-primary-text)',
                borderRadius: '10px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                maxHeight: '250px',
                overflowY: 'auto',
              }}
            >
              {!values.province ? (
                <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-warning)' }}>
                  {(lang === 'en' ? "⚠️ Select a Province / City first to filter Districts" : "⚠️ Vui lòng chọn Tỉnh / Thành phố trước để lọc Quận / Huyện")}
                </div>
              ) : loadingDistricts ? (
                <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-muted)' }}>
                  {(lang === 'en' ? "⏳ Loading Districts for " : "⏳ Đang tải Quận / Huyện của ")} {values.province}...
                </div>
              ) : (
                <>
                  <div style={{ padding: '7px 12px', background: 'var(--color-success-bg)', borderBottom: '1px solid var(--color-success-bg)', fontSize: '12px', color: 'var(--color-success)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{(lang === 'en' ? filterKeyword ? `🔍 Filtering: "${filterKeyword}"` : `Districts in ${values.province}` : filterKeyword ? `🔍 Đang lọc: "${filterKeyword}"` : `Quận/Huyện thuộc ${values.province}`)}</span>
                    {filterKeyword && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFilterKeyword('');
                        }}
                        style={{ border: 0, background: 'transparent', color: 'var(--color-danger)', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600 }}
                      >
                        {(lang === 'en' ? "Clear filter" : "Xóa lọc")}
                      </button>
                    )}
                  </div>
                  {filteredDistricts.length === 0 ? (
                    <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-muted)' }}>
                      {(lang === 'en' ? "No districts match the keyword" : "Không có Quận / Huyện khớp từ khóa")}
                    </div>
                  ) : (
                    filteredDistricts.map((dist) => (
                      <div
                        key={dist.code}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectDistrict(dist.name);
                        }}
                        style={{
                          padding: '9px 12px',
                          fontSize: '13.5px',
                          cursor: 'pointer',
                          background: values.district === dist.name ? 'var(--color-success-bg)' : 'var(--color-surface)',
                          color: values.district === dist.name ? 'var(--color-primary-text)' : 'var(--color-text)',
                          fontWeight: values.district === dist.name ? 700 : 500,
                          borderBottom: '1px solid var(--color-page)',
                        }}
                      >
                        {formatAdminLocationName(dist.name, lang)}
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* 3. Phường / Xã (chỉ hiển thị các Phường/Xã thuộc Quận/Huyện đã chọn) */}
        <div className="form-field" style={{ position: 'relative' }}>
          <label className="structured-field-card" style={{ display: 'grid', gap: '6px' }}>
            <span>{lang === 'en' ? 'Ward / Commune' : 'Phường / xã'}</span>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input className="ui-input"
                type="text"
                readOnly
                value={formatAdminLocationName(values.ward ?? '', lang)}
                maxLength={100}
                onFocus={() => {
                  setOpenDropdown('ward');
                  setFilterKeyword('');
                }}
                onClick={() => {
                  setOpenDropdown('ward');
                  setFilterKeyword('');
                }}
                onKeyDown={(e) => handleFilterKeyDown(e, 'ward')}
                onChange={(event) => {
                  updateField('ward', event.target.value);
                }}
                onBlur={() => handleBlur('ward')}
                placeholder={values.district ? (lang === 'en' ? '-- Select Ward / Commune --' : '-- Chọn Phường / Xã --') : (lang === 'en' ? 'Select District first' : 'Chọn Quận / Huyện trước')}
                autoComplete="off"
                style={{ width: '100%', paddingRight: '30px', cursor: values.district ? 'pointer' : 'not-allowed' }}
              />
              <span
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFilterKeyword('');
                  setOpenDropdown((cur) => (cur === 'ward' ? null : 'ward'));
                }}
                style={{ position: 'absolute', right: '10px', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '12px' }}
              >
                ▼
              </span>
            </div>
          </label>
          {errors.ward && <small className="field-error">{translate(errors.ward)}</small>}

          {openDropdown === 'ward' && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 45,
                marginTop: '4px',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-primary-text)',
                borderRadius: '10px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                maxHeight: '250px',
                overflowY: 'auto',
              }}
            >
              {!values.district ? (
                <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-warning)' }}>
                  {(lang === 'en' ? "⚠️ Select a District first to filter Wards / Communes" : "⚠️ Vui lòng chọn Quận / Huyện trước để lọc Phường / Xã")}
                </div>
              ) : loadingWards ? (
                <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-muted)' }}>
                  {(lang === 'en' ? "⏳ Loading Wards / Communes for " : "⏳ Đang tải Phường / Xã của ")} {values.district}...
                </div>
              ) : (
                <>
                  <div style={{ padding: '7px 12px', background: 'var(--color-success-bg)', borderBottom: '1px solid var(--color-success-bg)', fontSize: '12px', color: 'var(--color-success)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{(lang === 'en' ? filterKeyword ? `🔍 Filtering: "${filterKeyword}"` : `Wards/Communes in ${values.district}` : filterKeyword ? `🔍 Đang lọc: "${filterKeyword}"` : `Phường/Xã thuộc ${values.district}`)}</span>
                    {filterKeyword && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFilterKeyword('');
                        }}
                        style={{ border: 0, background: 'transparent', color: 'var(--color-danger)', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600 }}
                      >
                        {(lang === 'en' ? "Clear filter" : "Xóa lọc")}
                      </button>
                    )}
                  </div>
                  {filteredWards.length === 0 ? (
                    <div style={{ padding: '10px 12px', fontSize: '13px', color: 'var(--color-muted)' }}>
                      {(lang === 'en' ? "No wards / communes match the keyword" : "Không có Phường / Xã khớp từ khóa")}
                    </div>
                  ) : (
                    filteredWards.map((w) => (
                      <div
                        key={w.code}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectWard(w.name);
                        }}
                        style={{
                          padding: '9px 12px',
                          fontSize: '13.5px',
                          cursor: 'pointer',
                          background: values.ward === w.name ? 'var(--color-success-bg)' : 'var(--color-surface)',
                          color: values.ward === w.name ? 'var(--color-primary-text)' : 'var(--color-text)',
                          fontWeight: values.ward === w.name ? 700 : 500,
                          borderBottom: '1px solid var(--color-page)',
                        }}
                      >
                        {formatAdminLocationName(w.name, lang)}
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bản đồ ghim tọa độ và vẽ ranh giới trang trại */}
      <div className="form-field">
        <span>{lang === 'en' ? 'Location Map & Farm Boundary Layout' : 'Bản đồ vị trí & Vẽ sơ đồ ranh giới trang trại'}</span>
        <FarmGoongMap
          farmName={values.proposedFarmName || 'Trang trại đăng ký mới'}
          address={values.address}
          province={values.province}
          district={values.district}
          ward={values.ward}
          latitude={values.latitude}
          longitude={values.longitude}
          boundary={boundaryPoints}
          editable={true}
          height={380}
          onLocationChange={handleMapLocationChange}
          onBoundaryChange={handleMapBoundaryChange}
        />
        {boundaryError ? <small className="field-error" style={{ display: 'block', marginTop: '6px' }}>{boundaryError}</small> : null}
      </div>

      <label className="form-field structured-field-card">
        <span>{lang === 'en' ? 'Farm Description' : 'Mô tả trang trại'}</span>
        <textarea className="ui-textarea"
          rows={4}
          maxLength={1000}
          value={values.description}
          onChange={(event) => updateField('description', event.target.value)}
          onBlur={() => handleBlur('description')}
          placeholder={lang === 'en' ? "Scale, target crops, soil and land condition..." : "Quy mô, loại cây trồng dự kiến, hiện trạng đất đai..."}
        />
        {errors.description ? <small className="field-error">{translate(errors.description)}</small> : null}
      </label>

      <div className="form-field">
        <FileUpload
          value={values.documentUrl}
          onChange={(url) => updateField('documentUrl', url)}
          error={localUploadError || (touched.documentUrl && errors.documentUrl ? translate(errors.documentUrl, lang === 'en' ? ({ 'Dữ liệu tài liệu minh chứng không hợp lệ.': 'Invalid supporting document data.', 'Đường dẫn tài liệu không vượt quá 2000 ký tự.': 'The document URL must not exceed 2,000 characters.' } as Record<string, string>)[errors.documentUrl] : undefined) : undefined)}
          label={lang === 'en' ? 'Supporting Farm Documents & Images *' : 'Tài liệu & Hình ảnh minh chứng trang trại *'}
          hint={lang === 'en' ? 'Select farm photos or PDF certificates. Files will only be uploaded after you click Submit Registration.' : 'Chọn ảnh chụp thực tế nông trại hoặc file PDF chứng nhận VietGAP. Tệp sẽ chỉ được tải lên sau khi bạn bấm Gửi đăng ký.'}
          folder="mycropdiary/evidence"
          disabled={submitting || uploadingFiles}
          deferred={true}
          pendingFiles={pendingFiles}
          onPendingFilesChange={setPendingFiles}
        />
      </div>

      <div className="farm-registration-actions" style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 12, width: '100%' }}>
        {onCancel && <Button className="ui-cancel-button" type="button" variant="secondary" disabled={submitting || uploadingFiles} onClick={onCancel}>{translate("Cancel")}</Button>}
        <Button type="submit" variant="primary" loading={submitting || uploadingFiles}>
          {uploadingFiles
            ? (lang === 'en' ? 'Uploading documents...' : 'Đang tải tài liệu lên...')
            : submitting
              ? (submittingLabel ?? (lang === 'en' ? 'Submitting registration...' : 'Đang gửi đăng ký...'))
              : (submitLabel ?? (lang === 'en' ? 'Submit Registration' : 'Gửi đăng ký'))}
        </Button>
      </div>
    </form>
  );
}
