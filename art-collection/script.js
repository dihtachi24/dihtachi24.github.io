// Art collection: gallery index, in-page gallery views, and lightbox viewer.
// Each gallery is addressed by its hash (#digital), so the browser's back
// button, refresh, deep links and Esc all behave the way you'd expect.

const galleryViews = Array.from(document.querySelectorAll('.gallery-view[data-gallery]'));
const libraryView = document.getElementById('library');
const lightbox = document.getElementById('lightbox');
const lightboxStage = lightbox.querySelector('.lightbox__stage');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxText = document.getElementById('lightbox-text');

const pageTitle = 'Art Collection - dihtachi';

let activeGallery = null;
let figures = [];
let currentIndex = 0;
let listScrollY = 0;
let cameFromList = false;
let initialised = false;

function slugFromHash() {
    const raw = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    return galleryViews.some(view => view.dataset.gallery === raw) ? raw : null;
}

function findGallery(slug) {
    return galleryViews.find(view => view.dataset.gallery === slug) || null;
}

function galleryTitle(view) {
    const title = view.querySelector('.page-title');
    return title ? title.textContent.trim() : 'Art Collection';
}

// Each gallery's .page-sub is its description, and doubles as the blurb in the
// gallery list, so descriptions only ever need to be edited in one place.
function syncGalleryDescriptions() {
    galleryViews.forEach(view => {
        const description = view.querySelector('.page-sub');
        const row = libraryView.querySelector(`.gallery-row[href="#${view.dataset.gallery}"] .gallery-row__excerpt`);
        if (description && row) {
            row.textContent = description.textContent.trim();
        }
    });
}

function showLibrary() {
    if (activeGallery === null) return;
    activeGallery = null;
    galleryViews.forEach(view => { view.hidden = true; });
    libraryView.hidden = false;
    document.title = pageTitle;
    window.scrollTo(0, listScrollY);
}

function showGallery(slug) {
    const view = findGallery(slug);
    if (!view) return;

    if (activeGallery === null) listScrollY = window.scrollY;
    if (activeGallery === slug && !view.hidden) return;

    activeGallery = slug;
    libraryView.hidden = true;
    galleryViews.forEach(other => { other.hidden = other !== view; });
    document.title = `${galleryTitle(view)} - dihtachi`;
    window.scrollTo(0, 0);
}

// Closing a gallery: if it was opened from the gallery list, step back through
// history so no extra entry is left behind. If it was opened directly from a
// shared #link, strip the hash in place.
function closeGallery() {
    if (activeGallery === null) return;
    if (cameFromList) {
        history.back();
    } else {
        history.replaceState(null, '', location.href.split('#')[0]);
        showLibrary();
    }
}

function syncRoute() {
    const slug = slugFromHash();
    if (slug) {
        if (activeGallery === null && initialised) cameFromList = true;
        showGallery(slug);
    } else {
        showLibrary();
    }
    initialised = true;
}

// ---------- lightbox ----------

function paintLightbox(index) {
    const figure = figures[index];
    if (!figure) return;
    currentIndex = index;

    const img = figure.querySelector('.art__frame img');
    const caption = figure.querySelector('.art__cap p');

    lightboxImg.src = img.getAttribute('src');
    lightboxImg.alt = img.getAttribute('alt') || '';
    lightboxText.innerHTML = caption ? caption.innerHTML : '';
}

function openLightbox(figure) {
    // Only step through the artworks in the gallery that's currently open.
    const scope = figure.closest('.gallery-view') || document;
    figures = Array.from(scope.querySelectorAll('.art'));
    const index = figures.indexOf(figure);
    if (index < 0) return;

    paintLightbox(index);
    if (typeof lightbox.showModal === 'function') {
        lightbox.showModal();
    } else {
        lightbox.setAttribute('open', '');
    }
    document.body.classList.add('is-locked');
}

function closeLightbox() {
    if (!lightbox.hasAttribute('open')) return;
    if (typeof lightbox.close === 'function') {
        lightbox.close();
    } else {
        lightbox.removeAttribute('open');
    }
    document.body.classList.remove('is-locked');
}

function stepLightbox(direction) {
    const total = figures.length;
    if (!total) return;
    paintLightbox((currentIndex + direction + total) % total);
}

document.querySelectorAll('.art').forEach(figure => {
    const frame = figure.querySelector('.art__frame');
    if (frame) {
        frame.addEventListener('click', () => openLightbox(figure));
    }
});

lightbox.addEventListener('click', event => {
    const actionButton = event.target.closest('[data-action]');
    if (actionButton) {
        const action = actionButton.dataset.action;
        if (action === 'close') closeLightbox();
        if (action === 'prev') stepLightbox(-1);
        if (action === 'next') stepLightbox(1);
        return;
    }
    // Clicking the dimmed area around the artwork closes the viewer.
    if (event.target === lightbox || event.target === lightboxStage) {
        closeLightbox();
    }
});

lightbox.addEventListener('close', () => {
    document.body.classList.remove('is-locked');
});

// Clicking a credit link shouldn't dismiss the viewer.
lightboxText.addEventListener('click', event => event.stopPropagation());

document.addEventListener('keydown', event => {
    if (lightbox.hasAttribute('open')) {
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            stepLightbox(-1);
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            stepLightbox(1);
        }
        return;
    }
    if (event.key === 'Escape' && activeGallery) {
        closeGallery();
    }
});

// ---------- gallery routing ----------

window.addEventListener('hashchange', () => {
    if (lightbox.hasAttribute('open')) closeLightbox();
    syncRoute();
});

document.addEventListener('click', event => {
    const backLink = event.target.closest ? event.target.closest('.gallery-view a[href="#"]') : null;
    if (backLink) {
        event.preventDefault();
        closeGallery();
    }
});

syncGalleryDescriptions();
syncRoute();
