// public/js/benefit-detail.js
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const promoId = params.get('id');

  if (!promoId) {
    showError('올바르지 않은 접근입니다. 홍보 ID가 지정되지 않았습니다.');
    return;
  }

  try {
    const response = await fetch(`/promotions/detail/${promoId}`);
    if (!response.ok) {
      if (response.status === 404) {
        showError('존재하지 않거나 만료된 혜택 이벤트입니다.');
      } else {
        showError('혜택 정보를 불러오는 중 오류가 발생했습니다.');
      }
      return;
    }

    const promo = await response.json();
    renderBenefitDetail(promo);
  } catch (error) {
    console.error('Error fetching promotion detail:', error);
    showError('서버와의 통신에 실패했습니다.');
  }
});

function renderBenefitDetail(promo) {
  // Title
  document.getElementById('benefit-title').textContent = promo.title;

  // Period
  const fmt = (v) => {
    const d = new Date(v);
    return isNaN(d.getTime()) ? '-' : `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };
  document.getElementById('benefit-period').textContent = `혜택 기간 ${fmt(promo.startDate)} - ${fmt(promo.endDate)}`;

  // Image
  const imgEl = document.getElementById('benefit-image');
  if (promo.imageUrl) {
    imgEl.src = promo.imageUrl;
    imgEl.alt = promo.title;
  } else {
    imgEl.src = '/images/Basic_Event_Image.png';
  }

  // Content body
  const contentEl = document.getElementById('benefit-content-body');
  contentEl.innerHTML = promo.benefitDetail;

  // CTA Section
  const ctaSection = document.getElementById('benefit-cta-section');
  const ctaLinkBtn = document.getElementById('btn-cta-link');
  const ctaDesc = document.getElementById('cta-event-desc');

  if (promo.targetEventId) {
    const event = promo.targetEventId;
    ctaDesc.innerHTML = `<strong>${escapeHtml(event.title)}</strong> 이벤트 참가 대상 혜택입니다.`;
    ctaLinkBtn.textContent = '이벤트 보기';
    ctaLinkBtn.onclick = () => {
      window.location.href = `/additional-info.html?id=${event._id || event.id}`;
    };
    ctaSection.style.display = 'block';
  } else if (promo.linkUrl && promo.linkUrl.trim()) {
    const targetUrl = promo.linkUrl.trim();
    ctaDesc.textContent = '연결된 페이지에서 상세 내용을 확인할 수 있습니다.';
    ctaLinkBtn.textContent = '상세 페이지 열기';
    ctaLinkBtn.onclick = () => {
      if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = targetUrl;
      }
    };
    ctaSection.style.display = 'block';
  } else {
    ctaDesc.textContent = '진행 중인 이벤트를 확인할 수 있습니다.';
    ctaLinkBtn.textContent = '이벤트 목록 보기';
    ctaLinkBtn.onclick = () => {
      window.location.href = `/events.html`;
    };
    ctaSection.style.display = 'block';
  }
}

function showError(msg) {
  const mainEl = document.querySelector('.benefit-main');
  if (mainEl) {
    mainEl.innerHTML = `
      <div class="placeholder-text" style="color: #DC2626; padding: 48px 0; font-size: 0.95rem;">
        ${escapeHtml(msg)}
      </div>
    `;
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
