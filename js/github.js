// ========================================
// GITHUB API INTEGRATION
// Fetches and displays GitHub profile and repository data
// Requires: utils.js (for logger, animateCount)
// ========================================

const GITHUB_CONFIG = {
    username: 'ghiridhars',
    apiBase: 'https://api.github.com',
    maxRepos: 2, // Number of repositories to display as projects
    cacheTime: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
    // Note: Tech stack is built from ALL repositories, not just the displayed ones
};

/**
 * Fetch GitHub user profile data
 * @returns {Promise<Object>} User profile data
 */
async function fetchGitHubProfile() {
    try {
        const response = await fetch(`${GITHUB_CONFIG.apiBase}/users/${GITHUB_CONFIG.username}`);
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        const data = await response.json();
        logger.log('✅ GitHub profile data fetched:', data);
        return data;
    } catch (error) {
        logger.error('❌ Error fetching GitHub profile:', error);
        return null;
    }
}

/**
 * Fetch GitHub events for contribution calendar
 * @returns {Promise<Array>} Array of event objects
 */
async function fetchGitHubEvents() {
    try {
        const response = await fetch(`${GITHUB_CONFIG.apiBase}/users/${GITHUB_CONFIG.username}/events/public`);
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        const events = await response.json();
        logger.log('✅ GitHub events fetched:', events.length);
        return events;
    } catch (error) {
        logger.error('❌ Error fetching GitHub events:', error);
        return [];
    }
}

/**
 * Fetch GitHub repositories
 * @param {number} limit - Number of repos to fetch (optional)
 * @returns {Promise<Array>} Array of repository objects
 */
async function fetchGitHubRepos(limit = GITHUB_CONFIG.maxRepos) {
    try {
        // Fetch repos sorted by last updated
        const response = await fetch(
            `${GITHUB_CONFIG.apiBase}/users/${GITHUB_CONFIG.username}/repos?sort=updated&per_page=${limit}&type=owner`
        );
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        const repos = await response.json();
        logger.log(`✅ GitHub repositories fetched: ${repos.length}`);
        logger.log('📦 Repository data:', repos);
        return repos;
    } catch (error) {
        logger.error('❌ Error fetching GitHub repos:', error);
        return [];
    }
}

/**
 * Fetch ALL GitHub repositories for tech stack analysis
 * @returns {Promise<Array>} Array of all repository objects
 */
async function fetchAllGitHubRepos() {
    try {
        // Fetch up to 100 repos (GitHub API max per page)
        const response = await fetch(
            `${GITHUB_CONFIG.apiBase}/users/${GITHUB_CONFIG.username}/repos?sort=updated&per_page=100&type=owner`
        );
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        const repos = await response.json();
        logger.log(`✅ All repositories fetched for tech stack: ${repos.length}`);
        return repos;
    } catch (error) {
        logger.error('❌ Error fetching all GitHub repos:', error);
        return [];
    }
}

/**
 * Get cached data from localStorage
 * @param {string} key - Cache key
 * @returns {Object|null} Cached data or null if expired/missing
 */
function getCachedData(key) {
    try {
        const cached = localStorage.getItem(key);
        if (!cached) return null;
        
        const { data, timestamp } = JSON.parse(cached);
        const isExpired = Date.now() - timestamp > GITHUB_CONFIG.cacheTime;
        
        if (isExpired) {
            localStorage.removeItem(key);
            return null;
        }
        
        logger.log(`📦 Using cached data for: ${key}`);
        return data;
    } catch (error) {
        logger.error('❌ Error reading cache:', error);
        return null;
    }
}

/**
 * Save data to localStorage cache
 * @param {string} key - Cache key
 * @param {*} data - Data to cache
 */
function setCachedData(key, data) {
    try {
        const cacheObject = {
            data,
            timestamp: Date.now()
        };
        localStorage.setItem(key, JSON.stringify(cacheObject));
        logger.log(`💾 Data cached for: ${key}`);
    } catch (error) {
        logger.error('❌ Error saving to cache:', error);
    }
}

/**
 * Display GitHub profile statistics
 * @param {Object} profileData - GitHub profile data
 */
function displayGitHubStats(profileData) {
    if (!profileData) {
        logger.warn('⚠️ No profile data to display');
        return;
    }
    
    // Update repository count (using shared animateCount from utils.js)
    const reposElement = document.querySelector('.stat-card:nth-child(1) .stat-number');
    if (reposElement) {
        animateCount(reposElement, profileData.public_repos || 0);
    }
    
    // Update followers count (using as "Contributions This Year" placeholder)
    const followersElement = document.querySelector('.stat-card:nth-child(2) .stat-number');
    if (followersElement) {
        animateCount(followersElement, profileData.followers || 0);
        // Update label to reflect actual data
        const labelElement = document.querySelector('.stat-card:nth-child(2) .stat-label');
        if (labelElement) {
            labelElement.textContent = 'Followers';
        }
    }
    
    // Calculate total stars across all repos (will update after fetching repos)
    const starsElement = document.querySelector('.stat-card:nth-child(3) .stat-number');
    if (starsElement) {
        starsElement.textContent = '...';
        const labelElement = document.querySelector('.stat-card:nth-child(3) .stat-label');
        if (labelElement) {
            labelElement.textContent = 'Total Stars';
        }
    }
    
    logger.log('📊 GitHub stats updated');
}

// Note: animateNumber replaced with shared animateCount from utils.js

/**
 * Display GitHub repositories as project cards
 * @param {Array} repos - Array of repository objects
 */
function displayGitHubProjects(repos, allRepos = null) {
    if (!repos || repos.length === 0) {
        logger.warn('⚠️ No repositories to display');
        return;
    }
    
    const projectsList = document.querySelector('.projects-list');
    if (!projectsList) {
        logger.error('❌ Projects list container not found');
        return;
    }
    
    // Calculate total stars across ALL repositories (fallback to displayed repos)
    const starSource = (allRepos && allRepos.length) ? allRepos : repos;
    const totalStars = starSource.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0);
    const starsElement = document.querySelector('.stat-card:nth-child(3) .stat-number');
    if (starsElement) {
        animateCount(starsElement, totalStars);
    }
    
    // Clear existing placeholder projects
    projectsList.innerHTML = '';
    
    // Create project cards from repositories
    repos.forEach(repo => {
        const projectCard = createProjectCard(repo);
        projectsList.appendChild(projectCard);
    });
    
    logger.log(`✅ ${repos.length} projects displayed`);
}

/**
 * Create a project card element from repository data
 * @param {Object} repo - Repository object from GitHub API
 * @returns {HTMLElement} Project card element
 */
function createProjectCard(repo) {
    const article = document.createElement('article');
    article.className = 'project-card';
    
    // Get primary language or default
    const language = repo.language || 'Code';
    
    // Format description
    const description = repo.description || 'No description available';
    
    // Create topics/tags
    const topics = repo.topics || [];
    const techTags = topics.length > 0 ? topics : [language];
    
    article.innerHTML = `
        <div class="project-header">
            <h3 class="project-title">
                <span class="folder-icon"><span class="material-symbols-sharp">folder</span></span>
                ${repo.name.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
            </h3>
            <div class="project-links">
                <a href="${repo.html_url}" class="icon-link" aria-label="View code" target="_blank" rel="noopener noreferrer">
                    <span>Code</span>
                </a>
                ${repo.homepage ? `
                    <a href="${repo.homepage}" class="icon-link" aria-label="View live demo" target="_blank" rel="noopener noreferrer">
                        <span>Demo</span>
                    </a>
                ` : ''}
            </div>
        </div>
        <p class="project-description">
            ${description}
        </p>
        <div class="project-tech">
            ${techTags.slice(0, 5).map(tag => 
                `<span class="tech-tag">${tag}</span>`
            ).join('')}
        </div>
        <div class="project-stats">
            <span class="stat">
                <span class="material-symbols-sharp">star</span>
                ${repo.stargazers_count || 0}
            </span>
            <span class="stat">
                <span class="material-symbols-sharp">fork_right</span>
                ${repo.forks_count || 0}
            </span>
            ${repo.language ? `
                <span class="stat">
                    <span class="language-dot" style="background-color: ${getLanguageColor(repo.language)}"></span>
                    ${repo.language}
                </span>
            ` : ''}
        </div>
    `;
    
    return article;
}

/**
 * Get color for programming language
 * Brutalist design: all dots are black (or white in dark mode)
 * @param {string} language - Programming language name
 * @returns {string} CSS variable for theme-aware color
 */
function getLanguageColor(language) {
    // Brutalist design: use theme-aware color instead of language-specific colors
    return 'var(--text-dark)';
}

/**
 * Get icon for technology
 * @param {string} tech - Technology name
 * @returns {string} Material Symbol icon name
 */
function getTechIcon(tech) {
    const iconMap = {
        // Languages
        'Java': 'coffee',
        'JavaScript': 'code',
        'TypeScript': 'code',
        'Python': 'terminal',
        'C++': 'memory',
        'C': 'memory',
        'Go': 'speed',
        'Rust': 'shield',
        'Ruby': 'diamond',
        'PHP': 'code',
        'Swift': 'phone_iphone',
        'Kotlin': 'android',
        'Dart': 'flutter',
        'HTML': 'html',
        'CSS': 'css',
        'Shell': 'terminal',
        
        // Frameworks & Libraries
        'Spring': 'spa',
        'Spring Boot': 'spa',
        'React': 'settings_ethernet',
        'Vue': 'settings_ethernet',
        'Angular': 'settings_ethernet',
        'Django': 'terminal',
        'Flask': 'science',
        'Express': 'api',
        'Node.js': 'hexagon',
        'Next.js': 'settings_ethernet',
        
        // Databases
        'MySQL': 'storage',
        'PostgreSQL': 'database',
        'MongoDB': 'storage',
        'Redis': 'speed',
        'SQLite': 'database',
        
        // Tools & Platforms
        'Docker': 'deployed_code',
        'Kubernetes': 'hub',
        'AWS': 'cloud',
        'Azure': 'cloud',
        'GCP': 'cloud',
        'Git': 'account_tree',
        'GitHub': 'account_tree',
        'CI/CD': 'integration_instructions',
        'REST API': 'api',
        'GraphQL': 'api',
        'Microservices': 'hub',
        'Testing': 'science',
        'JUnit': 'science',
        'Jest': 'science',
        'Hibernate': 'transform',
        'JPA': 'transform',
    };
    
    return iconMap[tech] || 'code';
}

/**
 * Update tech stack section based on repository data
 * @param {Array} repos - Array of repository objects
 */
function updateTechStack(repos) {
    const techGrid = document.querySelector('.tech-grid');
    if (!techGrid) {
        logger.warn('⚠️ Tech grid not found');
        return;
    }
    
    // Collect all technologies from repos
    const techSet = new Set();
    
    repos.forEach(repo => {
        // Add primary language
        if (repo.language) {
            techSet.add(repo.language);
            logger.log(`📌 Language from ${repo.name}:`, repo.language);
        }
        
        // Add topics (GitHub tags)
        if (repo.topics && Array.isArray(repo.topics)) {
            logger.log(`📌 Topics from ${repo.name}:`, repo.topics);
            repo.topics.forEach(topic => {
                // Capitalize first letter and convert to readable format
                const formattedTopic = formatTechName(topic);
                techSet.add(formattedTopic);
            });
        }
    });
    
    // Convert to array and sort alphabetically
    const technologies = Array.from(techSet).sort();
    
    logger.log(`🔧 Total unique technologies found:`, technologies.length);
    logger.log(`🔧 Technologies:`, technologies);
    
    if (technologies.length === 0) {
        logger.warn('⚠️ No technologies found in repositories');
        return;
    }
    
    // Clear existing tech items
    techGrid.innerHTML = '';
    
    // Create tech items from detected technologies
    technologies.forEach(tech => {
        const techItem = createTechItem(tech);
        techGrid.appendChild(techItem);
    });
    
    logger.log(`✅ ${technologies.length} technologies displayed in tech grid`);
}

/**
 * Format technology name for display
 * @param {string} name - Raw technology name
 * @returns {string} Formatted name
 */
function formatTechName(name) {
    // Handle special cases
    const specialCases = {
        'javascript': 'JavaScript',
        'typescript': 'TypeScript',
        'nodejs': 'Node.js',
        'nextjs': 'Next.js',
        'postgresql': 'PostgreSQL',
        'mongodb': 'MongoDB',
        'graphql': 'GraphQL',
        'rest-api': 'REST API',
        'restful-api': 'REST API',
        'springboot': 'Spring Boot',
        'spring-boot': 'Spring Boot',
        'microservices': 'Microservices',
        'docker': 'Docker',
        'kubernetes': 'Kubernetes',
        'aws': 'AWS',
        'gcp': 'GCP',
        'azure': 'Azure',
        'ci-cd': 'CI/CD',
        'mysql': 'MySQL',
        'html5': 'HTML',
        'css3': 'CSS',
    };
    
    const lowerName = name.toLowerCase();
    
    if (specialCases[lowerName]) {
        return specialCases[lowerName];
    }
    
    // Capitalize first letter of each word
    return name
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

/**
 * Create a tech item element
 * @param {string} tech - Technology name
 * @returns {HTMLElement} Tech item element
 */
function createTechItem(tech) {
    const div = document.createElement('div');
    div.className = 'tech-item';
    
    const icon = getTechIcon(tech);
    
    div.innerHTML = `
        <span class="tech-icon">
            <span class="material-symbols-sharp">${icon}</span>
        </span>
        <h4>${tech}</h4>
    `;
    
    return div;
}

/**
 * Build contribution calendar from GitHub events
 * @param {Array} events - Array of GitHub event objects
 */
function buildContributionCalendar(events) {
    const calendarGrid = document.getElementById('contributionGrid');
    if (!calendarGrid) {
        logger.error('❌ Calendar grid not found');
        return;
    }
    
    // Calculate last 30 days
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 29); // 30 days including today
    
    // Initialize contribution map
    const contributionMap = new Map();
    
    // Count contributions per day from events
    events.forEach(event => {
        // Only count certain event types as contributions
        const contributionTypes = ['PushEvent', 'PullRequestEvent', 'IssuesEvent', 'CreateEvent'];
        if (!contributionTypes.includes(event.type)) return;
        
        const eventDate = new Date(event.created_at);
        const dateKey = eventDate.toISOString().split('T')[0]; // YYYY-MM-DD
        
        // Count multiple commits in a single push event
        let count = 1;
        if (event.type === 'PushEvent' && event.payload.commits) {
            count = event.payload.commits.length;
        }
        
        contributionMap.set(dateKey, (contributionMap.get(dateKey) || 0) + count);
    });
    
    logger.log('📊 Contribution map:', contributionMap);
    
    // Clear loading state
    calendarGrid.innerHTML = '';
    
    // Generate calendar for last 30 days
    let totalContributions = 0;
    for (let i = 29; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        
        const contributions = contributionMap.get(dateKey) || 0;
        totalContributions += contributions;
        const level = getContributionLevel(contributions);
        
        const dayElement = document.createElement('div');
        dayElement.className = `calendar-day level-${level}`;
        dayElement.setAttribute('data-date', dateKey);
        dayElement.setAttribute('data-count', contributions);
        
        // Create tooltip
        const tooltip = document.createElement('div');
        tooltip.className = 'calendar-tooltip';
        tooltip.textContent = formatTooltip(date, contributions);
        dayElement.appendChild(tooltip);
        
        calendarGrid.appendChild(dayElement);
    }

    const summaryEl = document.getElementById('calendarSummary');
    if (summaryEl) {
        summaryEl.textContent = totalContributions > 0
            ? `${totalContributions} public contribution${totalContributions === 1 ? '' : 's'} in last 30d`
            : '0 public push events in last 30d · private/work commits omitted by GitHub API';
    }

    // Add musical notes interaction to contribution grid
    initCalendarMusicNotes(calendarGrid);
    
    logger.log('✅ Contribution calendar built');
}

/**
 * Render GitHub Language Distribution Bar across all repositories
 * @param {Array} repos
 */
function renderLanguageBreakdown(repos) {
    const container = document.getElementById('langBalanceContainer');
    const barEl = document.getElementById('langBalanceBar');
    const legendEl = document.getElementById('langBalanceLegend');
    const summaryEl = document.getElementById('langBalanceSummary');
    if (!container || !barEl || !legendEl || !repos || !repos.length) return;

    const counts = {};
    let total = 0;
    repos.forEach(repo => {
        if (repo.language) {
            counts[repo.language] = (counts[repo.language] || 0) + 1;
            total++;
        }
    });

    if (!total) return;

    const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const topLanguages = sorted.slice(0, 5);
    const otherCount = sorted.slice(5).reduce((sum, lang) => sum + counts[lang], 0);
    if (otherCount > 0) {
        topLanguages.push('Other');
        counts.Other = otherCount;
    }

    const shades = [
        'var(--text-dark)',
        'rgba(160, 160, 160, 0.85)',
        'rgba(140, 140, 140, 0.6)',
        'rgba(180, 180, 180, 0.42)',
        'rgba(120, 120, 120, 0.28)',
        'rgba(100, 100, 100, 0.18)'
    ];

    let barHTML = '';
    let legendHTML = '';
    topLanguages.forEach((lang, idx) => {
        const pct = Math.max(1, Math.round((counts[lang] / total) * 100));
        const color = shades[idx % shades.length];
        barHTML += `<div class="lang-balance-segment" style="width: ${pct}%; background-color: ${color};" title="${lang}: ${counts[lang]} repo(s) (${pct}%)"></div>`;
        legendHTML += `
            <div class="lang-legend-item">
                <span class="lang-legend-dot" style="background-color: ${color};"></span>
                <span>${lang}</span>
                <span class="lang-legend-pct">${pct}%</span>
            </div>
        `;
    });

    barEl.innerHTML = barHTML;
    legendEl.innerHTML = legendHTML;
    if (summaryEl) {
        const primary = topLanguages[0];
        const primaryPct = Math.round((counts[primary] / total) * 100);
        summaryEl.textContent = `${primary} primary (${primaryPct}% of ${total} repos)`;
    }
    container.style.display = 'block';
}

/**
 * Contribution Graph Piano - hover cells to play musical notes
 * Pitch is mapped by contribution level (more commits = higher note)
 */
function initCalendarMusicNotes(calendarGrid) {
    let audioCtx = null;

    // Note frequencies (pentatonic scale - sounds pleasant no matter what order)
    const NOTE_FREQUENCIES = [
        130.81, // C3
        146.83, // D3
        164.81, // E3
        196.00, // G3
        220.00, // A3
        261.63, // C4
        293.66, // D4
        329.63, // E4
        392.00, // G4
        440.00, // A4
        523.25, // C5
    ];

    function getAudioContext() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        // Resume if suspended (browsers require user gesture)
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        return audioCtx;
    }

    function playNote(freq, count) {
        const ctx = getAudioContext();
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        // Volume scales softly with contribution count (max ~0.18)
        const vol = 0.05 + Math.min(count * 0.02, 0.13);
        gainNode.gain.setValueAtTime(vol, ctx.currentTime);
        // Quick fade-out for a pluck-like sound
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.65);
    }

    // Attach hover listeners to all day cells
    const days = calendarGrid.querySelectorAll('.calendar-day');
    days.forEach((day, i) => {
        const count = parseInt(day.getAttribute('data-count') || '0');
        // Map index 0-29 to pentatonic scale
        const noteIndex = Math.floor((i / 29) * (NOTE_FREQUENCIES.length - 1));
        const freq = NOTE_FREQUENCIES[noteIndex];

        // Shift pitch up for cells with more activity
        const pitchMultiplier = count === 0 ? 1 : (1 + count * 0.04);
        const finalFreq = Math.min(freq * pitchMultiplier, NOTE_FREQUENCIES[NOTE_FREQUENCIES.length - 1] * 1.2);

        day.addEventListener('mouseenter', () => {
            playNote(finalFreq, count);
        });
    });

    logger.log('🎵 Calendar musical notes initialized');
}


/**
 * Get contribution level based on count
 * @param {number} count - Number of contributions
 * @returns {number} Level from 0-2
 */
function getContributionLevel(count) {
    if (count === 0) return 0;
    if (count <= 2) return 1;
    return 2;
}

/**
 * Format tooltip text for calendar day
 * @param {Date} date - Date object
 * @param {number} count - Number of contributions
 * @returns {string} Formatted tooltip text
 */
function formatTooltip(date, count) {
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    const dateStr = date.toLocaleDateString('en-US', options);
    const plural = count === 1 ? '' : 's';
    return `${count} contribution${plural} on ${dateStr}`;
}

/**
 * Show loading state
 */
function showLoadingState() {
    const projectsList = document.querySelector('.projects-list');
    if (projectsList) {
        projectsList.innerHTML = `
            <div class="loading-state">
                <div class="loading-spinner"></div>
                <p>Loading projects from GitHub...</p>
            </div>
        `;
    }
}

/**
 * Show error state
 * @param {string} message - Error message
 */
function showErrorState(message) {
    const projectsList = document.querySelector('.projects-list');
    if (projectsList) {
        projectsList.innerHTML = `
            <div class="error-state">
                <span class="material-symbols-sharp" style="font-size: 3rem; color: var(--error-color, #dc2626)">error</span>
                <p>${message}</p>
                <p class="error-hint">Showing cached data or please try refreshing the page.</p>
            </div>
        `;
    }
}

/**
 * Initialize GitHub integration
 */
async function initGitHub() {
    logger.log('🚀 Initializing GitHub integration...');
    
    // Show loading state
    showLoadingState();
    
    try {
        // Try to get cached data first
        let profileData = getCachedData('github_profile');
        let reposData = getCachedData('github_repos');
        let allReposData = getCachedData('github_all_repos');
        let eventsData = getCachedData('github_events');
        
        // If no cache, fetch fresh data
        if (!profileData || !reposData || !allReposData || !eventsData) {
            logger.log('🔄 Fetching fresh data from GitHub API...');
            
            // Fetch data in parallel
            [profileData, reposData, allReposData, eventsData] = await Promise.all([
                fetchGitHubProfile(),
                fetchGitHubRepos(GITHUB_CONFIG.maxRepos), // Limited repos for display
                fetchAllGitHubRepos(), // All repos for tech stack
                fetchGitHubEvents() // Events for contribution calendar
            ]);
            
            // Cache the data
            if (profileData) setCachedData('github_profile', profileData);
            if (reposData) setCachedData('github_repos', reposData);
            if (allReposData) setCachedData('github_all_repos', allReposData);
            if (eventsData) setCachedData('github_events', eventsData);
        }
        
        // Display the data
        if (profileData) {
            displayGitHubStats(profileData);
        }
        
        // Build contribution calendar (render 30-day grid even when events array is empty)
        buildContributionCalendar(Array.isArray(eventsData) ? eventsData : []);
        
        // Update tech stack & language distribution based on ALL repositories
        if (allReposData && allReposData.length > 0) {
            updateTechStack(allReposData);
            renderLanguageBreakdown(allReposData);
        }
        
        // Display limited projects & total stars across all repos
        if (reposData && reposData.length > 0) {
            displayGitHubProjects(reposData, allReposData);
        } else {
            showErrorState('No repositories found');
        }
        
        // Update GitHub link in CTA section
        const githubLink = document.querySelector('.cta-section .btn-primary');
        if (githubLink && profileData) {
            githubLink.href = profileData.html_url;
        }

        // Initialize Tech Radar Ecosystem Pulse
        initTechRadar();
        
    } catch (error) {
        logger.error('❌ Error initializing GitHub:', error);
        showErrorState('Failed to load GitHub data');
        initTechRadar(); // Ensure radar still mounts with presets even if user profile fails
    }
}

// ========================================
// TECH RADAR & ECOSYSTEM PULSE ENGINE
// Curated real-time open-source discovery
// ========================================

const TECH_RADAR_CONFIG = {
    cacheKey: 'github_tech_radar_cache_v3',
    cacheTTL: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
    channels: {
        spring: {
            title: 'Java & Spring Ecosystem',
            presets: [
                {
                    name: 'spring-projects/spring-ai',
                    url: 'https://github.com/spring-projects/spring-ai',
                    description: 'An Application Framework for AI Engineering in Java, bringing portable abstractions for models, prompts, and vector stores to Spring.',
                    stars: 4800,
                    language: 'Java',
                    topics: ['spring-boot', 'ai-agents', 'rag', 'llm'],
                    updated: 'Active'
                },
                {
                    name: 'langchain4j/langchain4j',
                    url: 'https://github.com/langchain4j/langchain4j',
                    description: 'Java implementation of LangChain: effortlessly integrate LLMs, RAG pipelines, and AI agent tool calling into enterprise Java.',
                    stars: 6400,
                    language: 'Java',
                    topics: ['java', 'llm-orchestration', 'enterprise', 'rag'],
                    updated: 'Active'
                },
                {
                    name: 'conductor-oss/conductor',
                    url: 'https://github.com/conductor-oss/conductor',
                    description: 'Conductor is an event-driven orchestration platform created at Netflix to orchestrate microservices and long-running distributed workflows.',
                    stars: 32200,
                    language: 'Java',
                    topics: ['orchestration', 'microservices', 'distributed-systems'],
                    updated: 'Active'
                },
                {
                    name: 'spring-projects/spring-boot',
                    url: 'https://github.com/spring-projects/spring-boot',
                    description: 'Spring Boot helps you create Spring-powered, production-grade applications and microservices with minimal configuration.',
                    stars: 81500,
                    language: 'Java',
                    topics: ['spring-framework', 'microservices', 'cloud-native'],
                    updated: 'Active'
                }
            ]
        },
        cloud: {
            title: 'Cloud & Distributed Systems',
            presets: [
                {
                    name: 'dapr/dapr',
                    url: 'https://github.com/dapr/dapr',
                    description: 'Dapr (Distributed Application Runtime) provides resilient, event-driven building blocks for microservices across any language.',
                    stars: 24200,
                    language: 'Go',
                    topics: ['distributed-systems', 'microservices', 'cloud-native'],
                    updated: 'Active'
                },
                {
                    name: 'temporalio/temporal',
                    url: 'https://github.com/temporalio/temporal',
                    description: 'Temporal service and CLI: developer-first open-source platform for fault-tolerant, resilient distributed background execution.',
                    stars: 16800,
                    language: 'Go',
                    topics: ['workflow-engine', 'fault-tolerance', 'reliability'],
                    updated: 'Active'
                },
                {
                    name: 'apache/dubbo',
                    url: 'https://github.com/apache/dubbo',
                    description: 'Apache Dubbo is a high-performance, Java-based open source RPC and microservices governance framework with triple protocol.',
                    stars: 40500,
                    language: 'Java',
                    topics: ['rpc', 'microservices', 'high-throughput'],
                    updated: 'Active'
                },
                {
                    name: 'envoyproxy/envoy',
                    url: 'https://github.com/envoyproxy/envoy',
                    description: 'Cloud-native high-performance edge/middle/service proxy designed for large modern service-oriented architectures.',
                    stars: 30900,
                    language: 'C++',
                    topics: ['service-mesh', 'networking', 'cloud-native'],
                    updated: 'Active'
                }
            ]
        },
        ai: {
            title: 'AI & Agentic Frameworks',
            presets: [
                {
                    name: 'crewAIInc/crewAI',
                    url: 'https://github.com/crewAIInc/crewAI',
                    description: 'Framework for orchestrating role-playing, autonomous AI agents. Empower agents to collaborate and execute complex multi-step tasks.',
                    stars: 28400,
                    language: 'Python',
                    topics: ['ai-agents', 'autonomous', 'multi-agent'],
                    updated: 'Active'
                },
                {
                    name: 'microsoft/autogen',
                    url: 'https://github.com/microsoft/autogen',
                    description: 'A programming framework for agentic AI. Build multi-agent conversational systems that collaborate to automate complex workflows.',
                    stars: 43200,
                    language: 'Python',
                    topics: ['multi-agent', 'agentic-ai', 'orchestration'],
                    updated: 'Active'
                },
                {
                    name: 'langchain-ai/langchain',
                    url: 'https://github.com/langchain-ai/langchain',
                    description: 'Context-aware reasoning framework for building LLM applications with stateful agents, memory, and semantic tools.',
                    stars: 104000,
                    language: 'Python',
                    topics: ['llm', 'retrieval-augmented-generation', 'agents'],
                    updated: 'Active'
                },
                {
                    name: 'infiniflow/ragflow',
                    url: 'https://github.com/infiniflow/ragflow',
                    description: 'RAGFlow is an open-source RAG engine based on deep document understanding, providing grounded knowledge retrieval for LLM systems.',
                    stars: 33500,
                    language: 'Python',
                    topics: ['rag', 'deep-learning', 'vector-search'],
                    updated: 'Active'
                }
            ]
        }
    }
};

/**
 * Retrieve cached radar data
 * @returns {Object} Map of channelKey -> items
 */
function getCachedRadar() {
    try {
        const item = JSON.parse(localStorage.getItem(TECH_RADAR_CONFIG.cacheKey));
        if (item && item.ts && (Date.now() - item.ts < TECH_RADAR_CONFIG.cacheTTL)) {
            return item.channels || {};
        }
    } catch (_) {}
    return {};
}

/**
 * Save cached radar data
 * @param {Object} channels - Map of channelKey -> items
 */
function saveCachedRadar(channels) {
    try {
        localStorage.setItem(TECH_RADAR_CONFIG.cacheKey, JSON.stringify({
            ts: Date.now(),
            channels
        }));
    } catch (_) {}
}

/**
 * Fetch repositories for a Tech Radar channel
 * @param {string} channelKey - 'spring' | 'cloud' | 'ai'
 * @returns {Promise<Array>} List of repository objects
 */
async function fetchRadarChannel(channelKey) {
    const channel = TECH_RADAR_CONFIG.channels[channelKey];
    if (!channel) return [];

    const cached = getCachedRadar();
    if (cached[channelKey] && cached[channelKey].length) {
        return cached[channelKey];
    }

    try {
        const enriched = await Promise.all(channel.presets.map(async (preset) => {
            try {
                const res = await fetch(`https://api.github.com/repos/${preset.name}`);
                if (!res.ok) return preset;
                const repo = await res.json();
                return {
                    ...preset,
                    url: repo.html_url || preset.url,
                    stars: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : preset.stars,
                    language: repo.language || preset.language,
                    updated: repo.pushed_at
                        ? new Date(repo.pushed_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                        : preset.updated
                };
            } catch (_) {
                return preset;
            }
        }));

        cached[channelKey] = enriched;
        saveCachedRadar(cached);
        return enriched;
    } catch (err) {
        logger.warn(`Tech Radar [${channelKey}] enrichment failed (using curated presets):`, err);
    }

    return channel.presets;
}

/**
 * Render Tech Radar repository cards
 * @param {Array} items - List of repo items
 */
function renderRadarCards(items) {
    const feed = document.getElementById('radarFeed');
    if (!feed) return;

    if (!items || !items.length) {
        feed.innerHTML = '<div class="radar-empty">No telemetry items in this channel.</div>';
        return;
    }

    feed.innerHTML = items.map((repo, idx) => `
        <article class="radar-card" style="animation-delay: ${idx * 0.06}s">
            <div class="radar-card-header">
                <a href="${repo.url}" target="_blank" rel="noopener noreferrer" class="radar-repo-title">
                    <span class="material-symbols-sharp radar-card-icon">terminal</span>
                    <span class="radar-repo-name">${repo.name}</span>
                    <span class="radar-external-icon">↗</span>
                </a>
                <span class="radar-stars" title="${repo.stars.toLocaleString()} stargazers">
                    <span class="star-glyph">★</span> ${(repo.stars >= 1000 ? (repo.stars / 1000).toFixed(1) + 'k' : repo.stars)}
                </span>
            </div>
            <p class="radar-card-desc">${repo.description}</p>
            <div class="radar-card-footer">
                <div class="radar-topics">
                    ${repo.topics.map(t => `<span class="radar-topic-tag">${t}</span>`).join('')}
                </div>
                <div class="radar-meta-item">
                    <span class="radar-lang-dot"></span>
                    <span class="radar-lang-text">${repo.language}</span>
                </div>
            </div>
        </article>
    `).join('');
}

/**
 * Initialize Tech Radar channel buttons and initial load
 */
async function initTechRadar() {
    const feed = document.getElementById('radarFeed');
    const channelButtons = document.querySelectorAll('.radar-channel-btn');
    if (!feed || !channelButtons.length) return;

    let activeChannel = 'spring';

    async function loadChannel(channelKey) {
        channelButtons.forEach(btn => {
            const isActive = btn.getAttribute('data-channel') === channelKey;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });

        feed.innerHTML = '<div class="radar-loading"><span class="radar-prompt">></span> Fetching telemetry…</div>';
        const items = await fetchRadarChannel(channelKey);
        renderRadarCards(items);
    }

    channelButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const channel = btn.getAttribute('data-channel');
            if (channel && channel !== activeChannel) {
                activeChannel = channel;
                loadChannel(channel);
            }
        });
    });

    // Initial load
    loadChannel(activeChannel);
    logger.log('📡 Tech Radar initialized');
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGitHub);
} else {
    initGitHub();
}
