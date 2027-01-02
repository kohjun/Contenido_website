// public/js/utils/cohort-notice-modal.js
// 2027년 3기 기수별 활동 가능/불가 안내 모달
(function () {
  if (window.__cohortNoticeModalLoaded) return;
  window.__cohortNoticeModalLoaded = true;

  const NOTICE_CONFIG = {
    seasonId: '2027_q1_3rd',
    cohortLabel: '3기',
    activityPeriod: '2027.01 - 2027.06 (1분기)',
    feeText: '20,000원',
    depositPeriod: '2027.01.02 - 2027.01.09',
    bankName: '카카오뱅크',
    accountNumber: '79423468471'
  };

  function getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectStyles() {
    if (document.getElementById('cohort-notice-modal-styles')) return;
    const style = document.createElement('style');
    style.id = 'cohort-notice-modal-styles';
    style.textContent = `
      .cn-overlay, .cn-overlay * {
        box-sizing: border-box;
        font-family: var(--ff-base, 'GmarketSansMedium', system-ui, -apple-system, sans-serif);
        word-break: keep-all;
        overflow-wrap: break-word;
      }

      .cn-overlay button {
        width: auto;
        min-width: 0;
        min-height: 0;
        height: auto;
        margin: 0;
        padding: 0;
        flex: none;
        background: transparent;
        border: none;
        box-shadow: none;
        transform: none;
        line-height: 1.25;
      }

      .cn-overlay h2,
      .cn-overlay p,
      .cn-overlay ul,
      .cn-overlay li {
        margin: 0;
        padding: 0;
        border: none;
        background: transparent;
        text-align: left;
        box-shadow: none;
      }

      .cn-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.44);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100010;
        padding: 16px;
        opacity: 0;
        overscroll-behavior: contain;
        transition: opacity 160ms ease;
      }
      .cn-overlay.show { opacity: 1; }

      .cn-overlay .cn-card {
        width: 100%;
        max-width: 400px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-radius: 20px;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16);
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }

      .cn-overlay .cn-header {
        position: relative;
        padding: 20px 52px 12px 20px;
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .cn-overlay .cn-title {
        font-size: 1.1rem;
        font-weight: 700;
        line-height: 1.35;
        color: #0F172A;
        letter-spacing: -0.02em;
      }

      .cn-overlay .cn-status-exc {
        display: inline-flex;
        align-items: center;
        padding: 3px 8px;
        border-radius: 6px;
        font-size: 0.72rem;
        font-weight: 700;
        background: #FEF2F2;
        color: #B91C1C;
        white-space: nowrap;
        flex-shrink: 0;
      }

      .cn-overlay .cn-close {
        position: absolute;
        top: 16px;
        right: 16px;
        width: 30px;
        height: 30px;
        border-radius: 8px;
        background: transparent;
        color: #64748B;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .cn-overlay .cn-close:hover {
        background: #F1F5F9;
        color: #0F172A;
      }

      .cn-overlay .cn-body {
        padding: 4px 20px 18px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        max-height: min(64vh, 480px);
        overflow-y: auto;
      }

      .cn-overlay .cn-desc {
        font-size: 0.875rem;
        line-height: 1.55;
        color: #475569;
      }
      .cn-overlay .cn-desc strong {
        color: #0F172A;
        font-weight: 700;
      }

      /* Matched nested corner: card 20px - padding 8px => 12px, no nested border */
      .cn-overlay .cn-info-box {
        background: #F4F7FA;
        border-radius: 12px;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .cn-overlay .cn-info-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-size: 0.85rem;
      }

      .cn-overlay .cn-info-label {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        color: #64748B;
        font-weight: 500;
        flex-shrink: 0;
      }
      .cn-overlay .cn-info-label svg {
        color: #64748B;
        flex-shrink: 0;
      }

      .cn-overlay .cn-info-value {
        color: #0F172A;
        font-weight: 700;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .cn-overlay .cn-info-value.is-accent {
        color: #0A84FE;
      }
      .cn-overlay .cn-info-value.is-expired-text {
        color: #DC2626;
      }

      .cn-overlay .cn-account-box {
        margin-top: 2px;
        padding-top: 12px;
        border-top: 1px solid rgba(15, 23, 42, 0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .cn-overlay .cn-account-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
        min-width: 0;
      }

      .cn-overlay .cn-account-bank {
        font-size: 0.75rem;
        color: #64748B;
        font-weight: 500;
      }

      .cn-overlay .cn-account-num {
        font-size: 0.98rem;
        font-weight: 700;
        color: #0F172A;
        letter-spacing: 0.02em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      .cn-overlay .cn-copy-btn {
        flex-shrink: 0;
        padding: 7px 12px;
        border-radius: 8px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        background: #FFFFFF;
        color: #0F172A;
        font-size: 0.78rem;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
      }
      .cn-overlay .cn-copy-btn:hover {
        background: #F8FAFC;
        border-color: rgba(15, 23, 42, 0.24);
      }
      .cn-overlay .cn-copy-btn.copied {
        background: #0F172A;
        border-color: #0F172A;
        color: #FFFFFF;
      }

      .cn-overlay .cn-notes {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 0.78rem;
        line-height: 1.5;
        color: #64748B;
      }
      .cn-overlay .cn-notes strong {
        color: #334155;
        font-weight: 600;
      }

      .cn-overlay .cn-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 20px 18px;
        border-top: 1px solid rgba(15, 23, 42, 0.07);
        background: #FFFFFF;
      }

      .cn-overlay .cn-dismiss-today {
        color: #64748B;
        font-size: 0.82rem;
        font-weight: 500;
        padding: 8px 4px;
        white-space: nowrap;
        cursor: pointer;
        transition: color 140ms ease;
      }
      .cn-overlay .cn-dismiss-today:hover { color: #0F172A; }

      .cn-overlay .cn-confirm-btn {
        min-width: 88px;
        padding: 10px 20px;
        border-radius: 10px;
        background: #0A84FE;
        color: #FFFFFF;
        font-size: 0.875rem;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .cn-overlay .cn-confirm-btn:hover { background: #006FE0; }

      .cn-overlay .cn-confirm-btn.is-expired {
        background: #0F172A;
      }
      .cn-overlay .cn-confirm-btn.is-expired:hover {
        background: #1E293B;
      }

      @media (prefers-reduced-motion: reduce) {
        .cn-overlay { transition: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function copyToClipboard(text, btn) {
    const done = () => {
      const prev = btn.textContent;
      btn.textContent = '복사됨';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove('copied');
      }, 1600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      cb();
    } catch (_) {}
    ta.remove();
  }

  function renderModal(user, { sessionKey, todayDismissKey }) {
    if (window.ContenidoModalGuard && !window.ContenidoModalGuard.acquire('cohort-notice')) {
      return;
    }

    injectStyles();

    const existing = document.getElementById('cohort-notice-overlay');
    if (existing) existing.remove();

    const isEligible = user.cohortEligible !== false;
    const displayName = escapeHtml(user.name || user.displayName || '회원');
    const generation = escapeHtml(user.generation || '-');
    const statusLabel = escapeHtml(user.cohortStatusLabel || (isEligible ? '활동 가능' : '활동 기간 만료'));

    const overlay = document.createElement('div');
    overlay.id = 'cohort-notice-overlay';
    overlay.className = 'cn-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'cn-modal-title');

    const closeSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
    const calSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    const cardSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>';
    const clockSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>';
    const userSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';

    if (isEligible) {
      const extraNote = user.cohortStatusCode === 'final_term'
        ? '<li>2기 부원은 3기(2027년 6월)까지 활동합니다.</li>'
        : '';

      overlay.innerHTML = `
        <div class="cn-card">
          <div class="cn-header">
            <h2 class="cn-title" id="cn-modal-title">2027 ${NOTICE_CONFIG.cohortLabel} 활동 및 회비 안내</h2>
            <button type="button" class="cn-close" id="cn-close-btn" aria-label="닫기">${closeSvg}</button>
          </div>
          <div class="cn-body">
            <p class="cn-desc">
              <strong>${displayName}</strong>님(${generation})은 ${NOTICE_CONFIG.cohortLabel} 활동 대상입니다. 기간 내 회비를 입금해 주세요.
            </p>
            <div class="cn-info-box">
              <div class="cn-info-row">
                <span class="cn-info-label">${calSvg}<span>활동 기간</span></span>
                <span class="cn-info-value">${NOTICE_CONFIG.activityPeriod}</span>
              </div>
              <div class="cn-info-row">
                <span class="cn-info-label">${cardSvg}<span>회비</span></span>
                <span class="cn-info-value is-accent">${NOTICE_CONFIG.feeText}</span>
              </div>
              <div class="cn-info-row">
                <span class="cn-info-label">${clockSvg}<span>입금 기간</span></span>
                <span class="cn-info-value">${NOTICE_CONFIG.depositPeriod}</span>
              </div>
              <div class="cn-account-box">
                <div class="cn-account-meta">
                  <span class="cn-account-bank">${NOTICE_CONFIG.bankName}</span>
                  <span class="cn-account-num">${NOTICE_CONFIG.accountNumber}</span>
                </div>
                <button type="button" class="cn-copy-btn" id="cn-copy-account">계좌 복사</button>
              </div>
            </div>
            <ul class="cn-notes">
              ${extraNote}
              <li>본인 확인을 위해 <strong>본인 실명</strong>으로 입금해 주세요.</li>
              <li>입금 기간 내 미입금 시 활동이 제한됩니다.</li>
            </ul>
          </div>
          <div class="cn-footer">
            <button type="button" class="cn-dismiss-today" id="cn-dismiss-today">오늘 하루 보지 않기</button>
            <button type="button" class="cn-confirm-btn" id="cn-confirm-btn">닫기</button>
          </div>
        </div>
      `;
    } else {
      overlay.innerHTML = `
        <div class="cn-card">
          <div class="cn-header">
            <h2 class="cn-title" id="cn-modal-title">활동 기간 만료 안내</h2>
            <span class="cn-status-exc">만료</span>
            <button type="button" class="cn-close" id="cn-close-btn" aria-label="닫기">${closeSvg}</button>
          </div>
          <div class="cn-body">
            <p class="cn-desc">
              <strong>${displayName}</strong>님(${generation})은 활동 기간이 종료되어 ${NOTICE_CONFIG.cohortLabel} 일반 활동 참여가 어렵습니다.
            </p>
            <div class="cn-info-box">
              <div class="cn-info-row">
                <span class="cn-info-label">${userSvg}<span>현재 기수</span></span>
                <span class="cn-info-value">${generation}</span>
              </div>
              <div class="cn-info-row">
                <span class="cn-info-label">${clockSvg}<span>활동 상태</span></span>
                <span class="cn-info-value is-expired-text">${statusLabel}</span>
              </div>
            </div>
            <ul class="cn-notes">
              <li>기수 정보 오류나 문의는 운영진에게 연락해 주세요.</li>
            </ul>
          </div>
          <div class="cn-footer">
            <button type="button" class="cn-dismiss-today" id="cn-dismiss-today">오늘 하루 보지 않기</button>
            <button type="button" class="cn-confirm-btn is-expired" id="cn-confirm-btn">닫기</button>
          </div>
        </div>
      `;
    }

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));

    const close = (dismissToday) => {
      if (dismissToday) {
        try { localStorage.setItem(todayDismissKey, getTodayKey()); } catch (_) {}
      }
      try { sessionStorage.setItem(sessionKey, '1'); } catch (_) {}
      overlay.classList.remove('show');
      document.removeEventListener('keydown', onKeyDown);
      if (window.ContenidoModalGuard) {
        window.ContenidoModalGuard.release('cohort-notice');
      }
      setTimeout(() => overlay.remove(), 170);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') close(false);
    };

    document.addEventListener('keydown', onKeyDown);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(false);
    });

    const closeBtn = overlay.querySelector('#cn-close-btn');
    const confirmBtn = overlay.querySelector('#cn-confirm-btn');
    const dismissTodayBtn = overlay.querySelector('#cn-dismiss-today');
    const copyBtn = overlay.querySelector('#cn-copy-account');

    if (closeBtn) closeBtn.addEventListener('click', () => close(false));
    if (confirmBtn) confirmBtn.addEventListener('click', () => close(false));
    if (dismissTodayBtn) dismissTodayBtn.addEventListener('click', () => close(true));
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        copyToClipboard(NOTICE_CONFIG.accountNumber, copyBtn);
      });
    }
  }

  async function initCohortNoticeModal({ force = false, previewMode = null } = {}) {
    try {
      const urlPreview = new URLSearchParams(window.location.search).get('previewCohort');
      const mode = previewMode || (urlPreview === 'eligible' || urlPreview === 'expired' ? urlPreview : null);

      if (mode) {
        const mockUser = mode === 'expired'
          ? {
              id: 'preview',
              name: '홍길동',
              generation: '1기',
              cohortEligible: false,
              cohortIsExempt: false,
              cohortStatusCode: 'expired',
              cohortStatusLabel: '활동 불가 (1기 만료)'
            }
          : {
              id: 'preview',
              name: '홍길동',
              generation: '2기',
              cohortEligible: true,
              cohortIsExempt: false,
              cohortStatusCode: 'final_term',
              cohortStatusLabel: '활동 가능 (3기까지)'
            };
        renderModal(mockUser, {
          sessionKey: 'cn_preview_session',
          todayDismissKey: 'cn_preview_dismiss'
        });
        return;
      }

      const res = await fetch('/user/info_database', { credentials: 'include' });
      if (!res.ok) return;

      const user = await res.json();
      if (!user || !user.id) return;
      if (!user.is2027Reform) return;

      if (user.cohortIsExempt && !force) return;

      const uid = String(user.id);
      const statusTag = user.cohortEligible === false ? 'expired' : 'eligible';
      const sessionKey = `cn_seen_${NOTICE_CONFIG.seasonId}_${uid}_${statusTag}`;
      const todayDismissKey = `cn_dismiss_${NOTICE_CONFIG.seasonId}_${uid}_${statusTag}`;

      if (!force) {
        try {
          if (localStorage.getItem(todayDismissKey) === getTodayKey()) return;
          if (sessionStorage.getItem(sessionKey) === '1') return;
        } catch (_) {}
      }

      renderModal(user, { sessionKey, todayDismissKey });
    } catch (err) {
      console.error('[CohortNoticeModal] Failed to initialize:', err);
    }
  }

  window.showCohortNoticeModal = (mode = null) => initCohortNoticeModal({ force: true, previewMode: mode });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initCohortNoticeModal());
  } else {
    initCohortNoticeModal();
  }
})();
