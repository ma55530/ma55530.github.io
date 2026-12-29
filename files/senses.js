// "Senses": the Étretat painting at the page edge turns into pixels, then into
// numbers (0–255), like a model would see it. The border between the three
// drifts slowly and follows the mouse. Only on pages with body-classes: home-artwork.
// Without JS the still painting (body.home-artwork::before in styles.scss) stays.
(() => {
  const body = document.body;
  if (!body.classList.contains('home-artwork')) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Same files as files/art-preload.html, so the browser downloads one image, not two.
  const ART = innerWidth >= 1200 ? '/files/etretat-1800.webp' : '/files/etretat-1400.webp';

  const cv = document.createElement('canvas');
  cv.id = 'senses-canvas'; cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  const img = new Image();
  const font = document.fonts.load('10px "JetBrains Mono"').catch(() => 0);
  img.onload = () => font.then(start);
  img.src = ART;

  let W, H, dpr, cell, cols, rows, layers, state, noise, fx, mouse = null;

  function setup() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return false;
    dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr;
    cell = W < 520 ? 12 : 14; cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
    const mk = () => { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; return o; };

    // Layer 0: the painting. The --art-* values in styles.scss say which part this page shows.
    const css = getComputedStyle(body), num = name => parseFloat(css.getPropertyValue(name));
    const paint = mk(), pc = paint.getContext('2d');
    const k = Math.max(W / img.width, H / img.height) * num('--art-zoom') * dpr, dw = img.width * k, dh = img.height * k;
    const dx = Math.min((cv.width - dw) * num('--art-x') + num('--art-shift') * dpr, cv.width * .27);   // .27: nothing shows left of this
    pc.drawImage(img, dx, (cv.height - dh) * num('--art-y'), dw, dh);

    // One colour per cell.
    const small = document.createElement('canvas'); small.width = cols; small.height = rows;
    const sc = small.getContext('2d', { willReadFrequently: true });
    sc.drawImage(paint, 0, 0, cols * cell * dpr, rows * cell * dpr, 0, 0, cols, rows);
    const p = sc.getImageData(0, 0, cols, rows).data;

    // Layer 1: pixels. Layer 2: each pixel's brightness as a number.
    const pix = mk(), xc = pix.getContext('2d'), nums = mk(), nc = nums.getContext('2d');
    xc.fillStyle = nc.fillStyle = '#fdfcf9'; xc.fillRect(0, 0, cv.width, cv.height); nc.fillRect(0, 0, cv.width, cv.height);
    nc.font = `${cell * .43 * dpr}px "JetBrains Mono", monospace`; nc.textAlign = 'center'; nc.textBaseline = 'middle';
    const s = cell * dpr;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = (j * cols + i) * 4, R = p[q], G = p[q + 1], B = p[q + 2];
      xc.fillStyle = `rgb(${R},${G},${B})`; xc.fillRect(i * s, j * s, s - dpr, s - dpr);
      nc.fillStyle = `rgba(${R},${G},${B},.2)`; nc.fillRect(i * s, j * s, s - dpr, s - dpr);
      nc.fillStyle = `rgb(${R * .62 | 0},${G * .62 | 0},${B * .62 | 0})`;
      nc.fillText(Math.round(.3 * R + .59 * G + .11 * B), i * s + s / 2, j * s + s / 2 + dpr * .5);
    }
    layers = [paint, pix, nums];
    state = new Int8Array(cols * rows).fill(-1);   // which layer each cell shows now
    noise = Float32Array.from({ length: cols * rows }, Math.random);
    fx = W * .5;
    return true;
  }

  // Only cells that change layer are redrawn.
  function draw(t) {
    const wide = innerWidth >= 1200;   // desktop: keep the numbers right of the text column
    const want = mouse === null ? W * (wide ? .6 : .45) + W * .11 * Math.sin(t * .00022) : mouse;
    fx += (want - fx) * .07;
    const s = cell * dpr;
    for (let j = 0; j < rows; j++) {
      const front = fx + Math.sin(j * cell * .011 + t * .0004) * W * .08 + Math.sin(j * cell * .029 - t * .0006) * W * .03;
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i, d = (i * cell - front) / cell + (noise[k] - .5) * 5;
        const v = d > 2.4 ? 0 : d > -1.2 ? 1 : 2;   // right: paint, middle: pixels, left: numbers
        if (v !== state[k]) { state[k] = v; ctx.drawImage(layers[v], i * s, j * s, s, s, i * s, j * s, s, s); }
      }
    }
  }

  function start() {
    body.prepend(cv);
    if (!setup()) { cv.remove(); return; }
    draw(0);
    body.classList.add('has-senses');   // hides the still painting
    if (!still) {
      let last = 0;
      const loop = t => {
        requestAnimationFrame(loop);
        if (document.hidden || scrollY > H + 200 || t - last < 45) return;   // ~20 fps, only while visible
        last = t; draw(t);
      };
      requestAnimationFrame(loop);
      addEventListener('pointermove', e => {
        const b = cv.getBoundingClientRect();
        mouse = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom ? e.clientX - b.left : null;
      });
    }
    let timer, lastW = innerWidth;
    addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; setup() && draw(performance.now()); } }, 250);
    });
  }
})();
