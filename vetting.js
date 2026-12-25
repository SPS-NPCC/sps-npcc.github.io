import { doc, addDoc, updateDoc, deleteDoc, collection, arrayUnion, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, isPastDate, renderCountdownBadge, openPreviewModal, getDomainLabel, formatDate, showConfirm, formatRankName, showToast } from "./core.js";

const UTN_CHECKLIST = [
  { key: 'attire_timings', label: 'Attire & reporting timings accurate' },
  { key: 'safety_wet', label: 'Safety & wet weather plan checked' },
  { key: 'ic_squads', label: 'ICs & squad allocations verified' }
];

const LP_CHECKLIST = [
  { key: 'wet_weather', label: 'Wet weather plan included' },
  { key: 'safety_logistics', label: 'Safety & logistics checked' },
  { key: 'timings_flow', label: 'Timings & lesson flow clear' }
];

function nowLabel() {
  return new Date().toLocaleString('en-SG', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
}

function formatTrainingHeader(dateStr) {
  if (!dateStr) return 'Training — Date TBD';
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return `Training — ${dateStr}`;
  const formatted = d.toLocaleDateString('en-SG', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  });
  return `Training — ${formatted}`;
}

function getNextUTNNumber(trainingDate) {
  const dated = (state.allTrainingNotices || [])
    .filter(n => n.trainingDate)
    .map(n => n.trainingDate)
    .sort();
  if (!trainingDate) return dated.length + 1;
  // Insert position chronologically among existing UTNs (deduping same date)
  const earlier = dated.filter(d => d < trainingDate).length;
  return earlier + 1;
}

function getUTNLabel(item) {
  if (item && item.title) return item.title;
  const num = item?.trainingNumber || getNextUTNNumber(item?.trainingDate);
  return `Unit Training #${num}`;
}

function groupByTrainingDate(items, descending = false) {
  const map = new Map();
  items.forEach(item => {
    const key = item.trainingDate || 'No Date';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  });
  const keys = Array.from(map.keys()).sort((a, b) =>
    descending ? b.localeCompare(a) : a.localeCompare(b)
  );
  return keys.map(date => ({ date, items: map.get(date) }));
}

function renderUTNStepper(item) {
  const st = item.status || 'Pending CI Vetting';
  const isRev = st === 'Revisions Needed';
  const step1Done = true;
  const step2Done = st === 'Pending TO Approval' || st === 'Approved';
  const step3Done = st === 'Approved';

  const dotClass = (done, active, err) => {
    if (err) return 'bg-red-600 text-white border-red-600';
    if (done) return 'bg-emerald-600 text-white border-emerald-600';
    if (active) return 'bg-amber-400 text-navy-900 border-amber-500';
    return 'bg-white text-slate-400 border-slate-300';
  };

  return `
    <div class="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 shrink-0">
          <span class="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-bold ${dotClass(step1Done && !isRev, false, isRev)}">
            ${isRev ? '!' : '✓'}
          </span>
          <div class="leading-tight">
            <div class="text-[11px] font-bold text-navy-900">CL Submitted</div>
            <div class="text-[10px] text-slate-500">v${item.revisionCount || 1}</div>
          </div>
        </div>

        <div class="flex-1 h-0.5 ${step2Done ? 'bg-emerald-500' : isRev ? 'bg-red-300' : 'bg-slate-300'}"></div>

        <div class="flex items-center gap-2 shrink-0">
          <span class="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-bold ${dotClass(step2Done, st === 'Pending CI Vetting', false)}">
            ${step2Done ? '✓' : '2'}
          </span>
          <div class="leading-tight">
            <div class="text-[11px] font-bold ${step2Done ? 'text-navy-900' : 'text-slate-600'}">CI Vetted</div>
            <div class="text-[10px] text-slate-500">${item.vettedBy ? escapeHtml(item.vettedBy) : (st === 'Pending CI Vetting' ? 'Not Yet Vetted' : 'Pending')}</div>
          </div>
        </div>

        <div class="flex-1 h-0.5 ${step3Done ? 'bg-emerald-500' : 'bg-slate-300'}"></div>

        <div class="flex items-center gap-2 shrink-0">
          <span class="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-bold ${dotClass(step3Done, st === 'Pending TO Approval', false)}">
            ${step3Done ? '✓' : '3'}
          </span>
          <div class="leading-tight">
            <div class="text-[11px] font-bold ${step3Done ? 'text-emerald-800' : 'text-slate-600'}">TO Approved</div>
            <div class="text-[10px] text-slate-500">${item.approvedBy ? escapeHtml(item.approvedBy) : (st === 'Pending TO Approval' ? 'Awaiting TO' : 'Waiting for CI')}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderRevisionThread(item) {
  const history = Array.isArray(item.revisionHistory) ? [...item.revisionHistory] : [];

  if (history.length === 0) {
    if (item.ciFeedback) {
      history.push({ authorName: item.vettedBy || 'CI', authorRole: 'CI', action: 'Vetting Note', text: item.ciFeedback, dateLabel: '' });
    }
    if (item.toFeedback) {
      history.push({ authorName: item.approvedBy || 'TO', authorRole: 'TO', action: 'TO Note', text: item.toFeedback, dateLabel: '' });
    }
  }

  if (history.length === 0) return '';

  const rolePill = (role) => {
    if (role === 'TO') return 'bg-purple-900 text-gold-400';
    if (role === 'HO') return 'bg-navy-900 text-gold-400';
    if (role === 'CI') return 'bg-blue-700 text-white';
    return 'bg-slate-200 text-slate-700';
  };

  return `
    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
      <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Revision & Vetting Thread (${history.length})</div>
      <div class="space-y-2 max-h-52 overflow-y-auto pr-1">
        ${history.map(entry => `
          <div class="bg-white border border-slate-200/80 rounded-lg p-2.5">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded ${rolePill(entry.authorRole)}">${escapeHtml(entry.authorRole || 'Unit')}</span>
                <span class="text-xs font-semibold text-navy-900">${escapeHtml(entry.authorName || '')}</span>
                <span class="text-[11px] font-medium text-navy-700">• ${escapeHtml(entry.action || 'Update')}</span>
              </div>
              ${entry.dateLabel ? `<span class="text-[10px] text-slate-400">${escapeHtml(entry.dateLabel)}</span>` : ''}
            </div>
            ${entry.text ? `<p class="text-xs text-slate-700 mt-1 whitespace-pre-line">${escapeHtml(entry.text)}</p>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderChecklist(collectionName, item, checklistDef, editable) {
  const checkedMap = item.checklist || {};
  const checkedCount = checklistDef.filter(c => checkedMap[c.key]).length;

  return `
    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-bold text-slate-600 uppercase">Vetting Checklist</span>
        <span class="text-[11px] font-semibold ${checkedCount === checklistDef.length ? 'text-emerald-700' : 'text-slate-400'}">${checkedCount}/${checklistDef.length} checked</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        ${checklistDef.map(c => `
          <label class="flex items-center gap-2 text-xs ${editable ? 'cursor-pointer text-slate-700' : 'text-slate-500'}">
            <input
              type="checkbox"
              data-chk-col="${collectionName}"
              data-chk-id="${item.id}"
              data-chk-key="${c.key}"
              class="vet-chk rounded border-slate-300 text-navy-800"
              ${checkedMap[c.key] ? 'checked' : ''}
              ${editable ? '' : 'disabled'}
            />
            <span>${escapeHtml(c.label)}</span>
          </label>
        `).join('')}
      </div>
    </div>
  `;
}

function bindChecklistListeners(container, itemsByCol) {
  container.querySelectorAll('.vet-chk').forEach(chk => {
    chk.addEventListener('change', async () => {
      const col = chk.dataset.chkCol;
      const id = chk.dataset.chkId;
      const key = chk.dataset.chkKey;
      const item = (itemsByCol[col] || []).find(x => x.id === id);
      const updated = { ...(item?.checklist || {}), [key]: chk.checked };
      await updateDoc(doc(db, col, id), {
        checklist: updated,
        updatedAt: serverTimestamp()
      });
    });
  });
}

// ==========================================
// CL SUBMISSIONS HUB (UTN & LESSON PLANS)
// ==========================================
export function renderSubmissionsHub(container) {
  container.innerHTML = `
    <div class="space-y-5">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">Cadet Leader Submissions</h2>
          <p class="text-xs text-slate-500">Submit Unit Training Notices (CI → TO approval) or Lesson Plans (CI vetting), grouped by training date.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 p-1 rounded-xl">
            <button data-sub="utn" class="sub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.submissionSubTab === 'utn' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Unit Training Notices</button>
            <button data-sub="lp" class="sub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.submissionSubTab === 'lp' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Lesson Plans</button>
            <button data-sub="minutes" class="sub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.submissionSubTab === 'minutes' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Debrief Minutes</button>
          </div>
          <button id="sub-arch-toggle" class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            state.submissionArchive ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
          }">${state.submissionArchive ? 'Showing: Past Archive' : 'Showing: Upcoming'}</button>
        </div>
      </div>
      <div id="submissions-body"></div>
    </div>
  `;

  container.querySelectorAll('.sub-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      state.submissionSubTab = btn.dataset.sub;
      renderSubmissionsHub(container);
    });
  });

  document.getElementById('sub-arch-toggle').addEventListener('click', () => {
    state.submissionArchive = !state.submissionArchive;
    renderSubmissionsHub(container);
  });

  const bodyEl = document.getElementById('submissions-body');
  if (state.submissionSubTab === 'utn') renderSubmitUTN(bodyEl);
  else if (state.submissionSubTab === 'lp') renderSubmitLessonPlans(bodyEl);
  else renderSubmitDebriefMinutes(bodyEl);
}

function renderSubmitUTN(container) {
  const statusBadge = {
    'Pending CI Vetting': 'bg-amber-100 text-amber-800',
    'Pending TO Approval': 'bg-blue-100 text-blue-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const list = state.allTrainingNotices.filter(n =>
    state.submissionArchive ? isPastDate(n.trainingDate) : !isPastDate(n.trainingDate)
  );
  const groups = groupByTrainingDate(list, state.submissionArchive);

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
        <h3 class="text-base font-bold text-navy-900">Submit Unit Training Notice</h3>
        <p class="text-xs text-slate-500 mt-0.5 mb-4">Workflow: <strong>CL → CI Vetting → TO Approval → Published</strong>.</p>
        <form id="utn-submit-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Training Date</label>
            <input type="date" id="utn-date" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            <p id="utn-auto-label" class="text-[11px] text-slate-500 mt-1">Auto-label: <strong class="text-navy-900">Unit Training #${getNextUTNNumber('')}</strong></p>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Custom Label (Optional)</label>
            <input type="text" id="utn-title" placeholder="Leave blank for Unit Training #N" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Google Doc Link (One-Page UTN)</label>
            <input type="url" id="utn-url" required placeholder="https://docs.google.com/document/d/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Remarks for CI / TO (Optional)</label>
            <textarea id="utn-notes" rows="2" placeholder="e.g. Attire updated to PT kit" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700"></textarea>
          </div>
          <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
            Submit for CI Vetting
          </button>
        </form>
      </div>

      <div class="lg:col-span-2 space-y-6">
        ${groups.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.submissionArchive ? 'archived' : 'upcoming'} Unit Training Notices.</p>
          </div>
        ` : groups.map(grp => `
          <div class="space-y-3">
            <div class="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <h3 class="text-sm font-extrabold text-navy-900 uppercase tracking-wide">${escapeHtml(formatTrainingHeader(grp.date))}</h3>
              <span class="text-[11px] font-semibold text-slate-500">${grp.items.length} notice${grp.items.length > 1 ? 's' : ''}</span>
            </div>

            ${grp.items.map(n => {
              const canSelfDelete = n.submittedByEmail === state.currentUserProfile.email && n.status === 'Pending CI Vetting';
              return `
                <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-3">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[n.status] || statusBadge['Pending CI Vetting']}">${escapeHtml(n.status)}</span>
                        ${renderCountdownBadge(n.trainingDate, n.status)}
                        <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">v${n.revisionCount || 1}</span>
                      </div>
                      <h4 class="font-bold text-navy-900 text-base mt-1.5">${escapeHtml(getUTNLabel(n))}</h4>
                      <p class="text-xs text-slate-500">Submitted by ${escapeHtml(n.submittedByName)}</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <button data-utn-preview="${n.id}" class="utn-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition">
                        Preview Doc
                      </button>
                      ${canSelfDelete ? `<button data-cl-del-utn="${n.id}" class="cl-del-utn-btn text-xs text-red-600 hover:underline font-medium px-1.5">Delete Draft</button>` : ''}
                    </div>
                  </div>

                  ${renderUTNStepper(n)}
                  ${renderRevisionThread(n)}

                  ${(n.status === 'Revisions Needed' || n.status === 'Pending CI Vetting') ? `
                    <form data-utn-edit="${n.id}" class="utn-edit-form bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                      <label class="block text-[11px] font-bold text-slate-700 uppercase">Update Google Doc Link / Revision Note${n.status === 'Revisions Needed' ? ' & Resubmit' : ''}</label>
                      <input type="url" required value="${escapeHtml(n.url)}" class="utn-edit-url w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                      <input type="text" placeholder="Summary of changes made (optional)" class="utn-edit-notes w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                      <button type="submit" class="text-xs bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-1.5 rounded-lg transition">
                        ${n.status === 'Revisions Needed' ? 'Save & Resubmit (v' + ((n.revisionCount || 1) + 1) + ')' : 'Update Link'}
                      </button>
                    </form>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const utnDateInput = document.getElementById('utn-date');
  const utnAutoLabel = document.getElementById('utn-auto-label');
  if (utnDateInput && utnAutoLabel) {
    utnDateInput.addEventListener('change', () => {
      const nextNum = getNextUTNNumber(utnDateInput.value);
      utnAutoLabel.innerHTML = `Auto-label: <strong class="text-navy-900">Unit Training #${nextNum}</strong>`;
    });
  }

  document.getElementById('utn-submit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const trainingDate = document.getElementById('utn-date').value;
    const rawTitle = document.getElementById('utn-title').value.trim();
    const trainingNumber = getNextUTNNumber(trainingDate);
    const title = rawTitle || `Unit Training #${trainingNumber}`;
    const notes = document.getElementById('utn-notes').value.trim();
    const submitter = formatRankName(state.currentUserProfile);
    await addDoc(collection(db, 'trainingNotices'), {
      title,
      trainingNumber,
      trainingDate,
      url: document.getElementById('utn-url').value.trim(),
      notes,
      status: 'Pending CI Vetting',
      revisionCount: 1,
      checklist: {},
      revisionHistory: [{
        authorName: submitter,
        authorRole: state.activeRoleView,
        action: 'Submitted v1',
        text: notes || 'Initial training notice submitted.',
        dateLabel: nowLabel()
      }],
      ciFeedback: '',
      vettedBy: '',
      toFeedback: '',
      approvedBy: '',
      submittedByEmail: state.currentUserProfile.email,
      submittedByName: submitter,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
    showToast('UTN submitted for CI vetting.', 'success');
  });

  container.querySelectorAll('.utn-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allTrainingNotices.find(x => x.id === btn.dataset.utnPreview);
      if (item) openPreviewModal(item.title, `Unit Training Notice • ${item.trainingDate} • By ${item.submittedByName}`, item.url);
    });
  });

  container.querySelectorAll('.cl-del-utn-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this draft Unit Training Notice?', { title: 'Delete Draft UTN', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'trainingNotices', btn.dataset.clDelUtn));
        showToast('Draft UTN deleted.', 'info');
      }
    });
  });

  container.querySelectorAll('.utn-edit-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = form.dataset.utnEdit;
      const item = state.allTrainingNotices.find(x => x.id === id);
      const isResubmit = item?.status === 'Revisions Needed';
      const nextRev = isResubmit ? (item.revisionCount || 1) + 1 : (item?.revisionCount || 1);
      const changeNote = form.querySelector('.utn-edit-notes').value.trim();

      await updateDoc(doc(db, 'trainingNotices', id), {
        url: form.querySelector('.utn-edit-url').value.trim(),
        notes: changeNote || item?.notes || '',
        status: 'Pending CI Vetting',
        revisionCount: nextRev,
        revisionHistory: arrayUnion({
          authorName: formatRankName(state.currentUserProfile),
          authorRole: state.activeRoleView,
          action: isResubmit ? `Resubmitted v${nextRev}` : 'Updated Link',
          text: changeNote || 'Updated Google Doc link.',
          dateLabel: nowLabel()
        }),
        updatedAt: serverTimestamp()
      });
    });
  });
}

function renderSubmitLessonPlans(container) {
  const statusBadge = {
    'Pending': 'bg-amber-100 text-amber-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const list = state.allLessonPlans.filter(lp =>
    state.submissionArchive ? isPastDate(lp.trainingDate) : !isPastDate(lp.trainingDate)
  );
  const groups = groupByTrainingDate(list, state.submissionArchive);

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
        <h3 class="text-base font-bold text-navy-900">Submit Lesson Plan</h3>
        <p class="text-xs text-slate-500 mt-0.5 mb-4">Submit your Google Drive lesson plan for CI vetting.</p>
        <form id="lp-submit-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Lesson / Training Title</label>
            <input type="text" id="lp-title" required placeholder="e.g. Sec 1 Foot Drills Lesson 3" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Training Date</label>
              <input type="date" id="lp-date" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Target Squad</label>
              <select id="lp-squad" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
                <option value="Sec 1">Sec 1</option>
                <option value="Sec 2">Sec 2</option>
                <option value="Sec 3">Sec 3</option>
                <option value="Combined">Combined Unit</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Google Drive Link</label>
            <input type="url" id="lp-url" required placeholder="https://docs.google.com/document/d/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Notes for Vetting CI (Optional)</label>
            <textarea id="lp-notes" rows="2" placeholder="Any logistics or safety notes..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700"></textarea>
          </div>
          <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
            Submit for Vetting
          </button>
        </form>
      </div>

      <div class="lg:col-span-2 space-y-6">
        ${groups.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.submissionArchive ? 'archived' : 'upcoming'} lesson plans.</p>
          </div>
        ` : groups.map(grp => `
          <div class="space-y-3">
            <div class="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <h3 class="text-sm font-extrabold text-navy-900 uppercase tracking-wide">${escapeHtml(formatTrainingHeader(grp.date))}</h3>
              <span class="text-[11px] font-semibold text-slate-500">${grp.items.length} lesson plan${grp.items.length > 1 ? 's' : ''}</span>
            </div>

            ${grp.items.map(lp => {
              const canSelfDelete = lp.submittedByEmail === state.currentUserProfile.email && lp.status === 'Pending';
              return `
                <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-3">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[lp.status] || statusBadge.Pending}">${escapeHtml(lp.status)}</span>
                        <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800">${escapeHtml(lp.squad)}</span>
                        ${renderCountdownBadge(lp.trainingDate, lp.status)}
                        <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">v${lp.revisionCount || 1}</span>
                      </div>
                      <h4 class="font-bold text-navy-900 text-base mt-1.5">${escapeHtml(lp.title)}</h4>
                      <p class="text-xs text-slate-500">Submitted by ${escapeHtml(lp.submittedByName)}</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <button data-lp-preview="${lp.id}" class="lp-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition">
                        Preview Doc
                      </button>
                      ${canSelfDelete ? `<button data-cl-del-lp="${lp.id}" class="cl-del-lp-btn text-xs text-red-600 hover:underline font-medium px-1.5">Delete Draft</button>` : ''}
                    </div>
                  </div>

                  ${renderRevisionThread(lp)}

                  ${(lp.status === 'Revisions Needed' || lp.status === 'Pending') ? `
                    <form data-lp-edit="${lp.id}" class="lp-edit-form bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                      <label class="block text-[11px] font-bold text-slate-700 uppercase">Update Drive Link / Revision Note${lp.status === 'Revisions Needed' ? ' & Resubmit' : ''}</label>
                      <input type="url" required value="${escapeHtml(lp.url)}" class="lp-edit-url w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                      <input type="text" placeholder="Summary of changes made (optional)" class="lp-edit-notes w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                      <button type="submit" class="text-xs bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-1.5 rounded-lg transition">
                        ${lp.status === 'Revisions Needed' ? 'Save & Resubmit (v' + ((lp.revisionCount || 1) + 1) + ')' : 'Update Link'}
                      </button>
                    </form>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('lp-submit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const notes = document.getElementById('lp-notes').value.trim();
    const submitter = formatRankName(state.currentUserProfile);
    await addDoc(collection(db, 'lessonPlans'), {
      title: document.getElementById('lp-title').value.trim(),
      trainingDate: document.getElementById('lp-date').value,
      squad: document.getElementById('lp-squad').value,
      url: document.getElementById('lp-url').value.trim(),
      notes,
      status: 'Pending',
      revisionCount: 1,
      checklist: {},
      revisionHistory: [{
        authorName: submitter,
        authorRole: state.activeRoleView,
        action: 'Submitted v1',
        text: notes || 'Initial lesson plan submitted.',
        dateLabel: nowLabel()
      }],
      ciFeedback: '',
      vettedBy: '',
      submittedByEmail: state.currentUserProfile.email,
      submittedByName: submitter,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
    showToast('Lesson plan submitted for CI vetting.', 'success');
  });

  container.querySelectorAll('.lp-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lp = state.allLessonPlans.find(x => x.id === btn.dataset.lpPreview);
      if (lp) openPreviewModal(lp.title, `${lp.squad} • Training ${lp.trainingDate} • By ${lp.submittedByName}`, lp.url);
    });
  });

  container.querySelectorAll('.cl-del-lp-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this draft lesson plan?', { title: 'Delete Draft Lesson Plan', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'lessonPlans', btn.dataset.clDelLp));
        showToast('Draft lesson plan deleted.', 'info');
      }
    });
  });

  container.querySelectorAll('.lp-edit-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = form.dataset.lpEdit;
      const item = state.allLessonPlans.find(x => x.id === id);
      const isResubmit = item?.status === 'Revisions Needed';
      const nextRev = isResubmit ? (item.revisionCount || 1) + 1 : (item?.revisionCount || 1);
      const changeNote = form.querySelector('.lp-edit-notes').value.trim();

      await updateDoc(doc(db, 'lessonPlans', id), {
        url: form.querySelector('.lp-edit-url').value.trim(),
        notes: changeNote || item?.notes || '',
        status: 'Pending',
        revisionCount: nextRev,
        revisionHistory: arrayUnion({
          authorName: formatRankName(state.currentUserProfile),
          authorRole: state.activeRoleView,
          action: isResubmit ? `Resubmitted v${nextRev}` : 'Updated Link',
          text: changeNote || 'Updated Google Drive link.',
          dateLabel: nowLabel()
        }),
        updatedAt: serverTimestamp()
      });
    });
  });
}

// ==========================================
// VETTING & APPROVALS HUB (TO / HO / CI)
// ==========================================
export function renderVettingHub(container) {
  const pendingUTNs = state.allTrainingNotices.filter(n => !isPastDate(n.trainingDate) && (n.status === 'Pending CI Vetting' || n.status === 'Pending TO Approval')).length;
  const pendingLPs = state.allLessonPlans.filter(l => !isPastDate(l.trainingDate) && l.status === 'Pending').length;
  const pendingLinks = state.allResources.filter(r => r.status === 'Pending Vetting').length;
  const pendingMinutes = state.allDebriefMinutes.filter(m => !isPastDate(m.trainingDate) && m.status === 'Pending CI Approval').length;

  container.innerHTML = `
    <div class="space-y-5">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">Vetting & Approvals Queue</h2>
          <p class="text-xs text-slate-500">
            ${state.activeRoleView === 'TO'
              ? 'Full visibility across all UTNs & Lesson Plans — including items still awaiting CI vetting.'
              : state.activeRoleView === 'HO'
                ? 'Full unit oversight — review all submissions or step in to vet UTNs, Lesson Plans, and External Links.'
                : 'UTNs (CI → TO), Lesson Plans (CI), and External Hard Skills Links (CI+).'}
          </p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 p-1 rounded-xl flex-wrap">
            <button data-vsub="utn" class="vsub-toggle px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              state.vettingSubTab === 'utn' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">UTNs (${pendingUTNs})</button>
            <button data-vsub="lp" class="vsub-toggle px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              state.vettingSubTab === 'lp' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Lesson Plans (${pendingLPs})</button>
            <button data-vsub="links" class="vsub-toggle px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              state.vettingSubTab === 'links' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">External Links (${pendingLinks})</button>
            <button data-vsub="minutes" class="vsub-toggle px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              state.vettingSubTab === 'minutes' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Debrief Minutes (${pendingMinutes})</button>
          </div>
          ${state.vettingSubTab !== 'links' ? `
            <button id="vet-arch-toggle" class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              state.vettingArchive ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
            }">${state.vettingArchive ? 'Showing: Past Archive' : 'Showing: Upcoming'}</button>
          ` : ''}
        </div>
      </div>
      <div id="vetting-body"></div>
    </div>
  `;

  container.querySelectorAll('.vsub-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      state.vettingSubTab = btn.dataset.vsub;
      renderVettingHub(container);
    });
  });

  const archBtn = document.getElementById('vet-arch-toggle');
  if (archBtn) {
    archBtn.addEventListener('click', () => {
      state.vettingArchive = !state.vettingArchive;
      renderVettingHub(container);
    });
  }

  const bodyEl = document.getElementById('vetting-body');
  if (state.vettingSubTab === 'utn') renderUTNVetting(bodyEl);
  else if (state.vettingSubTab === 'lp') renderLessonPlanVetting(bodyEl);
  else if (state.vettingSubTab === 'minutes') renderDebriefMinutesVetting(bodyEl);
  else renderExternalLinksVetting(bodyEl);
}

function renderExternalLinksVetting(container) {
  const statusBadge = {
    'Pending Vetting': 'bg-amber-100 text-amber-800',
    'Approved': 'bg-emerald-100 text-emerald-800',
    'Rejected': 'bg-red-100 text-red-700'
  };

  const externalItems = state.allResources.filter(r => r.isExternal || r.status === 'Pending Vetting' || r.status === 'Rejected');
  const filtered = externalItems.filter(r => {
    const st = r.status || 'Approved';
    return state.linkFilter === 'All' || st === state.linkFilter;
  });

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex gap-1.5 flex-wrap">
        ${['Pending Vetting', 'Approved', 'Rejected', 'All'].map(st => `
          <button data-linkfilter="${st}" class="linkfilter-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            state.linkFilter === st ? 'bg-navy-900 text-gold-400' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }">${st}</button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No external Hard Skills links in "${escapeHtml(state.linkFilter)}".</p>
          <p class="text-xs text-slate-400 mt-1">Google Drive links are auto-approved. YouTube and external websites submitted by CLs appear here for vetting.</p>
        </div>
      ` : filtered.map(r => {
        const st = r.status || 'Approved';
        return `
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[st] || statusBadge['Pending Vetting']}">${escapeHtml(st)}</span>
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800">${escapeHtml(r.category)}</span>
                  <span class="text-[11px] text-slate-500">Source: <strong>${escapeHtml(getDomainLabel(r.url))}</strong></span>
                  <span class="text-[11px] text-slate-400">${formatDate(r.createdAt)}</span>
                </div>
                <h4 class="font-bold text-navy-900 text-lg mt-1.5">${escapeHtml(r.title)}</h4>
                <p class="text-xs text-slate-500">Submitted by <strong>${escapeHtml(r.addedByName || 'CL')}</strong></p>
                <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="text-xs text-blue-700 hover:underline break-all mt-1 inline-block">${escapeHtml(r.url)}</a>
                ${r.description ? `<p class="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">${escapeHtml(r.description)}</p>` : ''}
              </div>

              <div class="flex items-center gap-2 shrink-0">
                <button data-link-preview="${r.id}" class="link-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition">
                  Preview
                </button>
                <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="text-xs border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold px-3 py-2 rounded-lg transition">
                  Open Site ↗
                </a>
                <button data-del-link="${r.id}" class="del-link-btn text-xs text-red-500 hover:underline px-2">Delete</button>
              </div>
            </div>

            <div class="border-t border-slate-100 pt-4 space-y-3">
              <label class="block text-xs font-semibold text-slate-700">Vetting Note (Visible to CL if rejected)</label>
              <input type="text" id="link-note-${r.id}" value="${escapeHtml(r.vettingNote || '')}" placeholder="e.g. Verified accurate / Broken link / Inappropriate ads..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700" />
              <div class="flex flex-wrap gap-2">
                <button data-link-id="${r.id}" data-link-status="Approved" class="link-vet-btn bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                  ✓ Approve & Publish to Cadets
                </button>
                <button data-link-id="${r.id}" data-link-status="Rejected" class="link-vet-btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                  ✕ Reject Link
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('.linkfilter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.linkFilter = btn.dataset.linkfilter;
      renderExternalLinksVetting(container);
    });
  });

  container.querySelectorAll('.link-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allResources.find(x => x.id === btn.dataset.linkPreview);
      if (item) openPreviewModal(item.title, `${item.category} • ${getDomainLabel(item.url)} • By ${item.addedByName || 'CL'}`, item.url);
    });
  });

  container.querySelectorAll('.link-vet-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.linkId;
      const noteEl = document.getElementById(`link-note-${id}`);
      await updateDoc(doc(db, 'resources', id), {
        status: btn.dataset.linkStatus,
        vettingNote: noteEl ? noteEl.value.trim() : '',
        vettedBy: formatRankName(state.currentUserProfile),
        updatedAt: serverTimestamp()
      });
      showToast(`External link marked as ${btn.dataset.linkStatus}.`, btn.dataset.linkStatus === 'Approved' ? 'success' : 'info');
    });
  });

  container.querySelectorAll('.del-link-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this resource permanently?', { title: 'Delete External Link', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'resources', btn.dataset.delLink));
        showToast('External link deleted.', 'info');
      }
    });
  });
}

function renderUTNVetting(container) {
  const isTO = state.activeRoleView === 'TO';
  const canCIVet = ['CI', 'HO', 'TO'].includes(state.activeRoleView);
  const statusBadge = {
    'Pending CI Vetting': 'bg-amber-100 text-amber-800',
    'Pending TO Approval': 'bg-blue-100 text-blue-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const scoped = state.allTrainingNotices.filter(n =>
    state.vettingArchive ? isPastDate(n.trainingDate) : !isPastDate(n.trainingDate)
  );
  const countCI = scoped.filter(n => n.status === 'Pending CI Vetting').length;
  const countTO = scoped.filter(n => n.status === 'Pending TO Approval').length;
  const countRev = scoped.filter(n => n.status === 'Revisions Needed').length;
  const countApp = scoped.filter(n => n.status === 'Approved').length;

  const filtered = scoped.filter(n => state.utnFilter === 'All' || n.status === state.utnFilter);
  const groups = groupByTrainingDate(filtered, state.vettingArchive);

  container.innerHTML = `
    <div class="space-y-5">
      <!-- Pipeline Status Summary Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button data-utnfilter="Pending CI Vetting" class="utnfilter-btn text-left rounded-xl p-3 border transition ${
          state.utnFilter === 'Pending CI Vetting' ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold text-amber-800 uppercase">Awaiting CI Vetting</div>
          <div class="text-xl font-extrabold text-navy-900 mt-0.5">${countCI}</div>
        </button>
        <button data-utnfilter="Pending TO Approval" class="utnfilter-btn text-left rounded-xl p-3 border transition ${
          state.utnFilter === 'Pending TO Approval' ? 'bg-blue-50 border-blue-400 ring-1 ring-blue-300' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold text-blue-800 uppercase">Ready for TO Approval</div>
          <div class="text-xl font-extrabold text-navy-900 mt-0.5">${countTO}</div>
        </button>
        <button data-utnfilter="Revisions Needed" class="utnfilter-btn text-left rounded-xl p-3 border transition ${
          state.utnFilter === 'Revisions Needed' ? 'bg-red-50 border-red-400 ring-1 ring-red-300' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold text-red-700 uppercase">With CL (Revisions)</div>
          <div class="text-xl font-extrabold text-navy-900 mt-0.5">${countRev}</div>
        </button>
        <button data-utnfilter="All" class="utnfilter-btn text-left rounded-xl p-3 border transition ${
          state.utnFilter === 'All' ? 'bg-navy-900 text-white border-navy-900' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold uppercase ${state.utnFilter === 'All' ? 'text-gold-400' : 'text-emerald-700'}">All (${countApp} Approved)</div>
          <div class="text-xl font-extrabold mt-0.5">${scoped.length}</div>
        </button>
      </div>

      ${groups.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <p class="text-sm font-semibold text-slate-600">No Unit Training Notices in "${escapeHtml(state.utnFilter)}".</p>
          ${state.utnFilter === 'Pending TO Approval' && countCI > 0 ? `
            <p class="text-xs text-amber-800">There ${countCI === 1 ? 'is' : 'are'} <strong>${countCI} UTN${countCI > 1 ? 's' : ''}</strong> submitted by CLs that CIs have not vetted yet.</p>
            <button data-utnfilter="Pending CI Vetting" class="utnfilter-btn mt-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
              View ${countCI} UTN${countCI > 1 ? 's' : ''} Awaiting CI Vetting →
            </button>
          ` : ''}
        </div>
      ` : groups.map(grp => `
        <div class="space-y-3">
          <div class="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <h3 class="text-sm font-extrabold text-navy-900 uppercase tracking-wide">${escapeHtml(formatTrainingHeader(grp.date))}</h3>
            <span class="text-[11px] font-semibold text-slate-500">${grp.items.length} notice${grp.items.length > 1 ? 's' : ''}</span>
          </div>

          ${grp.items.map(n => `
            <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[n.status] || statusBadge['Pending CI Vetting']}">${escapeHtml(n.status)}</span>
                    ${renderCountdownBadge(n.trainingDate, n.status)}
                    <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">v${n.revisionCount || 1}</span>
                  </div>
                  <h4 class="font-bold text-navy-900 text-lg mt-1.5">${escapeHtml(getUTNLabel(n))}</h4>
                  <p class="text-xs text-slate-500">Submitted by <strong>${escapeHtml(n.submittedByName)}</strong></p>
                </div>

                <div class="flex items-center gap-2">
                  <button data-utn-vpreview="${n.id}" class="utn-vpreview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                    Preview Doc
                  </button>
                  ${['TO', 'HO'].includes(state.activeRoleView) ? `<button data-del-utn="${n.id}" class="del-utn-btn text-xs text-red-500 hover:underline px-2">Delete</button>` : ''}
                </div>
              </div>

              ${renderUTNStepper(n)}
              ${renderChecklist('trainingNotices', n, UTN_CHECKLIST, true)}
              ${renderRevisionThread(n)}

              ${isTO && n.status === 'Pending CI Vetting' ? `
                <div class="bg-amber-50 border border-amber-300 text-amber-900 text-xs rounded-xl px-3.5 py-2.5">
                  <strong>⏳ Awaiting CI Vetting:</strong> CIs have not vetted this UTN yet. You can wait for CI vetting or override and approve directly below.
                </div>
              ` : ''}

              ${canCIVet && !isTO ? `
                <div class="border-t border-slate-100 pt-4 space-y-3">
                  <label class="block text-xs font-semibold text-slate-700">${state.activeRoleView === 'HO' ? 'HO Vetting / Oversight Comment' : 'CI Vetting Comment'}</label>
                  <textarea id="utn-cifb-${n.id}" rows="2" placeholder="Write feedback or confirmation before forwarding to TO..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700"></textarea>
                  <div class="flex flex-wrap gap-2">
                    <button data-utn-ci-id="${n.id}" data-utn-status="Pending TO Approval" class="utn-ci-btn bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      ✓ Vet & Forward to TO
                    </button>
                    <button data-utn-ci-id="${n.id}" data-utn-status="Revisions Needed" class="utn-ci-btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      ↺ Request Revisions from CL
                    </button>
                  </div>
                </div>
              ` : ''}

              ${isTO ? `
                <div class="border-t border-slate-100 pt-4 space-y-3">
                  <label class="block text-xs font-semibold text-slate-700">TO Approval Comment</label>
                  <textarea id="utn-tofb-${n.id}" rows="2" placeholder="Optional remarks (Approving publishes this Google Doc to the Schedule tab)..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700"></textarea>
                  <div class="flex flex-wrap gap-2">
                    <button data-utn-to-id="${n.id}" data-utn-status="Approved" class="utn-to-btn bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      ✓ Approve & Publish to Schedule
                    </button>
                    <button data-utn-to-id="${n.id}" data-utn-status="Revisions Needed" class="utn-to-btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      ↺ Request Revisions
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      `).join('')}
    </div>
  `;

  bindChecklistListeners(container, { trainingNotices: state.allTrainingNotices });

  container.querySelectorAll('.utnfilter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.utnFilter = btn.dataset.utnfilter;
      renderUTNVetting(container);
    });
  });

  container.querySelectorAll('.utn-vpreview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allTrainingNotices.find(x => x.id === btn.dataset.utnVpreview);
      if (item) openPreviewModal(item.title, `Unit Training Notice • ${item.trainingDate} • By ${item.submittedByName}`, item.url);
    });
  });

  container.querySelectorAll('.utn-ci-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.utnCiId;
      const newStatus = btn.dataset.utnStatus;
      const fbEl = document.getElementById(`utn-cifb-${id}`);
      const comment = fbEl ? fbEl.value.trim() : '';
      const actor = formatRankName(state.currentUserProfile);

      await updateDoc(doc(db, 'trainingNotices', id), {
        status: newStatus,
        ciFeedback: comment,
        vettedBy: actor,
        revisionHistory: arrayUnion({
          authorName: actor,
          authorRole: state.activeRoleView,
          action: newStatus === 'Pending TO Approval' ? 'Vetted & Forwarded to TO' : 'Requested Revisions',
          text: comment || (newStatus === 'Pending TO Approval' ? 'Vetted and forwarded to TO.' : 'Please review and revise.'),
          dateLabel: nowLabel()
        }),
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.utn-to-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.utnToId;
      const newStatus = btn.dataset.utnStatus;
      const fbEl = document.getElementById(`utn-tofb-${id}`);
      const comment = fbEl ? fbEl.value.trim() : '';
      const actor = formatRankName(state.currentUserProfile);

      await updateDoc(doc(db, 'trainingNotices', id), {
        status: newStatus,
        toFeedback: comment,
        approvedBy: actor,
        revisionHistory: arrayUnion({
          authorName: actor,
          authorRole: state.activeRoleView,
          action: newStatus === 'Approved' ? 'Approved & Published' : 'TO Requested Revisions',
          text: comment || (newStatus === 'Approved' ? 'Approved and published to Schedule.' : 'Please revise and resubmit.'),
          dateLabel: nowLabel()
        }),
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-utn-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this Unit Training Notice?', { title: 'Delete UTN', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'trainingNotices', btn.dataset.delUtn));
        showToast('UTN deleted.', 'info');
      }
    });
  });
}

function renderLessonPlanVetting(container) {
  const isTO = state.activeRoleView === 'TO';
  const statusBadge = {
    'Pending': 'bg-amber-100 text-amber-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const scoped = state.allLessonPlans.filter(lp =>
    state.vettingArchive ? isPastDate(lp.trainingDate) : !isPastDate(lp.trainingDate)
  );
  const countPend = scoped.filter(l => l.status === 'Pending').length;
  const countRev = scoped.filter(l => l.status === 'Revisions Needed').length;
  const countApp = scoped.filter(l => l.status === 'Approved').length;

  const filtered = scoped.filter(lp => state.lpFilter === 'All' || lp.status === state.lpFilter);
  const groups = groupByTrainingDate(filtered, state.vettingArchive);

  container.innerHTML = `
    <div class="space-y-5">
      <!-- Pipeline Status Summary Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button data-lpfilter="Pending" class="lpfilter-btn text-left rounded-xl p-3 border transition ${
          state.lpFilter === 'Pending' ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold text-amber-800 uppercase">Awaiting CI Vetting</div>
          <div class="text-xl font-extrabold text-navy-900 mt-0.5">${countPend}</div>
        </button>
        <button data-lpfilter="Revisions Needed" class="lpfilter-btn text-left rounded-xl p-3 border transition ${
          state.lpFilter === 'Revisions Needed' ? 'bg-red-50 border-red-400 ring-1 ring-red-300' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold text-red-700 uppercase">With CL (Revisions)</div>
          <div class="text-xl font-extrabold text-navy-900 mt-0.5">${countRev}</div>
        </button>
        <button data-lpfilter="Approved" class="lpfilter-btn text-left rounded-xl p-3 border transition ${
          state.lpFilter === 'Approved' ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-300' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold text-emerald-700 uppercase">Approved</div>
          <div class="text-xl font-extrabold text-navy-900 mt-0.5">${countApp}</div>
        </button>
        <button data-lpfilter="All" class="lpfilter-btn text-left rounded-xl p-3 border transition ${
          state.lpFilter === 'All' ? 'bg-navy-900 text-white border-navy-900' : 'bg-white border-slate-200 hover:bg-slate-50'
        }">
          <div class="text-[11px] font-bold uppercase ${state.lpFilter === 'All' ? 'text-gold-400' : 'text-slate-600'}">All Lesson Plans</div>
          <div class="text-xl font-extrabold mt-0.5">${scoped.length}</div>
        </button>
      </div>

      ${groups.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No lesson plans in "${escapeHtml(state.lpFilter)}".</p>
        </div>
      ` : groups.map(grp => `
        <div class="space-y-3">
          <div class="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <h3 class="text-sm font-extrabold text-navy-900 uppercase tracking-wide">${escapeHtml(formatTrainingHeader(grp.date))}</h3>
            <span class="text-[11px] font-semibold text-slate-500">${grp.items.length} lesson plan${grp.items.length > 1 ? 's' : ''}</span>
          </div>

          <div class="grid grid-cols-1 gap-4">
            ${grp.items.map(lp => `
              <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[lp.status] || statusBadge.Pending}">${lp.status === 'Pending' ? 'Awaiting CI Vetting' : escapeHtml(lp.status)}</span>
                      <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800">${escapeHtml(lp.squad)}</span>
                      ${renderCountdownBadge(lp.trainingDate, lp.status)}
                      <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">v${lp.revisionCount || 1}</span>
                    </div>
                    <h4 class="font-bold text-navy-900 text-lg mt-1.5">${escapeHtml(lp.title)}</h4>
                    <p class="text-xs text-slate-500">Submitted by <strong>${escapeHtml(lp.submittedByName)}</strong></p>
                  </div>

                  <div class="flex items-center gap-2">
                    <button data-vet-preview="${lp.id}" class="vet-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      Preview Doc
                    </button>
                    <button data-del-lp="${lp.id}" class="del-lp-btn text-xs text-red-500 hover:underline px-2">Delete</button>
                  </div>
                </div>

                ${isTO && lp.status === 'Pending' ? `
                  <div class="bg-amber-50 border border-amber-300 text-amber-900 text-xs rounded-xl px-3.5 py-2.5">
                    <strong>⏳ Awaiting CI Vetting:</strong> CIs have not vetted this lesson plan yet. You can monitor it here or step in to vet below.
                  </div>
                ` : ''}

                ${renderChecklist('lessonPlans', lp, LP_CHECKLIST, true)}
                ${renderRevisionThread(lp)}

                <div class="border-t border-slate-100 pt-4 space-y-3">
                  <label class="block text-xs font-semibold text-slate-700">Add Vetting Comment for CL</label>
                  <textarea id="fb-${lp.id}" rows="2" placeholder="Write clear, actionable feedback..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700"></textarea>
                  <div class="flex flex-wrap gap-2">
                    <button data-vet-id="${lp.id}" data-new-status="Approved" class="vet-action-btn bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      ✓ Approve Lesson Plan
                    </button>
                    <button data-vet-id="${lp.id}" data-new-status="Revisions Needed" class="vet-action-btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                      ↺ Request Revisions
                    </button>
                    <button data-vet-id="${lp.id}" data-new-status="Pending" class="vet-action-btn bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg transition">
                      Reset to Pending
                    </button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  bindChecklistListeners(container, { lessonPlans: state.allLessonPlans });

  container.querySelectorAll('.lpfilter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.lpFilter = btn.dataset.lpfilter;
      renderLessonPlanVetting(container);
    });
  });

  container.querySelectorAll('.vet-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lp = state.allLessonPlans.find(x => x.id === btn.dataset.vetPreview);
      if (lp) openPreviewModal(lp.title, `${lp.squad} • Training ${lp.trainingDate} • By ${lp.submittedByName}`, lp.url);
    });
  });

  container.querySelectorAll('.vet-action-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.vetId;
      const newStatus = btn.dataset.newStatus;
      const fbEl = document.getElementById(`fb-${id}`);
      const comment = fbEl ? fbEl.value.trim() : '';
      const actor = formatRankName(state.currentUserProfile);

      await updateDoc(doc(db, 'lessonPlans', id), {
        status: newStatus,
        ciFeedback: comment,
        vettedBy: actor,
        revisionHistory: arrayUnion({
          authorName: actor,
          authorRole: state.activeRoleView,
          action: newStatus === 'Approved' ? 'Approved Lesson Plan' : newStatus === 'Revisions Needed' ? 'Requested Revisions' : 'Reset to Pending',
          text: comment || (newStatus === 'Approved' ? 'Lesson plan approved.' : 'Status updated.'),
          dateLabel: nowLabel()
        }),
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-lp-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this lesson plan submission?', { title: 'Delete Lesson Plan', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'lessonPlans', btn.dataset.delLp));
        showToast('Lesson plan deleted.', 'info');
      }
    });
  });
}


// ==========================================
// DEBRIEF MINUTES (CL SUBMIT -> CI VET & APPROVE; NO TO APPROVAL NEEDED)
// ==========================================
function renderSubmitDebriefMinutes(container) {
  const statusBadge = {
    'Pending CI Approval': 'bg-amber-100 text-amber-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const list = state.allDebriefMinutes.filter(m =>
    state.submissionArchive ? isPastDate(m.trainingDate) : !isPastDate(m.trainingDate)
  );

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
        <h3 class="text-base font-bold text-navy-900">Submit Debrief Minutes</h3>
        <p class="text-xs text-slate-500 mt-0.5 mb-4">Workflow: <strong>CL Submit → CI Vet & Approve → Published</strong> (no TO approval required).</p>
        <form id="dm-submit-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Session Type</label>
            <select id="dm-type" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
              <option value="unit">Unit Debrief (Visible to All after approval)</option>
              <option value="cl_custom">Custom CL Debrief (CLs & Above Only)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Debrief Title</label>
            <input type="text" id="dm-title" required placeholder="e.g. Friday Training #4 Debrief" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Training Date</label>
            <input type="date" id="dm-date" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Key Learning Pointers & Takeaways</label>
            <textarea id="dm-takeaways" required rows="4" placeholder="Summarise key learning points, reminders, and feedback..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Google Doc Link (Optional)</label>
            <input type="url" id="dm-url" placeholder="https://docs.google.com/document/d/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
            Submit for CI Approval
          </button>
        </form>
      </div>

      <div class="lg:col-span-2 space-y-4">
        ${list.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.submissionArchive ? 'archived' : 'upcoming'} debrief minutes.</p>
          </div>
        ` : list.map(m => {
          const isCLCustom = m.sessionType === 'cl_custom';
          const canEdit = m.status === 'Revisions Needed' || m.status === 'Pending CI Approval';
          return `
            <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-3">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[m.status] || statusBadge['Pending CI Approval']}">${escapeHtml(m.status)}</span>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isCLCustom ? 'bg-purple-100 text-purple-900' : 'bg-emerald-100 text-emerald-800'}">
                      ${isCLCustom ? '🔒 CLs & Above Only' : 'Unit Debrief (All)'}
                    </span>
                    <span class="text-xs font-semibold text-slate-500">${escapeHtml(m.trainingDate)}</span>
                  </div>
                  <h4 class="font-bold text-navy-900 text-base mt-1.5">${escapeHtml(m.title)}</h4>
                  <p class="text-xs text-slate-500">Submitted by ${escapeHtml(m.submittedByName || 'CL')}</p>
                </div>
                ${m.docUrl ? `<button data-dm-preview="${m.id}" class="dm-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">Open Doc</button>` : ''}
              </div>
              <p class="text-xs text-slate-700 whitespace-pre-line bg-slate-50 border border-slate-200 rounded-xl p-3">${escapeHtml(m.keyTakeaways || '')}</p>
              ${m.ciFeedback ? `<p class="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5"><strong>CI Note (${escapeHtml(m.vettedBy || 'CI')}):</strong> ${escapeHtml(m.ciFeedback)}</p>` : ''}
              ${canEdit ? `
                <form data-dm-edit="${m.id}" class="dm-edit-form bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <textarea required rows="3" class="dm-edit-text w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white">${escapeHtml(m.keyTakeaways || '')}</textarea>
                  <button type="submit" class="text-xs bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-1.5 rounded-lg">Save & Resubmit for CI Approval</button>
                </form>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  document.getElementById('dm-submit-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitter = formatRankName(state.currentUserProfile);
    await addDoc(collection(db, 'debriefMinutes'), {
      sessionType: document.getElementById('dm-type').value,
      title: document.getElementById('dm-title').value.trim(),
      trainingDate: document.getElementById('dm-date').value,
      keyTakeaways: document.getElementById('dm-takeaways').value.trim(),
      docUrl: document.getElementById('dm-url').value.trim(),
      status: 'Pending CI Approval',
      ciFeedback: '',
      vettedBy: '',
      approvedBy: '',
      submittedByEmail: state.currentUserProfile.email,
      submittedByName: submitter,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
    showToast('Debrief minutes submitted for CI approval.', 'success');
  });

  container.querySelectorAll('.dm-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = state.allDebriefMinutes.find(x => x.id === btn.dataset.dmPreview);
      if (m?.docUrl) openPreviewModal(m.title, `Debrief Minutes • ${m.trainingDate}`, m.docUrl);
    });
  });

  container.querySelectorAll('.dm-edit-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await updateDoc(doc(db, 'debriefMinutes', form.dataset.dmEdit), {
        keyTakeaways: form.querySelector('.dm-edit-text').value.trim(),
        status: 'Pending CI Approval',
        updatedAt: serverTimestamp()
      });
    });
  });
}

function renderDebriefMinutesVetting(container) {
  const statusBadge = {
    'Pending CI Approval': 'bg-amber-100 text-amber-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const scoped = state.allDebriefMinutes.filter(m =>
    state.vettingArchive ? isPastDate(m.trainingDate) : !isPastDate(m.trainingDate)
  );
  const filtered = scoped.filter(m => state.minutesFilter === 'All' || m.status === state.minutesFilter);

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex gap-1.5 flex-wrap">
        ${['Pending CI Approval', 'Approved', 'Revisions Needed', 'All'].map(st => `
          <button data-dmfilter="${st}" class="dmfilter-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            state.minutesFilter === st ? 'bg-navy-900 text-gold-400' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }">${st}</button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No debrief minutes in "${escapeHtml(state.minutesFilter)}".</p>
        </div>
      ` : filtered.map(m => {
        const isCLCustom = m.sessionType === 'cl_custom';
        return `
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[m.status] || statusBadge['Pending CI Approval']}">${escapeHtml(m.status)}</span>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isCLCustom ? 'bg-purple-100 text-purple-900' : 'bg-emerald-100 text-emerald-800'}">
                    ${isCLCustom ? '🔒 CLs & Above Only' : 'Unit Debrief (All)'}
                  </span>
                  <span class="text-xs font-semibold text-slate-500">${escapeHtml(m.trainingDate)}</span>
                </div>
                <h4 class="font-bold text-navy-900 text-lg mt-1.5">${escapeHtml(m.title)}</h4>
                <p class="text-xs text-slate-500">Submitted by <strong>${escapeHtml(m.submittedByName || 'CL')}</strong></p>
              </div>
              <div class="flex items-center gap-2">
                ${m.docUrl ? `<button data-dm-vpreview="${m.id}" class="dm-vpreview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg">Open Doc</button>` : ''}
                ${['TO', 'HO', 'CI'].includes(state.activeRoleView) ? `<button data-del-dm="${m.id}" class="del-dm-btn text-xs text-red-500 hover:underline px-2">Delete</button>` : ''}
              </div>
            </div>

            <p class="text-xs text-slate-700 whitespace-pre-line bg-slate-50 border border-slate-200 rounded-xl p-3.5">${escapeHtml(m.keyTakeaways || '')}</p>

            <div class="border-t border-slate-100 pt-4 space-y-3">
              <label class="block text-xs font-semibold text-slate-700">CI Feedback / Note (Visible to CL)</label>
              <input type="text" id="dm-note-${m.id}" value="${escapeHtml(m.ciFeedback || '')}" placeholder="e.g. Clear pointers — approved for unit archive." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs" />
              <div class="flex flex-wrap gap-2">
                <button data-dm-id="${m.id}" data-dm-status="Approved" class="dm-vet-btn bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                  ✓ Approve & Publish to Schedule
                </button>
                <button data-dm-id="${m.id}" data-dm-status="Revisions Needed" class="dm-vet-btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                  ↺ Request Revisions
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('.dmfilter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.minutesFilter = btn.dataset.dmfilter;
      renderDebriefMinutesVetting(container);
    });
  });

  container.querySelectorAll('.dm-vpreview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = state.allDebriefMinutes.find(x => x.id === btn.dataset.dmVpreview);
      if (m?.docUrl) openPreviewModal(m.title, `Debrief Minutes • ${m.trainingDate}`, m.docUrl);
    });
  });

  container.querySelectorAll('.dm-vet-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.dmId;
      const newStatus = btn.dataset.dmStatus;
      const noteEl = document.getElementById(`dm-note-${id}`);
      const actor = formatRankName(state.currentUserProfile);
      await updateDoc(doc(db, 'debriefMinutes', id), {
        status: newStatus,
        ciFeedback: noteEl ? noteEl.value.trim() : '',
        vettedBy: actor,
        approvedBy: newStatus === 'Approved' ? actor : '',
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-dm-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete these debrief minutes?', { title: 'Delete Minutes', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'debriefMinutes', btn.dataset.delDm));
        showToast('Debrief minutes deleted.', 'info');
      }
    });
  });
}
