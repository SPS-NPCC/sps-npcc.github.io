import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, parseBirthdayToMMDD, formatBirthdayMMDD, profileIdFromEmail, showConfirm, showAlert, showPrompt, getCIRankOrder } from "./core.js";

const MONTHS = [
  { val: '01', label: 'Jan' }, { val: '02', label: 'Feb' }, { val: '03', label: 'Mar' },
  { val: '04', label: 'Apr' }, { val: '05', label: 'May' }, { val: '06', label: 'Jun' },
  { val: '07', label: 'Jul' }, { val: '08', label: 'Aug' }, { val: '09', label: 'Sep' },
  { val: '10', label: 'Oct' }, { val: '11', label: 'Nov' }, { val: '12', label: 'Dec' }
];

const SQUAD_LIST = ['Sec 1', 'Sec 2', 'Sec 3', 'Sec 4', 'Graduated', 'N/A'];
const NPCC_RANKS = [
  'CDT (NPCC)', 'LCP (NPCC)', 'CPL (NPCC)', 'SGT (NPCC)', 'SSG (NPCC)', 'SI (NPCC)',
  'P/CI (NPCC)', 'CI (NPCC)', 'SCI (NPCC)',
  'P/H/Insp (NPCC)', 'H/Insp (NPCC)', 'H/ASP (NPCC)',
  'Insp (NPCC)', 'A/ASP (NPCC)', 'ASP (NPCC)', 'A/DSP (NPCC)', 'DSP (NPCC)'
];

// Module-local UI state for Admin Panel
let rosterSquadFilter = 'All';
let rosterSearch = '';
let selectedEmails = new Set();
let statusToast = '';

function showToast(msg, container) {
  statusToast = msg;
  renderAdminPanel(container);
  setTimeout(() => {
    if (statusToast === msg) {
      statusToast = '';
      const el = document.getElementById('admin-toast');
      if (el) el.classList.add('hidden');
    }
  }, 4000);
}

// Helper to safely commit Firestore operations even if a migration exceeds 500 writes
async function commitBatchedOps(ops) {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    ops.slice(i, i + CHUNK_SIZE).forEach(op => op(batch));
    await batch.commit();
  }
}

export function renderAdminPanel(container) {
  // Strict Website Admin Guard (also enforced server-side by Firestore Security Rules)
  if (!state.currentUserProfile?.isAdmin) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl shadow-sm border border-red-200 p-8 text-center max-w-lg mx-auto mt-6">
        <h2 class="text-lg font-bold text-red-700">Website Admin Access Only</h2>
        <p class="text-xs text-slate-600 mt-2">Roster management, promotions, rank updates, and annual squad rollovers are restricted to Website Admins.</p>
      </div>
    `;
    return;
  }

  const roleOrder = { TO: 1, HO: 2, CI: 3, CL: 4, Cadet: 5 };
  const levelOrder = { 'Sec 1': 1, 'Sec 2': 2, 'Sec 3': 3, 'Sec 4': 4, 'Graduated': 5, 'N/A': 6 };

  // Drop stale selections if users were removed
  const validEmailSet = new Set(state.allUsers.map(u => u.email));
  selectedEmails.forEach(em => { if (!validEmailSet.has(em)) selectedEmails.delete(em); });

  const sortedAll = [...state.allUsers].sort((a, b) =>
    (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9) ||
    (a.role === 'CI' && b.role === 'CI' ? getCIRankOrder(a.rank) - getCIRankOrder(b.rank) : 0) ||
    (levelOrder[a.level || 'N/A'] || 9) - (levelOrder[b.level || 'N/A'] || 9) ||
    (a.name || '').localeCompare(b.name || '')
  );

  const filtered = sortedAll.filter(u => {
    const matchSquad = rosterSquadFilter === 'All' || (u.level || 'N/A') === rosterSquadFilter;
    const q = rosterSearch.trim().toLowerCase();
    const matchSearch = !q ||
      (u.name || '').toLowerCase().includes(q) ||
      (u.alias || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.rank || '').toLowerCase().includes(q) ||
      (u.role || '').toLowerCase().includes(q);
    return matchSquad && matchSearch;
  });

  // Live counts for Annual Squad Rollover preview
  const sec1Count = state.allUsers.filter(u => u.level === 'Sec 1').length;
  const sec2Count = state.allUsers.filter(u => u.level === 'Sec 2').length;
  const sec3Count = state.allUsers.filter(u => u.level === 'Sec 3').length;
  const sec4Count = state.allUsers.filter(u => u.level === 'Sec 4').length;
  const gradCount = state.allUsers.filter(u => u.level === 'Graduated').length;

  const allVisibleSelected = filtered.length > 0 && filtered.every(u => selectedEmails.has(u.email));

  const dayOptions = Array.from({ length: 31 }, (_, i) => {
    const v = String(i + 1).padStart(2, '0');
    return `<option value="${v}">${i + 1}</option>`;
  }).join('');

  container.innerHTML = `
    <datalist id="npcc-rank-list">
      ${NPCC_RANKS.map(r => `<option value="${r}"></option>`).join('')}
    </datalist>

    <div class="space-y-4">
      <!-- Status Toast -->
      <div id="admin-toast" class="${statusToast ? '' : 'hidden'} bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold px-4 py-3 rounded-xl flex items-center justify-between">
        <span>✓ ${escapeHtml(statusToast)}</span>
        <button id="toast-close" class="text-emerald-700 hover:underline ml-3">Dismiss</button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- LEFT SIDEBAR: ADD/EDIT, BULK IMPORT, ANNUAL ROLLOVER -->
        <div class="space-y-4">
          <!-- Single Add / Edit Member -->
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div class="flex items-center justify-between mb-1">
              <h2 class="text-lg font-bold text-navy-900" id="admin-form-title">Add / Edit Member</h2>
              <button type="button" id="admin-form-reset" class="hidden text-xs text-slate-500 hover:underline">Clear</button>
            </div>
            <p class="text-xs text-slate-500 mb-4">Quick-edit Rank & Squad directly in the table, or click "Edit" for full details.</p>
            <form id="add-user-form" class="space-y-3">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label class="block text-xs font-semibold text-slate-700">Google Email</label>
                  <button type="button" id="change-email-btn" class="hidden text-[11px] font-semibold text-navy-700 hover:underline">Change Email</button>
                </div>
                <input type="email" id="f-email" required placeholder="cadet@gmail.com" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700 read-only:bg-slate-100 read-only:text-slate-600" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Full Name (Official Record)</label>
                <input type="text" id="f-name" required placeholder="e.g. Tan Kai En Terence" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Alias / Display Name (Optional)</label>
                <input type="text" id="f-alias" placeholder="e.g. Terence Tan (used for posts & birthdays)" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Rank</label>
                  <input type="text" id="f-rank" list="npcc-rank-list" required placeholder="CPL (NPCC)" class="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:border-navy-700" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <select id="f-role" class="w-full border border-slate-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:border-navy-700">
                    <option value="Cadet">Cadet</option>
                    <option value="CL">CL</option>
                    <option value="CI">CI</option>
                    <option value="HO">HO</option>
                    <option value="TO">TO</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Squad</label>
                  <select id="f-level" class="w-full border border-slate-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:border-navy-700">
                    ${SQUAD_LIST.map(s => `<option value="${s}">${s}</option>`).join('')}
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Birthday — Day & Month Only (Optional)</label>
                <div class="grid grid-cols-2 gap-2">
                  <select id="f-bday-day" class="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:border-navy-700">
                    <option value="">Day</option>
                    ${dayOptions}
                  </select>
                  <select id="f-bday-month" class="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:border-navy-700">
                    <option value="">Month</option>
                    ${MONTHS.map(m => `<option value="${m.val}">${m.label}</option>`).join('')}
                  </select>
                </div>
              </div>

              <label class="flex items-center gap-2 pt-1 cursor-pointer">
                <input type="checkbox" id="f-admin" class="rounded border-slate-300 text-navy-800" />
                <span class="text-xs font-medium text-slate-700">Grant Website Admin Controls</span>
              </label>
              <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
                Save Member
              </button>
            </form>
          </div>

          <!-- Bulk Import Panel -->
          <details class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <summary class="px-5 py-3.5 cursor-pointer font-bold text-sm text-navy-900 flex items-center justify-between hover:bg-slate-50">
              <span>📋 Bulk Import Roster (Paste CSV)</span>
            </summary>
            <form id="bulk-import-form" class="px-5 pb-5 pt-2 border-t border-slate-100 space-y-3">
              <p class="text-[11px] text-slate-500">
                One member per line:<br/>
                <code>email, name, rank, role, squad, birthday, alias</code><br/>
                Birthday & alias are optional (e.g. <code>26 Jun</code>; any year is auto-stripped). Existing admin rights are preserved.
              </p>
              <textarea id="bulk-csv" rows="5" required placeholder="alex@students.edu.sg, Lim Jun Wei Alex, LCP (NPCC), Cadet, Sec 1, 26 Jun, Alex Lim&#10;ben@students.edu.sg, Ben Koh, SGT (NPCC), CL, Sec 3, 14/02" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-navy-700"></textarea>
              <button type="submit" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 rounded-lg transition">
                Import All Lines
              </button>
            </form>
          </details>

          <!-- Annual Squad Rollover (Admin Only) -->
          <details class="bg-white rounded-2xl shadow-sm border border-amber-200 overflow-hidden">
            <summary class="px-5 py-3.5 cursor-pointer font-bold text-sm text-navy-900 flex items-center justify-between hover:bg-amber-50/50">
              <span>🎓 Annual Squad Rollover</span>
              <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">Admin Only</span>
            </summary>
            <div class="px-5 pb-5 pt-3 border-t border-amber-100 space-y-3">
              <p class="text-xs text-slate-600">Promote every squad up by one academic year in a single step:</p>
              <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
                <div class="flex justify-between"><span>Sec 1 → <strong>Sec 2</strong></span><span class="font-bold text-navy-900">${sec1Count}</span></div>
                <div class="flex justify-between"><span>Sec 2 → <strong>Sec 3</strong></span><span class="font-bold text-navy-900">${sec2Count}</span></div>
                <div class="flex justify-between"><span>Sec 3 → <strong>Sec 4</strong></span><span class="font-bold text-navy-900">${sec3Count}</span></div>
                <div class="flex justify-between border-t border-slate-200 pt-1.5 text-amber-800"><span>Sec 4 (Graduating)</span><span class="font-bold">${sec4Count}</span></div>
              </div>

              <label class="flex items-start gap-2 cursor-pointer text-xs text-slate-700">
                <input type="checkbox" id="rollover-upgrade-cl" checked class="mt-0.5 rounded border-slate-300 text-navy-800" />
                <span>Auto-upgrade <strong>Sec 2 → Sec 3</strong> role from <code>Cadet</code> to <code>CL</code></span>
              </label>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Action for Graduating Sec 4s</label>
                <select id="rollover-sec4-action" class="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-navy-700">
                  <option value="flag">Flag as "Graduated" (keep in roster for review)</option>
                  <option value="remove">Remove Sec 4s from portal immediately</option>
                </select>
              </div>

              <button type="button" id="run-rollover-btn" class="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2.5 rounded-lg transition">
                Run Annual Squad Rollover
              </button>
            </div>
          </details>
        </div>

        <!-- RIGHT PANEL: UNIT ROSTER WITH INLINE EDIT & BULK PROMOTION -->
        <div class="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-lg font-bold text-navy-900">Unit Roster (${filtered.length}${filtered.length !== sortedAll.length ? ` of ${sortedAll.length}` : ''})</h2>
              <p class="text-xs text-slate-500">Edit Rank or Squad inline (auto-saves), or tick multiple members to bulk promote.</p>
            </div>
            <input
              type="text"
              id="roster-search"
              value="${escapeHtml(rosterSearch)}"
              placeholder="Search name, rank, email..."
              class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-full sm:w-52 focus:outline-none focus:border-navy-700"
            />
          </div>

          <!-- Squad Filter Pills -->
          <div class="flex flex-wrap gap-1.5">
            ${['All', 'Sec 1', 'Sec 2', 'Sec 3', 'Sec 4', ...(gradCount > 0 || rosterSquadFilter === 'Graduated' ? ['Graduated'] : []), 'N/A'].map(sq => `
              <button data-sq-filter="${sq}" class="sq-filter-btn px-3 py-1 rounded-full text-xs font-semibold transition ${
                rosterSquadFilter === sq
                  ? 'bg-navy-900 text-gold-400'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }">${sq === 'N/A' ? 'Officers / CIs' : sq}</button>
            `).join('')}
          </div>

          <!-- Bulk Promotion / Update Bar (appears when 1+ members ticked) -->
          ${selectedEmails.size > 0 ? `
            <div class="bg-navy-900 text-white rounded-xl p-4 space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-bold text-gold-400">${selectedEmails.size} member${selectedEmails.size > 1 ? 's' : ''} selected</span>
                <button type="button" id="clear-selection-btn" class="text-[11px] text-slate-300 hover:text-white underline">Clear Selection</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" id="bulk-rank" list="npcc-rank-list" placeholder="New Rank (leave blank to keep)" class="bg-white text-slate-900 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none" />
                <select id="bulk-squad" class="bg-white text-slate-900 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none">
                  <option value="">Squad: Keep Current</option>
                  ${SQUAD_LIST.map(s => `<option value="${s}">Squad → ${s}</option>`).join('')}
                </select>
                <select id="bulk-role" class="bg-white text-slate-900 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none">
                  <option value="">Role: Keep Current</option>
                  <option value="Cadet">Role → Cadet</option>
                  <option value="CL">Role → CL</option>
                  <option value="CI">Role → CI</option>
                  <option value="HO">Role → HO</option>
                  <option value="TO">Role → TO</option>
                </select>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button type="button" id="apply-bulk-update-btn" class="bg-gold-400 hover:bg-gold-500 text-navy-900 font-bold text-xs px-4 py-2 rounded-lg transition">
                  Apply Update to ${selectedEmails.size} Selected
                </button>
                <button type="button" id="bulk-remove-btn" class="text-xs text-red-300 hover:text-red-200 underline">
                  Remove Selected
                </button>
              </div>
            </div>
          ` : ''}

          <!-- Roster Table (Desktop: 1 row with wider action column; Mobile: 2-row stacked cards) -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th class="py-2 pr-2 w-8">
                    <input type="checkbox" id="select-all-visible" class="rounded border-slate-300 text-navy-800 cursor-pointer" ${allVisibleSelected ? 'checked' : ''} title="Select all visible" />
                  </th>
                  <th class="py-2 pr-3">Member</th>
                  <th class="py-2 px-2">Rank</th>
                  <th class="py-2 px-2">Squad</th>
                  <th class="py-2 px-2">Role</th>
                  <th class="py-2 px-2">B'day</th>
                  <th class="py-2 pl-2 text-right min-w-[110px]">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${filtered.length === 0 ? `
                  <tr><td colspan="7" class="py-8 text-center text-xs text-slate-400">No members match this filter.</td></tr>
                ` : filtered.map(u => {
                  const bdayLabel = formatBirthdayMMDD(u.birthday);
                  const isChecked = selectedEmails.has(u.email);
                  const isSelf = u.email === state.currentUserProfile.email;
                  return `
                    <tr class="hover:bg-slate-50 ${isChecked ? 'bg-indigo-50/40' : ''}">
                      <td class="py-2.5 pr-2">
                        <input type="checkbox" data-sel-email="${escapeHtml(u.email)}" class="row-select-chk rounded border-slate-300 text-navy-800 cursor-pointer" ${isChecked ? 'checked' : ''} />
                      </td>
                      <td class="py-2.5 pr-3">
                        <div class="font-semibold text-navy-900 text-xs sm:text-sm flex items-center gap-1.5 flex-wrap">
                          <span>${escapeHtml(u.name)}</span>
                          ${u.alias ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">${escapeHtml(u.alias)}</span>` : ''}
                          ${u.isAdmin ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Admin</span>' : ''}
                        </div>
                        <div class="text-[11px] text-slate-500">${escapeHtml(u.email)}</div>
                      </td>
                      <td class="py-2.5 px-2">
                        <input
                          type="text"
                          list="npcc-rank-list"
                          value="${escapeHtml(u.rank || '')}"
                          data-inline-rank="${escapeHtml(u.email)}"
                          class="inline-rank-input w-36 border border-slate-200 hover:border-slate-300 focus:border-navy-700 rounded-md px-2 py-1 text-xs font-semibold text-navy-900 bg-white focus:outline-none"
                          title="Edit rank and press Enter or click outside to save"
                        />
                      </td>
                      <td class="py-2.5 px-2">
                        <select
                          data-inline-squad="${escapeHtml(u.email)}"
                          class="inline-squad-select border border-slate-200 hover:border-slate-300 focus:border-navy-700 rounded-md px-1.5 py-1 text-xs font-medium text-slate-700 bg-white focus:outline-none cursor-pointer"
                        >
                          ${SQUAD_LIST.map(sq => `<option value="${sq}" ${(u.level || 'N/A') === sq ? 'selected' : ''}>${sq}</option>`).join('')}
                        </select>
                      </td>
                      <td class="py-2.5 px-2 whitespace-nowrap">
                        <span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-navy-800">${escapeHtml(u.role)}</span>
                      </td>
                      <td class="py-2.5 px-2 whitespace-nowrap text-xs text-slate-600">
                        ${bdayLabel ? escapeHtml(bdayLabel) : '<span class="text-slate-300">—</span>'}
                      </td>
                      <td class="py-2.5 pl-2 text-right whitespace-nowrap space-x-2">
                        <button data-edit-email="${escapeHtml(u.email)}" class="edit-user-btn text-xs text-navy-700 hover:underline font-medium">Edit</button>
                        ${isSelf
                          ? '<span class="text-xs text-slate-400 italic">You</span>'
                          : `<button data-remove="${escapeHtml(u.email)}" class="remove-btn text-xs text-red-600 hover:underline font-medium">Remove</button>`
                        }
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <!-- Mobile Roster List (2 rows per member, no horizontal scroll) -->
          <div class="md:hidden divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
            ${filtered.length === 0 ? `
              <div class="py-8 text-center text-xs text-slate-400">No members match this filter.</div>
            ` : filtered.map(u => {
              const bdayLabel = formatBirthdayMMDD(u.birthday);
              const isChecked = selectedEmails.has(u.email);
              const isSelf = u.email === state.currentUserProfile.email;
              return `
                <div class="p-3 space-y-2 ${isChecked ? 'bg-indigo-50/40' : 'bg-white'}">
                  <!-- Row 1: Checkbox + Name/Alias/Email + Edit/Remove -->
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0">
                      <input type="checkbox" data-sel-email="${escapeHtml(u.email)}" class="row-select-chk mt-0.5 rounded border-slate-300 text-navy-800 cursor-pointer shrink-0" ${isChecked ? 'checked' : ''} />
                      <div class="min-w-0">
                        <div class="font-semibold text-navy-900 text-xs flex items-center gap-1.5 flex-wrap">
                          <span class="truncate">${escapeHtml(u.name)}</span>
                          ${u.alias ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">${escapeHtml(u.alias)}</span>` : ''}
                          ${u.isAdmin ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Admin</span>' : ''}
                        </div>
                        <div class="text-[11px] text-slate-500 truncate">${escapeHtml(u.email)}</div>
                      </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button data-edit-email="${escapeHtml(u.email)}" class="edit-user-btn text-xs text-navy-700 hover:underline font-semibold">Edit</button>
                      ${isSelf
                        ? '<span class="text-[11px] text-slate-400 italic">You</span>'
                        : `<button data-remove="${escapeHtml(u.email)}" class="remove-btn text-xs text-red-600 hover:underline font-semibold">Remove</button>`
                      }
                    </div>
                  </div>
                  <!-- Row 2: Rank + Squad + Role + Birthday -->
                  <div class="flex flex-wrap items-center gap-1.5 pl-6">
                    <input
                      type="text"
                      list="npcc-rank-list"
                      value="${escapeHtml(u.rank || '')}"
                      data-inline-rank="${escapeHtml(u.email)}"
                      class="inline-rank-input w-28 border border-slate-200 focus:border-navy-700 rounded-md px-2 py-1 text-[11px] font-semibold text-navy-900 bg-white focus:outline-none"
                    />
                    <select
                      data-inline-squad="${escapeHtml(u.email)}"
                      class="inline-squad-select border border-slate-200 focus:border-navy-700 rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-700 bg-white focus:outline-none"
                    >
                      ${SQUAD_LIST.map(sq => `<option value="${sq}" ${(u.level || 'N/A') === sq ? 'selected' : ''}>${sq}</option>`).join('')}
                    </select>
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-navy-800">${escapeHtml(u.role)}</span>
                    ${bdayLabel ? `<span class="text-[10px] text-slate-500">🎂 ${escapeHtml(bdayLabel)}</span>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  // Toast close
  const toastClose = document.getElementById('toast-close');
  if (toastClose) {
    toastClose.addEventListener('click', () => {
      statusToast = '';
      document.getElementById('admin-toast')?.classList.add('hidden');
    });
  }

  // Roster Search
  const searchEl = document.getElementById('roster-search');
  searchEl.addEventListener('input', (e) => {
    rosterSearch = e.target.value;
    const pos = e.target.selectionStart;
    renderAdminPanel(container);
    const nextInput = document.getElementById('roster-search');
    nextInput?.focus();
    nextInput?.setSelectionRange(pos, pos);
  });

  // Squad Filter Pills
  container.querySelectorAll('.sq-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      rosterSquadFilter = btn.dataset.sqFilter;
      renderAdminPanel(container);
    });
  });

  // Select All Visible
  document.getElementById('select-all-visible').addEventListener('change', (e) => {
    if (e.target.checked) {
      filtered.forEach(u => selectedEmails.add(u.email));
    } else {
      filtered.forEach(u => selectedEmails.delete(u.email));
    }
    renderAdminPanel(container);
  });

  // Row Checkboxes
  container.querySelectorAll('.row-select-chk').forEach(chk => {
    chk.addEventListener('change', (e) => {
      if (e.target.checked) selectedEmails.add(chk.dataset.selEmail);
      else selectedEmails.delete(chk.dataset.selEmail);
      renderAdminPanel(container);
    });
  });

  // Clear Selection
  document.getElementById('clear-selection-btn')?.addEventListener('click', () => {
    selectedEmails.clear();
    renderAdminPanel(container);
  });

  // Inline Rank Auto-Save
  container.querySelectorAll('.inline-rank-input').forEach(input => {
    input.addEventListener('change', async () => {
      const email = input.dataset.inlineRank;
      const newRank = input.value.trim();
      if (!newRank) return;
      await updateDoc(doc(db, 'users', email), {
        rank: newRank,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'cadetProfiles', profileIdFromEmail(email)), {
        rank: newRank,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showToast(`Updated rank for ${email} to ${newRank}.`, container);
    });
  });

  // Inline Squad Auto-Save
  container.querySelectorAll('.inline-squad-select').forEach(sel => {
    sel.addEventListener('change', async () => {
      const email = sel.dataset.inlineSquad;
      const newSquad = sel.value;
      await updateDoc(doc(db, 'users', email), {
        level: newSquad,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'cadetProfiles', profileIdFromEmail(email)), {
        level: newSquad,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showToast(`Moved ${email} to ${newSquad}.`, container);
    });
  });

  // Bulk Update Selected (Batch Write)
  document.getElementById('apply-bulk-update-btn')?.addEventListener('click', async () => {
    const newRank = document.getElementById('bulk-rank').value.trim();
    const newSquad = document.getElementById('bulk-squad').value;
    const newRole = document.getElementById('bulk-role').value;

    if (!newRank && !newSquad && !newRole) {
      await showAlert('Choose at least one field to update (Rank, Squad, or Role).', { title: 'Nothing to Update' });
      return;
    }

    const targets = Array.from(selectedEmails);
    const changes = [
      newRank ? `Rank → ${newRank}` : null,
      newSquad ? `Squad → ${newSquad}` : null,
      newRole ? `Role → ${newRole}` : null
    ].filter(Boolean).join(', ');

    if (!(await showConfirm(`Apply (${changes}) to ${targets.length} selected member(s)?`, { title: 'Confirm Bulk Update', confirmText: 'Apply Update' }))) return;

    const batch = writeBatch(db);
    targets.forEach(email => {
      const payload = { updatedAt: serverTimestamp() };
      if (newRank) payload.rank = newRank;
      if (newSquad) payload.level = newSquad;
      if (newRole) payload.role = newRole;
      batch.update(doc(db, 'users', email), payload);
      batch.set(doc(db, 'cadetProfiles', profileIdFromEmail(email)), payload, { merge: true });
    });
    await batch.commit();
    selectedEmails.clear();
    showToast(`Updated ${targets.length} member(s): ${changes}.`, container);
  });

  // Bulk Remove Selected (never deletes self)
  document.getElementById('bulk-remove-btn')?.addEventListener('click', async () => {
    const targets = Array.from(selectedEmails).filter(em => em !== state.currentUserProfile.email);
    if (targets.length === 0) {
      await showAlert('You cannot remove your own account.', { title: 'Action Blocked' });
      return;
    }
    if (!(await showConfirm(`Permanently remove ${targets.length} member(s) from the portal?`, { title: 'Remove Members', confirmText: 'Remove', danger: true }))) return;

    const batch = writeBatch(db);
    targets.forEach(email => {
      batch.delete(doc(db, 'users', email));
      batch.delete(doc(db, 'cadetProfiles', profileIdFromEmail(email)));
    });
    await batch.commit();
    selectedEmails.clear();
    showToast(`Removed ${targets.length} member(s) from the roster.`, container);
  });

  // Annual Squad Rollover (Admin Only, explicit confirmation)
  document.getElementById('run-rollover-btn')?.addEventListener('click', async () => {
    const upgradeCL = document.getElementById('rollover-upgrade-cl').checked;
    const sec4Action = document.getElementById('rollover-sec4-action').value;

    const totalAffected = sec1Count + sec2Count + sec3Count + sec4Count;
    if (totalAffected === 0) {
      await showAlert('No members in Sec 1–4 to roll over.', { title: 'Rollover Unavailable' });
      return;
    }

    const sec4Summary = sec4Action === 'remove'
      ? `• Sec 4 (${sec4Count}): REMOVED from portal`
      : `• Sec 4 (${sec4Count}): Flagged as "Graduated"`;

    const typed = await showPrompt(
      `• Sec 1 → Sec 2: ${sec1Count}\n` +
      `• Sec 2 → Sec 3${upgradeCL ? ' (Cadet → CL)' : ''}: ${sec2Count}\n` +
      `• Sec 3 → Sec 4: ${sec3Count}\n` +
      `${sec4Summary}\n\n` +
      `Type ROLLOVER below to confirm:`,
      { title: 'Annual Squad Rollover', placeholder: 'Type ROLLOVER', confirmText: 'Run Rollover', danger: true }
    );
    if (typed !== 'ROLLOVER') return;

    const batch = writeBatch(db);
    state.allUsers.forEach(u => {
      const pid = profileIdFromEmail(u.email);
      if (u.level === 'Sec 4') {
        if (sec4Action === 'remove' && u.email !== state.currentUserProfile.email) {
          batch.delete(doc(db, 'users', u.email));
          batch.delete(doc(db, 'cadetProfiles', pid));
        } else {
          const p = { level: 'Graduated', updatedAt: serverTimestamp() };
          batch.update(doc(db, 'users', u.email), p);
          batch.set(doc(db, 'cadetProfiles', pid), p, { merge: true });
        }
      } else if (u.level === 'Sec 3') {
        const p = { level: 'Sec 4', updatedAt: serverTimestamp() };
        batch.update(doc(db, 'users', u.email), p);
        batch.set(doc(db, 'cadetProfiles', pid), p, { merge: true });
      } else if (u.level === 'Sec 2') {
        const p = { level: 'Sec 3', updatedAt: serverTimestamp() };
        if (upgradeCL && u.role === 'Cadet') p.role = 'CL';
        batch.update(doc(db, 'users', u.email), p);
        batch.set(doc(db, 'cadetProfiles', pid), p, { merge: true });
      } else if (u.level === 'Sec 1') {
        const p = { level: 'Sec 2', updatedAt: serverTimestamp() };
        batch.update(doc(db, 'users', u.email), p);
        batch.set(doc(db, 'cadetProfiles', pid), p, { merge: true });
      }
    });

    await batch.commit();
    selectedEmails.clear();
    showToast(`Annual squad rollover completed for ${totalAffected} member(s).`, container);
  });

  // Single Add / Edit Member Form
  const form = document.getElementById('add-user-form');
  const resetBtn = document.getElementById('admin-form-reset');
  const changeEmailBtn = document.getElementById('change-email-btn');

  function clearForm() {
    form.reset();
    document.getElementById('f-email').readOnly = false;
    document.getElementById('admin-form-title').textContent = 'Add / Edit Member';
    resetBtn.classList.add('hidden');
    changeEmailBtn.classList.add('hidden');
    delete changeEmailBtn.dataset.oldEmail;
  }

  resetBtn.addEventListener('click', clearForm);

  // Change Email (migrates user doc, Trophy Case profile, attendance, tasks, and HQ assignments)
  changeEmailBtn.addEventListener('click', async () => {
    const oldEmail = (changeEmailBtn.dataset.oldEmail || '').trim().toLowerCase();
    if (!oldEmail) return;

    const rawNew = await showPrompt(
      `Enter the new Google login email for ${oldEmail}:`,
      {
        title: 'Change Member Email',
        defaultValue: oldEmail,
        inputType: 'email',
        placeholder: 'new.email@gmail.com',
        confirmText: 'Continue'
      }
    );
    if (rawNew === null) return;

    const newEmail = rawNew.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      await showAlert('Please enter a valid email address.', { title: 'Invalid Email' });
      return;
    }
    if (newEmail === oldEmail) {
      await showAlert('The new email is the same as the current email.', { title: 'No Change' });
      return;
    }
    if (state.allUsers.some(u => u.email === newEmail)) {
      await showAlert(`${newEmail} already exists in the unit roster. Remove or merge the duplicate first.`, { title: 'Email Already Exists' });
      return;
    }

    const oldPid = profileIdFromEmail(oldEmail);
    const newPid = profileIdFromEmail(newEmail);
    const matchingAttendance = state.allAttendance.filter(
      s => s.records && Object.prototype.hasOwnProperty.call(s.records, oldEmail)
    );
    const matchingTasks = state.allTasks.filter(
      t => t.assignedTo === oldEmail || t.createdByEmail === oldEmail
    );
    const matchingHq = state.allHqActivities.filter(
      a => Array.isArray(a.assignedMembers) && a.assignedMembers.some(m => m.email === oldEmail)
    );
    const isSelf = oldEmail === state.currentUserProfile.email;

    const summaryLines = [
      `Move account from:`,
      `${oldEmail}  →  ${newEmail}`,
      ``,
      `This will migrate:`,
      `• User account, rank, role, squad & permissions`,
      `• Digital Trophy Case (badges & trophies)`,
      `• ${matchingAttendance.length} attendance roll call record(s)`,
      `• ${matchingTasks.length} individual task reference(s)`,
      `• ${matchingHq.length} HQ activity assignment(s)`
    ];
    if (isSelf) {
      summaryLines.push(
        ``,
        `Warning: This is your own admin account. Right after saving, sign out and sign back in using ${newEmail}.`
      );
    }

    const ok = await showConfirm(summaryLines.join('\n'), {
      title: 'Confirm Email Change',
      confirmText: 'Migrate & Save',
      danger: isSelf
    });
    if (!ok) return;

    try {
      const [oldUserSnap, oldProfSnap] = await Promise.all([
        getDoc(doc(db, 'users', oldEmail)),
        getDoc(doc(db, 'cadetProfiles', oldPid))
      ]);

      if (!oldUserSnap.exists()) {
        await showAlert('Could not find the existing user record in Firebase.', { title: 'Migration Failed' });
        return;
      }

      const ops = [];

      // 1. User document
      const userData = { ...oldUserSnap.data(), updatedAt: serverTimestamp() };
      ops.push(b => b.set(doc(db, 'users', newEmail), userData));
      ops.push(b => b.delete(doc(db, 'users', oldEmail)));

      // 2. Digital Trophy Case profile
      if (oldProfSnap.exists()) {
        const profData = { ...oldProfSnap.data(), updatedAt: serverTimestamp() };
        ops.push(b => b.set(doc(db, 'cadetProfiles', newPid), profData));
        ops.push(b => b.delete(doc(db, 'cadetProfiles', oldPid)));
      }

      // 3. Attendance records
      matchingAttendance.forEach(sess => {
        const nextRecords = { ...(sess.records || {}) };
        nextRecords[newEmail] = nextRecords[oldEmail];
        delete nextRecords[oldEmail];
        ops.push(b => b.update(doc(db, 'attendance', sess.id), {
          records: nextRecords,
          updatedAt: serverTimestamp()
        }));
      });

      // 4. Individual tasks
      matchingTasks.forEach(t => {
        const patch = { updatedAt: serverTimestamp() };
        if (t.assignedTo === oldEmail) patch.assignedTo = newEmail;
        if (t.createdByEmail === oldEmail) patch.createdByEmail = newEmail;
        ops.push(b => b.update(doc(db, 'tasks', t.id), patch));
      });

      // 5. HQ activities individual assignments
      matchingHq.forEach(a => {
        const nextMembers = (a.assignedMembers || []).map(m =>
          m.email === oldEmail ? { ...m, email: newEmail } : m
        );
        ops.push(b => b.update(doc(db, 'hqActivities', a.id), {
          assignedMembers: nextMembers,
          updatedAt: serverTimestamp()
        }));
      });

      await commitBatchedOps(ops);

      if (selectedEmails.has(oldEmail)) {
        selectedEmails.delete(oldEmail);
        selectedEmails.add(newEmail);
      }

      clearForm();

      if (isSelf) {
        await showAlert(
          `Your email has been changed to ${newEmail}. Please click Sign Out and sign back in with ${newEmail} to continue.`,
          { title: 'Email Updated — Sign In Again' }
        );
      } else {
        showToast(`Migrated ${oldEmail} → ${newEmail} successfully.`, container);
      }
    } catch (err) {
      console.error('Email migration failed:', err);
      await showAlert(`Could not change email: ${err.message}`, { title: 'Migration Failed' });
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('f-email').value.trim().toLowerCase();
    const bDay = document.getElementById('f-bday-day').value;
    const bMonth = document.getElementById('f-bday-month').value;
    const birthday = (bDay && bMonth) ? `${bMonth}-${bDay}` : '';

    const nameVal = document.getElementById('f-name').value.trim();
    const aliasVal = document.getElementById('f-alias').value.trim();
    const rankVal = document.getElementById('f-rank').value.trim();
    const roleVal = document.getElementById('f-role').value;
    const levelVal = document.getElementById('f-level').value;
    await setDoc(doc(db, 'users', email), {
      name: nameVal,
      alias: aliasVal,
      rank: rankVal,
      role: roleVal,
      level: levelVal,
      birthday,
      isAdmin: document.getElementById('f-admin').checked,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await setDoc(doc(db, 'cadetProfiles', profileIdFromEmail(email)), {
      name: nameVal,
      alias: aliasVal,
      rank: rankVal,
      role: roleVal,
      level: levelVal,
      birthday,
      updatedAt: serverTimestamp()
    }, { merge: true });
    clearForm();
    showToast(`Saved ${email}.`, container);
  });

  // One-click Edit button
  container.querySelectorAll('.edit-user-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = state.allUsers.find(x => x.email === btn.dataset.editEmail);
      if (!u) return;
      document.getElementById('f-email').value = u.email;
      document.getElementById('f-email').readOnly = true;
      document.getElementById('f-name').value = u.name || '';
      document.getElementById('f-alias').value = u.alias || '';
      document.getElementById('f-rank').value = u.rank || '';
      document.getElementById('f-role').value = u.role || 'Cadet';
      document.getElementById('f-level').value = u.level || 'N/A';

      const bMatch = String(u.birthday || '').match(/^(\d{2})-(\d{2})$/);
      document.getElementById('f-bday-month').value = bMatch ? bMatch[1] : '';
      document.getElementById('f-bday-day').value = bMatch ? bMatch[2] : '';

      document.getElementById('f-admin').checked = !!u.isAdmin;
      document.getElementById('admin-form-title').textContent = `Editing: ${u.name}`;
      resetBtn.classList.remove('hidden');
      changeEmailBtn.dataset.oldEmail = u.email;
      changeEmailBtn.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Single Remove button
  container.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const target = btn.dataset.remove;
      if (await showConfirm(`Remove ${target} from the portal?`, { title: 'Remove Member', confirmText: 'Remove', danger: true })) {
        selectedEmails.delete(target);
        await deleteDoc(doc(db, 'users', target));
        await deleteDoc(doc(db, 'cadetProfiles', profileIdFromEmail(target)));
        showToast(`Removed ${target}.`, container);
      }
    });
  });

  // Bulk CSV Import (preserves existing admin rights; auto-strips birthday years)
  document.getElementById('bulk-import-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const lines = document.getElementById('bulk-csv').value.split('\n').map(l => l.trim()).filter(Boolean);
    const validRoles = ['TO', 'HO', 'CI', 'CL', 'Cadet'];
    let count = 0;

    for (const line of lines) {
      const parts = line.split(',').map(p => p.trim());
      if (parts.length < 2 || !parts[0].includes('@')) continue;
      const email = parts[0].toLowerCase();
      const name = parts[1];
      const rank = parts[2] || 'CDT (NPCC)';
      const role = validRoles.includes(parts[3]) ? parts[3] : 'Cadet';
      const level = parts[4] || (role === 'Cadet' ? 'Sec 1' : role === 'CL' ? 'Sec 3' : 'N/A');
      const birthday = parts[5] ? parseBirthdayToMMDD(parts[5]) : '';
      const alias = parts[6] ? parts[6].trim() : '';

      const existing = state.allUsers.find(u => u.email === email);
      const payload = {
        name,
        rank,
        role,
        level,
        isAdmin: existing ? !!existing.isAdmin : false,
        updatedAt: serverTimestamp()
      };
      if (birthday) payload.birthday = birthday;
      if (alias) payload.alias = alias;

      await setDoc(doc(db, 'users', email), payload, { merge: true });
      const pubPayload = { name, rank, role, level, updatedAt: serverTimestamp() };
      if (birthday) pubPayload.birthday = birthday;
      if (alias) pubPayload.alias = alias;
      await setDoc(doc(db, 'cadetProfiles', profileIdFromEmail(email)), pubPayload, { merge: true });
      count++;
    }

    document.getElementById('bulk-csv').value = '';
    showToast(`Imported ${count} member(s) successfully.`, container);
  });
}
