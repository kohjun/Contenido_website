/* =====================================================================
   apply-confirm.js — 이벤트 신청 약관 동의 모달
   ===================================================================== */
(function () {
  if (window.confirmEventApplication) return;

  const STYLE_ID = 'apply-confirm-style';
  const MODAL_ID = 'apply-confirm-modal';

  function injectStyleOnce() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .ac-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.44);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        opacity: 0;
        pointer-events: none;
        transition: opacity 160ms ease;
        padding: 18px;
        overscroll-behavior: contain;
        font-family: var(--ff-base, 'GmarketSansMedium', system-ui, sans-serif);
      }
      .ac-overlay.is-open { opacity: 1; pointer-events: auto; }

      .ac-modal {
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-radius: 20px;
        width: 100%;
        max-width: 440px;
        max-height: 90dvh;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16);
      }

      .ac-head {
        padding: 20px 22px 14px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.07);
        background: #FFFFFF;
      }
      .ac-head h3 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        color: #0F172A;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .ac-head-ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #0A84FE;
        flex-shrink: 0;
      }

      .ac-body {
        padding: 18px 22px;
        overflow-y: auto;
        overscroll-behavior: contain;
        flex: 1;
        color: #334155;
      }
      .ac-terms {
        background: #F4F7FA;
        border-radius: 12px;
        padding: 14px 16px;
        margin-bottom: 14px;
      }
      .ac-terms ul {
        margin: 0;
        padding-left: 16px;
        font-size: 0.85rem;
        color: #334155;
        line-height: 1.65;
      }
      .ac-terms ul li { margin-bottom: 5px; }
      .ac-terms ul li:last-child { margin-bottom: 0; }
      .ac-terms ul li strong {
        color: #0F172A;
        font-weight: 700;
      }
      .ac-terms a {
        color: #0A84FE;
        text-decoration: underline;
        text-underline-offset: 2px;
      }

      .ac-agree {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 14px;
        border: 1px solid rgba(15, 23, 42, 0.12);
        border-radius: 12px;
        cursor: pointer;
        transition: border-color 140ms ease, background-color 140ms ease;
        background: #FFFFFF;
      }
      .ac-agree:hover {
        border-color: rgba(15, 23, 42, 0.24);
        background: #F8FAFC;
      }
      .ac-agree.is-checked {
        border-color: #0A84FE;
        background: #F2F8FF;
      }
      .ac-agree input[type="checkbox"] {
        width: 18px;
        height: 18px;
        margin: 0;
        accent-color: #0A84FE;
        cursor: pointer;
        flex-shrink: 0;
      }
      .ac-agree label {
        flex: 1;
        font-size: 0.87rem;
        color: #0F172A;
        cursor: pointer;
        line-height: 1.4;
        font-weight: 600;
      }

      .ac-foot {
        display: flex;
        gap: 8px;
        padding: 14px 22px 18px;
        border-top: 1px solid rgba(15, 23, 42, 0.07);
        background: #FFFFFF;
      }
      .ac-btn {
        flex: 1;
        padding: 11px 14px;
        border: 1px solid transparent;
        border-radius: 10px;
        font-size: 0.9rem;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
      }
      .ac-btn.cancel {
        background: #FFFFFF;
        color: #334155;
        border-color: rgba(15, 23, 42, 0.14);
      }
      .ac-btn.cancel:hover {
        background: #F8FAFC;
        border-color: rgba(15, 23, 42, 0.24);
        color: #0F172A;
      }
      .ac-btn.confirm {
        background: #0A84FE;
        color: #FFFFFF;
      }
      .ac-btn.confirm:hover:not(:disabled) {
        background: #006FE0;
      }
      .ac-btn.confirm:disabled {
        background: #E2E8F0;
        color: #94A3B8;
        cursor: not-allowed;
      }

      @media (max-width: 480px) {
        .ac-modal { border-radius: 16px; max-width: calc(100vw - 28px); }
        .ac-head, .ac-body { padding-left: 18px; padding-right: 18px; }
        .ac-foot { padding: 12px 18px 16px; }
      }
    `;
    document.head.appendChild(style);
  }

  function injectMarkupOnce() {
    if (document.getElementById(MODAL_ID)) return;
    const div = document.createElement('div');
    div.id = MODAL_ID;
    div.className = 'ac-overlay';
    div.innerHTML = `
      <div class="ac-modal" role="dialog" aria-modal="true" aria-labelledby="ac-title">
        <div class="ac-head">
          <h3 id="ac-title">
            <span class="ac-head-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            </span>
            <span>이벤트 신청 약관 동의</span>
          </h3>
        </div>
        <div class="ac-body">
          <div class="ac-terms">
            <ul>
              <li><strong>참가 확정 후</strong>에는 참가비 환불이 불가능합니다.</li>
              <li><strong>참가 확정 후 취소</strong> 시 운영규정에 따라 경고가 부여될 수 있습니다.</li>
              <li>대타 섭외 또는 인사팀 승인 시 경고가 면제됩니다.</li>
              <li>자세한 기준은 <a href="/rules.html" target="_blank" rel="noopener">동아리 규칙</a>을 확인하세요.</li>
            </ul>
          </div>
          <div class="ac-agree" id="ac-agree-wrap">
            <input type="checkbox" id="ac-agree-cb">
            <label for="ac-agree-cb">위 내용을 확인했으며 동의합니다.</label>
          </div>
        </div>
        <div class="ac-foot">
          <button type="button" class="ac-btn cancel" id="ac-cancel">취소</button>
          <button type="button" class="ac-btn confirm" id="ac-confirm" disabled>이벤트 신청</button>
        </div>
      </div>
    `;
    document.body.appendChild(div);
  }

  function init() {
    injectStyleOnce();
    injectMarkupOnce();
  }

  window.confirmEventApplication = function () {
    init();

    return new Promise((resolve) => {
      const overlay = document.getElementById(MODAL_ID);
      const cb = document.getElementById('ac-agree-cb');
      const wrap = document.getElementById('ac-agree-wrap');
      const confirmBtn = document.getElementById('ac-confirm');
      const cancelBtn = document.getElementById('ac-cancel');

      cb.checked = false;
      wrap.classList.remove('is-checked');
      confirmBtn.disabled = true;

      const onChange = () => {
        wrap.classList.toggle('is-checked', cb.checked);
        confirmBtn.disabled = !cb.checked;
      };
      const onWrapClick = (e) => {
        if (e.target !== cb && e.target.tagName !== 'LABEL') {
          cb.checked = !cb.checked;
          onChange();
        }
      };
      const onConfirm = () => { cleanup(); resolve(true); };
      const onCancel = () => { cleanup(); resolve(false); };
      const onOverlayClick = (e) => { if (e.target === overlay) onCancel(); };
      const onKey = (e) => { if (e.key === 'Escape') onCancel(); };

      function cleanup() {
        overlay.classList.remove('is-open');
        cb.removeEventListener('change', onChange);
        wrap.removeEventListener('click', onWrapClick);
        confirmBtn.removeEventListener('click', onConfirm);
        cancelBtn.removeEventListener('click', onCancel);
        overlay.removeEventListener('click', onOverlayClick);
        document.removeEventListener('keydown', onKey);
      }

      cb.addEventListener('change', onChange);
      wrap.addEventListener('click', onWrapClick);
      confirmBtn.addEventListener('click', onConfirm);
      cancelBtn.addEventListener('click', onCancel);
      overlay.addEventListener('click', onOverlayClick);
      document.addEventListener('keydown', onKey);

      overlay.classList.add('is-open');
      setTimeout(() => cb.focus(), 140);
    });
  };
})();
