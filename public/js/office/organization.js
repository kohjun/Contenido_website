class OrganizationChart {
    static isEditMode = false;
    static dragData = null;
    static pendingChanges = [];
    static is2027Reform = new Date() >= new Date('2026-12-28T00:00:00+09:00');

    static getProfileImageHtml(user) {
        const secureProfileImage = user.profileImage?.replace('http://', 'https://') || '/images/basic_Image.png';
        return `<img src="${secureProfileImage}" class="member-avatar" alt="${user.name}" onerror="this.src='/images/basic_Image.png'">`;
    }

    static activeDeptFilter = 'all';
    static searchQuery = '';

    static async init() {
        await this.syncSystemConfig();
        this.apply2027Layout();
        this.setupFilters();
        await this.loadData();
        await this.setupEditModeButton();
    }

    static setupFilters() {
        const params = new URLSearchParams(window.location.search);
        const initDept = params.get('dept');
        const initQ = params.get('q') || '';
        const tabs = document.querySelectorAll('#org-dept-tabs .org-dept-tab');
        const validDepts = new Set(Array.from(tabs).map(t => t.dataset.dept));
        if (initDept && validDepts.has(initDept)) {
            this.activeDeptFilter = initDept;
        }
        this.searchQuery = initQ.trim().toLowerCase();

        tabs.forEach(tab => {
            const active = (tab.dataset.dept || 'all') === this.activeDeptFilter;
            tab.classList.toggle('is-active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
            tab.addEventListener('click', () => {
                this.activeDeptFilter = tab.dataset.dept || 'all';
                tabs.forEach(t => {
                    const isAct = t === tab;
                    t.classList.toggle('is-active', isAct);
                    t.setAttribute('aria-selected', isAct ? 'true' : 'false');
                });
                this.syncFilterUrl();
                this.applyFilters();
            });
        });

        const searchInput = document.getElementById('org-search-input');
        if (searchInput) {
            if (initQ) searchInput.value = initQ;
            searchInput.addEventListener('input', () => {
                this.searchQuery = searchInput.value.trim().toLowerCase();
                this.syncFilterUrl();
                this.applyFilters();
            });
        }
    }

    static syncFilterUrl() {
        const url = new URL(window.location.href);
        if (this.activeDeptFilter && this.activeDeptFilter !== 'all') {
            url.searchParams.set('dept', this.activeDeptFilter);
        } else {
            url.searchParams.delete('dept');
        }
        if (this.searchQuery) {
            url.searchParams.set('q', this.searchQuery);
        } else {
            url.searchParams.delete('q');
        }
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }

    static applyFilters() {
        const dept = this.activeDeptFilter;
        const q = this.searchQuery;
        const deptsWrap = document.querySelector('.departments');

        document.querySelectorAll('.department[data-dept-key]').forEach(el => {
            const key = el.dataset.deptKey;
            const visible = dept === 'all' || dept === key;
            el.style.display = visible ? '' : 'none';
        });

        if (deptsWrap) {
            const visibleSubDepts = Array.from(deptsWrap.querySelectorAll('.department')).filter(el => el.style.display !== 'none').length;
            deptsWrap.classList.toggle('is-single', visibleSubDepts === 1);
            deptsWrap.style.display = visibleSubDepts === 0 ? 'none' : '';
        }

        document.querySelectorAll('.member').forEach(card => {
            if (!q) {
                card.style.display = '';
                return;
            }
            const text = (card.textContent || '').toLowerCase();
            card.style.display = text.includes(q) ? '' : 'none';
        });
    }

    static async syncSystemConfig() {
        try {
            const res = await fetch('/user/system-config');
            if (res.ok) {
                const cfg = await res.json();
                if (typeof cfg.is2027Reform === 'boolean') {
                    this.is2027Reform = cfg.is2027Reform;
                }
            }
        } catch (e) {
            console.warn('[OrganizationChart] system-config 조회 실패:', e);
        }
    }

    static apply2027Layout() {
        if (!this.is2027Reform) return;

        // 회장단: 회장 1명, 부회장 1명 (정원 2명)
        const presTag = document.querySelector('.department.president .dept-tag');
        if (presTag) presTag.textContent = '회장 1, 부회장 1 (정원 2명)';

        // 운영부: 총무 1, 서기 1, 인사관리 2, 모집 1, 웹관리(미정) (5명+미정)
        const opTag = document.querySelector('.dept-operation .dept-tag');
        if (opTag) opTag.textContent = '정원 5명(+웹관리)';
        const opTeamH3 = document.querySelector('#operationTeam')?.closest('.team')?.querySelector('h3');
        if (opTeamH3) opTeamH3.innerHTML = '<span class="team-title-wrap"><span>운영팀</span><small class="team-sublabel">총무 / 서기 / 모집 / 웹</small></span><span class="member-count"></span>';
        const hrTeamH3 = document.querySelector('#HumanResourceTeam')?.closest('.team')?.querySelector('h3');
        if (hrTeamH3) hrTeamH3.innerHTML = '<span class="team-title-wrap"><span>인사팀</span><small class="team-sublabel">인사관리 2명</small></span><span class="member-count"></span>';

        // 대외협력팀: 운영부 -> 홍보부 이관
        const coopBox = document.getElementById('cooperationTeam')?.closest('.team');
        const promoTeamsWrap = document.querySelector('.dept-promotion .teams');
        if (coopBox && promoTeamsWrap) {
            promoTeamsWrap.appendChild(coopBox);
            const coopH3 = coopBox.querySelector('h3');
            if (coopH3) coopH3.innerHTML = '<span class="team-title-wrap"><span>대외협력팀</span><small class="team-sublabel">정원 1명</small></span><span class="member-count"></span>';
        }

        // 홍보부: 디자인 1, 대외협력 1, 서포터즈 1~2 (3~4명) / 영상제작팀은 스태프팀 내 통합
        const promoTag = document.querySelector('.dept-promotion .dept-tag');
        if (promoTag) promoTag.textContent = '정원 3~4명';
        const mktH3 = document.querySelector('#marketingTeam')?.closest('.team')?.querySelector('h3');
        if (mktH3) mktH3.innerHTML = '<span class="team-title-wrap"><span>홍보·서포터즈</span><small class="team-sublabel">정원 1~2명</small></span><span class="member-count"></span>';
        const dsnH3 = document.querySelector('#designTeam')?.closest('.team')?.querySelector('h3');
        if (dsnH3) dsnH3.innerHTML = '<span class="team-title-wrap"><span>디자인팀</span><small class="team-sublabel">정원 1명</small></span><span class="member-count"></span>';
        const videoBox = document.getElementById('videoTeam')?.closest('.team');
        if (videoBox) videoBox.style.display = 'none';

        // 기획부: 스태프 A팀(8~10), 스태프 B팀(8~10), 기획팀(6), 정기모임팀(8) (총 30명)
        const planTag = document.querySelector('.dept-planning .dept-tag');
        if (planTag) planTag.textContent = '정원 30명';
        const planH3 = document.querySelector('#PlanningTeam')?.closest('.team')?.querySelector('h3');
        if (planH3) planH3.innerHTML = '<span class="team-title-wrap"><span>기획팀</span><small class="team-sublabel">정원 6명</small></span><span class="member-count"></span>';
        const regH3 = document.querySelector('#regularTeam')?.closest('.team')?.querySelector('h3');
        if (regH3) regH3.innerHTML = '<span class="team-title-wrap"><span>정기모임팀</span><small class="team-sublabel">정원 8명</small></span><span class="member-count"></span>';
        const staffH3 = document.querySelector('#staffTeam')?.closest('.team')?.querySelector('h3');
        if (staffH3) staffH3.innerHTML = '<span class="team-title-wrap"><span>스태프팀</span><small class="team-sublabel">A·B팀 각 8~10명 (영상촬영 포함)</small></span><span class="member-count"></span>';
    }

    static async setupEditModeButton() {
        const header = document.getElementById('org-header-actions') || document.querySelector('.header-controls');
        if (!header || header.querySelector('.edit-btn')) return;

        // 사용자 정보 가져오기
        let userInfo;
        try {
            const res = await fetch('/user/info');
            userInfo = await res.json();
        } catch (e) {
            userInfo = null;
        }

        // 권한 체크: admin 또는 officer+HumanResourceTeam
        const canEdit = userInfo && (
            userInfo.role === 'admin' ||
            (userInfo.role === 'officer' && userInfo.team === 'HumanResourceTeam')
        );
        if (!canEdit) return;

        const editBtn = document.createElement('button');
        editBtn.className = 'btn btn-primary edit-btn';
        editBtn.textContent = '수정하기';
        header.appendChild(editBtn);

        editBtn.addEventListener('click', () => {
            OrganizationChart.toggleEditMode(true);
        });

        // 수정완료 버튼
        const doneBtn = document.createElement('button');
        doneBtn.className = 'btn btn-secondary done-btn';
        doneBtn.textContent = '수정완료';
        doneBtn.style.display = 'none';
        header.appendChild(doneBtn);

        doneBtn.addEventListener('click', async () => {
            await OrganizationChart.applyPendingChanges();
            OrganizationChart.toggleEditMode(false);
        });

        // 취소하기 버튼
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'btn btn-secondary cancel-btn';
        cancelBtn.textContent = '취소하기';
        cancelBtn.style.display = 'none';
        header.appendChild(cancelBtn);

        cancelBtn.addEventListener('click', () => {
            OrganizationChart.toggleEditMode(false);
        });
    }

    static toggleEditMode(enable) {
        this.isEditMode = enable;
        document.querySelector('.edit-btn').style.display = enable ? 'none' : '';
        document.querySelector('.done-btn').style.display = enable ? '' : 'none';
        document.querySelector('.cancel-btn').style.display = enable ? '' : 'none';

        // 멤버 카드 드래그 가능 여부
        document.querySelectorAll('.member-list .member').forEach(member => {
            member.draggable = enable;
            if (enable) {
                member.classList.add('draggable');
                member.addEventListener('dragstart', this.onDragStart);
                member.addEventListener('dragend', this.onDragEnd);
            } else {
                member.classList.remove('draggable');
                member.removeEventListener('dragstart', this.onDragStart);
                member.removeEventListener('dragend', this.onDragEnd);
            }
        });

        // 팀 영역 드롭 가능 여부
        document.querySelectorAll('.member-list').forEach(list => {
            if (enable) {
                list.addEventListener('dragover', this.onDragOver);
                list.addEventListener('drop', this.onDrop);
                list.classList.add('droppable');
            } else {
                list.removeEventListener('dragover', this.onDragOver);
                list.removeEventListener('drop', this.onDrop);
                list.classList.remove('droppable');
            }
        });

        // 수정모드 종료 시 변경사항 초기화 및 데이터 새로고침
        if (!enable) {
            this.pendingChanges = [];
            this.loadData();
        }
    }

    static onDragStart(e) {
        e.dataTransfer.effectAllowed = 'move';
        OrganizationChart.dragData = {
            userId: e.currentTarget.dataset.userId,
            fromListId: e.currentTarget.parentElement.id,
            originalElem: e.currentTarget
        };
        e.currentTarget.classList.add('dragging');
    }

    static onDragEnd(e) {
        e.currentTarget.classList.remove('dragging');
        OrganizationChart.dragData = null;
    }

    static onDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        // 같은 리스트 내에서 멤버 위로 드래그 시 시각적 표시
        const draggingElem = document.querySelector('.member.dragging');
        if (draggingElem && e.target.classList.contains('member') && e.target !== draggingElem) {
            const bounding = e.target.getBoundingClientRect();
            const offset = e.clientY - bounding.top;
            if (offset < bounding.height / 2) {
                e.target.parentNode.insertBefore(draggingElem, e.target);
            } else {
                e.target.parentNode.insertBefore(draggingElem, e.target.nextSibling);
            }
        }
    }

    static async onDrop(e) {
        e.preventDefault();
        const toListId = e.currentTarget.id;
        const { userId, fromListId, originalElem } = OrganizationChart.dragData;
        if (!userId) return;

        // 스태프팀 내 staffSubteam 이동 처리
        const staffSubteamIds = ['staff-A', 'staff-B', 'staff-C', 'staff-D', 'staff-unknown'];
        if (staffSubteamIds.includes(fromListId) && staffSubteamIds.includes(toListId)) {
            // 같은 영역 내 순서 변경만
            if (fromListId === toListId) return;

            // 멤버 DOM 이동
            const memberElem = document.querySelector(`.member[data-user-id="${userId}"]`);
            if (memberElem) {
                e.currentTarget.querySelector('.staff-subteam-list').appendChild(memberElem);
            }

            // staffSubteam 값 추출
            let newStaffSubteam = null;
            if (toListId === 'staff-A') newStaffSubteam = 'A';
            else if (toListId === 'staff-B') newStaffSubteam = 'B';
            else if (toListId === 'staff-C') newStaffSubteam = 'C';
            else if (toListId === 'staff-D') newStaffSubteam = 'D';
            else newStaffSubteam = null;

            const user = OrganizationChart.allUsers?.find(u => u.id === userId);
            if (!user) return;

            // staffSubteam이 다르면 확인 (문구 다르게)
            if (user.staffSubteam !== newStaffSubteam) {
                const msg = newStaffSubteam
                    ? `${user.name}님의 스태프팀 소속을 '${newStaffSubteam}'로 변경하시겠습니까?`
                    : `${user.name}님의 스태프팀 소속을 '미지정'으로 변경하시겠습니까?`;
                if (!confirm(msg)) {
                    // 취소 시 원래 위치로 되돌림
                    document.getElementById(fromListId).querySelector('.staff-subteam-list').appendChild(memberElem);
                    return;
                }
                // pendingChanges에 추가(중복 제거)
                OrganizationChart.pendingChanges = OrganizationChart.pendingChanges.filter(c => c.userId !== userId);
                OrganizationChart.pendingChanges.push({
                    userId,
                    staffSubteam: newStaffSubteam
                });
                // UI상에서 바로 반영
                user.staffSubteam = newStaffSubteam;
            }
            return;
        }

        // 기존: 같은 리스트(팀) 내에서 순서 변경만
        if (fromListId === toListId) {
            // 이미 onDragOver에서 DOM 이동이 되었으므로 별도 처리 불필요
            return;
        }

        // 멤버 DOM 이동 (팀 이동)
        const memberElem = document.querySelector(`.member[data-user-id="${userId}"]`);
        if (memberElem) {
            e.currentTarget.appendChild(memberElem);
        }

        // 드롭 위치의 부서/팀 정보 추출
        const teamMap = {
            operationTeam: { department: '운영부', team: 'operationTeam', role: 'officer' },
            cooperationTeam: { department: OrganizationChart.is2027Reform ? '홍보부' : '운영부', team: 'cooperationTeam', role: 'officer' },
            HumanResourceTeam: { department: '운영부', team: 'HumanResourceTeam', role: 'officer' },
            marketingTeam: { department: '홍보부', team: 'marketingTeam', role: 'officer' },
            designTeam: { department: '홍보부', team: 'designTeam', role: 'officer' },
            videoTeam: { department: '홍보부', team: 'videoTeam', role: 'officer' },
            PlanningTeam: { department: '기획부', team: 'PlanningTeam', role: 'officer' },
            regularTeam: { department: '기획부', team: 'regularTeam', role: 'officer' },
            staffTeam: { department: '기획부', team: 'staffTeam', role: 'officer' }
        };
        const targetInfo = teamMap[toListId];
        if (!targetInfo) return;

        // 현재 멤버 정보 추출
        const user = OrganizationChart.allUsers?.find(u => u.id === userId);
        if (!user) return;

        // 역할/팀이 다르면 확인
        let needRoleChange = user.role !== targetInfo.role || user.team !== targetInfo.team || user.department !== targetInfo.department;
        if (needRoleChange) {
            if (!confirm(`${user.name}님의 역할/팀을 "${targetInfo.department} - ${toListId}"로 변경하시겠습니까?`)) {
                // 취소 시 원래 위치로 되돌림
                document.getElementById(fromListId).appendChild(memberElem);
                return;
            }
        }

        // pendingChanges에 추가(중복 제거)
        OrganizationChart.pendingChanges = OrganizationChart.pendingChanges.filter(c => c.userId !== userId);
        OrganizationChart.pendingChanges.push({
            userId,
            ...targetInfo
        });

        // UI상에서 바로 반영
        user.role = targetInfo.role;
        user.team = targetInfo.team;
        user.department = targetInfo.department;
    }

    static async applyPendingChanges() {
        for (const change of this.pendingChanges) {
            try {
                // staffSubteam 변경만 있는 경우
                if (change.staffSubteam !== undefined) {
                    await fetch(`/user/update-team/${change.userId}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            team: 'staffTeam',
                            department: '기획부',
                            staffSubteam: change.staffSubteam
                        })
                    });
                    continue;
                }
                // 역할 변경
                await fetch(`/user/update-role/${change.userId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        role: change.role,
                        department: change.department,
                        team: change.team
                    })
                });
            } catch (e) {
                alert('역할/팀 변경 중 오류가 발생했습니다.');
            }
        }
        alert('변경사항이 저장되었습니다.');
        this.pendingChanges = [];
        await this.loadData();
    }

    static async loadData() {
        try {
            const response = await fetch('/user/participants/users');
            if (!response.ok) throw new Error('데이터 로드 실패');
            const users = await response.json();
            this.allUsers = users; // 드래그&드롭에서 사용

            // 기존 멤버 리스트 초기화
            document.querySelectorAll('.member-list').forEach(list => {
                list.innerHTML = '';
            });

            // admin 유저 표시
            const adminUsers = users.filter(user => user.role === 'admin');
            const adminContainer = document.getElementById('administration');
            if (adminContainer) {
                adminUsers.forEach(user => {
                    const memberDiv = document.createElement('div');
                    memberDiv.className = 'member';
                    const avatarHtml = OrganizationChart.getProfileImageHtml(user);
                    const formattedPhone = user.phonenumber ? user.phonenumber.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3') : '-';
                    memberDiv.innerHTML = `
                        <div class="member-header">
                            ${avatarHtml}
                            <div class="member-info-text">
                                <span class="name">${user.name}</span>
                                <span class="contact">${formattedPhone}</span>
                            </div>
                        </div>
                    `;
                    adminContainer.appendChild(memberDiv);
                });
            }

            // officer 유저 표시 (팀장 우선 정렬)
            const officerUsers = users.filter(user => user.role === 'officer');
            // 스태프팀 멤버 분리
            const staffTeamUsers = officerUsers.filter(user => user.team === 'staffTeam');
            const otherTeamUsers = officerUsers.filter(user => user.team !== 'staffTeam');

            // 일반 팀 처리
            const teams = [
                'operationTeam', 'cooperationTeam', 'HumanResourceTeam',
                'marketingTeam', 'designTeam', 'videoTeam',
                'PlanningTeam', 'regularTeam'
            ];
            teams.forEach(teamId => {
                const teamContainer = document.getElementById(teamId);
                if (!teamContainer) return;
                // 팀장 먼저, 그 다음 일반 멤버
                const teamMembers = otherTeamUsers.filter(u => u.team === teamId);
                const leaders = teamMembers.filter(u => u.isTeamLeader);
                const members = teamMembers.filter(u => !u.isTeamLeader);
                [...leaders, ...members].forEach(user => {
                    const memberDiv = document.createElement('div');
                    memberDiv.className = `member${user.isTeamLeader ? ' team-leader' : ''}`;
                    memberDiv.dataset.userId = user.id;
                    const avatarHtml = OrganizationChart.getProfileImageHtml(user);
                    const formattedPhone = user.phonenumber ? user.phonenumber.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3') : '-';
                    memberDiv.innerHTML = `
                        <div class="member-header">
                            ${avatarHtml}
                            <div class="member-info-text">
                                <span class="name">
                                    ${user.name}
                                    ${user.isTeamLeader ? '<span class="leader-badge">팀장</span>' : ''}
                                </span>
                                <span class="contact">${formattedPhone}</span>
                            </div>
                        </div>
                        
                        <!-- 업무 메모 섹션 -->
                        <div class="work-memo-section">
                            <div class="work-memo-display ${user.workMemo ? '' : 'is-empty'}" id="memo-display-${user.id}">
                                ${user.workMemo ? `<span class="memo-text">${user.workMemo}</span>` : ''}
                            </div>
                            <textarea 
                                class="work-memo-edit hidden" 
                                id="memo-edit-${user.id}"
                                maxlength="500"
                                placeholder="담당 업무, 주요 역할 입력"
                            >${user.workMemo || ''}</textarea>
                            
                            <div class="work-memo-actions">
                                <button 
                                    type="button"
                                    class="btn-edit-memo" 
                                    onclick="OrganizationChart.editMemo('${user.id}')"
                                >
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                    </svg>
                                    ${user.workMemo ? '메모 수정' : '메모 추가'}
                                </button>
                                <div class="memo-edit-buttons hidden" id="memo-buttons-${user.id}">
                                    <button 
                                        type="button"
                                        class="btn-save-memo" 
                                        onclick="OrganizationChart.saveMemo('${user.id}')"
                                    >
                                        저장
                                    </button>
                                    <button 
                                        type="button"
                                        class="btn-cancel-memo" 
                                        onclick="OrganizationChart.cancelMemoEdit('${user.id}')"
                                    >
                                        취소
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                    teamContainer.appendChild(memberDiv);
                });
            });

            // 스태프팀 소그룹 영역 생성 및 멤버 배치 (2027년부터 A·B·C팀, 기존 D팀 소속자가 남아있으면 호환 표시)
            const staffTeamContainer = document.getElementById('staffTeam');
            if (staffTeamContainer) {
                const hasLegacyD = staffTeamUsers.some(u => u.staffSubteam === 'D');
                const showD = !this.is2027Reform;
                staffTeamContainer.innerHTML = `
                    <div class="staff-subteam" id="staff-A">
                        <div class="staff-subteam-title">${this.is2027Reform ? '스태프 A팀 (8~10명 · 영상촬영 포함)' : 'A팀'}</div>
                        <div class="staff-subteam-list"></div>
                    </div>
                    <div class="staff-subteam" id="staff-B">
                        <div class="staff-subteam-title">${this.is2027Reform ? '스태프 B팀 (8~10명 · 영상촬영 포함)' : 'B팀'}</div>
                        <div class="staff-subteam-list"></div>
                    </div>
                    <div class="staff-subteam" id="staff-C">
                        <div class="staff-subteam-title">${this.is2027Reform ? '스태프 C팀' : 'C팀'}</div>
                        <div class="staff-subteam-list"></div>
                    </div>
                    ${(showD || hasLegacyD) ? `
                    <div class="staff-subteam" id="staff-D">
                        <div class="staff-subteam-title">D팀</div>
                        <div class="staff-subteam-list"></div>
                    </div>` : ''}
                    <div class="staff-subteam" id="staff-unknown">
                        <div class="staff-subteam-title">미지정</div>
                        <div class="staff-subteam-list"></div>
                    </div>
                `;
                // staffSubteam 값에 따라 배치
                staffTeamUsers.forEach(user => {
                    let subteamId;
                    if (user.staffSubteam === 'A') subteamId = 'staff-A';
                    else if (user.staffSubteam === 'B') subteamId = 'staff-B';
                    else if (user.staffSubteam === 'C') subteamId = 'staff-C';
                    else if (user.staffSubteam === 'D') subteamId = 'staff-D';
                    else subteamId = 'staff-unknown';
                    const subteamList = document.querySelector(`#${subteamId} .staff-subteam-list`);
                    if (subteamList) {
                        const memberDiv = document.createElement('div');
                        memberDiv.className = `member${user.isTeamLeader ? ' team-leader' : ''}`;
                        memberDiv.dataset.userId = user.id;
                        const avatarHtml = OrganizationChart.getProfileImageHtml(user);
                        const formattedPhone = user.phonenumber ? user.phonenumber.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3') : '-';
                        memberDiv.innerHTML = `
                            <div class="member-header">
                                ${avatarHtml}
                                <div class="member-info-text">
                                    <span class="name">
                                        ${user.name}
                                        ${user.isTeamLeader ? '<span class="leader-badge">팀장</span>' : ''}
                                    </span>
                                    <span class="contact">${formattedPhone}</span>
                                </div>
                            </div>
                        `;
                        subteamList.appendChild(memberDiv);
                    }
                });
            }

            // 수정모드일 때 드래그 가능하게 다시 세팅
            if (this.isEditMode) {
                this.toggleEditMode(true);
            } else if (await this.canManageLeaders()) {
                this.setupTeamLeaderEdit();
            }

            // 인원수 업데이트 및 현재 필터 재적용
            this.updateMemberCounts();
            this.applyFilters();
        } catch (error) {
            console.error('데이터 로드 중 오류:', error);
            alert('데이터를 불러오는데 실패했습니다.');
        }
    }

    static updateMemberCounts() {
        // 각 팀의 실제 멤버 인원수 업데이트 (스태프 하위 그룹 포함 정확 집계)
        document.querySelectorAll('.team').forEach(team => {
            const memberCount = team.querySelectorAll('.member-list .member').length;
            const countEl = team.querySelector('.member-count');
            if (countEl) countEl.textContent = memberCount;
        });

        // 각 부서의 인원수 업데이트
        let grandTotal = 0;
        document.querySelectorAll('.department').forEach(dept => {
            const memberCount = dept.querySelectorAll('.member-list .member').length;
            const countEl = dept.querySelector('h2 .member-count');
            if (countEl) countEl.textContent = memberCount;
            grandTotal += memberCount;
        });

        const totalBadge = document.getElementById('org-total-count');
        if (totalBadge) totalBadge.textContent = `총 ${grandTotal}명`;
    }

    static async canManageLeaders() {
        try {
            const res = await fetch('/user/info');
            const user = await res.json();
            // 관리자(admin) 또는 인사팀(HumanResourceTeam) 소속 임원(officer) 권한 체크
            return user.role === 'admin' || (user.role === 'officer' && user.team === 'HumanResourceTeam');
        } catch (e) {
            return false;
        }
    }

    static async setupTeamLeaderEdit() {
        document.querySelectorAll('.member').forEach(member => {
            member.addEventListener('contextmenu', async (e) => {
                const userId = member.dataset.userId;
                if (!userId) return; // 회장단(admin) 등 대상이 아니거나 ID가 없으면 동작 제외

                e.preventDefault();
                const nameEl = member.querySelector('.name');
                const memberName = nameEl ? nameEl.childNodes[0].textContent.trim() : '';
                const isCurrentlyLeader = member.classList.contains('team-leader');

                const action = isCurrentlyLeader ? '해제' : '지정';
                if (confirm(`${memberName}님의 팀장 ${action}을 하시겠습니까?`)) {
                    try {
                        const response = await fetch(`/user/update-team-leader/${userId}`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({ isTeamLeader: !isCurrentlyLeader })
                        });

                        if (!response.ok) {
                            throw new Error('팀장 상태 업데이트 실패');
                        }

                        // 변경 성공 시 바로 UI에 반영
                        member.classList.toggle('team-leader');
                        alert(`팀장 ${action}이 완료되었습니다.`);

                        // 전체 데이터 새로고침
                        await this.loadData();
                    } catch (error) {
                        console.error('팀장 상태 업데이트 중 오류:', error);
                        alert('팀장 상태 업데이트에 실패했습니다.');
                    }
                }
            });
        });
    }
    // 메모 편집 모드 시작
    static editMemo(userId) {
        const displayEl = document.getElementById(`memo-display-${userId}`);
        const editEl = document.getElementById(`memo-edit-${userId}`);
        const editBtn = document.querySelector(`[onclick="OrganizationChart.editMemo('${userId}')"]`);
        const buttonsEl = document.getElementById(`memo-buttons-${userId}`);
        
        displayEl.classList.add('hidden');
        editEl.classList.remove('hidden');
        editBtn.classList.add('hidden');
        buttonsEl.classList.remove('hidden');
        
        editEl.focus();
        editEl.dataset.originalValue = editEl.value;
    }
    
    // 메모 편집 취소
    static cancelMemoEdit(userId) {
        const displayEl = document.getElementById(`memo-display-${userId}`);
        const editEl = document.getElementById(`memo-edit-${userId}`);
        const editBtn = document.querySelector(`[onclick="OrganizationChart.editMemo('${userId}')"]`);
        const buttonsEl = document.getElementById(`memo-buttons-${userId}`);
        
        editEl.value = editEl.dataset.originalValue || '';
        
        displayEl.classList.remove('hidden');
        editEl.classList.add('hidden');
        editBtn.classList.remove('hidden');
        buttonsEl.classList.add('hidden');
    }
    
    // 메모 저장
    static async saveMemo(userId) {
        const editEl = document.getElementById(`memo-edit-${userId}`);
        const displayEl = document.getElementById(`memo-display-${userId}`);
        const workMemo = editEl.value.trim();
        
        try {
            const response = await fetch(`/user/officers/${userId}/work-memo`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ workMemo })
            });
            
            const result = await response.json();
            
            if (result.success) {
                // UI 업데이트
                if (workMemo) {
                    displayEl.classList.remove('is-empty');
                    displayEl.innerHTML = `<span class="memo-text">${workMemo}</span>`;
                } else {
                    displayEl.classList.add('is-empty');
                    displayEl.innerHTML = '';
                }
                
                // 편집 모드 종료
                this.cancelMemoEdit(userId);
                
                // allUsers 데이터도 업데이트
                const user = this.allUsers?.find(u => u.id === userId);
                if (user) {
                    user.workMemo = workMemo;
                }
                
                alert('업무 메모가 저장되었습니다.');
                
            } else {
                alert(result.message || '저장 실패');
            }
            
        } catch (error) {
            console.error('메모 저장 오류:', error);
            alert('네트워크 오류가 발생했습니다.');
        }
    }
}

function createMemberElement(member) {
    // HTTP URL을 HTTPS로 변환
    const secureProfileImage = member.profileImage?.replace('http://', 'https://') || '/images/basic_Image.png';
    
    return `
      <div class="member">
        <img src="${secureProfileImage}" alt="Profile" 
             onerror="this.src='/images/basic_Image.png'">
        <span>${member.name}</span>
        ${member.isTeamLeader ? '<span class="leader-badge">팀장</span>' : ''}
      </div>
    `;
}

document.addEventListener('DOMContentLoaded', () => {
    OrganizationChart.init();
});
