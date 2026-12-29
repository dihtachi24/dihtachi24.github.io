// Writing page: story list + in-page reader.
// Each story is addressed by its hash (#templar, #halo, #slenderman), so the
// browser's back button, refresh and Esc all behave the way you'd expect.

const stories = {
    keeper: {
        title: "Keeper",
        file: "/assets/text/the_keeper.md",
        date: "Nov 2025"
    },
    dandelion: {
        title: "Smell the Dandelions",
        file: "/assets/text/dandelions.md",
        date: "April 2026"
    },
    templar: {
        title: "Templar Vs. Titan",
        file: "/assets/text/templar.md",
        date: "Nov 2025"
    },
    halo: {
        title: "The Halo",
        file: "/assets/text/halo.md",
        date: "Nov 2025"
    },
    slenderman: {
        title: "Slenderman",
        file: "/assets/text/slenderman.md",
        date: "Nov 2025"
    }
};

const libraryView = document.getElementById("library");
const reader = document.getElementById("reader");
const readerTitle = document.getElementById("reader-title");
const readerDate = document.getElementById("reader-date");
const readerBody = document.getElementById("reader-body");
const progressBar = document.getElementById("read-progress");

const pageTitle = "Writing - dihtachi";
const markdownCache = new Map();

// Stagger the intro animation for every story row, however many there are.
document.querySelectorAll(".story-list li").forEach((item, index) => {
    item.style.setProperty("--i", index);
});

let activeSlug = null;
let listScrollY = 0;
let loadToken = 0;
let initialised = false;
let cameFromList = false;

// Minimal fallback in case the marked CDN is unavailable. Covers the syntax
// used by the stories: paragraphs, **bold**, *italic*, headings, quotes, hr.
function fallbackMarkdown(text) {
    const escape = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inline = s => escape(s)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`(.+?)`/g, "<code>$1</code>")
        .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    return text.replace(/\r\n/g, "\n").split(/\n{2,}/).map(block => {
        const lines = block.trim().split("\n").filter(Boolean);
        if (!lines.length) return "";
        const first = lines[0];
        if (/^#{1,6}\s/.test(first)) {
            const level = first.match(/^#+/)[0].length;
            return `<h${level}>${inline(first.replace(/^#+\s*/, ""))}</h${level}>`;
        }
        if (/^(-{3,}|\*{3,})$/.test(first)) return "<hr>";
        if (lines.every(l => /^>\s?/.test(l))) {
            return "<blockquote>" + lines.map(l => inline(l.replace(/^>\s?/, ""))).join("<br>") + "</blockquote>";
        }
        if (lines.every(l => /^[-*]\s+/.test(l))) {
            return "<ul>" + lines.map(l => "<li>" + inline(l.replace(/^[-*]\s+/, "")) + "</li>").join("") + "</ul>";
        }
        return "<p>" + inline(lines.join(" ")) + "</p>";
    }).join("\n");
}

// Some stories already have leading spaces or non-breaking spaces before a
// paragraph. Strip those so the CSS first-line indent is the only indent and
// paragraphs can't end up double-indented.
const PROSE_INDENT_RE = /^[\s\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/;

function stripLeadingIndent(paragraph) {
    let node = paragraph.firstChild;
    while (node) {
        if (node.nodeType === Node.TEXT_NODE) {
            const cleaned = node.nodeValue.replace(PROSE_INDENT_RE, "");
            if (cleaned !== node.nodeValue) {
                node.nodeValue = cleaned;
                if (cleaned) return;
                const next = node.nextSibling;
                node.remove();
                node = next;
                continue;
            }
            if (node.nodeValue.length) return;
            const next = node.nextSibling;
            node.remove();
            node = next;
            continue;
        }
        if (node.nodeType === Node.ELEMENT_NODE) {
            // Paragraph starts with inline formatting; tidy its first text node.
            const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
            const first = walker.nextNode();
            if (first) first.nodeValue = first.nodeValue.replace(PROSE_INDENT_RE, "");
            return;
        }
        node = node.nextSibling;
    }
}

function renderMarkdown(text) {
    if (window.marked && typeof window.marked.parse === "function") {
        return window.marked.parse(text);
    }
    return fallbackMarkdown(text);
}

function slugFromHash() {
    const raw = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    return Object.prototype.hasOwnProperty.call(stories, raw) ? raw : null;
}

function updateProgress() {
    if (!activeSlug) return;
    const rect = reader.getBoundingClientRect();
    const scrollable = rect.height - window.innerHeight;
    const ratio = scrollable <= 0 ? 1 : Math.min(Math.max(-rect.top / scrollable, 0), 1);
    progressBar.style.transform = `scaleX(${ratio})`;
}

function showLibrary() {
    if (activeSlug === null) return;
    activeSlug = null;
    loadToken++;
    reader.hidden = true;
    libraryView.hidden = false;
    document.body.classList.remove("is-reading");
    progressBar.style.transform = "scaleX(0)";
    document.title = pageTitle;
    window.scrollTo(0, listScrollY);
}

async function showStory(slug) {
    const story = stories[slug];
    if (!story) return;

    if (activeSlug === null) listScrollY = window.scrollY;
    if (activeSlug === slug && !reader.hidden && readerBody.children.length) return;

    activeSlug = slug;
    const token = ++loadToken;

    libraryView.hidden = true;
    reader.hidden = false;
    document.body.classList.add("is-reading");
    document.title = `${story.title} - dihtachi`;

    readerTitle.textContent = story.title;
    readerDate.textContent = story.date;
    readerBody.innerHTML = '<p class="reader__loading">loading story…</p>';
    progressBar.style.transform = "scaleX(0)";
    window.scrollTo(0, 0);

    try {
        let markdown = markdownCache.get(slug);
        if (markdown === undefined) {
            const response = await fetch(story.file);
            if (!response.ok) throw new Error(`Failed to load story (${response.status})`);
            markdown = await response.text();
            markdownCache.set(slug, markdown);
        }
        if (token !== loadToken) return;

        readerBody.innerHTML = renderMarkdown(markdown);
        readerBody.querySelectorAll("p").forEach(stripLeadingIndent);

        // A first paragraph that is entirely bold is the author's preface/note.
        const firstBlock = readerBody.firstElementChild;
        let leadBlock = firstBlock;
        if (
            firstBlock &&
            firstBlock.tagName === "P" &&
            firstBlock.children.length === 1 &&
            firstBlock.firstElementChild.tagName === "STRONG" &&
            firstBlock.textContent.trim() === firstBlock.firstElementChild.textContent.trim()
        ) {
            firstBlock.classList.add("note");
            leadBlock = firstBlock.nextElementSibling;
        }
        if (leadBlock && leadBlock.tagName === "P") {
            leadBlock.classList.add("lead");
        }

        updateProgress();
    } catch (error) {
        if (token !== loadToken) return;
        console.error("Error loading the writing:", error);
        readerBody.innerHTML = '<p class="reader__error">Couldn\'t load this story right now. Check your connection and try again.</p>';
    }
}

// Closing the reader: if the story was opened by clicking from the list, step
// back through history so no extra history entry is left behind. If the story
// was opened directly from a shared #link, just strip the hash in place.
function closeReader() {
    if (activeSlug === null) return;
    if (cameFromList) {
        history.back();
    } else {
        history.replaceState(null, "", location.href.split("#")[0]);
        showLibrary();
    }
}

function syncRoute() {
    const slug = slugFromHash();
    if (slug) {
        if (activeSlug === null && initialised) cameFromList = true;
        showStory(slug);
    } else {
        showLibrary();
    }
    initialised = true;
}

window.addEventListener("hashchange", syncRoute);
window.addEventListener("scroll", updateProgress, { passive: true });
window.addEventListener("resize", updateProgress);

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && activeSlug) {
        closeReader();
    }
});

document.addEventListener("click", event => {
    const backLink = event.target.closest ? event.target.closest('a[href="#"]') : null;
    if (backLink && reader.contains(backLink)) {
        event.preventDefault();
        closeReader();
    }
});

syncRoute();
