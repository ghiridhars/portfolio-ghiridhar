// ========================================
// PROFILE SYNC HYDRATOR
// Keeps coding.html tech stack synchronized with data/profile.json
// (with graceful static fallback on file:// or offline environments).
// Requires: utils.js (escapeHTML)
// ========================================

async function syncProfileAcrossPages() {
    const techContainer = document.getElementById('codingTechTags');
    const updatedBadge = document.getElementById('codingStackUpdated');

    if (!techContainer && !updatedBadge) return;

    try {
        const response = await fetch('data/profile.json', { cache: 'no-store' });
        if (!response.ok) return;
        const profile = await response.json();

        const esc = typeof escapeHTML === 'function'
            ? escapeHTML
            : (v) => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

        if (techContainer) {
            const combined = [
                ...(Array.isArray(profile.workingWithNow) ? profile.workingWithNow : []),
                ...(Array.isArray(profile.coreStack) ? profile.coreStack : [])
            ];
            if (combined.length > 0) {
                techContainer.innerHTML = combined.map(item =>
                    `<span class="tech-pill"><span class="material-symbols-sharp" aria-hidden="true">${esc(item.icon || 'code')}</span><span>${esc(item.name || '')}</span></span>`
                ).join('');
            }
        }

        if (updatedBadge && profile.updatedAt) {
            const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
            const match = String(profile.updatedAt).trim().match(/^(\d{4})-(\d{2})$/);
            const label = match && months[Number(match[2]) - 1]
                ? `${months[Number(match[2]) - 1]} ${match[1]}`
                : String(profile.updatedAt).toUpperCase();
            updatedBadge.textContent = `[ UPDATED ${label} ]`;
        }
    } catch (_) {
        // Retain static HTML fallback on file:// or offline environments
    }
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', syncProfileAcrossPages);
}
