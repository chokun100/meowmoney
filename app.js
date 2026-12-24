// ===== CONFIG from localStorage or setup =====
let SUPABASE_URL = localStorage.getItem('supabase_url') || '';
let SUPABASE_ANON_KEY = localStorage.getItem('supabase_key') || '';
let supabase = null;

function initSupabase() {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return true;
  }
  return false;
}

// Categories with icons
const categories = {
  income: [
    { id: 'salary', name: 'เงินเดือน', icon: 'assets/salary-cat.jpg' },
    { id: 'freelance', name: 'งานฟรีแลนซ์', icon: 'assets/income-cat.jpg' },
    { id: 'bonus', name: 'โบนัส/อื่นๆ', icon: 'assets/income-cat.jpg' },
    { id: 'gift', name: 'ของขวัญ', icon: 'assets/deco-cat.jpg' }
  ],
  expense: [
    { id: 'food', name: 'อาหาร', icon: 'assets/food-cat.jpg' },
    { id: 'transport', name: 'เดินทาง', icon: 'assets/transport-cat.jpg' },
    { id: 'shopping', name: 'ช้อปปิ้ง', icon: 'assets/shopping-cat.jpg' },
    { id: 'bills', name: 'ค่าใช้จ่ายบ้าน', icon: 'assets/expense-cat.jpg' },
    { id: 'entertainment', name: 'บันเทิง', icon: 'assets/deco-cat.jpg' },
    { id: 'other', name: 'อื่นๆ', icon: 'assets/expense-cat.jpg' }
  ]
};

let transactions = [];
let currentDate = new Date();
let chart = null;
let currentUser = null;

function formatMoney(amount) {
  return new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 0 }).format(amount);
}

function getMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getTransactionsForMonth(date) {
  const key = getMonthKey(date);
  return transactions.filter(t => t.date.startsWith(key));
}

async function loadTransactions() {
  if (!currentUser) return;
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('date', { ascending: false });

  if (error) {
    console.error(error);
    alert('โหลดข้อมูลไม่สำเร็จ');
    return;
  }
  transactions = data || [];
  updateSummary();
}

async function saveTransaction(tx, isEdit = false) {
  if (!currentUser) return;
  const payload = {
    type: tx.type,
    amount: tx.amount,
    category: tx.category,
    date: tx.date,
    note: tx.note || null,
    user_id: currentUser.id
  };

  let result;
  if (isEdit && tx.id) {
    result = await supabase.from('transactions').update(payload).eq('id', tx.id);
  } else {
    result = await supabase.from('transactions').insert(payload).select().single();
  }

  if (result.error) {
    alert('บันทึกไม่สำเร็จ: ' + result.error.message);
    return false;
  }
  await loadTransactions();
  return true;
}

async function deleteTransaction(id) {
  if (!confirm('ลบรายการนี้ใช่ไหม?')) return;
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) {
    alert('ลบไม่สำเร็จ');
    return;
  }
  await loadTransactions();
  closeModal();
}

function updateSummary() {
  const monthTx = getTransactionsForMonth(currentDate);
  const income = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const expense = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const balance = income - expense;

  document.getElementById('balance').textContent = formatMoney(balance);
  document.getElementById('totalIncome').textContent = formatMoney(income);
  document.getElementById('totalExpense').textContent = formatMoney(expense);

  updateChart(monthTx);
  renderTransactions(monthTx);
}

function updateMonthDisplay() {
  const options = { year: 'numeric', month: 'long' };
  document.getElementById('currentMonth').textContent = currentDate.toLocaleDateString('th-TH', options);
}

function renderTransactions(list) {
  const container = document.getElementById('transactionList');
  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <img src="assets/deco-cat.jpg" alt="">
        <p>ยังไม่มีรายการในเดือนนี้<br>ลองเพิ่มรายการแรกสิ!</p>
      </div>
    `;
    return;
  }

  list.sort((a, b) => new Date(b.date) - new Date(a.date));

  container.innerHTML = list.map(t => {
    const catList = categories[t.type];
    const cat = catList.find(c => c.id === t.category) || catList[0];
    const sign = t.type === 'income' ? '+' : '-';
    return `
      <div class="transaction-item" data-id="${t.id}">
        <img src="${cat.icon}" alt="">
        <div class="tx-info">
          <div class="tx-category">${cat.name}</div>
          <div class="tx-note">${t.note || t.date}</div>
        </div>
        <div class="tx-amount ${t.type}">${sign}${formatMoney(t.amount).replace('฿', '')}</div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.transaction-item').forEach(item => {
    item.addEventListener('click', () => editTransaction(item.dataset.id));
  });
}

function updateChart(monthTx) {
  const expenseTx = monthTx.filter(t => t.type === 'expense');
  const byCategory = {};
  expenseTx.forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount);
  });

  const labels = [];
  const data = [];
  const bgColors = ['#FFAB91', '#FFCC80', '#FFE082', '#C5E1A5', '#B3E5FC', '#D1C4E9'];

  Object.keys(byCategory).forEach((catId, i) => {
    const cat = categories.expense.find(c => c.id === catId);
    labels.push(cat ? cat.name : catId);
    data.push(byCategory[catId]);
  });

  const ctx = document.getElementById('categoryChart').getContext('2d');
  if (chart) chart.destroy();

  if (data.length === 0) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    return;
  }

  chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: bgColors.slice(0, data.length),
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { font: { family: 'Mali' } } }
      }
    }
  });
}

function openModal(type, editTx = null) {
  const modal = document.getElementById('modal');
  const title = document.getElementById('modalTitle');
  const form = document.getElementById('transactionForm');
  const select = document.getElementById('category');
  const typeInput = document.getElementById('type');
  const editId = document.getElementById('editId');

  typeInput.value = type;
  title.textContent = type === 'income' ? 'เพิ่มรายรับ' : 'เพิ่มรายจ่าย';
  if (editTx) title.textContent = 'แก้ไขรายการ';

  select.innerHTML = categories[type].map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  if (editTx) {
    editId.value = editTx.id;
    document.getElementById('amount').value = editTx.amount;
    select.value = editTx.category;
    document.getElementById('date').value = editTx.date;
    document.getElementById('note').value = editTx.note || '';
    document.getElementById('deleteBtn').style.display = 'block';
  } else {
    editId.value = '';
    form.reset();
    document.getElementById('date').valueAsDate = new Date();
    document.getElementById('deleteBtn').style.display = 'none';
  }

  modal.style.display = 'flex';
}

function closeModal() {
  document.getElementById('modal').style.display = 'none';
}

function editTransaction(id) {
  const tx = transactions.find(t => t.id === id);
  if (tx) openModal(tx.type, tx);
}

function updateAuthUI() {
  const el = document.getElementById('authStatus');
  if (currentUser) {
    el.innerHTML = `<span style="color:#4CAF50;">ออนไลน์</span> <button id="logoutBtn" style="margin-left:8px; background:none; border:none; color:#A67C52; text-decoration:underline; cursor:pointer;">ออก</button>`;
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
  } else {
    el.innerHTML = `<button id="showLogin" style="background:none; border:none; color:#A67C52; text-decoration:underline; cursor:pointer;">เข้าสู่ระบบ</button>`;
    document.getElementById('showLogin')?.addEventListener('click', () => {
      document.getElementById('loginModal').style.display = 'flex';
    });
  }
}

async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    alert('เข้าสู่ระบบไม่สำเร็จ: ' + error.message);
    return;
  }
  currentUser = data.user;
  document.getElementById('loginModal').style.display = 'none';
  updateAuthUI();
  await loadTransactions();
}

async function signup(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    alert('สมัครไม่สำเร็จ: ' + error.message);
    return;
  }
  alert('สมัครสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยัน (ถ้าเปิดใช้งาน) แล้วเข้าสู่ระบบ');
}

async function logout() {
  await supabase.auth.signOut();
  currentUser = null;
  transactions = [];
  updateAuthUI();
  updateSummary();
}

// Event listeners
document.getElementById('addIncomeBtn').addEventListener('click', () => {
  if (!currentUser) { document.getElementById('loginModal').style.display = 'flex'; return; }
  openModal('income');
});
document.getElementById('addExpenseBtn').addEventListener('click', () => {
  if (!currentUser) { document.getElementById('loginModal').style.display = 'flex'; return; }
  openModal('expense');
});
document.querySelector('.close').addEventListener('click', closeModal);
document.getElementById('modal').addEventListener('click', (e) => {
  if (e.target.id === 'modal') closeModal();
});

document.getElementById('prevMonth').addEventListener('click', () => {
  currentDate.setMonth(currentDate.getMonth() - 1);
  updateMonthDisplay();
  updateSummary();
});

document.getElementById('nextMonth').addEventListener('click', () => {
  currentDate.setMonth(currentDate.getMonth() + 1);
  updateMonthDisplay();
  updateSummary();
});

document.getElementById('transactionForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = document.getElementById('editId').value;
  const type = document.getElementById('type').value;
  const amount = parseFloat(document.getElementById('amount').value);
  const category = document.getElementById('category').value;
  const date = document.getElementById('date').value;
  const note = document.getElementById('note').value;

  const tx = { type, amount, category, date, note };
  if (editId) tx.id = editId;

  const ok = await saveTransaction(tx, !!editId);
  if (ok) closeModal();
});

document.getElementById('deleteBtn').addEventListener('click', () => {
  const id = document.getElementById('editId').value;
  if (id) deleteTransaction(id);
});

document.getElementById('loginBtn').addEventListener('click', () => {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  login(email, password);
});

document.getElementById('signupBtn').addEventListener('click', () => {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  signup(email, password);
});

document.getElementById('anonBtn').addEventListener('click', async () => {
  // Fallback to local mode if no proper auth
  alert('โหมดไม่ล็อกอินจะเก็บข้อมูลแค่ในเครื่องนี้เท่านั้น');
  document.getElementById('loginModal').style.display = 'none';
  // You can implement localStorage fallback here if needed
});

// Export still works
document.getElementById('exportBtn').addEventListener('click', () => {
  const data = JSON.stringify(transactions, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `catmoney-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

// Setup handler
document.getElementById('saveSetupBtn').addEventListener('click', () => {
  const url = document.getElementById('setupUrl').value.trim();
  const key = document.getElementById('setupKey').value.trim();
  if (!url || !key) {
    alert('กรุณาใส่ทั้ง URL และ key');
    return;
  }
  localStorage.setItem('supabase_url', url);
  localStorage.setItem('supabase_key', key);
  SUPABASE_URL = url;
  SUPABASE_ANON_KEY = key;
  if (initSupabase()) {
    document.getElementById('setupModal').style.display = 'none';
    startApp();
  }
});

function startApp() {
  updateMonthDisplay();
  updateAuthUI();

  if (!supabase) return;

  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session) {
      currentUser = session.user;
      updateAuthUI();
      loadTransactions();
    } else {
      document.getElementById('loginModal').style.display = 'flex';
    }
  });

  supabase.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;
    updateAuthUI();
    if (currentUser) loadTransactions();
  });
}

// Init
if (initSupabase()) {
  startApp();
} else {
  document.getElementById('setupModal').style.display = 'flex';
}

// PWA
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
