// routes/user/participation.js
// 회원 목록 조회 + 활성 토글 + 참여 횟수 + 일괄 처리 (HR 멤버 관리)
// (이전: routes/user.js)

const express = require('express');
const router = express.Router();
const authenticateToken = require('../../middleware/authMiddleware');
const { requireHRPermission } = require('../../middleware/roleMiddleware');
const User = require('../../models/User');
const Event = require('../../models/Event');
const GlobalSetting = require('../../models/GlobalSetting');
const Supporter = require('../../models/Supporter');
const StarterStaff = require('../../models/StarterStaff');
const {
  is2027ReformActive,
  getUserGeneration,
  getCohortEligibility,
  getSystemConfig,
  getApplicationCycleBlock
} = require('../../utils/reform2027');
const {
  parseYMD,
  getMonthlyPeriod,
  resolveApplicationWindow,
  getAutoWarningLog,
  getActiveSupporterIdSet
} = require('../../utils/autoMonthlyWarningService');

// 2027 시스템 개편 설정 공개 조회 API (프론트엔드 공용)
router.get('/system-config', (req, res) => {
  res.json(getSystemConfig(new Date()));
});

// 운영진/관리자만 (멤버 목록은 여러 오피스 페이지가 공용으로 사용 → 최소한 비공개화)
const requireStaff = (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: '로그인이 필요합니다.' });
  if (req.user.role !== 'officer' && req.user.role !== 'admin') {
    return res.status(403).json({ message: '운영진 또는 관리자만 조회할 수 있습니다.' });
  }
  next();
};

// 멤버 목록 조회 핸들러 (공유 — 이름/전화번호 등 PII 포함)
async function fetchMemberList(req, res) {
  try {
    const now = new Date();
    const reform2027 = is2027ReformActive(now);
    const supporterSet = reform2027
      ? await getActiveSupporterIdSet(now.getFullYear(), now.getMonth() + 1)
      : new Set();

    const users = await User.find({ isVerified: { $ne: false } })
      .select('displayName name participationCount profileImage status active role gender phonenumber warningCount team department preferredActivity birthDate isTeamLeader university createdAt generation staffSubteam workMemo');

    const userData = users.map(user => {
      const generation = getUserGeneration(user);
      const eligibility = getCohortEligibility(user, now, supporterSet);
      return {
        id: user._id,
        displayName: user.displayName,
        name: user.name,
        phonenumber: user.phonenumber,
        profileImage: user.profileImage || '/images/basic_Image.png',
        participationCount: user.participationCount,
        active: user.active,
        role: user.role,
        team: user.team,
        department: user.department,
        university: user.university,
        gender: user.gender || '-',
        warningCount: user.warningCount,
        preferredActivity: user.preferredActivity || '-',
        birthDate: user.birthDate,
        isTeamLeader: user.isTeamLeader,
        createdAt: user.createdAt,
        generation,
        manualGeneration: user.generation || null,
        cohortEligible: eligibility.eligible,
        cohortStatusCode: eligibility.statusCode,
        cohortStatusLabel: eligibility.statusLabel,
        staffSubteam: user.staffSubteam,
        workMemo: user.workMemo || ''
      };
    });

    res.status(200).json(userData);
  } catch (error) {
    console.error('사용자 목록 조회 중 오류 발생:', error.message);
    res.status(500).json({ message: 'Error fetching users', error: error.message });
  }
}

// 회원 기수 수동 보정 (인사팀/관리자 전용 — 빈 문자열 전송 시 가입일 자동 계산으로 복원)
router.post('/update-generation/:userId', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { userId } = req.params;
    const { generation } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '사용자를 찾을 수 없습니다.' });
    }

    const trimmed = generation != null ? String(generation).trim() : '';
    if (trimmed && !/^\d+(?:\.5)?기$/.test(trimmed)) {
      return res.status(400).json({ message: '기수 형식이 올바르지 않습니다. (예: 1기, 2기, 3기, 3.5기)' });
    }

    user.generation = trimmed || null;
    await user.save();

    res.status(200).json({
      message: trimmed ? `기수가 '${trimmed}'로 변경되었습니다.` : '기수가 가입일 기준 자동 산정으로 복원되었습니다.',
      generation: getUserGeneration(user),
      manualGeneration: user.generation
    });
  } catch (error) {
    console.error('기수 업데이트 중 오류:', error);
    res.status(500).json({ message: '기수 업데이트 중 오류가 발생했습니다.' });
  }
});

// 공용 멤버 목록 — 운영진/관리자 로그인 필수 (event-staff·finance·organization 등에서 사용). 기존 '비로그인 공개' 취약점 차단.
router.get('/participants/users', authenticateToken, requireStaff, fetchMemberList);
// 인사팀 회원관리 전용 — 인사팀 운영진 또는 관리자만 (hr.js)
router.get('/participants/hr-members', authenticateToken, requireHRPermission, fetchMemberList);

// POST
// 유저 활성 상태 토글
router.post('/toggle-active/:userId', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { userId } = req.params;
    const { active } = req.body;


    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.active = active;
    await user.save();

    res.status(200).json({ message: 'User active status updated successfully' });
  } catch (error) {
    console.error(`활성화 상태 변경 중 오류:`, error);
    res.status(500).json({ message: 'Error updating user active status' });
  }
});

// 참가 횟수 업데이트
router.post('/update-participation/:userId', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { userId } = req.params;
    const { regularCount } = req.body;


    // 유효성 검사
    if (typeof regularCount !== 'number' || regularCount < 0) {
      return res.status(400).json({ message: '유효하지 않은 참가 횟수입니다.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '사용자를 찾을 수 없습니다.' });
    }

    // 참가 횟수 업데이트
    user.participationCount.regularCount = regularCount;
    await user.save();

    res.status(200).json({
      message: '참가 횟수가 업데이트되었습니다.',
      regularCount: user.participationCount.regularCount
    });
  } catch (error) {
    console.error(`참가 횟수 업데이트 중 오류:`, error);
    res.status(500).json({ message: '참가 횟수 업데이트 중 오류가 발생했습니다.' });
  }
});

// 일괄 업데이트 (참여횟수 / 경고)
router.post('/bulk-update', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { userIds, action, amount, reason, category, targetMonth } = req.body;
    const issuedBy = req.user.id;
    const issuedByName = req.user.name;

    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: '선택된 사용자가 없습니다.' });
    }

    if (!['addParticipation', 'subtractParticipation', 'addWarning'].includes(action)) {
      return res.status(400).json({ message: '유효하지 않은 작업입니다.' });
    }

    const users = await User.find({ _id: { $in: userIds } });
    if (users.length === 0) {
      return res.status(404).json({ message: '대상 사용자를 찾을 수 없습니다.' });
    }

    let processed = 0;
    let skipped = 0;
    const errors = [];

    for (const user of users) {
      try {
        if (action === 'addParticipation') {
          const delta = Number(amount) || 1;
          if (!user.participationCount) {
            user.participationCount = { totalCount: 0, regularCount: 0 };
          }
          user.participationCount.regularCount = (user.participationCount.regularCount || 0) + delta;
          await user.save();
          processed++;
        } else if (action === 'subtractParticipation') {
          const delta = Number(amount) || 1;
          if (!user.participationCount) {
            user.participationCount = { totalCount: 0, regularCount: 0 };
          }
          user.participationCount.regularCount = Math.max(0, (user.participationCount.regularCount || 0) - delta);
          await user.save();
          processed++;
        } else if (action === 'addWarning') {
          if (!reason || reason.trim().length === 0) {
            errors.push({ userId: user._id, message: '경고 사유 누락' });
            continue;
          }
          // 스타터-스태프(스태프반) 경고 면제 처리 — 2027년 1월 1일부터 스태프반 제도 폐지
          if (!is2027ReformActive()) {
            const starterStaffDoc = await StarterStaff.findOne().lean();
            const isStarterStaff = starterStaffDoc && starterStaffDoc.memberIds.some(id => id.toString() === user._id.toString());
            if (isStarterStaff) {
              skipped++;
              continue;
            }
          }

          // 해당 월/주기 서포터즈 경고 면제 처리
          let targetY = new Date().getFullYear();
          let targetMonths = [new Date().getMonth() + 1];
          if (targetMonth && targetMonth.includes('-')) {
            const parts = targetMonth.split('-');
            targetY = parseInt(parts[0]) || targetY;
            if (parts[1].includes('~')) {
              const mParts = parts[1].split('~').map(x => parseInt(x)).filter(x => !isNaN(x));
              targetMonths = mParts;
            } else {
              targetMonths = [parseInt(parts[1]) || (new Date().getMonth() + 1)];
            }
          }
          const prevM = targetMonths[0] === 1 ? 12 : targetMonths[0] - 1;
          if (!targetMonths.includes(prevM)) targetMonths.push(prevM);

          const supporterDocs = await Supporter.find({
            year: targetY,
            month: { $in: targetMonths }
          }).lean();

          const supporterSetBulk = new Set();
          supporterDocs.forEach(doc => {
            (doc.memberIds || []).forEach(id => supporterSetBulk.add(id.toString()));
          });

          if (supporterSetBulk.has(user._id.toString())) {
            skipped++;
            continue;
          }

          // 같은 대상 월(月)에 이미 활성 경고가 있으면 중복 부여 방지
          if (targetMonth && (user.warningHistory || []).some(w => w.isActive && w.targetMonth === targetMonth)) {
            skipped++;
            continue;
          }
          const newWarning = {
            reason: reason.trim(),
            issuedBy,
            issuedByName,
            category: category || '기타',
            issuedAt: new Date(),
            targetMonth: targetMonth || null
          };
          user.warningHistory.push(newWarning);
          await user.save(); // warningCount는 pre-save 훅에서 활성 경고 수로 재계산됨
          processed++;
        }
      } catch (err) {
        console.error(`사용자 ${user._id} 일괄 업데이트 실패:`, err);
        errors.push({ userId: user._id, message: err.message });
      }
    }

    console.log(`일괄 업데이트 완료: ${action}, 처리됨 ${processed}/${users.length}, 중복제외 ${skipped}`);

    const msg = skipped > 0
      ? `${processed}명에게 적용 (이미 ${targetMonth} 경고가 있어 ${skipped}명 제외)`
      : `${processed}명에게 작업이 적용되었습니다.`;
    res.status(200).json({
      message: msg,
      processed,
      skipped,
      total: users.length,
      errors
    });
  } catch (error) {
    console.error('일괄 업데이트 중 오류:', error);
    res.status(500).json({ message: '일괄 업데이트 중 오류가 발생했습니다.' });
  }
});

// 1) 월간 신청 기간 설정 조회 API (로그인하지 않은 방문자도 events.html에서 봐야 하므로 전체 공개)
router.get('/monthly-application-period', async (req, res) => {
  try {
    const period = await getMonthlyPeriod();
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // 1-indexed
    const reform2027 = is2027ReformActive(now);
    const cycle = getApplicationCycleBlock(year, month);
    const win = resolveApplicationWindow(period, year, month);
    const autoWarningLog = reform2027 ? await getAutoWarningLog(year, month) : null;
    res.json({
      ...period,
      year,
      month,
      cycle,
      is2027Reform: reform2027,
      windowStart: win.windowStart,
      windowEnd: win.windowEnd,
      displayStart: win.displayStart,
      displayEnd: win.displayEnd,
      effectiveStartDate: win.startDate,
      effectiveEndDate: win.endDate,
      autoWarningLog
    });
  } catch (error) {
    console.error('Error fetching monthly application period:', error);
    res.status(500).json({ message: '설정 조회 중 오류가 발생했습니다.' });
  }
});

// 2) 월간 신청 기간 설정 저장 API (인사팀/관리자만)
router.post('/monthly-application-period', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { startDay, endDay, startDate, endDate } = req.body;
    const now = new Date();
    let payload;

    if (startDate && endDate) {
      const sParsed = parseYMD(startDate);
      const eParsed = parseYMD(endDate);
      if (!sParsed || !eParsed) {
        return res.status(400).json({ message: '올바른 시작 날짜와 마감 날짜를 입력해주세요. (YYYY-MM-DD)' });
      }
      const sTime = new Date(sParsed.year, sParsed.month - 1, sParsed.day).getTime();
      const eTime = new Date(eParsed.year, eParsed.month - 1, eParsed.day).getTime();
      if (sTime > eTime) {
        return res.status(400).json({ message: '시작 날짜는 마감 날짜보다 늦을 수 없습니다.' });
      }
      payload = {
        startDay: sParsed.day,
        endDay: eParsed.day,
        startDate,
        endDate,
        targetYear: now.getFullYear(),
        targetMonth: now.getMonth() + 1
      };
    } else {
      const start = parseInt(startDay);
      const end = parseInt(endDay);

      if (isNaN(start) || isNaN(end) || start < 1 || start > 31 || end < 1 || end > 31 || start > end) {
        return res.status(400).json({ message: '올바른 시작일과 마감일을 입력해주세요. (1~31일, 시작일 <= 마감일)' });
      }

      payload = {
        startDay: start,
        endDay: end,
        startDate: null,
        endDate: null,
        targetYear: now.getFullYear(),
        targetMonth: now.getMonth() + 1
      };
    }

    await GlobalSetting.findOneAndUpdate(
      { key: 'monthlyApplicationPeriod' },
      { value: payload },
      { upsert: true, new: true }
    );

    res.json({ message: '신청 기간 설정이 성공적으로 저장되었습니다.', period: payload });
  } catch (error) {
    console.error('Error saving monthly application period:', error);
    res.status(500).json({ message: '설정 저장 중 오류가 발생했습니다.' });
  }
});

// 2-1) 로그인 사용자 본인의 현재 주기(월간/2개월 완화) 신청 의무 충족 여부 조회 API
// - events.html 상단 배지용: 종료된 이벤트(isEnded: true, 예: 11월 행사)와 진행중 이벤트를 모두 포함해 서버에서 정확히 판정
router.get('/my-monthly-application-status', authenticateToken, async (req, res) => {
  try {
    const uid = String(req.user.id || req.user._id);
    const period = await getMonthlyPeriod();
    const now = new Date();
    const reform2027 = is2027ReformActive(now);
    const year = now.getFullYear();
    const currentMonthNum = now.getMonth() + 1;

    const cycle = getApplicationCycleBlock(year, currentMonthNum);
    const win = resolveApplicationWindow(period, year, currentMonthNum);
    const queryMonths = cycle.months || [currentMonthNum];

    const monthRanges = queryMonths.map(mNum => {
      const mWin = resolveApplicationWindow(period, year, mNum);
      return {
        mNum,
        start: new Date(year, mNum - 1, 1, 0, 0, 0, 0),
        nextStart: new Date(year, mNum, 1, 0, 0, 0, 0),
        wEnd: mWin.windowEnd
      };
    });

    const overallStart = monthRanges[0].start;
    const overallEnd = monthRanges[monthRanges.length - 1].nextStart;

    const eventQuery = {
      $or: [
        {
          dutyMonth: { $in: queryMonths },
          $or: [
            { dutyYear: year },
            { dutyYear: null }
          ]
        },
        {
          dutyMonth: null,
          date: { $gte: overallStart, $lt: overallEnd }
        }
      ]
    };
    if (reform2027) {
      eventQuery.isLightning = { $ne: true };
    }

    // 종료 여부(isEnded)와 무관하게 해당 주기(예: 11~12월)의 모든 이벤트를 조회
    const events = await Event.find(eventQuery)
      .select('title date appliedParticipants finalParticipants isLightning dutyMonth dutyYear applicationStartAt').lean();

    const matchedEvents = [];
    let hasApplied = false;
    let appliedOnTime = false;

    for (const ev of events) {
      const evDate = new Date(ev.date);
      const evMonthNum = (ev.dutyMonth != null) ? Number(ev.dutyMonth) : (evDate.getMonth() + 1);
      const evMonthRange = monthRanges.find(r => r.mNum === evMonthNum) || {
        wEnd: win.windowEnd,
        nextStart: new Date(year, evMonthNum, 1, 0, 0, 0, 0)
      };

      const inFinal = (ev.finalParticipants || []).some(id => String(id) === uid);
      const myEntry = (ev.appliedParticipants || []).find(p => {
        if (!p.userId || p.status === 'cancelled' || p.isGuest) return false;
        const pid = (typeof p.userId === 'object' && p.userId._id) ? p.userId._id : p.userId;
        if (String(pid) !== uid) return false;

        // 2026년 한정 번개주최이벤트: 해당 월이 이미 지났다면 해당 월 내 인증 제출 필수
        if (!reform2027 && ev.isLightning && now >= evMonthRange.nextStart) {
          if (!p.verification || !p.verification.submittedAt) return false;
          const submittedAt = new Date(p.verification.submittedAt);
          if (submittedAt >= evMonthRange.nextStart) return false;
        }
        return true;
      });

      if (inFinal || myEntry) {
        hasApplied = true;
        const customAppStart = ev.applicationStartAt ? new Date(ev.applicationStartAt) : null;
        const openedLate = customAppStart && customAppStart >= evMonthRange.wEnd;
        const at = myEntry && myEntry.appliedAt ? new Date(myEntry.appliedAt) : null;
        if (inFinal || !at || at < evMonthRange.wEnd || openedLate) {
          appliedOnTime = true;
        }
        matchedEvents.push({
          id: ev._id,
          title: ev.title,
          date: ev.date,
          effectiveMonth: evMonthNum
        });
      }
    }

    // 면제 대상 여부 확인 (운영진/관리자, 서포터즈, 2026 스타터-스태프, 마감일 이후 신규 가입)
    const me = await User.findById(uid).select('role active createdAt').lean();
    let isExempt = false;
    let exemptReason = null;

    if (me && (me.role === 'admin' || me.role === 'officer')) {
      isExempt = true;
      exemptReason = '운영진';
    } else if (me && me.createdAt && new Date(me.createdAt) >= win.exemptThreshold) {
      isExempt = true;
      exemptReason = '신규 가입 면제';
    } else {
      const supporterSet = await getActiveSupporterIdSet(year, currentMonthNum, queryMonths);
      if (supporterSet.has(uid)) {
        isExempt = true;
        exemptReason = '서포터즈 면제';
      } else if (!reform2027) {
        const starterStaffDoc = await StarterStaff.findOne().lean();
        if (starterStaffDoc && (starterStaffDoc.memberIds || []).some(id => String(id) === uid)) {
          isExempt = true;
          exemptReason = '스타터-스태프 면제';
        }
      }
    }

    res.json({
      year,
      month: currentMonthNum,
      is2027Reform: reform2027,
      cycle,
      hasApplied,
      appliedOnTime,
      isExempt,
      exemptReason,
      matchedEvents
    });
  } catch (error) {
    console.error('본인 월간 신청 현황 조회 오류:', error);
    res.status(500).json({ message: '월간 신청 현황 조회 중 오류가 발생했습니다.' });
  }
});

// 3) 회원 분류 및 월간 신청 현황 (인사팀 월간 신청 현황)
//  - 2027년 1월 1일부터: 매월 1회 필수 신청, 번개주최 이벤트 제외, 스태프반 면제 폐지, 마감 후 자동 경고 부여
//  - 2026년: 학기 중(3~4월, 5~6월, 9~10월, 11~12월) 2개월 1회 완화 주기 지원
router.get('/monthly-application-status', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const period = await getMonthlyPeriod();
    const now = new Date();
    const reform2027 = is2027ReformActive(now);
    const year = parseInt(req.query.year) || now.getFullYear();
    const currentMonthNum = req.query.month ? parseInt(req.query.month) : (now.getMonth() + 1); // 1-12
    const month = currentMonthNum - 1; // 0-indexed

    const cycle = getApplicationCycleBlock(year, currentMonthNum);
    const win = resolveApplicationWindow(period, year, currentMonthNum);
    const startDay = win.startDay;
    const endDay = win.endDay;

    const windowStart = win.windowStart;
    const windowEnd = win.windowEnd;
    const windowClosed = now >= windowEnd;

    // 해당 주기에 포함되어 조회할 월 목록 (단일월: [month], 2개월 블록: 1번째 달이면 [m1], 2번째 달이면 [m1, m2])
    let queryMonths = [currentMonthNum];
    if (cycle.type === 'bi-monthly' && cycle.isLastMonth) {
      // 2번째 달(예: 10월)인 경우 9월과 10월 이벤트를 모두 조회하여 2달 중 1회라도 신청했는지 확인
      queryMonths = cycle.months;
    }

    // 각 대상 월별 이벤트 조회
    const monthRanges = queryMonths.map(mNum => {
      const mIdx = mNum - 1;
      const mWin = resolveApplicationWindow(period, year, mNum);
      return {
        mNum,
        start: new Date(year, mIdx, 1, 0, 0, 0, 0),
        nextStart: new Date(year, mIdx + 1, 1, 0, 0, 0, 0),
        wEnd: mWin.windowEnd
      };
    });

    const overallStart = monthRanges[0].start;
    const overallEnd = monthRanges[monthRanges.length - 1].nextStart;

    // 해당 주기에 속하는 이벤트 조회:
    // (1) dutyMonth가 수동으로 queryMonths 중 하나로 지정된 이벤트 (dutyYear가 일치하거나 없는 경우)
    // (2) dutyMonth가 지정되지 않았고(null), date가 이 주기 범위(overallStart ~ overallEnd)인 이벤트
    const eventQuery = {
      $or: [
        {
          dutyMonth: { $in: queryMonths },
          $or: [
            { dutyYear: year },
            { dutyYear: null }
          ]
        },
        {
          dutyMonth: null,
          date: { $gte: overallStart, $lt: overallEnd }
        }
      ]
    };
    // 2027년 1월 1일부터 번개주최 이벤트 폐지 (월간 의무 인정 이벤트에서 제외)
    if (reform2027) {
      eventQuery.isLightning = { $ne: true };
    }

    const events = await Event.find(eventQuery)
      .select('title date appliedParticipants finalParticipants isLightning dutyMonth dutyYear place team applicationStartAt applicationDeadlineAt').lean();

    // 유저별 온타임 신청 여부 및 지각 신청 정보 수집
    const onTimeSet = new Set();
    const lateMap = new Map(); // uid -> latest appliedAt

    for (const ev of events) {
      const evDate = new Date(ev.date);
      const evMonthNum = (ev.dutyMonth != null) ? Number(ev.dutyMonth) : (evDate.getMonth() + 1);
      const evMonthRange = monthRanges.find(r => r.mNum === evMonthNum) || {
        wEnd: new Date(year, evMonthNum - 1, endDay + 1, 0, 0, 0, 0),
        nextStart: new Date(year, evMonthNum, 1, 0, 0, 0, 0)
      };

      // 실제 최종 참가자 명단(finalParticipants)에 포함된 부원은 참여 완료로 인정
      for (const fpId of (ev.finalParticipants || [])) {
        if (fpId) onTimeSet.add(String(fpId));
      }

      for (const p of (ev.appliedParticipants || [])) {
        if (!p.userId || p.status === 'cancelled') continue;
        const at = p.appliedAt ? new Date(p.appliedAt) : null;
        if (!at) continue;
        const uid = p.userId.toString();

        // 번개주최이벤트인 경우, 해당 월이 이미 지났다면 반드시 해당 월 내에 인증이 제출되어 있어야 인정
        if (ev.isLightning) {
          if (now >= evMonthRange.nextStart) {
            if (!p.verification || !p.verification.submittedAt) continue;
            const submittedAt = new Date(p.verification.submittedAt);
            if (submittedAt >= evMonthRange.nextStart) continue;
          }
        }

        // 수동으로 dutyMonth가 지정된 경우, 신청이 월초(wEnd) 이후 오픈되었을 수도 있음
        const customAppStart = ev.applicationStartAt ? new Date(ev.applicationStartAt) : null;
        const openedLate = customAppStart && customAppStart >= evMonthRange.wEnd;

        if (at < evMonthRange.wEnd || openedLate) {
          onTimeSet.add(uid);
        } else if (at < evMonthRange.nextStart) {
          const prev = lateMap.get(uid);
          if (!prev || at < prev) lateMap.set(uid, at);
        } else {
          const prev = lateMap.get(uid);
          if (!prev || at < prev) lateMap.set(uid, at);
        }
      }
    }

    // 월간 신청 의무 대상: 활동 중인 참가자/스타터
    const members = await User.find({ active: true, role: { $in: ['participant', 'starter'] } })
      .select('name displayName role team university phonenumber createdAt').lean();

    const fmt = (m, lateAt) => {
      const digits = String(m.phonenumber || '').replace(/[^0-9]/g, '');
      return {
        id: m._id,
        name: m.name || m.displayName || '이름없음',
        role: m.role,
        team: m.team || null,
        university: m.university || null,
        phoneTail: digits.length >= 4 ? digits.slice(-4) : digits,
        lateAt: lateAt ? new Date(lateAt).toISOString() : null
      };
    };

    // 서포터즈 명단 조회 (해당 주기 범위 내 및 직전월 포함, 연도 경계 1월->전년 12월 포함)
    const supporterSet = await getActiveSupporterIdSet(year, currentMonthNum);
    if (cycle.type === 'bi-monthly') {
      const extraDocs = await Supporter.find({
        year,
        month: { $in: cycle.months }
      }).lean();
      extraDocs.forEach(doc => {
        (doc.memberIds || []).forEach(id => supporterSet.add(id.toString()));
      });
    }

    // 스타터-스태프(스태프반) 명단 조회 — 2027-01-01부터 스태프반 제도 폐지
    let starterStaffSet = new Set();
    if (!reform2027) {
      const starterStaffDoc = await StarterStaff.findOne().lean();
      starterStaffSet = new Set((starterStaffDoc?.memberIds || []).map(id => id.toString()));
    }

    // 마감일 이후(>= 마감일 0시) 가입자는 면제
    const exemptThreshold = win.exemptThreshold;
    let exemptCount = 0;
    const applied = [];      // 정시 신청
    const lateApplied = [];  // 지각 신청
    const notApplied = [];   // 미신청

    for (const m of members) {
      if (m.createdAt && new Date(m.createdAt) >= exemptThreshold) { exemptCount++; continue; }
      const uid = m._id.toString();
      const item = fmt(m);

      if (starterStaffSet.has(uid)) {
        item.isStarterStaff = true;
        item.isExempt = true;
      }
      if (supporterSet.has(uid)) {
        item.isSupporter = true;
        item.isExempt = true;
      }

      if (onTimeSet.has(uid)) {
        applied.push(item);
      } else if (lateMap.has(uid)) {
        item.lateAt = lateMap.get(uid) ? new Date(lateMap.get(uid)).toISOString() : null;
        lateApplied.push(item);
      } else {
        notApplied.push(item);
      }
    }

    const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'ko');
    applied.sort(byName);
    lateApplied.sort(byName);
    notApplied.sort(byName);

    const warnTargetNotAppliedCount = notApplied.filter(m => !m.isExempt).length;
    const exemptSupporterCount = notApplied.filter(m => m.isSupporter).length;
    const exemptStarterStaffCount = notApplied.filter(m => m.isStarterStaff).length;
    const totalExemptInNotApplied = exemptSupporterCount + exemptStarterStaffCount;

    // 2개월 주기의 1번째 달(예: 9월)인 경우 경고 부여 불가 (2번째 달 마감 후 일괄 경고)
    let canWarn = false;
    let warnReason = '';

    if (cycle.type === 'single') {
      canWarn = windowClosed && events.length > 0;
      warnReason = events.length === 0 ? '이번 달 이벤트가 없어 경고를 부여할 수 없습니다.'
                 : !windowClosed ? `신청 기간 진행 중 — ${endDay + 1}일 이후 경고할 수 있습니다.`
                 : '';
    } else if (cycle.type === 'bi-monthly') {
      if (cycle.isFirstMonth) {
        canWarn = false;
        warnReason = `${cycle.label} 2개월 완화 주기 진행 중 — ${cycle.months[1]}월 마감 후 미신청자에게 일괄 경고가 부과됩니다.`;
      } else {
        canWarn = windowClosed && events.length > 0;
        warnReason = events.length === 0 ? `${cycle.label} 이벤트가 없어 경고를 부여할 수 없습니다.`
                   : !windowClosed ? `${currentMonthNum}월 신청 기간 진행 중 — ${endDay + 1}일 이후 경고할 수 있습니다.`
                   : '';
      }
    }

    const autoWarningLog = reform2027 ? await getAutoWarningLog(year, currentMonthNum) : null;

    res.json({
      year,
      month: currentMonthNum,
      is2027Reform: reform2027,
      autoWarningLog,
      displayStart: win.displayStart,
      displayEnd: win.displayEnd,
      cycle: {
        type: cycle.type,
        label: cycle.label,
        months: cycle.months,
        isFirstMonth: cycle.isFirstMonth,
        isLastMonth: cycle.isLastMonth,
        warningTargetMonth: cycle.warningTargetMonth
      },
      windowStart,
      windowEnd,
      windowClosed,
      canWarn,
      warnReason,
      exemptCount,
      supportersCount: exemptSupporterCount,
      starterStaffCount: exemptStarterStaffCount,
      totalExemptInNotApplied,
      appliedCount: applied.length,
      lateCount: lateApplied.length,
      notAppliedCount: warnTargetNotAppliedCount,
      totalNotAppliedCount: notApplied.length,
      applied,
      lateApplied,
      notApplied,
      // 이번 주기(현재월) 인정 이벤트 목록:
      // (1) 현재월로 dutyMonth가 수동 지정된 이벤트 (예: 11월 1일 행사 등)
      // (2) 또는 행사일이 현재월이면서 다른 월로 dutyMonth가 이동되지 않은 이벤트
      // (이전 9월 이벤트 등은 제외하고, 현재 10월 인정 이벤트 및 10월로 포함된 11월 이벤트만 포함)
      ...(() => {
        const currentDutyEvents = events.filter(ev => {
          const effM = (ev.dutyMonth != null) ? Number(ev.dutyMonth) : (new Date(ev.date).getMonth() + 1);
          return effM === currentMonthNum;
        });
        return {
          eventCount: currentDutyEvents.length,
          events: currentDutyEvents.map(ev => ({
            id: ev._id,
            title: ev.title,
            date: ev.date,
            team: ev.team,
            place: ev.place,
            isLightning: ev.isLightning,
            dutyMonth: ev.dutyMonth,
            dutyYear: ev.dutyYear,
            effectiveMonth: (ev.dutyMonth != null) ? Number(ev.dutyMonth) : (new Date(ev.date).getMonth() + 1),
            isManualDuty: ev.dutyMonth != null,
            appliedCount: (ev.appliedParticipants || []).filter(p => p.status !== 'cancelled').length
          }))
        };
      })()
    });
  } catch (error) {
    console.error('월간 신청 현황 조회 오류:', error);
    res.status(500).json({ message: '월간 신청 현황 조회 중 오류가 발생했습니다.' });
  }
});

// 4) 월간 의무 인정 이벤트 후보 목록 조회 API (인사팀용)
// 현재월(10월)과 다음월(11월)의 공식 이벤트 중 인정 이벤트 선택 후보 목록 반환
router.get('/candidate-events', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { checkAndAutoEndEvents } = require('../../utils/eventAutoEnd');
    await checkAndAutoEndEvents();

    const now = new Date();
    const queryYear = parseInt(req.query.year) || now.getFullYear();
    const queryMonth = req.query.month ? parseInt(req.query.month) : (now.getMonth() + 1);

    // 현재월 시작일 (예: 10월 1일 00:00:00)
    const rangeStart = new Date(queryYear, queryMonth - 1, 1, 0, 0, 0, 0);

    // 현재월 종료일 = 다음월 1일 00:00:00 (예: 11월 1일 00:00:00)
    const currentMonthEnd = new Date(queryYear, queryMonth, 1, 0, 0, 0, 0);

    // 다음월 말일의 다음날 = 다다음월 1일 00:00:00 (예: 10월이면 11월 30일까지이므로 12월 1일 미만)
    const nextMonthEnd = new Date(queryYear, queryMonth + 1, 1, 0, 0, 0, 0);

    const nextMonth = (queryMonth % 12) + 1;

    // 후보 이벤트:
    // (1) 현재월과 다음월(10월~11월)의 행사일 범위 (date >= rangeStart, date < nextMonthEnd)
    // (2) 공식 이벤트 대상 (isLightning != true)
    // (3) 현재월(10월) 공식 이벤트 전체 + 다음월(11월) 진행/예정 공식 이벤트(isEnded: false) + 수동 지정 이벤트
    const events = await Event.find({
      isLightning: { $ne: true },
      date: { $gte: rangeStart, $lt: nextMonthEnd },
      $or: [
        { date: { $lt: currentMonthEnd } }, // 현재월(10월) 공식 이벤트
        { isEnded: false },                  // 다음월(11월) 진행/예정 공식 이벤트
        { dutyMonth: { $ne: null } }         // 수동 지정된 이벤트
      ]
    }).sort({ date: 1 }).select('title date team place isLightning isEnded dutyMonth dutyYear appliedParticipants').lean();

    const formatted = events.map(ev => {
      const d = new Date(ev.date);
      const originalMonth = d.getMonth() + 1;
      const originalYear = d.getFullYear();
      const effectiveMonth = (ev.dutyMonth != null) ? Number(ev.dutyMonth) : originalMonth;
      const effectiveYear = (ev.dutyYear != null) ? Number(ev.dutyYear) : originalYear;

      return {
        id: ev._id,
        title: ev.title,
        date: ev.date,
        team: ev.team,
        place: ev.place,
        isLightning: ev.isLightning,
        isEnded: !!ev.isEnded,
        originalMonth,
        originalYear,
        dutyMonth: ev.dutyMonth,
        dutyYear: ev.dutyYear,
        effectiveMonth,
        effectiveYear,
        isManualDuty: ev.dutyMonth != null,
        appliedCount: (ev.appliedParticipants || []).filter(p => p.status !== 'cancelled').length
      };
    });

    res.json({
      events: formatted,
      currentMonth: queryMonth,
      nextMonth,
      queryYear
    });
  } catch (error) {
    console.error('인정 후보 이벤트 목록 조회 오류:', error);
    res.status(500).json({ message: '이벤트 목록 조회 중 오류가 발생했습니다.' });
  }
});

// 5) 이벤트의 월간 의무 인정 월 변경 API (인사팀용)
// 특정 이벤트(예: 11월 1일 이벤트)를 10월 의무 인정 이벤트로 수동 지정하거나 기본값으로 복원
router.post('/event-duty-month', authenticateToken, requireHRPermission, async (req, res) => {
  try {
    const { eventId, dutyMonth, dutyYear } = req.body;
    if (!eventId) {
      return res.status(400).json({ message: '이벤트 ID가 필요합니다.' });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: '이벤트를 찾을 수 없습니다.' });
    }

    // null, 0, 'default', 'none' 이면 기본값(null)으로 복원
    if (!dutyMonth || dutyMonth === 'default' || dutyMonth === 'none' || dutyMonth === 0) {
      event.dutyMonth = null;
      event.dutyYear = null;
    } else {
      const m = parseInt(dutyMonth);
      if (isNaN(m) || m < 1 || m > 12) {
        return res.status(400).json({ message: '올바른 월(1~12)을 입력해주세요.' });
      }
      event.dutyMonth = m;
      if (dutyYear) {
        event.dutyYear = parseInt(dutyYear);
      } else if (event.date) {
        const d = new Date(event.date);
        const evY = d.getFullYear();
        const evM = d.getMonth() + 1;
        // 12월<->1월 연도 경계 보정 (예: 2027년 1월 이벤트를 2026년 12월 인정으로 지정)
        if (m === 12 && evM === 1) event.dutyYear = evY - 1;
        else if (m === 1 && evM === 12) event.dutyYear = evY + 1;
        else event.dutyYear = evY;
      } else {
        event.dutyYear = new Date().getFullYear();
      }
    }

    await event.save();

    const targetDesc = event.dutyMonth ? `${event.dutyYear}년 ${event.dutyMonth}월` : '행사 진행일자 기준(기본값)';
    res.json({
      message: `"${event.title}" 이벤트의 의무 신청 인정 월이 [${targetDesc}]로 설정되었습니다.`,
      event: {
        id: event._id,
        title: event.title,
        date: event.date,
        dutyMonth: event.dutyMonth,
        dutyYear: event.dutyYear
      }
    });
  } catch (error) {
    console.error('이벤트 인정 월 설정 오류:', error);
    res.status(500).json({ message: '이벤트 인정 월 설정 중 오류가 발생했습니다.' });
  }
});

router.getApplicationCycleBlock = getApplicationCycleBlock;
module.exports = router;
