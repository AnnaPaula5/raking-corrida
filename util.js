// Datas, quilômetros e ritmo.

export const pad = n => String(n).padStart(2, '0');

export function isoDe(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const hojeISO = () => isoDe(new Date());
export const mesDe = iso => iso.slice(0, 7) + '-01';
export const mesAtual = () => mesDe(hojeISO());

const dt = iso => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
};

export function addMeses(mesISO, n) {
  const [y, m] = mesISO.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
}
export function addDias(iso, n) {
  const d = dt(iso);
  d.setDate(d.getDate() + n);
  return isoDe(d);
}
/** Segunda-feira da semana de `iso`. */
export function inicioSemana(iso) {
  const d = dt(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDe(d);
}

const fmtMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const fmtDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
export const nomeMes = iso => {
  const t = fmtMes.format(dt(iso)).replace(' de ', ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const nomeDia = iso => {
  const t = fmtDia.format(dt(iso));
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const ddmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);

export const fmtKm = v => (Number(v) || 0).toLocaleString('pt-BR', {
  minimumFractionDigits: 0, maximumFractionDigits: 2
}) + ' km';

export function fmtTempo(min) {
  if (min == null || min === '') return '';
  const n = Number(min);
  if (!n) return '';
  const h = Math.floor(n / 60);
  const m = n % 60;
  return h ? `${h}h${pad(m)}` : `${m} min`;
}

/** Ritmo em min/km, no formato m:ss. */
export function ritmo(minutos, km) {
  if (!minutos || !km) return '';
  const seg = Math.round((minutos * 60) / km);
  return `${Math.floor(seg / 60)}:${pad(seg % 60)}`;
}

export function lerNumero(txt) {
  let s = String(txt || '').replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  return Math.round(parseFloat(s) * 100) / 100;
}
export const valorParaCampo = v => (v == null || isNaN(v)) ? '' : Number(v).toFixed(2).replace('.', ',');

/** Aceita "45", "45min", "1:05" e "1h05". Vazio vira null. */
export function lerTempo(txt) {
  const s = String(txt || '').trim().toLowerCase();
  if (!s) return null;
  let m = s.match(/^(\d+)\s*h\s*(\d{1,2})?\s*$/);
  if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
  m = s.match(/^(\d+)\s*:\s*(\d{1,2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = s.match(/^(\d+)\s*min$/);
  if (m) return Number(m[1]);
  m = s.match(/^(\d+)$/);
  if (m) return Number(m[1]);
  return NaN;
}
export function tempoParaCampo(min) {
  if (min == null || min === '') return '';
  const n = Number(min);
  if (!n) return '';
  const h = Math.floor(n / 60);
  return h ? `${h}:${pad(n % 60)}` : String(n);
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
