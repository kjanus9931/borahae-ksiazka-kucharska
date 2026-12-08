// Ekrany przepisów: lista, karta przepisu, formularz dodawania i edycji.
import { polaczono, trybProbny } from './api.js';
import * as dane from './dane.js';
import { parsujCaly, parsujSkladniki, parsujKroki, skladnikiNaTekst, krokiNaTekst } from './parser.js';
import { ilosc, domena } from './format.js';
import { esc, widok, RODZAJE, NIEZNANY, STATUSY, pokazKomunikat, ustawTytul, zaznaczZakladke, wciazNa } from './wspolne.js';

// ---------- Lista ----------
let szukane = '';

function kafel(p) {
  const r = RODZAJE[p.rodzaj] || NIEZNANY;
  const status = STATUSY[p.status] || '';
  const opis = [r.nazwa || p.rodzaj, p.zrodlo].filter(Boolean).join(' · ');
  return `
    <a class="kafel" href="#/przepisy/${encodeURIComponent(p.id)}">
      <div class="obraz ramka" style="--k-tlo:${r.tlo};--k-tekst:${r.tekst}">
        ${esc((p.nazwa || '?').charAt(0))}
        ${status ? `<span class="status">${esc(status)}</span>` : ''}
      </div>
      <div class="podpis"><strong>${esc(p.nazwa)}</strong>${opis ? `<span>${esc(opis)}</span>` : ''}</div>
    </a>`;
}

function bezOgonkow(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
}

export function ekranLista() {
  ustawTytul('Moje przepisy');
  zaznaczZakladke('przepisy');
  const hash = location.hash;
  widok.innerHTML = `
    <div id="stan"></div>
    <div class="rzad szukaj">
      <input id="szukaj" type="search" placeholder="Szukaj: nazwa albo składnik" value="${esc(szukane)}" aria-label="Szukaj przepisu">
      <a class="przycisk" href="#/dodaj">+ Dodaj przepis</a>
    </div>
    <div id="lista"></div>`;
  const stan = widok.querySelector('#stan');
  const lista = widok.querySelector('#lista');

  const rysujListe = () => {
    const wszystkie = dane.przepisy().slice().reverse();
    const q = bezOgonkow(szukane.trim());
    const pasuje = !q ? wszystkie : wszystkie.filter((p) => {
      const skl = dane.przepis(p.id).skladniki.map((s) => s.skladnik).join(' ');
      return bezOgonkow([p.nazwa, p.opis, p.typ, p.kuchnia, p.zrodlo, skl].join(' ')).includes(q);
    });
    if (!wszystkie.length) {
      lista.innerHTML = dane.czyWczytano() || !polaczono()
        ? '<p class="opis">Jeszcze pusto. Kliknij „+ Dodaj przepis”.</p>' : '';
      return;
    }
    lista.innerHTML = `
      <div class="etykieta-sekcji">${q ? `${pasuje.length} z ${wszystkie.length}` : `${wszystkie.length} w książce`}</div>
      ${pasuje.length ? `<div class="siatka">${pasuje.map(kafel).join('')}</div>` : '<p class="opis">Nic nie pasuje.</p>'}`;
  };

  widok.querySelector('#szukaj').addEventListener('input', (e) => { szukane = e.target.value; rysujListe(); });
  rysujListe();

  if (!polaczono()) {
    stan.innerHTML = '<div class="info">Najpierw połącz aplikację z arkuszem w <a href="#/ustawienia">Ustawieniach</a>.</div>';
    return;
  }
  if (!dane.czyWczytano()) stan.innerHTML = '<div class="info">Wczytuję przepisy…</div>';
  dane.odswiez().then(() => {
    if (!wciazNa(hash)) return;
    stan.innerHTML = trybProbny() ? '<div class="info">Tryb próbny: przepisy są tylko w tej przeglądarce.</div>' : '';
    rysujListe();
  }).catch((err) => {
    if (!wciazNa(hash)) return;
    stan.innerHTML = `<div class="info blad">Nie udało się wczytać z arkusza: ${esc(err.message)}${dane.przepisy().length ? ' Pokazuję ostatnio zapamiętane.' : ''}</div>`;
  });
}

// ---------- Karta przepisu ----------
function liniaSkladnika(s) {
  const il = ilosc(s.ilosc, s.jednostka);
  const dodatki = [s.forma, s.dopisek].filter(Boolean).join('; ');
  return `<li><span class="ile">${esc(il)}</span><span>${esc(s.skladnik)}${dodatki ? ` <small>${esc(dodatki)}</small>` : ''}</span></li>`;
}

function listaSkladnikow(skladniki) {
  const grupy = [];
  skladniki.forEach((s) => {
    const g = s.grupa || '';
    if (!grupy.length || grupy[grupy.length - 1].nazwa !== g) grupy.push({ nazwa: g, pozycje: [] });
    grupy[grupy.length - 1].pozycje.push(s);
  });
  return grupy.map((g) => `
    ${g.nazwa ? `<h4 class="grupa">${esc(g.nazwa)}</h4>` : ''}
    <ul class="skladniki">${g.pozycje.map(liniaSkladnika).join('')}</ul>`).join('');
}

export function ekranKarta(id, probowano = false) {
  zaznaczZakladke('przepisy');
  const p = dane.przepis(id);
  if (!p && !probowano && polaczono()) {
    // np. link otwarty na nowym urządzeniu: najpierw wczytaj z arkusza
    const hash = location.hash;
    ustawTytul('Przepis');
    widok.innerHTML = '<div class="info">Wczytuję przepis…</div>';
    dane.odswiez().catch(() => {}).then(() => { if (wciazNa(hash)) ekranKarta(id, true); });
    return;
  }
  if (!p) {
    ustawTytul('Przepis');
    widok.innerHTML = `<div class="info">Nie znalazłam tego przepisu. Może został usunięty.</div>
      <a class="przycisk obrys" href="#/przepisy">Wróć do listy</a>`;
    return;
  }
  ustawTytul('Przepis');
  const r = RODZAJE[p.rodzaj] || NIEZNANY;
  const etykiety = [r.nazwa || p.rodzaj, p.typ, p.kuchnia, ...String(p.dieta || '').split(',').map((x) => x.trim()), STATUSY[p.status] || p.status]
    .filter(Boolean);
  const naIle = [p.porcje ? `${p.porcje} ${p.porcje_czego || 'porcji'}` : '', p.forma].filter(Boolean).join(' · ');
  const zrodlo = p.zrodlo || domena(p.link);

  widok.innerHTML = `
    <a class="wstecz" href="#/przepisy">← Wszystkie przepisy</a>
    <div class="naglowek-przepisu ramka" style="--k-tlo:${r.tlo};--k-tekst:${r.tekst}">${esc((p.nazwa || '?').charAt(0))}</div>
    <h2>${esc(p.nazwa)}</h2>
    ${p.opis ? `<p class="opis">${esc(p.opis)}</p>` : ''}
    ${etykiety.length ? `<div class="etykiety">${etykiety.map((e) => `<span>${esc(e)}</span>`).join('')}</div>` : ''}
    ${naIle ? `<div class="na-ile"><span>Na</span> ${esc(naIle)}</div>` : ''}

    <div class="etykieta-sekcji">Składniki</div>
    ${p.skladniki.length ? listaSkladnikow(p.skladniki) : '<p class="opis">Brak składników.</p>'}

    <div class="etykieta-sekcji">Kroki</div>
    ${p.kroki.length ? `<ol class="kroki">${p.kroki.map((k) => `
      <li>
        ${k.tytul ? `<strong>${esc(k.tytul)}</strong>` : ''}
        <span>${esc(k.tresc)}</span>
        ${Number(k.minutnik_min) ? `<span class="minutnik">⏱ ${esc(k.minutnik_min)} min</span>` : ''}
      </li>`).join('')}</ol>` : '<p class="opis">Brak kroków.</p>'}

    ${p.wskazowki ? `<div class="etykieta-sekcji">Wskazówki</div><div class="karta wskazowki">${esc(p.wskazowki)}</div>` : ''}

    ${zrodlo || p.link ? `<div class="etykieta-sekcji">Źródło</div>
      <p class="opis">${p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(zrodlo || p.link)} ↗</a>` : esc(zrodlo)}</p>` : ''}

    <div class="rzad akcje">
      <a class="przycisk obrys" href="#/edytuj/${encodeURIComponent(p.id)}">Edytuj</a>
      <button class="przycisk cichy" type="button" id="usun">Usuń</button>
    </div>`;

  widok.querySelector('#usun').addEventListener('click', async (e) => {
    if (!confirm(`Usunąć przepis „${p.nazwa}”? Tego nie da się cofnąć.`)) return;
    e.target.disabled = true;
    e.target.textContent = 'Usuwam…';
    try {
      await dane.usunPrzepis(p.id);
      pokazKomunikat('Usunięto przepis.');
      location.hash = '#/przepisy';
    } catch (err) {
      e.target.disabled = false;
      e.target.textContent = 'Usuń';
      pokazKomunikat(err.message);
    }
  });
}

// ---------- Formularz ----------
const NOWA = '__nowa__';

function opcje(etykieta, wybrana, moznaDodac) {
  const wartosci = dane.slownik(etykieta);
  if (wybrana && !wartosci.includes(wybrana)) wartosci.push(wybrana);
  return `<option value="">—</option>`
    + wartosci.map((w) => {
      const napis = etykieta === 'status' && STATUSY[w] ? STATUSY[w] : w;
      return `<option value="${esc(w)}"${w === wybrana ? ' selected' : ''}>${esc(napis)}</option>`;
    }).join('')
    + (moznaDodac ? `<option value="${NOWA}">+ nowa wartość…</option>` : '');
}

function podgladSkladnikow(tekst) {
  const lista = parsujSkladniki(tekst);
  if (!lista.length) return '';
  let grupa = '';
  const wiersze = lista.map((s) => {
    let g = '';
    if ((s.grupa || '') !== grupa) { grupa = s.grupa || ''; if (grupa) g = `<li class="grupa">${esc(grupa)}</li>`; }
    const il = ilosc(s.ilosc, s.jednostka);
    return g + `<li${il ? '' : ' class="bez-ilosci"'}><span class="ile">${esc(il || 'bez ilości')}</span><span>${esc(s.skladnik)}${s.dopisek ? ` <small>${esc(s.dopisek)}</small>` : ''}</span></li>`;
  }).join('');
  return `<div class="podglad"><div class="podglad-tytul">Tak to rozumiem (${lista.length})</div><ul class="skladniki">${wiersze}</ul></div>`;
}

function podgladKrokow(tekst) {
  const lista = parsujKroki(tekst);
  if (!lista.length) return '';
  return `<div class="podglad"><div class="podglad-tytul">Tak to rozumiem (${lista.length} ${lista.length === 1 ? 'krok' : lista.length < 5 ? 'kroki' : 'kroków'})</div>
    <ol class="kroki male">${lista.map((k) => `<li>${k.tytul ? `<strong>${esc(k.tytul)}</strong> ` : ''}${esc(k.tresc.length > 90 ? k.tresc.slice(0, 90) + '…' : k.tresc)}${k.minutnik_min ? ` <span class="minutnik">⏱ ${k.minutnik_min} min</span>` : ''}</li>`).join('')}</ol></div>`;
}

export function ekranFormularz(id) {
  zaznaczZakladke('przepisy');
  const edycja = !!id;
  const p = edycja ? dane.przepis(id) : null;
  if (edycja && !p) { location.hash = '#/przepisy/' + encodeURIComponent(id); return; }
  ustawTytul(edycja ? 'Edycja przepisu' : 'Nowy przepis');
  const v = p || { status: 'inspiracja', porcje_czego: 'porcji' };
  const diety = String(v.dieta || '').split(',').map((x) => x.trim()).filter(Boolean);
  const wszystkieDiety = Array.from(new Set([...dane.slownik('dieta'), ...diety]));

  widok.innerHTML = `
    ${edycja ? `<a class="wstecz" href="#/przepisy/${encodeURIComponent(id)}">← Wróć bez zapisywania</a>` : ''}
    ${!polaczono() ? '<div class="info">Najpierw połącz aplikację z arkuszem w <a href="#/ustawienia">Ustawieniach</a>, inaczej nie da się zapisać.</div>' : ''}
    <details class="karta wklej"${edycja ? '' : ' open'}>
      <summary>Wklej cały przepis</summary>
      <p class="opis">Skopiuj przepis ze strony albo od Claude'a i wklej tutaj. Aplikacja sama rozdzieli nazwę, porcje, składniki i kroki. Potem sprawdź i popraw pola poniżej.</p>
      <div class="pole"><textarea id="calosc" rows="6" aria-label="Cały przepis"></textarea></div>
      <button class="przycisk obrys" type="button" id="rozdziel">Rozdziel na pola</button>
    </details>

    <form id="formularz" class="formularz" autocomplete="off" novalidate>
      <div class="pole">
        <label for="nazwa">Nazwa *</label>
        <input id="nazwa" name="nazwa" required maxlength="150" value="${esc(v.nazwa)}" placeholder="np. Chlebek z cukinią">
      </div>
      <div class="pole">
        <label for="opis">Krótki opis</label>
        <textarea id="opis" name="opis" rows="2" class="niski">${esc(v.opis)}</textarea>
      </div>

      <div class="kolumny">
        <div class="pole"><label for="rodzaj">Rodzaj</label><select id="rodzaj" name="rodzaj">${opcje('rodzaj', v.rodzaj, false)}</select></div>
        <div class="pole"><label for="typ">Typ</label><select id="typ" name="typ" data-slownik="typ">${opcje('typ', v.typ, true)}</select></div>
        <div class="pole"><label for="kuchnia">Kuchnia</label><select id="kuchnia" name="kuchnia" data-slownik="kuchnia">${opcje('kuchnia', v.kuchnia, true)}</select></div>
        <div class="pole"><label for="status">Status</label><select id="status" name="status">${opcje('status', v.status, false).replace('<option value="">—</option>', '')}</select></div>
      </div>

      <fieldset class="pole diety">
        <legend>Dieta</legend>
        <div class="zaznaczenia">
          ${wszystkieDiety.map((d) => `<label><input type="checkbox" name="dieta" value="${esc(d)}"${diety.includes(d) ? ' checked' : ''}> ${esc(d)}</label>`).join('')}
        </div>
      </fieldset>

      <div class="kolumny">
        <div class="pole"><label for="porcje">Na ile</label><input id="porcje" name="porcje" inputmode="decimal" value="${esc(v.porcje)}" placeholder="np. 4"></div>
        <div class="pole"><label for="porcje_czego">czego</label><input id="porcje_czego" name="porcje_czego" value="${esc(v.porcje_czego)}" placeholder="porcji, sztuk…"></div>
        <div class="pole szeroko"><label for="forma">Forma</label><input id="forma" name="forma" value="${esc(v.forma)}" placeholder="np. keksówka 30 cm"></div>
      </div>

      <div class="pole">
        <label for="skladniki">Składniki</label>
        <textarea id="skladniki" name="skladniki" rows="8" placeholder="190 g mąki pszennej&#10;2 jajka&#10;½ łyżeczki soli&#10;&#10;Krem:&#10;200 ml śmietanki">${esc(p ? skladnikiNaTekst(p.skladniki) : '')}</textarea>
        <small>Jedna linia = jeden składnik. Linia zakończona dwukropkiem („Krem:”) zaczyna grupę.</small>
        <div id="podglad-skladnikow"></div>
      </div>

      <div class="pole">
        <label for="kroki">Kroki</label>
        <textarea id="kroki" name="kroki" rows="8" placeholder="1. Rozgrzej piekarnik do 180°C.&#10;2. Piecz (50 min).">${esc(p ? krokiNaTekst(p.kroki) : '')}</textarea>
        <small>Kroki numerowane albo oddzielone pustą linią. Czas w nawiasie, np. „(15 min)”, stanie się minutnikiem.</small>
        <div id="podglad-krokow"></div>
      </div>

      <div class="pole">
        <label for="wskazowki">Wskazówki</label>
        <textarea id="wskazowki" name="wskazowki" rows="3" class="niski">${esc(v.wskazowki)}</textarea>
      </div>

      <div class="kolumny">
        <div class="pole szeroko"><label for="link">Link do przepisu</label><input id="link" name="link" inputmode="url" value="${esc(v.link)}" placeholder="https://…"></div>
        <div class="pole"><label for="zrodlo">Źródło</label><input id="zrodlo" name="zrodlo" list="lista-zrodel" value="${esc(v.zrodlo)}" placeholder="np. kwestiasmaku.com, mama">
          <datalist id="lista-zrodel">${dane.zrodla().map((z) => `<option value="${esc(z)}">`).join('')}</datalist></div>
      </div>

      <div class="zapis">
        <button class="przycisk" type="submit" id="zapisz">${edycja ? 'Zapisz zmiany' : 'Zapisz przepis'}</button>
      </div>
    </form>`;

  const f = widok.querySelector('#formularz');
  const noweSlowniki = [];
  const odswiezPodglady = () => {
    widok.querySelector('#podglad-skladnikow').innerHTML = podgladSkladnikow(f.skladniki.value);
    widok.querySelector('#podglad-krokow').innerHTML = podgladKrokow(f.kroki.value);
  };
  f.skladniki.addEventListener('input', odswiezPodglady);
  f.kroki.addEventListener('input', odswiezPodglady);
  odswiezPodglady();

  // „+ nowa wartość…” w listach typ i kuchnia
  f.querySelectorAll('select[data-slownik]').forEach((sel) => {
    let poprzednia = sel.value;
    sel.addEventListener('change', () => {
      if (sel.value !== NOWA) { poprzednia = sel.value; return; }
      const nowa = (prompt('Nowa wartość (' + sel.dataset.slownik + '):') || '').trim();
      if (!nowa) { sel.value = poprzednia; return; }
      const jest = Array.from(sel.options).find((o) => o.value.toLowerCase() === nowa.toLowerCase());
      if (jest) { sel.value = jest.value; poprzednia = jest.value; return; }
      const o = new Option(nowa, nowa, true, true);
      sel.insertBefore(o, sel.querySelector(`option[value="${NOWA}"]`));
      poprzednia = nowa;
      noweSlowniki.push({ etykieta: sel.dataset.slownik, wartosc: nowa });
    });
  });

  // Źródło podpowiada się z adresu strony
  f.link.addEventListener('change', () => {
    if (!f.zrodlo.value.trim()) f.zrodlo.value = domena(f.link.value.trim());
  });

  // Wklej cały przepis → pola
  widok.querySelector('#rozdziel').addEventListener('click', () => {
    const tekst = widok.querySelector('#calosc').value;
    if (!tekst.trim()) { pokazKomunikat('Najpierw wklej tekst przepisu.'); return; }
    const w = parsujCaly(tekst);
    if (w.nazwa && (!f.nazwa.value.trim() || confirm('Zastąpić wpisaną nazwę?'))) f.nazwa.value = w.nazwa;
    if (w.opis) f.opis.value = w.opis;
    if (w.porcje) { f.porcje.value = w.porcje; f.porcje_czego.value = w.porcje_czego; }
    if (w.skladniki) f.skladniki.value = w.skladniki;
    if (w.kroki) f.kroki.value = w.kroki;
    if (w.wskazowki) f.wskazowki.value = w.wskazowki;
    odswiezPodglady();
    widok.querySelector('details.wklej').open = false;
    pokazKomunikat(w.rozpoznano ? 'Rozdzielone. Sprawdź pola poniżej.' : 'Nie znalazłam nagłówków „Składniki” i „Kroki”. Uzupełnij pola ręcznie.');
    f.nazwa.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nazwa = f.nazwa.value.trim();
    if (!nazwa) { pokazKomunikat('Przepis potrzebuje nazwy.'); f.nazwa.focus(); return; }
    const porcje = f.porcje.value.trim().replace(',', '.');
    const przepis = {
      ...(p ? { id: p.id } : {}),
      nazwa,
      opis: f.opis.value.trim(),
      porcje: porcje && isFinite(Number(porcje)) ? Number(porcje) : porcje,
      porcje_czego: f.porcje_czego.value.trim(),
      forma: f.forma.value.trim(),
      rodzaj: f.rodzaj.value,
      typ: f.typ.value === NOWA ? '' : f.typ.value,
      kuchnia: f.kuchnia.value === NOWA ? '' : f.kuchnia.value,
      dieta: Array.from(f.querySelectorAll('input[name="dieta"]:checked')).map((c) => c.value).join(', '),
      status: f.status.value,
      link: f.link.value.trim(),
      zrodlo: f.zrodlo.value.trim(),
      zdjecie: p ? p.zdjecie || '' : '',
      wskazowki: f.wskazowki.value.trim()
    };
    const skladniki = parsujSkladniki(f.skladniki.value).map((s) => ({ ...s, nr: '', podprzepis_id: '' }));
    const kroki = parsujKroki(f.kroki.value);
    const uzyte = noweSlowniki.filter((s) => przepis[s.etykieta] === s.wartosc);

    const przycisk = widok.querySelector('#zapisz');
    przycisk.disabled = true;
    przycisk.textContent = 'Zapisuję…';
    try {
      const noweId = await dane.zapiszPrzepis(przepis, skladniki, kroki, uzyte);
      pokazKomunikat(trybProbny() ? 'Zapisano (tryb próbny, tylko w tej przeglądarce).' : 'Zapisano w arkuszu.');
      location.hash = '#/przepisy/' + encodeURIComponent(noweId || (p && p.id));
    } catch (err) {
      przycisk.disabled = false;
      przycisk.textContent = edycja ? 'Zapisz zmiany' : 'Zapisz przepis';
      pokazKomunikat(err.message);
    }
  });
}
