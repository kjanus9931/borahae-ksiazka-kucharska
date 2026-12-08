// Lista przepisów z filtrami i „Mam w lodówce…”, oraz ekran Źródła.
import { polaczono, trybProbny } from './api.js';
import * as dane from './dane.js';
import { domena } from './format.js';
import { rdzen } from './przelicz.js';
import { esc, widok, RODZAJE, NIEZNANY, STATUSY, ustawTytul, zaznaczZakladke, wciazNa, obrazPrzepisu } from './wspolne.js';

// Filtry pamiętane, dopóki aplikacja jest otwarta
const filtry = { szukane: '', status: new Set(), rodzaj: new Set(), dieta: new Set(), doUzupelnienia: false, typ: '', kuchnia: '', zrodlo: '', lodowka: [] };

function bezOgonkow(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
}

/** Źródło przepisu: wpisane albo strona z linku. */
export function zrodloPrzepisu(p) { return String(p.zrodlo || '').trim() || domena(p.link); }

function kafel(p) {
  const r = RODZAJE[p.rodzaj] || NIEZNANY;
  const status = STATUSY[p.status] || '';
  const opis = [r.nazwa || p.rodzaj, zrodloPrzepisu(p)].filter(Boolean).join(' · ');
  return `
    <a class="kafel" href="#/przepisy/${encodeURIComponent(p.id)}">
      <div class="obraz ramka" style="--k-tlo:${r.tlo};--k-tekst:${r.tekst}">
        ${obrazPrzepisu(p)}
        ${status ? `<span class="status">${esc(status)}</span>` : ''}
      </div>
      <div class="podpis"><strong>${esc(p.nazwa)}</strong>${opis ? `<span>${esc(opis)}</span>` : ''}</div>
    </a>`;
}

function czyFiltruje() {
  return !!(filtry.szukane.trim() || filtry.status.size || filtry.rodzaj.size || filtry.dieta.size || filtry.doUzupelnienia
    || filtry.typ || filtry.kuchnia || filtry.zrodlo || filtry.lodowka.length);
}

/** Czy przepis ma składnik pasujący do wpisanego słowa („awokado”, „mąka”). */
function maSkladnik(skladniki, szukany) {
  const r = rdzen(szukany);
  if (!r) return true;
  return skladniki.some((s) => (String(s.skladnik).match(/\p{L}+/gu) || []).some((w) => bezOgonkow(w).startsWith(r)));
}

function pasuje(p) {
  const pelny = dane.przepis(p.id);
  if (filtry.status.size && !filtry.status.has(p.status || 'inspiracja')) return false;
  if (filtry.rodzaj.size && !filtry.rodzaj.has(p.rodzaj)) return false;
  if (filtry.dieta.size) {
    const d = String(p.dieta || '').split(',').map((x) => x.trim());
    for (const x of filtry.dieta) if (!d.includes(x)) return false;
  }
  if (filtry.doUzupelnienia && pelny.skladniki.length) return false;
  if (filtry.typ && p.typ !== filtry.typ) return false;
  if (filtry.kuchnia && p.kuchnia !== filtry.kuchnia) return false;
  if (filtry.zrodlo && zrodloPrzepisu(p) !== filtry.zrodlo) return false;
  for (const l of filtry.lodowka) if (!maSkladnik(pelny.skladniki, l)) return false;
  const q = bezOgonkow(filtry.szukane.trim());
  if (q) {
    const skl = pelny.skladniki.map((s) => s.skladnik).join(' ');
    if (!bezOgonkow([p.nazwa, p.opis, p.typ, p.kuchnia, zrodloPrzepisu(p), skl].join(' ')).includes(q)) return false;
  }
  return true;
}

function chip(grupa, wartosc, napis, wlaczony) {
  return `<button type="button" class="chip" data-grupa="${grupa}" data-wartosc="${esc(wartosc)}" aria-pressed="${wlaczony}">${esc(napis)}</button>`;
}

function unikalne(lista) {
  return Array.from(new Set(lista.map((x) => String(x || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pl'));
}

export function ekranLista() {
  ustawTytul('Moje przepisy');
  zaznaczZakladke('przepisy');
  const hash = location.hash;
  widok.innerHTML = `
    <div id="stan"></div>
    <div class="rzad szukaj">
      <input id="szukaj" type="search" placeholder="Szukaj: nazwa albo składnik" value="${esc(filtry.szukane)}" aria-label="Szukaj przepisu">
      <a class="przycisk" href="#/dodaj">+ Dodaj przepis</a>
    </div>
    <div id="filtry"></div>
    <div id="lista"></div>`;
  const stan = widok.querySelector('#stan');
  const miejsceFiltrow = widok.querySelector('#filtry');
  const lista = widok.querySelector('#lista');

  const rysujFiltry = () => {
    const wszystkie = dane.przepisy();
    const rodzaje = unikalne(wszystkie.map((p) => p.rodzaj));
    const diety = unikalne([...dane.slownik('dieta'), ...wszystkie.flatMap((p) => String(p.dieta || '').split(','))]);
    const typy = unikalne(wszystkie.map((p) => p.typ));
    const kuchnie = unikalne(wszystkie.map((p) => p.kuchnia));
    const zrodla = unikalne(wszystkie.map(zrodloPrzepisu));
    const skladniki = unikalne(dane.przepisy().flatMap((p) => dane.przepis(p.id).skladniki.map((s) => String(s.skladnik).toLowerCase()))).slice(0, 400);
    const wiecej = filtry.typ || filtry.kuchnia || filtry.zrodlo;
    const opcje = (lista, wybrana) => '<option value="">wszystkie</option>' + lista.map((x) => `<option${x === wybrana ? ' selected' : ''}>${esc(x)}</option>`).join('');

    miejsceFiltrow.innerHTML = `
      <div class="filtry" role="group" aria-label="Filtry">
        ${chip('status', 'inspiracja', 'Nie robiłam', filtry.status.has('inspiracja'))}
        ${chip('status', 'do powtórzenia', 'Do powtórzenia', filtry.status.has('do powtórzenia'))}
        ${chip('doUzupelnienia', '1', 'Do uzupełnienia', filtry.doUzupelnienia)}
        ${rodzaje.map((r) => chip('rodzaj', r, (RODZAJE[r] && RODZAJE[r].nazwa) || r, filtry.rodzaj.has(r))).join('')}
        ${diety.map((d) => chip('dieta', d, d, filtry.dieta.has(d))).join('')}
      </div>
      <div class="lodowka">
        <form id="lodowka-form" class="lodowka-wiersz" autocomplete="off">
          <input id="lodowka" list="podpowiedzi-skladnikow" placeholder="Mam w lodówce…" aria-label="Mam w lodówce: wpisz składnik">
          <button type="submit" class="przycisk cichy">Dodaj</button>
          <datalist id="podpowiedzi-skladnikow">${skladniki.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
        </form>
        ${filtry.lodowka.length ? `<div class="filtry">${filtry.lodowka.map((l, i) => `<button type="button" class="chip wlaczony-lodowka" data-usun-lodowka="${i}" aria-label="Usuń ${esc(l)}">${esc(l)} ✕</button>`).join('')}</div>` : ''}
      </div>
      <details class="wiecej-filtrow"${wiecej ? ' open' : ''}>
        <summary>Więcej filtrów: typ, kuchnia, źródło</summary>
        <div class="kolumny">
          <div class="pole"><label for="f-typ">Typ</label><select id="f-typ" data-filtr="typ">${opcje(typy, filtry.typ)}</select></div>
          <div class="pole"><label for="f-kuchnia">Kuchnia</label><select id="f-kuchnia" data-filtr="kuchnia">${opcje(kuchnie, filtry.kuchnia)}</select></div>
          <div class="pole"><label for="f-zrodlo">Źródło</label><select id="f-zrodlo" data-filtr="zrodlo">${opcje(zrodla, filtry.zrodlo)}</select></div>
        </div>
        <a href="#/zrodla">Wszystkie źródła z liczbą przepisów →</a>
      </details>`;
  };

  const rysujListe = () => {
    const wszystkie = dane.przepisy().slice().reverse();
    if (!wszystkie.length) {
      lista.innerHTML = dane.czyWczytano() || !polaczono()
        ? '<p class="opis">Jeszcze pusto. Kliknij „+ Dodaj przepis”.</p>' : '';
      return;
    }
    const wynik = wszystkie.filter(pasuje);
    const filtruje = czyFiltruje();
    lista.innerHTML = `
      <div class="etykieta-sekcji">${filtruje ? `${wynik.length} z ${wszystkie.length}` : `${wszystkie.length} w książce`}</div>
      ${filtruje ? '<button type="button" class="link-przycisk" id="wyczysc">Wyczyść filtry</button>' : ''}
      ${wynik.length ? `<div class="siatka">${wynik.map(kafel).join('')}</div>` : '<p class="opis">Nic nie pasuje. Spróbuj zdjąć któryś filtr.</p>'}`;
  };

  const odswiezWszystko = () => { rysujFiltry(); rysujListe(); };

  widok.querySelector('#szukaj').addEventListener('input', (e) => { filtry.szukane = e.target.value; rysujListe(); });

  miejsceFiltrow.addEventListener('click', (e) => {
    const c = e.target.closest('[data-grupa]');
    if (c) {
      const g = c.dataset.grupa, w = c.dataset.wartosc;
      if (g === 'doUzupelnienia') filtry.doUzupelnienia = !filtry.doUzupelnienia;
      else if (filtry[g].has(w)) filtry[g].delete(w); else filtry[g].add(w);
      c.setAttribute('aria-pressed', String(g === 'doUzupelnienia' ? filtry.doUzupelnienia : filtry[g].has(w)));
      rysujListe();
      return;
    }
    const u = e.target.closest('[data-usun-lodowka]');
    if (u) { filtry.lodowka.splice(Number(u.dataset.usunLodowka), 1); odswiezWszystko(); }
  });
  miejsceFiltrow.addEventListener('change', (e) => {
    const s = e.target.closest('[data-filtr]');
    if (s) { filtry[s.dataset.filtr] = s.value; rysujListe(); }
  });
  miejsceFiltrow.addEventListener('submit', (e) => {
    e.preventDefault();
    const pole = miejsceFiltrow.querySelector('#lodowka');
    const w = pole.value.trim().toLowerCase();
    if (w && !filtry.lodowka.includes(w)) filtry.lodowka.push(w);
    odswiezWszystko();
    miejsceFiltrow.querySelector('#lodowka').focus();
  });
  lista.addEventListener('click', (e) => {
    if (!e.target.closest('#wyczysc')) return;
    Object.assign(filtry, { szukane: '', doUzupelnienia: false, typ: '', kuchnia: '', zrodlo: '', lodowka: [] });
    filtry.status.clear(); filtry.rodzaj.clear(); filtry.dieta.clear();
    widok.querySelector('#szukaj').value = '';
    odswiezWszystko();
  });

  odswiezWszystko();

  if (!polaczono()) {
    stan.innerHTML = '<div class="info">Najpierw połącz aplikację z arkuszem w <a href="#/ustawienia">Ustawieniach</a>.</div>';
    return;
  }
  if (!dane.czyWczytano()) stan.innerHTML = '<div class="info">Wczytuję przepisy…</div>';
  dane.odswiez().then(() => {
    if (!wciazNa(hash)) return;
    stan.innerHTML = trybProbny() ? '<div class="info">Tryb próbny: przepisy są tylko w tej przeglądarce.</div>' : '';
    // nie przerywaj pisania w polu „Mam w lodówce…”
    const pole = miejsceFiltrow.querySelector('#lodowka');
    if (document.activeElement !== pole) rysujFiltry();
    rysujListe();
  }).catch((err) => {
    if (!wciazNa(hash)) return;
    stan.innerHTML = `<div class="info blad">Nie udało się wczytać z arkusza: ${esc(err.message)}${dane.przepisy().length ? ' Pokazuję ostatnio zapamiętane.' : ''}</div>`;
  });
}

// ---------- Źródła ----------
export function ekranZrodla() {
  ustawTytul('Źródła');
  zaznaczZakladke('przepisy');
  const liczniki = new Map();
  let bez = 0;
  dane.przepisy().forEach((p) => {
    const z = zrodloPrzepisu(p);
    if (!z) { bez++; return; }
    const w = liczniki.get(z) || { ile: 0, link: '' };
    w.ile++;
    if (!w.link && p.link) w.link = (p.link.match(/^https?:\/\/[^/]+/i) || [''])[0];
    liczniki.set(z, w);
  });
  const lista = Array.from(liczniki.entries()).sort((a, b) => b[1].ile - a[1].ile || a[0].localeCompare(b[0], 'pl'));
  const forma = (n) => (n === 1 ? 'przepis' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'przepisy' : 'przepisów');

  widok.innerHTML = `
    <a class="wstecz" href="#/przepisy">← Wszystkie przepisy</a>
    <h2>Skąd są Twoje przepisy</h2>
    ${lista.length ? `<ul class="zrodla">${lista.map(([z, w]) => `
      <li>
        <button type="button" data-zrodlo="${esc(z)}"><strong>${esc(z)}</strong><span>${w.ile} ${forma(w.ile)}</span></button>
        ${w.link ? `<a href="${esc(w.link)}" target="_blank" rel="noopener" aria-label="Otwórz stronę ${esc(z)}">↗</a>` : ''}
      </li>`).join('')}</ul>` : '<p class="opis">Żaden przepis nie ma jeszcze źródła ani linku.</p>'}
    ${bez ? `<p class="opis">Bez źródła: ${bez} ${forma(bez)}.</p>` : ''}`;

  widok.querySelector('.zrodla')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-zrodlo]');
    if (!b) return;
    filtry.zrodlo = b.dataset.zrodlo;
    location.hash = '#/przepisy';
  });
}
