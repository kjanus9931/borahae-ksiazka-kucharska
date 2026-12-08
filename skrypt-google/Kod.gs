/**
 * Borahae: skrypt Google (Apps Script) dla arkusza z danymi.
 * Pośredniczy między aplikacją a arkuszem: przyjmuje zapytania tylko z tajnym kluczem.
 *
 * JEDYNA RZECZ DO ZMIANY: wpisz swój tajny klucz w linijce poniżej (między apostrofami).
 * Ten sam klucz wpiszesz potem w aplikacji (Ustawienia).
 */
const KLUCZ = 'ZMIEN-MNIE';

// Zakładki arkusza i ich kolumny (pierwszy wiersz).
const ZAKLADKI = {
  'Przepisy': ['id', 'nazwa', 'opis', 'porcje', 'porcje_czego', 'forma', 'typ', 'rodzaj', 'kuchnia', 'dieta', 'status', 'link', 'zrodlo', 'zdjecie', 'wskazowki', 'dodano', 'zmieniono'],
  'Składniki': ['przepis_id', 'kolejnosc', 'nr', 'ilosc', 'jednostka', 'skladnik', 'forma', 'dopisek', 'podprzepis_id', 'grupa'],
  'Kroki': ['przepis_id', 'kolejnosc', 'tytul', 'tresc', 'minutnik_min'],
  'Komentarze': ['przepis_id', 'data', 'tresc', 'zdjecie'],
  'Słowniki': ['etykieta', 'wartosc'],
  'Jednostki': ['nazwa', 'skrot', 'zaokraglanie', 'na_g_ml'],
  'Źródła': ['nazwa', 'domena', 'link'],
  'Menu': ['id', 'nazwa', 'data', 'osoby', 'notatka', 'archiwum', 'dzis'],
  'Menu - pozycje': ['menu_id', 'kolejnosc', 'czesc', 'przepis_id', 'pomysl', 'porcje', 'zrobione']
};

// Wartości startowe słowników (można je potem dopisywać w arkuszu).
const SLOWNIKI_START = [
  ['rodzaj', 'danie'], ['rodzaj', 'przekąska'], ['rodzaj', 'sos'], ['rodzaj', 'deser'], ['rodzaj', 'wypiek'], ['rodzaj', 'baza'],
  ['kuchnia', 'polska'], ['kuchnia', 'ogólnozachodnia'], ['kuchnia', 'meksykańska'], ['kuchnia', 'azjatycka'],
  ['dieta', 'bezmięsne'], ['dieta', 'bezglutenowe'],
  ['status', 'inspiracja'], ['status', 'do powtórzenia'], ['status', 'do poprawy'], ['status', 'nie robię'],
  ['typ', 'pierogi'], ['typ', 'pieczone mięso'], ['typ', 'sałatki'], ['typ', 'surówki'], ['typ', 'zupy'], ['typ', 'makarony'], ['typ', 'curry']
];
const JEDNOSTKI_START = [
  ['gram', 'g', '1', '1'], ['mililitr', 'ml', '1', '1'], ['łyżeczka', 'łyżeczka', '0.25', ''], ['łyżka', 'łyżka', '0.25', ''],
  ['szklanka', 'szklanka', '0.25', '250'], ['sztuka', 'szt.', '0.5', ''], ['kostka', 'kostka', '0.25', ''], ['szczypta', 'szczypta', '', '']
];

function doGet() {
  return ContentService.createTextOutput('Skrypt Borahae działa. Aplikacja łączy się z nim sama.');
}

function doPost(e) {
  let zap;
  try { zap = JSON.parse(e.postData.contents); }
  catch (err) { return odpowiedz({ ok: false, blad: 'Zły format zapytania.' }); }

  if (KLUCZ === 'ZMIEN-MNIE' || !KLUCZ) return odpowiedz({ ok: false, blad: 'W skrypcie nie ustawiono jeszcze klucza (linijka z KLUCZ).' });
  if (zap.klucz !== KLUCZ) return odpowiedz({ ok: false, blad: 'Zły klucz. Sprawdź, czy w aplikacji jest ten sam, co w skrypcie.' });

  try {
    switch (zap.akcja) {
      case 'ping':
        return odpowiedz({ ok: true, arkusz: SpreadsheetApp.getActive().getName(), gotowy: czyGotowy() });
      case 'przygotuj':
        return odpowiedz({ ok: true, utworzone: przygotuj() });
      case 'listaPrzepisow':
        return odpowiedz({ ok: true, przepisy: czytaj('Przepisy') });
      case 'dodajPrzepis':
        return odpowiedz({ ok: true, id: dodajPrzepis(zap.przepis || {}) });
      default:
        return odpowiedz({ ok: false, blad: 'Nieznana akcja: ' + zap.akcja });
    }
  } catch (err) {
    return odpowiedz({ ok: false, blad: String(err && err.message || err) });
  }
}

function odpowiedz(obiekt) {
  return ContentService.createTextOutput(JSON.stringify(obiekt)).setMimeType(ContentService.MimeType.JSON);
}

function czyGotowy() {
  const ss = SpreadsheetApp.getActive();
  return Object.keys(ZAKLADKI).every(function (n) { return ss.getSheetByName(n); });
}

/** Tworzy brakujące zakładki z nagłówkami. Niczego nie kasuje. */
function przygotuj() {
  const blokada = LockService.getScriptLock();
  blokada.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const utworzone = [];
    Object.keys(ZAKLADKI).forEach(function (nazwa) {
      if (ss.getSheetByName(nazwa)) return;
      const ark = ss.insertSheet(nazwa);
      const kol = ZAKLADKI[nazwa];
      ark.getRange(1, 1, 1, kol.length).setValues([kol]).setFontWeight('bold');
      ark.setFrozenRows(1);
      if (nazwa === 'Słowniki') ark.getRange(2, 1, SLOWNIKI_START.length, 2).setValues(SLOWNIKI_START);
      if (nazwa === 'Jednostki') ark.getRange(2, 1, JEDNOSTKI_START.length, 4).setValues(JEDNOSTKI_START);
      utworzone.push(nazwa);
    });
    // Pusty „Arkusz1” z nowego pliku usuwamy tylko, jeśli naprawdę jest pusty.
    const domyslny = ss.getSheetByName('Arkusz1') || ss.getSheetByName('Sheet1');
    if (domyslny && domyslny.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(domyslny);
    return utworzone;
  } finally {
    blokada.releaseLock();
  }
}

/** Zwraca wiersze zakładki jako listę obiektów {kolumna: wartość}. */
function czytaj(nazwa) {
  const ark = SpreadsheetApp.getActive().getSheetByName(nazwa);
  if (!ark) throw new Error('Brak zakładki „' + nazwa + '”. Kliknij w aplikacji „Przygotuj arkusz”.');
  const dane = ark.getDataRange().getValues();
  if (dane.length < 2) return [];
  const naglowki = dane[0];
  return dane.slice(1).filter(function (w) { return w.join('') !== ''; }).map(function (w) {
    const o = {};
    naglowki.forEach(function (n, i) { o[n] = w[i] instanceof Date ? w[i].toISOString() : w[i]; });
    return o;
  });
}

function dodajPrzepis(p) {
  if (!p.nazwa || !String(p.nazwa).trim()) throw new Error('Przepis musi mieć nazwę.');
  const blokada = LockService.getScriptLock();
  blokada.waitLock(20000);
  try {
    const ark = SpreadsheetApp.getActive().getSheetByName('Przepisy');
    if (!ark) throw new Error('Brak zakładki „Przepisy”. Kliknij w aplikacji „Przygotuj arkusz”.');
    const id = Utilities.getUuid().slice(0, 8);
    const teraz = new Date();
    const wiersz = ZAKLADKI['Przepisy'].map(function (k) {
      if (k === 'id') return id;
      if (k === 'dodano' || k === 'zmieniono') return teraz;
      const v = p[k];
      if (v === undefined || v === null) return '';
      const t = String(v).slice(0, 5000);
      // Tekst zaczynający się od = + - @ arkusz wziąłby za formułę, więc dopisujemy apostrof.
      return /^[=+\-@]/.test(t) ? "'" + t : t;
    });
    ark.appendRow(wiersz);
    return id;
  } finally {
    blokada.releaseLock();
  }
}
