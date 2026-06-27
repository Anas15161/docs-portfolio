/* ======================================================
   READER.JS – Interactive PDF reader
   Docs by Anas Haddou
   Uses: PDF.js 3.x (cdnjs)
   ====================================================== */

// ─── STATE ───────────────────────────────────────────────
const readerState = {
  pdfDoc:       null,
  currentPage:  1,
  totalPages:   0,
  scale:        1.2,
  scaleStep:    0.2,
  minScale:     0.5,
  maxScale:     3.0,
  book:         null,
  bookId:       null,
  isRendering:  false,
  pendingPage:  null,
  flipDir:      'forward'
};

// DOM refs resolved after DOMContentLoaded (see init below)
let DOM = {};

// ─── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Resolve DOM refs now that the document is ready
  const g = id => document.getElementById(id);
  DOM = {
    canvas:          g('pdfCanvas'),
    loading:         g('pdfLoading'),
    pageWrapper:     g('pdfPageWrapper'),
    canvasContainer: g('canvasContainer'),
    prevBtn:         g('prevBtn'),
    nextBtn:         g('nextBtn'),
    currentPageDisp: g('currentPageDisplay'),
    totalPagesDisp:  g('totalPagesDisplay'),
    progressFill:    g('progressFill'),
    progressSlider:  g('progressSlider'),
    readerTitle:     g('readerTitle'),
    readerMeta:      g('readerMeta'),
    zoomLevel:       g('zoomLevel'),
    zoomIn:          g('zoomInBtn'),
    zoomOut:         g('zoomOutBtn'),
    zoomReset:       g('zoomResetBtn'),
    bookmarkBtn:     g('bookmarkBtn'),
    downloadBtn:     g('downloadBtn'),
    fullscreenBtn:   g('fullscreenBtn'),
    readerLayout:    g('readerLayout'),
    pageGoInput:     g('pageGoInput'),
    pageGoBtn:       g('pageGoBtn'),
    toast:           g('toast'),
    zoomIndicator:   g('zoomIndicator'),
    backBtn:         g('backBtn'),
  };

  // Guard: PDF.js must be loaded
  if (typeof pdfjsLib === 'undefined') {
    showFatalError('PDF.js non chargé. Vérifiez votre connexion internet.');
    return;
  }

  // Set PDF.js worker
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  // Parse URL params
  const params = new URLSearchParams(window.location.search);
  const docId  = params.get('doc');
  const startPage = parseInt(params.get('page')) || 1;

  if (!docId) {
    // No doc param → redirect back to library after brief delay
    showFatalError('Aucun document sélectionné…');
    setTimeout(() => { window.location.href = '/'; }, 1500);
    return;
  }

  readerState.bookId = +docId;
  readerState.book   = books.find(b => b.id === readerState.bookId);

  if (!readerState.book) {
    showFatalError(`Livre #${docId} introuvable.`);
    setTimeout(() => { window.location.href = '/'; }, 1500);
    return;
  }

  setupHeader();
  bindEvents();
  await loadPDF(readerState.book.file, startPage);
});

// ─── HEADER SETUP ─────────────────────────────────────────
function setupHeader() {
  const book = readerState.book;
  document.title = `${book.title} – Docs by Anas Haddou`;
  DOM.readerTitle.textContent = book.title;
  DOM.readerMeta.textContent  = `${book.category} · ${book.stack.join(', ')}`;
  DOM.downloadBtn.href        = book.file;
  DOM.downloadBtn.download    = `${book.title}.pdf`;

  // Bookmark state
  const bookmarks = getBookmarks();
  updateBookmarkBtn(bookmarks.has(readerState.bookId));
}

// ─── LOAD PDF ─────────────────────────────────────────────
async function loadPDF(url, startPage = 1) {
  showLoading(true);
  try {
    const loadingTask = pdfjsLib.getDocument(url);
    readerState.pdfDoc = await loadingTask.promise;
    readerState.totalPages = readerState.pdfDoc.numPages;

    DOM.totalPagesDisp.textContent = readerState.totalPages;
    DOM.progressSlider.max = readerState.totalPages;
    DOM.pageGoInput.max    = readerState.totalPages;

    // Clamp start page
    readerState.currentPage = Math.min(Math.max(1, startPage), readerState.totalPages);

    showLoading(false);
    await renderPage(readerState.currentPage);
    updateNav();

  } catch (err) {
    console.error('PDF load error:', err);
    showError(`Impossible de charger le document PDF.<br><small>${err.message}</small>`);
  }
}

// ─── RENDER PAGE ─────────────────────────────────────────
async function renderPage(pageNum, direction = 'forward') {
  if (readerState.isRendering) {
    readerState.pendingPage = pageNum;
    return;
  }
  readerState.isRendering = true;

  try {
    const page     = await readerState.pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: readerState.scale });

    DOM.canvas.width  = viewport.width;
    DOM.canvas.height = viewport.height;

    const ctx = DOM.canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;

    // Flip animation
    const cls = direction === 'forward' ? 'flip-forward' : 'flip-backward';
    DOM.canvasContainer.classList.remove('flip-forward', 'flip-backward');
    void DOM.canvasContainer.offsetWidth; // reflow
    DOM.canvasContainer.classList.add(cls);

    DOM.canvasContainer.addEventListener('animationend', () => {
      DOM.canvasContainer.classList.remove(cls);
    }, { once: true });

    DOM.pageWrapper.style.display = 'block';
    updatePageUI(pageNum);
    saveProgress(pageNum);

  } catch (err) {
    console.error('Render error:', err);
  } finally {
    readerState.isRendering = false;
    if (readerState.pendingPage) {
      const p = readerState.pendingPage;
      readerState.pendingPage = null;
      await renderPage(p);
    }
  }
}

// ─── UI UPDATE ───────────────────────────────────────────
function updatePageUI(pageNum) {
  readerState.currentPage = pageNum;
  DOM.currentPageDisp.textContent = pageNum;
  DOM.pageGoInput.value            = pageNum;

  const pct = (pageNum / readerState.totalPages) * 100;
  DOM.progressFill.style.width  = `${pct}%`;
  DOM.progressSlider.value      = pageNum;

  updateNav();
}

function updateNav() {
  DOM.prevBtn.disabled = readerState.currentPage <= 1;
  DOM.nextBtn.disabled = readerState.currentPage >= readerState.totalPages;
}

function updateZoomUI() {
  const pct = Math.round(readerState.scale * 100);
  DOM.zoomLevel.textContent = `${pct}%`;
  DOM.zoomOut.disabled      = readerState.scale <= readerState.minScale;
  DOM.zoomIn.disabled       = readerState.scale >= readerState.maxScale;

  // Show indicator briefly
  DOM.zoomIndicator.textContent = `${pct}%`;
  DOM.zoomIndicator.classList.add('visible');
  clearTimeout(updateZoomUI._t);
  updateZoomUI._t = setTimeout(() => {
    DOM.zoomIndicator.classList.remove('visible');
  }, 1200);
}

// ─── NAVIGATION ──────────────────────────────────────────
async function goToPage(pageNum, direction) {
  const target = Math.min(Math.max(1, pageNum), readerState.totalPages);
  if (target === readerState.currentPage) return;
  const dir = direction ?? (target > readerState.currentPage ? 'forward' : 'backward');
  await renderPage(target, dir);
}

// ─── EVENTS ──────────────────────────────────────────────
function bindEvents() {
  // Navigation
  DOM.prevBtn.addEventListener('click', () => goToPage(readerState.currentPage - 1, 'backward'));
  DOM.nextBtn.addEventListener('click', () => goToPage(readerState.currentPage + 1, 'forward'));

  // Keyboard
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        goToPage(readerState.currentPage + 1, 'forward'); break;
      case 'ArrowLeft':
      case 'ArrowUp':
        goToPage(readerState.currentPage - 1, 'backward'); break;
      case '+': case '=': changeZoom(1);  break;
      case '-':           changeZoom(-1); break;
      case '0':           resetZoom();    break;
      case 'f': case 'F': toggleFullscreen(); break;
    }
  });

  // Progress slider
  DOM.progressSlider.addEventListener('input', () => {
    const target = +DOM.progressSlider.value;
    goToPage(target);
  });

  // Page go input
  DOM.pageGoBtn.addEventListener('click', () => {
    const val = parseInt(DOM.pageGoInput.value);
    if (!isNaN(val)) goToPage(val);
  });
  DOM.pageGoInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const val = parseInt(DOM.pageGoInput.value);
      if (!isNaN(val)) goToPage(val);
    }
  });

  // Zoom
  DOM.zoomIn.addEventListener('click',    () => changeZoom(1));
  DOM.zoomOut.addEventListener('click',   () => changeZoom(-1));
  DOM.zoomReset.addEventListener('click', () => resetZoom());

  // Pinch-to-zoom (touch)
  let lastDist = null;
  DOM.canvas.addEventListener('touchstart', e => {
    if (e.touches.length === 2) lastDist = getTouchDist(e.touches);
  });
  DOM.canvas.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && lastDist !== null) {
      const d = getTouchDist(e.touches);
      if (d > lastDist + 10)       changeZoom(1);
      else if (d < lastDist - 10)  changeZoom(-1);
      lastDist = d;
    }
  });
  DOM.canvas.addEventListener('touchend', () => { lastDist = null; });

  // Bookmark
  DOM.bookmarkBtn.addEventListener('click', () => {
    const bookmarks = getBookmarks();
    const id = readerState.bookId;
    if (bookmarks.has(id)) {
      bookmarks.delete(id);
      showToast('📌 Marque-page retiré');
    } else {
      bookmarks.add(id);
      showToast(`🔖 Page ${readerState.currentPage} marquée !`, 'success');
    }
    saveBookmarks(bookmarks);
    updateBookmarkBtn(bookmarks.has(id));
  });

  // Fullscreen
  DOM.fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    const isFS = !!document.fullscreenElement;
    DOM.fullscreenBtn.textContent = isFS ? '⊠ Quitter' : '⛶ Plein écran';
  });

  // Swipe on mobile (canvas)
  let touchStartX = 0;
  DOM.canvas.addEventListener('touchstart', e => {
    if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
  }, { passive: true });
  DOM.canvas.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 60) {
      if (dx < 0) goToPage(readerState.currentPage + 1, 'forward');
      else        goToPage(readerState.currentPage - 1, 'backward');
    }
  });
}

// ─── ZOOM ─────────────────────────────────────────────────
function changeZoom(dir) {
  const newScale = readerState.scale + dir * readerState.scaleStep;
  readerState.scale = Math.min(readerState.maxScale, Math.max(readerState.minScale, newScale));
  readerState.scale = Math.round(readerState.scale * 10) / 10;
  updateZoomUI();
  renderPage(readerState.currentPage);
}

function resetZoom() {
  readerState.scale = 1.2;
  updateZoomUI();
  renderPage(readerState.currentPage);
}

// ─── FULLSCREEN ───────────────────────────────────────────
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    DOM.readerLayout.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

// ─── TOUCH DISTANCE ───────────────────────────────────────
function getTouchDist(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

// ─── PERSISTENCE ─────────────────────────────────────────
function getBookmarks() {
  try {
    const bm = localStorage.getItem('docs_bookmarks');
    return bm ? new Set(JSON.parse(bm)) : new Set();
  } catch { return new Set(); }
}

function saveBookmarks(set) {
  localStorage.setItem('docs_bookmarks', JSON.stringify([...set]));
}

function saveProgress(page) {
  try {
    const prog = JSON.parse(localStorage.getItem('docs_progress') || '{}');
    prog[readerState.bookId] = { page, total: readerState.totalPages };
    localStorage.setItem('docs_progress', JSON.stringify(prog));
  } catch { /* silent */ }
}

function updateBookmarkBtn(isBookmarked) {
  DOM.bookmarkBtn.textContent = isBookmarked ? '🔖 Marqué' : '🔖 Marquer';
  DOM.bookmarkBtn.style.borderColor = isBookmarked
    ? 'rgba(0, 245, 255, 0.5)'
    : '';
  DOM.bookmarkBtn.style.color = isBookmarked
    ? 'var(--cyan)'
    : '';
}

// ─── UTILITIES ───────────────────────────────────────────
function showLoading(visible) {
  DOM.loading.style.display = visible ? 'flex' : 'none';
}

function showError(html) {
  if (DOM.loading) showLoading(false);
  if (DOM.pageWrapper) DOM.pageWrapper.style.display = 'none';
  const vp = document.querySelector('.pdf-viewport');
  if (vp) vp.innerHTML = `
    <div style="text-align:center; padding: 4rem 2rem; color: var(--text-secondary);">
      <div style="font-size: 3rem; margin-bottom: 1rem;">❌</div>
      <p style="font-size:1rem;">${html}</p>
      <a href="/" style="display:inline-block;margin-top:1rem;color:var(--cyan);font-size:.9rem;">← Retour à la bibliothèque</a>
    </div>`;
}

function showFatalError(msg) {
  const vp = document.querySelector('.pdf-viewport') || document.body;
  vp.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;gap:1rem;color:var(--text-secondary);text-align:center;padding:2rem;">
      <div style="font-size:3rem;">📚</div>
      <p style="font-size:1rem;color:var(--text-primary);">${msg}</p>
      <p style="font-size:.8rem;">Redirection vers la bibliothèque…</p>
      <a href="/" style="color:var(--cyan);font-size:.85rem;">← Aller maintenant</a>
    </div>`;
}

let toastTimer;
function showToast(message, type = 'info') {
  DOM.toast.textContent = message;
  DOM.toast.className   = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    DOM.toast.classList.remove('show');
  }, 2800);
}
