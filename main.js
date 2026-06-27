/* ======================================================
   MAIN.JS – Library home page logic
   Docs by Anas Haddou
   ====================================================== */

// ─── STATE ───────────────────────────────────────────────
const state = {
  searchQuery: '',
  activeFilter: 'all',
  bookmarks: new Set(),
  views: {},
  readProgress: {}     // { bookId: { page, total } }
};

// ─── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  renderGrid();
  bindEvents();
  updateHeaderStats();
  document.getElementById('footerYear').textContent = new Date().getFullYear();
});

// ─── PERSISTENCE ─────────────────────────────────────────
function loadState() {
  try {
    const bm = localStorage.getItem('docs_bookmarks');
    if (bm) state.bookmarks = new Set(JSON.parse(bm));

    const views = localStorage.getItem('docs_views');
    if (views) state.views = JSON.parse(views);

    const prog = localStorage.getItem('docs_progress');
    if (prog) state.readProgress = JSON.parse(prog);
  } catch (e) { /* silent */ }
}

function saveBookmarks() {
  localStorage.setItem('docs_bookmarks', JSON.stringify([...state.bookmarks]));
}

// ─── RENDER GRID ─────────────────────────────────────────
function renderGrid() {
  const grid = document.getElementById('booksGrid');
  const filtered = getFilteredBooks();

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" role="status">
        <div class="emoji">📭</div>
        <h3>Aucun projet trouvé</h3>
        <p>Essayez d'autres mots-clés ou changez de filtre.</p>
      </div>`;
    document.getElementById('resultsCount').textContent = '0 résultat';
    return;
  }

  document.getElementById('resultsCount').textContent =
    `${filtered.length} projet${filtered.length > 1 ? 's' : ''}`;

  grid.innerHTML = filtered.map((book, i) => buildCard(book, i)).join('');

  // Stagger reveal — requestAnimationFrame ensures DOM is painted first
  requestAnimationFrame(() => {
    grid.querySelectorAll('.book-card').forEach((card, i) => {
      setTimeout(() => card.classList.add('visible'), i * 70);
    });
  });

  // Bind card events
  grid.querySelectorAll('.btn-read').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const id = +btn.dataset.id;
      openBook(id);
    });
  });

  grid.querySelectorAll('.book-card').forEach(card => {
    card.addEventListener('click', e => {
      if (!e.target.closest('.btn-bookmark') && !e.target.closest('.btn-read')) {
        openBook(+card.dataset.id);
      }
    });
  });

  grid.querySelectorAll('.btn-bookmark').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleBookmark(+btn.dataset.id, btn);
    });
  });
}

function buildCard(book, i) {
  const isBookmarked = state.bookmarks.has(book.id);
  const views = state.views[book.id] || 0;
  const progress = state.readProgress[book.id] || null;
  const progressPct = progress ? Math.round((progress.page / progress.total) * 100) : 0;

  const categoryIcon = {
    'Web': '🌐', 'IA & Data': '🤖',
    'Mobile': '📱', 'Desktop': '🖥️', 'DevOps': '⚙️'
  }[book.category] || '📄';

  const bookIcon = {
    'Web': '🌐', 'IA & Data': '🧠',
    'Mobile': '📱', 'Desktop': '💻', 'DevOps': '🚀'
  }[book.category] || '📄';

  const isNewBook = isRecentBook(book.addedDate);

  return `
  <article class="book-card" data-id="${book.id}" role="listitem" aria-label="${book.title}" tabindex="0">
    <div class="book-cover" style="background: ${book.gradient};">
      <div class="book-cover-pattern"></div>
      <span class="book-icon" aria-hidden="true">${bookIcon}</span>
      ${views > 0 ? `<span class="badge-views" aria-label="${views} vues">👁 ${views}</span>` : ''}
      ${isNewBook ? '<span class="badge-new" aria-label="Nouveau projet">✨ Nouveau</span>' : ''}
    </div>
    <div class="book-body">
      <div class="book-category" style="color: ${book.color};">
        ${categoryIcon} ${book.category}
      </div>
      <h3 class="book-title">${book.title}</h3>
      <p class="book-description">${book.description}</p>
      <div class="book-stack" aria-label="Technologies utilisées">
        ${book.stack.map(s => `<span class="stack-tag">${s}</span>`).join('')}
      </div>
      <div class="book-footer">
        <div class="book-progress">
          <div class="progress-label">
            ${progress ? `Progression : ${progressPct}%` : 'Non commencé'}
          </div>
          <div class="progress-bar-wrap">
            <div class="progress-bar-fill" style="width: ${progressPct}%;"></div>
          </div>
        </div>
        <button
          class="btn-bookmark ${isBookmarked ? 'active' : ''}"
          data-id="${book.id}"
          aria-label="${isBookmarked ? 'Retirer des favoris' : 'Ajouter aux favoris'}"
          aria-pressed="${isBookmarked}"
          title="${isBookmarked ? 'Retirer des favoris' : 'Ajouter aux favoris'}"
        >${isBookmarked ? '🔖' : '☆'}</button>
        <button class="btn-read" data-id="${book.id}" aria-label="Lire ${book.title}">
          📖 Lire
        </button>
      </div>
    </div>
  </article>`;
}

function isRecentBook(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const diff = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
  return diff <= 180; // within 6 months
}

// ─── FILTER / SEARCH ─────────────────────────────────────
function getFilteredBooks() {
  return books.filter(book => {
    const matchCat = state.activeFilter === 'all' || book.category === state.activeFilter;
    const q = state.searchQuery.toLowerCase().trim();
    const matchSearch = !q ||
      book.title.toLowerCase().includes(q) ||
      book.description.toLowerCase().includes(q) ||
      book.stack.some(s => s.toLowerCase().includes(q)) ||
      book.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });
}

// ─── EVENTS ──────────────────────────────────────────────
function bindEvents() {
  // Search
  const searchEl = document.getElementById('searchInput');
  searchEl.addEventListener('input', () => {
    state.searchQuery = searchEl.value;
    renderGrid();
  });

  // Keyboard navigation for cards
  document.getElementById('booksGrid').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const card = e.target.closest('.book-card');
      if (card) openBook(+card.dataset.id);
    }
  });

  // Filters
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeFilter = btn.dataset.filter;
      renderGrid();
    });
  });
}

// ─── ACTIONS ─────────────────────────────────────────────
function openBook(id) {
  // Increment view count
  state.views[id] = (state.views[id] || 0) + 1;
  localStorage.setItem('docs_views', JSON.stringify(state.views));
  updateHeaderStats();

  // Remember last open page (restore from progress)
  const progress = state.readProgress[id];
  const page = progress ? progress.page : 1;

  window.location.href = `reader?doc=${id}&page=${page}`;
}

function toggleBookmark(id, btn) {
  if (state.bookmarks.has(id)) {
    state.bookmarks.delete(id);
    btn.classList.remove('active');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Ajouter aux favoris');
    btn.textContent = '☆';
    showToast('📌 Retiré des favoris');
  } else {
    state.bookmarks.add(id);
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    btn.setAttribute('aria-label', 'Retirer des favoris');
    btn.textContent = '🔖';
    showToast('🔖 Ajouté aux favoris !', 'success');
  }
  saveBookmarks();
  updateHeaderStats();
}

function updateHeaderStats() {
  const totalViews = Object.values(state.views).reduce((a, b) => a + b, 0);
  document.getElementById('totalBooks').textContent = books.length;
  document.getElementById('totalViews').textContent = totalViews;
  document.getElementById('bookmarkedCount').textContent = state.bookmarks.size;
}

// ─── TOAST ───────────────────────────────────────────────
function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}
