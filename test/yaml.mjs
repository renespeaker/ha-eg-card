// Kleiner YAML-Schreiber für Beispiel- und Hausdateien (Objekte, Listen, Zahlen, Texte). Zahlenlisten bleiben einzeilig.
const scalar = (v) => {
  if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
  if (typeof v === 'boolean' || v === null) return String(v);
  const s = String(v);
  return /^[\w./ äöüÄÖÜß()+-]+$/.test(s) && !/^(true|false|yes|no|on|off|null|[\d.+-]+)$/i.test(s) && !/^[ -]|[ :]$/.test(s) ? s : JSON.stringify(s);
};
const flat = (v) => Array.isArray(v) && v.every((x) => typeof x === 'number' || (Array.isArray(x) && x.every((y) => typeof y === 'number')));
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : scalar(v));
const small = (o) => o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every((v) => !v || typeof v !== 'object' || flat(v)) && inline(Object.values(o)).length < 200 && Object.keys(o).length <= 8;

export function toYaml(v, ind = '') {
  if (Array.isArray(v)) {
    if (!v.length) return ' []';
    if (flat(v)) return ` ${inline(v)}`;
    return v.map((x) => {
      if (x && typeof x === 'object' && !Array.isArray(x)) {
        if (small(x)) return `\n${ind}- {${Object.entries(x).map(([k, y]) => `${k}: ${inline(y)}`).join(', ')}}`;
        const body = toYaml(x, `${ind}  `).replace(/^\n\s*/, '');
        return `\n${ind}- ${body}`;
      }
      return `\n${ind}-${toYaml(x, `${ind}  `)}`;
    }).join('');
  }
  if (v && typeof v === 'object') {
    return Object.entries(v).filter(([, y]) => y !== undefined).map(([k, y]) => `\n${ind}${k}:${toYaml(y, `${ind}  `)}`).join('');
  }
  return ` ${scalar(v)}`;
}
