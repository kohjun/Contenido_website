// routes/user/_constants.js
// user sub-router들이 공유하는 상수
const { getTeamToDepartment } = require('../../utils/reform2027');

// 팀 → 부서 매핑 (update-role / update-team 양쪽에서 사용)
// 2027-01-01부터 cooperationTeam은 promotion(홍보부) 소속으로 자동 전환됨
const TEAM_TO_DEPARTMENT = getTeamToDepartment(new Date('2026-01-01T00:00:00+09:00'));

function resolveDepartmentForTeam(team, now = new Date()) {
  const map = getTeamToDepartment(now);
  return map[team];
}

module.exports = { TEAM_TO_DEPARTMENT, resolveDepartmentForTeam };
