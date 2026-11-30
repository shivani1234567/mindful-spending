// Mindful Spending - all data stays in this browser's localStorage. No server, no login.

const STORAGE_KEY = 'mindfulSpending.v1';

const DEFAULT_TEMPLATE = [
  {
    id: 'household',
    name: 'Household',
    target: 25000,
    items: [
      { id: 'rent', name: 'Room Rent', amount: 10000 },
      { id: 'wifi', name: 'Wifi', amount: 1000 },
      { id: 'maid', name: 'Maid', amount: 3000 },
      { id: 'cook', name: 'Cook', amount: 4000 },
      { id: 'fridge', name: 'Fridge', amount: 2000 },
      { id: 'washing-machine', name: 'Washing Machine', amount: 2000 },
      { id: 'electricity', name: 'Electricity', amount: 3000 },
    ],
  },
  {
    id: 'sip',
    name: 'SIP',
    target: 55000,
    items: [{ id: 'sip-main', name: 'SIP Investment', amount: 55000 }],
  },
  {
    id: 'parents',
    name: 'Parents',
    target: 10000,
    items: [{ id: 'parents-main', name: 'Send to Parents', amount: 10000 }],
  },
  {
    id: 'savings',
    name: 'Savings',
    target: 25000,
    items: [{ id: 'savings-main', name: 'Move to Savings', amount: 25000 }],
  },
];

// How the leftover (income - fixed) is split, like a CA's budget plan. Editable in-app.
const DEFAULT_DISCRETIONARY = [
  { id: 'groceries', name: 'Groceries', percent: 12 },
  { id: 'fruits-veg', name: 'Fruits & Vegetables', percent: 13 },
  { id: 'cafeteria', name: 'Office Cafeteria', percent: 20 },
  { id: 'eating-out', name: 'Eating Out / Party', percent: 10 },
  { id: 'travel', name: 'Travel', percent: 20 },
  { id: 'shopping', name: 'Shopping', percent: 15 },
  { id: 'misc', name: 'Miscellaneous', percent: 10 },
];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function formatMoney(n) {
  n = Number(n) || 0;
  return '₹' + n.toLocaleString('en-IN');
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}

function addMonths(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

function cloneTemplateForMonth(template) {
  return template.map((cat) => ({
    id: cat.id,
    name: cat.name,
    target: cat.target,
    items: cat.items.map((it) => ({ id: it.id, name: it.name, amount: it.amount, paid: false })),
  }));
}

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.error('Corrupt saved data, resetting.', e);
    }
  }
  const currentKey = monthKey(new Date());
  return {
    template: DEFAULT_TEMPLATE,
    discretionaryTemplate: DEFAULT_DISCRETIONARY,
    currentMonth: currentKey,
    months: {
      [currentKey]: {
        income: null,
        categories: cloneTemplateForMonth(DEFAULT_TEMPLATE),
        expenses: [],
        lumpsumHistory: [],
      },
    },
  };
}

function saveData(countAsActivity = true) {
  if (countAsActivity) updateStreak();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Budge-style streak: any real action (not just opening the app) keeps it alive.
// Missing a day never costs you anything beyond a quiet reset to day 1 — no guilt.
function updateStreak() {
  if (!state.streak) state.streak = { count: 0, lastActiveDate: null };
  const todayStr = new Date().toISOString().slice(0, 10);
  if (state.streak.lastActiveDate === todayStr) return;
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  state.streak.count = state.streak.lastActiveDate === yesterdayStr ? state.streak.count + 1 : 1;
  state.streak.lastActiveDate = todayStr;
}

let state = loadData();
if (!state.discretionaryTemplate) state.discretionaryTemplate = DEFAULT_DISCRETIONARY;

// Retrofit categories added in later versions (e.g. Savings) into already-saved data.
DEFAULT_TEMPLATE.forEach((defaultCat) => {
  if (!state.template.some((c) => c.id === defaultCat.id)) {
    state.template.push(JSON.parse(JSON.stringify(defaultCat)));
  }
});
Object.values(state.months).forEach((month) => {
  state.template.forEach((tcat) => {
    if (!month.categories.some((c) => c.id === tcat.id)) {
      month.categories.push({
        ...JSON.parse(JSON.stringify(tcat)),
        items: tcat.items.map((it) => ({ ...it, paid: false })),
      });
    }
  });
});

// Retrofit the Office Cafeteria split added later, trimming Groceries/Eating Out
// only if they're still at their untouched defaults (so custom splits aren't overwritten).
if (!state.discretionaryTemplate.some((c) => c.id === 'cafeteria')) {
  const groceries = state.discretionaryTemplate.find((c) => c.id === 'groceries');
  const eatingOut = state.discretionaryTemplate.find((c) => c.id === 'eating-out');
  if (groceries && groceries.percent === 35 && eatingOut && eatingOut.percent === 20) {
    groceries.percent = 25;
    eatingOut.percent = 10;
  }
  const eatingOutIndex = state.discretionaryTemplate.findIndex((c) => c.id === 'eating-out');
  state.discretionaryTemplate.splice(eatingOutIndex + 1, 0, { id: 'cafeteria', name: 'Office Cafeteria', percent: 20 });
}

// Retrofit the Fruits & Vegetables split, carved out of Groceries if untouched.
if (!state.discretionaryTemplate.some((c) => c.id === 'fruits-veg')) {
  const groceries = state.discretionaryTemplate.find((c) => c.id === 'groceries');
  if (groceries && groceries.percent === 25) {
    groceries.percent = 12;
  }
  const groceriesIndex = state.discretionaryTemplate.findIndex((c) => c.id === 'groceries');
  state.discretionaryTemplate.splice(groceriesIndex + 1, 0, { id: 'fruits-veg', name: 'Fruits & Vegetables', percent: 13 });
}

saveData(false);

function getCurrentMonthRecord() {
  if (!state.months[state.currentMonth]) {
    state.months[state.currentMonth] = {
      income: null,
      categories: cloneTemplateForMonth(state.template),
      expenses: [],
      lumpsumHistory: [],
    };
  }
  return state.months[state.currentMonth];
}

function fixedTotal(categories) {
  return categories.reduce((sum, cat) => sum + cat.target, 0);
}

function categoryPaidTotal(cat) {
  return cat.items.reduce((sum, it) => sum + (it.paid ? it.amount : 0), 0);
}

function spentTotal(month) {
  return month.expenses.reduce((sum, e) => sum + e.amount, 0);
}

function discretionaryBudgetTotal(month) {
  return Math.max(0, (month.income || 0) - fixedTotal(month.categories));
}

// Splits the leftover budget across categories (Groceries/Travel/Party/etc.) and
// flags each one so the user knows exactly when to stop spending in it.
function discretionaryBreakdown(month) {
  const total = discretionaryBudgetTotal(month);
  return state.discretionaryTemplate.map((cat) => {
    const budget = Math.round((total * cat.percent) / 100);
    const spent = month.expenses.filter((e) => e.category === cat.id).reduce((s, e) => s + e.amount, 0);
    const pct = budget > 0 ? (spent / budget) * 100 : spent > 0 ? 100 : 0;
    let status = 'ok';
    if (spent > budget) status = 'over';
    else if (pct >= 80) status = 'warn';
    return { id: cat.id, name: cat.name, percent: cat.percent, budget, spent, remaining: budget - spent, pct, status };
  });
}

// ---------- Rendering ----------

const el = (id) => document.getElementById(id);

function render() {
  const month = getCurrentMonthRecord();
  renderStreak();
  renderMonthSelector();
  renderIncome(month);
  renderReminders(month);
  renderCategories(month);
  renderDiscretionary(month);
  renderLumpsum(month);
}

function renderStreak() {
  const streak = state.streak;
  el('streakBadge').textContent = streak && streak.count > 0 ? `🔥 ${streak.count}-day streak` : '';
}

function renderMonthSelector() {
  const select = el('monthSelect');
  const keys = Object.keys(state.months).sort();
  if (!keys.includes(state.currentMonth)) keys.push(state.currentMonth);
  keys.sort();
  select.innerHTML = keys.map((k) => `<option value="${k}">${monthLabel(k)}</option>`).join('');
  select.value = state.currentMonth;
}

function renderIncome(month) {
  el('incomeInput').value = month.income ?? '';
}

function renderReminders(month) {
  const box = el('reminders');
  const items = [];

  if (month.income === null || month.income === undefined) {
    items.push({ type: 'info', text: "Enter this month's net income above to get started." });
  }

  if (month.income) {
    month.categories.forEach((cat) => {
      cat.items.forEach((it) => {
        if (!it.paid) {
          items.push({ type: 'warn', text: `You haven't paid ${it.name} this month (${formatMoney(it.amount)}).` });
        }
      });
    });

    const budget = month.income - fixedTotal(month.categories);
    const spent = spentTotal(month);
    if (budget > 0 && spent > budget) {
      items.push({ type: 'warn', text: `You've overspent on discretionary items by ${formatMoney(spent - budget)}.` });
    }

    discretionaryBreakdown(month).forEach((cat) => {
      if (cat.status === 'over') {
        items.push({ type: 'warn', text: `Stop spending on ${cat.name} — you're over budget by ${formatMoney(cat.spent - cat.budget)} (limit was ${formatMoney(cat.budget)}).` });
      } else if (cat.status === 'warn') {
        items.push({ type: 'warn', text: `You're close to your ${cat.name} limit — only ${formatMoney(cat.remaining)} left of ${formatMoney(cat.budget)}.` });
      }
    });
  }

  box.innerHTML = items.map((i) => `<div class="reminder-item ${i.type}">${i.type === 'warn' ? '⚠️' : 'ℹ️'} ${i.text}</div>`).join('');
}

function renderCategories(month) {
  const container = el('categoriesContainer');
  container.innerHTML = month.categories
    .map((cat) => {
      const paidTotal = categoryPaidTotal(cat);
      const allPaid = cat.items.length > 0 && cat.items.every((it) => it.paid);
      const itemsHtml = cat.items
        .map(
          (it) => `
        <div class="item-row">
          <span class="item-name">${it.name}</span>
          <span class="item-amount">${formatMoney(it.amount)}</span>
          <button class="status-pill ${it.paid ? 'paid' : 'unpaid'}" data-action="toggle-item" data-cat="${cat.id}" data-item="${it.id}">
            ${it.paid ? '✓ Paid' : 'Pending'}
          </button>
        </div>`
        )
        .join('');
      return `
      <div class="category">
        <div class="category-head">
          <span class="cat-name">${cat.name}</span>
          <span class="cat-target">${formatMoney(paidTotal)} / ${formatMoney(cat.target)}</span>
        </div>
        ${itemsHtml}
        <button class="ghost small mark-all-btn" data-action="toggle-category" data-cat="${cat.id}">
          ${allPaid ? '↺ Unmark All' : '✓ Mark All Paid'}
        </button>
      </div>`;
    })
    .join('');

  container.querySelectorAll('[data-action="toggle-item"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = month.categories.find((c) => c.id === btn.dataset.cat);
      const item = cat.items.find((i) => i.id === btn.dataset.item);
      item.paid = !item.paid;
      saveData();
      render();
    });
  });

  container.querySelectorAll('[data-action="toggle-category"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = month.categories.find((c) => c.id === btn.dataset.cat);
      const allPaid = cat.items.every((it) => it.paid);
      cat.items.forEach((it) => {
        it.paid = !allPaid;
      });
      saveData();
      render();
    });
  });
}

function renderDiscretionary(month) {
  const budget = discretionaryBudgetTotal(month);
  const spent = spentTotal(month);
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : spent > 0 ? 100 : 0;
  let fillClass = 'ok';
  if (budget > 0 && spent > budget) fillClass = 'over';
  else if (pct >= 80) fillClass = 'warn';

  el('discretionarySummary').innerHTML = `
    <div class="summary-row"><span>Total budget (income − fixed expenses)</span><span>${formatMoney(budget)}</span></div>
    <div class="summary-row"><span>Spent so far</span><span>${formatMoney(spent)}</span></div>
    <div class="progress-bar"><div class="progress-bar-fill ${fillClass === 'ok' ? '' : fillClass}" style="width:${pct}%"></div></div>
    <div class="summary-row total"><span>Remaining</span><span>${formatMoney(budget - spent)}</span></div>
  `;

  const breakdown = discretionaryBreakdown(month);
  el('discretionaryCategories').innerHTML = breakdown
    .map((cat) => {
      const barWidth = Math.min(100, cat.pct);
      const statusText =
        cat.status === 'over'
          ? `🛑 Over budget by ${formatMoney(cat.spent - cat.budget)} — stop spending here.`
          : cat.status === 'warn'
          ? `⚠️ ${formatMoney(cat.remaining)} left — slow down.`
          : `✅ ${formatMoney(cat.remaining)} left`;
      const presetButtons = [50, 100, 200, 500]
        .map((amt) => `<button class="ghost small" data-action="quick-add" data-cat="${cat.id}" data-amount="${amt}">+${amt}</button>`)
        .join('');
      return `
      <div class="disc-category">
        <div class="disc-category-head">
          <span class="name">${cat.name}</span>
          <span class="amounts">${formatMoney(cat.spent)} / ${formatMoney(cat.budget)} (${cat.percent}%)</span>
        </div>
        <div class="progress-bar"><div class="progress-bar-fill ${cat.status === 'ok' ? '' : cat.status}" style="width:${barWidth}%"></div></div>
        <div class="disc-status ${cat.status}">${statusText}</div>
        <div class="quick-add-row">
          ${presetButtons}
          <input type="number" class="quick-amount" data-cat="${cat.id}" placeholder="Other ₹" min="0">
          <button class="small" data-action="quick-add-custom" data-cat="${cat.id}">Add</button>
        </div>
      </div>`;
    })
    .join('');

  el('discretionaryCategories').querySelectorAll('[data-action="quick-add"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      month.expenses.push({
        id: uid(),
        category: btn.dataset.cat,
        desc: 'Quick spend',
        amount: Number(btn.dataset.amount),
        date: new Date().toLocaleDateString('en-IN'),
      });
      saveData();
      render();
    });
  });

  el('discretionaryCategories').querySelectorAll('[data-action="quick-add-custom"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = el('discretionaryCategories').querySelector(`.quick-amount[data-cat="${btn.dataset.cat}"]`);
      const amount = Number(input.value);
      if (!amount || amount <= 0) return;
      month.expenses.push({
        id: uid(),
        category: btn.dataset.cat,
        desc: 'Quick spend',
        amount,
        date: new Date().toLocaleDateString('en-IN'),
      });
      saveData();
      render();
    });
  });

  const catNameById = Object.fromEntries(state.discretionaryTemplate.map((c) => [c.id, c.name]));
  const list = el('expenseList');
  list.innerHTML = month.expenses
    .map(
      (e) => `
      <li>
        <span>${e.desc} <span class="hint">(${catNameById[e.category] || 'Uncategorized'})</span></span>
        <span>${formatMoney(e.amount)} <button class="remove-expense" data-id="${e.id}">✕</button></span>
      </li>`
    )
    .join('');

  list.querySelectorAll('.remove-expense').forEach((btn) => {
    btn.addEventListener('click', () => {
      month.expenses = month.expenses.filter((e) => e.id !== btn.dataset.id);
      saveData();
      render();
    });
  });

  const select = el('expenseCategory');
  const previousValue = select.value;
  select.innerHTML = state.discretionaryTemplate.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  if (state.discretionaryTemplate.some((c) => c.id === previousValue)) select.value = previousValue;
}

function renderLumpsum(month) {
  const budget = discretionaryBudgetTotal(month);
  const spent = spentTotal(month);
  const leftover = Math.max(0, budget - spent);
  const historyHtml = month.lumpsumHistory
    .map((h) => `<div class="summary-row"><span>${h.date}</span><span>${formatMoney(h.amount)}</span></div>`)
    .join('');
  const totalLogged = month.lumpsumHistory.reduce((s, h) => s + h.amount, 0);

  el('lumpsumBox').innerHTML = `
    <div class="summary-row"><span>Unspent so far this month</span><span class="lumpsum-amount">${formatMoney(leftover)}</span></div>
    <p class="hint">If you don't need this, consider adding it to your SIP as a lumpsum.</p>
    <button id="logLumpsumBtn" class="primary" ${leftover <= 0 ? 'disabled' : ''}>Log ${formatMoney(leftover)} to SIP</button>
    ${historyHtml ? `<div style="margin-top:10px">${historyHtml}<div class="summary-row total"><span>Total logged</span><span>${formatMoney(totalLogged)}</span></div></div>` : ''}
  `;

  const btn = el('logLumpsumBtn');
  if (btn) {
    btn.addEventListener('click', () => {
      month.lumpsumHistory.push({ date: new Date().toLocaleDateString('en-IN'), amount: leftover });
      saveData();
      render();
    });
  }
}

// ---------- Settings modal (template editor) ----------

function renderTemplateEditor() {
  const container = el('templateEditor');
  container.innerHTML = state.template
    .map(
      (cat) => `
    <div class="template-category" data-cat="${cat.id}">
      <div class="template-category-head">
        <input type="text" value="${cat.name}" data-field="name" placeholder="Category name">
        <input type="number" value="${cat.target}" data-field="target" placeholder="Target amount" min="0">
        <button class="danger-outline small" data-action="remove-category">Remove</button>
      </div>
      ${cat.items
        .map(
          (it) => `
        <div class="template-item-row" data-item="${it.id}">
          <input type="text" value="${it.name}" data-field="iname" placeholder="Item name">
          <input type="number" value="${it.amount}" data-field="iamount" placeholder="Amount" min="0">
          <button class="danger-outline small" data-action="remove-item">✕</button>
        </div>`
        )
        .join('')}
      <button class="ghost small" data-action="add-item">+ Add item</button>
    </div>`
    )
    .join('');

  container.querySelectorAll('.template-category').forEach((catEl) => {
    const catId = catEl.dataset.cat;
    const cat = state.template.find((c) => c.id === catId);

    catEl.querySelector('[data-field="name"]').addEventListener('input', (e) => {
      cat.name = e.target.value;
    });
    catEl.querySelector('[data-field="target"]').addEventListener('input', (e) => {
      cat.target = Number(e.target.value) || 0;
    });
    catEl.querySelector('[data-action="remove-category"]').addEventListener('click', () => {
      state.template = state.template.filter((c) => c.id !== catId);
      renderTemplateEditor();
    });
    catEl.querySelector('[data-action="add-item"]').addEventListener('click', () => {
      cat.items.push({ id: uid(), name: 'New item', amount: 0 });
      renderTemplateEditor();
    });
    catEl.querySelectorAll('.template-item-row').forEach((rowEl) => {
      const itemId = rowEl.dataset.item;
      const item = cat.items.find((i) => i.id === itemId);
      rowEl.querySelector('[data-field="iname"]').addEventListener('input', (e) => {
        item.name = e.target.value;
      });
      rowEl.querySelector('[data-field="iamount"]').addEventListener('input', (e) => {
        item.amount = Number(e.target.value) || 0;
      });
      rowEl.querySelector('[data-action="remove-item"]').addEventListener('click', () => {
        cat.items = cat.items.filter((i) => i.id !== itemId);
        renderTemplateEditor();
      });
    });
  });
}

function renderDiscretionaryTemplateEditor() {
  const container = el('discretionaryTemplateEditor');
  container.innerHTML = state.discretionaryTemplate
    .map(
      (cat) => `
    <div class="template-percent-row" data-cat="${cat.id}">
      <input type="text" value="${cat.name}" data-field="name" placeholder="Category name">
      <input type="number" value="${cat.percent}" data-field="percent" placeholder="%" min="0" max="100">
      <button class="danger-outline small" data-action="remove-disc-category">✕</button>
    </div>`
    )
    .join('');

  const updateTotal = () => {
    const total = state.discretionaryTemplate.reduce((s, c) => s + c.percent, 0);
    const totalBox = el('discretionaryPercentTotal');
    totalBox.textContent = `Total: ${total}%${total !== 100 ? ' (should add up to 100%)' : ' ✓'}`;
    totalBox.style.color = total === 100 ? 'var(--green)' : 'var(--orange)';
  };

  container.querySelectorAll('.template-percent-row').forEach((rowEl) => {
    const catId = rowEl.dataset.cat;
    const cat = state.discretionaryTemplate.find((c) => c.id === catId);

    rowEl.querySelector('[data-field="name"]').addEventListener('input', (e) => {
      cat.name = e.target.value;
    });
    rowEl.querySelector('[data-field="percent"]').addEventListener('input', (e) => {
      cat.percent = Number(e.target.value) || 0;
      updateTotal();
    });
    rowEl.querySelector('[data-action="remove-disc-category"]').addEventListener('click', () => {
      state.discretionaryTemplate = state.discretionaryTemplate.filter((c) => c.id !== catId);
      renderDiscretionaryTemplateEditor();
    });
  });

  updateTotal();
}

function applyTemplateToCurrentMonth() {
  const month = getCurrentMonthRecord();
  month.categories = state.template.map((tcat) => {
    const existingCat = month.categories.find((c) => c.id === tcat.id);
    return {
      id: tcat.id,
      name: tcat.name,
      target: tcat.target,
      items: tcat.items.map((titem) => {
        const existingItem = existingCat && existingCat.items.find((i) => i.id === titem.id);
        return {
          id: titem.id,
          name: titem.name,
          amount: titem.amount,
          paid: existingItem ? existingItem.paid : false,
        };
      }),
    };
  });
  saveData();
  render();
}

// ---------- Event wiring ----------

el('saveIncomeBtn').addEventListener('click', () => {
  const month = getCurrentMonthRecord();
  const val = Number(el('incomeInput').value);
  month.income = Number.isFinite(val) && val > 0 ? val : null;
  saveData();
  render();
});

el('monthSelect').addEventListener('change', (e) => {
  state.currentMonth = e.target.value;
  saveData();
  render();
});

el('prevMonthBtn').addEventListener('click', () => {
  state.currentMonth = addMonths(state.currentMonth, -1);
  saveData();
  render();
});

el('nextMonthBtn').addEventListener('click', () => {
  const nextKey = addMonths(state.currentMonth, 1);
  state.currentMonth = nextKey;
  if (!state.months[nextKey]) {
    state.months[nextKey] = {
      income: null,
      categories: cloneTemplateForMonth(state.template),
      expenses: [],
      lumpsumHistory: [],
    };
  }
  saveData();
  render();
});

el('expenseForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const month = getCurrentMonthRecord();
  const category = el('expenseCategory').value;
  const desc = el('expenseDesc').value.trim();
  const amount = Number(el('expenseAmount').value);
  if (!desc || !amount || amount <= 0) return;
  month.expenses.push({ id: uid(), category, desc, amount, date: new Date().toLocaleDateString('en-IN') });
  saveData();
  el('expenseDesc').value = '';
  el('expenseAmount').value = '';
  render();
});

el('settingsBtn').addEventListener('click', () => {
  renderTemplateEditor();
  el('settingsModal').classList.remove('hidden');
});

el('closeSettingsBtn').addEventListener('click', () => {
  el('settingsModal').classList.add('hidden');
  saveData();
  render();
});

el('addCategoryBtn').addEventListener('click', () => {
  state.template.push({ id: uid(), name: 'New Category', target: 0, items: [] });
  renderTemplateEditor();
});

el('applyTemplateBtn').addEventListener('click', () => {
  applyTemplateToCurrentMonth();
  el('settingsModal').classList.add('hidden');
});

el('discretionarySettingsBtn').addEventListener('click', () => {
  renderDiscretionaryTemplateEditor();
  el('discretionaryModal').classList.remove('hidden');
});

el('closeDiscretionaryBtn').addEventListener('click', () => {
  el('discretionaryModal').classList.add('hidden');
  saveData();
  render();
});

el('addDiscretionaryCategoryBtn').addEventListener('click', () => {
  state.discretionaryTemplate.push({ id: uid(), name: 'New Category', percent: 0 });
  renderDiscretionaryTemplateEditor();
});

render();
