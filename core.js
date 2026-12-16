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

// Navigation Tabs
const COMMAND_TABS = [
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
    { id: 'vetting', label: 'Vetting Queue' },
    { id: 'schedule', label: 'Schedule & HQ' },
    { id: 'tasks', label: 'My Tasks' },
    { id: 'reflections', label: 'Reflections' },
    { id: 'hardskills', label: 'Hard Skills' }
  ],
  CL: [
    { id: 'submissions', label: 'Submissions' },
    { id: 'schedule', label: 'Schedule & HQ' },
    { id: 'tasks', label: 'My Tasks' },
    { id: 'hardskills', label: 'Hard Skills' }
  ],
  Cadet: [
    { id: 'hardskills', label: 'Hard Skills' },
    { id: 'schedule', label: 'Schedule & HQ' },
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
