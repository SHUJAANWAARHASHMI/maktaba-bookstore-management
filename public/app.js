// ========== STATE ==========
let currentView = 'dashboard';
let currentEntryId = null;

// ========== HELPERS ==========
function formatNumber(n) {
  if (n === null || n === undefined) return '0';
  return Number(n).toLocaleString('en-US');
}

function formatDate(d) {
  if (!d) return '';
  const date = new Date(d);
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return date.toLocaleDateString('en-GB', options);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return res.json();
}

// ========== VIEW MANAGEMENT ==========
function showView(view, entryId) {
  currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  if (view === 'stock' && entryId) {
    currentEntryId = entryId;
    document.getElementById('view-stock').classList.add('active');
    document.querySelector('[data-view="stock"]').classList.add('active');
    loadStockDetail(entryId);
  } else if (view === 'stock') {
    // If no entry ID, show first entry
    document.getElementById('view-stock').classList.add('active');
    document.querySelector('[data-view="stock"]').classList.add('active');
    loadFirstEntry();
  } else {
    document.getElementById(`view-${view}`).classList.add('active');
    document.querySelector(`[data-view="${view}"]`).classList.add('active');
    if (view === 'dashboard') loadDashboard();
  }
}

// ========== DASHBOARD ==========
async function loadDashboard() {
  // Load stats
  const stats = await api('/api/stats');
  document.getElementById('stat-total-entries').textContent = formatNumber(stats.totalEntries);
  document.getElementById('stat-total-titles').textContent = formatNumber(stats.totalTitles);
  document.getElementById('stat-total-books').textContent = formatNumber(stats.totalBooks);
  document.getElementById('stat-total-value').textContent = 'Rs. ' + formatNumber(stats.totalValue);
  document.getElementById('stat-free-books').textContent = formatNumber(stats.freeBooks);

  // Load entries list
  const entries = await api('/api/stock-entries');
  const container = document.getElementById('entries-list');

  if (entries.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <div class="empty-state-text">ابھی کوئی اسٹاک انٹری نہیں ہے</div>
      </div>
    `;
    return;
  }

  container.innerHTML = entries.map(e => `
    <div class="entry-card" onclick="showView('stock', ${e.id})">
      <div class="entry-card-header">
        <div class="entry-card-title">📦 ${e.location}</div>
        <div class="entry-card-date">📅 ${formatDate(e.entry_date)}</div>
      </div>
      ${e.notes ? `<p style="color: var(--text-light); margin-bottom: 12px; font-size: 0.9rem;">${e.notes}</p>` : ''}
      <div class="entry-card-stats">
        <div class="entry-stat">
          <div class="entry-stat-value">${formatNumber(e.book_count)}</div>
          <div class="entry-stat-label">عنوانات</div>
        </div>
        <div class="entry-stat">
          <div class="entry-stat-value">${formatNumber(e.total_qty)}</div>
          <div class="entry-stat-label">کل کتابیں</div>
        </div>
        <div class="entry-stat">
          <div class="entry-stat-value">Rs. ${formatNumber(e.total_cost)}</div>
          <div class="entry-stat-label">کل قیمت</div>
        </div>
      </div>
    </div>
  `).join('');
}

// ========== STOCK DETAIL ==========
async function loadFirstEntry() {
  const entries = await api('/api/stock-entries');
  if (entries.length > 0) {
    loadStockDetail(entries[0].id);
  } else {
    document.getElementById('stock-content').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <div class="empty-state-text">کوئی اسٹاک انٹری نہیں ملی</div>
      </div>
    `;
  }
}

async function loadStockDetail(id) {
  const container = document.getElementById('stock-content');
  container.innerHTML = '<div class="loading">لوڈ ہو رہا ہے...</div>';

  const data = await api(`/api/stock-entries/${id}`);
  const { entry, books } = data;

  const totalQty = books.reduce((s, b) => s + b.quantity, 0);
  const totalPrice = books.reduce((s, b) => s + b.purchase_price, 0);
  const paidBooks = books.filter(b => b.rate > 0);
  const freeBooks = books.filter(b => b.rate === 0 && b.purchase_price === 0);

  container.innerHTML = `
    <div class="stock-detail-header">
      <div>
        <h2>📦 ${entry.location}</h2>
        <p style="opacity:0.85; margin-top:4px;">${entry.notes || ''}</p>
      </div>
      <div class="detail-meta">
        <span>📅 ${formatDate(entry.entry_date)}</span>
        <span>📖 ${books.length} titles</span>
        <span>📚 ${formatNumber(totalQty)} copies</span>
        <span>💰 Rs. ${formatNumber(totalPrice)}</span>
      </div>
    </div>

    <div class="stock-detail-actions">
      <button class="btn btn-back" onclick="showView('dashboard')">→ واپس ڈیش بورڈ</button>
      <button class="btn btn-print" onclick="window.print()">🖨️ پرنٹ</button>
    </div>

    <div class="table-wrapper">
      <table class="stock-table">
        <thead>
          <tr>
            <th style="width:50px">نمبر</th>
            <th>کتاب کا نام</th>
            <th style="width:80px">تعداد</th>
            <th style="width:100px">ریٹ (Rs)</th>
            <th style="width:120px">کل قیمت (Rs)</th>
            <th class="col-actions" style="width:100px">عمل</th>
          </tr>
        </thead>
        <tbody>
          ${books.map(b => `
            <tr class="${b.rate === 0 && b.purchase_price === 0 ? 'row-free' : ''}">
              <td class="col-sn">${b.serial_no}</td>
              <td class="col-title">
                ${b.title}
                ${b.rate === 0 && b.purchase_price === 0 ? ' <span class="badge-free">FREE</span>' : ''}
              </td>
              <td class="col-num">${formatNumber(b.quantity)}</td>
              <td class="col-num">${b.rate > 0 ? formatNumber(b.rate) : '-'}</td>
              <td class="col-price">${b.purchase_price > 0 ? formatNumber(b.purchase_price) : '-'}</td>
              <td class="col-actions">
                <button class="btn btn-sm btn-edit" onclick="editBook(${b.id})" title="ترمیم">✏️</button>
                <button class="btn btn-sm btn-delete" onclick="deleteBook(${b.id}, ${id})" title="حذف">🗑️</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td></td>
            <td style="font-size:1.1rem;">کل ٹوٹل (TOTAL)</td>
            <td class="col-num" style="font-size:1.1rem;">${formatNumber(totalQty)}</td>
            <td></td>
            <td class="col-price" style="font-size:1.1rem;">Rs. ${formatNumber(totalPrice)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>

    ${freeBooks.length > 0 ? `
      <div style="margin-top:16px; padding:12px 20px; background:#fff3e0; border-radius:var(--radius-sm); border-right:4px solid #ff9800;">
        <strong>📌 نوٹ:</strong> ${freeBooks.length} کتابیں مفت / عطیہ ہیں (بغیر قیمت)
      </div>
    ` : ''}
  `;
}

// ========== EDIT BOOK ==========
async function editBook(bookId) {
  const data = await api(`/api/stock-entries/${currentEntryId}`);
  const book = data.books.find(b => b.id === bookId);
  if (!book) return;

  document.getElementById('modal-title').textContent = 'کتاب میں ترمیم';
  document.getElementById('modal-body').innerHTML = `
    <form onsubmit="saveBook(event, ${book.id}, ${currentEntryId})">
      <div class="form-group">
        <label>کتاب کا نام</label>
        <input type="text" id="edit-title" value="${book.title}" required>
      </div>
      <div class="form-group">
        <label>تعداد (Quantity)</label>
        <input type="number" id="edit-qty" value="${book.quantity}" min="0" required>
      </div>
      <div class="form-group">
        <label>ریٹ (Rate - Rs)</label>
        <input type="number" id="edit-rate" value="${book.rate}" min="0" step="0.01" required>
      </div>
      <div class="form-group">
        <label>کل قیمت (Purchase Price - Rs)</label>
        <input type="number" id="edit-price" value="${book.purchase_price}" min="0" step="0.01" required>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">💾 محفوظ کریں</button>
        <button type="button" class="btn" onclick="closeModal()" style="background:#eee;">منسوخ</button>
      </div>
    </form>
  `;

  // Auto-calc price
  const qtyInput = document.getElementById('edit-qty');
  const rateInput = document.getElementById('edit-rate');
  const priceInput = document.getElementById('edit-price');

  function autoCalc() {
    const q = parseFloat(qtyInput.value) || 0;
    const r = parseFloat(rateInput.value) || 0;
    priceInput.value = (q * r).toFixed(0);
  }
  qtyInput.addEventListener('input', autoCalc);
  rateInput.addEventListener('input', autoCalc);

  openModal();
}

async function saveBook(e, bookId, entryId) {
  e.preventDefault();
  await api(`/api/books/${bookId}`, {
    method: 'PUT',
    body: {
      title: document.getElementById('edit-title').value,
      quantity: parseInt(document.getElementById('edit-qty').value),
      rate: parseFloat(document.getElementById('edit-rate').value),
      purchase_price: parseFloat(document.getElementById('edit-price').value),
    }
  });
  closeModal();
  loadStockDetail(entryId);
}

// ========== DELETE BOOK ==========
async function deleteBook(bookId, entryId) {
  if (!confirm('کیا آپ واقعی اس کتاب کو حذف کرنا چاہتے ہیں؟')) return;
  await api(`/api/books/${bookId}`, { method: 'DELETE' });
  loadStockDetail(entryId);
}

// ========== SEARCH ==========
async function searchBooks() {
  const q = document.getElementById('search-input').value.trim();
  const container = document.getElementById('search-results');

  if (!q) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔍</div><div class="empty-state-text">کتاب کا نام درج کر کے تلاش کریں</div></div>';
    return;
  }

  const results = await api(`/api/search?q=${encodeURIComponent(q)}`);

  if (results.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">😔</div><div class="empty-state-text">کوئی کتاب نہیں ملی</div></div>';
    return;
  }

  container.innerHTML = `
    <table class="stock-table">
      <thead>
        <tr>
          <th>نمبر</th>
          <th>کتاب کا نام</th>
          <th>تعداد</th>
          <th>ریٹ</th>
          <th>قیمت</th>
          <th>مقام</th>
          <th>تاریخ</th>
        </tr>
      </thead>
      <tbody>
        ${results.map(b => `
          <tr>
            <td class="col-sn">${b.serial_no}</td>
            <td class="col-title">${b.title}</td>
            <td class="col-num">${formatNumber(b.quantity)}</td>
            <td class="col-num">${b.rate > 0 ? formatNumber(b.rate) : '-'}</td>
            <td class="col-price">${b.purchase_price > 0 ? 'Rs. ' + formatNumber(b.purchase_price) : '-'}</td>
            <td>${b.location}</td>
            <td class="col-num">${formatDate(b.entry_date)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <p style="padding:12px; color:var(--text-muted); font-size:0.85rem;">${results.length} نتائج ملے</p>
  `;
}

// ========== MODAL ==========
function openModal() {
  document.getElementById('modal-overlay').classList.add('active');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
}

// Close modal on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// ========== INIT ==========
document.addEventListener('DOMContentLoaded', () => {
  loadDashboard();
});
