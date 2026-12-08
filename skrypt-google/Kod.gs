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
      case 'wszystko':
        return odpowiedz({
          ok: true,
          przepisy: czytaj('Przepisy'),
          skladniki: czytaj('Składniki'),
          kroki: czytaj('Kroki'),
          slowniki: czytaj('Słowniki')
        });
      case 'zapiszPrzepis':
        return odpowiedz({ ok: true, id: zapiszPrzepis(zap.przepis || {}, zap.skladniki || [], zap.kroki || []) });
      case 'usunPrzepis':
        usunPrzepis(String(zap.id || ''));
        return odpowiedz({ ok: true });
      case 'dodajSlownik':
        dodajSlownik(String(zap.etykieta || ''), String(zap.wartosc || ''));
        return odpowiedz({ ok: true });
      case 'podgladLinku':
        return odpowiedz(Object.assign({ ok: true }, podgladLinku(String(zap.adres || ''))));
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

// ---------- Kawałek 2: pełne przepisy ----------

/** Zamienia wartość na bezpieczną do zapisu: liczby zostają liczbami, tekst nie może zaczynać się jak formuła. */
function bezpieczny(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' && isFinite(v)) return v;
  if (typeof v === 'boolean' || v instanceof Date) return v;
  const t = String(v).slice(0, 5000);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

function arkusz(nazwa) {
  const ark = SpreadsheetApp.getActive().getSheetByName(nazwa);
  if (!ark) throw new Error('Brak zakładki „' + nazwa + '”. Kliknij w aplikacji „Przygotuj arkusz”.');
  return ark;
}

/** Zastępuje wszystkie wiersze danego przepisu w zakładce (Składniki, Kroki, Komentarze) nowymi. */
function zastapWiersze(nazwa, id, obiekty) {
  const ark = arkusz(nazwa);
  const kol = ZAKLADKI[nazwa];
  const dane = ark.getDataRange().getValues();
  const zostaja = dane.slice(1).filter(function (w) { return String(w[0]) !== id && w.join('') !== ''; });
  const nowe = obiekty.map(function (o, i) {
    return kol.map(function (k) {
      if (k === 'przepis_id') return id;
      if (k === 'kolejnosc') return i + 1;
      return bezpieczny(o[k]);
    });
  });
  const wszystkie = zostaja.map(function (w) { return kol.map(function (_, i) { return bezpieczny(w[i]); }); }).concat(nowe);
  if (ark.getMaxRows() > 1) ark.getRange(2, 1, ark.getMaxRows() - 1, kol.length).clearContent();
  if (wszystkie.length) ark.getRange(2, 1, wszystkie.length, kol.length).setValues(wszystkie);
}

/** Zapisuje nowy albo zmieniony przepis razem ze składnikami i krokami. Zwraca id. */
function zapiszPrzepis(p, skladniki, kroki) {
  if (!p.nazwa || !String(p.nazwa).trim()) throw new Error('Przepis musi mieć nazwę.');
  const blokada = LockService.getScriptLock();
  blokada.waitLock(20000);
  try {
    const ark = arkusz('Przepisy');
    const kol = ZAKLADKI['Przepisy'];
    const dane = ark.getDataRange().getValues();
    const teraz = new Date();
    let id = p.id ? String(p.id) : '';
    let nrWiersza = -1;
    if (id) {
      for (let i = 1; i < dane.length; i++) if (String(dane[i][0]) === id) { nrWiersza = i + 1; break; }
    }
    if (!id || nrWiersza === -1) id = id || Utilities.getUuid().slice(0, 8);
    const stary = nrWiersza > 0 ? dane[nrWiersza - 1] : null;
    const wiersz = kol.map(function (k, i) {
      if (k === 'id') return id;
      if (k === 'dodano') return stary ? stary[i] : teraz;
      if (k === 'zmieniono') return teraz;
      return bezpieczny(p[k]);
    });
    if (nrWiersza > 0) ark.getRange(nrWiersza, 1, 1, kol.length).setValues([wiersz]);
    else ark.appendRow(wiersz);
    zastapWiersze('Składniki', id, skladniki);
    zastapWiersze('Kroki', id, kroki);
    return id;
  } finally {
    blokada.releaseLock();
  }
}

/** Usuwa przepis z wszystkich zakładek. */
function usunPrzepis(id) {
  if (!id) throw new Error('Brak id przepisu.');
  const blokada = LockService.getScriptLock();
  blokada.waitLock(20000);
  try {
    const ark = arkusz('Przepisy');
    const dane = ark.getDataRange().getValues();
    for (let i = dane.length - 1; i >= 1; i--) if (String(dane[i][0]) === id) ark.deleteRow(i + 1);
    zastapWiersze('Składniki', id, []);
    zastapWiersze('Kroki', id, []);
    zastapWiersze('Komentarze', id, []);
  } finally {
    blokada.releaseLock();
  }
}

/** Dopisuje nową wartość do słownika, jeśli jej jeszcze nie ma. */
function dodajSlownik(etykieta, wartosc) {
  etykieta = etykieta.trim(); wartosc = wartosc.trim();
  if (!etykieta || !wartosc) throw new Error('Brak etykiety albo wartości.');
  const ark = arkusz('Słowniki');
  const jest = ark.getDataRange().getValues().some(function (w) {
    return String(w[0]).trim() === etykieta && String(w[1]).trim().toLowerCase() === wartosc.toLowerCase();
  });
  if (!jest) ark.appendRow([etykieta, bezpieczny(wartosc)]);
}

// ---------- Kawałek 4: zdjęcie i tytuł z linku ----------

/** Pobiera stronę przepisu i wyciąga z niej obrazek podglądu (og:image) i tytuł. */
function podgladLinku(adres) {
  adres = adres.trim();
  if (!/^https?:\/\/[^\s]+$/i.test(adres)) throw new Error('To nie wygląda na adres strony.');
  let odp;
  try {
    odp = UrlFetchApp.fetch(adres, {
      muteHttpExceptions: true,
      followRedirects: true,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Borahae)', 'Accept-Language': 'pl,en;q=0.8' }
    });
  } catch (err) {
    throw new Error('Nie udało się otworzyć strony.');
  }
  const kod = odp.getResponseCode();
  if (kod >= 400) throw new Error('Strona nie chce się pokazać (kod ' + kod + ').');
  const html = odp.getContentText().slice(0, 600000);

  function meta(nazwa) {
    const n = nazwa.replace(/\./g, '\\.');
    const wzory = [
      new RegExp('<meta[^>]+(?:property|name)=["\']' + n + '["\'][^>]*content=(?:"([^"]*)"|\'([^\']*)\')', 'i'),
      new RegExp('<meta[^>]+content=(?:"([^"]*)"|\'([^\']*)\')[^>]*(?:property|name)=["\']' + n + '["\']', 'i')
    ];
    for (let i = 0; i < wzory.length; i++) {
      const m = html.match(wzory[i]);
      if (m) return odkoduj(m[1] || m[2] || '').trim();
    }
    return '';
  }
  function odkoduj(t) {
    return t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(Number(d)); });
  }

  let obraz = meta('og:image:secure_url') || meta('og:image') || meta('og:image:url') || meta('twitter:image') || meta('twitter:image:src');
  if (obraz) {
    const poczatek = adres.match(/^https?:\/\/[^\/]+/i)[0];
    if (obraz.indexOf('//') === 0) obraz = 'https:' + obraz;
    else if (obraz.charAt(0) === '/') obraz = poczatek + obraz;
    else if (!/^https?:\/\//i.test(obraz)) obraz = '';
  }
  let tytul = meta('og:title') || meta('twitter:title');
  if (!tytul) {
    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    tytul = t ? odkoduj(t[1]).trim() : '';
  }
  return { obraz: obraz.slice(0, 2000), tytul: tytul.slice(0, 200) };
}

/**
 * Uruchom tę funkcję raz z edytora (wybierz ją z listy u góry i kliknij „Uruchom”),
 * żeby Google zapytał o zgodę na pobieranie stron. Bez tej zgody zdjęcia z linków nie zadziałają.
 */
function autoryzuj() {
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
  Logger.log('Gotowe, zgoda udzielona.');
}
