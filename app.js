import { db, MODO_TESTE, definirUsuario } from './db.js';
import * as u from './util.js';

const { esc, fmtKm, fmtTempo, ritmo, lerNumero, valorParaCampo, lerTempo, tempoParaCampo,
  hojeISO, mesAtual, mesDe, addMeses, addDias, inicioSemana, nomeMes, nomeDia, ddmm } = u;

const CORES = ['#ea580c', '#0f766e', '#7c3aed', '#db2777', '#0369a1', '#b45309', '#15803d', '#be123c', '#4338ca', '#475569'];
const PERIODOS = [['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['geral', 'Geral']];
const PERIODOS_DESAFIO = [['semana', 'Semana'], ['mes', 'Mês'], ['geral', 'Geral']];
const PERIODOS_GERAL = [['ano', 'Ano'], ['geral', 'Geral']];

const st = {
  user: null,
  perfil: null,
  tela: 'desafios',
  periodo: 'mes',
  mes: mesAtual(),
  form: null,
  feVista: false,
  desafioId: null,
  desafio: null,
  rankingGeral: false,
  periodoGeral: 'geral'
};
const app = document.getElementById('app');
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
if (PERIODOS.some(([id]) => id === ls.get('rc_periodo', ''))) st.periodo = ls.get('rc_periodo', 'mes');
if (ls.get('rc_periodo_geral', '') === 'ano') st.periodoGeral = 'ano';
st.desafioId = ls.get('rc_desafio', null);

const IC = {
  desafios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5M16 4v5"/></svg>',
  ranking: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 6h2.2a2.8 2.8 0 0 1 0 5.6H17M7 6H4.8a2.8 2.8 0 0 0 0 5.6H7"/></svg>',
  lista: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.6-3.8 4.4-5.5 8-5.5S18.4 17.2 20 21"/></svg>',
  olho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  olhoFechado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 10.6a3 3 0 0 0 4.2 4.2"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-3.2 4.2M6.1 6.1C3.7 7.8 2 12 2 12a18.8 18.8 0 0 0 6.2 5.8"/></svg>',
  esq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
  dir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>'
};
const TELAS = [
  ['desafios', 'Desafios', IC.desafios],
  ['ranking', 'Ranking', IC.ranking],
  ['minhas', 'Minhas', IC.lista],
  ['lancar', 'Registrar', IC.mais],
  ['perfil', 'Perfil', IC.perfil]
];

let renderSeq = 0;

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2800);
}
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const corSegura = c => CORES.includes(c) ? c : CORES[0];
const inicial = nome => ([...(nome || '?').trim()][0] || '?').toUpperCase();
function fotoSegura(s) {
  return typeof s === 'string' && /^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(s) && s.length <= 200000 ? s : '';
}
function avatar(p, grande = false) {
  const nome = p?.nome || '?';
  const foto = fotoSegura(p?.foto);
  const cls = `avatar${grande ? ' grande' : ''}`;
  if (foto) return `<span class="${cls}"><img src="${foto}" alt=""></span>`;
  return `<span class="${cls}" style="background:${corSegura(p?.cor)}">${esc(inicial(nome))}</span>`;
}
function lerFoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || '')) { reject(new Error('Escolha uma imagem.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const tam = 256;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = tam;
      const lado = Math.min(img.width, img.height);
      canvas.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tam, tam);
      URL.revokeObjectURL(url);
      const data = canvas.toDataURL('image/jpeg', 0.82);
      if (data.length > 200000) reject(new Error('A foto ficou grande demais. Tente outra.'));
      else resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler a foto.')); };
    img.src = url;
  });
}

function msgAmigavel(e) {
  const m = String(e?.message || e || '');
  if (/foto/.test(m) && /schema cache|column/i.test(m))
    return 'Falta a coluna da foto. No SQL Editor da Supabase, rode: alter table perfis add column if not exists foto text;';
  if (/tipo|esporte|km/i.test(m) && /schema cache|column|check constraint|not-null|null value/i.test(m))
    return 'Falta atualizar o banco para vários esportes. No SQL Editor da Supabase, rode o trecho "Vários esportes" no final do schema.sql.';
  if (/schema cache|does not exist|relation|could not find the table/i.test(m))
    return 'O banco ainda não tem as tabelas. No SQL Editor da Supabase, cole o trecho dos desafios e clique em Run.';
  return m || 'Algo deu errado.';
}
function nomeInicial(user) {
  const meta = user?.user_metadata || {};
  const n = String(meta.nome || meta.name || '').trim();
  if (n) return n.slice(0, 40);
  return String(user?.email || 'Corredor').split('@')[0].slice(0, 40) || 'Corredor';
}
function corDe(id) {
  let h = 0;
  for (const c of String(id || '')) h = (h + c.charCodeAt(0)) % CORES.length;
  return CORES[h];
}

function abrirModal(titulo, html, aoMontar) {
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3>${esc(titulo)}</h3>${html}</div>`;
  const fechar = () => fundo.remove();
  fundo.addEventListener('click', e => { if (e.target === fundo) fechar(); });
  document.body.appendChild(fundo);
  aoMontar && aoMontar($('.modal', fundo), fechar);
  return fechar;
}
function confirmar(msg) {
  return new Promise(res => {
    abrirModal(msg, `<div class="acoes"><button type="button" class="botao sec" data-n>Cancelar</button><button type="button" class="botao" style="background:var(--perigo);color:#fff" data-s>Excluir</button></div>`,
      (m, fechar) => {
        $('[data-n]', m).onclick = () => { fechar(); res(false); };
        $('[data-s]', m).onclick = () => { fechar(); res(true); };
      });
  });
}
async function tentar(fn, msgErro = 'Não foi possível salvar') {
  try { return await fn(); }
  catch (e) { console.error(e); toast(`${msgErro}: ${msgAmigavel(e)}`); throw e; }
}
function ligarCor(raiz, obj) {
  $$('[data-cor]', raiz).forEach(b => b.onclick = () => {
    obj.cor = b.dataset.cor;
    $$('[data-cor]', raiz).forEach(x => x.classList.toggle('on', x === b));
  });
}
function seletorCor(atual) {
  return CORES.map(c => `<button type="button" class="chip ${c === atual ? 'on' : ''}" data-cor="${c}" aria-label="Cor" style="padding:7px"><span class="bolinha" style="background:${c};width:18px;height:18px"></span></button>`).join('');
}
function marca(sub) {
  return `<div class="marca"><img class="logo" src="logo.png" alt="Sett Pro Sport"><h1>Sett Pro Sport</h1><p>${sub}</p></div>`;
}

function diaISO(d) { return String(d || '').slice(0, 10); }
function situacaoDesafio(d) {
  const h = hojeISO();
  const ini = diaISO(d.inicio);
  const fim = diaISO(d.fim);
  if (fim < h) return 'encerrado';
  if (ini > h) return 'futuro';
  return 'aberto';
}
const ESPORTES = [
  ['natacao', 'Natação'],
  ['musculacao', 'Musculação'],
  ['caminhada', 'Caminhada'],
  ['corrida', 'Corrida'],
  ['danca', 'Dança'],
  ['outro', 'Outros']
];
function metaKm(d) {
  const n = Number(d?.meta_km);
  return n > 0 ? n : 0;
}
const COR_ESPORTE = {
  natacao: '#0ea5e9', musculacao: '#8b5cf6', caminhada: '#22c55e',
  corrida: '#f97316', danca: '#ec4899', outro: '#eab308'
};
function corEsporte(id) { return COR_ESPORTE[id] || COR_ESPORTE.outro; }
function desafioMovimento(d) { return d?.tipo === 'movimento'; }
function esporteComKm(id) { return id === 'caminhada' || id === 'corrida'; }
function rotuloEsporte(c) {
  if (!c?.esporte) return 'Movimento';
  if (c.esporte === 'outro') return String(c.esporte_nome || 'Outro').trim() || 'Outro';
  return ESPORTES.find(e => e[0] === c.esporte)?.[1] || 'Movimento';
}
function diasEntre(ini, fim) {
  if (!ini || !fim || fim < ini) return 0;
  const a = new Date(`${ini}T12:00:00`);
  const b = new Date(`${fim}T12:00:00`);
  return Math.round((b - a) / 86400000) + 1;
}
function janelaDias(desafio, periodo) {
  let de = diaISO(desafio.inicio);
  let ate = diaISO(desafio.fim);
  const iv = intervaloPeriodo(periodo);
  if (iv) {
    if (iv.de > de) de = iv.de;
    const fimIv = addDias(iv.ate, -1);
    if (fimIv < ate) ate = fimIv;
  }
  return diasEntre(de, ate);
}
function rotuloDesafio(d) {
  const s = situacaoDesafio(d);
  const quando = `${ddmm(diaISO(d.inicio))} a ${ddmm(diaISO(d.fim))}`;
  const nome = s === 'encerrado' ? 'Encerrado' : s === 'futuro' ? 'Ainda não começou' : 'Aberto';
  if (desafioMovimento(d)) return `${quando} · ${nome} · vários esportes`;
  const meta = metaKm(d);
  return `${quando} · ${nome}${meta ? ` · meta ${fmtKm(meta)}` : ''}`;
}
async function garantirDesafio() {
  if (!st.desafioId) { st.desafio = null; return null; }
  const lista = await db.list('desafios');
  st.desafio = lista.find(d => d.id === st.desafioId) || null;
  if (!st.desafio) { st.desafioId = null; ls.set('rc_desafio', null); }
  return st.desafio;
}
function escolherDesafio(d) {
  st.desafioId = d.id;
  st.desafio = d;
  st.rankingGeral = false;
  st.periodo = 'geral';
  ls.set('rc_desafio', d.id);
  ls.set('rc_periodo', 'geral');
  irPara('ranking');
}
function intervaloPeriodo(p) {
  const h = hojeISO();
  if (p === 'semana') {
    const de = inicioSemana(h);
    return { de, ate: addDias(de, 7) };
  }
  if (p === 'mes') {
    const de = mesAtual();
    return { de, ate: addMeses(de, 1) };
  }
  if (p === 'ano') {
    const y = Number(h.slice(0, 4));
    return { de: `${y}-01-01`, ate: `${y + 1}-01-01` };
  }
  return null;
}
function rotuloPeriodo(p) {
  const iv = intervaloPeriodo(p);
  if (!iv) return 'Desde o começo';
  if (p === 'mes') return nomeMes(iv.de);
  if (p === 'ano') return iv.de.slice(0, 4);
  return `${ddmm(iv.de)} a ${ddmm(addDias(iv.ate, -1))}`;
}
function quando(iso) {
  const h = hojeISO();
  if (iso === h) return 'Hoje';
  if (iso === addDias(h, -1)) return 'Ontem';
  return ddmm(iso);
}
function frasePosicao(eu, lista) {
  if (!eu) return '';
  const lideres = lista.filter(p => p.lugar === 1);
  if (eu.km <= 0) return 'registre uma corrida';
  if (eu.lugar === 1 && lideres.length > 1) return 'empatado na liderança';
  if (eu.lugar === 1) return 'você lidera';
  const faltam = Math.round((lideres[0].km - eu.km) * 100) / 100;
  return `faltam ${fmtKm(faltam)} para o 1º`;
}
function fraseDias(eu, lista) {
  if (!eu) return '';
  const lideres = lista.filter(p => p.lugar === 1);
  if (eu.dias <= 0) return 'registre um movimento';
  if (eu.lugar === 1 && lideres.length > 1) return 'empatado na liderança';
  if (eu.lugar === 1) return 'você lidera';
  const faltam = lideres[0].dias - eu.dias;
  return faltam === 1 ? 'falta 1 dia para o 1º' : `faltam ${faltam} dias para o 1º`;
}

async function iniciar() {
  try { st.user = await db.getUser(); } catch { st.user = null; }
  if (!st.user) return MODO_TESTE ? telaEntrada() : telaLogin();
  try {
    await garantirPerfil();
    if (!st.user) return;
    render();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="login">${marca('Não foi possível entrar')}<div class="card"><p class="erro">${esc(msgAmigavel(e))}</p><button class="botao bloco" onclick="location.reload()">Tentar de novo</button></div></div>`;
  }
}

async function garantirPerfil() {
  if (MODO_TESTE) {
    st.perfil = (await db.list('perfis', { eq: { id: st.user.id } }))[0] || null;
    if (!st.perfil) { definirUsuario(null); st.user = null; await telaEntrada(); }
    return;
  }
  let [p] = await db.list('perfis', { eq: { id: st.user.id } });
  if (!p) {
    try {
      p = (await db.insert('perfis', [{ id: st.user.id, nome: nomeInicial(st.user), cor: corDe(st.user.id) }]))[0];
    } catch (e) {
      [p] = await db.list('perfis', { eq: { id: st.user.id } });
      if (!p) throw e;
    }
  }
  st.perfil = p;
}

async function telaEntrada() {
  const pessoas = (await db.list('perfis')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const o = { cor: CORES[pessoas.length % CORES.length] };
  app.innerHTML = `
    <div class="login">
      ${marca(pessoas.length ? 'Quem está usando agora?' : 'Registre os km e veja quem correu mais')}
      ${pessoas.length ? `<div class="card"><h2>Continuar como</h2>
        ${pessoas.map(p => `<button type="button" class="pessoa" data-pessoa="${p.id}">${avatar(p)}<span class="info"><span class="tit">${esc(p.nome)}</span></span></button>`).join('')}
      </div>` : ''}
      <form class="card" id="f-nome">
        <label class="campo"><span>${pessoas.length ? 'Ou entre com outro nome' : 'Seu nome'}</span>
          <input type="text" name="nome" maxlength="40" required autocomplete="name" placeholder="Ex.: Ana"></label>
        <div class="campo" style="margin-bottom:16px"><span class="rotulo">Sua cor</span><div class="chips">${seletorCor(o.cor)}</div></div>
        <button class="botao bloco">Entrar</button>
      </form>
      <p class="dica" style="text-align:center">Neste aparelho dá para simular o grupo. Para cada pessoa ver o mesmo ranking no próprio celular, conecte a Supabase em Perfil.</p>
    </div>`;
  ligarCor(app, o);
  $$('[data-pessoa]').forEach(b => b.onclick = async () => {
    const p = pessoas.find(x => x.id === b.dataset.pessoa);
    await entrarComo(p);
  });
  $('#f-nome').onsubmit = async e => {
    e.preventDefault();
    const nome = new FormData(e.target).get('nome').trim();
    if (!nome || nome.length > 40) return toast('Use um nome de até 40 letras.');
    const btn = $('button.botao', e.target);
    btn.disabled = true;
    try {
      const [p] = await tentar(() => db.insert('perfis', [{ nome, cor: o.cor }]), 'Não foi possível criar');
      await entrarComo(p);
    } catch { btn.disabled = false; }
  };
  const campo = $('input[name=nome]');
  if (campo) campo.focus();
}

function telaLogin(cadastrando = false, aviso = '') {
  app.innerHTML = `
    <div class="login">
      ${marca(cadastrando ? 'Crie seu acesso para entrar no ranking' : 'Entre com seu e-mail e senha')}
      ${aviso ? `<div class="aviso">${esc(aviso)}</div>` : ''}
      <form class="card" id="f-login">
        ${cadastrando ? '<label class="campo"><span>Nome no ranking</span><input type="text" name="nome" maxlength="40" required autocomplete="name" placeholder="Ex.: Ana"></label>' : ''}
        <label class="campo"><span>E-mail</span><input type="email" name="email" autocomplete="username" required></label>
        <label class="campo"><span>Senha</span>
          <div class="senha-box">
            <input type="password" name="senha" autocomplete="${cadastrando ? 'new-password' : 'current-password'}" required minlength="6">
            <button type="button" class="olho" id="b-olho" aria-label="Mostrar senha">${IC.olho}</button>
          </div>
        </label>
        <div class="erro" id="login-erro" hidden></div>
        <button class="botao bloco">${cadastrando ? 'Criar conta' : 'Entrar'}</button>
        ${cadastrando ? '<p class="dica">Se o projeto pedir confirmação, chega um e-mail antes de liberar o acesso.</p>' : ''}
      </form>
      <button type="button" class="botao texto bloco" id="b-modo">${cadastrando ? 'Já tenho conta' : 'Criar conta'}</button>
    </div>`;
  $('#b-modo').onclick = () => telaLogin(!cadastrando);
  $('#b-olho').onclick = () => {
    const inp = $('input[name=senha]');
    const mostrar = inp.type === 'password';
    inp.type = mostrar ? 'text' : 'password';
    $('#b-olho').setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
    $('#b-olho').innerHTML = mostrar ? IC.olhoFechado : IC.olho;
  };
  $('#f-login').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = $('button.botao', e.target);
    btn.disabled = true;
    const email = fd.get('email').trim();
    const senha = fd.get('senha');
    try {
      if (cadastrando) {
        const nome = fd.get('nome').trim();
        if (!nome) return;
        const r = await db.signUp(email, senha, nome);
        if (!r.session) return telaLogin(false, 'Conta criada. Confirme o e-mail e depois entre com a senha.');
        st.user = r.user;
      } else {
        st.user = await db.signIn(email, senha);
      }
      await garantirPerfil();
      render();
    } catch (err) {
      const el = $('#login-erro');
      if (el) { el.hidden = false; el.textContent = err.message; }
      btn.disabled = false;
    }
  };
}

async function entrarComo(p) {
  definirUsuario(p.id);
  st.user = { id: p.id, email: null };
  st.perfil = p;
  st.tela = 'ranking';
  render();
}

function dentroDoDesafio() {
  return !!st.desafio && !st.rankingGeral && situacaoDesafio(st.desafio) === 'aberto'
    && (st.tela === 'ranking' || st.tela === 'minhas' || st.tela === 'lancar');
}
function casca(titulo, corpo, comMes = false) {
  const podeRegistrar = dentroDoDesafio();
  app.innerHTML = `
    <div class="layout">
      <nav class="nav">${TELAS.map(([id, rot, ic]) => `
        <button type="button" data-tela="${id}" class="${id === 'lancar' ? `lancar ${podeRegistrar ? '' : 'off '}` : ''}${st.tela === id ? 'ativo' : ''}">
          ${id === 'lancar' ? `<span class="bolha">${ic}</span>` : ic}<span>${rot}</span></button>`).join('')}
      </nav>
      <header class="topo"><h1>${esc(titulo)}</h1>${comMes ? `
        <div class="mes-sel">
          <button type="button" class="icone-btn" data-mes="-1" aria-label="Mês anterior">${IC.esq}</button>
          <span>${nomeMes(st.mes)}</span>
          <button type="button" class="icone-btn" data-mes="1" aria-label="Próximo mês">${IC.dir}</button>
        </div>` : ''}</header>
      <main class="conteudo">${MODO_TESTE ? '<div class="aviso"><b>Modo teste.</b> Este ranking fica só neste navegador. Em Perfil está o caminho para o grupo inteiro ver os mesmos km.</div>' : ''}${corpo}</main>
    </div>`;
  $$('[data-tela]').forEach(b => b.onclick = () => {
    if (b.dataset.tela === 'lancar') {
      st.form = null;
      if (st.desafio && !st.rankingGeral && (st.tela === 'ranking' || st.tela === 'minhas')) {
        const sit = situacaoDesafio(st.desafio);
        if (sit === 'encerrado') { toast('Este desafio já encerrou.'); return; }
        if (sit === 'futuro') {
          toast(`${st.desafio.nome} começa em ${ddmm(diaISO(st.desafio.inicio))}. Os registros abrem nesse dia.`);
          return;
        }
      }
      if (!dentroDoDesafio()) { toast('Abra um desafio para registrar.'); return; }
    }
    if (b.dataset.tela === 'ranking') st.rankingGeral = true;
    irPara(b.dataset.tela);
  });
  $$('[data-mes]').forEach(b => b.onclick = () => { st.mes = addMeses(st.mes, Number(b.dataset.mes)); render(); });
}
function irPara(tela) { st.tela = tela; window.scrollTo(0, 0); render(); }

async function render() {
  const seq = ++renderSeq;
  try {
    if (st.tela !== 'perfil') await garantirDesafio();
    if (!st.desafio && ((st.tela === 'ranking' && !st.rankingGeral) || st.tela === 'lancar' || st.tela === 'minhas')) st.tela = 'desafios';
    if (st.tela === 'lancar' && st.desafio) {
      const sit = situacaoDesafio(st.desafio);
      const partes = await db.list('participacoes', { eq: { desafio_id: st.desafio.id, usuario_id: st.user.id } });
      if (seq !== renderSeq) return;
      if (!partes.length) {
        toast(`Você ainda não participa de ${st.desafio.nome}. Toque em Participar.`);
        st.tela = sit === 'encerrado' ? 'desafios' : 'ranking';
        st.rankingGeral = false;
      }
      else if (sit !== 'aberto') {
        toast(sit === 'futuro' ? 'Este desafio ainda não começou.' : 'Este desafio já encerrou.');
        st.tela = 'ranking';
      }
    }
    if (st.tela === 'desafios') await telaDesafios(seq);
    else if (st.tela === 'ranking') await telaRanking(seq);
    else if (st.tela === 'minhas') await telaMinhas(seq);
    else if (st.tela === 'lancar') telaLancar();
    else if (st.tela === 'perfil') await telaPerfil(seq);
  } catch (e) {
    if (seq !== renderSeq) return;
    console.error(e);
    casca('Ops', `<div class="card"><p>Não foi possível carregar os dados.</p><p class="erro">${esc(msgAmigavel(e))}</p>
      <button class="botao" onclick="location.reload()">Tentar de novo</button></div>`, false);
  }
}

function somaDosDesafios(corridas) {
  const s = corridas.reduce((n, c) => c.desafio_id ? n + (Number(c.km) || 0) : n, 0);
  return Math.round(s * 100) / 100;
}

async function telaDesafios(seq) {
  const [desafios, admins, partes, corridas] = await Promise.all([
    db.list('desafios'),
    db.list('admins'),
    db.list('participacoes', { eq: { usuario_id: st.user.id } }),
    db.list('corridas')
  ]);
  if (seq !== renderSeq) return;
  const souAdmin = admins.some(a => a.usuario_id === st.user.id);
  const meus = new Set(partes.map(p => p.desafio_id));
  const abertos = desafios.filter(d => situacaoDesafio(d) !== 'encerrado')
    .sort((a, b) => diaISO(a.inicio).localeCompare(diaISO(b.inicio)));
  const fechados = desafios.filter(d => situacaoDesafio(d) === 'encerrado')
    .sort((a, b) => diaISO(b.fim).localeCompare(diaISO(a.fim)));
  const linha = (d, parado) => {
    const dentro = meus.has(d.id);
    return `<div class="desafio ${parado ? 'parado' : ''}">
      <button type="button" class="info" data-abrir="${d.id}">
        <div class="tit">${esc(d.nome)}</div>
        <div class="sub">${esc(rotuloDesafio(d))}${dentro ? ' · Você participa' : ''}</div>
      </button>
      ${souAdmin ? `<div class="acoes"><button type="button" class="botao sec pq" data-editar="${d.id}">Editar</button><button type="button" class="botao perigo pq" data-excluir="${d.id}">Excluir</button></div>` : ''}
    </div>`;
  };
  casca('Desafios', `
    <div class="kpis">
      <div class="kpi posicao"><div class="rot">Geral</div><div class="val">${fmtKm(somaDosDesafios(corridas))}</div><div class="sub">Soma de todos os desafios</div></div>
    </div>
    ${souAdmin ? '<button type="button" class="botao bloco" id="b-novo-desafio" style="margin-bottom:14px">Novo desafio</button>' : ''}
    ${abertos.length ? abertos.map(d => linha(d, false)).join('') : '<div class="card"><div class="vazio">Nenhum desafio aberto.</div></div>'}
    ${fechados.length ? `<h2 style="font-size:.95rem;color:var(--suave);margin:16px 0 8px">Encerrados</h2>${fechados.map(d => linha(d, true)).join('')}` : ''}
  `);
  const novo = $('#b-novo-desafio');
  if (novo) novo.onclick = () => abrirDesafio();
  $$('[data-editar]').forEach(b => b.onclick = () => {
    const d = desafios.find(x => x.id === b.dataset.editar);
    if (d) abrirDesafio(d);
  });
  $$('[data-excluir]').forEach(b => b.onclick = () => {
    const d = desafios.find(x => x.id === b.dataset.excluir);
    if (d) excluirDesafio(d);
  });
  $$('[data-abrir]').forEach(b => b.onclick = () => {
    const d = desafios.find(x => x.id === b.dataset.abrir);
    if (d) escolherDesafio(d);
  });
}

async function participarDoDesafio(d) {
  try { await tentar(() => db.insert('participacoes', [{ desafio_id: d.id, usuario_id: st.user.id }]), 'Não foi possível participar'); }
  catch { return; }
  toast('Você entrou no desafio');
  render();
}

async function sairDoDesafio(d) {
  const ok = await new Promise(res => {
    abrirModal('Sair do desafio?', `<p>Seu nome sai do ranking de ${esc(d.nome)}. Os km ficam guardados. Se participar de novo, eles voltam.</p>
      <div class="acoes"><button type="button" class="botao sec" data-n>Cancelar</button><button type="button" class="botao perigo" data-s>Sair</button></div>`,
      (m, fechar) => {
        $('[data-n]', m).onclick = () => { fechar(); res(false); };
        $('[data-s]', m).onclick = () => { fechar(); res(true); };
      });
  });
  if (!ok) return;
  try { await tentar(() => db.remove('participacoes', { eq: { desafio_id: d.id, usuario_id: st.user.id } }), 'Não foi possível sair'); }
  catch { return; }
  toast('Você saiu do desafio');
  if (st.desafioId === d.id) st.tela = 'desafios';
  render();
}

function abrirDesafio(existente) {
  const hoje = hojeISO();
  const nome = existente?.nome || '';
  const inicio = existente ? diaISO(existente.inicio) : hoje;
  const fim = existente ? diaISO(existente.fim) : hoje;
  const meta = existente ? (metaKm(existente) ? valorParaCampo(metaKm(existente)) : '') : '100,00';
  const tipo = { v: existente?.tipo === 'movimento' ? 'movimento' : 'corrida' };
  abrirModal(existente ? 'Editar desafio' : 'Novo desafio', `
    <form id="mf" autocomplete="off">
      <label class="campo"><span>Nome</span><input name="nome" maxlength="60" required value="${esc(nome)}" placeholder="Ex.: 21 dias em movimento"></label>
      <label class="campo"><span>Começa</span><input name="inicio" type="date" required value="${inicio}"></label>
      <label class="campo"><span>Termina</span><input name="fim" type="date" required value="${fim}"></label>
      <div class="campo"><span class="rotulo">Tipo</span>
        <div class="chips">
          <button type="button" class="chip" data-tipo="corrida">Só corrida</button>
          <button type="button" class="chip" data-tipo="movimento">Vários esportes</button>
        </div>
      </div>
      <p class="dica" id="aviso-movimento" hidden>O ranking ordena por dias. Cada data conta uma vez, em qualquer esporte.</p>
      <div id="extra-corrida">
        <label class="campo"><span>Meta em km</span><input name="meta" inputmode="decimal" value="${esc(meta)}" placeholder="100"></label>
      </div>
      <button class="botao bloco">${existente ? 'Salvar' : 'Lançar desafio'}</button>
    </form>`, (m, fechar) => {
    const pintarTipo = () => {
      $$('[data-tipo]', m).forEach(b => b.classList.toggle('on', b.dataset.tipo === tipo.v));
      const mov = tipo.v === 'movimento';
      $('#extra-corrida', m).hidden = mov;
      $('#aviso-movimento', m).hidden = !mov;
    };
    $$('[data-tipo]', m).forEach(b => b.onclick = () => { tipo.v = b.dataset.tipo; pintarTipo(); });
    pintarTipo();
    $('#mf', m).onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nomeVal = String(fd.get('nome') || '').trim();
      const inicioVal = fd.get('inicio');
      const fimVal = fd.get('fim');
      const mov = tipo.v === 'movimento';
      const metaTxt = mov ? '' : String(fd.get('meta') || '').trim();
      const metaVal = metaTxt ? lerNumero(metaTxt) : null;
      if (!nomeVal || nomeVal.length > 60) return toast('Escreva um nome de até 60 letras.');
      if (!inicioVal || !fimVal || fimVal < inicioVal) return toast('A data final precisa ser igual ou depois do começo.');
      if (metaTxt && !(metaVal > 0)) return toast('A meta precisa ser maior que zero. Ex.: 100.');
      const btn = $('button.botao', e.target);
      btn.disabled = true;
      const dados = { nome: nomeVal, inicio: inicioVal, fim: fimVal, tipo: tipo.v, meta_km: !mov && metaVal > 0 ? metaVal : null };
      let salvo;
      try {
        salvo = existente
          ? await tentar(() => db.update('desafios', existente.id, dados), 'Não foi possível salvar')
          : (await tentar(() => db.insert('desafios', [{ ...dados, criado_por: st.user.id }])))[0];
        if (existente) await soltarForaDoPeriodo(salvo);
        if (st.desafio && st.desafio.id === salvo.id) st.desafio = { ...st.desafio, ...salvo };
      } catch { btn.disabled = false; return; }
      fechar();
      toast(existente ? 'Desafio atualizado' : 'Desafio lançado');
      if (existente) render();
      else escolherDesafio(salvo);
    };
  });
}

async function excluirDesafio(d) {
  const ok = await new Promise(res => {
    abrirModal('Excluir desafio?', `<p>${esc(d.nome)} sai da lista. As corridas ligadas a ele ficam guardadas, sem desafio.</p>
      <div class="acoes"><button type="button" class="botao sec" data-n>Cancelar</button><button type="button" class="botao" style="background:var(--perigo);color:#fff" data-s>Excluir</button></div>`,
      (m, fechar) => {
        $('[data-n]', m).onclick = () => { fechar(); res(false); };
        $('[data-s]', m).onclick = () => { fechar(); res(true); };
      });
  });
  if (!ok) return;
  try {
    await tentar(async () => {
      const corridas = await db.list('corridas', { eq: { desafio_id: d.id } });
      for (const c of corridas) {
        try { await db.update('corridas', c.id, { desafio_id: null }); } catch { /* o banco solta o restante ao excluir */ }
      }
      await db.remove('participacoes', { eq: { desafio_id: d.id } });
      await db.remove('desafios', { eq: { id: d.id } });
    }, 'Não foi possível excluir');
  } catch { return; }
  if (st.desafioId === d.id) {
    st.desafioId = null;
    st.desafio = null;
    ls.set('rc_desafio', null);
    st.tela = 'desafios';
  }
  toast('Desafio excluído');
  render();
}

// Ao mudar as datas de um desafio, registros que ficaram fora do período saem dele.
async function soltarForaDoPeriodo(desafio) {
  const ini = diaISO(desafio.inicio);
  const fimExcl = addDias(diaISO(desafio.fim), 1);
  const ligadas = await db.list('corridas', { eq: { desafio_id: desafio.id } });
  for (const c of ligadas) {
    const data = diaISO(c.data);
    if (data < ini || data >= fimExcl) await db.update('corridas', c.id, { desafio_id: null });
  }
}

function colocarLugar(lista, valor) {
  let lugar = 0, visto = 0, anterior = null;
  for (const p of lista) {
    visto += 1;
    const atual = valor(p);
    if (anterior === null || atual !== anterior) lugar = visto;
    anterior = atual;
    p.lugar = lugar;
  }
  return lista;
}
function montarRanking(perfis, corridas) {
  const mapa = new Map(perfis.map(p => [p.id, { ...p, km: 0, n: 0 }]));
  for (const c of corridas) {
    const p = mapa.get(c.usuario_id);
    if (!p) continue;
    p.km += Number(c.km) || 0;
    p.n += 1;
  }
  const lista = [...mapa.values()];
  for (const p of lista) p.km = Math.round(p.km * 100) / 100;
  lista.sort((a, b) => b.km - a.km || a.nome.localeCompare(b.nome, 'pt-BR'));
  return colocarLugar(lista, p => p.km);
}
function montarRankingDias(perfis, atividades) {
  const mapa = new Map(perfis.map(p => [p.id, { ...p, dias: 0, n: 0, km: 0, esportes: new Map(), datas: new Set() }]));
  for (const c of atividades) {
    const p = mapa.get(c.usuario_id);
    if (!p) continue;
    p.n += 1;
    p.km += Number(c.km) || 0;
    p.datas.add(diaISO(c.data));
    const nome = rotuloEsporte(c);
    p.esportes.set(nome, (p.esportes.get(nome) || 0) + 1);
  }
  const lista = [...mapa.values()];
  for (const p of lista) {
    p.dias = p.datas.size;
    p.km = Math.round(p.km * 100) / 100;
  }
  lista.sort((a, b) => b.dias - a.dias || b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
  return colocarLugar(lista, p => p.dias);
}
function sequenciaAtual(datas, ate) {
  let dia = datas.has(ate) ? ate : addDias(ate, -1);
  let n = 0;
  while (datas.has(dia)) { n += 1; dia = addDias(dia, -1); }
  return n;
}
function fundoQuadrado(esportes) {
  const cores = [...new Set(esportes.map(corEsporte))];
  if (cores.length === 1) return cores[0];
  const passo = 100 / cores.length;
  return `linear-gradient(135deg, ${cores.map((c, i) => `${c} ${i * passo}% ${(i + 1) * passo}%`).join(', ')})`;
}
function montarGrade(desafio, lista, atividades) {
  const ini = diaISO(desafio.inicio);
  const fim = diaISO(desafio.fim);
  const total = diasEntre(ini, fim);
  if (!total) return { html: '', detalhes: new Map() };
  const hoje = hojeISO();
  const ate = hoje < fim ? hoje : fim;
  const dias = [];
  for (let i = 0; i < total; i++) dias.push(addDias(ini, i));
  const porPessoaDia = new Map();
  for (const c of atividades) {
    const k = c.usuario_id + '|' + diaISO(c.data);
    if (!porPessoaDia.has(k)) porPessoaDia.set(k, []);
    porPessoaDia.get(k).push(c);
  }
  const detalhes = new Map();
  const pessoas = lista.map(p => {
    const datas = new Set();
    for (const d of dias) if (porPessoaDia.has(p.id + '|' + d)) datas.add(d);
    return { p, datas, seq: hoje >= ini ? sequenciaAtual(datas, ate) : 0 };
  }).sort((a, b) => b.datas.size - a.datas.size || b.seq - a.seq || a.p.nome.localeCompare(b.p.nome, 'pt-BR'));
  const usados = new Set();
  const linhas = pessoas.map(({ p, datas, seq }) => {
    const quadrados = dias.map((d, i) => {
      const chave = p.id + '|' + d;
      const ativs = porPessoaDia.get(chave) || [];
      if (ativs.length) {
        ativs.forEach(c => usados.add(c.esporte || 'outro'));
        detalhes.set(chave, { nome: p.nome, dia: d, ativs });
        return `<button type="button" class="q feito" data-q="${esc(chave)}" style="background:${fundoQuadrado(ativs.map(c => c.esporte))}" title="${esc(ddmm(d))}" aria-label="Dia ${i + 1}, ${esc(ddmm(d))}: ${esc(ativs.map(rotuloEsporte).join(', '))}"></button>`;
      }
      return `<span class="q${d > hoje ? ' futuro' : ''}${d === hoje ? ' hoje' : ''}" title="${esc(ddmm(d))}"></span>`;
    }).join('');
    return `<div class="grade-pessoa ${p.id === st.perfil.id ? 'eu' : ''}">
      <div class="grade-nome">${avatar(p)}<span class="nome">${esc(p.nome)}</span>
        <span class="grade-num">${datas.size}/${total}${seq > 1 ? ` · 🔥${seq}` : ''}${datas.size === total ? ' · ✅' : ''}</span></div>
      <div class="quadrados" style="--cols:${total <= 31 ? total : Math.ceil(total / Math.ceil(total / 31))}">${quadrados}</div>
    </div>`;
  }).join('');
  const diaN = hoje < ini ? 0 : Math.min(total, diasEntre(ini, hoje));
  const hojeAtivos = hoje >= ini && hoje <= fim ? pessoas.filter(x => x.datas.has(hoje)).length : 0;
  const completos = diaN ? pessoas.filter(x => x.datas.size >= diaN).length : 0;
  let topo;
  if (hoje < ini) topo = `Começa em ${ddmm(ini)} · ${total} dias`;
  else if (hoje > fim) {
    const n = pessoas.filter(x => x.datas.size === total).length;
    topo = `Encerrado · ${n === 1 ? '1 pessoa concluiu' : `${n} pessoas concluíram`} os ${total} dias`;
  } else topo = `Dia ${diaN} de ${total} · ${hojeAtivos === 1 ? '1 pessoa se mexeu hoje' : `${hojeAtivos} pessoas se mexeram hoje`} · ${completos === 1 ? '1 está 100% em dia' : `${completos} estão 100% em dia`}`;
  const legenda = ESPORTES.filter(([id]) => usados.has(id))
    .map(([id, nome]) => `<span class="leg"><i style="background:${corEsporte(id)}"></i>${nome}</span>`).join('');
  const html = `<div class="card grade">
    <h2>Constância</h2>
    <p class="dica" style="margin:0 0 10px">${esc(topo)}</p>
    ${linhas || '<div class="vazio">Nenhuma pessoa no desafio ainda.</div>'}
    ${legenda ? `<div class="legenda">${legenda}</div>` : ''}
    ${usados.size ? '<p class="dica">Toque num quadrado para ver o que a pessoa fez.</p>' : ''}
  </div>`;
  return { html, detalhes };
}
function resumoEsportes(mapa) {
  return [...mapa.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .slice(0, 3)
    .map(([nome, qtd]) => `${nome} ${qtd}`)
    .join(' · ');
}

function soltarConfete() {
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:70';
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const largura = window.innerWidth;
  const altura = window.innerHeight;
  c.width = largura * dpr;
  c.height = altura * dpr;
  ctx.scale(dpr, dpr);
  const cores = ['#0094e8', '#38bdf8', '#7dd3fc', '#f0f9ff', '#facc15', '#16a34a'];
  const pecas = Array.from({ length: 90 }, () => ({
    x: Math.random() * largura,
    y: -20 - Math.random() * altura * 0.45,
    r: 4 + Math.random() * 5,
    v: 2.4 + Math.random() * 3.2,
    a: Math.random() * Math.PI,
    va: (Math.random() - 0.5) * 0.22,
    cor: cores[Math.floor(Math.random() * cores.length)],
    w: 6 + Math.random() * 6
  }));
  const inicio = performance.now();
  const frame = (t) => {
    ctx.clearRect(0, 0, largura, altura);
    for (const p of pecas) {
      p.y += p.v;
      p.x += Math.sin(p.a) * 0.9;
      p.a += p.va;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.fillStyle = p.cor;
      ctx.fillRect(-p.w / 2, -p.r / 2, p.w, p.r);
      ctx.restore();
    }
    if (t - inicio < 2600) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

function celebrarDias(atividades) {
  if (st.rankingGeral || !st.desafio) return;
  const total = diasEntre(diaISO(st.desafio.inicio), diaISO(st.desafio.fim));
  const dias = new Set(atividades.filter(c => c.usuario_id === st.perfil.id).map(c => diaISO(c.data))).size;
  if (!total || dias < total) return;
  const chave = 'rc_meta_' + st.desafio.id;
  if (Number(ls.get(chave, 0)) >= total) return;
  ls.set(chave, total);
  soltarConfete();
}

function celebrarMeta(km) {
  if (st.rankingGeral || !st.desafio) return;
  const meta = metaKm(st.desafio);
  if (!meta || km < meta) return;
  const chave = 'rc_meta_' + st.desafio.id;
  if (Number(ls.get(chave, 0)) >= meta) return;
  ls.set(chave, meta);
  soltarConfete();
}

async function telaRanking(seq) {
  const geral = st.rankingGeral;
  const periodo = geral ? st.periodoGeral : (st.periodo === 'semana' || st.periodo === 'geral' ? st.periodo : 'mes');
  const iv = intervaloPeriodo(periodo);
  const filtro = {};
  if (!geral) filtro.eq = { desafio_id: st.desafio.id };
  if (iv) { filtro.gte = { data: iv.de }; filtro.lt = { data: iv.ate }; }
  const pedidos = [
    db.list('perfis'), db.list('corridas', filtro), db.list('admins'), db.list('mensagens')
  ];
  pedidos.push(geral
    ? db.list('participacoes')
    : db.list('participacoes', { eq: { desafio_id: st.desafio.id } }));
  const [perfis, corridas, admins, mensagens, partes] = await Promise.all(pedidos);
  if (seq !== renderSeq) return;
  const souAdmin = admins.some(a => a.usuario_id === st.user.id);
  const ids = new Set((partes || []).map(p => p.usuario_id));
  const mov = !geral && desafioMovimento(st.desafio);
  const pessoas = perfis.filter(p => ids.has(p.id));
  const lista = mov ? montarRankingDias(pessoas, corridas) : montarRanking(pessoas, corridas);
  const meta = geral || mov ? 0 : metaKm(st.desafio);
  const todas = geral ? corridas : (iv ? await db.list('corridas', { eq: { desafio_id: st.desafio.id } }) : corridas);
  if (seq !== renderSeq) return;
  const totais = new Map();
  for (const c of todas) totais.set(c.usuario_id, (totais.get(c.usuario_id) || 0) + (Number(c.km) || 0));
  const eu = lista.find(p => p.id === st.perfil.id);
  const totalDias = mov ? janelaDias(st.desafio, periodo) : 0;
  const max = lista.reduce((m, p) => Math.max(m, mov ? p.dias : p.km), 0);
  const total = Math.round(lista.reduce((s, p) => s + p.km, 0) * 100) / 100;
  const quemCorreu = lista.filter(p => (mov ? p.dias : p.km) > 0).length;
  const grade = mov ? montarGrade(st.desafio, pessoas, todas) : null;

  const ranks = lista.map(p => {
    const medida = mov ? p.dias : p.km;
    const teto = mov ? Math.max(totalDias, max) : max;
    const largura = medida && teto ? Math.max(4, medida / teto * 100) : 0;
    let sub;
    if (mov) {
      const diasTxt = periodo === 'geral'
        ? `${p.dias} de ${totalDias} ${totalDias === 1 ? 'dia' : 'dias'}`
        : `${p.dias} ${p.dias === 1 ? 'dia' : 'dias'}`;
      const esportes = p.dias ? resumoEsportes(p.esportes) : 'ainda não se mexeu';
      sub = `${diasTxt} · ${esportes}`;
    } else {
      const n = p.n === 0 ? 'ainda não correu' : (p.n === 1 ? '1 corrida' : `${p.n} corridas`);
      const noDesafio = Math.round((totais.get(p.id) || 0) * 100) / 100;
      const falta = meta ? Math.max(0, Math.round((meta - noDesafio) * 100) / 100) : 0;
      const metaTxt = meta ? (falta ? ` · faltam ${fmtKm(falta)} para a meta` : ' · meta batida') : '';
      sub = n + metaTxt;
    }
    const valor = mov ? `${p.dias}<div class="sub">${p.dias === 1 ? 'dia' : 'dias'}</div>` : fmtKm(p.km);
    return `<div class="rank ${p.id === st.perfil.id ? 'eu' : ''}">
      <div class="lugar ${p.lugar <= 3 ? 'm' + p.lugar : ''}">${p.lugar}</div>
      ${avatar(p)}
      <div class="info">
        <div class="tit"><span class="nome">${esc(p.nome)}</span>${p.id === st.perfil.id ? '<span class="etiqueta">você</span>' : ''}</div>
        <div class="sub">${esc(sub)}</div>
        <div class="barra"><div style="width:${largura}%;background:${corSegura(p.cor)}"></div></div>
      </div>
      <div class="km">${valor}</div>
    </div>`;
  }).join('');

  const recentes = [...(geral ? corridas.filter(c => ids.has(c.usuario_id)) : corridas)].sort((a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || '')).slice(0, 12);
  const porId = new Map(perfis.map(p => [p.id, p]));
  const feed = recentes.map(c => {
    const p = porId.get(c.usuario_id);
    const minha = c.usuario_id === st.perfil.id;
    const partes = [quando(c.data)];
    const kmNum = Number(c.km) || 0;
    const movimento = mov || (!kmNum && c.esporte);
    if (movimento) partes.push(rotuloEsporte(c));
    if (c.duracao_min) partes.push(fmtTempo(c.duracao_min));
    if (kmNum && c.duracao_min && !movimento) partes.push(ritmo(c.duracao_min, c.km) + ' /km');
    if (movimento && kmNum) partes.push(fmtKm(c.km));
    if (c.nota) partes.push(c.nota);
    const valor = movimento ? (c.duracao_min ? fmtTempo(c.duracao_min) : (kmNum ? fmtKm(c.km) : rotuloEsporte(c))) : fmtKm(c.km);
    return `<div class="linha ${minha ? 'clicavel' : ''}" ${minha ? `data-id="${c.id}"` : ''}>
      ${avatar(p || { nome: 'Alguém' })}
      <div class="info"><div class="tit">${esc(p?.nome || 'Alguém')}</div><div class="sub">${esc(partes.join(' · '))}</div></div>
      <div class="valor">${esc(valor)}</div></div>`;
  }).join('');

  const participo = !geral && ids.has(st.user.id);
  const aberto = !geral && situacaoDesafio(st.desafio) !== 'encerrado';
  casca(geral ? 'Ranking geral' : st.desafio.nome, `
    ${!geral && souAdmin ? '<button type="button" class="botao sec bloco" id="b-editar-desafio" style="margin-bottom:12px">Editar desafio</button>' : ''}
    ${!geral && !participo && aberto ? '<button type="button" class="botao bloco" id="b-participar" style="margin-bottom:12px">Participar</button>' : ''}
    <div class="filtros">${(geral ? PERIODOS_GERAL : PERIODOS_DESAFIO).map(([id, rot]) => `<button type="button" class="chip ${periodo === id ? 'on' : ''}" data-periodo="${id}">${rot}</button>`).join('')}</div>
    <p class="dica" style="margin:0 0 12px">${geral ? `De todos os desafios. ${esc(rotuloPeriodo(periodo))}.` : `${esc(rotuloDesafio(st.desafio))}. ${esc(periodo === 'geral' ? 'Todo o desafio' : rotuloPeriodo(periodo))}.`}${mov ? ' Vários esportes no mesmo dia contam como um dia.' : ''}</p>
    <div class="kpis">
      <div class="kpi posicao"><div class="rot">Sua posição</div><div class="val">${eu ? eu.lugar + 'º' : '—'}</div><div class="sub">${esc(mov ? fraseDias(eu, lista) : frasePosicao(eu, lista))}</div></div>
      ${mov
        ? `<div class="kpi"><div class="rot">Seus dias</div><div class="val">${eu?.dias || 0}</div><div class="sub">de ${totalDias}</div></div>
           <div class="kpi"><div class="rot">Grupo</div><div class="val">${quemCorreu}</div><div class="sub">${quemCorreu === 1 ? '1 pessoa se mexeu' : 'pessoas se mexeram'}</div></div>`
        : `<div class="kpi"><div class="rot">Seus km</div><div class="val">${fmtKm(eu?.km || 0)}</div></div>
           <div class="kpi"><div class="rot">Grupo</div><div class="val">${fmtKm(total)}</div><div class="sub">${quemCorreu === 1 ? '1 pessoa correu' : quemCorreu + ' pessoas correram'}</div></div>`}
    </div>
    ${grade ? grade.html : ''}
    <div class="card">${mov ? '<h2>Ranking por dias</h2>' : ''}${ranks || '<div class="vazio">Nenhuma pessoa no ranking ainda.</div>'}</div>
    <div class="card">
      <h2>${mov ? 'Últimos movimentos' : 'Últimas corridas'}</h2>
      ${feed || `<div class="vazio">${mov ? 'Nenhum movimento neste período.' : 'Nenhuma corrida neste período.'}</div>${participo ? `<button type="button" class="botao bloco" id="b-registrar">${mov ? 'Registrar movimento' : 'Registrar corrida'}</button>` : ''}`}
    </div>
    ${participo && aberto ? '<button type="button" class="botao perigo bloco" id="b-sair-desafio" style="margin-top:12px">Sair do desafio</button>' : ''}`);

  $$('[data-periodo]').forEach(b => b.onclick = () => {
    if (geral) {
      st.periodoGeral = b.dataset.periodo === 'ano' ? 'ano' : 'geral';
      ls.set('rc_periodo_geral', st.periodoGeral);
    } else {
      st.periodo = b.dataset.periodo === 'semana' || b.dataset.periodo === 'geral' ? b.dataset.periodo : 'mes';
      ls.set('rc_periodo', st.periodo);
    }
    render();
  });
  const reg = $('#b-registrar');
  if (reg) reg.onclick = () => { st.form = null; irPara('lancar'); };
  const editar = $('#b-editar-desafio');
  if (editar) editar.onclick = () => abrirDesafio(st.desafio);
  const participar = $('#b-participar');
  if (participar) participar.onclick = () => participarDoDesafio(st.desafio);
  const sair = $('#b-sair-desafio');
  if (sair) sair.onclick = () => sairDoDesafio(st.desafio);
  $$('[data-id]').forEach(el => el.onclick = () => {
    const c = recentes.find(x => x.id === el.dataset.id);
    if (c) abrirEdicao(c);
  });
  if (grade) $$('[data-q]').forEach(b => b.onclick = () => {
    const d = grade.detalhes.get(b.dataset.q);
    if (!d) return;
    const itens = d.ativs.map(c => {
      const partes = [];
      if (c.duracao_min) partes.push(fmtTempo(c.duracao_min));
      if (Number(c.km) > 0) partes.push(fmtKm(c.km));
      return `<div class="linha"><span class="bolinha" style="background:${corEsporte(c.esporte)}"></span>
        <div class="info"><div class="tit">${esc(rotuloEsporte(c))}</div>${c.nota ? `<div class="sub">${esc(c.nota)}</div>` : ''}</div>
        <div class="valor">${esc(partes.join(' · '))}</div></div>`;
    }).join('');
    abrirModal(`${d.nome} · ${nomeDia(d.dia)}`, `${itens}<button type="button" class="botao sec bloco" data-fechar style="margin-top:14px">Fechar</button>`,
      (m, fechar) => { $('[data-fechar]', m).onclick = fechar; });
  });
  if (!geral && mov) celebrarDias(todas);
  else if (!geral) celebrarMeta(Math.round((totais.get(st.perfil.id) || 0) * 100) / 100);
  mostrarTelaFe(mensagens, souAdmin);
}

function chaveFechada() { return 'rc_fe_' + st.user.id; }
function marcaFe(m) { return m.id + '\n' + m.texto; }

function mostrarTelaFe(mensagens, souAdmin) {
  if (st.feVista) return;
  const deHoje = mensagens.find(m => String(m.data).slice(0, 10) === hojeISO()) || null;
  if (!deHoje || ls.get(chaveFechada(), '') === marcaFe(deHoje)) { st.feVista = true; return; }
  st.feVista = true;
  const fundo = document.createElement('div');
  fundo.className = 'fe-fundo';
  fundo.innerHTML = `
    <div class="fe-tela" role="dialog" aria-modal="true" aria-labelledby="fe-titulo">
      <div class="rotulo" id="fe-titulo">Mensagem do dia</div>
      <p class="fe-texto">${esc(deHoje.texto)}</p>
      <div class="fe-acoes">
        ${souAdmin ? '<button type="button" class="botao sec bloco" id="b-fe">Editar</button>' : ''}
        <button type="button" class="botao bloco" id="b-fechar">Fechar</button>
      </div>
    </div>`;
  const fechar = () => { ls.set(chaveFechada(), marcaFe(deHoje)); fundo.remove(); };
  fundo.addEventListener('click', e => { if (e.target === fundo) fechar(); });
  document.body.appendChild(fundo);
  $('#b-fechar', fundo).onclick = fechar;
  const ed = $('#b-fe', fundo);
  if (ed) ed.onclick = () => { fechar(); abrirMensagem(deHoje); };
}

function abrirMensagem(atual) {
  abrirModal('Mensagem do dia', `
    <form id="mf" autocomplete="off">
      <label class="campo"><span>Texto</span>
        <textarea name="texto" maxlength="800" rows="6" required placeholder="Escreva a mensagem de hoje" autocomplete="off"></textarea></label>
      <button class="botao bloco">Publicar</button>
    </form>`, (m, fechar) => {
    const campo = $('textarea', m);
    campo.value = '';
    $('#mf', m).onsubmit = async e => {
      e.preventDefault();
      const texto = campo.value.trim();
      if (!texto || texto.length > 800) return toast('Escreva uma mensagem de até 800 letras.');
      const admins = await db.list('admins');
      if (!admins.some(a => a.usuario_id === st.user.id)) return toast('Esta conta não publica a mensagem.');
      const btn = $('button', e.target);
      btn.disabled = true;
      try {
        await tentar(async () => {
          const deHoje = atual && String(atual.data).slice(0, 10) === hojeISO() ? atual : null;
          if (deHoje) await db.update('mensagens', deHoje.id, { texto });
          else await db.insert('mensagens', [{ data: hojeISO(), texto, criado_por: st.user.id }]);
        });
      } catch { btn.disabled = false; return; }
      st.feVista = false;
      fechar();
      toast('Mensagem publicada');
      render();
    };
    campo.focus();
  });
}

async function telaMinhas(seq) {
  const mes = st.mes;
  const corridas = await db.list('corridas', {
    eq: { usuario_id: st.perfil.id, desafio_id: st.desafio.id }, gte: { data: mes }, lt: { data: addMeses(mes, 1) }
  });
  if (seq !== renderSeq) return;
  const mov = desafioMovimento(st.desafio);
  corridas.sort((a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || ''));
  const total = Math.round(corridas.reduce((s, c) => s + Number(c.km || 0), 0) * 100) / 100;
  const diasMes = new Set(corridas.map(c => diaISO(c.data))).size;
  let min = 0, kmComTempo = 0;
  for (const c of corridas) if (c.duracao_min) { min += c.duracao_min; kmComTempo += Number(c.km) || 0; }
  const ritmoMed = !mov && min && kmComTempo ? ritmo(min, kmComTempo) : '';

  let html = '', dia = '';
  for (const c of corridas) {
    if (c.data !== dia) { dia = c.data; html += `<div class="dia">${esc(nomeDia(c.data))}</div>`; }
    const partes = [];
    if (mov) {
      if (c.duracao_min) partes.push(fmtTempo(c.duracao_min));
      if (Number(c.km) > 0) partes.push(fmtKm(c.km));
    } else if (c.duracao_min) partes.push(fmtTempo(c.duracao_min), ritmo(c.duracao_min, c.km) + ' /km');
    if (c.nota) partes.push(c.nota);
    const titulo = mov ? rotuloEsporte(c) : fmtKm(c.km);
    html += `<div class="linha clicavel" data-id="${c.id}">
      <div class="info"><div class="tit">${esc(titulo)}</div><div class="sub">${esc(partes.join(' · ') || (mov ? 'Dia em movimento' : 'Sem tempo informado'))}</div></div>
    </div>`;
  }

  casca(mov ? 'Meus movimentos' : 'Minhas corridas', `
    <div class="kpis">
      ${mov
        ? `<div class="kpi posicao"><div class="rot">Dias no mês</div><div class="val">${diasMes}</div></div>
           <div class="kpi"><div class="rot">Movimentos</div><div class="val">${corridas.length}</div></div>
           <div class="kpi"><div class="rot">Tempo</div><div class="val">${min ? fmtTempo(min) : '—'}</div></div>`
        : `<div class="kpi posicao"><div class="rot">No mês</div><div class="val">${fmtKm(total)}</div></div>
           <div class="kpi"><div class="rot">Corridas</div><div class="val">${corridas.length}</div></div>
           <div class="kpi"><div class="rot">Ritmo médio</div><div class="val">${ritmoMed || '—'}</div>${ritmoMed ? '<div class="sub">min/km</div>' : ''}</div>`}
    </div>
    <div class="card">
      ${html || `<div class="vazio">${mov ? 'Nenhum movimento' : 'Nenhuma corrida'} em ${esc(nomeMes(mes))}.</div><button type="button" class="botao bloco" id="b-registrar">${mov ? 'Registrar movimento' : 'Registrar corrida'}</button>`}
    </div>`, true);

  const reg = $('#b-registrar');
  if (reg) reg.onclick = () => { st.form = null; irPara('lancar'); };
  $$('[data-id]').forEach(el => el.onclick = () => abrirEdicao(corridas.find(c => c.id === el.dataset.id)));
}

function abrirEdicao(c) {
  st.form = {
    id: c.id, km: c.km, data: c.data, tempo: tempoParaCampo(c.duracao_min), nota: c.nota || '',
    esporte: c.esporte || '', esporteNome: c.esporte_nome || ''
  };
  irPara('lancar');
}
function textoPreview(km, min) {
  if (!(km > 0) || !(min > 0)) return '';
  const r = ritmo(min, km);
  const seg = (min * 60) / km;
  if (seg < 150) return `Ritmo de ${r} /km. Bem rápido — confere se o tempo está certo.`;
  if (seg > 20 * 60) return `Ritmo de ${r} /km. Bem devagar — confere se o tempo está certo.`;
  return `Ritmo de ${r} /km.`;
}

function telaLancar() {
  const mov = desafioMovimento(st.desafio);
  const ini = diaISO(st.desafio.inicio);
  const fim = diaISO(st.desafio.fim);
  const teto = fim < hojeISO() ? fim : hojeISO();
  if (!st.form) {
    let data = hojeISO();
    if (data < ini) data = ini;
    if (data > teto) data = teto;
    st.form = { id: null, km: null, data, tempo: '', nota: '', esporte: '', esporteNome: '' };
  }
  const f = st.form;
  if (f.esporte == null) f.esporte = '';
  if (f.esporteNome == null) f.esporteNome = '';
  const titulo = mov ? (f.id ? 'Editar movimento' : 'Registrar movimento') : (f.id ? 'Editar corrida' : 'Registrar corrida');
  casca(titulo, `
    <form class="card" id="f-corrida" style="max-width:560px" novalidate>
      ${mov ? `<div class="campo" id="campo-esporte"><span class="rotulo">Esporte</span>
        <div class="chips">${ESPORTES.map(([id, nome]) => `<button type="button" class="chip ${f.esporte === id ? 'on' : ''}" data-esporte="${id}">${nome}</button>`).join('')}</div>
      </div>
      <label class="campo" id="campo-outro" ${f.esporte === 'outro' ? '' : 'hidden'}><span>Qual esporte</span>
        <input type="text" name="esporte_nome" maxlength="40" placeholder="Ex.: yoga" value="${esc(f.esporteNome)}" autocomplete="off"></label>` : ''}
      <label class="campo" id="campo-km" ${mov && !esporteComKm(f.esporte) ? 'hidden' : ''}><span>${mov ? 'Quilômetros (opcional)' : 'Quilômetros'}</span>
        <input type="text" inputmode="decimal" name="km" class="valor-grande" placeholder="0,00" value="${valorParaCampo(f.km)}" autocomplete="off"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label class="campo"><span>Data</span><input type="date" name="data" value="${esc(f.data)}" min="${ini}" max="${teto}" required></label>
        <label class="campo"><span>${mov ? 'Tempo' : 'Tempo (opcional)'}</span><input type="text" name="tempo" inputmode="numeric" placeholder="45 ou 1:05" value="${esc(f.tempo)}" autocomplete="off"></label>
      </div>
      <label class="campo"><span>Nota (opcional)</span><input type="text" name="nota" maxlength="200" placeholder="${mov ? 'Ex.: aula, parque, treino leve' : 'Ex.: parque, treino leve'}" value="${esc(f.nota)}" autocomplete="off"></label>
      <p class="dica" id="preview"></p>
      <div class="erro" id="f-erro" hidden></div>
      <div class="acoes" style="margin-top:16px">
        ${f.id ? '<button type="button" class="botao perigo" id="b-excluir">Excluir</button>' : ''}
        <button class="botao" id="b-salvar">${f.id ? 'Salvar' : 'Adicionar'}</button>
      </div>
      ${f.id ? '<button type="button" class="botao sec bloco" id="b-cancelar" style="margin-top:10px">Cancelar</button>' : ''}
    </form>`, false);

  const form = $('#f-corrida');
  const pintarEsporte = () => {
    if (!mov) return;
    $$('[data-esporte]', form).forEach(b => b.classList.toggle('on', b.dataset.esporte === f.esporte));
    const outro = $('#campo-outro');
    const km = $('#campo-km');
    if (outro) outro.hidden = f.esporte !== 'outro';
    if (km) km.hidden = !esporteComKm(f.esporte);
  };
  $$('[data-esporte]', form).forEach(b => b.onclick = () => { f.esporte = b.dataset.esporte; pintarEsporte(); atualizar(); });
  const atualizar = () => {
    const el = $('#preview');
    if (!el || !form.km || form.km.closest('[hidden]')) { if (el) el.textContent = ''; return; }
    el.textContent = textoPreview(lerNumero(form.km.value), lerTempo(form.tempo.value));
  };
  if (form.km) {
    form.km.oninput = atualizar;
    form.km.onblur = () => { const v = lerNumero(form.km.value); if (!isNaN(v)) form.km.value = valorParaCampo(v); };
  }
  form.tempo.oninput = atualizar;
  atualizar();
  if (!mov && f.km == null) setTimeout(() => form.km.focus(), 50);

  form.onsubmit = async e => {
    e.preventDefault();
    const erro = msg => { const el = $('#f-erro'); el.hidden = false; el.textContent = msg; };
    const tempo = lerTempo(form.tempo.value);
    const data = form.data.value;
    const nota = form.nota.value.trim();
    const nomeEsporte = mov && form.esporte_nome ? form.esporte_nome.value.trim() : '';
    const pedeKm = !mov || esporteComKm(f.esporte);
    const kmTxt = pedeKm && form.km ? form.km.value.trim() : '';
    const km = kmTxt ? Math.round(lerNumero(kmTxt) * 100) / 100 : null;
    if (mov && !ESPORTES.some(([id]) => id === f.esporte)) return erro('Escolha o esporte.');
    if (mov && f.esporte === 'outro' && (!nomeEsporte || nomeEsporte.length > 40)) return erro('Escreva o esporte, com até 40 letras.');
    if (!mov && !(km > 0)) return erro('Informe os quilômetros.');
    if (kmTxt && !(km > 0)) return erro('Os quilômetros precisam ser maiores que zero.');
    if (km > 300) return erro('O máximo por atividade é 300 km.');
    if (!data || data < ini || data > teto) return erro('A data precisa estar dentro do desafio.');
    if (mov && tempo == null) return erro('Informe o tempo. Ex.: 45 ou 1:05.');
    if (tempo != null && (!(tempo >= 1) || tempo > 1440 || Number.isNaN(tempo))) return erro('Tempo inválido. Use 45 ou 1:05, ou deixe em branco.');
    if (nota.length > 200) return erro('A nota pode ter até 200 letras.');
    const dados = { data, km: km > 0 ? km : null, duracao_min: tempo, nota: nota || null };
    if (mov) {
      dados.esporte = f.esporte;
      dados.esporte_nome = f.esporte === 'outro' ? nomeEsporte : null;
      if (!esporteComKm(f.esporte)) dados.km = null;
    }
    const btn = $('#b-salvar');
    btn.disabled = true;
    const editando = f.id;
    try {
      await tentar(async () => {
        if (editando) await db.update('corridas', editando, dados);
        else await db.insert('corridas', [{ ...dados, usuario_id: st.user.id, desafio_id: st.desafio.id }]);
      });
    } catch { btn.disabled = false; return; }
    st.form = null;
    if (editando) {
      st.mes = mesDe(data);
      toast(mov ? 'Movimento atualizado' : 'Corrida atualizada');
      irPara('minhas');
      return;
    }
    st.rankingGeral = false;
    if (st.periodo === 'semana') {
      const iv = intervaloPeriodo('semana');
      if (data < iv.de || data >= iv.ate) {
        st.periodo = 'mes';
        ls.set('rc_periodo', 'mes');
      }
    } else if (st.periodo !== 'mes' && st.periodo !== 'geral') {
      st.periodo = 'mes';
      ls.set('rc_periodo', 'mes');
    }
    toast(mov ? 'Movimento registrado' : 'Corrida registrada');
    irPara('ranking');
  };

  const bx = $('#b-excluir');
  if (bx) bx.onclick = async () => {
    if (!await confirmar(mov ? 'Excluir este movimento?' : 'Excluir esta corrida?')) return;
    await tentar(() => db.remove('corridas', { eq: { id: f.id } }), 'Não foi possível excluir');
    toast(mov ? 'Movimento excluído' : 'Corrida excluída');
    st.form = null;
    irPara('minhas');
  };
  const bc = $('#b-cancelar');
  if (bc) bc.onclick = () => { st.form = null; irPara('minhas'); };
}

async function telaPerfil(seq) {
  const [pessoasTodas, admins] = await Promise.all([
    MODO_TESTE ? db.list('perfis') : Promise.resolve([]),
    db.list('admins')
  ]);
  if (seq !== renderSeq) return;
  const pessoas = pessoasTodas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const eu = st.perfil;
  const o = { cor: corSegura(eu.cor), foto: fotoSegura(eu.foto) };
  const souAdmin = admins.some(a => a.usuario_id === eu.id);

  casca('Perfil', `
    <div class="card">
      <h2>Mensagem do dia</h2>
      ${souAdmin
        ? `<p>Esta conta já é admin. Ela lança desafios e publica a mensagem. Podem ser duas. As outras pessoas só veem a mensagem e fecham.</p>
           <button type="button" class="botao bloco" id="b-publicar">Escrever a mensagem de hoje</button>`
        : admins.length >= 2
          ? '<p>As duas contas admin já estão definidas. As outras pessoas só veem a mensagem e fecham.</p>'
          : `<p>Toque no botão laranja para esta conta virar admin. Aí dá para lançar um desafio e conferir o app. Podem ser duas contas admin.</p>
             <button type="button" class="botao bloco" id="b-admin">Tornar esta conta admin</button>`}
    </div>
    <div class="grade-2">
      <div>
        <form class="card" id="f-perfil">
          <div class="perfil-topo">
            <div id="foto-preview">${avatar({ nome: eu.nome, cor: o.cor, foto: o.foto }, true)}</div>
            <div>
              <div class="tit">${esc(eu.nome)}</div>
              <div class="sub">${MODO_TESTE ? 'Neste aparelho' : esc(st.user.email || '')}</div>
              <div class="foto-acoes">
                <label class="botao pq sec">Adicionar foto<input type="file" id="b-foto" accept="image/*" hidden></label>
                <button type="button" class="botao pq sec" id="b-sem-foto" ${o.foto ? '' : 'hidden'}>Tirar foto</button>
              </div>
            </div>
          </div>
          <label class="campo"><span>Nome no ranking</span><input type="text" name="nome" maxlength="40" required value="${esc(eu.nome)}" autocomplete="name"></label>
          <div class="campo" style="margin-bottom:16px"><span class="rotulo">Sua cor</span><div class="chips">${seletorCor(o.cor)}</div></div>
          <button class="botao bloco">Salvar</button>
        </form>
        <div class="card">
          <h2>Conta</h2>
          <p class="dica" style="margin-top:0">Cada pessoa registra as próprias corridas. O ranking é do grupo, e só quem lançou pode editar ou apagar.</p>
          <button type="button" class="botao sec bloco" id="b-sair" style="margin-top:12px">${MODO_TESTE ? 'Trocar de pessoa' : 'Sair'}</button>
          ${MODO_TESTE ? '<button type="button" class="botao perigo bloco" id="b-limpar" style="margin-top:10px">Apagar dados de teste</button>' : ''}
        </div>
      </div>
      <div>
        ${MODO_TESTE ? `
          <div class="card">
            <div class="sec-tit"><h2>Pessoas neste aparelho</h2><button type="button" class="botao pq sec" id="b-nova">+ Nova</button></div>
            <p class="dica" style="margin-top:0">Toque em alguém para lançar os km dessa pessoa.</p>
            ${pessoas.map(p => `<button type="button" class="pessoa ${p.id === eu.id ? 'eu' : ''}" data-pessoa="${p.id}">
              ${avatar(p)}<span class="info"><span class="tit">${esc(p.nome)}</span></span>
              ${p.id === eu.id ? '<span class="etiqueta">você</span>' : '<span class="sub">entrar</span>'}</button>`).join('')}
          </div>
          <div class="card">
            <h2>Juntar o grupo de verdade</h2>
            <p>Aí o ranking fica igual no celular de cada pessoa.</p>
            <ol class="passos">
              <li>Crie um projeto grátis em supabase.com, separado do Gastos de Casa.</li>
              <li>No SQL Editor, cole o arquivo <b>schema.sql</b> e clique em Run.</li>
              <li>Em Authentication → Users, crie um e-mail e uma senha para cada pessoa. Ou ligue o cadastro por e-mail.</li>
              <li>Copie a Project URL e a chave anon para o arquivo <b>config.js</b>.</li>
            </ol>
          </div>` : `
          <div class="card">
            <h2>Como funciona</h2>
            <p>Cada pessoa entra com o próprio e-mail e soma os quilômetros no mesmo ranking.</p>
            <p class="dica">Dá para ver a semana, o mês, o ano ou tudo desde o começo. Uma corrida só é editada por quem registrou.</p>
          </div>`}
      </div>
    </div>`, false);

  ligarCor(app, o);
  const pintarFoto = () => { $('#foto-preview').innerHTML = avatar({ nome: eu.nome, cor: o.cor, foto: o.foto }, true); };
  $('#b-foto').onchange = async () => {
    const file = $('#b-foto').files[0];
    $('#b-foto').value = '';
    if (!file) return;
    try { o.foto = await lerFoto(file); }
    catch (e) { toast(e.message || 'Não foi possível usar a foto.'); return; }
    $('#b-sem-foto').hidden = false;
    pintarFoto();
  };
  $('#b-sem-foto').onclick = () => { o.foto = ''; $('#b-sem-foto').hidden = true; pintarFoto(); };
  $('#f-perfil').onsubmit = async e => {
    e.preventDefault();
    const nome = new FormData(e.target).get('nome').trim();
    if (!nome || nome.length > 40) return toast('Use um nome de até 40 letras.');
    await tentar(() => db.update('perfis', eu.id, { nome, cor: o.cor, foto: o.foto || null }));
    st.perfil = { ...eu, nome, cor: o.cor, foto: o.foto || null };
    toast('Perfil salvo');
    render();
  };
  $('#b-sair').onclick = async () => {
    await db.signOut();
    st.user = null;
    st.perfil = null;
    st.form = null;
    if (MODO_TESTE) await telaEntrada();
    else telaLogin();
  };
  const limpar = $('#b-limpar');
  if (limpar) limpar.onclick = async () => {
    if (!await confirmar('Apagar nomes e corridas deste aparelho?')) return;
    Object.keys(localStorage).filter(k => k.startsWith('rc_')).forEach(k => localStorage.removeItem(k));
    location.reload();
  };
  const nova = $('#b-nova');
  if (nova) nova.onclick = () => modalNovaPessoa();
  const badmin = $('#b-admin');
  if (badmin) badmin.onclick = async () => {
    const atuais = await db.list('admins');
    if (atuais.some(a => a.usuario_id === st.user.id)) return;
    if (atuais.length >= 2) return toast('Já existem as duas contas.');
    try { await tentar(() => db.insert('admins', [{ usuario_id: st.user.id }]), 'Não foi possível definir'); }
    catch { return; }
    toast('Pronto. Esta conta pode lançar desafios e publicar a mensagem.');
    render();
  };
  const publicar = $('#b-publicar');
  if (publicar) publicar.onclick = async () => {
    const mensagens = await db.list('mensagens');
    abrirMensagem(mensagens.find(m => String(m.data).slice(0, 10) === hojeISO()) || null);
  };
  $$('[data-pessoa]').forEach(b => b.onclick = async () => {
    if (b.dataset.pessoa === eu.id) return;
    const p = pessoas.find(x => x.id === b.dataset.pessoa);
    if (!p) return;
    await entrarComo(p);
    toast(`Você entrou como ${p.nome}`);
  });
}

function modalNovaPessoa() {
  const o = { cor: CORES[0] };
  abrirModal('Nova pessoa', `
    <form id="mf">
      <label class="campo"><span>Nome</span><input type="text" name="nome" maxlength="40" required placeholder="Ex.: Bruno" autocomplete="off"></label>
      <div class="campo"><span class="rotulo">Cor</span><div class="chips">${seletorCor(o.cor)}</div></div>
      <button class="botao bloco" style="margin-top:8px">Entrar como esta pessoa</button>
    </form>`, (m, fechar) => {
    ligarCor(m, o);
    $('#mf', m).onsubmit = async e => {
      e.preventDefault();
      const nome = new FormData(e.target).get('nome').trim();
      if (!nome || nome.length > 40) return toast('Use um nome de até 40 letras.');
      const [p] = await tentar(() => db.insert('perfis', [{ nome, cor: o.cor }]), 'Não foi possível criar');
      fechar();
      await entrarComo(p);
      toast(`Agora você é ${nome}`);
    };
    $('input[name=nome]', m).focus();
  });
}

iniciar();
