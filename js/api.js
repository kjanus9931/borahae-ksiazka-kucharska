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
  if (!json.ok) {
    if (/^Nieznana akcja/.test(json.blad || '')) throw new Error('Skrypt Google jest w starszej wersji. Wklej jego nowy kod i zrób „Nowa wersja” wdrożenia (instrukcja w notatce „Skrypt Google”).');
    throw new Error(json.blad || 'Nieznany błąd skryptu.');
  }
  return json;
}

// ---------- Tryb próbny (bez arkusza) ----------
const KLUCZ_DEMO = 'borahae.demo';

function demoDane() {
  let d;
  try { d = JSON.parse(localStorage.getItem(KLUCZ_DEMO)); } catch { d = null; }
  d = d || {};
  for (const k of ['przepisy', 'skladniki', 'kroki', 'slowniki']) d[k] = d[k] || [];
  return d;
}

function demo(akcja, dane) {
  const d = demoDane();
  const zapisz = () => localStorage.setItem(KLUCZ_DEMO, JSON.stringify(d));
  const teraz = new Date().toISOString();
  switch (akcja) {
    case 'ping': return { ok: true, arkusz: 'Tryb próbny (bez arkusza)', gotowy: true };
    case 'podgladLinku': return { ok: true, obraz: 'ikony/ikona-512.png', tytul: 'Przepis z linku (tryb próbny)' };
    case 'przygotuj': return { ok: true, utworzone: [] };
    case 'listaPrzepisow': return { ok: true, przepisy: d.przepisy };
    case 'wszystko': return { ok: true, ...d };
    case 'dodajPrzepis':
    case 'zapiszPrzepis': {
      const p = dane.przepis || {};
      if (!String(p.nazwa || '').trim()) throw new Error('Przepis musi mieć nazwę.');
      let id = p.id;
      const i = id ? d.przepisy.findIndex((x) => x.id === id) : -1;
      if (i >= 0) d.przepisy[i] = { ...d.przepisy[i], ...p, zmieniono: teraz };
      else { id = Math.random().toString(36).slice(2, 10); d.przepisy.push({ ...p, id, dodano: teraz, zmieniono: teraz }); }
      d.skladniki = d.skladniki.filter((s) => s.przepis_id !== id)
        .concat((dane.skladniki || []).map((s, n) => ({ ...s, przepis_id: id, kolejnosc: n + 1 })));
      d.kroki = d.kroki.filter((s) => s.przepis_id !== id)
        .concat((dane.kroki || []).map((s, n) => ({ ...s, przepis_id: id, kolejnosc: n + 1 })));
      zapisz();
      return { ok: true, id };
    }
    case 'usunPrzepis': {
      const id = dane.id;
      d.przepisy = d.przepisy.filter((x) => x.id !== id);
      d.skladniki = d.skladniki.filter((x) => x.przepis_id !== id);
      d.kroki = d.kroki.filter((x) => x.przepis_id !== id);
      zapisz();
      return { ok: true };
    }
    case 'dodajSlownik': {
      const jest = d.slowniki.some((s) => s.etykieta === dane.etykieta && String(s.wartosc).toLowerCase() === String(dane.wartosc).toLowerCase());
      if (!jest) { d.slowniki.push({ etykieta: dane.etykieta, wartosc: dane.wartosc }); zapisz(); }
      return { ok: true };
    }
    default: throw new Error('Nieznana akcja: ' + akcja);
  }
}
