import { doc, addDoc, updateDoc, deleteDoc, collection, arrayUnion, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, formatDate, openPreviewModal, isGoogleDriveUrl, getDomainLabel, navigateTo, showConfirm, showAlert, formatRankName } from "./core.js";

// ==========================================
// HARD SKILLS HUB (DRIVE AUTO-APPROVED; CL EXTERNAL LINKS REQUIRE CI+ VETTING)
// ==========================================
export function renderHardSkillsHub(container) {
  const isOfficerOrCI = ['TO', 'HO', 'CI'].includes(state.activeRoleView);
  const canCurate = ['TO', 'HO', 'CI', 'CL'].includes(state.activeRoleView);
  const categories = ['All', 'Drills', 'Knots', 'Lashing'];
  const catBadgeColors = {
    Drills: 'bg-blue-100 text-blue-800',
    Knots: 'bg-emerald-100 text-emerald-800',
    Lashing: 'bg-amber-100 text-amber-800'
  };

  const pendingExternalCount = state.allResources.filter(r => r.status === 'Pending Vetting').length;

  // Visibility filter: Cadets ONLY see Approved (or legacy resources without status)
  const visibleResources = state.allResources.filter(r => {
    const st = r.status || 'Approved';
    if (state.activeRoleView === 'Cadet') return st === 'Approved';
    if (state.activeRoleView === 'CL') {
      return st === 'Approved' || r.addedByEmail === state.currentUserProfile.email;
    }
    return true; // TO, HO, CI see all
  });

  const filtered = visibleResources.filter(r => {
    const matchCat = state.skillFilter === 'All' || r.category === state.skillFilter;
    const q = state.skillSearch.trim().toLowerCase();
    const matchText = !q ||
      (r.title || '').toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q);
    return matchCat && matchText;
  });

  container.innerHTML = `
    <div class="space-y-6">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-navy-900">Hard Skills Hub</h2>
            <p class="text-xs text-slate-500 mt-0.5">One-stop resource library for Drills Knowledge, Knots, and Lashing.</p>
          </div>
          <input
            type="text"
            id="skill-search-input"
            value="${escapeHtml(state.skillSearch)}"
            placeholder="Search drills, knots, lashing..."
            class="border border-slate-300 rounded-xl px-3.5 py-2 text-sm w-full md:w-64 focus:outline-none focus:border-navy-700"
          />
        </div>

        <div class="flex flex-wrap gap-2 mt-4">
          ${categories.map(cat => `
            <button data-cat="${cat}" class="cat-pill px-4 py-1.5 rounded-full text-xs font-semibold transition ${
              state.skillFilter === cat
                ? 'bg-navy-900 text-gold-400 shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }">${cat === 'Drills' ? 'Drills Knowledge' : cat}</button>
          `).join('')}
        </div>
      </div>

      ${isOfficerOrCI && pendingExternalCount > 0 ? `
        <div class="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs text-amber-900">
            <strong>${pendingExternalCount} external link${pendingExternalCount > 1 ? 's' : ''} awaiting CI/Officer vetting</strong> before appearing on the Cadets' Hard Skills Hub.
          </div>
          <button id="jump-vet-links" class="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition">
            Review in Vetting Queue →
          </button>
        </div>
      ` : ''}

      ${canCurate ? `
      <details class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <summary class="px-6 py-4 cursor-pointer font-bold text-sm text-navy-900 flex items-center justify-between hover:bg-slate-50">
          <span>➕ Add New Hard Skill Material (Google Drive / YouTube / Website)</span>
          <span class="text-xs font-normal text-slate-400">TO / HO / CI / CL</span>
        </summary>
        <form id="add-resource-form" class="px-6 pb-6 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Material Title</label>
            <input type="text" id="res-title" required placeholder="e.g. Square Lashing Step-by-Step Guide" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select id="res-category" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
              <option value="Drills">Drills Knowledge</option>
              <option value="Knots">Knots</option>
              <option value="Lashing">Lashing</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Link (Google Drive, YouTube, or External Website)</label>
            <input type="url" id="res-url" required placeholder="https://drive.google.com/file/d/... or https://www.youtube.com/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            ${state.activeRoleView === 'CL' ? `
              <p class="text-[11px] text-amber-700 mt-1">
                <strong>Note for CLs:</strong> Google Drive links publish immediately. YouTube or external websites (e.g. animatedknots.com) will be sent to your CIs/Officers for vetting before cadets can see them.
              </p>
            ` : `
              <p class="text-[11px] text-slate-400 mt-1">Links added by CIs, HOs, and TOs publish immediately to cadets.</p>
            `}
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Short Notes / Key Takeaways (Optional)</label>
            <input type="text" id="res-desc" placeholder="e.g. Required for Sec 1 Campcraft test." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div class="md:col-span-2">
            <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold px-6 py-2.5 rounded-lg transition">
              ${state.activeRoleView === 'CL' ? 'Submit Material' : 'Publish to Hard Skills Hub'}
            </button>
          </div>
        </form>
      </details>
      ` : ''}

      ${filtered.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No materials found in this category yet.</p>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${filtered.map(r => {
            const st = r.status || 'Approved';
            const isDrive = isGoogleDriveUrl(r.url);
            const canDelete = isOfficerOrCI || (state.activeRoleView === 'CL' && r.addedByEmail === state.currentUserProfile.email);
            return `
              <div class="bg-white rounded-2xl shadow-sm border ${
                st === 'Pending Vetting' ? 'border-amber-300 bg-amber-50/30'
                : st === 'Rejected' ? 'border-red-300 bg-red-50/30'
                : 'border-slate-200'
              } p-5 flex flex-col justify-between hover:shadow-md transition">
                <div>
                  <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${catBadgeColors[r.category] || 'bg-slate-100 text-slate-700'}">
                        ${r.category === 'Drills' ? 'Drills Knowledge' : escapeHtml(r.category)}
                      </span>
                      ${st === 'Pending Vetting' ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">Pending CI Vetting</span>` : ''}
                      ${st === 'Rejected' ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-200 text-red-900">Rejected</span>` : ''}
                    </div>
                    <span class="text-[11px] text-slate-400">${formatDate(r.createdAt)}</span>
                  </div>
                  <h3 class="font-bold text-navy-900 text-base leading-snug">${escapeHtml(r.title)}</h3>
                  <p class="text-[11px] text-slate-400 mt-0.5">${isDrive ? 'Google Drive' : escapeHtml(getDomainLabel(r.url))}</p>
                  ${r.description ? `<p class="text-xs text-slate-600 mt-1.5 leading-relaxed">${escapeHtml(r.description)}</p>` : ''}
                  ${r.vettingNote && st !== 'Approved' ? `
                    <p class="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2 mt-2">
                      <strong>Vetting Note (${escapeHtml(r.vettedBy || 'CI')}):</strong> ${escapeHtml(r.vettingNote)}
                    </p>
                  ` : ''}
                </div>

                <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <button data-preview-id="${r.id}" class="preview-res-btn bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition">
                      Preview
                    </button>
                    <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="text-xs text-slate-500 hover:text-navy-800 font-medium px-2 py-1">
                      Open ↗
                    </a>
                  </div>
                  ${canDelete ? `<button data-del-res="${r.id}" class="del-res-btn text-xs text-red-500 hover:text-red-700 font-medium">Delete</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  const jumpBtn = document.getElementById('jump-vet-links');
  if (jumpBtn) {
    jumpBtn.addEventListener('click', () => {
      navigateTo('vetting', { subTab: 'links', filterValue: 'Pending Vetting' });
    });
  }

  container.querySelectorAll('.cat-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.skillFilter = btn.dataset.cat;
      renderHardSkillsHub(container);
    });
  });

  const searchEl = document.getElementById('skill-search-input');
  searchEl.addEventListener('input', (e) => {
    state.skillSearch = e.target.value;
    const cursorPos = e.target.selectionStart;
    renderHardSkillsHub(container);
    const newInput = document.getElementById('skill-search-input');
    newInput.focus();
    newInput.setSelectionRange(cursorPos, cursorPos);
  });

  const addForm = document.getElementById('add-resource-form');
  if (addForm) {
    addForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = document.getElementById('res-url').value.trim();
      const isDrive = isGoogleDriveUrl(url);
      const needsVetting = state.activeRoleView === 'CL' && !isDrive;

      await addDoc(collection(db, 'resources'), {
        title: document.getElementById('res-title').value.trim(),
        category: document.getElementById('res-category').value,
        url,
        isExternal: !isDrive,
        status: needsVetting ? 'Pending Vetting' : 'Approved',
        vettingNote: '',
        vettedBy: needsVetting ? '' : formatRankName(state.currentUserProfile),
        description: document.getElementById('res-desc').value.trim(),
        addedByEmail: state.currentUserProfile.email,
        addedByName: formatRankName(state.currentUserProfile),
        createdAt: serverTimestamp()
      });
      addForm.reset();
      if (needsVetting) {
        await showAlert('External link submitted! A CI or Officer will vet and approve it before it appears to cadets.', { title: 'Submitted for Vetting' });
      }
    });
  }

  container.querySelectorAll('.preview-res-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allResources.find(r => r.id === btn.dataset.previewId);
      if (item) openPreviewModal(item.title, `${item.category} • Added by ${item.addedByName || 'Unit'}`, item.url);
    });
  });

  container.querySelectorAll('.del-res-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this material from the Hard Skills Hub?', { title: 'Delete Material', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'resources', btn.dataset.delRes));
      }
    });
  });
}

// ==========================================
// REFLECTION BOARD (ALL POST; TO / HO / CI COMMENT; PRIVATE TO STAFF OPTION)
// ==========================================
export function renderReflectionBoard(container) {
  const canComment = ['TO', 'HO', 'CI'].includes(state.activeRoleView);
  const canModerate = ['TO', 'HO'].includes(state.activeRoleView);
  const myEmail = (state.currentUserProfile?.email || '').toLowerCase();

  // Private reflections are visible only to TO / HO / CI and the author who posted them
  const visibleReflections = state.allReflections.filter(post => {
    if (!post.isPrivate) return true;
    if (canComment) return true;
    return (post.authorEmail || '').toLowerCase() === myEmail;
  });

  const replyBadgeColor = (role) => {
    if (role === 'TO') return 'bg-purple-900 text-gold-400';
    if (role === 'CI') return 'bg-blue-700 text-white';
    return 'bg-navy-900 text-gold-400';
  };

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
        <h2 class="text-lg font-bold text-navy-900">Share a Reflection</h2>
        <p class="text-xs text-slate-500 mt-0.5 mb-4">Write what you learned from today's training, challenges faced, or goals for next training.</p>
        <form id="reflection-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Training Session / Topic</label>
            <input type="text" id="ref-topic" required placeholder="e.g. Friday Training — Foot Drills & Knots" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Your Reflection</label>
            <textarea id="ref-body" required rows="4" placeholder="What went well? What do you want to improve next week?" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700"></textarea>
          </div>
          <label class="flex items-start gap-2 text-xs text-slate-700 bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2 cursor-pointer">
            <input type="checkbox" id="ref-private-toggle" class="mt-0.5 rounded border-amber-400 text-navy-800" />
            <span>
              <strong class="text-navy-900">🔒 Private to CIs, HOs & TOs</strong>
              <span class="block text-[11px] text-slate-500">Only instructors and you will be able to see this post (hidden from peers).</span>
            </span>
          </label>
          <button type="submit" class="w-full bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm py-2.5 rounded-lg transition">
            Post Reflection
          </button>
        </form>
      </div>

      <div class="lg:col-span-2 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold text-navy-900">Unit Reflection Wall (${visibleReflections.length})</h2>
          <span class="text-xs text-slate-500">Live updates</span>
        </div>

        ${visibleReflections.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p class="text-sm font-semibold text-slate-600">No reflections posted yet.</p>
          </div>
        ` : visibleReflections.map(post => `
          <div class="bg-white rounded-2xl shadow-sm border ${post.isPrivate ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'} p-5 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-bold text-sm text-navy-900">${escapeHtml(post.authorName)}</span>
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">${escapeHtml(post.authorRole)}</span>
                  ${post.isPrivate ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">🔒 Private (TO/HO/CI)</span>` : ''}
                  <span class="text-[11px] text-slate-400">${formatDate(post.createdAt)}</span>
                </div>
                <h3 class="text-xs font-bold text-navy-700 uppercase tracking-wide mt-1">${escapeHtml(post.topic)}</h3>
              </div>
              ${canModerate ? `<button data-del-ref="${post.id}" class="del-ref-btn text-xs text-red-500 hover:underline shrink-0">Delete</button>` : ''}
            </div>

            <p class="text-sm text-slate-700 whitespace-pre-line leading-relaxed">${escapeHtml(post.body)}</p>

            ${(post.comments && post.comments.length > 0) ? `
              <div class="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 space-y-2.5">
                ${post.comments.map(c => {
                  const roleTag = c.authorRole || 'HO';
                  return `
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="text-[11px] font-bold px-2 py-0.5 rounded ${replyBadgeColor(roleTag)}">${escapeHtml(roleTag)} Reply</span>
                        <span class="text-xs font-semibold text-navy-900">${escapeHtml(c.authorName)}</span>
                        <span class="text-[11px] text-slate-400">${escapeHtml(c.dateLabel || '')}</span>
                      </div>
                      <p class="text-xs text-slate-700 mt-1 leading-relaxed">${escapeHtml(c.text)}</p>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            ${canComment ? `
              <form data-reply-id="${post.id}" class="ho-reply-form flex gap-2 pt-1">
                <input type="text" required placeholder="Write a ${escapeHtml(state.activeRoleView)} comment..." class="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-navy-700" />
                <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition shrink-0">
                  Comment
                </button>
              </form>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('reflection-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const isPrivate = !!document.getElementById('ref-private-toggle')?.checked;
    await addDoc(collection(db, 'reflections'), {
      topic: document.getElementById('ref-topic').value.trim(),
      body: document.getElementById('ref-body').value.trim(),
      authorEmail: state.currentUserProfile.email,
      authorName: formatRankName(state.currentUserProfile),
      authorRole: state.activeRoleView,
      isPrivate,
      comments: [],
      createdAt: serverTimestamp()
    });
    e.target.reset();
  });

  container.querySelectorAll('.ho-reply-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = form.querySelector('input');
      const text = input.value.trim();
      if (!text) return;
      const today = new Date().toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
      await updateDoc(doc(db, 'reflections', form.dataset.replyId), {
        comments: arrayUnion({
          authorName: formatRankName(state.currentUserProfile),
          authorRole: state.activeRoleView,
          text,
          dateLabel: today
        })
      });
      input.value = '';
    });
  });

  container.querySelectorAll('.del-ref-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this reflection post?', { title: 'Delete Reflection', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'reflections', btn.dataset.delRef));
      }
    });
  });
}
