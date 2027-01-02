// public/js/events.js
// events.html 전용: 이벤트 목록(부채꼴 프리뷰 + 카드 그리드), 팀 필터 URL 동기화, 신청/취소, 삭제

let userId;
let currentPage = 1;
let eventsPerPage = 10;
let activeTeamFilter = 'all';
let allEvents = [];
let cachedCurrentUser = {};
let is2027Reform = new Date() >= new Date('2026-12-28T00:00:00+09:00');

/* =========================================================================
   0) URL 상태 동기화 (Part 5 #3: Keep filters in the URL)
   ========================================================================= */

function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  const pageParam = parseInt(params.get('page'), 10);
  if (!isNaN(pageParam) && pageParam >= 1) currentPage = pageParam;
  const teamParam = (params.get('team') || 'all').toUpperCase();
  activeTeamFilter = teamParam === 'ALL' ? 'all' : teamParam;
}

function writeUrlState() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (activeTeamFilter && activeTeamFilter !== 'all') params.set('team', activeTeamFilter);
    else params.delete('team');
    if (currentPage > 1) params.set('page', String(currentPage));
    else params.delete('page');
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  } catch (_) {}
}

function renderLoadingSkeleton() {
  const eventsList = document.getElementById('events-list');
  if (!eventsList) return;
  const cards = Array.from({ length: 4 }, () => `
    <div class="card" aria-hidden="true">
      <div class="c-skeleton" style="width:100%;aspect-ratio:16/9;border-radius:0;"></div>
      <div class="card-body">
        <div class="c-skeleton" style="height:20px;width:72%;"></div>
        <div class="c-skeleton" style="height:14px;width:54%;"></div>
        <div class="c-skeleton" style="height:14px;width:85%;"></div>
        <div class="c-skeleton" style="height:36px;width:100%;margin-top:8px;"></div>
      </div>
    </div>
  `).join('');
  eventsList.innerHTML = `<div class="card-grid">${cards}</div>`;
}

/* =========================================================================
   1) 데이터 로드
   ========================================================================= */

async function fetchEvents() {
  renderLoadingSkeleton();
  try {
    const response = await fetch('/events');
    if (!response.ok) {
      const errStatus = response.status;
      throw Object.assign(new Error(`HTTP ${errStatus}`), { status: errStatus });
    }
    const events = await response.json();
    allEvents = Array.isArray(events) ? events : [];

    let currentUser = {};
    try {
      const userResponse = await fetch('/user/info');
      if (userResponse.ok) {
        currentUser = await userResponse.json();
      }
    } catch (_) {}
    cachedCurrentUser = currentUser;

    await updateMonthHeader(allEvents, currentUser);
    apply2027EventsUI();
    syncTeamFilterButtons();
    renderFanPreview(allEvents);
    displayCurrentPage(currentUser);
  } catch (error) {
    console.error('Error fetching events:', error);
    const eventsList = document.getElementById('events-list');
    const isAuthError = error && error.status === 401;
    const iconSvg = '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
    if (eventsList) {
      eventsList.innerHTML = isAuthError
        ? `
          <div class="state">
            <div class="state-icon">${iconSvg}</div>
            <p class="state-title">로그인 후 이벤트를 확인할 수 있습니다</p>
            <button type="button" class="btn btn-primary btn-sm" onclick="window.location.href='/login.html'">로그인하기</button>
          </div>
        `
        : `
          <div class="state">
            <div class="state-icon">${iconSvg}</div>
            <p class="state-title">이벤트 목록을 불러오지 못했습니다</p>
            <p class="state-desc">네트워크 연결을 확인한 뒤 다시 시도해 주세요.</p>
            <button type="button" class="btn btn-ghost btn-sm" onclick="fetchEvents()">다시 불러오기</button>
          </div>
        `;
    }
    const fan = document.getElementById('fan-cards');
    if (fan) fan.innerHTML = '<div class="fan-empty">이번 달 이벤트 정보를 불러오지 못했습니다.</div>';
  }
}

/* =========================================================================
   2) 유틸 / 아이콘
   ========================================================================= */

const ICONS = {
  cal:   '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  clock: '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
  pin:   '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  users: '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  won:   '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
  lock:  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
};

function formatEventDate(d) {
  const dt = new Date(d);
  const days = '일월화수목금토';
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${mm}.${dd} (${days[dt.getDay()]})`;
}

function formatFee(event) {
  const min = (event.participation_fee || 0).toLocaleString();
  if (event.feeType === 'range' && event.participation_fee_max) {
    return `${min} - ${event.participation_fee_max.toLocaleString()}원`;
  }
  return `${min}원`;
}

function escapeAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function ensurePlaceActionStyles() {
  if (document.getElementById('place-action-styles')) return;
  const style = document.createElement('style');
  style.id = 'place-action-styles';
  style.textContent =
    '.place-actions{display:inline-flex;align-items:center;gap:4px;margin-left:4px;vertical-align:middle;flex-shrink:0;}' +
    '.place-action{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;height:21px;padding:0 6px;margin:0;border-radius:5px;font-size:.66rem;font-weight:600;line-height:1;cursor:pointer;text-decoration:none;border:1px solid rgba(15,23,42,0.12);white-space:nowrap;font-family:inherit;background:#FFFFFF;color:#334155;transition:background .12s ease,border-color .12s ease,color .12s ease;}' +
    '.place-action:hover{background:#F4F7FA;border-color:rgba(15,23,42,0.24);color:#0F172A;}' +
    '.place-action.copied{background:#0F172A;color:#FFFFFF;border-color:#0F172A;}';
  document.head.appendChild(style);
}

function placeActions(place) {
  if (!place) return '';
  ensurePlaceActionStyles();
  const esc = escapeAttr(place);
  const q = encodeURIComponent(place);
  return `<span class="place-actions">` +
    `<button type="button" class="place-action place-copy" data-place="${esc}" onclick="copyPlace(event, this)" title="장소 복사" aria-label="장소 복사">복사</button>` +
    `<a class="place-action place-map" href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener" title="네이버지도 검색" aria-label="네이버지도 검색" onclick="event.stopPropagation()">지도</a>` +
    `</span>`;
}

function copyPlace(ev, btn) {
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  const text = btn && btn.getAttribute('data-place');
  if (!text) return;
  const flash = () => {
    btn.textContent = '복사됨';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = '복사'; btn.classList.remove('copied'); }, 1200);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(flash).catch(() => legacyCopyText(text, flash));
  } else {
    legacyCopyText(text, flash);
  }
}

function legacyCopyText(text, cb) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    cb && cb();
  } catch (e) { console.warn('장소 복사 실패', e); }
}

/* =========================================================================
   3) 월 헤더
   ========================================================================= */

async function updateMonthHeader(events, currentUser) {
  const titleEl = document.getElementById('page-month-title');
  const metaEl  = document.getElementById('month-meta');
  if (!titleEl) return;

  const now = new Date();
  const month = now.getMonth();
  const monthNum = month + 1;
  const day = now.getDate();
  const year = now.getFullYear();

  titleEl.textContent = `${monthNum}월 이벤트`;
  if (!metaEl) return;

  let startDay = 1;
  let endDay = 5;
  let displayStart = { year, month: monthNum, day: startDay };
  let displayEnd = { year, month: monthNum, day: endDay };
  let windowEndDate = new Date(year, month, endDay + 1, 0, 0, 0, 0);
  let cycle = {
    type: (monthNum === 3 || monthNum === 4 || monthNum === 5 || monthNum === 6 || monthNum === 9 || monthNum === 10 || monthNum === 11 || monthNum === 12) ? 'bi-monthly' : 'single',
    label: (monthNum === 3 || monthNum === 4) ? '3~4월' : (monthNum === 5 || monthNum === 6) ? '5~6월' : (monthNum === 9 || monthNum === 10) ? '9~10월' : (monthNum === 11 || monthNum === 12) ? '11~12월' : `${monthNum}월`,
    months: (monthNum === 3 || monthNum === 4) ? [3, 4] : (monthNum === 5 || monthNum === 6) ? [5, 6] : (monthNum === 9 || monthNum === 10) ? [9, 10] : (monthNum === 11 || monthNum === 12) ? [11, 12] : [monthNum],
    isFirstMonth: (monthNum === 3 || monthNum === 5 || monthNum === 9 || monthNum === 11),
    isLastMonth: (monthNum === 4 || monthNum === 6 || monthNum === 10 || monthNum === 12)
  };

  try {
    const res = await fetch('/user/monthly-application-period');
    if (res.ok) {
      const period = await res.json();
      if (typeof period.is2027Reform === 'boolean') {
        is2027Reform = period.is2027Reform;
        window.__is2027Reform = is2027Reform;
      }
      startDay = period.startDay || 1;
      endDay = period.endDay || 5;
      if (period.displayStart && period.displayEnd) {
        displayStart = period.displayStart;
        displayEnd = period.displayEnd;
      } else {
        displayStart = { year, month: monthNum, day: startDay };
        displayEnd = { year, month: monthNum, day: endDay };
      }
      if (period.windowEnd) {
        windowEndDate = new Date(period.windowEnd);
      } else {
        windowEndDate = new Date(year, month, endDay + 1, 0, 0, 0, 0);
      }
      if (period.cycle) {
        cycle = period.cycle;
      }
    }
  } catch (err) {
    console.error('Error loading monthly period:', err);
  }

  const pad2 = (n) => String(n).padStart(2, '0');
  const periodText = `${pad2(displayStart.month)}.${pad2(displayStart.day)} - ${pad2(displayEnd.month)}.${pad2(displayEnd.day)}`;
  const isClosed = is2027Reform ? (now >= windowEndDate) : (day > endDay);

  const uid = currentUser && (currentUser.id || currentUser._id);
  let hasApplied = false;
  let isExempt = false;
  let exemptReason = null;

  if (uid) {
    let resolvedFromServer = false;
    try {
      const myRes = await fetch('/user/my-monthly-application-status', { credentials: 'include' });
      if (myRes.ok) {
        const myStatus = await myRes.json();
        hasApplied = !!myStatus.hasApplied;
        isExempt = !!myStatus.isExempt;
        exemptReason = myStatus.exemptReason || null;
        if (myStatus.cycle) cycle = myStatus.cycle;
        resolvedFromServer = true;
      }
    } catch (err) {
      console.warn('Error loading my monthly application status:', err);
    }

    if (!resolvedFromServer) {
      const queryMonths = cycle.months || [monthNum];
      const cycleEvents = (events || []).filter(e => {
        if (is2027Reform && e.isLightning) return false;
        const d = new Date(e.date);
        const effMonth = (e.dutyMonth != null) ? Number(e.dutyMonth) : (d.getMonth() + 1);
        const effYear = (e.dutyYear != null) ? Number(e.dutyYear) : d.getFullYear();
        return effYear === year && queryMonths.includes(effMonth);
      });

      hasApplied = cycleEvents.some(e =>
        (e.appliedParticipants || []).some(p => {
          const pid = (p.userId && typeof p.userId === 'object') ? p.userId._id : p.userId;
          if (String(pid) !== String(uid)) return false;
          if (p.status === 'cancelled' || p.isGuest) return false;
          if (!is2027Reform && e.isLightning) {
            const eventDate = new Date(e.date);
            const nextMonthStart = new Date(eventDate.getFullYear(), eventDate.getMonth() + 1, 1);
            if (now >= nextMonthStart) {
              if (!p.verification || !p.verification.submittedAt) return false;
              const submittedAt = new Date(p.verification.submittedAt);
              if (submittedAt >= nextMonthStart) return false;
            }
          }
          return true;
        })
      );
    }
  }

  let userPillHtml = '';
  if (uid) {
    if (hasApplied) {
      userPillHtml = cycle.type === 'bi-monthly'
        ? `<span class="pill pill-success">${cycle.label} 신청 완료</span>`
        : `<span class="pill pill-success">${monthNum}월 신청 완료</span>`;
    } else if (isExempt) {
      userPillHtml = `<span class="pill pill-success">${exemptReason ? `${exemptReason} ` : ''}의무 면제</span>`;
    } else if (cycle.type === 'bi-monthly') {
      if (cycle.isFirstMonth) {
        userPillHtml = `<span class="pill pill-warning">${monthNum}월 미신청 (${cycle.months[1]}월까지 1회)</span>`;
      } else {
        userPillHtml = `<span class="pill">${cycle.label} 미신청 (자동 경고 대상)</span>`;
      }
    } else {
      userPillHtml = is2027Reform
        ? `<span class="pill pill-warning">미신청 (기간 내 미신청 시 자동 경고)</span>`
        : `<span class="pill pill-warning">미신청 상태</span>`;
    }
  }

  const closedPillHtml = isClosed ? `<span class="pill pill-closed">신청 마감</span>` : '';
  const cycleNoticeHtml = cycle.type === 'bi-monthly'
    ? `<span class="meta-tag">${cycle.label} 중 1회 신청</span>`
    : (is2027Reform ? `월 1회 필수 신청` : `월 1회 신청`);

  metaEl.innerHTML =
    `<span class="meta-line"><span>신청기간 <b>${periodText}</b></span><span>${cycleNoticeHtml}</span>${closedPillHtml}${userPillHtml}</span>`;
  metaEl.classList.remove('is-hidden');
}

function apply2027EventsUI() {
  if (!is2027Reform) return;
  document.querySelectorAll('.legacy-staff-d').forEach(el => {
    el.style.display = 'none';
  });
  const staffLabel = document.getElementById('staff-legend-label');
  if (staffLabel) staffLabel.textContent = '스태프팀 (A~C)';

  const lightningNotice = document.getElementById('lightning-support-notice');
  if (lightningNotice) lightningNotice.style.display = 'flex';
}

function syncTeamFilterButtons() {
  document.querySelectorAll('#events-team-filter .team-filter-btn').forEach((btn) => {
    const val = btn.getAttribute('data-team-filter');
    const isActive = (val === 'all' && activeTeamFilter === 'all') || (val === activeTeamFilter);
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
}

/* =========================================================================
   4) 부채꼴 프리뷰 (이번 달 이벤트)
   ========================================================================= */

function fanAngle(idx, count) {
  if (count <= 1) return 0;
  const spread = Math.min(34, 9 * (count - 1));
  const step = spread / (count - 1);
  return -spread / 2 + idx * step;
}

function renderFanPreview(events) {
  const container = document.getElementById('fan-cards');
  if (!container) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthNum = month + 1;

  const monthEvents = (events || [])
    .filter(e => {
      if (is2027Reform && e.isLightning) return false;
      const d = new Date(e.date);
      if (is2027Reform) {
        const effMonth = (e.dutyMonth != null) ? Number(e.dutyMonth) : (d.getMonth() + 1);
        const effYear = (e.dutyYear != null) ? Number(e.dutyYear) : d.getFullYear();
        return effYear === year && effMonth === monthNum;
      }
      return d.getFullYear() === year && d.getMonth() === month;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 10);

  if (monthEvents.length === 0) {
    container.innerHTML = '<div class="fan-empty">이번 달 등록된 공식 이벤트가 없습니다.</div>';
    return;
  }

  const count = monthEvents.length;
  const mid = (count - 1) / 2;

  container.innerHTML = monthEvents.map((event, idx) => {
    const angle = fanAngle(idx, count);
    const z = Math.round(10 - Math.abs(idx - mid));
    const dateStr = formatEventDate(event.date);

    const team = (event.team || '').toUpperCase();
    const hasImg = event.images && event.images.length > 0;

    return `
      <div class="fan-card"
           style="transform: rotate(${angle}deg); z-index: ${z};"
           onclick="openContentWindow('${event._id}')"
           title="${escapeAttr(event.title)}">
        <div class="thumb" data-team="${escapeAttr(team)}">
          <span class="thumb-text">${escapeAttr(team || '?')}</span>
          ${hasImg ? `<img class="thumb-img" src="${escapeAttr(event.images[0])}" alt="" onerror="this.remove()">` : ''}
          <span class="fc-badge">${escapeAttr(team || '?')}</span>
        </div>
        <div class="body">
          <p class="name">${escapeAttr(event.title)}</p>
          <p class="date">${dateStr}</p>
        </div>
      </div>
    `;
  }).join('');
}

/* =========================================================================
   5) 카드 그리드 렌더 / 페이지네이션
   ========================================================================= */

function getFilteredEvents() {
  if (!activeTeamFilter || activeTeamFilter === 'all') return allEvents;
  return allEvents.filter(e => String(e.team || '').toUpperCase() === activeTeamFilter);
}

function displayCurrentPage(currentUser) {
  const filtered = getFilteredEvents();
  const totalPages = Math.max(1, Math.ceil(filtered.length / eventsPerPage));
  if (currentPage > totalPages) currentPage = totalPages;

  const countEl = document.getElementById('events-count');
  if (countEl) countEl.textContent = `${filtered.length}건`;

  const startIndex = (currentPage - 1) * eventsPerPage;
  const currentEvents = filtered.slice(startIndex, startIndex + eventsPerPage);

  const eventsList = document.getElementById('events-list');
  if (!eventsList) return;

  if (filtered.length === 0) {
    const calSvg = '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    eventsList.innerHTML = `
      <div class="state">
        <div class="state-icon">${calSvg}</div>
        <p class="state-title">${activeTeamFilter === 'all' ? '진행중인 이벤트가 없습니다' : `${activeTeamFilter}팀 진행중인 이벤트가 없습니다`}</p>
      </div>
    `;
    updatePaginationControls(filtered.length);
    return;
  }

  eventsList.innerHTML = '<div class="card-grid"></div>';
  const grid = eventsList.querySelector('.card-grid');

  currentEvents.forEach(event => {
    const uid = currentUser && currentUser.id;
    const myEntry = uid
      ? (event.appliedParticipants || []).find(p => p.userId && p.userId.toString() === uid)
      : null;
    const hasApplied = !!myEntry;
    const approvedCount = (event.appliedParticipants || []).filter(p => p.status === 'approved').length;
    const isFull = approvedCount >= event.participants;
    const isActive = !!(currentUser && currentUser.active);
    const userStatus = hasApplied ? myEntry.status : null;
    const cancelRequested = !!(myEntry && myEntry.cancellationRequested);

    // Exception-only status badges
    let statusBadge = '';
    if (userStatus === 'approved') {
      statusBadge = '<span class="badge badge-floating badge-success">참가확정</span>';
    } else if (userStatus === 'pending') {
      statusBadge = '<span class="badge badge-floating badge-warning">승인대기</span>';
    } else if (userStatus === 'rejected') {
      statusBadge = '<span class="badge badge-floating badge-danger">신청거절</span>';
    } else if (isFull) {
      statusBadge = '<span class="badge badge-floating badge-danger">마감</span>';
    }

    let applyButton = '';
    if (userStatus === 'approved') {
      if (event.isLightning) {
        applyButton = `<button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();cancelApplication('${event._id}')">신청 취소</button>`;
      } else {
        applyButton = cancelRequested
          ? '<button type="button" class="btn btn-ghost btn-sm" disabled>취소 요청됨</button>'
          : `<button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();requestCancellation('${event._id}')">취소 요청</button>`;
      }
    } else if (userStatus === 'pending') {
      applyButton = `<button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();cancelApplication('${event._id}')">신청 취소</button>`;
    } else if (userStatus === 'rejected') {
      applyButton = '<button type="button" class="btn btn-ghost btn-sm" disabled>거절됨</button>';
    } else if (!isActive) {
      applyButton = '<button type="button" class="btn btn-ghost btn-sm" disabled>신청 불가</button>';
    } else if (event.isSelective && event.additionalQuestions?.length > 0) {
      applyButton = `<button type="button" class="btn btn-secondary btn-sm" onclick="event.stopPropagation();openContentWindow('${event._id}')">지원서 작성</button>`;
    } else {
      const buttonText = isFull ? '대기 신청' : '신청하기';
      applyButton = `<button type="button" class="btn btn-primary btn-sm" onclick="event.stopPropagation();applyForEvent('${event._id}')">${buttonText}</button>`;
    }

    const canDelete = currentUser && (
      currentUser.role === 'admin'
      || (currentUser.role === 'officer' && event.creator === currentUser.id)
    );
    const deleteBtn = canDelete
      ? `<button type="button" class="btn btn-danger btn-sm" onclick="event.stopPropagation();handleCancelEvent('${event._id}', '${event.creator}')">삭제</button>`
      : '';

    const imgSrc = (event.images && event.images.length > 0)
      ? event.images[0]
      : '/images/Basic_Event_Image.png';

    const chips = [
      `<span class="badge badge-team" data-team="${escapeAttr(event.team)}">${escapeAttr(event.team)}</span>`,
      event.isSelective         ? '<span class="badge badge-warning">지원서</span>' : '',
      event.hasParticipantRules ? '<span class="badge badge-warning">취소 경고</span>' : '',
      event.allowCompanions     ? '<span class="badge badge-info">지인 동반</span>' : '',
    ].filter(Boolean).join('');

    const tagsHtml = (event.tags || [])
      .map(t => `<span class="card-tag">#${escapeAttr(t)}</span>`).join('');
    const tagsBlock = tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : '';

    const periodStatus = getEventPeriodStatus(event);

    const card = document.createElement('article');
    card.className = `card is-interactive ${periodStatus.cardClass}`;
    card.addEventListener('click', (e) => {
      if (e.target.closest('button, a')) return;
      openContentWindow(event._id);
    });
    card.innerHTML = `
      <div class="card-media">
        ${statusBadge}
        <img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(event.title)}"
             onerror="this.src='/images/Basic_Event_Image.png'">
        ${periodStatus.overlayHtml}
      </div>
      <div class="card-body">
        <div class="card-head">
          <h3 class="card-title">${escapeAttr(event.title)}</h3>
          <div class="card-chips">${chips}</div>
        </div>
        <div class="card-meta">
          <div class="meta-item">${ICONS.cal}<span>${formatEventDate(event.date)}</span></div>
          <div class="meta-item">${ICONS.clock}<span>${escapeAttr(event.startTime)} - ${escapeAttr(event.endTime)}</span></div>
          <div class="meta-item full">${ICONS.pin}<span class="place-text">${escapeAttr(event.place)}</span>${placeActions(event.place)}</div>
          <div class="meta-item">${ICONS.users}<span>${approvedCount}/${event.participants}명</span></div>
          <div class="meta-item">${ICONS.won}<span>${formatFee(event)}</span></div>
        </div>
        ${tagsBlock}
        ${periodStatus.bodyCountdownHtml}
        <div class="card-actions">
          <button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();openContentWindow('${event._id}')">상세 보기</button>
          ${applyButton}
          ${deleteBtn}
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  updatePaginationControls(filtered.length);
  startCountdownTicker();
}

function getEventPeriodStatus(event) {
  const empty = { cardClass: '', overlayHtml: '', bodyCountdownHtml: '' };
  if (!event || !event.applicationStartAt) return empty;

  const now = Date.now();
  const startTs = new Date(event.applicationStartAt).getTime();
  if (isNaN(startTs)) return empty;

  if (now < startTs) {
    return {
      cardClass: 'is-app-closed',
      overlayHtml: `
        <div class="card-period-overlay">
          ${ICONS.lock}
          <div class="overlay-text">
            신청 시작까지
            <span class="period-countdown" data-deadline="${startTs}" data-type="start">${formatHMS(startTs - now)}</span>
          </div>
        </div>`,
      bodyCountdownHtml: ''
    };
  }

  const confTs = event.confirmationDeadlineAt ? new Date(event.confirmationDeadlineAt).getTime() : null;
  if (confTs && !isNaN(confTs) && now < confTs) {
    return {
      cardClass: '',
      overlayHtml: '',
      bodyCountdownHtml: `
        <div class="card-period-countdown">
          <span class="cpc-label">확정 마감까지</span>
          <span class="period-countdown cpc-time" data-deadline="${confTs}" data-type="conf">${formatHMS(confTs - now)}</span>
        </div>`
    };
  }

  return empty;
}

function formatHMS(diffMs) {
  if (diffMs <= 0) return 'D-0 00:00';
  const totalSec = Math.floor(diffMs / 1000);
  if (totalSec < 60) return `${totalSec}초`;
  const days = Math.floor(totalSec / 86400);
  const remainingSec = totalSec % 86400;
  const hours = Math.floor(remainingSec / 3600);
  const minutes = Math.floor((remainingSec % 3600) / 60);
  const pad = (n) => String(n).padStart(2, '0');
  return `D-${days} ${pad(hours)}:${pad(minutes)}`;
}

let _countdownInterval = null;
function startCountdownTicker() {
  if (_countdownInterval) clearInterval(_countdownInterval);

  const tick = () => {
    const elements = document.querySelectorAll('.period-countdown');
    if (elements.length === 0) {
      if (_countdownInterval) {
        clearInterval(_countdownInterval);
        _countdownInterval = null;
      }
      return;
    }

    const now = Date.now();
    let needsRefresh = false;
    elements.forEach(el => {
      const deadlineMs = parseInt(el.dataset.deadline, 10);
      if (isNaN(deadlineMs)) return;
      const remaining = deadlineMs - now;
      if (remaining <= 0) {
        el.textContent = 'D-0 00:00';
        needsRefresh = true;
      } else {
        el.textContent = formatHMS(remaining);
      }
    });

    if (needsRefresh) {
      clearInterval(_countdownInterval);
      _countdownInterval = null;
      setTimeout(() => { if (typeof fetchEvents === 'function') fetchEvents(); }, 800);
    }
  };

  tick();
  _countdownInterval = setInterval(tick, 1000);
}

function updatePaginationControls(totalCount) {
  const count = typeof totalCount === 'number' ? totalCount : getFilteredEvents().length;
  const totalPages = Math.ceil(count / eventsPerPage);
  const prevButton = document.getElementById('prev-page');
  const nextButton = document.getElementById('next-page');
  const pageInfo = document.getElementById('page-info');

  if (prevButton) prevButton.disabled = currentPage <= 1;
  if (nextButton) nextButton.disabled = currentPage >= totalPages || totalPages === 0;
  if (pageInfo)   pageInfo.textContent = `${currentPage} / ${Math.max(totalPages, 1)}`;
}

/* =========================================================================
   6) 액션 (상세 이동 / 신청 / 취소 / 삭제)
   ========================================================================= */

async function openContentWindow(eventId) {
  try {
    window.location.href = `additional-info.html?id=${eventId}`;
  } catch (error) {
    console.error('Error opening event content window:', error);
  }
}

async function applyForEvent(eventId) {
  const targetEvent = (allEvents || []).find(e => String(e._id || e.id) === String(eventId));
  const isLightning = targetEvent ? !!targetEvent.isLightning : false;

  const agreed = typeof window.confirmEventApplication === 'function'
    ? await window.confirmEventApplication({ isLightning })
    : confirm(isLightning
        ? '번개주최 신청 즉시 참가 확정됩니다. 완료 후 번개 인증을 제출해 주세요.'
        : '참가 확정 후에는 참가비 환불이 불가능하며, 취소 시 경고가 부여될 수 있습니다.');
  if (!agreed) return;

  try {
    const response = await fetch(`/events/${eventId}/apply`, { method: 'POST' });
    if (response.ok) {
      const data = await response.json();
      alert(data.message || '신청이 완료되었습니다.');
      fetchEvents();
    } else {
      const error = await response.json();
      alert(`신청 실패: ${error.message}`);
    }
  } catch (error) {
    console.error('Error applying for event:', error);
    alert('네트워크 오류로 이벤트 신청을 처리하지 못했습니다.');
  }
}

async function cancelApplication(eventId) {
  const isConfirmed = confirm('신청을 취소하시겠습니까?\n참가 확정 후 취소 시 환불이 불가능하며 경고가 부여될 수 있습니다.');
  if (!isConfirmed) return;

  try {
    const response = await fetch(`/events/${eventId}/cancel-application`, { method: 'POST' });
    const result = await response.json();
    alert(result.message);
    fetchEvents();
  } catch (error) {
    console.error('Error canceling application:', error);
    alert('네트워크 오류로 신청 취소를 처리하지 못했습니다.');
  }
}

async function requestCancellation(eventId) {
  const ok = confirm('참가 확정 상태입니다. 담당 운영진에게 취소를 요청하시겠습니까?\n환불 및 경고 여부는 담당 운영진 안내를 따릅니다.');
  if (!ok) return;

  try {
    const response = await fetch(`/events/${eventId}/request-cancellation`, { method: 'POST' });
    const result = await response.json();
    alert(result.message || (response.ok ? '취소 요청을 보냈습니다.' : '취소 요청에 실패했습니다.'));
    if (response.ok) fetchEvents();
  } catch (error) {
    console.error('Error requesting cancellation:', error);
    alert('네트워크 오류로 취소 요청을 보내지 못했습니다.');
  }
}

async function cancelEvent(eventId) {
  try {
    const response = await fetch(`/events/${eventId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    });

    if (response.ok) {
      alert('이벤트가 삭제되었습니다.');
      fetchEvents();
    } else {
      const errorData = await response.json();
      alert('이벤트 삭제 실패: ' + errorData.message);
    }
  } catch (error) {
    console.error('Error deleting event:', error);
    alert('네트워크 오류로 이벤트를 삭제하지 못했습니다.');
  }
}

async function handleCancelEvent(eventId, eventCreator) {
  try {
    const userResponse = await fetch('/user/info');
    const currentUser = await userResponse.json();

    if (currentUser.role === 'admin' || (currentUser.role === 'officer' && eventCreator === currentUser.id)) {
      if (confirm('이벤트를 삭제하시겠습니까?')) {
        await cancelEvent(eventId);
      }
    } else {
      alert('이벤트를 삭제할 권한이 없습니다.');
    }
  } catch (error) {
    console.error('Error checking role or canceling event:', error);
    alert('권한 확인 중 오류가 발생했습니다.');
  }
}

/* =========================================================================
   7) DOM Ready
   ========================================================================= */

document.addEventListener('DOMContentLoaded', () => {
  readUrlState();

  const teamFilterGroup = document.getElementById('events-team-filter');
  if (teamFilterGroup) {
    teamFilterGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.team-filter-btn');
      if (!btn) return;
      activeTeamFilter = btn.getAttribute('data-team-filter') || 'all';
      currentPage = 1;
      syncTeamFilterButtons();
      writeUrlState();
      displayCurrentPage(cachedCurrentUser);
    });
  }

  const prev = document.getElementById('prev-page');
  const next = document.getElementById('next-page');
  if (prev) {
    prev.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        writeUrlState();
        displayCurrentPage(cachedCurrentUser);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }
  if (next) {
    next.addEventListener('click', () => {
      const totalPages = Math.ceil(getFilteredEvents().length / eventsPerPage);
      if (currentPage < totalPages) {
        currentPage++;
        writeUrlState();
        displayCurrentPage(cachedCurrentUser);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  fetchEvents();
});
