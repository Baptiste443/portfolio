import * as THREE from 'three';
import { profile, sections } from './data.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

/* ═══════════════════ Fond 3D : nappes de lumière + poussières ═══════════════════ */
const canvas = $('bg');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
camera.position.set(0, 1.2, 9);

const U = {
  uTime: { value: 0 },
  uAccent: { value: new THREE.Color('#2f7bff') },
  uFade: { value: 0 },
  uPx: { value: 1 },
};

function sheet(seed, y, alpha) {
  const geo = new THREE.PlaneGeometry(46, 18, 220, 90);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uSeed: { value: seed }, uAlpha: { value: alpha } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime, uSeed;
      varying vec3 vN; varying vec3 vView; varying vec2 vP; varying float vH;
      float h(vec2 p){
        float t = uTime * 0.32 + uSeed * 10.0;
        return sin(p.x * 0.28 + t) * 1.15
             + sin(p.x * 0.62 - t * 0.8 + p.y * 0.35 + uSeed) * 0.45
             + sin(p.y * 0.55 + t * 1.1) * 0.35
             + sin((p.x + p.y) * 1.3 + t * 1.6) * 0.08;
      }
      void main(){
        vec2 p = position.xy;
        float e = 0.08;
        float z = h(p);
        vec3 dx = vec3(e, 0.0, h(p + vec2(e, 0.0)) - z);
        vec3 dy = vec3(0.0, e, h(p + vec2(0.0, e)) - z);
        vec3 n = normalize(cross(dx, dy));
        vec4 mv = modelViewMatrix * vec4(p, z, 1.0);
        vN = normalize(normalMatrix * n);
        vView = -mv.xyz; vP = p; vH = z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAlpha, uFade; uniform vec3 uAccent;
      varying vec3 vN; varying vec3 vView; varying vec2 vP; varying float vH;
      void main(){
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.6);
        float sheen = pow(abs(sin(vP.x * 0.9 + vH * 2.4 + uTime * 0.25)), 60.0);
        float lines = pow(abs(sin(vP.y * 7.0 + vH * 1.5)), 90.0) * 0.35;
        vec3 base = mix(vec3(0.20, 0.45, 1.0), uAccent, 0.35);
        vec3 col = base * (0.25 + fres * 1.4) + vec3(0.85, 0.93, 1.0) * (sheen * 0.55 + lines);
        float edge = smoothstep(9.0, 3.0, abs(vP.y)) * smoothstep(23.0, 14.0, abs(vP.x));
        gl_FragColor = vec4(col, (0.05 + fres * 0.55 + sheen * 0.4 + lines) * uAlpha * edge * uFade);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -1.25;
  m.position.y = y;
  scene.add(m);
  return m;
}
sheet(0.0, -1.6, 0.9);
sheet(0.37, -2.3, 0.55);
sheet(0.71, -1.0, 0.35);

const N = 520;
const pos = new Float32Array(N * 3), sd = new Float32Array(N);
for (let i = 0; i < N; i++) {
  pos[i * 3] = (Math.random() - 0.5) * 30;
  pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
  pos[i * 3 + 2] = -Math.random() * 18 + 4;
  sd[i] = Math.random();
}
const pg = new THREE.BufferGeometry();
pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
scene.add(new THREE.Points(pg, new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    attribute float seed; uniform float uTime, uPx; varying float vA;
    void main(){
      vec3 p = position;
      p.x += sin(uTime * 0.08 + seed * 30.0) * 1.2 + uTime * (0.05 + seed * 0.12);
      p.x = mod(p.x + 15.0, 30.0) - 15.0;
      p.y += sin(uTime * 0.2 + seed * 12.0) * 0.4;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float big = step(0.93, seed);
      gl_PointSize = (2.0 + big * 26.0 * seed) * uPx * (8.0 / -mv.z);
      vA = (0.3 + 0.35 * sin(uTime * (0.6 + seed) + seed * 40.0) + 0.35) * (big > 0.5 ? 0.25 : 0.8);
    }`,
  fragmentShader: /* glsl */`
    precision mediump float; varying float vA; uniform float uFade;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vec4(0.78, 0.9, 1.0, smoothstep(0.5, 0.0, d) * vA * uFade);
    }`,
})));

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 700 ? 70 : 55;
  camera.updateProjectionMatrix();
  U.uPx.value = dpr;
}
addEventListener('resize', resize);
resize();

const accentTarget = new THREE.Color('#2f7bff');
const look = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => { look.tx = (e.clientX / innerWidth - 0.5); look.ty = (e.clientY / innerHeight - 0.5); });
const clock = new THREE.Clock();
let t = 0, fadeTarget = 0;
(function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!reduced) t += dt;
  U.uTime.value = t;
  U.uFade.value += (fadeTarget - U.uFade.value) * Math.min(1, dt * 1.6);
  U.uAccent.value.lerp(accentTarget, Math.min(1, dt * 2.5));
  look.x += (look.tx - look.x) * dt * 2; look.y += (look.ty - look.y) * dt * 2;
  camera.position.x = look.x * (reduced ? 0 : 0.8);
  camera.position.y = 1.2 - look.y * (reduced ? 0 : 0.4);
  camera.lookAt(0, -0.6, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
})();

/* ═══════════════════ Son ═══════════════════ */
let audio = null, soundOn = true;
function initAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
function tone(f, dur, { type = 'sine', vol = 0.04, when = 0, to } = {}) {
  if (!audio || !soundOn) return;
  const t0 = audio.currentTime + when, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(audio.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
const sfx = {
  tick: () => { tone(2400, 0.035, { vol: 0.02 }); tone(1200, 0.06, { vol: 0.015, type: 'triangle' }); },
  open: () => { tone(740, 0.25, { vol: 0.04 }); tone(1110, 0.35, { vol: 0.03, when: 0.05 }); tone(1480, 0.45, { vol: 0.02, when: 0.1 }); },
  back: () => tone(900, 0.18, { vol: 0.035, to: 600 }),
  boot: () => [196, 294, 392, 587, 784].forEach((f, k) => tone(f, 2.6, { vol: 0.025, when: k * 0.07 })),
  login: () => { tone(988, 0.2, { vol: 0.035 }); tone(1319, 0.5, { vol: 0.03, when: 0.09 }); },
};

/* ═══════════════════ Icônes ═══════════════════ */
const ICONS = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="1.5"/><path d="M9 7V5h6v2M3 12h18"/>',
  spark: '<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',
  grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  cube: '<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M4 7.4l8 4.6 8-4.6M12 12v9.2"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3.5 6l8.5 7 8.5-7"/>',
  git: '<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="9" r="2.2"/><path d="M6 8.2v7.6M18 11.2c0 3-3 3.6-6 4.2-2 .4-3.6 1-4.4 2"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  doc: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ICONS.cube}</svg>`;

/* ═══════════════════ Rendu des blocs ═══════════════════ */
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h2 = (b) => (b.title ? `<h2>${esc(b.title)}</h2>` : '');
const LEVELS = [['na', 'Non acquis', 'var(--na)'], ['eca', 'En cours d’acquisition', 'var(--eca)'], ['a', 'Acquis', 'var(--a)']];
let uid = 0;
const shot = (src, alt, caption, cls = '') => `<button type="button" class="shot ${cls}" data-src="${esc(src)}" data-cap="${esc(caption || alt)}" aria-label="Agrandir : ${esc(alt)}"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" /></button>`;
const initials = (title) => title.split(/\s+/).filter((w) => w.length > 2 || /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const R = {
  text: (b) => `${h2(b)}${b.text ? [].concat(b.text).map((p) => `<p>${esc(p)}</p>`).join('') : ''}`,
  list: (b) => `${h2(b)}<ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`,
  chips: (b) => `${h2(b)}<ul class="chips">${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`,
  timeline: (b) => `${h2(b)}<div class="tl">${b.items.map((it) => `
    <article class="tl-item">
      <div class="tl-date">${esc(it.date)}</div>
      <div>
        <div class="tl-title">${esc(it.title)}</div>
        ${it.place ? `<div class="tl-place">${esc(it.place)}</div>` : ''}
        ${it.points ? `<ul>${it.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      </div>
    </article>`).join('')}</div>`,
  cards: (b) => {
    const covers = b.items.some((c) => c.img || c.tags);
    return `${h2(b)}<div class="cards ${covers ? 'cards-cover' : ''}">${b.items.map((c, i) => `
    <article class="card" style="--h:${(200 + i * 37) % 360}">
      ${covers ? `<div class="cover">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" />` : `<span>${esc(initials(c.title))}</span>`}</div>` : ''}
      <div class="card-in">
        <h3>${esc(c.title)}</h3>
        <p>${esc(c.text)}</p>
        ${c.tags ? `<div class="tags">${c.tags.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
        ${c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">Voir le dépôt GitHub</a>` : ''}
        ${c.note ? `<small>${esc(c.note)}</small>` : ''}
      </div>
    </article>`).join('')}</div>`;
  },
  image: (b) => `<figure class="fig">${shot(b.src, b.alt, b.caption)}${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`,
  gallery: (b) => `${h2(b)}<div class="gallery ${b.small ? 'gallery-sm' : ''} ${b.items.length === 1 ? 'gallery-one' : ''}">${b.items.map((g) => `<figure>${shot(g.src, g.alt, g.caption)}${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`,
  files: (b) => `${h2(b)}<ul class="files">${b.items.map((f) => `<li><a href="${esc(f.href)}" target="_blank" rel="noopener"><span class="file-ic">${svg('doc')}</span><span class="file-t"><b>${esc(f.title)}</b><small>${esc(f.meta)}</small></span><span class="file-go">Ouvrir</span></a></li>`).join('')}</ul>`,
  legend: () => `<div class="legend">${LEVELS.map(([, l, k]) => `<span style="--k:${k}">${l}</span>`).join('')}<em>Critères cochés dans ma grille d’auto-évaluation</em></div>`,
  eval: (b) => {
    const counts = LEVELS.map(([key]) => (b[key] || []).length);
    const total = counts.reduce((a, n) => a + n, 0);
    const meter = total ? `<div class="meter" role="img" aria-label="${LEVELS.map(([, l], i) => `${counts[i]} ${l.toLowerCase()}`).join(', ')}">${LEVELS.map(([, , k], i) => (counts[i] ? `<i style="flex:${counts[i]};--k:${k}"></i>` : '')).join('')}</div>` : '';
    const cols = LEVELS.filter(([key]) => (b[key] || []).length).map(([key, l, k]) => `
      <div class="eval-col" style="--k:${k}"><h4>${l}</h4><ul>${b[key].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
    return `<article class="eval"><div class="eval-head"><h3>${esc(b.title)}</h3>${meter}</div>
      ${b.text ? `<p>${esc(b.text)}</p>` : ''}${cols ? `<div class="eval-cols">${cols}</div>` : ''}</article>`;
  },
  tabs: (b) => {
    const id = `t${++uid}`;
    return `<div class="tabs"><div class="tabbar" role="tablist">${b.tabs.map((tb, i) => `
      <button role="tab" id="${id}-b${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" type="button">${esc(tb.label)}</button>`).join('')}<span class="tab-ink" aria-hidden="true"></span></div>
      ${b.tabs.map((tb, i) => `<div class="tabpanel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-b${i}" ${i ? 'hidden' : ''}>${renderBlocks(tb.blocks)}</div>`).join('')}</div>`;
  },
  profile: () => `<div class="me">${shot(profile.photo, `Photo de ${profile.name}`, profile.name, 'me-pic')}<div><strong>${esc(profile.name)}</strong><span>${esc(profile.role)}</span></div></div>`,
  contact: () => `<div class="contact">
      <div class="contact-row"><b>E-mail</b><a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a><button type="button" data-copy="${esc(profile.email)}">Copier</button></div>
      <div class="contact-row"><b>GitHub</b><a href="${esc(profile.github)}" target="_blank" rel="noopener">github.com/${esc(profile.githubUser)}</a></div>
      <div class="contact-row"><b>Disponibilité</b><span>Stage en développement logiciel de 13 à 16 semaines, à partir du 22 mars 2027</span></div>
    </div>`,
  infographic: (b) => (b.kind === 'research' ? infoResearch(b) : infoAmbitions(b)),
};
function renderBlocks(blocks) { return blocks.map((b) => `<div class="block block-${b.type}">${(R[b.type] || R.text)(b)}</div>`).join(''); }

/* Infographies */
function infoResearch(b) {
  const n = b.cycle.length, R0 = 150, C = 200;
  const nodes = b.cycle.map((label, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return { x: C + Math.cos(a) * R0, y: C + Math.sin(a) * R0 }; });
  const p = b.position;
  return `<div class="ig">
    <p class="ig-lead">${esc(b.lead)}</p>
    <div class="ig-cycle">
      <svg viewBox="0 0 400 400" role="img" aria-label="Le cycle de la recherche : ${b.cycle.map((c) => esc(c)).join(', puis ')}, qui ramène à une nouvelle question">
        <circle cx="${C}" cy="${C}" r="${R0}" class="ig-ring"/>
        <circle cx="${C}" cy="${C}" r="${R0}" class="ig-ring-run" pathLength="100"/>
        ${nodes.map((d, i) => `<g class="ig-node" style="animation-delay:${0.3 + i * 0.12}s"><circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="20"/><text x="${d.x.toFixed(1)}" y="${(d.y + 5).toFixed(1)}">${i + 1}</text></g>`).join('')}
        <text x="${C}" y="${C - 6}" class="ig-center">Vérifié</text>
        <text x="${C}" y="${C + 18}" class="ig-center">et vérifiable</text>
      </svg>
      <ol class="ig-steps">${b.cycle.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
    </div>
    <h2>Où se fait la recherche en France</h2>
    <div class="ig-places">${b.places.map((pl) => `<article><h3>${esc(pl.title)}</h3><p>${esc(pl.text)}</p></article>`).join('')}</div>
    <div class="ig-split">
      <section class="ig-yes"><h2>Ce qui me séduit</h2><ul>${b.likes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
      <section class="ig-no"><h2>Ce qui me freine</h2><ul>${b.doubts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
    </div>
    <h2>Ma place</h2>
    <div class="ig-scale" role="img" aria-label="Position : ${p.value} sur 100, entre ${esc(p.left)} et ${esc(p.right)}, proche de ${esc(p.mid)}">
      <div class="ig-track"><span class="ig-mark" style="--v:${p.value}%"><b>Moi</b></span></div>
      <div class="ig-ends"><span>${esc(p.left)}</span><span>${esc(p.mid)}</span><span>${esc(p.right)}</span></div>
    </div>
    <p>${esc(p.text)}</p>
  </div>`;
}
function infoAmbitions(b) {
  return `<div class="ig">
    <div class="ig-pillars">${b.pillars.map((p, i) => `
      <article style="animation-delay:${0.1 + i * 0.12}s">
        <span class="ig-kicker">${esc(p.label)}</span>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.text)}</p>
        <div class="tags">${p.tags.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
      </article>`).join('')}</div>
    <h2>Ma trajectoire</h2>
    <ol class="ig-road">${b.road.map((r, i) => `<li style="animation-delay:${0.3 + i * 0.12}s"><span class="ig-when">${esc(r.when)}</span><span>${esc(r.what)}</span></li>`).join('')}</ol>
  </div>`;
}

/* Médias d'une section (pour les cartes d'aperçu) */
function media(blocks, out = []) {
  for (const b of blocks) {
    if (b.type === 'image') out.push({ src: b.src, cap: b.caption || b.alt });
    if (b.type === 'gallery') b.items.forEach((g) => out.push({ src: g.src, cap: g.caption || g.alt }));
    if (b.type === 'cards') b.items.forEach((c) => c.img && out.push({ src: c.img, cap: c.title }));
    if (b.type === 'profile') out.push({ src: profile.photo, cap: profile.name });
    if (b.type === 'tabs') b.tabs.forEach((tb) => media(tb.blocks, out));
  }
  return out;
}
sections.forEach((s) => { s._media = media(s.blocks).filter((m, i, a) => a.findIndex((x) => x.src === m.src) === i); });

/* ═══════════════════ Accueil ═══════════════════ */
let state = 'boot';
let current = 0;

$('boot-photo').src = $('bar-photo').src = profile.photo;
$('boot-name').textContent = $('bar-name').textContent = $('boot-who').textContent = profile.name;
$('fn-github').href = profile.github;
$('fn-github').innerHTML = svg('git');
$('fn-contact').innerHTML = svg('mail');
$('fn-sound').innerHTML = svg('sound');
$('fn-full').innerHTML = svg('full');
['fn-github', 'fn-contact', 'fn-sound', 'fn-full'].forEach((id) => $(id).setAttribute('aria-label', $(id).dataset.tip));

const tilesEl = $('tiles');
tilesEl.innerHTML = sections.map((s, i) => `
  <li class="tile-li" style="--c:${s.color};--d:${0.08 + i * 0.045}s">
    <button class="tile" type="button" data-i="${i}" aria-label="${esc(s.label)}">
      ${s.hero && s.id !== 'profil' ? `<img class="tile-art" src="${esc(s.hero)}" alt="" />` : ''}
      ${s.id === 'profil' ? `<img class="tile-face" src="${esc(profile.photo)}" alt="" />` : svg(s.icon)}
      <span class="tile-shine" aria-hidden="true"></span>
    </button>
    <span class="tile-label" aria-hidden="true">${esc(s.label)}</span>
  </li>`).join('');
const tileLis = [...tilesEl.children];
const tileBtn = (i) => tileLis[i].querySelector('.tile');
tilesEl.addEventListener('click', (e) => {
  const b = e.target.closest('.tile'); if (!b) return;
  const i = +b.dataset.i;
  i === current ? openPage() : select(i);
});

const cssPx = (n) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n)) || 0;
function select(i, silent = false) {
  i = (i + sections.length) % sections.length;
  if (i !== current && !silent) sfx.tick();
  current = i;
  const s = sections[i];
  tileLis.forEach((li, k) => { li.classList.toggle('on', k === i); tileBtn(k).setAttribute('aria-current', k === i); });
  tilesEl.style.transform = `translateX(${-i * (cssPx('--tile') + cssPx('--gap'))}px)`;
  document.documentElement.style.setProperty('--accent', s.color);
  accentTarget.set(s.color);

  $('hub-desc').textContent = s.desc;
  $('hub-open').setAttribute('aria-label', `Ouvrir ${s.label}`);
  const cards = s._media.length
    ? s._media.slice(0, 4).map((m) => `<li><button type="button" class="hub-card" data-open="${i}" tabindex="-1"><img src="${esc(m.src)}" alt="" loading="lazy" /><span>${esc(m.cap.length > 46 ? m.cap.slice(0, 44) + '…' : m.cap)}</span></button></li>`)
    : s.preview.map((p) => `<li><button type="button" class="hub-card hub-text" data-open="${i}" tabindex="-1"><span>${esc(p)}</span></button></li>`);
  $('hub-cards').innerHTML = cards.join('');
  const hub = $('hub');
  hub.classList.remove('swap'); void hub.offsetWidth; hub.classList.add('swap');
}
$('hub-open').addEventListener('click', () => openPage());
$('hub-cards').addEventListener('click', (e) => { if (e.target.closest('[data-open]')) openPage(); });
addEventListener('resize', () => state !== 'boot' && select(current, true));

/* Raccourcis */
$('fn-contact').addEventListener('click', () => { const i = sections.findIndex((s) => s.id === 'contact'); select(i, true); openPage(i); });
$('fn-sound').addEventListener('click', (e) => {
  soundOn = !soundOn;
  const b = e.currentTarget;
  b.innerHTML = svg(soundOn ? 'sound' : 'mute');
  b.dataset.tip = soundOn ? 'Son activé' : 'Son coupé';
  b.setAttribute('aria-label', b.dataset.tip);
  b.setAttribute('aria-pressed', soundOn);
});
$('fn-full').addEventListener('click', () => {
  try {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    p?.catch?.(() => {});
  } catch { /* plein écran refusé */ }
});

function tickClock() { $('bar-clock').textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
tickClock(); setInterval(tickClock, 15000);

/* ═══════════════════ Ouverture d'une page (zoom de la tuile) ═══════════════════ */
const page = $('page'), zoom = $('zoom'), home = $('home');

async function openPage(i = current) {
  if (state !== 'home') return;
  state = 'opening';
  current = i;
  const s = sections[i];
  sfx.open();
  const r = tileBtn(i).getBoundingClientRect();
  zoom.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--c:${s.color}`;
  zoom.innerHTML = s.hero ? `<img src="${esc(s.hero)}" alt="" />` : `<span class="zoom-ic">${svg(s.icon)}</span>`;
  zoom.className = 'zoom on';
  home.classList.add('away');
  void zoom.offsetWidth;
  zoom.classList.add('full');
  zoom.style.cssText = `left:0;top:0;width:100vw;height:100vh;--c:${s.color}`;

  $('banner').style.setProperty('--c', s.color);
  $('banner-art').innerHTML = s.hero ? `<img src="${esc(s.hero)}" alt="" />` : '';
  $('banner-icon').innerHTML = s.id === 'profil' ? `<img src="${esc(profile.photo)}" alt="" />` : svg(s.icon);
  $('page-title').textContent = s.label;
  $('page-desc').textContent = s.desc;
  uid = 0;
  $('page-body').innerHTML = renderBlocks(s.blocks);

  await wait(480);
  page.hidden = false;
  page.scrollTop = 0;
  page.classList.remove('closing');
  page.querySelectorAll('.tabbar').forEach(moveInk);
  home.setAttribute('aria-hidden', 'true');
  zoom.classList.add('fade');
  await wait(350);
  zoom.className = 'zoom';
  state = 'page';
  if (location.hash.slice(1) !== s.id) location.hash = s.id;
  $('page-close').focus({ preventScroll: true });
}
async function closePage() {
  if (state !== 'page') return;
  state = 'closing';
  sfx.back();
  page.classList.add('closing');
  await wait(260);
  page.hidden = true;
  home.classList.remove('away');
  home.removeAttribute('aria-hidden');
  state = 'home';
  if (location.hash) location.hash = '';
  tileBtn(current).focus({ preventScroll: true });
}
$('page-close').addEventListener('click', closePage);

function moveInk(bar) {
  const on = bar.querySelector('[aria-selected="true"]'), ink = bar.querySelector('.tab-ink');
  if (!on || !ink) return;
  ink.style.width = `${on.offsetWidth}px`;
  ink.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop + on.offsetHeight - 3}px)`;
}
function activateTab(tab) {
  const bar = tab.parentElement;
  bar.querySelectorAll('[role="tab"]').forEach((b) => {
    const on = b === tab;
    b.setAttribute('aria-selected', on);
    b.tabIndex = on ? 0 : -1;
    $(b.getAttribute('aria-controls')).hidden = !on;
  });
  moveInk(bar);
  $(tab.getAttribute('aria-controls')).querySelectorAll('.tabbar').forEach(moveInk);
  sfx.tick();
}
addEventListener('resize', () => page.querySelectorAll('.tabbar').forEach(moveInk));

page.addEventListener('click', (e) => {
  const tab = e.target.closest('[role="tab"]'); if (tab) { activateTab(tab); return; }
  const im = e.target.closest('.shot'); if (im) { openLightbox(im); return; }
  const copy = e.target.closest('[data-copy]');
  if (copy) navigator.clipboard?.writeText(copy.dataset.copy).then(() => { copy.textContent = 'Copié'; }).catch(() => { copy.textContent = 'Copie impossible'; });
});

/* ═══════════════════ Visionneuse ═══════════════════ */
const lb = $('lightbox');
let lbList = [], lbIdx = 0, lbReturn = null;
function openLightbox(btn) {
  const panel = btn.closest('.tabpanel');
  lbList = [...(panel || $('page-body')).querySelectorAll('.shot')].filter((b) => b.closest('.tabpanel') === panel && b.offsetParent !== null);
  lbIdx = Math.max(0, lbList.indexOf(btn));
  lbReturn = btn;
  showLb();
  lb.hidden = false;
  sfx.open();
  $('lb-close').focus({ preventScroll: true });
}
function showLb() {
  const b = lbList[lbIdx];
  $('lb-img').src = b.dataset.src;
  $('lb-img').alt = b.querySelector('img').alt;
  $('lb-cap').textContent = b.dataset.cap || '';
  $('lb-prev').hidden = $('lb-next').hidden = lbList.length < 2;
  const fig = lb.querySelector('figure');
  fig.classList.remove('in'); void fig.offsetWidth; fig.classList.add('in');
}
function stepLb(d) { lbIdx = (lbIdx + d + lbList.length) % lbList.length; showLb(); sfx.tick(); }
function closeLightbox() { lb.hidden = true; sfx.back(); lbReturn?.focus({ preventScroll: true }); }
$('lb-close').addEventListener('click', closeLightbox);
$('lb-prev').addEventListener('click', () => stepLb(-1));
$('lb-next').addEventListener('click', () => stepLb(1));
lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });

/* ═══════════════════ Clavier & tactile ═══════════════════ */
const fnBtns = () => [...$('fn').children];
addEventListener('keydown', (e) => {
  if (!lb.hidden) {
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowRight') stepLb(1);
    else if (e.key === 'ArrowLeft') stepLb(-1);
    return;
  }
  if (state === 'boot-ready' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); login(); return; }
  if (state === 'home') {
    const inFn = e.target.closest?.('#fn');
    if (inFn && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const b = fnBtns(), k = b.indexOf(e.target.closest('.fn-btn'));
      b[(k + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length].focus(); sfx.tick(); return;
    }
    if (inFn && e.key === 'ArrowDown') { e.preventDefault(); tileBtn(current).focus(); sfx.tick(); return; }
    if (!inFn && e.key === 'ArrowUp') { e.preventDefault(); fnBtns()[0].focus(); sfx.tick(); return; }
    if (inFn) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); select(current + 1); tileBtn(current).focus({ preventScroll: true }); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); select(current - 1); tileBtn(current).focus({ preventScroll: true }); }
    else if (e.key === 'Enter' && !e.target.closest('a, button')) openPage();
    return;
  }
  if (state === 'page') {
    if (e.key === 'Escape') { closePage(); return; }
    const tab = e.target.closest?.('[role="tab"]');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const tabs = [...tab.parentElement.querySelectorAll('[role="tab"]')];
      const next = tabs[(tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      activateTab(next); next.focus();
    }
  }
});
let tx = null;
home.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
home.addEventListener('touchend', (e) => {
  if (tx === null || state !== 'home') return;
  const dx = e.changedTouches[0].clientX - tx;
  if (Math.abs(dx) > 50) select(current + (dx < 0 ? 1 : -1));
  tx = null;
});

/* ═══════════════════ Démarrage ═══════════════════ */
async function boot() {
  const bootEl = $('boot');
  bootEl.classList.add('flash');
  await wait(1000);
  fadeTarget = 1;
  bootEl.classList.add('users');
  state = 'boot-ready';
  $('boot-start').focus({ preventScroll: true });
}
async function login() {
  if (state !== 'boot-ready') return;
  state = 'login';
  initAudio();
  sfx.login();
  const bootEl = $('boot');
  bootEl.classList.add('picked');
  await wait(650);
  bootEl.classList.add('connect');
  sfx.boot();
  await wait(1200);
  showHome();
  tileBtn(current).focus({ preventScroll: true });
}
function showHome() {
  fadeTarget = 1;
  $('boot').classList.add('gone');
  home.hidden = false;
  state = 'home';
  select(current, true);
}
$('boot-start').addEventListener('click', login);

function fromHash() {
  const i = sections.findIndex((s) => s.id === location.hash.slice(1));
  if (i < 0) { if (state === 'page') closePage(); return; }
  if (state === 'boot' || state === 'boot-ready') showHome();
  if (state === 'page' && current === i) return;
  if (state === 'page') { page.hidden = true; home.classList.remove('away'); state = 'home'; }
  if (state !== 'home') return;
  select(i, true);
  openPage(i);
}
addEventListener('hashchange', fromHash);
if (location.hash.length > 1) fromHash(); else boot();
