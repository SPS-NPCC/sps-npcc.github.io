import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, formatRankName, showAlert } from "./core.js";

// ==========================================
// MOE 2027 SECONDARY SCHOOL CALENDAR
// (Term 1–4 + Holiday right after each term)
// ==========================================
const SDP_TERMS = {
  term1: {
    id: 'term1',
    label: 'Term 1',
    subtitle: '4 Jan – 12 Mar 2027 • + March Holidays (13–21 Mar)',
    weeks: [
      { id: 't1w1', label: 'Week 1', range: '4–8 Jan', wedDate: '2027-01-06', friDate: '2027-01-08', note: '' },
      { id: 't1w2', label: 'Week 2', range: '11–15 Jan', wedDate: '2027-01-13', friDate: '2027-01-15', note: '' },
      { id: 't1w3', label: 'Week 3', range: '18–22 Jan', wedDate: '2027-01-20', friDate: '2027-01-22', note: '' },
      { id: 't1w4', label: 'Week 4', range: '25–29 Jan', wedDate: '2027-01-27', friDate: '2027-01-29', note: '' },
      { id: 't1w5', label: 'Week 5', range: '1–5 Feb', wedDate: '2027-02-03', friDate: '2027-02-05', note: 'CNY Eve Sat 6 Feb' },
      { id: 't1w6', label: 'Week 6', range: '8–12 Feb', wedDate: '2027-02-10', friDate: '2027-02-12', note: 'CNY PH Mon 8 Feb • Day off-in-lieu Tue 9 Feb' },
      { id: 't1w7', label: 'Week 7', range: '15–19 Feb', wedDate: '2027-02-17', friDate: '2027-02-19', note: '' },
      { id: 't1w8', label: 'Week 8', range: '22–26 Feb', wedDate: '2027-02-24', friDate: '2027-02-26', note: '' },
      { id: 't1w9', label: 'Week 9', range: '1–5 Mar', wedDate: '2027-03-03', friDate: '2027-03-05', note: '' },
      { id: 't1w10', label: 'Week 10', range: '8–12 Mar', wedDate: '2027-03-10', friDate: '2027-03-12', note: 'Hari Raya Puasa Wed 10 Mar' },
      { id: 't1hol', label: 'March Holidays', range: '13–21 Mar', wedDate: '2027-03-17', friDate: '2027-03-19', isHoliday: true, note: 'School Vacation (Between Terms 1 & 2)' }
    ]
  },
  term2: {
    id: 'term2',
    label: 'Term 2',
    subtitle: '22 Mar – 28 May 2027 • + June Holidays (29 May–27 Jun)',
    weeks: [
      { id: 't2w1', label: 'Week 1', range: '22–26 Mar', wedDate: '2027-03-24', friDate: '2027-03-26', note: 'Good Friday PH Fri 26 Mar' },
      { id: 't2w2', label: 'Week 2', range: '29 Mar–2 Apr', wedDate: '2027-03-31', friDate: '2027-04-02', note: '' },
      { id: 't2w3', label: 'Week 3', range: '5–9 Apr', wedDate: '2027-04-07', friDate: '2027-04-09', note: '' },
      { id: 't2w4', label: 'Week 4', range: '12–16 Apr', wedDate: '2027-04-14', friDate: '2027-04-16', note: '' },
      { id: 't2w5', label: 'Week 5', range: '19–23 Apr', wedDate: '2027-04-21', friDate: '2027-04-23', note: '' },
      { id: 't2w6', label: 'Week 6', range: '26–30 Apr', wedDate: '2027-04-28', friDate: '2027-04-30', note: 'Labour Day PH Sat 1 May' },
      { id: 't2w7', label: 'Week 7', range: '3–7 May', wedDate: '2027-05-05', friDate: '2027-05-07', note: 'Day off-in-lieu Mon 3 May' },
      { id: 't2w8', label: 'Week 8', range: '10–14 May', wedDate: '2027-05-12', friDate: '2027-05-14', note: '' },
      { id: 't2w9', label: 'Week 9', range: '17–21 May', wedDate: '2027-05-19', friDate: '2027-05-21', note: 'Hari Raya Haji Mon 17 May • Vesak Day Thu 20 May' },
      { id: 't2w10', label: 'Week 10', range: '24–28 May', wedDate: '2027-05-26', friDate: '2027-05-28', note: '' },
      { id: 't2hol', label: 'June Holidays', range: '29 May–27 Jun', wedDate: '2027-06-09', friDate: '2027-06-11', isHoliday: true, note: 'School Vacation (Between Semesters 1 & 2 • 30 days)' }
    ]
  },
  term3: {
    id: 'term3',
    label: 'Term 3',
    subtitle: '28 Jun – 3 Sep 2027 • + September Holidays (4–12 Sep)',
    weeks: [
      { id: 't3w1', label: 'Week 1', range: '28 Jun–2 Jul', wedDate: '2027-06-30', friDate: '2027-07-02', note: '' },
      { id: 't3w2', label: 'Week 2', range: '5–9 Jul', wedDate: '2027-07-07', friDate: '2027-07-09', note: 'Youth Day School Holiday Mon 5 Jul' },
      { id: 't3w3', label: 'Week 3', range: '12–16 Jul', wedDate: '2027-07-14', friDate: '2027-07-16', note: '' },
      { id: 't3w4', label: 'Week 4', range: '19–23 Jul', wedDate: '2027-07-21', friDate: '2027-07-23', note: '' },
      { id: 't3w5', label: 'Week 5', range: '26–30 Jul', wedDate: '2027-07-28', friDate: '2027-07-30', note: '' },
      { id: 't3w6', label: 'Week 6', range: '2–6 Aug', wedDate: '2027-08-04', friDate: '2027-08-06', note: '' },
      { id: 't3w7', label: 'Week 7', range: '9–13 Aug', wedDate: '2027-08-11', friDate: '2027-08-13', note: 'National Day PH Mon 9 Aug • Day after Tue 10 Aug' },
      { id: 't3w8', label: 'Week 8', range: '16–20 Aug', wedDate: '2027-08-18', friDate: '2027-08-20', note: '' },
      { id: 't3w9', label: 'Week 9', range: '23–27 Aug', wedDate: '2027-08-25', friDate: '2027-08-27', note: '' },
      { id: 't3w10', label: 'Week 10', range: '30 Aug–3 Sep', wedDate: '2027-09-01', friDate: '2027-09-03', note: "Teachers' Day School Holiday Fri 3 Sep" },
      { id: 't3hol', label: 'September Holidays', range: '4–12 Sep', wedDate: '2027-09-08', friDate: '2027-09-10', isHoliday: true, note: 'School Vacation (Between Terms 3 & 4)' }
    ]
  },
  term4: {
    id: 'term4',
    label: 'Term 4',
    subtitle: '13 Sep – 19 Nov 2027 • + Year-End Holidays (20 Nov–31 Dec)',
    weeks: [
      { id: 't4w1', label: 'Week 1', range: '13–17 Sep', wedDate: '2027-09-15', friDate: '2027-09-17', note: '' },
      { id: 't4w2', label: 'Week 2', range: '20–24 Sep', wedDate: '2027-09-22', friDate: '2027-09-24', note: '' },
      { id: 't4w3', label: 'Week 3', range: '27 Sep–1 Oct', wedDate: '2027-09-29', friDate: '2027-10-01', note: '' },
      { id: 't4w4', label: 'Week 4', range: '4–8 Oct', wedDate: '2027-10-06', friDate: '2027-10-08', note: "Children's Day (Pri only) Fri 8 Oct" },
      { id: 't4w5', label: 'Week 5', range: '11–15 Oct', wedDate: '2027-10-13', friDate: '2027-10-15', note: '' },
      { id: 't4w6', label: 'Week 6', range: '18–22 Oct', wedDate: '2027-10-20', friDate: '2027-10-22', note: '' },
      { id: 't4w7', label: 'Week 7', range: '25–29 Oct', wedDate: '2027-10-27', friDate: '2027-10-29', note: 'Deepavali PH Thu 28 Oct • SEC venue last day Fri 29 Oct' },
      { id: 't4w8', label: 'Week 8', range: '1–5 Nov', wedDate: '2027-11-03', friDate: '2027-11-05', note: '' },
      { id: 't4w9', label: 'Week 9', range: '8–12 Nov', wedDate: '2027-11-10', friDate: '2027-11-12', note: '' },
      { id: 't4w10', label: 'Week 10', range: '15–19 Nov', wedDate: '2027-11-17', friDate: '2027-11-19', note: 'Last day of Term 4 (non-SEC venues)' },
      { id: 't4hol', label: 'Year-End Holidays', range: '20 Nov–31 Dec', wedDate: '2027-11-24', friDate: '2027-11-26', isHoliday: true, note: 'End of School Year Vacation' }
    ]
  }
};

const LEVELS = ['Sec 1', 'Sec 2', 'Sec 3', 'Sec 4'];
const TRAINING_CATS = [
  { key: 'cvb', label: 'Courses / Visits / Badgework', short: 'Courses / Visits / Badgework', color: 'border-indigo-200 bg-indigo-50/40' },
  { key: 'hardSkills', label: 'Hard Skills', short: 'Hard Skills', color: 'border-emerald-200 bg-emerald-50/40' },
  { key: 'ptMisc', label: 'PT / RT / Misc', short: 'PT / RT / Misc', color: 'border-amber-200 bg-amber-50/40' }
];

// Local UI state
let editingWeekId = null;
let saveStatusMsg = '';

function getSdpData() {
  return (state.unitHome && typeof state.unitHome.sdp === 'object' && state.unitHome.sdp) ? state.unitHome.sdp : {};
}

const MANPOWER_ROLES = [
  { key: 'TO', label: 'TO' },
  { key: 'HO', label: 'HO' },
  { key: 'CI', label: 'CI' },
  { key: 'CL', label: 'CL' },
  { key: 'Cadet', label: 'Cadets' }
];

function getWeekEntry(weekId) {
  const all = getSdpData();
  const w = all[weekId] || {};
  return {
    wed: w.wed || { enabled: false, summary: '' },
    fri: w.fri || {},
    forecast: w.forecast || {}
  };
}

function getForecastTotal(forecast = {}) {
  return MANPOWER_ROLES.reduce((sum, r) => sum + (Number(forecast[r.key]) || 0), 0);
}

function getForecastSummary(forecast = {}) {
  const total = getForecastTotal(forecast);
  if (total <= 0) return '';
  return MANPOWER_ROLES
    .filter(r => (Number(forecast[r.key]) || 0) > 0)
    .map(r => `${r.label}: ${Number(forecast[r.key])}`)
    .join(' • ');
}

function hasAnyContent(entry) {
  if (entry.wed?.enabled && String(entry.wed?.summary || '').trim()) return true;
  if (getForecastTotal(entry.forecast) > 0) return true;
  for (const lvl of LEVELS) {
    const d = entry.fri?.[lvl];
    if (!d) continue;
    if (String(d.cvb || '').trim() || String(d.hardSkills || '').trim() || String(d.ptMisc || '').trim()) return true;
  }
  return false;
}

export function renderSdpPage(container) {
  const role = state.activeRoleView;
  const isAllowed = ['TO', 'HO', 'CI'].includes(role);

  if (!isAllowed) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl shadow-sm border border-red-200 p-8 text-center max-w-lg mx-auto mt-6">
        <h2 class="text-lg font-bold text-red-700">Restricted Access (TO / HO / CI Only)</h2>
        <p class="text-xs text-slate-600 mt-2">The Student Development Plan (SDP) 30-week training breakdown is only accessible to Teacher Officers, Honorary Officers, and Cadet Inspectors.</p>
      </div>
    `;
    return;
  }

  const activeTermKey = SDP_TERMS[state.sdpTerm] ? state.sdpTerm : 'term1';
  state.sdpTerm = activeTermKey;
  const term = SDP_TERMS[activeTermKey];
  const sdpAll = getSdpData();

  const plannedCount = term.weeks.filter(w => hasAnyContent(getWeekEntry(w.id))).length;
  const wedCount = term.weeks.filter(w => getWeekEntry(w.id).wed?.enabled).length;

  container.innerHTML = `
    <div class="space-y-6">
      <!-- HEADER BANNER -->
      <section class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-emerald-950 text-white shadow-lg border border-emerald-800/40 p-6">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-gold-400 to-emerald-500"></div>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>St. Patrick's School NPCC</span>
              <span>•</span>
              <span class="text-gold-400">TO / HO / CI Only</span>
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight">📅 Student Development Plan (SDP)</h2>
            <p class="text-xs text-slate-300">MOE 2027 Training Breakdown — 10 weeks per term + following school holiday, with compulsory Friday & optional Wednesday slots.</p>
          </div>
          <div class="flex items-center gap-3 text-xs shrink-0">
            <div class="bg-white/10 border border-white/15 rounded-xl px-3.5 py-2 text-center">
              <div class="text-[10px] uppercase tracking-wider text-gold-400 font-bold">${escapeHtml(term.label)} Planned</div>
              <div class="text-base font-extrabold">${plannedCount}/${term.weeks.length}</div>
            </div>
            <div class="bg-white/10 border border-white/15 rounded-xl px-3.5 py-2 text-center">
              <div class="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">Optional Wed</div>
              <div class="text-base font-extrabold">${wedCount}</div>
            </div>
          </div>
        </div>
      </section>

      ${saveStatusMsg ? `
        <div class="bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold px-4 py-2.5 rounded-xl">
          ✓ ${escapeHtml(saveStatusMsg)}
        </div>
      ` : ''}

      <!-- 4 TERM SUB-TABS -->
      <div class="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl shadow-sm border border-slate-200 p-3">
        <div class="flex flex-wrap gap-1.5">
          ${Object.values(SDP_TERMS).map(t => `
            <button type="button" data-sdp-term="${t.id}" class="sdp-term-btn px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTermKey === t.id
                ? 'bg-navy-900 text-gold-400 shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }">${escapeHtml(t.label)}</button>
          `).join('')}
        </div>
        <span class="text-[11px] font-semibold text-slate-500 px-2">${escapeHtml(term.subtitle)}</span>
      </div>

      <!-- WEEKS LIST -->
      <div class="space-y-4">
        ${term.weeks.map(w => renderWeekCard(w, getWeekEntry(w.id), editingWeekId === w.id)).join('')}
      </div>

      <p class="text-[11px] text-center text-slate-400">
        Calendar dates follow the MOE 2027 Secondary School Calendar (published 14 Jul 2026). Manpower & attendance forecasting for each Friday training can be layered onto each week card next.
      </p>
    </div>
  `;

  bindSdpEvents(container, term, sdpAll);
}

function renderWeekCard(week, entry, isEditing) {
  const isHol = !!week.isHoliday;
  const wed = entry.wed || { enabled: false, summary: '' };
  const fri = entry.fri || {};
  const filled = hasAnyContent(entry);

  return `
    <article id="sdp-card-${escapeHtml(week.id)}" class="rounded-2xl shadow-sm border overflow-hidden ${
      isHol ? 'bg-amber-50/40 border-amber-300' : 'bg-white border-slate-200'
    }">
      <!-- Week Header -->
      <div class="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b ${
        isHol ? 'bg-amber-100/70 border-amber-200' : 'bg-slate-50 border-slate-200'
      }">
        <div class="flex flex-wrap items-center gap-2.5 min-w-0">
          <span class="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg ${
            isHol ? 'bg-amber-600 text-white' : 'bg-navy-900 text-gold-400'
          }">${escapeHtml(week.label)}</span>
          <span class="text-xs font-bold text-navy-900">${escapeHtml(week.range)}</span>
          ${week.note ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-amber-300 text-amber-900">${escapeHtml(week.note)}</span>` : ''}
          ${filled && !isEditing ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Planned</span>` : ''}
        </div>

        <button type="button" data-sdp-edit="${escapeHtml(week.id)}" class="sdp-edit-btn text-xs font-bold px-3 py-1.5 rounded-lg transition ${
          isEditing
            ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            : 'bg-navy-800 hover:bg-navy-700 text-white'
        }">${isEditing ? 'Cancel' : (filled ? 'Edit Week' : '+ Plan Week')}</button>
      </div>

      <div class="p-5 space-y-4">
        ${isEditing ? renderWeekEditor(week, entry) : renderWeekReadView(week, wed, fri, entry.forecast || {})}
      </div>
    </article>
  `;
}

function renderWeekReadView(week, wed, fri, forecast = {}) {
  const fcTotal = getForecastTotal(forecast);
  const fcBreakdown = getForecastSummary(forecast);
  const fcNotes = String(forecast.notes || '').trim();
  return `
    <!-- Optional / Supplementary Wednesday -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border ${
      wed.enabled ? 'border-emerald-200 bg-emerald-50/50' : 'border-dashed border-slate-200 bg-slate-50/50'
    } px-3.5 py-2.5">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
          wed.enabled ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-600'
        }">Wed (${escapeHtml(week.wedDate)})</span>
        <span class="text-xs ${wed.enabled ? 'font-semibold text-emerald-950' : 'text-slate-400 italic'}">
          ${wed.enabled ? escapeHtml(wed.summary || 'Optional / Supplementary Training scheduled') : 'No optional Wednesday training scheduled'}
        </span>
      </div>
      <span class="text-[10px] font-semibold text-slate-400">Optional / Supplementary</span>
    </div>

    <!-- Compulsory Friday (Sec 1–4 × 3 Categories) -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-extrabold uppercase tracking-wider text-navy-900">
          Compulsory Friday Training (${escapeHtml(week.friDate)})
        </span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="text-[10px] uppercase text-slate-500 border-b border-slate-200">
              <th class="py-2 pr-3 w-20">Level</th>
              ${TRAINING_CATS.map(c => `<th class="py-2 px-2">${escapeHtml(c.short)}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${LEVELS.map(lvl => {
              const d = fri[lvl] || {};
              return `
                <tr>
                  <td class="py-2 pr-3 font-extrabold text-navy-900 whitespace-nowrap">${lvl}</td>
                  ${TRAINING_CATS.map(c => {
                    const val = String(d[c.key] || '').trim();
                    return `<td class="py-2 px-2 align-top ${val ? 'text-slate-800' : 'text-slate-300 italic'}">${val ? escapeHtml(val) : '—'}</td>`;
                  }).join('')}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Friday Manpower / Attendance Forecast -->
    <div class="rounded-xl border ${fcTotal > 0 || fcNotes ? 'border-blue-200 bg-blue-50/40' : 'border-dashed border-slate-200 bg-slate-50/50'} px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${fcTotal > 0 ? 'bg-navy-900 text-gold-400' : 'bg-slate-200 text-slate-600'}">
          Manpower Forecast
        </span>
        ${fcTotal > 0 ? `
          <span class="text-xs font-extrabold text-navy-900">Total: ${fcTotal}</span>
          <span class="text-[11px] text-slate-600">${escapeHtml(fcBreakdown)}</span>
        ` : `<span class="text-xs text-slate-400 italic">No attendance forecast entered yet</span>`}
      </div>
      ${fcNotes ? `<span class="text-[11px] text-blue-900 font-medium">${escapeHtml(fcNotes)}</span>` : ''}
    </div>
  `;
}

function renderWeekEditor(week, entry) {
  const wed = entry.wed || { enabled: false, summary: '' };
  const fri = entry.fri || {};
  const fc = entry.forecast || {};

  return `
    <form class="sdp-week-form space-y-4" data-week-id="${escapeHtml(week.id)}">
      <!-- Wednesday Editor -->
      <div class="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="flex items-center gap-2 text-xs font-bold text-emerald-950 cursor-pointer">
            <input type="checkbox" id="sdp-wed-enabled" class="rounded border-emerald-400 text-emerald-700" ${wed.enabled ? 'checked' : ''} />
            <span>Enable Optional / Supplementary Wednesday (${escapeHtml(week.wedDate)})</span>
          </label>
        </div>
        <input
          type="text"
          id="sdp-wed-summary"
          value="${escapeHtml(wed.summary || '')}"
          placeholder="e.g. Drill remedial / Shooting prep / Badgework catch-up"
          class="w-full border border-emerald-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-emerald-600"
        />
      </div>

      <!-- Friday Editor (Sec 1–4 × 3 Categories) -->
      <div class="space-y-2.5">
        <div class="text-xs font-extrabold text-navy-900">Compulsory Friday Training (${escapeHtml(week.friDate)})</div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${LEVELS.map(lvl => {
            const d = fri[lvl] || {};
            const slug = lvl.replace(/\s+/g, '');
            return `
              <div class="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                <div class="text-xs font-extrabold text-navy-900">${lvl}</div>
                ${TRAINING_CATS.map(c => `
                  <div>
                    <label class="block text-[10px] font-bold text-slate-600 mb-0.5">${escapeHtml(c.label)}</label>
                    <input
                      type="text"
                      data-sdp-lvl="${lvl}"
                      data-sdp-cat="${c.key}"
                      id="sdp-${slug}-${c.key}"
                      value="${escapeHtml(d[c.key] || '')}"
                      placeholder="${c.key === 'cvb' ? 'e.g. Road Safety / Visit / Course' : c.key === 'hardSkills' ? 'e.g. Knots / Tent Pitching / Foot Drills' : 'e.g. 2.4km run / Team bonding / Admin'}"
                      class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700"
                    />
                  </div>
                `).join('')}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Friday Manpower / Attendance Forecast Editor -->
      <div class="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-navy-900">Friday Manpower / Attendance Forecast</div>
          <span class="text-[11px] text-slate-500">Expected headcount for ${escapeHtml(week.friDate)}</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          ${MANPOWER_ROLES.map(r => `
            <div>
              <label class="block text-[10px] font-bold text-slate-600 mb-0.5">${escapeHtml(r.label)}</label>
              <input
                type="number"
                min="0"
                step="1"
                id="sdp-fc-${r.key}"
                value="${fc[r.key] !== undefined && fc[r.key] !== '' ? escapeHtml(String(fc[r.key])) : ''}"
                placeholder="0"
                class="w-full border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700"
              />
            </div>
          `).join('')}
        </div>
        <div>
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">Attendance Notes (Optional)</label>
          <input
            type="text"
            id="sdp-fc-notes"
            value="${escapeHtml(fc.notes || '')}"
            placeholder="e.g. Sec 3 away for camp / 2 CIs on exam leave"
            class="w-full border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700"
          />
        </div>
      </div>

      <div class="flex items-center gap-2 pt-1">
        <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold px-5 py-2 rounded-lg transition">
          Save ${escapeHtml(week.label)}
        </button>
        <button type="button" class="sdp-cancel-edit text-xs text-slate-500 hover:underline">Cancel</button>
      </div>
    </form>
  `;
}

function bindSdpEvents(container, term, sdpAll) {
  // Term sub-tab switch
  container.querySelectorAll('.sdp-term-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.sdpTerm = btn.dataset.sdpTerm;
      editingWeekId = null;
      saveStatusMsg = '';
      renderSdpPage(container);
    });
  });

  // Toggle edit week
  container.querySelectorAll('.sdp-edit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const wid = btn.dataset.sdpEdit;
      editingWeekId = (editingWeekId === wid) ? null : wid;
      saveStatusMsg = '';
      renderSdpPage(container);
    });
  });

  container.querySelectorAll('.sdp-cancel-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      editingWeekId = null;
      renderSdpPage(container);
    });
  });

  // Save week form
  container.querySelector('.sdp-week-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const weekId = form.dataset.weekId;
    const wedEnabled = !!document.getElementById('sdp-wed-enabled')?.checked;
    const wedSummary = String(document.getElementById('sdp-wed-summary')?.value || '').trim();

    const fri = {};
    LEVELS.forEach(lvl => {
      fri[lvl] = {};
      TRAINING_CATS.forEach(c => {
        const el = form.querySelector(`input[data-sdp-lvl="${lvl}"][data-sdp-cat="${c.key}"]`);
        fri[lvl][c.key] = el ? el.value.trim() : '';
      });
    });

    const forecast = {
      notes: String(document.getElementById('sdp-fc-notes')?.value || '').trim()
    };
    MANPOWER_ROLES.forEach(r => {
      const raw = document.getElementById(`sdp-fc-${r.key}`)?.value;
      forecast[r.key] = (raw === '' || raw === undefined || raw === null) ? 0 : Math.max(0, parseInt(raw, 10) || 0);
    });

    const nextSdp = {
      ...sdpAll,
      [weekId]: {
        wed: { enabled: wedEnabled, summary: wedSummary },
        fri,
        forecast,
        updatedBy: formatRankName(state.currentUserProfile),
        updatedAtMs: Date.now()
      }
    };

    try {
      await setDoc(doc(db, 'settings', 'unitHome'), {
        sdp: nextSdp,
        updatedAt: serverTimestamp()
      }, { merge: true });
      state.unitHome = { ...(state.unitHome || {}), sdp: nextSdp };
      editingWeekId = null;
      const wObj = term.weeks.find(w => w.id === weekId);
      saveStatusMsg = `Saved ${wObj ? wObj.label : weekId} (${term.label}).`;
      renderSdpPage(container);
    } catch (err) {
      console.error('SDP save failed:', err);
      await showAlert(`Could not save SDP week: ${err.message}`, { title: 'Save Failed' });
    }
  });
}
