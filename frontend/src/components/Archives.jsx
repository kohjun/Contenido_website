import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import '../css/Archives.css';

const PAGE_SIZE = 20;

const normalizeImageUrl = (src) => {
  if (!src || typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|data:|\/)/i.test(trimmed)) return trimmed;
  return `/${trimmed}`;
};

const getCandidateImages = (event) => {
  const rawList = [
    ...(Array.isArray(event?.images) ? event.images : []),
    event?.thumbnail,
  ];
  const seen = new Set();
  const list = [];
  for (const raw of rawList) {
    const normalized = normalizeImageUrl(raw);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      list.push(normalized);
    }
  }
  return list;
};

const formatDate = (dateVal) => {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
};

const getTeamCode = (team) => {
  if (!team) return '';
  const upper = String(team).trim().toUpperCase();
  if (['P', 'R', 'A', 'B', 'C', 'D', 'S'].includes(upper)) return upper;
  return '';
};

const PlaceholderIcon = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <circle cx="8.5" cy="10.5" r="1.5" />
    <path d="M21 15l-5-5L5 21" />
  </svg>
);

/**
 * 카드 이미지 렌더러:
 * - 정사각(1:1) 및 일반 포스터(4:5~4:3)는 꽉 차게(cover) 표시
 * - 극단적 와이드 배너(>1.55) 또는 세로가 매우 긴 포스터(<0.72)는 잘리지 않도록 contain 전환
 * - 로드 실패 시 다음 후보 이미지 시도 후 동일 비율의 빈 프레임으로 안전 폴백 (레이아웃 시프트 방지)
 */
const ArchiveCardMedia = ({ event, variant = 'card' }) => {
  const candidates = getCandidateImages(event);
  const [idx, setIdx] = useState(0);
  const [fitMode, setFitMode] = useState('cover');

  const src = candidates[idx] || null;

  const handleLoad = (e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    if (variant === 'card' && (ratio > 1.55 || ratio < 0.72)) {
      setFitMode('contain');
    } else {
      setFitMode('cover');
    }
  };

  const handleError = () => {
    setIdx((prev) => prev + 1);
  };

  if (variant === 'mini') {
    return (
      <div className="recent-thumb">
        {src ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            onError={handleError}
          />
        ) : (
          <PlaceholderIcon size={16} />
        )}
      </div>
    );
  }

  return (
    <div className={`event-card-media ${src && fitMode === 'contain' ? 'is-contain' : ''}`}>
      {src ? (
        <img
          src={src}
          alt={event.title || '이벤트 이미지'}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
        />
      ) : (
        <div className="event-card-placeholder" aria-hidden="true">
          <PlaceholderIcon size={30} />
          <span>이미지 없음</span>
        </div>
      )}
    </div>
  );
};

const ArchiveSkeletonGrid = () => (
  <div className="event-grid" aria-busy="true" aria-label="아카이브 목록 불러오는 중">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="event-card is-skeleton" aria-hidden="true">
        <div className="event-card-media c-skeleton" />
        <div className="event-card-body">
          <div className="c-skeleton skel-line-sm" />
          <div className="c-skeleton skel-line-title" />
          <div className="c-skeleton skel-line-meta" />
        </div>
      </div>
    ))}
  </div>
);

const Archives = () => {
  const navigate = useNavigate();
  const { isAuthorized, isLoading: isCheckingAuth } = useAuth(['officer', 'admin'], true);

  const [summary, setSummary] = useState({ total: 0, archived: 0 });
  const [recentEvents, setRecentEvents] = useState([]);
  const [events, setEvents] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchInput, setSearchInput] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [searchQuery, setSearchQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [activeFilter, setFilter] = useState(() => {
    const s = new URLSearchParams(window.location.search).get('status');
    return s === 'archived' ? '완료' : s === 'pending' ? '대기중' : '전체';
  });
  const searchInputRef = useRef(null);

  const filters = ['전체', '완료', '대기중'];

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (searchQuery) params.set('q', searchQuery);
      else params.delete('q');
      if (activeFilter === '완료') params.set('status', 'archived');
      else if (activeFilter === '대기중') params.set('status', 'pending');
      else params.delete('status');
      const qs = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    } catch (_) {}
  }, [searchQuery, activeFilter]);

  useEffect(() => {
    if (isAuthorized) {
      loadInitial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, activeFilter, isAuthorized]);

  const buildQS = (pageNum) => {
    const p = new URLSearchParams();
    p.set('page', pageNum);
    p.set('limit', PAGE_SIZE);
    if (searchQuery) p.set('search', searchQuery);
    if (activeFilter !== '전체') {
      p.set('status', activeFilter === '완료' ? 'archived' : 'pending');
    }
    return p.toString();
  };

  const loadInitial = async () => {
    setLoadingInitial(true);
    setErrorMsg('');
    setEvents([]);
    setPage(1);
    setHasMore(true);

    try {
      const res = await fetch(`/archives/ended-events?${buildQS(1)}`, { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401) { window.location.href = '/auth/kakao'; return; }
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();

      setEvents(data.events || []);
      setHasMore(data.hasMore ?? false);
      setSummary({ total: data.total || 0, archived: data.archivedCount || 0 });

      if (!searchQuery && activeFilter === '전체') {
        setRecentEvents((data.events || []).slice(0, 4));
      }
    } catch (err) {
      console.error('이벤트 목록 에러:', err);
      setErrorMsg('아카이브 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setLoadingInitial(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;

    try {
      const res = await fetch(`/archives/ended-events?${buildQS(nextPage)}`, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      setEvents((prev) => [...prev, ...(data.events || [])]);
      setHasMore(data.hasMore ?? false);
      setPage(nextPage);
    } catch (err) {
      console.error('더보기 에러:', err);
      setErrorMsg('추가 항목을 불러오지 못했습니다.');
    } finally {
      setLoadingMore(false);
    }
  };

  const executeSearch = () => setSearchQuery(searchInput.trim());

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') executeSearch();
    if (e.key === 'Escape') { setSearchInput(''); setSearchQuery(''); }
  };

  const handleReset = () => {
    setSearchInput('');
    setSearchQuery('');
    setFilter('전체');
  };

  const openGuide = () => {
    window.open('/uploads/guidepdf.pdf', '_blank', 'noopener,noreferrer');
  };

  const highlightText = (text, query) => {
    if (!query || !text) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="search-mark">{text.slice(idx, idx + query.length)}</mark>
        {text.slice(idx + query.length)}
      </>
    );
  };

  const isFiltered = !!(searchQuery || activeFilter !== '전체');

  if (isCheckingAuth) {
    return (
      <div className="archives-container">
        <div className="archives-shell">
          <div className="archives-topbar">
            <a href="/" className="topbar-logo" aria-label="홈으로 이동">
              <img src="/images/HomeLogo.png" alt="Contenido" />
            </a>
            <a href="/" className="btn-secondary btn-sm">홈으로 이동</a>
          </div>
          <ArchiveSkeletonGrid />
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="archives-container">
      <div className="archives-shell">
        <header className="archives-topbar">
          <a href="/" className="topbar-logo" aria-label="홈으로 이동">
            <img src="/images/HomeLogo.png" alt="Contenido" />
          </a>
          <a href="/" className="btn-secondary btn-sm">홈으로 이동</a>
        </header>

        <section className="archives-hero">
          <div className="hero-content">
            <h1 className="hero-title">이벤트 아카이브</h1>
            <p className="hero-description">
              종료된 이벤트의 기획·정산·후기 기록을 보관합니다.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn-primary" onClick={() => navigate('/archives/new')}>
                외부 이벤트 아카이브 작성
              </button>
              <button type="button" className="btn-secondary" onClick={openGuide}>
                가이드 보기
              </button>
            </div>
            <div className="hero-stats">
              <div className="stat-item">
                <div>
                  <div className="stat-value">{summary.total}</div>
                  <div className="stat-label">등록 이벤트</div>
                </div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item">
                <div>
                  <div className="stat-value">{summary.archived}</div>
                  <div className="stat-label">아카이브 완료</div>
                </div>
              </div>
            </div>
          </div>

          <aside className="hero-card" aria-label="최근 기록">
            <div className="card-header">
              <span>최근 기록</span>
            </div>
            {loadingInitial && recentEvents.length === 0 ? (
              <div className="recent-skeleton-list" aria-hidden="true">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="recent-skeleton-row">
                    <div className="c-skeleton recent-skeleton-thumb" />
                    <div className="recent-skeleton-text">
                      <div className="c-skeleton" style={{ height: 13, width: '72%' }} />
                      <div className="c-skeleton" style={{ height: 11, width: '48%' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : recentEvents.length === 0 ? (
              <div className="recent-empty">등록된 기록이 없습니다.</div>
            ) : (
              recentEvents.map((event) => (
                <button
                  key={event._id}
                  type="button"
                  className="card-item"
                  onClick={() => navigate(`/archives/${event._id}`)}
                >
                  <ArchiveCardMedia event={event} variant="mini" />
                  <div className="card-item-content">
                    <div className="card-item-title">{event.title}</div>
                    <div className="card-item-meta">{formatDate(event.date)}</div>
                  </div>
                  <span className={`archive-tag ${event.archived ? 'blue' : 'gray'}`}>
                    {event.archived ? '완료' : '대기중'}
                  </span>
                </button>
              ))
            )}
          </aside>
        </section>

        <section className="archives-grid-section">
          <div className="section-toolbar">
            <div className="section-heading">
              <h2 className="section-title">
                {searchQuery
                  ? `"${searchQuery}" 검색 결과`
                  : activeFilter !== '전체'
                    ? `${activeFilter} 이벤트`
                    : '종료된 이벤트'}
              </h2>
              {!loadingInitial && (
                <span className="section-count">
                  {events.length} / {summary.total}건
                </span>
              )}
            </div>

            <div className="search-controls">
              <div className="search-bar">
                <svg className="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="이벤트, 장소, 팀 검색"
                  className="search-input"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                />
                {searchInput && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => { setSearchInput(''); setSearchQuery(''); }}
                    aria-label="검색어 지우기"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
                <button type="button" className="search-submit-btn" onClick={executeSearch}>
                  검색
                </button>
              </div>

              <div className="search-filters" role="tablist" aria-label="아카이브 상태 필터">
                {filters.map((f) => (
                  <button
                    key={f}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === f}
                    className={`filter-btn ${activeFilter === f ? 'active' : ''}`}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isFiltered && (
            <div className="filter-summary">
              {searchQuery && (
                <span className="filter-chip">검색어: {searchQuery}</span>
              )}
              {activeFilter !== '전체' && (
                <span className="filter-chip">상태: {activeFilter}</span>
              )}
              <button type="button" className="filter-reset-btn" onClick={handleReset}>
                필터 초기화
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="archive-error-banner" role="alert">
              <span>{errorMsg}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={loadInitial}>
                다시 불러오기
              </button>
            </div>
          )}

          {loadingInitial ? (
            <ArchiveSkeletonGrid />
          ) : events.length === 0 ? (
            <div className="empty-state">
              <PlaceholderIcon size={36} />
              <p>{isFiltered ? '조건에 맞는 이벤트가 없습니다.' : '종료된 이벤트가 없습니다.'}</p>
              {isFiltered && (
                <button type="button" className="btn-secondary btn-sm" onClick={handleReset}>
                  필터 초기화
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="event-grid">
                {events.map((event) => {
                  const teamCode = getTeamCode(event.team);
                  return (
                    <article
                      key={event._id}
                      className="event-card"
                      onClick={() => navigate(`/archives/${event._id}`)}
                    >
                      <ArchiveCardMedia event={event} variant="card" />
                      <div className="event-card-body">
                        <div className="event-card-badges">
                          {event.team && (
                            <span
                              className={`team-chip ${teamCode ? '' : 'is-label'}`}
                              data-team={teamCode || undefined}
                            >
                              {searchQuery ? highlightText(event.team, searchQuery) : event.team}
                            </span>
                          )}
                          <span className={`archive-tag ${event.archived ? 'blue' : 'gray'}`}>
                            {event.archived ? '완료' : '대기중'}
                          </span>
                        </div>

                        <h3 className="event-card-title">
                          {searchQuery ? highlightText(event.title, searchQuery) : event.title}
                        </h3>

                        <div className="event-card-meta">
                          <span className="meta-entry">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="4" width="18" height="18" rx="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span className="c-tabular">{formatDate(event.date)}</span>
                          </span>
                          {event.place && (
                            <span className="meta-entry meta-place">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                <circle cx="12" cy="10" r="3" />
                              </svg>
                              <span>{searchQuery ? highlightText(event.place, searchQuery) : event.place}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {hasMore ? (
                <div className="load-more-wrap">
                  <button
                    type="button"
                    className="btn-secondary load-more-btn"
                    onClick={loadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore ? '불러오는 중...' : '이벤트 더 불러오기'}
                  </button>
                  <p className="load-more-count">
                    {events.length} / {summary.total}건 표시 중
                  </p>
                </div>
              ) : (
                events.length > PAGE_SIZE && (
                  <div className="load-all-done">전체 {events.length}건을 모두 불러왔습니다.</div>
                )
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default Archives;
