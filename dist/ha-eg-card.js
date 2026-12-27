/* ha-eg-card – erzeugt aus src/, nicht von Hand ändern */
(() => {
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
function clock(t, now) {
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
function ago(t, now) {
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

const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

const DEFAULT_VIEW = { rotate: -15, tilt: 42, wall_height: 0.8, pin_height: 1.2, text: 1 };

/** Prüft und vervollständigt ein Geschoss. Wirft verständliche Fehler, damit HA sie in der Karte zeigt. */
function normalizeFloor(fl, i) {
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
function normalizePicture(p, name = 'picture') {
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
const seasonOf = (now) => ['winter', 'spring', 'summer', 'autumn'][Math.floor(((new Date(now).getMonth() + 1) % 12) / 3)];

/**
 * Liegt Schnee? Mit `cfg.entity` entscheidet diese (an oder Wert über 0). Sonst zählt das Wetter: bei „snowy“ sofort,
 * danach noch `cfg.hours` Stunden (Standard 12), solange es höchstens 3 Grad sind. `last` = Zeitpunkt des letzten Schneefalls.
 */
function snowState(cfg, weather, states, now, last) {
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
const pictureTime = (sun, night) => (night ? 'night' : sun && sun.elevation < 6 && sun.azimuth > 180 ? 'evening' : 'day');

/** Adresse des passenden Bildes. Fehlt eines, kommt das nächstbeste: Schnee → Winter → ohne Jahreszeit → irgendeines. */
function pictureUrl(pic, season, time) {
  const order = { night: ['night', 'evening', 'day'], evening: ['evening', 'day', 'night'], day: ['day', 'evening', 'night'] }[time];
  const sets = [pic.seasons[season], season === 'snow' ? pic.seasons.winter : null, pic, ...Object.values(pic.seasons)];
  for (const set of sets) {
    const k = set && order.find((x) => set[x]);
    if (k) return set[k];
  }
  return null;
}

/** Deckkraft der Lichtebene einer Lampe: folgt der Helligkeit, am Tag nur schwach. */
function lampOpacity(st, time) {
  if (!st || st.state !== 'on') return 0;
  const b = Number(st.attributes && st.attributes.brightness);
  const level = Number.isFinite(b) && b > 0 ? Math.sqrt(Math.min(1, b / 255)) : 1;
  return Math.round(level * { night: 1, evening: 0.8, day: 0.4 }[time] * 100) / 100;
}

/** Bildebene eines Geschosses (liegt als eigenes SVG hinter den Nadeln). Bilder ohne Adresse, die setzt die Karte bei Bedarf. */
function pictureSvg(fl, fi) {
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
function straightStair(st, name = 'stairs') {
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
function normalizeSchedules(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) throw new Error('ha-eg-card: "schedules" muss eine Liste sein');
  return list.map((s, i) => {
    if (!s || (!s.automation && !s.time)) throw new Error(`ha-eg-card: "schedules[${i}]" braucht automation oder time`);
    if (s.time && !String(s.time).startsWith('input_datetime.')) throw new Error(`ha-eg-card: "schedules[${i}].time" muss ein input_datetime sein`);
    return { ...s, name: s.name || s.automation || s.time };
  });
}

/** „06:45“, „06:45:00“ oder getippt „645“, „6.45“ in Minuten seit Mitternacht, sonst null. */
function parseTime(v) {
  const m = /^(\d{1,2})[:.]?(\d{2})(:\d{2})?$/.exec(String(v === undefined || v === null ? '' : v).trim());
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Ziffernblatt: eine Ziffer an die bisherige Eingabe anhängen („06“ + „4“ → „064“).
 * „7“ wird gleich zu „07“, nach vier Ziffern beginnt eine neue Eingabe. null, wenn daraus keine Uhrzeit werden kann.
 */
function padDigit(digits, d) {
  const cur = digits.length >= 4 ? '' : digits;
  const n = Number(d);
  if (cur === '') return n > 2 ? `0${n}` : String(n);
  if (cur === '2' && n > 3) return n < 6 ? `02${n}` : null;
  if (cur.length === 2 && n > 5) return null;
  return cur + n;
}

/** Eingabe des Ziffernblatts als Minuten: „0645“ → 405, „07“ → 7 Uhr. null, solange die Stunde fehlt. */
function padMinutes(digits) {
  return digits.length < 2 ? null : parseTime(digits.padEnd(4, '0'));
}

/** Minuten als „06:45“, über Mitternacht hinweg. */
function formatTime(min) {
  const v = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
}

/** Zustand eines Zeitplans. `on` ist null, wenn die Automation fehlt oder nicht angegeben ist, `minutes` null ohne lesbare Uhrzeit. */
function scheduleState(s, states) {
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
function isDark(theme, themes, before = false) {
  if (theme === 'light' || theme === 'dark') return theme === 'dark';
  return themes && typeof themes.darkMode === 'boolean' ? themes.darkMode : Boolean(before);
}

function normalizeConfig(config) {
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
function projection(w, d, view = DEFAULT_VIEW, level = 0) {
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
class Scene {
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
function labelLayout(fl, states, pr, view) {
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
function viewBox(floors, view = DEFAULT_VIEW, margin = 0.25) {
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
function floorLayers(fl, view = DEFAULT_VIEW) {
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
function watts(st) {
  if (!st || ['unknown', 'unavailable', ''].includes(st.state) || !Number.isFinite(Number(st.state))) return null;
  const unit = String((st.attributes && st.attributes.unit_of_measurement) || 'W');
  return Number(st.state) * ({ kW: 1000, MW: 1e6 }[unit] || 1);
}

/** „369 W“, ab 1000 W „1,4 kW“. */
function powerText(w) {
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
function energyTiles(en, states) {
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
function sunState(cfg, states) {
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
const sunOnSide = (sun, side) => Boolean(sun && sun.direct && NORMAL[side] && NORMAL[side][0] * sun.dir[0] + NORMAL[side][1] * sun.dir[1] > 0.1);

/** Fenster und Glastüren mit direkter Sonne: leuchtender Streifen auf der Schnittkante. */
function sunWindowsSvg(fl, sun, pr, view) {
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
function sunSvg(fl, sun, pr, vb) {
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
function sunTile(sun, now) {
  if (!sun) return null;
  const c = clock(sun.next, now);
  return { key: 'sun', name: 'Sonne', value: sun.up ? (sun.clear ? 'scheint' : 'bewölkt') : 'untergegangen', sub: c ? `${sun.up ? 'Untergang' : 'Aufgang'} ${c}` : '', on: sun.up && sun.clear };
}

// ---------- Nadeln: Art und Zustand ----------

const MOTION = ['motion', 'occupancy', 'presence', 'moving'];
const OPENING = ['door', 'window', 'garage_door', 'opening'];

/** Welche Art Nadel? light | switch | cover | motion | opening | bell | appliance | info */
function markerType(m, st) {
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
function coverPosition(st) {
  if (!st) return null;
  const p = st.attributes && st.attributes.current_position;
  if (Number.isFinite(Number(p)) && p !== null) return Math.max(0, Math.min(100, Number(p)));
  if (st.state === 'open') return 100;
  if (st.state === 'closed') return 0;
  return null;
}

/** Ampel-Text einer Status-Entität in einen Farbton übersetzen. */
function statusTone(state) {
  const s = String(state || '').toLowerCase();
  if (/^(ok|gut|grün|gruen|green|good|on|online|connected|home|normal|läuft)$/.test(s)) return 'good';
  if (/^(warn|warnung|gelb|yellow|warning|achtung)/.test(s)) return 'warn';
  if (/^(fehler|rot|red|bad|error|problem|offline|off|critical|kritisch|down)/.test(s)) return 'bad';
  return 'run';
}

/** Zahl mit Einheit aus einer Entität: „78 %“, „18 W“, „21,5 °C“. */
function valueText(st) {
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
function markerState(m, states, now, opts = {}) {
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
function tapAction(m, type) {
  if (m.tap) return m.tap;
  if (m.navigation_path) return 'navigate';
  if (type === 'light') return 'toggle';
  if (type === 'cover') return 'menu';
  if (!m.entity) return 'none';
  return 'more-info';
}

// ---------- Nadeln zeichnen ----------

/** Pfad eines Symbols nach Name oder mdi-Name, sonst null. */
function iconPath(name) {
  const i = String(name || '');
  return ICONS[i] || ICONS[MDI[i]] || null;
}

/** Kleine Symbole (24er-Raster), als Pfad in der Nadel. */
const ICONS = {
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

function iconName(m, type) {
  const i = m.icon ? String(m.icon) : '';
  if (ICONS[i]) return i;
  if (MDI[i]) return MDI[i];
  return TYPE_ICON[type] || 'dot';
}

/**
 * Eine Nadel: Schatten am Boden, Stiel, Kopf mit Symbol, Name und Zustand daneben.
 * `idx` landet in data-pin, damit die Karte Antippen und Halten zuordnen kann.
 */
function pinSvg(m, s, pr, view, idx, lay) {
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
function coneSvg(m, pr, cls) {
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
function glowSvg(m, pr, id) {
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
function overview(floors, states, now, opts = {}) {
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


const VERSION = '0.4.3';
const DESIGN_W = 1280;
const DESIGN_H = 1024;

// ---------- Symbole (Material Design Icons, Pfade vereinfacht) ----------

const svg = (d, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const I = {
  home: 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z',
  shield: 'M12 1 3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5zm-2 16-4-4 1.4-1.4L10 14.2l6.6-6.6L18 9z',
  alert: 'M12 2 1 21h22zm1 15h-2v-2h2zm0-4h-2V9h2z',
  walk: 'M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2a5 5 0 0 1-4.3-2.4l-1-1.6a2 2 0 0 0-2.5-.8L6 8.3V13h2V9.6z',
  close: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
  up: 'M7 14l5-5 5 5z',
  down: 'M7 10l5 5 5-5z',
  stop: 'M7 7h10v10H7z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm-1 3v6l5 3 1-1.7-4-2.3V7z',
  blinds: 'M3 3h18v2H3zm2 3h14v2.5H5zm0 3.5h14V12H5zm0 3.5h14v2.5H5zm0 3.5h14V19H5zM11 19.5h2V22h-2z',
  bulb: 'M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2zM9 21a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9z',
  door: 'M8 3h8a2 2 0 0 1 2 2v16H6V5a2 2 0 0 1 2-2zm7 9a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM4 21h16v1H4z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.9 3.5l2.8 2.8-1.4 1.4-2.8-2.8zm12.8 12.8 2.8 2.8-1.4 1.4-2.8-2.8zM19.1 3.5l1.4 1.4-2.8 2.8-1.4-1.4zM6.3 16.3l1.4 1.4-2.8 2.8-1.4-1.4z',
  solar: 'M4 4h16l3 14H1zm1.6 2-.8 4H11V6zm7.4 0v4h6.2l-.8-4zM4.400 12l-.8 4H11v-4zm8.600 0v4h7.400l-.8-4zM11 19h2v3h-2z',
  battery: 'M9 2h6v2h2a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2zm4 6-4 6h2.500v4l3.500-6h-2z',
  house: 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z',
  grid2: 'M8 2h8l1 5h4v2h-3.600l.8 4H21v2h-2.400L20 22h-2l-6-4.500L6 22H4l1.400-7H3v-2h2.800l.8-4H3V7h4zm1.700 2-.6 3h5.800l-.6-3zM8.700 9l-.8 4h8.200l-.8-4zm-1.200 6-.7 3.500 3.500-2.600L9.200 15zm7.300 0-1.100.9 3.500 2.600-.7-3.500z',
  grid: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  washer: 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm1 2v2h2V4zm4 0v2h2V4zm2 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
};
const ICON_PATH = (m, type) => ICONS[iconName(m, type)];
const icon = (mdi, fallback) => {
  const own = iconPath(mdi);
  if (own) return svg(own);
  return mdi && String(mdi).startsWith('mdi:') ? `<ha-icon class="ic" icon="${esc(mdi)}"></ha-icon>` : svg(fallback);
};

// ---------- Aussehen: dieselben Farben, Schrift und Abstände wie die anderen Wall-Panel-Karten ----------

const DARK = `--bg:#0F1418;--card:#182028;--inner:#1F2933;--line:#26313B;--text:#E8EEF2;--muted:#9AA8B4;--border:#33414D;
  --good:#5FD4B1;--warn:#F2B544;--bad:#FF6B6B;--motion:#FF9F5A;--ring:#B49CFF;--light:#FFD43B;--off:#6B7682;--panel:#CFD6DD;
  --fl:#222B34;--wt:#E3E8ED;--wf:#4B5560;--ws:#5D6873;--gl:#56636F;--fut:#55616D;--fuf:#3A4450;--stt:#4A5560;--stf:#2F3842;--hole:#2F3842;--sh:rgba(0,0,0,.35);
  --lawn:#1C2420;--bed:#1F2823;--pave:#1E262E;--street:#141A20;--obt:#2A333C;--obf:#222A32`;

const STYLE = `
:host{display:block;position:relative;overflow:hidden;box-sizing:border-box;font-family:Inter,Roboto,system-ui,sans-serif;background:var(--bg);
  --bg:#F2F4F6;--card:#FFFFFF;--inner:#EEF1F4;--line:#D9DFE5;--text:#16202A;--muted:#55626E;--border:#B5C0CA;
  --accent:#F2B544;--good:#1E9E7A;--warn:#C98A00;--bad:#D64545;--motion:#E07B39;--ring:#7C4DDB;
  --light:#E0A800;--off:#9AA3AD;--panel:#4A525C;
  --fl:#F4F6F8;--wt:#2A3038;--wf:#8A939D;--ws:#A9B1BA;--gl:#9AA4AE;--fut:#D6DBE0;--fuf:#B8BFC6;--stt:#E9ECEF;--stf:#D5D9DE;--hole:#D5D9DE;--sh:rgba(20,30,40,.10);
  --lawn:#EAEEE8;--bed:#E1E7DE;--pave:#ECEEF0;--street:#E2E5E8;--obt:#E6E9EC;--obf:#CBD1D7;--sun:#F2B544}
:host([data-theme="dark"]),.fcard.night{${DARK}}
.fcard.night{color:var(--text);--lawn:#121A16;--bed:#151D18;--pave:#161D23;--street:#0F1419;--obt:#202830;--obf:#1A2128}
*{box-sizing:border-box}
.stage{position:absolute;left:0;top:0;width:${DESIGN_W}px;height:${DESIGN_H}px;transform-origin:0 0;padding:16px;display:grid;gap:12px;
  grid-template-rows:112px minmax(0,1fr);background:var(--bg);color:var(--text);font-size:13px;line-height:1.3}
.card{background:var(--card);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0;overflow:hidden;position:relative}
h2{margin:0;font-size:11.5px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:8px}
.hd{display:flex;align-items:center;gap:10px;min-height:22px}
.hd .r{margin-left:auto;white-space:nowrap;font-size:12.5px;color:var(--muted);display:flex;align-items:center;gap:6px}
.ic{width:20px;height:20px;fill:currentColor;flex:none;--mdc-icon-size:20px}
h2 .ic{width:16px;height:16px;--mdc-icon-size:16px}
.num{font-variant-numeric:tabular-nums}
.pill{font-size:12px;font-weight:600;padding:3px 9px;border-radius:20px;background:var(--inner);color:var(--muted);display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.pill .ic{width:14px;height:14px;--mdc-icon-size:14px}
.pill.light{background:color-mix(in srgb,var(--light) 20%,transparent);color:var(--text)}
.pill.light .ic{color:var(--light)}
.pill.motion{background:color-mix(in srgb,var(--motion) 18%,transparent);color:var(--motion)}
.pill.good{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.pill.bad{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
.pill.ring{background:color-mix(in srgb,var(--ring) 16%,transparent);color:var(--ring)}
button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.btn{height:44px;border:1.5px solid var(--border);border-radius:10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 16px;font-size:14px;font-weight:600;color:var(--text);background:var(--card);white-space:nowrap}
.btn.on{background:var(--text);color:var(--card);border-color:var(--text)}
.btn.done{border-color:var(--good);background:var(--good);color:#fff}
.btn.fail{border-color:var(--bad);background:var(--bad);color:#fff}

/* Kopf: gleich aufgebaut wie bei den anderen Karten */
.head{grid-column:1 / -1;flex-direction:row;align-items:center;gap:22px;padding:18px 24px}
.badge{width:64px;height:64px;border-radius:16px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--good) 15%,transparent);color:var(--good)}
.badge .ic{width:38px;height:38px}
.head[data-level="motion"] .badge{background:color-mix(in srgb,var(--motion) 18%,transparent);color:var(--motion)}
.head[data-level="bad"] .badge{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
.ttl{font-size:30px;font-weight:800;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.head[data-level="bad"] .ttl{color:var(--bad)}
.sub{font-size:14px;color:var(--muted);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.htxt{min-width:0;flex:1}
.acts{display:flex;gap:8px;flex:none}
.today{width:470px;flex:none;background:var(--inner);border-radius:10px;padding:10px 14px;align-self:stretch;display:flex;flex-direction:column;justify-content:center;gap:8px}
.today h2{font-size:11px}
.pills{display:flex;gap:6px;flex-wrap:wrap}

/* Energie und Sonne */
.stage.has-strip{grid-template-rows:112px 58px minmax(0,1fr)}
.strip{grid-column:1 / -1;flex-direction:row;align-items:stretch;gap:0;padding:0 8px}
.et{flex:1;min-width:0;display:flex;align-items:center;gap:11px;padding:0 14px;border-left:1px solid var(--line)}
.et:first-child{border-left:0}
.et.link{cursor:pointer}
.et .ic{width:26px;height:26px;color:var(--off)}
.et.on .ic{color:var(--text)}
.et.on[data-k="sun"] .ic,.et.on[data-k="solar"] .ic{color:var(--sun)}
.et div{min-width:0;display:flex;flex-direction:column;line-height:1.25}
.et b{font-size:15.5px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.et b i{font-style:normal;font-weight:600;color:var(--muted);margin-right:6px}
.et div span{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}

/* Grundriss */
.floors{display:grid;gap:12px;min-height:0;grid-column:1 / -1}
.fcard{padding:14px 10px 10px}
.fcard .hd{padding:0 4px}
.tabs{display:flex;gap:5px}
button.tab{height:28px;padding:0 11px;border-radius:999px;border:1.5px solid var(--border);background:transparent;font-size:12px;font-weight:600;color:var(--text);white-space:nowrap}
button.tab.on{background:var(--text);color:var(--card);border-color:var(--text)}
.pw{flex:1;min-height:0;width:100%;position:relative}
.pw>svg{position:absolute;inset:0;width:100%;height:100%}
/* Bilder liegen in einem eigenen SVG hinter den Nadeln, damit deren Pulsieren sie nicht neu zeichnet */
.pic{pointer-events:none;opacity:0;transition:opacity .6s;will-change:transform}
.pic .pics{isolation:isolate}
.pic .ph,.pic .lp{opacity:0;transition:opacity 1.2s}.pic .ph.on{opacity:1}
.pic .lp{mix-blend-mode:screen}
.pw.photo .pic{opacity:1}
.pw.photo .drawn,.pw.photo .sunw,.pw.photo .sunw0{display:none}
.pw.photo .rms{fill:var(--text)}
.pw.photo .plan text{stroke-width:.09px}
.plan{display:block;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.plan text{paint-order:stroke;stroke:var(--card);stroke-width:.07px;stroke-linejoin:round;font-family:Inter,Roboto,system-ui,sans-serif}
.sh{fill:var(--sh)}.fl{fill:var(--fl)}.hole{fill:var(--hole)}.stl{fill:none;stroke:var(--wf);stroke-width:.015}
.wt{fill:var(--wt)}.wf{fill:var(--wf)}.ws{fill:var(--ws)}
.gt,.gf,.gs{fill:var(--gl);opacity:.55}
.fut{fill:var(--fut);stroke:var(--wf);stroke-width:.01}.fuf,.fus{fill:var(--fuf);stroke:var(--wf);stroke-width:.008}
.stt{fill:var(--stt);stroke:var(--wf);stroke-width:.01}.stf,.sts{fill:var(--stf);stroke:var(--wf);stroke-width:.008}
.gd{stroke:none}
.gd-lawn{fill:var(--lawn)}.gd-bed{fill:var(--bed)}.gd-paving{fill:var(--pave)}.gd-terrace{fill:var(--pave);stroke:var(--line);stroke-width:.015}.gd-street{fill:var(--street)}
.obt{fill:var(--obt);stroke:var(--line);stroke-width:.012}.obf,.obs{fill:var(--obf)}
.mk{fill:none;stroke:var(--wf);stroke-width:.02}.mkf{fill:var(--stf);stroke:var(--wf);stroke-width:.015}
.rm{fill:var(--text);font-weight:650;text-anchor:middle}
.rms{fill:var(--muted);font-weight:500;text-anchor:middle;letter-spacing:.02em}
.cone{fill:var(--motion);fill-opacity:.16;stroke:var(--motion);stroke-opacity:.5;stroke-width:.02}
.cone.idle{fill:var(--off);fill-opacity:.07;stroke:var(--off);stroke-opacity:.25;stroke-dasharray:.08 .06}
.gl0{stop-color:var(--light);stop-opacity:.34}.gl1{stop-color:var(--light);stop-opacity:.04}
.night .gl0{stop-opacity:.72}.night .gl1{stop-opacity:.2}
.sunw{fill:var(--sun);opacity:.95}
.sunw0{fill:none;stroke:var(--sun);stroke-width:.3;stroke-linejoin:round;opacity:.28}
.sunh{fill:var(--sun);opacity:.2}.sunc{fill:var(--sun)}.sunr{fill:none;stroke:var(--sun);stroke-width:.06;stroke-linecap:round}
.sun.dim{opacity:.45}.sun.dim .sunh{display:none}

/* Nadeln */
.pin{--c:var(--off);cursor:pointer}
.pin.t-light{--c:var(--light)}.pin.t-motion{--c:var(--motion)}.pin.t-good{--c:var(--good)}.pin.t-bad{--c:var(--bad)}
.pin.t-warn{--c:var(--warn)}.pin.t-run{--c:var(--text)}.pin.t-ring{--c:var(--ring)}.pin.t-panel{--c:var(--panel)}
.psh{fill:var(--sh)}
.pst{stroke:var(--c);stroke-width:.022}
.phd{fill:var(--card);stroke:var(--c);stroke-width:.04}
.pic{fill:var(--c)}
.pin.on .phd{fill:var(--c)}
.pin.on .pic{fill:var(--card)}
.phalo{fill:var(--c);opacity:.22}
.ppu{fill:none;stroke:var(--c);stroke-width:.035;transform-box:fill-box;transform-origin:center;animation:pu 1.6s ease-out infinite}
@keyframes pu{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.3);opacity:0}}
.prt{fill:none;stroke:var(--c);stroke-width:.045;opacity:.25}
.prg{fill:none;stroke:var(--c);stroke-width:.055;stroke-linecap:round}
.pbo{fill:none;stroke:var(--c);stroke-width:.016}
.pbf{fill:var(--c)}
.pnm{fill:var(--text);font-weight:650}
.psb{fill:var(--c);font-weight:650}
.pin.t-run .psb,.pin.t-off .psb{fill:var(--muted)}
.pin.miss .phd{stroke-dasharray:.06 .05}
.phit{fill:transparent}
.pin.press .phd{stroke-width:.08}

/* Zentrales Steuermenü */
.ctlbtn{background:var(--text);color:var(--card);border-color:var(--text)}
.ctl{width:1220px;height:880px;background:var(--card);border-radius:16px;padding:22px 24px;display:flex;flex-direction:column;gap:16px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.ctl .mhd .tabs{margin-left:auto}
.ctl .mhd .tabs + .x{margin-left:12px}
.ctl button.tab{height:36px;padding:0 16px;font-size:14px}
.quick2{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.qk{height:46px}
.qk[disabled]{opacity:.45}
.qg{display:flex;align-items:center;gap:6px;background:var(--inner);border-radius:12px;padding:4px 4px 4px 14px}
.qg > span{font-size:14px;font-weight:600;margin-right:4px}
.btn.sm{height:38px;padding:0 10px;font-size:13px;gap:4px}
.btn.sm .ic{width:20px;height:20px}
.crow{gap:8px}
.scheds{display:flex;gap:10px;flex-wrap:wrap}
.sch{flex:1;min-width:480px;display:flex;align-items:center;gap:10px;background:var(--inner);border-radius:12px;padding:8px 14px}
.sch>.ic{width:24px;height:24px;color:var(--muted);flex:none}
.sch .sn{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.sch .sn b{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sch .sn span{font-size:12.5px;color:var(--muted)}
.sch .sn .err{color:var(--bad);font-weight:600}
.sch .tm{width:88px;height:44px;border:1.5px solid var(--border);border-radius:10px;background:var(--card);color:var(--text);font:700 18px Inter,Roboto,system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:center;padding:0;cursor:pointer}
.sch .btn{width:48px;padding:0;font-size:20px}
.sch.off .tm{opacity:.5}
.sch button.tg{border:0;padding:0;cursor:pointer}
.sch button.tg::after{content:'';position:absolute;inset:-10px}
.sch .tg.on{background:var(--good)}.sch .tg.fail{background:var(--bad)}
/* Ziffernblatt für die Uhrzeit: das Wall Panel hat keine eigene Tastatur */
.padbg{position:absolute;inset:0;background:rgba(10,14,18,.5);display:grid;place-items:center;z-index:2}
.pad{width:380px;background:var(--card);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none;touch-action:manipulation}
.pad:focus{outline:none}
.pad .pt{display:flex;justify-content:space-between;align-items:baseline;font-size:17px;font-weight:700}
.pad .pt span{font-size:13px;font-weight:500;color:var(--muted)}
.pad .pv{height:76px;border-radius:12px;background:var(--inner);display:flex;align-items:center;justify-content:center;font-size:46px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.pad .pv i{font-style:normal;color:var(--off)}
.pad .keys{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.pad .btn{height:66px;font-size:26px;font-weight:700;background:var(--inner);padding:0}
.pad .btn:active{border-color:var(--text)}
.pad .btn[disabled]{opacity:.35}
.pad .btn.w{font-size:16px}
.pad .btn.ok{background:var(--text);color:var(--card);border-color:var(--text)}
.pad .keys2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.crow .btn.sm{width:34px;padding:0}
.cols{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:12px}
.col{background:var(--inner);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;min-height:0}
.col h2 .cnt{margin-left:auto;font-variant-numeric:tabular-nums}
.rows{display:flex;flex-direction:column;gap:8px;overflow:auto;min-height:0}
.none{color:var(--muted);font-size:13px;padding:6px 2px}
.crow{--c:var(--off);display:flex;align-items:center;gap:10px;background:var(--card);border-radius:10px;padding:8px 10px;min-height:58px;cursor:pointer;user-select:none;-webkit-user-select:none;border:1.5px solid transparent}
.crow.t-light{--c:var(--light)}.crow.t-motion{--c:var(--motion)}.crow.t-good{--c:var(--good)}.crow.t-bad{--c:var(--bad)}
.crow.t-warn{--c:var(--warn)}.crow.t-run{--c:var(--text)}.crow.t-ring{--c:var(--ring)}.crow.t-panel{--c:var(--panel)}
.crow.on{border-color:color-mix(in srgb,var(--c) 55%,transparent)}
.crow.t-light.on{background:color-mix(in srgb,var(--light) 14%,var(--card))}
.cic{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;border:2px solid var(--c);color:var(--c)}
.crow.on .cic{background:var(--c);color:var(--card)}
.crow.miss .cic{border-style:dashed}
.cic .ic{width:20px;height:20px}
.cn{flex:1;min-width:0;display:flex;flex-direction:column}
.cn b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cn span{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crow.on .cn span,.crow.t-bad .cn span,.crow.t-motion .cn span{color:var(--c);font-weight:600}
.crow.t-run .cn span{color:var(--muted)}
.cn i{font-style:normal;font-weight:700;color:var(--muted);margin-right:6px}
.tg{width:46px;height:28px;border-radius:14px;background:var(--line);position:relative;flex:none}
.tg b{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}
.tg.on{background:var(--light)}
.tg.on b{left:21px}
.cbar{width:8px;height:34px;border-radius:3px;border:1.5px solid var(--c);position:relative;flex:none;overflow:hidden}
.cbar i{position:absolute;left:0;right:0;top:0;background:var(--c)}
.pct{font-weight:700;font-size:14px}

/* Rollo-Menü */
.over{position:absolute;inset:0;background:rgba(10,14,18,.45);display:grid;place-items:center;z-index:5}
.over[hidden]{display:none}
.menu{width:560px;background:var(--card);border-radius:16px;padding:22px 24px;display:flex;flex-direction:column;gap:16px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.mhd{display:flex;align-items:center;gap:14px}
.mhd .mi{width:48px;height:48px;border-radius:12px;background:var(--inner);display:grid;place-items:center;flex:none}
.mhd .mi .ic{width:28px;height:28px}
.mhd b{font-size:22px;font-weight:800;display:block}
.mhd span{font-size:14px;color:var(--muted)}
.mhd .x{margin-left:auto;width:44px;height:44px;border-radius:10px;border:1.5px solid var(--border);background:var(--card);display:grid;place-items:center}
.mrow{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.mrow .btn{height:56px;font-size:16px}
.mrow .btn .ic{width:26px;height:26px}
.slide{display:flex;flex-direction:column;gap:8px}
.slide .l{display:flex;justify-content:space-between;font-size:13px;color:var(--muted)}
.slide .l b{color:var(--text);font-size:15px}
.slide input{flex:1;min-width:0;height:44px;accent-color:var(--text)}
.srow{display:flex;align-items:center;gap:10px}
.btn.step{width:56px;height:48px;padding:0;font-size:17px;font-variant-numeric:tabular-nums}
.slide input::-webkit-slider-thumb{width:30px;height:30px}
.slide input::-moz-range-thumb{width:30px;height:30px}
.quick{display:flex;gap:8px}
.quick .btn{flex:1;height:40px;font-size:13px}
.sched{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);background:var(--inner);border-radius:10px;padding:10px 12px}
.sched b{color:var(--text)}
.grp{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:14px}
.grp h2{margin-bottom:2px}
.grow{display:flex;align-items:center;gap:8px}
.grow span{flex:1;font-size:14px;font-weight:600}
.grow .btn{height:40px;padding:0 14px;font-size:13px}
`;

class HaEgCard extends HTMLElement {
  setConfig(config) {
    this._config = normalizeConfig(config);
    this._sched = {};
    this._teardown();
    this._started = false;
    if (this._hass && this.isConnected) this._start();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (this.isConnected && !this._started) this._start();
    if (!old || !this._watch || this._watch.some((id) => old.states[id] !== hass.states[id]) || (old.themes && hass.themes && old.themes.darkMode !== hass.themes.darkMode)) this._queue();
  }

  getCardSize() {
    return 12;
  }

  connectedCallback() {
    if (this._hass && this._config && !this._started) this._start();
  }

  disconnectedCallback() {
    this._teardown();
    this._started = false;
  }

  _start() {
    this._started = true;
    const c = this._config;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    this.style.height = String(c.height || 'calc(100vh - var(--header-height, 56px))');
    const floors = c.floors;
    const side = floors.length <= 2 && c.layout !== 'tabs';
    this._floor = 0;
    this._vb = viewBox(floors, c.view);
    this._hasStrip = Boolean(c.energy || c.sun);
    this._pr = floors.map((fl) => projection(fl.w, fl.d, c.view, fl.level));
    const layers = floors.map((fl) => floorLayers(fl, c.view));
    const pic = (i) => (floors[i].picture ? `<svg class="pic" viewBox="${this._vb.join(' ')}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${pictureSvg(floors[i], i)}</svg>` : '');
    const plan = (i) => `<div class="pw" data-floor="${i}">${pic(i)}<svg class="plan" data-floor="${i}" viewBox="${this._vb.join(' ')}" preserveAspectRatio="xMidYMid meet">
        <g class="drawn">${layers[i].under}</g><g data-fx="${i}"></g><g class="drawn">${layers[i].scene}</g><g data-sun="${i}"></g><g>${layers[i].labels}</g><g data-pins="${i}"></g></svg></div>`;
    const tabs = floors.map((fl, i) => `<button class="tab${i ? '' : ' on'}" data-tab="${i}">${esc(fl.name)}</button>`).join('');
    const cards = side
      ? floors.map((fl, i) => `<div class="card fcard"><div class="hd"><h2>${esc(fl.title)}</h2><span class="r" data-fsum="${i}"></span></div>${plan(i)}</div>`).join('')
      : `<div class="card fcard"><div class="hd"><div class="tabs">${tabs}</div><span class="r" data-fsum="all"></span></div>${floors.map((_, i) => plan(i)).join('')}</div>`;
    const ctl = c.control === false ? '' : `<button class="btn ctlbtn" id="ctlbtn">${svg(I.grid)}Alles steuern</button>`;
    const acts = ctl + (c.actions || []).map((a, i) => `<button class="btn" data-act="${i}">${icon(a.icon, I.blinds)}${esc(a.name || '')}</button>`).join('');

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="stage${this._hasStrip ? ' has-strip' : ''}">
      <div class="card head" id="head"><div class="badge" id="badge"></div><div class="htxt"><div class="ttl" id="ttl"></div><div class="sub" id="sub"></div></div>
        ${acts ? `<div class="acts">${acts}</div>` : ''}
        <div class="today"><h2>${esc(c.title)} · jetzt</h2><div class="pills" id="pills"></div></div>
      </div>
      ${this._hasStrip ? '<div class="card strip" id="strip"></div>' : ''}
      <div class="floors" style="grid-template-columns:${side ? `repeat(${floors.length},minmax(0,1fr))` : '1fr'}">${cards}</div>
      <div class="over" id="over" hidden></div>
    </div>`;

    const $ = (s) => this.shadowRoot.querySelector(s);
    this._el = { stage: $('.stage'), head: $('#head'), badge: $('#badge'), ttl: $('#ttl'), sub: $('#sub'), pills: $('#pills'), strip: $('#strip'), over: $('#over') };
    this._plans = [...this.shadowRoot.querySelectorAll('svg.plan')];
    this._side = side;
    this.shadowRoot.querySelectorAll('.pic image').forEach((im) => {
      im.addEventListener('load', () => {
        im.dataset.ok = im.getAttribute('href');
        delete im.dataset.failed;
        this._queue();
      });
      im.addEventListener('error', () => {
        if (!im.dataset.failed) console.warn('ha-eg-card: Bild nicht geladen, neuer Versuch alle 30 Sekunden:', im.getAttribute('href'));
        im.dataset.failed = String(performance.now());
      });
    });
    if (!side) this._showFloor(0);

    // Welche Entitäten verändern das Bild?
    const ids = new Set();
    for (const fl of floors) {
      for (const m of fl.markers) for (const k of ['entity', 'value', 'status', 'operation', 'progress', 'finish', 'schedule', 'power']) if (m[k]) ids.add(m[k]);
    }
    if (c.energy) for (const k of ['solar', 'soc', 'battery', 'house', 'grid_import', 'grid_export']) if (c.energy[k]) ids.add(c.energy[k]);
    if (c.sun) ids.add(c.sun.entity || 'sun.sun');
    for (const s of c.schedules) for (const k of ['automation', 'time']) if (s[k]) ids.add(s[k]);
    if (c.sun && c.sun.weather) ids.add(c.sun.weather);
    if (c.snow && c.snow.entity) ids.add(c.snow.entity);
    this._watch = [...ids];

    this._wirePins();
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this._showFloor(Number(b.dataset.tab))));
    this.shadowRoot.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => this._action(b, c.actions[Number(b.dataset.act)])));
    this._el.over.addEventListener('click', (e) => {
      if (e.target === this._el.over) this._closeMenu();
    });
    const cb = this.shadowRoot.querySelector('#ctlbtn');
    if (cb) cb.addEventListener('click', () => this._openControl());
    if (this._el.strip) this._el.strip.addEventListener('click', (e) => {
      const t = e.target.closest && e.target.closest('.et.link');
      if (t) this._navigate(c.energy.navigation_path);
    });

    this._timers = [setInterval(() => this._queue(), 30000)];
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(this);
    }
    this._fit();
    this._queue();
  }

  /** Die Entwurfsfläche 1280 × 1024 als Ganzes auf die verfügbare Größe skalieren und mittig setzen. */
  _fit() {
    const stage = this._el && this._el.stage;
    if (!stage) return;
    const w = this.clientWidth;
    const h = this.clientHeight;
    if (!w || !h) return;
    const k = Math.min(w / DESIGN_W, h / DESIGN_H);
    stage.style.transform = `translate(${Math.max(0, (w - DESIGN_W * k) / 2)}px, ${Math.max(0, (h - DESIGN_H * k) / 2)}px) scale(${k})`;
  }

  _teardown() {
    if (this._ro) this._ro.disconnect();
    this._ro = null;
    (this._timers || []).forEach(clearInterval);
    this._timers = [];
    clearTimeout(this._menuT);
    clearTimeout(this._holdT);
    cancelAnimationFrame(this._raf);
    // Sonst wartet _queue ewig auf das abgebrochene Bild und die Karte bliebe leer
    this._raf = 0;
    this._el = null;
  }

  _queue() {
    if (this._raf) return;
    const run = () => {
      this._raf = 0;
      this._render();
    };
    this._raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(run) : setTimeout(run, 0);
  }

  _showFloor(i) {
    this._floor = i;
    this._plans.map((p) => p.parentNode).forEach((p) => {
      p.style.display = Number(p.dataset.floor) === i ? '' : 'none';
    });
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', Number(b.dataset.tab) === i));
  }

  /** Jahreszeit fürs Bild. Merkt sich im Browser, wann es zuletzt geschneit hat, damit der Schnee liegen bleibt. */
  _season(now) {
    const c = this._config;
    if (c.season && c.season !== 'auto') return c.season;
    const key = 'ha-eg-card-schnee';
    let last = 0;
    try {
      last = Number(localStorage.getItem(key)) || 0;
    } catch (e) { /* ohne Speicher zählt nur das aktuelle Wetter */ }
    const s = snowState(c.snow, c.sun && c.sun.weather, this._hass.states, now, last);
    if (s.falling) {
      try {
        localStorage.setItem(key, String(now.getTime()));
      } catch (e) { /* siehe oben */ }
    }
    return s.snow ? 'snow' : seasonOf(now);
  }

  /** Bild und Lichtebenen eines Geschosses. Lädt nur, was gerade gebraucht wird. Liefert true, wenn ein Bild steht. */
  _picture(fi, season, time) {
    const fl = this._config.floors[fi];
    if (!fl.picture) return false;
    const wrap = this._plans[fi].parentNode;
    const ok = (im, url) => im.dataset.ok === url;
    const load = (im, url) => {
      if (im.getAttribute('href') !== url) {
        delete im.dataset.failed;
        im.setAttribute('href', url);
      } else if (im.dataset.failed && performance.now() - Number(im.dataset.failed) > 25000) {
        // Home Assistant war kurz nicht erreichbar (Neustart, WLAN): noch einmal laden, sonst bliebe das gezeichnete Haus stehen.
        im.dataset.failed = String(performance.now());
        im.removeAttribute('href');
        im.setAttribute('href', url);
      }
      return ok(im, url);
    };
    // Zwei Bilder übereinander: Das neue lädt verdeckt und wird erst dann übergeblendet.
    // Bis dahin (oder bei falscher Adresse) bleibt das alte bzw. das gezeichnete Haus stehen.
    const [low, top] = wrap.querySelectorAll('.ph');
    const url = pictureUrl(fl.picture, season, time);
    const shown = top.classList.contains('on') ? top : low;
    if (!ok(shown, url)) {
      const next = shown === low ? top : low;
      const first = !wrap.classList.contains('photo');
      if (load(first ? low : next, url)) {
        top.classList.toggle('on', !first && next === top);
        wrap.classList.add('photo');
      }
    } else wrap.classList.add('photo');
    fl.markers.forEach((m, mi) => {
      if (!m.light_picture) return;
      const o = lampOpacity(this._hass.states[m.entity], time);
      const lp = wrap.querySelector(`[data-lamp="${mi}"]`);
      if (o && !load(lp, m.light_picture)) return;
      lp.style.opacity = o;
    });
    return wrap.classList.contains('photo');
  }

  // ---------- Antippen und Halten ----------

  _marker(key) {
    const [fi, mi] = String(key).split('-').map(Number);
    const fl = this._config.floors[fi];
    return fl && fl.markers[mi];
  }

  _wirePins() {
    const hold = Number(this._config.hold_ms) || 500;
    for (const p of this._plans) {
      p.addEventListener('pointerdown', (e) => {
        const g = e.target.closest && e.target.closest('.pin');
        if (!g) return;
        this._press = { g, key: g.dataset.pin, held: false };
        g.classList.add('press');
        clearTimeout(this._holdT);
        this._holdT = setTimeout(() => {
          if (!this._press) return;
          this._press.held = true;
          g.classList.remove('press');
          const m = this._marker(this._press.key);
          if (m && m.entity) this._moreInfo(m.entity);
        }, hold);
      });
      const end = (fire) => () => {
        clearTimeout(this._holdT);
        const pr = this._press;
        this._press = null;
        if (!pr) return;
        pr.g.classList.remove('press');
        if (fire && !pr.held) this._tap(this._marker(pr.key));
      };
      p.addEventListener('pointerup', end(true));
      p.addEventListener('pointercancel', end(false));
      p.addEventListener('pointerleave', end(false));
    }
  }

  _tap(m) {
    if (!m) return;
    const st = m.entity ? this._hass.states[m.entity] : null;
    const type = markerType(m, st);
    const act = tapAction(m, type);
    if (act === 'toggle' && m.entity) {
      const domain = m.entity.split('.')[0];
      return this._call(['light', 'switch', 'fan', 'input_boolean'].includes(domain) ? domain : 'homeassistant', 'toggle', { entity_id: m.entity });
    }
    if (act === 'menu' && type === 'cover') return this._openMenu(m);
    if (act === 'navigate' && m.navigation_path) {
      return this._navigate(m.navigation_path);
    }
    if (act === 'more-info' && m.entity) this._moreInfo(m.entity);
    return null;
  }

  _navigate(path) {
    history.pushState(null, '', path);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    return null;
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  async _action(btn, a) {
    if (!a || !a.service) return;
    const [domain, service] = String(a.service).split('.');
    const ok = await this._call(domain, service, { ...(a.entity ? { entity_id: a.entity } : {}), ...(a.data || {}) });
    btn.classList.add(ok ? 'done' : 'fail');
    setTimeout(() => btn.classList.remove('done', 'fail'), 1500);
  }

  async _call(domain, service, data) {
    try {
      await this._hass.callService(domain, service, data);
      return true;
    } catch (e) {
      console.warn('ha-eg-card:', domain, service, e);
      return false;
    }
  }

  // ---------- Rollo-Menü ----------

  _openMenu(m) {
    this._menu = m;
    this._renderMenu(true);
    this._el.over.hidden = false;
    this._armMenuClose();
  }

  _armMenuClose(sec) {
    clearTimeout(this._menuT);
    const s = sec || Number(this._config.menu_close_s) || 20;
    this._menuT = setTimeout(() => this._closeMenu(), s * 1000);
  }

  _closeMenu() {
    clearTimeout(this._menuT);
    this._menu = null;
    this._ctl = null;
    this._pad = null;
    if (this._el) {
      this._el.over.hidden = true;
      this._el.over.innerHTML = '';
    }
  }

  _renderMenu(build) {
    const m = this._menu;
    const e = this._el;
    if (!m || !e) return;
    const h = this._hass;
    const st = h.states[m.entity];
    const pos = coverPosition(st);
    const moving = st && (st.state === 'opening' || st.state === 'closing');
    const stateText = !st ? 'fehlt' : st.state === 'unavailable' ? 'nicht erreichbar' : moving ? (st.state === 'opening' ? 'fährt hoch …' : 'fährt runter …') : pos === null ? st.state : pos === 100 ? 'ganz offen' : pos === 0 ? 'ganz zu' : `${Math.round(pos)} % offen`;
    if (!build) {
      const s = e.over.querySelector('#mstate');
      if (s) s.textContent = stateText;
      const v = e.over.querySelector('#mval');
      const r = e.over.querySelector('#mrange');
      if (v && r && pos !== null && !this._dragging) {
        r.value = String(Math.round(pos));
        v.textContent = `${Math.round(pos)} %`;
      }
      const sc = e.over.querySelector('#msched');
      if (sc && m.schedule) sc.textContent = valueText(h.states[m.schedule]) || 'kein Zeitplan';
      return;
    }
    const feat = Number(st && st.attributes && st.attributes.supported_features) || 0;
    const canPos = pos !== null && (feat & 4 || (st && st.attributes && st.attributes.current_position !== undefined));
    const groups = (m.groups || this._config.cover_groups || []).filter((g) => g && g.entity);
    e.over.innerHTML = `<div class="menu" role="dialog">
      <div class="mhd"><div class="mi">${svg(I.blinds)}</div><div><b>${esc(m.name || m.entity)}</b><span id="mstate">${esc(stateText)}</span></div><button class="x" data-m="close" aria-label="Schließen">${svg(I.close)}</button></div>
      <div class="mrow"><button class="btn" data-m="open">${svg(I.up)}Auf</button><button class="btn" data-m="stop">${svg(I.stop)}Stopp</button><button class="btn" data-m="close_cover">${svg(I.down)}Zu</button></div>
      ${canPos ? `<div class="slide"><div class="l"><span>Wie weit offen?</span><b class="num" id="mval">${Math.round(pos)} %</b></div><div class="srow"><button class="btn step" data-step="-1" aria-label="1 % weiter zu">−1</button><input type="range" min="0" max="100" step="1" value="${Math.round(pos)}" id="mrange"><button class="btn step" data-step="1" aria-label="1 % weiter auf">+1</button></div>
        <div class="quick">${[25, 50, 75].map((p) => `<button class="btn" data-pos="${p}">${p} % offen</button>`).join('')}</div></div>` : ''}
      ${m.schedule ? `<div class="sched">${svg(I.clock)}<span>Zeitplan: <b id="msched">${esc(valueText(h.states[m.schedule]) || 'kein Zeitplan')}</b></span></div>` : ''}
      ${groups.length ? `<div class="grp"><h2>Mehrere auf einmal</h2>${groups.map((g, i) => `<div class="grow"><span>${esc(g.name || g.entity)}</span><button class="btn" data-g="${i}" data-s="open_cover">${svg(I.up)}Auf</button><button class="btn" data-g="${i}" data-s="stop_cover">${svg(I.stop)}</button><button class="btn" data-g="${i}" data-s="close_cover">${svg(I.down)}Zu</button></div>`).join('')}</div>` : ''}
    </div>`;
    const id = { entity_id: m.entity };
    const flash = async (btn, p) => {
      this._armMenuClose();
      const ok = await p;
      btn.classList.add(ok ? 'done' : 'fail');
      setTimeout(() => btn.classList.remove('done', 'fail'), 1200);
    };
    e.over.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.m;
      if (k === 'close') return this._closeMenu();
      const svc = { open: 'open_cover', stop: 'stop_cover', close_cover: 'close_cover' }[k];
      return flash(b, this._call('cover', svc, id));
    }));
    e.over.querySelectorAll('[data-pos]').forEach((b) => b.addEventListener('click', () => flash(b, this._call('cover', 'set_cover_position', { ...id, position: Number(b.dataset.pos) }))));
    e.over.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => flash(b, this._call('cover', b.dataset.s, { entity_id: groups[Number(b.dataset.g)].entity }))));
    const r = e.over.querySelector('#mrange');
    if (r) {
      const v = e.over.querySelector('#mval');
      r.addEventListener('input', () => {
        this._dragging = true;
        v.textContent = `${r.value} %`;
        this._armMenuClose();
      });
      r.addEventListener('change', () => {
        this._dragging = false;
        this._call('cover', 'set_cover_position', { ...id, position: Number(r.value) });
      });
      // Feinschritte: jedes Tippen ±1 %, gefahren wird erst, wenn eine Weile nicht mehr getippt wurde
      e.over.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
        const nv = Math.max(0, Math.min(100, Number(r.value) + Number(b.dataset.step)));
        r.value = String(nv);
        v.textContent = `${nv} %`;
        this._dragging = true;
        this._armMenuClose();
        clearTimeout(this._stepT);
        this._stepT = setTimeout(() => {
          this._dragging = false;
          this._call('cover', 'set_cover_position', { ...id, position: nv });
        }, 900);
      }));
    }
  }

  // ---------- Zentrales Steuermenü: alles nach Art sortiert, ohne Suchen im Plan ----------

  _openControl() {
    this._menu = null;
    this._ctl = { floor: 'all' };
    this._el.over.hidden = false;
    this._renderControl();
    this._armMenuClose(Math.max(60, Number(this._config.menu_close_s) || 20));
  }

  _controlItems(now) {
    const h = this._hass;
    const c = this._config;
    const out = [];
    c.floors.forEach((fl, fi) => fl.markers.forEach((m, mi) => {
      if (!m.entity && !m.navigation_path) return;
      const s = markerState(m, h.states, now, { recent_s: c.recent_s });
      out.push({ m, s, fi, key: `${fi}-${mi}`, floor: fl.name });
    }));
    return out;
  }

  /** Eine Zeile je Zeitplan: Uhrzeit verstellen, Automation ein- und ausschalten. */
  _scheduleRow(s, i) {
    const st = scheduleState(s, this._hass.states);
    const p = this._sched[i] || {};
    const min = p.minutes === undefined ? st.minutes : p.minutes;
    const info = p.error || st.missing;
    const sub = info ? `<span class="err">${esc(info)}</span>` : `<span>${esc([s.days, st.on === false ? 'ausgeschaltet' : ''].filter(Boolean).join(' · ') || 'täglich')}</span>`;
    const time = s.time && min !== null
      ? `<button class="btn" data-sd="${i}" data-by="-5" aria-label="5 Minuten früher">−</button><button class="tm" data-st="${i}" data-min="${min}" aria-label="Uhrzeit ${esc(s.name)} eingeben">${formatTime(min)}</button><button class="btn" data-sd="${i}" data-by="5" aria-label="5 Minuten später">+</button>`
      : '';
    const sw = st.on !== null ? `<button class="tg${st.on ? ' on' : ''}" role="switch" aria-checked="${st.on}" aria-label="${esc(s.name)}" data-sw="${i}"><b></b></button>` : '';
    return `<div class="sch${st.on === false ? ' off' : ''}">${svg(I.clock)}<div class="sn"><b>${esc(s.name)}</b>${sub}</div>${time}${sw}</div>`;
  }

  /** Neue Uhrzeit sofort anzeigen und erst speichern, wenn kurz nicht mehr getippt wurde. */
  _setSchedule(i, minutes) {
    const old = this._sched[i];
    if (old) clearTimeout(old.timer);
    const p = { minutes: parseTime(formatTime(minutes)) };
    this._sched[i] = p;
    const done = (error) => {
      if (this._sched[i] !== p) return;
      if (error) this._sched[i] = { error };
      else delete this._sched[i];
      if (this._ctl) this._renderControl();
    };
    p.timer = setTimeout(async () => {
      const ok = await this._call('input_datetime', 'set_datetime', { entity_id: this._config.schedules[i].time, time: `${formatTime(p.minutes)}:00` });
      // Kurz warten, bis Home Assistant den neuen Wert meldet, sonst springt die Anzeige zurück
      if (ok) p.timer = setTimeout(done, 1500);
      else done('Nicht gespeichert');
    }, 800);
    this._renderControl();
  }

  /** Ziffernblatt über „Alles steuern“. Eine angeschlossene Tastatur geht ebenso (Ziffern, Rücktaste, Enter, Esc). */
  _openPad(i, old, keep) {
    const bg = document.createElement('div');
    const p = { digits: '' };
    this._pad = p;
    bg.className = 'padbg';
    bg.innerHTML = `<div class="pad" role="dialog" aria-label="Uhrzeit eingeben" tabindex="-1">
      <div class="pt">${esc(this._config.schedules[i].name)}<span>bisher ${formatTime(old)}</span></div>
      <div class="pv" aria-live="polite"></div>
      <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => `<button class="btn" data-d="${d}">${d}</button>`).join('')}<button class="btn w" data-d="clear">Leeren</button><button class="btn" data-d="0">0</button><button class="btn" data-d="back" aria-label="Letzte Ziffer löschen">⌫</button></div>
      <div class="keys2"><button class="btn w" data-d="cancel">Abbrechen</button><button class="btn w ok" data-d="ok">Übernehmen</button></div>
    </div>`;
    const draw = () => {
      const t = p.digits;
      const at = (n) => t[n] || '<i>–</i>';
      bg.querySelector('.pv').innerHTML = `<span>${at(0)}${at(1)}:${at(2)}${at(3)}</span>`;
      bg.querySelectorAll('[data-d]').forEach((b) => {
        const d = b.dataset.d;
        b.disabled = d === 'ok' ? padMinutes(t) === null : d === 'back' || d === 'clear' ? !t : d !== 'cancel' && padDigit(t, d) === null;
      });
    };
    const press = (d) => {
      keep();
      if (d === 'cancel' || d === 'ok') {
        const min = d === 'ok' ? padMinutes(p.digits) : null;
        if (d === 'ok' && min === null) return;
        this._pad = null;
        bg.remove();
        if (min !== null && min !== old) this._setSchedule(i, min);
        else this._renderControl();
        return;
      }
      if (d === 'clear') p.digits = '';
      else if (d === 'back') p.digits = p.digits.slice(0, -1);
      else p.digits = padDigit(p.digits, d) || p.digits;
      draw();
    };
    bg.addEventListener('click', (ev) => {
      if (ev.target === bg) return press('cancel');
      const b = ev.target.closest('[data-d]');
      if (!b) return;
      press(b.dataset.d);
      // Der Knopf kann jetzt gesperrt sein und nähme dann keine Tasten mehr an
      if (this._pad === p && ev.detail) bg.querySelector('.pad').focus({ preventScroll: true });
    });
    bg.addEventListener('keydown', (ev) => {
      const d = /^\d$/.test(ev.key) ? ev.key : { Backspace: 'back', Escape: 'cancel' }[ev.key] || (ev.key === 'Enter' && !ev.target.closest('button') ? 'ok' : null);
      // Sonst löst Home Assistant mit denselben Tasten eigene Kurzbefehle aus
      ev.stopPropagation();
      if (d) { ev.preventDefault(); press(d); }
    });
    this._el.over.appendChild(bg);
    draw();
    bg.querySelector('.pad').focus({ preventScroll: true });
  }

  _renderControl() {
    const e = this._el;
    const st = this._ctl;
    if (!e || !st) return;
    // Nicht neu zeichnen, solange jemand eine Uhrzeit eintippt
    if (this._pad) return;
    const c = this._config;
    const now = new Date();
    const all = this._controlItems(now);
    const items = all.filter((it) => st.floor === 'all' || String(it.fi) === st.floor);
    const groups = [
      ['Licht', I.bulb, items.filter((it) => it.s.type === 'light')],
      ['Rollos', I.blinds, items.filter((it) => it.s.type === 'cover')],
      ['Geräte', I.washer, items.filter((it) => ['appliance', 'switch', 'info'].includes(it.s.type))],
      ['Türen, Fenster, Bewegung', I.door, items.filter((it) => ['opening', 'motion', 'bell'].includes(it.s.type))],
    ];
    const multi = c.floors.length > 1;
    const row = (it) => {
      const { m, s } = it;
      // In der Spalte steht die Art schon in der Überschrift: „Rollo links“ → „links“, „Licht Clara“ → „Clara“.
      const raw = String(m.name || m.entity);
      const cut = { cover: /^(rollo|rollladen|rolladen|jalousie)\s+/i, light: /^(licht|lampe)\s+/i }[s.type];
      const short = cut ? raw.replace(cut, '') : raw;
      const name = esc(short ? short.charAt(0).toUpperCase() + short.slice(1) : raw);
      const where = multi ? `<i>${esc(it.floor)}</i>` : '';
      const state = s.sub || (['light', 'switch', 'appliance'].includes(s.type) ? 'aus' : s.type === 'cover' ? 'offen' : s.type === 'opening' ? 'zu' : s.type === 'motion' ? 'ruhig' : '');
      let ctl = '';
      if (s.type === 'light') ctl = `<span class="tg${s.active ? ' on' : ''}"><b></b></span>`;
      else if (s.type === 'cover') ctl = `<span class="cbar"><i style="height:${Math.round((s.bar || 0) * 100)}%"></i></span><button class="btn sm" data-cv="${it.key}" data-s="open_cover" aria-label="Auf">${svg(I.up)}</button><button class="btn sm" data-cv="${it.key}" data-s="close_cover" aria-label="Zu">${svg(I.down)}</button>`;
      else if (s.ring !== null && s.ring !== undefined) ctl = `<span class="pct num">${Math.round(s.ring * 100)} %</span>`;
      return `<div class="crow t-${s.tone}${s.active ? ' on' : ''}${s.missing ? ' miss' : ''}" data-ck="${it.key}"><span class="cic">${svg(ICON_PATH(m, s.type))}</span><span class="cn"><b>${name}</b><span>${where}${esc(state)}</span></span>${ctl}</div>`;
    };
    const lightsOn = all.filter((it) => it.s.type === 'light' && it.s.active);
    const quick = [
      `<button class="btn qk" data-q="lights"${lightsOn.length ? '' : ' disabled'}>${svg(I.bulb)}Alle Lichter aus${lightsOn.length ? ` (${lightsOn.length})` : ''}</button>`,
      ...(c.cover_groups || []).map((g, i) => `<span class="qg"><span>${esc(g.name || g.entity)}</span><button class="btn sm" data-qg="${i}" data-s="open_cover">${svg(I.up)}Auf</button><button class="btn sm" data-qg="${i}" data-s="close_cover">${svg(I.down)}Zu</button></span>`),
    ];
    const tabs = multi ? `<div class="tabs"><button class="tab${st.floor === 'all' ? ' on' : ''}" data-cf="all">Alle</button>${c.floors.map((fl, i) => `<button class="tab${st.floor === String(i) ? ' on' : ''}" data-cf="${i}">${esc(fl.name)}</button>`).join('')}</div>` : '';
    e.over.innerHTML = `<div class="ctl" role="dialog">
      <div class="mhd"><div class="mi">${svg(I.grid)}</div><div><b>Alles steuern</b><span>Antippen schaltet · halten zeigt Details</span></div>${tabs}<button class="x" data-m="close" aria-label="Schließen">${svg(I.close)}</button></div>
      <div class="quick2">${quick.join('')}</div>
      ${c.schedules.length ? `<div class="scheds">${c.schedules.map((s, i) => this._scheduleRow(s, i)).join('')}</div>` : ''}
      <div class="cols">${groups.map(([t, ic, list]) => `<div class="col"><h2>${svg(ic)}${esc(t)}<span class="cnt">${list.length}</span></h2><div class="rows">${list.length ? list.map(row).join('') : '<div class="none">nichts hier</div>'}</div></div>`).join('')}</div>
    </div>`;
    const keep = () => this._armMenuClose(Math.max(60, Number(c.menu_close_s) || 20));
    e.over.querySelector('[data-m="close"]').addEventListener('click', () => this._closeMenu());
    e.over.querySelectorAll('[data-cf]').forEach((b) => b.addEventListener('click', () => { st.floor = b.dataset.cf; keep(); this._renderControl(); }));
    const flash = async (b, p) => { keep(); const ok = await p; b.classList.add(ok ? 'done' : 'fail'); setTimeout(() => b.classList.remove('done', 'fail'), 1200); };
    e.over.querySelectorAll('[data-cv]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); flash(b, this._call('cover', b.dataset.s, { entity_id: this._marker(b.dataset.cv).entity })); }));
    e.over.querySelectorAll('[data-qg]').forEach((b) => b.addEventListener('click', () => flash(b, this._call('cover', b.dataset.s, { entity_id: c.cover_groups[Number(b.dataset.qg)].entity }))));
    e.over.querySelectorAll('[data-sd]').forEach((b) => b.addEventListener('click', () => {
      keep();
      const i = Number(b.dataset.sd);
      this._setSchedule(i, Number(e.over.querySelector(`[data-st="${i}"]`).dataset.min) + Number(b.dataset.by));
    }));
    e.over.querySelectorAll('[data-st]').forEach((f) => {
      f.addEventListener('click', () => { keep(); this._openPad(Number(f.dataset.st), Number(f.dataset.min), keep); });
    });
    e.over.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
      const s = c.schedules[Number(b.dataset.sw)];
      flash(b, this._call('automation', b.classList.contains('on') ? 'turn_off' : 'turn_on', { entity_id: s.automation }));
    }));
    const q = e.over.querySelector('[data-q="lights"]');
    if (q) q.addEventListener('click', () => flash(q, Promise.all(lightsOn.map((it) => { const d = it.m.entity.split('.')[0]; return this._call(['light', 'switch'].includes(d) ? d : 'homeassistant', 'turn_off', { entity_id: it.m.entity }); })).then((r) => r.every(Boolean))));
    const hold = Number(c.hold_ms) || 500;
    e.over.querySelectorAll('[data-ck]').forEach((r) => {
      let t = null;
      let held = false;
      r.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('button')) return;
        held = false;
        t = setTimeout(() => { held = true; const m = this._marker(r.dataset.ck); if (m && m.entity) this._moreInfo(m.entity); }, hold);
      });
      r.addEventListener('pointerup', (ev) => {
        if (ev.target.closest('button')) return;
        clearTimeout(t);
        if (held) return;
        keep();
        const m = this._marker(r.dataset.ck);
        const type = markerType(m, m.entity ? this._hass.states[m.entity] : null);
        if (type === 'cover') { this._ctl = null; this._openMenu(m); return; }
        this._tap(m);
      });
      r.addEventListener('pointerleave', () => clearTimeout(t));
    });
  }

  // ---------- Zeichnen ----------

  _render() {
    const h = this._hass;
    const c = this._config;
    const e = this._el;
    if (!h || !e) return;
    const now = new Date();
    this._dark = isDark(c.theme, h.themes, this._dark);
    this.setAttribute('data-theme', this._dark ? 'dark' : 'light');
    const opts = { recent_s: c.recent_s };

    const ov = overview(c.floors, h.states, now, opts);
    e.head.dataset.level = ov.level;
    e.badge.innerHTML = svg(ov.level === 'bad' ? I.alert : ov.level === 'motion' ? I.walk : I.shield);
    e.ttl.textContent = ov.headline;
    e.sub.textContent = ov.sub;
    const pills = [];
    pills.push(ov.lights.length ? `<span class="pill light">${svg(I.bulb)}${ov.lights.length} ${ov.lights.length === 1 ? 'Licht' : 'Lichter'} an</span>` : '<span class="pill">Alle Lichter aus</span>');
    pills.push(ov.open.length ? `<span class="pill bad">${svg(I.door)}${ov.open.length} offen</span>` : '<span class="pill good">Türen und Fenster zu</span>');
    if (ov.motion.length) pills.push(`<span class="pill motion">${svg(I.walk)}Bewegung</span>`);
    if (ov.ring.length) pills.push('<span class="pill ring">Klingel</span>');
    if (ov.covers) pills.push(`<span class="pill">${svg(I.blinds)}${ov.coversClosed ? `${ov.coversClosed} von ${ov.covers} Rollos unten` : ov.coversPartly ? 'Rollos teils unten' : 'Rollos oben'}</span>`);
    if (ov.running.length) pills.push(`<span class="pill">${svg(I.washer)}${ov.running.join(', ')} läuft</span>`);
    if (ov.missing) pills.push(`<span class="pill bad">${ov.missing} ohne Verbindung</span>`);
    e.pills.innerHTML = pills.join('');

    const sun = sunState(c.sun, h.states);
    // Nachtansicht: folgt der Sonne, mit night: false aus, mit night: true immer an
    const night = c.night === true || (c.night !== false && Boolean(sun && sun.night));
    this.shadowRoot.querySelectorAll('.fcard').forEach((k) => k.classList.toggle('night', night));
    if (e.strip) {
      const link = c.energy && c.energy.navigation_path;
      const tiles = [...energyTiles(c.energy, h.states), sunTile(sun, now)].filter(Boolean);
      const ic = { solar: I.solar, battery: I.battery, house: I.house, grid: I.grid2, sun: I.sun };
      e.strip.innerHTML = tiles.map((t) => `<div class="et${t.on ? ' on' : ''}${link && t.key !== 'sun' ? ' link' : ''}" data-k="${t.key}">${svg(ic[t.key])}<div><b><i>${esc(t.name)}</i>${esc(t.value)}</b><span>${esc(t.sub)}</span></div></div>`).join('');
    }

    const season = this._season(now);
    const time = pictureTime(sun, night);
    c.floors.forEach((fl, fi) => {
      const pr = this._pr[fi];
      const photo = this._picture(fi, season, time);
      const fx = [];
      const pins = [];
      let lights = 0;
      const st = fl.markers.map((m) => markerState(m, h.states, now, opts));
      const lay = labelLayout(fl, st, pr, c.view);
      fl.markers.forEach((m, mi) => {
        const s = st[mi];
        if (s.type === 'light' && s.active) lights++;
        if (m.glow && !(photo && m.light_picture) && s.active && s.type === 'light') fx.push(glowSvg(m, pr, `g${fi}-${mi}`));
        if (m.cone && (s.active || m.cone.always)) fx.push(coneSvg(m, pr, s.active ? '' : 'idle'));
        pins.push(pinSvg(m, s, pr, c.view, `${fi}-${mi}`, lay[mi]));
      });
      const plan = this._plans[fi];
      plan.querySelector(`[data-fx="${fi}"]`).innerHTML = fx.join('');
      plan.querySelector(`[data-sun="${fi}"]`).innerHTML = sun ? sunWindowsSvg(fl, sun, pr, c.view) + sunSvg(fl, sun, pr, this._vb) : '';
      plan.querySelector(`[data-pins="${fi}"]`).innerHTML = pins.join('');
      const sum = this.shadowRoot.querySelector(`[data-fsum="${fi}"]`);
      if (sum) sum.innerHTML = lights ? `<span class="pill light">${svg(I.bulb)}${lights} an</span>` : fi === 0 ? 'Antippen schaltet · halten zeigt Details' : '';
    });
    const all = this.shadowRoot.querySelector('[data-fsum="all"]');
    if (all) all.textContent = 'Antippen schaltet · halten zeigt Details';
    if (this._menu) this._renderMenu(false);
    if (this._ctl) this._renderControl();
  }

  static getStubConfig() {
    return {
      floors: [{
        name: 'EG',
        size: [8, 10],
        walls: [{ from: [0, 5], to: [8, 5.15], gaps: [[3.5, 4.5]] }],
        rooms: [{ name: 'Wohnen', pos: [4, 2.5] }, { name: 'Küche', pos: [4, 7.5] }],
        markers: [],
      }],
    };
  }
}

if (!customElements.get('ha-eg-card')) {
  customElements.define('ha-eg-card', HaEgCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: 'ha-eg-card',
    name: 'ha-eg-card',
    description: 'Grundriss als 3-D-Puppenhaus mit allen Lichtern, Rollos, Türen, Bewegungsmeldern und Geräten an ihrem Platz. Antippen schaltet, halten zeigt Details.',
  });
  console.info(`%c ha-eg-card ${VERSION} `, 'background:#F2B544;color:#0F1418;border-radius:3px');
}

})();
