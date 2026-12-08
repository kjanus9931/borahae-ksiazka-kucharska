// Borahae: główny plik aplikacji. Prosty router na podstawie adresu (#/przepisy itd.).
import { ustawienia, zapiszUstawienia, polaczono, trybProbny, wywolaj } from './api.js';

const widok = document.getElementById('widok');
const tytul = document.getElementById('tytul');
const komunikat = document.getElementById('komunikat');

// Kolory kafelków według rodzaju potrawy (jak w makiecie)
const RODZAJE = {
  danie: { tlo: '#6B1E2A', tekst: '#F3D9B1', nazwa: 'obiad' },
  przekąska: { tlo: '#1F4D3F', tekst: '#CFE6C9', nazwa: 'przekąska' },
  sos: { tlo: '#3E3A1F', tekst: '#EDE3B0', nazwa: 'sos' },
  deser: { tlo: '#5B2A55', tekst: '#F2C9E0', nazwa: 'deser' },
  wypiek: { tlo: '#5B2A55', tekst: '#F2C9E0', nazwa: 'wypiek' },
  baza: { tlo: '#2B2F5C', tekst: '#D3D6F5', nazwa: 'baza' }
};
const NIEZNANY = { tlo: '#33253D', tekst: '#E3D3F7', nazwa: '' };
const STATUSY = { 'inspiracja': 'nie robiłam', 'do powtórzenia': 'do powtórzenia', 'do poprawy': 'do poprawy', 'nie robię': 'nie robię' };

// ---------- Pomocnicze ----------
function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
}

let zegarKomunikatu;
function pokazKomunikat(tekst) {
  komunikat.textContent = tekst;
  komunikat.hidden = false;
  clearTimeout(zegarKomunikatu);
  zegarKomunikatu = setTimeout(() => { komunikat.hidden = true; }, 3500);
}

function ustawTytul(t) {
  tytul.textContent = t;
  document.title = t === 'Borahae' ? 'Borahae – książka kucharska' : t + ' · Borahae';
}

function zaznaczZakladke(nazwa) {
  document.querySelectorAll('.dol a').forEach((a) => {
    if (a.dataset.zakladka === nazwa) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function powitanie() {
  const g = new Date().getHours();
  if (g < 5) return 'Dobranoc';
  if (g < 12) return 'Dzień dobry';
  if (g < 18) return 'Miłego popołudnia';
  return 'Dobry wieczór';
}

// Zapamiętana lista przepisów, żeby działała też bez internetu
const KLUCZ_PAMIECI = 'borahae.pamiec.przepisy';
function zapamietajPrzepisy(lista) { localStorage.setItem(KLUCZ_PAMIECI, JSON.stringify(lista)); }
function pamietanePrzepisy() {
  try { return JSON.parse(localStorage.getItem(KLUCZ_PAMIECI)) || []; } catch { return []; }
}

// ---------- Ekrany ----------
function ekranStart() {
  ustawTytul('Borahae');
  zaznaczZakladke('start');
  const ile = pamietanePrzepisy().length;
  widok.innerHTML = `
    <h2>${powitanie()}</h2>
    ${polaczono() ? '' : `
      <div class="info">
        Aplikacja nie jest jeszcze połączona z Twoim arkuszem.
        <div class="rzad" style="margin-top:10px"><a class="przycisk" href="#/ustawienia">Połącz z arkuszem</a></div>
      </div>`}
    ${trybProbny() ? '<div class="info">Tryb próbny: dane zapisują się tylko w tej przeglądarce, nie w arkuszu.</div>' : ''}
    <div class="etykieta-sekcji">Moduły</div>
    <div class="moduly">
      <a class="modul" href="#/przepisy">
        <span class="obraz ramka" style="--k-tlo:#5B2A55;--k-tekst:#F2C9E0">P</span>
        <span><strong>Przepisy</strong><span>${ile ? ile + ' w książce' : 'Twoja książka kucharska'}</span></span>
      </a>
      <div class="modul wkrotce" aria-disabled="true">
        <span class="obraz ramka" style="--k-tlo:#1F4D3F;--k-tekst:#CFE6C9">D</span>
        <span><strong>Dom i nawyki</strong><span>wkrótce</span></span>
      </div>
      <div class="modul wkrotce" aria-disabled="true">
        <span class="obraz ramka" style="--k-tlo:#2B2F5C;--k-tekst:#D3D6F5">F</span>
        <span><strong>Finanse</strong><span>wkrótce</span></span>
      </div>
    </div>`;
}

function kafelPrzepisu(p) {
  const r = RODZAJE[p.rodzaj] || NIEZNANY;
  const status = STATUSY[p.status] || '';
  const opis = [r.nazwa, p.zrodlo].filter(Boolean).join(' · ');
  return `
    <div class="kafel">
      <div class="obraz ramka" style="--k-tlo:${r.tlo};--k-tekst:${r.tekst}">
        ${esc((p.nazwa || '?').charAt(0))}
        ${status ? `<span class="status">${esc(status)}</span>` : ''}
      </div>
      <div class="podpis"><strong>${esc(p.nazwa)}</strong>${opis ? `<span>${esc(opis)}</span>` : ''}</div>
    </div>`;
}

async function ekranPrzepisy() {
  ustawTytul('Moje przepisy');
  zaznaczZakladke('przepisy');
  const pamiec = pamietanePrzepisy();

  const rysuj = (lista, stan) => {
    widok.innerHTML = `
      ${stan ? `<div class="info ${stan.klasa || ''}">${esc(stan.tekst)}</div>` : ''}
      <form id="nowy" class="karta" autocomplete="off">
        <div class="etykieta-sekcji">Próbny przepis</div>
        <p class="opis">Na razie tylko nazwa i rodzaj: sprawdzamy, czy zapis trafia do arkusza. Pełne dodawanie przyjdzie w następnym kawałku.</p>
        <div class="pole">
          <label for="nazwa">Nazwa</label>
          <input id="nazwa" name="nazwa" required maxlength="120" placeholder="np. Chlebek z cukinią">
        </div>
        <div class="pole">
          <label for="rodzaj">Rodzaj</label>
          <select id="rodzaj" name="rodzaj">
            <option value="danie">danie (obiad)</option>
            <option value="przekąska">przekąska</option>
            <option value="sos">sos</option>
            <option value="deser">deser</option>
            <option value="wypiek">wypiek</option>
            <option value="baza">baza</option>
          </select>
        </div>
        <button class="przycisk" type="submit">Zapisz w arkuszu</button>
      </form>
      <div class="etykieta-sekcji">${lista.length} w książce</div>
      ${lista.length ? `<div class="siatka">${lista.slice().reverse().map(kafelPrzepisu).join('')}</div>`
        : '<p class="opis">Jeszcze pusto. Dodaj pierwszy przepis powyżej.</p>'}`;

    widok.querySelector('#nowy').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const przycisk = f.querySelector('button');
      przycisk.disabled = true;
      przycisk.textContent = 'Zapisuję…';
      try {
        await wywolaj('dodajPrzepis', { przepis: { nazwa: f.nazwa.value.trim(), rodzaj: f.rodzaj.value, status: 'inspiracja' } });
        pokazKomunikat(trybProbny() ? 'Zapisano (tryb próbny, tylko w tej przeglądarce).' : 'Zapisano w arkuszu.');
        ekranPrzepisy();
      } catch (err) {
        przycisk.disabled = false;
        przycisk.textContent = 'Zapisz w arkuszu';
        pokazKomunikat(err.message);
      }
    });
  };

  if (!polaczono()) {
    rysuj(pamiec, { tekst: 'Najpierw połącz aplikację z arkuszem w Ustawieniach.' });
    return;
  }
  rysuj(pamiec, pamiec.length ? null : { tekst: 'Wczytuję przepisy…' });
  try {
    const { przepisy } = await wywolaj('listaPrzepisow');
    zapamietajPrzepisy(przepisy);
    if (location.hash.startsWith('#/przepisy')) rysuj(przepisy, null);
  } catch (err) {
    if (location.hash.startsWith('#/przepisy')) rysuj(pamiec, { klasa: 'blad', tekst: 'Nie udało się wczytać z arkusza: ' + err.message + (pamiec.length ? ' Pokazuję ostatnio zapamiętaną listę.' : '') });
  }
}

function ekranMenu() {
  ustawTytul('Menu');
  zaznaczZakladke('menu');
  widok.innerHTML = `
    <h2>Menu na dzień i okazję</h2>
    <p class="opis">Ten ekran pojawi się w jednym z kolejnych kawałków budowy (zobacz „Plan budowy” w notatkach).</p>`;
}

function ekranUstawienia() {
  ustawTytul('Ustawienia');
  zaznaczZakladke('ustawienia');
  const u = ustawienia();
  widok.innerHTML = `
    <h2>Połączenie z arkuszem</h2>
    <p class="opis">Adres i klucz zapisują się tylko na tym urządzeniu. Na telefonie, tablecie i komputerze wpisujesz je po razie.</p>
    <form id="polaczenie" class="karta" autocomplete="off">
      <div class="pole">
        <label for="adres">Adres skryptu Google</label>
        <input id="adres" name="adres" inputmode="url" value="${esc(u.adres)}" placeholder="https://script.google.com/macros/s/…/exec">
        <small>Kopiujesz go po kliknięciu „Wdróż” w skrypcie. Wpisz „demo”, żeby wypróbować aplikację bez arkusza.</small>
      </div>
      <div class="pole">
        <label for="klucz">Tajny klucz</label>
        <input id="klucz" name="klucz" type="password" value="${esc(u.klucz)}" autocomplete="off">
        <small>Ten sam, który wpisałaś w skrypcie w linijce z KLUCZ.</small>
      </div>
      <div class="rzad">
        <button class="przycisk" type="submit">Zapisz i sprawdź</button>
        <button class="przycisk obrys" type="button" id="przygotuj">Przygotuj arkusz</button>
      </div>
      <div id="wynik" aria-live="polite"></div>
    </form>`;

  const f = widok.querySelector('#polaczenie');
  const wynik = widok.querySelector('#wynik');
  const pokaz = (klasa, tekst) => { wynik.innerHTML = `<div class="info ${klasa}">${esc(tekst)}</div>`; };

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    zapiszUstawienia({ adres: f.adres.value, klucz: f.klucz.value });
    pokaz('', 'Sprawdzam połączenie…');
    try {
      const odp = await wywolaj('ping');
      pokaz('ok', `Połączono z arkuszem „${odp.arkusz}”.` + (odp.gotowy ? ' Arkusz jest gotowy.' : ' Kliknij „Przygotuj arkusz”, żeby utworzyć zakładki.'));
    } catch (err) { pokaz('blad', err.message); }
  });

  widok.querySelector('#przygotuj').addEventListener('click', async () => {
    zapiszUstawienia({ adres: f.adres.value, klucz: f.klucz.value });
    pokaz('', 'Tworzę zakładki w arkuszu…');
    try {
      const odp = await wywolaj('przygotuj');
      pokaz('ok', odp.utworzone && odp.utworzone.length
        ? 'Gotowe. Utworzone zakładki: ' + odp.utworzone.join(', ') + '.'
        : 'Arkusz już był gotowy, niczego nie zmieniałam.');
    } catch (err) { pokaz('blad', err.message); }
  });
}

// ---------- Router ----------
const TRASY = { '': ekranStart, przepisy: ekranPrzepisy, menu: ekranMenu, ustawienia: ekranUstawienia };

function pokazEkran() {
  const nazwa = location.hash.replace(/^#\/?/, '').split('/')[0];
  (TRASY[nazwa] || ekranStart)();
  widok.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', pokazEkran);
pokazEkran();

// Tryb offline (service worker)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
