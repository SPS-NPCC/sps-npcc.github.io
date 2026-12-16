import { doc, addDoc, updateDoc, deleteDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, isPastDate, openPreviewModal } from "./core.js";

// ==========================================
// CL SUBMISSIONS HUB (UTN & LESSON PLANS)
// ==========================================
export function renderSubmissionsHub(container) {
  container.innerHTML = `
    <div class="space-y-5">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">Cadet Leader Submissions</h2>
          <p class="text-xs text-slate-500">Submit Unit Training Notices (CI → TO approval) or Lesson Plans (CI vetting).</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 p-1 rounded-xl">
            <button data-sub="utn" class="sub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.submissionSubTab === 'utn' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Unit Training Notices</button>
            <button data-sub="lp" class="sub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.submissionSubTab === 'lp' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Lesson Plans</button>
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
  if (state.submissionSubTab === 'utn') {
    renderSubmitUTN(bodyEl);
  } else {
    renderSubmitLessonPlans(bodyEl);
  }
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

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
        <h3 class="text-base font-bold text-navy-900">Submit Unit Training Notice</h3>
        <p class="text-xs text-slate-500 mt-0.5 mb-4">Workflow: <strong>CL → CI Vetting → TO Approval → Published to Schedule</strong>.</p>
        <form id="utn-submit-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Notice Title</label>
            <input type="text" id="utn-title" required placeholder="e.g. Unit Training Notice — 6 Mar Parade" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Training Date</label>
            <input type="date" id="utn-date" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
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

      <div class="lg:col-span-2 space-y-4">
        <h3 class="text-base font-bold text-navy-900">${state.submissionArchive ? 'Archived' : 'Upcoming'} Unit Training Notices (${list.length})</h3>
        ${list.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.submissionArchive ? 'archived' : 'upcoming'} Unit Training Notices.</p>
          </div>
        ` : list.map(n => `
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[n.status] || statusBadge['Pending CI Vetting']}">${escapeHtml(n.status)}</span>
                  <span class="text-[11px] text-slate-500">Training Date: <strong>${escapeHtml(n.trainingDate)}</strong></span>
                </div>
                <h4 class="font-bold text-navy-900 text-base mt-1">${escapeHtml(n.title)}</h4>
                <p class="text-xs text-slate-500">Submitted by ${escapeHtml(n.submittedByName)}</p>
              </div>
              <button data-utn-preview="${n.id}" class="utn-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition">
                Preview Doc
              </button>
            </div>

            ${n.ciFeedback ? `
              <div class="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p class="text-[11px] font-bold text-blue-900 uppercase">CI Vetting Note (${escapeHtml(n.vettedBy || 'CI')})</p>
                <p class="text-xs text-slate-700 mt-0.5 whitespace-pre-line">${escapeHtml(n.ciFeedback)}</p>
              </div>
            ` : ''}

            ${n.toFeedback ? `
              <div class="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p class="text-[11px] font-bold text-amber-900 uppercase">TO Approval Note (${escapeHtml(n.approvedBy || 'TO')})</p>
                <p class="text-xs text-slate-700 mt-0.5 whitespace-pre-line">${escapeHtml(n.toFeedback)}</p>
              </div>
            ` : ''}

            ${(n.status === 'Revisions Needed' || n.status === 'Pending CI Vetting') ? `
              <form data-utn-edit="${n.id}" class="utn-edit-form bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                <label class="block text-[11px] font-bold text-slate-700 uppercase">Update Google Doc Link / Notes${n.status === 'Revisions Needed' ? ' & Resubmit' : ''}</label>
                <input type="url" required value="${escapeHtml(n.url)}" class="utn-edit-url w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                <input type="text" value="${escapeHtml(n.notes || '')}" placeholder="Updated remarks (optional)" class="utn-edit-notes w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                <button type="submit" class="text-xs bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-1.5 rounded-lg transition">
                  ${n.status === 'Revisions Needed' ? 'Save Link & Resubmit to CI' : 'Update Link'}
                </button>
              </form>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('utn-submit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await addDoc(collection(db, 'trainingNotices'), {
      title: document.getElementById('utn-title').value.trim(),
      trainingDate: document.getElementById('utn-date').value,
      url: document.getElementById('utn-url').value.trim(),
      notes: document.getElementById('utn-notes').value.trim(),
      status: 'Pending CI Vetting',
      ciFeedback: '',
      vettedBy: '',
      toFeedback: '',
      approvedBy: '',
      submittedByEmail: state.currentUserProfile.email,
      submittedByName: `${state.currentUserProfile.rank} ${state.currentUserProfile.name}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
  });

  container.querySelectorAll('.utn-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allTrainingNotices.find(x => x.id === btn.dataset.utnPreview);
      if (item) openPreviewModal(item.title, `Unit Training Notice • ${item.trainingDate} • By ${item.submittedByName}`, item.url);
    });
  });

  container.querySelectorAll('.utn-edit-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await updateDoc(doc(db, 'trainingNotices', form.dataset.utnEdit), {
        url: form.querySelector('.utn-edit-url').value.trim(),
        notes: form.querySelector('.utn-edit-notes').value.trim(),
        status: 'Pending CI Vetting',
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

      <div class="lg:col-span-2 space-y-4">
        <h3 class="text-base font-bold text-navy-900">${state.submissionArchive ? 'Archived' : 'Upcoming'} Lesson Plans (${list.length})</h3>
        ${list.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.submissionArchive ? 'archived' : 'upcoming'} lesson plans.</p>
          </div>
        ` : list.map(lp => `
          <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[lp.status] || statusBadge.Pending}">${escapeHtml(lp.status)}</span>
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">${escapeHtml(lp.squad)}</span>
                  <span class="text-[11px] text-slate-500">Training: <strong>${escapeHtml(lp.trainingDate)}</strong></span>
                </div>
                <h4 class="font-bold text-navy-900 text-base mt-1">${escapeHtml(lp.title)}</h4>
                <p class="text-xs text-slate-500">Submitted by ${escapeHtml(lp.submittedByName)}</p>
              </div>
              <button data-lp-preview="${lp.id}" class="lp-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition">
                Preview Doc
              </button>
            </div>

            ${lp.ciFeedback ? `
              <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
                <p class="text-[11px] font-bold text-amber-900 uppercase">Vetting Feedback (${escapeHtml(lp.vettedBy || 'CI')})</p>
                <p class="text-xs text-slate-700 mt-1 whitespace-pre-line">${escapeHtml(lp.ciFeedback)}</p>
              </div>
            ` : ''}

            ${(lp.status === 'Revisions Needed' || lp.status === 'Pending') ? `
              <form data-lp-edit="${lp.id}" class="lp-edit-form bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                <label class="block text-[11px] font-bold text-slate-700 uppercase">Update Drive Link / Notes${lp.status === 'Revisions Needed' ? ' & Resubmit' : ''}</label>
                <input type="url" required value="${escapeHtml(lp.url)}" class="lp-edit-url w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                <input type="text" value="${escapeHtml(lp.notes || '')}" placeholder="Updated notes (optional)" class="lp-edit-notes w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                <button type="submit" class="text-xs bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-1.5 rounded-lg transition">
                  ${lp.status === 'Revisions Needed' ? 'Save Link & Resubmit for Vetting' : 'Update Link'}
                </button>
              </form>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('lp-submit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await addDoc(collection(db, 'lessonPlans'), {
      title: document.getElementById('lp-title').value.trim(),
      trainingDate: document.getElementById('lp-date').value,
      squad: document.getElementById('lp-squad').value,
      url: document.getElementById('lp-url').value.trim(),
      notes: document.getElementById('lp-notes').value.trim(),
      status: 'Pending',
      ciFeedback: '',
      vettedBy: '',
      submittedByEmail: state.currentUserProfile.email,
      submittedByName: `${state.currentUserProfile.rank} ${state.currentUserProfile.name}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
  });

  container.querySelectorAll('.lp-preview-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lp = state.allLessonPlans.find(x => x.id === btn.dataset.lpPreview);
      if (lp) openPreviewModal(lp.title, `${lp.squad} • Training ${lp.trainingDate} • By ${lp.submittedByName}`, lp.url);
    });
  });

  container.querySelectorAll('.lp-edit-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await updateDoc(doc(db, 'lessonPlans', form.dataset.lpEdit), {
        url: form.querySelector('.lp-edit-url').value.trim(),
        notes: form.querySelector('.lp-edit-notes').value.trim(),
        status: 'Pending',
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

  container.innerHTML = `
    <div class="space-y-5">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">Vetting & Approvals Queue</h2>
          <p class="text-xs text-slate-500">UTNs require CI vetting followed by TO approval before publishing to the Schedule.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 p-1 rounded-xl">
            <button data-vsub="utn" class="vsub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.vettingSubTab === 'utn' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">UTNs (${pendingUTNs})</button>
            <button data-vsub="lp" class="vsub-toggle px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              state.vettingSubTab === 'lp' ? 'bg-navy-900 text-gold-400 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }">Lesson Plans (${pendingLPs})</button>
          </div>
          <button id="vet-arch-toggle" class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            state.vettingArchive ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
          }">${state.vettingArchive ? 'Showing: Past Archive' : 'Showing: Upcoming'}</button>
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

  document.getElementById('vet-arch-toggle').addEventListener('click', () => {
    state.vettingArchive = !state.vettingArchive;
    renderVettingHub(container);
  });

  const bodyEl = document.getElementById('vetting-body');
  if (state.vettingSubTab === 'utn') {
    renderUTNVetting(bodyEl);
  } else {
    renderLessonPlanVetting(bodyEl);
  }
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

  const filtered = state.allTrainingNotices.filter(n => {
    const matchArch = state.vettingArchive ? isPastDate(n.trainingDate) : !isPastDate(n.trainingDate);
    const matchStatus = state.utnFilter === 'All' || n.status === state.utnFilter;
    return matchArch && matchStatus;
  });

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex gap-1.5 flex-wrap">
        ${['All', 'Pending CI Vetting', 'Pending TO Approval', 'Revisions Needed', 'Approved'].map(st => `
          <button data-utnfilter="${st}" class="utnfilter-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            state.utnFilter === st ? 'bg-navy-900 text-gold-400' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }">${st}</button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No Unit Training Notices in this view.</p>
        </div>
      ` : filtered.map(n => `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[n.status] || statusBadge['Pending CI Vetting']}">${escapeHtml(n.status)}</span>
                <span class="text-xs text-slate-500">Training Date: <strong>${escapeHtml(n.trainingDate)}</strong></span>
              </div>
              <h3 class="font-bold text-navy-900 text-lg mt-1">${escapeHtml(n.title)}</h3>
              <p class="text-xs text-slate-500">Submitted by <strong>${escapeHtml(n.submittedByName)}</strong></p>
              ${n.notes ? `<p class="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100"><strong>CL Notes:</strong> ${escapeHtml(n.notes)}</p>` : ''}
            </div>

            <div class="flex items-center gap-2">
              <button data-utn-vpreview="${n.id}" class="utn-vpreview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                Preview Doc
              </button>
              ${['TO', 'HO'].includes(state.activeRoleView) ? `<button data-del-utn="${n.id}" class="del-utn-btn text-xs text-red-500 hover:underline px-2">Delete</button>` : ''}
            </div>
          </div>

          ${n.ciFeedback ? `
            <div class="bg-blue-50 border border-blue-200 rounded-xl p-3">
              <p class="text-[11px] font-bold text-blue-900 uppercase">CI Vetting Note (${escapeHtml(n.vettedBy || 'CI')})</p>
              <p class="text-xs text-slate-700 mt-0.5 whitespace-pre-line">${escapeHtml(n.ciFeedback)}</p>
            </div>
          ` : ''}

          ${n.toFeedback ? `
            <div class="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <p class="text-[11px] font-bold text-amber-900 uppercase">TO Note (${escapeHtml(n.approvedBy || 'TO')})</p>
              <p class="text-xs text-slate-700 mt-0.5 whitespace-pre-line">${escapeHtml(n.toFeedback)}</p>
            </div>
          ` : ''}

          ${canCIVet && !isTO ? `
            <div class="border-t border-slate-100 pt-4 space-y-3">
              <label class="block text-xs font-semibold text-slate-700">CI Vetting Remarks</label>
              <textarea id="utn-cifb-${n.id}" rows="2" placeholder="Leave vetting comments before forwarding to TO..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700">${escapeHtml(n.ciFeedback || '')}</textarea>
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
              <label class="block text-xs font-semibold text-slate-700">TO Approval Remarks</label>
              <textarea id="utn-tofb-${n.id}" rows="2" placeholder="Approving immediately publishes this Google Doc to the Schedule tab..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700">${escapeHtml(n.toFeedback || '')}</textarea>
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
  `;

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
      const fbEl = document.getElementById(`utn-cifb-${id}`);
      await updateDoc(doc(db, 'trainingNotices', id), {
        status: btn.dataset.utnStatus,
        ciFeedback: fbEl ? fbEl.value.trim() : '',
        vettedBy: `${state.currentUserProfile.rank} ${state.currentUserProfile.name}`,
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.utn-to-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.utnToId;
      const fbEl = document.getElementById(`utn-tofb-${id}`);
      await updateDoc(doc(db, 'trainingNotices', id), {
        status: btn.dataset.utnStatus,
        toFeedback: fbEl ? fbEl.value.trim() : '',
        approvedBy: `${state.currentUserProfile.rank} ${state.currentUserProfile.name}`,
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-utn-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (confirm('Delete this Unit Training Notice?')) {
        await deleteDoc(doc(db, 'trainingNotices', btn.dataset.delUtn));
      }
    });
  });
}

function renderLessonPlanVetting(container) {
  const statusBadge = {
    'Pending': 'bg-amber-100 text-amber-800',
    'Revisions Needed': 'bg-red-100 text-red-700',
    'Approved': 'bg-emerald-100 text-emerald-800'
  };

  const filtered = state.allLessonPlans.filter(lp => {
    const matchArch = state.vettingArchive ? isPastDate(lp.trainingDate) : !isPastDate(lp.trainingDate);
    const matchStatus = state.lpFilter === 'All' || lp.status === state.lpFilter;
    return matchArch && matchStatus;
  });

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex gap-1.5 flex-wrap">
        ${['All', 'Pending', 'Revisions Needed', 'Approved'].map(st => `
          <button data-lpfilter="${st}" class="lpfilter-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            state.lpFilter === st ? 'bg-navy-900 text-gold-400' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }">${st}</button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No lesson plans in this view.</p>
        </div>
      ` : filtered.map(lp => `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadge[lp.status] || statusBadge.Pending}">${escapeHtml(lp.status)}</span>
                <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">${escapeHtml(lp.squad)}</span>
                <span class="text-xs text-slate-500">Training Date: <strong>${escapeHtml(lp.trainingDate)}</strong></span>
              </div>
              <h3 class="font-bold text-navy-900 text-lg mt-1">${escapeHtml(lp.title)}</h3>
              <p class="text-xs text-slate-500">Submitted by <strong>${escapeHtml(lp.submittedByName)}</strong></p>
              ${lp.notes ? `<p class="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100"><strong>CL Notes:</strong> ${escapeHtml(lp.notes)}</p>` : ''}
            </div>

            <div class="flex items-center gap-2">
              <button data-vet-preview="${lp.id}" class="vet-preview-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition">
                Preview Doc
              </button>
              <button data-del-lp="${lp.id}" class="del-lp-btn text-xs text-red-500 hover:underline px-2">Delete</button>
            </div>
          </div>

          <div class="border-t border-slate-100 pt-4 space-y-3">
            <label class="block text-xs font-semibold text-slate-700">Vetting Feedback / Comments for CL</label>
            <textarea id="fb-${lp.id}" rows="2" placeholder="Write clear, actionable feedback..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700">${escapeHtml(lp.ciFeedback || '')}</textarea>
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
  `;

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
      const fbEl = document.getElementById(`fb-${id}`);
      await updateDoc(doc(db, 'lessonPlans', id), {
        status: btn.dataset.newStatus,
        ciFeedback: fbEl ? fbEl.value.trim() : '',
        vettedBy: `${state.currentUserProfile.rank} ${state.currentUserProfile.name}`,
        updatedAt: serverTimestamp()
      });
    });
  });

  container.querySelectorAll('.del-lp-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (confirm('Delete this lesson plan submission?')) {
        await deleteDoc(doc(db, 'lessonPlans', btn.dataset.delLp));
      }
    });
  });
}
