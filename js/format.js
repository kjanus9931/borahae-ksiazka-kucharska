// Wyświetlanie ilości po polsku: „½ łyżeczki”, „2 łyżki”, „190 g”.

const ODMIANY = {
  'łyżeczka': ['łyżeczka', 'łyżeczki', 'łyżeczek'],
  'łyżka': ['łyżka', 'łyżki', 'łyżek'],
  'szklanka': ['szklanka', 'szklanki', 'szklanek'],
  'kostka': ['kostka', 'kostki', 'kostek'],
  'ząbek': ['ząbek', 'ząbki', 'ząbków'],
  'garść': ['garść', 'garście', 'garści'],
  'puszka': ['puszka', 'puszki', 'puszek'],
  'opakowanie': ['opakowanie', 'opakowania', 'opakowań'],
  'plaster': ['plaster', 'plastry', 'plastrów'],
  'pęczek': ['pęczek', 'pęczki', 'pęczków'],
  'szczypta': ['szczypta', 'szczypty', 'szczypt']
};
const METRYCZNE = ['g', 'dag', 'kg', 'ml', 'l'];

export function plural(n, formy) {
  if (n % 1 !== 0) return formy[1];
  if (n === 1) return formy[0];
  const a = n % 10, b = n % 100;
  return a >= 2 && a <= 4 && !(b >= 12 && b <= 14) ? formy[1] : formy[2];
}

export function liczba(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return isFinite(n) ? n : null;
}

function przecinek(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }

/** 0.5 → „½”, 1.25 → „1¼”, 0.33 → „⅓”, inne → „0,4”. */
export function ulamek(n) {
  const cale = Math.floor(n + 1e-9);
  const reszta = n - cale;
  const znaki = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
  for (const [w, z] of znaki) {
    if (Math.abs(reszta - w) < 0.02) {
      const c = w === 1 ? cale + 1 : cale;
      return (c ? String(c) : '') + z || '0';
    }
  }
  return przecinek(n);
}

/** Ilość z jednostką do wyświetlenia. Pusta ilość → sama jednostka albo nic. */
export function ilosc(il, jednostka) {
  const n = liczba(il);
  const j = jednostka || '';
  if (n === null) return j;
  if (METRYCZNE.includes(j)) return przecinek(n) + ' ' + j;
  if (!j) return ulamek(n);
  if (j === 'szt.') return ulamek(n) + ' szt.';
  const f = ODMIANY[j];
  return ulamek(n) + ' ' + (f ? plural(n, f) : j);
}

export function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
}

/** „https://www.kwestiasmaku.com/przepis/…” → „kwestiasmaku.com” */
export function domena(link) {
  try { return new URL(link).hostname.replace(/^www\./, ''); } catch { return ''; }
}
