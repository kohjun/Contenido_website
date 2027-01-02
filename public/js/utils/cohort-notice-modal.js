// public/js/utils/cohort-notice-modal.js
// 2027년 3기 기수별 활동 가능/불가 안내 모달 (웹페이지 방문 시 자동 노출)
(function () {
  if (window.__cohortNoticeModalLoaded) return;
  window.__cohortNoticeModalLoaded = true;

  const NOTICE_CONFIG = {
    seasonId: '2027_q1_3rd',
    cohortLabel: '3기',
    activityPeriod: '2027년 1월 ~ 6월 (1분기)',
    feeText: '20,000원',
    depositPeriod: '1월 2일 ~ 1월 9일',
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

      /* 페이지 전역 button/h2/p/ul 스타일 오염 완전 차단 */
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
        line-height: 1.2;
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
        background: rgba(8, 28, 59, 0.58);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100010;
        padding: 16px;
        opacity: 0;
        overscroll-behavior: contain;
        transition: opacity 220ms ease;
      }

      .cn-overlay.show {
        opacity: 1;
      }

      .cn-overlay .cn-card {
        width: 100%;
        max-width: 400px;
        background: var(--c-surface, #FFFFFF);
        border: 1px solid var(--c-border, #DCE7F5);
        border-radius: 24px;
        box-shadow: 0 24px 54px rgba(8, 28, 59, 0.28);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        translate: 0 18px;
        scale: 0.96;
        transition: translate 280ms var(--ease-spring, cubic-bezier(0.34, 1.56, 0.64, 1)),
                    scale 280ms var(--ease-spring, cubic-bezier(0.34, 1.56, 0.64, 1));
      }

      .cn-overlay.show .cn-card {
        translate: 0 0;
        scale: 1;
      }

      .cn-overlay .cn-header {
        position: relative;
        padding: 22px 54px 20px 22px;
        background: linear-gradient(135deg, #0A84FE 0%, #0068D6 100%);
        color: #FFFFFF;
        text-align: left;
      }

      .cn-overlay .cn-header.is-expired {
        background: linear-gradient(135deg, #1E3A5F 0%, #0B2A5B 100%);
      }

      .cn-overlay .cn-badge-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
      }

      .cn-overlay .cn-badge {
        display: inline-flex;
        align-items: center;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.2);
        color: #FFFFFF;
        letter-spacing: 0.01em;
        line-height: 1.2;
      }

      .cn-overlay .cn-title {
        margin: 0;
        padding: 0;
        border: none;
        font-size: 1.15rem;
        font-weight: 700;
        line-height: 1.42;
        color: #FFFFFF;
        text-align: left;
        text-wrap: balance;
      }

      .cn-overlay .cn-close {
        position: absolute;
        top: 16px;
        right: 16px;
        width: 32px;
        height: 32px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.2);
        color: #FFFFFF;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background-color 150ms ease, scale 150ms ease;
      }

      .cn-overlay .cn-close:hover {
        background: rgba(255, 255, 255, 0.34);
        scale: 1.05;
      }

      .cn-overlay .cn-body {
        padding: 20px 22px 18px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        max-height: min(64vh, 480px);
        overflow-y: auto;
        text-align: left;
      }

      .cn-overlay .cn-desc {
        margin: 0;
        font-size: 0.88rem;
        line-height: 1.65;
        color: var(--ink-700, #2E3F54);
        text-align: left;
      }

      .cn-overlay .cn-desc strong {
        color: var(--brand-900, #0B2A5B);
      }

      .cn-overlay .cn-info-box {
        background: var(--brand-50, #EEF6FF);
        border: 1px solid var(--brand-200, #B4D9FF);
        border-radius: 16px;
        padding: 15px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .cn-overlay .cn-info-box.is-expired {
        background: #F4F7FB;
        border-color: #D6E2F0;
      }

      .cn-overlay .cn-info-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-size: 0.85rem;
      }

      .cn-overlay .cn-info-label {
        color: var(--ink-600, #516278);
        font-weight: 600;
        flex-shrink: 0;
      }

      .cn-overlay .cn-info-value {
        color: var(--brand-900, #0B2A5B);
        font-weight: 700;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }

      .cn-overlay .cn-info-value.is-accent {
        color: var(--brand-600, #0068D6);
      }

      .cn-overlay .cn-info-value.is-expired-text {
        color: #B91C1C;
      }

      .cn-overlay .cn-account-box {
        margin-top: 2px;
        padding-top: 12px;
        border-top: 1px dashed var(--brand-200, #B4D9FF);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .cn-overlay .cn-account-meta {
        display: flex;
        flex-direction: column;
        gap: 3px;
        flex: 1;
        min-width: 0;
      }

      .cn-overlay .cn-account-bank {
        font-size: 0.76rem;
        color: var(--ink-600, #516278);
        font-weight: 600;
        white-space: nowrap;
      }

      .cn-overlay .cn-account-num {
        font-size: 1rem;
        font-weight: 700;
        color: var(--brand-900, #0B2A5B);
        letter-spacing: 0.02em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      .cn-overlay .cn-copy-btn {
        flex-shrink: 0;
        width: auto;
        padding: 8px 13px;
        border-radius: 10px;
        border: 1.5px solid var(--brand-300, #80BEFF);
        background: #FFFFFF;
        color: var(--brand-600, #0068D6);
        font-size: 0.78rem;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
      }

      .cn-overlay .cn-copy-btn:hover {
        background: var(--brand-500, #0A84FE);
        border-color: var(--brand-500, #0A84FE);
        color: #FFFFFF;
      }

      .cn-overlay .cn-copy-btn.copied {
        background: #0E9F6E;
        border-color: #0E9F6E;
        color: #FFFFFF;
      }

      .cn-overlay .cn-notes {
        margin: 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 0.78rem;
        line-height: 1.55;
        color: var(--ink-500, #64748B);
      }

      .cn-overlay .cn-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 20px 16px;
        border-top: 1px solid var(--c-border-subtle, #EAF1FA);
        background: #FAFDFE;
      }

      .cn-overlay .cn-dismiss-today {
        width: auto;
        border: none;
        background: transparent;
        color: var(--ink-500, #64748B);
        font-size: 0.82rem;
        font-weight: 600;
        padding: 8px 4px;
        white-space: nowrap;
        cursor: pointer;
        transition: color 150ms ease;
      }

      .cn-overlay .cn-dismiss-today:hover {
        color: var(--brand-900, #0B2A5B);
      }

      .cn-overlay .cn-confirm-btn {
        width: auto;
        min-width: 92px;
        padding: 10px 22px;
        border: none;
        border-radius: 12px;
        background: linear-gradient(135deg, #2B9BFF 0%, #0A84FE 100%);
        color: #FFFFFF;
        font-size: 0.88rem;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
        box-shadow: 0 6px 14px rgba(10, 132, 254, 0.24);
        transition: transform 150ms ease, box-shadow 150ms ease;
      }

      .cn-overlay .cn-confirm-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 8px 18px rgba(10, 132, 254, 0.32);
      }

      .cn-overlay .cn-confirm-btn.is-expired {
        background: var(--brand-900, #0B2A5B);
        box-shadow: 0 6px 14px rgba(11, 42, 91, 0.22);
      }

      @media (prefers-reduced-motion: reduce) {
        .cn-overlay, .cn-card, .cn-close, .cn-confirm-btn {
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function copyToClipboard(text, btn) {
    const done = () => {
      const prev = btn.textContent;
      btn.textContent = '복사됨 ✓';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove('copied');
      }, 1800);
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

    const closeSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';

    if (isEligible) {
      const extraNote = user.cohortStatusCode === 'final_term'
        ? '<li>• 2기 부원은 이번 3기(2027년 1월 ~ 6월)까지 활동이 가능합니다.</li>'
        : '';

      overlay.innerHTML = `
        <div class="cn-card">
          <div class="cn-header">
            <div class="cn-badge-row">
              <span class="cn-badge">2027 ${NOTICE_CONFIG.cohortLabel} 활동 안내</span>
              <span class="cn-badge">${generation} · 활동 가능</span>
            </div>
            <h2 class="cn-title" id="cn-modal-title">${displayName}님, 다음 기수(${NOTICE_CONFIG.cohortLabel}) 활동이 가능합니다!</h2>
            <button type="button" class="cn-close" id="cn-close-btn" aria-label="닫기">${closeSvg}</button>
          </div>
          <div class="cn-body">
            <p class="cn-desc">
              안녕하세요, 콘테니도입니다.<br>
              <strong>${displayName}</strong>님은 이번 <strong>${NOTICE_CONFIG.cohortLabel} 활동 가능 대상자</strong>입니다. 아래 활동 기간과 회비 입금 안내를 확인해 주세요.
            </p>
            <div class="cn-info-box">
              <div class="cn-info-row">
                <span class="cn-info-label">활동 기간</span>
                <span class="cn-info-value">${NOTICE_CONFIG.activityPeriod}</span>
              </div>
              <div class="cn-info-row">
                <span class="cn-info-label">회비</span>
                <span class="cn-info-value is-accent">${NOTICE_CONFIG.feeText}</span>
              </div>
              <div class="cn-info-row">
                <span class="cn-info-label">입금 기간</span>
                <span class="cn-info-value">${NOTICE_CONFIG.depositPeriod}</span>
              </div>
              <div class="cn-account-box">
                <div class="cn-account-meta">
                  <span class="cn-account-bank">입금 계좌 (${NOTICE_CONFIG.bankName})</span>
                  <span class="cn-account-num">${NOTICE_CONFIG.accountNumber}</span>
                </div>
                <button type="button" class="cn-copy-btn" id="cn-copy-account">계좌 복사</button>
              </div>
            </div>
            <ul class="cn-notes">
              ${extraNote}
              <li>• 본인 확인을 위해 반드시 <strong>본인 실명</strong>으로 입금해 주세요.</li>
              <li>• 입금 기간(${NOTICE_CONFIG.depositPeriod}) 내 미입금 시 활동이 제한될 수 있습니다.</li>
            </ul>
          </div>
          <div class="cn-footer">
            <button type="button" class="cn-dismiss-today" id="cn-dismiss-today">오늘 하루 보지 않기</button>
            <button type="button" class="cn-confirm-btn" id="cn-confirm-btn">확인</button>
          </div>
        </div>
      `;
    } else {
      overlay.innerHTML = `
        <div class="cn-card">
          <div class="cn-header is-expired">
            <div class="cn-badge-row">
              <span class="cn-badge">2027 ${NOTICE_CONFIG.cohortLabel} 활동 안내</span>
              <span class="cn-badge">${generation} · 활동 만료</span>
            </div>
            <h2 class="cn-title" id="cn-modal-title">${displayName}님, 활동 기간이 만료되었습니다</h2>
            <button type="button" class="cn-close" id="cn-close-btn" aria-label="닫기">${closeSvg}</button>
          </div>
          <div class="cn-body">
            <p class="cn-desc">
              그동안 콘테니도와 함께해 주셔서 진심으로 감사합니다.<br>
              2027년 기수제 운영 기준에 따라 <strong>${displayName}</strong>님(${generation})은 활동 가능 기간이 종료되어 <strong>이번 ${NOTICE_CONFIG.cohortLabel}(${NOTICE_CONFIG.activityPeriod}) 일반 활동 참여가 어렵습니다.</strong>
            </p>
            <div class="cn-info-box is-expired">
              <div class="cn-info-row">
                <span class="cn-info-label">현재 기수</span>
                <span class="cn-info-value">${generation}</span>
              </div>
              <div class="cn-info-row">
                <span class="cn-info-label">활동 상태</span>
                <span class="cn-info-value is-expired-text">${statusLabel}</span>
              </div>
            </div>
            <ul class="cn-notes">
              <li>• 그동안 함께 만들어 주신 소중한 시간에 깊이 감사드립니다.</li>
              <li>• 기수 정보 오류 또는 문의 사항이 있으시면 운영진에게 연락해 주세요.</li>
            </ul>
          </div>
          <div class="cn-footer">
            <button type="button" class="cn-dismiss-today" id="cn-dismiss-today">오늘 하루 보지 않기</button>
            <button type="button" class="cn-confirm-btn is-expired" id="cn-confirm-btn">확인</button>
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
      setTimeout(() => overlay.remove(), 220);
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

      // 운영진/관리자/서포터즈(예외 대상)는 활동 만료·회비 안내 모달 제외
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
