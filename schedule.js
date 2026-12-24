import { doc, addDoc, updateDoc, deleteDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, isPastDate, openPreviewModal, isUserAssignedToHq, showConfirm, formatRankName, showToast } from "./core.js";

const SQUAD_OPTIONS = ['All Unit', 'Sec 1', 'Sec 2', 'Sec 3', 'Sec 4', 'CL', 'CI'];

export function renderScheduleAndHq(container) {
  const canEditHq = ['TO', 'HO', 'CI'].includes(state.activeRoleView);
  const editingItem = state.editingHqId
    ? state.allHqActivities.find(a => a.id === state.editingHqId) || null
    : null;

  const publishedUTNs = state.allTrainingNotices.filter(n =>
    n.status === 'Approved' && (state.scheduleArchive ? isPastDate(n.trainingDate) : !isPastDate(n.trainingDate))
  );

  let hqList = state.allHqActivities.filter(a =>
    state.scheduleArchive ? isPastDate(a.date) : !isPastDate(a.date)
  );
  if (state.hqOnlyMine) {
    hqList = hqList.filter(a => isUserAssignedToHq(a, state.currentUserProfile));
  }

  // Sort roster for the individual member picker
  const levelOrder = { 'Sec 1': 1, 'Sec 2': 2, 'Sec 3': 3, 'Sec 4': 4, 'N/A': 5 };
  const roleOrder = { Cadet: 1, CL: 2, CI: 3, HO: 4, TO: 5 };
  const selectableMembers = [...state.allUsers].sort((a, b) =>
    (levelOrder[a.level || 'N/A'] || 9) - (levelOrder[b.level || 'N/A'] || 9) ||
    (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9) ||
    (a.name || '').localeCompare(b.name || '')
  );

  const precheckedSquads = new Set(editingItem?.assignedSquads || []);
  const precheckedEmails = new Set((editingItem?.assignedMembers || []).map(m => m.email));

  container.innerHTML = `
    <div class="space-y-8">
      <!-- Top Bar -->
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">Training Schedule & HQ Activities</h2>
          <p class="text-xs text-slate-500">Official TO-approved Unit Training Notices and upcoming NPCC HQ events.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button id="hq-mine-toggle" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
            state.hqOnlyMine ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
          }">${state.hqOnlyMine ? 'HQ Filter: Assigned to Me' : 'HQ Filter: All Unit'}</button>
          <button id="sched-arch-toggle" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
            state.scheduleArchive ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
          }">${state.scheduleArchive ? 'Showing: Past Archive' : 'Showing: Upcoming Only'}</button>
        </div>
      </div>

      <!-- 1. APPROVED UNIT TRAINING NOTICES -->
      <section class="space-y-3">
        <h3 class="text-base font-bold text-navy-900">
          ${state.scheduleArchive ? 'Past' : 'Upcoming'} Unit Training Notices (${publishedUTNs.length})
        </h3>

        ${publishedUTNs.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.scheduleArchive ? 'past' : 'upcoming'} Unit Training Notices published.</p>
            <p class="text-xs text-slate-400 mt-1">Once a CL submits a training notice and a TO approves it, the Google Doc appears here automatically.</p>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${publishedUTNs.map(n => `
              <div class="bg-white rounded-2xl shadow-sm border border-emerald-200 p-5 flex flex-col justify-between gap-3">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">TO Approved</span>
                    <span class="text-xs font-bold text-navy-700">${escapeHtml(n.trainingDate)}</span>
                  </div>
                  <h4 class="font-bold text-navy-900 text-base mt-2">${escapeHtml(n.title)}</h4>
                  <p class="text-[11px] text-slate-500 mt-1">Approved by ${escapeHtml(n.approvedBy || 'TO')} • Vetted by ${escapeHtml(n.vettedBy || 'CI')}</p>
                </div>
                <div class="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button data-pub-utn="${n.id}" class="pub-utn-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                    View Training Notice (Doc)
                  </button>
                  <a href="${escapeHtml(n.url)}" target="_blank" rel="noopener noreferrer" class="text-xs text-slate-500 hover:text-navy-800 font-medium px-2 py-1">
                    Drive ↗
                  </a>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>

      <!-- 2. UPCOMING NPCC HQ ACTIVITIES -->
      <section class="space-y-4">
        <h3 class="text-base font-bold text-navy-900">
          ${state.scheduleArchive ? 'Past' : 'Upcoming'} NPCC HQ Activities (${hqList.length})
        </h3>

        ${canEditHq && !state.scheduleArchive ? `
        <details id="hq-form-details" ${editingItem ? 'open' : ''} class="bg-white rounded-2xl shadow-sm border ${editingItem ? 'border-indigo-400' : 'border-slate-200'} overflow-hidden">
          <summary class="px-5 py-3.5 cursor-pointer font-bold text-sm text-navy-900 flex items-center justify-between hover:bg-slate-50">
            <span>${editingItem ? `✏️ Editing HQ Activity: ${escapeHtml(editingItem.title)}` : '➕ Add Upcoming HQ Activity'}</span>
            <span class="text-xs font-normal text-slate-400">TO / HO / CI</span>
          </summary>
          <form id="hq-activity-form" class="px-5 pb-5 pt-3 border-t border-slate-100 space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">HQ Activity Name</label>
                <input type="text" id="hq-title" required value="${escapeHtml(editingItem?.title || '')}" placeholder="e.g. .22 Revolver Shoot / ATC / PYA" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                  <input type="date" id="hq-date" required value="${escapeHtml(editingItem?.date || '')}" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Venue</label>
                  <input type="text" id="hq-venue" required value="${escapeHtml(editingItem?.venue || '')}" placeholder="e.g. Home Team Academy" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Admin Brief / Packing List Link (Optional)</label>
                <input type="url" id="hq-link" value="${escapeHtml(editingItem?.link || '')}" placeholder="https://drive.google.com/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Details / Reporting Time</label>
                <input type="text" id="hq-details" value="${escapeHtml(editingItem?.details || '')}" placeholder="e.g. Report in No. 4 uniform at 0730 hrs." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
            </div>

            <!-- Assign to Squads -->
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <label class="block text-xs font-bold text-slate-700 mb-2">Assign to Squad(s) / Groups (Optional)</label>
              <div class="flex flex-wrap gap-2">
                ${SQUAD_OPTIONS.map(sq => `
                  <label class="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100">
                    <input type="checkbox" value="${sq}" class="hq-squad-chk rounded border-slate-300 text-navy-800" ${precheckedSquads.has(sq) ? 'checked' : ''} />
                    <span>${sq}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <!-- Assign to Specific Individual Members -->
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="text-xs font-bold text-slate-700">Assign to Specific Individual Members (Optional)</label>
                <input type="text" id="hq-member-search" placeholder="Filter roster by name or squad..." class="border border-slate-300 rounded-lg px-2.5 py-1 text-xs bg-white w-56 focus:outline-none focus:border-navy-700" />
              </div>
              ${selectableMembers.length === 0 ? `
                <p class="text-[11px] text-slate-400">Add members in the Admin Panel to assign individuals here.</p>
              ` : `
                <div id="hq-member-list" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                  ${selectableMembers.map(u => {
                    const tag = u.level && u.level !== 'N/A' ? u.level : u.role;
                    const label = `${formatRankName(u)} (${tag})`;
                    return `
                      <label data-search-text="${escapeHtml((u.name + ' ' + (u.alias || '') + ' ' + u.rank + ' ' + tag + ' ' + u.role).toLowerCase())}" class="hq-member-item flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs cursor-pointer hover:bg-indigo-50/50">
                        <input type="checkbox" value="${escapeHtml(u.email)}" data-member-label="${escapeHtml(label)}" class="hq-member-chk rounded border-slate-300 text-navy-800" ${precheckedEmails.has(u.email) ? 'checked' : ''} />
                        <span class="truncate text-slate-700">${escapeHtml(label)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              `}
            </div>

            <div class="flex items-center gap-2">
              <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold px-6 py-2 rounded-lg transition">
                ${editingItem ? 'Save Changes' : 'Publish HQ Activity'}
              </button>
              ${editingItem ? `<button type="button" id="hq-cancel-edit" class="text-xs text-slate-600 hover:underline px-3 py-2">Cancel Edit</button>` : ''}
            </div>
          </form>
        </details>
        ` : ''}

        ${hqList.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
            <p class="text-sm font-semibold text-slate-600">
              ${state.hqOnlyMine ? 'No HQ activities assigned directly to you or your squad.' : `No ${state.scheduleArchive ? 'past' : 'upcoming'} HQ activities posted.`}
            </p>
          </div>
        ` : `
          <div class="space-y-3">
            ${hqList.map(a => {
              const assignedToMe = isUserAssignedToHq(a, state.currentUserProfile);
              const squads = Array.isArray(a.assignedSquads) ? a.assignedSquads : [];
              const members = Array.isArray(a.assignedMembers) ? a.assignedMembers : [];
              return `
                <div class="bg-white rounded-2xl shadow-sm border ${assignedToMe ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-slate-200'} p-5 flex items-start justify-between gap-4">
                  <div class="flex gap-4 items-start flex-1 min-w-0">
                    <div class="bg-indigo-900 text-gold-400 rounded-xl px-3.5 py-2 text-center shrink-0 min-w-[74px]">
                      <div class="text-[10px] uppercase font-bold tracking-wider">${escapeHtml((a.date || '').slice(0, 7))}</div>
                      <div class="text-lg font-extrabold leading-tight">${escapeHtml((a.date || '').slice(8, 10) || '--')}</div>
                    </div>
                    <div class="space-y-1.5 flex-1 min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <h4 class="font-bold text-navy-900 text-base">${escapeHtml(a.title)}</h4>
                        ${assignedToMe ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white">You're Assigned</span>` : ''}
                        ${squads.length > 0
                          ? squads.map(sq => `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">${escapeHtml(sq)}</span>`).join('')
                          : (a.audience ? `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">${escapeHtml(a.audience)}</span>` : '')
                        }
                      </div>
                      <p class="text-xs text-slate-600"><strong>Venue:</strong> ${escapeHtml(a.venue)}</p>
                      ${a.details ? `<p class="text-xs text-slate-500">${escapeHtml(a.details)}</p>` : ''}

                      ${members.length > 0 ? `
                        <div class="pt-1">
                          <span class="text-[10px] font-bold uppercase text-slate-400">Assigned Personnel (${members.length}):</span>
                          <div class="flex flex-wrap gap-1.5 mt-1">
                            ${members.map(m => `
                              <span class="text-[11px] px-2 py-0.5 rounded-md border ${
                                m.email === state.currentUserProfile?.email
                                  ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-bold'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }">${escapeHtml(m.label)}</span>
                            `).join('')}
                          </div>
                        </div>
                      ` : ''}

                      ${a.link ? `
                        <button data-hq-link="${a.id}" class="hq-link-btn mt-1 text-xs text-navy-700 font-semibold hover:underline inline-block">
                          View Admin Brief / Packing List ↗
                        </button>
                      ` : ''}
                    </div>
                  </div>
                  ${canEditHq ? `
                    <div class="flex items-center gap-2 shrink-0">
                      <button data-edit-hq="${a.id}" class="edit-hq-btn text-xs text-navy-700 hover:underline font-medium">Edit</button>
                      <button data-del-hq="${a.id}" class="del-hq-btn text-xs text-red-500 hover:underline">Delete</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- 3. APPROVED DEBRIEF MINUTES -->
      <section class="space-y-3">
        ${(() => {
          const isCLPlus = ['CL', 'CI', 'HO', 'TO'].includes(state.activeRoleView);
          const approvedMinutes = (state.allDebriefMinutes || []).filter(m =>
            m.status === 'Approved' && (m.sessionType !== 'cl_custom' || isCLPlus)
          );
          return `
            <h3 class="text-base font-bold text-navy-900">
              📝 Approved Debrief Minutes (${approvedMinutes.length})
            </h3>
            ${approvedMinutes.length === 0 ? `
              <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                <p class="text-sm font-semibold text-slate-600">No approved debrief minutes published yet.</p>
              </div>
            ` : `
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${approvedMinutes.map(m => `
                  <article class="bg-white rounded-2xl shadow-sm border ${m.sessionType === 'cl_custom' ? 'border-purple-200' : 'border-emerald-200'} p-5 space-y-2.5">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${m.sessionType === 'cl_custom' ? 'bg-purple-100 text-purple-900' : 'bg-emerald-100 text-emerald-800'}">
                        ${m.sessionType === 'cl_custom' ? '🔒 CL Debrief (CL+)' : 'Unit Debrief'}
                      </span>
                      <span class="text-xs font-bold text-navy-700">${escapeHtml(m.trainingDate || '')}</span>
                    </div>
                    <h4 class="font-bold text-navy-900 text-base">${escapeHtml(m.title)}</h4>
                    <p class="text-xs text-slate-700 whitespace-pre-line bg-slate-50 border border-slate-100 rounded-xl p-3">${escapeHtml(m.keyTakeaways || '')}</p>
                    <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                      <span>Approved by ${escapeHtml(m.approvedBy || 'CI')}</span>
                      ${m.docUrl ? `<button data-sched-dm="${m.id}" class="sched-dm-btn text-navy-700 font-semibold hover:underline">Open Doc ↗</button>` : ''}
                    </div>
                  </article>
                `).join('')}
              </div>
            `}
          `;
        })()}
      </section>
    </div>
  `;

  container.querySelectorAll('.sched-dm-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = (state.allDebriefMinutes || []).find(x => x.id === btn.dataset.schedDm);
      if (m?.docUrl) openPreviewModal(m.title, `Debrief Minutes • ${m.trainingDate}`, m.docUrl);
    });
  });

  document.getElementById('hq-mine-toggle').addEventListener('click', () => {
    state.hqOnlyMine = !state.hqOnlyMine;
    renderScheduleAndHq(container);
  });

  document.getElementById('sched-arch-toggle').addEventListener('click', () => {
    state.scheduleArchive = !state.scheduleArchive;
    renderScheduleAndHq(container);
  });

  container.querySelectorAll('.pub-utn-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allTrainingNotices.find(x => x.id === btn.dataset.pubUtn);
      if (item) openPreviewModal(item.title, `Approved Unit Training Notice • ${item.trainingDate}`, item.url);
    });
  });

  // Live filter inside individual member picker
  const memberSearch = document.getElementById('hq-member-search');
  if (memberSearch) {
    memberSearch.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      container.querySelectorAll('.hq-member-item').forEach(lbl => {
        lbl.classList.toggle('hidden', q && !lbl.dataset.searchText.includes(q));
      });
    });
  }

  const cancelEditBtn = document.getElementById('hq-cancel-edit');
  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => {
      state.editingHqId = null;
      renderScheduleAndHq(container);
    });
  }

  const hqForm = document.getElementById('hq-activity-form');
  if (hqForm) {
    hqForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const assignedSquads = Array.from(container.querySelectorAll('.hq-squad-chk:checked')).map(c => c.value);
      const assignedMembers = Array.from(container.querySelectorAll('.hq-member-chk:checked')).map(c => ({
        email: c.value,
        label: c.dataset.memberLabel
      }));

      // Build readable summary fallback
      const parts = [];
      if (assignedSquads.length > 0) parts.push(assignedSquads.join(', '));
      if (assignedMembers.length > 0) parts.push(`${assignedMembers.length} individual(s)`);
      const audienceSummary = parts.length > 0 ? parts.join(' + ') : 'All Unit';

      const payload = {
        title: document.getElementById('hq-title').value.trim(),
        date: document.getElementById('hq-date').value,
        venue: document.getElementById('hq-venue').value.trim(),
        link: document.getElementById('hq-link').value.trim(),
        details: document.getElementById('hq-details').value.trim(),
        assignedSquads: assignedSquads.length > 0 || assignedMembers.length > 0 ? assignedSquads : ['All Unit'],
        assignedMembers,
        audience: audienceSummary,
        updatedAt: serverTimestamp()
      };

      if (state.editingHqId) {
        await updateDoc(doc(db, 'hqActivities', state.editingHqId), payload);
        state.editingHqId = null;
        showToast('HQ activity updated.', 'success');
      } else {
        await addDoc(collection(db, 'hqActivities'), {
          ...payload,
          createdBy: formatRankName(state.currentUserProfile),
          createdAt: serverTimestamp()
        });
        showToast('HQ activity published.', 'success');
      }
      hqForm.reset();
    });
  }

  container.querySelectorAll('.edit-hq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.editingHqId = btn.dataset.editHq;
      renderScheduleAndHq(container);
      document.getElementById('hq-form-details')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  container.querySelectorAll('.hq-link-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allHqActivities.find(x => x.id === btn.dataset.hqLink);
      if (item && item.link) openPreviewModal(item.title, `HQ Activity • ${item.date} • ${item.audience || ''}`, item.link);
    });
  });

  container.querySelectorAll('.del-hq-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this HQ activity?', { title: 'Delete HQ Activity', confirmText: 'Delete', danger: true })) {
        if (state.editingHqId === btn.dataset.delHq) state.editingHqId = null;
        await deleteDoc(doc(db, 'hqActivities', btn.dataset.delHq));
        showToast('HQ activity deleted.', 'info');
      }
    });
  });
}
