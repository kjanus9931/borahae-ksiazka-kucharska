// Tryb gotowania: najpierw składniki do odhaczenia, potem jeden krok na ekranie.
import * as dane from './dane.js';
import { mnoznik, ilePorcji } from './karta.js';
import { iloscPo, trescKroku, skladnikiKroku, opisMnoznika } from './przelicz.js';
import { liczba } from './format.js';
import { uruchom, czyChodzi } from './minutniki.js';
import { esc, widok, ustawTytul, zaznaczZakladke, przyWyjsciu } from './wspolne.js';

// Ekran nie gaśnie, dopóki jesteś w trybie gotowania (jeśli przeglądarka to umie)
let blokada = null;
async function nieGasnij() {
  try { if ('wakeLock' in navigator && !document.hidden) blokada = await navigator.wakeLock.request('screen'); } catch { blokada = null; }
}
function powrotDoKarty() { if (!document.hidden && document.body.classList.contains('gotowanie')) nieGasnij(); }

export function ekranGotowanie(id) {
  zaznaczZakladke('przepisy');
  const p = dane.przepis(id);
  if (!p) { location.hash = '#/przepisy/' + encodeURIComponent(id); return; }
  ustawTytul(p.nazwa);
  const k = mnoznik(p.id);
  const odhaczone = new Set();
  const ostatni = p.kroki.length + 1; // 0 = składniki, 1..n = kroki, n+1 = koniec
  let nr = 0;

  document.body.classList.add('gotowanie');
  nieGasnij();
  document.addEventListener('visibilitychange', powrotDoKarty);
  const klawisze = (e) => {
    if (e.target.closest('input, select, textarea')) return;
    if (e.key === 'ArrowRight') idz(1);
    if (e.key === 'ArrowLeft') idz(-1);
  };
  document.addEventListener('keydown', klawisze);
  przyWyjsciu(() => {
    document.body.classList.remove('gotowanie');
    document.removeEventListener('visibilitychange', powrotDoKarty);
    document.removeEventListener('keydown', klawisze);
    if (blokada) { blokada.release().catch(() => {}); blokada = null; }
  });

  const naIle = liczba(p.porcje) ? ilePorcji(liczba(p.porcje) * k, p.porcje_czego) : '';
  widok.innerHTML = `
    <div class="gotowanie-gora">
      <a class="wstecz" href="#/przepisy/${encodeURIComponent(p.id)}">✕ Zakończ</a>
      <span class="gdzie" id="gdzie"></span>
    </div>
    <div class="postep" aria-hidden="true"><span id="postep"></span></div>
    ${k !== 1 ? `<div class="info">Przeliczone ${esc(opisMnoznika(k))}${naIle ? `, na ${esc(naIle)}` : ''}.</div>` : ''}
    <div class="gotowanie-tresc" id="krok"></div>
    <div class="gotowanie-dol">
      <button type="button" class="przycisk cichy" id="wstecz">← Wstecz</button>
      <button type="button" class="przycisk" id="dalej">Dalej →</button>
    </div>`;

  const miejsce = widok.querySelector('#krok');
  const wstecz = widok.querySelector('#wstecz');
  const dalej = widok.querySelector('#dalej');

  function listaOdhaczania() {
    return `<ul class="odhacz">${p.skladniki.map((s, i) => `
      <li><button type="button" data-odhacz="${i}" aria-pressed="${odhaczone.has(i)}">
        <span class="ile">${esc(iloscPo(s, k))}</span>
        <span>${esc(s.skladnik)}${s.dopisek || s.forma ? ` <small>${esc([s.forma, s.dopisek].filter(Boolean).join('; '))}</small>` : ''}</span>
      </button></li>`).join('')}</ul>`;
  }

  function rysuj() {
    widok.querySelector('#gdzie').textContent = nr === 0 ? 'Składniki' : nr === ostatni ? 'Koniec' : `Krok ${nr} z ${p.kroki.length}`;
    widok.querySelector('#postep').style.width = (nr / ostatni * 100) + '%';
    wstecz.disabled = nr === 0;
    dalej.hidden = nr === ostatni;
    dalej.textContent = nr === 0 ? 'Zaczynamy →' : nr === p.kroki.length ? 'Koniec →' : 'Dalej →';

    if (nr === 0) {
      miejsce.innerHTML = `
        <div class="krok-glowny">
          <h2>Zanim zaczniesz</h2>
          <p class="opis">Przygotuj składniki. Dotknij, żeby odhaczyć.</p>
          ${p.skladniki.length ? listaOdhaczania() : '<p class="opis">Przepis nie ma składników.</p>'}
        </div>`;
    } else if (nr === ostatni) {
      miejsce.innerHTML = `
        <div class="krok-glowny koniec">
          <h2>Smacznego!</h2>
          <p class="opis">To był ostatni krok.</p>
          <a class="przycisk" href="#/przepisy/${encodeURIComponent(p.id)}">Wróć do przepisu</a>
        </div>`;
    } else {
      const kr = p.kroki[nr - 1];
      const tytul = kr.tytul || `Krok ${nr}`;
      const min = Number(kr.minutnik_min);
      const potrzebne = skladnikiKroku(kr, p.skladniki);
      miejsce.innerHTML = `
        <div class="krok-glowny">
          <div class="numer-kroku">${nr}</div>
          ${kr.tytul ? `<h2>${esc(kr.tytul)}</h2>` : ''}
          <p class="tresc-kroku">${trescKroku(kr.tresc, p.skladniki, k)}</p>
          ${min ? (czyChodzi(tytul)
            ? '<p class="opis">Minutnik już chodzi (na górze ekranu).</p>'
            : `<button type="button" class="przycisk obrys minutnik-start" data-minuty="${min}" data-nazwa="${esc(tytul)}">⏱ Włącz minutnik: ${esc(min)} min</button>`) : ''}
        </div>
        ${potrzebne.length ? `<div class="krok-boczny">
          <div class="etykieta-sekcji">W tym kroku</div>
          <ul class="skladniki">${potrzebne.map((s) => `<li><span class="ile">${esc(iloscPo(s, k))}</span><span>${esc(s.skladnik)}</span></li>`).join('')}</ul>
        </div>` : ''}`;
    }
    window.scrollTo(0, 0);
  }

  function idz(o) {
    const nowy = Math.min(ostatni, Math.max(0, nr + o));
    if (nowy === nr) return;
    nr = nowy;
    rysuj();
  }

  wstecz.addEventListener('click', () => idz(-1));
  dalej.addEventListener('click', () => idz(1));
  miejsce.addEventListener('click', (e) => {
    const o = e.target.closest('[data-odhacz]');
    if (o) {
      const i = Number(o.dataset.odhacz);
      if (odhaczone.has(i)) odhaczone.delete(i); else odhaczone.add(i);
      o.setAttribute('aria-pressed', String(odhaczone.has(i)));
      return;
    }
    const m = e.target.closest('[data-minuty]');
    if (m) { uruchom(m.dataset.nazwa, Number(m.dataset.minuty)); rysuj(); }
  });

  // Przesunięcie palcem w lewo / w prawo
  let startX = null, startY = null;
  miejsce.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive: true });
  miejsce.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) idz(dx < 0 ? 1 : -1);
  });

  rysuj();
}
