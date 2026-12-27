// Reine Logik der Grundriss-Karte: Projektion, Zeichnen des Hauses, Zustände der Nadeln, Zusammenfassung.
// Keine Abhängigkeit vom Browser, damit alles mit node --test geprüft werden kann.

// ---------- Zeit ----------

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const dayStart = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Uhrzeit mit Tagesangabe: „07:12“, „morgen 06:30“, „gestern 22:40“. */
export function clock(t, now) {
  if (t === null || t === undefined || t === '') return '';
  const ms = new Date(t).getTime();
  if (Number.isNaN(ms)) return '';
  const days = Math.round((dayStart(ms) - dayStart(now)) / 86400000);
  if (days === 0) return hhmm(ms);
  if (days === 1) return `morgen ${hhmm(ms)}`;
  if (days === -1) return `gestern ${hhmm(ms)}`;
  const d = new Date(ms);
  return `${d.getDate()}.${d.getMonth() + 1}. ${hhmm(ms)}`;
}

/** Abstand zu jetzt: „gerade eben“, „vor 12 Min.“, „vor 3 Std.“, „vor 2 Tagen“. */
export function ago(t, now) {
  if (t === null || t === undefined) return '';
  const ms = new Date(t).getTime();
  if (Number.isNaN(ms)) return '';
  const min = Math.floor((new Date(now).getTime() - ms) / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.floor(min / 60);
  if (h < 24) return `vor ${h} Std.`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'vor 1 Tag' : `vor ${d} Tagen`;
}

export const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = (v) => {
  const s = (Math.round(v * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
};
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const pair = (v, name) => {
  if (!Array.isArray(v) || v.length < 2 || !v.slice(0, 2).every((n) => Number.isFinite(Number(n)))) throw new Error(`ha-eg-card: "${name}" braucht [x, y] in Metern`);
  return [Number(v[0]), Number(v[1])];
};

// ---------- Konfiguration ----------

export const DEFAULT_VIEW = { rotate: -15, tilt: 42, wall_height: 0.8, pin_height: 1.2, text: 1 };

/** Prüft und vervollständigt ein Geschoss. Wirft verständliche Fehler, damit HA sie in der Karte zeigt. */
export function normalizeFloor(fl, i) {
  if (!fl || typeof fl !== 'object') throw new Error(`ha-eg-card: Geschoss ${i + 1} fehlt`);
  const [w, d] = pair(fl.size, `floors[${i}].size`);
  const t = num(fl.wall, 0.3);
  const list = (k) => {
    if (fl[k] === undefined || fl[k] === null) return [];
    if (!Array.isArray(fl[k])) throw new Error(`ha-eg-card: "floors[${i}].${k}" muss eine Liste sein`);
    return fl[k];
  };
  const stairs = list('stairs').flatMap((st, j) => (st && st.steps ? straightStair(st, `floors[${i}].stairs[${j}]`) : [st]));
  const markers = list('markers').map((m, j) => {
    if (!m || typeof m !== 'object') throw new Error(`ha-eg-card: Nadel ${j + 1} in Geschoss ${i + 1} fehlt`);
    return { ...m, pos: pair(m.pos, `floors[${i}].markers[${j}].pos`) };
  });
  return {
    name: fl.name || `Geschoss ${i + 1}`,
    title: fl.title || fl.name || `Geschoss ${i + 1}`,
    w,
    d,
    t,
    level: num(fl.level, 0),
    openings: list('openings'),
    walls: list('walls'),
    furniture: list('furniture'),
    marks: list('marks'),
    ground: list('ground'),
    stairs,
    holes: list('holes'),
    rooms: list('rooms'),
    labels: list('labels'),
    markers,
    picture: normalizePicture(fl.picture, `floors[${i}].picture`),
  };
}

/**
 * Bild statt gezeichnetem Haus: { box: [x, y, Breite, Höhe], day, evening, night, fade, seasons }.
 * `seasons` kann für spring, summer, autumn, winter und snow eigene Bilder nennen.
 * `box` ist die Lage des Bildes in Metern der Projektion (Hausmitte = 0/0), damit die Nadeln passen.
 */
export function normalizePicture(p, name = 'picture') {
  if (!p) return null;
  if (typeof p !== 'object') throw new Error(`ha-eg-card: "${name}" braucht box und day`);
  const box = Array.isArray(p.box) ? p.box.map(Number) : [];
  if (box.length !== 4 || !box.every(Number.isFinite) || !(box[2] > 0) || !(box[3] > 0)) throw new Error(`ha-eg-card: "${name}.box" braucht vier Zahlen [x, y, Breite, Höhe]`);
  const times = (o) => ({ day: (o && o.day) || null, evening: (o && o.evening) || null, night: (o && o.night) || null });
  const any = (o) => Boolean(o.day || o.evening || o.night);
  const seasons = {};
  for (const [k, v] of Object.entries(p.seasons || {})) {
    if (!SEASONS.includes(k)) throw new Error(`ha-eg-card: "${name}.seasons.${k}" kennt nur ${SEASONS.join(', ')}`);
    if (any(times(v))) seasons[k] = times(v);
  }
  const base = times(p);
  if (!any(base) && !Object.keys(seasons).length) throw new Error(`ha-eg-card: "${name}" braucht mindestens ein Bild (day, evening oder night)`);
  return { box, ...base, seasons, fade: Math.min(0.4, Math.max(0, num(p.fade, 0.08))) };
}

const SEASONS = ['spring', 'summer', 'autumn', 'winter', 'snow'];

/** Jahreszeit nach Monaten (Frühling ab März). */
export const seasonOf = (now) => ['winter', 'spring', 'summer', 'autumn'][Math.floor(((new Date(now).getMonth() + 1) % 12) / 3)];

/**
 * Liegt Schnee? Mit `cfg.entity` entscheidet diese (an oder Wert über 0). Sonst zählt das Wetter: bei „snowy“ sofort,
 * danach noch `cfg.hours` Stunden (Standard 12), solange es höchstens 3 Grad sind. `last` = Zeitpunkt des letzten Schneefalls.
 */
export function snowState(cfg, weather, states, now, last) {
  if (cfg === false) return { snow: false, falling: false };
  const own = cfg && cfg.entity ? states[cfg.entity] : null;
  if (cfg && cfg.entity) return { snow: Boolean(own && (own.state === 'on' || Number(own.state) > 0)), falling: false };
  const w = weather ? states[weather] : null;
  if (!w) return { snow: false, falling: false };
  if (['snowy', 'snowy-rainy'].includes(w.state)) return { snow: true, falling: true };
  const age = new Date(now).getTime() - Number(last || 0);
  const t = w.attributes ? w.attributes.temperature : null;
  const cold = t === null || t === undefined || Number(t) <= 3;
  return { snow: Boolean(last) && age >= 0 && age < num(cfg && cfg.hours, 12) * 3600000 && cold, falling: false };
}

/** Tageszeit fürs Bild: day | evening | night. Der Abend beginnt, wenn die Sonne nach Mittag unter 6 Grad steht. */
export const pictureTime = (sun, night) => (night ? 'night' : sun && sun.elevation < 6 && sun.azimuth > 180 ? 'evening' : 'day');

/** Adresse des passenden Bildes. Fehlt eines, kommt das nächstbeste: Schnee → Winter → ohne Jahreszeit → irgendeines. */
export function pictureUrl(pic, season, time) {
  const order = { night: ['night', 'evening', 'day'], evening: ['evening', 'day', 'night'], day: ['day', 'evening', 'night'] }[time];
  const sets = [pic.seasons[season], season === 'snow' ? pic.seasons.winter : null, pic, ...Object.values(pic.seasons)];
  for (const set of sets) {
    const k = set && order.find((x) => set[x]);
    if (k) return set[k];
  }
  return null;
}

/** Deckkraft der Lichtebene einer Lampe: folgt der Helligkeit, am Tag nur schwach. */
export function lampOpacity(st, time) {
  if (!st || st.state !== 'on') return 0;
  const b = Number(st.attributes && st.attributes.brightness);
  const level = Number.isFinite(b) && b > 0 ? Math.sqrt(Math.min(1, b / 255)) : 1;
  return Math.round(level * { night: 1, evening: 0.8, day: 0.4 }[time] * 100) / 100;
}

/** Bildebene eines Geschosses (liegt als eigenes SVG hinter den Nadeln). Bilder ohne Adresse, die setzt die Karte bei Bedarf. */
export function pictureSvg(fl, fi) {
  const p = fl.picture;
  const [x, y, w, h] = p.box;
  const at = `x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"`;
  const e = p.fade;
  const stops = `<stop offset="0" stop-color="#000"/><stop offset="${e}" stop-color="#fff"/><stop offset="${1 - e}" stop-color="#fff"/><stop offset="1" stop-color="#000"/>`;
  const img = (attr) => `<image ${at} preserveAspectRatio="none" ${attr}/>`;
  return `<defs><linearGradient id="mx${fi}">${stops}</linearGradient><linearGradient id="my${fi}" x2="0" y2="1">${stops}</linearGradient>
    <mask id="ma${fi}" maskUnits="userSpaceOnUse" ${at}><rect ${at} fill="url(#mx${fi})"/></mask><mask id="mb${fi}" maskUnits="userSpaceOnUse" ${at}><rect ${at} fill="url(#my${fi})"/></mask></defs>
    <g mask="url(#ma${fi})"><g mask="url(#mb${fi})" class="pics">${img('class="ph on"')}${img('class="ph"')}${fl.markers.map((m, mi) => (m.light_picture ? img(`class="lp" data-lamp="${mi}"`) : '')).join('')}</g></g>`;
}

/**
 * Gerade Treppe aus einer Zeile: { from, to, steps, rise, up: back|front|left|right, start }.
 * `up` ist die Richtung, in die es hinaufgeht; `start` die Höhe des Fußbodens (im OG z. B. -2.9, dann liegt sie im Treppenauge).
 */
export function straightStair(st, name = 'stairs') {
  const [x0, y0, x1, y1] = rect(st.from, st.to);
  const n = Math.max(1, Math.round(num(st.steps, 14)));
  const rise = num(st.rise, 0.19);
  const z = num(st.start, 0);
  const up = st.up || 'back';
  if (!['back', 'front', 'left', 'right'].includes(up)) throw new Error(`ha-eg-card: "${name}.up" muss back, front, left oder right sein`);
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = k / n;
    const b = (k + 1) / n;
    let q;
    if (up === 'back') q = [x0, y1 - b * (y1 - y0), x1, y1 - a * (y1 - y0)];
    else if (up === 'front') q = [x0, y0 + a * (y1 - y0), x1, y0 + b * (y1 - y0)];
    else if (up === 'left') q = [x1 - b * (x1 - x0), y0, x1 - a * (x1 - x0), y1];
    else q = [x0 + a * (x1 - x0), y0, x0 + b * (x1 - x0), y1];
    const rd = (v) => Math.round(v * 10000) / 10000;
    out.push({ from: [rd(q[0]), rd(q[1])], to: [rd(q[2]), rd(q[3])], z0: rd(z + k * rise), z1: rd(z + (k + 1) * rise) });
  }
  return out;
}

/** Zeitpläne: { name, days, automation, time }. `automation` lässt sich ein- und ausschalten, `time` ist ein input_datetime mit Uhrzeit. */
export function normalizeSchedules(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) throw new Error('ha-eg-card: "schedules" muss eine Liste sein');
  return list.map((s, i) => {
    if (!s || (!s.automation && !s.time)) throw new Error(`ha-eg-card: "schedules[${i}]" braucht automation oder time`);
    if (s.time && !String(s.time).startsWith('input_datetime.')) throw new Error(`ha-eg-card: "schedules[${i}].time" muss ein input_datetime sein`);
    return { ...s, name: s.name || s.automation || s.time };
  });
}

/** „06:45“, „06:45:00“ oder getippt „645“, „6.45“ in Minuten seit Mitternacht, sonst null. */
export function parseTime(v) {
  const m = /^(\d{1,2})[:.]?(\d{2})(:\d{2})?$/.exec(String(v === undefined || v === null ? '' : v).trim());
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Ziffernblatt: eine Ziffer an die bisherige Eingabe anhängen („06“ + „4“ → „064“).
 * „7“ wird gleich zu „07“, nach vier Ziffern beginnt eine neue Eingabe. null, wenn daraus keine Uhrzeit werden kann.
 */
export function padDigit(digits, d) {
  const cur = digits.length >= 4 ? '' : digits;
  const n = Number(d);
  if (cur === '') return n > 2 ? `0${n}` : String(n);
  if (cur === '2' && n > 3) return n < 6 ? `02${n}` : null;
  if (cur.length === 2 && n > 5) return null;
  return cur + n;
}

/** Eingabe des Ziffernblatts als Minuten: „0645“ → 405, „07“ → 7 Uhr. null, solange die Stunde fehlt. */
export function padMinutes(digits) {
  return digits.length < 2 ? null : parseTime(digits.padEnd(4, '0'));
}

/** Minuten als „06:45“, über Mitternacht hinweg. */
export function formatTime(min) {
  const v = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
}

/** Zustand eines Zeitplans. `on` ist null, wenn die Automation fehlt oder nicht angegeben ist, `minutes` null ohne lesbare Uhrzeit. */
export function scheduleState(s, states) {
  const a = s.automation ? states[s.automation] : null;
  const t = s.time ? states[s.time] : null;
  const on = a && (a.state === 'on' || a.state === 'off') ? a.state === 'on' : null;
  const minutes = t ? parseTime(t.state) : null;
  const missing = s.automation && on === null ? 'Automation nicht gefunden' : s.time && minutes === null ? 'Uhrzeit-Helfer nicht gefunden' : '';
  return { on, minutes, missing };
}

/**
 * Dunkel zeichnen? `light` und `dark` sind fest, alles andere folgt Home Assistant.
 * Beim Neuladen der Themes fehlt darkMode kurz, dann bleibt es wie bisher.
 */
export function isDark(theme, themes, before = false) {
  if (theme === 'light' || theme === 'dark') return theme === 'dark';
  return themes && typeof themes.darkMode === 'boolean' ? themes.darkMode : Boolean(before);
}

export function normalizeConfig(config) {
  if (!config || !Array.isArray(config.floors) || !config.floors.length) {
    throw new Error('ha-eg-card: "floors" braucht mindestens ein Geschoss (name, size, walls, markers), siehe README');
  }
  const view = { ...DEFAULT_VIEW, ...(config.view || {}) };
  return {
    theme: 'auto',
    title: 'Haus',
    hold_ms: 500,
    menu_close_s: 20,
    recent_s: 300,
    ...config,
    view,
    schedules: normalizeSchedules(config.schedules),
    floors: config.floors.map(normalizeFloor),
  };
}

// ---------- Projektion ----------

/**
 * Schräge Puppenhaus-Ansicht: Grundriss um `rotate` Grad um die Hausmitte drehen und um `tilt` Grad kippen.
 * Plan-Koordinaten in Metern: x nach rechts, y nach vorn (zum Betrachter), z nach oben.
 * `level` ist die Höhe des Fußbodens über dem Boden des Bildes (z. B. 2.9 fürs Obergeschoss).
 */
export function projection(w, d, view = DEFAULT_VIEW, level = 0) {
  const rot = (num(view.rotate, -15) * Math.PI) / 180;
  const tilt = (num(view.tilt, 42) * Math.PI) / 180;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const cx = w / 2;
  const cy = d / 2;
  const R = (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    return [dx * cr - dy * sr, dx * sr + dy * cr];
  };
  const P = (x, y, z = 0) => {
    const [a, b] = R(x, y);
    return [a, b * ct - (z + level) * st];
  };
  /** Zeigt eine Fläche mit dieser Außennormale (im Plan) zum Betrachter? */
  const facing = (nx, ny) => nx * sr + ny * cr > 1e-9;
  return { R, P, facing, ct, st };
}

const pts = (list) => list.map(([a, b]) => `${f(a)},${f(b)}`).join(' ');

/** Sammelt Körper und zeichnet sie von hinten nach vorn (Maleralgorithmus). */
export class Scene {
  constructor(pr) {
    this.pr = pr;
    this.items = [];
  }

  prism(poly, z0, z1, cls, key) {
    const { P, R, facing } = this.pr;
    const n = poly.length;
    let area = 0;
    for (let i = 0; i < n; i++) area += poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1];
    const sgn = area > 0 ? 1 : -1;
    const out = [];
    for (let i = 0; i < n; i++) {
      const [x0, y0] = poly[i];
      const [x1, y1] = poly[(i + 1) % n];
      const nx = (y1 - y0) * sgn;
      const ny = -(x1 - x0) * sgn;
      if (!facing(nx, ny)) continue;
      const face = Math.abs(nx) < 1e-9 ? 'f' : 's';
      out.push(`<polygon class="${cls}${face}" points="${pts([P(x0, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y0, z1)])}"/>`);
    }
    out.push(`<polygon class="${cls}t" points="${pts(poly.map(([x, y]) => P(x, y, z1)))}"/>`);
    const k = key || [Math.max(...poly.map(([x, y]) => R(x, y)[1])), z1];
    this.items.push([k, out.join('')]);
  }

  box(x0, y0, x1, y1, z0, z1, cls, key) {
    if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
    this.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, cls, key);
  }

  raw(key, svg) {
    this.items.push([key, svg]);
  }

  render() {
    return this.items
      .slice()
      .sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1])
      .map((i) => i[1])
      .join('');
  }
}

const rect = (a, b) => {
  const [x0, y0] = pair(a, 'from');
  const [x1, y1] = pair(b, 'to');
  return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
};

/** Außenwände, Fenster und Türen. Seiten: back (y = 0, hinten), front (y = Tiefe, vorn), left, right. */
function outerWalls(sc, fl, H) {
  const { w, d, t } = fl;
  const by = { front: [], back: [], left: [], right: [] };
  for (const o of fl.openings) {
    if (!by[o.side]) throw new Error(`ha-eg-card: Öffnung mit unbekannter Seite "${o.side}" (front, back, left, right)`);
    by[o.side].push(o);
  }
  for (const side of Object.keys(by)) {
    const ops = by[side].slice().sort((a, b) => num(a.from, 0) - num(b.from, 0));
    const horiz = side === 'front' || side === 'back';
    const lo = horiz ? 0 : t;
    const hi = horiz ? w : d - t;
    const seg = (a, b, z0, z1, cls = 'w', inset = null) => {
      if (horiz) {
        const y0 = side === 'front' ? d - t : 0;
        const [p, q] = inset ? [y0 + inset[0], y0 + inset[1]] : [y0, y0 + t];
        sc.box(a, p, b, q, z0, z1, cls);
      } else {
        const x0 = side === 'right' ? w - t : 0;
        const [p, q] = inset ? [x0 + inset[0], x0 + inset[1]] : [x0, x0 + t];
        sc.box(p, a, q, b, z0, z1, cls);
      }
    };
    let a = lo;
    for (const o of ops) {
      const oa = num(o.from, 0);
      const ob = num(o.to, oa);
      seg(a, oa, 0, H);
      const glass = [t * 0.4, t * 0.57];
      if (o.type === 'glass') {
        seg(oa, ob, 0, 0.02);
        seg(oa, ob, 0, H, 'g', glass);
      } else if (o.type !== 'door') {
        const sill = Math.min(num(o.sill, 0.85), H);
        seg(oa, ob, 0, sill);
        if (sill < H) seg(oa, ob, sill, H, 'g', glass);
      }
      a = ob;
    }
    seg(a, hi, 0, H);
  }
}

function innerWalls(sc, fl, H) {
  const { w, d, t } = fl;
  for (const wd of fl.walls) {
    let [x0, y0, x1, y1] = rect(wd.from, wd.to);
    x0 = Math.max(x0, t);
    x1 = Math.min(x1, w - t);
    y0 = Math.max(y0, t);
    y1 = Math.min(y1, d - t);
    const hh = Math.min(num(wd.height, H), H + 0.3);
    const along = x1 - x0 >= y1 - y0;
    let a = along ? x0 : y0;
    const gaps = (wd.gaps || []).slice().sort((p, q) => p[0] - q[0]);
    for (const [ga, gb] of gaps) {
      if (along) sc.box(a, y0, ga, y1, 0, hh, 'w');
      else sc.box(x0, a, x1, ga, 0, hh, 'w');
      a = gb;
    }
    if (along) sc.box(a, y0, x1, y1, 0, hh, 'w');
    else sc.box(x0, a, x1, y1, 0, hh, 'w');
  }
}

/** Nebengebäude ohne Dach (Garage, Carport): Wände ringsum, die Seite `open` bleibt frei. */
function openBlock(sc, g, h) {
  const [x0, y0, x1, y1] = rect(g.from, g.to);
  const t = num(g.wall, 0.15);
  const sides = {
    back: [x0, y0, x1, y0 + t],
    left: [x0, y0 + t, x0 + t, y1 - t],
    right: [x1 - t, y0 + t, x1, y1 - t],
    front: [x0, y1 - t, x1, y1],
  };
  if (!sides[g.open]) throw new Error('ha-eg-card: "ground.open" muss front, back, left oder right sein');
  for (const k of Object.keys(sides)) if (k !== g.open) sc.box(sides[k][0], sides[k][1], sides[k][2], sides[k][3], 0, h, 'ob');
}

const polyOf = (item, name) => {
  if (Array.isArray(item.poly)) return item.poly.map((p) => pair(p, `${name}.poly`));
  const [x0, y0, x1, y1] = rect(item.from, item.to);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
};

/** Seite der Beschriftung ohne Kollisionsprüfung: fest per anchor, sonst nach außen (weg von der Hausmitte). */
function labelLeft(m, X, CX) {
  if (m.anchor === 'left') return true;
  if (m.anchor === 'right') return false;
  return X < CX;
}

const labelText = (m) => (m.label === false ? '' : typeof m.label === 'string' ? m.label : String(m.name || ''));
const hits = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Ordnet die Beschriftungen: Namen stehen nach außen (links der Hausmitte links, sonst rechts).
 * Überdeckt ein Name einen Raumnamen, eine andere Nadel oder einen schon gesetzten Namen,
 * wird die andere Seite versucht, danach ein kleiner Versatz nach oben oder unten.
 * `anchor: left|right` legt die Seite fest. Ergebnis je Nadel: { left, dy }.
 */
export function labelLayout(fl, states, pr, view) {
  const sc = num(view.text, 1);
  const r = 0.27 * Math.min(sc, 1.2);
  const CX = pr.P(fl.w / 2, fl.d / 2, 0)[0];
  const fixedBoxes = [];
  const texts = [
    ...fl.rooms.map((x) => ({ t: x.name, pos: x.pos, fs: x.small ? 0.26 : 0.38 })),
    ...fl.labels.map((x) => ({ t: x.text || x.name, pos: x.pos, fs: 0.26 })),
  ];
  for (const l of texts) {
    const [X, Y] = pr.P(l.pos[0], l.pos[1], 0);
    const w = String(l.t || '').length * l.fs * 0.58 * sc;
    fixedBoxes.push([X - w / 2, Y - l.fs * 0.8 * sc, X + w / 2, Y + l.fs * 0.15 * sc]);
  }
  const pins = fl.markers.map((m, i) => {
    const z = num(m.z, num(view.pin_height, 1.2));
    const [X, Y] = pr.P(m.pos[0], m.pos[1], z);
    return { i, m, X, Y, s: (states && states[i]) || {} };
  });
  const heads = pins.map((p) => [p.X - r - 0.04, p.Y - r - 0.04, p.X + r + 0.04, p.Y + r + 0.04]);
  const placed = [];
  const out = pins.map((p) => ({ left: labelLeft(p.m, p.X, CX), dy: 0 }));
  for (const p of [...pins].sort((a, b) => a.Y - b.Y || a.X - b.X)) {
    const name = labelText(p.m);
    const sub = p.s.sub ? String(p.s.sub) : '';
    if (!name && !sub) continue;
    const dx = (p.s.bar !== null && p.s.bar !== undefined) ? r + 0.25 : (p.s.ring !== null && p.s.ring !== undefined) ? r + 0.19 : r + 0.1;
    const w = Math.max(name.length * 0.3 * 0.56, sub.length * 0.25 * 0.56) * sc + 0.04;
    const top = (sub ? -0.27 : -0.18) * sc;
    const bot = (sub ? 0.33 : 0.16) * sc;
    const box = (left, dy) => (left
      ? [p.X - dx - w, p.Y + dy + top, p.X - dx, p.Y + dy + bot]
      : [p.X + dx, p.Y + dy + top, p.X + dx + w, p.Y + dy + bot]);
    const pref = out[p.i].left;
    const fixed = p.m.anchor === 'left' || p.m.anchor === 'right';
    const sides = fixed ? [pref] : [pref, !pref];
    const free = (b) => !fixedBoxes.some((o) => hits(b, o)) && !placed.some((o) => hits(b, o)) && !heads.some((o, j) => j !== p.i && hits(b, o));
    let pick = null;
    for (const dy of [0, -0.3, 0.3, -0.6, 0.6].map((v) => v * sc)) {
      for (const left of sides) if (!pick && free(box(left, dy))) pick = { left, dy };
      if (pick) break;
    }
    out[p.i] = pick || { left: pref, dy: 0 };
    placed.push(box(out[p.i].left, out[p.i].dy));
  }
  return out;
}

/** Wo die Nadel steht und wie weit Beschriftungen ragen, damit der Bildausschnitt alles fasst. */
function extentPoints(fl, pr, view) {
  const H = num(view.wall_height, 0.8);
  const s = num(view.text, 1);
  const out = [];
  for (const x of [0, fl.w]) for (const y of [0, fl.d]) for (const z of [0, H]) out.push(pr.P(x, y, z));
  for (const m of fl.markers) {
    const z = num(m.z, num(view.pin_height, 1.2));
    const [X, Y] = pr.P(m.pos[0], m.pos[1], z);
    const label = String(m.name || '');
    const tw = (label.length * 0.3 * 0.56 + 0.45) * s;
    out.push([X - 0.5, Y - 0.5], [X + 0.5, Y + 0.55]);
    out.push(labelLeft(m, X, pr.P(fl.w / 2, fl.d / 2, 0)[0]) ? [X - tw, Y] : [X + tw, Y]);
    out.push(pr.P(m.pos[0], m.pos[1], 0));
    if (m.cone) {
      const c = m.cone;
      const L = num(c.length, 3);
      const dir = num(c.direction, 0);
      const sp = num(c.spread, 60);
      for (const a of [dir - sp / 2, dir, dir + sp / 2]) {
        const r = (a * Math.PI) / 180;
        out.push(pr.P(m.pos[0] + L * Math.cos(r), m.pos[1] + L * Math.sin(r), 0));
      }
    }
  }
  for (const l of [...fl.rooms, ...fl.labels]) {
    const [x, y] = pair(l.pos, 'rooms.pos');
    const [X, Y] = pr.P(x, y, 0);
    const tw = String(l.name || l.text || '').length * 0.38 * 0.3 * s;
    out.push([X - tw, Y - 0.3], [X + tw, Y + 0.1]);
  }
  return out;
}

/** Gemeinsamer Bildausschnitt für alle Geschosse, damit beide gleich groß erscheinen. Haben alle ein Bild, gilt dessen Lage. */
export function viewBox(floors, view = DEFAULT_VIEW, margin = 0.25) {
  if (floors.length && floors.every((fl) => fl.picture)) {
    const b = floors.map((fl) => fl.picture.box);
    const x = Math.min(...b.map((q) => q[0]));
    const y = Math.min(...b.map((q) => q[1]));
    return [x, y, Math.max(...b.map((q) => q[0] + q[2])) - x, Math.max(...b.map((q) => q[1] + q[3])) - y].map((v) => Number(f(v)));
  }
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const fl of floors) {
    const pr = projection(fl.w, fl.d, view, fl.level);
    for (const [x, y] of extentPoints(fl, pr, view)) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return [x0 - margin, y0 - margin, x1 - x0 + 2 * margin, y1 - y0 + 2 * margin].map((v) => Number(f(v)));
}

/**
 * Feste Ebene eines Geschosses: Boden, Treppe, Möbel, Wände, Raumnamen.
 * Farben kommen über CSS-Klassen, damit hell/dunkel ohne Neuzeichnen wechselt.
 * Liefert { under, scene, labels }: `under` liegt unter den Lichtschein- und Sichtkegel-Ebenen.
 */
export function floorLayers(fl, view = DEFAULT_VIEW) {
  const H = num(view.wall_height, 0.8);
  const s = num(view.text, 1);
  const pr = projection(fl.w, fl.d, view, fl.level);
  const { P } = pr;
  const { w, d, t } = fl;
  const under = [];
  // Außenbereich nur angedeutet: Rasen, Pflaster, Terrasse, Straße; zählt nicht zum Bildausschnitt
  for (const g of fl.ground) {
    if (num(g.height, 0) > 0 && !g.open) continue;
    const kind = ['lawn', 'paving', 'terrace', 'street', 'bed'].includes(g.kind) ? g.kind : 'paving';
    under.push(`<polygon class="gd gd-${kind}" points="${pts(polyOf(g, 'ground').map(([x, y]) => P(x, y)))}"/>`);
  }
  under.push(`<polygon class="sh" points="${pts([[0.12, 0.25], [w + 0.18, 0.25], [w + 0.18, d + 0.2], [0.12, d + 0.2]].map(([x, y]) => P(x, y)))}"/>`);
  const holes = fl.holes.map((h, i) => h.map((p) => pair(p, `holes[${i}]`)));
  for (const h of holes) under.push(`<polygon class="hole" points="${pts(h.map(([x, y]) => P(x, y)))}"/>`);
  // Treppenstufen unterhalb des Bodens (im Treppenauge) nur als Umriss
  for (const st of fl.stairs) {
    if (num(st.z1, 0) > 0) continue;
    under.push(`<polygon class="stl" points="${pts(polyOf(st, 'stairs').map(([x, y]) => P(x, y)))}"/>`);
  }
  const ring = (list) => `M${list.map(([x, y]) => P(x, y)).map(([a, b]) => `${f(a)},${f(b)}`).join(' L')}Z`;
  let floor = ring([[t, t], [w - t, t], [w - t, d - t], [t, d - t]]);
  for (const h of holes) floor += ` ${ring(h)}`;
  under.push(`<path class="fl" fill-rule="evenodd" d="${floor}"/>`);
  for (const o of fl.openings) {
    if (o.type !== 'door' && o.type !== 'glass') continue;
    const a = num(o.from, 0);
    const b = num(o.to, a);
    const q = {
      front: [[a, d - t], [b, d - t], [b, d], [a, d]],
      back: [[a, 0], [b, 0], [b, t], [a, t]],
      left: [[0, a], [t, a], [t, b], [0, b]],
      right: [[w - t, a], [w, a], [w, b], [w - t, b]],
    }[o.side];
    if (q) under.push(`<polygon class="fl" points="${pts(q.map(([x, y]) => P(x, y)))}"/>`);
  }

  const sc = new Scene(pr);
  for (const st of fl.stairs) {
    const z1 = num(st.z1, 0);
    if (z1 <= 0) continue;
    sc.prism(polyOf(st, 'stairs'), num(st.z0, 0), Math.min(z1, H + 0.01), 'st');
  }
  for (const g of fl.ground) {
    const hgt = num(g.height, 0);
    if (hgt > 0 && g.open) openBlock(sc, g, Math.min(hgt, H));
    else if (hgt > 0) sc.prism(polyOf(g, 'ground'), 0, Math.min(hgt, H), 'ob');
  }
  for (const fu of fl.furniture) sc.prism(polyOf(fu, 'furniture'), 0, Math.min(num(fu.height, 0.9), H + 0.2), 'fu');
  for (const mk of fl.marks) {
    const z = num(mk.z, 0.92);
    const poly = polyOf(mk, 'marks').map(([x, y]) => P(x, y, z));
    const [R0] = [Math.max(...polyOf(mk, 'marks').map(([x, y]) => pr.R(x, y)[1]))];
    sc.raw([R0, z + 0.001], `<polygon class="${mk.fill ? 'mkf' : 'mk'}" points="${pts(poly)}"/>`);
  }
  outerWalls(sc, fl, H);
  innerWalls(sc, fl, H);

  const labels = [];
  for (const r of fl.rooms) {
    const [x, y] = pair(r.pos, 'rooms.pos');
    const [X, Y] = P(x, y);
    labels.push(`<text class="${r.small ? 'rms' : 'rm'}" x="${f(X)}" y="${f(Y)}" font-size="${f((r.small ? 0.26 : 0.38) * s)}">${esc(r.name)}</text>`);
  }
  for (const l of fl.labels) {
    const [x, y] = pair(l.pos, 'labels.pos');
    const [X, Y] = P(x, y);
    labels.push(`<text class="rms" x="${f(X)}" y="${f(Y)}" font-size="${f(0.26 * s)}">${esc(l.text || l.name)}</text>`);
  }
  return { under: under.join(''), scene: sc.render(), labels: labels.join('') };
}

// ---------- Energie ----------

/** Leistung in Watt aus einer Entität (W, kW oder MW), sonst null. */
export function watts(st) {
  if (!st || ['unknown', 'unavailable', ''].includes(st.state) || !Number.isFinite(Number(st.state))) return null;
  const unit = String((st.attributes && st.attributes.unit_of_measurement) || 'W');
  return Number(st.state) * ({ kW: 1000, MW: 1e6 }[unit] || 1);
}

/** „369 W“, ab 1000 W „1,4 kW“. */
export function powerText(w) {
  if (w === null || w === undefined) return '–';
  const a = Math.abs(w);
  return a < 999.5 ? `${Math.round(a)} W` : `${(a / 1000).toFixed(1).replace('.', ',')} kW`;
}

const IDLE_W = 30;
/** Speicherleistung in Worte: plus = lädt, minus = entlädt. */
const batteryFlow = (w) => (w === null ? '' : Math.abs(w) < IDLE_W ? 'ruht' : `${w > 0 ? 'lädt' : 'entlädt'} ${powerText(w)}`);

/**
 * Kacheln der Energiezeile: Solar, Speicher, Haus, Netz. Nur was eingerichtet ist, erscheint.
 * energy: { solar, soc, battery, house, grid_import, grid_export, invert_battery }
 */
export function energyTiles(en, states) {
  if (!en) return [];
  const w = (k) => (en[k] ? watts(states[en[k]]) : null);
  const out = [];
  if (en.solar) {
    const v = w('solar');
    out.push({ key: 'solar', name: 'Solar', value: powerText(v), sub: v === null ? 'kein Wert' : v < IDLE_W ? 'keine Sonne' : 'erzeugt', on: v !== null && v >= IDLE_W });
  }
  if (en.battery || en.soc) {
    const b = w('battery');
    const v = b === null ? null : en.invert_battery ? -b : b;
    const soc = en.soc ? valueText(states[en.soc]) : '';
    out.push({ key: 'battery', name: 'Speicher', value: soc || powerText(v), sub: v === null ? (soc ? '' : 'kein Wert') : batteryFlow(v), on: v !== null && Math.abs(v) >= IDLE_W });
  }
  if (en.house) {
    const v = w('house');
    out.push({ key: 'house', name: 'Haus', value: powerText(v), sub: v === null ? 'kein Wert' : 'verbraucht', on: false });
  }
  if (en.grid_import || en.grid_export) {
    const i = w('grid_import');
    const e = w('grid_export');
    const v = i === null && e === null ? null : Math.abs(i || 0) - Math.abs(e || 0);
    out.push({ key: 'grid', name: 'Netz', value: powerText(v), sub: v === null ? 'kein Wert' : Math.abs(v) < IDLE_W ? 'kaum Bezug' : v > 0 ? 'Bezug' : 'Einspeisung', on: v !== null && Math.abs(v) >= IDLE_W });
  }
  return out;
}

// ---------- Sonne ----------

const CLEAR = ['sunny', 'partlycloudy', 'windy'];

/**
 * Sonnenstand aus sun.sun. sun: { entity, front_azimuth, weather, min_elevation }.
 * front_azimuth ist die Himmelsrichtung der Straßenseite in Grad (0 Nord, 90 Ost, 180 Süd, 270 West).
 * Liefert { up, night, elevation, dir: [dx, dy] im Plan (zur Sonne hin), direct, next } oder null.
 */
export function sunState(cfg, states) {
  if (!cfg) return null;
  const st = states[cfg.entity || 'sun.sun'];
  if (!st || !st.attributes) return null;
  const az = num(st.attributes.azimuth, NaN);
  const el = num(st.attributes.elevation, NaN);
  if (!Number.isFinite(az) || !Number.isFinite(el)) return null;
  const a = ((az - num(cfg.front_azimuth, 180)) * Math.PI) / 180;
  const w = cfg.weather ? states[cfg.weather] : null;
  // Ohne Wetter-Entität (oder ohne Wert) gilt der Himmel als frei
  const clear = !w || ['unknown', 'unavailable'].includes(w.state) || CLEAR.includes(w.state);
  const up = el > 0;
  return {
    up,
    night: el < -4,
    azimuth: az,
    elevation: el,
    dir: [-Math.sin(a), Math.cos(a)],
    clear,
    direct: el >= num(cfg.min_elevation, 3) && clear,
    next: up ? st.attributes.next_setting : st.attributes.next_rising,
  };
}

const NORMAL = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };

/** Scheint die Sonne auf diese Hausseite? Streiflicht unter etwa 6 Grad zählt nicht. */
export const sunOnSide = (sun, side) => Boolean(sun && sun.direct && NORMAL[side] && NORMAL[side][0] * sun.dir[0] + NORMAL[side][1] * sun.dir[1] > 0.1);

/** Fenster und Glastüren mit direkter Sonne: leuchtender Streifen auf der Schnittkante. */
export function sunWindowsSvg(fl, sun, pr, view) {
  const H = num(view.wall_height, 0.8);
  const { w, d, t } = fl;
  return fl.openings.filter((o) => o.type !== 'door' && sunOnSide(sun, o.side)).map((o) => {
    const a = num(o.from, 0);
    const b = num(o.to, a);
    const q = {
      front: [[a, d - t], [b, d - t], [b, d], [a, d]],
      back: [[a, 0], [b, 0], [b, t], [a, t]],
      left: [[0, a], [t, a], [t, b], [0, b]],
      right: [[w - t, a], [w, a], [w, b], [w - t, b]],
    }[o.side].map(([x, y]) => pr.P(x, y, H));
    return `<polygon class="sunw0" points="${pts(q)}"/><polygon class="sunw" points="${pts(q)}"/>`;
  }).join('');
}

/** Sonnensymbol am Bildrand, in der Richtung, aus der die Sonne gerade scheint. Nachts leer. */
export function sunSvg(fl, sun, pr, vb) {
  if (!sun || !sun.up) return '';
  const m = 0.62;
  const [CX, CY] = pr.P(fl.w / 2, fl.d / 2, 0);
  const far = pr.P(fl.w / 2 + sun.dir[0] * 100, fl.d / 2 + sun.dir[1] * 100, 0);
  const dx = far[0] - CX;
  const dy = far[1] - CY;
  const kx = Math.abs(dx) < 1e-6 ? Infinity : ((dx > 0 ? vb[0] + vb[2] - m : vb[0] + m) - CX) / dx;
  const ky = Math.abs(dy) < 1e-6 ? Infinity : ((dy > 0 ? vb[1] + vb[3] - m : vb[1] + m) - CY) / dy;
  const k = Math.min(kx, ky);
  const X = CX + dx * k;
  const Y = CY + dy * k;
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    rays.push(`M${f(X + 0.33 * Math.cos(a))},${f(Y + 0.33 * Math.sin(a))} L${f(X + 0.45 * Math.cos(a))},${f(Y + 0.45 * Math.sin(a))}`);
  }
  return `<g class="sun${sun.clear ? '' : ' dim'}"><circle class="sunh" cx="${f(X)}" cy="${f(Y)}" r="0.58"/><circle class="sunc" cx="${f(X)}" cy="${f(Y)}" r="0.24"/><path class="sunr" d="${rays.join(' ')}"/></g>`;
}

/** Kachel „Sonne“: scheint sie, und bis wann bzw. ab wann. */
export function sunTile(sun, now) {
  if (!sun) return null;
  const c = clock(sun.next, now);
  return { key: 'sun', name: 'Sonne', value: sun.up ? (sun.clear ? 'scheint' : 'bewölkt') : 'untergegangen', sub: c ? `${sun.up ? 'Untergang' : 'Aufgang'} ${c}` : '', on: sun.up && sun.clear };
}

// ---------- Nadeln: Art und Zustand ----------

const MOTION = ['motion', 'occupancy', 'presence', 'moving'];
const OPENING = ['door', 'window', 'garage_door', 'opening'];

/** Welche Art Nadel? light | switch | cover | motion | opening | bell | appliance | info */
export function markerType(m, st) {
  if (m.type) return m.type;
  if (!m.entity) return 'info';
  const domain = String(m.entity).split('.')[0];
  const dc = st && st.attributes && st.attributes.device_class;
  if (m.operation || m.progress || m.finish) return 'appliance';
  if (domain === 'light') return 'light';
  if (domain === 'cover') return 'cover';
  if (domain === 'switch' || domain === 'input_boolean' || domain === 'fan') return 'switch';
  if (domain === 'event' || domain === 'image' || domain === 'camera') return 'bell';
  if (domain === 'binary_sensor') {
    if (MOTION.includes(dc)) return 'motion';
    if (OPENING.includes(dc)) return 'opening';
  }
  return 'info';
}

/** Entitäten, deren Zustand der Zeitpunkt des letzten Ereignisses ist (Bild der letzten Bewegung, Ereignis). */
const stamped = (m) => ['image', 'event'].includes(String(m.entity).split('.')[0]);

/** Rollo-Stellung in Prozent offen (100 = ganz offen) oder null. */
export function coverPosition(st) {
  if (!st) return null;
  const p = st.attributes && st.attributes.current_position;
  if (Number.isFinite(Number(p)) && p !== null) return Math.max(0, Math.min(100, Number(p)));
  if (st.state === 'open') return 100;
  if (st.state === 'closed') return 0;
  return null;
}

/** Ampel-Text einer Status-Entität in einen Farbton übersetzen. */
export function statusTone(state) {
  const s = String(state || '').toLowerCase();
  if (/^(ok|gut|grün|gruen|green|good|on|online|connected|home|normal|läuft)$/.test(s)) return 'good';
  if (/^(warn|warnung|gelb|yellow|warning|achtung)/.test(s)) return 'warn';
  if (/^(fehler|rot|red|bad|error|problem|offline|off|critical|kritisch|down)/.test(s)) return 'bad';
  return 'run';
}

/** Zahl mit Einheit aus einer Entität: „78 %“, „18 W“, „21,5 °C“. */
export function valueText(st) {
  if (!st || ['unknown', 'unavailable', ''].includes(st.state)) return '';
  const unit = (st.attributes && st.attributes.unit_of_measurement) || '';
  const n = Number(st.state);
  const v = Number.isFinite(n) && st.state !== '' ? (Number.isInteger(n) ? String(n) : n.toFixed(Math.abs(n) < 10 ? 1 : 0)).replace('.', ',') : String(st.state);
  return unit ? `${v} ${unit}` : v;
}

const OP = {
  run: ['run', 'läuft'],
  delayedstart: ['run', 'startet später'],
  pause: ['warn', 'Pause'],
  finished: ['good', 'fertig'],
  actionrequired: ['bad', 'bitte nachsehen'],
  error: ['bad', 'Störung'],
  aborting: ['warn', 'bricht ab'],
};

/**
 * Zustand einer Nadel aus den HA-Zuständen.
 * Liefert { type, tone, active, pulse, sub, bar (0..1 geschlossen), ring (0..1), missing, off }.
 * Farbtöne: off grau, light gelb, motion orange, good grün (zu/ok), bad rot (offen/Störung), warn, run (Textfarbe, läuft), ring violett, panel neutral.
 */
export function markerState(m, states, now, opts = {}) {
  const recent = num(opts.recent_s, 300) * 1000;
  const st = m.entity ? states[m.entity] : null;
  const type = markerType(m, st);
  const nowMs = new Date(now).getTime();
  const r = { type, tone: 'off', active: false, pulse: false, sub: '', bar: null, ring: null, missing: false };
  const val = m.value ? valueText(states[m.value]) : '';
  if (!m.entity) {
    r.tone = m.status ? statusTone(states[m.status] && states[m.status].state) : m.tone || 'panel';
    if (m.power) {
      const raw = watts(states[m.power]);
      const w = raw === null ? null : m.invert_power ? -raw : raw;
      r.sub = [val, batteryFlow(w)].filter(Boolean).join(' · ');
      const soc = m.value && states[m.value] ? Number(states[m.value].state) : NaN;
      if (Number.isFinite(soc)) r.ring = Math.max(0, Math.min(1, soc / 100));
    } else r.sub = val;
    return r;
  }
  if (!st) {
    r.missing = true;
    r.sub = 'fehlt';
    return r;
  }
  if (st.state === 'unavailable' || (st.state === 'unknown' && type !== 'bell' && !stamped(m))) {
    r.missing = true;
    r.sub = 'nicht erreichbar';
    return r;
  }
  const on = st.state === 'on';
  switch (type) {
    case 'light': {
      if (on) {
        r.tone = 'light';
        r.active = true;
        const b = st.attributes && st.attributes.brightness;
        const parts = ['an'];
        if (Number.isFinite(Number(b)) && b !== null && st.attributes.color_mode !== 'onoff') parts.push(`${Math.round((Number(b) / 255) * 100)} %`);
        if (val) parts.push(val);
        r.sub = parts.join(' · ');
      }
      break;
    }
    case 'switch':
      if (on) {
        r.tone = 'run';
        r.active = true;
        r.sub = ['an', val].filter(Boolean).join(' · ');
      }
      break;
    case 'cover': {
      const pos = coverPosition(st);
      if (pos !== null) r.bar = 1 - pos / 100;
      if (st.state === 'opening' || st.state === 'closing') {
        r.tone = 'run';
        r.pulse = true;
        r.sub = st.state === 'opening' ? 'fährt hoch' : 'fährt runter';
      } else if (pos !== null && pos < 100) {
        r.tone = 'run';
        r.sub = pos === 0 ? 'zu' : `${Math.round(pos)} % offen`;
      }
      break;
    }
    case 'motion': {
      if (stamped(m)) {
        const at = new Date(st.state).getTime();
        const age = nowMs - at;
        if (Number.isFinite(at) && age < recent && age >= -60000) {
          r.tone = 'motion';
          r.active = age < 60000;
          r.pulse = r.active;
          r.sub = r.active ? 'Bewegung' : ago(at, now);
        }
        break;
      }
      const since = nowMs - new Date(st.last_changed).getTime();
      if (on) {
        r.tone = 'motion';
        r.active = true;
        r.pulse = true;
        r.sub = 'Bewegung';
      } else if (since < recent) {
        r.tone = 'motion';
        r.sub = ago(st.last_changed, now);
      }
      break;
    }
    case 'opening':
      r.tone = on ? 'bad' : 'good';
      r.active = on;
      r.sub = on ? 'offen' : '';
      break;
    case 'bell': {
      const t = new Date(st.state).getTime();
      const at = Number.isNaN(t) ? new Date(st.last_changed).getTime() : t;
      if (Number.isFinite(at) && nowMs - at < recent && nowMs - at >= -60000) {
        r.tone = 'ring';
        r.active = true;
        r.pulse = true;
        r.sub = ago(at, now);
      }
      break;
    }
    case 'appliance': {
      const op = m.operation && states[m.operation] ? String(states[m.operation].state).toLowerCase() : '';
      const known = OP[op.replace(/^.*\./, '')];
      const prog = m.progress && states[m.progress] ? Number(states[m.progress].state) : NaN;
      const fin = m.finish && states[m.finish] ? states[m.finish].state : null;
      const running = known ? known[0] === 'run' : Number.isFinite(prog) && prog > 0 && prog < 100;
      if (known) {
        r.tone = known[0];
        r.sub = known[1];
      } else if (on) {
        r.tone = 'run';
        r.sub = 'an';
      }
      if (running) {
        r.tone = 'run';
        r.active = true;
        if (Number.isFinite(prog)) r.ring = Math.max(0, Math.min(1, prog / 100));
        const c = clock(fin, now);
        if (c && new Date(fin).getTime() > nowMs) r.sub = `fertig ${c}`;
        else if (Number.isFinite(prog)) r.sub = `läuft · ${Math.round(prog)} %`;
      }
      if (val) r.sub = [r.sub, val].filter(Boolean).join(' · ');
      break;
    }
    default: {
      r.tone = m.status ? statusTone(states[m.status] && states[m.status].state) : m.tone || 'run';
      r.sub = val || (m.show_state ? valueText(st) : '');
    }
  }
  if (type !== 'info' && type !== 'appliance' && m.status) r.tone = statusTone(states[m.status] && states[m.status].state);
  return r;
}

/** Was passiert beim Antippen? toggle | menu | navigate | more-info | none */
export function tapAction(m, type) {
  if (m.tap) return m.tap;
  if (m.navigation_path) return 'navigate';
  if (type === 'light') return 'toggle';
  if (type === 'cover') return 'menu';
  if (!m.entity) return 'none';
  return 'more-info';
}

// ---------- Nadeln zeichnen ----------

/** Pfad eines Symbols nach Name oder mdi-Name, sonst null. */
export function iconPath(name) {
  const i = String(name || '');
  return ICONS[i] || ICONS[MDI[i]] || null;
}

/** Kleine Symbole (24er-Raster), als Pfad in der Nadel. */
export const ICONS = {
  bulb: 'M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2zM9 21a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9z',
  blinds: 'M3 3h18v2H3zm2 3h14v2.5H5zm0 3.5h14V12H5zm0 3.5h14v2.5H5zm0 3.5h14V19H5zM11 19.5h2V22h-2z',
  camera: 'M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11z',
  walk: 'M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2a5 5 0 0 1-4.3-2.4l-1-1.6a2 2 0 0 0-2.5-.8L6 8.3V13h2V9.6z',
  door: 'M8 3h8a2 2 0 0 1 2 2v16H6V5a2 2 0 0 1 2-2zm7 9a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM4 21h16v1H4z',
  window: 'M4 3h16v18H4zm2 2v6h5V5zm7 0v6h5V5zm-7 8v6h5v-6zm7 0v6h5v-6z',
  washer: 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm1 2v2h2V4zm4 0v2h2V4zm2 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  dishwasher: 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm1 2v3h12V4zm0 5v11h12V9zm2 2h8v2H8z',
  stove: 'M3 4h18v16H3zm5 2.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm8 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm8 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  oven: 'M4 2h16v20H4zm2 2v2h12V4zm0 4v12h12V8zm2 2h8v8H8z',
  server: 'M4 3h16v7H4zm0 9h16v7H4zm2-7v3h3V5zm0 9v3h3v-3zm4 7h4v2h-4z',
  battery: 'M9 2h6v2h2a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2zm-1 9v9h8v-9z',
  tablet: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v13h12V5z',
  bell: 'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.9V4a1 1 0 0 0-2 0v1.1A6 6 0 0 0 6 11v5l-2 2v1h16v-1z',
  plug: 'M9 2v5H7v5a5 5 0 0 0 4 4.9V22h2v-5.1A5 5 0 0 0 17 12V7h-2V2h-2v5h-2V2z',
  switch: 'M7 6h10a6 6 0 0 1 0 12H7A6 6 0 0 1 7 6zm10 2.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  dot: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
};
const MDI = {
  'mdi:lightbulb': 'bulb', 'mdi:lightbulb-outline': 'bulb', 'mdi:ceiling-light': 'bulb', 'mdi:lamp': 'bulb',
  'mdi:window-shutter': 'blinds', 'mdi:blinds': 'blinds', 'mdi:roller-shade': 'blinds',
  'mdi:cctv': 'camera', 'mdi:camera': 'camera', 'mdi:video': 'camera', 'mdi:motion-sensor': 'walk', 'mdi:walk': 'walk',
  'mdi:door': 'door', 'mdi:door-sliding': 'door', 'mdi:window-closed-variant': 'window', 'mdi:window-open-variant': 'window',
  'mdi:washing-machine': 'washer', 'mdi:tumble-dryer': 'washer', 'mdi:dishwasher': 'dishwasher', 'mdi:stove': 'stove',
  'mdi:countertop': 'stove', 'mdi:toaster-oven': 'oven', 'mdi:server': 'server', 'mdi:home-assistant': 'server',
  'mdi:home-battery': 'battery', 'mdi:battery': 'battery', 'mdi:tablet': 'tablet', 'mdi:tablet-dashboard': 'tablet',
  'mdi:doorbell': 'bell', 'mdi:doorbell-video': 'bell', 'mdi:bell': 'bell', 'mdi:power-plug': 'plug', 'mdi:light-switch': 'switch',
};
const TYPE_ICON = { light: 'bulb', switch: 'plug', cover: 'blinds', motion: 'walk', opening: 'door', bell: 'bell', appliance: 'washer', info: 'dot' };

export function iconName(m, type) {
  const i = m.icon ? String(m.icon) : '';
  if (ICONS[i]) return i;
  if (MDI[i]) return MDI[i];
  return TYPE_ICON[type] || 'dot';
}

/**
 * Eine Nadel: Schatten am Boden, Stiel, Kopf mit Symbol, Name und Zustand daneben.
 * `idx` landet in data-pin, damit die Karte Antippen und Halten zuordnen kann.
 */
export function pinSvg(m, s, pr, view, idx, lay) {
  const sc = num(view.text, 1);
  const z = num(m.z, num(view.pin_height, 1.2));
  const [X, Y] = pr.P(m.pos[0], m.pos[1], z);
  const [X0, Y0] = pr.P(m.pos[0], m.pos[1], 0);
  const r = 0.27 * Math.min(sc, 1.2);
  const left = lay ? lay.left : m.anchor === 'left';
  const ly = lay ? lay.dy : 0;
  const o = [];
  o.push(`<ellipse class="psh" cx="${f(X0)}" cy="${f(Y0)}" rx="0.13" ry="${f(0.13 * pr.ct)}"/>`);
  o.push(`<line class="pst" x1="${f(X0)}" y1="${f(Y0)}" x2="${f(X)}" y2="${f(Y - r)}"/>`);
  if (s.pulse) o.push(`<circle class="ppu" cx="${f(X)}" cy="${f(Y)}" r="${f(r)}"/>`);
  if (s.active) o.push(`<circle class="phalo" cx="${f(X)}" cy="${f(Y)}" r="${f(r + 0.14)}"/>`);
  o.push(`<circle class="phd" cx="${f(X)}" cy="${f(Y)}" r="${f(r)}"/>`);
  const k = (r * 1.25) / 24;
  o.push(`<path class="pic" fill-rule="evenodd" transform="translate(${f(X - 12 * k)} ${f(Y - 12 * k)}) scale(${f(k * 1000) / 1000})" d="${ICONS[iconName(m, s.type)]}"/>`);
  let dx = r + 0.1;
  if (s.ring !== null && s.ring !== undefined) {
    const rr = r + 0.09;
    const a = 2 * Math.PI * Math.min(s.ring, 0.999);
    o.push(`<circle class="prt" cx="${f(X)}" cy="${f(Y)}" r="${f(rr)}"/>`);
    if (s.ring > 0) o.push(`<path class="prg" d="M${f(X)},${f(Y - rr)} A${f(rr)},${f(rr)} 0 ${s.ring > 0.5 ? 1 : 0} 1 ${f(X + rr * Math.sin(a))},${f(Y - rr * Math.cos(a))}"/>`);
    dx = rr + 0.1;
  }
  if (s.bar !== null && s.bar !== undefined) {
    const bh = r * 1.7;
    const bx = left ? X - r - 0.17 : X + r + 0.08;
    const by = Y - bh / 2;
    o.push(`<rect class="pbo" x="${f(bx)}" y="${f(by)}" width="0.09" height="${f(bh)}" rx="0.025"/>`);
    if (s.bar > 0) o.push(`<rect class="pbf" x="${f(bx)}" y="${f(by)}" width="0.09" height="${f(bh * s.bar)}" rx="0.025"/>`);
    dx = r + 0.25;
  }
  const tx = left ? X - dx : X + dx;
  const name = labelText(m);
  const anchor = left ? 'end' : 'start';
  if (name) o.push(`<text class="pnm" x="${f(tx)}" y="${f(Y + ly + (s.sub ? -0.025 : 0.1) * sc)}" text-anchor="${anchor}" font-size="${f(0.3 * sc)}">${esc(name)}</text>`);
  if (s.sub) o.push(`<text class="psb" x="${f(tx)}" y="${f(Y + ly + 0.26 * sc)}" text-anchor="${anchor}" font-size="${f(0.25 * sc)}">${esc(s.sub)}</text>`);
  o.push(`<circle class="phit" cx="${f(X)}" cy="${f(Y)}" r="0.55"/>`);
  return `<g class="pin t-${s.tone}${s.active ? ' on' : ''}${s.missing ? ' miss' : ''}" data-pin="${idx}">${o.join('')}</g>`;
}

/** Sichtkegel am Boden. direction in Grad im Plan: 0 = nach rechts, 90 = nach vorn (Straße), -90 = nach hinten (Garten). */
export function coneSvg(m, pr, cls) {
  const c = m.cone || {};
  const L = num(c.length, 3);
  const dir = num(c.direction, 0);
  const sp = num(c.spread, 60);
  const [x, y] = m.pos;
  const p = [pr.P(x, y)];
  for (let i = 0; i <= 16; i++) {
    const a = ((dir - sp / 2 + (sp * i) / 16) * Math.PI) / 180;
    p.push(pr.P(x + L * Math.cos(a), y + L * Math.sin(a)));
  }
  return `<polygon class="cone ${cls}" points="${pts(p)}"/>`;
}

/** Lichtschein auf dem Boden eines Raums. glow: [x0, y0, x1, y1] in Metern. */
export function glowSvg(m, pr, id) {
  const [x0, y0, x1, y1] = m.glow.map(Number);
  const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => pr.P(x, y));
  const [cx, cy] = pr.P((x0 + x1) / 2, (y0 + y1) / 2);
  const rad = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 0.75;
  return `<radialGradient id="${id}" cx="${f(cx)}" cy="${f(cy)}" r="${f(rad)}" gradientUnits="userSpaceOnUse"><stop offset="0" class="gl0"/><stop offset="1" class="gl1"/></radialGradient><polygon points="${pts(q)}" fill="url(#${id})"/>`;
}

// ---------- Zusammenfassung für den Kopf ----------

/**
 * Zählt über alle Geschosse: Lichter an, offene Türen/Fenster, Bewegung, laufende Geräte, Rollos zu.
 * Liefert auch Titelzeile, Unterzeile und Stufe (good | motion | bad) für das Abzeichen.
 */
export function overview(floors, states, now, opts = {}) {
  const res = { lights: [], open: [], motion: [], running: [], covers: 0, coversClosed: 0, coversPartly: 0, missing: 0, ring: [] };
  for (const fl of floors) {
    for (const m of fl.markers) {
      if (m.summary === false) continue;
      const s = markerState(m, states, now, opts);
      const name = m.short || m.name || m.entity;
      if (s.missing && m.entity) res.missing++;
      if (s.type === 'light' && s.active) res.lights.push(name);
      if (s.type === 'opening' && s.active) res.open.push(name);
      if (s.type === 'motion' && s.active) res.motion.push(name);
      if (s.type === 'bell' && s.active) res.ring.push(name);
      if (s.type === 'appliance' && s.active) res.running.push(name);
      if (s.type === 'cover' && !s.missing) {
        res.covers++;
        if (s.bar !== null && s.bar >= 0.98) res.coversClosed++;
        else if (s.bar !== null && s.bar > 0.02) res.coversPartly++;
      }
    }
  }
  const parts = [];
  if (res.open.length) parts.push(`Offen: ${res.open.join(', ')}`);
  if (res.motion.length) parts.push(`Bewegung: ${res.motion.join(', ')}`);
  if (res.lights.length) parts.push(`Licht an: ${res.lights.join(', ')}`);
  if (res.running.length) parts.push(`Läuft: ${res.running.join(', ')}`);
  res.level = res.open.length ? 'bad' : res.motion.length || res.ring.length ? 'motion' : 'good';
  res.headline = res.open.length ? (res.open.length === 1 ? `${res.open[0]} offen` : `${res.open.length} Türen/Fenster offen`) : res.motion.length ? 'Bewegung' : 'Alles zu';
  res.sub = parts.length ? parts.join(' · ') : 'Keine Lichter an, alles ruhig';
  return res;
}
