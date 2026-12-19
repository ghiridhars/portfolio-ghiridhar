// ========================================
// HOME PAGE DUAL-MODE CONTROLLER
// Handles [ PRO | PERSONAL ] mode toggle, URL sync,
// data/profile.json hydration, live Librī nightstand telemetry,
// and Recently Committed GitHub repos.
// Requires: utils.js (escapeHTML, sanitizeHttpUrl, logger)
// Optional: books-data.js (BOOKS_DATA, mergeReadingProgress)
// ========================================

const HOME_MODES = ['professional', 'personal'];
const MONTH_NAMES_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const RECENT_REPOS_CACHE_KEY = 'home_recent_repos_v1';
const RECENT_REPOS_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Resolve initial home mode from a URL query string.
 * Defaults to 'professional'; returns 'personal' only when ?mode=personal.
 * @param {string} search
 * @returns {'professional'|'personal'}
 */
function resolveInitialMode(search) {
    try {
        const params = new URLSearchParams(search || '');
        const raw = (params.get('mode') || '').trim().toLowerCase();
        if (raw === 'personal') return 'personal';
    } catch (_) {
        // Fallback to default
    }
    return 'professional';
}

/**
 * Format a YYYY-MM string (e.g., "2026-12") into "DEC 2026".
 * @param {string} ym
 * @returns {string}
 */
function formatUpdatedMonth(ym) {
    if (typeof ym !== 'string') return '';
    const match = ym.trim().match(/^(\d{4})-(\d{2})$/);
    if (!match) return ym.trim().toUpperCase();
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    if (monthIdx < 0 || monthIdx > 11) return ym.trim().toUpperCase();
    return `${MONTH_NAMES_SHORT[monthIdx]} ${year}`;
}

/**
 * Format an ISO timestamp into a concise relative stamp (e.g., "2D AGO", "3W AGO", "DEC 2026").
 * @param {string} isoString
 * @param {number} [nowMs]
 * @returns {string}
 */
function formatRelativePushDate(isoString, nowMs = Date.now()) {
    const parsed = Date.parse(isoString || '');
    if (!Number.isFinite(parsed)) return '';
    const diffMs = Math.max(0, nowMs - parsed);
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return 'JUST NOW';
    if (diffHours < 24) return `${diffHours}H AGO`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays}D AGO`;
    const dt = new Date(parsed);
    return `${MONTH_NAMES_SHORT[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

/**
 * Build updated relative URL preserving unrelated query params and hash.
 * Keeps default professional URLs clean (no ?mode=professional clutter).
 * @param {string} pathname
 * @param {string} search
 * @param {string} hash
 * @param {'professional'|'personal'} mode
 * @returns {string}
 */
function buildModeUrl(pathname, search, hash, mode) {
    const params = new URLSearchParams(search || '');
    if (mode === 'personal') {
        params.set('mode', 'personal');
    } else {
        params.delete('mode');
    }
    const qs = params.toString();
    return `${pathname || '/'}${qs ? `?${qs}` : ''}${hash || ''}`;
}

function safeHtml(val) {
    if (typeof escapeHTML === 'function') return escapeHTML(val);
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function safeHref(url) {
    if (!url || typeof url !== 'string') return '#';
    const trimmed = url.trim();
    if (/^[a-z0-9._/-]+(\.html)?([?#].*)?$/i.test(trimmed)) return trimmed;
    if (typeof sanitizeHttpUrl === 'function') return sanitizeHttpUrl(trimmed);
    return /^https?:\/\//i.test(trimmed) ? trimmed : '#';
}

function setHomeMode(mode, { updateUrl = true } = {}) {
    const normalized = mode === 'personal' ? 'personal' : 'professional';
    document.documentElement.setAttribute('data-home-mode', normalized);

    const buttons = document.querySelectorAll('[data-mode-btn]');
    buttons.forEach(btn => {
        const isSelected = btn.getAttribute('data-mode-btn') === normalized;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.classList.toggle('active', isSelected);
    });

    // Ensure revealed panel elements are never stuck invisible from scroll animations
    const activePanel = document.querySelector(`[data-mode-panel="${normalized}"]`);
    if (activePanel) {
        activePanel.querySelectorAll('[style*="opacity"]').forEach(el => {
            if (el.id === 'stoic-quote-text' || el.id === 'stoic-quote-author') return;
            el.style.opacity = '1';
            el.style.transform = '';
            el.style.transition = '';
        });
    }

    if (updateUrl && window.history && typeof window.history.replaceState === 'function') {
        try {
            const nextUrl = buildModeUrl(
                window.location.pathname,
                window.location.search,
                window.location.hash,
                normalized
            );
            window.history.replaceState(null, '', nextUrl);
        } catch (_) {
            // file:// origins may restrict replaceState path mutations
        }
    }
}

function initHomeModeSwitch() {
    const initialMode = resolveInitialMode(window.location.search);
    setHomeMode(initialMode, { updateUrl: false });

    const buttons = document.querySelectorAll('[data-mode-btn]');
    buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetMode = btn.getAttribute('data-mode-btn');
            setHomeMode(targetMode, { updateUrl: true });
        });
    });

    window.addEventListener('popstate', () => {
        setHomeMode(resolveInitialMode(window.location.search), { updateUrl: false });
    });
}

function renderTechPills(items) {
    if (!Array.isArray(items)) return '';
    return items.map(item => {
        const icon = safeHtml(item.icon || 'code');
        const name = safeHtml(item.name || '');
        return `<span class="stack-pill"><span class="material-symbols-sharp" aria-hidden="true">${icon}</span><span>${name}</span></span>`;
    }).join('');
}

function hydrateProfessionalPanel(profile) {
    const statusEl = document.getElementById('proStatusText');
    if (statusEl && profile.currentRole && profile.currentCompany) {
        const loc = profile.location ? ` · ${profile.location.toUpperCase()}` : '';
        statusEl.textContent = `${profile.currentRole.toUpperCase()} @ ${profile.currentCompany.toUpperCase()}${loc}`;
    }

    const subtitleEl = document.getElementById('proSubtitle');
    if (subtitleEl && profile.status) {
        subtitleEl.textContent = profile.status;
    }

    const aboutEl = document.getElementById('proAboutText');
    if (aboutEl && profile.about) {
        aboutEl.textContent = profile.about;
    }

    const focusEl = document.getElementById('proCurrentFocus');
    if (focusEl && profile.currentFocus) {
        focusEl.textContent = profile.currentFocus;
    }

    const updatedEl = document.getElementById('stackUpdatedBadge');
    if (updatedEl && profile.updatedAt) {
        updatedEl.textContent = `[ UPDATED ${formatUpdatedMonth(profile.updatedAt)} ]`;
    }

    const activeGrid = document.getElementById('workingWithNowPills');
    if (activeGrid && Array.isArray(profile.workingWithNow) && profile.workingWithNow.length > 0) {
        activeGrid.innerHTML = renderTechPills(profile.workingWithNow);
    }

    const coreGrid = document.getElementById('coreStackPills');
    if (coreGrid && Array.isArray(profile.coreStack) && profile.coreStack.length > 0) {
        coreGrid.innerHTML = renderTechPills(profile.coreStack);
    }

    const ledgerEl = document.getElementById('careerLedger');
    if (ledgerEl && Array.isArray(profile.experience) && profile.experience.length > 0) {
        ledgerEl.innerHTML = profile.experience.map(chapter => {
            const milestonesHtml = (chapter.milestones || []).map(m => `
                <li class="career-milestone">
                    <span class="milestone-title">${safeHtml(m.title)}</span>
                    <span class="milestone-meta">${safeHtml(m.org)} · ${safeHtml(m.period)}</span>
                </li>
            `).join('');

            const tagsHtml = (chapter.tags || []).map(t =>
                `<span class="ledger-tag">${safeHtml(t)}</span>`
            ).join('');

            return `
                <article class="career-chapter">
                    <div class="career-chapter-header">
                        <div>
                            <h3 class="career-company">${safeHtml(chapter.company)}</h3>
                            ${chapter.lineage ? `<span class="career-lineage-badge">${safeHtml(chapter.lineage)}</span>` : ''}
                        </div>
                        <div class="career-period-block">
                            <span class="career-tenure">${safeHtml(chapter.tenure)}</span>
                            <span class="career-location">${safeHtml(chapter.location)}</span>
                        </div>
                    </div>
                    <p class="career-summary">${safeHtml(chapter.summary)}</p>
                    <ul class="career-milestones">${milestonesHtml}</ul>
                    <div class="career-tags">${tagsHtml}</div>
                </article>
            `;
        }).join('');
    }
}

function hydratePersonalPanel(profile) {
    const personal = profile.personal;
    if (!personal) return;

    const statusEl = document.getElementById('personalStatusText');
    if (statusEl && personal.status) {
        statusEl.textContent = personal.status.toUpperCase();
    }

    const aboutEl = document.getElementById('personalAboutText');
    if (aboutEl && personal.about) {
        aboutEl.textContent = personal.about;
    }

    const teaserStrip = document.getElementById('homeArtTeaserStrip');
    if (teaserStrip && Array.isArray(personal.featuredArt) && personal.featuredArt.length > 0) {
        teaserStrip.innerHTML = personal.featuredArt.slice(0, 3).map(art => `
            <picture class="artes-thumb-mini">
                <source srcset="${safeHtml(art.thumb)}" type="image/webp">
                <img src="${safeHtml(art.full)}" alt="${safeHtml(art.title)} preview" loading="lazy" decoding="async">
            </picture>
        `).join('');
    }

    const projectsGrid = document.getElementById('personalProjectsGrid');
    if (projectsGrid && Array.isArray(personal.projects) && personal.projects.length > 0) {
        projectsGrid.innerHTML = personal.projects.map(proj => {
            const tagsHtml = (proj.tags || []).map(tag =>
                `<span class="ledger-tag">${safeHtml(tag)}</span>`
            ).join('');
            const linkHtml = proj.href
                ? `<a href="${safeHref(proj.href)}" class="personal-project-link">${safeHtml(proj.linkLabel || 'Explore →')}</a>`
                : '';
            return `
                <article class="personal-project-card">
                    <div class="personal-project-top">
                        <span class="personal-project-kind">[ ${safeHtml(proj.kind || 'PROJECT')} ]</span>
                        ${linkHtml}
                    </div>
                    <h3 class="personal-project-title">${safeHtml(proj.title)}</h3>
                    <p class="personal-project-desc">${safeHtml(proj.description)}</p>
                    <div class="career-tags">${tagsHtml}</div>
                </article>
            `;
        }).join('');
    }
}

async function hydrateProfileData() {
    try {
        const res = await fetch('data/profile.json', { cache: 'no-store' });
        if (!res.ok) return;
        const profile = await res.json();
        hydrateProfessionalPanel(profile);
        hydratePersonalPanel(profile);
    } catch (_) {
        // Static HTML fallback remains visible on file:// or offline environments
    }
}

function renderRecentReposHtml(repos) {
    return repos.slice(0, 3).map(repo => {
        const repoUrl = safeHref(repo.html_url || 'https://github.com/ghiridhars');
        const name = safeHtml(repo.name || 'repository');
        const desc = safeHtml(repo.description || 'Active repository on GitHub.');
        const pushed = safeHtml(formatRelativePushDate(repo.pushed_at || repo.updated_at) || 'RECENT');
        const lang = repo.language ? `<span class="ledger-tag">${safeHtml(repo.language)}</span>` : '';
        const stars = Number(repo.stargazers_count || 0) > 0
            ? `<span class="ledger-tag">★ ${Number(repo.stargazers_count)}</span>`
            : '';

        return `
            <article class="recent-repo-card">
                <div class="recent-repo-top">
                    <a href="${repoUrl}" class="recent-repo-name" target="_blank" rel="noopener noreferrer">${name} ↗</a>
                    <span class="recent-repo-pushed">${pushed}</span>
                </div>
                <p class="recent-repo-desc">${desc}</p>
                <div class="recent-repo-meta">
                    <div class="career-tags">${lang}${stars}</div>
                </div>
            </article>
        `;
    }).join('');
}

async function hydrateRecentRepos() {
    const containers = document.querySelectorAll('[data-recent-repos-list]');
    if (!containers.length) return;

    let repos = null;
    try {
        const cachedRaw = localStorage.getItem(RECENT_REPOS_CACHE_KEY);
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (parsed && Array.isArray(parsed.data) && Date.now() - parsed.ts < RECENT_REPOS_TTL_MS) {
                repos = parsed.data;
            }
        }
    } catch (_) {
        // Ignore storage restrictions
    }

    if (!repos) {
        try {
            const res = await fetch('https://api.github.com/users/ghiridhars/repos?sort=pushed&per_page=6&type=owner');
            if (res.ok) {
                const raw = await res.json();
                if (Array.isArray(raw)) {
                    repos = raw.filter(r => !r.archived).slice(0, 3);
                    try {
                        localStorage.setItem(RECENT_REPOS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: repos }));
                    } catch (_) {}
                }
            }
        } catch (_) {
            // Retain static fallback card
        }
    }

    if (!repos || repos.length === 0) return;
    const html = renderRecentReposHtml(repos);
    containers.forEach(el => {
        el.innerHTML = html;
    });
}

async function hydrateNightstandWidget() {
    const titleEl = document.getElementById('nightstandTitle');
    const authorEl = document.getElementById('nightstandAuthor');
    const metaEl = document.getElementById('nightstandMeta');
    const barFill = document.getElementById('nightstandBarFill');
    const pctEl = document.getElementById('nightstandPct');
    if (!titleEl || typeof BOOKS_DATA === 'undefined') return;

    let books = BOOKS_DATA;
    try {
        const res = await fetch('data/reading-progress.json', { cache: 'no-store' });
        if (res.ok && typeof mergeReadingProgress === 'function') {
            const syncData = await res.json();
            books = mergeReadingProgress(BOOKS_DATA, syncData);
        }
    } catch (_) {
        // Use static BOOKS_DATA fallback
    }

    const activeBooks = books.filter(b => b.status === 'currently-reading');
    if (activeBooks.length === 0) return;

    // Prefer the most recently synced active book
    activeBooks.sort((a, b) => {
        const tA = a.lastSyncedAt ? Date.parse(a.lastSyncedAt) : 0;
        const tB = b.lastSyncedAt ? Date.parse(b.lastSyncedAt) : 0;
        return tB - tA;
    });

    const current = activeBooks[0];
    const pct = typeof current.progressPct === 'number'
        ? current.progressPct
        : (current.pages && current.pagesRead ? Math.round((current.pagesRead / current.pages) * 100) : 0);

    titleEl.textContent = current.title;
    if (authorEl) authorEl.textContent = `by ${current.author}`;
    if (barFill) barFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;

    if (metaEl) {
        const parts = [];
        if (current.pages && typeof current.pagesRead === 'number') {
            parts.push(`${current.pagesRead} / ${current.pages} pp`);
        }
        if (current.syncDevice) {
            parts.push(current.syncDevice);
        }
        metaEl.textContent = parts.length > 0 ? parts.join(' · ') : 'Synced with Librī Desk';
    }
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        initHomeModeSwitch();
        hydrateProfileData();
        hydrateNightstandWidget();
        hydrateRecentRepos();
    });
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        HOME_MODES,
        resolveInitialMode,
        formatUpdatedMonth,
        formatRelativePushDate,
        buildModeUrl
    };
}
