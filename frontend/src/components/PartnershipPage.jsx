import React, { useState, useEffect } from 'react';
import { MapPin, Phone, Calendar, Plus, X, Upload, Percent, Users, Search, Check } from 'lucide-react';

const styles = `
  @font-face {
    font-family: 'GmarketSansMedium';
    src: url('https://fastly.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansMedium.woff') format('woff');
    font-weight: normal;
    font-style: normal;
    font-display: swap;
  }

  @keyframes ppSkeletonPulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.45; }
  }

  .partnership-page {
    --pp-brand: #0A84FE;
    --pp-brand-strong: #006FE0;
    --pp-ink: #0F172A;
    --pp-soft-ink: #334155;
    --pp-muted: #64748B;
    --pp-faint: #94A3B8;
    --pp-tint: #F4F7FA;
    --pp-border: rgba(15, 23, 42, 0.09);
    --pp-border-subtle: rgba(15, 23, 42, 0.06);
    font-family: 'GmarketSansMedium', system-ui, -apple-system, sans-serif;
    background: #F6F8FB;
    min-height: 100vh;
    padding: 20px 16px 72px;
    color: var(--pp-ink);
  }
  .partnership-page * { font-family: inherit; box-sizing: border-box; }

  .pp-shell {
    max-width: 960px;
    margin: 0 auto;
  }

  .pp-skeleton {
    background: #E8EEF5;
    border-radius: 8px;
    animation: ppSkeletonPulse 1.4s ease-in-out infinite;
  }

  /* ----- Top Bar (Unified One-App Header) ----- */
  .pp-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }
  .pp-logo {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
  }
  .pp-logo img {
    height: 24px;
    width: auto;
    display: block;
  }
  .pp-btn-outline {
    height: 34px;
    padding: 0 12px;
    background: #FFFFFF;
    color: var(--pp-soft-ink);
    border: 1px solid rgba(15, 23, 42, 0.14);
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 600;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .pp-btn-outline:hover {
    background: var(--pp-tint);
    border-color: rgba(15, 23, 42, 0.26);
    color: var(--pp-ink);
  }

  /* ----- Page Header Card ----- */
  .page-header {
    margin-bottom: 18px;
    padding: 22px 24px;
    border-radius: 16px;
    background: #FFFFFF;
    border: 1px solid var(--pp-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 14px;
  }
  .page-header-left {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }
  .page-header h1 {
    margin: 0;
    color: var(--pp-ink);
    font-weight: 700;
    font-size: 1.5rem;
    letter-spacing: -0.025em;
  }
  .page-subtitle {
    margin: 0;
    color: var(--pp-muted);
    font-size: 0.85rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .btn-add-partner {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 38px;
    padding: 0 15px;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    background: var(--pp-brand);
    color: #FFFFFF;
    font-weight: 600;
    font-size: 0.84rem;
    transition: background-color 140ms ease;
  }
  .btn-add-partner:hover { background: var(--pp-brand-strong); }

  /* ----- Filter Toolbar (Directly Above Grid) ----- */
  .filter-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }
  .category-filters {
    display: inline-flex;
    gap: 3px;
    padding: 3px;
    background: #ECF1F6;
    border-radius: 10px;
    flex-wrap: wrap;
  }
  .filter-btn {
    height: 32px;
    padding: 0 13px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--pp-muted);
    font-weight: 600;
    font-size: 0.82rem;
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease;
  }
  .filter-btn:hover { color: var(--pp-ink); }
  .filter-btn.active {
    background: #FFFFFF;
    color: var(--pp-ink);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
  }
  .search-box {
    position: relative;
    width: 268px;
    max-width: 100%;
  }
  .search-box input {
    width: 100%;
    height: 38px;
    padding: 0 34px 0 36px;
    border: 1px solid rgba(15, 23, 42, 0.13);
    border-radius: 10px;
    background: #FFFFFF;
    font-size: 0.84rem;
    color: var(--pp-ink);
    outline: none;
    transition: border-color 140ms ease;
  }
  .search-box input::placeholder { color: var(--pp-faint); }
  .search-box input:focus { border-color: var(--pp-brand); }
  .search-icon {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--pp-faint);
    pointer-events: none;
  }
  .search-clear {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--pp-faint);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .search-clear:hover { background: var(--pp-tint); color: var(--pp-ink); }

  /* ----- Partner Grid ----- */
  .partners-grid {
    display: grid;
    gap: 16px;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .partnership-card {
    position: relative;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: #FFFFFF;
    border: 1px solid var(--pp-border);
    border-radius: 14px;
    transition: border-color 140ms ease, background-color 140ms ease;
  }
  .partnership-card:hover {
    border-color: rgba(10, 132, 254, 0.32);
    background: #FCFDFF;
  }

  /* 4:3 포스터·매장 사진 공통 프레임 */
  .card-image {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: #F1F5F9;
    border-bottom: 1px solid var(--pp-border-subtle);
  }
  .card-image img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    display: block;
  }
  .card-image.is-contain {
    padding: 8px;
  }
  .card-image.is-contain img {
    object-fit: contain;
    border-radius: 6px;
  }
  .card-image-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--pp-faint);
    font-size: 0.76rem;
  }

  .card-content {
    padding: 15px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1;
  }
  .card-top-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .card-badges {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .category-badge {
    font-size: 0.72rem;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--pp-tint);
    color: #475569;
  }
  .discount-badge {
    font-size: 0.72rem;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 6px;
    background: #EEF6FF;
    color: #0062CC;
    font-variant-numeric: tabular-nums;
  }
  .btn-delete {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--pp-faint);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 140ms ease, color 140ms ease;
  }
  .btn-delete:hover { background: #FEF2F2; color: #DC2626; }

  .partner-name {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--pp-ink);
    line-height: 1.38;
    letter-spacing: -0.015em;
    word-break: keep-all;
  }

  .info-grid {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .info-item {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    color: var(--pp-soft-ink);
    font-size: 0.8rem;
    line-height: 1.4;
  }
  .info-item .icon {
    width: 14px;
    height: 14px;
    color: var(--pp-faint);
    flex-shrink: 0;
    margin-top: 2px;
  }
  .info-text {
    flex: 1;
    min-width: 0;
    font-variant-numeric: tabular-nums;
  }

  .partner-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .tag {
    padding: 2px 7px;
    border-radius: 5px;
    background: var(--pp-tint);
    color: var(--pp-muted);
    font-size: 0.7rem;
    font-weight: 600;
  }

  .benefits-section {
    background: var(--pp-tint);
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 0.8rem;
    color: var(--pp-soft-ink);
    line-height: 1.5;
  }
  .benefits-section h4 {
    margin: 0 0 4px;
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--pp-ink);
  }
  .benefits-section ul { margin: 0; padding-left: 15px; }
  .benefits-section li { font-size: 0.78rem; color: var(--pp-soft-ink); line-height: 1.45; }

  .card-actions {
    display: flex;
    gap: 6px;
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--pp-border-subtle);
  }
  .btn-action {
    flex: 1;
    height: 34px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 0 10px;
    border-radius: 8px;
    background: #FFFFFF;
    color: var(--pp-soft-ink);
    border: 1px solid rgba(15, 23, 42, 0.13);
    font-weight: 600;
    font-size: 0.78rem;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .btn-action:hover {
    background: var(--pp-tint);
    border-color: rgba(15, 23, 42, 0.24);
    color: var(--pp-ink);
  }
  .btn-action.is-copied {
    background: #ECFDF5;
    border-color: rgba(5, 150, 105, 0.28);
    color: #059669;
  }
  .btn-icon { width: 14px; height: 14px; flex-shrink: 0; }

  .no-results {
    grid-column: 1 / -1;
    text-align: center;
    padding: 52px 20px;
    color: var(--pp-muted);
    background: #FFFFFF;
    border: 1px solid var(--pp-border);
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }
  .no-results p { margin: 0; font-size: 0.88rem; }

  /* ----- Modal (Flat, Restrained) ----- */
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.44);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 16px;
    overscroll-behavior: contain;
  }
  .modal-content {
    background: #FFFFFF;
    border-radius: 16px;
    width: 100%;
    max-width: 540px;
    max-height: 88dvh;
    overflow-y: auto;
    border: 1px solid var(--pp-border);
    box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16);
  }
  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid var(--pp-border-subtle);
  }
  .modal-header h2 { font-size: 1.05rem; font-weight: 700; color: var(--pp-ink); margin: 0; }
  .btn-close {
    width: 30px;
    height: 30px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--pp-muted);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .btn-close:hover { background: var(--pp-tint); color: var(--pp-ink); }
  .modal-body { padding: 18px 20px; }
  .form-row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .form-group { margin-bottom: 14px; }
  .form-group label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-weight: 600;
    color: var(--pp-soft-ink);
    font-size: 0.82rem;
    margin-bottom: 6px;
  }
  .form-group input, .form-group select, .form-group textarea {
    width: 100%;
    padding: 9px 12px;
    border: 1px solid rgba(15, 23, 42, 0.14);
    border-radius: 8px;
    background: #FFFFFF;
    font-size: 0.88rem;
    color: var(--pp-ink);
    transition: border-color 140ms ease;
  }
  .form-group input:focus, .form-group select:focus, .form-group textarea:focus {
    border-color: var(--pp-brand);
    outline: none;
  }
  .image-upload-area {
    border: 1.5px dashed rgba(15, 23, 42, 0.18);
    border-radius: 10px;
    padding: 20px;
    text-align: center;
    cursor: pointer;
    background: var(--pp-tint);
    transition: border-color 140ms ease;
  }
  .image-upload-area:hover, .image-upload-area.has-image { border-color: var(--pp-brand); }
  .image-upload-area.has-image { padding: 0; border-style: solid; overflow: hidden; }
  .preview-image { width: 100%; aspect-ratio: 4 / 3; max-height: 220px; object-fit: cover; display: block; }
  .upload-placeholder { display: flex; flex-direction: column; align-items: center; gap: 8px; color: var(--pp-muted); font-size: 0.82rem; }
  .upload-icon { width: 28px; height: 28px; color: var(--pp-muted); }
  .facilities-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .facility-checkbox {
    display: flex;
    align-items: center;
    gap: 8px;
    border: 1px solid var(--pp-border-subtle);
    border-radius: 8px;
    padding: 7px 10px;
    cursor: pointer;
    font-size: 0.8rem;
    background: var(--pp-tint);
  }
  .facility-checkbox:hover { border-color: rgba(15, 23, 42, 0.2); }
  .facility-checkbox input { width: auto; accent-color: var(--pp-brand); margin: 0; }
  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 14px 20px;
    border-top: 1px solid var(--pp-border-subtle);
  }
  .btn-cancel, .btn-submit {
    height: 38px;
    padding: 0 18px;
    border-radius: 8px;
    font-size: 0.84rem;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-cancel {
    background: #FFFFFF;
    color: var(--pp-soft-ink);
    border: 1px solid rgba(15, 23, 42, 0.14);
  }
  .btn-cancel:hover { background: var(--pp-tint); color: var(--pp-ink); }
  .btn-submit {
    background: var(--pp-brand);
    color: #FFFFFF;
    border: none;
  }
  .btn-submit:hover { background: var(--pp-brand-strong); }

  @media (max-width: 900px) {
    .partners-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .search-box { width: 100%; }
  }
  @media (max-width: 600px) {
    .partnership-page { padding: 14px 12px 64px; }
    .page-header { padding: 18px; }
    .partners-grid { grid-template-columns: 1fr; }
    .category-filters { width: 100%; }
    .filter-btn { flex: 1; padding: 0 8px; font-size: 0.78rem; }
    .form-row-2, .facilities-grid { grid-template-columns: 1fr; }
  }
`;

const formatDateYMD = (dateVal) => {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};

const normalizeUrl = (src) => {
  if (!src || typeof src !== 'string') return null;
  const t = src.trim();
  if (!t) return null;
  if (/^(https?:\/\/|data:|\/)/i.test(t)) return t;
  return `/${t}`;
};

const AddPartnerModal = ({ isOpen, onClose, onAdd }) => {
  const [formData, setFormData] = useState({
    placeName: '',
    category: '식당/카페',
    addressName: '',
    phoneNumber: '',
    capacity: '~10',
    memo: '',
    facilities: [],
    discountRate: '',
    partnershipDate: new Date().toISOString().split('T')[0],
    placeId: '',
    longitude: 127.0,
    latitude: 37.5
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const categories = ['식당/카페', '이벤트/체험', '술집/모임'];
  const capacityOptions = ['~10', '~30', '~50', '~100'];
  const facilitiesOptions = [
    'TV/프로젝터', '인터넷/WIFI', '복사/인쇄기', '화이트보드', '음향/마이크',
    '취사시설', '음식물반입가능', '주차', 'PC/노트북', '의자/테이블',
    '콘센트', '24시 운영', '연중무휴', '간단한 다과/음료', '내부화장실',
    '마트/편의점', '남/여화장실 구분'
  ];

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.placeName || !formData.addressName || !formData.phoneNumber) {
      alert('필수 항목을 모두 입력해 주세요.');
      return;
    }

    try {
      const submitData = new FormData();
      submitData.append('placeId', formData.placeId || `custom_${Date.now()}`);
      submitData.append('placeName', formData.placeName);
      submitData.append('addressName', formData.addressName);
      submitData.append('roadAddressName', formData.addressName);
      submitData.append('phoneNumber', formData.phoneNumber);
      submitData.append('category', formData.category);
      submitData.append('longitude', formData.longitude);
      submitData.append('latitude', formData.latitude);
      submitData.append('capacity', formData.capacity);
      submitData.append('facilities', JSON.stringify(formData.facilities));
      submitData.append('memo', formData.memo);
      submitData.append('discountRate', formData.discountRate);
      submitData.append('partnershipDate', formData.partnershipDate);
      if (imageFile) submitData.append('image', imageFile);

      const response = await fetch('/savedPlaces', {
        method: 'POST',
        credentials: 'include',
        body: submitData
      });

      if (response.ok) {
        const result = await response.json();
        onAdd(result.place);
        onClose();
        setFormData({
          placeName: '',
          category: '식당/카페',
          addressName: '',
          phoneNumber: '',
          capacity: '~10',
          memo: '',
          facilities: [],
          discountRate: '',
          partnershipDate: new Date().toISOString().split('T')[0],
          placeId: '',
          longitude: 127.0,
          latitude: 37.5
        });
        setImageFile(null);
        setImagePreview('');
      } else {
        const error = await response.json().catch(() => ({}));
        alert(`추가 실패: ${error.message || '요청을 처리하지 못했습니다.'}`);
      }
    } catch (error) {
      console.error('Error adding partner:', error);
      alert('제휴 추가 중 네트워크 오류가 발생했습니다.');
    }
  };

  const handleFacilityToggle = (facility) => {
    setFormData((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(facility)
        ? prev.facilities.filter((f) => f !== facility)
        : [...prev.facilities, facility]
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-label="제휴 추가" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>제휴 추가</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>대표 이미지</label>
              <div
                className={`image-upload-area ${imagePreview ? 'has-image' : ''}`}
                onClick={() => document.getElementById('image-input').click()}
              >
                {imagePreview ? (
                  <img src={imagePreview} alt="미리보기" className="preview-image" />
                ) : (
                  <div className="upload-placeholder">
                    <Upload className="upload-icon" />
                    <span>클릭해 이미지 업로드 (JPG, PNG / 최대 5MB)</span>
                  </div>
                )}
              </div>
              <input
                id="image-input"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label>장소명 *</label>
                <input
                  type="text"
                  value={formData.placeName}
                  onChange={(e) => setFormData({ ...formData, placeName: e.target.value })}
                  placeholder="예: 카페 콘텐츠"
                  required
                />
              </div>
              <div className="form-group">
                <label>카테고리</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label><Percent size={14} />할인율 (선택)</label>
                <input
                  type="text"
                  value={formData.discountRate}
                  onChange={(e) => setFormData({ ...formData, discountRate: e.target.value })}
                  placeholder="예: 10% 할인"
                />
              </div>
              <div className="form-group">
                <label><Calendar size={14} />제휴 시작일</label>
                <input
                  type="date"
                  value={formData.partnershipDate}
                  onChange={(e) => setFormData({ ...formData, partnershipDate: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label>주소 *</label>
              <input
                type="text"
                value={formData.addressName}
                onChange={(e) => setFormData({ ...formData, addressName: e.target.value })}
                placeholder="예: 서울시 강남구 테헤란로 123"
                required
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label>연락처 *</label>
                <input
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  placeholder="예: 02-1234-5678"
                  required
                />
              </div>
              <div className="form-group">
                <label>수용 인원</label>
                <select
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                >
                  {capacityOptions.map((cap) => (
                    <option key={cap} value={cap}>{cap}명</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>제휴 혜택</label>
              <textarea
                value={formData.memo}
                onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
                placeholder="한 줄에 하나씩 입력 (예: 음료 10% 할인)"
                rows="3"
              />
            </div>

            <div className="form-group">
              <label>편의시설</label>
              <div className="facilities-grid">
                {facilitiesOptions.map((facility) => (
                  <label key={facility} className="facility-checkbox">
                    <input
                      type="checkbox"
                      checked={formData.facilities.includes(facility)}
                      onChange={() => handleFacilityToggle(facility)}
                    />
                    <span>{facility}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" onClick={onClose} className="btn-cancel">취소</button>
            <button type="submit" className="btn-submit">제휴 등록</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const PartnershipCard = ({ partner, onDelete, hasPermission }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isContain, setIsContain] = useState(false);
  const [copied, setCopied] = useState(false);

  const imgSrc = !imgFailed ? normalizeUrl(partner.imageUrl) : null;

  const handleImageLoad = (e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    setIsContain(ratio > 1.85 || ratio < 0.72);
  };

  const handlePhoneCopy = async () => {
    const phone = partner.phoneNumber;
    if (!phone) return;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(phone);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } else {
        window.location.href = `tel:${phone}`;
      }
    } catch (_) {
      window.location.href = `tel:${phone}`;
    }
  };

  const handleDelete = async () => {
    if (!hasPermission) return;
    if (!confirm(`"${partner.placeName}" 제휴를 삭제하시겠습니까?`)) return;

    try {
      const response = await fetch(`/savedPlaces/${partner._id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (response.ok) {
        onDelete(partner._id);
      } else {
        const error = await response.json().catch(() => ({}));
        alert(`삭제 실패: ${error.message || '요청을 처리하지 못했습니다.'}`);
      }
    } catch (error) {
      console.error('Error deleting partner:', error);
      alert('삭제 중 오류가 발생했습니다.');
    }
  };

  const mapUrl = `https://map.naver.com/p/search/${encodeURIComponent(`${partner.placeName || ''} ${partner.addressName || ''}`)}`;
  const dateText = formatDateYMD(partner.partnershipDate || partner.createdAt);
  const capacity = partner.capacity ? partner.capacity.replace('~', '') : '10';
  const benefits = partner.memo ? partner.memo.split('\n').filter((b) => b.trim()) : [];

  return (
    <article className="partnership-card">
      <div className={`card-image ${imgSrc && isContain ? 'is-contain' : ''}`}>
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={partner.placeName}
            loading="lazy"
            decoding="async"
            onLoad={handleImageLoad}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="card-image-placeholder" aria-hidden="true">
            <MapPin size={26} />
            <span>이미지 없음</span>
          </div>
        )}
      </div>

      <div className="card-content">
        <div className="card-top-meta">
          <div className="card-badges">
            {partner.category && <span className="category-badge">{partner.category}</span>}
            {partner.discountRate && <span className="discount-badge">{partner.discountRate}</span>}
          </div>
          {hasPermission && (
            <button type="button" className="btn-delete" onClick={handleDelete} aria-label="제휴 삭제">
              <X size={15} />
            </button>
          )}
        </div>

        <h3 className="partner-name">{partner.placeName}</h3>

        <div className="info-grid">
          <div className="info-item">
            <MapPin className="icon" />
            <span className="info-text">{partner.addressName || '-'}</span>
          </div>
          <div className="info-item">
            <Users className="icon" />
            <span className="info-text">수용 {capacity}명</span>
          </div>
          <div className="info-item">
            <Calendar className="icon" />
            <span className="info-text">제휴일 {dateText}</span>
          </div>
        </div>

        {partner.facilities && partner.facilities.length > 0 && (
          <div className="partner-tags">
            {partner.facilities.slice(0, 4).map((facility, index) => (
              <span key={index} className="tag">{facility}</span>
            ))}
            {partner.facilities.length > 4 && (
              <span className="tag">+{partner.facilities.length - 4}</span>
            )}
          </div>
        )}

        {benefits.length > 0 && (
          <div className="benefits-section">
            <h4>제휴 혜택</h4>
            <ul>
              {benefits.map((benefit, index) => (
                <li key={index}>{benefit}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="card-actions">
          <button
            type="button"
            className="btn-action"
            onClick={() => window.open(mapUrl, '_blank', 'noopener,noreferrer')}
          >
            <MapPin className="btn-icon" />
            <span>위치 보기</span>
          </button>
          {partner.phoneNumber && (
            <button
              type="button"
              className={`btn-action ${copied ? 'is-copied' : ''}`}
              onClick={handlePhoneCopy}
              title={partner.phoneNumber}
            >
              {copied ? <Check className="btn-icon" /> : <Phone className="btn-icon" />}
              <span>{copied ? '번호 복사됨' : '연락처 복사'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

const PartnershipPage = () => {
  const [partners, setPartners] = useState([]);
  const [filteredPartners, setFilteredPartners] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(() => {
    const c = new URLSearchParams(window.location.search).get('category');
    return c || 'all';
  });
  const [searchTerm, setSearchTerm] = useState(() => {
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (selectedCategory && selectedCategory !== 'all') params.set('category', selectedCategory);
      else params.delete('category');
      if (searchTerm.trim()) params.set('q', searchTerm.trim());
      else params.delete('q');
      const qs = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    } catch (_) {}
  }, [selectedCategory, searchTerm]);

  useEffect(() => {
    checkPermission();
    fetchPartners();
  }, []);

  const checkPermission = async () => {
    try {
      const response = await fetch('/savedPlaces/check-permission', { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setHasPermission(Boolean(data.hasPermission));
      }
    } catch (error) {
      console.error('Error checking permission:', error);
    }
  };

  const fetchPartners = async () => {
    try {
      const response = await fetch('/savedPlaces', { credentials: 'include' });
      if (response.status === 401) {
        window.location.href = '/login.html';
        return;
      }
      if (response.ok) {
        const data = await response.json();
        setPartners(Array.isArray(data) ? data : []);
        setFilteredPartners(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching partners:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let filtered = partners;

    if (selectedCategory !== 'all') {
      const categoryMap = {
        '음식점': '식당/카페',
        '카페': '식당/카페',
        '술집': '술집/모임',
        '주점': '술집/모임',
        '레저': '이벤트/체험',
        '체육': '이벤트/체험'
      };
      filtered = filtered.filter((p) => {
        const displayCategory = categoryMap[p.category] || p.category || '기타';
        return displayCategory === selectedCategory;
      });
    }

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      filtered = filtered.filter((p) =>
        p.placeName?.toLowerCase().includes(q) ||
        p.addressName?.toLowerCase().includes(q) ||
        p.memo?.toLowerCase().includes(q)
      );
    }

    setFilteredPartners(filtered);
  }, [selectedCategory, searchTerm, partners]);

  const categories = ['all', '식당/카페', '이벤트/체험', '술집/모임'];

  const handleAddPartner = (newPartner) => {
    setPartners((prev) => [newPartner, ...prev]);
  };

  const handleDeletePartner = (partnerId) => {
    setPartners((prev) => prev.filter((p) => p._id !== partnerId));
  };

  return (
    <>
      <style>{styles}</style>
      <div className="partnership-page">
        <div className="pp-shell">
          <header className="pp-topbar">
            <a href="/" className="pp-logo" aria-label="홈으로 이동">
              <img src="/images/HomeLogo.png" alt="Contenido" />
            </a>
            <a href="/" className="pp-btn-outline">홈으로 이동</a>
          </header>

          <div className="page-header">
            <div className="page-header-left">
              <h1>제휴 파트너</h1>
              <p className="page-subtitle">
                {loading ? '' : `${filteredPartners.length} / ${partners.length}곳`}
              </p>
            </div>
            {hasPermission && (
              <button
                type="button"
                className="btn-add-partner"
                onClick={() => setIsModalOpen(true)}
              >
                <Plus size={16} />
                <span>제휴 추가</span>
              </button>
            )}
          </div>

          <div className="filter-toolbar">
            <div className="category-filters" role="tablist" aria-label="제휴 카테고리">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category}
                  className={`filter-btn ${selectedCategory === category ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category === 'all' ? '전체' : category}
                </button>
              ))}
            </div>

            <div className="search-box">
              <Search className="search-icon" size={15} />
              <input
                type="text"
                placeholder="장소명, 주소, 혜택 검색"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearchTerm('')}
                  aria-label="검색어 지우기"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="partners-grid" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="partnership-card" aria-hidden="true">
                  <div className="card-image pp-skeleton" />
                  <div className="card-content">
                    <div className="pp-skeleton" style={{ height: 18, width: '40%' }} />
                    <div className="pp-skeleton" style={{ height: 20, width: '78%' }} />
                    <div className="pp-skeleton" style={{ height: 14, width: '65%' }} />
                    <div className="pp-skeleton" style={{ height: 34, width: '100%', marginTop: 8 }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="partners-grid">
              {filteredPartners.length > 0 ? (
                filteredPartners.map((partner) => (
                  <PartnershipCard
                    key={partner._id}
                    partner={partner}
                    onDelete={handleDeletePartner}
                    hasPermission={hasPermission}
                  />
                ))
              ) : (
                <div className="no-results">
                  <p>조건에 맞는 제휴 파트너가 없습니다.</p>
                  {(selectedCategory !== 'all' || searchTerm) && (
                    <button
                      type="button"
                      className="pp-btn-outline"
                      onClick={() => { setSelectedCategory('all'); setSearchTerm(''); }}
                    >
                      필터 초기화
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <AddPartnerModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onAdd={handleAddPartner}
          />
        </div>
      </div>
    </>
  );
};

export default PartnershipPage;
