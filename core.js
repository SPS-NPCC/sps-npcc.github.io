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
  { title: 'Best in PT', icon: '💪' },
  { title: 'Campcraft Ace', icon: '🪢' },
  { title: 'Sharpest Turnout', icon: '✨' },
  { title: 'Loudest Drills', icon: '📣' },
  { title: 'Most Improved', icon: '📈' },
  { title: 'Team Spirit', icon: '🤝' }
];
