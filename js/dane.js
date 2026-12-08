// Dane aplikacji: wczytane z arkusza i zapamiętane na urządzeniu (działają też offline).
import { wywolaj, trybProbny } from './api.js';

const KLUCZ = 'borahae.pamiec';

// Gdy arkusz nie ma jeszcze słowników, używamy tych.
export const SLOWNIKI_DOMYSLNE = {
  rodzaj: ['danie', 'przekąska', 'sos', 'deser', 'wypiek', 'baza'],
  typ: ['pierogi', 'pieczone mięso', 'sałatki', 'surówki', 'zupy', 'makarony', 'curry'],
  kuchnia: ['polska', 'ogólnozachodnia', 'meksykańska', 'azjatycka'],
  dieta: ['bezmięsne', 'bezglutenowe'],
  status: ['inspiracja', 'do powtórzenia', 'do poprawy', 'nie robię']
};

let stan = wczytaj();

function wczytaj() {
  try {
    const s = JSON.parse(localStorage.getItem(KLUCZ));
    if (s && Array.isArray(s.przepisy)) return s;
  } catch { /* puste */ }
  return { przepisy: [], skladniki: [], kroki: [], slowniki: [], wczytano: null };
}

function zapamietaj() { localStorage.setItem(KLUCZ, JSON.stringify(stan)); }

export function czyWczytano() { return !!stan.wczytano; }
export function przepisy() { return stan.przepisy; }

export function przepis(id) {
  const p = stan.przepisy.find((x) => String(x.id) === String(id));
  if (!p) return null;
  const po = (a, b) => Number(a.kolejnosc) - Number(b.kolejnosc);
  return {
    ...p,
    skladniki: stan.skladniki.filter((s) => String(s.przepis_id) === String(id)).sort(po),
    kroki: stan.kroki.filter((k) => String(k.przepis_id) === String(id)).sort(po)
  };
}

/** Wartości słownika: z arkusza, a jeśli pusto, domyślne. */
export function slownik(etykieta) {
  const z = stan.slowniki.filter((s) => String(s.etykieta).trim() === etykieta).map((s) => String(s.wartosc).trim()).filter(Boolean);
  const baza = z.length && !trybProbny() ? [] : (SLOWNIKI_DOMYSLNE[etykieta] || []);
  return Array.from(new Set([...baza, ...z]));
}

/** Źródła użyte w przepisach (do podpowiedzi). */
export function zrodla() {
  return Array.from(new Set(stan.przepisy.map((p) => String(p.zrodlo || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pl'));
}

export async function odswiez() {
  const d = await wywolaj('wszystko');
  stan = { przepisy: d.przepisy || [], skladniki: d.skladniki || [], kroki: d.kroki || [], slowniki: d.slowniki || [], wczytano: new Date().toISOString() };
  zapamietaj();
  return stan;
}

export async function zapiszPrzepis(p, skladniki, kroki, noweSlowniki = []) {
  for (const s of noweSlowniki) await wywolaj('dodajSlownik', s);
  const { id } = await wywolaj('zapiszPrzepis', { przepis: p, skladniki, kroki });
  await odswiez();
  return id;
}

export async function usunPrzepis(id) {
  await wywolaj('usunPrzepis', { id });
  await odswiez();
}

export function wyczyscPamiec() {
  localStorage.removeItem(KLUCZ);
  stan = wczytaj();
}
