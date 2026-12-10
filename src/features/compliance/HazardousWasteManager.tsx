import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { formatDate, formatNumber } from '../../shared/format/formatters';
import { Button } from '../../shared/components/Button';
import { Modal } from '../../shared/components/Modal';
import { Icon } from '../../shared/components/Icon';
import { PageHeading } from '../../shared/components/PageHeading';
import { Plus, Pencil } from 'lucide-react';
import {
  type HazardousWasteResp,
  fetchHazardousWastesApi,
  createHazardousWasteApi,
  updateHazardousWasteApi,
  deleteHazardousWasteApi,
} from './vietgapRecordsService';
import { getFarmStaffList, getFarmWorkersApi } from '../staff/staffService';

export type HazardousWasteLog = HazardousWasteResp;

export function HazardousWasteManager({ farmId, farmName }: { farmId: number; farmName: string }) {
  const { lang } = useLanguage();
  const [logs, setLogs] = useState<HazardousWasteResp[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<HazardousWasteResp | null>(null);
  const [filterType, setFilterType] = useState('ALL');

  // Form State
  const [collectionDate, setCollectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [wasteType, setWasteType] = useState<'pesticide_bottle' | 'fertilizer_pack' | 'medical' | 'other'>('pesticide_bottle');
  const [quantity, setQuantity] = useState<number | ''>(5);
  const [unit, setUnit] = useState('vỏ chai');
  const [disposalMethod, setDisposalMethod] = useState<'store_holding' | 'transfer_contractor' | 'incinerate_farm'>('store_holding');
  const [contractorName, setContractorName] = useState('');
  const [handoverReceiptNo, setHandoverReceiptNo] = useState('');
  const [collectorName, setCollectorName] = useState('');
  const [collectorCustomMode, setCollectorCustomMode] = useState(false);
  const [personnelOptions, setPersonnelOptions] = useState<{ name: string; label: string }[]>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getFarmStaffList(farmId).catch(() => []),
      getFarmWorkersApi(farmId).catch(() => []),
    ]).then(([staffList, workerList]) => {
      if (cancelled) return;
      const seen = new Set<string>();
      const merged: { name: string; label: string }[] = [];
      for (const s of staffList) {
        const name = (s.fullName || '').trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          merged.push({ name, label: `${name} (${s.farmRole?.toUpperCase() === 'OWNER' ? 'Owner' : 'Staff'})` });
        }
      }
      for (const w of workerList) {
        const name = (w.fullName || '').trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          merged.push({ name, label: `${name} (${w.workerCode})` });
        }
      }
      setPersonnelOptions(merged);
    });
    return () => { cancelled = true; };
  }, [farmId]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchHazardousWastesApi(farmId);
      setLogs(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải nhật ký rác thải.');
    } finally {
      setLoading(false);
    }
  }, [farmId]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const openCreateModal = () => {
    setEditingLog(null);
    setCollectionDate(new Date().toISOString().slice(0, 10));
    setWasteType('pesticide_bottle');
    setQuantity(5);
    setUnit('vỏ chai');
    setDisposalMethod('store_holding');
    setContractorName('');
    setHandoverReceiptNo('');
    setCollectorName('');
    setNotes('');
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (log: HazardousWasteResp) => {
    setEditingLog(log);
    setCollectionDate(log.collectionDate);
    setWasteType((log.wasteType as typeof wasteType) || 'other');
    setQuantity(log.quantity);
    setUnit(log.unit);
    setDisposalMethod((log.disposalMethod as typeof disposalMethod) || 'store_holding');
    setContractorName(log.contractorName || '');
    setHandoverReceiptNo(log.handoverReceiptNo || '');
    setCollectorName(log.collectorName);
    setNotes(log.notes || '');
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quantity || Number(quantity) <= 0 || !collectorName.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        wasteType,
        quantity: Number(quantity),
        unit: unit.trim(),
        collectionDate,
        disposalMethod,
        contractorName: disposalMethod === 'transfer_contractor' ? contractorName.trim() : undefined,
        handoverReceiptNo: disposalMethod === 'transfer_contractor' ? handoverReceiptNo.trim() : undefined,
        collectorName: collectorName.trim(),
        notes: notes.trim() || undefined,
      };
      if (editingLog) {
        const updated = await updateHazardousWasteApi(editingLog.wasteLogId, payload);
        setLogs((prev) => prev.map((l) => (l.wasteLogId === updated.wasteLogId ? updated : l)));
      } else {
        const created = await createHazardousWasteApi(farmId, payload);
        setLogs((prev) => [created, ...prev]);
      }
      setIsModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu bản ghi rác thải.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (wasteLogId: number) => {
    if (!window.confirm(lang === 'en' ? 'Delete this hazardous waste log?' : 'Xóa bản ghi nhật ký thu gom rác này?')) return;
    setErrorMsg(null);
    try {
      await deleteHazardousWasteApi(wasteLogId);
      setLogs((prev) => prev.filter((l) => l.wasteLogId !== wasteLogId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa bản ghi rác thải.');
    }
  };

  const filteredLogs = logs.filter((l) => (filterType === 'ALL' ? true : l.wasteType === filterType));

  const getWasteTypeLabel = (type: string) => {
    switch (type) {
      case 'pesticide_bottle': return lang === 'en' ? 'Pesticide Bottles' : 'Vỏ chai/lọ thuốc BVTV';
      case 'fertilizer_pack': return lang === 'en' ? 'Fertilizer Packaging' : 'Bao bì phân bón hóa học';
      case 'medical': return lang === 'en' ? 'Medical / Lab Waste' : 'Rác y tế / Kiểm nghiệm';
      default: return lang === 'en' ? 'Other hazardous waste' : 'Rác thải nguy hại khác';
    }
  };

  const getDisposalBadge = (method: string) => {
    if (method === 'transfer_contractor') {
      return (
        <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
          ✓ {lang === 'en' ? 'Transferred to contractor' : 'Đã bàn giao đơn vị xử lý'}
        </span>
      );
    }
    if (method === 'incinerate_farm') {
      return (
        <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
          {lang === 'en' ? 'On-farm processing' : 'Xử lý tại trang trại'}
        </span>
      );
    }
    return (
      <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}>
        ⚠️ {lang === 'en' ? 'Stored in holding tank' : 'Lưu trữ bể chứa có nắp khóa'}
      </span>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <PageHeading
        title={lang === 'en' ? 'Hazardous Waste & Packaging (VietGAP 4.8)' : 'Vỏ thuốc & Rác thải nguy hại (VietGAP 4.8)'}
        description={
          lang === 'en'
            ? `Record collection, triple rinsing, and safe disposal/handover of chemical waste containers for ${farmName}`
            : `Ghi chép thu gom, súc rửa 3 lần và lưu trữ/bàn giao xử lý chất thải nguy hại cho ${farmName}`
        }
      >
        <Button variant="primary" onClick={openCreateModal}>
          <Plus size={16} />
          {lang === 'en' ? 'Record Waste Collection' : 'Ghi chép đợt thu gom rác'}
        </Button>
      </PageHeading>

      {errorMsg && (
        <div style={{ padding: '12px 16px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '13px', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {/* Unified Card: Filter Bar + Table */}
      <div className="zone-clean-card">
        <div className="zone-clean-filter-bar">
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{lang === 'en' ? 'Filter by type:' : 'Lọc loại rác:'}</span>
            <select
              className="ui-select"
              style={{ width: 'auto', padding: '6px 12px' }}
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="ALL">{lang === 'en' ? 'All waste types' : 'Tất cả loại rác thải'}</option>
              <option value="pesticide_bottle">{lang === 'en' ? 'Pesticide Bottles' : 'Vỏ chai/lọ thuốc BVTV'}</option>
              <option value="fertilizer_pack">{lang === 'en' ? 'Fertilizer Packaging' : 'Bao bì phân bón'}</option>
              <option value="medical">{lang === 'en' ? 'Medical Waste' : 'Rác y tế / Kiểm nghiệm'}</option>
              <option value="other">{lang === 'en' ? 'Other' : 'Rác thải nguy hại khác'}</option>
            </select>
          </div>
        </div>
        <div className="ui-table-scroll" tabIndex={0}>
          <table className="ui-data-table">
            <thead>
              <tr>
                <th>{lang === 'en' ? 'Date' : 'Ngày thu gom'}</th>
                <th>{lang === 'en' ? 'Waste Category' : 'Phân loại rác'}</th>
                <th>{lang === 'en' ? 'Quantity' : 'Số lượng'}</th>
                <th>{lang === 'en' ? 'Disposal Status' : 'Hình thức lưu trữ / Xử lý'}</th>
                <th>{lang === 'en' ? 'Disposal Unit / Receipt #' : 'Đơn vị nhận / Số biên bản'}</th>
                <th>{lang === 'en' ? 'Collector' : 'Người thực hiện'}</th>
                <th>{lang === 'en' ? 'Notes' : 'Ghi chú'}</th>
                <th style={{ textAlign: 'center' }}>{lang === 'en' ? 'Action' : 'Thao tác'}</th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: 'var(--color-muted)' }}>
                    {lang === 'en' ? 'Loading hazardous waste records...' : 'Đang tải nhật ký rác thải...'}
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: 'var(--color-muted)' }}>
                    {lang === 'en' ? 'No hazardous waste records logged yet.' : 'Chưa có bản ghi thu gom rác thải nguy hại nào.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.wasteLogId}>
                    <td><strong>{formatDate(log.collectionDate, lang)}</strong></td>
                    <td><span style={{ fontWeight: 600 }}>{getWasteTypeLabel(log.wasteType)}</span></td>
                    <td><strong style={{ color: '#b91c1c' }}>{formatNumber(log.quantity, lang)} {log.unit}</strong></td>
                    <td>{getDisposalBadge(log.disposalMethod)}</td>
                    <td>
                      {log.contractorName ? (
                        <div>
                          <strong>{log.contractorName}</strong>
                          {log.handoverReceiptNo && <div style={{ fontSize: '11px', color: '#047857' }}>Số BB: {log.handoverReceiptNo}</div>}
                        </div>
                      ) : (
                        <span style={{ color: '#888' }}>Lưu tại bể chứa</span>
                      )}
                    </td>
                    <td>{log.collectorName}</td>
                    <td style={{ maxWidth: '220px' }}>{log.notes || '-'}</td>
                    <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div className="table-action-btns" style={{ justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="table-icon-btn edit"
                          onClick={() => openEditModal(log)}
                          title={lang === 'en' ? 'Edit' : 'Cập nhật'}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="table-icon-btn danger"
                          onClick={() => void handleDelete(log.wasteLogId)}
                          title={lang === 'en' ? 'Delete' : 'Xóa'}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        structured
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLog
          ? (lang === 'en' ? 'Update Hazardous Waste Record' : 'Cập nhật nhật ký rác thải nguy hại')
          : (lang === 'en' ? 'Log Hazardous Waste & Container Disposal' : 'Ghi chép thu gom vỏ bao bì & Rác thải nguy hại')}
      >
        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label className="structured-field-card">
            <span>{lang === 'en' ? 'Date of collection *' : 'Ngày thu gom *'}</span>
            <input
              className="ui-input"
              type="date"
              required
              value={collectionDate}
              onChange={(e) => setCollectionDate(e.target.value)}
            />
          </label>

          <label className="structured-field-card">
            <span>{lang === 'en' ? 'Waste category *' : 'Loại rác thải *'}</span>
            <select
              className="ui-select"
              value={wasteType}
              onChange={(e) => setWasteType(e.target.value as typeof wasteType)}
            >
              <option value="pesticide_bottle">{lang === 'en' ? 'Pesticide bottles / containers' : 'Vỏ chai/lọ thuốc BVTV'}</option>
              <option value="fertilizer_pack">{lang === 'en' ? 'Chemical fertilizer packaging' : 'Bao bì phân bón hóa học'}</option>
              <option value="medical">{lang === 'en' ? 'Medical / lab testing waste' : 'Rác thải y tế / kiểm nghiệm'}</option>
              <option value="other">{lang === 'en' ? 'Other hazardous waste' : 'Rác thải nguy hại khác'}</option>
            </select>
          </label>

          <label className="structured-field-card">
            <span>{lang === 'en' ? 'Quantity *' : 'Số lượng *'}</span>
            <input
              className="ui-input"
              type="number"
              min="0.01"
              step="any"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value ? Number(e.target.value) : '')}
            />
          </label>

          <label className="structured-field-card">
            <span>{lang === 'en' ? 'Unit *' : 'Đơn vị *'}</span>
            <input
              className="ui-input"
              type="text"
              required
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>

          <label className="structured-field-card">
            <span>{lang === 'en' ? 'Storage or disposal method *' : 'Hình thức lưu trữ / Xử lý *'}</span>
            <select
              className="ui-select"
              value={disposalMethod}
              onChange={(e) => setDisposalMethod(e.target.value as typeof disposalMethod)}
            >
              <option value="store_holding">{lang === 'en' ? 'Stored in locked concrete holding tank (VietGAP)' : 'Lưu trữ bể chứa bê tông kín có khóa nắp (Quy chuẩn VietGAP)'}</option>
              <option value="transfer_contractor">{lang === 'en' ? 'Handed over to licensed hazardous waste contractor' : 'Đã bàn giao đơn vị dịch vụ xử lý chất thải độc hại'}</option>
              <option value="incinerate_farm">{lang === 'en' ? 'Processed on-farm per regulations' : 'Xử lý tại trang trại theo quy định'}</option>
            </select>
          </label>

          {disposalMethod === 'transfer_contractor' && (
            <>
              <label className="structured-field-card">
                <span>{lang === 'en' ? 'Disposal contractor *' : 'Đơn vị tiếp nhận xử lý *'}</span>
                <input
                  className="ui-input"
                  type="text"
                  required
                  placeholder={lang === 'en' ? 'e.g. Can Tho Urban Environment Co.' : 'VD: Cty Môi trường Đô thị...'}
                  value={contractorName}
                  onChange={(e) => setContractorName(e.target.value)}
                />
              </label>

              <label className="structured-field-card">
                <span>{lang === 'en' ? 'Handover Receipt No. *' : 'Số biên bản bàn giao *'}</span>
                <input
                  className="ui-input"
                  type="text"
                  required
                  placeholder={lang === 'en' ? 'e.g. BB-BG-2026/01' : 'VD: BB-BG-2026/01'}
                  value={handoverReceiptNo}
                  onChange={(e) => setHandoverReceiptNo(e.target.value)}
                />
              </label>
            </>
          )}

          <div className="structured-field-card">
            <label htmlFor="waste-collector-select" className="structured-field-label">
              {lang === 'en' ? 'Collector / Technical staff *' : 'Người thực hiện / Ghi chép *'}
            </label>
            <select
              id="waste-collector-select"
              className="ui-select"
              value={
                collectorCustomMode
                  ? '__CUSTOM__'
                  : (personnelOptions.find((p) => p.name.toLowerCase() === collectorName.trim().toLowerCase())?.name ?? (collectorName ? '__CUSTOM__' : ''))
              }
              onChange={(e) => {
                if (e.target.value === '__CUSTOM__') {
                  setCollectorCustomMode(true);
                  setCollectorName('');
                } else {
                  setCollectorCustomMode(false);
                  setCollectorName(e.target.value);
                }
              }}
            >
              <option value="">{lang === 'en' ? '-- Select staff / worker --' : '-- Chọn nhân viên / công nhân --'}</option>
              {personnelOptions.map((p) => (
                <option key={p.name} value={p.name}>{p.label}</option>
              ))}
              <option value="__CUSTOM__">{lang === 'en' ? '+ Enter another name...' : '+ Nhập tên khác...'}</option>
            </select>
            {(collectorCustomMode || personnelOptions.length === 0 || (collectorName && !personnelOptions.some((p) => p.name.toLowerCase() === collectorName.trim().toLowerCase()))) && (
              <input
                className="ui-input"
                type="text"
                required
                style={{ marginTop: '8px' }}
                placeholder={lang === 'en' ? 'e.g. Nguyen Van Minh' : 'VD: Nguyễn Văn Minh'}
                value={collectorName}
                onChange={(e) => setCollectorName(e.target.value)}
              />
            )}
          </div>

          <label className="structured-field-card">
            <span>{lang === 'en' ? 'Notes / Source location' : 'Ghi chú / Khu vực phát sinh & Quy trình súc rửa'}</span>
            <textarea
              className="ui-input"
              rows={3}
              placeholder={lang === 'en' ? 'e.g. Block A1 - Triple-rinsed per VietGAP and stored in holding tank...' : 'VD: Lô A1 - Đã súc rửa 3 lần theo quy định VietGAP và lưu vào bể chứa...'}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <div className="confirm-dialog-actions" style={{ marginTop: '8px' }}>
            <Button className="ui-cancel-button" variant="secondary" type="button" onClick={() => setIsModalOpen(false)} disabled={saving}>
              {lang === 'en' ? 'Cancel' : 'Hủy'}
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              {lang === 'en' ? 'Save record' : 'Lưu bản ghi'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
