document.addEventListener('DOMContentLoaded', async () => {
    const buttons = document.querySelectorAll('.rules-button');
    const v2026 = document.getElementById('rules-version-2026');
    const v2027 = document.getElementById('rules-version-2027');
    const banner = document.getElementById('rules-2027-banner');
    const bannerText = document.getElementById('rules-2027-banner-text');
    const toggleBtn = document.getElementById('toggle-2027-rules-btn');

    let is2027Active = new Date() >= new Date('2027-01-01T00:00:00+09:00');
    try {
        const res = await fetch('/user/system-config');
        if (res.ok) {
            const cfg = await res.json();
            if (typeof cfg.is2027Reform === 'boolean') {
                is2027Active = cfg.is2027Reform;
            }
        }
    } catch (e) {
        // fallback to client date
    }

    let showing2027 = is2027Active;
    let activeTab = 'club-rules';

    function renderVersion() {
        if (v2026) v2026.style.display = showing2027 ? 'none' : '';
        if (v2027) v2027.style.display = showing2027 ? '' : 'none';

        if (banner) {
            if (is2027Active) {
                banner.style.display = 'none';
            } else {
                banner.style.display = 'flex';
                if (bannerText) {
                    bannerText.innerHTML = showing2027
                        ? '👀 <strong>2027년 1월 1일 적용 예정</strong> 개편 회칙 및 수칙을 미리보고 있습니다.'
                        : '📢 <strong>2027년 1월 1일</strong>부터 2027 시스템 개편 회칙 및 수칙이 자동 적용됩니다.';
                }
                if (toggleBtn) {
                    toggleBtn.textContent = showing2027 ? '현행(2026) 회칙 보기' : '2027 개편 회칙 미리보기';
                }
            }
        }
        activateTab(activeTab);
    }

    function activateTab(targetBase) {
        activeTab = targetBase;
        buttons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.target === targetBase);
        });

        const container = showing2027 ? v2027 : v2026;
        if (!container) return;
        container.querySelectorAll('.rules-section').forEach(sec => sec.classList.remove('active'));
        const targetId = showing2027 ? `${targetBase}-2027` : targetBase;
        const targetEl = document.getElementById(targetId);
        if (targetEl) targetEl.classList.add('active');
    }

    buttons.forEach(button => {
        button.addEventListener('click', () => {
            activateTab(button.dataset.target);
        });
    });

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            showing2027 = !showing2027;
            renderVersion();
        });
    }

    renderVersion();
});
