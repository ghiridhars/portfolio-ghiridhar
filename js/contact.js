// ========================================
// CONTACT PAGE JAVASCRIPT
// Handles form validation and submission with EmailJS
// Requires: utils.js (for logger)
// ========================================

// EmailJS Configuration
// TODO: Replace these with your actual EmailJS credentials after setup
const EMAILJS_CONFIG = {
    publicKey: '2ZeOdZUj2HpDej7dU',      // Replace with your Public Key from EmailJS
    serviceID: 'service_pjs4ip8',       // Replace with your Service ID
    templateID: 'template_hogmok8'      // Replace with your Template ID
};

// Initialize EmailJS when running in a browser context
if (typeof document !== 'undefined') {
    if (typeof emailjs === 'undefined') {
        logger.warn('⚠️ EmailJS SDK failed to load');
    } else if (EMAILJS_CONFIG.publicKey !== 'YOUR_PUBLIC_KEY') {
        emailjs.init(EMAILJS_CONFIG.publicKey);
        logger.log('✅ EmailJS initialized');
    } else {
        logger.warn('⚠️ EmailJS not configured. Please update EMAILJS_CONFIG in contact.js');
    }
}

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

        // Auto-hide after 5 seconds
        formMessageTimer = setTimeout(() => {
            messageElement.className = 'form-message';
            messageElement.textContent = '';
            formMessageTimer = null;
        }, 5000);
    }
}

/**
 * Handle Form Submission with EmailJS
 * Processes the contact form and sends email via EmailJS
 */
function handleFormSubmit(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = {
        name: form.name.value,
        email: form.email.value,
        subject: form.subject.value,
        message: form.message.value
    };
    
    // Validate form
    const errors = validateForm(formData);
    
    if (errors.length > 0) {
        showFormMessage(errors.join('. '), 'error');
        logger.log('Form validation errors:', errors);
        return;
    }
    
    // Check if EmailJS SDK is available and configured
    if (typeof emailjs === 'undefined') {
        showFormMessage(`Email service unavailable right now. Please email ${CANONICAL_EMAIL} directly.`, 'error');
        logger.error('❌ EmailJS SDK not loaded');
        return;
    }
    if (EMAILJS_CONFIG.publicKey === 'YOUR_PUBLIC_KEY') {
        showFormMessage('Email service not configured. Please contact via email directly.', 'error');
        logger.error('❌ EmailJS not configured! Update EMAILJS_CONFIG in contact.js');
        return;
    }
    
    // Show loading state
    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton.textContent;
    submitButton.textContent = 'Sending...';
    submitButton.disabled = true;
    
    // Prepare template parameters for EmailJS
    const templateParams = {
        from_name: formData.name,
        from_email: formData.email,
        subject: formData.subject,
        message: formData.message,
        to_name: 'Ghiridhar' // Your name - customize as needed
    };
    
    // Send email via EmailJS
    emailjs.send(
        EMAILJS_CONFIG.serviceID,
        EMAILJS_CONFIG.templateID,
        templateParams
    )
    .then((response) => {
        logger.log('✅ Email sent successfully!', response.status, response.text);
        
        // Show success message
        showFormMessage('Thank you for your message! I will get back to you soon. 📧', 'success');
        
        // Reset form and validation indicators
        form.reset();
        form.querySelectorAll('input, textarea').forEach(el => {
            el.classList.remove('input-valid', 'input-invalid');
            el.removeAttribute('aria-invalid');
        });
        
        // Reset button
        submitButton.textContent = originalButtonText;
        submitButton.disabled = false;
    })
    .catch((error) => {
        logger.error('❌ Failed to send email:', error);
        
        // Show error message with helpful info
        let errorMessage = 'Sorry, there was an error sending your message. Please try again or email me directly.';
        
        if (error.text) {
            logger.error('Error details:', error.text);
        }
        
        showFormMessage(errorMessage, 'error');
        
        // Reset button
        submitButton.textContent = originalButtonText;
        submitButton.disabled = false;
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
 * Initialize contact page functionality
 */
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const contactForm = document.getElementById('contactForm');
        initCopyEmail();

        if (contactForm) {
            contactForm.addEventListener('submit', handleFormSubmit);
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
        validateForm
    };
}
