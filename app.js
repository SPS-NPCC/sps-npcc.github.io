import { signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { doc, getDoc, setDoc, collection, getDocs, onSnapshot, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { auth, db, provider, state, ROLE_TABS, ROLE_META, getRoleMode, escapeHtml, formatSGD, getMillis, todayISO, getPendingActionItemsForRole, getUpcomingBirthdays, isTaskAssignedToUser, formatRankName, navigateTo, getNotificationsForUser, markNotifRead, markAllNotifsRead, isQuietHoursSGT, showToast } from "./core.js";
import { renderHomePage } from "./home.js";
import { renderCadetDashboard, renderCLDashboard, renderCIDashboard, renderHODashboard, renderTODashboard } from "./dashboard.js?v=3.5";
import { renderSubmissionsHub, renderVettingHub } from "./vetting.js";
import { renderScheduleAndHq } from "./schedule.js";
import { renderOpsHub, renderTaskManager } from "./ops.js";
import { renderHardSkillsHub, renderReflectionBoard } from "./cadet.js";
import { renderAdminPanel } from "./admin.js";
import { renderUniformPage } from "./uniform.js";
import { renderSdpPage } from "./sdp.js";
import { renderProfilesPage } from "./profiles.js";

// Clean monochrome SVG icons for navigation (Stage 1 Foundation)
const NAV_ICONS = {
  home: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5L12 3l9 7.5M5 9.5V20a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V9.5"/>',
  shield: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4z"/>',
  checkSquare: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 11l3 3 6-6M5 5h10a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z"/>',
  checkCircle: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>',
  calendar: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>',
  clipboard: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>',
  users: '<path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>',
  message: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 10h8M8 14h5m-9 6l2.5-3H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v9a2 2 0 002 2h1v3z"/>',
  layers: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3l9 4.5-9 4.5-9-4.5L12 3zm0 9l9 4.5-9 4.5-9-4.5L12 12z"/>',
  book: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>',
  award: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 15a5 5 0 100-10 5 5 0 000 10zm0 0l-3 6 3-1.5L15 21l-3-6z"/>',
  upload: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0-12l-4 4m4-4l4 4"/>',
  settings: '<path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/>',
  menu: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>',
  sparkles: '<path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/>'
};

function renderIcon(key, cls = 'w-4 h-4') {
  const path = NAV_ICONS[key] || NAV_ICONS.home;
  return `<svg class="${cls} shrink-0" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
}

// Mobile / Tablet Drawer Controls
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileDrawerBackdrop = document.getElementById('mobile-drawer-backdrop');
const mobileDrawerClose = document.getElementById('mobile-drawer-close');

function openMobileDrawer() {
  if (!mobileDrawerBackdrop) return;
  mobileDrawerBackdrop.classList.remove('hidden');
  mobileMenuBtn?.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
  mobileDrawerClose?.focus();
}

function closeMobileDrawer() {
  if (!mobileDrawerBackdrop || mobileDrawerBackdrop.classList.contains('hidden')) return;
  mobileDrawerBackdrop.classList.add('hidden');
  mobileMenuBtn?.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

mobileMenuBtn?.addEventListener('click', openMobileDrawer);
mobileDrawerClose?.addEventListener('click', closeMobileDrawer);
mobileDrawerBackdrop?.addEventListener('click', (e) => {
  if (e.target === mobileDrawerBackdrop) closeMobileDrawer();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobileDrawerBackdrop && !mobileDrawerBackdrop.classList.contains('hidden')) {
    closeMobileDrawer();
    mobileMenuBtn?.focus();
  }
});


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
  closeMobileDrawer();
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
  closeMobileDrawer();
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


function applyRoleOpsDefault(role) {
  if (role === 'HO') state.opsSubTab = 'tasks';
  else if (role === 'TO') state.opsSubTab = 'budget';
  else state.opsSubTab = 'attendance';
}

// Admin Role Preview Switcher
document.getElementById('preview-role-select').addEventListener('change', (e) => {
  state.activeRoleView = e.target.value;
  applyRoleOpsDefault(state.activeRoleView);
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
    applyRoleOpsDefault(state.activeRoleView);
    document.getElementById('user-subtitle').textContent = formatRankName(state.currentUserProfile);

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
      if (['home', 'unithub'].includes(state.activeTab)) renderContent();
    }, onErr('cadetProfiles'))
  );

  unsubscribes.push(
    onSnapshot(query(collection(db, 'shoutouts'), orderBy('createdAt', 'desc')), (snap) => {
      state.allShoutouts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (['home', 'unithub'].includes(state.activeTab)) renderContent();
    }, onErr('shoutouts'))
  );

  unsubscribes.push(
    onSnapshot(doc(db, 'settings', 'unitHome'), (snap) => {
      if (snap.exists()) {
        state.unitHome = { ...state.unitHome, ...snap.data() };
        renderNotificationBell();
        if (['home', 'unithub'].includes(state.activeTab)) renderContent();
      }
    }, onErr('unitHome'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'pollVotes'), (snap) => {
      state.allPollVotes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderNotificationBell();
      if (['home', 'unithub'].includes(state.activeTab)) renderContent();
    }, onErr('pollVotes'))
  );

  unsubscribes.push(
    onSnapshot(query(collection(db, 'resources'), orderBy('createdAt', 'desc')), (snap) => {
      state.allResources = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderNavTabs();
      if (['home', 'hardskills', 'vetting', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('resources'))
  );

  unsubscribes.push(
    onSnapshot(query(collection(db, 'reflections'), orderBy('createdAt', 'desc')), (snap) => {
      state.allReflections = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (['home', 'reflections', 'tasks', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('reflections'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'reflectionPrompts'), (snap) => {
      state.allReflectionPrompts = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
      renderNavTabs();
      if (['home', 'reflections', 'tasks', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('reflectionPrompts'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'lessonPlans'), (snap) => {
      state.allLessonPlans = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => getMillis(b.updatedAt || b.createdAt) - getMillis(a.updatedAt || a.createdAt));
      renderNavTabs();
      if (['home', 'submissions', 'vetting', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('lessonPlans'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'trainingNotices'), (snap) => {
      state.allTrainingNotices = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.trainingDate || '').localeCompare(a.trainingDate || ''));
      renderNavTabs();
      if (['home', 'submissions', 'vetting', 'schedule', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
    }, onErr('trainingNotices'))
  );

  unsubscribes.push(
    onSnapshot(collection(db, 'debriefMinutes'), (snap) => {
      state.allDebriefMinutes = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.trainingDate || '').localeCompare(a.trainingDate || '') || getMillis(b.createdAt) - getMillis(a.createdAt));
      renderNavTabs();
      if (['home', 'submissions', 'vetting', 'schedule', 'tasks', 'ops', 'overview'].includes(state.activeTab)) renderContent();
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

  const canAttendance = isCommand || ['CI', 'CL'].includes(role);
  if (canAttendance) {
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

  if (isCommand) {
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
  }

  if (isCommand || ['CI', 'CL'].includes(role)) {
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
    tabs.push({ id: 'admin', label: 'Admin', icon: 'settings', group: 'System' });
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
  if (tabId === 'ops') {
    // Only TO/HO have Task Manager inside Admin & Ops; for CI/CL 'ops' is Attendance only
    if (!['TO', 'HO'].includes(state.activeRoleView)) return 0;
    const manualOpen = state.allTasks.filter(t =>
      t.status !== 'Done' && isTaskAssignedToUser(t, state.activeRoleView, state.currentUserProfile)
    ).length;
    return manualOpen;
  }
  if (tabId === 'submissions') return actions.filter(a => a.targetTab === 'submissions').length;
  return 0;
}

function buildGroupedNavHtml(tabs) {
  const groups = [];
  const seen = new Map();
  tabs.forEach(t => {
    const g = t.group || 'General';
    if (!seen.has(g)) {
      const bucket = { name: g, items: [] };
      seen.set(g, bucket);
      groups.push(bucket);
    }
    seen.get(g).items.push(t);
  });

  return groups.map((grp, gIdx) => `
    <div class="${gIdx > 0 ? 'pt-3 mt-2 border-t border-white/10' : ''}">
      <div class="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400/90">${escapeHtml(grp.name)}</div>
      <div class="space-y-0.5">
        ${grp.items.map(t => {
          const badge = getTabBadgeCount(t.id);
          const active = state.activeTab === t.id;
          return `
            <button type="button" data-tab="${t.id}" ${active ? 'aria-current="page"' : ''} class="tab-btn w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
              active
                ? 'bg-brand-green text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }">
              <span class="flex items-center gap-2.5 min-w-0">
                ${renderIcon(t.icon, `w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`)}
                <span class="truncate">${escapeHtml(t.label)}</span>
              </span>
              ${badge > 0 ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full ${active ? 'bg-white text-brand-green' : 'bg-brand-alert text-white'} shrink-0" aria-label="${badge} pending">${badge}</span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `).join('');
}

function getTopQuickLinks(role) {
  const mode = getRoleMode(role);
  if (mode === 'workspace') {
    if (role === 'CI') {
      return [
        { id: 'home', label: 'Home' },
        { id: 'vetting', label: 'Vetting' },
        { id: 'tasks', label: 'Operations' },
        { id: 'hardskills', label: 'Resources' }
      ];
    }
    return [
      { id: 'home', label: 'Home' },
      { id: 'overview', label: 'Command' },
      { id: 'ops', label: 'Operations' },
      { id: 'hardskills', label: 'Resources' }
    ];
  }
  if (role === 'CL') {
    return [
      { id: 'home', label: 'Home' },
      { id: 'unithub', label: 'Unit Hub' },
      { id: 'submissions', label: 'Submissions' },
      { id: 'schedule', label: 'Schedule' }
    ];
  }
  return [
    { id: 'home', label: 'Home' },
    { id: 'unithub', label: 'Unit Hub' },
    { id: 'schedule', label: 'Schedule' },
    { id: 'hardskills', label: 'Hard Skills' }
  ];
}

export function renderNavTabs() {
  renderNotificationBell();
  const profile = state.currentUserProfile;
  if (!profile) return;

  const role = state.activeRoleView || profile.role;
  const meta = ROLE_META[role] || ROLE_META.Cadet;
  const tabs = getVisibleTabs();
  const isCommand = ['TO', 'HO'].includes(role);

  const rolePill = document.getElementById('role-badge-pill');
  if (rolePill) {
    rolePill.textContent = meta.short;
    rolePill.className = `hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase border ${
      meta.mode === 'immersive'
        ? 'bg-brand-green/25 text-emerald-200 border-brand-green/60'
        : 'bg-gold-500/15 text-gold-400 border-gold-500/40'
    }`;
  }
  const sbTitle = document.getElementById('sidebar-role-title');
  if (sbTitle) sbTitle.textContent = meta.tagline;

  const lvlStr = profile.level && profile.level !== 'N/A' ? ` • ${profile.level}` : '';
  const footerHtml = `
    <div class="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
      <div class="text-xs font-bold text-white truncate">${escapeHtml(formatRankName(profile))}</div>
      <div class="text-[11px] text-slate-400 truncate">${escapeHtml(meta.label)}${escapeHtml(lvlStr)}</div>
    </div>
  `;
  const sbFooter = document.getElementById('sidebar-footer');
  if (sbFooter) sbFooter.innerHTML = footerHtml;
  const mbFooter = document.getElementById('mobile-drawer-footer');
  if (mbFooter) mbFooter.innerHTML = footerHtml;

  const navHtml = buildGroupedNavHtml(tabs);
  const navEl = document.getElementById('nav-tabs');
  if (navEl) navEl.innerHTML = navHtml;
  const mobileNavEl = document.getElementById('mobile-nav-list');
  if (mobileNavEl) mobileNavEl.innerHTML = navHtml;

  document.querySelectorAll('#nav-tabs .tab-btn, #mobile-nav-list .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      closeMobileDrawer();
      renderNavAndContent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const topNav = document.getElementById('top-quick-nav');
  if (topNav) {
    const quick = getTopQuickLinks(role);
    topNav.innerHTML = quick.map(q => {
      const active = state.activeTab === q.id;
      return `
        <button type="button" data-qtab="${q.id}" ${active ? 'aria-current="page"' : ''} class="top-q-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
          active ? 'text-gold-400 bg-white/10' : 'text-slate-300 hover:text-white hover:bg-white/5'
        }">${escapeHtml(q.label)}</button>
      `;
    }).join('');
    topNav.querySelectorAll('.top-q-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.qtab;
        renderNavAndContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  const bottomEl = document.getElementById('mobile-bottom-items');
  if (bottomEl) {
    const tasksTarget = isCommand ? 'ops' : 'tasks';
    const tasksBadge = isCommand ? getTabBadgeCount('ops') : getTabBadgeCount('tasks');
    const isTasksActive = isCommand
      ? (state.activeTab === 'ops' && state.opsSubTab === 'tasks')
      : state.activeTab === 'tasks';
    const isHomeActive = state.activeTab === 'home';
    const isSchedActive = state.activeTab === 'schedule';

    const btnCls = (active) => `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition relative ${
      active ? 'text-brand-green' : 'text-slate-500 hover:text-navy-900'
    }`;

    bottomEl.innerHTML = `
      <button type="button" data-btab="home" class="mb-tab-btn ${btnCls(isHomeActive)}" ${isHomeActive ? 'aria-current="page"' : ''}>
        ${renderIcon('home', 'w-5 h-5')}
        <span>Home</span>
      </button>
      <button type="button" data-btab="${tasksTarget}" data-bops="tasks" class="mb-tab-btn ${btnCls(isTasksActive)}" ${isTasksActive ? 'aria-current="page"' : ''}>
        <span class="relative">
          ${renderIcon('checkCircle', 'w-5 h-5')}
          ${tasksBadge > 0 ? `<span class="absolute -top-1 -right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-brand-alert text-white text-[9px] font-bold flex items-center justify-center">${tasksBadge > 99 ? '99+' : tasksBadge}</span>` : ''}
        </span>
        <span>Tasks</span>
      </button>
      <button type="button" data-btab="schedule" class="mb-tab-btn ${btnCls(isSchedActive)}" ${isSchedActive ? 'aria-current="page"' : ''}>
        ${renderIcon('calendar', 'w-5 h-5')}
        <span>Schedule</span>
      </button>
      <button type="button" id="mb-more-btn" class="${btnCls(false)}" aria-label="Open full navigation menu">
        ${renderIcon('menu', 'w-5 h-5')}
        <span>More</span>
      </button>
    `;

    bottomEl.querySelectorAll('.mb-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.btab;
        if (btn.dataset.btab === 'ops' && btn.dataset.bops) {
          state.opsSubTab = btn.dataset.bops;
        }
        renderNavAndContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    document.getElementById('mb-more-btn')?.addEventListener('click', openMobileDrawer);
  }
}

export function renderNavAndContent() {
  renderNavTabs();
  renderContent();
}

export function renderContent() {
  const main = document.getElementById('main-content');
  switch (state.activeTab) {
    case 'home':
      if (state.activeRoleView === 'Cadet') return renderCadetDashboard(main);
      if (state.activeRoleView === 'CL') return renderCLDashboard(main);
      if (state.activeRoleView === 'CI') return renderCIDashboard(main);
      if (state.activeRoleView === 'HO') return renderHODashboard(main);
      if (state.activeRoleView === 'TO') return renderTODashboard(main);
      return renderHomePage(main);
    case 'unithub': return renderHomePage(main);
    case 'overview': return renderCommandOverview(main);
    case 'vetting': return renderVettingHub(main);
    case 'submissions': return renderSubmissionsHub(main);
    case 'schedule': return renderScheduleAndHq(main);
    case 'ops':
      if (['TO', 'HO', 'CI', 'CL'].includes(state.activeRoleView) || state.currentUserProfile?.isAdmin) {
        return renderOpsHub(main);
      }
      return renderTaskManager(main);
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
