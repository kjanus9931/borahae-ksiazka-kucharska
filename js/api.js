// Połączenie z Arkuszem Google przez skrypt Google (Apps Script).
// Adres skryptu i klucz są zapisane tylko na tym urządzeniu (localStorage).
// Adres "demo" włącza tryb próbny: dane zapisują się tylko w tej przeglądarce.

const KLUCZ_USTAWIEN = 'borahae.ustawienia';

export function ustawienia() {
  try { return JSON.parse(localStorage.getItem(KLUCZ_USTAWIEN)) || { adres: '', klucz: '' }; }
  catch { return { adres: '', klucz: '' }; }
}

export function zapiszUstawienia(u) {
  localStorage.setItem(KLUCZ_USTAWIEN, JSON.stringify({ adres: (u.adres || '').trim(), klucz: (u.klucz || '').trim() }));
}

export function polaczono() {
  const u = ustawienia();
  return !!(u.adres && (u.adres === 'demo' || u.klucz));
}

export function trybProbny() {
  return ustawienia().adres === 'demo';
}

// Jedno wywołanie skryptu. Zwraca odpowiedź albo rzuca błąd z ludzkim opisem.
export async function wywolaj(akcja, dane = {}) {
  const u = ustawienia();
  if (!u.adres) throw new Error('Aplikacja nie jest jeszcze połączona z arkuszem. Wejdź w Ustawienia.');
  if (u.adres === 'demo') return demo(akcja, dane);

  let odp;
  try {
    // text/plain, żeby przeglądarka nie wysyłała dodatkowego zapytania, którego skrypt Google nie obsługuje
    odp = await fetch(u.adres, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ klucz: u.klucz, akcja, ...dane }),
      redirect: 'follow'
    });
  } catch {
    throw new Error('Brak połączenia z internetem albo zły adres skryptu.');
  }
  let json;
  try { json = await odp.json(); }
  catch { throw new Error('Skrypt odpowiedział czymś dziwnym. Sprawdź, czy adres kończy się na /exec i czy skrypt jest wdrożony dla „Każdy”.'); }
  if (!json.ok) throw new Error(json.blad || 'Nieznany błąd skryptu.');
  return json;
}

// ---------- Tryb próbny (bez arkusza) ----------
const KLUCZ_DEMO = 'borahae.demo';

function demoDane() {
  try { return JSON.parse(localStorage.getItem(KLUCZ_DEMO)) || { przepisy: [] }; }
  catch { return { przepisy: [] }; }
}

function demo(akcja, dane) {
  const d = demoDane();
  switch (akcja) {
    case 'ping': return { ok: true, arkusz: 'Tryb próbny (bez arkusza)', gotowy: true };
    case 'przygotuj': return { ok: true, utworzone: [] };
    case 'listaPrzepisow': return { ok: true, przepisy: d.przepisy };
    case 'dodajPrzepis': {
      const id = Math.random().toString(36).slice(2, 10);
      d.przepisy.push({ ...dane.przepis, id, dodano: new Date().toISOString() });
      localStorage.setItem(KLUCZ_DEMO, JSON.stringify(d));
      return { ok: true, id };
    }
    default: throw new Error('Nieznana akcja: ' + akcja);
  }
}
