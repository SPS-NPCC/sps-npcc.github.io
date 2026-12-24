import { doc, addDoc, updateDoc, deleteDoc, collection, arrayUnion, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, formatDate, openPreviewModal, isGoogleDriveUrl, getDomainLabel, navigateTo, showConfirm, showAlert, formatRankName, showToast, withButtonLock } from "./core.js";

// ==========================================
// PROMOTION ASSESSMENT REQUIREMENTS DATA (ON-PORTAL)
// ==========================================
const PROMOTION_ASSESSMENTS = {
  LCP: {
    label: 'LCP Test',
    subtitle: 'CDT → LCP',
    badgeNote: 'Passing this assessment earns both your LCP rank and the 3rd Class Drill Proficiency Badge.',
    badgeTone: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    drillsTitle: '3rd Class Foot Drills (18 Basic)',
    drills: [
      { sn: 1, name: 'Sedia (Attention)', timing: 'NIL' },
      { sn: 2, name: 'Senang Diri (Stand at Ease)', timing: 'NIL' },
      { sn: 3, name: 'Rehatkan Diri (Stand Easy)', timing: 'NIL' },
      { sn: 4, name: 'Ke Kanan Lurus (Right Dressing)', timing: 'UP – CHECK – BANG' },
      { sn: 5, name: 'Pandang Ke Hadapan Pandang (Eyes Front)', timing: 'NIL' },
      { sn: 6, name: 'Bergerak Ke Kiri / Kanan, Bertiga-tiga, Ke Kiri / Kanan Pusing (Static Left / Right Turn)', timing: 'TURN – CHECK – BANG' },
      { sn: 7, name: 'Menghadap Ke Hadapan / Belakang, Ke Kiri / Kanan / Belakang Pusing (Static About Turn)', timing: 'TURN – CHECK – BANG' },
      { sn: 8, name: 'Keluar Baris (Fall Out)', timing: 'TURN – CHECK – BANG – CHECK – LEFT – RIGHT – LEFT' },
      { sn: 9, name: 'Ke Hadapan Hormat (Salute to the Front)', timing: 'CHECK – UP' },
      { sn: 10, name: 'Sedia (Attention from Salute)', timing: 'CHECK – DOWN' },
      { sn: 11, name: "Ta'at Setia (Pledge Taking)", timing: 'CHECK – UP' },
      { sn: 12, name: 'Sedia (Attention from Pledge Taking)', timing: 'CHECK – DOWN' },
      { sn: 13, name: 'Bersurai (Dismissal)', timing: 'TURN – CHECK – BANG – CHECK – UP – CHECK – DOWN – CHECK – LEFT – RIGHT – LEFT' },
      { sn: 14, name: 'Hentak Kaki Cepat Hentak (Quick Mark Time)', timing: 'LEFT – RIGHT – LEFT …' },
      { sn: 15, name: 'Berhenti (Halt from Quick Mark Time)', timing: 'CHECK – BANG' },
      { sn: 16, name: 'Dari Kiri / Kanan / Tengah, Cepat Jalan (Quick March)', timing: 'LEFT – RIGHT – LEFT …' },
      { sn: 17, name: 'Berhenti (Halt from Quick March)', timing: 'CHECK – 1 – BANG' },
      { sn: 18, name: 'Hentak Kaki Hentak (Mark Time from Quick March)', timing: 'CHECK – IN – LEFT – RIGHT – LEFT …' }
    ],
    campcraftTitle: '9 Basic Knots',
    campcraft: [
      { group: 'Coilings', name: 'Simple Coil', time: '< 60 sec' },
      { group: 'Coilings', name: 'Old Navy Coil', time: '< 60 sec' },
      { group: 'Stopper Knots', name: 'Thumb Knot', time: '< 10 sec' },
      { group: 'Stopper Knots', name: 'Figure-of-Eight Knot', time: '< 10 sec' },
      { group: 'Loop Knots', name: 'Bowline', time: '< 30 sec' },
      { group: 'Loop Knots', name: 'Slip Knot', time: '< 15 sec' },
      { group: 'Bends', name: 'Reef Knot', time: '< 25 sec' },
      { group: 'Shortening', name: 'Chain Knot', time: '< 30 sec' },
      { group: 'Hitches', name: 'Clove Hitch', time: '< 30 sec' }
    ]
  },
  CPL: {
    label: 'CPL Test',
    subtitle: 'LCP → CPL',
    badgeNote: 'Note: Passing the CPL Test does NOT earn the 2nd Class Drill Badge. You will earn it only after becoming SGT and completing the 2nd Class Arm Drills.',
    badgeTone: 'bg-amber-50 border-amber-300 text-amber-900',
    drillsTitle: '2nd Class Foot Drills (5 Basic + 4 Intermediate)',
    drills: [
      { sn: 1, name: 'Maju (Forward from Quick Mark Time)', timing: 'CHECK – BANG – LEFT – RIGHT – LEFT …' },
      { sn: 2, name: 'Menghadap Ke Hadapan / Belakang, Ke Kiri / Kanan Pusing (Turning Halt from Quick March)', timing: 'CHECK – 1 – 2 – TURN – BANG' },
      { sn: 3, name: 'Dari Kiri / Kanan, Pandang Ke Kiri / Kanan Pandang (Eyes Left / Right)', timing: 'CHECK – UP' },
      { sn: 4, name: 'Pandang Ke Hadapan Pandang (Eyes Front from Eyes Left / Right)', timing: 'CHECK – DOWN' },
      { sn: 5, name: 'Dari Kiri / Kanan, Kiri / Kanan Belok (Wheeling Left / Right)', timing: 'NIL' },
      { sn: 6, name: 'Ke Kiri Pusing (Left Turn from Quick March)', timing: 'CHECK – BANG – LEFT – RIGHT – LEFT …' },
      { sn: 7, name: 'Ke Kanan Pusing (Right Turn from Quick March)', timing: 'CHECK – BANG – RIGHT – LEFT – RIGHT …' },
      { sn: 8, name: 'Ke Belakang Pusing (About Turn from Quick March)', timing: 'CHECK – 1 – 2 – 3 – BANG – LEFT – RIGHT – LEFT …' },
      { sn: 9, name: 'Dalam Siku Barisan, Ke Kanan Lurus (Elbow Dressing)', timing: 'UP – CHECK – BANG' }
    ],
    campcraftTitle: '14 Basic Knots + 3 Basic Lashings',
    campcraft: [
      { group: 'Coilings', name: 'Simple Coil', time: '< 50 sec' },
      { group: 'Coilings', name: 'Old Navy Coil', time: '< 50 sec' },
      { group: 'Stopper Knots', name: 'Thumb Knot', time: '< 5 sec' },
      { group: 'Stopper Knots', name: 'Figure-of-Eight Knot', time: '< 8 sec' },
      { group: 'Loop Knots', name: 'Bowline', time: '< 15 sec' },
      { group: 'Loop Knots', name: 'Slip Knot', time: '< 10 sec' },
      { group: 'Loop Knots', name: 'Manharness', time: '< 45 sec' },
      { group: 'Bends', name: 'Reef Knot', time: '< 20 sec' },
      { group: 'Bends', name: 'Sheet Bend', time: '< 25 sec' },
      { group: 'Shortening', name: 'Sheepshank', time: '< 30 sec' },
      { group: 'Shortening', name: 'Chain Knot', time: '< 25 sec' },
      { group: 'Hitches', name: 'Clove Hitch', time: '< 20 sec' },
      { group: 'Hitches', name: 'Timber Hitch', time: '< 35 sec' },
      { group: 'Hitches', name: 'Round Turn & Two Half-Hitches', time: '< 35 sec' },
      { group: 'Basic Lashings', name: 'Round Lashing', time: '< 4 mins' },
      { group: 'Basic Lashings', name: 'Shear Lashing', time: '< 5 mins' },
      { group: 'Basic Lashings', name: 'Square Lashing', time: '< 7 mins' }
    ]
  },
  SGT: {
    label: 'SGT Test',
    subtitle: 'CPL → SGT (CLC)',
    badgeNote: 'Completing the 2nd Class Arm Drills here earns your 2nd Class Drill Proficiency Badge.',
    badgeTone: 'bg-blue-50 border-blue-200 text-blue-900',
    drillsTitle: '2nd Class Arm Drills (18 Arm Drills)',
    drills: [
      { sn: 1, name: 'Attention — Sedia', timing: 'Check - Bang' },
      { sn: 2, name: 'Stand At Ease — Senang Diri', timing: 'Check - Bang' },
      { sn: 3, name: 'Stand Easy — Rehatkan Diri', timing: 'NIL' },
      { sn: 4, name: "Pledge Taking — Ta'at Setia", timing: '1 - Check - 1' },
      { sn: 5, name: "Attention from Pledge Taking — Sedia (from Ta'at Setia)", timing: '1 - Check - 1' },
      { sn: 6, name: 'Shoulder Arms from Order Arms — Rusok Senjata (from Turun Senjata)', timing: '1 - Check - 1' },
      { sn: 7, name: 'Present Arms from Shoulder Arms — Hormat Senjata (from Rusok Senjata)', timing: '1 - Check - 1 - Check - 1' },
      { sn: 8, name: 'Order Arms from Present Arms — Turun Senjata (from Hormat Senjata)', timing: '1 - Check - 1 - Check - 1' },
      { sn: 9, name: 'Quick March — Cepat Jalan', timing: 'Left – Right – Left …' },
      { sn: 10, name: 'Halt from Quick March — Berhenti', timing: 'Check – 1 – Bang' },
      { sn: 11, name: 'Quick Mark Time — Hentak Kaki, Cepat Hentak', timing: 'Left – Right – Left …' },
      { sn: 12, name: 'Quick Mark Time from Quick March — Hentak Kaki, Hentak', timing: 'Check – In – Left – Right – Left …' },
      { sn: 13, name: 'Halt from Quick Mark Time — Berhenti', timing: 'Check - Bang' },
      { sn: 14, name: 'Eyes Left in Quick March — Dari Kiri, Pandang Ke-kiri Pandang', timing: 'Check - Up' },
      { sn: 15, name: 'Eyes Right in Quick March — Dari Kanan, Pandang Ke-kanan Pandang', timing: 'Check - Up' },
      { sn: 16, name: 'Eyes Front in Quick March — Pandang Ke-hadapan Pandang', timing: 'Check - Down' },
      { sn: 17, name: 'Right Dressing — Kekanan Lurus', timing: 'Up - Check - Bang' },
      { sn: 18, name: 'Eyes Front — Pandang, Ke Hadapan, Pandang', timing: 'Nil' }
    ],
    campcraftTitle: 'All 14 Knots + All 5 Lashings',
    campcraft: [
      { group: 'Coilings', name: 'Simple Coil', time: '< 50 sec' },
      { group: 'Coilings', name: 'Old Navy Coil', time: '< 50 sec' },
      { group: 'Stopper Knots', name: 'Thumb Knot', time: '< 5 sec' },
      { group: 'Stopper Knots', name: 'Figure-of-Eight Knot', time: '< 8 sec' },
      { group: 'Loop Knots', name: 'Bowline', time: '< 15 sec' },
      { group: 'Loop Knots', name: 'Slip Knot', time: '< 8 sec' },
      { group: 'Loop Knots', name: 'Manharness', time: '< 30 sec' },
      { group: 'Bends', name: 'Reef Knot', time: '< 15 sec' },
      { group: 'Bends', name: 'Sheet Bend', time: '< 20 sec' },
      { group: 'Shortening', name: 'Sheepshank', time: '< 25 sec' },
      { group: 'Shortening', name: 'Chain Knot', time: '< 20 sec' },
      { group: 'Hitches', name: 'Clove Hitch', time: '< 15 sec' },
      { group: 'Hitches', name: 'Timber Hitch', time: '< 30 sec' },
      { group: 'Hitches', name: 'Round Turn & Two Half-Hitches', time: '< 35 sec' },
      { group: 'Basic Lashings', name: 'Round Lashing', time: '< 3 mins' },
      { group: 'Basic Lashings', name: 'Shear Lashing', time: '< 5 mins' },
      { group: 'Basic Lashings', name: 'Square Lashing', time: '< 6 mins' },
      { group: 'Advanced Lashings', name: 'Diagonal Lashing', time: '< 7 mins' },
      { group: 'Advanced Lashings', name: 'Gyn Lashing', time: '< 7 mins' }
    ]
  },
  SSGT: {
    label: 'SSGT Test',
    subtitle: 'SGT → SSGT',
    badgeNote: 'Covers 1st Class Foot Drills (3 Basic + 7 Intermediate) and 6 1st Class Arm Drills, plus faster Campcraft timings.',
    badgeTone: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    drillsTitle: '1st Class Foot Drills (3 Basic + 7 Intermediate) + 1st Class Arm Drills (6)',
    drills: [
      { sn: 1, name: 'Left / Right Pacing — Satu..Lima Langkah Ke Kiri / Kanan, Gerak', timing: '5 – 4 – 3 – 2 – 1 – BANG' },
      { sn: 2, name: 'Front / Back Pacing — Satu..Lima Langkah Ke Hadapan / Belakang, Gerak', timing: '5 – 4 – 3 – 2 – 1 – BANG' },
      { sn: 3, name: 'Filer Left / Right in Quick March — Dari Kiri / Kanan, Himpit Kiri / Kanan', timing: 'NIL' },
      { sn: 4, name: 'Memberi Hormat Semasa Berjalan, Ke Kiri / Kanan Hormat', timing: 'CHECK – UP – 2 – 3 – 4 – 5 – DOWN – LEFT – RIGHT – LEFT …' },
      { sn: 5, name: 'Memberi Hormat Semasa Berjalan, Ke Hadapan Hormat', timing: 'CHECK – 1 – BANG – CHECK – UP – CHECK – DOWN – …' },
      { sn: 6, name: 'Sizing — Yang Tinggi Ke Kanan, Rendah Ke Kiri, Dalam Satu Barisan, Paras', timing: 'TURN – CHECK – BANG – CHECK – LEFT – RIGHT – LEFT' },
      { sn: 7, name: 'Number Off 1 & 2 — Dari Kanan, Angka Satu Dan Dua Bilang', timing: "SATU – DUA – … IC / SIR / MA'AM" },
      { sn: 8, name: 'Nombor Ganjil Satu Langkah Ke Hadapan, Nombor Genap Satu Langkah Ke Belakang, Gerak', timing: '1 – BANG' },
      { sn: 9, name: 'Orang Yang Di Sebelah Kanan Diam, Nombor Ganjil Ke Kanan, Nombor Genap Ke Kiri…', timing: 'TURN – CHECK – BANG' },
      { sn: 10, name: 'Form 3 Ranks on Quick March — Jadikan Tiga Barisan, Cepat Jalan', timing: 'LEFT – RIGHT – LEFT …' },
      { sn: 11, name: 'Order Arms from Shoulder Arms — Turun Senjata (from Rusok Senjata)', timing: '1 - Check - 1 - Check - 1' },
      { sn: 12, name: 'Shoulder Arms from Present Arms — Rusok Senjata (from Hormat Senjata)', timing: '1 - Check - 1' },
      { sn: 13, name: 'Quick March from Quick Mark Time — Maju', timing: '—' },
      { sn: 14, name: 'High Port Arms — Julang Senjata', timing: '1 - Check - 1' },
      { sn: 15, name: 'Shoulder Arms from High Port Arms — Rusok Senjata (from Julang Senjata)', timing: '1 - Check - 1' },
      { sn: 16, name: 'Order Arms from High Port Arms — Turun Senjata (from Julang Senjata)', timing: '1 - Check - 1 - Check - 1' }
    ],
    campcraftTitle: 'All 14 Knots + All 5 Lashings (Faster Timings)',
    campcraft: [
      { group: 'Coilings', name: 'Simple Coil', time: '< 40 sec' },
      { group: 'Coilings', name: 'Old Navy Coil', time: '< 40 sec' },
      { group: 'Stopper Knots', name: 'Thumb Knot', time: '< 5 sec' },
      { group: 'Stopper Knots', name: 'Figure-of-Eight Knot', time: '< 6 sec' },
      { group: 'Loop Knots', name: 'Bowline', time: '< 10 sec' },
      { group: 'Loop Knots', name: 'Slip Knot', time: '< 8 sec' },
      { group: 'Loop Knots', name: 'Manharness', time: '< 30 sec' },
      { group: 'Bends', name: 'Reef Knot', time: '< 15 sec' },
      { group: 'Bends', name: 'Sheet Bend', time: '< 20 sec' },
      { group: 'Shortening', name: 'Sheepshank', time: '< 25 sec' },
      { group: 'Shortening', name: 'Chain Knot', time: '< 15 sec' },
      { group: 'Hitches', name: 'Clove Hitch', time: '< 15 sec' },
      { group: 'Hitches', name: 'Timber Hitch', time: '< 25 sec' },
      { group: 'Hitches', name: 'Round Turn & Two Half-Hitches', time: '< 35 sec' },
      { group: 'Basic Lashings', name: 'Round Lashing', time: '< 3 mins' },
      { group: 'Basic Lashings', name: 'Shear Lashing', time: '< 4 mins' },
      { group: 'Basic Lashings', name: 'Square Lashing', time: '< 5 mins' },
      { group: 'Advanced Lashings', name: 'Diagonal Lashing', time: '< 6 mins' },
      { group: 'Advanced Lashings', name: 'Gyn Lashing', time: '< 6 mins' }
    ]
  }
};

// Local UI state for assessment filter inside Hard Skills Hub
let activeTestFilter = 'LCP'; // 'LCP' | 'CPL' | 'SGT' | 'SSGT'
let activeTestSegment = 'drills'; // 'drills' | 'campcraft'

function getResourceMainCat(r) {
  return r.category === 'Drills' ? 'Drills' : 'Campcraft';
}

function getResourceSubCat(r) {
  if (r.subCategory) return r.subCategory;
  if (r.category === 'Knots') return 'Knots';
  if (r.category === 'Lashing') return 'Lashing';
  return '';
}

function matchesResourceFilter(r, filterKey) {
  if (filterKey === 'All') return true;
  const main = getResourceMainCat(r);
  const sub = getResourceSubCat(r);
  if (filterKey === 'Drills') return main === 'Drills';
  if (filterKey === 'Campcraft') return main === 'Campcraft';
  return sub === filterKey;
}

// ==========================================
// HARD SKILLS HUB (DRILL BADGE DISCLOSURES + BROKEN-DOWN CATEGORIES + ON-PORTAL TEST REQUIREMENTS)
// ==========================================
export function renderHardSkillsHub(container) {
  const isOfficerOrCI = ['TO', 'HO', 'CI'].includes(state.activeRoleView);
  const canCurate = ['TO', 'HO', 'CI', 'CL'].includes(state.activeRoleView);

  const filterPills = [
    { key: 'All', label: 'All' },
    { key: 'Drills', label: 'Drills (All)' },
    { key: '3rd Class', label: '3rd Class Drills' },
    { key: '2nd Class', label: '2nd Class Drills' },
    { key: '1st Class', label: '1st Class Drills' },
    { key: 'Campcraft', label: 'Campcraft (All)' },
    { key: 'Knots', label: 'Knots' },
    { key: 'Lashing', label: 'Lashing' }
  ];

  const catBadgeColors = {
    'Drills': 'bg-blue-100 text-blue-800',
    '3rd Class': 'bg-sky-100 text-sky-900',
    '2nd Class': 'bg-indigo-100 text-indigo-900',
    '1st Class': 'bg-purple-100 text-purple-900',
    'Campcraft': 'bg-emerald-100 text-emerald-900',
    'Knots': 'bg-emerald-100 text-emerald-800',
    'Lashing': 'bg-amber-100 text-amber-800'
  };

  const pendingExternalCount = state.allResources.filter(r => r.status === 'Pending Vetting').length;

  const visibleResources = state.allResources.filter(r => {
    const st = r.status || 'Approved';
    if (state.activeRoleView === 'Cadet') return st === 'Approved';
    if (state.activeRoleView === 'CL') {
      return st === 'Approved' || r.addedByEmail === state.currentUserProfile.email;
    }
    return true;
  });

  const filtered = visibleResources.filter(r => {
    const matchCat = matchesResourceFilter(r, state.skillFilter);
    const q = state.skillSearch.trim().toLowerCase();
    const sub = getResourceSubCat(r).toLowerCase();
    const matchText = !q ||
      (r.title || '').toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q) ||
      sub.includes(q);
    return matchCat && matchText;
  });

  const currentTest = PROMOTION_ASSESSMENTS[activeTestFilter] || PROMOTION_ASSESSMENTS.LCP;

  container.innerHTML = `
    <div class="space-y-6">
      <!-- HEADER + DRILL BADGE DISCLOSURES -->
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-navy-900">Hard Skills Hub</h2>
            <p class="text-xs text-slate-500 mt-0.5">Drills (1st, 2nd & 3rd Class) and Campcraft (Knots & Lashing) resources plus promotion test requirements.</p>
          </div>
          <input
            type="text"
            id="skill-search-input"
            value="${escapeHtml(state.skillSearch)}"
            placeholder="Search drills, knots, lashing..."
            class="border border-slate-300 rounded-xl px-3.5 py-2 text-sm w-full md:w-64 focus:outline-none focus:border-navy-700"
          />
        </div>

        <!-- Drill Badge Disclosure Notice -->
        <div class="bg-navy-900 text-white rounded-xl p-4 space-y-2 border border-gold-400/30">
          <div class="text-xs font-bold uppercase tracking-wider text-gold-400">ℹ️ Drill Proficiency Badge Disclosure</div>
          <ul class="text-xs text-slate-200 space-y-1.5 list-disc list-inside leading-relaxed">
            <li>To earn the relevant <strong>Drill Proficiency Badges</strong>, you must demonstrate proficiency according to the unit's Promotion Criteria.</li>
            <li><strong>3rd Class Drill Badge</strong> is linked to the <strong>LCP Promotion</strong> — passing the LCP assessment earns you <strong>both</strong>.</li>
            <li><strong>2nd Class Drill Badge</strong> is only earned <strong>after you become SGT</strong> and complete the <strong>2nd Class Arm Drills</strong>. Passing the <strong>CPL Test</strong> will <em>not</em> earn you the 2nd Class Drill Badge.</li>
          </ul>
        </div>

        <!-- Filter Pills -->
        <div class="flex flex-wrap gap-2">
          ${filterPills.map(p => `
            <button data-cat="${p.key}" class="cat-pill px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
              state.skillFilter === p.key
                ? 'bg-navy-900 text-gold-400 shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }">${escapeHtml(p.label)}</button>
          `).join('')}
        </div>
      </div>

      <!-- ON-PORTAL PROMOTION ASSESSMENT REQUIREMENTS -->
      <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-bold text-navy-900">📋 Promotion Assessment Requirements</h3>
            <p class="text-xs text-slate-500">Filter by upcoming promotion test to see which drills are tested and your time limits for each knot and lashing.</p>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${['LCP', 'CPL', 'SGT', 'SSGT'].map(tk => `
              <button type="button" data-testkey="${tk}" class="test-filter-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTestFilter === tk ? 'bg-navy-900 text-gold-400 shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }">${tk} Test</button>
            `).join('')}
          </div>
        </div>

        <div class="rounded-xl border px-3.5 py-2.5 text-xs font-medium ${currentTest.badgeTone}">
          <strong>${escapeHtml(currentTest.label)} (${escapeHtml(currentTest.subtitle)}):</strong> ${escapeHtml(currentTest.badgeNote)}
        </div>

        <div class="flex gap-2 border-b border-slate-200 pb-2">
          <button type="button" data-tseg="drills" class="tseg-btn px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            activeTestSegment === 'drills' ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }">🥾 Drills (${currentTest.drills.length})</button>
          <button type="button" data-tseg="campcraft" class="tseg-btn px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            activeTestSegment === 'campcraft' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }">🪢 Campcraft (${currentTest.campcraft.length})</button>
        </div>

        ${activeTestSegment === 'drills' ? `
          <div class="space-y-2">
            <h4 class="text-xs font-bold uppercase tracking-wide text-slate-500">${escapeHtml(currentTest.drillsTitle)}</h4>
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
              <table class="w-full text-left text-xs">
                <thead class="bg-navy-900 text-white">
                  <tr>
                    <th class="px-3 py-2 w-12">#</th>
                    <th class="px-3 py-2">Drill / Command</th>
                    <th class="px-3 py-2">Timing</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${currentTest.drills.map(d => `
                    <tr class="hover:bg-slate-50">
                      <td class="px-3 py-2 font-semibold text-slate-500">${d.sn}</td>
                      <td class="px-3 py-2 font-medium text-navy-900">${escapeHtml(d.name)}</td>
                      <td class="px-3 py-2 text-slate-600 whitespace-nowrap">${escapeHtml(d.timing)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <div class="space-y-2">
            <h4 class="text-xs font-bold uppercase tracking-wide text-slate-500">${escapeHtml(currentTest.campcraftTitle)}</h4>
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
              <table class="w-full text-left text-xs">
                <thead class="bg-emerald-900 text-white">
                  <tr>
                    <th class="px-3 py-2">Category</th>
                    <th class="px-3 py-2">Knot / Lashing</th>
                    <th class="px-3 py-2 w-28">Time Limit</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${currentTest.campcraft.map(c => `
                    <tr class="hover:bg-slate-50">
                      <td class="px-3 py-2 text-slate-500 font-semibold">${escapeHtml(c.group)}</td>
                      <td class="px-3 py-2 font-medium text-navy-900">${escapeHtml(c.name)}</td>
                      <td class="px-3 py-2 font-bold text-emerald-800 whitespace-nowrap">${escapeHtml(c.time)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `}
      </section>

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
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Material Title</label>
            <input type="text" id="res-title" required placeholder="e.g. Square Lashing Step-by-Step Guide" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select id="res-category" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
              <option value="Drills">Drills</option>
              <option value="Campcraft">Campcraft</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Sub-Category / Segment (Optional)</label>
            <select id="res-subcategory" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700">
              <option value="">General (All Drills)</option>
              <option value="3rd Class">3rd Class</option>
              <option value="2nd Class">2nd Class</option>
              <option value="1st Class">1st Class</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Link (Google Drive, YouTube, or External Website)</label>
            <input type="url" id="res-url" required placeholder="https://drive.google.com/file/d/... or https://www.youtube.com/..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            ${state.activeRoleView === 'CL' ? `
              <p class="text-[11px] text-amber-700 mt-1">
                <strong>Note for CLs:</strong> Google Drive links publish immediately. YouTube or external websites will be sent to your CIs/Officers for vetting before cadets can see them.
              </p>
            ` : `
              <p class="text-[11px] text-slate-400 mt-1">Links added by CIs, HOs, and TOs publish immediately to cadets.</p>
            `}
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Short Notes / Key Takeaways (Optional)</label>
            <input type="text" id="res-desc" placeholder="e.g. Required for LCP Campcraft test." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
          </div>
          <div class="md:col-span-2">
            <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold px-6 py-2.5 rounded-lg transition">
              ${state.activeRoleView === 'CL' ? 'Submit Material' : 'Publish to Hard Skills Hub'}
            </button>
          </div>
        </form>
      </details>
      ` : ''}

      <!-- RESOURCE CARDS -->
      ${filtered.length === 0 ? `
        <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p class="text-sm font-semibold text-slate-600">No materials found in this category yet.</p>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${filtered.map(r => {
            const st = r.status || 'Approved';
            const isDrive = isGoogleDriveUrl(r.url);
            const mainCat = getResourceMainCat(r);
            const subCat = getResourceSubCat(r);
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
                      <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${catBadgeColors[mainCat] || 'bg-slate-100 text-slate-700'}">
                        ${escapeHtml(mainCat)}
                      </span>
                      ${subCat ? `
                        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${catBadgeColors[subCat] || 'bg-slate-100 text-slate-700'}">
                          ${escapeHtml(subCat)}
                        </span>
                      ` : ''}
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

  // Dynamic sub-category options based on main category
  const catSel = document.getElementById('res-category');
  const subSel = document.getElementById('res-subcategory');
  if (catSel && subSel) {
    catSel.addEventListener('change', () => {
      if (catSel.value === 'Drills') {
        subSel.innerHTML = `
          <option value="">General (All Drills)</option>
          <option value="3rd Class">3rd Class</option>
          <option value="2nd Class">2nd Class</option>
          <option value="1st Class">1st Class</option>
        `;
      } else {
        subSel.innerHTML = `
          <option value="">General (All Campcraft)</option>
          <option value="Knots">Knots</option>
          <option value="Lashing">Lashing</option>
        `;
      }
    });
  }

  // Test requirement filter buttons
  container.querySelectorAll('.test-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTestFilter = btn.dataset.testkey;
      renderHardSkillsHub(container);
    });
  });

  container.querySelectorAll('.tseg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTestSegment = btn.dataset.tseg;
      renderHardSkillsHub(container);
    });
  });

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
      const mainCategory = document.getElementById('res-category').value;
      const subCategory = document.getElementById('res-subcategory').value;

      await addDoc(collection(db, 'resources'), {
        title: document.getElementById('res-title').value.trim(),
        category: mainCategory,
        subCategory: subCategory || '',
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
        showToast('External link submitted for CI/Officer vetting.', 'info');
        await showAlert('External link submitted! A CI or Officer will vet and approve it before it appears to cadets.', { title: 'Submitted for Vetting' });
      } else {
        showToast('Material published to Hard Skills Hub.', 'success');
      }
    });
  }

  container.querySelectorAll('.preview-res-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.allResources.find(r => r.id === btn.dataset.previewId);
      if (item) {
        const sub = getResourceSubCat(item);
        const catLabel = sub ? `${getResourceMainCat(item)} • ${sub}` : getResourceMainCat(item);
        openPreviewModal(item.title, `${catLabel} • Added by ${item.addedByName || 'Unit'}`, item.url);
      }
    });
  });

  container.querySelectorAll('.del-res-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this material from the Hard Skills Hub?', { title: 'Delete Material', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'resources', btn.dataset.delRes));
        showToast('Material deleted.', 'info');
      }
    });
  });
}

// ==========================================
// REFLECTION BOARD (DUAL-MODE: END-OF-TERM PROMPTS + PRIVATE/PUBLIC JOURNALS)
// ==========================================
export function renderReflectionBoard(container) {
  const role = state.activeRoleView;
  const canComment = ['TO', 'HO', 'CI'].includes(role);
  const canModerate = ['TO', 'HO'].includes(role);
  const myEmail = (state.currentUserProfile?.email || '').toLowerCase();
  const prompts = Array.isArray(state.allReflectionPrompts) ? state.allReflectionPrompts : [];

  // Eligible roster for completion tracking (Cadets & CLs)
  const eligibleRoster = (state.allUsers || []).filter(u => ['Cadet', 'CL'].includes(u.role));
  const profileRoster = (state.allProfiles || []).filter(p => ['Cadet', 'CL'].includes(p.role));

  // Private reflections are visible only to TO / HO / CI and the author who posted them
  const visibleReflections = state.allReflections.filter(post => {
    if (!post.isPrivate) return true;
    if (canComment) return true;
    return (post.authorEmail || '').toLowerCase() === myEmail;
  });

  const replyBadgeColor = (r) => {
    if (r === 'TO') return 'bg-purple-900 text-gold-400';
    if (r === 'CI') return 'bg-blue-700 text-white';
    return 'bg-navy-900 text-gold-400';
  };

  container.innerHTML = `
    <div class="space-y-6">
      <!-- END-OF-TERM PROMPTS & SUBMISSION PROGRESS -->
      <section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-navy-900">📌 End-of-Term Reflection Prompts</h2>
            <p class="text-xs text-slate-500 mt-0.5">Required reflections with deadlines. Unanswered prompts also appear under your tasks.</p>
          </div>
        </div>

        ${canComment ? `
          <details class="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
            <summary class="px-4 py-2.5 cursor-pointer text-xs font-bold text-navy-900 hover:bg-slate-100">
              ➕ Pose End-of-Term Reflection Question (TO / HO / CI)
            </summary>
            <form id="prompt-create-form" class="p-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input type="text" id="pr-term" required placeholder="Term (e.g. Term 1 2027)" class="sm:col-span-3 border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white" />
              <input type="date" id="pr-due" required class="sm:col-span-3 border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white" />
              <select id="pr-targets" class="sm:col-span-3 border border-slate-300 rounded-lg px-2.5 py-2 text-xs bg-white">
                <option value="BOTH">Cadets & CLs</option>
                <option value="CADET">Cadets Only</option>
                <option value="CL">CLs Only</option>
              </select>
              <button type="submit" class="sm:col-span-3 bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold rounded-lg py-2 transition">Publish Prompt</button>
              <input type="text" id="pr-question" required placeholder="Reflection question (e.g. What was your biggest leadership takeaway this term?)" class="sm:col-span-12 border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white" />
            </form>
          </details>
        ` : ''}

        ${prompts.length === 0 ? `
          <div class="border border-dashed border-slate-200 rounded-xl p-5 text-center text-xs text-slate-400">
            No end-of-term reflection prompts posed yet.
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${prompts.map(pr => {
              const targets = Array.isArray(pr.targetRoles) && pr.targetRoles.length > 0 ? pr.targetRoles : ['Cadet', 'CL'];
              const isEligibleRole = targets.includes(role);
              const mySubmission = state.allReflections.find(r => r.promptId === pr.id && (r.authorEmail || '').toLowerCase() === myEmail);

              // Completion progress for staff (uses users roster if loaded, else falls back to unique submitter emails)
              const eligibleUsers = eligibleRoster.filter(u => targets.includes(u.role));
              const submittedEmails = new Set(
                state.allReflections
                  .filter(r => r.promptId === pr.id && r.authorEmail)
                  .map(r => (r.authorEmail || '').toLowerCase())
              );
              const denom = eligibleUsers.length > 0 ? eligibleUsers.length : Math.max(submittedEmails.size, profileRoster.length);
              const doneCount = eligibleUsers.length > 0
                ? eligibleUsers.filter(u => submittedEmails.has((u.email || '').toLowerCase())).length
                : submittedEmails.size;
              const pct = denom > 0 ? Math.min(100, Math.round((doneCount / denom) * 100)) : 0;
              const pendingNames = eligibleUsers
                .filter(u => !submittedEmails.has((u.email || '').toLowerCase()))
                .map(u => formatRankName(u));

              return `
                <article class="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-navy-900 text-gold-400">${escapeHtml(pr.term || 'Term')}</span>
                      <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">${escapeHtml(targets.join(' & '))}</span>
                      ${pr.dueDate ? `<span class="text-[11px] font-semibold text-slate-600">Due: <strong>${escapeHtml(pr.dueDate)}</strong></span>` : ''}
                    </div>
                    ${canModerate ? `<button type="button" data-del-prompt="${escapeHtml(pr.id)}" class="del-prompt-btn text-[11px] text-red-500 hover:underline shrink-0">Delete</button>` : ''}
                  </div>

                  <h3 class="text-sm font-bold text-navy-900 leading-snug">${escapeHtml(pr.question)}</h3>

                  ${canComment ? `
                    <div class="space-y-1.5 bg-white border border-slate-200 rounded-lg p-3">
                      <div class="flex items-center justify-between text-[11px]">
                        <span class="font-bold text-navy-900">Submission Rate</span>
                        <span class="font-extrabold text-emerald-700">${doneCount}/${denom} (${pct}%)</span>
                      </div>
                      <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div class="h-full bg-emerald-600 transition-all" style="width: ${pct}%"></div>
                      </div>
                      ${pendingNames.length > 0 ? `
                        <p class="text-[10px] text-slate-500 pt-0.5">Pending: ${escapeHtml(pendingNames.slice(0, 6).join(', '))}${pendingNames.length > 6 ? ` +${pendingNames.length - 6} more` : ''}</p>
                      ` : (eligibleUsers.length > 0 ? `<p class="text-[10px] text-emerald-700 font-semibold">✓ All eligible members submitted</p>` : '')}
                    </div>
                  ` : ''}

                  ${isEligibleRole ? (
                    mySubmission ? `
                      <div class="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                        ✓ Submitted on ${formatDate(mySubmission.createdAt)}
                      </div>
                    ` : `
                      <button type="button" data-answer-prompt="${escapeHtml(pr.id)}" class="answer-prompt-btn w-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2 rounded-lg transition">
                        Answer This Prompt
                      </button>
                    `
                  ) : ''}
                </article>
              `;
            })}
          </div>
        `}
      </section>

      <!-- REFLECTION FORM + WALL -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 h-fit">
          <h2 class="text-lg font-bold text-navy-900">Share a Reflection</h2>
          <p class="text-xs text-slate-500 mt-0.5 mb-4">Answer an end-of-term prompt or journal private training feedback for instructors.</p>
          <form id="reflection-form" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Prompt Link (Optional)</label>
              <select id="ref-prompt-select" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:border-navy-700">
                <option value="">General / Training Reflection</option>
                ${prompts.map(pr => `<option value="${escapeHtml(pr.id)}">${escapeHtml(pr.term ? `[${pr.term}] ` : '')}${escapeHtml(pr.question)}</option>`).join('')}
              </select>
            </div>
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
          ` : visibleReflections.map(post => {
            const linkedPrompt = post.promptId ? prompts.find(p => p.id === post.promptId) : null;
            return `
              <div class="bg-white rounded-2xl shadow-sm border ${post.isPrivate ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'} p-5 space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="font-bold text-sm text-navy-900">${escapeHtml(post.authorName)}</span>
                      <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">${escapeHtml(post.authorRole)}</span>
                      ${linkedPrompt ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">📌 ${escapeHtml(linkedPrompt.term || 'End-of-Term')}</span>` : ''}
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
                    <input type="text" required placeholder="Write a ${escapeHtml(role)} comment..." class="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-navy-700" />
                    <button type="submit" class="bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition shrink-0">
                      Comment
                    </button>
                  </form>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;

  // Create prompt
  document.getElementById('prompt-create-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawTarget = document.getElementById('pr-targets').value;
    const targetRoles = rawTarget === 'CADET' ? ['Cadet'] : rawTarget === 'CL' ? ['CL'] : ['Cadet', 'CL'];
    await addDoc(collection(db, 'reflectionPrompts'), {
      term: document.getElementById('pr-term').value.trim(),
      dueDate: document.getElementById('pr-due').value,
      question: document.getElementById('pr-question').value.trim(),
      targetRoles,
      createdBy: formatRankName(state.currentUserProfile),
      createdAt: serverTimestamp()
    });
    e.target.reset();
    showToast('Reflection prompt published.', 'success');
  });

  // Delete prompt
  container.querySelectorAll('.del-prompt-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this reflection prompt?', { title: 'Delete Prompt', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'reflectionPrompts', btn.dataset.delPrompt));
        showToast('Reflection prompt deleted.', 'info');
      }
    });
  });

  // Prefill reflection form from a prompt
  container.querySelectorAll('.answer-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pr = prompts.find(p => p.id === btn.dataset.answerPrompt);
      if (!pr) return;
      const sel = document.getElementById('ref-prompt-select');
      const topicEl = document.getElementById('ref-topic');
      if (sel) sel.value = pr.id;
      if (topicEl) topicEl.value = `${pr.term || 'End-of-Term'} Reflection`;
      topicEl?.focus();
      topicEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  // Submit reflection
  document.getElementById('reflection-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const isPrivate = !!document.getElementById('ref-private-toggle')?.checked;
    const promptId = String(document.getElementById('ref-prompt-select')?.value || '').trim();
    await addDoc(collection(db, 'reflections'), {
      promptId: promptId || null,
      topic: document.getElementById('ref-topic').value.trim(),
      body: document.getElementById('ref-body').value.trim(),
      authorEmail: state.currentUserProfile.email,
      authorName: formatRankName(state.currentUserProfile),
      authorRole: role,
      isPrivate,
      comments: [],
      createdAt: serverTimestamp()
    });
    e.target.reset();
    showToast(isPrivate ? 'Private reflection posted (TO/HO/CI only).' : 'Reflection posted to Unit Wall.', 'success');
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
          authorRole: role,
          text,
          dateLabel: today
        })
      });
      input.value = '';
      showToast('Comment posted.', 'success');
    });
  });

  container.querySelectorAll('.del-ref-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Delete this reflection post?', { title: 'Delete Reflection', confirmText: 'Delete', danger: true })) {
        await deleteDoc(doc(db, 'reflections', btn.dataset.delRef));
        showToast('Reflection deleted.', 'info');
      }
    });
  });
}
