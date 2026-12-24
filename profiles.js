import { doc, updateDoc, arrayUnion, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  db, state, escapeHtml, profileIdFromEmail, BADGE_CATALOG,
  getDisplayName, formatRankName, getCIRankOrder, todayISO,
  showConfirm, showAlert, showToast
} from "./core.js";

const PROFILE_ROLES = ['Cadet', 'CL', 'CI'];

let squadFilter = 'All';
let searchQuery = '';
let statusMsg = '';

function roleOrder(p) {
  if (p?.role === 'CI') return 1;
  const map = { 'Sec 4': 2, 'Sec 3': 3, 'Sec 2': 4, 'Sec 1': 5, 'Graduated': 6 };
  return map[p?.level] || 9;
}

function compareProfiles(a, b) {
  return roleOrder(a) - roleOrder(b) ||
    (a?.role === 'CI' && b?.role === 'CI' ? getCIRankOrder(a.rank) - getCIRankOrder(b.rank) : 0) ||
    getDisplayName(a).localeCompare(getDisplayName(b));
}

function normalizeTiers(earned = {}, badge) {
  if (!earned || !badge) return [];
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

  const raw = earned[badge.id];
  if (Array.isArray(raw)) raw.forEach(addUpTo);
  else if (raw && typeof raw === 'object') Object.entries(raw).forEach(([k, v]) => { if (v) addUpTo(k); });
  else if (raw) addUpTo(raw);

  // Legacy key compatibility
  if (badge.id === 'drill_class' && earned.drill_1st) addUpTo('1st Class');
  if (badge.id === 'road_civil_defence') {
    if (earned.road_safety) addUpTo('Road Safety');
    if (earned.civil_defence) addUpTo('Civil Defence');
  }
  if (badge.id === 'community_policing') {
    if (earned.crime_prev) addUpTo('Crime Prevention');
    if (earned.cssp) addUpTo('CSSP');
    if (earned.cybercrime) addUpTo('Cybercrime Prevention');
    if (earned.pya) addUpTo('PYA');
  }
  if (badge.id === 'campcraft_atc') {
    if (earned.campcraft) addUpTo('Campcraft');
    if (earned.atc_stc) addUpTo('ATC');
  }
  if (badge.id === 'cpib_sana') {
    if (earned.cpib) addUpTo('CPIB');
    if (earned.sana) addUpTo('SANA');
  }
  if (badge.id === 'hfs' && earned.sgsecure) addUpTo('Earned');

  if (!list) return Array.from(found);
  const ordered = list.filter(lvl => found.has(lvl));
  found.forEach(v => { if (!ordered.includes(v)) ordered.push(v); });
  return ordered;
}

function findUserEmailForProfile(profileObj) {
  if (!profileObj) return '';
  const match = state.allUsers.find(u => profileIdFromEmail(u.email) === profileObj.id);
  return match?.email || '';
}

function computeAttendanceIndicator(email) {
  if (!email || !Array.isArray(state.allAttendance) || state.allAttendance.length === 0) {
    return {
      status: 'No Roll Calls',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      summary: 'No attendance records available yet.',
      present: 0, vrmc: 0, absent: 0, marked: 0, pct: null
    };
  }

  let present = 0, vrmc = 0, absent = 0, marked = 0;
  state.allAttendance.forEach(sess => {
    const st = sess.records?.[email];
    if (!st) return;
    marked++;
    if (st === 'Present') present++;
    else if (st === 'VR/MC') vrmc++;
    else if (st === 'Absent') absent++;
  });

  if (marked === 0) {
    return {
      status: 'Unmarked',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      summary: 'Not yet marked in roll calls.',
      present: 0, vrmc: 0, absent: 0, marked: 0, pct: null
    };
  }

  const pct = Math.round((present / marked) * 100);
  if (absent >= 2) {
    return {
      status: 'Warning • Unexcused Absences',
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
      summary: `${absent} unexcused absences (≥ 2 triggers review).`,
      present, vrmc, absent, marked, pct
    };
  }
  if (absent === 1) {
    return {
      status: 'Watch • 1 Absence',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      summary: `1 unexcused absence logged.`,
      present, vrmc, absent, marked, pct
    };
  }
  if (pct >= 90) {
    return {
      status: 'Exemplary Attendance',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      summary: `${pct}% turnout with 0 unexcused absences.`,
      present, vrmc, absent, marked, pct
    };
  }
  return {
    status: 'Satisfactory',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    summary: `${pct}% turnout across ${marked} roll calls.`,
    present, vrmc, absent, marked, pct
  };
}

export function renderProfilesPage(container) {
  const role = state.activeRoleView;
  const isAllowed = ['TO', 'HO', 'CI'].includes(role);
  if (!isAllowed) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl shadow-sm border border-red-200 p-8 text-center max-w-lg mx-auto mt-6">
        <h2 class="text-lg font-bold text-red-700">Restricted Access (TO / HO / CI Only)</h2>
        <p class="text-xs text-slate-600 mt-2">Cadet Profiles are restricted to Teacher Officers, Honorary Officers, and Cadet Inspectors.</p>
      </div>
    `;
    return;
  }

  const allProfiles = state.allProfiles
    .filter(p => PROFILE_ROLES.includes(p.role))
    .sort(compareProfiles);

  const filtered = allProfiles.filter(p => {
    const matchSq = squadFilter === 'All' ||
      (squadFilter === 'CI' ? p.role === 'CI' : (p.role !== 'CI' && p.level === squadFilter));
    const q = searchQuery.trim().toLowerCase();
    const matchQ = !q ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.alias || '').toLowerCase().includes(q) ||
      (p.rank || '').toLowerCase().includes(q);
    return matchSq && matchQ;
  });

  if (!state.profileSelectedId || !allProfiles.some(p => p.id === state.profileSelectedId)) {
    state.profileSelectedId = filtered[0]?.id || allProfiles[0]?.id || null;
  }

  const active = allProfiles.find(p => p.id === state.profileSelectedId) || null;
  const activeEmail = findUserEmailForProfile(active);
  const att = computeAttendanceIndicator(activeEmail);

  const badgeEntries = [];
  if (active) {
    BADGE_CATALOG.forEach(b => {
      normalizeTiers(active.badges, b).forEach(tier => {
        badgeEntries.push({ badge: b, tier });
      });
    });
  }

  const events = Array.isArray(active?.eventsAttended) ? active.eventsAttended : [];
  const leadership = Array.isArray(active?.leadershipContributions) ? active.leadershipContributions : [];
  const remarks = Array.isArray(active?.profileRemarks) ? active.profileRemarks : [];

  container.innerHTML = `
    <div class="space-y-6">
      <!-- HEADER -->
      <section class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-emerald-950 text-white shadow-lg border border-emerald-800/40 p-6">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-gold-400 to-emerald-500"></div>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>St. Patrick's School NPCC</span>
              <span>•</span>
              <span class="text-gold-400">TO / HO / CI Record View</span>
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight">👤 Cadet Profiles & Records</h2>
            <p class="text-xs text-slate-300">Official tracking view for awards, leadership nominations, attendance warnings, and staff remarks. Badges sync directly from the Trophy Case.</p>
          </div>
          <div class="bg-white/10 border border-white/15 rounded-xl px-4 py-2.5 text-center shrink-0">
            <div class="text-[10px] uppercase tracking-wider text-gold-400 font-bold">Profiles Tracked</div>
            <div class="text-lg font-extrabold">${allProfiles.length}</div>
          </div>
        </div>
      </section>

      ${statusMsg ? `
        <div class="bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold px-4 py-2.5 rounded-xl">
          ✓ ${escapeHtml(statusMsg)}
        </div>
      ` : ''}

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- LEFT ROSTER -->
        <div class="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-3 h-fit">
          <div class="flex flex-wrap gap-1.5">
            ${['All', 'CI', 'Sec 4', 'Sec 3', 'Sec 2', 'Sec 1'].map(sq => `
              <button type="button" data-psq="${sq}" class="psq-btn px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                squadFilter === sq ? 'bg-navy-900 text-gold-400' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }">${sq}</button>
            `).join('')}
          </div>
          <input
            type="text"
            id="prof-search"
            value="${escapeHtml(searchQuery)}"
            placeholder="Search name, rank, or alias..."
            class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-navy-700"
          />
          <div class="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
            ${filtered.length === 0 ? `
              <p class="text-xs text-slate-400 text-center py-6">No profiles match this filter.</p>
            ` : filtered.map(p => {
              const isSel = p.id === active?.id;
              const uEmail = findUserEmailForProfile(p);
              const uAtt = computeAttendanceIndicator(uEmail);
              const hasWarn = uAtt.absent >= 2;
              return `
                <button type="button" data-pid="${escapeHtml(p.id)}" class="prof-item-btn w-full text-left rounded-xl p-3 border transition flex items-center justify-between gap-2 ${
                  isSel ? 'bg-navy-900 text-white border-navy-900 shadow-sm' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-navy-900'
                }">
                  <div class="min-w-0">
                    <div class="text-xs font-bold truncate">${escapeHtml(formatRankName(p))}</div>
                    <div class="text-[11px] ${isSel ? 'text-slate-300' : 'text-slate-500'}">${escapeHtml(p.role === 'CI' ? 'CI' : `${p.level || ''} • ${p.role}`)}</div>
                  </div>
                  ${hasWarn ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-600 text-white shrink-0">! ${uAtt.absent}x</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- RIGHT DETAIL RECORD -->
        <div class="lg:col-span-8 space-y-5">
          ${!active ? `
            <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              Select a member on the left to view their record.
            </div>
          ` : `
            <!-- Profile Summary + Attendance Indicator -->
            <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 class="text-xl font-extrabold text-navy-900">${escapeHtml(formatRankName(active))}</h3>
                  <p class="text-xs text-slate-500">${escapeHtml(active.role === 'CI' ? 'Cadet Inspector' : `${active.level || ''} • ${active.role}`)} • Official Name: ${escapeHtml(active.name || '—')}</p>
                </div>
                <div class="flex flex-col items-end gap-1">
                  <span class="text-xs font-bold px-3 py-1 rounded-full border ${att.badgeClass}">${escapeHtml(att.status)}</span>
                  <span class="text-[11px] text-slate-500">${escapeHtml(att.summary)}</span>
                </div>
              </div>
              <div class="grid grid-cols-3 gap-3 text-center">
                <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                  <div class="text-[10px] font-bold uppercase text-emerald-800">Present</div>
                  <div class="text-lg font-extrabold text-emerald-950">${att.present}</div>
                </div>
                <div class="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                  <div class="text-[10px] font-bold uppercase text-amber-800">VR / MC</div>
                  <div class="text-lg font-extrabold text-amber-950">${att.vrmc}</div>
                </div>
                <div class="bg-red-50 border border-red-200 rounded-xl p-2.5">
                  <div class="text-[10px] font-bold uppercase text-red-800">Absent</div>
                  <div class="text-lg font-extrabold text-red-950">${att.absent}</div>
                </div>
              </div>
            </section>

            <!-- Badges Tracked (Synced from Trophy Case) -->
            <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
              <div class="flex items-center justify-between">
                <h4 class="text-sm font-bold text-navy-900">🎖️ Badges Tracked (${badgeEntries.length})</h4>
                <span class="text-[11px] text-slate-400">Award via Trophy Case on Home tab</span>
              </div>
              ${badgeEntries.length === 0 ? `
                <p class="text-xs text-slate-400 italic">No badges recorded yet.</p>
              ` : `
                <div class="flex flex-wrap gap-2">
                  ${badgeEntries.map(({ badge, tier }) => `
                    <span class="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-navy-900">
                      ${escapeHtml(badge.name)}${tier && tier !== 'Earned' ? ` (${escapeHtml(tier)})` : ''}
                    </span>
                  `).join('')}
                </div>
              `}
            </section>

            <!-- Events Attended -->
            <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
              <h4 class="text-sm font-bold text-navy-900">🗓️ Events Attended — School & HQ (${events.length})</h4>
              ${events.length === 0 ? `<p class="text-xs text-slate-400 italic">No events logged yet.</p>` : `
                <div class="space-y-2">
                  ${events.map((ev, i) => `
                    <div class="flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                      <div>
                        <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded ${ev.scope === 'HQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'}">${escapeHtml(ev.scope || 'School')}</span>
                        <strong class="text-navy-900 ml-1.5">${escapeHtml(ev.title)}</strong>
                        ${ev.date ? `<span class="text-slate-400 ml-1">(${escapeHtml(ev.date)})</span>` : ''}
                      </div>
                      <button type="button" data-del-ev="${i}" class="del-ev-btn text-red-500 hover:underline shrink-0">Remove</button>
                    </div>
                  `).join('')}
                </div>
              `}
              <form id="prof-event-form" class="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100">
                <select id="pe-scope" class="sm:col-span-2 border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white">
                  <option value="School">School</option>
                  <option value="HQ">HQ</option>
                </select>
                <input type="text" id="pe-title" required placeholder="Event name (e.g. NDP / ATC / Speech Day)" class="sm:col-span-6 border border-slate-300 rounded-lg px-3 py-1.5 text-xs" />
                <input type="date" id="pe-date" value="${todayISO()}" class="sm:col-span-2 border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                <button type="submit" class="sm:col-span-2 bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold rounded-lg py-1.5">+ Add</button>
              </form>
            </section>

            <!-- Leadership Contributions -->
            <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
              <h4 class="text-sm font-bold text-navy-900">⭐ Leadership Contributions (${leadership.length})</h4>
              ${leadership.length === 0 ? `<p class="text-xs text-slate-400 italic">No leadership appointments or initiatives logged yet.</p>` : `
                <div class="space-y-2">
                  ${leadership.map((lc, i) => `
                    <div class="flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                      <div>
                        <strong class="text-navy-900">${escapeHtml(lc.roleOrTitle)}</strong>
                        ${lc.notes ? `<p class="text-slate-600 mt-0.5">${escapeHtml(lc.notes)}</p>` : ''}
                      </div>
                      <button type="button" data-del-lc="${i}" class="del-lc-btn text-red-500 hover:underline shrink-0">Remove</button>
                    </div>
                  `).join('')}
                </div>
              `}
              <form id="prof-lead-form" class="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100">
                <input type="text" id="pl-title" required placeholder="Appointment / Initiative (e.g. Squad IC, Camp OIC)" class="sm:col-span-5 border border-slate-300 rounded-lg px-3 py-1.5 text-xs" />
                <input type="text" id="pl-notes" placeholder="Notes / impact (optional)" class="sm:col-span-5 border border-slate-300 rounded-lg px-3 py-1.5 text-xs" />
                <button type="submit" class="sm:col-span-2 bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold rounded-lg py-1.5">+ Add</button>
              </form>
            </section>

            <!-- Staff Remarks (TO / HO / CI) -->
            <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
              <h4 class="text-sm font-bold text-navy-900">📝 Staff Remarks (${remarks.length})</h4>
              ${remarks.length === 0 ? `<p class="text-xs text-slate-400 italic">No remarks recorded yet.</p>` : `
                <div class="space-y-2">
                  ${remarks.map((rm, i) => `
                    <div class="flex items-start justify-between gap-2 bg-amber-50/50 border border-amber-200 rounded-xl p-3 text-xs">
                      <div>
                        <div class="flex items-center gap-1.5">
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-navy-900 text-gold-400">${escapeHtml(rm.authorRole || 'Staff')}</span>
                          <strong class="text-navy-900">${escapeHtml(rm.authorName || '')}</strong>
                          <span class="text-[10px] text-slate-400">${escapeHtml(rm.dateLabel || '')}</span>
                        </div>
                        <p class="text-slate-700 mt-1 whitespace-pre-line">${escapeHtml(rm.text)}</p>
                      </div>
                      <button type="button" data-del-rm="${i}" class="del-rm-btn text-red-500 hover:underline shrink-0">Remove</button>
                    </div>
                  `).join('')}
                </div>
              `}
              <form id="prof-remark-form" class="flex gap-2 pt-2 border-t border-slate-100">
                <input type="text" id="pr-text" required placeholder="Add a confidential ${escapeHtml(role)} remark..." class="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-xs" />
                <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg shrink-0">Save Remark</button>
              </form>
            </section>
          `}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.psq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      squadFilter = btn.dataset.psq;
      statusMsg = '';
      renderProfilesPage(container);
    });
  });

  document.getElementById('prof-search')?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    const pos = e.target.selectionStart;
    renderProfilesPage(container);
    const next = document.getElementById('prof-search');
    next?.focus();
    next?.setSelectionRange(pos, pos);
  });

  container.querySelectorAll('.prof-item-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.profileSelectedId = btn.dataset.pid;
      statusMsg = '';
      renderProfilesPage(container);
    });
  });

  if (!active) return;
  const profRef = doc(db, 'cadetProfiles', active.id);

  // Add event
  document.getElementById('prof-event-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = {
      scope: document.getElementById('pe-scope').value,
      title: document.getElementById('pe-title').value.trim(),
      date: document.getElementById('pe-date').value,
      addedBy: formatRankName(state.currentUserProfile),
      addedAtMs: Date.now()
    };
    await updateDoc(profRef, { eventsAttended: arrayUnion(item), updatedAt: serverTimestamp() });
    showToast(`Added event for ${formatRankName(active)}.`, 'success');
    renderProfilesPage(container);
  });

  container.querySelectorAll('.del-ev-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!(await showConfirm('Remove this event entry?', { title: 'Remove Event', confirmText: 'Remove', danger: true }))) return;
      const next = events.filter((_, idx) => idx !== Number(btn.dataset.delEv));
      await updateDoc(profRef, { eventsAttended: next, updatedAt: serverTimestamp() });
      renderProfilesPage(container);
    });
  });

  // Add leadership contribution
  document.getElementById('prof-lead-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = {
      roleOrTitle: document.getElementById('pl-title').value.trim(),
      notes: document.getElementById('pl-notes').value.trim(),
      addedBy: formatRankName(state.currentUserProfile),
      addedAtMs: Date.now()
    };
    await updateDoc(profRef, { leadershipContributions: arrayUnion(item), updatedAt: serverTimestamp() });
    showToast(`Added leadership contribution for ${formatRankName(active)}.`, 'success');
    renderProfilesPage(container);
  });

  container.querySelectorAll('.del-lc-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!(await showConfirm('Remove this leadership entry?', { title: 'Remove Entry', confirmText: 'Remove', danger: true }))) return;
      const next = leadership.filter((_, idx) => idx !== Number(btn.dataset.delLc));
      await updateDoc(profRef, { leadershipContributions: next, updatedAt: serverTimestamp() });
      renderProfilesPage(container);
    });
  });

  // Add remark
  document.getElementById('prof-remark-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = document.getElementById('pr-text').value.trim();
    if (!text) return;
    const item = {
      authorName: formatRankName(state.currentUserProfile),
      authorRole: role,
      text,
      dateLabel: new Date().toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' })
    };
    await updateDoc(profRef, { profileRemarks: arrayUnion(item), updatedAt: serverTimestamp() });
    showToast(`Saved ${role} remark for ${formatRankName(active)}.`, 'success');
    renderProfilesPage(container);
  });

  container.querySelectorAll('.del-rm-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!(await showConfirm('Remove this staff remark?', { title: 'Remove Remark', confirmText: 'Remove', danger: true }))) return;
      const next = remarks.filter((_, idx) => idx !== Number(btn.dataset.delRm));
      await updateDoc(profRef, { profileRemarks: next, updatedAt: serverTimestamp() });
      renderProfilesPage(container);
    });
  });
}
