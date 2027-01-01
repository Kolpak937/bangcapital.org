import { mount } from './field.js';
import { glass } from './glass.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const PALETTE = {
  dark: { bg: '#15171A', lo: '#3B4148', mid: '#A9B0B7', hi: '#FFFFFF', accent: '#D0AC72' },
  light: { bg: '#E3E5E6', lo: '#14181C', mid: '#5A636C', hi: '#AEB6BD', accent: '#8A2F2B' }
};

/* theme: the device decides until the visitor does */
const system = matchMedia('(prefers-color-scheme: light)');
const saved = () => { try { return localStorage.getItem('bang-theme'); } catch { return null; } };
let theme = root.dataset.theme || 'dark', field = null;
function setTheme(t) {
  theme = t; root.dataset.theme = t;
  $('meta[name=theme-color]').content = PALETTE[t].bg;
  $('#theme').setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  if (field) field.colors(PALETTE[t]);
}
$('#theme').addEventListener('click', () => { const t = theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('bang-theme', t); } catch { /* private mode */ } setTheme(t); });
system.addEventListener('change', () => { if (!saved()) setTheme(system.matches ? 'light' : 'dark'); });

/* the pinned story: scrolling moves through the tree and the four directions */
const story = $('#story'), panels = $$('.panel'), tabs = $$('.tabs a'), marks = $$('.mark');
const nav = $('#nav'), links = $$('a', nav), pill = $('.pill'), later = [$('#approach'), $('#contact')];
let here = -1;
/* the highlight in the side menu slides to the section on screen */
function mark(i) {
  if (i === here) return; here = i;
  links.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  pill.style.opacity = i < 0 ? 0 : 1;
  slide();
}
/* it stretches on the way, like a drop */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let drop = null;
function slide(jump) {
  if (here < 0) { drop = null; return; }
  const y = links[here].offsetTop, to = `translateY(${y}px)`, was = drop; drop = y; pill.style.transform = to;
  if (jump || was === null || was === y || calm.matches) return;
  pill.animate([{ transform: `translateY(${was}px)` }, { transform: `translateY(${(was + y) / 2}px) scale(.86,${1 + Math.min(.6, Math.abs(y - was) / 130)})`, offset: .4 }, { transform: `${to} scale(1.05,.94)`, offset: .75 }, { transform: to }], { duration: 520, easing: 'ease-out' });
}
let at = 0;
function place() {
  const r = story.getBoundingClientRect(), step = marks[1].offsetTop - marks[0].offsetTop;
  const i = Math.max(0, Math.min(marks.length - 1, Math.round(-r.top / step)));
  root.classList.toggle('past', r.bottom < innerHeight * .5);
  const end = innerHeight + scrollY > root.scrollHeight - 4, low = later.map((e) => e.getBoundingClientRect().top < innerHeight * .5);
  mark(low[1] || end ? 5 : low[0] ? 4 : i - 1);
  if (i === at) return; at = i; paint();
}
function paint() {
  panels.forEach((p, i) => { p.classList.toggle('on', i === at); p.inert = i !== at; });
  tabs.forEach((t, i) => { if (i + 1 === at) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
  if (field) field.show(at);
}
let queued = false;
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; place(); }); } }, { passive: true });
addEventListener('resize', () => { slide(true); place(); });

/* the side menu: folds to icons on wide screens, slides in as a drawer on the others */
const menu = $('#menu'), wide = matchMedia('(min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1)');
const behind = [$('.skip'), $('main'), $('.foot')];
const label = () => {
  const open = wide.matches ? !root.classList.contains('mini') : root.classList.contains('menu-open');
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', wide.matches ? (open ? 'Fold menu' : 'Unfold menu') : open ? 'Close menu' : 'Open menu');
};
const drawer = (open) => { root.classList.toggle('menu-open', open); behind.forEach((e) => { e.inert = open; }); label(); };
menu.addEventListener('click', (e) => {
  if (wide.matches) { root.classList.toggle('mini'); label(); if (calm.matches) lens(); return; }
  const open = !root.classList.contains('menu-open'); drawer(open);
  /* keyboard users go straight to the first item; a tap leaves no focus ring */
  if (open && !e.detail) links[0].focus({ preventScroll: true });
});
nav.addEventListener('click', (e) => { if (e.target.closest('a') && !wide.matches) drawer(false); });
$('#scrim').addEventListener('click', () => drawer(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { drawer(false); menu.focus(); } });
wide.addEventListener('change', () => { drawer(false); slide(true); lens(); });
label();
const lens = glass(nav, () => wide.matches);

/* the privacy notice opens when someone links to it */
const openPrivacy = () => { if (location.hash === '#privacy') { const d = $('#privacy'); d.open = true; d.scrollIntoView(); } };
addEventListener('hashchange', openPrivacy);
$$('a[href="#privacy"]').forEach((a) => a.addEventListener('click', () => { $('#privacy').open = true; }));

/* the footer year follows the calendar; the one in the page is for visitors without scripts */
$('#year').textContent = Math.max(2027, new Date().getFullYear());

const copy = $('#copy');
copy.addEventListener('click', async () => {
  const label = 'Copy address';
  try { await navigator.clipboard.writeText(copy.dataset.mail); copy.textContent = 'Address copied'; } catch { copy.textContent = copy.dataset.mail; }
  setTimeout(() => { copy.textContent = label; }, 2400);
});

setTheme(theme);
paint(); place(); openPrivacy();
try { field = mount($('#field'), { view: $('.view'), colors: PALETTE[theme], onLost: () => root.classList.add('flat') }); } catch (e) { console.warn(e); }
if (field) { root.classList.add('live'); field.show(at); } else root.classList.add('flat');
if (new URLSearchParams(location.search).has('debug')) window.__field = field;
