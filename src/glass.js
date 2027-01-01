/* Bends the picture at the rim of the glass, the way a thick lens does.
   Only Chromium can run an SVG filter on a backdrop; other browsers keep the blur from the stylesheet. */
const NS = 'http://www.w3.org/2000/svg';
const able = /Chrome\//.test(navigator.userAgent) && window.CSS && CSS.supports('backdrop-filter', 'url(#a)');
let host;
function lens(w, h, r, id) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), bevel = 22;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + .5 - w / 2, py = y + .5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r;
    const ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.hypot(ax, ay), depth = r - l - Math.min(Math.max(qx, qy), 0);
    const k = Math.max(0, 1 - Math.max(depth, 0) / bevel) ** 2;
    const nx = l ? ax / l * Math.sign(px) : qx > qy ? Math.sign(px) : 0, ny = l ? ay / l * Math.sign(py) : qx > qy ? 0 : Math.sign(py);
    im.data.set([128 - nx * k * 127, 128 - ny * k * 127, 128, 255], (y * w + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const make = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  if (!host) { host = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, document.body); }
  const f = make('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, host);
  make('feImage', { href: c.toDataURL(), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, f);
  make('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 2.2, result: 'soft' }, f);
  make('feDisplacementMap', { in: 'soft', in2: 'map', scale: 76, xChannelSelector: 'R', yChannelSelector: 'G' }, f);
  return `url(#${id}) saturate(1.7)`;
}
/* one lens for each resting size; while the capsule opens or folds it is plain frosted glass */
const made = {};
export function glass(el, on) {
  if (!able) return () => {};
  const fit = () => {
    if (!on()) { el.style.removeProperty('--lens'); return; }
    const w = el.offsetWidth, h = el.offsetHeight, k = `lens-${w}-${h}`;
    made[k] = made[k] || lens(w, h, 32, k); el.style.setProperty('--lens', made[k]);
  };
  el.addEventListener('transitionrun', (e) => { if (e.target === el && e.propertyName === 'width') el.style.removeProperty('--lens'); });
  el.addEventListener('transitionend', (e) => { if (e.target === el && e.propertyName === 'width') fit(); });
  fit(); return fit;
}
