// Projects list. Each project has:
//   name        — project title
//   logo        — logo image path
//   color       — accent color for the title
//   description — text shown under the title (leave '' to hide it)
//   url         — clicking anywhere on the card opens this
//   link        — right-aligned direct link (leave '' to hide it)
//   linkLabel   — text for the right-aligned link
//
// Shared by the projects page and the homepage rotating card, so adding a
// project here makes it show up in both places.
window.projects = [
    {
        name: 'Pokemon Binder',
        logo: '/assets/images/logos/masterball.png',
        color: '#6761AB',
        description: 'A digitalized version of my Pokémon binder. Flip through the pages to see my cards, sorted how I have them in my real binder.',
        url: '/pokemon-binder/',
        link: '/pokemon-binder/',
        linkLabel: '/pokemon-binder/',
    },
    {
        name: 'Icarus Reborn',
        logo: '/assets/images/logos/icarus.png',
        color: '#EA8E17',
        description: 'Icarus Reborn introduces early-game wings that offer fireworks-free flight for players who want easier wings without the end dimension. A vanilla+ type minecraft mod.',
        url: 'https://modrinth.com/mod/icarus-reborn',
        link: 'https://modrinth.com/mod/icarus-reborn',
        linkLabel: 'modrinth.com/mod/icarus-reborn',
    },
    {
        name: 'Iterator',
        logo: '/assets/images/logos/iterator.png',
        color: '#C40039',
        description: 'Iterator - a Rain world themed web app for notes and more (mostly just made to look nice and for aesthetics)',
        url: 'https://github.com/virtuan4-max/iterator',
        link: 'iteratornotes.github.io/',
        linkLabel: 'iteratornotes.github.io/',
    },
    {
        name: 'GhostLink',
        logo: '/assets/images/logos/ghostlink.png',
        color: '#6ecbff',
        description: 'GhostLink is your all‑in‑one cyberpunk personal portal: a portable, customizable, quality‑first web proxy built entirely on the client side',
        url: 'https://github.com/virtuan4-max/ghostlinkhub',
        link: 'https://mathhomeworkhelperthingy.free.nf/',
        linkLabel: 'mathhomeworkhelperthingy.free.nf/',
    }
];
