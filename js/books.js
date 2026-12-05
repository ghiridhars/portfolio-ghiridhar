// ========================================
// BOOKS PAGE JAVASCRIPT (LIBRĪ)
// 2D E-Ink Reader Desk + Unified Book Ledger + Literary Trivia
// Requires: utils.js (for throttle, debounce, logger, animateCount)
// ========================================

// In-memory cache of currently enriched & synced books
let currentBooksCache = [];
let activeEinkBookId = null;
let einkFlashTimer = null;
let bookModalController = null;

const MONTH_ORDER = {
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12
};

const CATEGORY_SHORT = {
    tech: 'TECH',
    fiction: 'FICT',
    business: 'BIZ',
    personal: 'SELF',
    philosophy: 'PHIL',
    other: 'MISC'
};

/**
 * Generate Star Rating HTML
 * @param {number} rating - Rating from 0-5
 * @returns {string} HTML string for star rating
 */
function generateStarRating(rating) {
    let starsHTML = '';
    for (let i = 1; i <= 5; i++) {
        const filled = i <= rating ? 'filled' : '';
        starsHTML += `<span class="star ${filled}">★</span>`;
    }
    return starsHTML;
}

/**
 * Format sync timestamp into a compact status stamp
 * @param {string|null} isoDate
 * @returns {string}
 */
function formatSyncBadge(isoDate) {
    if (!isoDate) return '[ LOCAL ARCHIVE ]';
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return '[ ● XTEINK SYNC ]';
    const diffHours = Math.round((Date.now() - parsed.getTime()) / (1000 * 60 * 60));
    if (diffHours < 1) return '[ ● XTEINK · JUST NOW ]';
    if (diffHours < 24) return `[ ● XTEINK · ${diffHours}H AGO ]`;
    const label = parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
    return `[ ● XTEINK · ${label} ]`;
}

/**
 * Build ASCII block progress bar for the E-Ink display
 * @param {number} pct - Percentage 0-100
 * @param {number} slots - Total character width
 * @returns {string}
 */
function buildAsciiBar(pct, slots = 12) {
    const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
    const filled = Math.round((clamped / 100) * slots);
    return `[${'█'.repeat(filled)}${'░'.repeat(slots - filled)}]`;
}

/**
 * Sort comparator for finished books (newest first)
 */
function compareBooksNewestFirst(a, b) {
    const yearDiff = (b.year || 0) - (a.year || 0);
    if (yearDiff !== 0) return yearDiff;
    const mA = MONTH_ORDER[String(a.month || '').toLowerCase()] || 0;
    const mB = MONTH_ORDER[String(b.month || '').toLowerCase()] || 0;
    if (mB !== mA) return mB - mA;
    return (b.id || 0) - (a.id || 0);
}

/**
 * Order books cleanly for the ledger: Reading -> Finished (newest) -> Queue
 * @param {Array<Object>} books
 * @returns {Array<Object>}
 */
function sortBooksForLedger(books) {
    const reading = books
        .filter(b => b.status === 'currently-reading')
        .sort((a, b) => (Date.parse(b.lastSyncedAt || '') || 0) - (Date.parse(a.lastSyncedAt || '') || 0));
    const finished = books
        .filter(b => b.status === 'finished')
        .sort(compareBooksNewestFirst);
    const queued = books.filter(b => b.status === 'want-to-read');
    return [...reading, ...finished, ...queued];
}

/**
 * Render All Books
 * Enriches via Open Library batch API, merges Xteink progress, and mounts Desk + Ledger
 */
async function renderBooks() {
    const ledgerRowsEl = document.getElementById('booksLedger');

    try {
        const [enrichedBooks, syncData] = await Promise.all([
            enrichBooksBatch(BOOKS_DATA),
            typeof fetchLiveReadingProgress === 'function' ? fetchLiveReadingProgress() : Promise.resolve(null)
        ]);
        const mergedBooks = typeof mergeReadingProgress === 'function'
            ? mergeReadingProgress(enrichedBooks, syncData)
            : enrichedBooks;
        const sortedBooks = sortBooksForLedger(mergedBooks);
        currentBooksCache = sortedBooks;

        const syncStatusEl = document.getElementById('readingSyncStatus');
        if (syncStatusEl) {
            syncStatusEl.textContent = formatSyncBadge(syncData && syncData.syncedAt);
        }

        const defaultBook = sortedBooks[0];
        if (defaultBook) {
            renderEinkFrame(defaultBook, { flash: false });
        }

        renderBookLedger(sortedBooks);
        updateReadingStats(sortedBooks);
        renderReadingBalance(sortedBooks);

        logger.log(`✅ Rendered ${sortedBooks.length} books in E-Ink Desk + Ledger`);
    } catch (error) {
        logger.error('Error rendering books:', error);
        if (ledgerRowsEl) {
            ledgerRowsEl.innerHTML = '<div class="ledger-loading">// Error loading books. Please refresh.</div>';
        }
    }
}

/**
 * Populate the Sticky 2D E-Ink Reader Frame
 * @param {Object} book
 * @param {{ flash?: boolean }} options
 */
function renderEinkFrame(book, { flash = false } = {}) {
    if (!book) return;
    activeEinkBookId = book.id;

    const screenEl = document.getElementById('einkScreen');
    const statusPill = document.getElementById('einkStatusPill');
    const coverBox = document.getElementById('einkCoverBox');
    const coverImg = document.getElementById('einkCoverImg');
    const coverBlank = document.getElementById('einkCoverBlank');
    const blankTitle = document.getElementById('einkBlankTitle');
    const blankAuthor = document.getElementById('einkBlankAuthor');
    const whenEl = document.getElementById('einkWhen');
    const titleEl = document.getElementById('einkTitle');
    const bylineEl = document.getElementById('einkByline');
    const progBlock = document.getElementById('einkProgBlock');
    const asciiBar = document.getElementById('einkAsciiBar');
    const progPct = document.getElementById('einkProgPct');
    const progFill = document.getElementById('einkProgFill');
    const progPages = document.getElementById('einkProgPages');
    const ratingEl = document.getElementById('einkRating');
    const noteEl = document.getElementById('einkNote');
    const dossierBtn = document.getElementById('einkDossierBtn');
    const openLibLink = document.getElementById('einkOpenLibLink');

    if (flash && screenEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        clearTimeout(einkFlashTimer);
        screenEl.classList.add('eink-refreshing');
        einkFlashTimer = setTimeout(() => {
            screenEl.classList.remove('eink-refreshing');
        }, 95);
    }

    if (statusPill) {
        if (book.status === 'currently-reading') {
            statusPill.textContent = '● READING';
        } else if (book.status === 'finished') {
            statusPill.textContent = '✓ FINISHED';
        } else {
            statusPill.textContent = '○ QUEUED';
        }
    }

    if (blankTitle) blankTitle.textContent = book.title || '';
    if (blankAuthor) blankAuthor.textContent = book.author || '';

    const coverUrl = book.cover || (book.isbn ? getOpenLibraryCover(book.isbn, 'L') : '');
    if (coverImg && coverBlank) {
        if (coverUrl) {
            coverImg.hidden = true;
            coverBlank.hidden = false;
            coverImg.onload = () => {
                if (coverImg.naturalWidth <= 1) {
                    coverImg.hidden = true;
                    coverBlank.hidden = false;
                } else {
                    coverImg.hidden = false;
                    coverBlank.hidden = true;
                }
            };
            coverImg.onerror = () => {
                coverImg.hidden = true;
                coverBlank.hidden = false;
            };
            coverImg.alt = `${book.title} cover`;
            coverImg.src = coverUrl;
        } else {
            coverImg.hidden = true;
            coverBlank.hidden = false;
        }
    }

    if (whenEl) {
        if (book.status === 'currently-reading') {
            const since = book.startedMonth || [book.month, book.year].filter(Boolean).join(' ');
            whenEl.textContent = since ? `now — since ${since.toLowerCase()}` : 'now — in hand';
        } else if (book.status === 'finished') {
            const stamp = [book.month, book.year].filter(Boolean).join(' ').toLowerCase();
            whenEl.textContent = stamp ? `finished — ${stamp}` : 'finished';
        } else {
            whenEl.textContent = book.year ? `queued — ${book.year}` : 'queued — want to read';
        }
    }

    if (titleEl) titleEl.textContent = book.title || '';

    if (bylineEl) {
        const parts = [book.author];
        if (book.pages && typeof book.progressPct !== 'number') {
            parts.push(`${book.pages} pp.`);
        }
        bylineEl.textContent = parts.filter(Boolean).join(' · ');
    }

    if (progBlock) {
        if (typeof book.progressPct === 'number') {
            progBlock.hidden = false;
            if (asciiBar) asciiBar.textContent = buildAsciiBar(book.progressPct);
            if (progPct) progPct.textContent = `${book.progressPct}%`;
            if (progFill) progFill.style.width = `${book.progressPct}%`;
            if (progPages) {
                progPages.textContent = (book.pagesRead && book.pages)
                    ? `p. ${book.pagesRead} of ${book.pages}`
                    : (book.pages ? `${book.pages} pp.` : '');
            }
        } else {
            progBlock.hidden = true;
        }
    }

    if (ratingEl) {
        if (book.rating > 0) {
            ratingEl.textContent = `${'★'.repeat(book.rating)}${'☆'.repeat(5 - book.rating)}`;
            ratingEl.hidden = false;
        } else {
            ratingEl.hidden = true;
        }
    }

    if (noteEl) {
        const noteText = book.review || book.synopsis || '';
        noteEl.textContent = noteText;
        noteEl.hidden = !noteText;
    }

    if (dossierBtn) {
        dossierBtn.hidden = false;
        dossierBtn.onclick = () => openBookDossier(book.id);
    }

    if (coverBox) {
        coverBox.setAttribute('aria-label', `Open dossier for ${book.title}`);
        coverBox.onclick = () => openBookDossier(book.id);
        coverBox.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openBookDossier(book.id);
            }
        };
    }

    if (openLibLink) {
        if (book.isbn) {
            openLibLink.href = `https://openlibrary.org/isbn/${book.isbn}`;
            openLibLink.hidden = false;
        } else {
            openLibLink.hidden = true;
        }
    }
}

/**
 * Format compact right-hand status cell for a ledger row
 * @param {Object} book
 * @returns {{ text: string, className: string }}
 */
function formatLedgerMeta(book) {
    if (book.status === 'currently-reading') {
        const pct = typeof book.progressPct === 'number' ? ` ${book.progressPct}%` : '';
        return { text: `● READING${pct}`, className: 'is-reading' };
    }
    if (book.status === 'finished') {
        const stars = book.rating > 0 ? `${book.rating}★` : '✓';
        const yr = book.year ? String(book.year) : '';
        return { text: [stars, yr].filter(Boolean).join(' · '), className: '' };
    }
    return { text: '○ QUEUE', className: 'is-queued' };
}

/**
 * Render Unified Brutalist Book Ledger Rows
 * @param {Array<Object>} books
 */
function renderBookLedger(books) {
    const ledgerEl = document.getElementById('booksLedger');
    if (!ledgerEl) return;

    const fragment = document.createDocumentFragment();
    const bookById = new Map();

    books.forEach((book, idx) => {
        bookById.set(book.id, book);
        const indexLabel = String(idx + 1).padStart(2, '0');
        const shortCat = CATEGORY_SHORT[book.category] || String(book.category || 'BOOK').toUpperCase();
        const meta = formatLedgerMeta(book);
        const searchBlob = [
            book.title,
            book.author,
            ...(book.subjects || [])
        ].join(' ').toLowerCase();

        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'ledger-row';
        row.dataset.id = String(book.id);
        row.dataset.category = book.category;
        row.dataset.status = book.status;
        row.dataset.search = searchBlob;
        if (book.id === activeEinkBookId) {
            row.setAttribute('aria-current', 'true');
        }

        const idxSpan = document.createElement('span');
        idxSpan.className = 'ledger-row-index';
        idxSpan.textContent = indexLabel;

        const mainSpan = document.createElement('span');
        mainSpan.className = 'ledger-row-main';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'ledger-row-title';
        titleSpan.textContent = `${book.title}${book.favorite ? ' ★' : ''}`;

        const authorSpan = document.createElement('span');
        authorSpan.className = 'ledger-row-author';
        authorSpan.textContent = book.pages ? `${book.author} · ${book.pages} pp.` : book.author;

        mainSpan.append(titleSpan, authorSpan);

        const tagSpan = document.createElement('span');
        tagSpan.className = 'ledger-row-tag';
        tagSpan.textContent = shortCat;

        const metaSpan = document.createElement('span');
        metaSpan.className = `ledger-row-meta ${meta.className}`.trim();
        metaSpan.textContent = meta.text;

        row.append(idxSpan, mainSpan, tagSpan, metaSpan);

        row.addEventListener('click', () => {
            const isAlreadyCurrent = row.getAttribute('aria-current') === 'true';
            if (isAlreadyCurrent) {
                openBookDossier(book.id);
                return;
            }

            ledgerEl.querySelectorAll('.ledger-row').forEach(r => r.removeAttribute('aria-current'));
            row.setAttribute('aria-current', 'true');
            renderEinkFrame(book, { flash: true });

            if (window.innerWidth <= 820) {
                const frame = document.getElementById('einkFrame');
                if (frame) {
                    const rect = frame.getBoundingClientRect();
                    if (rect.top < 0 || rect.top > window.innerHeight * 0.5) {
                        frame.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                }
            }
        });

        row.addEventListener('dblclick', () => {
            openBookDossier(book.id);
        });

        fragment.appendChild(row);
    });

    ledgerEl.replaceChildren(fragment);
    updateLedgerCount(books.length, books.length);
}

/**
 * Update Ledger Result Count Badge (e.g. 08 / 08)
 */
function updateLedgerCount(visible, total) {
    const countEl = document.getElementById('ledgerResultCount');
    if (!countEl) return;
    countEl.textContent = `${String(visible).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

/**
 * Initialize Books Filtering
 * Handles category and status filtering
 */
function initBooksFilter() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    if (!filterButtons.length) return;

    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            const filterGroup = button.closest('.book-filters, .status-filters');
            if (filterGroup) {
                filterGroup.querySelectorAll('.filter-btn').forEach(btn => {
                    btn.classList.remove('active');
                    btn.setAttribute('aria-pressed', 'false');
                });
            }
            button.classList.add('active');
            button.setAttribute('aria-pressed', 'true');
            applyFilters();
        });
    });

    const resetBtn = document.getElementById('ledgerResetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            const searchInput = document.getElementById('bookSearch');
            if (searchInput) searchInput.value = '';
            document.querySelectorAll('.book-filters .filter-btn, .status-filters .filter-btn').forEach(btn => {
                const isAll = btn.getAttribute('data-filter') === 'all';
                btn.classList.toggle('active', isAll);
                btn.setAttribute('aria-pressed', isAll ? 'true' : 'false');
            });
            applyFilters();
        });
    }
}

/**
 * Apply Current Filters
 * Filters ledger rows based on active category, status, and search term
 */
function applyFilters() {
    const categoryFilter = document.querySelector('.book-filters .filter-btn.active')?.getAttribute('data-filter') || 'all';
    const statusFilter = document.querySelector('.status-filters .filter-btn.active')?.getAttribute('data-filter') || 'all';
    const searchInput = document.getElementById('bookSearch');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const ledgerRows = document.querySelectorAll('.ledger-row');
    const emptyEl = document.getElementById('ledgerEmpty');

    let visibleCount = 0;

    ledgerRows.forEach(row => {
        const itemCategory = row.getAttribute('data-category');
        const itemStatus = row.getAttribute('data-status');
        const searchBlob = row.getAttribute('data-search') || '';

        const matchesCategory = categoryFilter === 'all' || itemCategory === categoryFilter;
        const matchesStatus = statusFilter === 'all' || itemStatus === statusFilter;
        const matchesSearch = !searchTerm || searchBlob.includes(searchTerm);

        if (matchesCategory && matchesStatus && matchesSearch) {
            row.classList.remove('hidden');
            visibleCount++;
        } else {
            row.classList.add('hidden');
        }
    });

    updateLedgerCount(visibleCount, ledgerRows.length);
    if (emptyEl) {
        emptyEl.classList.toggle('hidden', visibleCount > 0 || ledgerRows.length === 0);
    }

    logger.log(`Filtered ledger: ${visibleCount} of ${ledgerRows.length} books visible`);
}

/**
 * Initialize Search Functionality
 * Real-time search for books by title, author, or subject
 */
function initSearch() {
    const searchInput = document.getElementById('bookSearch');
    if (!searchInput) return;

    const handleSearch = debounce(() => {
        applyFilters();
    }, 150);

    searchInput.addEventListener('input', handleSearch);
}

/**
 * Update Reading Statistics
 * Calculates and displays reading stats in the compact telemetry strip
 */
function updateReadingStats(books = (currentBooksCache.length ? currentBooksCache : BOOKS_DATA)) {
    const finishedBooks = books.filter(book => book.status === 'finished');
    const currentlyReading = books.filter(book => book.status === 'currently-reading');
    const ratedBooks = books.filter(book => book.rating > 0);

    const totalPages = finishedBooks.reduce((sum, b) => sum + (b.pages || 0), 0);
    const avgRating = ratedBooks.length
        ? (ratedBooks.reduce((sum, b) => sum + b.rating, 0) / ratedBooks.length).toFixed(1)
        : '0.0';

    const booksReadEl = document.getElementById('statBooksRead');
    const pagesReadEl = document.getElementById('statPagesRead');
    const readingEl = document.getElementById('statReading');
    const avgRatingEl = document.getElementById('statAvgRating');

    if (booksReadEl) animateCount(booksReadEl, finishedBooks.length);
    if (pagesReadEl) animateCount(pagesReadEl, totalPages);
    if (readingEl) animateCount(readingEl, currentlyReading.length);
    if (avgRatingEl) avgRatingEl.textContent = `${avgRating}★`;

    logger.log('📊 Reading telemetry updated:', {
        finished: finishedBooks.length,
        totalPages,
        reading: currentlyReading.length,
        avgRating
    });
}

/**
 * Render Aggregate Category Balance Distribution
 * Visualizes the philosophical and thematic proportions of the catalog
 */
function renderReadingBalance(books = (currentBooksCache.length ? currentBooksCache : BOOKS_DATA)) {
    const barEl = document.getElementById('readingBalanceBar');
    const legendEl = document.getElementById('readingBalanceLegend');
    const summaryEl = document.getElementById('readingBalanceSummary');
    if (!barEl || !legendEl) return;

    const counts = {};
    const total = books.length;
    if (!total) return;

    books.forEach(b => {
        counts[b.category] = (counts[b.category] || 0) + 1;
    });

    const categoryShades = {
        philosophy: 'var(--libri-ink)',
        tech: 'rgba(130, 130, 130, 0.85)',
        business: 'rgba(160, 160, 160, 0.65)',
        personal: 'rgba(190, 190, 190, 0.5)',
        fiction: 'rgba(215, 215, 215, 0.35)',
        other: 'rgba(100, 100, 100, 0.2)'
    };

    let barHTML = '';
    let legendHTML = '';
    const sortedCategories = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);

    sortedCategories.forEach(cat => {
        const count = counts[cat];
        const pct = Math.round((count / total) * 100);
        const label = CATEGORY_LABELS[cat] || cat;
        const color = categoryShades[cat] || 'rgba(128,128,128,0.5)';

        barHTML += `<div class="balance-segment" style="width: ${pct}%; background-color: ${color};" title="${escapeHTML(label)}: ${count} (${pct}%)"></div>`;
        legendHTML += `
            <div class="balance-legend-item">
                <span class="balance-legend-dot" style="background-color: ${color};"></span>
                <span class="balance-legend-name">${escapeHTML(label)}</span>
                <span class="balance-legend-pct">${pct}%</span>
            </div>
        `;
    });

    barEl.innerHTML = barHTML;
    legendEl.innerHTML = legendHTML;

    if (summaryEl && sortedCategories.length) {
        const topCategory = CATEGORY_LABELS[sortedCategories[0]] || sortedCategories[0];
        const topPct = Math.round((counts[sortedCategories[0]] / total) * 100);
        summaryEl.textContent = `${topCategory} dominant (${topPct}%)`;
    }
}

/**
 * Lazily return shared modal controller for the Book Dossier dialog
 */
function getBookModalController() {
    if (bookModalController) return bookModalController;
    const backdrop = document.getElementById('bookModalBackdrop');
    if (!backdrop) return null;
    bookModalController = createModalController({
        backdrop,
        dialogSelector: '.book-modal-dialog',
        initialFocusSelector: '#bookModalClose'
    });
    return bookModalController;
}

/**
 * Open Interactive Book Dossier Modal
 * @param {number} bookId - Unique book identifier
 */
function openBookDossier(bookId) {
    const book = currentBooksCache.find(b => b.id === bookId) || BOOKS_DATA.find(b => b.id === bookId);
    if (!book) return;

    const backdrop = document.getElementById('bookModalBackdrop');
    const content = document.getElementById('bookModalContent');
    if (!backdrop || !content) return;

    const categoryLabel = escapeHTML(CATEGORY_LABELS[book.category] || book.category);
    const statusLabel = escapeHTML(STATUS_LABELS[book.status] || book.status);
    const rawCover = book.cover || (book.isbn ? getOpenLibraryCover(book.isbn, 'L') : '');
    const safeCoverUrl = rawCover ? sanitizeHttpUrl(rawCover) : '';
    const safeTitle = escapeHTML(book.title);
    const safeAuthor = escapeHTML(book.author);
    const safeIsbn = book.isbn ? escapeHTML(book.isbn) : '';
    const openLibraryUrl = book.isbn ? sanitizeHttpUrl(`https://openlibrary.org/isbn/${encodeURIComponent(book.isbn)}`) : '';

    content.innerHTML = `
        <div class="dossier-layout">
            <div class="dossier-cover-col">
                ${safeCoverUrl && safeCoverUrl !== '#'
                    ? `<img id="dossierCoverImg" src="${safeCoverUrl}" alt="${safeTitle} cover" class="dossier-cover-img" loading="lazy">`
                    : `<div class="cover-placeholder">📖</div>`}
            </div>
            <div class="dossier-info-col">
                <div class="dossier-header">
                    <span class="dossier-badge">${categoryLabel}</span>
                    <span class="dossier-badge status">${statusLabel}</span>
                </div>
                <h2 class="dossier-title" id="modalBookTitle">${safeTitle}</h2>
                <p class="dossier-author">by <strong>${safeAuthor}</strong> ${book.publishYear ? `· First published in ${escapeHTML(book.publishYear)}` : ''}</p>
                
                ${book.rating > 0 ? `<div class="dossier-rating">${generateStarRating(book.rating)}</div>` : ''}

                ${book.subjects && book.subjects.length ? `
                <div class="dossier-tags">
                    ${book.subjects.map(s => `<span class="subject-pill">${escapeHTML(s)}</span>`).join('')}
                </div>` : ''}

                <div class="dossier-metrics">
                    <div class="dossier-metric">
                        <span class="dossier-metric-val">${(book.pagesRead && book.pages) ? `${escapeHTML(book.pagesRead)} / ${escapeHTML(book.pages)} pp.` : (book.pages ? `${escapeHTML(book.pages)} pp.` : '—')}</span>
                        <span class="dossier-metric-label">${typeof book.progressPct === 'number' ? `Progress (${escapeHTML(book.progressPct)}%)` : 'Volume'}</span>
                    </div>
                    <div class="dossier-metric">
                        <span class="dossier-metric-val">${escapeHTML(book.year || '—')}</span>
                        <span class="dossier-metric-label">Encounter Year</span>
                    </div>
                    ${safeIsbn ? `
                    <div class="dossier-metric">
                        <span class="dossier-metric-val">${safeIsbn}</span>
                        <span class="dossier-metric-label">ISBN Catalog</span>
                    </div>` : ''}
                </div>

                ${book.synopsis ? `
                <div class="dossier-synopsis">
                    <h4>Open Library Record & Excerpt</h4>
                    <p>${escapeHTML(book.synopsis)}</p>
                </div>` : ''}

                ${book.review ? `
                <div class="dossier-review">
                    <h4>Perusal Notes</h4>
                    <p>${escapeHTML(book.review)}</p>
                </div>` : ''}

                <div class="dossier-footer">
                    ${openLibraryUrl && openLibraryUrl !== '#' ? `<a href="${openLibraryUrl}" target="_blank" rel="noopener noreferrer" class="btn-dossier-link">View Full Record on Open Library ↗</a>` : ''}
                </div>
            </div>
        </div>
    `;

    const dossierCoverImg = document.getElementById('dossierCoverImg');
    if (dossierCoverImg) {
        const replaceWithFallback = () => {
            dossierCoverImg.outerHTML = '<div class="cover-placeholder">📖</div>';
        };
        dossierCoverImg.addEventListener('error', replaceWithFallback);
        dossierCoverImg.addEventListener('load', () => {
            if (dossierCoverImg.naturalWidth <= 1) replaceWithFallback();
        });
    }

    getBookModalController()?.open();
}

/**
 * Close Book Dossier Modal
 */
function closeBookDossier() {
    getBookModalController()?.close();
}

/**
 * Initialize Book Dossier Modal Event Listeners
 */
function initBookDossierModal() {
    getBookModalController();
    const closeBtn = document.getElementById('bookModalClose');

    if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            closeBookDossier();
        });
    }
}

/**
 * Initialize Books Page
 */
document.addEventListener('DOMContentLoaded', () => {
    logger.log('📚 Initializing Librī page...');

    renderBooks();
    initBookDossierModal();
    initBooksFilter();
    initSearch();
    initBooksHubAccordion();
    initTrivia();

    logger.log('✅ Librī page initialized!');
});

/**
 * ========================================
 * BOOK TRIVIA QUIZ
 * Uses Open Trivia Database API for book-related questions
 * ========================================
 */

let triviaQuestions = [];
let currentQuestionIndex = 0;
let triviaScore = 0;

/**
 * Initialize Book Quiz Collapsible Drawer
 */
function initBooksHubAccordion() {
    const cardQuiz = document.getElementById('cardQuiz');
    const headerQuiz = document.getElementById('headerQuiz');
    const contentQuiz = document.getElementById('contentQuiz');

    if (!cardQuiz || !headerQuiz || !contentQuiz) {
        return;
    }

    function setQuizOpen(shouldOpen) {
        const actionText = headerQuiz.querySelector('.action-text');
        if (shouldOpen) {
            cardQuiz.classList.add('is-open');
            headerQuiz.setAttribute('aria-expanded', 'true');
            contentQuiz.style.display = 'block';
            if (actionText) actionText.textContent = 'Close Quiz';
        } else {
            cardQuiz.classList.remove('is-open');
            headerQuiz.setAttribute('aria-expanded', 'false');
            contentQuiz.style.display = 'none';
            if (actionText) actionText.textContent = 'Launch Quiz';
        }
    }

    function toggleQuiz() {
        const isOpen = cardQuiz.classList.contains('is-open');
        setQuizOpen(!isOpen);
        if (!isOpen) {
            setTimeout(() => {
                cardQuiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
        }
    }

    headerQuiz.addEventListener('click', toggleQuiz);
    headerQuiz.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleQuiz();
        }
    });

    const hash = window.location.hash.toLowerCase();
    if (hash === '#quiz' || hash === '#trivia') {
        setQuizOpen(true);
    }
}

/**
 * Initialize Trivia Quiz
 */
function initTrivia() {
    const startBtn = document.getElementById('startTriviaBtn');
    const playAgainBtn = document.getElementById('playAgainBtn');

    if (!startBtn || !playAgainBtn) return;

    startBtn.addEventListener('click', startTrivia);
    playAgainBtn.addEventListener('click', resetTrivia);

    logger.log('🎯 Trivia quiz initialized');
}

/**
 * Start the Trivia Quiz
 */
async function startTrivia() {
    logger.log('🚀 Starting trivia quiz...');

    const startBtn = document.getElementById('startTriviaBtn');
    const loadingText = document.querySelector('.trivia-description');
    if (startBtn) startBtn.disabled = true;
    if (loadingText) {
        loadingText.textContent = 'Loading questions...';
    }

    try {
        const response = await fetch('https://opentdb.com/api.php?amount=10&category=10&type=multiple');
        if (!response.ok) {
            throw new Error('Failed to fetch trivia questions');
        }

        const data = await response.json();
        if (data.response_code !== 0) {
            throw new Error('No questions available');
        }

        triviaQuestions = data.results.map(q => ({
            question: decodeHTML(q.question),
            correctAnswer: decodeHTML(q.correct_answer),
            incorrectAnswers: q.incorrect_answers.map(a => decodeHTML(a)),
            difficulty: q.difficulty,
            allAnswers: shuffleArray([
                decodeHTML(q.correct_answer),
                ...q.incorrect_answers.map(a => decodeHTML(a))
            ])
        }));

        currentQuestionIndex = 0;
        triviaScore = 0;

        if (startBtn) startBtn.disabled = false;
        showScreen('quiz');
        displayQuestion();
    } catch (error) {
        logger.error('❌ Error loading trivia:', error);
        if (startBtn) startBtn.disabled = false;
        if (loadingText) {
            loadingText.textContent = 'Failed to load questions. Please try again.';
        }
    }
}

/**
 * Display Current Question
 */
function displayQuestion() {
    const question = triviaQuestions[currentQuestionIndex];

    document.getElementById('currentQuestion').textContent = currentQuestionIndex + 1;
    document.getElementById('totalQuestions').textContent = triviaQuestions.length;
    document.getElementById('triviaScore').textContent = triviaScore;

    const difficultyBadge = document.querySelector('.trivia-difficulty');
    if (difficultyBadge) {
        difficultyBadge.textContent = question.difficulty;
        difficultyBadge.className = `trivia-difficulty difficulty-${question.difficulty}`;
    }

    document.getElementById('triviaQuestion').textContent = question.question;

    const answersContainer = document.getElementById('triviaAnswers');
    answersContainer.innerHTML = '';

    question.allAnswers.forEach(answer => {
        const button = document.createElement('button');
        button.className = 'answer-btn';
        button.textContent = answer;
        button.addEventListener('click', () => checkAnswer(answer, button));
        answersContainer.appendChild(button);
    });

    document.getElementById('triviaFeedback').classList.add('hidden');
}

/**
 * Check Answer
 */
function checkAnswer(selectedAnswer, button) {
    const question = triviaQuestions[currentQuestionIndex];
    const isCorrect = selectedAnswer === question.correctAnswer;

    const answerButtons = document.querySelectorAll('.answer-btn');
    answerButtons.forEach(btn => {
        btn.disabled = true;
        if (btn.textContent === question.correctAnswer) {
            btn.classList.add('correct');
        }
    });

    if (!isCorrect) {
        button.classList.add('incorrect');
    } else {
        triviaScore++;
        document.getElementById('triviaScore').textContent = triviaScore;
    }

    const feedbackDiv = document.getElementById('triviaFeedback');
    const feedbackText = feedbackDiv.querySelector('.feedback-text');
    const nextBtn = feedbackDiv.querySelector('.trivia-btn-secondary');

    feedbackText.textContent = isCorrect ? '✓ Correct!' : `✗ Wrong! The answer was: ${question.correctAnswer}`;
    feedbackText.className = `feedback-text ${isCorrect ? 'correct' : 'incorrect'}`;
    feedbackDiv.classList.remove('hidden');

    if (nextBtn) {
        nextBtn.replaceWith(nextBtn.cloneNode(true));
    }

    const newNextBtn = feedbackDiv.querySelector('.trivia-btn-secondary');
    if (currentQuestionIndex < triviaQuestions.length - 1) {
        newNextBtn.textContent = 'Next Question →';
        newNextBtn.addEventListener('click', nextQuestion);
    } else {
        newNextBtn.textContent = 'See Results →';
        newNextBtn.addEventListener('click', showResults);
    }
}

/**
 * Go to Next Question
 */
function nextQuestion() {
    currentQuestionIndex++;
    displayQuestion();
}

/**
 * Show Results Screen
 */
function showResults() {
    const percentage = Math.round((triviaScore / triviaQuestions.length) * 100);
    let message = '';

    if (percentage === 100) {
        message = '🏆 Perfect score! You\'re a literary genius!';
    } else if (percentage >= 80) {
        message = '📚 Excellent work! You really know your books!';
    } else if (percentage >= 60) {
        message = '👍 Good job! Keep reading!';
    } else if (percentage >= 40) {
        message = '📖 Not bad! Time to hit the books!';
    } else {
        message = '💪 Keep learning! Every book is a new adventure!';
    }

    document.getElementById('finalScore').textContent = triviaScore;
    document.getElementById('totalScore').textContent = triviaQuestions.length;
    document.getElementById('resultsMessage').textContent = message;

    showScreen('results');
}

/**
 * Reset Trivia Quiz
 */
function resetTrivia() {
    triviaQuestions = [];
    currentQuestionIndex = 0;
    triviaScore = 0;

    const loadingText = document.querySelector('.trivia-description');
    if (loadingText) {
        loadingText.textContent = 'Test your knowledge of books and literature! Answer 10 multiple-choice questions and see how well you know the literary world.';
    }

    showScreen('start');
}

/**
 * Show Specific Screen
 */
function showScreen(screen) {
    const startScreen = document.getElementById('triviaStart');
    const quizScreen = document.getElementById('triviaQuiz');
    const resultsScreen = document.getElementById('triviaResults');

    if (startScreen) startScreen.classList.add('hidden');
    if (quizScreen) quizScreen.classList.add('hidden');
    if (resultsScreen) resultsScreen.classList.add('hidden');

    if (screen === 'start' && startScreen) {
        startScreen.classList.remove('hidden');
    } else if (screen === 'quiz' && quizScreen) {
        quizScreen.classList.remove('hidden');
    } else if (screen === 'results' && resultsScreen) {
        resultsScreen.classList.remove('hidden');
    }
}

/**
 * Decode HTML Entities
 */
function decodeHTML(html) {
    const txt = document.createElement('textarea');
    txt.innerHTML = html;
    return txt.value;
}

/**
 * Shuffle Array (Fisher-Yates algorithm)
 */
function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}
