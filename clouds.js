// --- Clouds ---
const cloudcanvas = document.getElementById('cloud-canvas');
const ctx = cloudcanvas.getContext('2d');

cloudcanvas.width = window.innerWidth;
cloudcanvas.height = window.innerHeight;

window.addEventListener('resize', () => {
    cloudcanvas.width = window.innerWidth;
    cloudcanvas.height = window.innerHeight;
    initclouds();
});

const cloudimg = new Image();
cloudimg.src = '/assets/images/cloud.png';

const lanecount = 14;
const cloudsperlane = 3;
const clouds = [];


function randombetween(a, b) {
    return a + Math.random() * (b - a);
}

function initclouds() {
    clouds.length = 0;
    if (!cloudimg.complete || !cloudimg.naturalWidth) return;

    const aspectratio = cloudimg.naturalHeight / cloudimg.naturalWidth;
    const laneheight = cloudcanvas.height / lanecount;

    for (let i = 0; i < lanecount; i++) {
        const laney = i * laneheight;

        const laneoffset = randombetween(0, cloudcanvas.width);

        for (let j = 0; j < cloudsperlane; j++) {
            const size = randombetween(55, 250);
            const t = (size - 55) / (250 - 55); 
            const speed = 0.08 + t * 0.42 + randombetween(-0.02, 0.02);

            const cloudh = size * aspectratio;
            const y = laney + (laneheight - cloudh) / 2 + randombetween(-6, 6);
            const totalwidth = cloudcanvas.width + size;

            const slotwidth = totalwidth / cloudsperlane;
            const jitter = randombetween(-slotwidth * 0.2, slotwidth * 0.2);
            const phase = (laneoffset + slotwidth * j + jitter + totalwidth) % totalwidth;

            clouds.push({ phase, totalwidth, y, size, cloudh, speed });
        }
    }

    clouds.sort((a, b) => a.size - b.size);
}

function drawclouds() {
    ctx.clearRect(0, 0, cloudcanvas.width, cloudcanvas.height);

    if (!cloudimg.complete || !cloudimg.naturalWidth) {
        requestAnimationFrame(drawclouds);
        return;
    }

    for (const cloud of clouds) {
        cloud.phase = (cloud.phase + cloud.speed) % cloud.totalwidth;
        const x = cloud.phase - cloud.size;
        ctx.drawImage(cloudimg, x, cloud.y, cloud.size, cloud.cloudh);
    }

    requestAnimationFrame(drawclouds);
}




//initialization
cloudimg.onload = () => {
    initclouds();
    drawclouds();
};

drawclouds();