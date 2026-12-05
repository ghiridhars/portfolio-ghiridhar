// ========================================
// UTILITY FUNCTIONS
// Shared helper functions used across the portfolio
// ========================================

/**
 * Debug mode flag - set to false in production
 * Controls whether console.log statements are output
 */
const DEBUG_MODE = (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'));

/**
 * Console wrapper for development logging
 * Only outputs when DEBUG_MODE is true
 */
const logger = {
    log: (...args) => DEBUG_MODE && console.log(...args),
    warn: (...args) => DEBUG_MODE && console.warn(...args),
    error: (...args) => console.error(...args), // Always log errors
    info: (...args) => DEBUG_MODE && console.info(...args)
};

/**
 * Throttle function
 * Limits how often a function can be called
 * @param {Function} func - Function to throttle
 * @param {number} limit - Time limit in milliseconds
 * @returns {Function} Throttled function
 */
function throttle(func, limit) {
    let inThrottle;
    let lastFunc;
    let lastRan;
    
    return function(...args) {
        const context = this;
        
        if (!inThrottle) {
            func.apply(context, args);
            lastRan = Date.now();
            inThrottle = true;
        } else {
            clearTimeout(lastFunc);
            lastFunc = setTimeout(function() {
                if ((Date.now() - lastRan) >= limit) {
                    func.apply(context, args);
                    lastRan = Date.now();
                }
            }, limit - (Date.now() - lastRan));
        }
    };
}

/**
 * Debounce function
 * Delays function execution until after wait period of inactivity
 * @param {Function} func - Function to debounce
 * @param {number} wait - Wait time in milliseconds
 * @param {boolean} immediate - Whether to execute immediately on first call
 * @returns {Function} Debounced function
 */
function debounce(func, wait, immediate = false) {
    let timeout;
    
    return function(...args) {
        const context = this;
        const later = function() {
            timeout = null;
            if (!immediate) func.apply(context, args);
        };
        
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        
        if (callNow) func.apply(context, args);
    };
}

/**
 * Animate counting up to a number
 * Shared utility for stats animations
 * @param {HTMLElement} element - The element to animate
 * @param {number} target - Target number to count to
 * @param {number} duration - Animation duration in milliseconds (default 1000)
 */
function animateCount(element, target, duration = 1000) {
    if (!element) return;
    
    const start = 0;
    const increment = target / (duration / 16); // ~60fps
    let current = start;
    
    element.classList.add('counting');
    
    const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
            element.textContent = target;
            clearInterval(timer);
            element.classList.remove('counting');
        } else {
            element.textContent = Math.floor(current);
        }
    }, 16);
}

/**
 * Format large numbers with K/M suffixes
 * @param {number} num - Number to format
 * @returns {string} Formatted number string
 */
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

/**
 * Check if user prefers reduced motion
 * @returns {boolean} True if reduced motion is preferred
 */
function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Get current theme
 * @returns {string} 'dark' or 'light'
 */
function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
}

/**
 * Simple element selector with caching
 * Caches frequently accessed DOM elements
 */
const domCache = {
    _cache: new Map(),
    
    get(selector) {
        if (!this._cache.has(selector)) {
            this._cache.set(selector, document.querySelector(selector));
        }
        return this._cache.get(selector);
    },
    
    getAll(selector) {
        const key = `all:${selector}`;
        if (!this._cache.has(key)) {
            this._cache.set(key, document.querySelectorAll(selector));
        }
        return this._cache.get(key);
    },
    
    clear() {
        this._cache.clear();
    },
    
    // Refresh a specific selector
    refresh(selector) {
        this._cache.delete(selector);
        this._cache.delete(`all:${selector}`);
    }
};

/**
 * Escape HTML special characters for safe template interpolation
 * @param {*} value - Input value to coerce and escape
 * @returns {string} Escaped string
 */
function escapeHTML(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Validate and normalize HTTP(S) URLs before writing to href/src attributes
 * @param {string} url - Candidate URL
 * @returns {string} Safe HTTP(S) URL or '#'
 */
function sanitizeHttpUrl(url) {
    if (!url || typeof url !== 'string') return '#';
    try {
        const base = typeof location !== 'undefined' ? location.href : 'https://example.com';
        const parsed = new URL(url, base);
        return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : '#';
    } catch (_) {
        return '#';
    }
}

/**
 * Accessible Modal Dialog Controller
 * Manages focus capture/restoration, Tab trapping, Escape key, and backdrop click dismissal
 * @param {Object} options
 * @returns {{ open: Function, close: Function, isOpen: Function } | null}
 */
function createModalController({
    backdrop,
    dialogSelector,
    initialFocusSelector,
    onKeyDown
} = {}) {
    if (!backdrop) return null;

    const dialog = dialogSelector ? backdrop.querySelector(dialogSelector) : backdrop.firstElementChild;
    if (dialog && !dialog.hasAttribute('tabindex')) {
        dialog.setAttribute('tabindex', '-1');
    }

    let lastFocusedEl = null;

    function isOpen() {
        return backdrop.style.display === 'flex';
    }

    function open() {
        if (!isOpen()) {
            lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }
        backdrop.style.display = 'flex';
        backdrop.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        const initialEl = initialFocusSelector ? backdrop.querySelector(initialFocusSelector) : null;
        (initialEl || dialog)?.focus();
    }

    function close() {
        const restoreTarget = lastFocusedEl;
        lastFocusedEl = null;
        if (restoreTarget && typeof restoreTarget.focus === 'function' && restoreTarget.isConnected) {
            restoreTarget.focus();
        }
        backdrop.style.display = 'none';
        backdrop.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) close();
    });

    document.addEventListener('keydown', (e) => {
        if (!isOpen()) return;
        if (e.key === 'Escape') {
            close();
            return;
        }
        if (e.key === 'Tab') {
            const focusables = Array.from(
                backdrop.querySelectorAll(
                    'button:not([disabled]):not([hidden]), [href]:not([hidden]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                )
            ).filter(el => el.getClientRects().length > 0);
            if (!focusables.length) {
                e.preventDefault();
                dialog?.focus();
                return;
            }
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first || !backdrop.contains(document.activeElement)) {
                    e.preventDefault();
                    last.focus();
                }
            } else if (document.activeElement === last || !backdrop.contains(document.activeElement)) {
                e.preventDefault();
                first.focus();
            }
            return;
        }
        if (typeof onKeyDown === 'function') {
            onKeyDown(e);
        }
    });

    return { open, close, isOpen };
}

// Export for potential module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        logger,
        throttle,
        debounce,
        animateCount,
        formatNumber,
        prefersReducedMotion,
        getCurrentTheme,
        escapeHTML,
        sanitizeHttpUrl,
        createModalController,
        domCache,
        DEBUG_MODE
    };
}
