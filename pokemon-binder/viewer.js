// Digital Binder Viewer — read-only, two-page spread view of /assets/binder.json.
// Each sheet shows its front on the right and its back on the left, and a sheet
// flips around the spine with both faces visible, like a real 9-pocket binder.
(() => {
    'use strict';

    const DATA_URL = '../assets/binder.json';
    const PAGE_SIZE = 9;
    const TURN_FALLBACK_MS = 1300;
    const MAX_CARDS = 5000;
    const PAGE_CACHE_LIMIT = 14;
    const IMAGE_VARIANTS = ['high.webp', 'high.png', 'low.webp', 'low.png'];

    const FINISH_LABELS = {
        'holofoil': 'Holofoil',
        'normal': 'Normal',
        'reverse-holofoil': 'Reverse Holofoil',
        '1st-edition-holofoil': '1st Edition Holofoil',
        '1st-edition': '1st Edition',
        'unlimited': 'Unlimited',
        'unlimited-holofoil': 'Unlimited Holofoil'
    };

    const SORT_MODES = ['type', 'price-desc', 'price-asc'];

    // Requested default type order, top to bottom. Dual types use whichever of
    // their types appears first in this list (e.g. Metal/Dark Bisharp is Metal).
    const TYPE_ORDER = {
        dragon: 0,
        colorless: 1,
        fairy: 2,
        metal: 3,
        darkness: 4,
        dark: 4,
        fighting: 5,
        psychic: 6,
        lightning: 7,
        electric: 7,
        water: 8,
        fire: 9,
        grass: 10
    };
    const POKEMON_UNKNOWN_RANK = 11;
    const TRAINER_SUPPORTER_RANK = 12;
    const TRAINER_ITEM_RANK = 13;
    const TRAINER_SPECIAL_ENERGY_RANK = 14;
    const TRAINER_OTHER_RANK = 15;

    const PLACEHOLDER_IMAGE = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 245 342">' +
            '<rect width="245" height="342" fill="#111113"/>' +
            '<rect x="10" y="10" width="225" height="322" rx="12" fill="none" stroke="rgba(255,255,255,.14)"/>' +
            '<circle cx="122.5" cy="146" r="46" fill="none" stroke="#7102fb" stroke-width="3" opacity=".85"/>' +
            '<circle cx="122.5" cy="146" r="28" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>' +
            '<path d="M122.5 114v64M90.5 146h64" stroke="rgba(255,255,255,.3)" stroke-width="2"/>' +
            '<text x="122.5" y="260" text-anchor="middle" font-family="monospace" font-size="13" letter-spacing="2" fill="rgba(255,255,255,.45)">NO IMAGE</text>' +
        '</svg>'
    );

    // ---------- dom references ----------

    const $ = (selector, root = document) => root.querySelector(selector);

    const els = {
        cards: $('#viewer-cards'),
        value: $('#viewer-value'),
        valueNote: $('#viewer-value-note'),
        sort: $('#viewer-sort'),
        dist: $('#vdist'),
        distChart: $('#vdist-chart'),
        distLegend: $('#vdist-legend'),

        stage: $('#viewer-stage'),
        pages: $('#vbook-pages'),
        left: $('#viewer-left'),
        right: $('#viewer-right'),
        statusPanel: $('#viewer-status-panel'),

        prev: $('#viewer-prev'),
        next: $('#viewer-next'),

        modal: $('#viewer-modal'),
        modalClose: $('#vmodal-close'),
        modalZoom: $('#vmodal-zoom'),
        modalImage: $('#vmodal-image'),
        modalKicker: $('#vmodal-kicker'),
        modalTitle: $('#vmodal-title'),
        modalSub: $('#vmodal-sub'),
        modalMarket: $('#vmodal-market'),

        lightbox: $('#vlightbox'),
        lightboxStage: $('#vlightbox-stage'),
        lightboxClose: $('#vlightbox-close'),
        lightboxPrev: $('#vlightbox-prev'),
        lightboxNext: $('#vlightbox-next'),
        lightboxImg: $('#vlightbox-img'),
        lightboxCap: $('#vlightbox-cap')
    };

    // ---------- small helpers ----------

    const moneyFormatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function formatMoney(value) {
        return Number.isFinite(value) ? moneyFormatter.format(value) : '—';
    }

    function clampText(value, maxLength) {
        return String(value == null ? '' : value).trim().slice(0, maxLength);
    }

    function roundMoney(value) {
        return Math.round(value * 100) / 100;
    }

    function isFinitePrice(value) {
        return typeof value === 'number' && Number.isFinite(value) && value >= 0;
    }

    // Title/subtitle separators: " - " between three or more items, " / " for a pair.
    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function joinItems(items) {
        const parts = items.filter((item) => item != null && item !== '');
        if (parts.length <= 1) return parts.join('');
        return parts.join(parts.length === 2 ? ' / ' : ' - ');
    }

    function labelForFinish(key) {
        if (FINISH_LABELS[key]) return FINISH_LABELS[key];
        return String(key || '')
            .split(/[-_]/)
            .filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ') || 'Standard';
    }

    function prefersReducedMotion() {
        try {
            return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch (err) {
            return false;
        }
    }

    function h(tag, props, ...children) {
        const el = document.createElement(tag);
        if (props) {
            for (const [key, value] of Object.entries(props)) {
                if (value == null || value === false) continue;
                if (key === 'class') el.className = value;
                else if (key === 'text') el.textContent = value;
                else if (key === 'html') el.innerHTML = value;
                else if (key === 'dataset') {
                    for (const [dataKey, dataValue] of Object.entries(value)) el.dataset[dataKey] = dataValue;
                } else if (key === 'on') {
                    for (const [eventName, handler] of Object.entries(value)) el.addEventListener(eventName, handler);
                } else if (key.includes('-') || key === 'role') {
                    el.setAttribute(key, value === true ? '' : String(value));
                } else {
                    el[key] = value;
                }
            }
        }
        appendChildren(el, children);
        return el;
    }

    function appendChildren(parent, children) {
        for (const child of children) {
            if (child == null || child === false) continue;
            if (Array.isArray(child)) appendChildren(parent, child);
            else if (child instanceof Node) parent.appendChild(child);
            else parent.appendChild(document.createTextNode(String(child)));
        }
    }

    // ---------- prices ----------

    function effectivePrice(card) {
        if (!card) return null;
        if (isFinitePrice(card.overridePrice)) return card.overridePrice;
        if (isFinitePrice(card.marketPrice)) return card.marketPrice;
        return null;
    }

    function priceDescription(card) {
        if (isFinitePrice(card.overridePrice)) {
            return formatMoney(card.overridePrice);
        }
        if (isFinitePrice(card.marketPrice)) {
            return formatMoney(card.marketPrice) + ' TCGplayer market price (' + labelForFinish(card.marketVariant) + ')';
        }
        return 'no price set';
    }

    // ---------- ordering ----------

    function normalizeSortMode(value) {
        return SORT_MODES.indexOf(value) !== -1 ? value : 'type';
    }

    function cardIdentity(card) {
        if (card.id) return (card.lang || 'en') + ':' + card.id;
        return [card.name, card.setName, card.localId].join('|');
    }

    function buildCopyCounts(list) {
        const counts = new Map();
        for (const card of list) {
            const key = cardIdentity(card);
            counts.set(key, (counts.get(key) || 0) + 1);
        }
        return counts;
    }

    function typeGroupRank(card) {
        const types = card.types || [];
        if (types.length) {
            let best = Infinity;
            for (const type of types) {
                const rank = TYPE_ORDER[String(type || '').trim().toLowerCase()];
                if (rank != null && rank < best) best = rank;
            }
            if (best !== Infinity) return best;
        }

        const category = (card.category || '').trim().toLowerCase();
        if (category === 'trainer') {
            const kind = (card.trainerType || '').trim().toLowerCase();
            if (kind === 'supporter') return TRAINER_SUPPORTER_RANK;
            if (kind === 'item' || !kind) return TRAINER_ITEM_RANK;
            // Tools, stadiums and any other trainer subtype follow the listed groups.
            return TRAINER_OTHER_RANK;
        }
        if (category === 'energy') {
            const energyType = (card.energyType || '').trim().toLowerCase();
            if (energyType === 'special') return TRAINER_SPECIAL_ENERGY_RANK;
            return TRAINER_OTHER_RANK;
        }
        // A Pokémon without type metadata still sorts with Pokémon, not trainers.
        return POKEMON_UNKNOWN_RANK;
    }

    function stageRank(card) {
        const stage = (card.stage || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
        if (stage === 'stage2') return 0;
        if (stage === 'stage1') return 1;
        if (stage && stage !== 'basic') return 0;
        return 2;
    }

    function hpScore(card) {
        return Number.isFinite(card.hp) ? card.hp : -1;
    }

    function copyCountFor(card) {
        return copyCounts.get(cardIdentity(card)) || 1;
    }

    function rarityRank(card) {
        const raw = String(card.rarity || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
        if (!raw) return 999;
        const compact = raw.replace(/[^a-z0-9]+/g, '');

        // Special one-off names (subset exclusives).
        if (compact.includes('blackwhiterare') || compact.includes('pikachurare') || compact.includes('futuristhrare') || compact.includes('rgbrare')) return 0;

        // Main modern hierarchy (highest -> lowest).
        if (compact.includes('megahyperrare')) return 0;
        if (compact.includes('hyperrare')) return 1;
        if (compact.includes('megaattackrare')) return 2;
        if (compact.includes('specialillustrationrare')) return 3;
        if (compact.includes('shinyultrarare')) return 4;
        if (compact.includes('ultrarare')) return 5;
        if (compact.includes('illustrationrare')) return 6;
        if (compact === 'shinyrare') return 7;
        if (compact.includes('acespe')) return 8;
        if (compact.includes('amazingrare')) return 9;
        if (compact.includes('radiantrare')) return 10;
        if (compact.includes('secretrare')) return 11;
        if (compact.includes('doublerare')) return 12;
        if (compact.includes('holorare') || compact === 'rareholo' || compact === 'rareholov' || compact === 'rareholovmax' || compact === 'rareholovstar' || compact === 'rarehololvlx' || compact === 'rareholostage') return 13;
        if (compact === 'rare' || compact === 'rareholoex' || compact === 'rarehologx' || compact === 'rareshiny') return 13;
        if (compact.includes('rareprime') || compact.includes('rareultra') || compact.includes('raresecret')) {
            if (compact.includes('secret')) return 11;
            if (compact.includes('ultra')) return 5;
            return 13;
        }
        if (compact.includes('promo') || compact.includes('blackstarpromo')) return 16;
        if (compact === 'uncommon') return 14;
        if (compact === 'common') return 15;

        // Fallbacks by keyword.
        if (compact.includes('hyper')) return 1;
        if (compact.includes('secret')) return 11;
        if (compact.includes('ultra')) return 5;
        if (compact.includes('illustration')) return 6;
        if (compact.includes('double')) return 12;
        if (compact.includes('rare')) return 13;
        if (compact.includes('uncommon')) return 14;
        if (compact.includes('common')) return 15;
        return 999;
    }

    function compareTypeOrder(a, b) {
        const typeDiff = typeGroupRank(a) - typeGroupRank(b);
        if (typeDiff) return typeDiff;

        const hpDiff = hpScore(b) - hpScore(a);
        if (hpDiff) return hpDiff;

        // Ties go to the card with fewer copies; more copies sit lower on the list.
        const copyDiff = copyCountFor(a) - copyCountFor(b);
        if (copyDiff) return copyDiff;

        // Evolved cards (Stage 1 / Stage 2) go above Basics.
        const stageDiff = stageRank(a) - stageRank(b);
        if (stageDiff) return stageDiff;

        return a.order - b.order; // Final ties keep the original collection order.
    }

    function compareRarityOrder(a, b) {
        const rarityDiff = rarityRank(a) - rarityRank(b);
        if (rarityDiff) return rarityDiff;

        const priceA = effectivePrice(a);
        const priceB = effectivePrice(b);
        if (priceA != null || priceB != null) {
            if (priceA == null) return 1;
            if (priceB == null) return -1;
            if (priceA !== priceB) return priceB - priceA;
        }

        return a.order - b.order;
    }

    function comparePriceOrder(direction) {
        return (a, b) => {
            const priceA = effectivePrice(a);
            const priceB = effectivePrice(b);
            const aMissing = priceA == null;
            const bMissing = priceB == null;
            if (aMissing || bMissing) {
                if (aMissing && bMissing) return a.order - b.order;
                return aMissing ? 1 : -1; // Unpriced cards stay at the end in both directions.
            }
            if (priceA === priceB) return a.order - b.order;
            return direction === 'desc' ? priceB - priceA : priceA - priceB;
        };
    }

    function compareNatural(a, b) {
        return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    }

    function compareSetOrder(direction) {
        return (a, b) => {
            const dateA = a.setReleaseDate || '';
            const dateB = b.setReleaseDate || '';
            if (dateA || dateB) {
                if (dateA !== dateB) {
                    if (!dateA) return 1; // Sets with no known release date stay last.
                    if (!dateB) return -1;
                    return direction === 'asc' ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
                }
            } else {
                const nameDiff = compareNatural(a.setName || '', b.setName || '');
                if (nameDiff) return direction === 'asc' ? nameDiff : -nameDiff;
            }
            const setIdDiff = compareNatural(a.setId || '', b.setId || '');
            if (setIdDiff) return direction === 'asc' ? setIdDiff : -setIdDiff;
            const localDiff = compareNatural(a.localId || '', b.localId || '');
            if (localDiff) return localDiff; // Card numbers stay ascending within a set.
            return a.order - b.order;
        };
    }

    function sortCardList(list, mode) {
        const sorted = list.slice();
        const normalized = normalizeSortMode(mode);
        if (normalized === 'rarity-desc') sorted.sort(compareRarityOrder);
        else if (normalized === 'price-desc') sorted.sort(comparePriceOrder('desc'));
        else if (normalized === 'price-asc') sorted.sort(comparePriceOrder('asc'));
        else if (normalized === 'set-asc') sorted.sort(compareSetOrder('asc'));
        else if (normalized === 'set-desc') sorted.sort(compareSetOrder('desc'));
        else sorted.sort(compareTypeOrder);
        return sorted;
    }

    function applySortMode(value) {
        const next = normalizeSortMode(value);
        if (els.sort && els.sort.value !== next) els.sort.value = next;
        if (next === sortMode) return;
        sortMode = next;
        if (els.stage.dataset.state !== 'ready') return;

        cancelTurn();
        queuedTarget = null;
        pageCache.clear();
        cards = sortCardList(cards, sortMode);
        spread = 0;
        lightboxIndex = -1;
        renderSpread(0);
    }

    // ---------- state ----------

    let cards = [];
    let totalCards = 0;
    let maxSpread = 0;
    let spread = 0;
    let sortMode = 'type';
    let copyCounts = new Map();
    let turning = false;
    let turnId = 0;
    let turnTarget = null;
    let queuedTarget = null;
    let warmTimer = null;
    let loadToken = 0;
    let modalKey = null;
    let lightboxIndex = -1;

    const pageCache = new Map();
    const imagePromises = new Map();
    const resolvedImages = new Map();
    const imageProbes = new Map();

    let coverEl = null;
    let endEl = null;

    function totalPages() {
        return Math.ceil(totalCards / PAGE_SIZE);
    }

    // Each physical sheet holds two pages (front and back), so an odd page
    // count means the last sheet's back is a page of empty pockets.
    function sheetCount() {
        return Math.ceil(totalPages() / 2);
    }

    function totalPhysicalPages() {
        return sheetCount() * 2;
    }

    function clipSpread(value) {
        return Math.min(Math.max(0, value), maxSpread);
    }

    // ---------- sanitising the snapshot ----------

    function sanitizeFinishes(list) {
        if (!Array.isArray(list)) return [];
        const out = [];
        const seen = new Set();
        for (const item of list) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            const key = clampText(item.key, 40);
            if (!key || seen.has(key) || !isFinitePrice(item.price)) continue;
            seen.add(key);
            out.push({
                key,
                label: clampText(item.label, 60) || labelForFinish(key),
                price: roundMoney(item.price)
            });
        }
        return out;
    }

    function sanitizeTypes(list) {
        if (!Array.isArray(list)) return [];
        const out = [];
        const seen = new Set();
        for (const item of list) {
            if (typeof item !== 'string') continue;
            const clean = clampText(item, 20);
            if (!clean || seen.has(clean.toLowerCase())) continue;
            seen.add(clean.toLowerCase());
            out.push(clean);
            if (out.length >= 4) break;
        }
        return out;
    }

    function sanitizeHp(value) {
        const amount = typeof value === 'number'
            ? value
            : parseInt(String(value == null ? '' : value).replace(/[^0-9]/g, ''), 10);
        return Number.isFinite(amount) && amount >= 0 && amount <= 9999 ? Math.round(amount) : null;
    }

    function sanitizeReleaseDate(value) {
        const text = typeof value === 'string' ? value.trim() : '';
        return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : '';
    }

    function sanitizeImageUrl(value) {
        if (typeof value !== 'string') return '';
        const clean = value.trim();
        if (!clean || clean.length > 500 || !/^https?:\/\/[^\s"'<>]+$/i.test(clean)) return '';
        return clean;
    }

    function isDirectImageUrl(value) {
        return /\.(?:apng|avif|gif|jpe?g|png|svg|webp)(?:$|[?#])/i.test(String(value || '').trim());
    }

    function displayImage(card) {
        if (!card) return '';
        return sanitizeImageUrl(card.imageOverride) || sanitizeImageUrl(card.image) || '';
    }

    function sanitizeCard(raw, index) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        const name = clampText(raw.name, 120);
        if (!name) return null;
        const rawImage = typeof raw.image === 'string' ? raw.image.trim().replace(/\/+$/, '') : '';
        const image = rawImage.length <= 300 && /^https?:\/\/[^\s"'<>]+$/i.test(rawImage) ? rawImage : '';
        return {
            key: 'card-' + index,
            order: index,
            id: clampText(raw.id, 80),
            lang: raw.lang === 'ja' ? 'ja' : 'en',
            name,
            localId: clampText(raw.localId, 20),
            image,
            imageOverride: sanitizeImageUrl(raw.imageOverride),
            setId: clampText(raw.setId, 40),
            setName: clampText(raw.setName, 120),
            setReleaseDate: sanitizeReleaseDate(raw.setReleaseDate),
            rarity: clampText(raw.rarity, 60),
            illustrator: clampText(raw.illustrator, 80),
            category: clampText(raw.category, 40),
            types: sanitizeTypes(raw.types),
            hp: sanitizeHp(raw.hp),
            stage: clampText(raw.stage, 30),
            trainerType: clampText(raw.trainerType, 40),
            energyType: clampText(raw.energyType, 40),
            marketPrice: isFinitePrice(raw.marketPrice) ? roundMoney(raw.marketPrice) : null,
            marketVariant: clampText(raw.marketVariant, 50),
            finishes: sanitizeFinishes(raw.finishes),
            overridePrice: isFinitePrice(raw.overridePrice) ? roundMoney(raw.overridePrice) : null
        };
    }

    function parseBinder(payload) {
        let list = null;
        if (Array.isArray(payload)) {
            list = payload;
        } else if (payload && typeof payload === 'object' && Array.isArray(payload.cards)) {
            list = payload.cards;
        }
        if (!list) throw new Error('/assets/binder.json doesn’t contain a cards list, so there’s nothing to show.');
        const out = [];
        for (let i = 0; i < list.length && out.length < MAX_CARDS; i += 1) {
            const card = sanitizeCard(list[i], i);
            if (card) out.push(card);
        }
        return { cards: out };
    }

    // ---------- image preloading (so turns never flash blank) ----------

    function preloadImage(base) {
        if (!base) return Promise.resolve(PLACEHOLDER_IMAGE);
        if (imagePromises.has(base)) return imagePromises.get(base);

        const promise = new Promise((resolve) => {
            const probe = new Image();
            probe.decoding = 'async';

            // Custom image overrides are full image URLs.
            if (isDirectImageUrl(base)) {
                probe.onload = () => {
                    resolvedImages.set(base, probe.src);
                    imageProbes.set(base, probe);
                    resolve(probe.src);
                };
                probe.onerror = () => {
                    resolvedImages.set(base, PLACEHOLDER_IMAGE);
                    resolve(PLACEHOLDER_IMAGE);
                };
                probe.src = base;
                return;
            }

            let index = 0;
            probe.onload = () => {
                resolvedImages.set(base, probe.src);
                imageProbes.set(base, probe);
                resolve(probe.src);
            };
            probe.onerror = () => {
                index += 1;
                if (index < IMAGE_VARIANTS.length) {
                    probe.src = base + '/' + IMAGE_VARIANTS[index];
                } else {
                    resolvedImages.set(base, PLACEHOLDER_IMAGE);
                    resolve(PLACEHOLDER_IMAGE);
                }
            };
            probe.src = base + '/' + IMAGE_VARIANTS[0];
        });

        imagePromises.set(base, promise);
        return promise;
    }

    async function preloadAllImages(onProgress) {
        const bases = [];
        const seen = new Set();
        for (const card of cards) {
            const source = displayImage(card);
            if (source && !seen.has(source)) {
                seen.add(source);
                bases.push(source);
            }
        }
        const total = bases.length;
        let done = 0;
        let next = 0;
        onProgress(0, total);

        const worker = async () => {
            while (true) {
                const slot = next;
                next += 1;
                if (slot >= total) break;
                await preloadImage(bases[slot]);
                done += 1;
                onProgress(done, total);
            }
        };
        await Promise.all(Array.from({ length: Math.min(4, total) }, () => worker()));
    }

    // ---------- summary & status ----------

    function renderSummary() {
        let value = 0;
        let unpriced = 0;
        for (const card of cards) {
            const price = effectivePrice(card);
            if (price != null) value += price;
            else unpriced += 1;
        }
        value = roundMoney(value);

        els.cards.textContent = String(totalCards);
        els.value.textContent = formatMoney(value);

        els.valueNote.textContent = unpriced ? (unpriced + ' unpriced') : 'TCGplayer market values';
        renderDist();
    }

    function renderPlaceholderSummary() {
        els.cards.textContent = '—';
        els.value.textContent = '—';
        els.valueNote.textContent = 'Locked-in card prices';
    }

    function showLoadingStatus(message) {
        els.statusPanel.className = 'vstatus';
        els.statusPanel.replaceChildren(
            h('span', { class: 'vstatus__spinner', 'aria-hidden': 'true' }),
            h('p', { class: 'vstatus__title', text: 'Opening the binder…' }),
            h('p', { class: 'vstatus__text', text: message || 'Fetching /assets/binder.json…' })
        );
    }

    function showErrorStatus(message) {
        els.statusPanel.className = 'vstatus vstatus--error';
        const retry = h('button', { type: 'button', class: 'vbtn', text: 'Try again' });
        retry.addEventListener('click', () => load());
        els.statusPanel.replaceChildren(
            h('span', { class: 'vstatus__icon', 'aria-hidden': 'true', text: '!' }),
            h('p', { class: 'vstatus__title', text: 'Couldn’t open the binder' }),
            h('p', { class: 'vstatus__text', text: message }),
            retry
        );
    }

    function showEmptyStatus() {
        els.statusPanel.className = 'vstatus';
        els.statusPanel.replaceChildren(
            h('span', { class: 'vstatus__icon vstatus__icon--empty', 'aria-hidden': 'true', text: '0' }),
            h('p', { class: 'vstatus__title', text: 'This binder is empty' }),
            h('p', { class: 'vstatus__text', text: 'assets/binder.json loaded fine, but it doesn’t have any cards in it yet.' })
        );
    }

    // ---------- building pages ----------

    function buildPriceBadge(card) {
        const price = effectivePrice(card);
        if (isFinitePrice(price)) {
            return h('span', { class: 'price-badge' },
                h('span', { class: 'price-badge__value', text: formatMoney(price) })
            );
        }
        return h('span', { class: 'price-badge price-badge--none' },
            h('span', { class: 'price-badge__value', text: 'No price' })
        );
    }

    function buildPocket(card) {
        if (!card) {
            return h('div', { class: 'vpocket vpocket--empty', 'aria-hidden': 'true' },
                h('span', { text: 'Empty' })
            );
        }

        const pocket = h('div', { class: 'vpocket vpocket--filled' });
        const img = h('img', { class: 'vsleeve__img', alt: '', decoding: 'sync', draggable: false });
        const source = displayImage(card);
        const src = source ? resolvedImages.get(source) : PLACEHOLDER_IMAGE;
        img.src = src || PLACEHOLDER_IMAGE;

        const sleeve = h('button', {
            type: 'button',
            class: 'vsleeve',
            title: joinItems([card.name, card.setName, priceDescription(card)]),
            'aria-label': 'Inspect ' + card.name + (card.setName ? ' from ' + card.setName : '') + '. ' + priceDescription(card) + '.'
        },
            img,
            buildPriceBadge(card)
        );
        sleeve.addEventListener('click', () => openModal(card.key));

        pocket.append(sleeve);
        return pocket;
    }

    function buildPageElement(pageNumber) {
        const sheet = Math.ceil(pageNumber / 2);
        const sideName = pageNumber % 2 === 1 ? 'Front' : 'Back';
        const el = h('article', {
            class: 'vpage',
            dataset: { page: String(pageNumber) },
            'aria-label': 'Sheet ' + sheet + ' ' + sideName.toLowerCase() + ', page ' + pageNumber
        });
        const grid = h('div', { class: 'vpage__grid' });

        const start = (pageNumber - 1) * PAGE_SIZE;
        for (let slot = 0; slot < PAGE_SIZE; slot += 1) {
            grid.append(buildPocket(cards[start + slot] || null));
        }

        el.append(
            grid,
            h('footer', { class: 'vpage__foot' },
                h('span', { text: 'Page ' + pageNumber })
            )
        );
        return el;
    }

    function getPageEl(pageNumber) {
        const cached = pageCache.get(pageNumber);
        if (cached) {
            // Refresh recency so the pages in view are the last to be evicted.
            pageCache.delete(pageNumber);
            pageCache.set(pageNumber, cached);
            return cached;
        }
        const el = buildPageElement(pageNumber);
        pageCache.set(pageNumber, el);
        if (pageCache.size > PAGE_CACHE_LIMIT) {
            for (const [number, node] of pageCache) {
                if (pageCache.size <= PAGE_CACHE_LIMIT - 2) break;
                if (node !== el && !node.isConnected) pageCache.delete(number);
            }
        }
        return el;
    }

    function getCoverEl() {
        if (coverEl) return coverEl;
        coverEl = h('div', { class: 'vpage vpage--cover', 'aria-label': 'Front cover' });
        return coverEl;
    }

    function getEndEl() {
        if (endEl) return endEl;
        endEl = h('div', { class: 'vpage vpage--end', 'aria-label': 'Back cover' });
        return endEl;
    }

    // Spread k shows the back of sheet k on the left and the front of sheet k+1
    // on the right. Page numbers: sheet s front = 2s-1, back = 2s.
    function leftElFor(k) {
        return k <= 0 ? getCoverEl() : getPageEl(2 * k);
    }

    function rightElFor(k) {
        const pageNumber = 2 * k + 1;
        return pageNumber <= totalPhysicalPages() ? getPageEl(pageNumber) : getEndEl();
    }

    function updateChrome() {
        const ready = els.stage.dataset.state === 'ready';
        if (!ready) {
            els.prev.disabled = true;
            els.next.disabled = true;
            return;
        }
        els.prev.disabled = turning || spread <= 0;
        els.next.disabled = turning || spread >= maxSpread;
    }

    function removeLeaves() {
        els.pages.querySelectorAll('.vleaf').forEach((node) => node.remove());
    }

    function renderSpread(k) {
        cancelTurn();
        queuedTarget = null;
        turnTarget = null;
        spread = clipSpread(k);
        els.left.replaceChildren(leftElFor(spread));
        els.right.replaceChildren(rightElFor(spread));
        updateChrome();
        scheduleNeighbourWarmup();
    }

    function scheduleNeighbourWarmup() {
        if (warmTimer) clearTimeout(warmTimer);
        warmTimer = setTimeout(() => {
            warmTimer = null;
            if (turning || els.stage.dataset.state !== 'ready') return;
            for (const neighbour of [spread - 1, spread + 1]) {
                if (neighbour < 0 || neighbour > maxSpread) continue;
                leftElFor(neighbour);
                rightElFor(neighbour);
            }
        }, 90);
    }

    // ---------- turning sheets ----------

    function cancelTurn() {
        turnId += 1;
        turning = false;
        turnTarget = null;
        els.stage.classList.remove('is-turning');
        removeLeaves();
    }

    function buildLeaf(direction, frontEl, backEl) {
        return h('div', { class: 'vleaf vleaf--' + direction, 'aria-hidden': 'true' },
            h('div', { class: 'vleaf__face vleaf__face--front' }, frontEl),
            h('div', { class: 'vleaf__face vleaf__face--back' }, backEl)
        );
    }

    function runLeaf(leaf, onDone) {
        const myTurn = turnId;
        let done = false;
        let timer = null;

        const finish = () => {
            if (done || myTurn !== turnId) return;
            done = true;
            if (timer) clearTimeout(timer);
            leaf.removeEventListener('animationend', onEnd);
            onDone();
        };
        const onEnd = (event) => {
            if (event.target === leaf) finish();
        };

        // Two frames so the leaf is laid out (and its images decoded) before the
        // rotation begins; otherwise the first frame of the flip can look empty.
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                if (myTurn !== turnId || done) return;
                leaf.addEventListener('animationend', onEnd);
                leaf.classList.add('is-flipping');
                timer = setTimeout(finish, TURN_FALLBACK_MS);
            });
        });
    }

    function turnForward() {
        if (turning || spread >= maxSpread) return;
        const k = spread;
        const target = k + 1;
        const liveRight = els.right.firstElementChild;
        const frontEl = liveRight || rightElFor(k);      // front of sheet k+1 (now on the right)
        const backEl = getPageEl(2 * k + 2);             // back of sheet k+1 (lands on the left)
        const underRightEl = rightElFor(target);         // front of sheet k+2 underneath

        const myTurn = ++turnId;
        turning = true;
        turnTarget = target;
        els.stage.classList.add('is-turning');
        els.right.replaceChildren(underRightEl);
        const leaf = buildLeaf('next', frontEl, backEl);
        els.pages.append(leaf);
        updateChrome();

        runLeaf(leaf, () => {
            if (myTurn !== turnId) return;
            els.left.replaceChildren(backEl);
            leaf.remove();
            turning = false;
            turnTarget = null;
            spread = target;
            els.stage.classList.remove('is-turning');
            updateChrome();
            afterTurn();
        });
    }

    function turnBackward() {
        if (turning || spread <= 0) return;
        const k = spread;
        const target = k - 1;
        const liveLeft = els.left.firstElementChild;
        const frontEl = liveLeft || leftElFor(k);        // back of sheet k (currently on the left)
        const backEl = getPageEl(2 * k - 1);             // front of sheet k (lands on the right)
        const underLeftEl = leftElFor(target);           // back of sheet k-1 underneath

        const myTurn = ++turnId;
        turning = true;
        turnTarget = target;
        els.stage.classList.add('is-turning');
        els.left.replaceChildren(underLeftEl);
        const leaf = buildLeaf('prev', frontEl, backEl);
        els.pages.append(leaf);
        updateChrome();

        runLeaf(leaf, () => {
            if (myTurn !== turnId) return;
            els.right.replaceChildren(backEl);
            leaf.remove();
            turning = false;
            turnTarget = null;
            spread = target;
            els.stage.classList.remove('is-turning');
            updateChrome();
            afterTurn();
        });
    }

    function afterTurn() {
        scheduleNeighbourWarmup();
        if (queuedTarget != null) {
            const nextTarget = clipSpread(queuedTarget);
            queuedTarget = null;
            if (nextTarget !== spread) turnTo(nextTarget);
        }
    }

    // While a sheet is turning, nav keys count from the sheet that is about to
    // land (and then from any already-queued destination), so rapid presses
    // keep stepping instead of repeating the same target.
    function navigationBase() {
        if (!turning) return spread;
        if (queuedTarget != null) return queuedTarget;
        return turnTarget != null ? turnTarget : spread;
    }

    function turnTo(target) {
        const goal = clipSpread(target);
        if (turning) {
            if (turnTarget != null && goal === turnTarget) queuedTarget = null;
            else queuedTarget = goal;
            return;
        }
        if (goal === spread) return;
        if (Math.abs(goal - spread) !== 1 || prefersReducedMotion()) {
            renderSpread(goal);
            return;
        }
        if (goal > spread) turnForward();
        else turnBackward();
    }




    // ---------- price distribution chart ----------
    let distForm = 0; // 0 = bars (log), 1 = curve (log)
    let distScale = null;

    function getCardPrices() {
        const out = [];
        for (const card of cards) {
            const v = effectivePrice(card);
            if (isFinitePrice(v)) out.push(v);
        }
        return out.sort((a,b) => a - b);
    }

    function computeStats(values) {
        if (!values.length) return { mean: 0, median: 0, mode: 0 };
        const sum = values.reduce((a,b) => a + b, 0);
        const mean = sum / values.length;
        const mid = Math.floor(values.length / 2);
        const median = values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
        const freq = new Map();
        for (const v of values) {
            const k = Math.round(v * 100);
            freq.set(k, (freq.get(k) || 0) + 1);
        }
        let modeCents = Math.round(values[0] * 100);
        let modeCount = 0;
        for (const [k, c] of freq.entries()) {
            if (c > modeCount || (c === modeCount && k < modeCents)) { modeCount = c; modeCents = k; }
        }
        let mode = modeCents / 100;
        if (modeCount <= 1 && values.length > 5) {
            const bins = buildHistogramBins(values, 12, true);
            let best = bins[0];
            for (const b of bins) if (b.count > best.count) best = b;
            if (best) mode = Math.sqrt(best.x0 * best.x1); // geometric mean of bin
        }
        return { mean, median, mode };
    }

    function buildHistogramBins(values, binCount, useLog) {
        if (!values.length) return [];
        const max = Math.max.apply(null, values);
        if (max <= 0) return [{ x0: 0, x1: 1, count: values.length }];
        const positives = values.filter(v => v > 0);
        const minPos = positives.length ? Math.min.apply(null, positives) : 0.25;
        const minX = useLog ? Math.max(0.25, Math.floor(minPos * 4) / 4) : 0;
        const bins = [];
        if (useLog) {
            const logMin = Math.log10(minX);
            const logMax = Math.log10(max * 1.02);
            const step = (logMax - logMin) / binCount;
            for (let i = 0; i < binCount; i++) {
                bins.push({ x0: Math.pow(10, logMin + i * step), x1: Math.pow(10, logMin + (i + 1) * step), count: 0 });
            }
        } else {
            const width = (max * 1.02) / binCount || 1;
            for (let i = 0; i < binCount; i++) bins.push({ x0: i * width, x1: (i + 1) * width, count: 0 });
        }
        for (const v of values) {
            let idx = -1;
            for (let i = 0; i < bins.length; i++) {
                if (v >= bins[i].x0 && (v < bins[i].x1 || i === bins.length - 1)) { idx = i; break; }
            }
            if (idx === -1) idx = v < bins[0].x0 ? 0 : bins.length - 1;
            bins[idx].count++;
        }
        return bins;
    }

    function fmtShortMoney(v) {
        if (!isFinite(v)) return '-';
        if (Math.abs(v) >= 1000) return '$' + (v/1000).toFixed(v >= 10000 ? 0 : 1) + 'k';
        if (Math.abs(v) >= 100) return '$' + Math.round(v);
        if (Math.abs(v) >= 10) return '$' + v.toFixed(0);
        if (Math.abs(v) >= 1) return '$' + v.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
        return '$' + v.toFixed(2);
    }

    function fmtTick(v) {
        if (v >= 100) return '$' + Math.round(v);
        if (v >= 1) return '$' + (Math.round(v * 10) / 10).toString().replace(/\.0$/, '');
        return '$' + v.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    }

    function renderDist() {
        if (!els.distChart || !els.distLegend) return;
        const values = getCardPrices();
        if (!values.length) {
            els.distChart.innerHTML = '<div class="dist-empty">No prices</div>';
            els.distLegend.textContent = '';
            return;
        }
        const stats = computeStats(values);
        const mean = stats.mean, median = stats.median, mode = stats.mode;
        els.distLegend.innerHTML =
            '<span class="lg" style="color:#7dd3fc">Mean <b>' + escapeHtml(fmtShortMoney(mean)) + '</b></span>' +
            '<span class="lg" style="color:#fbbf24">Median <b>' + escapeHtml(fmtShortMoney(median)) + '</b></span>' +
            '<span class="lg" style="color:#86efac">Mode <b>' + escapeHtml(fmtShortMoney(mode)) + '</b></span>';

        const w = 460, h = 52, padL = 6, padR = 6, padT = 2, padB = 14;
        const innerW = w - padL - padR;
        const innerH = h - padT - padB;
        const positives = values.filter(v => v > 0);
        const minPos = positives.length ? Math.min.apply(null, positives) : 0.25;
        const minX = Math.max(0.25, Math.floor(minPos * 4) / 4);
        const maxX = Math.max(minX * 10, Math.max.apply(null, values) * 1.05);
        const logMin = Math.log10(minX);
        const logMax = Math.log10(maxX);
        const xFor = (v) => {
            const vv = Math.max(minX, Math.min(maxX, v));
            return padL + ((Math.log10(vv) - logMin) / (logMax - logMin)) * innerW;
        };
        const bins = buildHistogramBins(values, 20, true);
        const maxCount = Math.max.apply(null, bins.map(b => b.count)) || 1;

        // x-axis ticks
        let ticks = '';
        const tickVals = [0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500].filter(v => v >= minX * 0.95 && v <= maxX * 1.05);
        for (const tv of tickVals) {
            const x = xFor(tv);
            ticks += '<line x1="' + x.toFixed(1) + '" y1="' + (padT + innerH) + '" x2="' + x.toFixed(1) + '" y2="' + (padT + innerH + 3) + '" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>';
            ticks += '<text x="' + x.toFixed(1) + '" y="' + (h - 1) + '" text-anchor="middle" font-size="7" fill="rgba(255,255,255,0.45)" font-family="var(--mono,monospace)">' + escapeHtml(fmtTick(tv)) + '</text>';
        }
        // baseline
        ticks += '<line x1="' + padL + '" y1="' + (padT + innerH) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH) + '" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>';

        let body = '';
        if (distForm === 0) {
            const gap = 1;
            for (let i = 0; i < bins.length; i++) {
                const b = bins[i];
                if (b.count === 0) continue;
                const x0 = xFor(b.x0) + gap/2;
                const x1 = xFor(b.x1) - gap/2;
                const bh = (b.count / maxCount) * innerH;
                const y = padT + innerH - bh;
                body += '<rect class="dist-bar" x="' + x0.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, x1 - x0).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1"><title>' + escapeHtml(fmtShortMoney(b.x0) + ' - ' + fmtShortMoney(b.x1) + ': ' + b.count + ' cards') + '</title></rect>';
            }
        } else {
            const pts = bins.map((b) => {
                const mid = Math.sqrt(b.x0 * b.x1);
                const x = xFor(mid);
                const y = padT + innerH - (b.count / maxCount) * innerH;
                return { x, y };
            });
            if (pts.length) {
                let d = 'M ' + pts[0].x.toFixed(1) + ' ' + (padT + innerH).toFixed(1);
                d += ' L ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
                for (let i = 1; i < pts.length; i++) {
                    const px = pts[i-1], cx = pts[i];
                    const mx = (px.x + cx.x) / 2;
                    d += ' C ' + mx.toFixed(1) + ' ' + px.y.toFixed(1) + ', ' + mx.toFixed(1) + ' ' + cx.y.toFixed(1) + ', ' + cx.x.toFixed(1) + ' ' + cx.y.toFixed(1);
                }
                d += ' L ' + pts[pts.length-1].x.toFixed(1) + ' ' + (padT + innerH).toFixed(1) + ' Z';
                let line = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
                for (let i = 1; i < pts.length; i++) {
                    const px = pts[i-1], cx = pts[i];
                    const mx = (px.x + cx.x) / 2;
                    line += ' C ' + mx.toFixed(1) + ' ' + px.y.toFixed(1) + ', ' + mx.toFixed(1) + ' ' + cx.y.toFixed(1) + ', ' + cx.x.toFixed(1) + ' ' + cx.y.toFixed(1);
                }
                body = '<path class="dist-area" d="' + d + '"></path><path class="dist-line" d="' + line + '"></path>';
            }
        }

        // markers (lines + small dots; no overlapping text labels on-chart)
        let marks = '';
        const markerDefs = [
            { v: mean, cls: 'dist-mark--mean', color: '#7dd3fc', label: 'Mean' },
            { v: median, cls: 'dist-mark--median', color: '#fbbf24', label: 'Median' },
            { v: mode, cls: 'dist-mark--mode', color: '#86efac', label: 'Mode' }
        ];
        // sort by x to place staggered labels if needed
        const placed = markerDefs.map(m => ({ ...m, x: xFor(Math.max(minX, Math.min(maxX, m.v))) })).sort((a,b)=>a.x-b.x);
        // stagger labels to avoid collisions
        const labelYs = [];
        for (let i = 0; i < placed.length; i++) {
            let y = padT + 2;
            // if too close to previous label, nudge down (but keep inside chart)
            for (let j = 0; j < i; j++) {
                if (Math.abs(placed[i].x - placed[j].x) < 28 && Math.abs(y - labelYs[j]) < 8) y = labelYs[j] + 8;
            }
            if (y > padT + innerH - 6) y = padT + 2;
            labelYs.push(y);
            const m = placed[i];
            marks += '<line class="dist-mark ' + m.cls + '" x1="' + m.x.toFixed(1) + '" y1="' + padT + '" x2="' + m.x.toFixed(1) + '" y2="' + (padT + innerH) + '" opacity="0.95"/>';
            marks += '<circle cx="' + m.x.toFixed(1) + '" cy="' + (padT + 2) + '" r="2" fill="' + m.color + '"/>';
        }

        distScale = { w: w, h: h, padL: padL, padR: padR, padT: padT, padB: padB, minX: minX, maxX: maxX, logMin: logMin, logMax: logMax, innerW: innerW, innerH: innerH };
        const hover = '<g id="vdist-hover" style="display:none;pointer-events:none">'
            + '<line id="vdist-hover-line" x1="0" y1="' + padT + '" x2="0" y2="' + (padT + innerH) + '" stroke="rgba(255,255,255,0.55)" stroke-width="1" stroke-dasharray="3 3"/>'
            + '<rect id="vdist-hover-bg" x="0" y="1" rx="3" ry="3" width="10" height="12" fill="rgba(6,6,6,0.88)" stroke="rgba(255,255,255,0.18)" stroke-width="0.5"/>'
            + '<text id="vdist-hover-text" x="0" y="10" text-anchor="middle" font-size="8" fill="rgba(255,255,255,0.92)" font-family="var(--mono,monospace)"></text>'
            + '</g>';
        els.distChart.innerHTML = '<svg id="vdist-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true" style="overflow:visible">'
            + '<g class="dist-axis">' + ticks + '</g>'
            + body + marks + hover + '</svg>';
        els.distChart.title = 'Price distribution. Mean ' + formatMoney(mean) + ', Median ' + formatMoney(median) + ', Mode ' + formatMoney(mode) + '. Click to change form.';
    }

    function cycleDistForm() {
        distForm = (distForm + 1) % 2;
        renderDist();
    }

    function distPriceAtClientX(clientX) {
        if (!distScale || !els.distChart) return null;
        const svg = els.distChart.querySelector('svg');
        if (!svg) return null;
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return null;
        const px = (clientX - rect.left) / rect.width * distScale.w;
        const clamped = Math.max(distScale.padL, Math.min(distScale.w - distScale.padR, px));
        const t = (clamped - distScale.padL) / distScale.innerW;
        const logV = distScale.logMin + t * (distScale.logMax - distScale.logMin);
        const price = Math.pow(10, logV);
        return { x: clamped, price: price };
    }

    function showDistHover(clientX) {
        const hit = distPriceAtClientX(clientX);
        const g = els.distChart ? els.distChart.querySelector('#vdist-hover') : null;
        if (!hit || !g || !distScale) { if (g) g.style.display = 'none'; return; }
        g.style.display = '';
        const line = g.querySelector('#vdist-hover-line');
        const text = g.querySelector('#vdist-hover-text');
        const bg = g.querySelector('#vdist-hover-bg');
        const label = formatMoney(hit.price);
        line.setAttribute('x1', hit.x.toFixed(1));
        line.setAttribute('x2', hit.x.toFixed(1));
        text.textContent = label;
        // size bg
        const approxW = Math.max(28, label.length * 4.8 + 8);
        let bx = hit.x - approxW / 2;
        if (bx < 1) bx = 1;
        if (bx + approxW > distScale.w - 1) bx = distScale.w - 1 - approxW;
        bg.setAttribute('x', bx.toFixed(1));
        bg.setAttribute('width', approxW.toFixed(1));
        text.setAttribute('x', (bx + approxW / 2).toFixed(1));
        // also update native title so the mouse "says" the money amount
        els.distChart.title = label;
    }

    function hideDistHover() {
        const g = els.distChart ? els.distChart.querySelector('#vdist-hover') : null;
        if (g) g.style.display = 'none';
        if (els.distChart) {
            els.distChart.title = 'Price distribution. Hover to inspect a price. Click to change form.';
        }
    }
    // ---------- read-only card dialog & full-size card lightbox ----------

    function findCardByKey(key) {
        for (const card of cards) {
            if (card.key === key) return card;
        }
        return null;
    }

    function paintModal(card) {
        const img = els.modalImage;
        img.alt = card.name + ' card' + (card.setName ? ' from ' + card.setName : '');
        const source = displayImage(card);
        img.src = source ? (resolvedImages.get(source) || PLACEHOLDER_IMAGE) : PLACEHOLDER_IMAGE;

        const kickerBits = [];
        if (card.setName) kickerBits.push(card.setName);
        if (card.localId) kickerBits.push(card.localId);
        els.modalKicker.textContent = kickerBits.length ? joinItems(kickerBits) : 'Binder card';
        els.modalTitle.textContent = card.name;

        const subBits = [];
        if (card.rarity) subBits.push(card.rarity);
        if (card.category && card.category.trim().toLowerCase() !== 'pokemon') subBits.push(card.category);
        if (card.illustrator) subBits.push('Illus. ' + card.illustrator);
        els.modalSub.textContent = subBits.length ? joinItems(subBits) : 'Card details';

        const market = isFinitePrice(card.marketPrice) ? card.marketPrice : null;
        const override = isFinitePrice(card.overridePrice) ? card.overridePrice : null;
        const displayPrice = market != null ? market : override;
        els.modalMarket.textContent = displayPrice != null ? formatMoney(displayPrice) : 'No market price';
        els.modalZoom.setAttribute('aria-label', 'View ' + card.name + ' full size');
        els.modalZoom.title = 'View ' + card.name + ' full size';
    }

    function openModal(key) {
        const card = findCardByKey(key);
        if (!card) return;
        modalKey = key;
        paintModal(card);
        document.body.classList.add('is-locked');
        if (typeof els.modal.showModal === 'function') {
            if (!els.modal.open) els.modal.showModal();
        } else {
            els.modal.setAttribute('open', '');
        }
    }

    function closeModal() {
        if (!els.modal.open) return;
        if (els.lightbox.open) closeLightbox();
        if (typeof els.modal.close === 'function') {
            els.modal.close();
        } else {
            els.modal.removeAttribute('open');
            onModalClosed();
        }
    }

    function onModalClosed() {
        modalKey = null;
        if (!els.lightbox.open) document.body.classList.remove('is-locked');
    }

    function paintLightbox(index) {
        const card = cards[index];
        if (!card) return;
        lightboxIndex = index;
        const source = displayImage(card);
        els.lightboxImg.src = source ? (resolvedImages.get(source) || PLACEHOLDER_IMAGE) : PLACEHOLDER_IMAGE;
        els.lightboxImg.alt = card.name + ' card' + (card.setName ? ' from ' + card.setName : '');
        els.lightboxCap.textContent = joinItems([card.name, card.setName, card.localId]);
        modalKey = card.key;
        paintModal(card);
    }

    function openLightbox() {
        if (!cards.length) return;
        let index = lightboxIndex;
        if (modalKey) {
            const card = findCardByKey(modalKey);
            const cardIndex = card ? cards.indexOf(card) : -1;
            if (cardIndex >= 0) index = cardIndex;
        }
        if (index < 0 || index >= cards.length) index = 0;
        paintLightbox(index);
        if (typeof els.lightbox.showModal === 'function') {
            if (!els.lightbox.open) els.lightbox.showModal();
        } else {
            els.lightbox.setAttribute('open', '');
        }
    }

    function closeLightbox() {
        if (!els.lightbox.open) return;
        if (typeof els.lightbox.close === 'function') {
            els.lightbox.close();
        } else {
            els.lightbox.removeAttribute('open');
        }
    }

    function stepLightbox(direction) {
        const total = cards.length;
        if (!total) return;
        const current = lightboxIndex < 0 ? 0 : lightboxIndex;
        paintLightbox((current + direction + total) % total);
    }

    // Spread that shows the page holding the card at this index.
    function spreadForCardIndex(index) {
        const page = Math.floor(index / PAGE_SIZE) + 1;
        return clipSpread(Math.floor(page / 2));
    }

    // After browsing cards in the lightbox, bring the binder to the spread of
    // the card that was last selected.
    function revealSelectedCard() {
        if (els.stage.dataset.state !== 'ready') return;
        if (lightboxIndex < 0 || lightboxIndex >= cards.length) return;
        turnTo(spreadForCardIndex(lightboxIndex));
    }

    // ---------- loading ----------

    async function fetchPayload() {
        let response;
        try {
            response = await fetch(DATA_URL, { cache: 'no-store', headers: { Accept: 'application/json' } });
        } catch (err) {
            throw new Error('Couldn’t reach /assets/binder.json. Check that the file exists and try again.');
        }
        if (!response.ok) {
            throw new Error(response.status === 404
                ? '/assets/binder.json was not found (404).'
                : 'The server answered ' + response.status + ' ' + (response.statusText || '') + ' while loading /assets/binder.json.');
        }
        try {
            return await response.json();
        } catch (err) {
            throw new Error('/assets/binder.json isn’t valid JSON, so it couldn’t be read.');
        }
    }

    function failLoad(message) {
        els.stage.dataset.state = 'error';
        els.left.replaceChildren();
        els.right.replaceChildren();
        els.cards.textContent = '—';
        els.value.textContent = '—';
        els.valueNote.textContent = 'No prices to show';
        showErrorStatus(message || 'Something went wrong while opening the binder.');
        updateChrome();
    }

    async function load() {
        const token = ++loadToken;
        cancelTurn();
        queuedTarget = null;
        els.stage.dataset.state = 'loading';
        renderPlaceholderSummary();
        showLoadingStatus('Fetching /assets/binder.json…');
        updateChrome();

        let payload;
        try {
            payload = await fetchPayload();
        } catch (err) {
            if (token !== loadToken) return;
            failLoad(err && err.message);
            return;
        }
        if (token !== loadToken) return;

        let parsed;
        try {
            parsed = parseBinder(payload);
        } catch (err) {
            if (token !== loadToken) return;
            failLoad(err && err.message);
            return;
        }

        totalCards = parsed.cards.length;
        copyCounts = buildCopyCounts(parsed.cards);
        cards = sortCardList(parsed.cards, sortMode);
        if (els.sort) els.sort.value = sortMode;
        maxSpread = totalCards > 0 ? sheetCount() : 0;
        spread = 0;
        lightboxIndex = -1;
        pageCache.clear();
        coverEl = null;
        endEl = null;

        renderSummary();

        if (!totalCards) {
            els.left.replaceChildren();
            els.right.replaceChildren();
            els.stage.dataset.state = 'empty';
            showEmptyStatus();
            updateChrome();
            return;
        }

        try {
            await preloadAllImages((done, total) => {
                if (token !== loadToken) return;
                if (total > 0) showLoadingStatus('Loading card art ' + done + ' / ' + total + '…');
                else showLoadingStatus('Setting the pockets…');
            });
        } catch (err) {
            // preloadImage never rejects; individual failures fall back to the placeholder.
        }
        if (token !== loadToken) return;

        els.left.replaceChildren();
        els.right.replaceChildren();
        spread = 0;
        els.stage.dataset.state = 'ready';
        renderSpread(0);
    }

    // ---------- events & init ----------

    function onKeydown(event) {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        if (els.stage.dataset.state !== 'ready') return;
        const target = event.target;
        const tagName = target && target.tagName ? target.tagName.toLowerCase() : '';
        if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') return;
        if (target && target.isContentEditable) return;

        if (els.lightbox.open) {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                stepLightbox(-1);
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                stepLightbox(1);
            }
            return;
        }
        if (els.modal.open || document.querySelector('dialog[open]')) return;

        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            turnTo(navigationBase() - 1);
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            turnTo(navigationBase() + 1);
        } else if (event.key === 'Home') {
            event.preventDefault();
            turnTo(0);
        } else if (event.key === 'End') {
            event.preventDefault();
            turnTo(maxSpread);
        }
    }

    function init() {
        els.prev.addEventListener('click', () => turnTo(navigationBase() - 1));
        els.next.addEventListener('click', () => turnTo(navigationBase() + 1));
        if (els.sort) {
            els.sort.value = sortMode;
            els.sort.addEventListener('change', () => applySortMode(els.sort.value));
        }
        if (els.dist) {
            els.dist.addEventListener('click', cycleDistForm);
            els.dist.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycleDistForm(); }
            });
        }
        if (els.distChart) {
            els.distChart.addEventListener('mousemove', (e) => showDistHover(e.clientX));
            els.distChart.addEventListener('mouseleave', hideDistHover);
        }

        els.modalClose.addEventListener('click', closeModal);
        els.modalZoom.addEventListener('click', openLightbox);
        els.modal.addEventListener('close', onModalClosed);
        els.modal.addEventListener('click', (event) => {
            if (event.target === els.modal) closeModal();
        });

        els.lightboxClose.addEventListener('click', closeLightbox);
        els.lightboxPrev.addEventListener('click', () => stepLightbox(-1));
        els.lightboxNext.addEventListener('click', () => stepLightbox(1));
        els.lightbox.addEventListener('click', (event) => {
            if (event.target === els.lightbox || event.target === els.lightboxStage) closeLightbox();
        });
        els.lightbox.addEventListener('close', () => {
            if (!els.modal.open) document.body.classList.remove('is-locked');
            revealSelectedCard();
        });

        document.addEventListener('keydown', onKeydown);
        load();
    }

    init();
})();
