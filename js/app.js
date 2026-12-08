// Borahae: główny plik aplikacji. Prosty router na podstawie adresu (#/przepisy itd.).
import { ustawienia, zapiszUstawienia, polaczono, trybProbny, wywolaj } from './api.js';
import * as dane from './dane.js';
import { esc, widok, ustawTytul, zaznaczZakladke, sprzataj } from './wspolne.js';
import { ekranFormularz } from './przepisy.js';
import { ekranLista, ekranZrodla } from './lista.js';
import { ekranKarta } from './karta.js';
import { ekranGotowanie } from './gotowanie.js';
import * as minutniki from './minutniki.js';

function powitanie() {
  const g = new Date().getHours();
  if (g < 5) return 'Dobranoc';
  if (g < 12) return 'Dzień dobry';
  if (g < 18) return 'Miłego popołudnia';
  return 'Dobry wieczór';
}

// ---------- Ekrany ----------
function ekranStart() {
  ustawTytul('Borahae');
  zaznaczZakladke('start');
  const ile = dane.przepisy().length;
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
  const zmienUstawienia = () => {
    const stare = ustawienia();
    zapiszUstawienia({ adres: f.adres.value, klucz: f.klucz.value });
    // inny arkusz = zapomnij dane zapamiętane z poprzedniego
    if (stare.adres !== ustawienia().adres) dane.wyczyscPamiec();
  };

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    zmienUstawienia();
    pokaz('', 'Sprawdzam połączenie…');
    try {
      const odp = await wywolaj('ping');
      pokaz('ok', `Połączono z arkuszem „${odp.arkusz}”.` + (odp.gotowy ? ' Arkusz jest gotowy.' : ' Kliknij „Przygotuj arkusz”, żeby utworzyć zakładki.'));
    } catch (err) { pokaz('blad', err.message); }
  });

  widok.querySelector('#przygotuj').addEventListener('click', async () => {
    zmienUstawienia();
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
// #/przepisy, #/przepisy/<id>, #/dodaj, #/edytuj/<id>
const TRASY = {
  '': ekranStart,
  przepisy: (id) => (id ? ekranKarta(id) : ekranLista()),
  dodaj: () => ekranFormularz(null),
  edytuj: (id) => ekranFormularz(id),
  gotuj: (id) => ekranGotowanie(id),
  zrodla: ekranZrodla,
  menu: ekranMenu,
  ustawienia: ekranUstawienia
};

function pokazEkran() {
  sprzataj();
  const [nazwa, id] = location.hash.replace(/^#\/?/, '').split('/');
  (TRASY[nazwa] || ekranStart)(id ? decodeURIComponent(id) : '');
  widok.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', pokazEkran);
pokazEkran();
minutniki.start();

// Stare zapamiętane dane z pierwszej wersji nie są już potrzebne
localStorage.removeItem('borahae.pamiec.przepisy');

// Tryb offline (service worker)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
