// Ausgedachtes Beispielhaus für Vorschau, Tests und Beispiel-YAML. Kein echtes Haus, keine echten Entitäten.
// Maße in Metern: x von links nach rechts, y von hinten (Garten) nach vorn (Straße).

const W = 9;
const D = 11;

export const CONFIG = {
  title: 'Musterhaus',
  cover_groups: [
    { entity: 'cover.alle_rollos_eg', name: 'Alle Rollos EG' },
    { entity: 'cover.rollos_terrasse', name: 'Terrasse' },
  ],
  actions: [
    { name: 'Rollos zu', icon: 'mdi:window-shutter', service: 'cover.close_cover', entity: 'cover.alle_rollos_eg' },
  ],
  floors: [
    {
      name: 'EG',
      title: 'Erdgeschoss',
      size: [W, D],
      wall: 0.3,
      openings: [
        { side: 'back', from: 1.0, to: 4.6, type: 'glass' },
        { side: 'back', from: 5.6, to: 7.6, type: 'window' },
        { side: 'left', from: 2.5, to: 4.0, type: 'window', sill: 1.0 },
        { side: 'front', from: 1.2, to: 2.4, type: 'window' },
        { side: 'front', from: 4.0, to: 5.1, type: 'door' },
        { side: 'front', from: 7.0, to: 7.8, type: 'window' },
      ],
      walls: [
        { from: [0.3, 6.0], to: [3.6, 6.15] },
        { from: [3.45, 6.15], to: [3.6, 10.7], gaps: [[7.0, 7.9]] },
        { from: [5.75, 6.0], to: [8.7, 6.15], gaps: [[7.2, 8.1]] },
        { from: [7.2, 6.15], to: [7.35, 10.7], gaps: [[8.4, 9.3]] },
      ],
      furniture: [
        { from: [0.3, 6.15], to: [0.95, 10.0], height: 0.92 },
        { from: [1.8, 7.4], to: [2.7, 9.2], height: 0.92 },
        { from: [5.6, 1.2], to: [7.8, 2.1], height: 0.45 },
      ],
      marks: [
        { from: [0.4, 6.6], to: [0.85, 7.3], z: 0.92, fill: true },
        { from: [0.45, 8.2], to: [0.85, 8.7], z: 0.92 },
      ],
      stairs: [{ from: [5.9, 6.1], to: [6.9, 9.6], steps: 14, rise: 0.19, up: 'back' }],
      rooms: [
        { name: 'Wohnen / Essen', pos: [3.2, 3.0] },
        { name: 'Küche', pos: [2.3, 6.8] },
        { name: 'Diele', pos: [4.7, 9.9] },
        { name: 'WC', pos: [8.0, 10.0] },
      ],
      // Außenbereich, nur angedeutet: Rasen hinten, Terrasse, Vorgarten mit Weg, Einfahrt, Gartenhaus
      ground: [
        { from: [-5, -6], to: [14, 0], kind: 'lawn' },
        { from: [0.5, -1.5], to: [5.5, 0], kind: 'terrace' },
        { from: [-5, 0], to: [0, 11], kind: 'lawn' },
        { from: [9, 0], to: [14, 11], kind: 'lawn' },
        { from: [-5, 11], to: [3.8, 16], kind: 'bed' },
        { from: [3.8, 11], to: [5.0, 16], kind: 'paving' },
        { from: [5.0, 11], to: [9.5, 16], kind: 'bed' },
        { from: [9.5, 4], to: [12.5, 16], kind: 'paving' },
        { from: [-5, 16], to: [14, 22], kind: 'street' },
        { from: [10, -4.5], to: [12.5, -2.5], height: 1.6 },
      ],
      labels: [{ text: 'STRASSE', pos: [4.5, 17.2] }, { text: 'TERRASSE', pos: [4.0, -0.8] }],
      markers: [
        { entity: 'light.wohnzimmer', name: 'Licht Wohnen', short: 'Wohnen', pos: [4.2, 3.6], z: 1.3, glow: [0.3, 0.3, 8.7, 6.0] },
        { entity: 'light.kueche', name: 'Licht Küche', short: 'Küche', pos: [2.3, 8.3], z: 1.6, glow: [0.3, 6.15, 3.45, 10.7] },
        { entity: 'switch.kochfeld', name: 'Kochfeld', pos: [0.62, 6.95], z: 1.3, anchor: 'left', icon: 'stove' },
        { entity: 'switch.geschirrspueler', name: 'Geschirrspüler', short: 'Spülmaschine', pos: [0.62, 9.3], z: 1.0, anchor: 'left', icon: 'dishwasher', operation: 'sensor.geschirrspueler_betrieb', progress: 'sensor.geschirrspueler_fortschritt', finish: 'sensor.geschirrspueler_ende' },
        { entity: 'binary_sensor.terrassentuer', name: 'Terrassentür', pos: [2.8, 0.15], z: 1.8 },
        { entity: 'cover.rollo_terrasse', name: 'Rollo Terrasse', pos: [1.5, 0.15], z: 0.9, anchor: 'left', schedule: 'sensor.rollo_terrasse_plan' },
        { entity: 'cover.rollo_wohnen', name: 'Rollo Wohnen', pos: [6.6, 0.15], z: 0.9, schedule: 'sensor.rollo_wohnen_plan' },
        { entity: 'cover.rollo_kueche', name: 'Rollo Küche', pos: [1.8, 10.85], z: 0.6, anchor: 'left' },
        { entity: 'binary_sensor.garten_bewegung', name: 'Kamera Garten', short: 'Garten', pos: [8.4, -0.3], z: 2.2, anchor: 'left', icon: 'camera', cone: { direction: -120, spread: 80, length: 3.2 } },
        { entity: 'event.klingel', name: 'Klingel', pos: [4.55, 11.4], z: 1.2, icon: 'bell' },
        { name: 'Wall Panel', pos: [3.62, 7.95], z: 1.6, icon: 'tablet', summary: false },
        { entity: 'sensor.server_status', name: 'Home Assistant', pos: [8.1, 7.0], z: 1.5, anchor: 'left', icon: 'server', status: 'sensor.server_status', navigation_path: '/wandpanel/system' },
      ],
    },
    {
      name: 'OG',
      title: 'Obergeschoss',
      size: [W, D],
      wall: 0.3,
      openings: [
        { side: 'back', from: 1.2, to: 3.2, type: 'window' },
        { side: 'back', from: 5.6, to: 7.6, type: 'window' },
        { side: 'front', from: 1.2, to: 3.0, type: 'window' },
        { side: 'front', from: 7.0, to: 7.8, type: 'window' },
      ],
      walls: [
        { from: [0.3, 5.0], to: [8.7, 5.15], gaps: [[2.2, 3.0], [5.9, 6.7]] },
        { from: [4.4, 0.3], to: [4.55, 5.0] },
        { from: [3.45, 6.4], to: [3.6, 10.7], gaps: [[6.6, 7.4]] },
        { from: [7.2, 6.4], to: [7.35, 10.7], gaps: [[6.6, 7.4]] },
        { from: [3.6, 6.25], to: [5.75, 6.4] },
        { from: [7.35, 6.25], to: [8.7, 6.4] },
      ],
      furniture: [{ from: [7.5, 9.8], to: [8.6, 10.6], height: 0.85 }],
      holes: [[[5.9, 6.1], [6.9, 6.1], [6.9, 9.6], [5.9, 9.6]]],
      stairs: [{ from: [5.9, 6.1], to: [6.9, 9.6], steps: 14, rise: 0.19, up: 'back', start: -2.66 }],
      rooms: [
        { name: 'Kind 1', pos: [2.3, 2.6] },
        { name: 'Kind 2', pos: [6.6, 2.6] },
        { name: 'Flur', pos: [4.5, 5.75] },
        { name: 'Eltern', pos: [1.9, 9.0] },
        { name: 'Bad', pos: [8.0, 8.6] },
      ],
      markers: [
        { entity: 'light.kind_1', name: 'Licht Kind 1', short: 'Kind 1', pos: [2.0, 4.75], z: 1.3, anchor: 'left', glow: [0.3, 0.3, 4.4, 5.0], value: 'sensor.licht_kind_1_leistung' },
        { entity: 'light.kind_2', name: 'Licht Kind 2', short: 'Kind 2', pos: [7.0, 4.75], z: 1.3, glow: [4.55, 0.3, 8.7, 5.0] },
        { entity: 'switch.waschmaschine', name: 'Waschmaschine', pos: [8.05, 10.2], z: 1.8, anchor: 'left', icon: 'washer', operation: 'sensor.waschmaschine_betrieb', progress: 'sensor.waschmaschine_fortschritt', finish: 'sensor.waschmaschine_ende' },
        { entity: 'binary_sensor.fenster_bad', name: 'Fenster Bad', pos: [7.4, 10.85], z: 1.0, icon: 'window' },
        { entity: 'cover.rollo_eltern', name: 'Rollo Eltern', pos: [2.1, 10.85], z: 0.8, anchor: 'left' },
      ],
    },
  ],
};

/** Beispielzustände für die Vorschau. */
export function demoStates(now) {
  const at = (min) => new Date(now.getTime() - min * 60000).toISOString();
  const s = (entity_id, state, attributes = {}, min = 30) => [entity_id, { entity_id, state, attributes, last_changed: at(min), last_updated: at(min) }];
  return Object.fromEntries([
    s('light.wohnzimmer', 'on', { brightness: 178, color_mode: 'brightness' }),
    s('light.kueche', 'off'),
    s('switch.kochfeld', 'off'),
    s('switch.geschirrspueler', 'on'),
    s('sensor.geschirrspueler_betrieb', 'run'),
    s('sensor.geschirrspueler_fortschritt', '62', { unit_of_measurement: '%' }),
    s('sensor.geschirrspueler_ende', new Date(now.getTime() + 42 * 60000).toISOString(), { device_class: 'timestamp' }),
    s('binary_sensor.terrassentuer', 'on', { device_class: 'door' }, 4),
    s('cover.rollo_terrasse', 'open', { current_position: 100, supported_features: 15 }),
    s('cover.rollo_wohnen', 'open', { current_position: 50, supported_features: 15 }),
    s('cover.rollo_kueche', 'closed', { current_position: 0, supported_features: 15 }),
    s('cover.rollo_eltern', 'closed', { current_position: 0, supported_features: 15 }),
    s('cover.alle_rollos_eg', 'open', { current_position: 50 }),
    s('cover.rollos_terrasse', 'open', { current_position: 75 }),
    s('sensor.rollo_terrasse_plan', 'auf 07:00 · zu 23:00'),
    s('sensor.rollo_wohnen_plan', 'auf 07:00 · zu 23:00'),
    s('binary_sensor.garten_bewegung', 'on', { device_class: 'motion' }, 0.5),
    s('event.klingel', at(180), { device_class: 'doorbell' }, 180),
    s('sensor.server_status', 'ok'),
    s('light.kind_1', 'on', { color_mode: 'onoff' }),
    s('sensor.licht_kind_1_leistung', '18', { unit_of_measurement: 'W' }),
    s('light.kind_2', 'off'),
    s('switch.waschmaschine', 'on'),
    s('sensor.waschmaschine_betrieb', 'run'),
    s('sensor.waschmaschine_fortschritt', '30', { unit_of_measurement: '%' }),
    s('sensor.waschmaschine_ende', new Date(now.getTime() + 96 * 60000).toISOString(), { device_class: 'timestamp' }),
    s('binary_sensor.fenster_bad', 'off', { device_class: 'window' }, 300),
  ]);
}
