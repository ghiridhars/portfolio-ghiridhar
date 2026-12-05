// ========================================
// BOOKS DATA
// Centralized book library data
// Requires: utils.js (for logger)
// ========================================

/**
 * Book Library Data Structure
 * 
 * Fields:
 * - id: Unique identifier
 * - title: Book title
 * - author: Author name
 * - isbn: ISBN-10 or ISBN-13 (optional but recommended for Open Library API)
 * - openLibraryId: Open Library ID like "OL123456M" (optional)
 * - category: tech | fiction | business | personal | philosophy | other
 * - status: finished | currently-reading | want-to-read
 * - rating: 0-5 (0 for unrated/unfinished)
 * - year: Year you read/started it
 * - month: Month name (optional)
 * - review: Your thoughts/review
 * - favorite: true/false - Mark special books
 * - cover: Path to cover image (optional - auto-fetched from Open Library if isbn provided)
 * - pagesRead: Pages read so far (optional - used for currently-reading progress bar)
 * - startedMonth: Month/year started (optional - e.g., "November 2024")
 * - kosyncHash: 32-char KOReader/CrossPoint document MD5 hash (optional)
 */

const BOOKS_DATA = [
    {
        id: 1,
        title: "The Myth of Sisyphus",
        author: "Albert Camus",
        isbn: "9780525564454",
        category: "philosophy",
        status: "finished",
        rating: 5,
        year: 2024,
        month: "October",
        pages: 160,
        publishYear: 1942,
        subjects: ["Absurdism", "Philosophy", "Existentialism"],
        synopsis: "THERE is but one truly serious philosophical problem, and that is suicide. A foundational essay introducing the absurd and the triumph of conscious revolt.",
        review: "A profound exploration of absurdism and the human condition. Camus questions whether life is worth living in an absurd world. His answer - we must imagine Sisyphus happy.",
        favorite: true,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 2,
        title: "Clean Code",
        author: "Robert C. Martin",
        isbn: "9780132350884",
        category: "tech",
        status: "currently-reading",
        rating: 0,
        year: 2024,
        month: "November",
        startedMonth: "November 2024",
        pages: 464,
        pagesRead: 180,
        publishYear: 2008,
        subjects: ["Software Engineering", "Refactoring", "Clean Architecture"],
        synopsis: "Even bad code can function. But if code isn't clean, it can bring a development organization to its knees. Principles, patterns, and practices of writing clean code.",
        review: "Essential guide to crafting maintainable, expressive, and resilient software systems.",
        favorite: false,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 3,
        title: "Thinking, Fast and Slow",
        author: "Daniel Kahneman",
        isbn: "9780374533557",
        category: "business",
        status: "finished",
        rating: 5,
        year: 2024,
        month: "September",
        pages: 512,
        publishYear: 2011,
        subjects: ["Cognitive Biases", "Behavioral Economics", "Decision Theory"],
        synopsis: "An intellectual tour de force explaining the two systems that drive the way we think: System 1 (fast, intuitive) and System 2 (slow, deliberate).",
        review: "Fascinating insight into how we make decisions. The two systems of thinking - fast and intuitive vs slow and deliberate - explain so much about human behavior.",
        favorite: true,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 4,
        title: "1984",
        author: "George Orwell",
        isbn: "9780451524935",
        category: "fiction",
        status: "finished",
        rating: 5,
        year: 2023,
        month: "December",
        pages: 328,
        publishYear: 1949,
        subjects: ["Dystopian", "Totalitarianism", "Surveillance"],
        synopsis: "Winston Smith toils for the Ministry of Truth, rewriting history to satisfy the demands of the Ministry of Love in a world ruled by Big Brother.",
        review: "A chilling dystopian masterpiece that feels increasingly relevant. Big Brother is watching, and doublethink is real.",
        favorite: true,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 5,
        title: "Atomic Habits",
        author: "James Clear",
        isbn: "9780735211292",
        category: "personal",
        status: "finished",
        rating: 4,
        year: 2024,
        month: "August",
        pages: 320,
        publishYear: 2018,
        subjects: ["Habit Formation", "Systems Thinking", "Personal Growth"],
        synopsis: "No matter your goals, Atomic Habits offers a proven framework for improving every day. The compound effect of tiny changes.",
        review: "Practical strategies for building good habits and breaking bad ones. The 1% improvement philosophy is powerful and actionable.",
        favorite: false,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 6,
        title: "The Stranger",
        author: "Albert Camus",
        isbn: "9780679720201",
        category: "fiction",
        status: "finished",
        rating: 5,
        year: 2024,
        month: "October",
        pages: 123,
        publishYear: 1942,
        subjects: ["Absurdism", "Existentialism", "French Literature"],
        synopsis: "Through the story of an ordinary man unwittingly drawn into a senseless murder on an Algerian beach, Camus explores what he termed 'the nakedness of man facing the absurd.'",
        review: "Meursault's emotional detachment and the absurdity of his trial create a haunting narrative about society's expectations and existential freedom.",
        favorite: true,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 7,
        title: "Designing Data-Intensive Applications",
        author: "Martin Kleppmann",
        isbn: "9781449373320",
        category: "tech",
        status: "want-to-read",
        rating: 0,
        year: 2024,
        month: "",
        pages: 616,
        publishYear: 2017,
        subjects: ["Distributed Systems", "Data Modeling", "Scalability"],
        synopsis: "The definitive guide to the architecture of data systems: storage engines, transactions, replication, partitioning, and stream processing.",
        review: "Deep architectural dive into the foundational trade-offs of modern distributed systems.",
        favorite: false,
        cover: "",
        kosyncHash: ""
    },
    {
        id: 8,
        title: "Deep Work",
        author: "Cal Newport",
        isbn: "9781455586691",
        category: "personal",
        status: "finished",
        rating: 4,
        year: 2024,
        month: "July",
        pages: 304,
        publishYear: 2016,
        subjects: ["Deep Focus", "Deliberate Practice", "Cognitive Capacity"],
        synopsis: "Deep work is the ability to focus without distraction on a cognitively demanding task. A skill that allows you to quickly master complicated information.",
        review: "Compelling argument for focused work in a distracted world. The strategies for cultivating deep work habits are immediately applicable.",
        favorite: false,
        cover: "",
        kosyncHash: ""
    }
];

/**
 * Category Display Names
 * Maps internal category names to display labels
 */
const CATEGORY_LABELS = {
    tech: "Technology",
    fiction: "Fiction",
    business: "Business",
    personal: "Personal Development",
    philosophy: "Philosophy",
    other: "Other"
};

/**
 * Status Display Names
 * Maps internal status names to display labels
 */
const STATUS_LABELS = {
    "finished": "Finished",
    "currently-reading": "Currently Reading",
    "want-to-read": "Want to Read"
};

// ========================================
// OPEN LIBRARY API & CACHING ENGINE
// Batched, cached, and resilient book metadata enrichment
// ========================================

const BOOKS_CONFIG = {
    cacheKey: 'books_enrichment_cache_v2',
    cacheTTL: 7 * 24 * 60 * 60 * 1000 // 7 days in milliseconds
};

/**
 * Get book cover URL from Open Library using ISBN
 * @param {string} isbn - Book ISBN (10 or 13 digits)
 * @param {string} size - Size of cover image: S, M, L
 * @returns {string} Cover image URL
 */
function getOpenLibraryCover(isbn, size = 'M') {
    if (!isbn) return null;
    return `https://covers.openlibrary.org/b/isbn/${isbn}-${size}.jpg?default=false`;
}

/**
 * Retrieve cached book enrichment map from localStorage
 * @returns {Object} Map of ISBN -> metadata
 */
function getCachedEnrichment() {
    try {
        const item = JSON.parse(localStorage.getItem(BOOKS_CONFIG.cacheKey));
        if (item && item.ts && (Date.now() - item.ts < BOOKS_CONFIG.cacheTTL)) {
            return item.data || {};
        }
    } catch (_) {}
    return {};
}

/**
 * Persist book enrichment map to localStorage
 * @param {Object} data - Map of ISBN -> metadata
 */
function saveCachedEnrichment(data) {
    try {
        localStorage.setItem(BOOKS_CONFIG.cacheKey, JSON.stringify({
            ts: Date.now(),
            data
        }));
    } catch (_) {}
}

/**
 * Enrich books collection in batch with persistent caching and baseline resilience
 * @param {Array<Object>} books - Array of book objects
 * @returns {Promise<Array<Object>>} Enriched books
 */
async function enrichBooksBatch(books) {
    const cached = getCachedEnrichment();
    const missingISBNs = [];

    // First apply local cache / baseline data
    const enriched = books.map(book => {
        const item = { ...book };
        const meta = (book.isbn && cached[book.isbn]) ? cached[book.isbn] : null;

        if (meta) {
            item.pages = meta.numberOfPages || item.pages;
            item.publishDate = meta.publishDate || item.publishDate;
            item.publishers = meta.publishers || item.publishers;
            item.subjects = (meta.subjects && meta.subjects.length) ? meta.subjects : item.subjects;
            item.synopsis = meta.synopsis || item.synopsis;
            item.openLibraryUrl = meta.url || item.openLibraryUrl;
        } else if (book.isbn) {
            missingISBNs.push(book.isbn);
        }

        if (!item.cover && book.isbn) {
            item.cover = getOpenLibraryCover(book.isbn, 'L');
        }

        return item;
    });

    // If there are un-cached ISBNs, fetch in a single batched HTTP request
    if (missingISBNs.length > 0) {
        try {
            const bibkeys = missingISBNs.map(i => `ISBN:${i}`).join(',');
            const res = await fetch(`https://openlibrary.org/api/books?bibkeys=${bibkeys}&format=json&jscmd=data`, {
                headers: { 'User-Agent': 'Portfolio-Ghiridhar/2.0 (ghiridhars@gmail.com)' }
            });
            if (res.ok) {
                const apiData = await res.json();
                const newCache = { ...cached };

                enriched.forEach(book => {
                    const bData = apiData[`ISBN:${book.isbn}`];
                    if (bData) {
                        const meta = {
                            numberOfPages: bData.number_of_pages || null,
                            publishDate: bData.publish_date || null,
                            publishers: bData.publishers?.map(p => p.name) || null,
                            subjects: bData.subjects?.slice(0, 3).map(s => s.name) || null,
                            synopsis: bData.excerpts?.[0]?.text || null,
                            url: bData.url || null
                        };
                        newCache[book.isbn] = meta;
                        if (meta.numberOfPages) book.pages = meta.numberOfPages;
                        if (meta.publishDate) book.publishDate = meta.publishDate;
                        if (meta.subjects?.length) book.subjects = meta.subjects;
                        if (meta.synopsis) book.synopsis = meta.synopsis;
                        if (meta.url) book.openLibraryUrl = meta.url;
                    }
                });

                saveCachedEnrichment(newCache);
                logger.log(`✅ Open Library enriched ${missingISBNs.length} books in batch`);
            }
        } catch (err) {
            logger.warn('Open Library batch fetch bypassed (using local baseline):', err);
        }
    }

    return enriched;
}

// ========================================
// LIVE READING PROGRESS OVERLAY (Xteink / CrossPoint)
// ========================================

const READING_SYNC_CONFIG = {
    endpoint: 'data/reading-progress.json',
    autoFinishThreshold: 0.98
};

/**
 * Fetch optional live reading progress overlay JSON
 * Safe on offline/file:// environments (returns null on failure)
 * @returns {Promise<Object|null>} Parsed sync payload or null
 */
async function fetchLiveReadingProgress() {
    try {
        const res = await fetch(READING_SYNC_CONFIG.endpoint, { cache: 'no-store' });
        if (!res.ok) return null;
        const data = await res.json();
        if (data && typeof data.books === 'object' && data.books !== null) {
            return data;
        }
    } catch (err) {
        logger.log('ℹ️ Using local reading archive baseline (no remote sync overlay):', err.message || err);
    }
    return null;
}

/**
 * Merge live progress overlay data into enriched books list
 * @param {Array<Object>} books - Enriched books array
 * @param {Object|null} syncData - Live progress payload
 * @returns {Array<Object>} Books with progressPct, pagesRead, lastSyncedAt
 */
function mergeReadingProgress(books, syncData) {
    const syncBooks = (syncData && syncData.books) ? syncData.books : {};

    return books.map(book => {
        const item = { ...book };
        const hashKey = item.kosyncHash ? String(item.kosyncHash).trim() : '';
        const record = (hashKey && syncBooks[hashKey]) || syncBooks[String(item.id)] || null;

        if (record && typeof record.percentage === 'number') {
            const pctFloat = Math.min(1, Math.max(0, record.percentage));
            item.progressPct = Math.round(pctFloat * 100);
            item.pagesRead = (typeof record.pagesRead === 'number')
                ? record.pagesRead
                : (item.pages ? Math.round(item.pages * pctFloat) : item.pagesRead);
            item.lastSyncedAt = record.updatedAt || syncData.syncedAt || null;
            item.syncDevice = record.device || null;

            if (pctFloat >= READING_SYNC_CONFIG.autoFinishThreshold && item.status === 'currently-reading') {
                item.progressPct = 100;
            }
        } else if (item.status === 'currently-reading' && typeof item.pagesRead === 'number' && item.pages > 0) {
            item.progressPct = Math.min(100, Math.max(0, Math.round((item.pagesRead / item.pages) * 100)));
        } else if (typeof item.progressPct !== 'number') {
            item.progressPct = null;
        }

        return item;
    });
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        BOOKS_DATA,
        CATEGORY_LABELS,
        STATUS_LABELS,
        READING_SYNC_CONFIG,
        getOpenLibraryCover,
        mergeReadingProgress
    };
}
