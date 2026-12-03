import { db, MODO_TESTE, definirUsuario } from './db.js';
import * as u from './util.js';

const { esc, fmtKm, fmtTempo, ritmo, lerNumero, valorParaCampo, lerTempo, tempoParaCampo,
  hojeISO, mesAtual, mesDe, addMeses, addDias, inicioSemana, nomeMes, nomeDia, ddmm } = u;

const CORES = ['#ea580c', '#0f766e', '#7c3aed', '#db2777', '#0369a1', '#b45309', '#15803d', '#be123c', '#4338ca', '#475569'];
const PERIODOS = [['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['geral', 'Geral']];

const st = {
  user: null,
  perfil: null,
  tela: 'ranking',
  periodo: 'mes',
  mes: mesAtual(),
  form: null,
  feVista: false
};
const app = document.getElementById('app');
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
if (PERIODOS.some(([id]) => id === ls.get('rc_periodo', ''))) st.periodo = ls.get('rc_periodo', 'mes');

const IC = {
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
  if (/schema cache|does not exist|relation|could not find the table/i.test(m))
    return 'O banco ainda não tem as tabelas. No SQL Editor da Supabase, cole o arquivo schema.sql e clique em Run.';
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
  return `<div class="marca"><div class="logo">km</div><h1>Ranking de Corrida</h1><p>${sub}</p></div>`;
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

function casca(titulo, corpo, comMes = false) {
  app.innerHTML = `
    <div class="layout">
      <nav class="nav">${TELAS.map(([id, rot, ic]) => `
        <button type="button" data-tela="${id}" class="${id === 'lancar' ? 'lancar ' : ''}${st.tela === id ? 'ativo' : ''}">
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
    if (b.dataset.tela === 'lancar') st.form = null;
    irPara(b.dataset.tela);
  });
  $$('[data-mes]').forEach(b => b.onclick = () => { st.mes = addMeses(st.mes, Number(b.dataset.mes)); render(); });
}
function irPara(tela) { st.tela = tela; window.scrollTo(0, 0); render(); }

async function render() {
  const seq = ++renderSeq;
  try {
    if (st.tela === 'ranking') await telaRanking(seq);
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
  let lugar = 0, visto = 0, anterior = null;
  for (const p of lista) {
    visto += 1;
    if (anterior === null || p.km !== anterior) lugar = visto;
    anterior = p.km;
    p.lugar = lugar;
  }
  return lista;
}

async function telaRanking(seq) {
  const iv = intervaloPeriodo(st.periodo);
  const filtro = iv ? { gte: { data: iv.de }, lt: { data: iv.ate } } : {};
  const [perfis, corridas, admins, mensagens] = await Promise.all([
    db.list('perfis'), db.list('corridas', filtro), db.list('admins'), db.list('mensagens')
  ]);
  if (seq !== renderSeq) return;
  const souAdmin = admins.some(a => a.usuario_id === st.user.id);
  const lista = montarRanking(perfis, corridas);
  const eu = lista.find(p => p.id === st.perfil.id);
  const max = lista.reduce((m, p) => Math.max(m, p.km), 0);
  const total = Math.round(lista.reduce((s, p) => s + p.km, 0) * 100) / 100;
  const quemCorreu = lista.filter(p => p.km > 0).length;

  const ranks = lista.map(p => {
    const largura = p.km && max ? Math.max(4, p.km / max * 100) : 0;
    const n = p.n === 0 ? 'ainda não correu' : (p.n === 1 ? '1 corrida' : `${p.n} corridas`);
    return `<div class="rank ${p.id === st.perfil.id ? 'eu' : ''}">
      <div class="lugar ${p.lugar <= 3 ? 'm' + p.lugar : ''}">${p.lugar}</div>
      ${avatar(p)}
      <div class="info">
        <div class="tit"><span class="nome">${esc(p.nome)}</span>${p.id === st.perfil.id ? '<span class="etiqueta">você</span>' : ''}</div>
        <div class="sub">${n}</div>
        <div class="barra"><div style="width:${largura}%;background:${corSegura(p.cor)}"></div></div>
      </div>
      <div class="km">${fmtKm(p.km)}</div>
    </div>`;
  }).join('');

  const recentes = [...corridas].sort((a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || '')).slice(0, 12);
  const porId = new Map(perfis.map(p => [p.id, p]));
  const feed = recentes.map(c => {
    const p = porId.get(c.usuario_id);
    const minha = c.usuario_id === st.perfil.id;
    const partes = [quando(c.data)];
    if (c.duracao_min) partes.push(fmtTempo(c.duracao_min), ritmo(c.duracao_min, c.km) + ' /km');
    if (c.nota) partes.push(c.nota);
    return `<div class="linha ${minha ? 'clicavel' : ''}" ${minha ? `data-id="${c.id}"` : ''}>
      ${avatar(p || { nome: 'Alguém' })}
      <div class="info"><div class="tit">${esc(p?.nome || 'Alguém')}</div><div class="sub">${esc(partes.join(' · '))}</div></div>
      <div class="valor">${fmtKm(c.km)}</div></div>`;
  }).join('');

  casca('Ranking', `
    <div class="filtros">${PERIODOS.map(([id, rot]) => `<button type="button" class="chip ${st.periodo === id ? 'on' : ''}" data-periodo="${id}">${rot}</button>`).join('')}</div>
    <p class="dica" style="margin:0 0 12px">${esc(rotuloPeriodo(st.periodo))}. O ranking soma os quilômetros de cada pessoa.</p>
    <div class="kpis">
      <div class="kpi posicao"><div class="rot">Sua posição</div><div class="val">${eu ? eu.lugar + 'º' : '—'}</div><div class="sub">${esc(frasePosicao(eu, lista))}</div></div>
      <div class="kpi"><div class="rot">Seus km</div><div class="val">${fmtKm(eu?.km || 0)}</div></div>
      <div class="kpi"><div class="rot">Grupo</div><div class="val">${fmtKm(total)}</div><div class="sub">${quemCorreu === 1 ? '1 pessoa correu' : quemCorreu + ' pessoas correram'}</div></div>
    </div>
    <div class="card">${ranks || '<div class="vazio">Nenhuma pessoa no ranking ainda.</div>'}</div>
    <div class="card">
      <h2>Últimas corridas</h2>
      ${feed || '<div class="vazio">Nenhuma corrida neste período.</div><button type="button" class="botao bloco" id="b-registrar">Registrar corrida</button>'}
    </div>`);

  $$('[data-periodo]').forEach(b => b.onclick = () => {
    st.periodo = b.dataset.periodo;
    ls.set('rc_periodo', st.periodo);
    render();
  });
  const reg = $('#b-registrar');
  if (reg) reg.onclick = () => { st.form = null; irPara('lancar'); };
  $$('[data-id]').forEach(el => el.onclick = () => {
    const c = recentes.find(x => x.id === el.dataset.id);
    if (c) abrirEdicao(c);
  });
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
      if (!admins.some(a => a.usuario_id === st.user.id)) return toast('Só uma conta pode publicar a mensagem.');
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
    eq: { usuario_id: st.perfil.id }, gte: { data: mes }, lt: { data: addMeses(mes, 1) }
  });
  if (seq !== renderSeq) return;
  corridas.sort((a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || ''));
  const total = Math.round(corridas.reduce((s, c) => s + Number(c.km || 0), 0) * 100) / 100;
  let min = 0, kmComTempo = 0;
  for (const c of corridas) if (c.duracao_min) { min += c.duracao_min; kmComTempo += Number(c.km); }
  const ritmoMed = min && kmComTempo ? ritmo(min, kmComTempo) : '';

  let html = '', dia = '';
  for (const c of corridas) {
    if (c.data !== dia) { dia = c.data; html += `<div class="dia">${esc(nomeDia(c.data))}</div>`; }
    const partes = [];
    if (c.duracao_min) partes.push(fmtTempo(c.duracao_min), ritmo(c.duracao_min, c.km) + ' /km');
    if (c.nota) partes.push(c.nota);
    html += `<div class="linha clicavel" data-id="${c.id}">
      <div class="info"><div class="tit">${fmtKm(c.km)}</div><div class="sub">${esc(partes.join(' · ') || 'Sem tempo informado')}</div></div>
    </div>`;
  }

  casca('Minhas corridas', `
    <div class="kpis">
      <div class="kpi posicao"><div class="rot">No mês</div><div class="val">${fmtKm(total)}</div></div>
      <div class="kpi"><div class="rot">Corridas</div><div class="val">${corridas.length}</div></div>
      <div class="kpi"><div class="rot">Ritmo médio</div><div class="val">${ritmoMed || '—'}</div>${ritmoMed ? '<div class="sub">min/km</div>' : ''}</div>
    </div>
    <div class="card">
      ${html || `<div class="vazio">Nenhuma corrida em ${esc(nomeMes(mes))}.</div><button type="button" class="botao bloco" id="b-registrar">Registrar corrida</button>`}
    </div>`, true);

  const reg = $('#b-registrar');
  if (reg) reg.onclick = () => { st.form = null; irPara('lancar'); };
  $$('[data-id]').forEach(el => el.onclick = () => abrirEdicao(corridas.find(c => c.id === el.dataset.id)));
}

function abrirEdicao(c) {
  st.form = { id: c.id, km: c.km, data: c.data, tempo: tempoParaCampo(c.duracao_min), nota: c.nota || '' };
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
  if (!st.form) st.form = { id: null, km: null, data: hojeISO(), tempo: '', nota: '' };
  const f = st.form;
  casca(f.id ? 'Editar corrida' : 'Registrar corrida', `
    <form class="card" id="f-corrida" style="max-width:560px" novalidate>
      <label class="campo"><span>Quilômetros</span>
        <input type="text" inputmode="decimal" name="km" class="valor-grande" placeholder="0,00" value="${valorParaCampo(f.km)}" autocomplete="off"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label class="campo"><span>Data</span><input type="date" name="data" value="${esc(f.data)}" min="2000-01-01" max="${hojeISO()}" required></label>
        <label class="campo"><span>Tempo (opcional)</span><input type="text" name="tempo" inputmode="numeric" placeholder="45 ou 1:05" value="${esc(f.tempo)}" autocomplete="off"></label>
      </div>
      <label class="campo"><span>Nota (opcional)</span><input type="text" name="nota" maxlength="200" placeholder="Ex.: parque, treino leve" value="${esc(f.nota)}" autocomplete="off"></label>
      <p class="dica" id="preview"></p>
      <div class="erro" id="f-erro" hidden></div>
      <div class="acoes" style="margin-top:16px">
        ${f.id ? '<button type="button" class="botao perigo" id="b-excluir">Excluir</button>' : ''}
        <button class="botao" id="b-salvar">${f.id ? 'Salvar' : 'Adicionar'}</button>
      </div>
      ${f.id ? '<button type="button" class="botao sec bloco" id="b-cancelar" style="margin-top:10px">Cancelar</button>' : ''}
    </form>`, false);

  const form = $('#f-corrida');
  const atualizar = () => {
    const el = $('#preview');
    if (el) el.textContent = textoPreview(lerNumero(form.km.value), lerTempo(form.tempo.value));
  };
  form.km.oninput = atualizar;
  form.tempo.oninput = atualizar;
  form.km.onblur = () => { const v = lerNumero(form.km.value); if (!isNaN(v)) form.km.value = valorParaCampo(v); };
  atualizar();
  if (f.km == null) setTimeout(() => form.km.focus(), 50);

  form.onsubmit = async e => {
    e.preventDefault();
    const erro = msg => { const el = $('#f-erro'); el.hidden = false; el.textContent = msg; };
    const km = Math.round(lerNumero(form.km.value) * 100) / 100;
    const tempo = lerTempo(form.tempo.value);
    const data = form.data.value;
    const nota = form.nota.value.trim();
    if (!(km > 0)) return erro('Informe os quilômetros.');
    if (km > 300) return erro('O máximo por corrida é 300 km.');
    if (!data || data < '2000-01-01' || data > hojeISO()) return erro('Escolha hoje ou um dia que já passou.');
    if (tempo != null && (!(tempo >= 1) || tempo > 1440 || Number.isNaN(tempo))) return erro('Tempo inválido. Use 45 ou 1:05, ou deixe em branco.');
    if (nota.length > 200) return erro('A nota pode ter até 200 letras.');
    const dados = { data, km, duracao_min: tempo, nota: nota || null };
    const btn = $('#b-salvar');
    btn.disabled = true;
    const editando = f.id;
    try {
      await tentar(async () => {
        if (editando) await db.update('corridas', editando, dados);
        else await db.insert('corridas', [{ ...dados, usuario_id: st.user.id }]);
      });
    } catch { btn.disabled = false; return; }
    st.form = null;
    if (editando) {
      st.mes = mesDe(data);
      toast('Corrida atualizada');
      irPara('minhas');
      return;
    }
    const iv = intervaloPeriodo(st.periodo);
    if (iv && (data < iv.de || data >= iv.ate)) {
      st.periodo = 'geral';
      ls.set('rc_periodo', 'geral');
      toast('Corrida registrada. Abri o ranking geral, porque a data é de outro período.');
    } else toast('Corrida registrada');
    irPara('ranking');
  };

  const bx = $('#b-excluir');
  if (bx) bx.onclick = async () => {
    if (!await confirmar('Excluir esta corrida?')) return;
    await tentar(() => db.remove('corridas', { eq: { id: f.id } }), 'Não foi possível excluir');
    toast('Corrida excluída');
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
        ? `<p>Esta conta é a única que publica. As outras pessoas só veem a mensagem ao abrir o app e tocam em Fechar.</p>
           <button type="button" class="botao bloco" id="b-publicar">Escrever a mensagem de hoje</button>`
        : admins.length
          ? '<p>A mensagem do dia aparece ao abrir o app. Só uma conta escreve. As outras só leem e fecham.</p>'
          : `<p>Uma pessoa do grupo publica a mensagem do dia. Só essa conta escreve. As outras só veem a mensagem e fecham.</p>
             <button type="button" class="botao bloco" id="b-admin">Esta conta publica a mensagem</button>`}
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
    if (atuais.length) return toast('Já existe quem publica a mensagem.');
    await tentar(() => db.insert('admins', [{ usuario_id: st.user.id }]), 'Não foi possível definir');
    toast('Pronto. A mensagem aparece quando o app abre.');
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
