import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clock,
  ago,
  normalizeConfig,
  straightStair,
  projection,
  viewBox,
  floorLayers,
  labelLayout,
  markerType,
  markerState,
  coverPosition,
  statusTone,
  valueText,
  tapAction,
  pinSvg,
  coneSvg,
  glowSvg,
  iconName,
  overview,
} from '../src/logic.js';
import { CONFIG, demoStates } from './musterhaus.mjs';

const now = new Date('2026-12-16T19:44:00+01:00');
const min = (m) => new Date(now.getTime() - m * 60000).toISOString();
const st = (entity_id, state, attributes = {}, changedMinAgo = 30) => ({ entity_id, state, attributes, last_changed: min(changedMinAgo), last_updated: min(changedMinAgo) });
const floor = { name: 'EG', size: [8, 10], markers: [] };

test('Uhrzeit und Abstand', () => {
  assert.equal(clock(min(30), now), '19:14');
  assert.equal(clock('2026-12-17T06:30:00+01:00', now), 'morgen 06:30');
  assert.equal(clock('2026-12-15T22:40:00+01:00', now), 'gestern 22:40');
  assert.equal(clock('', now), '');
  assert.equal(ago(min(0.2), now), 'gerade eben');
  assert.equal(ago(min(12), now), 'vor 12 Min.');
  assert.equal(ago(min(150), now), 'vor 2 Std.');
});

test('Konfiguration wird geprüft und ergänzt', () => {
  assert.throws(() => normalizeConfig({}), /floors/);
  assert.throws(() => normalizeConfig({ floors: [{ name: 'EG' }] }), /size/);
  assert.throws(() => normalizeConfig({ floors: [{ ...floor, markers: [{ entity: 'light.a', y: 2 }] }] }), /pos/);
  assert.throws(() => normalizeConfig({ floors: [{ ...floor, walls: 'nein' }] }), /walls/);
  const c = normalizeConfig({ floors: [floor] });
  assert.equal(c.theme, 'light');
  assert.equal(c.view.wall_height, 0.8);
  assert.equal(c.floors[0].w, 8);
  assert.equal(c.floors[0].t, 0.3);
  assert.deepEqual(c.floors[0].walls, []);
  assert.equal(normalizeConfig({ floors: [floor], view: { rotate: 0 } }).view.rotate, 0);
});

test('Musterhaus lässt sich laden', () => {
  const c = normalizeConfig(CONFIG);
  assert.equal(c.floors.length, 2);
  assert.equal(c.floors[0].stairs.length, 14);
});

test('Gerade Treppe aus einer Zeile', () => {
  const s = straightStair({ from: [0, 0], to: [1, 2.8], steps: 14, rise: 0.2, up: 'back' });
  assert.equal(s.length, 14);
  assert.deepEqual(s[0].from, [0, 2.6]);
  assert.equal(s[0].z1, 0.2);
  assert.ok(Math.abs(s[13].z1 - 2.8) < 1e-9);
  assert.ok(Math.abs(s[13].from[1]) < 1e-9);
  const r = straightStair({ from: [0, 0], to: [2, 1], steps: 2, up: 'right', start: -1 });
  assert.deepEqual(r[1].from, [1, 0]);
  assert.equal(r[0].z0, -1);
  assert.throws(() => straightStair({ from: [0, 0], to: [1, 1], steps: 2, up: 'oben' }), /up/);
});

test('Projektion: Mitte liegt im Ursprung, vorn ist unten, höher ist oben', () => {
  const pr = projection(8, 10, { rotate: 0, tilt: 40 });
  assert.deepEqual(pr.P(4, 5), [0, 0]);
  assert.ok(pr.P(4, 10)[1] > pr.P(4, 0)[1]);
  assert.ok(pr.P(4, 5, 1)[1] < 0);
  assert.equal(pr.facing(0, 1), true);
  assert.equal(pr.facing(0, -1), false);
  const rot = projection(8, 10, { rotate: -15, tilt: 42 });
  assert.equal(rot.facing(-1, 0), true, 'bei Drehung nach links ist die linke Seitenfläche sichtbar');
  assert.equal(rot.facing(1, 0), false);
});

test('Bildausschnitt fasst Haus und Nadeln', () => {
  const c = normalizeConfig({ floors: [{ ...floor, markers: [{ name: 'Kamera', pos: [4, -2], z: 2, cone: { direction: -90, length: 3 } }] }] });
  const vb = viewBox(c.floors, c.view);
  const pr = projection(8, 10, c.view);
  const [x, y] = pr.P(4, -5);
  assert.ok(vb[1] <= y, 'Spitze des Sichtkegels liegt im Bild');
  assert.ok(vb[0] <= x && x <= vb[0] + vb[2]);
});

test('Geschoss zeichnen: Wände, Fenster, Türöffnung, Treppe, Raumnamen', () => {
  const c = normalizeConfig(CONFIG);
  const eg = floorLayers(c.floors[0], c.view);
  assert.match(eg.under, /class="fl"/);
  assert.match(eg.scene, /class="wt"/);
  assert.match(eg.scene, /class="gt"/, 'Glas in Fenstern');
  assert.match(eg.scene, /class="stt"/, 'Treppe');
  assert.match(eg.scene, /class="mkf"/, 'Kochfeld');
  assert.match(eg.labels, />Wohnen \/ Essen</);
  const og = floorLayers(c.floors[1], c.view);
  assert.match(og.under, /class="hole"/);
  assert.match(og.under, /class="stl"/, 'Stufen im Treppenauge als Umriss');
  assert.match(og.under, /evenodd/);
  assert.throws(() => floorLayers(normalizeConfig({ floors: [{ ...floor, openings: [{ side: 'oben', from: 1, to: 2 }] }] }).floors[0]), /Seite/);
});

test('Außenbereich: Flächen unter dem Haus, Nebengebäude als Block, Bildgröße unverändert', () => {
  const c = normalizeConfig(CONFIG);
  const eg = floorLayers(c.floors[0], c.view);
  assert.match(eg.under, /class="gd gd-lawn"/);
  assert.match(eg.under, /class="gd gd-street"/);
  assert.ok(eg.under.indexOf('gd-lawn') < eg.under.indexOf('class="fl"'), 'Rasen liegt unter dem Boden');
  assert.match(eg.scene, /class="obt"/, 'Gartenhaus als Block');
  const ohne = normalizeConfig({ ...CONFIG, floors: [{ ...CONFIG.floors[0], ground: [] }] });
  assert.deepEqual(viewBox([c.floors[0]], c.view), viewBox(ohne.floors, ohne.view));
});

test('Beschriftungen: nach außen, ohne Überdeckung, anchor bleibt fest', () => {
  const fl = normalizeConfig({ floors: [{ ...floor, markers: [
    { entity: 'light.a', name: 'Links', pos: [0.8, 3] },
    { entity: 'light.b', name: 'Rechts', pos: [7.5, 3] },
    { entity: 'light.c', name: 'Daneben', pos: [8.2, 3] },
    { entity: 'light.d', name: 'Fest', pos: [0.8, 6], anchor: 'right' },
  ] }] }).floors[0];
  const view = { rotate: 0, tilt: 42, text: 1 };
  const pr = projection(8, 10, view);
  const lay = labelLayout(fl, fl.markers.map(() => ({})), pr, view);
  assert.equal(lay[0].left, true, 'links der Mitte steht der Name links');
  assert.equal(lay[3].left, false, 'anchor right bleibt');
  assert.ok(!(lay[1].left === false && lay[1].dy === 0 && lay[2].left === true && lay[2].dy === 0), 'Nachbarn überdecken sich nicht');
});

test('Art der Nadel', () => {
  assert.equal(markerType({ entity: 'light.a' }), 'light');
  assert.equal(markerType({ entity: 'cover.a' }), 'cover');
  assert.equal(markerType({ entity: 'switch.a' }), 'switch');
  assert.equal(markerType({ entity: 'switch.a', type: 'light' }), 'light');
  assert.equal(markerType({ entity: 'switch.a', operation: 'sensor.b' }), 'appliance');
  assert.equal(markerType({ entity: 'binary_sensor.a' }, st('binary_sensor.a', 'off', { device_class: 'motion' })), 'motion');
  assert.equal(markerType({ entity: 'binary_sensor.a' }, st('binary_sensor.a', 'off', { device_class: 'window' })), 'opening');
  assert.equal(markerType({ entity: 'image.klingel' }), 'bell');
  assert.equal(markerType({ name: 'Wall Panel' }), 'info');
});

test('Rollo-Stellung und Texte', () => {
  assert.equal(coverPosition(st('cover.a', 'open', { current_position: 40 })), 40);
  assert.equal(coverPosition(st('cover.a', 'closed')), 0);
  assert.equal(coverPosition(st('cover.a', 'open')), 100);
  assert.equal(coverPosition(st('cover.a', 'unknown')), null);
  assert.equal(statusTone('ok'), 'good');
  assert.equal(statusTone('Warnung'), 'warn');
  assert.equal(statusTone('Fehler'), 'bad');
  assert.equal(statusTone('irgendwas'), 'run');
  assert.equal(valueText(st('sensor.a', '78', { unit_of_measurement: '%' })), '78 %');
  assert.equal(valueText(st('sensor.a', '21.46', { unit_of_measurement: '°C' })), '21 °C');
  assert.equal(valueText(st('sensor.a', '3.25', { unit_of_measurement: 'kW' })), '3,3 kW');
  assert.equal(valueText(st('sensor.a', 'unavailable')), '');
});

test('Zustand: Licht, Schalter, fehlend', () => {
  const states = {
    'light.a': st('light.a', 'on', { brightness: 128, color_mode: 'brightness' }),
    'switch.licht': st('switch.licht', 'on'),
    'sensor.w': st('sensor.w', '18', { unit_of_measurement: 'W' }),
    'light.weg': st('light.weg', 'unavailable'),
  };
  const a = markerState({ entity: 'light.a' }, states, now);
  assert.equal(a.tone, 'light');
  assert.equal(a.active, true);
  assert.equal(a.sub, 'an · 50 %');
  assert.equal(markerState({ entity: 'switch.licht', type: 'light', value: 'sensor.w' }, states, now).sub, 'an · 18 W');
  assert.equal(markerState({ entity: 'switch.licht' }, states, now).tone, 'run');
  const m = markerState({ entity: 'light.gibtsnicht' }, states, now);
  assert.equal(m.missing, true);
  assert.equal(m.sub, 'fehlt');
  assert.equal(markerState({ entity: 'light.weg' }, states, now).sub, 'nicht erreichbar');
});

test('Zustand: Rollo', () => {
  const s = (state, pos) => ({ 'cover.r': st('cover.r', state, pos === undefined ? {} : { current_position: pos }) });
  const zu = markerState({ entity: 'cover.r' }, s('closed', 0), now);
  assert.equal(zu.bar, 1);
  assert.equal(zu.sub, 'zu');
  const halb = markerState({ entity: 'cover.r' }, s('open', 50), now);
  assert.equal(halb.bar, 0.5);
  assert.equal(halb.sub, '50 % offen');
  const auf = markerState({ entity: 'cover.r' }, s('open', 100), now);
  assert.equal(auf.bar, 0);
  assert.equal(auf.tone, 'off');
  assert.equal(markerState({ entity: 'cover.r' }, s('closing', 70), now).sub, 'fährt runter');
});

test('Zustand: Bewegung, Tür, Klingel', () => {
  const states = {
    'binary_sensor.m': st('binary_sensor.m', 'on', { device_class: 'motion' }, 0.5),
    'binary_sensor.m2': st('binary_sensor.m2', 'off', { device_class: 'motion' }, 3),
    'binary_sensor.m3': st('binary_sensor.m3', 'off', { device_class: 'motion' }, 90),
    'binary_sensor.t': st('binary_sensor.t', 'on', { device_class: 'door' }),
    'binary_sensor.t2': st('binary_sensor.t2', 'off', { device_class: 'door' }),
    'image.k': st('image.k', min(2), {}, 2),
    'image.k2': st('image.k2', min(200), {}, 200),
  };
  const m = markerState({ entity: 'binary_sensor.m' }, states, now);
  assert.deepEqual([m.tone, m.active, m.pulse], ['motion', true, true]);
  const m2 = markerState({ entity: 'binary_sensor.m2' }, states, now);
  assert.deepEqual([m2.tone, m2.active, m2.sub], ['motion', false, 'vor 3 Min.']);
  assert.equal(markerState({ entity: 'binary_sensor.m3' }, states, now).tone, 'off');
  const t = markerState({ entity: 'binary_sensor.t' }, states, now);
  assert.deepEqual([t.tone, t.sub], ['bad', 'offen']);
  assert.equal(markerState({ entity: 'binary_sensor.t2' }, states, now).tone, 'good');
  assert.equal(markerState({ entity: 'image.k' }, states, now).tone, 'ring');
  assert.equal(markerState({ entity: 'image.k2' }, states, now).tone, 'off');
});

test('Zustand: Hausgerät mit Fortschritt und Ende', () => {
  const states = {
    'switch.wm': st('switch.wm', 'on'),
    'sensor.op': st('sensor.op', 'run'),
    'sensor.p': st('sensor.p', '30'),
    'sensor.end': st('sensor.end', new Date(now.getTime() + 56 * 60000).toISOString()),
    'sensor.op2': st('sensor.op2', 'BSH.Common.EnumType.OperationState.Finished'),
    'switch.aus': st('switch.aus', 'off'),
  };
  const m = { entity: 'switch.wm', operation: 'sensor.op', progress: 'sensor.p', finish: 'sensor.end' };
  const s = markerState(m, states, now);
  assert.equal(s.type, 'appliance');
  assert.equal(s.active, true);
  assert.equal(s.ring, 0.3);
  assert.equal(s.sub, 'fertig 20:40');
  assert.equal(markerState({ entity: 'switch.wm', progress: 'sensor.p' }, states, now).sub, 'läuft · 30 %');
  const fin = markerState({ entity: 'switch.wm', operation: 'sensor.op2' }, states, now);
  assert.deepEqual([fin.tone, fin.sub, fin.active], ['good', 'fertig', false]);
  assert.equal(markerState({ entity: 'switch.aus', operation: 'sensor.fehlt' }, states, now).tone, 'off');
});

test('Zustand: feste Nadel und Status-Ampel', () => {
  const states = { 'sensor.ampel': st('sensor.ampel', 'warn'), 'sensor.soc': st('sensor.soc', '78', { unit_of_measurement: '%' }) };
  assert.equal(markerState({ name: 'Wall Panel' }, states, now).tone, 'panel');
  assert.equal(markerState({ name: 'Server', status: 'sensor.ampel' }, states, now).tone, 'warn');
  assert.equal(markerState({ name: 'Speicher', value: 'sensor.soc' }, states, now).sub, '78 %');
});

test('Antippen: Standard je Art', () => {
  assert.equal(tapAction({ entity: 'light.a' }, 'light'), 'toggle');
  assert.equal(tapAction({ entity: 'cover.a' }, 'cover'), 'menu');
  assert.equal(tapAction({ entity: 'switch.kochfeld' }, 'appliance'), 'more-info');
  assert.equal(tapAction({ entity: 'switch.a' }, 'switch'), 'more-info', 'Schalter nicht aus Versehen umlegen');
  assert.equal(tapAction({ name: 'HA', navigation_path: '/x' }, 'info'), 'navigate');
  assert.equal(tapAction({ name: 'Wall Panel' }, 'info'), 'none');
  assert.equal(tapAction({ entity: 'switch.a', tap: 'toggle' }, 'switch'), 'toggle');
});

test('Nadel, Sichtkegel und Lichtschein zeichnen', () => {
  const pr = projection(8, 10, { rotate: -15, tilt: 42 });
  const m = { entity: 'cover.r', name: 'Rollo <Bad>', pos: [2, 3], z: 1, anchor: 'left' };
  const svg = pinSvg(m, { type: 'cover', tone: 'run', active: false, pulse: false, sub: 'zu', bar: 1, ring: null }, pr, {}, '0-3');
  assert.match(svg, /data-pin="0-3"/);
  assert.match(svg, /class="pbf"/);
  assert.match(svg, /text-anchor="end"/);
  assert.match(svg, /Rollo &lt;Bad&gt;/);
  const ring = pinSvg({ name: 'WM', pos: [1, 1] }, { type: 'appliance', tone: 'run', active: true, sub: '', bar: null, ring: 0.7 }, pr, {}, '1-0');
  assert.match(ring, /class="prg"/);
  assert.match(ring, /pin t-run on/);
  assert.match(coneSvg({ pos: [4, 0], cone: { direction: -90, spread: 60, length: 3 } }, pr, ''), /class="cone "/);
  assert.match(glowSvg({ pos: [1, 1], glow: [0, 0, 4, 5] }, pr, 'g0'), /radialGradient id="g0"/);
  assert.equal(iconName({ icon: 'mdi:washing-machine' }, 'appliance'), 'washer');
  assert.equal(iconName({}, 'cover'), 'blinds');
});

test('Zusammenfassung im Kopf', () => {
  const c = normalizeConfig(CONFIG);
  const ov = overview(c.floors, demoStates(now), now);
  assert.deepEqual(ov.lights, ['Wohnen', 'Kind 1']);
  assert.deepEqual(ov.open, ['Terrassentür']);
  assert.deepEqual(ov.motion, ['Garten']);
  assert.deepEqual(ov.running, ['Spülmaschine', 'Waschmaschine']);
  assert.equal(ov.covers, 4);
  assert.equal(ov.coversClosed, 3);
  assert.equal(ov.level, 'bad');
  assert.equal(ov.headline, 'Terrassentür offen');
  const ruhig = overview(c.floors, {}, now);
  assert.equal(ruhig.level, 'good');
  assert.equal(ruhig.headline, 'Alles zu');
  assert.ok(ruhig.missing > 0);
});
