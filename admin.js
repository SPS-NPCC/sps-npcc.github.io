import { doc, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db, state, escapeHtml, parseBirthdayToMMDD, formatBirthdayMMDD } from "./core.js";

const MONTHS = [
  { val: '01', label: 'Jan' }, { val: '02', label: 'Feb' }, { val: '03', label: 'Mar' },
  { val: '04', label: 'Apr' }, { val: '05', label: 'May' }, { val: '06', label: 'Jun' },
  { val: '07', label: 'Jul' }, { val: '08', label: 'Aug' }, { val: '09', label: 'Sep' },
  { val: '10', label: 'Oct' }, { val: '11', label: 'Nov' }, { val: '12', label: 'Dec' }
];

export function renderAdminPanel(container) {
  const roleOrder = { TO: 1, HO: 2, CI: 3, CL: 4, Cadet: 5 };
  const sorted = [...state.allUsers].sort((a, b) =>
    (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9) || (a.name || '').localeCompare(b.name || '')
  );

  const dayOptions = Array.from({ length: 31 }, (_, i) => {
    const v = String(i + 1).padStart(2, '0');
    return `<option value="${v}">${i + 1}</option>`;
  }).join('');

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="space-y-4">
        <!-- Single Add / Edit Member -->
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div class="flex items-center justify-between mb-1">
            <h2 class="text-lg font-bold text-navy-900" id="admin-form-title">Add / Edit Member</h2>
            <button type="button" id="admin-form-reset" class="hidden text-xs text-slate-500 hover:underline">Clear</button>
          </div>
          <p class="text-xs text-slate-500 mb-4">Click "Edit" on any member below to update their rank, squad, role, or birthday.</p>
          <form id="add-user-form" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Google Email</label>
              <input type="email" id="f-email" required placeholder="cadet@gmail.com" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input type="text" id="f-name" required placeholder="e.g. Ryan Tan" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-navy-700" />
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Rank</label>
                <input type="text" id="f-rank" required placeholder="CPL" class="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:border-navy-700" />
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
                  <option value="Sec 1">Sec 1</option>
                  <option value="Sec 2">Sec 2</option>
                  <option value="Sec 3">Sec 3</option>
                  <option value="Sec 4">Sec 4</option>
                  <option value="N/A">N/A</option>
                </select>
              </div>
            </div>

            <!-- Birthday (Day & Month Only — No Year Stored) -->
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
              <code>email, name, rank, role, squad, birthday</code><br/>
              Birthday is optional (e.g. <code>26 Jun</code> or <code>26/06</code>; any year is auto-stripped). Existing admin rights are preserved.
            </p>
            <textarea id="bulk-csv" rows="5" required placeholder="alex@students.edu.sg, Alex Lim, LCP, Cadet, Sec 1, 26 Jun&#10;ben@students.edu.sg, Ben Koh, SGT, CL, Sec 3, 14/02" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-navy-700"></textarea>
            <button type="submit" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 rounded-lg transition">
              Import All Lines
            </button>
            <p id="bulk-status" class="text-[11px] text-emerald-700 hidden"></p>
          </form>
        </details>
      </div>

      <!-- Roster Table -->
      <div class="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-lg font-bold text-navy-900">Unit Roster (${sorted.length})</h2>
            <p class="text-xs text-slate-500">Only listed emails can sign in to the portal.</p>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th class="py-2 pr-3">Member</th>
                <th class="py-2 px-3">Role / Squad</th>
                <th class="py-2 px-3">Birthday</th>
                <th class="py-2 px-3">Admin</th>
                <th class="py-2 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${sorted.map(u => {
                const bdayLabel = formatBirthdayMMDD(u.birthday);
                return `
                  <tr class="hover:bg-slate-50">
                    <td class="py-3 pr-3">
                      <div class="font-semibold text-navy-900">${escapeHtml(u.rank)} ${escapeHtml(u.name)}</div>
                      <div class="text-xs text-slate-500">${escapeHtml(u.email)}</div>
                    </td>
                    <td class="py-3 px-3 whitespace-nowrap">
                      <span class="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-navy-800">${escapeHtml(u.role)}</span>
                      ${u.level && u.level !== 'N/A' ? `<span class="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 ml-1">${escapeHtml(u.level)}</span>` : ''}
                    </td>
                    <td class="py-3 px-3 whitespace-nowrap text-xs text-slate-600">
                      ${bdayLabel ? `🎂 ${escapeHtml(bdayLabel)}` : '<span class="text-slate-300">—</span>'}
                    </td>
                    <td class="py-3 px-3">
                      ${u.isAdmin ? '<span class="text-xs font-bold text-amber-600">Yes</span>' : '<span class="text-xs text-slate-400">No</span>'}
                    </td>
                    <td class="py-3 pl-3 text-right whitespace-nowrap space-x-2">
                      <button data-edit-email="${escapeHtml(u.email)}" class="edit-user-btn text-xs text-navy-700 hover:underline font-medium">Edit</button>
                      ${u.email === state.currentUserProfile.email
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
      </div>
    </div>
  `;

  const form = document.getElementById('add-user-form');
  const resetBtn = document.getElementById('admin-form-reset');

  function clearForm() {
    form.reset();
    document.getElementById('f-email').readOnly = false;
    document.getElementById('admin-form-title').textContent = 'Add / Edit Member';
    resetBtn.classList.add('hidden');
  }

  resetBtn.addEventListener('click', clearForm);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('f-email').value.trim().toLowerCase();
    const bDay = document.getElementById('f-bday-day').value;
    const bMonth = document.getElementById('f-bday-month').value;
    const birthday = (bDay && bMonth) ? `${bMonth}-${bDay}` : '';

    await setDoc(doc(db, 'users', email), {
      name: document.getElementById('f-name').value.trim(),
      rank: document.getElementById('f-rank').value.trim(),
      role: document.getElementById('f-role').value,
      level: document.getElementById('f-level').value,
      birthday,
      isAdmin: document.getElementById('f-admin').checked,
      updatedAt: serverTimestamp()
    }, { merge: true });
    clearForm();
  });

  // One-click Edit button
  container.querySelectorAll('.edit-user-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = state.allUsers.find(x => x.email === btn.dataset.editEmail);
      if (!u) return;
      document.getElementById('f-email').value = u.email;
      document.getElementById('f-email').readOnly = true;
      document.getElementById('f-name').value = u.name || '';
      document.getElementById('f-rank').value = u.rank || '';
      document.getElementById('f-role').value = u.role || 'Cadet';
      document.getElementById('f-level').value = u.level || 'N/A';

      const bMatch = String(u.birthday || '').match(/^(\d{2})-(\d{2})$/);
      document.getElementById('f-bday-month').value = bMatch ? bMatch[1] : '';
      document.getElementById('f-bday-day').value = bMatch ? bMatch[2] : '';

      document.getElementById('f-admin').checked = !!u.isAdmin;
      document.getElementById('admin-form-title').textContent = `Editing: ${u.name}`;
      resetBtn.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  container.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const target = btn.dataset.remove;
      if (confirm(`Remove ${target} from the portal?`)) {
        await deleteDoc(doc(db, 'users', target));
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
      const rank = parts[2] || 'CDT';
      const role = validRoles.includes(parts[3]) ? parts[3] : 'Cadet';
      const level = parts[4] || (role === 'Cadet' ? 'Sec 1' : role === 'CL' ? 'Sec 3' : 'N/A');
      const birthday = parts[5] ? parseBirthdayToMMDD(parts[5]) : '';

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

      await setDoc(doc(db, 'users', email), payload, { merge: true });
      count++;
    }

    const st = document.getElementById('bulk-status');
    st.textContent = `Imported ${count} member(s) successfully.`;
    st.classList.remove('hidden');
    document.getElementById('bulk-csv').value = '';
  });
}
