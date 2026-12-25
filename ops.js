import { doc, setDoc, addDoc, updateDoc, deleteDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, formatSGD, downloadCSV, todayISO, renderCountdownBadge, getPendingActionItemsForRole, getOversightItemsForCommand, isTaskAssignedToUser, navigateTo, showConfirm, showAlert, showPrompt, formatRankName, showToast } from "./core.js";

let editingTaskId = null;

// ==========================================
// COMBINED ADMIN & OPS HUB (TO / HO)
// ==========================================
function getOpsTabsForRole(roleView, myActionCount) {
  const tabsById = {
    attendance: { id: 'attendance', label: 'Attendance' },
    budget: { id: 'budget', label: 'Budget' },
    tasks: { id: 'tasks', label: `Task Manager${myActionCount > 0 ? ` (${myActionCount})` : ''}` }
  };

  if (roleView === 'HO') {
    return [tabsById.tasks, tabsById.budget, tabsById.attendance];
  }
  if (roleView === 'TO') {
    return [tabsById.budget, tabsById.tasks, tabsById.attendance];
  }
  if (['CI', 'CL'].includes(roleView)) {
    return [tabsById.attendance];
  }
  return [tabsById.attendance, tabsById.budget, tabsById.tasks];
}

export function renderOpsHub(container) {
  const roleView = state.activeRoleView;
  const isCommand = ['TO', 'HO'].includes(roleView) || !!state.currentUserProfile?.isAdmin;
  const myActionCount = getPendingActionItemsForRole(roleView, state.currentUserProfile?.email).length;
  const opsTabs = getOpsTabsForRole(roleView, myActionCount);

  if (!opsTabs.some(t => t.id === state.opsSubTab)) {
    state.opsSubTab = opsTabs[0].id;
  }

  container.innerHTML = `
    <div class="space-y-5">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">${isCommand ? 'Unit Admin & Operations' : 'Training Attendance'}</h2>
          <p class="text-xs text-slate-500">${
            isCommand
              ? 'Training attendance roll call, annual budget ledger, and task tracking.'
              : 'Submit and update roll calls for trainings, HQ activities, and squad sessions.'
          }</p>
        </div>
        ${opsTabs.length > 1 ? `
          <div class="inline-flex bg-slate-100 p-1 rounded-xl">
            ${opsTabs.map(tab => `
              <button data-ops="${tab.id}" class="ops-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                state.opsSubTab === tab.id ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
              }">${tab.label}</button>
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div id="ops-body"></div>
    </div>
  `;

  container.querySelectorAll('.ops-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      state.opsSubTab = btn.dataset.ops;
      renderOpsHub(container);
    });
  });

  const bodyEl = document.getElementById('ops-body');
  if (state.opsSubTab === 'attendance') renderAttendanceTracker(bodyEl);
  else if (state.opsSubTab === 'budget') {
    if (!isCommand) {
      state.opsSubTab = 'attendance';
      renderAttendanceTracker(bodyEl);
      return;
    }
    renderBudgetTracker(bodyEl);
  } else {
    if (!isCommand) {
      state.opsSubTab = 'attendance';
      renderAttendanceTracker(bodyEl);
      return;
    }
    renderTaskManager(bodyEl);
  }
}

// ==========================================
// ATTENDANCE TRACKER (WITH SQUAD/LEVEL FILTER)
// ==========================================
function renderAttendanceTracker(container) {
  const roleView = state.activeRoleView;
  const isCommand = ['TO', 'HO'].includes(roleView) || !!state.currentUserProfile?.isAdmin;
  const canSubmitAttendance = ['TO', 'HO', 'CI', 'CL'].includes(roleView) || !!state.currentUserProfile?.isAdmin;
  const currentSession = state.allAttendance.find(a => a.id === state.selectedAttendanceId) || state.allAttendance[0] || null;
  if (currentSession) state.selectedAttendanceId = currentSession.id;

  const levelOrder = { 'Sec 1': 1, 'Sec 2': 2, 'Sec 3': 3, 'Sec 4': 4, 'N/A': 5 };
  const roleOrder = { CI: 1, CL: 2, Cadet: 3, HO: 4, TO: 5 };

  const rosterMembers = state.allUsers
    .filter(u => {
      if (!['CI', 'CL', 'Cadet'].includes(u.role)) return false;
      if (state.attendanceLevelFilter === 'All') return true;
      if (state.attendanceLevelFilter === 'CI') return u.role === 'CI';
      return u.level === state.attendanceLevelFilter;
    })
    .sort((a, b) =>
      (levelOrder[a.level || 'N/A'] || 9) - (levelOrder[b.level || 'N/A'] || 9) ||
      (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9) ||
      (a.name || '').localeCompare(b.name || '')
    );

  function getOverallPct(email) {
    let marked = 0, present = 0;
    state.allAttendance.forEach(sess => {
      const st = sess.records?.[email];
      if (st) { marked++; if (st === 'Present') present++; }
    });
    return marked === 0 ? '—' : `${Math.round((present / marked) * 100)}% (${present}/${marked})`;
  }

  let sessionPresent = 0, sessionVR = 0, sessionAbsent = 0;
  if (currentSession) {
    rosterMembers.forEach(u => {
      const st = currentSession.records?.[u.email];
      if (st === 'Present') sessionPresent++;
      else if (st === 'VR/MC') sessionVR++;
      else if (st === 'Absent') sessionAbsent++;
    });
  }
  const sessionPct = rosterMembers.length > 0 && currentSession
    ? Math.round((sessionPresent / rosterMembers.length) * 100)
    : 0;

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="space-y-4">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <h3 class="text-base font-bold text-navy-900">New Training Roll Call</h3>
          <p class="text-[11px] text-slate-500 mt-0.5">Use for trainings, HQ activities, and squad sessions. ${isCommand ? 'Command can also delete sessions.' : 'Submitted by ' + escapeHtml(roleView) + ' (contact TO/HO to delete).'}</p>
          <form id="att-session-form" class="space-y-3 mt-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Training Date</label>
              <input type="date" id="att-date" required value="${todayISO()}" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Session Name</label>
              <input type="text" id="att-title" required placeholder="e.g. Friday Training #4" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2 rounded-lg transition">
              + Create Session
            </button>
          </form>
        </div>

        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-bold text-navy-900">Sessions (${state.allAttendance.length})</h3>
            ${state.allAttendance.length > 0 ? `<button id="export-att-btn" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1 rounded-lg transition">Export CSV</button>` : ''}
          </div>
          ${state.allAttendance.length === 0 ? `
            <p class="text-xs text-slate-400 text-center py-4">No sessions logged yet.</p>
          ` : `
            <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
              ${state.allAttendance.map(s => `
                <div data-select-sess="${s.id}" class="sess-item cursor-pointer rounded-xl p-3 border transition flex items-center justify-between gap-2 ${
                  s.id === currentSession?.id ? 'bg-navy-900 text-white border-navy-900' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-navy-900'
                }">
                  <div class="truncate">
                    <div class="text-xs font-bold truncate">${escapeHtml(s.title)}</div>
                    <div class="text-[11px] ${s.id === currentSession?.id ? 'text-gold-400' : 'text-slate-500'}">${escapeHtml(s.date)}</div>
                  </div>
                  ${isCommand ? `<button data-del-sess="${s.id}" class="del-sess-btn text-[11px] ${s.id === currentSession?.id ? 'text-red-300 hover:text-red-200' : 'text-red-500 hover:underline'} shrink-0">Delete</button>` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      <div class="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        ${!currentSession ? `
          <div class="text-center py-12">
            <p class="text-sm font-semibold text-slate-600">Select or create a training session on the left to start taking attendance.</p>
          </div>
        ` : `
          <div class="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <span class="text-xs font-bold text-navy-700 uppercase">${escapeHtml(currentSession.date)}</span>
              <h3 class="text-xl font-bold text-navy-900">${escapeHtml(currentSession.title)}</h3>
              <p class="text-xs text-slate-500 mt-1">
                Present: <strong class="text-emerald-700">${sessionPresent}</strong> •
                VR/MC: <strong class="text-amber-600">${sessionVR}</strong> •
                Absent: <strong class="text-red-600">${sessionAbsent}</strong> •
                Turnout: <strong class="text-navy-900">${sessionPct}%</strong>
              </p>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <select id="att-level-filter" class="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                ${['All', 'Sec 1', 'Sec 2', 'Sec 3', 'Sec 4', 'CI'].map(lvl => `
                  <option value="${lvl}" ${state.attendanceLevelFilter === lvl ? 'selected' : ''}>${lvl === 'All' ? 'All Squads & CIs' : lvl}</option>
                `).join('')}
              </select>
              <button id="mark-all-present-btn" class="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold px-3 py-1.5 rounded-lg transition">
                Mark All Present
              </button>
            </div>
          </div>

          ${rosterMembers.length === 0 ? `
            <div class="text-center py-10">
              <p class="text-sm font-semibold text-slate-600">No members match this squad filter.</p>
            </div>
          ` : `
            <div class="overflow-x-auto mt-4">
              <table class="w-full text-left text-sm">
                <thead>
                  <tr class="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th class="py-2 pr-3">Member</th>
                    <th class="py-2 px-3">Squad / Role</th>
                    <th class="py-2 px-3">Overall</th>
                    <th class="py-2 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${rosterMembers.map(u => {
                    const st = currentSession.records?.[u.email] || '';
                    return `
                      <tr class="hover:bg-slate-50">
                        <td class="py-3 pr-3 font-semibold text-navy-900">${escapeHtml(u.rank)} ${escapeHtml(u.name)}</td>
                        <td class="py-3 px-3">
                          <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">${escapeHtml(u.level && u.level !== 'N/A' ? u.level : u.role)}</span>
                        </td>
                        <td class="py-3 px-3 text-xs text-slate-500">${getOverallPct(u.email)}</td>
                        <td class="py-3 pl-3 text-right whitespace-nowrap">
                          <div class="inline-flex rounded-lg border border-slate-200 overflow-hidden">
                            ${['Present', 'VR/MC', 'Absent'].map(opt => {
                              const activeStyle = opt === 'Present'
                                ? 'bg-emerald-600 text-white'
                                : opt === 'VR/MC'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-red-600 text-white';
                              return `
                                <button data-att-email="${escapeHtml(u.email)}" data-att-val="${opt}" class="att-mark-btn px-2.5 py-1 text-[11px] font-semibold transition ${
                                  st === opt ? activeStyle : 'bg-white text-slate-600 hover:bg-slate-100'
                                }">${opt}</button>
                              `;
                            }).join('')}
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        `}
      </div>
    </div>
  `;

  document.getElementById('att-session-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const docRef = await addDoc(collection(db, 'attendance'), {
      date: document.getElementById('att-date').value,
      title: document.getElementById('att-title').value.trim(),
      records: {},
      createdBy: formatRankName(state.currentUserProfile),
      createdAt: serverTimestamp()
    });
    state.selectedAttendanceId = docRef.id;
    e.target.reset();
    showToast('Attendance session created.', 'success');
  });

  container.querySelectorAll('.sess-item').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.classList.contains('del-sess-btn')) return;
      state.selectedAttendanceId = el.dataset.selectSess;
      renderAttendanceTracker(container);
    });
  });

  container.querySelectorAll('.del-sess-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (await showConfirm('Delete this training attendance session?', { title: 'Delete Roll Call', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'attendance', btn.dataset.delSess));
      }
    });
  });

  const lvlFilterEl = document.getElementById('att-level-filter');
  if (lvlFilterEl) {
    lvlFilterEl.addEventListener('change', (e) => {
      state.attendanceLevelFilter = e.target.value;
      renderAttendanceTracker(container);
    });
  }

  container.querySelectorAll('.att-mark-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!currentSession) return;
      const updatedRecords = { ...(currentSession.records || {}), [btn.dataset.attEmail]: btn.dataset.attVal };
      await updateDoc(doc(db, 'attendance', currentSession.id), {
        records: updatedRecords,
        updatedAt: serverTimestamp()
      });
    });
  });

  const markAllBtn = document.getElementById('mark-all-present-btn');
  if (markAllBtn && currentSession) {
    markAllBtn.addEventListener('click', async () => {
      const updatedRecords = { ...(currentSession.records || {}) };
      rosterMembers.forEach(u => { updatedRecords[u.email] = 'Present'; });
      await updateDoc(doc(db, 'attendance', currentSession.id), {
        records: updatedRecords,
        updatedAt: serverTimestamp()
      });
    });
  }

  const exportBtn = document.getElementById('export-att-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const rows = [['Date', 'Session', 'Rank', 'Name', 'Squad/Level', 'Role', 'Email', 'Status']];
      state.allAttendance.forEach(sess => {
        state.allUsers.filter(u => ['CI', 'CL', 'Cadet'].includes(u.role)).forEach(u => {
          rows.push([
            sess.date || '', sess.title || '', u.rank || '', u.name || '', u.level || 'N/A', u.role || '', u.email || '',
            sess.records?.[u.email] || 'Unmarked'
          ]);
        });
      });
      downloadCSV(`SPS_NPCC_Attendance_${todayISO()}.csv`, rows);
    });
  }
}

// ==========================================
// UNIT BUDGET TRACKER
// ==========================================
function renderBudgetTracker(container) {
  const isCommand = ['TO', 'HO'].includes(state.activeRoleView) || !!state.currentUserProfile?.isAdmin;
  if (!isCommand) {
    container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Budget records are restricted to Command (TO / HO).</div>`;
    return;
  }
  const allocation = Number(state.budgetSettings.annualAllocation || 0);
  const totalSpent = state.allBudgetItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const remaining = allocation - totalSpent;
  const pendingClaims = state.allBudgetItems.filter(i => i.status === 'Pending Claim').length;

  const categories = ['All', 'Campcraft', 'Drills & Equipment', 'Welfare', 'Transport', 'Events', 'Misc'];
  const filtered = state.allBudgetItems.filter(i => state.budgetCatFilter === 'All' || i.category === state.budgetCatFilter);

  const statusBadge = {
    'Approved': 'bg-blue-100 text-blue-800',
    'Pending Claim': 'bg-amber-100 text-amber-800',
    'Reimbursed': 'bg-emerald-100 text-emerald-800'
  };

  container.innerHTML = `
    <div class="space-y-6">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div class="flex items-center justify-between">
            <p class="text-xs font-semibold text-slate-500 uppercase">Annual Allocation</p>
            <button id="edit-alloc-btn" class="text-[11px] text-navy-700 font-semibold hover:underline">Edit</button>
          </div>
          <p class="text-2xl font-extrabold text-navy-900 mt-1">${formatSGD(allocation)}</p>
          <p class="text-[11px] text-slate-400 mt-1">FY ${escapeHtml(state.budgetSettings.academicYear || new Date().getFullYear())}</p>
        </div>
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Total Logged</p>
          <p class="text-2xl font-extrabold text-blue-700 mt-1">${formatSGD(totalSpent)}</p>
          <p class="text-[11px] text-slate-400 mt-1">${allocation > 0 ? Math.round((totalSpent / allocation) * 100) : 0}% used</p>
        </div>
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Remaining Balance</p>
          <p class="text-2xl font-extrabold ${remaining >= 0 ? 'text-emerald-700' : 'text-red-600'} mt-1">${formatSGD(remaining)}</p>
          <p class="text-[11px] text-slate-400 mt-1">${remaining >= 0 ? 'Within budget' : 'Over budget'}</p>
        </div>
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <p class="text-xs font-semibold text-slate-500 uppercase">Pending Claims</p>
          <p class="text-2xl font-extrabold text-amber-600 mt-1">${pendingClaims}</p>
          <p class="text-[11px] text-slate-400 mt-1">${state.allBudgetItems.length} total entries</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
          <h3 class="text-base font-bold text-navy-900">Log Expense / Claim</h3>
          <form id="budget-form" class="space-y-3 mt-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input type="text" id="b-title" required placeholder="e.g. Manila Ropes for Campcraft" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Amount (S$)</label>
                <input type="number" step="0.01" min="0" id="b-amount" required placeholder="45.50" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input type="date" id="b-date" required value="${todayISO()}" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select id="b-cat" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
                  ${categories.filter(c => c !== 'All').map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select id="b-status" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
                  <option value="Pending Claim">Pending Claim</option>
                  <option value="Approved">Approved</option>
                  <option value="Reimbursed">Reimbursed</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Receipt / Remarks (Optional)</label>
              <input type="text" id="b-remarks" placeholder="e.g. Receipt #1042" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
              Add Entry
            </button>
          </form>
        </div>

        <div class="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 class="text-base font-bold text-navy-900">Expense Ledger (${filtered.length})</h3>
            <div class="flex items-center gap-2">
              <select id="budget-cat-filter" class="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                ${categories.map(c => `<option value="${c}" ${state.budgetCatFilter === c ? 'selected' : ''}>${c === 'All' ? 'All Categories' : c}</option>`).join('')}
              </select>
              <button id="export-budget-btn" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1.5 rounded-lg transition">
                Export CSV
              </button>
            </div>
          </div>

          ${filtered.length === 0 ? `
            <div class="text-center py-10 border border-dashed border-slate-200 rounded-xl">
              <p class="text-sm font-semibold text-slate-600">No budget entries yet.</p>
            </div>
          ` : `
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead>
                  <tr class="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th class="py-2 pr-3">Item</th>
                    <th class="py-2 px-3">Amount</th>
                    <th class="py-2 px-3">Status</th>
                    <th class="py-2 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${filtered.map(item => `
                    <tr class="hover:bg-slate-50">
                      <td class="py-3 pr-3">
                        <div class="font-semibold text-navy-900">${escapeHtml(item.title)}</div>
                        <div class="text-[11px] text-slate-500">${escapeHtml(item.date)} • ${escapeHtml(item.category)}${item.remarks ? ` • ${escapeHtml(item.remarks)}` : ''}</div>
                      </td>
                      <td class="py-3 px-3 font-bold text-navy-900 whitespace-nowrap">${formatSGD(item.amount)}</td>
                      <td class="py-3 px-3">
                        <select data-budget-id="${item.id}" class="budget-status-sel text-[11px] font-semibold rounded-lg px-2 py-1 border border-slate-200 cursor-pointer ${statusBadge[item.status] || statusBadge['Pending Claim']}">
                          <option value="Pending Claim" ${item.status === 'Pending Claim' ? 'selected' : ''}>Pending Claim</option>
                          <option value="Approved" ${item.status === 'Approved' ? 'selected' : ''}>Approved</option>
                          <option value="Reimbursed" ${item.status === 'Reimbursed' ? 'selected' : ''}>Reimbursed</option>
                        </select>
                      </td>
                      <td class="py-3 pl-3 text-right">
                        <button data-del-budget="${item.id}" class="del-budget-btn text-xs text-red-500 hover:underline">Delete</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  document.getElementById('edit-alloc-btn').addEventListener('click', async () => {
    const val = await showPrompt('Enter Annual Unit Budget Allocation (in S$):', { title: 'Annual Budget Allocation', defaultValue: String(allocation), inputType: 'number', confirmText: 'Save Budget' });
    if (val === null) return;
    const parsed = parseFloat(val);
    if (isNaN(parsed) || parsed < 0) { await showAlert('Please enter a valid number.', { title: 'Invalid Amount' }); return; }
    await setDoc(doc(db, 'settings', 'unitBudget'), {
      annualAllocation: parsed,
      academicYear: String(new Date().getFullYear()),
      updatedAt: serverTimestamp()
    }, { merge: true });
  });

  document.getElementById('budget-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await addDoc(collection(db, 'budgetItems'), {
      title: document.getElementById('b-title').value.trim(),
      amount: parseFloat(document.getElementById('b-amount').value) || 0,
      date: document.getElementById('b-date').value,
      category: document.getElementById('b-cat').value,
      status: document.getElementById('b-status').value,
      remarks: document.getElementById('b-remarks').value.trim(),
      addedBy: formatRankName(state.currentUserProfile),
      createdAt: serverTimestamp()
    });
    e.target.reset();
    document.getElementById('b-date').value = todayISO();
    showToast('Budget entry logged.', 'success');
  });

  document.getElementById('budget-cat-filter').addEventListener('change', (e) => {
    state.budgetCatFilter = e.target.value;
    renderBudgetTracker(container);
  });

  container.querySelectorAll('.budget-status-sel').forEach(sel => {
    sel.addEventListener('change', async (e) => {
      await updateDoc(doc(db, 'budgetItems', sel.dataset.budgetId), {
        status: e.target.value,
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-budget-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this budget entry?', { title: 'Delete Expense', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'budgetItems', btn.dataset.delBudget));
      }
    });
  });

  document.getElementById('export-budget-btn').addEventListener('click', () => {
    const rows = [['Date', 'Description', 'Category', 'Amount (SGD)', 'Status', 'Remarks', 'Logged By']];
    state.allBudgetItems.forEach(i => {
      rows.push([i.date || '', i.title || '', i.category || '', Number(i.amount || 0).toFixed(2), i.status || '', i.remarks || '', i.addedBy || '']);
    });
    downloadCSV(`SPS_NPCC_Budget_${todayISO()}.csv`, rows);
  });
}

// ==========================================
// TASK MANAGER (LIVE AUTO-VETTING TASKS + COMMAND OVERSIGHT + ASSIGNED TASKS)
// ==========================================
export function renderTaskManager(container) {
  const isCommand = ['TO', 'HO'].includes(state.activeRoleView);
  const canAssign = ['TO', 'HO', 'CI'].includes(state.activeRoleView);
  const isCadet = state.activeRoleView === 'Cadet';

  // TO/HO can assign to CIs, CLs, and Cadets; CIs can assign to CLs and Cadets
  const allowedTargetRoles = isCommand ? ['CI', 'CL', 'Cadet'] : ['CL', 'Cadet'];
  const roleOrder = { CI: 1, CL: 2, Cadet: 3 };
  const assignableUsers = state.allUsers
    .filter(u => allowedTargetRoles.includes(u.role))
    .sort((a, b) => (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9) || (a.name || '').localeCompare(b.name || ''));

  const autoVettingTasks = isCadet ? [] : getPendingActionItemsForRole(state.activeRoleView, state.currentUserProfile?.email);
  const oversightItems = isCommand ? getOversightItemsForCommand(state.activeRoleView) : [];

  const visibleTasks = state.allTasks.filter(t => {
    let matchesAudience = true;
    if (!isCommand) {
      const assignedToMe = isTaskAssignedToUser(t, state.activeRoleView, state.currentUserProfile);
      const createdByMe = state.activeRoleView === 'CI' && t.createdByEmail === state.currentUserProfile?.email;
      matchesAudience = assignedToMe || createdByMe;
    }
    let matchesStatus = true;
    if (state.taskFilter === 'Active') matchesStatus = t.status !== 'Done';
    else if (state.taskFilter !== 'All') matchesStatus = t.status === state.taskFilter;
    return matchesAudience && matchesStatus;
  });

  const statusStyles = {
    'To Do': 'bg-slate-100 text-slate-700',
    'In Progress': 'bg-blue-100 text-blue-800',
    'Done': 'bg-emerald-100 text-emerald-800'
  };
  const priorityStyles = {
    'High': 'bg-red-100 text-red-700',
    'Normal': 'bg-amber-100 text-amber-800',
    'Low': 'bg-slate-100 text-slate-600'
  };
  const assignerRolePill = (role) => {
    if (role === 'TO') return 'bg-purple-100 text-purple-900';
    if (role === 'HO') return 'bg-navy-900 text-gold-400';
    if (role === 'CI') return 'bg-blue-100 text-blue-900';
    return 'bg-slate-100 text-slate-700';
  };

  container.innerHTML = `
    <div class="space-y-6">
      <!-- 1. DIRECT VETTING & APPROVAL TASKS (HIDDEN FOR CADETS) -->
      ${!isCadet ? `
      <div class="bg-white rounded-2xl shadow-sm border ${autoVettingTasks.length > 0 ? 'border-amber-300' : 'border-slate-200'} p-5 space-y-3">
        <div>
          <h3 class="text-base font-bold text-navy-900">
            ${state.activeRoleView === 'TO' ? 'Ready for Your Approval' : 'Vetting & Approval Tasks'} (${autoVettingTasks.length})
          </h3>
          <p class="text-xs text-slate-500">Auto-synced action items for your role (${escapeHtml(state.activeRoleView)}). Clears automatically once completed.</p>
        </div>

        ${autoVettingTasks.length === 0 ? `
          <div class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-center">
            <p class="text-xs font-semibold text-emerald-800">
              ${state.activeRoleView === 'TO' && oversightItems.length > 0
                ? `No items awaiting your direct approval yet — ${oversightItems.length} item${oversightItems.length > 1 ? 's are' : ' is'} still with CIs/CLs (see Oversight Watchlist below).`
                : 'All caught up! No pending vetting or approval tasks for you right now.'}
            </p>
          </div>
        ` : `
          <div class="space-y-2.5">
            ${autoVettingTasks.map((act, idx) => `
              <div class="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-navy-900 text-gold-400">${escapeHtml(act.type)}</span>
                    ${act.date ? renderCountdownBadge(act.date, act.status) : `<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">Action Required</span>`}
                  </div>
                  <h4 class="font-bold text-navy-900 text-sm">${escapeHtml(act.title)}</h4>
                  <p class="text-xs text-slate-600">${escapeHtml(act.meta)}</p>
                </div>
                <button data-act-idx="${idx}" class="auto-act-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shrink-0">
                  ${escapeHtml(act.btnLabel)}
                </button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
      ` : ''}

      <!-- 2. COMMAND OVERSIGHT WATCHLIST -->
      ${isCommand && oversightItems.length > 0 ? `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-3">
          <div>
            <h3 class="text-base font-bold text-navy-900">
              ${state.activeRoleView === 'TO' ? 'Awaiting CI Vetting / In Progress (Oversight)' : 'Unit Pipeline Oversight'} (${oversightItems.length})
            </h3>
            <p class="text-xs text-slate-500">
              ${state.activeRoleView === 'TO'
                ? 'Upcoming UTNs and Lesson Plans that CIs have not yet vetted or CLs are revising.'
                : 'Items currently with TO for final approval or back with CLs for revisions.'}
            </p>
          </div>
          <div class="space-y-2">
            ${oversightItems.map((ov, idx) => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-700">${escapeHtml(ov.type)}</span>
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      ov.stageLabel.includes('CI') ? 'bg-amber-100 text-amber-900' : ov.stageLabel.includes('TO') ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-700'
                    }">${escapeHtml(ov.stageLabel)}</span>
                    ${ov.date ? renderCountdownBadge(ov.date, ov.status) : ''}
                  </div>
                  <h4 class="font-bold text-navy-900 text-sm">${escapeHtml(ov.title)}</h4>
                  <p class="text-xs text-slate-500">${escapeHtml(ov.meta)}</p>
                </div>
                <button data-ov-idx="${idx}" class="ov-act-btn border border-slate-300 bg-white hover:bg-slate-100 text-navy-900 text-xs font-semibold px-3.5 py-1.5 rounded-lg transition shrink-0">
                  ${escapeHtml(ov.btnLabel)}
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <!-- 3. ASSIGNED UNIT TASKS -->
      <div class="grid grid-cols-1 ${canAssign ? 'lg:grid-cols-3' : ''} gap-6">
        ${canAssign ? `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
          <h3 class="text-base font-bold text-navy-900">Assign New Task</h3>
          <p class="text-xs text-slate-500 mt-0.5">${isCommand ? 'Delegate tasks to CIs, CLs, squads, or cadets.' : 'Delegate tasks to CLs, squads, or cadets.'}</p>
          <form id="task-form" class="space-y-3 mt-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
              <input type="text" id="t-title" required placeholder="e.g. Prepare Sec 1 Campcraft Ropes" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Assign To</label>
              <select id="t-assignee" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
                <optgroup label="Groups">
                  ${isCommand ? '<option value="ALL_CI">All Cadet Inspectors (CIs)</option>' : ''}
                  <option value="ALL_CL">All Cadet Leaders (CLs)</option>
                  <option value="ALL_CADET">All Cadets (Sec 1–2)</option>
                  ${isCommand ? '<option value="ALL_LEADERS">All CIs & CLs</option>' : ''}
                  ${isCommand ? '<option value="ALL_UNIT">Entire Unit</option>' : ''}
                </optgroup>
                <optgroup label="Squads">
                  <option value="SQUAD_Sec 1">Sec 1 Squad</option>
                  <option value="SQUAD_Sec 2">Sec 2 Squad</option>
                  <option value="SQUAD_Sec 3">Sec 3 Squad</option>
                  <option value="SQUAD_Sec 4">Sec 4 Squad</option>
                </optgroup>
                ${assignableUsers.length > 0 ? `
                <optgroup label="Individuals">
                  ${assignableUsers.map(u => `
                    <option value="${escapeHtml(u.email)}">${escapeHtml(formatRankName(u))} (${escapeHtml(u.level && u.level !== 'N/A' ? u.level : u.role)})</option>
                  `).join('')}
                </optgroup>
                ` : ''}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                <input type="date" id="t-due" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                <select id="t-priority" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Details / Instructions</label>
              <textarea id="t-desc" rows="3" placeholder="Key deliverables or notes..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700"></textarea>
            </div>
            <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
              Assign Task
            </button>
          </form>
        </div>
        ` : ''}

        <div class="${canAssign ? 'lg:col-span-2' : ''} space-y-4">
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-navy-900">
                ${isCommand ? 'Assigned Unit Tasks' : state.activeRoleView === 'CI' ? 'My Tasks & Delegated Tasks' : 'My Assigned Tasks'} (${visibleTasks.length})
              </h3>
            </div>
            <div class="flex gap-1.5 flex-wrap">
              ${['Active', 'Done', 'All'].map(st => `
                <button data-tfilter="${st}" class="tfilter-btn px-3 py-1 rounded-full text-xs font-semibold transition ${
                  state.taskFilter === st ? 'bg-navy-900 text-gold-400' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }">${st === 'Done' ? 'Completed Archive' : st}</button>
              `).join('')}
            </div>
          </div>

          ${visibleTasks.length === 0 ? `
            <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <p class="text-sm font-semibold text-slate-600">No assigned tasks in this view.</p>
            </div>
          ` : visibleTasks.map(t => {
            const myEmail = (state.currentUserProfile?.email || '').toLowerCase();
            const myFormatted = formatRankName(state.currentUserProfile);
            const isCreator = !!(
              (t.createdByEmail && t.createdByEmail.toLowerCase() === myEmail) ||
              (!t.createdByEmail && t.createdBy && myFormatted && t.createdBy === myFormatted)
            );
            const canEditTask = isCommand || isCreator;
            const canDelete = isCommand || isCreator;
            const isDelegatedByMe = isCreator && !isTaskAssignedToUser(t, state.activeRoleView, state.currentUserProfile);
            const isEditing = editingTaskId === t.id;

            if (isEditing) {
              return `
                <form data-edit-task-id="${escapeHtml(t.id)}" class="edit-task-form bg-white rounded-2xl shadow-sm border-2 border-navy-700 p-5 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <h4 class="text-sm font-bold text-navy-900">Edit Task</h4>
                    <button type="button" class="cancel-edit-task-btn text-xs text-slate-500 hover:underline">Cancel</button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="sm:col-span-2">
                      <label class="block text-[11px] font-semibold text-slate-700 mb-1">Task Title</label>
                      <input type="text" name="title" required value="${escapeHtml(t.title || '')}" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-navy-700" />
                    </div>
                    <div>
                      <label class="block text-[11px] font-semibold text-slate-700 mb-1">Due Date</label>
                      <input type="date" name="dueDate" required value="${escapeHtml(t.dueDate || '')}" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-navy-700" />
                    </div>
                    <div>
                      <label class="block text-[11px] font-semibold text-slate-700 mb-1">Priority</label>
                      <select name="priority" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-navy-700">
                        ${['Low', 'Normal', 'High'].map(p => `<option value="${p}" ${(t.priority || 'Normal') === p ? 'selected' : ''}>${p}</option>`).join('')}
                      </select>
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[11px] font-semibold text-slate-700 mb-1">Details / Instructions</label>
                      <textarea name="description" rows="3" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-navy-700">${escapeHtml(t.description || '')}</textarea>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 pt-1">
                    <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition">Save Changes</button>
                    <button type="button" class="cancel-edit-task-btn text-xs text-slate-500 hover:underline">Cancel</button>
                  </div>
                </form>
              `;
            }

            return `
              <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="space-y-1.5">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${priorityStyles[t.priority] || priorityStyles.Normal}">${escapeHtml(t.priority || 'Normal')}</span>
                    <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-navy-900/5 text-navy-800">To: ${escapeHtml(t.assignedToLabel || t.assignedTo)}</span>
                    ${isDelegatedByMe ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">Delegated by You</span>` : ''}
                    ${t.dueDate ? `<span class="text-[11px] text-slate-500">Due: <strong>${escapeHtml(t.dueDate)}</strong></span>` : ''}
                  </div>
                  <h4 class="font-bold text-navy-900 text-base ${t.status === 'Done' ? 'line-through text-slate-400' : ''}">${escapeHtml(t.title)}</h4>
                  ${t.description ? `<p class="text-xs text-slate-600 whitespace-pre-line">${escapeHtml(t.description)}</p>` : ''}
                  ${t.createdBy ? `
                    <div class="flex items-center gap-1.5 pt-1 text-[11px] text-slate-500">
                      <span>Assigned by:</span>
                      <span class="font-semibold text-navy-900">${escapeHtml(t.createdBy)}</span>
                      ${t.createdByRole ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${assignerRolePill(t.createdByRole)}">${escapeHtml(t.createdByRole)}</span>` : ''}
                    </div>
                  ` : ''}
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  <select data-task-id="${t.id}" class="task-status-select text-xs font-semibold rounded-lg px-2.5 py-1.5 border border-slate-300 cursor-pointer ${statusStyles[t.status] || statusStyles['To Do']}">
                    <option value="To Do" ${t.status === 'To Do' ? 'selected' : ''}>To Do</option>
                    <option value="In Progress" ${t.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Done" ${t.status === 'Done' ? 'selected' : ''}>Done</option>
                  </select>
                  ${canEditTask ? `<button type="button" data-edit-task="${t.id}" class="edit-task-btn text-xs text-navy-700 hover:underline font-semibold px-1.5">Edit</button>` : ''}
                  ${canDelete ? `<button data-del-task="${t.id}" class="del-task-btn text-xs text-red-500 hover:underline px-2">Delete</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.auto-act-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = autoVettingTasks[Number(btn.dataset.actIdx)];
      if (act) navigateTo(act.targetTab, { subTab: act.subTab, filterValue: act.filterValue });
    });
  });

  container.querySelectorAll('.ov-act-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const ov = oversightItems[Number(btn.dataset.ovIdx)];
      if (ov) navigateTo(ov.targetTab, { subTab: ov.subTab, filterValue: ov.filterValue });
    });
  });

  container.querySelectorAll('.tfilter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.taskFilter = btn.dataset.tfilter;
      renderTaskManager(container);
    });
  });

  const taskForm = document.getElementById('task-form');
  if (taskForm) {
    taskForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const selectEl = document.getElementById('t-assignee');
      await addDoc(collection(db, 'tasks'), {
        title: document.getElementById('t-title').value.trim(),
        assignedTo: selectEl.value,
        assignedToLabel: selectEl.options[selectEl.selectedIndex].text,
        dueDate: document.getElementById('t-due').value,
        priority: document.getElementById('t-priority').value,
        description: document.getElementById('t-desc').value.trim(),
        status: 'To Do',
        createdBy: formatRankName(state.currentUserProfile),
        createdByRole: state.activeRoleView,
        createdByEmail: state.currentUserProfile.email,
        createdAt: serverTimestamp()
      });
      taskForm.reset();
      showToast('Task assigned.', 'success');
    });
  }

  container.querySelectorAll('.edit-task-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      editingTaskId = btn.dataset.editTask;
      renderTaskManager(container);
    });
  });

  container.querySelectorAll('.cancel-edit-task-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      editingTaskId = null;
      renderTaskManager(container);
    });
  });

  container.querySelectorAll('.edit-task-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const taskId = form.dataset.editTaskId;
      const fd = new FormData(form);
      await updateDoc(doc(db, 'tasks', taskId), {
        title: String(fd.get('title') || '').trim(),
        dueDate: String(fd.get('dueDate') || '').trim(),
        priority: String(fd.get('priority') || 'Normal'),
        description: String(fd.get('description') || '').trim(),
        updatedBy: formatRankName(state.currentUserProfile),
        updatedAt: serverTimestamp()
      });
      editingTaskId = null;
      showToast('Task updated.', 'success');
    });
  });

  container.querySelectorAll('.task-status-select').forEach(sel => {
    sel.addEventListener('change', async (e) => {
      await updateDoc(doc(db, 'tasks', sel.dataset.taskId), {
        status: e.target.value,
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-task-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this task?', { title: 'Delete Task', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'tasks', btn.dataset.delTask));
      }
    });
  });
}
