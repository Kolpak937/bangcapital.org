import { mount } from './field.js';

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
let at = 0;
function place() {
  const r = story.getBoundingClientRect(), step = marks[1].offsetTop - marks[0].offsetTop;
  const i = Math.max(0, Math.min(marks.length - 1, Math.round(-r.top / step)));
  root.classList.toggle('past', r.bottom < innerHeight * .5);
  if (i === at) return; at = i; paint();
}
function paint() {
  panels.forEach((p, i) => { p.classList.toggle('on', i === at); p.inert = i !== at; });
  tabs.forEach((t, i) => { if (i + 1 === at) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
  if (field) field.show(at);
}
let queued = false;
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; place(); }); } }, { passive: true });
addEventListener('resize', place);

/* phone menu */
const menu = $('#menu'), nav = $('#nav');
const toggle = (open) => { root.classList.toggle('menu-open', open); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
menu.addEventListener('click', () => toggle(!root.classList.contains('menu-open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { toggle(false); menu.focus(); } });

/* the privacy notice opens when someone links to it */
const openPrivacy = () => { if (location.hash === '#privacy') { const d = $('#privacy'); d.open = true; d.scrollIntoView(); } };
addEventListener('hashchange', openPrivacy);
$$('a[href="#privacy"]').forEach((a) => a.addEventListener('click', () => { $('#privacy').open = true; }));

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
