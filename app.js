import { signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { doc, getDoc, setDoc, collection, getDocs, onSnapshot, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { auth, db, provider, state, ROLE_TABS, escapeHtml, formatSGD, getMillis, todayISO, getPendingActionItemsForRole, getUpcomingBirthdays, isTaskAssignedToUser, formatRankName, navigateTo, getNotificationsForUser, markNotifRead, markAllNotifsRead, isQuietHoursSGT, showToast } from "./core.js";
import { renderHomePage } from "./home.js";
import { renderSubmissionsHub, renderVettingHub } from "./vetting.js";
import { renderScheduleAndHq } from "./schedule.js";
import { renderOpsHub, renderTaskManager } from "./ops.js";
import { renderHardSkillsHub, renderReflectionBoard } from "./cadet.js";
import { renderAdminPanel } from "./admin.js";
import { renderUniformPage } from "./uniform.js";
import { renderSdpPage } from "./sdp.js";
import { renderProfilesPage } from "./profiles.js";

const ROLE_PURPOSE = {
  TO: 'Command oversight, final UTN approvals, attendance & budget governance.',
  HO: 'Unit oversight, vetting support, attendance, budget & cadet development.',
  CI: 'Vet UTNs, Lesson Plans & Debrief Minutes; guide standards & profiles.',
  CL: 'Submit UTNs, Lesson Plans & Debrief Minutes; execute squad training.',
  Cadet: 'Check upcoming training, uniform readiness, Hard Skills & reflections.'
};

let unsubscribes = [];

const screens = {
  loading: document.getElementById('loading-screen'),
  login: document.getElementById('login-screen'),
  pending: document.getElementById('pending-screen'),
  app: document.getElementById('app-shell')
};

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => el.classList.toggle('hidden', key !== name));
}

function clearListeners() {
  unsubscribes.forEach(fn => fn());
  unsubscribes = [];
}

// Cross-module navigation handler
window.addEventListener('portal-navigate', (e) => {
  const { tab, subTab, filterValue, opsSubTab } = e.detail || {};
  if (!tab) return;
  state.activeTab = tab;
  if (tab === 'vetting' && subTab) {
    state.vettingSubTab = subTab;
    state.vettingArchive = false;
    if (filterValue) {
      if (subTab === 'utn') state.utnFilter = filterValue;
      if (subTab === 'lp') state.lpFilter = filterValue;
      if (subTab === 'links') state.linkFilter = filterValue;
      if (subTab === 'minutes') state.minutesFilter = filterValue;
    }
  }
  if (tab === 'submissions' && subTab) {
    state.submissionSubTab = subTab;
    state.submissionArchive = false;
  }
  if (tab === 'ops' && opsSubTab) {
    state.opsSubTab = opsSubTab;
  }
  renderNavAndContent();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Auth Buttons
document.getElementById('google-login-btn').addEventListener('click', async () => {
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    errEl.textContent = err.code === 'auth/unauthorized-domain'
      ? 'Domain not authorized yet. Add your GitHub Pages domain in Firebase Console → Authentication → Settings → Authorized domains.'
      : err.message;
    errEl.classList.remove('hidden');
  }
});

let notifTimer = null;

function clearNotifTimer() {
  if (notifTimer) { clearInterval(notifTimer); notifTimer = null; }
}

const handleLogout = () => {
  clearListeners();
  clearNotifTimer();
  const dd = document.getElementById('notif-dropdown');
  const bb = document.getElementById('notif-bell-btn');
  dd?.classList.add('hidden');
  bb?.setAttribute('aria-expanded', 'false');
  signOut(auth);
};

// Notification Bell Toggle, Outside Click & Escape key
const notifBellBtn = document.getElementById('notif-bell-btn');
const notifDropdown = document.getElementById('notif-dropdown');
const notifMarkAllBtn = document.getElementById('notif-mark-all-btn');

function closeNotifDropdown() {
  notifDropdown?.classList.add('hidden');
  notifBellBtn?.setAttribute('aria-expanded', 'false');
}

if (notifBellBtn && notifDropdown) {
  notifBellBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = notifDropdown.classList.contains('hidden');
    notifDropdown.classList.toggle('hidden', !willOpen);
    notifBellBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) renderNotificationBell();
  });
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('notif-wrap');
    if (wrap && !wrap.contains(e.target)) closeNotifDropdown();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !notifDropdown.classList.contains('hidden')) {
      closeNotifDropdown();
      notifBellBtn.focus();
    }
  });
}

if (notifMarkAllBtn) {
  notifMarkAllBtn.addEventListener('click', () => {
    if (!state.currentUserProfile) return;
    const all = getNotificationsForUser(state.activeRoleView, state.currentUserProfile);
    markAllNotifsRead(state.currentUserProfile.email, all.map(n => n.id));
    renderNotificationBell();
    showToast('All notifications marked as read.', 'info');
  });
}

function formatNotifTime(ts) {
  if (!ts) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
}

export function renderNotificationBell() {
  const badge = document.getElementById('notif-badge');
  const headerCount = document.getElementById('notif-header-count');
  const quietBanner = document.getElementById('notif-quiet-banner');
  const listEl = document.getElementById('notif-list');
  if (!badge || !listEl || !state.currentUserProfile) return;

  const notifs = getNotificationsForUser(state.activeRoleView, state.currentUserProfile);
  const unread = notifs.filter(n => !n.read);

  if (unread.length > 0) {
    badge.textContent = unread.length > 99 ? '99+' : String(unread.length);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
  if (headerCount) headerCount.textContent = String(unread.length);
  if (quietBanner) quietBanner.classList.toggle('hidden', !isQuietHoursSGT());

  if (notifs.length === 0) {
    listEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">You're all caught up! No new notifications.</div>`;
    return;
  }

  listEl.innerHTML = notifs.slice(0, 30).map((n, idx) => `
    <button type="button" data-nidx="${idx}" class="notif-item-btn w-full text-left px-4 py-3 flex items-start gap-3 transition hover:bg-slate-50 ${
      n.read ? 'bg-white' : (n.urgent ? 'bg-red-50/60' : 'bg-amber-50/40')
    }">
      <span class="text-base leading-none mt-0.5 shrink-0" aria-hidden="true">${n.icon}</span>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] font-bold uppercase tracking-wide ${n.urgent ? 'text-red-700' : 'text-navy-700'}">${escapeHtml(n.category)}</span>
          <span class="text-[10px] text-slate-400 shrink-0">${escapeHtml(formatNotifTime(n.ts))}</span>
        </div>
        <div class="text-xs ${n.read ? 'font-medium text-slate-700' : 'font-bold text-navy-900'} mt-0.5 leading-snug">${escapeHtml(n.title)}</div>
        <div class="text-[11px] text-slate-500 mt-0.5 leading-snug">${escapeHtml(n.meta)}</div>
      </div>
      ${!n.read ? `<span class="w-2 h-2 rounded-full ${n.urgent ? 'bg-red-500' : 'bg-gold-500'} mt-1.5 shrink-0" aria-label="Unread"></span>` : ''}
    </button>
  `).join('');

  listEl.querySelectorAll('.notif-item-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = notifs[Number(btn.dataset.nidx)];
      if (!item) return;
      markNotifRead(state.currentUserProfile.email, item.id);
      closeNotifDropdown();
      renderNotificationBell();
      if (item.nav) navigateTo(item.nav.tab, item.nav);
    });
  });
}
document.getElementById('logout-btn').addEventListener('click', handleLogout);
document.getElementById('pending-logout-btn').addEventListener('click', handleLogout);

// Admin Role Preview Switcher
document.getElementById('preview-role-select').addEventListener('change', (e) => {
  state.activeRoleView = e.target.value;
  state.activeTab = getVisibleTabs()[0].id;
  renderNavAndContent();
  renderNotificationBell();
  showToast(`Previewing portal as ${state.activeRoleView}.`, 'info');
});

// Auth Listener
onAuthStateChanged(auth, async (user) => {
  clearListeners();
  if (!user) {
    state.currentUserProfile = null;
    showScreen('login');
    return;
  }

  showScreen('loading');
  try {
    const email = user.email.trim().toLowerCase();
    const userRef = doc(db, 'users', email);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      state.currentUserProfile = { email, ...userSnap.data() };
    } else {
      const existingUsers = await getDocs(collection(db, 'users'));
      if (existingUsers.empty) {
        const initialAdmin = {
          name: user.displayName || 'Honorary Officer',
          rank: 'HO',
          role: 'HO',
          level: 'N/A',
          isAdmin: true,
          createdAt: serverTimestamp()
        };
        await setDoc(userRef, initialAdmin);
        state.currentUserProfile = { email, ...initialAdmin };
      } else {
        document.getElementById('pending-email').textContent = email;
        showScreen('pending');
        return;
      }
    }

    state.activeRoleView = state.currentUserProfile.role;
    const lvlStr = state.currentUserProfile.level && state.currentUserProfile.level !== 'N/A'
      ? ` • ${state.currentUserProfile.level}` : '';
    document.getElementById('user-subtitle').textContent =
      `${formatRankName(state.currentUserProfile)} • ${state.currentUserProfile.role}${lvlStr}${state.currentUserProfile.isAdmin ? ' (Website Admin)' : ''}`;

    const previewWrap = document.getElementById('preview-role-wrap');
    if (state.currentUserProfile.isAdmin) {
      previewWrap.classList.remove('hidden'); previewWrap.classList.add('flex');
      document.getElementById('preview-role-select').value = state.activeRoleView;
    } else {
      previewWrap.classList.add('hidden'); previewWrap.classList.remove('flex');
    }

    startRealtimeListeners();
    clearNotifTimer();
    notifTimer = setInterval(renderNotificationBell, 60000);
    state.activeTab = getVisibleTabs()[0].id;
    renderNavAndContent();
    renderNotificationBell();
    showScreen('app');
  } catch (err) {
    console.error('Portal initialization error:', err);
    const errEl = document.getElementById('login-error');
    errEl.textContent = `Could not load portal: ${err.message}`;
    errEl.classList.remove('hidden');
    showScreen('login');
  }
});

function startRealtimeListeners() {
  const onErr = (name) => (err) => {
    console.warn(`Listener error (${name}):`, err.message);
  };
  const role = state.currentUserProfile?.role;
  const isAdmin = state.currentUserProfile?.isAdmin;
  const isCommand = isAdmin || ['TO', 'HO'].includes(role);

  unsubscribes.push(
    onSnapshot(collection(db, 'cadetProfiles'), (snap) => {
      state.allProfiles = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (state.activeTab === 'home') renderContent();
    }, onErr('cadetProfiles'))
  );

  unsubscribes.push(
    onSnapshot(query(collection(db, 'shoutouts'), orderBy('createdAt', 'desc')), (snap) => {
      state.allShoutouts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (state.activeTab === 'home') renderContent();
    }, onErr('shoutouts'))
  );

  unsubscribes.push(
    onSnapshot(doc(db, 'settings', 'unitHome'), (snap) => {
      if (snap.exists()) {
        state.unitHome = { ...state.unitHome, ...snap.data() };
        renderNotificationBell();
        if (state.activeTab === 'home') renderContent();
      }
    }, onErr('unitHome'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'pollVotes'), (snap) => {
      state.allPollVotes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderNotificationBell();
      if (state.activeTab === 'home') renderContent();
    }, onErr('pollVotes'))
  );

  unsubscribes.push(
    onSnapshot(query(collection(db, 'resources'), orderBy('createdAt', 'desc')), (snap) => {
      state.allResources = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderNavTabs();
      if (['hardskills', 'vetting', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('resources'))
  );

  unsubscribes.push(
    onSnapshot(query(collection(db, 'reflections'), orderBy('createdAt', 'desc')), (snap) => {
      state.allReflections = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (['reflections', 'tasks', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('reflections'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'reflectionPrompts'), (snap) => {
      state.allReflectionPrompts = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
      renderNavTabs();
      if (['reflections', 'tasks', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('reflectionPrompts'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'lessonPlans'), (snap) => {
      state.allLessonPlans = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => getMillis(b.updatedAt || b.createdAt) - getMillis(a.updatedAt || a.createdAt));
      renderNavTabs();
      if (['submissions', 'vetting', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('lessonPlans'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'trainingNotices'), (snap) => {
      state.allTrainingNotices = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.trainingDate || '').localeCompare(a.trainingDate || ''));
      renderNavTabs();
      if (['submissions', 'vetting', 'schedule', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('trainingNotices'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'debriefMinutes'), (snap) => {
      state.allDebriefMinutes = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.trainingDate || '').localeCompare(a.trainingDate || '') || getMillis(b.createdAt) - getMillis(a.createdAt));
      renderNavTabs();
      if (['submissions', 'vetting', 'schedule', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('debriefMinutes'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'tasks'), (snap) => {
      state.allTasks = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      renderNavTabs();
      if (['home', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('tasks'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'hqActivities'), (snap) => {
      state.allHqActivities = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      renderNotificationBell();
      if (['home', 'schedule', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('hqActivities'))
  );

  if (isCommand || role === 'CI') {
    unsubscribes.push(
      onSnapshot(collection(db, 'attendance'), (snap) => {
        state.allAttendance = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        if (state.selectedAttendanceId && !state.allAttendance.some(a => a.id === state.selectedAttendanceId)) {
          state.selectedAttendanceId = state.allAttendance[0]?.id || null;
        }
        if (!state.selectedAttendanceId && state.allAttendance.length > 0) {
          state.selectedAttendanceId = state.allAttendance[0].id;
        }
        if (['ops', 'overview'].includes(state.activeTab)) renderContent();
      }, onErr('attendance'))
    );

    unsubscribes.push(
      onSnapshot(collection(db, 'budgetItems'), (snap) => {
        state.allBudgetItems = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        if (['ops', 'overview'].includes(state.activeTab)) renderContent();
      }, onErr('budgetItems'))
    );

    unsubscribes.push(
      onSnapshot(doc(db, 'settings', 'unitBudget'), (snap) => {
        if (snap.exists()) {
          state.budgetSettings = { ...state.budgetSettings, ...snap.data() };
          if (['ops', 'overview'].includes(state.activeTab)) renderContent();
        }
      }, onErr('unitBudget'))
    );
  }

  if (isCommand || role === 'CI') {
    unsubscribes.push(
      onSnapshot(collection(db, 'users'), (snap) => {
        state.allUsers = snap.docs.map(d => ({ email: d.id, ...d.data() }));
        if (['home', 'admin', 'ops', 'overview', 'schedule'].includes(state.activeTab)) renderContent();
      }, onErr('users'))
    );
  }
}

export function getVisibleTabs() {
  const tabs = [...(ROLE_TABS[state.activeRoleView] || ROLE_TABS.Cadet)];
  if (state.currentUserProfile?.isAdmin) {
    tabs.push({ id: 'admin', label: '⚙️ Admin' });
  }
  return tabs;
}

function getTabBadgeCount(tabId) {
  const actions = getPendingActionItemsForRole(state.activeRoleView, state.currentUserProfile?.email);
  if (tabId === 'vetting') return actions.filter(a => a.targetTab === 'vetting').length;
  if (tabId === 'tasks') {
    const manualOpen = state.allTasks.filter(t =>
      t.status !== 'Done' && isTaskAssignedToUser(t, state.activeRoleView, state.currentUserProfile)
    ).length;
    return actions.length + manualOpen;
  }
  if (tabId === 'submissions') return actions.filter(a => a.targetTab === 'submissions').length;
  return 0;
}

export function renderNavTabs() {
  renderNotificationBell();
  const navEl = document.getElementById('nav-tabs');
  if (!navEl || !state.currentUserProfile) return;
  const tabs = getVisibleTabs();
  navEl.innerHTML = tabs.map(t => {
    const badge = getTabBadgeCount(t.id);
    const active = state.activeTab === t.id;
    return `
      <button type="button" data-tab="${t.id}" ${active ? 'aria-current="page"' : ''} class="tab-btn whitespace-nowrap px-3.5 py-2.5 text-xs font-semibold rounded-lg border-b-2 transition flex items-center gap-1.5 ${
        active
          ? 'border-gold-400 text-gold-400 bg-white/5'
          : 'border-transparent text-slate-300 hover:text-white hover:bg-white/5'
      }">
        <span>${t.label}</span>
        ${badge > 0 ? `<span class="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-red-500 text-white" aria-label="${badge} pending">${badge}</span>` : ''}
      </button>
    `;
  }).join('');

  navEl.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderNavAndContent();
    });
  });
}

function renderRolePurposeStrip(main) {
  const existing = document.getElementById('role-purpose-strip');
  if (existing) existing.remove();
  const purpose = ROLE_PURPOSE[state.activeRoleView];
  if (!purpose || !main) return;
  const strip = document.createElement('div');
  strip.id = 'role-purpose-strip';
  strip.className = 'max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4';
  strip.innerHTML = `
    <div class="bg-white/80 border border-slate-200 rounded-xl px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <div><strong class="text-navy-900">${escapeHtml(state.activeRoleView)} Focus:</strong> ${escapeHtml(purpose)}</div>
      <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">SPS NPCC v3.0</span>
    </div>
  `;
  main.parentNode.insertBefore(strip, main);
}

export function renderNavAndContent() {
  renderNavTabs();
  renderRolePurposeStrip(document.getElementById('main-content'));
  renderContent();
}

export function renderContent() {
  const main = document.getElementById('main-content');
  switch (state.activeTab) {
    case 'home': return renderHomePage(main);
    case 'overview': return renderCommandOverview(main);
    case 'vetting': return renderVettingHub(main);
    case 'submissions': return renderSubmissionsHub(main);
    case 'schedule': return renderScheduleAndHq(main);
    case 'ops': return renderOpsHub(main);
    case 'tasks': return renderTaskManager(main);
    case 'hardskills': return renderHardSkillsHub(main);
    case 'uniform': return renderUniformPage(main);
    case 'sdp': return renderSdpPage(main);
    case 'profiles': return renderProfilesPage(main);
    case 'reflections': return renderReflectionBoard(main);
    case 'admin':
      if (state.currentUserProfile?.isAdmin) return renderAdminPanel(main);
      break;
  }
}

function renderCommandOverview(container) {
  const pendingLPs = state.allLessonPlans.filter(lp => lp.status === 'Pending');
  const pendingUTNsForCI = state.allTrainingNotices.filter(n => n.status === 'Pending CI Vetting');
  const pendingUTNsForTO = state.allTrainingNotices.filter(n => n.status === 'Pending TO Approval');
  const pendingLinks = state.allResources.filter(r => r.status === 'Pending Vetting');
  const openTasks = state.allTasks.filter(t => t.status !== 'Done');
  const myActionItems = getPendingActionItemsForRole(state.activeRoleView, state.currentUserProfile?.email);
  const today = todayISO();
  const upcomingHq = state.allHqActivities.filter(a => (a.date || '') >= today).slice(0, 3);
  const recentReflections = state.allReflections.slice(0, 3);
  const upcomingBirthdays = getUpcomingBirthdays(state.allUsers, 60);
  const totalSpent = state.allBudgetItems.reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const remainingBudget = Number(state.budgetSettings.annualAllocation || 0) - totalSpent;

  container.innerHTML = `
    <div class="space-y-6">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Your Action Items</p>
          <p class="text-3xl font-extrabold ${myActionItems.length > 0 ? 'text-red-600' : 'text-emerald-700'} mt-1">${myActionItems.length}</p>
          <p class="text-[11px] text-slate-400 mt-1">${pendingUTNsForTO.length} TO • ${pendingUTNsForCI.length} CI • ${pendingLinks.length} Links</p>
        </div>
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Pending Lesson Plans</p>
          <p class="text-3xl font-extrabold text-blue-700 mt-1">${pendingLPs.length}</p>
          <p class="text-[11px] text-slate-400 mt-1">${state.allLessonPlans.length} total submitted</p>
        </div>
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Open Unit Tasks</p>
          <p class="text-3xl font-extrabold text-navy-900 mt-1">${openTasks.length}</p>
          <p class="text-[11px] text-slate-400 mt-1">${state.allTasks.length - openTasks.length} completed</p>
        </div>
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Budget Remaining</p>
          <p class="text-2xl font-extrabold ${remainingBudget >= 0 ? 'text-emerald-700' : 'text-red-600'} mt-1">${formatSGD(remainingBudget)}</p>
          <p class="text-[11px] text-slate-400 mt-1">${state.allAttendance.length} roll calls • ${state.allUsers.length || '—'} members</p>
        </div>
      </div>

      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h2 class="text-base font-bold text-navy-900">🎂 Upcoming Birthdays (Next 60 Days)</h2>
            <p class="text-xs text-slate-500">Bi-monthly morale & birthday celebrations tracker (Day & Month only).</p>
          </div>
          ${state.currentUserProfile?.isAdmin ? `<button data-jump="admin" class="jump-btn text-xs text-navy-700 font-semibold hover:underline">Manage Roster →</button>` : ''}
        </div>
        ${upcomingBirthdays.length === 0 ? `
          <p class="text-xs text-slate-400 py-3 text-center">No upcoming birthdays logged in the next 60 days.</p>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            ${upcomingBirthdays.map(b => `
              <div class="rounded-xl p-3 border flex items-center justify-between gap-2 ${
                b.isToday ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200' : 'bg-slate-50 border-slate-100'
              }">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-navy-900 truncate">${escapeHtml(formatRankName(b))}</div>
                  <div class="text-[11px] text-slate-500">${escapeHtml(b.level && b.level !== 'N/A' ? b.level : b.role)}</div>
                </div>
                <div class="text-right shrink-0">
                  <div class="text-xs font-extrabold ${b.isToday ? 'text-amber-700' : 'text-navy-800'}">${escapeHtml(b.birthdayLabel)}</div>
                  <div class="text-[10px] font-semibold ${b.isToday ? 'text-amber-700' : 'text-slate-400'}">
                    ${b.isToday ? '🎉 Today!' : b.daysUntil === 1 ? 'Tomorrow' : `In ${b.daysUntil}d`}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-bold text-navy-900">Upcoming HQ Activities</h2>
            <button data-jump="schedule" class="jump-btn text-xs text-navy-700 font-semibold hover:underline">Open Schedule →</button>
          </div>
          ${upcomingHq.length === 0 ? `
            <p class="text-xs text-slate-400 py-4 text-center">No upcoming HQ activities logged yet.</p>
          ` : `
            <div class="space-y-3">
              ${upcomingHq.map(a => `
                <div class="border border-slate-100 bg-slate-50 rounded-xl p-3.5">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-navy-700">${escapeHtml(a.date)}</span>
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">${escapeHtml(a.audience || 'All Cadets')}</span>
                  </div>
                  <p class="text-sm font-bold text-navy-900 mt-0.5">${escapeHtml(a.title)}</p>
                  <p class="text-xs text-slate-500">${escapeHtml(a.venue || 'HQ / External')}</p>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-bold text-navy-900">Recent Cadet Reflections</h2>
            <button data-jump="reflections" class="jump-btn text-xs text-navy-700 font-semibold hover:underline">View Board →</button>
          </div>
          ${recentReflections.length === 0 ? `
            <p class="text-xs text-slate-400 py-4 text-center">No reflections posted yet.</p>
          ` : `
            <div class="space-y-3">
              ${recentReflections.map(r => `
                <div class="border border-slate-100 bg-slate-50 rounded-xl p-3.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-navy-900">${escapeHtml(r.authorName)}</span>
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${r.comments?.length ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
                      ${r.comments?.length ? `${r.comments.length} Reply` : 'Needs Reply'}
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 mt-1 line-clamp-2">${escapeHtml(r.body)}</p>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.jump-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.jump;
      renderNavAndContent();
    });
  });
}
