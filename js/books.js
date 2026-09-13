// ========================================
// BOOKS PAGE JAVASCRIPT
// Dynamically generates and filters books from data
// Requires: utils.js (for throttle, logger, animateCount)
// ========================================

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

// In-memory cache of currently enriched books
let currentBooksCache = [];

/**
 * Generate Book Card HTML
 * @param {Object} book - Book data object
 * @returns {string} HTML string for book card
 */
function generateBookCard(book) {
    const categoryLabel = CATEGORY_LABELS[book.category] || book.category;
    const statusLabel = STATUS_LABELS[book.status] || book.status;
    const favoriteIcon = book.favorite ? ' ★' : '';
    
    // Cover
    let coverHTML;
    if (book.cover) {
        coverHTML = `<img src="${book.cover}" alt="${book.title} cover" loading="lazy" onerror="this.parentElement.innerHTML='<div class=\\'cover-placeholder\\'>📖</div>'">`;
    } else if (book.isbn) {
        const coverUrl = getOpenLibraryCover(book.isbn, 'L');
        coverHTML = `<img src="${coverUrl}" alt="${book.title} cover" loading="lazy" onerror="this.parentElement.innerHTML='<div class=\\'cover-placeholder\\'>📖</div>'">`;
    } else {
        coverHTML = `<div class="cover-placeholder">📖</div>`;
    }
    
    // Page count & publish year
    const pageInfo = book.pages 
        ? `<span class="book-pages">${book.pages} pp.</span>`
        : '';
    const pubInfo = book.publishYear
        ? `<span class="book-pub-year">Pub. ${book.publishYear}</span>`
        : '';
    
    // Subject tag pills
    const subjectsHTML = (book.subjects && book.subjects.length)
        ? `<div class="book-subjects">${book.subjects.slice(0, 3).map(s => `<span class="subject-pill">${s}</span>`).join('')}</div>`
        : '';

    return `
        <article class="book-item" data-category="${book.category}" data-status="${book.status}" data-year="${book.year}" data-id="${book.id}">
            <div class="book-cover" onclick="openBookDossier(${book.id})" title="Click to view dossier">
                ${coverHTML}
            </div>
            <div class="book-info">
                <div class="book-title-row">
                    <h3 class="book-title" onclick="openBookDossier(${book.id})" title="Click to view dossier">${book.title}${favoriteIcon}</h3>
                    <span class="book-category-pill">${categoryLabel}</span>
                </div>
                <p class="book-author">by ${book.author}</p>
                ${book.rating > 0 ? `
                <div class="book-rating">
                    ${generateStarRating(book.rating)}
                </div>
                ` : ''}
                ${subjectsHTML}
                ${book.review ? `
                <p class="book-review">${book.review}</p>
                ` : ''}
                <div class="book-meta">
                    <span class="book-status">${statusLabel}</span>
                    ${book.month ? `<span class="book-date">${book.month} ${book.year}</span>` : `<span class="book-date">${book.year}</span>`}
                    ${pageInfo}
                    ${pubInfo}
                </div>
                <div class="book-card-actions">
                    <button type="button" class="btn-dossier" onclick="openBookDossier(${book.id})" aria-label="Open Dossier for ${book.title}">
                        <span>View Dossier</span> →
                    </button>
                    ${book.isbn ? `<a href="https://openlibrary.org/isbn/${book.isbn}" target="_blank" rel="noopener noreferrer" class="book-link" title="Open Library Catalog">Open Library ↗</a>` : ''}
                </div>
            </div>
        </article>
    `;
}

/**
 * Render All Books
 * Generates and displays all books from BOOKS_DATA with Open Library batch enrichment
 */
async function renderBooks() {
    const booksGrid = document.querySelector('.books-grid');
    
    if (!booksGrid) {
        logger.error('Books grid container not found');
        return;
    }
    
    try {
        // Enrich books with Open Library batch caching engine
        const enrichedBooks = await enrichBooksBatch(BOOKS_DATA);
        currentBooksCache = enrichedBooks;
        
        // Clear skeleton loaders
        booksGrid.innerHTML = '';
        
        // Generate and insert book cards
        enrichedBooks.forEach(book => {
            booksGrid.innerHTML += generateBookCard(book);
        });
        
        // Update reading statistics with enriched page counts
        updateReadingStats(enrichedBooks);
        
        // Render aggregate category balance distribution
        renderReadingBalance(enrichedBooks);
        
        logger.log(`✅ Rendered ${enrichedBooks.length} books with enriched metadata`);
        
        // Initialize scroll animations after rendering
        initBookScrollAnimations();
    } catch (error) {
        logger.error('Error rendering books:', error);
        booksGrid.innerHTML = '<p class="error-message">Error loading books. Please refresh the page.</p>';
    }
}

/**
 * Initialize Books Filtering
 * Handles category and status filtering
 */
function initBooksFilter() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    if (!filterButtons.length) {
        logger.log('No filter buttons found');
        return;
    }
    
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Remove active class from all buttons in the same group
            const filterGroup = button.closest('.book-filters, .status-filters');
            if (filterGroup) {
                filterGroup.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
            }
            
            // Add active class to clicked button
            button.classList.add('active');
            
            // Apply filters
            applyFilters();
        });
    });
}

/**
 * Apply Current Filters
 * Filters books based on active category, status, and search term
 */
function applyFilters() {
    const categoryFilter = document.querySelector('.book-filters .filter-btn.active')?.getAttribute('data-filter') || 'all';
    const statusFilter = document.querySelector('.status-filters .filter-btn.active')?.getAttribute('data-filter') || 'all';
    const searchInput = document.getElementById('bookSearch');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const bookItems = document.querySelectorAll('.book-item');
    
    let visibleCount = 0;
    
    bookItems.forEach((item, index) => {
        const itemCategory = item.getAttribute('data-category');
        const itemStatus = item.getAttribute('data-status');
        const title = item.querySelector('.book-title')?.textContent.toLowerCase() || '';
        const author = item.querySelector('.book-author')?.textContent.toLowerCase() || '';
        
        const matchesCategory = categoryFilter === 'all' || itemCategory === categoryFilter;
        const matchesStatus = statusFilter === 'all' || itemStatus === statusFilter;
        const matchesSearch = !searchTerm || title.includes(searchTerm) || author.includes(searchTerm);
        
        if (matchesCategory && matchesStatus && matchesSearch) {
            item.classList.remove('hidden');
            item.classList.add('visible');
            // Stagger animation
            item.style.transitionDelay = `${index * 0.05}s`;
            visibleCount++;
        } else {
            item.classList.add('hidden');
            item.classList.remove('visible');
            item.style.transitionDelay = '0s';
        }
    });
    
    logger.log(`Filtered: ${visibleCount} books visible`);
}

/**
 * Update Reading Statistics
 * Calculates and displays reading stats from books data with animated counting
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
    if (avgRatingEl) avgRatingEl.textContent = `${avgRating} ★`;

    logger.log('📊 Reading analytics updated:', {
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
        philosophy: 'var(--text-dark)',
        tech: 'rgba(120, 120, 120, 0.85)',
        business: 'rgba(150, 150, 150, 0.65)',
        personal: 'rgba(180, 180, 180, 0.50)',
        fiction: 'rgba(210, 210, 210, 0.35)',
        other: 'rgba(100, 100, 100, 0.20)'
    };

    let barHTML = '';
    let legendHTML = '';
    const sortedCategories = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);

    sortedCategories.forEach(cat => {
        const count = counts[cat];
        const pct = Math.round((count / total) * 100);
        const label = CATEGORY_LABELS[cat] || cat;
        const color = categoryShades[cat] || 'rgba(128,128,128,0.5)';

        barHTML += `<div class="balance-segment" style="width: ${pct}%; background-color: ${color};" title="${label}: ${count} (${pct}%)"></div>`;
        legendHTML += `
            <div class="balance-legend-item">
                <span class="balance-legend-dot" style="background-color: ${color};"></span>
                <span class="balance-legend-name">${label}</span>
                <span class="balance-legend-pct">${pct}%</span>
            </div>
        `;
    });

    barEl.innerHTML = barHTML;
    legendEl.innerHTML = legendHTML;

    if (summaryEl && sortedCategories.length) {
        const topCategory = CATEGORY_LABELS[sortedCategories[0]] || sortedCategories[0];
        const topPct = Math.round((counts[sortedCategories[0]] / total) * 100);
        summaryEl.textContent = `${topCategory} dominant (${topPct}% of catalog)`;
    }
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

    const categoryLabel = CATEGORY_LABELS[book.category] || book.category;
    const statusLabel = STATUS_LABELS[book.status] || book.status;
    const coverUrl = book.cover || (book.isbn ? getOpenLibraryCover(book.isbn, 'L') : '');

    content.innerHTML = `
        <div class="dossier-layout">
            <div class="dossier-cover-col">
                ${coverUrl ? `<img src="${coverUrl}" alt="${book.title} cover" class="dossier-cover-img" loading="lazy">` : `<div class="cover-placeholder">📖</div>`}
            </div>
            <div class="dossier-info-col">
                <div class="dossier-header">
                    <span class="dossier-badge">${categoryLabel}</span>
                    <span class="dossier-badge status">${statusLabel}</span>
                </div>
                <h2 class="dossier-title" id="modalBookTitle">${book.title}</h2>
                <p class="dossier-author">by <strong>${book.author}</strong> ${book.publishYear ? `· First published in ${book.publishYear}` : ''}</p>
                
                ${book.rating > 0 ? `<div class="dossier-rating">${generateStarRating(book.rating)}</div>` : ''}

                ${book.subjects && book.subjects.length ? `
                <div class="dossier-tags">
                    ${book.subjects.map(s => `<span class="subject-pill">${s}</span>`).join('')}
                </div>` : ''}

                <div class="dossier-metrics">
                    <div class="dossier-metric">
                        <span class="dossier-metric-val">${book.pages ? `${book.pages} pp.` : '—'}</span>
                        <span class="dossier-metric-label">Volume</span>
                    </div>
                    <div class="dossier-metric">
                        <span class="dossier-metric-val">${book.year || '—'}</span>
                        <span class="dossier-metric-label">Encounter Year</span>
                    </div>
                    ${book.isbn ? `
                    <div class="dossier-metric">
                        <span class="dossier-metric-val">${book.isbn}</span>
                        <span class="dossier-metric-label">ISBN Catalog</span>
                    </div>` : ''}
                </div>

                ${book.synopsis ? `
                <div class="dossier-synopsis">
                    <h4>Open Library Record & Excerpt</h4>
                    <p>${book.synopsis}</p>
                </div>` : ''}

                ${book.review ? `
                <div class="dossier-review">
                    <h4>Perusal Notes</h4>
                    <p>${book.review}</p>
                </div>` : ''}

                <div class="dossier-footer">
                    ${book.isbn ? `<a href="https://openlibrary.org/isbn/${book.isbn}" target="_blank" rel="noopener noreferrer" class="btn-dossier-link">View Full Record on Open Library ↗</a>` : ''}
                </div>
            </div>
        </div>
    `;

    backdrop.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

/**
 * Close Book Dossier Modal
 */
function closeBookDossier() {
    const backdrop = document.getElementById('bookModalBackdrop');
    if (backdrop) {
        backdrop.style.display = 'none';
        document.body.style.overflow = '';
    }
}

/**
 * Initialize Book Dossier Modal Event Listeners
 */
function initBookDossierModal() {
    const backdrop = document.getElementById('bookModalBackdrop');
    const closeBtn = document.getElementById('bookModalClose');

    if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            closeBookDossier();
        });
    }

    if (backdrop) {
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                closeBookDossier();
            }
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeBookDossier();
        }
    });
}

/**
 * Initialize Books Page
 * Main initialization function
 */
document.addEventListener('DOMContentLoaded', () => {
    logger.log('📚 Initializing Books page...');
    
    // Render books from data with batch enrichment
    renderBooks();
    
    // Initialize dossier modal listeners
    initBookDossierModal();
    
    // Initialize filtering
    initBooksFilter();
    
    // Initialize search functionality
    initSearch();
    
    // Initialize view toggle
    initViewToggle();
    
    // Initialize books 2-card accordion hub
    initBooksHubAccordion();
    
    // Initialize trivia quiz
    initTrivia();
    
    logger.log('✅ Books page initialized!');
});

/**
 * Initialize Search Functionality
 * Real-time search for books by title or author
 */
function initSearch() {
    const searchInput = document.getElementById('bookSearch');
    
    if (!searchInput) return;
    
    // Debounced search for better performance
    const handleSearch = debounce((searchTerm) => {
        const bookItems = document.querySelectorAll('.book-item');
        let visibleCount = 0;
        
        bookItems.forEach(item => {
            const title = item.querySelector('.book-title').textContent.toLowerCase();
            const author = item.querySelector('.book-author').textContent.toLowerCase();
            
            const matches = title.includes(searchTerm) || author.includes(searchTerm);
            
            // Also check active filters
            const categoryFilter = document.querySelector('.book-filters .filter-btn.active')?.getAttribute('data-filter') || 'all';
            const statusFilter = document.querySelector('.status-filters .filter-btn.active')?.getAttribute('data-filter') || 'all';
            const itemCategory = item.getAttribute('data-category');
            const itemStatus = item.getAttribute('data-status');
            const matchesCategory = categoryFilter === 'all' || itemCategory === categoryFilter;
            const matchesStatus = statusFilter === 'all' || itemStatus === statusFilter;
            
            if (matches && matchesCategory && matchesStatus) {
                item.classList.remove('hidden');
                item.classList.add('visible');
                visibleCount++;
            } else {
                item.classList.add('hidden');
                item.classList.remove('visible');
            }
        });
        
        logger.log(`🔍 Search: "${searchTerm}" - ${visibleCount} results`);
    }, 150); // 150ms debounce
    
    searchInput.addEventListener('input', (e) => {
        handleSearch(e.target.value.toLowerCase().trim());
    });
}

/**
 * Initialize View Toggle
 * Switch between grid and list view
 */
function initViewToggle() {
    const viewButtons = document.querySelectorAll('.view-btn');
    const booksGrid = document.querySelector('.books-grid');
    
    if (!viewButtons.length || !booksGrid) return;
    
    viewButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Remove active from all buttons
            viewButtons.forEach(btn => btn.classList.remove('active'));
            // Add active to clicked button
            button.classList.add('active');
            
            const view = button.getAttribute('data-view');
            
            if (view === 'list') {
                booksGrid.classList.add('list-view');
            } else {
                booksGrid.classList.remove('list-view');
            }
            
            logger.log(`📱 View changed to: ${view}`);
        });
    });
}

/**
 * Initialize Book Scroll Animations
 * Animate book cards as they enter viewport using Intersection Observer
 */
function initBookScrollAnimations() {
    const bookItems = document.querySelectorAll('.book-item');
    
    if (!bookItems.length) return;
    
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    
    bookItems.forEach(item => {
        observer.observe(item);
    });
    
    logger.log('🎬 Scroll animations initialized for', bookItems.length, 'books');
}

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
 * Initialize Books Hub Accordion
 * Manages the stacked dual-card interactive hub (Book Quiz and Library Catalogue)
 */
function initBooksHubAccordion() {
    const cardQuiz = document.getElementById('cardQuiz');
    const cardLibrary = document.getElementById('cardLibrary');
    const headerQuiz = document.getElementById('headerQuiz');
    const headerLibrary = document.getElementById('headerLibrary');
    const contentQuiz = document.getElementById('contentQuiz');
    const contentLibrary = document.getElementById('contentLibrary');

    if (!cardQuiz || !cardLibrary || !headerQuiz || !headerLibrary || !contentQuiz || !contentLibrary) {
        logger.log('Books hub accordion elements not found');
        return;
    }

    function setCardState(card, header, content, shouldOpen) {
        const actionText = header.querySelector('.action-text');
        if (shouldOpen) {
            card.classList.add('is-open');
            header.setAttribute('aria-expanded', 'true');
            content.style.display = 'block';
            if (actionText) {
                actionText.textContent = card.id === 'cardQuiz' ? 'Close Quiz' : 'Close Vault';
            }
            if (card.id === 'cardLibrary') {
                // Ensure rendered book cards are revealed
                const bookItems = content.querySelectorAll('.book-item:not(.hidden)');
                bookItems.forEach((item, idx) => {
                    setTimeout(() => item.classList.add('visible'), idx * 25);
                });
            }
        } else {
            card.classList.remove('is-open');
            header.setAttribute('aria-expanded', 'false');
            content.style.display = 'none';
            if (actionText) {
                actionText.textContent = card.id === 'cardQuiz' ? 'Launch Quiz' : 'Explore Vault';
            }
        }
    }

    function toggleCard(targetCard, targetHeader, targetContent, otherCard, otherHeader, otherContent) {
        const isOpen = targetCard.classList.contains('is-open');
        if (isOpen) {
            setCardState(targetCard, targetHeader, targetContent, false);
        } else {
            setCardState(otherCard, otherHeader, otherContent, false);
            setCardState(targetCard, targetHeader, targetContent, true);
            setTimeout(() => {
                targetCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
        }
    }

    headerQuiz.addEventListener('click', () => {
        toggleCard(cardQuiz, headerQuiz, contentQuiz, cardLibrary, headerLibrary, contentLibrary);
    });

    headerQuiz.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleCard(cardQuiz, headerQuiz, contentQuiz, cardLibrary, headerLibrary, contentLibrary);
        }
    });

    headerLibrary.addEventListener('click', () => {
        toggleCard(cardLibrary, headerLibrary, contentLibrary, cardQuiz, headerQuiz, contentQuiz);
    });

    headerLibrary.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleCard(cardLibrary, headerLibrary, contentLibrary, cardQuiz, headerQuiz, contentQuiz);
        }
    });

    // Check URL hash for direct links (e.g. books.html#quiz or books.html#library)
    const hash = window.location.hash.toLowerCase();
    if (hash === '#quiz' || hash === '#trivia') {
        setCardState(cardQuiz, headerQuiz, contentQuiz, true);
        setCardState(cardLibrary, headerLibrary, contentLibrary, false);
    } else if (hash === '#library' || hash === '#books' || hash === '#catalog') {
        setCardState(cardLibrary, headerLibrary, contentLibrary, true);
        setCardState(cardQuiz, headerQuiz, contentQuiz, false);
    }

    logger.log('🗂️ Books 2-card accordion hub initialized');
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
    
    const loadingText = document.querySelector('.trivia-description');
    if (loadingText) {
        loadingText.textContent = 'Loading questions...';
    }
    
    try {
        // Fetch 10 book-related questions from Open Trivia DB
        // Category 10 = Books
        const response = await fetch('https://opentdb.com/api.php?amount=10&category=10&type=multiple');
        
        if (!response.ok) {
            throw new Error('Failed to fetch trivia questions');
        }
        
        const data = await response.json();
        
        if (data.response_code !== 0) {
            throw new Error('No questions available');
        }
        
        // Decode HTML entities in questions and answers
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
        
        // Show quiz screen
        showScreen('quiz');
        displayQuestion();
        
        logger.log('✅ Trivia questions loaded:', triviaQuestions.length);
        
    } catch (error) {
        logger.error('❌ Error loading trivia:', error);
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
    
    // Update progress
    document.getElementById('currentQuestion').textContent = currentQuestionIndex + 1;
    document.getElementById('totalQuestions').textContent = triviaQuestions.length;
    
    // Update score
    document.getElementById('triviaScore').textContent = triviaScore;
    
    // Update difficulty
    const difficultyBadge = document.querySelector('.trivia-difficulty');
    if (difficultyBadge) {
        difficultyBadge.textContent = question.difficulty;
        difficultyBadge.className = `trivia-difficulty difficulty-${question.difficulty}`;
    }
    
    // Update question text
    document.getElementById('triviaQuestion').textContent = question.question;
    
    // Clear and populate answers
    const answersContainer = document.getElementById('triviaAnswers');
    answersContainer.innerHTML = '';
    
    question.allAnswers.forEach(answer => {
        const button = document.createElement('button');
        button.className = 'answer-btn';
        button.textContent = answer;
        button.addEventListener('click', () => checkAnswer(answer, button));
        answersContainer.appendChild(button);
    });
    
    // Hide feedback
    document.getElementById('triviaFeedback').classList.add('hidden');
}

/**
 * Check Answer
 */
function checkAnswer(selectedAnswer, button) {
    const question = triviaQuestions[currentQuestionIndex];
    const isCorrect = selectedAnswer === question.correctAnswer;
    
    // Disable all answer buttons
    const answerButtons = document.querySelectorAll('.answer-btn');
    answerButtons.forEach(btn => {
        btn.disabled = true;
        
        // Highlight correct answer
        if (btn.textContent === question.correctAnswer) {
            btn.classList.add('correct');
        }
    });
    
    // Mark selected answer as incorrect if wrong
    if (!isCorrect) {
        button.classList.add('incorrect');
    } else {
        triviaScore++;
        document.getElementById('triviaScore').textContent = triviaScore;
    }
    
    // Show feedback
    const feedbackDiv = document.getElementById('triviaFeedback');
    const feedbackText = feedbackDiv.querySelector('.feedback-text');
    const nextBtn = feedbackDiv.querySelector('.trivia-btn-secondary');
    
    feedbackText.textContent = isCorrect ? '✓ Correct!' : `✗ Wrong! The answer was: ${question.correctAnswer}`;
    feedbackText.className = `feedback-text ${isCorrect ? 'correct' : 'incorrect'}`;
    feedbackDiv.classList.remove('hidden');
    
    // Handle next question or finish
    if (nextBtn) {
        nextBtn.replaceWith(nextBtn.cloneNode(true)); // Remove old listeners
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
    
    // Hide all screens
    if (startScreen) startScreen.classList.add('hidden');
    if (quizScreen) quizScreen.classList.add('hidden');
    if (resultsScreen) resultsScreen.classList.add('hidden');
    
    // Show the requested screen
    if (screen === 'start' && startScreen) {
        startScreen.classList.remove('hidden');
    } else if (screen === 'quiz' && quizScreen) {
        quizScreen.classList.remove('hidden');
    } else if (screen === 'results' && resultsScreen) {
        resultsScreen.classList.remove('hidden');
    }
    
    logger.log('🎬 Showing screen:', screen);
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


