import { doc, setDoc, addDoc, updateDoc, deleteDoc, collection, arrayUnion, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  db, state, escapeHtml, todayISO, daysUntil, isPastDate, formatDate,
  getUpcomingBirthdays, getPendingActionItemsForRole, isTaskAssignedToUser,
  navigateTo, profileIdFromEmail, BADGE_CATALOG, TROPHY_PRESETS,
  showConfirm, showAlert, showPrompt, getDisplayName, formatRankName, getCIRankOrder, showToast
} from "./core.js";

let awardPanelOpen = false;
let showAllShoutouts = false;
let mobilePickerOpen = false;
let igActiveAccount = 'spsnpcc';
let igSlideIndex = { spsnpcc: 0, npcc_hq: 0 };
let igAutoRotate = true;
let igPausedHover = false;
let igTimer = null;
let igManageOpen = false;

const IG_ACCOUNTS = {
  spsnpcc: {
    key: 'spsnpcc',
    handle: '@spsnpcc',
    url: 'https://www.instagram.com/spsnpcc/',
    hint: 'Featured unit posts & reels'
  },
  npcc_hq: {
    key: 'npcc_hq',
    handle: '@npcc_hq',
    url: 'https://www.instagram.com/npcc_hq/',
    hint: 'Tip: keep the latest 3 HQ posts'
  }
};

function clearIgTimer() {
  if (igTimer) { clearInterval(igTimer); igTimer = null; }
}

function parseInstagramUrl(raw = '') {
  const s = String(raw || '').trim();
  const m = s.match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (!m) return null;
  const rawType = m[1].toLowerCase();
  const type = rawType === 'reels' ? 'reel' : rawType;
  const shortcode = m[2];
  return {
    type,
    shortcode,
    url: `https://www.instagram.com/${type}/${shortcode}/`,
    embedUrl: `https://www.instagram.com/${type}/${shortcode}/embed/`
  };
}

function getIgPosts(accountKey) {
  const arr = state.unitHome?.instagram?.[accountKey];
  return Array.isArray(arr) ? arr : [];
}

const TROPHY_ROLES = ['Cadet', 'CL', 'CI'];

function trophyGroupOrder(p) {
  if (p?.role === 'CI') return 1;
  const map = { 'Sec 4': 2, 'Sec 3': 3, 'Sec 2': 4, 'Sec 1': 5, 'Graduated': 6 };
  return map[p?.level] || 9;
}

function compareTrophyProfiles(a, b) {
  return trophyGroupOrder(a) - trophyGroupOrder(b) ||
    (a?.role === 'CI' && b?.role === 'CI' ? getCIRankOrder(a.rank) - getCIRankOrder(b.rank) : 0) ||
    getDisplayName(a).localeCompare(getDisplayName(b));
}

// Backward-compatible lookup + progressive tier expansion (highest tier always wins)
function normalizeEarnedTierList(earnedBadges = {}, badge) {
  if (!earnedBadges || !badge) return [];
  const list = Array.isArray(badge.progressive) ? badge.progressive : null;
  const found = new Set();

  const addUpTo = (val) => {
    if (!val) return;
    if (!list) {
      found.add(String(val));
      return;
    }
    const idx = list.indexOf(val);
    if (idx >= 0) {
      for (let i = 0; i <= idx; i++) found.add(list[i]);
    } else {
      found.add(String(val));
    }
  };

  // Support array/map storage if present
  const raw = earnedBadges[badge.id];
  if (Array.isArray(raw)) raw.forEach(addUpTo);
  else if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => { if (v) addUpTo(k); });
  } else if (raw) {
    addUpTo(raw);
  }

  // Legacy keys backward compatibility
  switch (badge.id) {
    case 'drill_class':
      if (earnedBadges.drill_1st) addUpTo('1st Class');
      break;
    case 'road_civil_defence':
      if (earnedBadges.road_safety) addUpTo('Road Safety');
      if (earnedBadges.civil_defence) addUpTo('Civil Defence');
      break;
    case 'community_policing':
      if (earnedBadges.crime_prev) addUpTo('Crime Prevention');
      if (earnedBadges.cssp) addUpTo('CSSP');
      if (earnedBadges.cybercrime) addUpTo('Cybercrime Prevention');
      if (earnedBadges.pya) addUpTo('PYA');
      break;
    case 'campcraft_atc':
      if (earnedBadges.campcraft) addUpTo('Campcraft');
      if (earnedBadges.atc_stc) addUpTo('ATC');
      break;
    case 'cpib_sana':
      if (earnedBadges.cpib) addUpTo('CPIB');
      if (earnedBadges.sana) addUpTo('SANA');
      break;
    case 'hfs':
      if (earnedBadges.sgsecure) addUpTo('Earned');
      break;
    default:
      break;
  }

  if (!list) return Array.from(found);
  const ordered = list.filter(lvl => found.has(lvl));
  found.forEach(v => { if (!ordered.includes(v)) ordered.push(v); });
  return ordered;
}

function getEarnedBadgeValue(earnedBadges = {}, badge) {
  const tiers = normalizeEarnedTierList(earnedBadges, badge);
  if (tiers.length === 0) return null;
  if (!badge.progressive) return tiers[0];
  // Always return the highest tier in progressive order
  for (let i = badge.progressive.length - 1; i >= 0; i--) {
    const lvl = badge.progressive[i];
    if (tiers.includes(lvl)) return lvl;
  }
  return tiers[tiers.length - 1];
}

function getEarnedBadgeCountForProfile(earnedBadges = {}) {
  let total = 0;
  BADGE_CATALOG.forEach(b => {
    total += normalizeEarnedTierList(earnedBadges, b).length;
  });
  return total;
}

function getBadgeImageUrl(badge, earnedVal = null) {
  if (!badge) return '';
  if (badge.images && earnedVal && badge.images[earnedVal]) {
    return badge.images[earnedVal];
  }
  return badge.image || '';
}

function renderBadgeVisual(badge, earnedVal = null, sizeClass = 'w-10 h-10', emojiClass = 'text-2xl') {
  const src = getBadgeImageUrl(badge, earnedVal);
  if (!src) {
    return `<span class="${emojiClass} leading-none">${badge.icon}</span>`;
  }
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(badge.name)}" class="${sizeClass} object-contain shrink-0" onerror="this.classList.add('hidden');this.nextElementSibling.classList.remove('hidden');" /><span class="hidden ${emojiClass} leading-none">${badge.icon}</span>`;
}

function trophySubLabel(p) {
  if (!p) return '';
  if (p.role === 'CI') return 'Cadet Inspector';
  return `${p.level || p.role} • ${p.role}`;
}

function trophyAvatarTag(p) {
  if (!p) return '';
  if (p.role === 'CI') return 'CI';
  return (p.level || p.role).replace('Sec ', 'S');
}

function trophyShortLevel(p) {
  if (!p) return '';
  return p.role === 'CI' ? 'CI' : (p.level || p.role);
}

// ==========================================
// BADGE CRITERIA MODAL (INJECTED ONCE)
// ==========================================
function ensureBadgeModal() {
  if (document.getElementById('badge-info-modal')) return;
  const wrap = document.createElement('div');
  wrap.id = 'badge-info-modal';
  wrap.className = 'hidden fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4';
  wrap.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
      <div class="bg-navy-900 text-white px-5 py-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span id="bm-icon" class="text-2xl"></span>
          <div class="truncate">
            <h3 id="bm-title" class="font-bold text-base truncate"></h3>
            <p id="bm-sub" class="text-[11px] text-gold-400"></p>
          </div>
        </div>
        <button id="bm-close" class="text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-lg transition shrink-0">Close ✕</button>
      </div>
      <div id="bm-body" class="p-5 space-y-4 max-h-[70vh] overflow-y-auto"></div>
    </div>
  `;
  document.body.appendChild(wrap);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.classList.add('hidden'); });
  document.getElementById('bm-close').addEventListener('click', () => wrap.classList.add('hidden'));
}

function openBadgeInfoModal(badgeId) {
  ensureBadgeModal();
  const badge = BADGE_CATALOG.find(b => b.id === badgeId);
  if (!badge) return;

  const cadetProfiles = state.allProfiles.filter(p => TROPHY_ROLES.includes(p.role));
  const holders = cadetProfiles
    .filter(p => !!getEarnedBadgeValue(p.badges, badge))
    .sort(compareTrophyProfiles);

  const bmIconEl = document.getElementById('bm-icon');
  bmIconEl.innerHTML = renderBadgeVisual(badge, null, 'w-10 h-10', 'text-2xl');
  document.getElementById('bm-title').textContent = badge.name;
  document.getElementById('bm-sub').textContent = `${badge.tier === 1 ? 'Tier 1 • Award Badge' : badge.group} • Slot #${badge.slot || ''} • Typical: ${badge.typicalLevel}`;

  document.getElementById('bm-body').innerHTML = `
    <div>
      <h4 class="text-xs font-bold uppercase text-slate-500 mb-2">How to Earn It</h4>
      <ul class="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
        ${badge.criteria.map(c => `<li>${escapeHtml(c)}</li>`).join('')}
      </ul>
    </div>

    <div class="border-t border-slate-100 pt-3">
      <h4 class="text-xs font-bold uppercase text-slate-500 mb-2">SPS NPCC Holders (${holders.length})</h4>
      ${holders.length === 0 ? `
        <p class="text-xs text-slate-400">No cadets logged with this badge yet — be the first!</p>
      ` : `
        <div class="flex flex-wrap gap-1.5">
          ${holders.map(h => {
            const val = getEarnedBadgeValue(h.badges, badge);
            const lvlSuffix = typeof val === 'string' && val !== 'Earned' ? ` (${val})` : '';
            return `
              <button data-jump-profile="${escapeHtml(h.id)}" class="bm-holder-btn text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-900 border border-slate-200 px-2.5 py-1 rounded-lg transition">
                <strong>${escapeHtml(formatRankName(h))}</strong>
                <span class="text-slate-500">• ${escapeHtml(trophyShortLevel(h))}${escapeHtml(lvlSuffix)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  document.querySelectorAll('.bm-holder-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.homeSelectedProfileId = btn.dataset.jumpProfile;
      mobilePickerOpen = false;
      document.getElementById('badge-info-modal').classList.add('hidden');
      const main = document.getElementById('main-content');
      if (main) renderHomePage(main);
    });
  });

  document.getElementById('badge-info-modal').classList.remove('hidden');
}

// ==========================================
// MAIN HOME PAGE RENDERER
// ==========================================
export function renderHomePage(container) {
  const profile = state.currentUserProfile;
  const role = state.activeRoleView;
  const isCommand = ['TO', 'HO'].includes(role);
  const isInstructor = ['TO', 'HO', 'CI'].includes(role);
  const myProfileId = profileIdFromEmail(profile?.email || '');

  // Cadets, CLs & CIs have Digital Trophy Cases (so former cadets retain achievements as CIs)
  const trophyProfiles = state.allProfiles
    .filter(p => TROPHY_ROLES.includes(p.role))
    .sort(compareTrophyProfiles);

  // Default selected profile: own profile if Cadet/CL, otherwise first Cadet/CL in list
  if (!state.homeSelectedProfileId || !trophyProfiles.some(p => p.id === state.homeSelectedProfileId)) {
    const mine = trophyProfiles.find(p => p.id === myProfileId);
    state.homeSelectedProfileId = mine ? mine.id : (trophyProfiles[0]?.id || null);
  }
  const activeProfile = trophyProfiles.find(p => p.id === state.homeSelectedProfileId) || null;

  // Birthdays (from public-within-unit profiles so everyone can celebrate)
  const upcomingBdays = getUpcomingBirthdays(state.allProfiles.length > 0 ? state.allProfiles : state.allUsers, 31);
  const todayBdays = upcomingBdays.filter(b => b.isToday);
  const monthBdays = upcomingBdays.filter(b => !b.isToday).slice(0, 8);

  // Next Milestone Countdown (Custom milestone OR next upcoming HQ Activity)
  let milestoneTitle = state.unitHome?.milestoneTitle || '';
  let milestoneDate = state.unitHome?.milestoneDate || '';
  let milestoneDays = milestoneDate ? daysUntil(milestoneDate) : null;
  if (!milestoneTitle || milestoneDays === null || milestoneDays < 0) {
    const nextHq = state.allHqActivities.find(a => !isPastDate(a.date));
    if (nextHq) {
      milestoneTitle = nextHq.title;
      milestoneDate = nextHq.date;
      milestoneDays = daysUntil(nextHq.date);
    } else {
      milestoneTitle = '';
      milestoneDays = null;
    }
  }

  // Quiet work shortcut count (never loud)
  const pendingVetting = getPendingActionItemsForRole(role, profile?.email);
  const openManualTasks = state.allTasks.filter(t =>
    t.status !== 'Done' && isTaskAssignedToUser(t, role, profile)
  );
  const quietTargetTab = role === 'TO' || role === 'HO' ? 'vetting'
    : role === 'CI' ? (pendingVetting.length > 0 ? 'vetting' : 'tasks')
    : 'tasks';
  const quietCount = (role === 'TO' || role === 'HO')
    ? pendingVetting.length
    : pendingVetting.length + openManualTasks.length;

  // Recent Custom Trophies across all Cadets & CLs (latest 5)
  const recentHonours = [];
  trophyProfiles.forEach(p => {
    (p.trophies || []).forEach(tr => {
      recentHonours.push({
        ...tr,
        recipientId: p.id,
        recipientName: formatRankName(p),
        recipientLevel: trophyShortLevel(p)
      });
    });
  });
  recentHonours.sort((a, b) => (b.awardedAtMs || 0) - (a.awardedAtMs || 0));
  const latestHonours = recentHonours.slice(0, 5);

  // Filtered Cadet/CL directory for browsing
  const filteredProfiles = trophyProfiles.filter(p => {
    const matchSq = state.homeProfileSquadFilter === 'All' ||
      (state.homeProfileSquadFilter === 'CI'
        ? p.role === 'CI'
        : p.role !== 'CI' && (p.level || '') === state.homeProfileSquadFilter);
    const q = state.homeProfileSearch.trim().toLowerCase();
    const matchQ = !q || (p.name || '').toLowerCase().includes(q) || (p.alias || '').toLowerCase().includes(q) || (p.rank || '').toLowerCase().includes(q);
    return matchSq && matchQ;
  });

  // Check if roster needs syncing (instructors only)
  const rosterCadetsCount = state.allUsers.filter(u => TROPHY_ROLES.includes(u.role)).length;
  const needsSync = isInstructor && state.allUsers.length > 0 && state.allProfiles.length < state.allUsers.length;

  // Active Pulse Poll
  const poll = state.unitHome?.poll || null;
  const pollVotes = poll ? state.allPollVotes.filter(v => v.pollId === poll.id) : [];
  const myVoteDoc = poll ? pollVotes.find(v => v.voterId === myProfileId) : null;

  container.innerHTML = `
    <div class="space-y-6">

      <!-- 1. WELCOME HERO (PATRICKIAN GREEN + NPCC NAVY) -->
      <section class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-emerald-950 text-white shadow-lg border border-emerald-800/40 p-6">
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-gold-400 to-emerald-500"></div>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1.5">
            <div class="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>St. Patrick's School NPCC</span>
              <span>•</span>
              <span class="text-gold-400">Unit Hub</span>
            </div>
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, ${escapeHtml(formatRankName(profile) || 'Cadet')}
            </h2>
            <p class="text-xs text-slate-300">
              Explore unit achievements, celebrate milestones, and cheer on your squadmates.
            </p>
          </div>

          <!-- Milestone Countdown Card -->
          <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-3 min-w-[210px] shrink-0">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wider text-gold-400">Next Milestone</span>
              ${isInstructor ? `<button id="edit-milestone-btn" class="text-[10px] text-slate-300 hover:text-white underline">Edit</button>` : ''}
            </div>
            ${milestoneTitle && milestoneDays !== null ? `
              <div class="text-sm font-bold text-white mt-0.5 truncate">${escapeHtml(milestoneTitle)}</div>
              <div class="text-xs text-emerald-300 font-semibold mt-0.5">
                ${milestoneDays === 0 ? 'Happening Today!' : milestoneDays === 1 ? 'Tomorrow' : `In ${milestoneDays} days`}
                <span class="text-slate-300 font-normal">(${escapeHtml(milestoneDate)})</span>
              </div>
            ` : `
              <div class="text-xs text-slate-300 mt-1">No upcoming milestone set yet.</div>
            `}
          </div>
        </div>

        <!-- Quiet, Calm Work Shortcut Pill -->
        <div class="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs text-slate-300">
            <span class="w-2 h-2 rounded-full ${quietCount > 0 ? 'bg-gold-400' : 'bg-emerald-400'}"></span>
            <span>${quietCount > 0 ? `${quietCount} item${quietCount > 1 ? 's' : ''} waiting whenever you're ready` : 'All caught up on unit tasks'}</span>
          </div>
          <button id="quiet-work-btn" class="text-xs font-semibold text-gold-400 hover:text-white transition">
            ${quietCount > 0 ? `Go to ${quietTargetTab === 'vetting' ? 'Vetting Queue' : 'My Tasks'} →` : 'View Schedule & HQ →'}
          </button>
        </div>
      </section>

      <!-- 2. LIVE BIRTHDAY CELEBRATION BANNER (UNIT-WIDE, MM-DD ONLY) -->
      ${todayBdays.length > 0 ? `
        <section class="bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border border-amber-300 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="text-3xl">🎉</span>
            <div>
              <h3 class="text-sm font-extrabold text-navy-900">Happy Birthday!</h3>
              <p class="text-xs text-slate-700">
                Wishing ${todayBdays.map(b => `<strong>${escapeHtml(formatRankName(b))}</strong>`).join(' & ')} a great year ahead!
              </p>
            </div>
          </div>
          <span class="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-200 text-amber-900">🎂 Unit Celebration</span>
        </section>
      ` : ''}

      ${monthBdays.length > 0 ? `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 px-5 py-3.5 flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-navy-900 shrink-0 mr-1">🎂 Upcoming Birthdays:</span>
          ${monthBdays.map(b => `
            <span class="text-[11px] bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-full">
              <strong>${escapeHtml(getDisplayName(b))}</strong> • ${escapeHtml(b.birthdayLabel)}
            </span>
          `).join('')}
        </div>
      ` : ''}

      <!-- 3. UNIT-WIDE DIGITAL TROPHY CASE (CADETS & CLs ONLY) -->
      <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-xl font-bold text-navy-900">🏆 SPS NPCC Digital Trophy Case</h2>
            <p class="text-xs text-slate-500 mt-0.5">Browse Cadet, Cadet Leader & CI uniform badges, pinnacle honours, and special unit trophies. Tap any badge to view how to earn it.</p>
          </div>
          ${needsSync ? `
            <button id="sync-profiles-btn" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3.5 py-2 rounded-lg transition">
              ↻ Sync Unit Roster (${rosterCadetsCount} Members)
            </button>
          ` : ''}
        </div>

        <!-- Instructor Awarding Controls (TO, HO, CI Only) -->
        ${isInstructor ? renderInstructorAwardPanel(trophyProfiles, isCommand) : ''}

        <!-- Recent Unit Honours Feed -->
        ${latestHonours.length > 0 ? `
          <div class="bg-gradient-to-r from-amber-50/70 to-slate-50 border border-amber-200/80 rounded-xl p-4 space-y-2">
            <div class="text-[11px] font-bold uppercase tracking-wide text-amber-900">✨ Recent Unit Honours</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              ${latestHonours.map(h => `
                <button data-select-prof="${escapeHtml(h.recipientId)}" class="select-prof-btn text-left bg-white hover:bg-amber-50/60 border border-slate-200 rounded-lg p-2.5 flex items-start gap-2.5 transition">
                  <span class="text-xl shrink-0">${escapeHtml(h.icon || '🏆')}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-navy-900 truncate">${escapeHtml(h.title)}</div>
                    <div class="text-[11px] text-slate-600 truncate">${escapeHtml(h.recipientName)} (${escapeHtml(h.recipientLevel)})</div>
                    <div class="text-[10px] text-slate-400 truncate">By ${escapeHtml(h.awardedBy || 'Instructor')} • ${escapeHtml(h.dateLabel || '')}</div>
                  </div>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Unit-Wide Cadet/CL Directory + Selected Trophy Case -->
        ${trophyProfiles.length === 0 ? `
          <div class="border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-2">
            <p class="text-sm font-semibold text-slate-600">No Cadet, Cadet Leader, or CI profiles synced yet.</p>
            <p class="text-xs text-slate-400">
              ${isInstructor
                ? 'Click "Sync Unit Roster" above (or add Cadets/CLs in the Admin Panel) to populate the unit trophy case.'
                : 'Your officers and CIs are setting up the unit trophy case — check back soon!'}
            </p>
          </div>
        ` : `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <!-- Left: Cadet / CL Selector (Collapsible on mobile, always open on desktop) -->
            <div class="lg:col-span-4 space-y-3">
              <!-- Mobile-only Switch Cadet Toggle -->
              <button
                type="button"
                id="mobile-picker-toggle"
                aria-expanded="${mobilePickerOpen ? 'true' : 'false'}"
                class="lg:hidden w-full text-left bg-navy-900 text-white rounded-xl p-3.5 border border-navy-800 shadow-sm flex items-center justify-between gap-3 active:scale-[0.99] transition"
              >
                <div class="min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-gold-400">Viewing Profile</div>
                  <div class="text-sm font-bold truncate mt-0.5">
                    ${activeProfile ? escapeHtml(formatRankName(activeProfile)) : 'Select a cadet'}
                    ${activeProfile && activeProfile.id === myProfileId ? `<span class="text-[11px] font-semibold text-emerald-300 ml-1">(You)</span>` : ''}
                  </div>
                  ${activeProfile ? `<div class="text-[11px] text-slate-300">${escapeHtml(trophySubLabel(activeProfile))}</div>` : ''}
                </div>
                <span class="shrink-0 text-xs font-bold bg-white/15 px-3 py-1.5 rounded-lg text-gold-400">
                  ${mobilePickerOpen ? 'Close ▴' : 'Switch Cadet ▾'}
                </span>
              </button>

              <!-- Filter + Search + Cadet List -->
              <div class="${mobilePickerOpen ? 'block bg-slate-50 border border-slate-200 rounded-xl p-3 lg:bg-transparent lg:border-0 lg:p-0' : 'hidden'} lg:block space-y-3">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${['All', 'CI', 'Sec 4', 'Sec 3', 'Sec 2', 'Sec 1'].map(sq => `
                    <button data-hsq="${sq}" class="hsq-btn px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                      state.homeProfileSquadFilter === sq ? 'bg-navy-900 text-gold-400' : 'bg-white lg:bg-slate-100 border border-slate-200 lg:border-0 text-slate-600 hover:bg-slate-200'
                    }">${sq}</button>
                  `).join('')}
                </div>
                <input
                  type="text"
                  id="home-prof-search"
                  value="${escapeHtml(state.homeProfileSearch)}"
                  placeholder="Find a cadet, senior, or CI..."
                  class="w-full border border-slate-300 bg-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-navy-700"
                />
                <div class="space-y-1.5 max-h-[50vh] lg:max-h-[460px] overflow-y-auto pr-1">
                  ${filteredProfiles.length === 0 ? `
                    <p class="text-xs text-slate-400 text-center py-6">No cadets match your filter.</p>
                  ` : filteredProfiles.map(p => {
                    const badgeCount = getEarnedBadgeCountForProfile(p.badges);
                    const trophyCount = (p.trophies || []).length;
                    const isSelected = p.id === activeProfile?.id;
                    const isMe = p.id === myProfileId;
                    return `
                      <button data-select-prof="${escapeHtml(p.id)}" class="select-prof-btn w-full text-left rounded-xl p-3 border transition flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                          : 'bg-white lg:bg-slate-50 hover:bg-slate-100 border-slate-200 text-navy-900'
                      }">
                        <div class="min-w-0">
                          <div class="text-xs font-bold truncate">
                            ${escapeHtml(formatRankName(p))}
                            ${isMe ? `<span class="text-[10px] font-semibold ml-1 ${isSelected ? 'text-gold-400' : 'text-emerald-700'}">(You)</span>` : ''}
                          </div>
                          <div class="text-[11px] ${isSelected ? 'text-slate-300' : 'text-slate-500'}">${escapeHtml(trophySubLabel(p))}</div>
                        </div>
                        <div class="text-right shrink-0 text-[11px] font-semibold ${isSelected ? 'text-gold-400' : 'text-slate-500'}">
                          <div>🎖️ ${badgeCount}</div>
                          ${trophyCount > 0 ? `<div>🏆 ${trophyCount}</div>` : ''}
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>

            <!-- Right: Selected Cadet/CL 3-Tier Trophy Case -->
            <div class="lg:col-span-8">
              ${activeProfile ? renderProfileTrophyCase(activeProfile, isCommand, isInstructor, activeProfile.id === myProfileId) : ''}
            </div>
          </div>
        `}
      </section>

      <!-- 4. UNIT SHOUTOUTS & 1-QUESTION PULSE POLL -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Unit Shoutouts Wall -->
        <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div>
            <h3 class="text-base font-bold text-navy-900">📣 Unit Shoutouts</h3>
            <p class="text-xs text-slate-500">Drop a quick kudos or appreciation for your squadmates, CLs, or instructors.</p>
          </div>

          <form id="shoutout-form" class="flex gap-2">
            <input type="text" id="shoutout-input" maxlength="160" required placeholder="e.g. Props to Sec 1 for sharp foot drills today!" class="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700" />
            <button type="submit" class="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shrink-0">
              Post
            </button>
          </form>

          ${state.allShoutouts.length === 0 ? `
            <p class="text-xs text-slate-400 text-center py-4">No shoutouts yet — start the hype!</p>
          ` : `
            <div class="space-y-2">
              ${(showAllShoutouts ? state.allShoutouts.slice(0, 20) : state.allShoutouts.slice(0, 3)).map(s => `
                <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p class="text-xs text-slate-800 leading-relaxed">${escapeHtml(s.message)}</p>
                    <div class="text-[10px] text-slate-400 mt-1">
                      <strong class="text-navy-800">${escapeHtml(s.authorName)}</strong> (${escapeHtml(s.authorRole)}) • ${formatDate(s.createdAt)}
                    </div>
                  </div>
                  ${isInstructor ? `<button data-del-shout="${s.id}" class="del-shout-btn text-[11px] text-red-400 hover:text-red-600 shrink-0">✕</button>` : ''}
                </div>
              `).join('')}
            </div>
            ${state.allShoutouts.length > 3 ? `
              <button type="button" id="toggle-shoutouts-btn" class="w-full text-center text-xs font-semibold text-navy-700 hover:text-navy-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg py-1.5 transition">
                ${showAllShoutouts ? 'Show less ↑' : `View all shoutouts (${Math.min(state.allShoutouts.length, 20)}) ↓`}
              </button>
            ` : ''}
          `}
        </section>

        <!-- Unit Pulse Poll -->
        <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-base font-bold text-navy-900">📊 Unit Pulse Poll</h3>
              <p class="text-xs text-slate-500">Quick 1-question check-in for the whole unit.</p>
            </div>
          </div>

          ${poll && poll.question ? `
            <div class="space-y-3">
              <h4 class="text-sm font-bold text-navy-900">${escapeHtml(poll.question)}</h4>
              <div class="space-y-2">
                ${(poll.options || []).map((opt, idx) => {
                  const count = pollVotes.filter(v => v.optionIndex === idx).length;
                  const pct = pollVotes.length > 0 ? Math.round((count / pollVotes.length) * 100) : 0;
                  const isMyChoice = myVoteDoc && myVoteDoc.optionIndex === idx;
                  return `
                    <button data-vote-idx="${idx}" class="poll-vote-btn w-full text-left relative overflow-hidden rounded-xl border p-3 transition ${
                      isMyChoice ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-200' : 'border-slate-200 hover:bg-slate-50'
                    }">
                      <div class="absolute inset-y-0 left-0 ${isMyChoice ? 'bg-emerald-200/50' : 'bg-slate-100'} transition-all" style="width: ${pct}%"></div>
                      <div class="relative flex items-center justify-between gap-2 text-xs">
                        <span class="font-semibold text-navy-900">${isMyChoice ? '✓ ' : ''}${escapeHtml(opt)}</span>
                        <span class="font-bold text-slate-600 shrink-0">${pct}% (${count})</span>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
              <p class="text-[11px] text-slate-400">${pollVotes.length} total vote${pollVotes.length === 1 ? '' : 's'} • Tap any option to vote or switch.</p>
            </div>
          ` : `
            <div class="border border-dashed border-slate-200 rounded-xl p-6 text-center">
              <p class="text-xs text-slate-500">No active unit poll right now.</p>
            </div>
          `}

          ${isInstructor ? `
            <details class="border-t border-slate-100 pt-3">
              <summary class="cursor-pointer text-xs font-bold text-navy-700 hover:underline">➕ Create / Replace Active Poll (TO / HO / CI)</summary>
              <form id="poll-create-form" class="mt-3 space-y-2.5">
                <input type="text" id="poll-q" required placeholder="e.g. Post-camp welfare: Bubble tea or Pizza?" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700" />
                <input type="text" id="poll-opts" required placeholder="Options separated by commas (e.g. Bubble Tea, Pizza, Ice Cream)" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700" />
                <div class="flex items-center gap-2">
                  <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition">Publish Poll</button>
                  ${poll ? `<button type="button" id="poll-clear-btn" class="text-xs text-red-500 hover:underline">Close Poll</button>` : ''}
                </div>
              </form>
            </details>
          ` : ''}
        </section>
      </div>

      <!-- 5. INSTAGRAM HIGHLIGHTS (@spsnpcc & @npcc_hq) -->
      ${renderInstagramSection(isInstructor)}
    </div>
  `;

  bindHomeEvents(container, { isInstructor, myProfileId, quietTargetTab, quietCount, trophyProfiles, activeProfile, poll });
}

// ==========================================
// INSTAGRAM HIGHLIGHTS CAROUSEL (@spsnpcc & @npcc_hq)
// ==========================================
function renderInstagramSection(isInstructor) {
  const acct = IG_ACCOUNTS[igActiveAccount] || IG_ACCOUNTS.spsnpcc;
  const posts = getIgPosts(acct.key);
  const spsCount = getIgPosts('spsnpcc').length;
  const hqCount = getIgPosts('npcc_hq').length;

  let idx = igSlideIndex[acct.key] || 0;
  if (posts.length === 0) idx = 0;
  else if (idx >= posts.length) idx = 0;
  igSlideIndex[acct.key] = idx;
  const current = posts[idx] || null;
  const embedSrc = current
    ? (current.embedUrl || `https://www.instagram.com/${current.type === 'reel' ? 'reel' : current.type === 'tv' ? 'tv' : 'p'}/${current.shortcode}/embed/`)
    : '';

  return `
    <section id="ig-highlights-section" class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 class="text-base font-bold text-navy-900">📸 Instagram Highlights</h3>
          <p class="text-xs text-slate-500">Catch the latest moments from <strong>@spsnpcc</strong> and updates from <strong>@npcc_hq</strong>.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <a href="${IG_ACCOUNTS.spsnpcc.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-gradient-to-r from-fuchsia-600 via-pink-600 to-amber-500 hover:opacity-95 text-white shadow-xs transition">
            <span>Follow @spsnpcc</span><span aria-hidden="true">↗</span>
          </a>
          <a href="${IG_ACCOUNTS.npcc_hq.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-navy-900 border border-slate-200 transition">
            <span>@npcc_hq</span><span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>

      <!-- Account Switcher Pills -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div class="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
          <button type="button" data-ig-acct="spsnpcc" class="ig-acct-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${
            acct.key === 'spsnpcc' ? 'bg-navy-900 text-gold-400 shadow-xs' : 'text-slate-600 hover:text-navy-900'
          }">@spsnpcc (${spsCount})</button>
          <button type="button" data-ig-acct="npcc_hq" class="ig-acct-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${
            acct.key === 'npcc_hq' ? 'bg-navy-900 text-gold-400 shadow-xs' : 'text-slate-600 hover:text-navy-900'
          }">@npcc_hq (${hqCount})</button>
        </div>
        <span class="text-[11px] text-slate-400">${escapeHtml(acct.hint)}</span>
      </div>

      <!-- Carousel Stage -->
      <div id="ig-carousel-stage" class="space-y-3">
        ${posts.length === 0 ? `
          <div class="border border-dashed border-slate-200 rounded-xl p-8 text-center space-y-2 bg-slate-50/50">
            <p class="text-xs font-semibold text-slate-600">No featured posts added for ${escapeHtml(acct.handle)} yet.</p>
            <p class="text-[11px] text-slate-400">${isInstructor ? 'Use the Manage Featured Posts panel below to paste an Instagram post or reel link.' : 'Check back soon, or visit Instagram directly.'}</p>
            <div class="pt-1">
              <a href="${acct.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline">
                Open ${escapeHtml(acct.handle)} on Instagram ↗
              </a>
            </div>
          </div>
        ` : `
          <div class="max-w-md mx-auto">
            <div class="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shadow-xs">
              <iframe
                id="ig-embed-frame"
                src="${escapeHtml(embedSrc)}"
                class="w-full h-[540px] sm:h-[620px] bg-white block"
                frameborder="0"
                scrolling="no"
                allowtransparency="true"
                loading="lazy"
                title="Instagram post from ${escapeHtml(acct.handle)}"
              ></iframe>
            </div>
            <div class="flex items-center justify-between gap-2 mt-2 px-0.5 text-[11px] text-slate-500">
              <span id="ig-post-meta" class="truncate">
                ${current.label ? `<strong class="text-navy-900">${escapeHtml(current.label)}</strong> • ` : ''}Post ${idx + 1} of ${posts.length}
              </span>
              <a id="ig-open-link" href="${escapeHtml(current.url || acct.url)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-navy-700 hover:underline shrink-0">
                Open on Instagram ↗
              </a>
            </div>
          </div>

          ${posts.length > 1 ? `
            <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button type="button" id="ig-prev-btn" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-navy-900 border border-slate-200 transition">‹ Prev</button>
              <div id="ig-dots" class="flex items-center gap-1.5">
                ${posts.map((_, i) => `
                  <button type="button" data-ig-dot="${i}" aria-label="Go to post ${i + 1}" class="ig-dot-btn h-2 rounded-full transition-all ${
                    i === idx ? 'w-5 bg-navy-900' : 'w-2 bg-slate-300 hover:bg-slate-400'
                  }"></button>
                `).join('')}
              </div>
              <button type="button" id="ig-next-btn" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-navy-900 border border-slate-200 transition">Next ›</button>
              <button type="button" id="ig-play-btn" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition" title="Toggle auto-rotate">
                ${igAutoRotate ? '⏸ Pause' : '▶ Auto'}
              </button>
            </div>
          ` : ''}
        `}
      </div>

      ${isInstructor ? `
        <details id="ig-manage-details" ${igManageOpen ? 'open' : ''} class="border-t border-slate-100 pt-3">
          <summary class="cursor-pointer text-xs font-bold text-navy-700 hover:underline">➕ Manage ${escapeHtml(acct.handle)} Featured Posts (TO / HO / CI)</summary>
          <div class="mt-3 space-y-3">
            <form id="ig-add-form" class="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input type="url" id="ig-url-input" required placeholder="Paste Instagram post or reel URL..." class="sm:col-span-6 border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700" />
              <input type="text" id="ig-label-input" maxlength="60" placeholder="Short label (optional, e.g. ATC 2026)" class="sm:col-span-4 border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-navy-700" />
              <button type="submit" class="sm:col-span-2 bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-3 py-2 rounded-lg transition">Add Post</button>
            </form>
            ${acct.key === 'npcc_hq' && posts.length > 3 ? `
              <p class="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                Heads up: @npcc_hq currently has ${posts.length} posts. Remove older ones below if you want to keep only the latest 3.
              </p>
            ` : ''}
            ${posts.length > 0 ? `
              <div class="space-y-1.5">
                ${posts.map((p, i) => `
                  <div class="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
                    <div class="min-w-0 flex items-center gap-2">
                      <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">#${i + 1}</span>
                      <a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-navy-900 hover:underline truncate">
                        ${escapeHtml(p.label || `${p.type === 'reel' ? 'Reel' : 'Post'} (${p.shortcode})`)}
                      </a>
                      <span class="text-[10px] text-slate-400 shrink-0 hidden sm:inline">by ${escapeHtml(p.addedBy || 'Instructor')}</span>
                    </div>
                    <button type="button" data-ig-del="${escapeHtml(p.id)}" class="ig-del-btn text-[11px] text-red-500 hover:text-red-700 font-semibold shrink-0">Remove</button>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        </details>
      ` : ''}
    </section>
  `;
}

function updateIgSlideInPlace() {
  const acctKey = igActiveAccount;
  const posts = getIgPosts(acctKey);
  if (posts.length === 0) return;
  let idx = igSlideIndex[acctKey] || 0;
  idx = ((idx % posts.length) + posts.length) % posts.length;
  igSlideIndex[acctKey] = idx;
  const current = posts[idx];

  const frame = document.getElementById('ig-embed-frame');
  const meta = document.getElementById('ig-post-meta');
  const openLink = document.getElementById('ig-open-link');
  const playBtn = document.getElementById('ig-play-btn');
  if (!frame) return;

  const nextSrc = current.embedUrl || `https://www.instagram.com/${current.type === 'reel' ? 'reel' : current.type === 'tv' ? 'tv' : 'p'}/${current.shortcode}/embed/`;
  if (frame.getAttribute('src') !== nextSrc) {
    frame.setAttribute('src', nextSrc);
  }
  if (meta) {
    meta.innerHTML = `${current.label ? `<strong class="text-navy-900">${escapeHtml(current.label)}</strong> • ` : ''}Post ${idx + 1} of ${posts.length}`;
  }
  if (openLink && current.url) {
    openLink.setAttribute('href', current.url);
  }
  if (playBtn) {
    playBtn.textContent = igAutoRotate ? '⏸ Pause' : '▶ Auto';
  }
  document.querySelectorAll('#ig-dots .ig-dot-btn').forEach((dot, i) => {
    dot.className = `ig-dot-btn h-2 rounded-full transition-all ${
      i === idx ? 'w-5 bg-navy-900' : 'w-2 bg-slate-300 hover:bg-slate-400'
    }`;
  });
}

function bindInstagramEvents(container, isInstructor) {
  clearIgTimer();
  const section = document.getElementById('ig-highlights-section');
  if (!section) return;

  section.querySelectorAll('.ig-acct-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      igActiveAccount = btn.dataset.igAcct === 'npcc_hq' ? 'npcc_hq' : 'spsnpcc';
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderInstagramSection(isInstructor).trim();
      section.replaceWith(wrapper.firstElementChild);
      bindInstagramEvents(container, isInstructor);
    });
  });

  const stepSlide = (delta) => {
    const posts = getIgPosts(igActiveAccount);
    if (posts.length < 2) return;
    igSlideIndex[igActiveAccount] = ((igSlideIndex[igActiveAccount] || 0) + delta + posts.length) % posts.length;
    updateIgSlideInPlace();
  };

  section.querySelector('#ig-prev-btn')?.addEventListener('click', () => stepSlide(-1));
  section.querySelector('#ig-next-btn')?.addEventListener('click', () => stepSlide(1));
  section.querySelectorAll('.ig-dot-btn').forEach(dot => {
    dot.addEventListener('click', () => {
      igSlideIndex[igActiveAccount] = Number(dot.dataset.igDot) || 0;
      updateIgSlideInPlace();
    });
  });
  section.querySelector('#ig-play-btn')?.addEventListener('click', () => {
    igAutoRotate = !igAutoRotate;
    updateIgSlideInPlace();
  });

  const stage = section.querySelector('#ig-carousel-stage');
  if (stage) {
    stage.addEventListener('mouseenter', () => { igPausedHover = true; });
    stage.addEventListener('mouseleave', () => { igPausedHover = false; });
  }

  // Auto-rotate every 10s while on Home tab and not hovered/paused
  const posts = getIgPosts(igActiveAccount);
  if (posts.length > 1) {
    igTimer = setInterval(() => {
      const liveSection = document.getElementById('ig-highlights-section');
      if (!liveSection || !document.body.contains(liveSection)) {
        clearIgTimer();
        return;
      }
      if (igAutoRotate && !igPausedHover) {
        stepSlide(1);
      }
    }, 10000);
  }

  if (isInstructor) {
    const detailsEl = section.querySelector('#ig-manage-details');
    detailsEl?.addEventListener('toggle', () => { igManageOpen = detailsEl.open; });

    section.querySelector('#ig-add-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const urlInput = section.querySelector('#ig-url-input');
      const labelInput = section.querySelector('#ig-label-input');
      const parsed = parseInstagramUrl(urlInput.value);
      if (!parsed) {
        await showAlert('Please paste a valid Instagram post or reel URL (e.g. https://www.instagram.com/p/... or /reel/...).', { title: 'Invalid Instagram Link' });
        return;
      }
      const acctKey = igActiveAccount;
      const existing = getIgPosts(acctKey);
      if (existing.some(p => p.shortcode === parsed.shortcode)) {
        await showAlert('That post is already featured in this list.', { title: 'Duplicate Post' });
        return;
      }
      const newPost = {
        id: `ig_${Date.now()}`,
        ...parsed,
        label: labelInput.value.trim(),
        addedBy: formatRankName(state.currentUserProfile),
        addedAtMs: Date.now()
      };
      const nextIg = {
        ...(state.unitHome?.instagram || {}),
        [acctKey]: [newPost, ...existing]
      };
      igSlideIndex[acctKey] = 0;
      igManageOpen = true;
      await setDoc(doc(db, 'settings', 'unitHome'), {
        instagram: nextIg,
        updatedAt: serverTimestamp()
      }, { merge: true });
    });

    section.querySelectorAll('.ig-del-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!(await showConfirm('Remove this post from Instagram Highlights?', { title: 'Remove Featured Post', confirmText: 'Remove', danger: true }))) return;
        const acctKey = igActiveAccount;
        const nextList = getIgPosts(acctKey).filter(p => p.id !== btn.dataset.igDel);
        const nextIg = {
          ...(state.unitHome?.instagram || {}),
          [acctKey]: nextList
        };
        if ((igSlideIndex[acctKey] || 0) >= nextList.length) igSlideIndex[acctKey] = 0;
        igManageOpen = true;
        await setDoc(doc(db, 'settings', 'unitHome'), {
          instagram: nextIg,
          updatedAt: serverTimestamp()
        }, { merge: true });
      });
    });
  }
}

// ==========================================
// 3-TIER TROPHY CASE RENDERER (CADET / CL)
// ==========================================
function renderProfileTrophyCase(p, isCommand, isInstructor, isMe) {
  const earnedBadges = p.badges || {};
  const tier1 = BADGE_CATALOG.filter(b => b.tier === 1);
  const tier2Groups = ['Proficiency', 'Enrichment'];
  const trophies = [...(p.trophies || [])].sort((a, b) => (b.awardedAtMs || 0) - (a.awardedAtMs || 0));

  const earnedCount = getEarnedBadgeCountForProfile(earnedBadges);

  return `
    <div class="border border-slate-200 rounded-2xl p-5 bg-slate-50/40 space-y-5">
      <!-- Profile Header -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-xl bg-navy-900 text-gold-400 flex items-center justify-center font-extrabold text-sm shadow-sm">
            ${escapeHtml(trophyAvatarTag(p))}
          </div>
          <div>
            <h3 class="text-lg font-extrabold text-navy-900">
              ${escapeHtml(formatRankName(p))}
              ${isMe ? `<span class="text-xs font-semibold text-emerald-700 ml-1">(Your Trophy Case)</span>` : ''}
            </h3>
            <p class="text-xs text-slate-500">${escapeHtml(trophySubLabel(p))} • <strong>${earnedCount}</strong> Badges Earned • <strong>${trophies.length}</strong> Special Trophies</p>
          </div>
        </div>
        <button type="button" id="view-all-badges-btn" class="text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-gold-400 px-3 py-1.5 rounded-lg transition">
          View All Badges (${earnedCount})
        </button>
      </div>

      <!-- TIER 1: PINNACLE & PRESTIGE SPOTLIGHT -->
      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-extrabold uppercase tracking-wide text-amber-800">🌟 Tier 1 — Award Badges</h4>
          <span class="text-[10px] text-slate-400">Tap any badge for criteria</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          ${tier1.map(b => {
            const val = getEarnedBadgeValue(earnedBadges, b);
            const earned = !!val;
            return `
              <button data-badge-info="${b.id}" class="badge-info-btn flex flex-col items-center justify-center text-center rounded-xl p-3 border transition ${
                earned
                  ? 'bg-gradient-to-b from-amber-50 to-yellow-50/70 border-gold-400 shadow-sm hover:shadow'
                  : 'bg-white/60 border-slate-200 opacity-50 hover:opacity-80 grayscale'
              }">
                <div class="flex items-center justify-center h-12">${renderBadgeVisual(b, val, 'w-12 h-12', 'text-3xl')}</div>
                <div class="text-xs font-bold text-navy-900 mt-1.5 leading-tight">${escapeHtml(b.name)}</div>
                <div class="text-[10px] font-semibold mt-0.5 ${earned ? 'text-amber-700' : 'text-slate-400'}">
                  ${earned ? '✓ Earned' : 'Locked'}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- TIER 2: STANDARD PROFICIENCY BADGES (CLUSTERED + PROGRESSIVE SLOTS) -->
      <div class="space-y-3">
        <h4 class="text-xs font-extrabold uppercase tracking-wide text-navy-800">🎖️ Tier 2 — Proficiency & Enrichment Badges</h4>
        <div class="space-y-3">
          ${tier2Groups.map(grp => {
            const grpBadges = BADGE_CATALOG.filter(b => b.tier === 2 && b.group === grp);
            return `
              <div>
                <div class="text-[11px] font-bold text-slate-500 mb-1.5">${escapeHtml(grp)}</div>
                <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  ${grpBadges.map(b => {
                    const val = getEarnedBadgeValue(earnedBadges, b);
                    const earned = !!val;
                    const levelTag = typeof val === 'string' && val !== 'Earned' ? val : (earned ? 'Earned' : '');
                    return `
                      <button data-badge-info="${b.id}" class="badge-info-btn text-left rounded-xl p-2.5 border transition flex items-center gap-2.5 ${
                        earned
                          ? 'bg-white border-emerald-300 shadow-sm hover:border-emerald-400'
                          : 'bg-slate-100/70 border-slate-200 opacity-55 hover:opacity-85 grayscale'
                      }">
                        <div class="flex items-center justify-center w-9 h-9 shrink-0">${renderBadgeVisual(b, val, 'w-9 h-9', 'text-xl')}</div>
                        <div class="min-w-0">
                          <div class="text-[11px] font-bold text-navy-900 leading-tight truncate" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</div>
                          <div class="text-[10px] font-semibold truncate ${earned ? 'text-emerald-700' : 'text-slate-400'}">
                            ${earned ? `✓ ${escapeHtml(levelTag)}` : (b.progressive ? b.progressive[0] : 'Not yet')}
                          </div>
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- TIER 3: SPECIAL UNIT TROPHIES -->
      <div class="space-y-2.5 pt-2 border-t border-slate-200">
        <h4 class="text-xs font-extrabold uppercase tracking-wide text-emerald-800">🏆 Tier 3 — Special Unit Trophies (${trophies.length})</h4>
        ${trophies.length === 0 ? `
          <div class="bg-white border border-dashed border-slate-200 rounded-xl p-5 text-center">
            <p class="text-xs text-slate-400">No special unit trophies awarded yet.</p>
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${trophies.map(tr => `
              <div class="bg-white border border-emerald-200 rounded-xl p-3.5 flex items-start justify-between gap-2 shadow-sm">
                <div class="flex items-start gap-2.5 min-w-0">
                  <span class="text-2xl shrink-0">${escapeHtml(tr.icon || '🏆')}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-navy-900">${escapeHtml(tr.title)}</div>
                    ${tr.citation ? `<p class="text-[11px] text-slate-600 mt-0.5">${escapeHtml(tr.citation)}</p>` : ''}
                    <div class="text-[10px] text-slate-400 mt-1">Awarded by ${escapeHtml(tr.awardedBy || 'Instructor')} • ${escapeHtml(tr.dateLabel || '')}</div>
                  </div>
                </div>
                ${(isCommand || (isInstructor && p.role !== 'CI')) ? `<button data-rm-trophy-prof="${escapeHtml(p.id)}" data-rm-trophy-id="${escapeHtml(tr.id)}" class="rm-trophy-btn text-[11px] text-red-400 hover:text-red-600 shrink-0" title="Remove trophy">✕</button>` : ''}
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}

// ==========================================
// INSTRUCTOR BULK AWARD PANEL (TO / HO / CI)
// ==========================================
function renderAwardBadgePickerItem(b) {
  const imgUrl = getBadgeImageUrl(b, null);
  const tierHint = b.progressive ? b.progressive.join(' / ') : 'Grant / Revoke';
  return `
    <div class="aw-badge-row flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 bg-white border border-slate-200 hover:border-navy-400 rounded-lg px-2.5 py-2 transition" data-badge-id="${escapeHtml(b.id)}">
      <label class="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
        <input type="checkbox" value="${escapeHtml(b.id)}" class="aw-badge-chk rounded border-slate-300 text-navy-800 shrink-0" />
        <span class="w-7 h-7 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
          ${imgUrl
            ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(b.name)}" class="w-6 h-6 object-contain" onerror="this.classList.add('hidden');this.nextElementSibling.classList.remove('hidden');" /><span class="hidden text-sm leading-none">${b.icon}</span>`
            : `<span class="text-sm leading-none">${b.icon}</span>`
          }
        </span>
        <span class="min-w-0">
          <span class="block text-xs font-bold text-navy-900 truncate">${escapeHtml(b.name)}</span>
          <span class="block text-[10px] text-slate-400 truncate">Slot #${b.slot || '—'} • ${escapeHtml(tierHint)}</span>
        </span>
      </label>
      <select data-badge-tier-for="${escapeHtml(b.id)}" class="aw-badge-tier border border-slate-300 rounded-md px-2 py-1 text-[11px] font-semibold bg-slate-50 text-navy-900 shrink-0 focus:outline-none focus:border-navy-700">
        ${b.progressive
          ? b.progressive.map(lvl => `<option value="${escapeHtml(lvl)}">✓ ${escapeHtml(lvl)}</option>`).join('') + `<option value="__REVOKE__">✕ Revoke</option>`
          : `<option value="Earned">✓ Grant</option><option value="__REVOKE__">✕ Revoke</option>`
        }
      </select>
    </div>
  `;
}

function renderInstructorAwardPanel(trophyProfiles, isCommand) {
  const awardableProfiles = isCommand ? trophyProfiles : trophyProfiles.filter(p => p.role !== 'CI');
  const quickSquads = isCommand ? ['CI', 'Sec 1', 'Sec 2', 'Sec 3', 'Sec 4'] : ['Sec 1', 'Sec 2', 'Sec 3', 'Sec 4'];
  const tier1Badges = BADGE_CATALOG.filter(b => b.tier === 1).sort((a, b) => (a.slot || 99) - (b.slot || 99));
  const profBadges = BADGE_CATALOG.filter(b => b.group === 'Proficiency').sort((a, b) => (a.slot || 99) - (b.slot || 99));
  const enrichBadges = BADGE_CATALOG.filter(b => b.group === 'Enrichment').sort((a, b) => (a.slot || 99) - (b.slot || 99));

  return `
    <details id="award-panel-details" ${awardPanelOpen ? 'open' : ''} class="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
      <summary class="px-4 py-3 cursor-pointer font-bold text-xs text-navy-900 flex items-center justify-between hover:bg-slate-100">
        <span>🏅 Award Uniform Badge(s) or Custom Trophy (Bulk / Individual)</span>
        <span class="text-[10px] font-semibold text-slate-500">TO / HO / CI</span>
      </summary>
      <div class="px-4 pb-4 pt-3 border-t border-slate-200 space-y-4">
        <div class="inline-flex bg-white border border-slate-200 p-1 rounded-xl">
          <button type="button" data-asub="trophy" class="award-sub-btn px-3 py-1 rounded-lg text-xs font-bold transition ${
            state.awardSubTab === 'trophy' ? 'bg-navy-900 text-gold-400' : 'text-slate-600'
          }">🏆 Custom Trophy</button>
          <button type="button" data-asub="badge" class="award-sub-btn px-3 py-1 rounded-lg text-xs font-bold transition ${
            state.awardSubTab === 'badge' ? 'bg-navy-900 text-gold-400' : 'text-slate-600'
          }">🎖️ Uniform Badge</button>
        </div>

        <form id="instructor-award-form" class="space-y-3">
          ${state.awardSubTab === 'trophy' ? `
            <div class="flex flex-wrap gap-1.5">
              ${TROPHY_PRESETS.map(pr => `
                <button type="button" data-preset-title="${escapeHtml(pr.title)}" data-preset-icon="${escapeHtml(pr.icon)}" class="trophy-preset-btn text-[11px] bg-white hover:bg-amber-50 border border-slate-200 px-2.5 py-1 rounded-full transition">
                  ${pr.icon} ${escapeHtml(pr.title)}
                </button>
              `).join('')}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Icon</label>
                <input type="text" id="aw-icon" value="🏆" maxlength="4" required class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm bg-white text-center" />
              </div>
              <div class="sm:col-span-3">
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Trophy Title</label>
                <input type="text" id="aw-title" required placeholder="e.g. Best PT / Deadshot / Hard Skills Master" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white" />
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Short Citation (Optional)</label>
              <input type="text" id="aw-citation" placeholder="e.g. Fastest 2.4km run during Dec Camp!" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white" />
            </div>
          ` : `
            <div class="space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label class="text-[11px] font-bold text-slate-700">Select Uniform Badge(s) & Tier / Action</label>
                  <span id="aw-badge-count" class="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-navy-900 text-gold-400">0 selected</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <button type="button" data-bpreset="sec1_set" class="aw-bpreset-btn text-[10px] font-semibold bg-white hover:bg-emerald-50 border border-slate-300 px-2 py-0.5 rounded transition">+ Sec 1 Starter</button>
                  <button type="button" data-bpreset="sec2_set" class="aw-bpreset-btn text-[10px] font-semibold bg-white hover:bg-emerald-50 border border-slate-300 px-2 py-0.5 rounded transition">+ Sec 2 Set</button>
                  <button type="button" id="aw-badge-clear" class="text-[10px] text-slate-500 hover:underline ml-1">Clear Badges</button>
                </div>
              </div>

              <div class="bg-white border border-slate-200 rounded-xl p-3 max-h-64 overflow-y-auto space-y-3">
                <div class="space-y-1.5">
                  <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">Tier 1 — Award Badges</div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    ${tier1Badges.map(renderAwardBadgePickerItem).join('')}
                  </div>
                </div>
                <div class="space-y-1.5">
                  <div class="text-[10px] font-extrabold uppercase tracking-wider text-navy-800">Tier 2 — Proficiency</div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    ${profBadges.map(renderAwardBadgePickerItem).join('')}
                  </div>
                </div>
                <div class="space-y-1.5">
                  <div class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Tier 2 — Enrichment</div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    ${enrichBadges.map(renderAwardBadgePickerItem).join('')}
                  </div>
                </div>
              </div>
            </div>
          `}

          <!-- Recipient Selection (Whole Squad Quick-Select + Individual Checkboxes) -->
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-[11px] font-bold text-slate-700">Select Recipient(s) — ${isCommand ? 'Cadets, CLs & CIs' : 'Cadets & CLs Only'}</label>
              <div class="flex items-center gap-1 flex-wrap">
                ${quickSquads.map(sq => `
                  <button type="button" data-pick-sq="${sq}" class="pick-sq-btn text-[10px] font-semibold bg-white hover:bg-indigo-50 border border-slate-300 px-2 py-0.5 rounded transition">+ ${sq}</button>
                `).join('')}
                <button type="button" id="pick-clear-btn" class="text-[10px] text-slate-500 hover:underline ml-1">Clear</button>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto bg-white border border-slate-200 rounded-lg p-2">
              ${awardableProfiles.length === 0 ? `
                <p class="text-[11px] text-slate-400 p-2">Sync unit roster first to select recipients.</p>
              ` : awardableProfiles.map(p => `
                <label class="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-slate-50 cursor-pointer">
                  <input type="checkbox" value="${escapeHtml(p.id)}" data-prof-sq="${escapeHtml(trophyShortLevel(p))}" class="aw-rec-chk rounded border-slate-300 text-navy-800" />
                  <span class="truncate">${escapeHtml(formatRankName(p))} <span class="text-slate-400">(${escapeHtml(trophyShortLevel(p))})</span></span>
                </label>
              `).join('')}
            </div>
          </div>

          <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold px-5 py-2 rounded-lg transition">
            ${state.awardSubTab === 'trophy' ? '🏆 Award Custom Trophy' : '🎖️ Apply Badge Update(s)'}
          </button>
        </form>
      </div>
    </details>
  `;
}

// ==========================================
// EVENT BINDINGS FOR HOME PAGE
// ==========================================
function bindHomeEvents(container, ctx) {
  const { isInstructor, myProfileId, quietTargetTab, quietCount, trophyProfiles, poll } = ctx;

  // Quiet work shortcut
  document.getElementById('quiet-work-btn')?.addEventListener('click', () => {
    navigateTo(quietCount > 0 ? quietTargetTab : 'schedule');
  });

  // Edit Milestone Countdown (TO/HO/CI)
  document.getElementById('edit-milestone-btn')?.addEventListener('click', async () => {
    const title = await showPrompt('Enter next unit milestone (leave blank to auto-show next HQ Activity):', { title: 'Next Unit Milestone', defaultValue: state.unitHome?.milestoneTitle || '', placeholder: 'e.g. Annual Camp 2026', confirmText: 'Next' });
    if (title === null) return;
    if (!title.trim()) {
      await setDoc(doc(db, 'settings', 'unitHome'), { milestoneTitle: '', milestoneDate: '', updatedAt: serverTimestamp() }, { merge: true });
      return;
    }
    const date = await showPrompt('Select the milestone date:', { title: 'Milestone Date', defaultValue: state.unitHome?.milestoneDate || todayISO(), inputType: 'date', confirmText: 'Save Milestone' });
    if (date === null) return;
    await setDoc(doc(db, 'settings', 'unitHome'), {
      milestoneTitle: title.trim(),
      milestoneDate: date.trim(),
      updatedAt: serverTimestamp()
    }, { merge: true });
  });

  // Sync Roster to Privacy-Safe Profiles (TO/HO/CI)
  document.getElementById('sync-profiles-btn')?.addEventListener('click', async () => {
    if (state.allUsers.length === 0) return;
    const batch = writeBatch(db);
    state.allUsers.forEach(u => {
      const pid = profileIdFromEmail(u.email);
      batch.set(doc(db, 'cadetProfiles', pid), {
        name: u.name || '',
        alias: u.alias || '',
        rank: u.rank || '',
        role: u.role || 'Cadet',
        level: u.level || 'N/A',
        birthday: u.birthday || '',
        updatedAt: serverTimestamp()
      }, { merge: true });
    });
    await batch.commit();
  });

  // Mobile Collapsible Picker Toggle
  document.getElementById('mobile-picker-toggle')?.addEventListener('click', () => {
    mobilePickerOpen = !mobilePickerOpen;
    renderHomePage(container);
  });

  // Profile Squad Filter & Search
  container.querySelectorAll('.hsq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.homeProfileSquadFilter = btn.dataset.hsq;
      renderHomePage(container);
    });
  });

  const searchEl = document.getElementById('home-prof-search');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      state.homeProfileSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderHomePage(container);
      const next = document.getElementById('home-prof-search');
      next?.focus();
      next?.setSelectionRange(pos, pos);
    });
  }

  // Select Profile (auto-collapses mobile picker)
  container.querySelectorAll('.select-prof-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.homeSelectedProfileId = btn.dataset.selectProf;
      mobilePickerOpen = false;
      renderHomePage(container);
    });
  });

  // Tap-to-View Badge Criteria Modal
  container.querySelectorAll('.badge-info-btn').forEach(btn => {
    btn.addEventListener('click', () => openBadgeInfoModal(btn.dataset.badgeInfo));
  });

  // Remove Custom Trophy (TO/HO/CI)
  container.querySelectorAll('.rm-trophy-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!(await showConfirm("Remove this trophy from the cadet's profile?", { title: 'Remove Trophy', confirmText: 'Remove', danger: true }))) return;
      const prof = state.allProfiles.find(x => x.id === btn.dataset.rmTrophyProf);
      if (!prof) return;
      const updated = (prof.trophies || []).filter(t => t.id !== btn.dataset.rmTrophyId);
      await updateDoc(doc(db, 'cadetProfiles', prof.id), {
        trophies: updated,
        updatedAt: serverTimestamp()
      });
    });
  });

  // Instructor Award Panel Events
  if (isInstructor) {
    const awardDetailsEl = document.getElementById('award-panel-details');
    if (awardDetailsEl) {
      awardDetailsEl.addEventListener('toggle', () => {
        awardPanelOpen = awardDetailsEl.open;
      });
    }

    container.querySelectorAll('.award-sub-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        awardPanelOpen = true;
        state.awardSubTab = btn.dataset.asub;
        renderHomePage(container);
      });
    });

    container.querySelectorAll('.trophy-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const titleEl = document.getElementById('aw-title');
        const iconEl = document.getElementById('aw-icon');
        if (titleEl) titleEl.value = btn.dataset.presetTitle;
        if (iconEl) iconEl.value = btn.dataset.presetIcon;
      });
    });

    // Multi-badge selection counter, row highlight & quick presets
    const badgeCountEl = document.getElementById('aw-badge-count');
    function refreshBadgePickerUI() {
      const chks = Array.from(container.querySelectorAll('.aw-badge-chk'));
      const selectedCount = chks.filter(c => c.checked).length;
      if (badgeCountEl) badgeCountEl.textContent = `${selectedCount} selected`;
      chks.forEach(c => {
        const row = c.closest('.aw-badge-row');
        if (!row) return;
        row.classList.toggle('border-navy-700', c.checked);
        row.classList.toggle('bg-indigo-50/40', c.checked);
        row.classList.toggle('border-slate-200', !c.checked);
        row.classList.toggle('bg-white', !c.checked);
      });
    }
    refreshBadgePickerUI();

    container.querySelectorAll('.aw-badge-chk').forEach(chk => {
      chk.addEventListener('change', refreshBadgePickerUI);
    });

    document.getElementById('aw-badge-clear')?.addEventListener('click', () => {
      container.querySelectorAll('.aw-badge-chk').forEach(c => { c.checked = false; });
      refreshBadgePickerUI();
    });

    const BADGE_PRESETS = {
      sec1_set: {
        drill_class: '3rd Class',
        law_enforcement: 'Police Procedures',
        road_civil_defence: 'Road Safety',
        community_policing: 'Crime Prevention',
        campcraft_atc: 'Campcraft',
        total_defence: 'Bronze'
      },
      sec2_set: {
        drill_class: '2nd Class',
        law_enforcement: 'Basic Law',
        road_civil_defence: 'Civil Defence',
        community_policing: 'CSSP',
        campcraft_atc: 'ATC',
        cpib_sana: 'SANA',
        total_defence: 'Silver'
      }
    };
    container.querySelectorAll('.aw-bpreset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = BADGE_PRESETS[btn.dataset.bpreset];
        if (!preset) return;
        Object.entries(preset).forEach(([badgeId, tierVal]) => {
          const chk = container.querySelector(`.aw-badge-chk[value="${badgeId}"]`);
          const sel = container.querySelector(`.aw-badge-tier[data-badge-tier-for="${badgeId}"]`);
          if (chk) chk.checked = true;
          if (sel && Array.from(sel.options).some(o => o.value === tierVal)) sel.value = tierVal;
        });
        refreshBadgePickerUI();
      });
    });

    // Whole-squad quick select
    container.querySelectorAll('.pick-sq-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sq = btn.dataset.pickSq;
        container.querySelectorAll('.aw-rec-chk').forEach(chk => {
          if (chk.dataset.profSq === sq) chk.checked = true;
        });
      });
    });
    document.getElementById('pick-clear-btn')?.addEventListener('click', () => {
      container.querySelectorAll('.aw-rec-chk').forEach(chk => { chk.checked = false; });
    });

    // Submit Award (Bulk Batch Write)
    document.getElementById('instructor-award-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const recipientIds = Array.from(container.querySelectorAll('.aw-rec-chk:checked')).map(c => c.value);
      if (recipientIds.length === 0) {
        await showAlert('Select at least one recipient.', { title: 'No Recipients Selected' });
        return;
      }

      const actor = formatRankName(state.currentUserProfile);
      const batch = writeBatch(db);

      if (state.awardSubTab === 'trophy') {
        const title = document.getElementById('aw-title').value.trim();
        const icon = document.getElementById('aw-icon').value.trim() || '🏆';
        const citation = document.getElementById('aw-citation').value.trim();
        const dateLabel = new Date().toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
        const nowMs = Date.now();

        recipientIds.forEach((pid, idx) => {
          const trophyObj = {
            id: `tr_${nowMs}_${idx}`,
            title,
            icon,
            citation,
            awardedBy: actor,
            dateLabel,
            awardedAtMs: nowMs
          };
          batch.update(doc(db, 'cadetProfiles', pid), {
            trophies: arrayUnion(trophyObj),
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
        e.target.reset();
        document.getElementById('aw-icon').value = '🏆';
        state.homeSelectedProfileId = recipientIds[0];
      } else {
        const checkedBadges = Array.from(container.querySelectorAll('.aw-badge-chk:checked')).map(c => {
          const badgeId = c.value;
          const sel = container.querySelector(`.aw-badge-tier[data-badge-tier-for="${badgeId}"]`);
          return { badgeId, badgeVal: sel ? sel.value : 'Earned' };
        });
        if (checkedBadges.length === 0) {
          await showAlert('Select at least one uniform badge to grant or revoke.', { title: 'No Badges Selected' });
          return;
        }
        recipientIds.forEach(pid => {
          const prof = trophyProfiles.find(x => x.id === pid);
          const nextBadges = { ...(prof?.badges || {}) };
          checkedBadges.forEach(({ badgeId, badgeVal }) => {
            const catBadge = BADGE_CATALOG.find(x => x.id === badgeId);
            if (badgeVal === '__REVOKE__') {
              delete nextBadges[badgeId];
            } else if (catBadge?.progressive) {
              const prev = getEarnedBadgeValue(nextBadges, catBadge);
              const prevIdx = prev ? catBadge.progressive.indexOf(prev) : -1;
              const nextIdx = catBadge.progressive.indexOf(badgeVal);
              const bestIdx = Math.max(prevIdx, nextIdx);
              nextBadges[badgeId] = bestIdx >= 0 ? catBadge.progressive[bestIdx] : badgeVal;
            } else {
              nextBadges[badgeId] = badgeVal;
            }
          });
          batch.update(doc(db, 'cadetProfiles', pid), {
            badges: nextBadges,
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
        state.homeSelectedProfileId = recipientIds[0];
      }
    });
  }

  // Unit Shoutouts
  document.getElementById('shoutout-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('shoutout-input');
    const message = input.value.trim();
    if (!message) return;
    await addDoc(collection(db, 'shoutouts'), {
      message,
      authorName: formatRankName(state.currentUserProfile),
      authorRole: state.activeRoleView,
      createdAt: serverTimestamp()
    });
    input.value = '';
    showToast('Shoutout posted!', 'success');
  });

  document.getElementById('toggle-shoutouts-btn')?.addEventListener('click', () => {
    showAllShoutouts = !showAllShoutouts;
    renderHomePage(container);
  });

  container.querySelectorAll('.del-shout-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Remove this shoutout from the Unit Hub?', { title: 'Remove Shoutout', confirmText: 'Remove', danger: true })) {
        await deleteDoc(doc(db, 'shoutouts', btn.dataset.delShout));
      }
    });
  });

  // Unit Pulse Poll Voting
  container.querySelectorAll('.poll-vote-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!poll?.id) return;
      const voteId = `${poll.id}_${myProfileId}`;
      await setDoc(doc(db, 'pollVotes', voteId), {
        pollId: poll.id,
        voterId: myProfileId,
        optionIndex: Number(btn.dataset.voteIdx),
        updatedAt: serverTimestamp()
      });
      showToast('Vote recorded.', 'success');
    });
  });

  // Create / Close Poll (TO/HO/CI)
  document.getElementById('poll-create-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = document.getElementById('poll-q').value.trim();
    const options = document.getElementById('poll-opts').value
      .split(',')
      .map(o => o.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (options.length < 2) {
      await showAlert('Enter at least 2 options separated by commas.', { title: 'Invalid Poll Options' });
      return;
    }
    await setDoc(doc(db, 'settings', 'unitHome'), {
      poll: {
        id: `poll_${Date.now()}`,
        question,
        options,
        createdBy: formatRankName(state.currentUserProfile)
      },
      updatedAt: serverTimestamp()
    }, { merge: true });
    e.target.reset();
  });

  document.getElementById('poll-clear-btn')?.addEventListener('click', async () => {
    if (await showConfirm('Close the current unit poll?', { title: 'Close Poll', confirmText: 'Close Poll', danger: true })) {
      await setDoc(doc(db, 'settings', 'unitHome'), {
        poll: null,
        updatedAt: serverTimestamp()
      }, { merge: true });
    }
  });

  // View All Badges breakdown modal (shows every tier earned, not just highest)
  document.getElementById('view-all-badges-btn')?.addEventListener('click', () => {
    ensureBadgeModal();
    const prof = ctx.activeProfile;
    if (!prof) return;
    const earned = prof.badges || {};
    const rows = [];
    BADGE_CATALOG.forEach(b => {
      const tiers = normalizeEarnedTierList(earned, b);
      tiers.forEach(t => {
        rows.push({ badge: b, tier: t });
      });
    });
    document.getElementById('bm-icon').innerHTML = '🎖️';
    document.getElementById('bm-title').textContent = `${formatRankName(prof)} — All Badges`;
    document.getElementById('bm-sub').textContent = `${rows.length} total badges earned (including lower tiers)`;
    document.getElementById('bm-body').innerHTML = rows.length === 0
      ? `<p class="text-xs text-slate-400">No badges recorded for this member yet.</p>`
      : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${rows.map(({ badge, tier }) => `
            <div class="flex items-center gap-2.5 border border-slate-200 rounded-xl p-2.5 bg-slate-50/60">
              ${renderBadgeVisual(badge, tier, 'w-9 h-9', 'text-xl')}
              <div class="min-w-0">
                <div class="text-xs font-bold text-navy-900 truncate">${escapeHtml(badge.name)}</div>
                <div class="text-[10px] font-semibold text-emerald-700">${escapeHtml(tier === 'Earned' ? 'Earned' : tier)} • Slot #${badge.slot || '—'}</div>
              </div>
            </div>
          `).join('')}
        </div>`;
    document.getElementById('badge-info-modal').classList.remove('hidden');
  });

  // Instagram Highlights Carousel
  bindInstagramEvents(container, isInstructor);
}
