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
  allLessonPlans: [],
  allTrainingNotices: [],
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

  // UI Filters & Sub-views
  skillFilter: 'All',
  skillSearch: '',
  lpFilter: 'All',
  utnFilter: 'All',
  linkFilter: 'Pending Vetting',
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

// Navigation Tabs (Home is the welcoming default landing page for everyone)
const COMMAND_TABS = [
  { id: 'home', label: '🏠 Home' },
  { id: 'overview', label: 'Overview' },
  { id: 'vetting', label: 'Vetting & Approvals' },
  { id: 'schedule', label: 'Schedule & HQ' },
  { id: 'ops', label: 'Admin & Ops' },
  { id: 'reflections', label: 'Reflections' },
  { id: 'hardskills', label: 'Hard Skills' }
];

export const ROLE_TABS = {
  TO: [...COMMAND_TABS],
  HO: [...COMMAND_TABS],
  CI: [
    { id: 'home', label: '🏠 Home' },
    { id: 'vetting', label: 'Vetting Queue' },
    { id: 'schedule', label: 'Schedule & HQ' },
    { id: 'tasks', label: 'My Tasks' },
    { id: 'reflections', label: 'Reflections' },
    { id: 'hardskills', label: 'Hard Skills' }
  ],
  CL: [
    { id: 'home', label: '🏠 Home' },
    { id: 'submissions', label: 'Submissions' },
    { id: 'schedule', label: 'Schedule & HQ' },
    { id: 'tasks', label: 'My Tasks' },
    { id: 'hardskills', label: 'Hard Skills' }
  ],
  Cadet: [
    { id: 'home', label: '🏠 Home' },
    { id: 'hardskills', label: 'Hard Skills' },
    { id: 'schedule', label: 'Schedule & HQ' },
    { id: 'tasks', label: 'My Tasks' },
    { id: 'reflections', label: 'Reflections' }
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

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function todayISO() {
  return new Date().toISOString().split('T')[0];
}

export function isPastDate(dateStr) {
  if (!dateStr) return false;
  return dateStr < todayISO();
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = Date.parse(dateStr + 'T00:00:00Z');
  const today = Date.parse(todayISO() + 'T00:00:00Z');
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
  const now = new Date();
  const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const results = [];

  users.forEach(u => {
    const match = String(u.birthday || '').match(/^(\d{2})-(\d{2})$/);
    if (!match) return;
    const month = Number(match[1]) - 1;
    const day = Number(match[2]);

    let nextUTC = Date.UTC(now.getFullYear(), month, day);
    if (nextUTC < todayUTC) {
      nextUTC = Date.UTC(now.getFullYear() + 1, month, day);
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

export function openPreviewModal(title, meta, url) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-meta').textContent = meta;
  document.getElementById('modal-external-link').href = url;
  modalIframe.src = getEmbedUrl(url);
  modal.classList.remove('hidden');
}

export function closePreviewModal() {
  modal.classList.add('hidden');
  modalIframe.src = '';
}

document.getElementById('modal-close-btn').addEventListener('click', closePreviewModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closePreviewModal(); });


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
  // TIER 1: PINNACLE & PRESTIGE
  {
    id: 'spf_npcc',
    name: 'SPF-NPCC Badge',
    icon: '🌟',
    tier: 1,
    group: 'Pinnacle',
    typicalLevel: 'Sec 4',
    criteria: [
      'Highest national award for NPCC cadets demonstrating exemplary leadership and character.',
      'Nominated by unit TOs/HOs and assessed by NPCC HQ.',
      'Strong attendance, proficiency badge record, and service to unit & community.'
    ]
  },
  {
    id: 'buc',
    name: 'Best Unit Cadet',
    icon: '🏅',
    tier: 1,
    group: 'Pinnacle',
    typicalLevel: 'Sec 4',
    criteria: [
      'Awarded to top-performing Sec 4 Cadet Leaders in St. Patrick\'s School NPCC.',
      'Consistently high standards in drills, campcraft, leadership, and unit contribution.'
    ]
  },
  {
    id: 'drill_1st',
    name: '1st Class Drill',
    icon: '🎖️',
    tier: 1,
    group: 'Pinnacle',
    typicalLevel: 'Sec 3–4',
    criteria: [
      'Pass the NPCC HQ 1st Class Drill assessment with high precision and command bearing.',
      'Demonstrate mastery of foot drills, rifle/cane drills (where applicable), and squad command.'
    ]
  },
  {
    id: 'marksman',
    name: 'Marksman',
    icon: '🎯',
    tier: 1,
    group: 'Pinnacle',
    typicalLevel: 'Sec 2–4',
    criteria: [
      'Achieve the qualifying Marksman score during the official NPCC .22 Revolver / Air Pistol shoot at HTA.',
      'Observe strict range safety and weapon handling discipline.'
    ]
  },

  // TIER 2: STANDARD PROFICIENCIES — POLICING & COMMUNITY
  {
    id: 'crime_prev',
    name: 'Crime Prevention',
    icon: '🛡️',
    tier: 2,
    group: 'Policing & Community',
    typicalLevel: 'Sec 1–2',
    criteria: [
      'Complete the Crime Prevention course and quiz.',
      'Apply crime prevention awareness in unit or school outreach.'
    ]
  },
  {
    id: 'sgsecure',
    name: 'SGSecure',
    icon: '🇸🇬',
    tier: 2,
    group: 'Policing & Community',
    typicalLevel: 'Sec 1–2',
    criteria: [
      'Complete the SGSecure module (Run, Hide, Tell & Press, Tie, Tell).',
      'Demonstrate readiness to respond during emergencies.'
    ]
  },
  {
    id: 'pya',
    name: 'Police Youth Ambassador',
    icon: '🤝',
    tier: 2,
    group: 'Policing & Community',
    typicalLevel: 'Sec 2–3',
    criteria: [
      'Participate in community policing or crime-prevention outreach with NPC officers.',
      'Complete PYA reflection and project deliverables.'
    ]
  },
  {
    id: 'cybercrime',
    name: 'Cybercrime Prevention',
    icon: '💻',
    tier: 2,
    group: 'Policing & Community',
    typicalLevel: 'Sec 2',
    criteria: [
      'Complete the anti-scam and cybercrime prevention module.',
      'Share cyber-safety tips with peers or family.'
    ]
  },
  {
    id: 'sana',
    name: 'Anti-Drug (SANA)',
    icon: '🚫',
    tier: 2,
    group: 'Policing & Community',
    typicalLevel: 'Sec 2',
    criteria: [
      'Complete the SANA anti-drug abuse awareness course and assessment.'
    ]
  },

  // TIER 2: OUTDOOR & HARD SKILLS
  {
    id: 'campcraft',
    name: 'Campcraft',
    icon: '⛺',
    tier: 2,
    group: 'Outdoor & Skills',
    typicalLevel: 'Sec 1–2',
    criteria: [
      'Demonstrate required knots, lashings, and tent-pitching skills.',
      'Pass unit campcraft practical assessment.'
    ]
  },
  {
    id: 'shooting',
    name: 'Revolver / Shooting',
    icon: '🔫',
    tier: 2,
    group: 'Outdoor & Skills',
    typicalLevel: 'Sec 2–3',
    criteria: [
      'Complete weapon safety briefing and live-firing classification shoot at HTA.'
    ]
  },
  {
    id: 'first_aid',
    name: 'First Aid',
    icon: '🩹',
    tier: 2,
    group: 'Outdoor & Skills',
    typicalLevel: 'Sec 2–3',
    criteria: [
      'Pass basic first aid practical and theory test (bandaging, CPR/AED awareness).'
    ]
  },
  {
    id: 'road_safety',
    name: 'Road Safety',
    icon: '🚦',
    tier: 2,
    group: 'Outdoor & Skills',
    typicalLevel: 'Sec 1–2',
    criteria: [
      'Complete the Road Safety Park / Traffic Police road safety module.'
    ]
  },
  {
    id: 'civil_defence',
    name: 'Civil Defence',
    icon: '🚒',
    tier: 2,
    group: 'Outdoor & Skills',
    typicalLevel: 'Sec 2',
    criteria: [
      'Complete SCDF Civil Defence emergency preparedness training.'
    ]
  },

  // TIER 2: PROGRESSIVE LEVEL-UP BADGES (ONE SLOT UPGRADES IN PLACE)
  {
    id: 'total_defence',
    name: 'Total Defence',
    icon: '🦁',
    tier: 2,
    group: 'National Education & Drill',
    progressive: ['Bronze', 'Silver', 'Gold'],
    typicalLevel: 'Sec 1 → Sec 3',
    criteria: [
      'Bronze (Sec 1): Complete introductory Total Defence module.',
      'Silver (Sec 2): Participate in NE / community resilience activity.',
      'Gold (Sec 3): Lead or organize a Total Defence advocacy initiative.'
    ]
  },
  {
    id: 'drill_class',
    name: 'Drill Proficiency',
    icon: '🥾',
    tier: 2,
    group: 'National Education & Drill',
    progressive: ['3rd Class', '2nd Class'],
    typicalLevel: 'Sec 1 → Sec 3',
    criteria: [
      '3rd Class: Pass Sec 1/2 basic foot drill standards.',
      '2nd Class: Pass intermediate foot drills & squad command standards.',
      'Note: 1st Class Drill is showcased in Tier 1 Pinnacle Honours.'
    ]
  },
  {
    id: 'atc_stc',
    name: 'Adventure / Survival Camp',
    icon: '🧭',
    tier: 2,
    group: 'National Education & Drill',
    progressive: ['ATC', 'STC'],
    typicalLevel: 'Sec 2 → Sec 3',
    criteria: [
      'ATC (Sec 2): Complete the Adventure Training Camp at Pulau Ubin.',
      'STC (Sec 3): Complete the Survival Training Camp and leadership challenges.'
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
      meta: hasVoted ? '✓ You have voted • View results on Home' : `By ${poll.createdBy || 'Instructor'} • Tap to vote`,
      ts: pollMs,
      read: hasVoted || readSet.has(`poll_${poll.id}`),
      nav: { tab: 'home' }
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
