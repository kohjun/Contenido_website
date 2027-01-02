// public/js/utils/promotion-modal.js
(async function () {
  try {
    // Do not overlap with previewCohort or another active modal (Part 1 #3: Never nest modals)
    const previewCohort = new URLSearchParams(window.location.search).get('previewCohort');
    if (previewCohort === 'eligible' || previewCohort === 'expired') return;

    const response = await fetch('/promotions/active');
    if (!response.ok) return;

    const promos = await response.json();
    if (!promos || promos.length === 0) return;

    const dismissKey = 'dismiss_promotion_all';
    const dismissVal = localStorage.getItem(dismissKey);
    if (dismissVal) {
      const dismissTime = parseInt(dismissVal, 10);
      const latestPromoTime = Math.max(...promos.map((p) => new Date(p.updatedAt || p.createdAt || 0).getTime()));

      if (!isNaN(dismissTime) && dismissTime >= latestPromoTime) {
        const dismissDate = new Date(dismissTime);
        const now = new Date();
        if (dismissDate.toDateString() === now.toDateString()) {
          return;
        } else {
          localStorage.removeItem(dismissKey);
        }
      }
    }

    if (document.getElementById('cohort-notice-overlay')) return;
    if (window.ContenidoModalGuard && !window.ContenidoModalGuard.acquire('promotion')) return;

    injectStyles();
    createPromoModal(promos, dismissKey);
  } catch (error) {
    console.error('[PromotionModal] Failed to load active promotions:', error);
  }

  function injectStyles() {
    if (document.getElementById('promo-modal-styles')) return;

    const style = document.createElement('style');
    style.id = 'promo-modal-styles';
    style.textContent = `
      .promo-entry-overlay, .promo-entry-overlay * {
        box-sizing: border-box;
        font-family: var(--ff-base, 'GmarketSansMedium', system-ui, sans-serif);
      }

      .promo-entry-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.44);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100000;
        padding: 16px;
        opacity: 0;
        overscroll-behavior: contain;
        transition: opacity 160ms ease;
      }
      .promo-entry-overlay.show { opacity: 1; }

      .promo-entry-card {
        background: #FFFFFF;
        border-radius: 20px;
        width: 100%;
        max-width: 372px;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        border: 1px solid rgba(15, 23, 42, 0.1);
        position: relative;
        margin: auto;
      }

      .promo-carousel-container {
        position: relative;
        width: 100%;
        overflow: hidden;
      }

      .promo-carousel-wrapper {
        display: flex;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
      }
      .promo-carousel-wrapper::-webkit-scrollbar { display: none; }

      .promo-slide {
        flex: 0 0 100%;
        width: 100%;
        scroll-snap-align: start;
        display: flex;
        flex-direction: column;
      }

      .promo-entry-header {
        padding: 16px 48px 14px 20px;
        display: flex;
        align-items: center;
        border-bottom: 1px solid rgba(15, 23, 42, 0.07);
        background: #FFFFFF;
        position: relative;
        width: 100%;
      }

      .promo-entry-header h3 {
        margin: 0;
        padding: 0;
        font-size: 0.98rem;
        font-weight: 700;
        color: #0F172A;
        line-height: 1.35;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        width: 100%;
      }

      .promo-entry-close-btn {
        position: absolute;
        top: 50%;
        right: 12px;
        translate: 0 -50%;
        background: transparent;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        color: #64748B;
        width: 30px;
        height: 30px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        z-index: 10;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .promo-entry-close-btn:hover {
        background: #F1F5F9;
        color: #0F172A;
      }

      .promo-entry-body {
        cursor: pointer;
        width: 100%;
        aspect-ratio: 1 / 1;
        overflow: hidden;
        background-color: #F4F7FA;
        position: relative;
      }
      .promo-entry-body img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }

      .promo-entry-footer {
        padding: 14px 18px;
        display: flex;
        justify-content: center;
        background: #FFFFFF;
        border-top: 1px solid rgba(15, 23, 42, 0.07);
      }

      .btn-promo-action {
        width: 100%;
        padding: 12px 16px;
        border-radius: 10px;
        border: none;
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
        text-align: center;
        transition: background-color 140ms ease;
      }
      .btn-promo-action.benefit {
        background: #0A84FE;
        color: #FFFFFF;
      }
      .btn-promo-action.benefit:hover { background: #006FE0; }

      .promo-nav-btn {
        position: absolute;
        top: calc(50% + 4px);
        translate: 0 -50%;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.94);
        border: 1px solid rgba(15, 23, 42, 0.12);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        z-index: 10;
        color: #0F172A;
        transition: background-color 140ms ease, border-color 140ms ease;
      }
      .promo-nav-btn:hover {
        background: #FFFFFF;
        border-color: rgba(15, 23, 42, 0.25);
      }
      .promo-nav-btn.prev { left: 10px; }
      .promo-nav-btn.next { right: 10px; }

      .promo-indicators {
        display: flex;
        justify-content: center;
        gap: 6px;
        padding: 10px 0 4px;
        background: #FFFFFF;
      }

      .promo-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background-color: rgba(15, 23, 42, 0.18);
        cursor: pointer;
        transition: width 160ms ease, background-color 160ms ease;
      }
      .promo-dot.active {
        background-color: #0A84FE;
        width: 18px;
      }

      .promo-entry-bottom-bar {
        padding: 11px 18px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.82rem;
        color: #64748B;
        background: #F8FAFC;
        border-top: 1px solid rgba(15, 23, 42, 0.07);
        width: 100%;
        gap: 12px;
      }

      .dismiss-today-label {
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        user-select: none;
        font-weight: 500;
        white-space: nowrap;
        font-size: 0.82rem;
        line-height: 1;
      }
      .dismiss-today-label input {
        cursor: pointer;
        margin: 0;
        width: 15px;
        height: 15px;
        accent-color: #0A84FE;
      }

      .btn-close-text {
        background: none;
        border: none;
        color: #475569;
        cursor: pointer;
        font-weight: 600;
        padding: 6px 8px;
        border-radius: 6px;
        white-space: nowrap;
        font-size: 0.82rem;
        line-height: 1;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .btn-close-text:hover {
        background-color: #E2E8F0;
        color: #0F172A;
      }

      @media (max-width: 600px) {
        .promo-entry-card { max-width: 344px; border-radius: 16px; }
        .promo-entry-header { padding: 13px 44px 13px 16px; }
        .promo-entry-header h3 { font-size: 0.92rem; }
        .promo-entry-footer { padding: 12px 14px; }
        .promo-entry-bottom-bar { padding: 11px 14px; font-size: 0.78rem; }
      }
    `;
    document.head.appendChild(style);
  }

  function createPromoModal(promos, dismissKey) {
    const overlay = document.createElement('div');
    overlay.className = 'promo-entry-overlay';
    overlay.id = 'promo-entry-modal';

    const card = document.createElement('div');
    card.className = 'promo-entry-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');

    const container = document.createElement('div');
    container.className = 'promo-carousel-container';

    const wrapper = document.createElement('div');
    wrapper.className = 'promo-carousel-wrapper';

    const closeSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    const prevSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
    const nextSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';

    promos.forEach((promo) => {
      const slide = document.createElement('div');
      slide.className = 'promo-slide';
      slide.innerHTML = `
        <div class="promo-entry-header">
          <h3>${escapeHtml(promo.title)}</h3>
          <button type="button" class="promo-entry-close-btn" data-close="true" aria-label="닫기">${closeSvg}</button>
        </div>
        <div class="promo-entry-body" data-action="benefit" data-id="${promo._id}">
          <img src="${promo.imageUrl}" alt="${escapeHtml(promo.title)}" onerror="this.src='/images/Basic_Event_Image.png'">
        </div>
        <div class="promo-entry-footer">
          <button type="button" class="btn-promo-action benefit" data-action="benefit" data-id="${promo._id}">혜택 확인</button>
        </div>
      `;
      wrapper.appendChild(slide);
    });

    container.appendChild(wrapper);

    if (promos.length > 1) {
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'promo-nav-btn prev';
      prevBtn.setAttribute('aria-label', '이전');
      prevBtn.innerHTML = prevSvg;

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'promo-nav-btn next';
      nextBtn.setAttribute('aria-label', '다음');
      nextBtn.innerHTML = nextSvg;

      container.appendChild(prevBtn);
      container.appendChild(nextBtn);

      const indicators = document.createElement('div');
      indicators.className = 'promo-indicators';
      promos.forEach((_, idx) => {
        const dot = document.createElement('span');
        dot.className = `promo-dot ${idx === 0 ? 'active' : ''}`;
        dot.addEventListener('click', () => {
          wrapper.scrollTo({ left: wrapper.clientWidth * idx, behavior: 'smooth' });
        });
        indicators.appendChild(dot);
      });
      container.appendChild(indicators);

      prevBtn.addEventListener('click', () => {
        const newIndex = Math.max(0, Math.round(wrapper.scrollLeft / wrapper.clientWidth) - 1);
        wrapper.scrollTo({ left: wrapper.clientWidth * newIndex, behavior: 'smooth' });
      });

      nextBtn.addEventListener('click', () => {
        const newIndex = Math.min(promos.length - 1, Math.round(wrapper.scrollLeft / wrapper.clientWidth) + 1);
        wrapper.scrollTo({ left: wrapper.clientWidth * newIndex, behavior: 'smooth' });
      });

      wrapper.addEventListener('scroll', () => {
        const index = Math.round(wrapper.scrollLeft / wrapper.clientWidth);
        indicators.querySelectorAll('.promo-dot').forEach((dot, dIdx) => {
          dot.classList.toggle('active', dIdx === index);
        });
      });
    }

    card.appendChild(container);

    const bottomBar = document.createElement('div');
    bottomBar.className = 'promo-entry-bottom-bar';
    bottomBar.innerHTML = `
      <label class="dismiss-today-label">
        <input type="checkbox" id="promo-dismiss-today"> 오늘 하루 보지 않기
      </label>
      <button type="button" class="btn-close-text" id="promo-close-btn">닫기</button>
    `;
    card.appendChild(bottomBar);
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => overlay.classList.add('show'));

    const onEsc = (e) => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', onEsc);

    const closeModal = () => {
      document.removeEventListener('keydown', onEsc);
      const dismissChk = document.getElementById('promo-dismiss-today');
      if (dismissChk && dismissChk.checked) {
        localStorage.setItem(dismissKey, Date.now().toString());
      }
      if (window.ContenidoModalGuard) {
        window.ContenidoModalGuard.release('promotion');
      }
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 180);
    };

    document.getElementById('promo-close-btn').addEventListener('click', closeModal);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close="true"]')) {
        closeModal();
        return;
      }
      const benefitBtn = e.target.closest('[data-action="benefit"]');
      if (benefitBtn) {
        const id = benefitBtn.getAttribute('data-id');
        closeModal();
        window.location.href = `/benefit-detail.html?id=${id}`;
        return;
      }
      const eventBtn = e.target.closest('[data-action="event"]');
      if (eventBtn) {
        const url = eventBtn.getAttribute('data-url');
        closeModal();
        window.location.href = url;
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
})();
