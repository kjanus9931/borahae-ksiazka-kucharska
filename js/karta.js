// Karta przepisu z przelicznikiem „Na ile?”.
import { polaczono, wywolaj } from './api.js';
import * as dane from './dane.js';
import { domena, liczba, plural, ulamek } from './format.js';
import { iloscPo, trescKroku, parsujForme, powierzchnia, opisMnoznika } from './przelicz.js';
import { esc, widok, RODZAJE, NIEZNANY, STATUSY, pokazKomunikat, ustawTytul, zaznaczZakladke, wciazNa, obrazPrzepisu } from './wspolne.js';

// Przeliczenie pamiętane osobno dla każdego przepisu, dopóki aplikacja jest otwarta
const przeliczenia = {};
export function mnoznik(id) { return (przeliczenia[id] && przeliczenia[id].k) || 1; }

// „porcji” → „4 porcje”; inne słowa zostają, jak je wpisano
// [wzór, [„na 1 …”, „1 …”, „2 …”, „5 …”]]
const ODMIANY_PORCJI = [
  [/^porcj/i, ['porcję', 'porcja', 'porcje', 'porcji']],
  [/^sztuk/i, ['sztukę', 'sztuka', 'sztuki', 'sztuk']],
  [/^os(ó|o)b/i, ['osobę', 'osoba', 'osoby', 'osób']],
  [/^ciast(ek|ka|ko)/i, ['ciastko', 'ciastko', 'ciastka', 'ciastek']],
  [/^kawał/i, ['kawałek', 'kawałek', 'kawałki', 'kawałków']]
];
function slowoPorcji(n, czego, poNa) {
  const c = String(czego || 'porcji').trim();
  const f = ODMIANY_PORCJI.find(([re]) => re.test(c));
  if (!f) return c;
  return plural(n, [poNa ? f[1][0] : f[1][1], f[1][2], f[1][3]]);
}
/** „4 porcje”, „1 porcję”, przy nieokrągłej liczbie „ok. 14 porcji”. */
export function ilePorcji(n, czego) {
  const r = Math.round(n * 100) / 100;
  if (Number.isInteger(r) || r < 2) return ulamek(r) + ' ' + slowoPorcji(r, czego, true);
  const c = Math.round(r);
  return 'ok. ' + c + ' ' + slowoPorcji(c, czego, true);
}

function liniaSkladnika(s, k) {
  const dodatki = [s.forma, s.dopisek].filter(Boolean).join('; ');
  const zmienione = k !== 1 && liczba(s.ilosc) !== null;
  return `<li><span class="ile${zmienione ? ' przeliczone' : ''}">${esc(iloscPo(s, k))}</span><span>${esc(s.skladnik)}${dodatki ? ` <small>${esc(dodatki)}</small>` : ''}</span></li>`;
}

export function listaSkladnikow(skladniki, k = 1) {
  const grupy = [];
  skladniki.forEach((s) => {
    const g = s.grupa || '';
    if (!grupy.length || grupy[grupy.length - 1].nazwa !== g) grupy.push({ nazwa: g, pozycje: [] });
    grupy[grupy.length - 1].pozycje.push(s);
  });
  return grupy.map((g) => `
    ${g.nazwa ? `<h4 class="grupa">${esc(g.nazwa)}</h4>` : ''}
    <ul class="skladniki">${g.pozycje.map((s) => liniaSkladnika(s, k)).join('')}</ul>`).join('');
}

// ---------- Przelicznik ----------
function poleFormy(nazwa, f) {
  f = f || { ksztalt: 'kolo', a: '', b: '' };
  return `
    <div class="forma-wiersz" data-forma="${nazwa}">
      <select aria-label="Kształt formy" data-pole="ksztalt">
        <option value="kolo"${f.ksztalt === 'kolo' ? ' selected' : ''}>okrągła</option>
        <option value="prostokat"${f.ksztalt === 'prostokat' ? ' selected' : ''}>prostokątna</option>
      </select>
      <input data-pole="a" inputmode="decimal" value="${esc(f.a)}" aria-label="${f.ksztalt === 'kolo' ? 'Średnica' : 'Długość'} w cm" placeholder="${f.ksztalt === 'kolo' ? 'średnica' : 'dł.'}">
      <span class="razy"${f.ksztalt === 'kolo' ? ' hidden' : ''}>×</span>
      <input data-pole="b" inputmode="decimal" value="${esc(f.b)}" aria-label="Szerokość w cm" placeholder="szer."${f.ksztalt === 'kolo' ? ' hidden' : ''}>
      <span>cm</span>
    </div>`;
}

function panelPrzelicznika(p, st) {
  const bazowe = liczba(p.porcje);
  if (st.tryb === 'porcje') {
    if (bazowe) {
      const ile = st.porcje ?? bazowe;
      return `
        <div class="licznik">
          <button type="button" class="przycisk cichy" data-zmien="-1" aria-label="Mniej">−</button>
          <input id="ile-porcji" inputmode="decimal" value="${esc(ulamek(ile))}" aria-label="Ile porcji">
          <button type="button" class="przycisk cichy" data-zmien="1" aria-label="Więcej">+</button>
          <span class="czego">${esc(slowoPorcji(ile, p.porcje_czego, false))}</span>
        </div>
        <small class="opis">Przepis jest na ${esc(ilePorcji(bazowe, p.porcje_czego))}.</small>`;
    }
    return `
      <div class="szybkie">${[0.5, 1, 1.5, 2, 3].map((x) => `<button type="button" class="przycisk cichy${st.k === x ? ' wybrane' : ''}" data-mnoznik="${x}">${opisMnoznika(x)}</button>`).join('')}</div>
      <small class="opis">Przepis nie ma wpisanej liczby porcji, więc mnożysz całość. Porcje możesz dopisać w edycji.</small>`;
  }
  if (st.tryb === 'mam') {
    const zIloscia = p.skladniki.map((s, i) => ({ s, i })).filter(({ s }) => liczba(s.ilosc) !== null);
    if (!zIloscia.length) return '<p class="opis">Żaden składnik nie ma ilości, nie ma czego przeliczać.</p>';
    const wyb = st.skladnik ?? zIloscia[0].i;
    const s = p.skladniki[wyb];
    return `
      <div class="pole"><label for="mam-co">Którego składnika masz mniej (albo więcej)?</label>
        <select id="mam-co">${zIloscia.map(({ s: x, i }) => `<option value="${i}"${i === wyb ? ' selected' : ''}>${esc(x.skladnik)} (${esc(iloscPo(x, 1))})</option>`).join('')}</select></div>
      <div class="pole"><label for="mam-ile">Ile masz?</label>
        <div class="mam-wiersz"><input id="mam-ile" inputmode="decimal" value="${esc(st.mam ?? '')}" placeholder="${esc(String(liczba(s.ilosc)).replace('.', ','))}"><span>${esc(s.jednostka || 'szt.')}</span></div></div>`;
  }
  // forma
  const z = st.formaZ || parsujForme(p.forma);
  return `
    <div class="pole"><label>Forma w przepisie${p.forma ? `: <span class="opis">${esc(p.forma)}</span>` : ''}</label>${poleFormy('z', z)}</div>
    <div class="pole"><label>Twoja forma</label>${poleFormy('do', st.formaDo)}</div>
    <small class="opis">Wymiary dna formy w centymetrach. Czas pieczenia może się zmienić: sprawdzaj patyczkiem.</small>`;
}

function czytajForme(wiersz) {
  return {
    ksztalt: wiersz.querySelector('[data-pole="ksztalt"]').value,
    a: wiersz.querySelector('[data-pole="a"]').value.trim(),
    b: wiersz.querySelector('[data-pole="b"]').value.trim()
  };
}

// ---------- Ekran ----------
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
  const st = przeliczenia[p.id] || (przeliczenia[p.id] = { k: 1, tryb: liczba(p.porcje) ? 'porcje' : (p.forma ? 'forma' : 'porcje') });
  const r = RODZAJE[p.rodzaj] || NIEZNANY;
  const etykiety = [r.nazwa || p.rodzaj, p.typ, p.kuchnia, ...String(p.dieta || '').split(',').map((x) => x.trim()), STATUSY[p.status] || p.status]
    .filter(Boolean);
  const zrodlo = p.zrodlo || domena(p.link);
  const maKroki = p.kroki.length > 0;

  widok.innerHTML = `
    <a class="wstecz" href="#/przepisy">← Wszystkie przepisy</a>
    <div class="naglowek-przepisu ramka" style="--k-tlo:${r.tlo};--k-tekst:${r.tekst}">${obrazPrzepisu(p)}</div>
    ${p.link && !p.zdjecie && polaczono() ? '<button type="button" class="link-przycisk" id="zdjecie-z-linku">Pobierz zdjęcie ze strony przepisu</button>' : ''}
    <h2>${esc(p.nazwa)}</h2>
    ${p.opis ? `<p class="opis">${esc(p.opis)}</p>` : ''}
    ${etykiety.length ? `<div class="etykiety">${etykiety.map((e) => `<span>${esc(e)}</span>`).join('')}</div>` : ''}
    <div class="na-ile" id="na-ile"></div>

    ${p.skladniki.length ? `
    <details class="karta przelicznik"${st.k !== 1 ? ' open' : ''}>
      <summary>Przelicz: na ile?</summary>
      <div class="przel-tryby" role="group" aria-label="Sposób przeliczania">
        <button type="button" data-tryb="porcje">Porcje</button>
        <button type="button" data-tryb="mam">Mam mniej</button>
        <button type="button" data-tryb="forma">Forma</button>
      </div>
      <div id="przel-panel"></div>
      <div class="przel-wynik" id="przel-wynik"></div>
    </details>` : ''}

    ${maKroki ? `<a class="przycisk gotuj" href="#/gotuj/${encodeURIComponent(p.id)}">Zacznij gotować</a>` : ''}

    <div class="etykieta-sekcji">Składniki</div>
    <div id="lista-skladnikow"></div>

    <div class="etykieta-sekcji">Kroki</div>
    <div id="lista-krokow"></div>

    ${p.wskazowki ? `<div class="etykieta-sekcji">Wskazówki</div><div class="karta wskazowki">${esc(p.wskazowki)}</div>` : ''}

    ${zrodlo || p.link ? `<div class="etykieta-sekcji">Źródło</div>
      <p class="opis">${p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(zrodlo || p.link)} ↗</a>` : esc(zrodlo)}</p>` : ''}

    <div class="rzad akcje">
      <a class="przycisk obrys" href="#/edytuj/${encodeURIComponent(p.id)}">Edytuj</a>
      <button class="przycisk cichy" type="button" id="usun">Usuń</button>
    </div>`;

  // Ilości zależne od mnożnika
  const rysujIlosci = () => {
    const k = st.k;
    const bazowe = liczba(p.porcje);
    const naIle = [bazowe ? ilePorcji(bazowe * k, p.porcje_czego) : '', k === 1 ? p.forma : ''].filter(Boolean).join(' · ');
    widok.querySelector('#na-ile').innerHTML = naIle ? `<span>Na</span> ${esc(naIle)}` : '';
    widok.querySelector('#na-ile').hidden = !naIle;
    widok.querySelector('#lista-skladnikow').innerHTML = p.skladniki.length ? listaSkladnikow(p.skladniki, k) : '<p class="opis">Brak składników.</p>';
    widok.querySelector('#lista-krokow').innerHTML = maKroki ? `<ol class="kroki">${p.kroki.map((kr) => `
      <li>
        ${kr.tytul ? `<strong>${esc(kr.tytul)}</strong>` : ''}
        <span>${trescKroku(kr.tresc, p.skladniki, k)}</span>
        ${Number(kr.minutnik_min) ? `<span class="minutnik">⏱ ${esc(kr.minutnik_min)} min</span>` : ''}
      </li>`).join('')}</ol>` : '<p class="opis">Brak kroków.</p>';
    const wynik = widok.querySelector('#przel-wynik');
    if (wynik) {
      wynik.innerHTML = k === 1 ? '<span class="opis">Ilości jak w oryginale.</span>'
        : `<span>Ilości ${esc(opisMnoznika(k))}</span><button type="button" class="przycisk cichy" id="oryginal">Wróć do oryginału</button>`;
      const b = wynik.querySelector('#oryginal');
      if (b) b.addEventListener('click', () => {
        Object.assign(st, { k: 1, porcje: undefined, mam: undefined, formaDo: undefined });
        rysujPanel(); rysujIlosci();
      });
    }
  };

  const rysujPanel = () => {
    const panel = widok.querySelector('#przel-panel');
    if (!panel) return;
    widok.querySelectorAll('[data-tryb]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tryb === st.tryb)));
    panel.innerHTML = panelPrzelicznika(p, st);
    const bazowe = liczba(p.porcje);

    // Porcje
    const ile = panel.querySelector('#ile-porcji');
    if (ile) {
      const ustaw = (n) => {
        if (!(n > 0)) return;
        st.porcje = n; st.k = n / bazowe; rysujIlosci();
        panel.querySelector('.czego').textContent = slowoPorcji(n, p.porcje_czego, false);
      };
      ile.addEventListener('input', () => ustaw(liczba(ile.value)));
      panel.querySelectorAll('[data-zmien]').forEach((b) => b.addEventListener('click', () => {
        const krok = bazowe < 2 ? 0.5 : 1;
        const n = Math.max(krok, (st.porcje ?? bazowe) + krok * Number(b.dataset.zmien));
        ile.value = ulamek(n); ustaw(n);
      }));
    }
    panel.querySelectorAll('[data-mnoznik]').forEach((b) => b.addEventListener('click', () => {
      st.k = Number(b.dataset.mnoznik); rysujPanel(); rysujIlosci();
    }));

    // Mam mniej
    const co = panel.querySelector('#mam-co');
    if (co) {
      const mam = panel.querySelector('#mam-ile');
      const licz = () => {
        st.skladnik = Number(co.value);
        const ma = liczba(mam.value);
        st.mam = mam.value;
        const bylo = liczba(p.skladniki[st.skladnik].ilosc);
        st.k = ma > 0 && bylo ? ma / bylo : 1;
        rysujIlosci();
      };
      co.addEventListener('change', () => { st.skladnik = Number(co.value); st.mam = ''; rysujPanel(); st.k = 1; rysujIlosci(); });
      mam.addEventListener('input', licz);
    }

    // Forma
    const wiersze = panel.querySelectorAll('[data-forma]');
    if (wiersze.length) {
      const licz = () => {
        st.formaZ = czytajForme(wiersze[0]);
        st.formaDo = czytajForme(wiersze[1]);
        const pz = powierzchnia(st.formaZ), pd = powierzchnia(st.formaDo);
        st.k = pz && pd ? pd / pz : 1;
        rysujIlosci();
      };
      wiersze.forEach((w) => {
        w.addEventListener('input', licz);
        w.querySelector('[data-pole="ksztalt"]').addEventListener('change', () => {
          const kolo = w.querySelector('[data-pole="ksztalt"]').value === 'kolo';
          w.querySelector('[data-pole="b"]').hidden = kolo;
          w.querySelector('.razy').hidden = kolo;
          w.querySelector('[data-pole="a"]').placeholder = kolo ? 'średnica' : 'dł.';
          licz();
        });
      });
    }
  };

  widok.querySelectorAll('[data-tryb]').forEach((b) => b.addEventListener('click', () => {
    if (st.tryb === b.dataset.tryb) return;
    Object.assign(st, { tryb: b.dataset.tryb, k: 1, porcje: undefined, mam: undefined, formaDo: undefined });
    rysujPanel(); rysujIlosci();
  }));
  rysujPanel();
  rysujIlosci();

  // Starszy przepis z linkiem, ale bez zdjęcia: pobierz je i zapisz
  const zLinku = widok.querySelector('#zdjecie-z-linku');
  if (zLinku) zLinku.addEventListener('click', async () => {
    zLinku.disabled = true;
    zLinku.textContent = 'Pobieram zdjęcie…';
    try {
      const { obraz } = await wywolaj('podgladLinku', { adres: p.link });
      if (!obraz) { zLinku.textContent = 'Ta strona nie udostępnia zdjęcia.'; return; }
      const { skladniki, kroki, dodano, zmieniono, ...pola } = p;
      await dane.zapiszPrzepis({ ...pola, zdjecie: obraz }, skladniki, kroki);
      pokazKomunikat('Zdjęcie zapisane.');
      if (wciazNa('#/przepisy/' + encodeURIComponent(p.id))) ekranKarta(p.id);
    } catch (err) {
      zLinku.disabled = false;
      zLinku.textContent = 'Pobierz zdjęcie ze strony przepisu';
      pokazKomunikat('Nie udało się: ' + err.message);
    }
  });

  widok.querySelector('#usun').addEventListener('click', async (e) => {
    if (!confirm(`Usunąć przepis „${p.nazwa}”? Tego nie da się cofnąć.`)) return;
    e.target.disabled = true;
    e.target.textContent = 'Usuwam…';
    try {
      await dane.usunPrzepis(p.id);
      delete przeliczenia[p.id];
      pokazKomunikat('Usunięto przepis.');
      location.hash = '#/przepisy';
    } catch (err) {
      e.target.disabled = false;
      e.target.textContent = 'Usuń';
      pokazKomunikat(err.message);
    }
  });
}
