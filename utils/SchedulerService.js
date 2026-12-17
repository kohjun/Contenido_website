// utils/SchedulerService.js - 빙고 보상 처리 추가된 버전

const schedule = require('node-schedule');
const User = require('../models/User');
const { createManyNotifications } = require('./notify');
const { is2027ReformActive } = require('./reform2027');
const {
  runAutoMonthlyWarnings,
  runSemiAnnualCohortTransition
} = require('./autoMonthlyWarningService');

// ============== 기존 스케줄러들 ==============

// 매년 1월 1일, 7월 1일 오전 1시에 실행되는 반기 초기화 스케줄러
// - 2027-01-01 이후: 기수제 활동 만료 부원 전환(1기 만료, 2기 3.5기부터 만료, 3기+ 1년 만료) + 경고 초기화
//   (퇴출은 경고 누적 우선순위 기반 선별 퇴출로 운영)
// - 2027-01-01 이전: 기존 2회 이상 guest 전환 + 경고 초기화 유지
const resetWarningCounts = schedule.scheduleJob('0 1 1 1,7 *', async () => {
  try {
    const now = new Date();
    console.log(`[${now}] 반기 경고 횟수 리셋 및 전환 작업 시작.`);

    if (is2027ReformActive(now)) {
      // 2027 기수제 반기 전환 (기수 자동 채움 + 활동 기간 만료 비예외 부원 비활성화)
      await runSemiAnnualCohortTransition(now);
    }

    let roleChangedCount = 0;
    let warningsResetCount = 0;

    // 모든 사용자의 경고 초기화
    const allUsers = await User.find({});

    for (const user of allUsers) {
      // 2026년까지는 경고 2회 이상 자동 guest 변경 유지 (2027년부터는 누적 경고 우선순위 선별 퇴출)
      if (!is2027ReformActive(now) && user.warningCount >= 2) {
        user.role = 'guest';
        roleChangedCount++;
      }

      // 경고 내역 초기화 (새로운 메서드 사용)
      if (user.warningCount > 0) {
        await user.resetWarnings();
        warningsResetCount++;
      }
    }

    console.log(`Role changes completed. Modified ${roleChangedCount} users to guest.`);
    console.log(`Warning count reset completed. Modified ${warningsResetCount} users.`);
  } catch (error) {
    console.error('Error resetting warning counts:', error);
  }
});

/**
 * 분기별 정기 참가 횟수(regularCount) 리셋 및 총 참가 횟수(totalCount) 이관 함수
 */
async function transferQuarterlyParticipationCounts() {
  try {
    console.log(`[${new Date().toISOString()}] 분기별 정기 참가 횟수(regularCount) 리셋 및 totalCount 이관 시작.`);

    // regularCount > 0 인 유저들 조회
    const usersToUpdate = await User.find({ 'participationCount.regularCount': { $gt: 0 } });

    if (usersToUpdate.length > 0) {
      const bulkOps = usersToUpdate.map(user => {
        const regular = (user.participationCount && user.participationCount.regularCount) || 0;
        const currentTotal = (user.participationCount && user.participationCount.totalCount) || 0;
        return {
          updateOne: {
            filter: { _id: user._id },
            update: {
              $set: {
                'participationCount.totalCount': currentTotal + regular,
                'participationCount.regularCount': 0
              }
            }
          }
        };
      });

      await User.bulkWrite(bulkOps);
      console.log(`[${new Date().toISOString()}] 분기별 정기 참가 횟수 리셋 완료. 총 ${usersToUpdate.length}명 이관 처리됨.`);
      return { success: true, processedCount: usersToUpdate.length };
    } else {
      console.log(`[${new Date().toISOString()}] 분기별 정기 참가 횟수 리셋: 이관 대상(regularCount > 0) 회원이 없습니다.`);
      return { success: true, processedCount: 0 };
    }
  } catch (error) {
    console.error('Error resetting regular counts:', error);
    throw error;
  }
}

// 매분기(1, 4, 7, 10월) 1일 정각(00:00)에 실행되는 정기 참가 횟수(regularCount) 초기화 및 totalCount 이관 스케줄러
const resetRegularCounts = schedule.scheduleJob('0 0 1 1,4,7,10 *', async () => {
  await transferQuarterlyParticipationCounts();
});

// ============== 새로 추가: 이벤트 자동 참가자 확정 스케줄러 ==============
// 매 5분마다 실행 — confirmationDeadlineAt이 지난 이벤트의 pending 신청자를
// 성비 1:1 우선, 어린 사람 우선으로 자동 승인.

const processEventAutoConfirmations = schedule.scheduleJob('*/5 * * * *', async () => {
  try {
    const now = new Date();
    const Event = require('../models/Event');

    const events = await Event.find({
      confirmationDeadlineAt: { $ne: null, $lte: now },
      autoConfirmedAt: null,
      isEnded: false
    }).populate('appliedParticipants.userId', 'gender birthDate name');

    if (events.length === 0) return;

    console.log(`[${now.toISOString()}] 자동 참가자 확정 대상 이벤트: ${events.length}개`);

    for (const event of events) {
      try {
        const capacity  = event.participants;
        const approved  = event.appliedParticipants.filter(p => p.status === 'approved');
        const remaining = capacity - approved.length;

        if (remaining <= 0) {
          event.autoConfirmedAt = now;
          await event.save();
          console.log(`  - ${event.title}: 이미 정원(${capacity}) 채워짐, 스킵`);
          continue;
        }

        const pending = event.appliedParticipants.filter(p => p.status === 'pending');
        if (pending.length === 0) {
          event.autoConfirmedAt = now;
          await event.save();
          console.log(`  - ${event.title}: pending 신청자 없음, 스킵`);
          continue;
        }

        // 정렬: 어린 사람 우선(birthDate desc), tiebreak appliedAt asc
        const compare = (a, b) => {
          const aBirth = a.userId?.birthDate ? new Date(a.userId.birthDate).getTime() : 0;
          const bBirth = b.userId?.birthDate ? new Date(b.userId.birthDate).getTime() : 0;
          if (aBirth !== bBirth) return bBirth - aBirth;
          return new Date(a.appliedAt) - new Date(b.appliedAt);
        };

        const male   = pending.filter(p => p.userId?.gender === 'male').sort(compare);
        const female = pending.filter(p => p.userId?.gender === 'female').sort(compare);
        const other  = pending
          .filter(p => p.userId?.gender !== 'male' && p.userId?.gender !== 'female')
          .sort(compare);

        // 성비 1:1 greedy 할당 (takeM, takeF 균형 유지, 부족하면 반대편에서 채움)
        let takeM = 0, takeF = 0;
        let mIdx = 0, fIdx = 0;
        let slotsLeft = remaining;

        while (slotsLeft > 0 && (mIdx < male.length || fIdx < female.length)) {
          if (mIdx < male.length && (takeM <= takeF || fIdx >= female.length)) {
            takeM++; mIdx++; slotsLeft--;
          } else if (fIdx < female.length) {
            takeF++; fIdx++; slotsLeft--;
          } else {
            break;
          }
        }

        const selected = [
          ...male.slice(0, takeM),
          ...female.slice(0, takeF),
        ];

        // 그래도 자리 남으면 other에서 채움 (어린 순)
        if (slotsLeft > 0 && other.length > 0) {
          const take = Math.min(slotsLeft, other.length);
          selected.push(...other.slice(0, take));
          slotsLeft -= take;
        }

        // 선발자 status='approved' 처리 + 이력 기록
        for (const p of selected) {
          if (!p.statusHistory) p.statusHistory = [];
          p.statusHistory.push({
            previousStatus: p.status || 'pending',
            newStatus: 'approved',
            changedBy: event.creator,
            changerName: 'system-auto',
            changedAt: now,
            isReset: false
          });
          p.status = 'approved';
        }

        event.autoConfirmedAt = now;
        await event.save();

        // 자동 확정된 참가자들에게 일괄 알림 (비치명적, insertMany 1회)
        if (selected.length > 0) {
          await createManyNotifications(selected.map(p => ({
            userId: (p.userId && p.userId._id) || p.userId,
            type: 'auto_confirmed',
            title: `[${event.title}] 참가가 확정되었습니다`,
            link: '/mypage.html',
            meta: { eventId: event._id, eventTitle: event.title, actorName: 'system-auto', status: 'approved' },
          })));
        }

        const takeOther = selected.length - takeM - takeF;
        console.log(`  - ${event.title}: ${selected.length}명 자동 확정 (남:${takeM} 여:${takeF} 그외:${takeOther})`);
      } catch (eventError) {
        console.error(`  - 이벤트 ${event._id} 자동 확정 오류:`, eventError);
      }
    }
  } catch (error) {
    console.error('자동 참가자 확정 스케줄러 오류:', error);
  }
});

// 매 1분마다 행사 종료 시각 경과 이벤트 자동 종료 및 리뷰 알림 발송
const { checkAndAutoEndEvents } = require('./eventAutoEnd');
const autoEndEventsJob = schedule.scheduleJob('* * * * *', async () => {
  await checkAndAutoEndEvents();
});

// 매 15분마다 실행 — 2027년 1월 1일부터 월간 신청 기간 마감 후 미신청자 일괄 자동 경고 부여 (월 1회 멱등 실행)
const autoMonthlyWarningJob = schedule.scheduleJob('*/15 * * * *', async () => {
  try {
    await runAutoMonthlyWarnings();
  } catch (err) {
    console.error('월간 미신청 자동 경고 스케줄러 실행 에러:', err);
  }
});

// 매달 1일 정각(00:00)에 실행되는 월간 번개주최 정산/삭제/생성 스케줄러 (2027-01-01부터 신규 생성 폐지)
const { runMonthlyLightningTask, createCurrentMonthLightningEvent } = require('./lightningMonthlyService');
const monthlyLightningJob = schedule.scheduleJob('0 0 1 * *', async () => {
  try {
    await runMonthlyLightningTask();
  } catch (err) {
    console.error('월간 번개주최 스케줄러 실행 에러:', err);
  }
});

// 서버 부팅 시 점검 (비동기):
// - 2027-01-01 이전: 이번 달 번개주최 이벤트 존재 여부 점검 및 자동 생성
// - 2027-01-01 이후: 현재 기수 전환 1회 보정 및 마감 경과 시 자동 경고 점검
setTimeout(() => {
  const now = new Date();
  if (is2027ReformActive(now)) {
    runSemiAnnualCohortTransition(now).catch(err => {
      console.error('부팅 시 2027 기수 전환 점검 실패:', err);
    });
    runAutoMonthlyWarnings(now).catch(err => {
      console.error('부팅 시 월간 자동 경고 점검 실패:', err);
    });
  } else {
    createCurrentMonthLightningEvent(now).catch(err => {
      console.error('부팅 시 번개주최 이벤트 생성 실패:', err);
    });
  }
}, 3000);

const getSchedulerStatus = () => {
  return {
    schedulers: [
      {
        name: 'resetWarningCounts',
        description: '반기 경고 횟수 리셋 및 2027 기수 전환 (매년 1·7월 1일 01:00)',
        schedule: '0 1 1 1,7 *',
        nextRun: resetWarningCounts.nextInvocation()
      },
      {
        name: 'resetRegularCounts',
        description: '분기별 정기 참가 횟수(regularCount) 초기화 및 totalCount 이관 (매년 1·4·7·10월 1일 00:00)',
        schedule: '0 0 1 1,4,7,10 *',
        nextRun: resetRegularCounts.nextInvocation()
      },
      {
        name: 'processEventAutoConfirmations',
        description: '이벤트 자동 참가자 확정 (성비 1:1, 어린 순)',
        schedule: '*/5 * * * *',
        nextRun: processEventAutoConfirmations.nextInvocation()
      },
      {
        name: 'autoEndEventsJob',
        description: '이벤트 행사 종료 시간 경과 시 자동 종료 및 리뷰 유도 알림 발송',
        schedule: '* * * * *',
        nextRun: autoEndEventsJob.nextInvocation()
      },
      {
        name: 'autoMonthlyWarningJob',
        description: '2027년 월간 신청기간 마감 후 미신청자 일괄 자동 경고 부여',
        schedule: '*/15 * * * *',
        nextRun: autoMonthlyWarningJob.nextInvocation()
      },
      {
        name: 'monthlyLightningJob',
        description: '매달 1일 번개주최 이벤트 정산/삭제 (2027년부터 신규 생성 폐지)',
        schedule: '0 0 1 * *',
        nextRun: monthlyLightningJob.nextInvocation()
      }
    ],
    is2027Reform: is2027ReformActive(),
    currentTime: new Date(),
    timezone: 'Asia/Seoul'
  };
};

module.exports = {
  // 기존 스케줄러 및 함수들
  resetWarningCounts,
  resetRegularCounts,
  transferQuarterlyParticipationCounts,

  getSchedulerStatus,

  // 이벤트 자동 확정 및 종료
  processEventAutoConfirmations,
  autoEndEventsJob,
  autoMonthlyWarningJob,
  monthlyLightningJob
};