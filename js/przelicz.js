// Przeliczanie ilości: mnożnik, zaokrąglanie do tego, co da się odmierzyć,
// ilości w treści kroków i rozpoznawanie formy do pieczenia.
import { JEDNOSTKI, liczbaZTekstu } from './parser.js';
import { ilosc, liczba, ulamek, esc } from './format.js';

const LYZKOWE = ['łyżka', 'łyżeczka', 'szklanka', 'kostka', 'szczypta'];

function doKroku(n, krok) { return Math.round(n / krok) * krok; }

/** Zaokrągla przeliczoną ilość do czegoś, co da się odmierzyć. Przy mnożniku 1 nic nie zmienia. */
export function zaokraglij(n, jednostka, k = 1) {
  if (k === 1) return n;
  let w, krok;
  if (jednostka === 'g' || jednostka === 'ml') {
    krok = n < 10 ? 0.5 : n < 100 ? 1 : 5;
    w = doKroku(n, krok);
  } else if (jednostka === 'dag') {
    krok = 0.5; w = doKroku(n, krok);
  } else if (jednostka === 'kg' || jednostka === 'l') {
    krok = 0.05; w = Math.round(n * 20) / 20;
  } else if (LYZKOWE.includes(jednostka)) {
    // ćwiartki albo tercje, co bliżej
    const c = doKroku(n, 0.25), t = doKroku(n, 1 / 3);
    w = Math.abs(t - n) < Math.abs(c - n) ? t : c;
    krok = 0.25;
  } else {
    krok = 0.5; w = doKroku(n, krok); // sztuki, ząbki, puszki…
  }
  return w <= 0 && n > 0 ? krok : w;
}

/** Ilość składnika po przeliczeniu, gotowa do wyświetlenia. */
export function iloscPo(s, k) {
  const n = liczba(s.ilosc);
  if (n === null) return ilosc(s.ilosc, s.jednostka);
  return ilosc(zaokraglij(n * k, s.jednostka, k), s.jednostka);
}

/** Sama liczba po przeliczeniu (dla składników na sztuki w treści kroku). */
function liczbaPo(n, jednostka, k) { return ulamek(zaokraglij(n * k, jednostka, k)); }

// ---------- Ilości w treści kroków ----------
function bezOgonkow(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
}

/** Rdzeń słowa do porównań po polsku: „cukinii” i „cukinię” → „cukin”. */
export function rdzen(slowo) {
  const s = bezOgonkow(slowo);
  if (s.length > 5) return s.slice(0, s.length - 2);
  if (s.length > 3) return s.slice(0, s.length - 1);
  return s;
}

function pierwszeSlowo(t) { return (String(t || '').match(/\p{L}+/u) || [''])[0]; }

const RE_ILOSC_W_TEKSCIE = /(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*[¼½¾⅓⅔])?|[¼½¾⅓⅔])(\s*)(\p{L}+\.?)?/gu;

/**
 * Treść kroku jako HTML z przeliczonymi ilościami.
 * Ilość, która w kroku wygląda tak jak przy składniku („250 g”, „2 jajka”), przelicza się razem z nim.
 * Odnośnik {3} wstawia ilość 3. składnika.
 */
export function trescKroku(tresc, skladniki, k) {
  const tekst = String(tresc || '');
  const wynik = [];
  let ostatni = 0;
  const znacznik = (html) => `<span class="ilosc-w-kroku">${html}</span>`;

  // najpierw odnośniki {N}
  const zOdnosnikami = [];
  tekst.replace(/\{(\d+)\}/g, (cale, nr, poz) => { zOdnosnikami.push({ poz, dl: cale.length, nr: Number(nr) }); return cale; });

  const dopasowania = [];
  zOdnosnikami.forEach((o) => {
    const s = skladniki.find((x) => Number(x.nr) === o.nr) || skladniki[o.nr - 1];
    if (!s) return;
    const naSztuki = !s.jednostka || s.jednostka === 'szt.';
    const html = esc(iloscPo(s, k)) + (naSztuki ? ' ' + esc(s.skladnik) : '');
    dopasowania.push({ poz: o.poz, dl: o.dl, html: znacznik(html) });
  });

  let m;
  RE_ILOSC_W_TEKSCIE.lastIndex = 0;
  while ((m = RE_ILOSC_W_TEKSCIE.exec(tekst))) {
    const poz = m.index;
    if (dopasowania.some((d) => poz >= d.poz && poz < d.poz + d.dl)) continue;
    // liczba nie może być częścią większego słowa ani wymiaru (np. „23x13”)
    const przed = tekst[poz - 1];
    if (przed && /[\p{L}\d{]/u.test(przed)) continue;
    const n = liczbaZTekstu(m[1]);
    if (n === null) continue;
    const slowo = m[3] ? m[3].replace(/\.$/, '') : '';
    const jedn = slowo ? JEDNOSTKI[slowo.toLowerCase()] : undefined;
    if (jedn) {
      const s = skladniki.find((x) => x.jednostka === jedn && Math.abs(liczba(x.ilosc) - n) < 1e-6);
      if (!s) continue;
      const po = zaokraglij(n * k, jedn, k);
      // Słowo w zwykłej formie („2 łyżki”) wymieniamy razem z liczbą; inną formę („łyżeczką”) zostawiamy i zmieniamy samą liczbę
      const zwykle = ilosc(n, jedn).split(' ').slice(1).join(' ') === slowo.toLowerCase() || jedn === 'szt.';
      if (zwykle) dopasowania.push({ poz, dl: m[0].length - (m[3] && m[3].endsWith('.') && jedn !== 'szt.' ? 1 : 0), html: znacznik(esc(ilosc(po, jedn))) });
      else dopasowania.push({ poz, dl: m[1].length, html: znacznik(esc(ulamek(po))) });
    } else if (slowo) {
      const r = rdzen(slowo);
      const s = skladniki.find((x) => (!x.jednostka || x.jednostka === 'szt.') && Math.abs(liczba(x.ilosc) - n) < 1e-6
        && rdzen(pierwszeSlowo(x.skladnik)).slice(0, 3) === r.slice(0, 3));
      if (!s) continue;
      dopasowania.push({ poz, dl: m[1].length, html: znacznik(esc(liczbaPo(n, s.jednostka, k))) });
    }
  }

  dopasowania.sort((a, b) => a.poz - b.poz).forEach((d) => {
    if (d.poz < ostatni) return;
    wynik.push(esc(tekst.slice(ostatni, d.poz)), d.html);
    ostatni = d.poz + d.dl;
  });
  wynik.push(esc(tekst.slice(ostatni)));
  return wynik.join('');
}

/** Składniki, o których mowa w kroku (po rdzeniu nazwy albo odnośniku {N}). */
export function skladnikiKroku(krok, skladniki) {
  const tekst = bezOgonkow((krok.tytul || '') + ' ' + (krok.tresc || ''));
  const nr = new Set(Array.from(String(krok.tresc || '').matchAll(/\{(\d+)\}/g), (x) => Number(x[1])));
  return skladniki.filter((s, i) => {
    if (nr.has(Number(s.nr)) || nr.has(i + 1)) return true;
    const r = rdzen(pierwszeSlowo(s.skladnik));
    if (r.length < 3) return false;
    return new RegExp('(^|[^\\p{L}])' + r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(tekst);
  });
}

// ---------- Formy do pieczenia ----------
/** „tortownica 24 cm” → koło 24; „keksówka 23 x 13 cm” → prostokąt 23×13. */
export function parsujForme(t) {
  const s = String(t || '').toLowerCase();
  const xy = s.match(/(\d+(?:[.,]\d+)?)\s*(?:x|×|na)\s*(\d+(?:[.,]\d+)?)/);
  if (xy) return { ksztalt: 'prostokat', a: liczba(xy[1]), b: liczba(xy[2]) };
  const jedna = s.match(/(\d+(?:[.,]\d+)?)/);
  if (!jedna) return null;
  const a = liczba(jedna[1]);
  if (/kwadrat/.test(s)) return { ksztalt: 'prostokat', a, b: a };
  if (/keks|blach|prostok|brytfan|naczyni/.test(s)) return { ksztalt: 'prostokat', a, b: '' };
  return { ksztalt: 'kolo', a, b: '' };
}

export function powierzchnia(f) {
  if (!f) return null;
  const a = liczba(f.a), b = liczba(f.b);
  if (f.ksztalt === 'kolo') return a ? Math.PI * (a / 2) ** 2 : null;
  return a && b ? a * b : null;
}

/** Mnożnik ładnie: 0.5 → „×½”, 1.333 → „×1,33”. */
export function opisMnoznika(k) {
  const u = ulamek(k);
  return '×' + (/[¼⅓½⅔¾]/.test(u) || Number.isInteger(k) ? u : String(Math.round(k * 100) / 100).replace('.', ','));
}
