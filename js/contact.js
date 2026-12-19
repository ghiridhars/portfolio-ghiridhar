// ========================================
// CONTACT PAGE JAVASCRIPT
// Native mailto: draft composer, validation, and clipboard fallback
// Requires: utils.js (for logger)
// ========================================

const CANONICAL_EMAIL = 'officialghiridhar@gmail.com';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CONTACT_FIELD_RULES = {
    name: {
        validate: (value) => value.trim().length >= 2,
        error: 'Name must be at least 2 characters long'
    },
    email: {
        validate: (value) => EMAIL_REGEX.test(value.trim()),
        error: 'Please enter a valid email address'
    },
    subject: {
        validate: (value) => value.trim().length >= 3,
        error: 'Subject must be at least 3 characters long'
    },
    message: {
        validate: (value) => value.trim().length >= 10,
        error: 'Message must be at least 10 characters long'
    }
};

let formMessageTimer = null;

/**
 * Form Validation
 * Validates form inputs before submission using shared CONTACT_FIELD_RULES
 */
function validateForm(formData) {
    return Object.entries(CONTACT_FIELD_RULES).reduce((errors, [field, rule]) => {
        if (!rule.validate(formData[field] || '')) {
            errors.push(rule.error);
        }
        return errors;
    }, []);
}

/**
 * Display Form Message
 * Shows success or error messages to the user
 */
function showFormMessage(message, type = 'success') {
    const messageElement = document.getElementById('formMessage');

    if (messageElement) {
        if (formMessageTimer) clearTimeout(formMessageTimer);
        messageElement.textContent = message;
        messageElement.className = `form-message ${type}`;

        // Auto-hide after 7 seconds
        formMessageTimer = setTimeout(() => {
            messageElement.className = 'form-message';
            messageElement.textContent = '';
            formMessageTimer = null;
        }, 7000);
    }
}

/**
 * Extract trimmed form field values
 * @param {HTMLFormElement} form
 */
function getFormData(form) {
    return {
        name: form.name.value,
        email: form.email.value,
        subject: form.subject.value,
        message: form.message.value
    };
}

/**
 * Format a plain-text email draft for clipboard fallback
 * @param {{ name: string, email: string, subject: string, message: string }} formData
 * @returns {string}
 */
function formatPlainMessage({ name, email, subject, message }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim();
    const cleanSubject = String(subject || '').trim();
    const cleanMessage = String(message || '').trim();
    return [
        `To: ${CANONICAL_EMAIL}`,
        `Subject: ${cleanSubject}`,
        '',
        cleanMessage,
        '',
        '--',
        `${cleanName} (${cleanEmail})`
    ].join('\n');
}

/**
 * Build an RFC 6068 compliant mailto: URI from validated form data
 * @param {{ name: string, email: string, subject: string, message: string }} formData
 * @returns {string}
 */
function buildMailtoHref({ name, email, subject, message }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim();
    const cleanSubject = String(subject || '').trim();
    const cleanMessage = String(message || '').trim();
    const body = `${cleanMessage}\n\n--\n${cleanName} (${cleanEmail})`;
    return `mailto:${CANONICAL_EMAIL}?subject=${encodeURIComponent(cleanSubject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Handle Native Form Submission
 * Validates input and opens a pre-filled mailto: draft while preserving typed text
 */
function handleFormSubmit(e) {
    e.preventDefault();

    const form = e.target;
    const formData = getFormData(form);
    const errors = validateForm(formData);

    if (errors.length > 0) {
        showFormMessage(errors.join('. '), 'error');
        logger.log('Form validation errors:', errors);
        return;
    }

    const mailtoHref = buildMailtoHref(formData);
    const link = document.createElement('a');
    link.href = mailtoHref;
    link.click();

    showFormMessage(
        'Opening your mail app… If nothing opened, click Copy Draft to paste into webmail.',
        'success'
    );
    logger.log('✅ Opened native mailto: draft');
}

/**
 * Copy formatted email draft to clipboard for webmail-only users
 */
function initCopyDraft(form) {
    const copyDraftBtn = document.getElementById('copyDraftBtn');
    if (!copyDraftBtn || !form) return;

    let resetTimer = null;

    copyDraftBtn.addEventListener('click', async () => {
        const formData = getFormData(form);
        const errors = validateForm(formData);

        if (errors.length > 0) {
            showFormMessage(errors.join('. '), 'error');
            return;
        }

        if (resetTimer) clearTimeout(resetTimer);

        try {
            await navigator.clipboard.writeText(formatPlainMessage(formData));
            copyDraftBtn.textContent = 'COPIED DRAFT ✓';
            showFormMessage('Formatted draft copied — paste into any email client.', 'success');
            resetTimer = setTimeout(() => {
                copyDraftBtn.textContent = 'Copy Draft';
                resetTimer = null;
            }, 2000);
        } catch (err) {
            logger.warn('Clipboard draft copy failed:', err);
            showFormMessage(
                `Clipboard unavailable — use Compose Email or email ${CANONICAL_EMAIL} directly.`,
                'error'
            );
        }
    });
}

/**
 * Add real-time validation feedback
 * Provides immediate feedback when leaving an input
 */
function initRealtimeValidation() {
    const form = document.getElementById('contactForm');
    if (!form) return;

    const inputs = form.querySelectorAll('input, textarea');

    inputs.forEach(input => {
        const rule = CONTACT_FIELD_RULES[input.name];
        if (!rule) return;

        input.addEventListener('blur', () => {
            const value = input.value.trim();
            input.classList.remove('input-valid', 'input-invalid');
            input.removeAttribute('aria-invalid');

            if (!value) return;

            const isValid = rule.validate(value);
            input.classList.add(isValid ? 'input-valid' : 'input-invalid');
            if (!isValid) {
                input.setAttribute('aria-invalid', 'true');
            }
        });

        input.addEventListener('focus', () => {
            input.classList.remove('input-valid', 'input-invalid');
            input.removeAttribute('aria-invalid');
        });
    });
}

/**
 * Copy canonical email address to clipboard with screen-reader announcement
 */
function initCopyEmail() {
    const copyBtn = document.getElementById('copyEmailBtn');
    if (!copyBtn) return;

    const statusEl = document.getElementById('copyEmailStatus');
    let resetTimer = null;

    copyBtn.addEventListener('click', async () => {
        if (resetTimer) clearTimeout(resetTimer);
        try {
            await navigator.clipboard.writeText(CANONICAL_EMAIL);
            copyBtn.textContent = 'COPIED ✓';
            copyBtn.setAttribute('aria-label', 'Email address copied to clipboard');
            if (statusEl) statusEl.textContent = `Copied ${CANONICAL_EMAIL} to clipboard`;
            resetTimer = setTimeout(() => {
                copyBtn.textContent = 'COPY';
                copyBtn.setAttribute('aria-label', 'Copy email address');
                if (statusEl) statusEl.textContent = '';
                resetTimer = null;
            }, 2000);
        } catch (err) {
            logger.warn('Clipboard copy failed:', err);
            copyBtn.textContent = 'MAILTO ↑';
            copyBtn.setAttribute('aria-label', 'Copy failed; use the email link beside this button');
            if (statusEl) statusEl.textContent = 'Copy failed; please use the email link directly.';
        }
    });
}

/**
 * Initialize Brutalist Contact Modal (in-page drawer on index.html)
 */
function initContactModal() {
    const backdrop = document.getElementById('contactModalBackdrop');
    const closeBtn = document.getElementById('contactModalClose');
    const triggers = document.querySelectorAll('[data-open-contact]');
    if (!backdrop || typeof createModalController !== 'function') return;

    const modal = createModalController({
        backdrop,
        dialogSelector: '.contact-modal-dialog',
        initialFocusSelector: '#name'
    });

    triggers.forEach(trigger => {
        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            modal?.open();
        });
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', () => modal?.close());
    }

    if (window.location.hash === '#contact') {
        modal?.open();
    }
}

/**
 * Initialize contact modal and form functionality
 */
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const contactForm = document.getElementById('contactForm');
        initContactModal();
        initCopyEmail();

        if (contactForm) {
            contactForm.addEventListener('submit', handleFormSubmit);
            initCopyDraft(contactForm);
            initRealtimeValidation();
            logger.log('Contact form initialized! 📧');
        }
    });
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CANONICAL_EMAIL,
        EMAIL_REGEX,
        CONTACT_FIELD_RULES,
        validateForm,
        formatPlainMessage,
        buildMailtoHref
    };
}
