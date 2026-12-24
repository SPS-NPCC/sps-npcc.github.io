import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  db, state, escapeHtml, profileIdFromEmail, BADGE_CATALOG,
  openPreviewModal, showConfirm, showAlert, getDisplayName,
  formatRankName, getCIRankOrder, showToast
} from "./core.js";

// Module-local UI state
let showGuides = true;
let tryOnMode = false;
let tryOnBadges = {};
let selectedBadgeInfo = null; // { badge, val, sideLabel, rowLabel, posNote }
let manageSeriesOpen = false;
let editingEpisodeId = null;

const UNIFORM_ROLES = ['Cadet', 'CL', 'CI'];

const STARTER_EPISODES = [
  {
    id: 'ep_starter_1',
    title: 'Ironing Shirt & Trousers',
    status: 'Coming Soon',
    url: '',
    summary: 'How to press crisp, distinct iron lines on your No. 3 shirt and trousers without multiple crease lines.',
    steps: [
      'Sleeve iron lines must start from the back of the shoulder lapels—distinct single line, no multiple lines.',
      'Press pockets flat with press studs clipped on; collars must be standing with lapels just touching the seamlines.',
      'Trouser front iron lines start from the inside of the 2 belt loops closest to the zipper; back iron lines meet at the centre seamline to form an inverted "V".',
      'Remove all loose threads and creases; trousers must minimally cover the ankles with hems parallel to the ground.'
    ]
  },
  {
    id: 'ep_starter_2',
    title: 'Beret Seasoning',
    status: 'Coming Soon',
    url: '',
    summary: 'Step-by-step guide to shaving, soaking, and shaping your beret so it sits cleanly on the head.',
    steps: [
      'Position the cap badge directly above the left eye.',
      'Keep the headband parallel to the ground, roughly 2 cm (1–2 fingers) above the eyebrows.',
      'Pull excess fabric neatly down to the right side so the beret fits snugly and does not shift.'
    ]
  },
  {
    id: 'ep_starter_3',
    title: 'Polishing Boots & Tying of Bootlaces',
    status: 'Coming Soon',
    url: '',
    summary: 'Blackening, polishing, and lacing your HQ-issued boots for a clean, parade-ready finish.',
    steps: [
      'Only HQ-issued boots are to be worn—keep the entire boot blackened and free of dirt or dust, including the sides.',
      'Wear only long, plain black socks; socks should be visible at the top of the boots.',
      'Tuck bootlaces neatly inside the collar of the boots after tying.'
    ]
  },
  {
    id: 'ep_starter_4',
    title: 'Pinning Badges & Name Tag',
    status: 'Coming Soon',
    url: '',
    summary: 'Using a ruler to keep your name tag, collar lapels, and buttons properly aligned.',
    steps: [
      'Name tag: centralised with reference to and pinned 1 cm above the right breast pocket flap.',
      'Buttons: all buttons point downwards, except shoulder buttons which point outwards.',
      'Collar lapels: just touching the seamlines of the collar; keep the shirt free of loose threads.'
    ]
  },
  {
    id: 'ep_starter_5',
    title: 'Final Inspection',
    status: 'Coming Soon',
    url: '',
    summary: 'Quick head-to-toe pre-parade mirror check covering attire, belt, grooming, and bearing.',
    steps: [
      'Shirt tucked in with gathers pushed to the side, showing at least 1½ of the belt width; belt dust-free, inserted from the left through all loops, runner 2 fingers from the end, buckle aligned with shirt buttons and zipper.',
      'Trousers worn at waist (not hips) with no gathers at bottom; long plain black socks and clean blackened boots.',
      'Male grooming: natural hair colour, short sides/back, hair off eyebrows/ears/collar, sideburns above half of ear, clean-shaven (except practising Sikhs), trimmed nails, black watch/strap only, no decorative accessories or visible tattoos, spectacle hooks/bands if needed.'
    ]
  }
];

function profileGroupOrder(p) {
  if (p?.role === 'CI') return 1;
  const map = { 'Sec 4': 2, 'Sec 3': 3, 'Sec 2': 4, 'Sec 1': 5, 'Graduated': 6 };
  return map[p?.level] || 9;
}

function compareProfiles(a, b) {
  return profileGroupOrder(a) - profileGroupOrder(b) ||
    (a?.role === 'CI' && b?.role === 'CI' ? getCIRankOrder(a.rank) - getCIRankOrder(b.rank) : 0) ||
    getDisplayName(a).localeCompare(getDisplayName(b));
}

// Backward-compatible lookup matching home.js
function getEarnedBadgeValue(earnedBadges = {}, badge) {
  if (!earnedBadges || !badge) return null;
  if (earnedBadges[badge.id]) return earnedBadges[badge.id];
  switch (badge.id) {
    case 'drill_class':
      return earnedBadges.drill_1st ? '1st Class' : null;
    case 'road_civil_defence':
      return earnedBadges.civil_defence ? 'Civil Defence' : (earnedBadges.road_safety ? 'Road Safety' : null);
    case 'community_policing':
      if (earnedBadges.pya) return 'PYA';
      if (earnedBadges.cybercrime) return 'Cybercrime Prevention';
      if (earnedBadges.cssp) return 'CSSP';
      if (earnedBadges.crime_prev) return 'Crime Prevention';
      return null;
    case 'campcraft_atc':
      if (earnedBadges.atc_stc) return 'ATC';
      if (earnedBadges.campcraft) return 'Campcraft';
      return null;
    case 'cpib_sana':
      return earnedBadges.sana ? 'SANA' : (earnedBadges.cpib ? 'CPIB' : null);
    case 'hfs':
      return earnedBadges.sgsecure ? 'Earned' : null;
    default:
      return null;
  }
}

function getBadgeImageUrl(badge, earnedVal = null) {
  if (!badge) return '';
  if (badge.images && earnedVal && badge.images[earnedVal]) {
    return badge.images[earnedVal];
  }
  return badge.image || '';
}

function renderBadgeImg(badge, earnedVal = null, sizeClass = 'w-8 h-8 sm:w-10 sm:h-10') {
  const src = getBadgeImageUrl(badge, earnedVal);
  if (!src) return `<span class="text-lg leading-none">${badge.icon}</span>`;
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(badge.name)}" class="${sizeClass} object-contain drop-shadow-xs select-none" onerror="this.classList.add('hidden');this.nextElementSibling.classList.remove('hidden');" /><span class="hidden text-lg leading-none">${badge.icon}</span>`;
}

// ==========================================
// DYNAMIC BADGE PLACEMENT ENGINE
// ==========================================
// Rules (facing the front of the uniform):
// - Lower slot number sits further to the WEARER'S LEFT (= VIEWER'S RIGHT on screen).
// - Compacted into rows of max 4 (bottom row fills first, remaining go to row above).
// - Each row is centered above the breast pocket button (odd -> middle badge aligned to button; even -> gap centered).
// - Wearer's Left Chest: Proficiency (1–8) compacted, Award (9–10) always on its own row above Proficiency.
// - Wearer's Right Chest: Badges (11–16) compacted into rows of max 4, sitting 1 cm above the name tag.
function makeRowFromItems(items) {
  return {
    itemsBySlot: items,
    screenItems: [...items].reverse()
  };
}

function computeChestLayout(earnedBadges = {}) {
  const getItems = (minSlot, maxSlot) =>
    BADGE_CATALOG
      .filter(b => b.slot >= minSlot && b.slot <= maxSlot)
      .sort((a, b) => a.slot - b.slot)
      .map(b => ({ badge: b, val: getEarnedBadgeValue(earnedBadges, b) }))
      .filter(item => !!item.val);

  const chunkRowsBottomUp = (items, maxPerRow = 4) => {
    const rows = [];
    for (let i = 0; i < items.length; i += maxPerRow) {
      rows.push(makeRowFromItems(items.slice(i, i + maxPerRow)));
    }
    return rows; // index 0 = bottom row
  };

  // Left chest: Proficiency (1-8) compacted, Award (9-10) always on its own top row
  const leftProfRows = chunkRowsBottomUp(getItems(1, 8), 4);
  const awardItems = getItems(9, 10);
  const leftAwardRows = awardItems.length > 0 ? [makeRowFromItems(awardItems)] : [];

  // Right chest: Enrichment / PD (11-14) on bottom row, Proficiency (15-16: HFS & TD) always above it
  const rightEnrichItems = getItems(11, 14);
  const rightProfItems = getItems(15, 16);
  const rightRows = [];
  if (rightEnrichItems.length > 0) rightRows.push(makeRowFromItems(rightEnrichItems));
  if (rightProfItems.length > 0) rightRows.push(makeRowFromItems(rightProfItems));

  return { leftProfRows, leftAwardRows, rightRows };
}

function buildPositionNote(sideLabel, rowIndex, totalInRow, posFromWearerLeft, isAwardRow) {
  const rowText = sideLabel.includes('Left') && isAwardRow
    ? 'Award row (centered directly above your top Proficiency row)'
    : sideLabel.includes('Right') && isAwardRow
      ? 'Upper Proficiency row (#15–16, above Enrichment)'
      : `Row ${rowIndex + 1} (counting up from the bottom)`;
  const alignText = totalInRow % 2 === 1
    ? (posFromWearerLeft === Math.ceil(totalInRow / 2)
        ? 'Center badge — align directly above the breast pocket button.'
        : 'Odd-numbered row — middle badge aligns to the pocket button.')
    : 'Even-numbered row — the center gap between the middle badges aligns to the pocket button.';
  const gapText = sideLabel.includes('Left')
    ? 'Pin bottom row flush directly on top of the left breast pocket flap (no gap).'
    : 'Place name tag 1 cm above the right breast pocket flap, then leave a 1 cm gap before the bottom badge row.';
  return `${sideLabel} • ${rowText} • #${posFromWearerLeft} from wearer's left (of ${totalInRow}). ${alignText} ${gapText}`;
}

function renderBadgeRow(rowObj, sideKey, sideLabel, rowIndex, isAwardRow = false) {
  const total = rowObj.itemsBySlot.length;
  return `
    <div class="flex items-center justify-center gap-[2px] sm:gap-[3px]">
      ${rowObj.screenItems.map(({ badge, val }) => {
        const posFromWearerLeft = rowObj.itemsBySlot.findIndex(x => x.badge.id === badge.id) + 1;
        const isSelected = selectedBadgeInfo?.badge?.id === badge.id;
        return `
          <button
            type="button"
            data-ubadge-id="${escapeHtml(badge.id)}"
            data-ubadge-val="${escapeHtml(String(val))}"
            data-ubadge-side="${escapeHtml(sideLabel)}"
            data-ubadge-row="${rowIndex}"
            data-ubadge-total="${total}"
            data-ubadge-pos="${posFromWearerLeft}"
            data-ubadge-award="${isAwardRow ? '1' : '0'}"
            title="#${badge.slot} ${escapeHtml(badge.name)}${val !== 'Earned' ? ` (${escapeHtml(val)})` : ''}"
            class="ubadge-pin relative group flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full transition transform hover:scale-110 focus:outline-none ${
              isSelected ? 'ring-2 ring-gold-400 scale-110 z-20' : ''
            }"
          >
            ${renderBadgeImg(badge, val, 'w-8 h-8 sm:w-10 sm:h-10')}
            ${showGuides ? `
              <span class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gold-400 text-navy-900 text-[9px] font-extrabold flex items-center justify-center shadow-xs pointer-events-none">
                ${badge.slot}
              </span>
            ` : ''}
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function getSeriesEpisodes() {
  const saved = state.unitHome?.uniformSeries;
  return Array.isArray(saved) ? saved : [];
}

function detectMediaLabel(url = '') {
  const u = String(url || '').toLowerCase();
  if (!u) return 'Guide';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'YouTube Video';
  if (u.includes('docs.google.com/presentation')) return 'Google Slides';
  if (u.includes('docs.google.com/document')) return 'Google Doc';
  if (u.includes('drive.google.com')) return 'Google Drive';
  if (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u)) return 'Image Guide';
  return 'Resource Link';
}

// ==========================================
// MAIN UNIFORM PAGE RENDERER
// ==========================================
export function renderUniformPage(container) {
  const profile = state.currentUserProfile;
  const role = state.activeRoleView;
  const isInstructor = ['TO', 'HO', 'CI'].includes(role);
  const canPickAny = ['TO', 'HO', 'CI', 'CL'].includes(role);
  const myProfileId = profileIdFromEmail(profile?.email || '');

  const allUniformProfiles = state.allProfiles
    .filter(p => UNIFORM_ROLES.includes(p.role))
    .sort(compareProfiles);

  if (!state.uniformSelectedProfileId || !allUniformProfiles.some(p => p.id === state.uniformSelectedProfileId)) {
    const mine = allUniformProfiles.find(p => p.id === myProfileId);
    state.uniformSelectedProfileId = mine ? mine.id : (allUniformProfiles[0]?.id || null);
  }

  const activeProfile = canPickAny
    ? (allUniformProfiles.find(p => p.id === state.uniformSelectedProfileId) || null)
    : (allUniformProfiles.find(p => p.id === myProfileId) || null);

  const sourceBadges = tryOnMode ? tryOnBadges : (activeProfile?.badges || {});
  const layout = computeChestLayout(sourceBadges);
  const totalShown = BADGE_CATALOG.filter(b => !!getEarnedBadgeValue(sourceBadges, b)).length;

  const displayName = (activeProfile ? getDisplayName(activeProfile) : getDisplayName(profile) || 'CADET').toUpperCase();
  const episodes = getSeriesEpisodes();

  // Build rows top-to-bottom for rendering (flex-col justify-end)
  const leftRowsTopDown = [
    ...layout.leftAwardRows.slice().reverse().map((r, i) => ({ r, idx: layout.leftAwardRows.length - 1 - i, isAward: true })),
    ...layout.leftProfRows.slice().reverse().map((r, i) => ({ r, idx: layout.leftProfRows.length - 1 - i, isAward: false }))
  ];
  const hasRightEnrich = layout.rightRows.some(r => r.itemsBySlot.some(it => it.badge.slot >= 11 && it.badge.slot <= 14));
  const rightRowsTopDown = layout.rightRows.slice().reverse().map((r, i) => {
    const idx = layout.rightRows.length - 1 - i;
    const isTopProf = r.itemsBySlot.some(it => it.badge.slot >= 15);
    return { r, idx, isAward: isTopProf && hasRightEnrich };
  });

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
              <span class="text-gold-400">Uniform & Insignia</span>
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight">👔 Uniform & Badge Placement Guide</h2>
            <p class="text-xs text-slate-300">Auto-calculated badge placement from your Digital Trophy Case, plus our uniform preparation mini-series.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="ug-toggle-guides" class="text-xs font-semibold px-3 py-1.5 rounded-lg border transition ${
              showGuides ? 'bg-gold-400 text-navy-900 border-gold-400' : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
            }">${showGuides ? '✓ Guides & Slots: ON' : 'Guides & Slots: OFF'}</button>
            <button type="button" id="ug-toggle-tryon" class="text-xs font-semibold px-3 py-1.5 rounded-lg border transition ${
              tryOnMode ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
            }">${tryOnMode ? '✨ Try-On Mode: ON' : '✨ Try-On Mode'}</button>
          </div>
        </div>
      </section>

      <!-- 1. INTERACTIVE UNIFORM DIAGRAM -->
      <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex flex-wrap items-center gap-2.5">
            ${canPickAny && allUniformProfiles.length > 0 ? `
              <label class="text-xs font-bold text-slate-700" for="ug-profile-select">Viewing:</label>
              <select id="ug-profile-select" class="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-navy-900 bg-white focus:outline-none focus:border-navy-700">
                ${allUniformProfiles.map(p => `
                  <option value="${escapeHtml(p.id)}" ${p.id === activeProfile?.id ? 'selected' : ''}>
                    ${escapeHtml(formatRankName(p))}${p.id === myProfileId ? ' (You)' : ''} — ${escapeHtml(p.role === 'CI' ? 'CI' : (p.level || p.role))}
                  </option>
                `).join('')}
              </select>
            ` : `
              <span class="text-sm font-bold text-navy-900">${escapeHtml(formatRankName(activeProfile || profile))}</span>
            `}
            <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${tryOnMode ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">
              ${tryOnMode ? `Previewing ${totalShown}/16 badges (not saved)` : `${totalShown}/16 earned badges`}
            </span>
          </div>
          <span class="text-[11px] text-slate-400">Perspective: <strong>Facing the front of the uniform</strong></span>
        </div>

        ${tryOnMode ? renderTryOnPanel(tryOnBadges) : ''}

        <!-- SHIRT DIAGRAM CONTAINER -->
        <div class="relative overflow-x-auto pb-2">
          <div class="min-w-[330px] max-w-2xl mx-auto">
            <!-- Shirt Fabric -->
            <div class="relative rounded-3xl bg-gradient-to-b from-[#132238] via-[#101d30] to-[#0b1524] border-2 border-[#1f3554] shadow-xl px-4 sm:px-10 pt-10 pb-10 text-white overflow-hidden">
              <!-- Subtle Collar Graphic -->
              <div class="absolute top-0 left-1/2 -translate-x-1/2 w-44 sm:w-56 h-10 pointer-events-none">
                <svg viewBox="0 0 220 44" class="w-full h-full">
                  <polygon points="0,0 110,40 70,0" fill="#1b304d" stroke="#2c4a73" stroke-width="1.5"/>
                  <polygon points="220,0 110,40 150,0" fill="#1b304d" stroke="#2c4a73" stroke-width="1.5"/>
                  <polygon points="70,0 110,40 150,0" fill="#09111e"/>
                </svg>
              </div>

              <!-- Center Button Placket -->
              <div class="absolute top-9 bottom-0 left-1/2 -translate-x-1/2 w-6 sm:w-7 bg-[#0d1828]/80 border-x border-[#223959]/70 flex flex-col items-center justify-start gap-12 pt-10 pointer-events-none">
                <span class="w-2.5 h-2.5 rounded-full bg-slate-400/80 ring-1 ring-slate-600"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-slate-400/80 ring-1 ring-slate-600"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-slate-400/80 ring-1 ring-slate-600"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-slate-400/80 ring-1 ring-slate-600"></span>
              </div>

              ${showGuides ? `
                <!-- Sleeve Unit Formation Markers -->
                <div class="hidden sm:flex absolute top-24 left-1.5 flex-col items-center text-[9px] text-gold-400/90 font-semibold pointer-events-none">
                  <span class="px-1.5 py-0.5 rounded bg-navy-900/80 border border-gold-400/40">5–7 cm</span>
                  <span class="text-[8px] text-slate-300 mt-0.5">(4 fingers)</span>
                  <div class="w-10 h-6 mt-1 rounded border border-dashed border-gold-400/60 flex items-center justify-center text-[7px] text-gold-300">Unit Patch</div>
                </div>
                <div class="hidden sm:flex absolute top-24 right-1.5 flex-col items-center text-[9px] text-gold-400/90 font-semibold pointer-events-none">
                  <span class="px-1.5 py-0.5 rounded bg-navy-900/80 border border-gold-400/40">5–7 cm</span>
                  <span class="text-[8px] text-slate-300 mt-0.5">(4 fingers)</span>
                  <div class="w-10 h-6 mt-1 rounded border border-dashed border-gold-400/60 flex items-center justify-center text-[7px] text-gold-300">Unit Patch</div>
                </div>
              ` : ''}

              <!-- Two Chest Columns -->
              <div class="relative z-10 grid grid-cols-2 gap-8 sm:gap-16 pt-4">
                <!-- VIEWER'S LEFT = WEARER'S RIGHT CHEST -->
                <div class="relative flex flex-col items-center">
                  <div class="text-center mb-2">
                    <div class="text-[10px] font-extrabold uppercase tracking-wider text-gold-400">Wearer's Right</div>
                    <div class="text-[9px] text-slate-400">(Viewer's Left • #11–16)</div>
                  </div>

                  <!-- Vertical Center Alignment Line -->
                  ${showGuides ? `<div class="absolute top-10 bottom-16 left-1/2 -translate-x-1/2 border-l border-dashed border-emerald-400/45 pointer-events-none"></div>` : ''}

                  <!-- Right Chest Badge Stack (fixed min-height so both pockets align horizontally) -->
                  <div class="relative z-10 flex flex-col items-center justify-end gap-[2px] sm:gap-[3px] min-h-[112px] sm:min-h-[136px] w-full">
                    ${rightRowsTopDown.length === 0 ? `
                      <div class="text-[10px] text-slate-400/80 border border-dashed border-slate-600/80 rounded-lg px-2.5 py-2 text-center bg-navy-900/40">
                        No right-chest badges
                      </div>
                    ` : rightRowsTopDown.map(item =>
                      renderBadgeRow(item.r, 'right', "Wearer's Right Chest", item.idx, false)
                    ).join('')}
                  </div>

                  <!-- 1 cm Gap above Name Tag -->
                  <div class="h-3.5 sm:h-4 flex items-center justify-center w-full">
                    ${showGuides ? `<span class="text-[9px] font-bold text-emerald-300 bg-[#0d1828]/90 px-1.5 rounded border border-emerald-500/40">↕ 1 cm gap</span>` : ''}
                  </div>

                  <!-- Name Tag -->
                  <div class="relative z-10 w-28 sm:w-36 h-6 sm:h-7 rounded-[3px] bg-black border border-slate-300 flex items-center justify-center px-1.5 shadow-sm">
                    <span class="text-[9px] sm:text-[10px] font-extrabold tracking-widest text-white truncate">${escapeHtml(displayName)}</span>
                  </div>

                  <!-- 1 cm Gap above Right Pocket -->
                  <div class="h-3.5 sm:h-4 flex items-center justify-center w-full">
                    ${showGuides ? `<span class="text-[9px] font-bold text-emerald-300 bg-[#0d1828]/90 px-1.5 rounded border border-emerald-500/40">↕ 1 cm gap</span>` : ''}
                  </div>

                  <!-- Right Breast Pocket -->
                  ${renderPocketSvg('right')}
                </div>

                <!-- VIEWER'S RIGHT = WEARER'S LEFT CHEST -->
                <div class="relative flex flex-col items-center">
                  <div class="text-center mb-2">
                    <div class="text-[10px] font-extrabold uppercase tracking-wider text-gold-400">Wearer's Left</div>
                    <div class="text-[9px] text-slate-400">(Viewer's Right • #1–10)</div>
                  </div>

                  <!-- Vertical Center Alignment Line -->
                  ${showGuides ? `<div class="absolute top-10 bottom-16 left-1/2 -translate-x-1/2 border-l border-dashed border-emerald-400/45 pointer-events-none"></div>` : ''}

                  <!-- Left Chest Badge Stack (directly flush on top of pocket!) -->
                  <div class="relative z-10 flex flex-col items-center justify-end gap-[2px] sm:gap-[3px] min-h-[164px] sm:min-h-[196px] w-full pb-0">
                    ${leftRowsTopDown.length === 0 ? `
                      <div class="text-[10px] text-slate-400/80 border border-dashed border-slate-600/80 rounded-lg px-2.5 py-2 mb-1 text-center bg-navy-900/40">
                        No left-chest badges
                      </div>
                    ` : leftRowsTopDown.map(item =>
                      renderBadgeRow(item.r, 'left', "Wearer's Left Chest", item.idx, item.isAward)
                    ).join('')}
                    ${showGuides && leftRowsTopDown.length > 0 ? `
                      <div class="absolute -bottom-0.5 right-0 sm:right-2 pointer-events-none">
                        <span class="text-[8px] font-bold text-amber-300 bg-[#0d1828]/95 px-1 rounded border border-amber-400/40">0 cm (flush)</span>
                      </div>
                    ` : ''}
                  </div>

                  <!-- Left Breast Pocket -->
                  ${renderPocketSvg('left')}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Selected Badge Info Card -->
        ${selectedBadgeInfo ? `
          <div class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex items-start justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                ${renderBadgeImg(selectedBadgeInfo.badge, selectedBadgeInfo.val, 'w-9 h-9')}
              </div>
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-extrabold text-navy-900">
                  Slot #${selectedBadgeInfo.badge.slot} — ${escapeHtml(selectedBadgeInfo.badge.name)}
                  ${selectedBadgeInfo.val !== 'Earned' ? `<span class="text-emerald-700">(${escapeHtml(selectedBadgeInfo.val)})</span>` : ''}
                </div>
                <p class="text-xs text-slate-700 leading-relaxed">${escapeHtml(selectedBadgeInfo.posNote)}</p>
              </div>
            </div>
            <button type="button" id="ug-close-info" class="text-xs text-slate-400 hover:text-slate-700 shrink-0">✕</button>
          </div>
        ` : `
          <p class="text-[11px] text-center text-slate-400">Tap any badge on the uniform to view its exact row, alignment, and pinning instructions.</p>
        `}

        <!-- Quick Rules Summary -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 text-[11px]">
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="font-bold text-navy-900">📐 Ordering & Alignment</div>
            <p class="text-slate-600 mt-0.5">Lower slot numbers go further to the <strong>wearer's left</strong> (viewer's right when facing the shirt). Odd rows align the middle badge to the pocket button; even rows center the middle gap.</p>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="font-bold text-navy-900">⬅️ Left Chest Spacing</div>
            <p class="text-slate-600 mt-0.5">Pin badges <strong>directly on top of the pocket flap</strong> with no gap. Up to 4 badges per row (5th+ starts Row 2). Awards (#9–10) sit centered above Proficiency rows.</p>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="font-bold text-navy-900">➡️ Right Chest & Sleeves</div>
            <p class="text-slate-600 mt-0.5">Name tag sits <strong>1 cm above</strong> the pocket flap, then a <strong>1 cm gap</strong> before Enrichment (#11–14). HFS & TD (#15–16) stay on their own row above Enrichment. Sleeves: <strong>5–7 cm (4 fingers)</strong>.</p>
          </div>
        </div>
      </section>

      <!-- 2. "HOW TO PREPARE YOUR UNIFORM" MINI-SERIES -->
      ${renderSeriesSection(episodes, isInstructor)}
    </div>
  `;

  bindUniformEvents(container, { activeProfile, isInstructor, canPickAny, episodes });
}

function renderPocketSvg(side) {
  return `
    <div class="relative w-32 sm:w-40 h-28 sm:h-32 rounded-b-lg bg-[#162840] border border-[#2a4466] shadow-inner flex flex-col items-center">
      <!-- Pocket Flap -->
      <svg viewBox="0 0 160 44" class="w-full h-10 sm:h-11 block shrink-0">
        <polygon points="0,0 160,0 160,22 80,40 0,22" fill="#1b304d" stroke="#304e75" stroke-width="1.5"/>
        <!-- Pocket Button -->
        <circle cx="80" cy="24" r="5" fill="#94a3b8" stroke="#475569" stroke-width="1.5"/>
      </svg>
      <!-- Center box pleat -->
      <div class="w-4 flex-1 border-x border-[#263f60]/80"></div>
      <span class="sr-only">${side} breast pocket</span>
    </div>
  `;
}

function renderTryOnPanel(badgesMap) {
  const sorted = [...BADGE_CATALOG].sort((a, b) => a.slot - b.slot);
  return `
    <div class="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-xs font-extrabold text-emerald-900">✨ Try-On Mode (Sandbox Preview)</div>
          <p class="text-[11px] text-emerald-800/80">Tick badges on or off to see how your placement shifts. Nothing here is saved to your profile.</p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" data-upreset="mine" class="ug-preset-btn text-[10px] font-semibold bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 px-2 py-1 rounded-lg">My Badges</button>
          <button type="button" data-upreset="sec1" class="ug-preset-btn text-[10px] font-semibold bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 px-2 py-1 rounded-lg">Sec 1</button>
          <button type="button" data-upreset="sec2" class="ug-preset-btn text-[10px] font-semibold bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 px-2 py-1 rounded-lg">Sec 2</button>
          <button type="button" data-upreset="full" class="ug-preset-btn text-[10px] font-semibold bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 px-2 py-1 rounded-lg">All 16</button>
          <button type="button" data-upreset="clear" class="ug-preset-btn text-[10px] font-semibold bg-white hover:bg-red-50 border border-slate-300 text-slate-600 px-2 py-1 rounded-lg">Clear</button>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        ${sorted.map(b => {
          const val = getEarnedBadgeValue(badgesMap, b);
          const checked = !!val;
          return `
            <div class="flex items-center justify-between gap-2 bg-white border ${checked ? 'border-emerald-400' : 'border-slate-200'} rounded-lg px-2.5 py-1.5 text-xs">
              <label class="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                <input type="checkbox" data-tryon-id="${escapeHtml(b.id)}" class="ug-tryon-chk rounded border-slate-300 text-emerald-600" ${checked ? 'checked' : ''} />
                <span class="text-[10px] font-bold text-slate-400 shrink-0">#${b.slot}</span>
                <span class="truncate font-semibold text-navy-900 text-[11px]" title="${escapeHtml(b.name)}">${escapeHtml(b.name)}</span>
              </label>
              ${b.progressive && checked ? `
                <select data-tryon-tier="${escapeHtml(b.id)}" class="ug-tryon-tier text-[10px] border border-slate-200 rounded px-1 py-0.5 bg-slate-50 text-slate-700 max-w-[92px]">
                  ${b.progressive.map(lvl => `<option value="${escapeHtml(lvl)}" ${val === lvl ? 'selected' : ''}>${escapeHtml(lvl)}</option>`).join('')}
                </select>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSeriesSection(episodes, isInstructor) {
  const editingEp = editingEpisodeId ? episodes.find(e => e.id === editingEpisodeId) : null;
  const displayList = episodes.length > 0 ? episodes : STARTER_EPISODES;
  const isStarterPreview = episodes.length === 0;

  return `
    <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 class="text-lg font-bold text-navy-900">🎬 How to Prepare Your Uniform</h3>
          <p class="text-xs text-slate-500 mt-0.5">Short step-by-step video & photo guides put together by our CIs and instructors.</p>
        </div>
        ${isInstructor && isStarterPreview ? `
          <button type="button" id="ug-load-starter" class="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-lg transition">
            + Activate 5-Episode Starter Series
          </button>
        ` : ''}
      </div>

      ${isStarterPreview ? `
        <div class="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900">
          ${isInstructor
            ? 'Showing the default 5-episode outline. Click <strong>Activate 5-Episode Starter Series</strong> above (or add your own below) to start attaching CI videos and images.'
            : 'Our instructors and CIs are filming this series — check back soon for each episode!'}
        </div>
      ` : ''}

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${displayList.map((ep, idx) => {
          const isReady = ep.status === 'Ready' && !!ep.url;
          const steps = Array.isArray(ep.steps) ? ep.steps.filter(Boolean) : [];
          return `
            <article class="rounded-xl border ${isReady ? 'border-slate-200 bg-white' : 'border-dashed border-slate-200 bg-slate-50/60'} p-4 flex flex-col justify-between gap-3 shadow-2xs">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-navy-900 text-gold-400">EP ${idx + 1}</span>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isReady ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }">${isReady ? `✓ ${detectMediaLabel(ep.url)}` : 'Coming Soon'}</span>
                </div>
                <h4 class="text-sm font-bold text-navy-900">${escapeHtml(ep.title)}</h4>
                ${ep.summary ? `<p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(ep.summary)}</p>` : ''}
                ${steps.length > 0 ? `
                  <ul class="text-[11px] text-slate-600 list-disc pl-4 space-y-1 pt-1">
                    ${steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
                  </ul>
                ` : ''}
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                ${isReady ? `
                  <button type="button" data-ep-open="${escapeHtml(ep.id)}" class="ug-ep-open text-xs font-bold text-white bg-navy-800 hover:bg-navy-700 px-3 py-1.5 rounded-lg transition">
                    ▶ Watch / Open Guide
                  </button>
                ` : `
                  <span class="text-[11px] text-slate-400 italic">Media not uploaded yet</span>
                `}

                ${isInstructor && !isStarterPreview ? `
                  <div class="flex items-center gap-1.5 text-[11px]">
                    ${idx > 0 ? `<button type="button" data-ep-move="${escapeHtml(ep.id)}" data-dir="-1" class="ug-ep-move px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600" title="Move up">↑</button>` : ''}
                    ${idx < displayList.length - 1 ? `<button type="button" data-ep-move="${escapeHtml(ep.id)}" data-dir="1" class="ug-ep-move px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600" title="Move down">↓</button>` : ''}
                    <button type="button" data-ep-edit="${escapeHtml(ep.id)}" class="ug-ep-edit text-navy-700 hover:underline font-semibold ml-1">Edit</button>
                    <button type="button" data-ep-del="${escapeHtml(ep.id)}" class="ug-ep-del text-red-500 hover:underline font-semibold">Delete</button>
                  </div>
                ` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>

      ${isInstructor ? `
        <details id="ug-manage-details" ${(manageSeriesOpen || editingEp) ? 'open' : ''} class="border-t border-slate-100 pt-4">
          <summary class="cursor-pointer text-xs font-bold text-navy-700 hover:underline">
            ${editingEp ? `✏️ Editing Episode: ${escapeHtml(editingEp.title)}` : '➕ Add / Manage Uniform Series Episodes (TO / HO / CI)'}
          </summary>
          <form id="ug-ep-form" class="mt-3 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div class="sm:col-span-2">
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Episode Title</label>
                <input type="text" id="ug-ep-title" required value="${escapeHtml(editingEp?.title || '')}" placeholder="e.g. Polishing Boots for Parade" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Status</label>
                <select id="ug-ep-status" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700">
                  <option value="Coming Soon" ${(editingEp?.status || 'Coming Soon') === 'Coming Soon' ? 'selected' : ''}>Coming Soon</option>
                  <option value="Ready" ${editingEp?.status === 'Ready' ? 'selected' : ''}>Ready (Published)</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Video / Slides / Image URL (YouTube or Google Drive — optional if Coming Soon)</label>
              <input type="url" id="ug-ep-url" value="${escapeHtml(editingEp?.url || '')}" placeholder="https://youtu.be/... or https://drive.google.com/file/d/..." class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Short Summary</label>
              <input type="text" id="ug-ep-summary" value="${escapeHtml(editingEp?.summary || '')}" placeholder="1–2 sentence overview of what this episode covers" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Quick Checklist Steps (one per line, optional)</label>
              <textarea id="ug-ep-steps" rows="3" placeholder="Brush off dust first&#10;Apply a thin layer of polish&#10;Buff in small circles" class="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-navy-700">${escapeHtml((editingEp?.steps || []).join('\n'))}</textarea>
            </div>
            <div class="flex items-center gap-2">
              <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition">
                ${editingEp ? 'Save Changes' : 'Add Episode'}
              </button>
              ${editingEp ? `<button type="button" id="ug-ep-cancel" class="text-xs text-slate-500 hover:underline">Cancel Edit</button>` : ''}
            </div>
          </form>
        </details>
      ` : ''}
    </section>
  `;
}

// ==========================================
// EVENT BINDINGS
// ==========================================
function bindUniformEvents(container, ctx) {
  const { activeProfile, isInstructor, episodes } = ctx;

  document.getElementById('ug-toggle-guides')?.addEventListener('click', () => {
    showGuides = !showGuides;
    renderUniformPage(container);
  });

  document.getElementById('ug-toggle-tryon')?.addEventListener('click', () => {
    tryOnMode = !tryOnMode;
    if (tryOnMode) {
      tryOnBadges = { ...(activeProfile?.badges || {}) };
    }
    selectedBadgeInfo = null;
    renderUniformPage(container);
  });

  document.getElementById('ug-profile-select')?.addEventListener('change', (e) => {
    state.uniformSelectedProfileId = e.target.value;
    selectedBadgeInfo = null;
    if (tryOnMode) {
      const next = state.allProfiles.find(p => p.id === e.target.value);
      tryOnBadges = { ...(next?.badges || {}) };
    }
    renderUniformPage(container);
  });

  // Badge pin tap
  container.querySelectorAll('.ubadge-pin').forEach(btn => {
    btn.addEventListener('click', () => {
      const badge = BADGE_CATALOG.find(b => b.id === btn.dataset.ubadgeId);
      if (!badge) return;
      const val = btn.dataset.ubadgeVal;
      const sideLabel = btn.dataset.ubadgeSide;
      const rowIdx = Number(btn.dataset.ubadgeRow);
      const total = Number(btn.dataset.ubadgeTotal);
      const pos = Number(btn.dataset.ubadgePos);
      const isAward = btn.dataset.ubadgeAward === '1';
      selectedBadgeInfo = {
        badge,
        val,
        posNote: buildPositionNote(sideLabel, rowIdx, total, pos, isAward)
      };
      renderUniformPage(container);
    });
  });

  document.getElementById('ug-close-info')?.addEventListener('click', () => {
    selectedBadgeInfo = null;
    renderUniformPage(container);
  });

  // Try-On controls
  if (tryOnMode) {
    container.querySelectorAll('.ug-tryon-chk').forEach(chk => {
      chk.addEventListener('change', () => {
        const b = BADGE_CATALOG.find(x => x.id === chk.dataset.tryonId);
        if (!b) return;
        const next = { ...tryOnBadges };
        if (chk.checked) {
          next[b.id] = b.progressive ? b.progressive[0] : 'Earned';
        } else {
          delete next[b.id];
          // Also clear legacy keys in preview so they don't keep re-appearing
          if (b.id === 'drill_class') delete next.drill_1st;
          if (b.id === 'road_civil_defence') { delete next.road_safety; delete next.civil_defence; }
          if (b.id === 'community_policing') { delete next.crime_prev; delete next.cssp; delete next.cybercrime; delete next.pya; }
          if (b.id === 'campcraft_atc') { delete next.campcraft; delete next.atc_stc; }
          if (b.id === 'cpib_sana') { delete next.cpib; delete next.sana; }
          if (b.id === 'hfs') delete next.sgsecure;
        }
        tryOnBadges = next;
        selectedBadgeInfo = null;
        renderUniformPage(container);
      });
    });

    container.querySelectorAll('.ug-tryon-tier').forEach(sel => {
      sel.addEventListener('change', () => {
        tryOnBadges = { ...tryOnBadges, [sel.dataset.tryonTier]: sel.value };
        renderUniformPage(container);
      });
    });

    container.querySelectorAll('.ug-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.upreset;
        if (preset === 'mine') {
          tryOnBadges = { ...(activeProfile?.badges || {}) };
        } else if (preset === 'clear') {
          tryOnBadges = {};
        } else if (preset === 'sec1') {
          tryOnBadges = {
            drill_class: '3rd Class',
            law_enforcement: 'Police Procedures',
            road_civil_defence: 'Road Safety',
            community_policing: 'Crime Prevention',
            campcraft_atc: 'Campcraft',
            total_defence: 'Bronze'
          };
        } else if (preset === 'sec2') {
          tryOnBadges = {
            drill_class: '2nd Class',
            law_enforcement: 'Basic Law',
            road_civil_defence: 'Civil Defence',
            community_policing: 'CSSP',
            campcraft_atc: 'ATC',
            cpib_sana: 'SANA',
            total_defence: 'Silver'
          };
        } else if (preset === 'full') {
          const all = {};
          BADGE_CATALOG.forEach(b => {
            all[b.id] = b.progressive ? b.progressive[b.progressive.length - 1] : 'Earned';
          });
          tryOnBadges = all;
        }
        selectedBadgeInfo = null;
        renderUniformPage(container);
      });
    });
  }

  // Series: Open media in existing preview modal
  container.querySelectorAll('.ug-ep-open').forEach(btn => {
    btn.addEventListener('click', () => {
      const ep = episodes.find(e => e.id === btn.dataset.epOpen);
      if (!ep || !ep.url) return;
      openPreviewModal(ep.title, `Uniform Guide • ${detectMediaLabel(ep.url)}`, ep.url);
    });
  });

  if (isInstructor) {
    const detailsEl = document.getElementById('ug-manage-details');
    detailsEl?.addEventListener('toggle', () => { manageSeriesOpen = detailsEl.open; });

    document.getElementById('ug-load-starter')?.addEventListener('click', async () => {
      const seeded = STARTER_EPISODES.map((ep, i) => ({ ...ep, id: `ep_${Date.now()}_${i}` }));
      await setDoc(doc(db, 'settings', 'unitHome'), {
        uniformSeries: seeded,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showToast('5-episode starter series activated.', 'success');
    });

    document.getElementById('ug-ep-cancel')?.addEventListener('click', () => {
      editingEpisodeId = null;
      renderUniformPage(container);
    });

    container.querySelectorAll('.ug-ep-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        editingEpisodeId = btn.dataset.epEdit;
        manageSeriesOpen = true;
        renderUniformPage(container);
        document.getElementById('ug-manage-details')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    container.querySelectorAll('.ug-ep-move').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.epMove;
        const dir = Number(btn.dataset.dir);
        const list = [...episodes];
        const i = list.findIndex(e => e.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        await setDoc(doc(db, 'settings', 'unitHome'), {
          uniformSeries: list,
          updatedAt: serverTimestamp()
        }, { merge: true });
      });
    });

    container.querySelectorAll('.ug-ep-del').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!(await showConfirm('Delete this episode from the Uniform Guide series?', { title: 'Delete Episode', confirmText: 'Delete', danger: true }))) return;
        const next = episodes.filter(e => e.id !== btn.dataset.epDel);
        if (editingEpisodeId === btn.dataset.epDel) editingEpisodeId = null;
        await setDoc(doc(db, 'settings', 'unitHome'), {
          uniformSeries: next,
          updatedAt: serverTimestamp()
        }, { merge: true });
      });
    });

    document.getElementById('ug-ep-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('ug-ep-title').value.trim();
      const status = document.getElementById('ug-ep-status').value;
      const url = document.getElementById('ug-ep-url').value.trim();
      const summary = document.getElementById('ug-ep-summary').value.trim();
      const steps = document.getElementById('ug-ep-steps').value
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);

      if (status === 'Ready' && !url) {
        await showAlert('Add a video, slides, or image URL before marking an episode as Ready.', { title: 'Missing Media Link' });
        return;
      }

      let nextList = [...episodes];
      if (editingEpisodeId) {
        nextList = nextList.map(ep =>
          ep.id === editingEpisodeId ? { ...ep, title, status, url, summary, steps } : ep
        );
      } else {
        nextList.push({
          id: `ep_${Date.now()}`,
          title,
          status,
          url,
          summary,
          steps,
          createdAtMs: Date.now()
        });
      }

      editingEpisodeId = null;
      manageSeriesOpen = false;
      await setDoc(doc(db, 'settings', 'unitHome'), {
        uniformSeries: nextList,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showToast('Uniform series episode saved.', 'success');
    });
  }
}
