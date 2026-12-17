// utils/reform2027.js
// 2027년 1월 1일 시스템 개편 기준 유틸리티 (단일 진실 공급원)
// - 2027-01-01 00:00:00 KST 이전: 기존 2026년 운영 규칙 유지
// - 2027-01-01 00:00:00 KST 이후: 2027년 개편 규칙 자동 전면 적용

const REFORM_2027_START_ISO = '2027-01-01T00:00:00+09:00';
const REFORM_2027_START = new Date(REFORM_2027_START_ISO);

/**
 * 현재 시점(또는 지정 날짜)이 2027년 개편 적용 시점(2027-01-01 00:00 KST) 이후인지 반환
 * 테스트/검증용으로 환경변수 FORCE_2027_REFORM=true 지원
 */
function is2027ReformActive(now = new Date()) {
  if (process.env.FORCE_2027_REFORM === 'true') return true;
  const target = now instanceof Date ? now : new Date(now);
  return target.getTime() >= REFORM_2027_START.getTime();
}

/**
 * Date 객체를 KST (UTC+9) 기준 연/월/일로 분해
 */
function toKSTParts(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return null;
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return {
    year: kst.getUTCFullYear(),
    month: kst.getUTCMonth() + 1, // 1 ~ 12
    day: kst.getUTCDate()
  };
}

/**
 * 가입일(createdAt) 기준 기수 자동 산정
 * - 2026년 1월 이전 (2024~2025년): 1기
 * - 2026년 (2026.01 ~ 2026.12): 2기
 * - 2027년 상반기 (2027.01 ~ 2027.06): 3기
 * - 2027년 하반기 (2027.07 ~ 2027.12): 3.5기
 * - 2028년 상반기 (2028.01 ~ 2028.06): 4기 ...
 */
function computeGenerationFromDate(createdAt) {
  if (!createdAt) return '-';
  const parts = toKSTParts(createdAt);
  if (!parts) return '-';

  const { year, month } = parts;
  if (year < 2026) return '1기';
  if (year === 2026) return '2기';

  const base = year - 2024; // 2027 -> 3, 2028 -> 4, ...
  return month <= 6 ? `${base}기` : `${base}.5기`;
}

/**
 * 회원 객체의 표시 기수 반환 (수동 지정값이 있으면 우선, 없으면 createdAt 기준 계산)
 */
function getUserGeneration(user) {
  if (!user) return '-';
  if (user.generation && String(user.generation).trim()) {
    return String(user.generation).trim();
  }
  return computeGenerationFromDate(user.createdAt);
}

/**
 * 현재 시점의 운영 기수 문자열 반환
 */
function getCurrentCohort(now = new Date()) {
  return computeGenerationFromDate(now);
}

/**
 * 기수 문자열("1기", "2기", "3기", "3.5기", ...)에서 숫자 값 추출
 */
function parseGenerationNumber(genStr) {
  if (!genStr || genStr === '-') return null;
  const m = String(genStr).match(/(\d+(?:\.5)?)/);
  return m ? parseFloat(m[1]) : null;
}

/**
 * 2027년 1학기(3기, 2027.01~06)를 0으로 하는 반기 인덱스
 * - 2027.01~06 (3기) -> 0
 * - 2027.07~12 (3.5기) -> 1
 * - 2028.01~06 (4기) -> 2
 */
function getSemesterIndex(date = new Date()) {
  const parts = toKSTParts(date);
  if (!parts) return -1;
  return (parts.year - 2027) * 2 + (parts.month >= 7 ? 1 : 0);
}

/**
 * 기수별 활동 가능 여부 판정 (2027년 개편 기준)
 * - 예외 대상 (운영진/관리자/스태프/서포터즈): 제한 없음
 * - 1기 (2026년 1월 이전 가입): 3기(2027.01~)부터 활동 불가
 * - 2기 (2026년 1월 이후 가입): 3기(2027.01~06)만 활동 가능, 3.5기(2027.07~)부터 활동 불가
 * - 3기 이후: 1회 등록 기준 6개월(해당 반기), 연장은 바로 다음 반기 1회(총 1년)까지만 허용
 */
function getCohortEligibility(user, now = new Date(), supporterIdSet = new Set()) {
  const generation = getUserGeneration(user);

  // 예외 대상: 관리자, 운영진(스태프 포함), 서포터즈
  const uid = user && (user._id || user.id) ? String(user._id || user.id) : '';
  const isOfficerOrAdmin = user && (user.role === 'admin' || user.role === 'officer');
  const isSupporter = uid && supporterIdSet && supporterIdSet.has(uid);

  if (isOfficerOrAdmin || isSupporter) {
    return {
      generation,
      eligible: true,
      isExempt: true,
      statusCode: 'exempt',
      statusLabel: isSupporter && !isOfficerOrAdmin ? '예외(서포터즈)' : '예외(운영진)'
    };
  }

  // 2027년 개편 전에는 기수 제한 미적용
  if (!is2027ReformActive(now)) {
    return {
      generation,
      eligible: true,
      isExempt: false,
      statusCode: 'active',
      statusLabel: '활동 가능'
    };
  }

  const genNum = parseGenerationNumber(generation);
  const currentSemIdx = getSemesterIndex(now); // 2027H1=0, 2027H2=1, 2028H1=2

  if (genNum === null) {
    return {
      generation,
      eligible: true,
      isExempt: false,
      statusCode: 'unknown',
      statusLabel: '미분류'
    };
  }

  // 1기: 2027년 3기(idx 0)부터 활동 불가
  if (genNum < 2) {
    return {
      generation,
      eligible: false,
      isExempt: false,
      statusCode: 'expired',
      statusLabel: '활동 불가 (1기 만료)'
    };
  }

  // 2기: 3기(idx 0, 2027.01~06)만 활동 가능, 3.5기(idx 1)부터 활동 불가
  if (genNum === 2) {
    if (currentSemIdx <= 0) {
      return {
        generation,
        eligible: true,
        isExempt: false,
        statusCode: 'final_term',
        statusLabel: '활동 가능 (3기까지)'
      };
    }
    return {
      generation,
      eligible: false,
      isExempt: false,
      statusCode: 'expired',
      statusLabel: '활동 불가 (2기 만료)'
    };
  }

  // 3기 이후 (3 -> 0, 3.5 -> 1, 4 -> 2, 4.5 -> 3 ...)
  const cohortSemIdx = Math.round((genNum - 3) * 2);
  const diff = currentSemIdx - cohortSemIdx;

  if (diff <= 0) {
    return {
      generation,
      eligible: true,
      isExempt: false,
      statusCode: 'active',
      statusLabel: '활동 가능 (기본 6개월)'
    };
  }
  if (diff === 1) {
    return {
      generation,
      eligible: true,
      isExempt: false,
      statusCode: 'extension',
      statusLabel: '연장 가능 (최대 1년)'
    };
  }
  return {
    generation,
    eligible: false,
    isExempt: false,
    statusCode: 'expired',
    statusLabel: '활동 만료 (1년 초과)'
  };
}

/**
 * 시점별 팀 → 부서 매핑
 * - 2026년: 대외협력팀(cooperationTeam)은 운영부(operation)
 * - 2027년: 대외협력팀(cooperationTeam)은 홍보부(promotion)로 이관
 */
function getTeamToDepartment(now = new Date()) {
  const reform = is2027ReformActive(now);
  return {
    operationTeam:     'operation',
    cooperationTeam:   reform ? 'promotion' : 'operation',
    HumanResourceTeam: 'operation',
    marketingTeam:     'promotion',
    designTeam:        'promotion',
    videoTeam:         'promotion', // 레거시 호환 유지 (2027 UI에서는 스태프팀 내 영상촬영 통합)
    PlanningTeam:      'planning',
    regularTeam:       'planning',
    staffTeam:         'planning',
    projectTeam:       'planning'
  };
}

/**
 * 시점별 부서 → 소속 팀 목록
 */
function getDepartmentTeams(now = new Date()) {
  if (is2027ReformActive(now)) {
    return {
      operation: ['operationTeam', 'HumanResourceTeam'],
      promotion: ['marketingTeam', 'designTeam', 'cooperationTeam'],
      planning:  ['PlanningTeam', 'regularTeam', 'staffTeam']
    };
  }
  return {
    operation: ['operationTeam', 'cooperationTeam', 'HumanResourceTeam'],
    promotion: ['marketingTeam', 'designTeam', 'videoTeam'],
    planning:  ['PlanningTeam', 'regularTeam', 'staffTeam']
  };
}

/**
 * 2027년 개편 시스템 설정 메타 정보 (프론트엔드 공용)
 */
function getSystemConfig(now = new Date()) {
  const reform = is2027ReformActive(now);
  return {
    is2027Reform: reform,
    reformEffectiveDate: REFORM_2027_START_ISO,
    currentCohort: getCurrentCohort(now),
    serverTime: now.toISOString(),
    policies: reform ? {
      fee6Months: 20000,
      fee3Months: 10000,
      targetMemberRange: [100, 150],
      maxActivityMonths: 12,
      baseActivityMonths: 6,
      lightningEventAbolished: true,
      lightningSupportAmount: 5000,
      lightningSupportMonthlyLimit: 4,
      starterStaffAbolished: true,
      autoMonthlyWarning: true,
      staffSubteams: ['A', 'B', 'C']
    } : {
      fee6Months: 18000,
      fee3Months: 9000,
      lightningEventAbolished: false,
      starterStaffAbolished: false,
      autoMonthlyWarning: false,
      staffSubteams: ['A', 'B', 'C', 'D']
    }
  };
}

/**
 * 학기 중 완화 주기 블록 헬퍼 함수 (2026년 및 2027년 이후 계속 적용)
 * - 방학 기간 (1월, 2월, 7월, 8월): 매월 1회 ('single')
 * - 학기 중 완화 (3~4월, 5~6월, 9~10월, 11~12월): 2개월 중 1회 ('bi-monthly')
 */
function getApplicationCycleBlock(year, month) {
  let months;
  let type; // 'single' | 'bi-monthly'
  let label;
  let warningTargetMonth;

  if (month === 1) {
    months = [1];
    type = 'single';
    label = '1월';
    warningTargetMonth = `${year}-01`;
  } else if (month === 2) {
    months = [2];
    type = 'single';
    label = '2월';
    warningTargetMonth = `${year}-02`;
  } else if (month === 3 || month === 4) {
    months = [3, 4];
    type = 'bi-monthly';
    label = '3~4월';
    warningTargetMonth = `${year}-03~04`;
  } else if (month === 5 || month === 6) {
    months = [5, 6];
    type = 'bi-monthly';
    label = '5~6월';
    warningTargetMonth = `${year}-05~06`;
  } else if (month === 7) {
    months = [7];
    type = 'single';
    label = '7월';
    warningTargetMonth = `${year}-07`;
  } else if (month === 8) {
    months = [8];
    type = 'single';
    label = '8월';
    warningTargetMonth = `${year}-08`;
  } else if (month === 9 || month === 10) {
    months = [9, 10];
    type = 'bi-monthly';
    label = '9~10월';
    warningTargetMonth = `${year}-09~10`;
  } else if (month === 11 || month === 12) {
    months = [11, 12];
    type = 'bi-monthly';
    label = '11~12월';
    warningTargetMonth = `${year}-11~12`;
  } else {
    months = [month];
    type = 'single';
    label = `${month}월`;
    warningTargetMonth = `${year}-${String(month).padStart(2, '0')}`;
  }

  const isFirstMonth = months.length === 1 || month === months[0];
  const isLastMonth = months.length === 1 || month === months[months.length - 1];

  return {
    type,
    label,
    months,
    isFirstMonth,
    isLastMonth,
    warningTargetMonth
  };
}

module.exports = {
  REFORM_2027_START,
  REFORM_2027_START_ISO,
  is2027ReformActive,
  toKSTParts,
  computeGenerationFromDate,
  getUserGeneration,
  getCurrentCohort,
  parseGenerationNumber,
  getSemesterIndex,
  getCohortEligibility,
  getTeamToDepartment,
  getDepartmentTeams,
  getSystemConfig,
  getApplicationCycleBlock
};
