const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DB_FILE = path.join(__dirname, 'db.json');

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ========== JSON Database ==========
function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    return { stockEntries: [], books: [], nextEntryId: 1, nextBookId: 1 };
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

// ========== API ROUTES ==========

// Get all stock entries
app.get('/api/stock-entries', (req, res) => {
  const db = loadDB();
  const entries = db.stockEntries.map(e => {
    const entryBooks = db.books.filter(b => b.stock_entry_id === e.id);
    return {
      ...e,
      book_count: entryBooks.length,
      total_qty: entryBooks.reduce((s, b) => s + (b.quantity || 0), 0),
      total_cost: entryBooks.reduce((s, b) => s + (b.purchase_price || 0), 0),
    };
  });
  res.json(entries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
});

// Get single stock entry with books
app.get('/api/stock-entries/:id', (req, res) => {
  const db = loadDB();
  const id = parseInt(req.params.id);
  const entry = db.stockEntries.find(e => e.id === id);
  if (!entry) return res.status(404).json({ error: 'Stock entry not found' });
  const books = db.books.filter(b => b.stock_entry_id === id).sort((a, b) => a.serial_no - b.serial_no);
  res.json({ entry, books });
});

// Create stock entry
app.post('/api/stock-entries', (req, res) => {
  const db = loadDB();
  const { entry_date, location, notes } = req.body;
  const entry = {
    id: db.nextEntryId++,
    entry_date,
    location,
    notes: notes || '',
    total_items: 0,
    total_amount: 0,
    created_at: new Date().toISOString(),
  };
  db.stockEntries.push(entry);
  saveDB(db);
  res.json({ id: entry.id });
});

// Add book
app.post('/api/books', (req, res) => {
  const db = loadDB();
  const { serial_no, title, rate, quantity, purchase_price, stock_entry_id } = req.body;
  const book = {
    id: db.nextBookId++,
    serial_no,
    title,
    rate: rate || 0,
    quantity: quantity || 0,
    purchase_price: purchase_price || 0,
    stock_entry_id,
    created_at: new Date().toISOString(),
  };
  db.books.push(book);
  saveDB(db);
  res.json({ id: book.id });
});

// Bulk add books
app.post('/api/books/bulk', (req, res) => {
  const db = loadDB();
  const { books, stock_entry_id } = req.body;
  for (const b of books) {
    db.books.push({
      id: db.nextBookId++,
      serial_no: b.serial_no,
      title: b.title,
      rate: b.rate || 0,
      quantity: b.quantity || 0,
      purchase_price: b.purchase_price || 0,
      stock_entry_id,
      created_at: new Date().toISOString(),
    });
  }
  saveDB(db);
  res.json({ success: true, count: books.length });
});

// Update book
app.put('/api/books/:id', (req, res) => {
  const db = loadDB();
  const id = parseInt(req.params.id);
  const idx = db.books.findIndex(b => b.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Book not found' });
  const { title, rate, quantity, purchase_price } = req.body;
  if (title !== undefined) db.books[idx].title = title;
  if (rate !== undefined) db.books[idx].rate = rate;
  if (quantity !== undefined) db.books[idx].quantity = quantity;
  if (purchase_price !== undefined) db.books[idx].purchase_price = purchase_price;
  saveDB(db);
  res.json({ success: true });
});

// Delete book
app.delete('/api/books/:id', (req, res) => {
  const db = loadDB();
  const id = parseInt(req.params.id);
  db.books = db.books.filter(b => b.id !== id);
  saveDB(db);
  res.json({ success: true });
});

// Delete stock entry (cascade)
app.delete('/api/stock-entries/:id', (req, res) => {
  const db = loadDB();
  const id = parseInt(req.params.id);
  db.books = db.books.filter(b => b.stock_entry_id !== id);
  db.stockEntries = db.stockEntries.filter(e => e.id !== id);
  saveDB(db);
  res.json({ success: true });
});

// Search books
app.get('/api/search', (req, res) => {
  const db = loadDB();
  const q = (req.query.q || '').toLowerCase();
  const results = db.books
    .filter(b => b.title.toLowerCase().includes(q) || b.title.includes(req.query.q || ''))
    .map(b => {
      const entry = db.stockEntries.find(e => e.id === b.stock_entry_id);
      return { ...b, entry_date: entry?.entry_date, location: entry?.location };
    })
    .sort((a, b) => a.serial_no - b.serial_no);
  res.json(results);
});

// Dashboard stats
app.get('/api/stats', (req, res) => {
  const db = loadDB();
  res.json({
    totalBooks: db.books.reduce((s, b) => s + (b.quantity || 0), 0),
    totalTitles: db.books.length,
    totalValue: db.books.reduce((s, b) => s + (b.purchase_price || 0), 0),
    totalEntries: db.stockEntries.length,
    freeBooks: db.books.filter(b => b.rate === 0 && b.purchase_price === 0).length,
  });
});

// SPA fallback
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Maktabah Stock Management running on http://0.0.0.0:${PORT}`);
});
