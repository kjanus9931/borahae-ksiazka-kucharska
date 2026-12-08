// Rozpoznawanie wklejonego tekstu przepisu, bez AI.
import { ilosc } from './format.js';
// Składnik: „190 g mąka pszenna (typ 450–550)” → ilość 190, jednostka g, składnik „mąka pszenna”, dopisek „typ 450–550”.

export const JEDNOSTKI = {
  g: 'g', gr: 'g', gram: 'g', gramy: 'g', gramów: 'g', gramow: 'g', grams: 'g', gramy_: 'g',
  dag: 'dag', dkg: 'dag', kg: 'kg', kilogram: 'kg', kilogramy: 'kg', kilogramów: 'kg',
  ml: 'ml', mililitr: 'ml', mililitry: 'ml', mililitrów: 'ml', milliliters: 'ml', millilitres: 'ml', milliliter: 'ml',
  l: 'l', litr: 'l', litry: 'l', litrów: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  łyżeczką: 'łyżeczka', łyżeczkami: 'łyżeczka', łyżką: 'łyżka', łyżkami: 'łyżka', szklanką: 'szklanka', szklankami: 'szklanka', kostką: 'kostka', szczyptą: 'szczypta', garścią: 'garść', puszką: 'puszka',
  łyżeczka: 'łyżeczka', łyżeczki: 'łyżeczka', łyżeczek: 'łyżeczka', łyżeczkę: 'łyżeczka', teaspoon: 'łyżeczka', teaspoons: 'łyżeczka', tsp: 'łyżeczka', łyżecz: 'łyżeczka',
  łyżka: 'łyżka', łyżki: 'łyżka', łyżek: 'łyżka', łyżkę: 'łyżka', tablespoon: 'łyżka', tablespoons: 'łyżka', tbsp: 'łyżka',
  szklanka: 'szklanka', szklanki: 'szklanka', szklanek: 'szklanka', szklankę: 'szklanka', cup: 'szklanka', cups: 'szklanka',
  szt: 'szt.', sztuka: 'szt.', sztuki: 'szt.', sztuk: 'szt.', sztukę: 'szt.',
  kostka: 'kostka', kostki: 'kostka', kostek: 'kostka', kostkę: 'kostka',
  ząbek: 'ząbek', ząbki: 'ząbek', ząbków: 'ząbek',
  garść: 'garść', garści: 'garść', garście: 'garść',
  puszka: 'puszka', puszki: 'puszka', puszek: 'puszka', puszkę: 'puszka',
  opakowanie: 'opakowanie', opakowania: 'opakowanie', opakowań: 'opakowanie', op: 'opakowanie',
  plaster: 'plaster', plastry: 'plaster', plastrów: 'plaster', plasterek: 'plaster', plasterki: 'plaster',
  pęczek: 'pęczek', pęczki: 'pęczek', pęczków: 'pęczek',
  szczypta: 'szczypta', szczypty: 'szczypta', szczypt: 'szczypta'
};
const ULAMKI = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

export function liczbaZTekstu(t) {
  t = t.trim();
  if (ULAMKI[t] !== undefined) return ULAMKI[t];
  let m = t.match(/^(\d+)\s*([¼½¾⅓⅔⅛])$/);
  if (m) return Number(m[1]) + ULAMKI[m[2]];
  m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = t.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) / Number(m[2]);
  const n = parseFloat(t.replace(',', '.'));
  return isFinite(n) ? n : null;
}

const RE_LICZBA = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[¼½¾⅓⅔⅛]|[¼½¾⅓⅔⅛]|\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*/;
const RE_SLOWO = /^([A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+)\.?(?=\s|$|,)/;

/** Jedna linia składnika → obiekt. */
export function parsujSkladnik(linia, grupa = '') {
  let t = linia.replace(/^\s*(?:[-*•–·]|\d+[.)])\s+/, '').trim();
  const wynik = { ilosc: '', jednostka: '', skladnik: '', forma: '', dopisek: '', grupa };
  const dopiski = [];

  const m = t.match(RE_LICZBA);
  if (m) {
    wynik.ilosc = liczbaZTekstu(m[1]);
    if (m[2]) dopiski.push('lub ' + m[2]);
    t = t.slice(m[0].length);
    const s = t.match(RE_SLOWO);
    if (s && JEDNOSTKI[s[1].toLowerCase()]) {
      wynik.jednostka = JEDNOSTKI[s[1].toLowerCase()];
      t = t.slice(s[0].length).trim();
    }
  }
  // dopiski w nawiasach
  t = t.replace(/\(([^)]*)\)/g, (_, d) => { if (d.trim()) dopiski.push(d.trim()); return ' '; }).replace(/\s+/g, ' ').trim();
  // to, co po pierwszym przecinku, też jest dopiskiem („starta na drobnych oczkach”)
  const p = t.indexOf(',');
  if (p > 0) { dopiski.unshift(t.slice(p + 1).trim()); t = t.slice(0, p).trim(); }
  wynik.skladnik = t;
  wynik.dopisek = dopiski.filter(Boolean).join('; ');
  return wynik;
}

/** Lista składników (jedna linia = jeden składnik, „Ciasto:” = nagłówek grupy). */
export function parsujSkladniki(tekst) {
  const lista = [];
  let grupa = '';
  String(tekst || '').split(/\r?\n/).forEach((l) => {
    const linia = l.trim();
    if (!linia) return;
    if (/:$/.test(linia) && !RE_LICZBA.test(linia)) { grupa = linia.slice(0, -1).trim(); return; }
    const s = parsujSkladnik(linia, grupa);
    if (s.skladnik || s.ilosc !== '') lista.push(s);
  });
  return lista;
}

/** Kroki: numerowane („1.”, „1)”, sam numer w linii) albo jeden akapit = jeden krok. */
export function parsujKroki(tekst) {
  const linie = String(tekst || '').split(/\r?\n/).map((l) => l.trim());
  const maNumery = linie.some((l) => /^(?:krok\s*)?\d+\s*[.)]?(?:\s|$)/i.test(l));
  const surowe = [];
  if (maNumery) {
    let biezacy = null;
    linie.forEach((l) => {
      if (!l) return;
      const m = l.match(/^(?:krok\s*)?\d+\s*[.)]?(?:\s+(.*)|$)/i);
      if (m) { biezacy = m[1] ? [m[1]] : []; surowe.push(biezacy); }
      else if (biezacy) biezacy.push(l);
      else { biezacy = [l]; surowe.push(biezacy); }
    });
  } else {
    // akapity oddzielone pustą linią; jeśli nie ma pustych linii, każda linia to krok
    const maAkapity = linie.some((l) => l === '');
    let biezacy = null;
    linie.forEach((l) => {
      if (!l) { biezacy = null; return; }
      if (!maAkapity || !biezacy) { biezacy = [l]; surowe.push(biezacy); }
      else biezacy.push(l);
    });
  }
  return surowe.map((czesci) => czesci.join(' ').trim()).filter(Boolean).map(krokZTekstu);
}

function krokZTekstu(t) {
  let minutnik = '';
  // „(60 minutes 1:00:00)”, „(15 min)”, „(20 minut)”
  t = t.replace(/\(\s*(\d+)\s*(?:minutes|minute|minut|minuty|min)\b[^)]*\)/i, (_, n) => { minutnik = Number(n); return ''; }).replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim();
  let tytul = '';
  const m = t.match(/^([^:.!?]{2,45}):\s+(.+)$/);
  if (m) { tytul = m[1].trim(); t = m[2].trim(); }
  return { tytul, tresc: t, minutnik_min: minutnik };
}

const RE_SKLADNIKI = /^(składniki|skladniki|ingredients|potrzebujesz|lista składników)\s*:?$/i;
const RE_KROKI = /^(kroki|steps|przygotowanie|sposób przygotowania|sposob przygotowania|wykonanie|instructions|directions|method)\s*:?$/i;
const RE_NOTATKI = /^(notatki|notes|wskazówki|wskazowki|porady|uwagi|tips|dobre rady)\s*:?$/i;
const RE_PORCJE = /^(porcj\w*|servings?|sztuk\w*|szt\.?|osób|osoby|ciastek|kawałków)$/i;

/** Cały wklejony przepis → pola formularza. */
export function parsujCaly(tekst) {
  const linie = String(tekst || '').split(/\r?\n/).map((l) => l.trim());
  const wynik = { nazwa: '', opis: '', porcje: '', porcje_czego: '', skladniki: '', kroki: '', wskazowki: '', rozpoznano: false };
  let sekcja = 'naglowek';
  const czesci = { naglowek: [], skladniki: [], kroki: [], wskazowki: [] };
  linie.forEach((l) => {
    if (RE_SKLADNIKI.test(l)) { sekcja = 'skladniki'; wynik.rozpoznano = true; return; }
    if (RE_KROKI.test(l)) { sekcja = 'kroki'; wynik.rozpoznano = true; return; }
    if (RE_NOTATKI.test(l)) { sekcja = 'wskazowki'; return; }
    czesci[sekcja].push(l);
  });

  const nag = czesci.naglowek.filter(Boolean);
  const opis = [];
  for (let i = 0; i < nag.length; i++) {
    const l = nag[i];
    if (!wynik.nazwa) { wynik.nazwa = l; continue; }
    const razem = l.match(/^(\d+)\s+(.+)$/);
    if (/^\d+$/.test(l) && nag[i + 1] && RE_PORCJE.test(nag[i + 1])) {
      wynik.porcje = Number(l); wynik.porcje_czego = polskiePorcje(nag[i + 1]); i++; continue;
    }
    if (razem && RE_PORCJE.test(razem[2])) { wynik.porcje = Number(razem[1]); wynik.porcje_czego = polskiePorcje(razem[2]); continue; }
    opis.push(l);
  }
  wynik.opis = opis.join(' ');
  wynik.skladniki = czesci.skladniki.filter(Boolean).join('\n');
  wynik.kroki = czesci.kroki.join('\n').trim();
  wynik.wskazowki = czesci.wskazowki.filter(Boolean).join('\n');
  return wynik;
}

function polskiePorcje(t) {
  return /^servings?$/i.test(t) ? 'porcji' : t.toLowerCase();
}

// ---------- Z powrotem do tekstu (edycja zapisanego przepisu) ----------
export function skladnikiNaTekst(lista) {
  let grupa = '';
  const wyjscie = [];
  lista.forEach((s) => {
    if ((s.grupa || '') !== grupa) { grupa = s.grupa || ''; if (grupa) wyjscie.push(grupa + ':'); }
    const il = ilosc(s.ilosc, s.jednostka);
    const czesci = [il, s.skladnik].filter((x) => x !== '' && x !== undefined && x !== null);
    let linia = czesci.join(' ');
    if (s.forma) linia += ', ' + s.forma;
    if (s.dopisek) linia += ' (' + s.dopisek + ')';
    wyjscie.push(linia);
  });
  return wyjscie.join('\n');
}

export function krokiNaTekst(lista) {
  return lista.map((k, i) => {
    let t = (i + 1) + '. ' + (k.tytul ? k.tytul + ': ' : '') + (k.tresc || '');
    if (k.minutnik_min) t += ' (' + k.minutnik_min + ' min)';
    return t;
  }).join('\n\n');
}
