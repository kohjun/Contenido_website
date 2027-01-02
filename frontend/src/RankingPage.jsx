import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronLeft, Star } from 'lucide-react';
import _ from 'lodash';

const RankingPage = () => {
  const [eventRankings, setEventRankings] = useState([]);
  const [participantRankings, setParticipantRankings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { type: 'auth' | 'network', message: string }
  const [currentIndex, setCurrentIndex] = useState(0);
  const cardsToShow = 3;

  const getQuarterInfo = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const quarter = Math.ceil(month / 3);
    const quarterRanges = {
      1: '1 - 3월',
      2: '4 - 6월',
      3: '7 - 9월',
      4: '10 - 12월'
    };
    return `${year}년 ${quarterRanges[quarter]}`;
  };

  useEffect(() => {
    const fetchRankings = async () => {
      try {
        const eventsResponse = await fetch('/events/ended', { credentials: 'include' });
        if (eventsResponse.status === 401 || eventsResponse.status === 403) {
          setErrorState({
            type: 'auth',
            message: '활동 랭킹은 로그인 후 조회할 수 있습니다.'
          });
          setLoading(false);
          return;
        }
        if (!eventsResponse.ok) {
          throw new Error(`HTTP ${eventsResponse.status}`);
        }
        const events = await eventsResponse.json();

        if (!Array.isArray(events)) {
          throw new Error('이벤트 데이터 형식이 올바르지 않습니다.');
        }

        const processedEvents = events.map((event, index) => {
          const d = new Date(event.date);
          const dateLabel = !isNaN(d)
            ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
            : '-';
          const finalCount = event.finalParticipants?.length || 0;
          const cap = event.participants || 1;
          return {
            id: index + 1,
            eventId: event._id,
            title: event.title,
            date: dateLabel,
            participationRate: finalCount / cap,
            participation: `${Math.round((finalCount / cap) * 100)}% (${finalCount}/${event.participants})`,
            participantsCount: event.participants,
            rating: event.rating || 0,
            ratingCount: event.ratingCount || 0,
            ratingScore: (event.rating || 0) * (event.ratingCount || 0),
            description: event.contents,
            price: `${(event.participation_fee || 0).toLocaleString()}원`,
            image: event.images?.[0] ? event.images[0] : '/images/Basic_Event_Image.png'
          };
        });

        const sortedEvents = _.orderBy(
          processedEvents,
          ['ratingScore', 'participationRate'],
          ['desc', 'desc']
        ).map((event, idx) => ({ ...event, id: idx + 1 }));
        setEventRankings(sortedEvents);

        const usersResponse = await fetch('/user/participants/users', { credentials: 'include' });
        if (usersResponse.status === 401 || usersResponse.status === 403) {
          setErrorState({
            type: 'auth',
            message: '활동 랭킹은 로그인 후 조회할 수 있습니다.'
          });
          setLoading(false);
          return;
        }
        if (!usersResponse.ok) {
          throw new Error(`HTTP ${usersResponse.status}`);
        }
        const users = await usersResponse.json();
        const processedUsers = (Array.isArray(users) ? users : [])
          .filter((user) => user.active)
          .map((user) => ({
            name: user.name,
            count: user.participationCount?.regularCount || 0,
            image: user.profileImage || '/images/basic_Image.png'
          }));

        const sortedUsers = _.orderBy(processedUsers, ['count'], ['desc'])
          .slice(0, 20)
          .map((user, index) => ({
            ...user,
            id: index + 1
          }));

        setParticipantRankings(sortedUsers);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching rankings:', err);
        setErrorState({
          type: 'network',
          message: '랭킹 데이터를 불러오지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.'
        });
        setLoading(false);
      }
    };

    fetchRankings();
  }, []);

  const handlePrevCards = () => {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  const handleNextCards = () => {
    if (currentIndex < participantRankings.length - cardsToShow) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#F6F8FB] py-8 px-4">
        <div className="w-full max-w-[960px] mx-auto bg-white border border-slate-900/10 rounded-2xl p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="c-skeleton h-7 w-36" />
            <div className="c-skeleton h-9 w-20" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="c-skeleton h-52" />
            <div className="c-skeleton h-52" />
            <div className="c-skeleton h-52" />
          </div>
          <div className="space-y-3">
            <div className="c-skeleton h-28" />
            <div className="c-skeleton h-28" />
          </div>
        </div>
      </div>
    );
  }

  if (errorState) {
    return (
      <div className="min-h-screen w-full bg-[#F6F8FB] py-8 px-4">
        <div className="w-full max-w-[960px] mx-auto bg-white border border-slate-900/10 rounded-2xl p-6 md:p-8">
          <header className="flex items-center justify-between gap-3 pb-4 mb-8 border-b border-slate-900/5">
            <div className="flex items-center gap-3">
              <a href="/" aria-label="Contenido 홈">
                <img src="/images/HomeLogo.png" alt="CONTENIDO" className="h-5 w-auto block" />
              </a>
              <h1 className="text-xl font-bold text-[#0F172A] tracking-tight m-0">활동 랭킹</h1>
            </div>
            <button
              type="button"
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-900/15 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              onClick={() => (window.location.href = '/index.html')}
            >
              홈으로 이동
            </button>
          </header>

          <div className="bg-[#F4F7FA] rounded-xl py-12 px-6 text-center flex flex-col items-center gap-4">
            <p className="text-sm md:text-base font-semibold text-[#0F172A] m-0">
              {errorState.message}
            </p>
            {errorState.type === 'auth' ? (
              <button
                type="button"
                className="px-5 py-2.5 rounded-lg bg-[#0A84FE] text-white text-sm font-semibold hover:bg-[#006FE0] transition-colors"
                onClick={() => (window.location.href = '/login.html')}
              >
                로그인하기
              </button>
            ) : (
              <button
                type="button"
                className="px-5 py-2.5 rounded-lg bg-[#0A84FE] text-white text-sm font-semibold hover:bg-[#006FE0] transition-colors"
                onClick={() => window.location.reload()}
              >
                다시 불러오기
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F6F8FB] py-6 md:py-8 px-4">
      <div className="w-full max-w-[960px] mx-auto bg-white border border-slate-900/10 rounded-2xl p-5 md:p-8 space-y-8">
        {/* 상단 헤더 */}
        <header className="flex items-center justify-between gap-3 pb-4 border-b border-slate-900/5">
          <div className="flex items-center gap-3">
            <a href="/" aria-label="Contenido 홈">
              <img src="/images/HomeLogo.png" alt="CONTENIDO" className="h-5 w-auto block" />
            </a>
            <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight m-0">
              활동 랭킹
            </h1>
          </div>
          <button
            type="button"
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-900/15 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            onClick={() => (window.location.href = '/index.html')}
          >
            홈으로 이동
          </button>
        </header>

        {/* 참여 랭킹 섹션 */}
        <section>
          <div className="flex flex-wrap justify-between items-baseline gap-2 mb-4">
            <h2 className="text-lg font-bold text-[#0F172A] m-0">참여 랭킹</h2>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {getQuarterInfo()} 상위 20명
            </span>
          </div>

          <div className="relative">
            <div className="overflow-hidden rounded-xl">
              <div
                className="flex transition-transform duration-300 ease-out"
                style={{ transform: `translateX(-${currentIndex * (100 / cardsToShow)}%)` }}
              >
                {participantRankings.map((user) => (
                  <div key={user.id} className="flex-none w-1/3 px-1.5">
                    <div className="relative rounded-xl overflow-hidden bg-[#F4F7FA]">
                      <div className="absolute top-2.5 left-2.5 z-10 w-7 h-7 rounded-md bg-[#0A84FE] text-white font-bold text-xs flex items-center justify-center tabular-nums">
                        {user.id}
                      </div>
                      <img
                        src={user.image}
                        alt={user.name}
                        onError={(e) => {
                          e.currentTarget.src = '/images/basic_Image.png';
                        }}
                        className="w-full h-44 md:h-56 object-cover block"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-slate-900/70 px-3 py-2.5">
                        <div className="flex justify-between items-baseline gap-1">
                          <h3 className="text-white text-sm md:text-base font-bold truncate m-0">
                            {user.name}
                          </h3>
                          <div className="text-white text-base md:text-lg font-bold whitespace-nowrap tabular-nums">
                            {user.count}회
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              aria-label="이전 참여자 보기"
              onClick={handlePrevCards}
              className={`absolute top-1/2 left-2 -translate-y-1/2 w-8 h-8 flex items-center justify-center bg-white border border-slate-900/15 text-slate-800 rounded-full transition-colors ${
                currentIndex === 0
                  ? 'opacity-35 cursor-not-allowed'
                  : 'hover:bg-slate-50'
              }`}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="다음 참여자 보기"
              onClick={handleNextCards}
              className={`absolute top-1/2 right-2 -translate-y-1/2 w-8 h-8 flex items-center justify-center bg-white border border-slate-900/15 text-slate-800 rounded-full transition-colors ${
                currentIndex >= participantRankings.length - cardsToShow
                  ? 'opacity-35 cursor-not-allowed'
                  : 'hover:bg-slate-50'
              }`}
              disabled={currentIndex >= participantRankings.length - cardsToShow}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* 이벤트 랭킹 섹션 */}
        <section>
          <div className="flex flex-wrap justify-between items-baseline gap-2 mb-4">
            <h2 className="text-lg font-bold text-[#0F172A] m-0">이벤트 랭킹</h2>
            <span className="text-xs font-semibold text-slate-500">평점 및 참가율 기준</span>
          </div>

          <div className="space-y-3">
            {eventRankings.slice(0, 20).map((event) => (
              <article
                key={event.eventId || event.id}
                className="flex flex-col md:flex-row border border-slate-900/10 rounded-xl overflow-hidden bg-white cursor-pointer hover:bg-[#F8FAFC] hover:border-slate-900/20 transition-colors"
                onClick={() => (window.location.href = `/ranking/${event.eventId}`)}
              >
                <div className="relative md:w-56 flex-shrink-0 bg-[#F4F7FA]">
                  <div className="absolute top-2.5 left-2.5 z-10 w-7 h-7 rounded-md bg-[#0A84FE] text-white font-bold text-xs flex items-center justify-center tabular-nums">
                    {event.id}
                  </div>
                  <img
                    src={event.image}
                    alt={event.title}
                    onError={(e) => {
                      e.currentTarget.src = '/images/Basic_Event_Image.png';
                    }}
                    className="w-full h-40 md:h-full object-cover block"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-2 min-w-0">
                  <div>
                    <div className="flex justify-between items-baseline gap-2 mb-1.5">
                      <h3 className="text-base font-bold text-[#0F172A] truncate m-0">
                        {event.title}
                      </h3>
                      <span className="text-slate-500 text-xs whitespace-nowrap tabular-nums">
                        {event.date}
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs md:text-sm leading-relaxed line-clamp-2 m-0">
                      {event.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900/5">
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 tabular-nums">
                      <span>참가율 {event.participation}</span>
                      <span className="inline-flex items-center gap-1 text-[#0F172A]">
                        <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400" />
                        {Number(event.rating).toFixed(1)} ({event.ratingCount})
                      </span>
                    </div>
                    <span className="text-sm font-bold text-[#0A84FE] tabular-nums">
                      {event.price}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default RankingPage;
