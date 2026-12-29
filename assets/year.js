// Keeps every "@dihtachi, <year>" footer current without manual edits.
document.querySelectorAll("[data-year]").forEach(el => {
    el.textContent = new Date().getFullYear();
});
