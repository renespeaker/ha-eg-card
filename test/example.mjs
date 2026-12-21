// Schreibt examples/wandpanel.yaml aus dem Musterhaus: node test/example.mjs
import { writeFileSync } from 'node:fs';
import { CONFIG } from './musterhaus.mjs';
import { toYaml } from './yaml.mjs';

const head = `# Beispiel: Grundriss-Ansicht fürs Wall Panel (1280 × 1024) mit einem ausgedachten Musterhaus.
# Maße in Metern. x läuft von links nach rechts, y von hinten (Garten) nach vorn (Straße).
# Lage der Nadeln: pos: [x, y] (nicht „y:“ schreiben, HA macht daraus 'true'), z = Höhe des Nadelkopfs.
# Entitäten an die eigenen anpassen. Alle Schlüssel stehen in der README.
`;
const view = { type: 'panel', title: 'Haus', path: 'haus', icon: 'mdi:floor-plan', cards: [{ type: 'custom:ha-eg-card', theme: 'auto', ...CONFIG }] };
writeFileSync('examples/wandpanel.yaml', `${head}${toYaml(view).replace(/^\n/, '')}\n`);
console.log('examples/wandpanel.yaml geschrieben');
