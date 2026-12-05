// ========================================
// PORTFOLIO PAGE JAVASCRIPT
// Handles art gallery interactions
// Requires: utils.js (for logger)
// ========================================

/**
 * Initialize Portfolio Gallery
 * Adds image loading and interaction features
 */
function initPortfolioGallery() {
    const portfolioImages = document.querySelectorAll('.portfolio-item img');
    
    if (!portfolioImages.length) {
        logger.log('No portfolio images found');
        return;
    }
    
    // Add smooth loading behavior to images
    portfolioImages.forEach(img => {
        // Only apply fade-in if image hasn't loaded yet
        if (!img.complete) {
            img.style.opacity = '0';
            img.style.transition = 'opacity 0.3s ease-in';
            
            img.addEventListener('load', () => {
                img.style.opacity = '1';
            });
            
            // Fallback: show image after 1 second if load event doesn't fire
            setTimeout(() => {
                img.style.opacity = '1';
            }, 1000);
        }
        
        // Image protection: Disable right-click context menu
        img.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            return false;
        });
        
        // Disable drag and drop
        img.addEventListener('dragstart', (e) => {
            e.preventDefault();
            return false;
        });
        
        // Add user-select: none to prevent text/image selection
        img.style.userSelect = 'none';
        img.style.webkitUserSelect = 'none';
        img.style.mozUserSelect = 'none';
        img.style.msUserSelect = 'none';
        
        // Disable pointer events on long press (mobile)
        img.style.webkitTouchCallout = 'none';
    });
    
    logger.log(`Portfolio gallery initialized with ${portfolioImages.length} images (protection enabled)`);
}

/**
 * Toggle Artes Gallery
 * Shows/hides the additional art items beyond the first 2
 */
function initArtesToggle() {
    const toggleBtn = document.getElementById('toggleArtesBtn');
    const hiddenItems = document.querySelectorAll('.portfolio-item-hidden');
    
    if (!toggleBtn || !hiddenItems.length) {
        logger.log('Artes toggle elements not found');
        return;
    }
    
    let isExpanded = false;
    
    toggleBtn.addEventListener('click', () => {
        isExpanded = !isExpanded;
        
        if (isExpanded) {
            // Show all hidden items cleanly without scroll-observer opacity lock
            hiddenItems.forEach(item => {
                item.style.display = 'block';
                item.style.opacity = '1';
                item.style.transform = '';
            });
            toggleBtn.querySelector('.toggle-text').textContent = 'Show Less';
            toggleBtn.querySelector('.material-symbols-sharp').textContent = 'expand_less';
            toggleBtn.setAttribute('aria-expanded', 'true');
        } else {
            // Hide items again
            hiddenItems.forEach(item => {
                item.style.display = 'none';
            });
            toggleBtn.querySelector('.toggle-text').textContent = 'Show Full Gallery';
            toggleBtn.querySelector('.material-symbols-sharp').textContent = 'expand_more';
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    });
    
    logger.log('Artes toggle initialized');
}

/**
 * Initialize Brutalist Artwork Lightbox Modal
 * Opens uncropped artwork with keyboard/button navigation
 */
function initArtLightbox() {
    const items = Array.from(document.querySelectorAll('#artesGrid .portfolio-item'));
    const backdrop = document.getElementById('artLightboxBackdrop');
    const imgEl = document.getElementById('artLightboxImg');
    const titleEl = document.getElementById('artLightboxTitle');
    const catEl = document.getElementById('artLightboxCategory');
    const metaEl = document.getElementById('artLightboxMeta');
    const prevBtn = document.getElementById('artLightboxPrev');
    const nextBtn = document.getElementById('artLightboxNext');
    const closeBtn = document.getElementById('artLightboxClose');

    if (!items.length || !backdrop || !imgEl) return;

    const artworks = items.map(item => {
        const img = item.querySelector('img');
        return {
            src: img ? img.getAttribute('src') : '',
            alt: img ? img.getAttribute('alt') : '',
            title: item.querySelector('h3')?.textContent?.trim() || 'Untitled',
            category: item.querySelector('.portfolio-category')?.textContent?.trim() || ''
        };
    });

    let currentIdx = 0;

    function renderAt(index) {
        currentIdx = (index + artworks.length) % artworks.length;
        const art = artworks[currentIdx];
        imgEl.src = art.src;
        imgEl.alt = art.alt || art.title;
        if (titleEl) titleEl.textContent = art.title;
        if (catEl) catEl.textContent = art.category;
        if (metaEl) {
            metaEl.textContent = `${String(currentIdx + 1).padStart(2, '0')} / ${String(artworks.length).padStart(2, '0')}`;
        }
    }

    const modal = createModalController({
        backdrop,
        dialogSelector: '.art-lightbox-dialog',
        initialFocusSelector: '#artLightboxClose',
        onKeyDown: (e) => {
            if (e.key === 'ArrowLeft') renderAt(currentIdx - 1);
            else if (e.key === 'ArrowRight') renderAt(currentIdx + 1);
        }
    });

    function openLightbox(index) {
        renderAt(index);
        modal?.open();
    }

    items.forEach((item, idx) => {
        item.setAttribute('tabindex', '0');
        item.setAttribute('role', 'button');
        item.setAttribute('aria-label', `Inspect ${artworks[idx].title}`);

        item.addEventListener('click', () => openLightbox(idx));
        item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openLightbox(idx);
            }
        });
    });

    imgEl.addEventListener('contextmenu', (e) => e.preventDefault());
    imgEl.addEventListener('dragstart', (e) => e.preventDefault());

    if (prevBtn) prevBtn.addEventListener('click', () => renderAt(currentIdx - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => renderAt(currentIdx + 1));
    if (closeBtn) closeBtn.addEventListener('click', () => modal?.close());
}

/**
 * Initialize portfolio page functionality
 */
document.addEventListener('DOMContentLoaded', () => {
    initPortfolioGallery();
    initArtesToggle();
    initArtLightbox();
    
    logger.log('Portfolio page initialized! 🎨');
});
