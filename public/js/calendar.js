// calendar.js
if (!window.calendarInitialized) {
  const container = document.getElementById('calendar');
  const currentDateElement = document.getElementById('current-date');
  const changeViewButton = document.getElementById('change-view');

  const urlParams = new URLSearchParams(window.location.search);
  const initialView = urlParams.get('view') === 'week' ? 'week' : 'month';

  const calendar = new tui.Calendar(container, {
    defaultView: initialView,
    month: {
      dayNames: ['일', '월', '화', '수', '목', '금', '토'],
      isAlways6Weeks: true,
    },
    calendars: [
      {
        id: 'cal1',
        name: '스태프 이벤트',
        backgroundColor: '#059669',
      },
      {
        id: 'cal2',
        name: '정기모임',
        backgroundColor: '#0A84FE',
      }
    ],
    useFormPopup: false,
    useDetailPopup: true,
    gridSelection: {
      enableDblClick: false,
      enableClick: false,
    }
  });

  function syncViewButtonLabel() {
    if (!changeViewButton) return;
    const isWeek = calendar.getViewName() === 'week';
    changeViewButton.textContent = isWeek ? '월간 보기' : '주간 보기';
  }

  function syncUrlState() {
    try {
      const params = new URLSearchParams(window.location.search);
      const view = calendar.getViewName();
      if (view === 'week') params.set('view', 'week');
      else params.delete('view');
      const qs = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    } catch (_) {}
  }

  async function loadEvents() {
    try {
      const response = await fetch('/events/calendar');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const calendarEvents = await response.json();
      calendar.clear();
      calendar.createEvents(calendarEvents);
    } catch (error) {
      console.error('Error loading events:', error);
    }
  }

  async function checkPlanningDepartmentAccess() {
    try {
      const response = await fetch('/user/info');
      if (!response.ok) return;
      const userData = await response.json();
      const isPlanningDepartment = userData.department === 'planning';
      const isAdmin = userData.role === 'admin';
      const eventManageButton = document.querySelector('.event-manage-button');
      if (eventManageButton) {
        eventManageButton.style.display = (isPlanningDepartment || isAdmin) ? 'inline-flex' : 'none';
      }
    } catch (error) {
      console.error('Error checking user department:', error);
    }
  }

  function updateCurrentDate() {
    const date = calendar.getDate();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    currentDateElement.textContent = `${year}.${month}`;
  }

  calendar.on('beforeCreateEvent', event => {
    calendar.createEvents([event]);
  });

  calendar.on('beforeUpdateEvent', ({ event, changes }) => {
    calendar.updateEvent(event.id, event.calendarId, changes);
  });

  calendar.on('beforeDeleteEvent', event => {
    calendar.deleteEvent(event.id, event.calendarId);
  });

  if (changeViewButton) {
    changeViewButton.addEventListener('click', () => {
      const currentView = calendar.getViewName();
      calendar.changeView(currentView === 'week' ? 'month' : 'week');
      syncViewButtonLabel();
      syncUrlState();
      updateCurrentDate();
    });
  }

  const prevWeekButton = document.getElementById('prev-week');
  if (prevWeekButton) {
    prevWeekButton.addEventListener('click', () => {
      calendar.prev();
      updateCurrentDate();
    });
  }

  const thisWeekButton = document.getElementById('this-week');
  if (thisWeekButton) {
    thisWeekButton.addEventListener('click', () => {
      calendar.today();
      updateCurrentDate();
    });
  }

  const nextWeekButton = document.getElementById('next-week');
  if (nextWeekButton) {
    nextWeekButton.addEventListener('click', () => {
      calendar.next();
      updateCurrentDate();
    });
  }

  syncViewButtonLabel();
  updateCurrentDate();
  loadEvents();
  checkPlanningDepartmentAccess();

  setInterval(loadEvents, 5 * 60 * 1000);
  window.addEventListener('focus', loadEvents);

  window.calendarInitialized = true;
}
