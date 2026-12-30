// Project data lives in /assets/projects.js so the homepage rotating card and
// this page stay in sync.
const projects = Array.isArray(window.projects) ? window.projects : [];

const projectList = document.getElementById('project-list');

// Allow links to be written without https:// (e.g. "example.com/project")
// instead of the browser treating them as a path on this site. Keep
// root-relative/site-relative paths and hashes as-is.
function normalizeUrl(value) {
    const href = String(value || '').trim();
    if (!href) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('/') || href.startsWith('#') || href.startsWith('.') ) return href;
    return `https://${href.replace(/^\/+/, '')}`;
}

function externalLink(href, className, label) {
    const anchor = document.createElement('a');
    const normalized = normalizeUrl(href);
    anchor.href = normalized;
    const isExternal = /^[a-z][a-z0-9+.-]*:/i.test(normalized) && !normalized.startsWith(window.location.origin);
    if (isExternal) {
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
    }
    anchor.className = className;
    if (label !== undefined) anchor.textContent = label;

    if (isExternal) {
        const srNote = document.createElement('span');
        srNote.className = 'sr-only';
        srNote.textContent = ' (opens in a new tab)';
        anchor.appendChild(srNote);
    }
    return anchor;
}

projects.forEach((project, index) => {
    const { name, logo: image, color, description, url, link, linkLabel } = project;

    const card = document.createElement('article');
    card.className = 'project';
    card.style.setProperty('--tint', color);
    card.style.setProperty('--i', index);

    // The overlay link makes the whole card clickable. The right-aligned link
    // sits above it so it can be clicked independently.
    if (normalizeUrl(url)) {
        const overlay = externalLink(url, 'project__overlay');
        const isExternal = overlay.target === '_blank';
        overlay.setAttribute('aria-label', isExternal ? `Open ${name} (opens in a new tab)` : `Open ${name}`);
        card.appendChild(overlay);
    }

    const logo = document.createElement('span');
    logo.className = 'project__logo';
    const img = document.createElement('img');
    img.src = image;
    img.alt = '';
    img.draggable = false;
    logo.appendChild(img);

    const body = document.createElement('span');
    body.className = 'project__body';
    const title = document.createElement('span');
    title.className = 'project__name';
    title.textContent = name;
    body.appendChild(title);

    if (description && description.trim()) {
        const desc = document.createElement('span');
        desc.className = 'project__desc';
        desc.textContent = description;
        body.appendChild(desc);
    }

    card.append(logo, body);

    if (normalizeUrl(link)) {
        const direct = externalLink(link, 'project__link', linkLabel || 'Open project');
        card.appendChild(direct);
    }

    projectList.appendChild(card);
});
