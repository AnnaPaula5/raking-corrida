// Camada de dados: Supabase (online) ou localStorage (modo teste).

const cfg = window.APP_CONFIG || {};
const SUPABASE_URL = (cfg.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (cfg.SUPABASE_ANON_KEY || '').trim();
export const MODO_TESTE = !(SUPABASE_URL && SUPABASE_ANON_KEY);

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

function aplicaFiltros(rows, f = {}) {
  let out = rows;
  for (const [k, v] of Object.entries(f.eq || {})) out = out.filter(r => r[k] === v);
  for (const [k, v] of Object.entries(f.gte || {})) out = out.filter(r => r[k] != null && r[k] >= v);
  for (const [k, v] of Object.entries(f.lt || {})) out = out.filter(r => r[k] != null && r[k] < v);
  return out;
}

export function definirUsuario(id) {
  if (!MODO_TESTE) return;
  if (id) localStorage.setItem('rc_eu', id);
  else localStorage.removeItem('rc_eu');
}

function criaLocal() {
  const chave = t => 'rc_' + t;
  const ler = t => { try { return JSON.parse(localStorage.getItem(chave(t)) || '[]'); } catch { return []; } };
  const gravar = (t, rows) => localStorage.setItem(chave(t), JSON.stringify(rows));

  return {
    async getUser() {
      const id = localStorage.getItem('rc_eu');
      if (!id) return null;
      const p = ler('perfis').find(r => r.id === id);
      if (!p) { localStorage.removeItem('rc_eu'); return null; }
      return { id: p.id, email: null };
    },
    async signOut() { localStorage.removeItem('rc_eu'); },
    async list(t, f) { return aplicaFiltros(ler(t), f).map(r => ({ ...r })); },
    async insert(t, rows) {
      const arr = Array.isArray(rows) ? rows : [rows];
      const novos = arr.map(r => ({ id: uuid(), criado_em: new Date().toISOString(), ...r }));
      gravar(t, ler(t).concat(novos));
      return novos;
    },
    async update(t, id, patch) {
      const rows = ler(t).map(r => r.id === id ? { ...r, ...patch } : r);
      gravar(t, rows);
      return rows.find(r => r.id === id);
    },
    async remove(t, f) {
      const alvo = new Set(aplicaFiltros(ler(t), f).map(r => r.id));
      gravar(t, ler(t).filter(r => !alvo.has(r.id)));
    }
  };
}

function erroAuth(error) {
  const m = error.message || '';
  if (m === 'Invalid login credentials') return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(m)) return 'Confirme o e-mail antes de entrar.';
  if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem conta. Entre com a senha.';
  if (/password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/signups not allowed|signup is disabled/i.test(m)) return 'Novas contas estão desligadas. Peça para quem administra criar seu acesso.';
  if (/invalid email|unable to validate email/i.test(m)) return 'E-mail inválido.';
  return m;
}

function criaSupabase() {
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const filtra = (q, f = {}) => {
    for (const [k, v] of Object.entries(f.eq || {})) q = q.eq(k, v);
    for (const [k, v] of Object.entries(f.gte || {})) q = q.gte(k, v);
    for (const [k, v] of Object.entries(f.lt || {})) q = q.lt(k, v);
    return q;
  };
  const numeros = rows => (rows || []).map(r => {
    const o = { ...r };
    for (const k of ['km', 'duracao_min', 'meta_km']) if (o[k] != null) o[k] = Number(o[k]);
    return o;
  });

  return {
    async getUser() {
      const { data } = await sb.auth.getSession();
      return data.session ? data.session.user : null;
    },
    async signIn(email, senha) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) throw new Error(erroAuth(error));
      return data.user;
    },
    async signUp(email, senha, nome) {
      const { data, error } = await sb.auth.signUp({
        email, password: senha, options: { data: { nome } }
      });
      if (error) throw new Error(erroAuth(error));
      return { user: data.user, session: data.session };
    },
    async signOut() { await sb.auth.signOut(); },
    async list(t, f) {
      const rows = [];
      for (let de = 0; ; de += 1000) {
        const lote = ok(await filtra(sb.from(t).select('*'), f).range(de, de + 999));
        rows.push(...lote);
        if (lote.length < 1000) break;
      }
      return numeros(rows);
    },
    async insert(t, rows) { return numeros(ok(await sb.from(t).insert(rows).select())); },
    async update(t, id, patch) { return numeros(ok(await sb.from(t).update(patch).eq('id', id).select()))[0]; },
    async remove(t, f) { ok(await filtra(sb.from(t).delete(), f)); }
  };
}

export const db = MODO_TESTE ? criaLocal() : criaSupabase();
