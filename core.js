import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCTOA42PbefIE27Oafj-UX4xz8jRq4yskk",
  authDomain: "sps-npcc-portal.firebaseapp.com",
  projectId: "sps-npcc-portal",
  storageBucket: "sps-npcc-portal.firebasestorage.app",
  messagingSenderId: "767512919839",
  appId: "1:767512919839:web:18e5587fa5d480b57fba2a",
  measurementId: "G-KJT7CB9SG4"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const provider = new GoogleAuthProvider();

// Shared Portal State
export const state = {
  currentUserProfile: null,
  activeRoleView: null,
  activeTab: null,

  allUsers: [],
  allResources: [],
  allReflections: [],
  allReflectionPrompts: [],
  allLessonPlans: [],
  allTrainingNotices: [],
  allDebriefMinutes: [],
  allTasks: [],
  allHqActivities: [],
  allAttendance: [],
  allBudgetItems: [],
  budgetSettings: { annualAllocation: 5000, academicYear: String(new Date().getFullYear()) },

  // Home, Trophy Case, Shoutouts & Poll
  allProfiles: [],
  allShoutouts: [],
  unitHome: { milestoneTitle: '', milestoneDate: '', poll: null },
  allPollVotes: [],
  homeSelectedProfileId: null,
  homeProfileSquadFilter: 'All',
  homeProfileSearch: '',
  awardSubTab: 'trophy', // 'trophy' | 'badge'
  uniformSelectedProfileId: null,
  sdpTerm: 'term1', // 'term1' | 'term2' | 'term3' | 'term4'
  profileSelectedId: null,

  // UI Filters & Sub-views
  skillFilter: 'All',
  skillSearch: '',
  lpFilter: 'All',
  utnFilter: 'All',
  linkFilter: 'Pending Vetting',
  minutesFilter: 'Pending CI Approval',
  vettingSubTab: 'utn',     // 'utn' | 'lp' | 'links'
  vettingArchive: false,
  submissionSubTab: 'utn',  // 'utn' | 'lp'
  submissionArchive: false,
  scheduleArchive: false,
  hqOnlyMine: false,
  editingHqId: null,
  opsSubTab: 'attendance',  // 'attendance' | 'budget' | 'tasks'
  taskFilter: 'Active',     // 'Active' | 'Done' | 'All'
  selectedAttendanceId: null,
  attendanceLevelFilter: 'All',
  budgetCatFilter: 'All'
};

// Design System Metadata & Role Modes (Blueprint Stage 1)
export const ROLE_META = {
  TO: { label: 'Teacher Officer', short: 'TO', mode: 'workspace', tagline: 'Oversight & Approvals' },
  HO: { label: 'Honorary Officer', short: 'HO', mode: 'workspace', tagline: 'Unit Command Centre' },
  CI: { label: 'Cadet Inspector', short: 'CI', mode: 'workspace', tagline: 'Inspection & Vetting' },
  CL: { label: 'Cadet Leader', short: 'CL', mode: 'immersive', tagline: 'Squad Leadership' },
  Cadet: { label: 'Cadet', short: 'CADET', mode: 'immersive', tagline: 'Serve • Learn • Lead' }
};

export function getRoleMode(role) {
  return ROLE_META[role]?.mode || 'immersive';
}

// Grouped Navigation Tabs (Clean labels + icon keys for sidebar & mobile drawer)
export const ROLE_TABS = {
  TO: [
    { id: 'home', label: 'Home', icon: 'home', group: 'Primary' },
    { id: 'overview', label: 'Oversight', icon: 'shield', group: 'Primary' },
    { id: 'vetting', label: 'Approvals', icon: 'checkSquare', group: 'Operations' },
    { id: 'schedule', label: 'Schedule & HQ', icon: 'calendar', group: 'Operations' },
    { id: 'ops', label: 'Admin & Ops', icon: 'clipboard', group: 'Operations' },
    { id: 'unithub', label: 'Unit Hub', icon: 'sparkles', group: 'Unit' },
    { id: 'profiles', label: 'Profiles', icon: 'users', group: 'Unit' },
    { id: 'reflections', label: 'Reflections', icon: 'message', group: 'Unit' },
    { id: 'sdp', label: 'SDP', icon: 'layers', group: 'Training' },
    { id: 'hardskills', label: 'Hard Skills', icon: 'book', group: 'Training' },
    { id: 'uniform', label: 'Uniform Guide', icon: 'award', group: 'Training' }
  ],
  HO: [
    { id: 'home', label: 'Home', icon: 'home', group: 'Primary' },
    { id: 'overview', label: 'Command Centre', icon: 'shield', group: 'Primary' },
    { id: 'vetting', label: 'Vetting Queue', icon: 'checkSquare', group: 'Operations' },
    { id: 'schedule', label: 'Schedule & HQ', icon: 'calendar', group: 'Operations' },
    { id: 'ops', label: 'Admin & Ops', icon: 'clipboard', group: 'Operations' },
    { id: 'unithub', label: 'Unit Hub', icon: 'sparkles', group: 'Unit' },
    { id: 'profiles', label: 'Profiles', icon: 'users', group: 'Unit' },
    { id: 'reflections', label: 'Reflections', icon: 'message', group: 'Unit' },
    { id: 'sdp', label: 'SDP', icon: 'layers', group: 'Training' },
    { id: 'hardskills', label: 'Hard Skills', icon: 'book', group: 'Training' },
    { id: 'uniform', label: 'Uniform Guide', icon: 'award', group: 'Training' }
  ],
  CI: [
    { id: 'home', label: 'Home', icon: 'home', group: 'Primary' },
    { id: 'unithub', label: 'Unit Hub', icon: 'sparkles', group: 'Primary' },
    { id: 'vetting', label: 'Vetting Queue', icon: 'checkSquare', group: 'Operations' },
    { id: 'ops', label: 'Attendance', icon: 'clipboard', group: 'Operations' },
    { id: 'schedule', label: 'Schedule & HQ', icon: 'calendar', group: 'Operations' },
    { id: 'tasks', label: 'My Tasks', icon: 'checkCircle', group: 'Operations' },
    { id: 'profiles', label: 'Profiles', icon: 'users', group: 'Unit' },
    { id: 'reflections', label: 'Reflections', icon: 'message', group: 'Unit' },
    { id: 'sdp', label: 'SDP', icon: 'layers', group: 'Training' },
    { id: 'hardskills', label: 'Hard Skills', icon: 'book', group: 'Training' },
    { id: 'uniform', label: 'Uniform Guide', icon: 'award', group: 'Training' }
  ],
  CL: [
    { id: 'home', label: 'Home', icon: 'home', group: 'Primary' },
    { id: 'unithub', label: 'Unit Hub', icon: 'sparkles', group: 'Primary' },
    { id: 'submissions', label: 'Submissions', icon: 'upload', group: 'Leadership' },
    { id: 'ops', label: 'Attendance', icon: 'clipboard', group: 'Leadership' },
    { id: 'tasks', label: 'My Tasks', icon: 'checkCircle', group: 'Leadership' },
    { id: 'schedule', label: 'Schedule & HQ', icon: 'calendar', group: 'Training' },
    { id: 'hardskills', label: 'Hard Skills', icon: 'book', group: 'Training' },
    { id: 'uniform', label: 'Uniform Guide', icon: 'award', group: 'Training' }
  ],
  Cadet: [
    { id: 'home', label: 'Home', icon: 'home', group: 'Primary' },
    { id: 'unithub', label: 'Unit Hub', icon: 'sparkles', group: 'Primary' },
    { id: 'tasks', label: 'My Tasks', icon: 'checkCircle', group: 'Primary' },
    { id: 'schedule', label: 'Schedule & HQ', icon: 'calendar', group: 'Training' },
    { id: 'uniform', label: 'Uniform Guide', icon: 'award', group: 'Training' },
    { id: 'hardskills', label: 'Hard Skills', icon: 'book', group: 'Training' },
    { id: 'reflections', label: 'Reflections', icon: 'message', group: 'Community' }
  ]
};

// Cross-module navigation helper
export function navigateTo(tab, options = {}) {
  window.dispatchEvent(new CustomEvent('portal-navigate', { detail: { tab, ...options } }));
}

// Utility Helpers

// Display Name Helpers (prefers Alias over Full Name when set)
export function getDisplayName(user = null) {
  if (!user) return '';
  const alias = String(user.alias || '').trim();
  const full = String(user.name || '').trim();
  return alias || full;
}

export function formatRankName(user = null) {
  if (!user) return '';
  const rank = String(user.rank || '').trim();
  const display = getDisplayName(user);
  return [rank, display].filter(Boolean).join(' ').trim();
}

// CI Rank Precedence: SCI > CI > P/CI (within the CI group)
export function getCIRankOrder(rank = '') {
  const r = String(rank || '').trim().toUpperCase().replace(/\s+/g, '');
  if (r.startsWith('P/CI') || r.startsWith('PCI')) return 3;
  if (r.startsWith('SCI')) return 1;
  if (r.startsWith('CI')) return 2;
  return 9;
}


export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function todayISO() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Singapore',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const y = parts.find(p => p.type === 'year')?.value;
    const m = parts.find(p => p.type === 'month')?.value;
    const d = parts.find(p => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  return new Date().toISOString().split('T')[0];
}

export function getSGTDateParts() {
  const iso = todayISO();
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d, iso };
}

export function isPastDate(dateStr) {
  if (!dateStr) return false;
  return String(dateStr).slice(0, 10) < todayISO();
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const clean = String(dateStr).slice(0, 10);
  const target = Date.parse(clean + 'T00:00:00+08:00');
  const today = Date.parse(todayISO() + 'T00:00:00+08:00');
  if (isNaN(target) || isNaN(today)) return null;
  return Math.round((target - today) / 86400000);
}

// Countdown badge: <=1 day = Urgent (red), 2–6 days = Not Vetted/Completed (yellow), >=7 days = Upcoming (green)
export function renderCountdownBadge(dateStr, status) {
  const diff = daysUntil(dateStr);
  if (diff === null) return '';

  if (status === 'Approved') {
    if (diff < 0) return `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">Past Training</span>`;
    return `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">✓ Cleared (${diff === 0 ? 'Today' : `${diff}d`})</span>`;
  }

  if (diff <= 1) {
    const label = diff < 0 ? 'Urgent • Overdue' : diff === 0 ? 'Urgent • Today' : 'Urgent • 1 day left';
    return `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-600 text-white shadow-sm">${label}</span>`;
  }

  if (diff >= 2 && diff <= 6) {
    const stateLabel = status === 'Revisions Needed'
      ? 'Not Completed'
      : status === 'Pending TO Approval'
        ? 'Not Approved'
        : 'Not Vetted';
    return `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">${stateLabel} • ${diff}d left</span>`;
  }

  return `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Upcoming • ${diff}d left</span>`;
}

// ==========================================
// BIRTHDAY HELPERS (MONTH & DAY ONLY — NO YEAR STORED)
// ==========================================
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LOOKUP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

// Accepts "26 Jun", "26-Jun", "Jun 26", "26/06", "26/06/2010", "2010-06-26", "06-26" -> returns "MM-DD" (year stripped)
export function parseBirthdayToMMDD(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';

  const pad = (n) => String(n).padStart(2, '0');
  const valid = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31;

  // 1. Already MM-DD (e.g. "06-26")
  let match = s.match(/^(\d{2})-(\d{2})$/);
  if (match) {
    const m = Number(match[1]), d = Number(match[2]);
    if (valid(m, d)) return `${pad(m)}-${pad(d)}`;
  }

  // 2. ISO YYYY-MM-DD (e.g. "2010-06-26") -> strip year
  match = s.match(/^\d{4}-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const m = Number(match[1]), d = Number(match[2]);
    if (valid(m, d)) return `${pad(m)}-${pad(d)}`;
  }

  // 3. "26 Jun" or "26-Jun" or "26 Jun 2010"
  match = s.match(/^(\d{1,2})[\s\-\/]+([a-zA-Z]+)(?:[\s\-\/]+\d{2,4})?$/);
  if (match) {
    const d = Number(match[1]);
    const m = MONTH_LOOKUP[match[2].toLowerCase()];
    if (m && valid(m, d)) return `${pad(m)}-${pad(d)}`;
  }

  // 4. "Jun 26" or "June 26, 2010"
  match = s.match(/^([a-zA-Z]+)[\s\-]+(\d{1,2})(?:[,\s]+\d{2,4})?$/);
  if (match) {
    const m = MONTH_LOOKUP[match[1].toLowerCase()];
    const d = Number(match[2]);
    if (m && valid(m, d)) return `${pad(m)}-${pad(d)}`;
  }

  // 5. SG DD/MM or DD/MM/YYYY (e.g. "26/06" or "26/06/2010")
  match = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?$/);
  if (match) {
    const d = Number(match[1]), m = Number(match[2]);
    if (valid(m, d)) return `${pad(m)}-${pad(d)}`;
  }

  return '';
}

// Formats "06-26" -> "26 Jun"
export function formatBirthdayMMDD(mmdd = '') {
  const m = String(mmdd || '').match(/^(\d{2})-(\d{2})$/);
  if (!m) return '';
  const monthIdx = Number(m[1]) - 1;
  const day = Number(m[2]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return '';
  return `${day} ${MONTH_NAMES[monthIdx]}`;
}

// Returns members whose birthday falls within the next `windowDays` days (handles Dec -> Jan wrap)
export function getUpcomingBirthdays(users = [], windowDays = 60) {
  const { year: sgtYear, month: sgtMonth, day: sgtDay } = getSGTDateParts();
  const todayUTC = Date.UTC(sgtYear, sgtMonth - 1, sgtDay);
  const results = [];

  users.forEach(u => {
    const match = String(u.birthday || '').match(/^(\d{2})-(\d{2})$/);
    if (!match) return;
    const month = Number(match[1]) - 1;
    const day = Number(match[2]);

    let nextUTC = Date.UTC(sgtYear, month, day);
    if (nextUTC < todayUTC) {
      nextUTC = Date.UTC(sgtYear + 1, month, day);
    }
    const diffDays = Math.round((nextUTC - todayUTC) / 86400000);
    if (diffDays <= windowDays) {
      results.push({
        ...u,
        daysUntil: diffDays,
        isToday: diffDays === 0,
        birthdayLabel: formatBirthdayMMDD(u.birthday)
      });
    }
  });

  return results.sort((a, b) => a.daysUntil - b.daysUntil || (a.name || '').localeCompare(b.name || ''));
}

export function isGoogleDriveUrl(rawUrl = '') {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return host === 'drive.google.com' || host === 'docs.google.com';
  } catch {
    return false;
  }
}

export function getDomainLabel(rawUrl = '') {
  try {
    return new URL(rawUrl.trim()).hostname.replace(/^www\./, '');
  } catch {
    return 'External Link';
  }
}


// Check if a task is assigned to the given user/role/squad
export function isTaskAssignedToUser(task, roleView, profile) {
  if (!task || !profile) return false;
  const target = String(task.assignedTo || '');
  if (!target) return false;
  if (target === profile.email) return true;
  if (target === 'ALL_UNIT') return true;
  if (roleView && target.toUpperCase() === `ALL_${roleView.toUpperCase()}`) return true;
  if (target === 'ALL_LEADERS' && ['CI', 'CL'].includes(roleView)) return true;
  if (profile.level && profile.level !== 'N/A' && target === `SQUAD_${profile.level}`) return true;
  return false;
}

export function isUserAssignedToHq(activity, profile) {
  if (!activity || !profile) return false;
  const squads = Array.isArray(activity.assignedSquads) ? activity.assignedSquads : [];
  const members = Array.isArray(activity.assignedMembers) ? activity.assignedMembers : [];
  if (squads.includes('All Unit')) return true;
  if (profile.level && profile.level !== 'N/A' && squads.includes(profile.level)) return true;
  if (profile.role && squads.includes(profile.role)) return true;
  if (members.some(m => m.email === profile.email)) return true;
  return false;
}

export function formatDate(ts) {
  if (!ts) return 'Just now';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatSGD(num) {
  return 'S$' + Number(num || 0).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function getMillis(ts) {
  if (!ts) return 0;
  if (ts.toMillis) return ts.toMillis();
  const d = new Date(ts);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

export function downloadCSV(filename, rows) {
  const csvContent = rows
    .map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getEmbedUrl(rawUrl) {
  const url = (rawUrl || '').trim();
  const driveFile = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFile) return `https://drive.google.com/file/d/${driveFile[1]}/preview`;

  const driveOpen = url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (driveOpen) return `https://drive.google.com/file/d/${driveOpen[1]}/preview`;

  const driveFolder = url.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
  if (driveFolder) return `https://drive.google.com/embeddedfolderview?id=${driveFolder[1]}#list`;

  const gDoc = url.match(/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([a-zA-Z0-9_-]+)/);
  if (gDoc) return `https://docs.google.com/${gDoc[1]}/d/${gDoc[2]}/preview`;

  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;

  return url;
}

// Direct action items requiring the current stakeholder's action
export function getPendingActionItemsForRole(roleView, userEmail) {
  const actions = [];

  if (roleView === 'TO') {
    state.allTrainingNotices
      .filter(n => !isPastDate(n.trainingDate) && n.status === 'Pending TO Approval')
      .forEach(n => actions.push({
        type: 'UTN Approval',
        title: `Approve UTN: ${n.title}`,
        meta: `Training ${n.trainingDate} • Vetted by ${n.vettedBy || 'CI'}`,
        date: n.trainingDate,
        status: n.status,
        targetTab: 'vetting',
        subTab: 'utn',
        filterValue: 'Pending TO Approval',
        btnLabel: 'Review & Approve →'
      }));

    state.allResources
      .filter(r => r.status === 'Pending Vetting')
      .forEach(r => actions.push({
        type: 'External Link Vetting',
        title: `Vet External Link: ${r.title}`,
        meta: `${r.category} • ${getDomainLabel(r.url)} • By ${r.addedByName || 'CL'}`,
        date: null,
        status: 'Pending Vetting',
        targetTab: 'vetting',
        subTab: 'links',
        filterValue: 'Pending Vetting',
        btnLabel: 'Vet Link →'
      }));

    state.allDebriefMinutes
      .filter(m => m.status === 'Pending CI Approval')
      .forEach(m => actions.push({
        type: 'Debrief Minutes',
        title: `Approve Minutes: ${m.title}`,
        meta: `${m.sessionType === 'cl_custom' ? 'CL Debrief (CL+)' : 'Unit Debrief'} • ${m.trainingDate} • By ${m.submittedByName || 'CL'}`,
        date: m.trainingDate,
        status: m.status,
        targetTab: 'vetting',
        subTab: 'minutes',
        filterValue: 'Pending CI Approval',
        btnLabel: 'Review & Approve →'
      }));
  }

  if (roleView === 'HO' || roleView === 'CI') {
    state.allTrainingNotices
      .filter(n => !isPastDate(n.trainingDate) && n.status === 'Pending CI Vetting')
      .forEach(n => actions.push({
        type: 'UTN Vetting',
        title: `Vet UTN: ${n.title}`,
        meta: `Training ${n.trainingDate} • Submitted by ${n.submittedByName}`,
        date: n.trainingDate,
        status: n.status,
        targetTab: 'vetting',
        subTab: 'utn',
        filterValue: 'Pending CI Vetting',
        btnLabel: 'Vet UTN →'
      }));

    state.allLessonPlans
      .filter(lp => !isPastDate(lp.trainingDate) && lp.status === 'Pending')
      .forEach(lp => actions.push({
        type: 'Lesson Plan Vetting',
        title: `Vet Lesson Plan: ${lp.title}`,
        meta: `${lp.squad} • Training ${lp.trainingDate} • By ${lp.submittedByName}`,
        date: lp.trainingDate,
        status: lp.status,
        targetTab: 'vetting',
        subTab: 'lp',
        filterValue: 'Pending',
        btnLabel: 'Vet Lesson Plan →'
      }));

    state.allResources
      .filter(r => r.status === 'Pending Vetting')
      .forEach(r => actions.push({
        type: 'External Link Vetting',
        title: `Vet External Link: ${r.title}`,
        meta: `${r.category} • ${getDomainLabel(r.url)} • By ${r.addedByName || 'CL'}`,
        date: null,
        status: 'Pending Vetting',
        targetTab: 'vetting',
        subTab: 'links',
        filterValue: 'Pending Vetting',
        btnLabel: 'Vet Link →'
      }));

    state.allDebriefMinutes
      .filter(m => m.status === 'Pending CI Approval')
      .forEach(m => actions.push({
        type: 'Debrief Minutes',
        title: `Approve Minutes: ${m.title}`,
        meta: `${m.sessionType === 'cl_custom' ? 'CL Debrief (CL+)' : 'Unit Debrief'} • ${m.trainingDate} • By ${m.submittedByName || 'CL'}`,
        date: m.trainingDate,
        status: m.status,
        targetTab: 'vetting',
        subTab: 'minutes',
        filterValue: 'Pending CI Approval',
        btnLabel: 'Review & Approve →'
      }));
  }

  if (roleView === 'CL') {
    state.allTrainingNotices
      .filter(n => !isPastDate(n.trainingDate) && n.status === 'Revisions Needed')
      .forEach(n => actions.push({
        type: 'UTN Revision',
        title: `Revise UTN: ${n.title}`,
        meta: `Training ${n.trainingDate} • Revisions requested`,
        date: n.trainingDate,
        status: n.status,
        targetTab: 'submissions',
        subTab: 'utn',
        btnLabel: 'Revise & Resubmit →'
      }));

    state.allLessonPlans
      .filter(lp => !isPastDate(lp.trainingDate) && lp.status === 'Revisions Needed')
      .forEach(lp => actions.push({
        type: 'Lesson Plan Revision',
        title: `Revise Lesson Plan: ${lp.title}`,
        meta: `${lp.squad} • Training ${lp.trainingDate} • Revisions requested`,
        date: lp.trainingDate,
        status: lp.status,
        targetTab: 'submissions',
        subTab: 'lp',
        btnLabel: 'Revise & Resubmit →'
      }));

    state.allResources
      .filter(r => r.status === 'Rejected' && (!userEmail || r.addedByEmail === userEmail))
      .forEach(r => actions.push({
        type: 'Hard Skills Link',
        title: `Rejected Link: ${r.title}`,
        meta: `${r.category} • ${r.vettingNote || 'Review feedback in Hard Skills Hub'}`,
        date: null,
        status: 'Rejected',
        targetTab: 'hardskills',
        btnLabel: 'Review in Hub →'
      }));

    state.allDebriefMinutes
      .filter(m => m.status === 'Revisions Needed')
      .forEach(m => actions.push({
        type: 'Debrief Minutes Revision',
        title: `Revise Minutes: ${m.title}`,
        meta: `${m.sessionType === 'cl_custom' ? 'CL Debrief' : 'Unit Debrief'} • ${m.trainingDate} • Revisions requested`,
        date: m.trainingDate,
        status: m.status,
        targetTab: 'submissions',
        subTab: 'minutes',
        btnLabel: 'Revise & Resubmit →'
      }));

    const myEmailLower = (userEmail || '').toLowerCase();
    (state.allReflectionPrompts || []).forEach(pr => {
      const targets = Array.isArray(pr.targetRoles) && pr.targetRoles.length > 0 ? pr.targetRoles : ['Cadet', 'CL'];
      if (!targets.includes('CL')) return;
      const done = (state.allReflections || []).some(r => r.promptId === pr.id && (r.authorEmail || '').toLowerCase() === myEmailLower);
      if (!done) {
        actions.push({
          type: 'End-of-Term Reflection',
          title: `Submit Reflection: ${pr.question}`,
          meta: `${pr.term || 'Term'} • Due ${pr.dueDate || 'TBD'}`,
          date: pr.dueDate || null,
          status: 'Pending',
          targetTab: 'reflections',
          btnLabel: 'Answer Prompt →'
        });
      }
    });
  }

  if (roleView === 'Cadet') {
    const myEmailLower = (userEmail || '').toLowerCase();
    (state.allReflectionPrompts || []).forEach(pr => {
      const targets = Array.isArray(pr.targetRoles) && pr.targetRoles.length > 0 ? pr.targetRoles : ['Cadet', 'CL'];
      if (!targets.includes('Cadet')) return;
      const done = (state.allReflections || []).some(r => r.promptId === pr.id && (r.authorEmail || '').toLowerCase() === myEmailLower);
      if (!done) {
        actions.push({
          type: 'End-of-Term Reflection',
          title: `Submit Reflection: ${pr.question}`,
          meta: `${pr.term || 'Term'} • Due ${pr.dueDate || 'TBD'}`,
          date: pr.dueDate || null,
          status: 'Pending',
          targetTab: 'reflections',
          btnLabel: 'Answer Prompt →'
        });
      }
    });
  }

  return actions.sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'));
}

// Oversight items for TO (items CIs haven't vetted yet) & HO (items waiting on TO approval or CL revisions)
export function getOversightItemsForCommand(roleView) {
  const items = [];

  if (roleView === 'TO') {
    state.allTrainingNotices
      .filter(n => !isPastDate(n.trainingDate) && (n.status === 'Pending CI Vetting' || n.status === 'Revisions Needed'))
      .forEach(n => items.push({
        type: 'UTN',
        stageLabel: n.status === 'Pending CI Vetting' ? 'Awaiting CI Vetting' : 'With CL (Revisions)',
        title: n.title,
        meta: `Training ${n.trainingDate} • Submitted by ${n.submittedByName}`,
        date: n.trainingDate,
        status: n.status,
        targetTab: 'vetting',
        subTab: 'utn',
        filterValue: 'All',
        btnLabel: 'Inspect UTN →'
      }));

    state.allLessonPlans
      .filter(lp => !isPastDate(lp.trainingDate) && (lp.status === 'Pending' || lp.status === 'Revisions Needed'))
      .forEach(lp => items.push({
        type: 'Lesson Plan',
        stageLabel: lp.status === 'Pending' ? 'Awaiting CI Vetting' : 'With CL (Revisions)',
        title: lp.title,
        meta: `${lp.squad} • Training ${lp.trainingDate} • By ${lp.submittedByName}`,
        date: lp.trainingDate,
        status: lp.status,
        targetTab: 'vetting',
        subTab: 'lp',
        filterValue: 'All',
        btnLabel: 'Inspect LP →'
      }));
  }

  if (roleView === 'HO') {
    state.allTrainingNotices
      .filter(n => !isPastDate(n.trainingDate) && (n.status === 'Pending TO Approval' || n.status === 'Revisions Needed'))
      .forEach(n => items.push({
        type: 'UTN',
        stageLabel: n.status === 'Pending TO Approval' ? 'Awaiting TO Approval' : 'With CL (Revisions)',
        title: n.title,
        meta: `Training ${n.trainingDate} • Vetted by ${n.vettedBy || 'Pending'}`,
        date: n.trainingDate,
        status: n.status,
        targetTab: 'vetting',
        subTab: 'utn',
        filterValue: 'All',
        btnLabel: 'View UTN →'
      }));

    state.allLessonPlans
      .filter(lp => !isPastDate(lp.trainingDate) && lp.status === 'Revisions Needed')
      .forEach(lp => items.push({
        type: 'Lesson Plan',
        stageLabel: 'With CL (Revisions)',
        title: lp.title,
        meta: `${lp.squad} • Training ${lp.trainingDate} • By ${lp.submittedByName}`,
        date: lp.trainingDate,
        status: lp.status,
        targetTab: 'vetting',
        subTab: 'lp',
        filterValue: 'All',
        btnLabel: 'View LP →'
      }));
  }

  return items.sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'));
}

// Preview Modal Controls
const modal = document.getElementById('preview-modal');
const modalIframe = document.getElementById('modal-iframe');

let lastPreviewTrigger = null;

export function openPreviewModal(title, meta, url) {
  lastPreviewTrigger = document.activeElement;
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-meta').textContent = meta;
  document.getElementById('modal-external-link').href = url;
  modalIframe.src = getEmbedUrl(url);
  modal.classList.remove('hidden');
  document.getElementById('modal-close-btn')?.focus();
}

export function closePreviewModal() {
  if (modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  modalIframe.src = '';
  if (lastPreviewTrigger && typeof lastPreviewTrigger.focus === 'function') {
    lastPreviewTrigger.focus();
  }
  lastPreviewTrigger = null;
}

document.getElementById('modal-close-btn').addEventListener('click', closePreviewModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closePreviewModal(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
    e.preventDefault();
    closePreviewModal();
  }
});


// ==========================================
// PRIVACY-SAFE PROFILE ID & BADGE REPOSITORY
// ==========================================
// Deterministic non-reversible ID from email so unit-wide profiles never expose student emails
export function profileIdFromEmail(email = '') {
  const s = String(email || '').trim().toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `p_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export const BADGE_CATALOG = [
  // TIER 1: AWARD BADGES (Slots 9–10)
  {
    id: 'spf_npcc',
    slot: 9,
    name: 'SPF-NPCC Badge',
    icon: '🌟',
    image: './badges/spf_npcc.png',
    tier: 1,
    group: 'Award',
    typicalLevel: 'Sec 4–5',
    criteria: [
      'Holds minimum rank of Staff Sergeant.',
      'Passed Physical Fitness Test.',
      'Good leadership qualities with outstanding contribution both in school unit and at HQ events.',
      'Obtained the required proficiency badges.'
    ]
  },
  {
    id: 'buc',
    slot: 10,
    name: 'Best Unit Cadet',
    icon: '🏅',
    image: './badges/buc.png',
    tier: 1,
    group: 'Award',
    typicalLevel: 'Sec 3 & above',
    criteria: [
      'Holds minimum rank of Corporal.',
      'Outstanding contribution to school unit.'
    ]
  },

  // TIER 2: PROFICIENCY BADGES (Slots 1–8, 15–16)
  {
    id: 'drill_class',
    slot: 1,
    name: 'Drill Proficiency',
    icon: '🥾',
    image: './badges/drill_3rd.png',
    images: {
      '3rd Class': './badges/drill_3rd.png',
      '2nd Class': './badges/drill_2nd.png',
      '1st Class': './badges/drill_1st.png'
    },
    progressive: ['3rd Class', '2nd Class', '1st Class'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 1 → Sec 3+',
    criteria: [
      '3rd Class (Sec 1+): Knowledge of and able to command a squad in basic drill movements.',
      '2nd Class (Sec 2+): Obtained 3rd Class Drill; able to command advanced foot drills, baton drills, and basic rifle drills.',
      '1st Class (Sec 3+): Obtained 2nd Class Drill; knowledge of advanced rifle drills and able to organise and conduct a parade and/or muster parade.'
    ]
  },
  {
    id: 'law_enforcement',
    slot: 2,
    name: 'Law & Enforcement',
    icon: '⚖️',
    image: './badges/police_procedures.png',
    images: {
      'Police Procedures': './badges/police_procedures.png',
      'Basic Law': './badges/basic_law.png'
    },
    progressive: ['Police Procedures', 'Basic Law'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 1 → Sec 2',
    criteria: [
      'Police Procedures / PK1 (Sec 1): Completed the PK1 / Police Procedures course.',
      'Basic Law / PK2 (Sec 2): Obtained PK1 badge, completed PK2 / Basic Law course, and passed the test conducted.'
    ]
  },
  {
    id: 'road_civil_defence',
    slot: 3,
    name: 'Road Safety / Civil Defence',
    icon: '🚦',
    image: './badges/road_safety.png',
    images: {
      'Road Safety': './badges/road_safety.png',
      'Civil Defence': './badges/civil_defence.png'
    },
    progressive: ['Road Safety', 'Civil Defence'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 1 → Sec 2',
    criteria: [
      'Road Safety (Sec 1): Attended Road Safety Training at Road Safety Community Park and passed the test conducted.',
      'Civil Defence (Sec 2): Completed the Civil Defence Course.'
    ]
  },
  {
    id: 'community_policing',
    slot: 4,
    name: 'CP / CSSP / Cybercrime / PYA',
    icon: '🛡️',
    image: './badges/crime_prev.png',
    images: {
      'Crime Prevention': './badges/crime_prev.png',
      'CSSP': './badges/cssp.png',
      'Cybercrime Prevention': './badges/cybercrime.png',
      'PYA': './badges/pya.png'
    },
    progressive: ['Crime Prevention', 'CSSP', 'Cybercrime Prevention', 'PYA'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 1 → Sec 3+',
    criteria: [
      'Crime Prevention (Sec 1): Passed crime prevention test conducted by school.',
      'CSSP (Sec 2+): Obtained CP badge and completed CSSP project as per requirement.',
      'Cybercrime Prevention: Completed the SPF Cybercrime Prevention module and requirements.',
      'PYA (Sec 3+): Obtained prerequisite badge and completed Police Youth Ambassador project as per requirement.'
    ]
  },
  {
    id: 'marksman',
    slot: 5,
    name: 'Marksmanship',
    icon: '🎯',
    image: './badges/marksman.png',
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 3',
    criteria: [
      'Obtained at least 75% of total scores at the .22 revolver classification shoot.'
    ]
  },
  {
    id: 'campcraft_atc',
    slot: 6,
    name: 'Campcraft / ATC',
    icon: '⛺',
    image: './badges/campcraft.png',
    images: {
      'Campcraft': './badges/campcraft.png',
      'ATC': './badges/atc.png'
    },
    progressive: ['Campcraft', 'ATC'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 1 → Sec 2',
    criteria: [
      'Campcraft (Sec 1+): Able to tie all 8 basic knots, know all parts of, and pitch a 4-man tent.',
      'ATC (Sec 2): Attended Adventure Training Camp with at least 75% attendance.'
    ]
  },
  {
    id: 'cpib_sana',
    slot: 7,
    name: 'CPIB / SANA',
    icon: '🚫',
    image: './badges/cpib.png',
    images: {
      'CPIB': './badges/cpib.png',
      'SANA': './badges/sana.png'
    },
    progressive: ['CPIB', 'SANA'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 2',
    criteria: [
      'CPIB (Anti-Corruption): Completed the CPIB anti-corruption module and requirements.',
      'SANA (Sec 2): Completed SANA course, passed test conducted, and completed practical assignments as required by SANA HQ.'
    ]
  },
  {
    id: 'csi',
    slot: 8,
    name: 'Crime Scene Investigation',
    icon: '🔍',
    image: './badges/csi.png',
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 3',
    criteria: [
      'Obtained PK1 and PK2 badges.',
      'Attended the Crime Scene Investigation (CSI) course.'
    ]
  },
  {
    id: 'hfs',
    slot: 15,
    name: 'Home Front Security',
    icon: '🇸🇬',
    image: './badges/hfs.png',
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 3',
    criteria: [
      'Attended the Homefront Security (HFS) course.',
      'Passed the test conducted.'
    ]
  },
  {
    id: 'total_defence',
    slot: 16,
    name: 'Total Defence',
    icon: '🦁',
    image: './badges/td_bronze.png',
    images: {
      'Bronze': './badges/td_bronze.png',
      'Silver': './badges/td_silver.png',
      'Gold': './badges/td_gold.png'
    },
    progressive: ['Bronze', 'Silver', 'Gold'],
    tier: 2,
    group: 'Proficiency',
    typicalLevel: 'Sec 1 → Sec 3+',
    criteria: [
      'Bronze (Sec 1+): Passed Total Defence test conducted by school unit.',
      'Silver (Sec 2+): Completed Total Defence project as required.',
      'Gold (Sec 3+): Completed Total Defence project as required.'
    ]
  },

  // TIER 2: ENRICHMENT BADGES (Slots 11–14)
  {
    id: 'swimming',
    slot: 11,
    name: 'Swimming',
    icon: '🏊',
    image: './badges/swimming.png',
    tier: 2,
    group: 'Enrichment',
    typicalLevel: 'Sec 1 & above',
    criteria: [
      'Obtained Swimming (Bronze) certification from NASSA or SwimSafer (Bronze).'
    ]
  },
  {
    id: 'kayaking',
    slot: 12,
    name: 'Kayaking',
    icon: '🛶',
    image: './badges/kayaking_1star.png',
    images: {
      '1-Star': './badges/kayaking_1star.png',
      '2-Star': './badges/kayaking_2star.png'
    },
    progressive: ['1-Star', '2-Star'],
    tier: 2,
    group: 'Enrichment',
    typicalLevel: 'Sec 1 & above',
    criteria: [
      '1-Star: Obtained Kayaking 1-Star certification (for land cadets).',
      '2-Star: Obtained Kayaking 2-Star certification.'
    ]
  },
  {
    id: 'first_aid',
    slot: 13,
    name: 'First Aid',
    icon: '🩹',
    image: './badges/first_aid.png',
    tier: 2,
    group: 'Enrichment',
    typicalLevel: 'Sec 2 & above',
    criteria: [
      'Obtained First Aid certification.'
    ]
  },
  {
    id: 'lifesaving',
    slot: 14,
    name: 'Life Saving',
    icon: '🛟',
    image: './badges/lifesaving.png',
    tier: 2,
    group: 'Enrichment',
    typicalLevel: 'Sec 3 & above',
    criteria: [
      'At least 14 years old.',
      'Successfully completed a life-saving course.'
    ]
  }
];

export const TROPHY_PRESETS = [
  { title: 'Best PT', icon: '💪' },
  { title: 'Deadshot', icon: '🎯' },
  { title: 'Hard Skills Master', icon: '🪢' }
];


// ==========================================
// STYLED IN-APP DIALOG MODALS (REPLACES NATIVE ALERT / CONFIRM / PROMPT)
// ==========================================
function ensureDialogModal() {
  let el = document.getElementById('sps-dialog-modal');
  if (el) return el;

  el = document.createElement('div');
  el.id = 'sps-dialog-modal';
  el.className = 'hidden fixed inset-0 bg-navy-900/70 backdrop-blur-xs z-[60] flex items-center justify-center p-4';
  el.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-fade-in">
      <div class="bg-navy-900 text-white px-5 py-3.5 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-6 h-6 bg-gold-400 text-navy-900 rounded-md flex items-center justify-center font-extrabold text-[10px] shrink-0">SPS</div>
          <h3 id="dlg-title" class="font-bold text-sm truncate">Confirm</h3>
        </div>
        <button type="button" id="dlg-x-btn" class="text-slate-300 hover:text-white text-xs px-1.5 py-0.5 rounded transition">✕</button>
      </div>
      <div class="p-5 space-y-4">
        <p id="dlg-message" class="text-sm text-slate-700 whitespace-pre-line leading-relaxed"></p>
        <div id="dlg-input-wrap" class="hidden">
          <input id="dlg-input" type="text" class="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-navy-900 focus:outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/15" />
        </div>
        <div class="flex items-center justify-end gap-2 pt-1">
          <button type="button" id="dlg-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition">Cancel</button>
          <button type="button" id="dlg-ok-btn" class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-navy-800 hover:bg-navy-700 transition">Confirm</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(el);
  return el;
}

function openDialog({ mode, title, message, confirmText, cancelText, danger, defaultValue, placeholder, inputType }) {
  return new Promise((resolve) => {
    const overlay = ensureDialogModal();
    const titleEl = document.getElementById('dlg-title');
    const msgEl = document.getElementById('dlg-message');
    const inputWrap = document.getElementById('dlg-input-wrap');
    const inputEl = document.getElementById('dlg-input');
    const cancelBtn = document.getElementById('dlg-cancel-btn');
    const okBtn = document.getElementById('dlg-ok-btn');
    const xBtn = document.getElementById('dlg-x-btn');

    titleEl.textContent = title || (mode === 'alert' ? 'Notice' : mode === 'prompt' ? 'Enter Details' : 'Confirm Action');
    msgEl.textContent = message || '';

    if (mode === 'prompt') {
      inputWrap.classList.remove('hidden');
      inputEl.type = inputType || 'text';
      if (inputType === 'number') inputEl.step = '0.01';
      else inputEl.removeAttribute('step');
      inputEl.value = defaultValue ?? '';
      inputEl.placeholder = placeholder || '';
    } else {
      inputWrap.classList.add('hidden');
    }

    if (mode === 'alert') {
      cancelBtn.classList.add('hidden');
    } else {
      cancelBtn.classList.remove('hidden');
      cancelBtn.textContent = cancelText || 'Cancel';
    }

    okBtn.textContent = confirmText || (mode === 'alert' ? 'OK' : 'Confirm');
    okBtn.className = danger
      ? 'px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition shadow-sm'
      : 'px-4 py-2 rounded-xl text-xs font-bold text-white bg-navy-800 hover:bg-navy-700 transition shadow-sm';

    overlay.classList.remove('hidden');

    const finish = (result) => {
      overlay.classList.add('hidden');
      document.removeEventListener('keydown', onKeyDown);
      overlay.removeEventListener('click', onBackdrop);
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      xBtn.onclick = null;
      resolve(result);
    };

    const onConfirm = () => {
      if (mode === 'prompt') finish(inputEl.value);
      else if (mode === 'confirm') finish(true);
      else finish(undefined);
    };

    const onCancel = () => {
      if (mode === 'prompt') finish(null);
      else if (mode === 'confirm') finish(false);
      else finish(undefined);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
      else if (e.key === 'Enter') { e.preventDefault(); onConfirm(); }
    };

    const onBackdrop = (e) => {
      if (e.target === overlay) onCancel();
    };

    okBtn.onclick = onConfirm;
    cancelBtn.onclick = onCancel;
    xBtn.onclick = onCancel;
    document.addEventListener('keydown', onKeyDown);
    overlay.addEventListener('click', onBackdrop);

    setTimeout(() => {
      if (mode === 'prompt') {
        inputEl.focus();
        if (inputEl.type === 'text' || inputEl.type === 'number') inputEl.select();
      } else {
        okBtn.focus();
      }
    }, 10);
  });
}

export function showConfirm(message, opts = {}) {
  return openDialog({ mode: 'confirm', message, ...opts });
}

export function showAlert(message, opts = {}) {
  return openDialog({ mode: 'alert', message, ...opts });
}

export function showPrompt(message, opts = {}) {
  return openDialog({ mode: 'prompt', message, ...opts });
}


// ==========================================
// IN-APP NOTIFICATION ENGINE (CLIENT-SIDE, NO BACKEND REQUIRED)
// ==========================================
function shiftDateISO(dateStr, deltaDays) {
  const ms = Date.parse(dateStr + 'T00:00:00Z');
  if (isNaN(ms)) return null;
  return new Date(ms + deltaDays * 86400000).toISOString().split('T')[0];
}

// Returns the Thursday (YYYY-MM-DD) of the Mon-Sun week containing dateStr
function getThursdayOfWeekISO(dateStr) {
  const ms = Date.parse(dateStr + 'T00:00:00Z');
  if (isNaN(ms)) return null;
  const d = new Date(ms);
  const dayOfWeek = d.getUTCDay(); // 0=Sun, 1=Mon, ..., 4=Thu, 5=Fri, 6=Sat
  const daysFromMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const mondayMs = ms - daysFromMon * 86400000;
  const thursdayMs = mondayMs + 3 * 86400000;
  return new Date(thursdayMs).toISOString().split('T')[0];
}

function getNotifStorageKey(email) {
  return `sps_npcc_read_notifs_${profileIdFromEmail(email || '')}`;
}

export function getReadNotifIds(email) {
  try {
    const raw = localStorage.getItem(getNotifStorageKey(email));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function markNotifRead(email, notifId) {
  const set = getReadNotifIds(email);
  set.add(notifId);
  try {
    // Keep last 300 IDs to avoid unbounded localStorage growth
    const arr = Array.from(set).slice(-300);
    localStorage.setItem(getNotifStorageKey(email), JSON.stringify(arr));
  } catch {}
}

export function markAllNotifsRead(email, notifIds = []) {
  const set = getReadNotifIds(email);
  notifIds.forEach(id => set.add(id));
  try {
    const arr = Array.from(set).slice(-300);
    localStorage.setItem(getNotifStorageKey(email), JSON.stringify(arr));
  } catch {}
}

export function isQuietHoursSGT() {
  try {
    const hourStr = new Intl.DateTimeFormat('en-SG', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Singapore'
    }).format(new Date());
    const h = Number(hourStr);
    return h >= 22 || h < 6;
  } catch {
    const h = new Date().getHours();
    return h >= 22 || h < 6;
  }
}

export function getNotificationsForUser(roleView, profile) {
  if (!profile || !profile.email) return [];
  const nowMs = Date.now();
  const readSet = getReadNotifIds(profile.email);
  const myProfileId = profileIdFromEmail(profile.email);
  const isCommand = ['TO', 'HO'].includes(roleView);
  const items = [];

  // 1. UTN Updates (Approved/Published + Thursday 1900h reminder of training week)
  state.allTrainingNotices
    .filter(n => n.status === 'Approved' && !isPastDate(n.trainingDate))
    .forEach(n => {
      const pubMs = getMillis(n.updatedAt || n.createdAt);
      items.push({
        id: `utn_pub_${n.id}`,
        category: 'UTN',
        icon: '📋',
        urgent: false,
        title: `UTN Published: ${n.title}`,
        meta: `Training on ${n.trainingDate} • Approved by ${n.approvedBy || 'TO'}`,
        ts: pubMs,
        read: readSet.has(`utn_pub_${n.id}`),
        nav: { tab: 'schedule' }
      });

      const thuISO = getThursdayOfWeekISO(n.trainingDate);
      if (thuISO && thuISO <= n.trainingDate) {
        const thu1900Ms = Date.parse(`${thuISO}T19:00:00+08:00`);
        if (!isNaN(thu1900Ms) && nowMs >= thu1900Ms) {
          items.push({
            id: `utn_thu19_${n.id}`,
            category: 'Reminder',
            icon: '⏰',
            urgent: false,
            title: `Training Reminder: ${n.title}`,
            meta: `Check attire, reporting time & packing list for ${n.trainingDate}.`,
            ts: thu1900Ms,
            read: readSet.has(`utn_thu19_${n.id}`),
            nav: { tab: 'schedule' }
          });
        }
      }
    });

  // 2. HQ Events (Only for those involved: First out + 1 day before at 1900h)
  state.allHqActivities
    .filter(a => !isPastDate(a.date) && isUserAssignedToHq(a, profile))
    .forEach(a => {
      const createdMs = getMillis(a.createdAt || a.updatedAt);
      items.push({
        id: `hq_new_${a.id}`,
        category: 'HQ Event',
        icon: '🗓️',
        urgent: false,
        title: `New HQ Event: ${a.title}`,
        meta: `${a.date} • ${a.venue || 'HQ / External'}`,
        ts: createdMs,
        read: readSet.has(`hq_new_${a.id}`),
        nav: { tab: 'schedule' }
      });

      const prevISO = shiftDateISO(a.date, -1);
      if (prevISO) {
        const prev1900Ms = Date.parse(`${prevISO}T19:00:00+08:00`);
        if (!isNaN(prev1900Ms) && nowMs >= prev1900Ms) {
          const diff = daysUntil(a.date);
          const whenLabel = diff === 0 ? 'Today' : 'Tomorrow';
          items.push({
            id: `hq_rem_${a.id}`,
            category: 'Reminder',
            icon: '⏰',
            urgent: diff === 0,
            title: `HQ Event ${whenLabel}: ${a.title}`,
            meta: `${a.date} • ${a.venue || 'HQ / External'}`,
            ts: prev1900Ms,
            read: readSet.has(`hq_rem_${a.id}`),
            nav: { tab: 'schedule' }
          });
        }
      }
    });

  // 3. Tasks (New tasks assigned to user + when they become urgent: <= 1 day left / overdue)
  const taskNav = isCommand ? { tab: 'ops', opsSubTab: 'tasks' } : { tab: 'tasks' };
  state.allTasks
    .filter(t => t.status !== 'Done' && isTaskAssignedToUser(t, roleView, profile))
    .forEach(t => {
      const createdMs = getMillis(t.createdAt || t.updatedAt);
      items.push({
        id: `task_new_${t.id}`,
        category: 'Task',
        icon: '📌',
        urgent: false,
        title: `New Task: ${t.title}`,
        meta: `By ${t.createdBy || 'Instructor'}${t.dueDate ? ` • Due ${t.dueDate}` : ''}`,
        ts: createdMs,
        read: readSet.has(`task_new_${t.id}`),
        nav: taskNav
      });

      if (t.dueDate) {
        const diff = daysUntil(t.dueDate);
        if (diff !== null && diff <= 1) {
          const prevISO = shiftDateISO(t.dueDate, -1) || t.dueDate;
          const urgMs = Math.max(createdMs, Date.parse(`${prevISO}T00:00:00+08:00`) || nowMs);
          const statusTxt = diff < 0 ? 'Overdue' : diff === 0 ? 'Due Today' : 'Due Tomorrow';
          items.push({
            id: `task_urg_${t.id}`,
            category: 'Urgent',
            icon: '🚨',
            urgent: true,
            title: `Urgent Task: ${t.title}`,
            meta: `${statusTxt} (${t.dueDate}) • By ${t.createdBy || 'Instructor'}`,
            ts: urgMs,
            read: readSet.has(`task_urg_${t.id}`),
            nav: taskNav
          });
        }
      }
    });

  // 4. New Polls
  const poll = state.unitHome?.poll;
  if (poll && poll.id && poll.question) {
    const idParts = String(poll.id).split('_');
    const pollMs = Number(idParts[1]) || getMillis(state.unitHome?.updatedAt) || nowMs;
    const hasVoted = state.allPollVotes.some(v => v.pollId === poll.id && v.voterId === myProfileId);
    items.push({
      id: `poll_${poll.id}`,
      category: 'Poll',
      icon: '📊',
      urgent: false,
      title: `New Unit Poll: ${poll.question}`,
      meta: hasVoted ? '✓ You have voted • View results in Unit Hub' : `By ${poll.createdBy || 'Instructor'} • Tap to vote`,
      ts: pollMs,
      read: hasVoted || readSet.has(`poll_${poll.id}`),
      nav: { tab: 'unithub' }
    });
  }

  // 5. CL Vetting Updates (when CIs/TOs vet a CL's UTN or Lesson Plan)
  if (roleView === 'CL') {
    state.allTrainingNotices
      .filter(n => n.submittedByEmail === profile.email && !isPastDate(n.trainingDate) && ['Revisions Needed', 'Pending TO Approval', 'Approved'].includes(n.status))
      .forEach(n => {
        const rev = n.revisionCount || 1;
        const nid = `cl_utn_${n.id}_${n.status}_${rev}`;
        const isRev = n.status === 'Revisions Needed';
        items.push({
          id: nid,
          category: 'Vetting',
          icon: isRev ? '↺' : '✓',
          urgent: isRev,
          title: `UTN ${n.status}: ${n.title}`,
          meta: `Updated by ${n.approvedBy || n.vettedBy || 'CI/TO'} • Training ${n.trainingDate}`,
          ts: getMillis(n.updatedAt || n.createdAt),
          read: readSet.has(nid),
          nav: { tab: 'submissions', subTab: 'utn' }
        });
      });

    state.allLessonPlans
      .filter(lp => lp.submittedByEmail === profile.email && !isPastDate(lp.trainingDate) && ['Revisions Needed', 'Approved'].includes(lp.status))
      .forEach(lp => {
        const rev = lp.revisionCount || 1;
        const nid = `cl_lp_${lp.id}_${lp.status}_${rev}`;
        const isRev = lp.status === 'Revisions Needed';
        items.push({
          id: nid,
          category: 'Vetting',
          icon: isRev ? '↺' : '✓',
          urgent: isRev,
          title: `Lesson Plan ${lp.status}: ${lp.title}`,
          meta: `Updated by ${lp.vettedBy || 'CI'} • Training ${lp.trainingDate}`,
          ts: getMillis(lp.updatedAt || lp.createdAt),
          read: readSet.has(nid),
          nav: { tab: 'submissions', subTab: 'lp' }
        });
      });
  }

  // Sort: newest first
  return items.sort((a, b) => (b.ts || 0) - (a.ts || 0));
}


// ==========================================
// TOAST FEEDBACK & BUTTON LOADING HELPERS
// ==========================================
export function showToast(message, type = 'success') {
  let host = document.getElementById('sps-toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'sps-toast-host';
    host.className = 'fixed bottom-5 right-5 z-[70] flex flex-col gap-2 max-w-sm pointer-events-none';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  const tones = {
    success: 'bg-brand-green text-white border-emerald-400/40',
    error: 'bg-brand-alert text-white border-red-300/40',
    info: 'bg-navy-900 text-gold-400 border-gold-500/40'
  };
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto border rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg transition-opacity ${tones[type] || tones.info}`;
  toast.textContent = message;
  host.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

export async function withButtonLock(btn, loadingText, fn) {
  if (!btn || btn.dataset.locked === '1') return await fn();
  const origHtml = btn.innerHTML;
  btn.dataset.locked = '1';
  btn.disabled = true;
  btn.innerHTML = escapeHtml(loadingText || 'Saving...');
  try {
    return await fn();
  } finally {
    btn.disabled = false;
    btn.dataset.locked = '0';
    btn.innerHTML = origHtml;
  }
}
