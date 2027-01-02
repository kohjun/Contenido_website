/* =====================================================================
   invitation-modal.js — 이벤트 지인 초대장 생성 & 공유 모달
   ===================================================================== */
(function () {
  if (window.showInvitationModal) return;

  const STYLE_ID = 'invitation-modal-style';
  const MODAL_ID = 'invitation-modal-overlay';

  function injectStyleOnce() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .inv-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.44);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100000;
        opacity: 0;
        pointer-events: none;
        overscroll-behavior: contain;
        transition: opacity 160ms ease;
        padding: 18px;
        font-family: var(--ff-base, 'GmarketSansMedium', system-ui, sans-serif);
      }
      .inv-overlay.is-open { opacity: 1; pointer-events: auto; }

      .inv-card {
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-radius: 20px;
        width: 100%;
        max-width: 420px;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        position: relative;
        color: #0F172A;
      }

      .inv-header {
        background: #FFFFFF;
        color: #0F172A;
        padding: 20px 52px 14px 20px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.07);
        position: relative;
      }
      .inv-header h3 {
        margin: 0;
        font-size: 1.08rem;
        font-weight: 700;
        line-height: 1.35;
        letter-spacing: -0.02em;
        color: #0F172A;
      }

      .inv-close-btn {
        position: absolute;
        top: 16px;
        right: 16px;
        background: transparent;
        border: none;
        width: 30px;
        height: 30px;
        border-radius: 8px;
        color: #64748B;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .inv-close-btn:hover { background: #F1F5F9; color: #0F172A; }

      .inv-body {
        padding: 18px 20px 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .inv-info-box {
        background: #F4F7FA;
        border-radius: 12px;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .inv-info-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        font-size: 0.85rem;
      }
      .inv-info-label {
        color: #64748B;
        font-weight: 500;
        flex-shrink: 0;
      }
      .inv-info-val {
        color: #0F172A;
        font-weight: 700;
        text-align: right;
        font-variant-numeric: tabular-nums;
        word-break: keep-all;
      }

      .inv-link-input {
        width: 100%;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(15, 23, 42, 0.12);
        font-size: 0.8rem;
        background: #F8FAFC;
        color: #475569;
        outline: none;
      }
      .inv-link-input:focus {
        border-color: #0A84FE;
      }

      .inv-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .inv-btn {
        padding: 11px 14px;
        border: 1px solid transparent;
        border-radius: 10px;
        font-size: 0.88rem;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
        text-align: center;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
      }
      .inv-btn-copy {
        background: #FFFFFF;
        color: #0F172A;
        border-color: rgba(15, 23, 42, 0.14);
      }
      .inv-btn-copy:hover {
        background: #F8FAFC;
        border-color: rgba(15, 23, 42, 0.24);
      }
      .inv-btn-copy.is-copied {
        background: #0F172A;
        color: #FFFFFF;
        border-color: #0F172A;
      }
      .inv-btn-share {
        background: #0A84FE;
        color: #FFFFFF;
      }
      .inv-btn-share:hover { background: #006FE0; }

      @media (max-width: 420px) {
        .inv-actions { grid-template-columns: 1fr; }
      }
    `;
    document.head.appendChild(style);
  }

  let activeCleanup = null;

  function showInvitationModal(eventData, inviterUser, inviteToken) {
    injectStyleOnce();
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    let overlay = document.getElementById(MODAL_ID);
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = MODAL_ID;
      overlay.className = 'inv-overlay';
      document.body.appendChild(overlay);
    }

    const title = eventData.title || '이벤트';
    const d = eventData.date ? new Date(eventData.date) : null;
    const days = '일월화수목금토';
    const dateStr = d && !isNaN(d)
      ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${days[d.getDay()]})`
      : '-';
    const timeStr = `${eventData.startTime || ''} - ${eventData.endTime || ''}`;
    const placeStr = eventData.place || '추후 공지';
    const feeStr = eventData.participation_fee ? `${eventData.participation_fee.toLocaleString()}원` : '무료';

    const inviterName = inviterUser.name || inviterUser.displayName || '부원';
    const digits = String(inviterUser.phonenumber || '').replace(/[^0-9]/g, '');
    const phoneTail = digits.length >= 4 ? digits.slice(-4) : digits;
    const inviterLabel = `${inviterName} (${phoneTail})`;

    const inviteUrl = `${window.location.origin}/invite.html?id=${eventData._id}&invite=${inviteToken}`;

    const closeSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    const copySvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    const shareSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';

    overlay.innerHTML = `
      <div class="inv-card" role="dialog" aria-modal="true">
        <div class="inv-header">
          <h3>${escapeHtml(title)}</h3>
          <button type="button" class="inv-close-btn" id="inv-close" aria-label="닫기">${closeSvg}</button>
        </div>
        <div class="inv-body">
          <div class="inv-info-box">
            <div class="inv-info-row">
              <span class="inv-info-label">초대 부원</span>
              <span class="inv-info-val">${escapeHtml(inviterLabel)}</span>
            </div>
            <div class="inv-info-row">
              <span class="inv-info-label">일시</span>
              <span class="inv-info-val">${escapeHtml(dateStr)} ${escapeHtml(timeStr)}</span>
            </div>
            <div class="inv-info-row">
              <span class="inv-info-label">장소</span>
              <span class="inv-info-val">${escapeHtml(placeStr)}</span>
            </div>
            <div class="inv-info-row">
              <span class="inv-info-label">참가비</span>
              <span class="inv-info-val">${escapeHtml(feeStr)}</span>
            </div>
          </div>
          <input type="text" class="inv-link-input" id="inv-link-text" value="${escapeHtml(inviteUrl)}" readonly aria-label="초대장 링크">
          <div class="inv-actions">
            <button type="button" class="inv-btn inv-btn-copy" id="inv-btn-copy">${copySvg}<span>링크 복사</span></button>
            <button type="button" class="inv-btn inv-btn-share" id="inv-btn-share">${shareSvg}<span>초대장 공유</span></button>
          </div>
        </div>
      </div>
    `;

    overlay.classList.add('is-open');

    const closeBtn = document.getElementById('inv-close');
    const copyBtn = document.getElementById('inv-btn-copy');
    const shareBtn = document.getElementById('inv-btn-share');
    const linkInput = document.getElementById('inv-link-text');

    const close = () => {
      overlay.classList.remove('is-open');
      if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }
    };

    const onOverlayClick = (e) => { if (e.target === overlay) close(); };
    const onKeyDown = (e) => { if (e.key === 'Escape') close(); };

    activeCleanup = () => {
      overlay.removeEventListener('click', onOverlayClick);
      document.removeEventListener('keydown', onKeyDown);
    };

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeyDown);

    const showCopiedInline = () => {
      const span = copyBtn.querySelector('span');
      if (span) span.textContent = '복사됨';
      copyBtn.classList.add('is-copied');
      setTimeout(() => {
        if (span) span.textContent = '링크 복사';
        copyBtn.classList.remove('is-copied');
      }, 1500);
    };

    copyBtn.addEventListener('click', () => {
      if (linkInput) {
        linkInput.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inviteUrl).then(showCopiedInline).catch(() => {
            document.execCommand('copy');
            showCopiedInline();
          });
        } else {
          document.execCommand('copy');
          showCopiedInline();
        }
      }
    });

    shareBtn.addEventListener('click', () => {
      const coverImageUrl = 'https://contenido.kr/images/invitation_cover.png';
      if (window.Kakao && typeof Kakao.isInitialized === 'function' && Kakao.isInitialized()) {
        try {
          Kakao.Share.sendDefault({
            objectType: 'feed',
            content: {
              title: `[콘테니도 초대장] ${title}`,
              description: `${inviterLabel}님이 [${title}] 이벤트에 초대를 보냈습니다. 링크를 눌러 참가 신청을 완료해 주세요.`,
              imageUrl: coverImageUrl,
              imageWidth: 1200,
              imageHeight: 630,
              link: { mobileWebUrl: inviteUrl, webUrl: inviteUrl }
            },
            buttons: [
              {
                title: '초대장 확인 및 신청',
                link: { mobileWebUrl: inviteUrl, webUrl: inviteUrl }
              }
            ]
          });
          return;
        } catch (e) {
          console.error('Kakao share error:', e);
        }
      }

      if (navigator.share) {
        navigator.share({
          title: `[콘테니도 초대장] ${title}`,
          text: `${inviterLabel}님이 [${title}] 이벤트에 초대했습니다.`,
          url: inviteUrl
        }).catch(() => {});
      } else {
        copyBtn.click();
      }
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  window.showInvitationModal = showInvitationModal;
})();
