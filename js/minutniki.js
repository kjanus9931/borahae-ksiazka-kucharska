// Minutniki: kilka naraz, widoczne na każdym ekranie, dzwonią i wibrują.
// Liczą od godziny zakończenia, więc wygaszony ekran ich nie psuje (dzwonią po powrocie do aplikacji).
import { esc } from './format.js';

const KLUCZ = 'borahae.minutniki';
let lista = wczytaj();
let pasek = null;
let zegar = null;
let audio = null;
let dzwonek = null;

function wczytaj() {
  try { return JSON.parse(localStorage.getItem(KLUCZ)) || []; } catch { return []; }
}
function zapamietaj() { localStorage.setItem(KLUCZ, JSON.stringify(lista)); }

function czas(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const g = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sek = s % 60;
  const dwa = (n) => String(n).padStart(2, '0');
  return g ? `${g}:${dwa(m)}:${dwa(sek)}` : `${m}:${dwa(sek)}`;
}

function przygotujDzwiek() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}

function pik() {
  if (!audio) return;
  const t = audio.currentTime;
  [0, 0.25, 0.5].forEach((d) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.5, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
    o.connect(g).connect(audio.destination);
    o.start(t + d); o.stop(t + d + 0.22);
  });
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
}

function sprawdzDzwonek() {
  const ktosDzwoni = lista.some((m) => m.koniec <= Date.now());
  if (ktosDzwoni && !dzwonek) { pik(); dzwonek = setInterval(pik, 2000); }
  if (!ktosDzwoni && dzwonek) { clearInterval(dzwonek); dzwonek = null; }
}

function rysuj() {
  if (!pasek) {
    pasek = document.createElement('div');
    pasek.className = 'minutniki';
    pasek.setAttribute('aria-label', 'Minutniki');
    (document.querySelector('.gora') || document.body.firstChild).after(pasek);
    pasek.addEventListener('click', (e) => {
      const b = e.target.closest('[data-stop]');
      if (b) zatrzymaj(b.dataset.stop);
    });
  }
  pasek.hidden = !lista.length;
  document.body.classList.toggle('sa-minutniki', lista.length > 0);
  const teraz = Date.now();
  pasek.innerHTML = lista.map((m) => {
    const zostalo = m.koniec - teraz;
    const gotowe = zostalo <= 0;
    return `<div class="minutnik-chip${gotowe ? ' dzwoni' : ''}">
      <span class="nazwa">${esc(m.nazwa)}</span>
      <span class="czas">${gotowe ? 'Gotowe!' : czas(zostalo)}</span>
      <button type="button" data-stop="${m.id}" aria-label="${gotowe ? 'Wyłącz' : 'Zatrzymaj'} minutnik ${esc(m.nazwa)}">${gotowe ? 'OK' : '✕'}</button>
    </div>`;
  }).join('');
  sprawdzDzwonek();
  if (lista.length && !zegar) zegar = setInterval(rysuj, 500);
  if (!lista.length && zegar) { clearInterval(zegar); zegar = null; }
}

/** Uruchamia minutnik. Wołać po kliknięciu (wtedy przeglądarka pozwala na dźwięk). */
export function uruchom(nazwa, minuty) {
  przygotujDzwiek();
  lista.push({ id: Math.random().toString(36).slice(2, 8), nazwa: nazwa || 'Minutnik', koniec: Date.now() + minuty * 60000 });
  zapamietaj();
  rysuj();
}

export function zatrzymaj(id) {
  lista = lista.filter((m) => m.id !== id);
  zapamietaj();
  rysuj();
}

export function czyChodzi(nazwa) { return lista.some((m) => m.nazwa === nazwa); }

// Po otwarciu aplikacji: pokaż minutniki, które chodziły wcześniej
export function start() {
  rysuj();
  // pierwsze dotknięcie odblokowuje dźwięk, jeśli minutnik przetrwał przeładowanie
  document.addEventListener('pointerdown', () => { if (lista.length) przygotujDzwiek(); }, { once: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rysuj(); });
}
