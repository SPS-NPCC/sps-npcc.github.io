import {
  state, escapeHtml, isPastDate, daysUntil, formatDate,
  getDisplayName, formatRankName, profileIdFromEmail, BADGE_CATALOG,
  isTaskAssignedToUser, isUserAssignedToHq, getPendingActionItemsForRole,
  navigateTo, openPreviewModal
} from "./core.js";

function formatShortWeekday(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const d = new Date(`${clean}T00:00:00+08:00`);
  if (isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-SG', { weekday: 'short', timeZone: 'Asia/Singapore' }).format(d).toUpperCase();
  } catch {
    return ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getDay()];
  }
}

function formatShortDayMonth(dateStr) {
  if (!dateStr) return '';
  const clean = String(dateStr).slice(0, 10);
  const d = new Date(`${clean}T00:00:00+08:00`);
  if (isNaN(d.getTime())) return clean;
  try {
    return new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short', timeZone: 'Asia/Singapore' }).format(d);
  } catch {
    return clean;
  }
}

function countEarnedBadges(earnedBadges = {}) {
  if (!earnedBadges) return 0;
  let total = 0;
  BADGE_CATALOG.forEach(badge => {
    const list = Array.isArray(badge.progressive) ? badge.progressive : null;
    const found = new Set();
    const addUpTo = (val) => {
      if (!val) return;
      if (!list) { found.add(String(val)); return; }
      const idx = list.indexOf(val);
      if (idx >= 0) {
        for (let i = 0; i <= idx; i++) found.add(list[i]);
      } else {
        found.add(String(val));
      }
    };
    const raw = earnedBadges[badge.id];
    if (Array.isArray(raw)) raw.forEach(addUpTo);
    else if (raw && typeof raw === 'object') Object.entries(raw).forEach(([k, v]) => { if (v) addUpTo(k); });
    else if (raw) addUpTo(raw);

    if (badge.id === 'drill_class' && earnedBadges.drill_1st) addUpTo('1st Class');
    if (badge.id === 'road_civil_defence') {
      if (earnedBadges.road_safety) addUpTo('Road Safety');
      if (earnedBadges.civil_defence) addUpTo('Civil Defence');
    }
    if (badge.id === 'community_policing') {
      if (earnedBadges.crime_prev) addUpTo('Crime Prevention');
      if (earnedBadges.cssp) addUpTo('CSSP');
      if (earnedBadges.cybercrime) addUpTo('Cybercrime Prevention');
      if (earnedBadges.pya) addUpTo('PYA');
    }
    if (badge.id === 'campcraft_atc') {
      if (earnedBadges.campcraft) addUpTo('Campcraft');
      if (earnedBadges.atc_stc) addUpTo('ATC');
    }
    if (badge.id === 'cpib_sana') {
      if (earnedBadges.cpib) addUpTo('CPIB');
      if (earnedBadges.sana) addUpTo('SANA');
    }
    if (badge.id === 'hfs' && earnedBadges.sgsecure) addUpTo('Earned');
    total += found.size;
  });
  return total;
}

function getUpcomingActivities(profile) {
  const items = [];
  (state.allTrainingNotices || [])
    .filter(n => n.status === 'Approved' && !isPastDate(n.trainingDate))
    .forEach(n => items.push({
      id: n.id,
      kind: 'UTN',
      title: n.title || 'Unit Training',
      date: n.trainingDate,
      meta: `Unit Training • ${formatShortDayMonth(n.trainingDate)}`,
      url: n.url || ''
    }));

  (state.allHqActivities || [])
    .filter(a => !isPastDate(a.date) && isUserAssignedToHq(a, profile))
    .forEach(a => items.push({
      id: a.id,
      kind: 'HQ',
      title: a.title || 'HQ Activity',
      date: a.date,
      meta: `${a.venue || 'HQ / External'} • ${formatShortDayMonth(a.date)}`,
      url: a.link || ''
    }));

  return items.sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'));
}

function renderDiagonalAccentSvg() {
  return `
    <svg class="hidden sm:block pointer-events-none absolute -right-4 top-0 h-full w-48 opacity-85" viewBox="0 0 200 180" fill="none" aria-hidden="true">
      <polygon points="95,0 120,0 60,180 35,180" fill="#176849"/>
      <polygon points="135,0 160,0 100,180 75,180" fill="#176849"/>
      <polygon points="175,0 200,0 140,180 115,180" fill="#176849" fill-opacity="0.7"/>
      <polygon points="196,110 200,110 176,180 172,180" fill="#C6A45A"/>
    </svg>
  `;
}

function renderKpiCard({ id, accentColor, label, value, sub, clickable = true }) {
  return `
    <button type="button" ${id ? `id="${id}"` : ''} class="w-full text-left bg-white rounded-2xl border border-slate-200 shadow-[0_1px_2px_rgba(8,25,48,0.04)] p-4 sm:p-5 flex items-stretch gap-3.5 transition ${clickable ? 'hover:border-slate-300 hover:shadow-sm cursor-pointer' : 'cursor-default'}">
      <span class="w-1.5 rounded-full shrink-0" style="background-color: ${accentColor};" aria-hidden="true"></span>
      <div class="min-w-0">
        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">${escapeHtml(label)}</div>
        <div class="text-2xl sm:text-3xl font-extrabold text-navy-900 mt-1 leading-none tracking-tight">${escapeHtml(String(value))}</div>
        <div class="text-xs text-slate-500 mt-1.5 truncate">${escapeHtml(sub)}</div>
      </div>
    </button>
  `;
}

// ==========================================
// 1. CADET DASHBOARD (IMMERSIVE PERSONAL HOME)
// ==========================================
export function renderCadetDashboard(container) {
  const profile = state.currentUserProfile;
  const role = state.activeRoleView || 'Cadet';
  const myProfileId = profileIdFromEmail(profile?.email || '');
  const myPubProfile = (state.allProfiles || []).find(p => p.id === myProfileId) || null;

  const upcoming = getUpcomingActivities(profile);
  const nextAct = upcoming[0] || null;
  const nextDiff = nextAct ? daysUntil(nextAct.date) : null;
  const nextSub = nextAct
    ? `${formatShortDayMonth(nextAct.date)}${nextDiff === 0 ? ' • Today' : nextDiff === 1 ? ' • Tomorrow' : ` • ${nextAct.kind === 'UTN' ? 'Training' : 'HQ Event'}`}`
    : 'No upcoming events';

  const openTasks = (state.allTasks || []).filter(t => t.status !== 'Done' && isTaskAssignedToUser(t, role, profile));
  const pendingActions = getPendingActionItemsForRole(role, profile?.email); // pending reflection prompts
  const totalOpenCount = openTasks.length + pendingActions.length;

  const badgeCount = countEarnedBadges(myPubProfile?.badges);
  const trophyCount = (myPubProfile?.trophies || []).length;

  const latestShoutout = (state.allShoutouts || [])[0] || null;
  const activePoll = state.unitHome?.poll || null;
  const squadStr = profile?.level && profile.level !== 'N/A' ? ` • ${profile.level}` : '';

  // Build "Up Next" feed (max 5 items)
  const upNextItems = [];
  upcoming.slice(0, 2).forEach(act => {
    upNextItems.push({
      title: act.title,
      sub: act.meta,
      btnLabel: 'VIEW',
      btnClass: 'bg-brand-green hover:bg-brand-greenDark text-white',
      action: act.url ? `preview:${act.kind}:${act.id}` : 'nav:schedule'
    });
  });
  pendingActions.slice(0, 2).forEach(act => {
    upNextItems.push({
      title: act.title.replace(/^Submit Reflection:\s*/i, 'Reflection due: '),
      sub: act.meta,
      btnLabel: 'OPEN',
      btnClass: 'bg-[#3b6694] hover:bg-[#2f537a] text-white',
      action: 'nav:reflections'
    });
  });
  openTasks.slice(0, 2).forEach(t => {
    upNextItems.push({
      title: t.title,
      sub: t.dueDate ? `Task due ${formatShortDayMonth(t.dueDate)}` : `Assigned by ${t.createdBy || 'Instructor'}`,
      btnLabel: 'OPEN',
      btnClass: 'bg-navy-900 hover:bg-navy-800 text-white',
      action: 'nav:tasks'
    });
  });

  container.innerHTML = `
    <div class="space-y-6">
      <!-- IMMERSIVE HERO -->
      <section class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-[#0e3b2a] text-white shadow-md px-6 py-7 sm:px-8 sm:py-9">
        ${renderDiagonalAccentSvg()}
        <div class="relative z-10 max-w-xl space-y-2">
          <div class="text-[11px] font-bold uppercase tracking-[0.16em] text-gold-400">Serve / Learn / Lead</div>
          <h2 class="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">Your next chapter starts here.</h2>
          <p class="text-sm text-slate-300">Welcome back, <strong class="text-white">${escapeHtml(formatRankName(profile) || 'Cadet')}</strong>${escapeHtml(squadStr)}</p>
        </div>
      </section>

      <!-- 3 KPI CARDS -->
      <section class="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4" aria-label="Personal summary">
        ${renderKpiCard({
          id: 'cd-kpi-next',
          accentColor: '#176849',
          label: 'Next Activity',
          value: nextAct ? formatShortWeekday(nextAct.date) : '—',
          sub: nextSub
        })}
        ${renderKpiCard({
          id: 'cd-kpi-tasks',
          accentColor: '#C6A45A',
          label: 'My Tasks',
          value: totalOpenCount,
          sub: totalOpenCount === 0 ? 'All caught up' : `${totalOpenCount} open action${totalOpenCount === 1 ? '' : 's'}`
        })}
        <div class="col-span-2 lg:col-span-1">
          ${renderKpiCard({
            id: 'cd-kpi-progress',
            accentColor: '#3b6694',
            label: 'My Progress',
            value: badgeCount,
            sub: `Badges • ${trophyCount} troph${trophyCount === 1 ? 'y' : 'ies'}`
          })}
        </div>
      </section>

      <!-- 2-COLUMN BODY: UP NEXT + UNIT HIGHLIGHTS -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-[0_1px_2px_rgba(8,25,48,0.04)] p-5 sm:p-6 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-brand-green">Up Next</h3>
            <button type="button" data-dash-nav="schedule" class="dash-nav-btn text-xs font-semibold text-slate-500 hover:text-navy-900">View schedule →</button>
          </div>

          ${upNextItems.length === 0 ? `
            <div class="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-1">
              <p class="text-sm font-semibold text-navy-900">You're all caught up.</p>
              <p class="text-xs text-slate-500">No upcoming trainings, tasks, or reflection prompts due right now.</p>
            </div>
          ` : `
            <div class="divide-y divide-slate-100">
              ${upNextItems.slice(0, 5).map(item => `
                <div class="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-sm font-bold text-navy-900 truncate">${escapeHtml(item.title)}</div>
                    <div class="text-xs text-slate-500 mt-0.5 truncate">${escapeHtml(item.sub)}</div>
                  </div>
                  <button type="button" data-upnext-action="${escapeHtml(item.action)}" class="upnext-btn shrink-0 px-4 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition ${item.btnClass}">
                    ${escapeHtml(item.btnLabel)}
                  </button>
                </div>
              `).join('')}
            </div>
          `}
        </section>

        <section class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-[0_1px_2px_rgba(8,25,48,0.04)] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div class="space-y-3">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-navy-900">Unit Highlights</h3>
            <p class="text-xs text-slate-500 leading-relaxed">
              Trophy case, shoutouts, active polls, and Instagram highlights from around the unit.
            </p>
            ${latestShoutout ? `
              <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1">
                <div class="text-[10px] font-bold uppercase tracking-wider text-gold-600">Latest Shoutout</div>
                <p class="text-xs text-slate-700 line-clamp-2">"${escapeHtml(latestShoutout.message)}"</p>
                <div class="text-[11px] text-slate-400">— ${escapeHtml(latestShoutout.authorName || 'Unit')}</div>
              </div>
            ` : ''}
            ${activePoll && activePoll.question ? `
              <div class="rounded-xl bg-brand-greenSoft/70 border border-brand-green/20 px-3 py-2 text-xs text-navy-900">
                <span class="font-bold text-brand-green">Active Poll:</span> ${escapeHtml(activePoll.question)}
              </div>
            ` : ''}
          </div>

          <div class="space-y-3 pt-1">
            <button type="button" data-dash-nav="unithub" class="dash-nav-btn inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-brand-green hover:bg-brand-greenDark text-white text-xs font-bold tracking-wide transition">
              EXPLORE UNIT HUB
            </button>
            <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button type="button" data-dash-nav="uniform" class="dash-nav-btn text-xs font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">Uniform Guide</button>
              <button type="button" data-dash-nav="hardskills" class="dash-nav-btn text-xs font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">Hard Skills</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  document.getElementById('cd-kpi-next')?.addEventListener('click', () => navigateTo('schedule'));
  document.getElementById('cd-kpi-tasks')?.addEventListener('click', () => navigateTo('tasks'));
  document.getElementById('cd-kpi-progress')?.addEventListener('click', () => navigateTo('unithub'));

  container.querySelectorAll('.dash-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.dashNav));
  });

  container.querySelectorAll('.upnext-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.upnextAction || '';
      if (act.startsWith('nav:')) {
        navigateTo(act.slice(4));
      } else if (act.startsWith('preview:')) {
        const [, kind, id] = act.split(':');
        if (kind === 'UTN') {
          const n = (state.allTrainingNotices || []).find(x => x.id === id);
          if (n?.url) openPreviewModal(n.title, `Unit Training Notice • ${n.trainingDate}`, n.url);
          else navigateTo('schedule');
        } else {
          const a = (state.allHqActivities || []).find(x => x.id === id);
          if (a?.link) openPreviewModal(a.title, `HQ Activity • ${a.date}`, a.link);
          else navigateTo('schedule');
        }
      }
    });
  });
}

// ==========================================
// 2. CADET LEADER (CL) DASHBOARD (SQUAD LEADERSHIP HOME)
// ==========================================
export function renderCLDashboard(container) {
  const profile = state.currentUserProfile;
  const role = 'CL';
  const myEmail = (profile?.email || '').toLowerCase();
  const squadLevel = profile?.level && profile.level !== 'N/A' ? profile.level : '';

  const upcoming = getUpcomingActivities(profile);
  const nextAct = upcoming[0] || null;

  const openTasks = (state.allTasks || []).filter(t => t.status !== 'Done' && isTaskAssignedToUser(t, role, profile));
  const pendingActions = getPendingActionItemsForRole(role, profile?.email);
  const revisionItems = pendingActions.filter(a => a.targetTab === 'submissions' || a.targetTab === 'hardskills');
  const promptItems = pendingActions.filter(a => a.targetTab === 'reflections');

  const activeUTNs = (state.allTrainingNotices || []).filter(n => !isPastDate(n.trainingDate) && n.status !== 'Approved');
  const activeLPs = (state.allLessonPlans || []).filter(lp => !isPastDate(lp.trainingDate) && lp.status !== 'Approved');
  const activeMinutes = (state.allDebriefMinutes || []).filter(m => !isPastDate(m.trainingDate) && m.status !== 'Approved');
  const activeSubmissionsCount = activeUTNs.length + activeLPs.length + activeMinutes.length;

  // Count squad members from privacy-safe cadetProfiles (accessible to CLs)
  const squadMembers = (state.allProfiles || []).filter(p =>
    ['Cadet', 'CL'].includes(p.role) && (!squadLevel || p.level === squadLevel)
  );

  // Build Leadership Checklist (revisions first, then tasks & prompts)
  const checklist = [];
  revisionItems.slice(0, 3).forEach(r => {
    checklist.push({
      title: r.title,
      sub: r.meta,
      btnLabel: 'REVISE',
      btnClass: 'bg-gold-500 hover:bg-gold-600 text-navy-950',
      nav: { tab: r.targetTab, subTab: r.subTab }
    });
  });
  promptItems.slice(0, 2).forEach(pr => {
    checklist.push({
      title: pr.title,
      sub: pr.meta,
      btnLabel: 'OPEN',
      btnClass: 'bg-[#3b6694] hover:bg-[#2f537a] text-white',
      nav: { tab: 'reflections' }
    });
  });
  openTasks.slice(0, 3).forEach(t => {
    checklist.push({
      title: t.title,
      sub: t.dueDate ? `Due ${formatShortDayMonth(t.dueDate)} • ${t.status}` : t.status,
      btnLabel: 'OPEN',
      btnClass: 'bg-navy-900 hover:bg-navy-800 text-white',
      nav: { tab: 'tasks' }
    });
  });

  const needsRevCount = revisionItems.length;

  container.innerHTML = `
    <div class="space-y-6">
      <!-- RESTRAINED COMMAND/IMMERSIVE HERO -->
      <section class="relative overflow-hidden rounded-2xl bg-navy-900 text-white shadow-md px-6 py-6 sm:px-8 sm:py-8">
        ${renderDiagonalAccentSvg()}
        <div class="relative z-10 max-w-xl space-y-1.5">
          <div class="text-[11px] font-bold uppercase tracking-[0.16em] text-gold-400">Lead Your Squad</div>
          <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight">Squad dashboard</h2>
          <p class="text-xs sm:text-sm text-slate-300">${escapeHtml(formatRankName(profile) || 'Cadet Leader')}${squadLevel ? ` • ${escapeHtml(squadLevel)}` : ''}</p>
        </div>
      </section>

      <!-- 3 KPI CARDS -->
      <section class="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4" aria-label="Squad leadership summary">
        ${renderKpiCard({
          id: 'cl-kpi-tasks',
          accentColor: '#C6A45A',
          label: 'Squad Tasks',
          value: openTasks.length + promptItems.length,
          sub: openTasks.length === 0 ? 'All tasks cleared' : 'Need action'
        })}
        ${renderKpiCard({
          id: 'cl-kpi-subs',
          accentColor: needsRevCount > 0 ? '#B94242' : '#176849',
          label: 'Submissions',
          value: activeSubmissionsCount,
          sub: needsRevCount > 0 ? `${needsRevCount} need revision` : 'In vetting / active'
        })}
        <div class="col-span-2 lg:col-span-1">
          ${renderKpiCard({
            id: 'cl-kpi-next',
            accentColor: '#3b6694',
            label: 'Next Training',
            value: nextAct ? formatShortWeekday(nextAct.date) : '—',
            sub: nextAct ? `${formatShortDayMonth(nextAct.date)} • Prepare team` : 'No upcoming training'
          })}
        </div>
      </section>

      <!-- 2-COLUMN BODY: LEADERSHIP CHECKLIST + SQUAD PULSE -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-[0_1px_2px_rgba(8,25,48,0.04)] p-5 sm:p-6 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-brand-green">Leadership Checklist</h3>
            <button type="button" id="cl-new-sub-btn" class="text-xs font-semibold text-navy-900 hover:underline">+ New submission →</button>
          </div>

          ${checklist.length === 0 ? `
            <div class="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-1">
              <p class="text-sm font-semibold text-navy-900">All checklist items cleared.</p>
              <p class="text-xs text-slate-500">No revisions requested or open tasks waiting on you.</p>
            </div>
          ` : `
            <div class="divide-y divide-slate-100">
              ${checklist.slice(0, 5).map((item, idx) => `
                <div class="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-sm font-bold text-navy-900 truncate">${escapeHtml(item.title)}</div>
                    <div class="text-xs text-slate-500 mt-0.5 truncate">${escapeHtml(item.sub)}</div>
                  </div>
                  <button type="button" data-cl-idx="${idx}" class="cl-chk-btn shrink-0 px-4 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition ${item.btnClass}">
                    ${escapeHtml(item.btnLabel)}
                  </button>
                </div>
              `).join('')}
            </div>
          `}
        </section>

        <section class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-[0_1px_2px_rgba(8,25,48,0.04)] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div class="space-y-3">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-navy-900">Squad Pulse</h3>
            <p class="text-xs text-slate-500 leading-relaxed">
              Quick overview of your ${squadLevel ? escapeHtml(squadLevel) : 'unit'} submission pipeline and community hub.
            </p>
            <div class="grid grid-cols-2 gap-2.5 text-xs">
              <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div class="text-[10px] font-bold uppercase text-slate-400">UTNs / LPs</div>
                <div class="text-lg font-extrabold text-navy-900 mt-0.5">${activeUTNs.length} / ${activeLPs.length}</div>
                <div class="text-[11px] text-slate-500">Active upcoming</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div class="text-[10px] font-bold uppercase text-slate-400">${squadLevel ? escapeHtml(squadLevel) : 'Unit'} Profiles</div>
                <div class="text-lg font-extrabold text-navy-900 mt-0.5">${squadMembers.length}</div>
                <div class="text-[11px] text-slate-500">In Trophy Case</div>
              </div>
            </div>
          </div>

          <div class="space-y-3 pt-1">
            <button type="button" data-dash-nav="unithub" class="dash-nav-btn inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-brand-green hover:bg-brand-greenDark text-white text-xs font-bold tracking-wide transition">
              OPEN UNIT HUB
            </button>
            <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button type="button" data-dash-nav="submissions" class="dash-nav-btn text-xs font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">Submissions</button>
              <button type="button" data-dash-nav="hardskills" class="dash-nav-btn text-xs font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">Hard Skills</button>
              <button type="button" data-dash-nav="uniform" class="dash-nav-btn text-xs font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">Uniform</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  document.getElementById('cl-kpi-tasks')?.addEventListener('click', () => navigateTo('tasks'));
  document.getElementById('cl-kpi-subs')?.addEventListener('click', () => navigateTo('submissions'));
  document.getElementById('cl-kpi-next')?.addEventListener('click', () => navigateTo('schedule'));
  document.getElementById('cl-new-sub-btn')?.addEventListener('click', () => navigateTo('submissions', { subTab: 'utn' }));

  container.querySelectorAll('.dash-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.dashNav));
  });

  container.querySelectorAll('.cl-chk-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = checklist[Number(btn.dataset.clIdx)];
      if (item?.nav) navigateTo(item.nav.tab, item.nav);
    });
  });
}
