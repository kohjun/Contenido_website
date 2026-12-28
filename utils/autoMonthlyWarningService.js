// utils/autoMonthlyWarningService.js
// 2027년 1월 1일 개편:
// 1) 월간 신청 기간 설정 조회 및 윈도우 계산 (startDate/endDate 또는 startDay/endDay 지원)
// 2) 신청 마감 시 미신청 부원 일괄 자동 경고 부여 (월 1회 멱등 실행)
// 3) 반기별(1·7월 1일) 기수제 활동 만료 부원 자동 전환 (학기당 1회 멱등 실행)

const User = require('../models/User');
const Event = require('../models/Event');
const GlobalSetting = require('../models/GlobalSetting');
const Supporter = require('../models/Supporter');
const { createManyNotifications } = require('./notify');
const {
  is2027ReformActive,
  computeGenerationFromDate,
  getCurrentCohort,
  getCohortEligibility,
  getApplicationCycleBlock
} = require('./reform2027');

/**
 * YYYY-MM-DD 문자열을 로컬(KST) { year, month, day }로 파싱
 */
function parseYMD(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * GlobalSetting에서 월간 신청 기간 설정 조회
 */
async function getMonthlyPeriod() {
  const setting = await GlobalSetting.findOne({ key: 'monthlyApplicationPeriod' }).lean();
  if (setting && setting.value) {
    return {
      startDay: setting.value.startDay || 1,
      endDay: setting.value.endDay || 5,
      startDate: setting.value.startDate || null,
      endDate: setting.value.endDate || null,
      targetYear: setting.value.targetYear || null,
      targetMonth: setting.value.targetMonth || null
    };
  }
  return {
    startDay: 1,
    endDay: 5,
    startDate: null,
    endDate: null,
    targetYear: null,
    targetMonth: null
  };
}

/**
 * 특정 (year, month)에 대한 실제 신청 기간 윈도우 계산
 * - 2027년 개편 이후 startDate/endDate가 해당 월용으로 설정되어 있으면 정확한 날짜 범위 사용
 * - 그렇지 않으면 startDay ~ endDay 기준 사용
 */
function resolveApplicationWindow(period, year, month) {
  const sParsed = parseYMD(period?.startDate);
  const eParsed = parseYMD(period?.endDate);

  const matchesExplicitDates = Boolean(
    sParsed &&
    eParsed &&
    (
      (period.targetYear === year && period.targetMonth === month) ||
      (eParsed.year === year && eParsed.month === month)
    )
  );

  if (matchesExplicitDates) {
    const windowStart = new Date(sParsed.year, sParsed.month - 1, sParsed.day, 0, 0, 0, 0);
    const windowEnd = new Date(eParsed.year, eParsed.month - 1, eParsed.day + 1, 0, 0, 0, 0);
    const exemptThreshold = new Date(eParsed.year, eParsed.month - 1, eParsed.day, 0, 0, 0, 0);
    return {
      windowStart,
      windowEnd,
      exemptThreshold,
      startDay: sParsed.day,
      endDay: eParsed.day,
      startDate: period.startDate,
      endDate: period.endDate,
      isExplicitDateRange: true,
      displayStart: sParsed,
      displayEnd: eParsed
    };
  }

  const startDay = period?.startDay || 1;
  const endDay = period?.endDay || 5;
  const windowStart = new Date(year, month - 1, startDay, 0, 0, 0, 0);
  const windowEnd = new Date(year, month - 1, endDay + 1, 0, 0, 0, 0);
  const exemptThreshold = new Date(year, month - 1, endDay, 0, 0, 0, 0);

  return {
    windowStart,
    windowEnd,
    exemptThreshold,
    startDay,
    endDay,
    startDate: `${year}-${String(month).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`,
    endDate: `${year}-${String(month).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`,
    isExplicitDateRange: false,
    displayStart: { year, month, day: startDay },
    displayEnd: { year, month, day: endDay }
  };
}

/**
 * 특정 월/주기의 자동 경고 실행 로그 조회
 */
async function getAutoWarningLog(year, month) {
  const cycle = getApplicationCycleBlock(year, month);
  const key = cycle.warningTargetMonth || `${year}-${String(month).padStart(2, '0')}`;
  const doc = await GlobalSetting.findOne({ key: 'autoMonthlyWarningLog' }).lean();
  if (!doc || !doc.value) return null;
  return doc.value[key] || null;
}

/**
 * 특정 (year, month)에 대한 서포터즈 ID 집합 조회 (해당 월 + 직전 월 + 추가 월 목록)
 */
async function getActiveSupporterIdSet(year, month, extraMonths = []) {
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const orConds = [
    { year, month },
    { year: prevYear, month: prevMonth }
  ];
  (extraMonths || []).forEach(m => {
    if (m !== month) orConds.push({ year, month: m });
  });

  const docs = await Supporter.find({ $or: orConds }).lean();

  const set = new Set();
  docs.forEach(doc => {
    (doc.memberIds || []).forEach(id => set.add(String(id)));
  });
  return set;
}

/**
 * 2027년 개편: 이벤트 신청 기간 마감 후 미신청 부원 일괄 자동 경고 부여
 * - 2027-01-01 KST 이전에는 실행하지 않음
 * - 학기 중 2개월 완화(3~4, 5~6, 9~10, 11~12월) 유지:
 *   - 2개월 완화 첫 번째 달(3, 5, 9, 11월)은 유예(경고 부여 안 함)
 *   - 2개월 완화 두 번째 달(4, 6, 10, 12월) 마감 후 두 달 모두 미신청 시 경고 1회 부여
 * - 방학 기간(1, 2, 7, 8월): 매월 마감 후 미신청 시 경고 1회 부여
 * - 주기당 1회만 멱등 실행
 */
async function runAutoMonthlyWarnings(now = new Date()) {
  if (!is2027ReformActive(now)) {
    return { skipped: true, reason: 'pre-2027' };
  }

  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  // 2026년 11~12월은 이미 처리 완료되었으므로 자동 경고는 2027년 1월분부터 실행
  if (year < 2027) {
    return { skipped: true, reason: 'pre-2027-cycle' };
  }

  const cycle = getApplicationCycleBlock(year, month);

  // 학기 중 2개월 완화 주기의 첫 번째 달(3, 5, 9, 11월)은 경고 유예
  if (cycle.type === 'bi-monthly' && cycle.isFirstMonth) {
    return { skipped: true, reason: 'bi_monthly_first_month_grace', cycle };
  }

  const targetMonthKey = cycle.warningTargetMonth || `${year}-${String(month).padStart(2, '0')}`;

  // 이미 해당 주기에 자동 경고 실행 완료된 경우 스킵 (수동 삭제한 경고 재부여 방지)
  const existingLog = await getAutoWarningLog(year, month);
  if (existingLog) {
    return { skipped: true, reason: 'already_executed', log: existingLog };
  }

  const period = await getMonthlyPeriod();
  const win = resolveApplicationWindow(period, year, month);

  if (now < win.windowEnd) {
    return { skipped: true, reason: 'window_open', windowEnd: win.windowEnd };
  }

  // 해당 주기에 포함된 모든 월(단일월: [m], 2개월 완화 마지막 달: [m1, m2])의 인정 이벤트 조회
  const queryMonths = cycle.months || [month];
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

  // 이번 주기 인정 공식 이벤트 조회 (2027년부터 번개주최 이벤트 제외)
  const events = await Event.find({
    isLightning: { $ne: true },
    $or: [
      {
        dutyMonth: { $in: queryMonths },
        $or: [{ dutyYear: year }, { dutyYear: null }]
      },
      {
        dutyMonth: null,
        date: { $gte: overallStart, $lt: overallEnd }
      }
    ]
  }).select('title date appliedParticipants finalParticipants dutyMonth dutyYear applicationStartAt').lean();

  if (events.length === 0) {
    return { skipped: true, reason: 'no_events' };
  }

  // 주기 내 어느 월이든 신청기간 내에 신청했거나 실제 최종 참가한 사용자 집합 수집
  const onTimeSet = new Set();
  for (const ev of events) {
    const evDate = new Date(ev.date);
    const evMonthNum = (ev.dutyMonth != null) ? Number(ev.dutyMonth) : (evDate.getMonth() + 1);
    const evRange = monthRanges.find(r => r.mNum === evMonthNum) || { wEnd: win.windowEnd };
    const customAppStart = ev.applicationStartAt ? new Date(ev.applicationStartAt) : null;
    const openedLate = customAppStart && customAppStart >= evRange.wEnd;

    for (const fpId of (ev.finalParticipants || [])) {
      if (fpId) onTimeSet.add(String(fpId));
    }

    for (const p of (ev.appliedParticipants || [])) {
      if (!p.userId || p.status === 'cancelled' || p.isGuest) continue;
      const at = p.appliedAt ? new Date(p.appliedAt) : null;
      if (!at) continue;
      if (at < evRange.wEnd || openedLate) {
        onTimeSet.add(String(p.userId));
      }
    }
  }

  // 서포터즈 면제 명단 (해당 주기 전체 월 + 직전 월, 2027년부터 스태프반 면제는 폐지됨)
  const supporterSet = await getActiveSupporterIdSet(year, month, queryMonths);

  // 발급자(관리자 또는 운영진) 조회
  let issuer = await User.findOne({ role: 'admin' }).select('_id name displayName').lean();
  if (!issuer) {
    issuer = await User.findOne({ role: 'officer' }).select('_id name displayName').lean();
  }
  if (!issuer) {
    console.warn('[AutoMonthlyWarning] 경고 발급 주체(admin/officer)를 찾을 수 없어 중단합니다.');
    return { skipped: true, reason: 'no_issuer' };
  }

  // 대상 부원: 활성 상태 참가자/스타터
  const members = await User.find({ active: true, role: { $in: ['participant', 'starter'] } });

  let warnedCount = 0;
  let skippedExempt = 0;
  let skippedAlreadyWarned = 0;
  const warnedNotifications = [];

  for (const user of members) {
    // 마감일 당일(00:00) 이후 가입자는 신규 가입 면제
    if (user.createdAt && new Date(user.createdAt) >= win.exemptThreshold) {
      skippedExempt++;
      continue;
    }

    const uid = String(user._id);
    if (onTimeSet.has(uid)) continue;

    if (supporterSet.has(uid)) {
      skippedExempt++;
      continue;
    }

    // 중복 경고 방지
    const alreadyHasWarning = (user.warningHistory || []).some(
      w => w.isActive && w.targetMonth === targetMonthKey
    );
    if (alreadyHasWarning) {
      skippedAlreadyWarned++;
      continue;
    }

    const reason = `${cycle.label} 이벤트 미신청 (신청기간 미이행 자동부여)`;
    user.warningHistory.push({
      reason,
      category: '월간미신청',
      targetMonth: targetMonthKey,
      issuedBy: issuer._id,
      issuedByName: 'System (자동부여)',
      issuedAt: now,
      isActive: true
    });
    await user.save();
    warnedCount++;

    warnedNotifications.push({
      userId: user._id,
      type: 'warning_issued',
      title: `${cycle.label} 이벤트 미신청 경고가 자동 부여되었습니다`,
      body: `사유: ${reason}`,
      link: '/mypage.html',
      meta: { actorName: 'System (자동부여)', status: '월간미신청', targetMonth: targetMonthKey }
    });
  }

  if (warnedNotifications.length > 0) {
    await createManyNotifications(warnedNotifications);
  }

  // 실행 로그 기록 (주기당 1회 멱등성 보장)
  const logEntry = {
    executedAt: now.toISOString(),
    targetMonth: targetMonthKey,
    cycleLabel: cycle.label,
    cycleType: cycle.type,
    eventCount: events.length,
    warnedCount,
    skippedExempt,
    skippedAlreadyWarned,
    windowStart: win.windowStart.toISOString(),
    windowEnd: win.windowEnd.toISOString()
  };

  await GlobalSetting.findOneAndUpdate(
    { key: 'autoMonthlyWarningLog' },
    { $set: { [`value.${targetMonthKey}`]: logEntry } },
    { upsert: true, new: true }
  );

  console.log(`[AutoMonthlyWarning] ${targetMonthKey} 자동 경고 부여 완료 — 경고 ${warnedCount}명, 면제 ${skippedExempt}명, 중복제외 ${skippedAlreadyWarned}명`);
  return { executed: true, log: logEntry };
}

/**
 * 2027년 개편: 반기별(1·7월 1일) 기수 부여 및 활동 기간 만료 부원 자동 비활성화
 * - 기수(cohort)별로 1회만 실행되도록 GlobalSetting('cohortTransitionLog')로 멱등 보장
 * - 예외 대상(운영진/관리자/스태프/서포터즈)은 제한 없음
 * - 1기: 3기(2027.01~)부터 활동 불가
 * - 2기: 3기(2027.01~06) 가능, 3.5기(2027.07~)부터 활동 불가
 * - 3기+: 기본 6개월 + 연장 1회(총 1년) 이후 활동 불가
 */
async function runSemiAnnualCohortTransition(now = new Date(), { force = false } = {}) {
  if (!is2027ReformActive(now)) {
    return { skipped: true, reason: 'pre-2027' };
  }

  const cohort = getCurrentCohort(now);
  const logDoc = await GlobalSetting.findOne({ key: 'cohortTransitionLog' }).lean();
  if (!force && logDoc && logDoc.value && logDoc.value[cohort]) {
    return { skipped: true, reason: 'already_executed', cohort, log: logDoc.value[cohort] };
  }

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const supporterSet = await getActiveSupporterIdSet(year, month);

  const allUsers = await User.find({});
  let generationBackfilled = 0;
  let deactivatedCount = 0;

  for (const user of allUsers) {
    let dirty = false;

    // 기수가 비어 있으면 가입일 기준 자동 채움
    if (!user.generation) {
      const computed = computeGenerationFromDate(user.createdAt);
      if (computed && computed !== '-') {
        user.generation = computed;
        generationBackfilled++;
        dirty = true;
      }
    }

    // 일반 부원(participant/starter) 중 활동 만료 기수 비활성화 (예외 대상 제외)
    if (user.active && ['participant', 'starter'].includes(user.role)) {
      const eligibility = getCohortEligibility(user, now, supporterSet);
      if (!eligibility.eligible) {
        user.active = false;
        user.role = 'guest';
        deactivatedCount++;
        dirty = true;
      }
    }

    if (dirty) {
      await user.save();
    }
  }

  const entry = {
    executedAt: now.toISOString(),
    cohort,
    generationBackfilled,
    deactivatedCount
  };

  await GlobalSetting.findOneAndUpdate(
    { key: 'cohortTransitionLog' },
    { $set: { [`value.${cohort}`]: entry } },
    { upsert: true, new: true }
  );

  console.log(`[CohortTransition] ${cohort} 전환 완료 — 기수 부여 ${generationBackfilled}명, 기간 만료 전환 ${deactivatedCount}명`);
  return { executed: true, log: entry };
}

module.exports = {
  parseYMD,
  getMonthlyPeriod,
  resolveApplicationWindow,
  getAutoWarningLog,
  getActiveSupporterIdSet,
  runAutoMonthlyWarnings,
  runSemiAnnualCohortTransition
};
