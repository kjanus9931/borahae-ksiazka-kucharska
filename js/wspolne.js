// Rzeczy wspólne dla wszystkich ekranów.
export { esc } from './format.js';

export const widok = document.getElementById('widok');
const tytul = document.getElementById('tytul');
const komunikat = document.getElementById('komunikat');

// Kolory kafelków według rodzaju potrawy
export const RODZAJE = {
  danie: { tlo: '#6B1E2A', tekst: '#F3D9B1', nazwa: 'obiad' },
  przekąska: { tlo: '#1F4D3F', tekst: '#CFE6C9', nazwa: 'przekąska' },
  sos: { tlo: '#3E3A1F', tekst: '#EDE3B0', nazwa: 'sos' },
  deser: { tlo: '#5B2A55', tekst: '#F2C9E0', nazwa: 'deser' },
  wypiek: { tlo: '#5B2A55', tekst: '#F2C9E0', nazwa: 'wypiek' },
  baza: { tlo: '#2B2F5C', tekst: '#D3D6F5', nazwa: 'baza' }
};
export const NIEZNANY = { tlo: '#33253D', tekst: '#E3D3F7', nazwa: '' };
export const STATUSY = { 'inspiracja': 'nie robiłam', 'do powtórzenia': 'do powtórzenia', 'do poprawy': 'do poprawy', 'nie robię': 'nie robię' };

let zegarKomunikatu;
export function pokazKomunikat(tekst) {
  komunikat.textContent = tekst;
  komunikat.hidden = false;
  clearTimeout(zegarKomunikatu);
  zegarKomunikatu = setTimeout(() => { komunikat.hidden = true; }, 3500);
}

export function ustawTytul(t) {
  tytul.textContent = t;
  document.title = t === 'Borahae' ? 'Borahae – książka kucharska' : t + ' · Borahae';
}

export function zaznaczZakladke(nazwa) {
  document.querySelectorAll('.dol a').forEach((a) => {
    if (a.dataset.zakladka === nazwa) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

// Ekran może zostawić sprzątanie na chwilę wyjścia (np. tryb gotowania)
let sprzatanie = null;
export function przyWyjsciu(fn) { sprzatanie = fn; }
export function sprzataj() { if (sprzatanie) { const f = sprzatanie; sprzatanie = null; f(); } }

/** Czy użytkowniczka nadal jest na tym samym ekranie (po wczytaniu danych w tle). */
export function wciazNa(hash) { return location.hash === hash; }
