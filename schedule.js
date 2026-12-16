import { doc, addDoc, deleteDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, isPastDate, openPreviewModal } from "./core.js";

// Streamlined Schedule & HQ Hub: Approved UTNs serve as the Unit Parade Schedule + Upcoming HQ Activities
export function renderScheduleAndHq(container) {
  const canEditHq = ['TO', 'HO', 'CI'].includes(state.activeRoleView);

  const publishedUTNs = state.allTrainingNotices.filter(n =>
    n.status === 'Approved' && (state.scheduleArchive ? isPastDate(n.trainingDate) : !isPastDate(n.trainingDate))
  );

  const hqList = state.allHqActivities.filter(a =>
    state.scheduleArchive ? isPastDate(a.date) : !isPastDate(a.date)
  );

  container.innerHTML = `
    <div class="space-y-8">
      <!-- Top Bar with Upcoming / Archive Toggle -->
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-navy-900">Training Schedule & HQ Activities</h2>
          <p class="text-xs text-slate-500">Official TO-approved Unit Training Notices and upcoming NPCC HQ events.</p>
        </div>
        <button id="sched-arch-toggle" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
          state.scheduleArchive ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
        }">${state.scheduleArchive ? 'Showing: Past Archive' : 'Showing: Upcoming Only'}</button>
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
        <details class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <summary class="px-5 py-3.5 cursor-pointer font-bold text-sm text-navy-900 flex items-center justify-between hover:bg-slate-50">
            <span>➕ Add Upcoming HQ Activity</span>
            <span class="text-xs font-normal text-slate-400">TO / HO / CI</span>
          </summary>
          <form id="hq-activity-form" class="px-5 pb-5 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">HQ Activity Name</label>
              <input type="text" id="hq-title" required placeholder="e.g. .22 Revolver Shoot / ATC / PYA" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input type="date" id="hq-date" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Participating Level</label>
                <input type="text" id="hq-audience" required placeholder="e.g. Sec 2 Cadets" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Venue</label>
              <input type="text" id="hq-venue" required placeholder="e.g. Home Team Academy (HTA)" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Admin Instructions / Packing List Link (Optional)</label>
              <input type="url" id="hq-link" placeholder="https://drive.google.com/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div class="md:col-span-2">
              <label class="block text-xs font-semibold text-slate-700 mb-1">Details / Reporting Time</label>
              <input type="text" id="hq-details" placeholder="e.g. Report in No. 4 uniform at 0730 hrs. Bring water bottle & EZ-Link." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div class="md:col-span-2">
              <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold px-6 py-2 rounded-lg transition">
                Publish HQ Activity
              </button>
            </div>
          </form>
        </details>
        ` : ''}

        ${hqList.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
            <p class="text-sm font-semibold text-slate-600">No ${state.scheduleArchive ? 'past' : 'upcoming'} HQ activities posted.</p>
          </div>
        ` : `
          <div class="space-y-3">
            ${hqList.map(a => `
              <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex items-start justify-between gap-4">
                <div class="flex gap-4 items-start">
                  <div class="bg-indigo-900 text-gold-400 rounded-xl px-3.5 py-2 text-center shrink-0 min-w-[74px]">
                    <div class="text-[10px] uppercase font-bold tracking-wider">${escapeHtml((a.date || '').slice(0, 7))}</div>
                    <div class="text-lg font-extrabold leading-tight">${escapeHtml((a.date || '').slice(8, 10) || '--')}</div>
                  </div>
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <h4 class="font-bold text-navy-900 text-base">${escapeHtml(a.title)}</h4>
                      <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">${escapeHtml(a.audience)}</span>
                    </div>
                    <p class="text-xs text-slate-600 mt-1"><strong>Venue:</strong> ${escapeHtml(a.venue)}</p>
                    ${a.details ? `<p class="text-xs text-slate-500 mt-1">${escapeHtml(a.details)}</p>` : ''}
                    ${a.link ? `
                      <button data-hq-link="${a.id}" class="hq-link-btn mt-2 text-xs text-navy-700 font-semibold hover:underline">
                        View Admin Brief / Packing List ↗
                      </button>
                    ` : ''}
                  </div>
                </div>
                ${canEditHq ? `<button data-del-hq="${a.id}" class="del-hq-btn text-xs text-red-500 hover:underline shrink-0">Delete</button>` : ''}
              </div>
            `).join('')}
          </div>
        `}
      </section>
    </div>
  `;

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

  const hqForm = document.getElementById('hq-activity-form');
  if (hqForm) {
    hqForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      await addDoc(collection(db, 'hqActivities'), {
        title: document.getElementById('hq-title').value.trim(),
        date: document.getElementById('hq-date').value,
        audience: document.getElementById('hq-audience').value.trim(),
        venue: document.getElementById('hq-venue').value.trim(),
        link: document.getElementById('hq-link').value.trim(),
        details: document.getElementById('hq-details').value.trim(),
        createdBy: `${state.currentUserProfile.rank} ${state.currentUserProfile.name}`,
        createdAt: serverTimestamp()
      });
      hqForm.reset();
    });
  }

  container.querySelectorAll('.hq-link-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allHqActivities.find(x => x.id === btn.dataset.hqLink);
      if (item && item.link) openPreviewModal(item.title, `HQ Activity • ${item.date} • ${item.audience}`, item.link);
    });
  });

  container.querySelectorAll('.del-hq-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (confirm('Delete this HQ activity?')) {
        await deleteDoc(doc(db, 'hqActivities', btn.dataset.delHq));
      }
    });
  });
}
