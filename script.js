//todo
// finish projects page and make writing page

// --- Document + ---
//ids
const quote = document.getElementById("quote");
const logoname = document.getElementById("card1label2");
const logo = document.getElementById("rotatelogo");
const musictext = document.getElementById("musictext");
const rstat = document.getElementById("rstat");
const musicnote = document.getElementById("musicnote")

//audio
const sleepingcity = new Audio("/assets/audio/sleepingcity.mp3")
const crawling = new Audio("/assets/audio/Crawling.mp3")
const instincts = new Audio("/assets/audio/instincts.mp3")
const beanie = new Audio("/assets/audio/Beanie.mp3")
const selfaware = new Audio("/assets/audio/Tempercity-selfaware.mp3")
//listeners
musicnote.addEventListener('click', togglemusic);
musicnote.title = 'Click to mute/unmute';
musictext.style.cursor = 'pointer';
musictext.title = 'Click to change song';
musictext.addEventListener('click', () => {
    if (!musictoggle) {
        musictoggle = true;
        musicnote.style.filter = "grayscale(0%)";
        songpool.forEach(([, audio]) => { audio.volume = setvolume; });
        const [, audio] = songpool[currentsong];
        if (audio.paused) {
            playsong(currentsong);
        }
    } else {
        nextsong();
    }
});

// --- Variables ---
//lists
// Rotating project card: built from the shared project list (/assets/projects.js)
// so every project on the projects page appears here too.
const logos = (Array.isArray(window.projects) ? window.projects : [])
    .filter(project => project && project.name && project.logo)
    .map(project => [project.name, project.logo, project.color || "#ffffff"]);
const quotes = [
    '"Echo chambers create the most noise. Even an empty cave creates more noise than a crowd." - Dihtachi', 
    '"Soul is a metaphor." - Dihtachi', 
    '"You don\'t have to be a genius to be a genius." - Dihtachi', 
    '"Give a man everything and he will burn it to the ground. Give a man nothing and he will build to the sky." - Dihtachi', 
    '"Only by looking at the mask can you see what\'s underneath." - Dihtachi', 
    '"If you stare into a mirror long enough, you won\'t see yourself anymore." - Dihtachi',
    '"A mule that spends its whole life fighting with donkeys will never realize it\'s descended from horses." - Dihtachi',
    '"I feel my mind deteriorating. Slowly, subtly, and possibly not at all." - Dihtachi',
    '"Smell the dandelions" - Dihtachi'
];
const chillsongs = [
    ["\u00A0• Sleeping City - Ez Tunz\u00A0• Sleeping City - Ez Tunz", sleepingcity],
    ["\u00A0•  Beanie - Chezile\u00A0• Beanie - Chezile", beanie],
    ["\u00A0•  Self Aware - Temper City\u00A0• Self Aware - Temper City", selfaware],
]
const othersongs = [
    ["\u00A0• Crawling - Linkin Park\u00A0• Crawling - Linkin Park", crawling],
    ["\u00A0• Instincts - Cal Scruby\u00A0• Instincts - Cal Scruby", instincts],
]

//state
const setvolume = 0.1
let rotatespeed = 30;
let currentlogo = Math.floor(Math.random() * logos.length);
quote.textContent = quotes[Math.floor(Math.random() * quotes.length)];
let musictoggle = false;

[...chillsongs, ...othersongs].forEach(([, audio]) => {
    audio.volume = 0;
});
// --- Functions ---
//projects rotating
if (logos.length) {
    logo.src = logos[currentlogo][1];
    logoname.textContent = logos[currentlogo][0]
    logoname.style.color = logos[currentlogo][2]
}

function rotatelogos(current) {
    if (logos.length < 2) return;
    selection = logos.toSpliced(current, 1);
    let item = Math.floor(Math.random() * selection.length);

    const preload = new Image();
    preload.src = selection[item][1];

    logo.style.opacity = 0;
    logoname.style.opacity = 0;

    setTimeout(() => {
        logoname.style.transition = 'none';
        logoname.style.color = selection[item][2];
        logoname.textContent = selection[item][0];
        logo.src = selection[item][1]; 
        currentlogo = logos.findIndex(l => l[0] === selection[item][0]);

        logoname.offsetHeight; 
        logoname.style.transition = '';
        logo.style.opacity = 1;
        logoname.style.opacity = 1;
    }, 1500);
}

setInterval(() => {
    rotatelogos(currentlogo);
}, rotatespeed * 1000);

//location & rls
const rlsStart = new Date('2025-12-05T15:56:00');
let rlsShowYears = true;

function updaterls() {
    const totalSeconds = Math.max(0, Math.floor((Date.now() - rlsStart.getTime()) / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (rlsShowYears) {
        const years = Math.floor(days / 365);
        const remainingDays = days % 365;
        rstat.textContent = `/Ayanna/ ${years}y ${remainingDays}d ${hours}h ${minutes}m ${seconds}s`;
    } else {
        rstat.textContent = `/Ayanna/ ${days}d ${hours}h ${minutes}m ${seconds}s`;
    }
}

function togglerls() {
    rlsShowYears = !rlsShowYears;
    updaterls();
}

rstat.addEventListener('click', togglerls);
rstat.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        togglerls();
    }
});

updaterls();
setInterval(() => {
    updaterls();
}, 1000);

//music

let songpool = []
const hour = new Date().getHours();
if (hour >= 8 && hour < 20) {
    songpool = othersongs;
} else {
    songpool = chillsongs
}

let currentsong = Math.floor(Math.random() * songpool.length);

function playsong(index) {
    songpool.forEach(([, audio]) => { audio.pause(); audio.currentTime = 0; audio.onended = null; });

    currentsong = index;
    const [text, audio] = songpool[index];
    musictext.textContent = text;
    audio.volume = musictoggle ? setvolume : 0;
    audio.play().catch(() => {});

    audio.onended = () => {
        const selection = songpool.length > 1 ? songpool.map((_, i) => i).filter(i => i !== index): [index];
        currentsong = selection[Math.floor(Math.random() * selection.length)];
        playsong(currentsong);
    };
}

function nextsong() {
    if (!songpool.length) return;
    const selection = songpool.length > 1 ? songpool.map((_, i) => i).filter(i => i !== currentsong) : [currentsong];
    currentsong = selection[Math.floor(Math.random() * selection.length)];
    musictoggle = true;
    musicnote.style.filter = "grayscale(0%)";
    playsong(currentsong);
}

playsong(currentsong)

function togglemusic() {
    if (musictoggle === false) {
        musictoggle = true;
        musicnote.style.filter = "grayscale(0%)";
        songpool.forEach(([, audio]) => { audio.volume = setvolume; });
        const [, audio] = songpool[currentsong];
        if (audio.paused) {
            playsong(currentsong);
        }
    } else {
        musictoggle = false;
        musicnote.style.filter = "grayscale(100%)";
        songpool.forEach(([, audio]) => { audio.volume = 0; });
    }
}

// Avatar easter egg: double-click the avatar to swap to a 3D Minecraft player
// model using assets/images/skin.png. Double-click again to go back.
// Single-click while the model is shown cycles through animations.
const pfpWrap = document.getElementById('pfp-wrap');
const pfpImg = document.getElementById('pfp');
const pfpModel = document.getElementById('pfp-model');
let skinViewer = null;
let showingModel = false;
let clickTimer = null;
let animationIndex = 1; // start on Walking
let pointerDownPos = null;

const skinAnimations = [
    { name: 'Idle',    make: () => new skinview3d.IdleAnimation(),    speed: 0.7 },
    { name: 'Walking', make: () => new skinview3d.WalkingAnimation(), speed: 0.7 },
    { name: 'Running', make: () => new skinview3d.RunningAnimation(), speed: 0.7 },
    { name: 'Flying',  make: () => new skinview3d.FlyingAnimation(),  speed: 0.7 },
    { name: 'Crouch',  make: () => new skinview3d.CrouchAnimation(),  speed: 0.7 },
    { name: 'Wave',    make: () => new skinview3d.WaveAnimation(),    speed: 0.7 },
    { name: 'Hit',     make: () => new skinview3d.HitAnimation(),     speed: 0.7 },
];

function applySkinAnimation(index) {
    if (!skinViewer || !window.skinview3d) return;
    animationIndex = ((index % skinAnimations.length) + skinAnimations.length) % skinAnimations.length;
    const anim = skinAnimations[animationIndex];
    try {
        skinViewer.animation = anim.make();
        if (skinViewer.animation) skinViewer.animation.speed = anim.speed;
    } catch (err) {
        console.warn('Could not apply animation:', anim.name, err);
    }
}

function cycleSkinAnimation() {
    if (!showingModel || !skinViewer) return;
    applySkinAnimation(animationIndex + 1);
}

function sizeSkinViewer() {
    if (!skinViewer || !pfpWrap) return;
    const base = Math.min(pfpWrap.offsetWidth, pfpWrap.offsetHeight);
    const scale = showingModel ? 1.25 : 1;
    const dpr = window.devicePixelRatio || 1;
    const size = Math.max(64, Math.floor(base * scale * dpr));
    skinViewer.pixelRatio = dpr;
    skinViewer.width = size;
    skinViewer.height = size;
}

async function showSkinModel() {
    if (!pfpWrap || !pfpImg || !pfpModel) return;
    if (!window.skinview3d) {
        console.warn('skinview3d failed to load.');
        return;
    }

    if (!skinViewer) {
        skinViewer = new skinview3d.SkinViewer({
            canvas: pfpModel,
            width: 300,
            height: 300,
            skin: '/assets/images/skin.png'
        });
        skinViewer.pixelRatio = window.devicePixelRatio || 1;
        skinViewer.autoRotate = true;
        skinViewer.autoRotateSpeed = 0.6;
        skinViewer.zoom = 0.72;
        skinViewer.fov = 45;
        // Start with walking; click to cycle animations.
        applySkinAnimation(animationIndex);
        skinViewer.playerObject.rotation.y = -0.35;
        sizeSkinViewer();
        window.addEventListener('resize', sizeSkinViewer);
    } else if (skinViewer.animation && typeof skinViewer.animation.paused === 'boolean') {
        skinViewer.animation.paused = false;
    }

    pfpImg.hidden = true;
    pfpModel.hidden = false;
    pfpWrap.classList.add('is-model');
    pfpWrap.title = 'Click to change animation, Double-click to go back';
    showingModel = true;
    sizeSkinViewer();
}

function showAvatarImage() {
    if (!pfpImg || !pfpModel || !pfpWrap) return;
    if (skinViewer && skinViewer.animation && typeof skinViewer.animation.paused === 'boolean') {
        skinViewer.animation.paused = true;
    }
    pfpModel.hidden = true;
    pfpImg.hidden = false;
    pfpWrap.classList.remove('is-model');
    pfpWrap.title = 'Double-click me';
    showingModel = false;
}

if (pfpWrap) {
    pfpWrap.addEventListener('pointerdown', (event) => {
        pointerDownPos = { x: event.clientX, y: event.clientY };
    });

    pfpWrap.addEventListener('click', (event) => {
        if (!showingModel) return;
        // Ignore drags (orbit controls).
        if (pointerDownPos) {
            const dx = event.clientX - pointerDownPos.x;
            const dy = event.clientY - pointerDownPos.y;
            if (Math.hypot(dx, dy) > 6) return;
        }
        // Delay so a double-click can cancel the cycle.
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => {
            cycleSkinAnimation();
        }, 230);
    });

    pfpWrap.addEventListener('dblclick', (event) => {
        event.preventDefault();
        clearTimeout(clickTimer);
        if (showingModel) {
            showAvatarImage();
        } else {
            showSkinModel();
        }
    });
}
