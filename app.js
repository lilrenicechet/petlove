/*!
 * PetLove — Sistema de Hotel para Cães
 * Interface (hospedada no GitHub Pages). Banco de dados: Google Sheets via Apps Script (Code.gs).
 * Arquivos: index.html (estrutura e visual) + app.js (este arquivo) + Code.gs (API na planilha).
 */
/* =========================================================================
 * PetLove — núcleo: estado, comunicação com o Apps Script, utilitários,
 * navegação, janelas (modais), fotos e modo demonstração.
 * ========================================================================= */
/* ►►► Planilha padrão do sistema: URL do App da Web do Apps Script (termina em /exec).
 *     Vale para todos os aparelhos. Cada aparelho pode trocar a conexão em
 *     Configurações → Conexão com a planilha (fica salvo só naquele aparelho). */
const API_URL = 'https://script.google.com/macros/s/AKfycbyGh9gaM8mJ8Hpk5SEtKd9EUA9Vqyz0_lDFTDh63sJSurQ65ZKbQkzMpB8Y8UPTwjCVkg/exec';

/* ---------- Conexão com a planilha ---------- */
const MARCA_DEMO = '__demo__';
const apiSalva = () => { try { return localStorage.getItem('pp_api') || ''; } catch (e) { return ''; } };
const apiUrl = () => { const s = apiSalva(); return s === MARCA_DEMO ? '' : (s || API_URL); };
const DEMO = () => !apiUrl();
const apiPersonalizada = () => { const s = apiSalva(); return !!s && s !== MARCA_DEMO && s !== API_URL; };
const urlApiValida = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\/?$/.test(String(u || '').trim());
const urlCurta = u => String(u || '').replace(/^https:\/\/script\.google\.com\/macros\/s\//, '…/').replace(/^(…\/.{6}).+(.{6}\/exec)$/, '$1…$2');
/** Define a conexão deste aparelho: '' ou a URL padrão = padrão do sistema; MARCA_DEMO = demonstração. */
function definirApi(url) {
  try { if (!url || url === API_URL) localStorage.removeItem('pp_api'); else localStorage.setItem('pp_api', url); } catch (e) {}
}
/** Testa a URL (GET /exec): confirma que é a API do PetLove e mede o tempo de resposta. */
async function testarApi(url) {
  if (!urlApiValida(url)) throw new Error('Formato inválido. Use o link do App da Web: https://script.google.com/macros/s/…/exec');
  const t0 = performance.now();
  let resp;
  try { resp = await fetch(url.trim(), { redirect: 'follow' }); }
  catch (e) { throw new Error('A URL não respondeu. Confira se a implantação está com acesso “Qualquer pessoa” e se você está com internet.'); }
  let j = null;
  try { j = await resp.json(); } catch (e) { /* não é JSON */ }
  if (!j) throw new Error('A URL respondeu, mas não com a API do PetLove. Confira se o Code.gs novo foi colado e implantado (Nova versão).');
  if (!j.ok || ['PetLove', 'PataPro'].indexOf(j.app) < 0) throw new Error('A URL respondeu, mas não é a API do PetLove.');
  return { versao: j.versao || '?', ms: Math.round(performance.now() - t0) };
}
const S = {
  token: null, tela: 'painel', graficos: {}, fotoCache: {},
  d: { config: {}, tutores: [], caes: [], pacotes: [], estadias: [], lancamentos: [], orcamento: [] },
  idx: { cao: {}, tutor: {}, pacote: {}, estadia: {} },
  f: { hosp: 'agora', hospBusca: '', hospVisao: 'lista', caesAba: 'caes', caesBusca: '', pacCat: 'Todas',
       finMes: null, finTipo: 'Todos', finBusca: '', orcMes: null, agMes: null, relModelo: 'gerencial' }
};

const CATEGORIAS = {
  Receita: ['Hospedagem', 'Day Care', 'Banho e Tosa', 'Transporte', 'Outras receitas'],
  Despesa: ['Funcionários', 'Aluguel', 'Ração e alimentação', 'Energia e água', 'Limpeza e higiene', 'Veterinário e medicamentos', 'Marketing', 'Manutenção', 'Impostos e taxas', 'Outras despesas']
};
const FORMAS = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Transferência', 'Boleto'];
const PORTES = ['Mini', 'Pequeno', 'Médio', 'Grande', 'Gigante'];
const ST_EST = {
  Reservada: { c: 'var(--azul)', bg: 'var(--azulbg)', i: 'fa-calendar-check', hex: '#db2777' },
  Hospedado: { c: 'var(--verde)', bg: 'var(--verdebg)', i: 'fa-house-chimney', hex: '#059669' },
  Finalizada: { c: 'var(--viol)', bg: 'var(--violbg)', i: 'fa-flag-checkered', hex: '#a855f7' },
  Cancelada: { c: 'var(--verm)', bg: 'var(--vermbg)', i: 'fa-ban', hex: '#dc2626' }
};
const ST_PAG = {
  Pago: { c: 'var(--verde)', bg: 'var(--verdebg)', hex: '#059669' },
  Parcial: { c: 'var(--ambar)', bg: 'var(--ambarbg)', hex: '#d97706' },
  Pendente: { c: 'var(--verm)', bg: 'var(--vermbg)', hex: '#dc2626' },
  '—': { c: 'var(--mut)', bg: 'var(--linha2)', hex: '#8f6f85' }
};
const CORES = { azul: ['var(--azul)', 'var(--azulbg)'], verde: ['var(--verde)', 'var(--verdebg)'], ambar: ['var(--ambar)', 'var(--ambarbg)'],
  verm: ['var(--verm)', 'var(--vermbg)'], viol: ['var(--viol)', 'var(--violbg)'], rosa: ['var(--rosa)', 'var(--rosabg)'], ciano: ['var(--ciano)', 'var(--cianobg)'] };
const PALETA = ['#db2777', '#a855f7', '#f43f5e', '#059669', '#f59e0b', '#0891b2', '#8f6f85', '#ea580c', '#c026d3', '#16a34a'];

/* ---------- Identidade visual: logo, comemoração e números animados ---------- */
function logoSvg(gid) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f472b6"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>`
    + `<path d="M32 58C12 44 4 33 4 21.5 4 13.5 10.3 7 18 7c5.6 0 10.6 3.2 14 8.2C35.4 10.2 40.4 7 46 7c7.7 0 14 6.5 14 14.5C60 33 52 44 32 58Z" fill="url(#${gid})"/>`
    + '<g fill="#fff"><ellipse cx="32" cy="37" rx="8.2" ry="6.6"/><ellipse cx="21.6" cy="28.4" rx="3.4" ry="4.3" transform="rotate(-18 21.6 28.4)"/><ellipse cx="27.6" cy="22.2" rx="3.4" ry="4.4"/><ellipse cx="36.4" cy="22.2" rx="3.4" ry="4.4"/><ellipse cx="42.4" cy="28.4" rx="3.4" ry="4.3" transform="rotate(18 42.4 28.4)"/></g></svg>';
}
const reduzMovimento = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
let _ultimoToque = { x: innerWidth / 2, y: innerHeight * .7 };
addEventListener('pointerdown', ev => { _ultimoToque = { x: ev.clientX, y: ev.clientY }; }, true);
/** Chuva de coraçõezinhos no ponto do último clique (comemora check-in, cadastro, anotação...). */
function festa() {
  if (reduzMovimento()) return;
  const cores = ['#ec4899', '#f472b6', '#a855f7', '#fb7185', '#f9a8d4', '#c084fc'];
  for (let i = 0; i < 14; i++) {
    const h = document.createElement('i');
    h.className = 'coracao-voa';
    const ang = (Math.random() * 140 + 200) * Math.PI / 180, dist = 70 + Math.random() * 110;
    h.style.cssText = `left:${_ultimoToque.x - 11}px;top:${_ultimoToque.y - 10}px;--cv:${cores[i % cores.length]};--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist - 40}px;--r:${Math.random() * 60 - 30}deg;animation-delay:${Math.random() * .12}s;transform:scale(${.6 + Math.random() * .7})`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1600);
  }
}
/** Conta de 0 até o valor nos KPIs (inteiros, % e R$) ao entrar numa tela. */
function animarNumeros(raiz) {
  if (reduzMovimento()) return;
  $$('.kpi .v, .pf-stat b', raiz).forEach(el => {
    const txt = el.textContent.trim();
    let m, fmt;
    if ((m = txt.match(/^(\d+)(%?)$/))) { const alvo = +m[1]; fmt = v => Math.round(v) + m[2]; anima(el, alvo, fmt); }
    else if ((m = txt.match(/^R\$\s?([\d.]+,\d+)( mil)?$/))) { const alvo = num(m[1].replace(/\./g, '').replace(',', '.')); fmt = m[2] ? v => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mil' : v => moeda(v); anima(el, alvo, fmt); }
  });
  function anima(el, alvo, fmt) {
    const t0 = performance.now(), dur = 900;
    const passo = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(alvo * e); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }
}

/* ---------- Utilitários ---------- */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { if (typeof v === 'number') return v; const n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moeda = v => BRL.format(num(v));
const moedaK = v => { v = num(v); return Math.abs(v) >= 10000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : moeda(v); };
const pct = v => (isFinite(v) ? Math.round(v) : 0) + '%';
const pad = n => String(n).padStart(2, '0');
const isoDe = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hoje = () => isoDe(new Date());
const agoraIso = () => { const d = new Date(); return isoDe(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const dataDe = iso => { const p = String(iso || '').slice(0, 10).split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); };
const addDias = (iso, n) => { const d = dataDe(iso); d.setDate(d.getDate() + n); return isoDe(d); };
const difDias = (a, b) => Math.round((dataDe(b) - dataDe(a)) / 864e5);
const mesDe = iso => String(iso || '').slice(0, 7);
const addMes = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomeMes = m => MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
const mesCurto = m => MESES_C[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);
const fData = iso => iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : '—';
const fDataC = iso => iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : '—';
const fHora = iso => String(iso || '').length > 11 ? String(iso).slice(11, 16) : '';
const fDataHora = iso => iso ? fData(iso) + (fHora(iso) ? ' às ' + fHora(iso) : '') : '—';
const DSEM = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const iniciais = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const soma = (arr, f) => arr.reduce((a, x) => a + num(f ? f(x) : x), 0);
const cfg = k => S.d.config[k];
const capacidade = () => Math.max(1, num(cfg('capacidade')) || 20);
const sim = v => v === true || String(v).toLowerCase() === 'sim' || String(v) === 'true';

/* ---------- Comunicação ---------- */
/* Envia a ação para a API do Apps Script. O corpo vai como text/plain para não exigir
 * "preflight" de CORS — o Apps Script responde com Access-Control-Allow-Origin: *. */
async function chamar(acao, payload) {
  if (DEMO()) return Demo.api(acao, payload);
  let resp;
  try {
    resp = await fetch(apiUrl(), { method: 'POST', redirect: 'follow', body: JSON.stringify({ token: S.token, acao, payload: payload || {} }) });
  } catch (e) {
    throw new Error('Sem conexão com a planilha. Verifique a internet, a URL da API e se a implantação está como “Qualquer pessoa”.');
  }
  if (!resp.ok) throw new Error('A API respondeu com erro ' + resp.status + '.');
  let r;
  try { r = await resp.json(); } catch (e) { throw new Error('Resposta inválida da API. Confira se a URL termina em /exec.'); }
  if (r.ok) return r.dados;
  if (r.erro === 'SESSAO_EXPIRADA') { sessaoExpirada(); throw new Error('Sua sessão expirou. Entre novamente.'); }
  throw new Error(r.erro || 'Erro desconhecido.');
}

async function comCarga(titulo, desc, fn) {
  carregando(true, titulo, desc);
  try { return await fn(); }
  catch (e) { toast(e.message || String(e), 'erro'); throw e; }
  finally { carregando(false); }
}

async function salvar(entidade, obj) {
  const r = await chamar('salvar', { entidade, obj });
  aplicarLocal(entidade, r);
  return r;
}
async function salvarVarios(itens) {
  const r = await chamar('salvarVarios', { itens });
  r.forEach((o, i) => aplicarLocal(itens[i].entidade, o));
  return r;
}
async function excluir(entidade, id) {
  await chamar('excluir', { entidade, id });
  const lista = S.d[CHAVE[entidade]];
  const i = lista.findIndex(x => String(x.id) === String(id));
  if (i >= 0) lista.splice(i, 1);
  indexar();
}
const CHAVE = { Tutores: 'tutores', Caes: 'caes', Pacotes: 'pacotes', Estadias: 'estadias', Lancamentos: 'lancamentos', Orcamento: 'orcamento' };
function aplicarLocal(entidade, obj) {
  const lista = S.d[CHAVE[entidade]];
  const i = lista.findIndex(x => String(x.id) === String(obj.id));
  if (i >= 0) lista[i] = obj; else lista.push(obj);
  indexar();
}
function indexar() {
  const m = (arr) => Object.fromEntries(arr.map(x => [String(x.id), x]));
  S.idx = { cao: m(S.d.caes), tutor: m(S.d.tutores), pacote: m(S.d.pacotes), estadia: m(S.d.estadias) };
}
const caoDe = id => S.idx.cao[String(id)] || null;
const tutorDe = id => S.idx.tutor[String(id)] || null;
const pacoteDe = id => S.idx.pacote[String(id)] || null;

/* ---------- Regras do negócio ---------- */
const dEnt = e => String(e.entradaReal || e.entradaPrevista || '').slice(0, 10);
const dSai = e => String(e.saidaReal || e.saidaPrevista || '').slice(0, 10);
function ocupaDia(e, d) {
  if (e.status === 'Cancelada') return false;
  const a = dEnt(e), b = dSai(e);
  if (!a) return false;
  if (!b || a === b) return d === a;
  return d >= a && d < b;
}
const ocupacaoDia = d => S.d.estadias.filter(e => ocupaDia(e, d)).length;
const pagoDe = e => soma(S.d.lancamentos.filter(l => String(l.estadiaId) === String(e.id) && l.tipo === 'Receita' && l.status === 'Pago'), l => l.valor);
function statusPag(e) {
  const t = num(e.valorTotal), p = pagoDe(e);
  if (e.status === 'Cancelada' && p <= 0) return '—';
  if (t <= 0) return '—';
  if (p >= t - 0.009) return 'Pago';
  return p > 0 ? 'Parcial' : 'Pendente';
}
const saldoDe = e => Math.max(0, num(e.valorTotal) - pagoDe(e));
function qtdPadrao(pac, ent, sai) {
  if (!pac) return 1;
  if (pac.cobranca === 'diaria') return Math.max(1, difDias(ent, sai) || 1);
  return 1;
}
function calcTotal(o) {
  const ext = soma(o.extras || [], x => num(x.valor) * (num(x.qtd) || 1));
  return Math.max(0, num(o.qtd) * num(o.valorUnit) + ext - num(o.desconto));
}
const unidade = c => ({ diaria: 'por diária', pacote: 'pacote fechado', unico: 'por serviço' }[c] || '');
function categoriaReceita(pac) {
  if (!pac) return 'Hospedagem';
  if (pac.categoria === 'Day Care') return 'Day Care';
  if (pac.categoria === 'Extra') return /transp/i.test(pac.nome) ? 'Transporte' : 'Banho e Tosa';
  return 'Hospedagem';
}
function porMes(tipo, meses) {
  return meses.map(m => soma(S.d.lancamentos.filter(l => l.tipo === tipo && l.status === 'Pago' && mesDe(l.data) === m), l => l.valor));
}
function ultimosMeses(n, fim) {
  const f = fim || mesDe(hoje());
  return Array.from({ length: n }, (_, i) => addMes(f, i - n + 1));
}
function idade(nasc) {
  if (!nasc) return '';
  const m = Math.max(0, Math.floor(difDias(nasc, hoje()) / 30.44));
  return m < 12 ? m + (m === 1 ? ' mês' : ' meses') : Math.floor(m / 12) + (Math.floor(m / 12) === 1 ? ' ano' : ' anos');
}
function vacinasVencidas(c) {
  return (Array.isArray(c.vacinas) ? c.vacinas : []).filter(v => v.validade && v.validade < hoje());
}

/* ---------- Interface: toast, carregamento, tema ---------- */
let _toastT;
function toast(msg, tipo) {
  const t = $('#toast');
  const ic = { erro: ['fa-circle-exclamation', '#f87171'], aviso: ['fa-triangle-exclamation', '#fbbf24'] }[tipo] || ['fa-circle-check', '#34d399'];
  t.querySelector('i').outerHTML = `<i class="fa-solid ${ic[0]}" style="color:${ic[1]}"></i>`;
  $('#toast-txt').textContent = msg;
  t.classList.add('vis'); clearTimeout(_toastT);
  _toastT = setTimeout(() => t.classList.remove('vis'), tipo === 'erro' ? 5200 : 3000);
}
function carregando(on, tit, desc) {
  $('#carregando').classList.toggle('vis', !!on);
  if (on) { $('#carr-tit').textContent = tit || 'Aguarde...'; $('#carr-desc').textContent = desc || 'Processando sua solicitação.'; }
}
function alternarTema() {
  const esc_ = document.documentElement.classList.toggle('escuro');
  try { localStorage.setItem('pp_tema', esc_ ? 'escuro' : 'claro'); } catch (e) {}
  temaGraficos(); renderTela();
}
function recolherMenu() {
  document.body.classList.toggle('sb-recolhida');
  try { localStorage.setItem('pp_menu', document.body.classList.contains('sb-recolhida') ? '1' : '0'); } catch (e) {}
  setTimeout(() => Object.values(S.graficos).forEach(g => g && g.resize && g.resize()), 320);
}
function menuMobile(abrir) { document.body.classList.toggle('menu-aberto', !!abrir); }

/* ---------- Janelas (modais) ---------- */
function modal(o) {
  const cor = CORES[o.cor || 'azul'];
  const f = document.createElement('div');
  f.className = 'modal-fundo';
  f.innerHTML = `<div class="modal ${o.tam || ''}" role="dialog" aria-modal="true">
    <div class="modal-h" style="--c:${cor[0]};--bg:${cor[1]}"><div class="ic"><i class="fa-solid ${o.icone || 'fa-paw'}"></i></div>
      <div style="min-width:0"><h3>${o.titulo}</h3>${o.sub ? `<p>${o.sub}</p>` : ''}</div>
      <button class="fechar" data-fechar aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
    <div class="modal-c">${o.corpo || ''}</div>
    ${o.rodape === false ? '' : `<div class="modal-r">${o.rodape || '<button class="btn btn-sec" data-fechar>Fechar</button>'}</div>`}
  </div>`;
  document.body.appendChild(f);
  requestAnimationFrame(() => f.classList.add('vis'));
  const fechar = () => { f.classList.remove('vis'); setTimeout(() => f.remove(), 200); document.removeEventListener('keydown', tecla); if (o.aoFechar) o.aoFechar(); };
  const tecla = ev => { if (ev.key === 'Escape' && f === $$('.modal-fundo').pop()) fechar(); };
  document.addEventListener('keydown', tecla);
  f.addEventListener('click', ev => { if (ev.target === f || ev.target.closest('[data-fechar]')) fechar(); });
  const api = { el: f, fechar, q: s => f.querySelector(s), qa: s => $$(s, f), val: n => { const e = f.querySelector(`[name="${n}"]`); return e ? (e.type === 'checkbox' ? (e.checked ? 'sim' : 'não') : e.value.trim()) : ''; } };
  return api;
}
function confirmar(titulo, texto, rotulo, cor) {
  return new Promise(res => {
    let ok = false;
    const m = modal({ titulo, icone: 'fa-circle-question', cor: cor || 'verm', tam: 'sm', corpo: `<p style="margin:0;color:var(--tx2)">${texto}</p>`,
      rodape: `<button class="btn btn-sec" data-fechar>Voltar</button><button class="btn ${cor === 'azul' ? 'btn-pri' : 'btn-verm'}" id="cf-ok">${rotulo || 'Confirmar'}</button>`,
      aoFechar: () => res(ok) });
    m.q('#cf-ok').onclick = () => { ok = true; m.fechar(); };
  });
}

/* ---------- Campos de formulário ---------- */
function campo(rot, nome, valor, o = {}) {
  const v = esc(valor == null ? '' : valor);
  let ctl;
  if (o.opcoes) {
    ctl = `<select name="${nome}" ${o.req ? 'required' : ''} ${o.attr || ''}>${o.vazio !== undefined ? `<option value="">${esc(o.vazio)}</option>` : ''}${o.opcoes.map(op => {
      const [val, txt] = Array.isArray(op) ? op : [op, op];
      return `<option value="${esc(val)}" ${String(val) === String(valor) ? 'selected' : ''}>${esc(txt)}</option>`;
    }).join('')}</select>`;
  } else if (o.tipo === 'textarea') {
    ctl = `<textarea name="${nome}" rows="${o.linhas || 3}" placeholder="${esc(o.ph || '')}" ${o.attr || ''}>${v}</textarea>`;
  } else {
    ctl = `<input name="${nome}" type="${o.tipo || 'text'}" value="${v}" placeholder="${esc(o.ph || '')}" ${o.req ? 'required' : ''} ${o.tipo === 'number' ? 'step="' + (o.passo || '0.01') + '" inputmode="decimal"' : ''} ${o.attr || ''}>`;
  }
  return `<label class="campo ${o.full ? 'full' : ''}"><span>${rot}${o.req ? ' *' : ''}</span>${ctl}${o.ajuda ? `<div class="ajuda">${o.ajuda}</div>` : ''}</label>`;
}
const secao = (txt, ic, cor) => `<div class="secao-f" style="--c:${(CORES[cor] || CORES.azul)[0]}"><i class="fa-solid ${ic}"></i>${txt}</div>`;

/* ---------- Fotos ---------- */
function fotoSrc(id, tam) {
  if (!id) return '';
  if (S.fotoCache[id]) return S.fotoCache[id];
  if (String(id).startsWith('data:')) return id;
  return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (tam || 800);
}
/* Se a miniatura pública do Drive falhar (conta Workspace), busca a foto pelo servidor */
function fotoFalhou(img) {
  const id = img.dataset.fid;
  if (!id || img.dataset.tentou) return;
  img.dataset.tentou = '1';
  chamar('fotoBase64', { id }).then(b => { S.fotoCache[id] = b; img.src = b; }).catch(() => { img.remove(); });
}
const imgFoto = (id, alt) => id ? `<img src="${esc(fotoSrc(id))}" data-fid="${esc(id)}" alt="${esc(alt || '')}" loading="lazy" onerror="fotoFalhou(this)">` : '';
function avatar(c, tam, ponto) {
  const nome = c ? c.nome : '?';
  return `<div class="av ${tam || ''}" style="${c && !c.fotoId ? 'background:' + corDe(nome, .14) + ';color:' + corDe(nome) : ''}">${c && c.fotoId ? imgFoto(c.fotoId, nome) : esc(iniciais(nome))}${ponto ? '<span class="pt"></span>' : ''}</div>`;
}
function corDe(txt, alfa) {
  let h = 0; for (const ch of String(txt)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = PALETA[h % 6];
  if (!alfa) return c;
  const n = parseInt(c.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alfa})`;
}
function caixaFoto(nome, rotulo, atualId, dica) {
  return `<label class="foto-caixa" data-foto="${nome}">
    ${atualId ? imgFoto(atualId) + '<span class="troca"><i class="fa-solid fa-camera"></i> Trocar</span>' : `<i class="fa-solid fa-camera"></i><b>${rotulo}</b><small>${dica || 'Toque para tirar a foto ou escolher da galeria'}</small>`}
    <input type="file" accept="image/*" capture="environment"></label>`;
}
function ligarFotos(raiz) {
  $$('[data-foto]', raiz).forEach(cx => {
    const inp = cx.querySelector('input');
    inp.addEventListener('change', async () => {
      const arq = inp.files && inp.files[0]; if (!arq) return;
      try {
        const url = await comprimir(arq);
        cx.dataset.nova = url;
        $$('img,.troca,i,b,small', cx).forEach(e => { if (!e.closest('input')) e.remove(); });
        cx.insertAdjacentHTML('afterbegin', `<img src="${url}" alt=""><span class="troca"><i class="fa-solid fa-camera"></i> Trocar</span>`);
      } catch (e) { toast('Não foi possível ler a imagem.', 'erro'); }
    });
  });
}
function comprimir(arq, max = 1280, q = .78) {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onerror = falha;
    r.onload = () => {
      const im = new Image();
      im.onerror = falha;
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL('image/jpeg', q));
      };
      im.src = r.result;
    };
    r.readAsDataURL(arq);
  });
}
/* Envia as fotos novas de um formulário e devolve {nomeCampo: idDaFoto} */
async function enviarFotos(raiz, prefixo) {
  const saida = {};
  for (const cx of $$('[data-foto]', raiz)) {
    if (!cx.dataset.nova) continue;
    const r = await chamar('foto', { base64: cx.dataset.nova, nome: (prefixo || 'foto') + '_' + cx.dataset.foto + '_' + hoje() });
    S.fotoCache[r.id] = cx.dataset.nova;
    saida[cx.dataset.foto] = r.id;
  }
  return saida;
}

/* ---------- Gráficos ---------- */
function temaGraficos() {
  if (!window.Chart) return;
  const escuro = document.documentElement.classList.contains('escuro');
  Chart.defaults.font.family = 'Nunito, system-ui, sans-serif';
  Chart.defaults.font.size = 11.5;
  Chart.defaults.color = escuro ? '#b99aae' : '#8f6f85';
  Chart.defaults.borderColor = escuro ? 'rgba(185,154,174,.12)' : 'rgba(52,16,46,.07)';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
  Chart.defaults.plugins.tooltip.backgroundColor = '#34102e';
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 10;
  Chart.defaults.maintainAspectRatio = false;
  if (window.ChartDataLabels && !temaGraficos.reg) { Chart.register(ChartDataLabels); temaGraficos.reg = true; }
  if (Chart.defaults.plugins.datalabels) Chart.defaults.plugins.datalabels.display = false;
}
function grafico(id, config) {
  if (S.graficos[id]) { S.graficos[id].destroy(); delete S.graficos[id]; }
  const cv = document.getElementById(id);
  if (!cv || !window.Chart) return null;
  S.graficos[id] = new Chart(cv, config);
  return S.graficos[id];
}
const eixoMoeda = { ticks: { callback: v => v >= 1000 || v <= -1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR') + 'k' : 'R$ ' + v } };
const tipMoeda = { callbacks: { label: c => ' ' + c.dataset.label + ': ' + moeda(c.parsed.y != null ? c.parsed.y : c.parsed) } };

/* ---------- Login / sessão ---------- */
async function entrar(ev) {
  ev.preventDefault();
  const senha = $('#senha').value;
  const url = $('#api-url').value.trim();
  if (url && !urlApiValida(url)) { $('#login-erro').textContent = 'A URL da planilha deve ser o link do App da Web do Apps Script (https://script.google.com/macros/s/…/exec).'; return; }
  if (url) definirApi(url); else if (apiSalva() !== MARCA_DEMO) definirApi('');
  const btn = $('#btn-entrar');
  btn.disabled = true; btn.textContent = 'Entrando...'; $('#login-erro').textContent = '';
  try {
    const r = await chamar('login', { senha });
    S.token = r.token;
    try { localStorage.setItem('pp_token', r.token); } catch (e) {}
    await iniciar();
    if (r.senhaPadrao && !DEMO()) setTimeout(() => toast('Você ainda usa a senha padrão. Troque em Configurações.', 'aviso'), 900);
  } catch (e) {
    $('#login-erro').textContent = e.message || 'Não foi possível entrar.';
  } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
}
function sessaoExpirada() {
  try { localStorage.removeItem('pp_token'); } catch (e) {}
  S.token = null;
  const l = $('#login'); l.style.display = 'flex'; l.style.opacity = 1;
  loginConexao();
}
function loginConexao() {
  const f = $('#api-url');
  f.value = apiPersonalizada() ? apiSalva() : '';
  f.placeholder = API_URL ? 'Padrão: ' + urlCurta(API_URL) : 'https://script.google.com/macros/s/…/exec';
  const demo = apiSalva() === MARCA_DEMO;
  $('#login-dica').innerHTML = DEMO()
    ? '<b style="color:#fbcfe8">Modo demonstração</b>: dados fictícios, nada é gravado. Digite qualquer senha.' + (API_URL ? ' <a href="#" id="lk-sair-demo" style="color:#fbcfe8">Usar a planilha do hotel</a>' : '')
    : '<i class="fa-solid fa-circle-check" style="color:#34d399"></i> Conectado à planilha ' + (apiPersonalizada() ? '<b>personalizada</b> deste aparelho' : 'do hotel') + '. Primeiro acesso: senha <b>1234</b>. <a href="#" id="lk-demo" style="color:#8f6f85">Ver demonstração</a>';
  const a = $('#lk-demo'), b = $('#lk-sair-demo');
  if (a) a.onclick = ev => { ev.preventDefault(); definirApi(MARCA_DEMO); loginConexao(); };
  if (b) b.onclick = ev => { ev.preventDefault(); definirApi(''); loginConexao(); };
  $('#api-cfg').open = !demo && !API_URL;
}
async function sair() {
  try { await chamar('sair'); } catch (e) {}
  sessaoExpirada(); menuMobile(false); $('#senha').value = '';
}
async function iniciar(silencioso) {
  const ler = async () => { S.d = await chamar('dados'); indexar(); };
  if (silencioso) await ler(); else await comCarga('Carregando o hotel', 'Lendo a planilha de dados...', ler);
  const ld = $('#landing'); if (ld) ld.classList.add('oculto');
  const l = $('#login'); l.style.opacity = 0; setTimeout(() => l.style.display = 'none', 400);
  $('#sb-hotel').textContent = cfg('nomeHotel') || 'Hotel para Cães';
  montarTelas();
  irPara(location.hash.replace('#', '') || S.tela || 'painel');
}
async function recarregar() {
  await comCarga('Atualizando', 'Buscando os dados mais recentes...', async () => { S.d = await chamar('dados'); indexar(); });
  renderTela(); toast('Dados atualizados.');
}

/* ---------- Partida ---------- */
window.addEventListener('load', async () => {
  try { if (localStorage.getItem('pp_menu') === '1') document.body.classList.add('sb-recolhida'); } catch (e) {}
  temaGraficos();
  $('#form-login').addEventListener('submit', entrar);
  if (API_URL) $('#api-cfg').querySelector('.ajuda-api').textContent = 'A planilha do hotel já vem configurada. Preencha só para usar outra planilha neste aparelho.';
  loginConexao();
  let tk = null; try { tk = localStorage.getItem('pp_token'); } catch (e) {}
  const minimo = new Promise(r => setTimeout(r, reduzMovimento() ? 500 : 2500));
  if (tk) {
    S.token = tk;
    try { await Promise.all([minimo, iniciar(true)]); } catch (e) { sessaoExpirada(); }
  } else { await minimo; mostrarLanding(); }
  fecharSplash();
});
function fecharSplash() { const s = $('#splash'); if (!s) return; s.classList.add('sai'); setTimeout(() => s.remove(), 700); }

/* ---------- Página inicial ---------- */
function mostrarLanding() {
  const ld = $('#landing');
  ld.classList.remove('oculto', 'sai'); ld.scrollTop = 0;
  const itens = $$('.rev', ld);
  if (!('IntersectionObserver' in window) || reduzMovimento()) { itens.forEach(e => e.classList.add('vis')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { root: ld, threshold: .12 });
  itens.forEach((el, i) => { el.classList.remove('vis'); el.style.transitionDelay = (Math.min(i, 7) * .08) + 's'; io.observe(el); });
}
function mostrarLogin() {
  const ld = $('#landing');
  ld.classList.add('sai'); setTimeout(() => ld.classList.add('oculto'), 450);
  const l = $('#login'); l.style.display = 'flex'; l.style.opacity = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => l.style.opacity = 1));
  loginConexao();
  setTimeout(() => { try { $('#senha').focus(); } catch (e) {} }, 350);
}
function voltarLanding() { const l = $('#login'); l.style.opacity = 0; setTimeout(() => l.style.display = 'none', 400); mostrarLanding(); }
function abrirDemo() { definirApi(MARCA_DEMO); mostrarLogin(); }
window.addEventListener('resize', () => { if (S.tela === 'relatorios' && window.ajustarFolha) ajustarFolha(); });

/* =========================================================================
 * Modo demonstração (quando aberto fora do Google Apps Script)
 * Gera um hotel fictício com 12 meses de histórico e guarda tudo na memória.
 * ========================================================================= */
const Demo = (() => {
  let db = null;
  let semente = 7;
  const rnd = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
  const ri = (a, b) => Math.floor(a + rnd() * (b - a + 1));
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  function svgCao(c1, c2, fundo) {
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 200 150"><rect width="200" height="150" fill="${fundo}"/>
      <ellipse cx="62" cy="62" rx="20" ry="34" fill="${c2}" transform="rotate(-18 62 62)"/><ellipse cx="138" cy="62" rx="20" ry="34" fill="${c2}" transform="rotate(18 138 62)"/>
      <ellipse cx="100" cy="82" rx="44" ry="42" fill="${c1}"/><ellipse cx="100" cy="102" rx="24" ry="18" fill="#fff" opacity=".85"/>
      <circle cx="84" cy="76" r="6" fill="#4a1942"/><circle cx="116" cy="76" r="6" fill="#4a1942"/><circle cx="86" cy="74" r="2" fill="#fff"/><circle cx="118" cy="74" r="2" fill="#fff"/>
      <ellipse cx="100" cy="95" rx="9" ry="6.5" fill="#4a1942"/><path d="M92 106 q8 7 16 0" stroke="#4a1942" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="100" cy="146" rx="60" ry="10" fill="#000" opacity=".06"/></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  function gerar() {
    semente = 7;
    const H = hoje();
    const d = { config: {
      nomeHotel: 'PetLove Hotel para Cães', documento: '12.345.678/0001-90', telefone: '(65) 99999-0000',
      endereco: 'Av. das Palmeiras, 1200 — Cuiabá/MT', capacidade: '20', horaCheckin: '08:00', horaCheckout: '18:00',
      metaReceitaMensal: '16000', responsavel: 'Ana Souza', rodapeRelatorio: 'Obrigado pela confiança! Cuidamos do seu melhor amigo como se fosse nosso.'
    }, tutores: [], caes: [], pacotes: [], estadias: [], lancamentos: [], orcamento: [] };
    const pacs = [
      ['Diária Standard', 'Hospedagem', 'diaria', 90, 1, 'Pernoite, 2 refeições, passeio diário e área de recreação', '#db2777'],
      ['Diária Premium', 'Hospedagem', 'diaria', 130, 1, 'Suíte individual, 3 passeios, recreação guiada e relatório com fotos', '#a855f7'],
      ['Pacote Semana (7 diárias)', 'Hospedagem', 'pacote', 560, 7, '7 diárias Standard com banho no dia da saída', '#f43f5e'],
      ['Day Care', 'Day Care', 'diaria', 60, 1, 'Das 8h às 18h, socialização e recreação', '#059669'],
      ['Banho', 'Extra', 'unico', 50, 0, 'Banho com secagem e perfume', '#0891b2'],
      ['Banho e Tosa', 'Extra', 'unico', 95, 0, 'Banho completo + tosa higiênica ou na máquina', '#f59e0b'],
      ['Transporte (leva e traz)', 'Extra', 'unico', 40, 0, 'Busca e entrega em até 10 km', '#8f6f85']
    ];
    pacs.forEach((p, i) => d.pacotes.push({ id: 'p' + i, nome: p[0], categoria: p[1], cobranca: p[2], valor: p[3], dias: p[4], descricao: p[5], cor: p[6], ativo: 'sim' }));
    const nomesT = ['Mariana Costa', 'Rafael Lima', 'Juliana Martins', 'Pedro Almeida', 'Camila Rocha', 'Bruno Ferreira', 'Larissa Gomes', 'Thiago Ribeiro', 'Fernanda Dias', 'Lucas Barbosa', 'Patrícia Nunes', 'Gustavo Teixeira', 'Beatriz Cardoso', 'Diego Moreira'];
    nomesT.forEach((n, i) => d.tutores.push({ id: 't' + i, nome: n, telefone: '(65) 9' + ri(8000, 9999) + '-' + ri(1000, 9999), email: n.split(' ')[0].toLowerCase() + '@email.com', documento: '', endereco: pick(['Jardim das Américas', 'Centro Norte', 'Bosque da Saúde', 'Duque de Caxias', 'Jardim Itália', 'Goiabeiras']) + ', Cuiabá', contatoEmergencia: '', obs: '' }));
    const caes = [['Thor', 'Golden Retriever', 'Grande', 'M', '#d4a256', '#b07d36'], ['Mel', 'Shih Tzu', 'Pequeno', 'F', '#f3e3c7', '#c9a77c'], ['Bob', 'Labrador', 'Grande', 'M', '#2b2b2b', '#1a1a1a'], ['Luna', 'Border Collie', 'Médio', 'F', '#1f2937', '#fff7fb'],
      ['Pipoca', 'Poodle', 'Pequeno', 'F', '#fafafa', '#e5e7eb'], ['Max', 'Pastor Alemão', 'Grande', 'M', '#a16207', '#1c1917'], ['Nina', 'Spitz Alemão', 'Mini', 'F', '#fb923c', '#ea580c'], ['Fred', 'Bulldog Francês', 'Pequeno', 'M', '#d6d3d1', '#78716c'],
      ['Belinha', 'Yorkshire', 'Mini', 'F', '#a8a29e', '#57534e'], ['Zeus', 'Rottweiler', 'Grande', 'M', '#1c1917', '#92400e'], ['Amora', 'Beagle', 'Médio', 'F', '#f5f5f4', '#b45309'], ['Paçoca', 'SRD (vira-lata)', 'Médio', 'M', '#c2853d', '#8a5a26'],
      ['Lola', 'Dachshund', 'Pequeno', 'F', '#7c2d12', '#431407'], ['Simba', 'Chow Chow', 'Grande', 'M', '#f59e0b', '#d97706'], ['Maya', 'Husky Siberiano', 'Grande', 'F', '#f2dbe7', '#6e4a63'], ['Toby', 'Lhasa Apso', 'Pequeno', 'M', '#e7d3b0', '#a8865a'],
      ['Kira', 'Pit Bull', 'Médio', 'F', '#9ca3af', '#4b5563'], ['Billy', 'Maltês', 'Mini', 'M', '#ffffff', '#e5e7eb']];
    caes.forEach((c, i) => d.caes.push({ id: 'c' + i, nome: c[0], tutorId: 't' + (i % nomesT.length), raca: c[1], porte: c[2], sexo: c[3],
      nascimento: addDias(H, -ri(300, 3600)), peso: { Mini: ri(2, 5), Pequeno: ri(5, 10), Médio: ri(11, 22), Grande: ri(25, 42) }[c[2]], cor: '', castrado: rnd() > .4 ? 'sim' : 'não',
      vacinas: [{ nome: 'V10', validade: addDias(H, ri(-40, 300)) }, { nome: 'Antirrábica', validade: addDias(H, ri(20, 330)) }],
      alergias: rnd() > .8 ? 'Frango' : '', medicacoes: rnd() > .85 ? 'Apoquel 1x ao dia' : '', alimentacao: pick(['Ração própria, 2x ao dia', 'Ração Premier, 3x ao dia', 'Ração do hotel, 2x ao dia']),
      comportamento: pick(['Dócil e brincalhão', 'Tímido no início', 'Agitado, gosta de correr', 'Calmo, sociável com outros cães']), veterinario: pick(['Clínica Patas & Cia · (65) 3322-1100', 'Dra. Camila Vet · (65) 99800-1212', '']), fotoId: svgCao(c[4], c[5], '#fce7f3'), obs: '', ativo: 'sim',
      galeria: ['#fce7f3', '#f3e8ff', '#ffe4e6', '#e0f2fe'].slice(0, ri(1, 4)).map((f, k) => ({ id: svgCao(c[4], c[5], f), data: addDias(H, -ri(1, 200)) + 'T10:00', legenda: ['Brincando no jardim', 'Hora da soneca', 'Depois do banho', 'Passeio da tarde'][k] })),
      anotacoes: [['Geral', 'Adora brincar com bolinha e se dá bem com outros cães.'], ['Alimentação', 'Come melhor quando a ração é umedecida com um pouco de água morna.'], ['Saúde', 'Tutor pediu para observar se coça a orelha esquerda.'], ['Comportamento', 'Fica ansioso nos primeiros minutos; um petisco ajuda na adaptação 💕'], ['Lembrete', 'Banho no dia da saída, perfume suave.']]
        .filter(() => rnd() > .45).map(([cat, texto], k) => ({ id: 'n' + i + k, data: addDias(H, -ri(1, 90)) + 'T' + pad(ri(8, 19)) + ':' + pad(ri(0, 59)), cat, texto })) }));
    // Estadias: 12 meses de histórico, hospedados agora e reservas futuras
    let cod = 0;
    const mk = (caoI, ent, sai, status, pacI) => {
      const c = d.caes[caoI], p = d.pacotes[pacI];
      const qtd = p.cobranca === 'diaria' ? Math.max(1, difDias(ent, sai)) : 1;
      const extras = rnd() > .6 ? [{ pacoteId: 'p5', nome: 'Banho e Tosa', valor: 95, qtd: 1 }] : (rnd() > .7 ? [{ pacoteId: 'p4', nome: 'Banho', valor: 50, qtd: 1 }] : []);
      const desconto = rnd() > .85 ? 20 : 0;
      const e = { id: 'e' + (++cod), codigo: 'H-' + String(cod).padStart(4, '0'), caoId: c.id, tutorId: c.tutorId, pacoteId: p.id, status,
        entradaPrevista: ent, saidaPrevista: sai, entradaReal: status !== 'Reservada' && status !== 'Cancelada' ? ent + 'T0' + ri(7, 9) + ':' + pick(['05', '20', '40']) : '',
        saidaReal: status === 'Finalizada' ? sai + 'T1' + ri(5, 8) + ':' + pick(['10', '30', '50']) : '', qtd, valorUnit: p.valor, extras, desconto, baia: '',
        fotoEntradaId: status !== 'Reservada' && status !== 'Cancelada' ? svgCao(d.caes[caoI] && caes[caoI][4], caes[caoI][5], '#dcfce7') : '',
        fotoSaidaId: status === 'Finalizada' ? svgCao(caes[caoI][4], caes[caoI][5], '#ffe4e6') : '',
        pesoEntrada: c.peso, pesoSaida: status === 'Finalizada' ? c.peso : '', condicaoEntrada: 'Bom estado geral', condicaoSaida: status === 'Finalizada' ? 'Saiu bem, banho tomado' : '',
        pertences: pick(['Coleira e guia', 'Cama, coleira e brinquedo', 'Ração (2 kg) e coleira', 'Coleira']), obsEntrada: '', obsSaida: '', obs: '', criadoEm: addDias(ent, -ri(1, 15)) };
      e.valorTotal = calcTotal(e);
      d.estadias.push(e);
      return e;
    };
    const pg = (e, data, valor, forma) => d.lancamentos.push({ id: 'l' + uid(), data, tipo: 'Receita', categoria: categoriaReceita(d.pacotes.find(p => p.id === e.pacoteId)), descricao: 'Hospedagem ' + e.codigo + ' — ' + d.caes.find(c => c.id === e.caoId).nome, valor, status: 'Pago', forma: forma || pick(FORMAS.slice(0, 4)), estadiaId: e.id });
    for (let m = 12; m >= 0; m--) {
      const mesIni = addMes(mesDe(H), -m) + '-01';
      const qt = 20 + Math.round((12 - m) * 1.5) + ri(-2, 3) + ([0, 6, 11].includes(dataDe(mesIni).getMonth()) ? 8 : 0);
      for (let k = 0; k < qt; k++) {
        const ent = addDias(mesIni, ri(0, 27));
        if (ent >= addDias(H, -1)) continue;
        const pacI = pick([0, 0, 0, 1, 1, 2, 3, 3]);
        const dur = pacI === 2 ? 7 : pacI === 3 ? 0 : ri(1, 9);
        const sai = addDias(ent, dur);
        if (sai >= H) continue;
        const e = mk(ri(0, caes.length - 1), ent, sai, rnd() > .05 ? 'Finalizada' : 'Cancelada', pacI);
        if (e.status === 'Finalizada') pg(e, sai, e.valorTotal);
      }
    }
    // Hóspedes agora
    const agora = [0, 2, 3, 5, 6, 9, 11, 13, 14, 16];
    agora.forEach((ci, k) => {
      const ent = addDias(H, -ri(0, 5)), sai = addDias(H, k < 3 ? 0 : ri(1, 7));
      const e = mk(ci, ent, sai, 'Hospedado', pick([0, 1, 1, 2]));
      e.baia = String(k + 1);
      if (rnd() > .45) pg(e, ent, Math.round(e.valorTotal / 2), 'Pix');
    });
    // Chegadas de hoje e reservas futuras
    [1, 7, 12].forEach(ci => { const e = mk(ci, H, addDias(H, ri(2, 6)), 'Reservada', pick([0, 1])); if (rnd() > .5) pg(e, addDias(H, -3), 100, 'Pix'); });
    for (let k = 0; k < 48; k++) {
      const ent = addDias(H, ri(1, 45)); const pacI = pick([0, 0, 1, 2, 3]);
      const e = mk(ri(0, caes.length - 1), ent, addDias(ent, pacI === 2 ? 7 : pacI === 3 ? 0 : ri(2, 10)), 'Reservada', pacI);
      if (rnd() > .55) pg(e, addDias(H, -ri(1, 10)), Math.round(e.valorTotal * .3), 'Pix');
    }
    // Despesas mensais
    for (let m = 12; m >= 0; m--) {
      const mm = addMes(mesDe(H), -m);
      const base = [['Funcionários', 3900, 'Salários (2 cuidadores + 1 recepcionista)', 5], ['Aluguel', 2400, 'Aluguel do imóvel', 10], ['Ração e alimentação', 700 + ri(0, 400), 'Compra de ração e petiscos', ri(3, 20)],
        ['Energia e água', 420 + ri(0, 160), 'Contas de energia e água', 15], ['Limpeza e higiene', 260 + ri(0, 140), 'Produtos de limpeza e tapetes higiênicos', ri(1, 25)],
        ['Veterinário e medicamentos', ri(0, 1) ? ri(120, 380) : 0, 'Atendimento veterinário de rotina', ri(5, 25)], ['Marketing', ri(0, 1) ? 250 : 0, 'Anúncios no Instagram', 2], ['Impostos e taxas', 380 + ri(0, 120), 'Simples Nacional', 20]];
      base.forEach(([cat, val, desc, dia]) => {
        if (!val) return;
        const data = mm + '-' + pad(Math.min(28, dia));
        if (data > H && m === 0) { d.lancamentos.push({ id: 'l' + uid(), data, tipo: 'Despesa', categoria: cat, descricao: desc, valor: val, status: 'Pendente', forma: 'Boleto', estadiaId: '' }); return; }
        d.lancamentos.push({ id: 'l' + uid(), data, tipo: 'Despesa', categoria: cat, descricao: desc, valor: val, status: 'Pago', forma: pick(['Pix', 'Boleto', 'Transferência']), estadiaId: '' });
      });
    }
    // Orçamento do mês atual e próximo
    const orc = { 'Hospedagem': 12500, 'Day Care': 1800, 'Banho e Tosa': 1400, 'Transporte': 200, 'Funcionários': 3900, 'Aluguel': 2400, 'Ração e alimentação': 1000, 'Energia e água': 550, 'Limpeza e higiene': 350, 'Veterinário e medicamentos': 300, 'Marketing': 300, 'Manutenção': 200, 'Impostos e taxas': 480 };
    [mesDe(H), addMes(mesDe(H), 1), addMes(mesDe(H), -1)].forEach(mm => Object.entries(orc).forEach(([cat, v]) => d.orcamento.push({ id: 'o' + uid(), mes: mm, tipo: CATEGORIAS.Receita.includes(cat) ? 'Receita' : 'Despesa', categoria: cat, valorPrevisto: v })));
    return d;
  }
  const atraso = (x, ms) => new Promise(r => setTimeout(() => r(JSON.parse(JSON.stringify(x))), ms || 120));
  async function api(acao, p) {
    if (!db) db = gerar();
    p = p || {};
    switch (acao) {
      case 'login': return atraso({ token: 'demo', senhaPadrao: false }, 350);
      case 'dados': return atraso(db, 450);
      case 'salvar': return atraso(salvarObj(p.entidade, p.obj));
      case 'salvarVarios': return atraso(p.itens.map(i => salvarObj(i.entidade, i.obj)), 200);
      case 'excluir': { const l = db[CHAVE[p.entidade]]; const i = l.findIndex(x => String(x.id) === String(p.id)); if (i >= 0) l.splice(i, 1); return atraso(true); }
      case 'salvarConfig': Object.assign(db.config, p.config); return atraso(db.config);
      case 'foto': return atraso({ id: p.base64 }, 300);
      case 'fotoBase64': return atraso(S.fotoCache[p.id] || '');
      case 'trocarSenha': return atraso(true);
      case 'sair': return atraso(true);
      default: throw new Error('Ação desconhecida');
    }
  }
  function salvarObj(ent, obj) {
    obj = JSON.parse(JSON.stringify(obj));
    if (!obj.id) obj.id = uid();
    if (!obj.criadoEm) obj.criadoEm = new Date().toISOString();
    const l = db[CHAVE[ent]];
    if (ent === 'Estadias' && !obj.codigo) obj.codigo = 'H-' + String(Math.max(0, ...l.map(e => parseInt(String(e.codigo).replace(/\D/g, ''), 10) || 0)) + 1).padStart(4, '0');
    const i = l.findIndex(x => String(x.id) === String(obj.id));
    if (i >= 0) l[i] = obj; else l.push(obj);
    return obj;
  }
  return { api };
})();

/* =========================================================================
 * PetLove — navegação, Painel, Hospedagens (reserva, check-in, check-out) e Agenda
 * ========================================================================= */
const MENU = [
  ['Visão geral', [['painel', 'Painel', 'fa-chart-pie'], ['previsoes', 'Previsões', 'fa-wand-magic-sparkles'], ['apresentacao', 'Apresentação', 'fa-display']]],
  ['Operacional', [['hospedagens', 'Hospedagens', 'fa-house-chimney'], ['agenda', 'Agenda e ocupação', 'fa-calendar-days'], ['caes', 'Cães e tutores', 'fa-dog']]],
  ['Comercial e financeiro', [['pacotes', 'Pacotes e preços', 'fa-tags'], ['financeiro', 'Entradas e saídas', 'fa-wallet'], ['orcamento', 'Orçamento', 'fa-scale-balanced']]],
  ['Documentos e sistema', [['relatorios', 'Relatórios PDF', 'fa-file-pdf'], ['config', 'Configurações', 'fa-gear']]]
];
const TELAS = {
  painel: { t: 'Painel', i: 'fa-chart-pie', s: 'O que está acontecendo no hotel hoje, em um só lugar.',
    a: () => `<button class="btn btn-vidro" onclick="recarregar()"><i class="fa-solid fa-rotate"></i><span class="txt">Atualizar</span></button><button class="btn btn-vidro" onclick="abrirApresentacao()"><i class="fa-solid fa-display"></i><span class="txt">Apresentar</span></button><button class="btn btn-pri" onclick="formEstadia()"><i class="fa-solid fa-plus"></i><span class="txt">Nova reserva</span></button>` },
  hospedagens: { t: 'Hospedagens', i: 'fa-house-chimney', s: 'Reservas, check-in com foto de chegada e check-out com foto de saída.',
    a: () => `<button class="btn btn-vidro" onclick="formEstadia(null,'checkin')"><i class="fa-solid fa-right-to-bracket"></i><span class="txt">Check-in direto</span></button><button class="btn btn-pri" onclick="formEstadia()"><i class="fa-solid fa-plus"></i><span class="txt">Nova reserva</span></button>` },
  agenda: { t: 'Agenda e ocupação', i: 'fa-calendar-days', s: 'Chegadas, saídas e lotação de cada dia do mês.',
    a: () => `<button class="btn btn-pri" onclick="formEstadia()"><i class="fa-solid fa-plus"></i><span class="txt">Nova reserva</span></button>` },
  caes: { t: 'Cães e tutores', i: 'fa-dog', s: 'Fichas dos hóspedes de quatro patas e de seus tutores.',
    a: () => `<button class="btn btn-vidro" onclick="formTutor()"><i class="fa-solid fa-user-plus"></i><span class="txt">Novo tutor</span></button><button class="btn btn-pri" onclick="formCao()"><i class="fa-solid fa-plus"></i><span class="txt">Novo cão</span></button>` },
  pacotes: { t: 'Pacotes e preços', i: 'fa-tags', s: 'Tipos de hospedagem, day care e serviços extras, com valores editáveis.',
    a: () => `<button class="btn btn-vidro" onclick="reajustarPrecos()"><i class="fa-solid fa-percent"></i><span class="txt">Reajustar preços</span></button><button class="btn btn-pri" onclick="formPacote()"><i class="fa-solid fa-plus"></i><span class="txt">Novo pacote</span></button>` },
  financeiro: { t: 'Entradas e saídas', i: 'fa-wallet', s: 'Fluxo de caixa: recebimentos, despesas e valores a receber.',
    a: () => `<button class="btn btn-vidro" onclick="formLanc(null,'Despesa')"><i class="fa-solid fa-arrow-trend-down"></i><span class="txt">Nova saída</span></button><button class="btn btn-pri" onclick="formLanc(null,'Receita')"><i class="fa-solid fa-arrow-trend-up"></i><span class="txt">Nova entrada</span></button>` },
  orcamento: { t: 'Orçamento', i: 'fa-scale-balanced', s: 'Planeje quanto espera receber e gastar em cada mês, e compare com o realizado.',
    a: () => `<button class="btn btn-vidro" onclick="orcCopiar()"><i class="fa-solid fa-copy"></i><span class="txt">Copiar mês anterior</span></button><button class="btn btn-vidro" onclick="orcMedia()"><i class="fa-solid fa-calculator"></i><span class="txt">Usar média de 3 meses</span></button>` },
  previsoes: { t: 'Previsões', i: 'fa-wand-magic-sparkles', s: 'Projeções de receita, despesas e ocupação a partir do histórico e das reservas.',
    a: () => `<button class="btn btn-vidro" onclick="irPara('relatorios');S.f.relModelo='gerencial'"><i class="fa-solid fa-file-pdf"></i><span class="txt">Relatório</span></button>` },
  relatorios: { t: 'Relatórios PDF', i: 'fa-file-pdf', s: 'Relatórios gerenciais, financeiros, comprovantes de hospedagem e orçamentos para clientes.', a: () => '' },
  config: { t: 'Configurações', i: 'fa-gear', s: 'Dados do hotel, capacidade, metas e segurança.', a: () => '' }
};
const RENDER = {};

function montarTelas() {
  $('#menu').innerHTML = MENU.map(([g, itens]) => `<div class="nav-grupo"><h4>${g}</h4>${itens.map(([id, nome, ic]) =>
    `<button class="nav-btn" data-tela="${id}" onclick="irPara('${id}')" title="${nome}"><i class="fa-solid ${ic}"></i><span class="txt">${nome}</span>${id === 'hospedagens' ? '<span class="badge azul" id="bdg-hosp"></span>' : ''}${id === 'agenda' ? '<span class="badge" id="bdg-cheg"></span>' : ''}</button>`).join('')}</div>`).join('');
  $('#telas').innerHTML = Object.entries(TELAS).map(([id, t]) => `<section class="tela" id="tela-${id}">
    <div class="cab"><div class="linha-cab"><div><h2><i class="fa-solid ${t.i}"></i>${t.t}</h2><p>${t.s}</p></div><div class="acoes">${t.a()}</div></div></div>
    <div class="corpo" id="c-${id}"></div></section>`).join('');
}
function irPara(id) {
  if (id === 'apresentacao') { abrirApresentacao(); return; }
  if (!TELAS[id]) id = 'painel';
  S.tela = id;
  document.body.classList.add('animar'); clearTimeout(S._anim); S._anim = setTimeout(() => document.body.classList.remove('animar'), 1300);
  $$('.tela').forEach(t => t.classList.toggle('ativa', t.id === 'tela-' + id));
  $$('[data-tela]').forEach(b => b.classList.toggle('ativo', b.dataset.tela === id));
  try { if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id); } catch (e) {}
  menuMobile(false);
  renderTela();
  const c = $('#c-' + id); if (c) c.scrollTop = 0;
}
function renderTela() {
  if (!S.token) return;
  const el = $('#c-' + S.tela);
  if (el && RENDER[S.tela]) {
    try { RENDER[S.tela](el); if (document.body.classList.contains('animar')) animarNumeros(el); } catch (e) { console.error(e); el.innerHTML = `<div class="card"><div class="vazio-grande"><i class="fa-solid fa-bug"></i><b>Algo deu errado ao montar esta tela</b>${esc(e.message)}</div></div>`; }
  }
  const H = hoje();
  const nh = S.d.estadias.filter(e => e.status === 'Hospedado').length;
  const nc = S.d.estadias.filter(e => e.status === 'Reservada' && dEnt(e) <= H).length;
  const b1 = $('#bdg-hosp'), b2 = $('#bdg-cheg');
  if (b1) { b1.textContent = nh; b1.style.display = nh ? '' : 'none'; }
  if (b2) { b2.textContent = nc; b2.style.display = nc ? '' : 'none'; b2.title = 'Chegadas de hoje'; }
  $('#sb-hotel').textContent = cfg('nomeHotel') || 'Hotel para Cães';
}

/* ---------- Peças reutilizáveis ---------- */
const kpi = (ic, cor, v, l, s, cls) => `<div class="kpi" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}"><div class="ic"><i class="fa-solid ${ic}"></i></div><div style="min-width:0"><div class="v">${v}</div><div class="l">${l}</div>${s ? `<div class="s ${cls || ''}">${s}</div>` : ''}</div></div>`;
const cardH = (ic, cor, tit, sub, dir) => `<div class="card-h" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}"><div class="ic"><i class="fa-solid ${ic}"></i></div><div style="min-width:0"><h3>${tit}</h3>${sub ? `<p>${sub}</p>` : ''}</div>${dir || ''}</div>`;
const chipSt = st => { const s = ST_EST[st] || ST_EST.Reservada; return `<span class="st" style="--c:${s.c};--bg:${s.bg}">${esc(st)}</span>`; };
const chipPag = st => { const s = ST_PAG[st] || ST_PAG['—']; return st === '—' ? '' : `<span class="st" style="--c:${s.c};--bg:${s.bg}">${st}</span>`; };
const vazio = (txt, ic) => `<div class="vazio"><i class="fa-solid ${ic || 'fa-check'}"></i>${txt}</div>`;
function anel(p, cor, tam) {
  tam = tam || 74; const r = tam / 2 - 7, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p));
  return `<svg width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" style="flex-shrink:0"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="var(--linha2)" stroke-width="8"/>
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${cor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c * v / 100} ${c}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>
    <text x="50%" y="53%" text-anchor="middle" dominant-baseline="middle" font-size="${tam / 4.6}" font-weight="800" fill="var(--tx)">${Math.round(p)}%</text></svg>`;
}
function itemEstadia(e, modo) {
  const c = caoDe(e.caoId), p = pacoteDe(e.pacoteId), st = ST_EST[e.status] || ST_EST.Reservada, sp = statusPag(e), t = tutorDe(e.tutorId);
  const H = hoje();
  let acoes = '';
  if (e.status === 'Reservada') acoes = `<button class="ok" title="Fazer check-in" onclick="event.stopPropagation();formCheckin('${e.id}')"><i class="fa-solid fa-right-to-bracket"></i></button>`;
  if (e.status === 'Hospedado') acoes = `<button class="ok" title="Fazer check-out" onclick="event.stopPropagation();formCheckout('${e.id}')"><i class="fa-solid fa-right-from-bracket"></i></button>`;
  if (sp === 'Pendente' || sp === 'Parcial') acoes += `<button title="Registrar pagamento" onclick="event.stopPropagation();formPagamento('${e.id}')"><i class="fa-solid fa-hand-holding-dollar"></i></button>`;
  let quando = `${fDataC(dEnt(e))} → ${fDataC(dSai(e))}`;
  if (modo === 'chegada') quando = dEnt(e) < H ? `<b class="verm">Atrasada desde ${fDataC(dEnt(e))}</b>` : 'Chega hoje' + (t ? ' · ' + esc(t.nome) : '');
  if (modo === 'saida') quando = dSai(e) < H ? `<b class="verm">Saída prevista em ${fDataC(dSai(e))}</b>` : 'Sai hoje até ' + esc(cfg('horaCheckout') || '18:00');
  return `<div class="item" style="--c:${st.hex};cursor:pointer" onclick="detalheEstadia('${e.id}')"><span class="faixa"></span>${avatar(c, '', e.status === 'Hospedado')}
    <div class="ci"><div class="tit">${esc(c ? c.nome : 'Cão removido')} <span class="chip">${esc(e.codigo || '')}</span>${e.baia && e.status === 'Hospedado' ? ` <span class="chip" style="--c:var(--verde);--bg:var(--verdebg)">Baia ${esc(e.baia)}</span>` : ''}</div>
    <div class="meta">${modo ? quando : esc(p ? p.nome : 'Pacote') + ' · ' + quando}</div></div>
    ${modo ? '' : `<div class="so-desk" style="text-align:right"><div class="val">${moeda(e.valorTotal)}</div><div style="margin-top:2px">${chipPag(sp)}</div></div><div class="so-desk" style="width:104px;text-align:center">${chipSt(e.status)}</div>`}
    <div class="acoes-i">${acoes}</div></div>`;
}

/* =========================================================================
 * PAINEL
 * ========================================================================= */
RENDER.painel = el => {
  const H = hoje(), mes = mesDe(H), mAnt = addMes(mes, -1), cap = capacidade();
  const hosp = S.d.estadias.filter(e => e.status === 'Hospedado').sort((a, b) => dSai(a).localeCompare(dSai(b)));
  const cheg = S.d.estadias.filter(e => e.status === 'Reservada' && dEnt(e) <= H).sort((a, b) => dEnt(a).localeCompare(dEnt(b)));
  const sai = hosp.filter(e => dSai(e) <= H);
  const ocup = hosp.length / cap * 100;
  const L = S.d.lancamentos;
  const rec = soma(L.filter(l => l.tipo === 'Receita' && mesDe(l.data) === mes), l => l.valor);
  const recAnt = soma(L.filter(l => l.tipo === 'Receita' && mesDe(l.data) === mAnt && l.data.slice(8, 10) <= H.slice(8, 10)), l => l.valor);
  const desp = soma(L.filter(l => l.tipo === 'Despesa' && mesDe(l.data) === mes && l.status === 'Pago'), l => l.valor);
  const aRec = soma(S.d.estadias.filter(e => e.status !== 'Cancelada'), saldoDe);
  const var_ = recAnt ? (rec - recAnt) / recAnt * 100 : 0;
  const meta = num(cfg('metaReceitaMensal'));
  const hr = new Date().getHours();
  const ola = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  const d = new Date();
  const vencidas = S.d.caes.filter(c => hosp.some(e => e.caoId === c.id) && vacinasVencidas(c).length);

  el.innerHTML = `
  <div class="hero"><div>
      <div class="ola">${ola}!</div>
      <div class="data">${DSEM[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}</div>
      <div class="frase">Hoje o hotel tem <b>${hosp.length} ${hosp.length === 1 ? 'hóspede' : 'hóspedes'}</b> em ${cap} vagas. ${cheg.length ? `São <b>${cheg.length} ${cheg.length === 1 ? 'chegada prevista' : 'chegadas previstas'}</b>` : 'Nenhuma chegada pendente'} e ${sai.length ? `<b>${sai.length} ${sai.length === 1 ? 'saída' : 'saídas'}</b>` : 'nenhuma saída'} para hoje. A receita do mês está em <b>${moeda(rec)}</b>${meta ? ` (${pct(rec / meta * 100)} da meta)` : ''}.${vencidas.length ? ` <b class="verm">${vencidas.length} hóspede(s) com vacina vencida.</b>` : ''}</div>
    </div>
    <div class="anel">${anel(ocup, ocup >= 90 ? '#dc2626' : ocup >= 70 ? '#f59e0b' : '#db2777')}<div class="txt"><b>Ocupação agora</b>${hosp.length} de ${cap} vagas ocupadas</div></div>
  </div>
  <div class="kpis">
    ${kpi('fa-house-chimney', 'verde', hosp.length, 'Hóspedes agora', `${cap - hosp.length} vagas livres`)}
    ${kpi('fa-right-to-bracket', 'azul', cheg.length, 'Chegadas hoje', cheg.filter(e => dEnt(e) < H).length ? cheg.filter(e => dEnt(e) < H).length + ' atrasada(s)' : 'previstas para hoje', cheg.filter(e => dEnt(e) < H).length ? 'down' : '')}
    ${kpi('fa-right-from-bracket', 'rosa', sai.length, 'Saídas hoje', 'até ' + (cfg('horaCheckout') || '18:00'))}
    ${kpi('fa-calendar-check', 'viol', S.d.estadias.filter(e => e.status === 'Reservada' && dEnt(e) > H).length, 'Reservas futuras', 'próximos dias')}
    ${kpi('fa-arrow-trend-up', 'verde', moedaK(rec), 'Receita do mês', recAnt ? (var_ >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(var_)) + ' vs mesmo período' : nomeMes(mes), var_ >= 0 ? 'up' : 'down')}
    ${kpi('fa-arrow-trend-down', 'verm', moedaK(desp), 'Despesas pagas', nomeMes(mes))}
    ${kpi('fa-sack-dollar', rec - desp >= 0 ? 'azul' : 'verm', moedaK(rec - desp), 'Resultado do mês', 'entradas − saídas')}
    ${kpi('fa-hand-holding-dollar', 'ambar', moedaK(aRec), 'A receber', S.d.estadias.filter(e => saldoDe(e) > 0 && e.status !== 'Cancelada').length + ' hospedagens')}
  </div>
  <div class="g g-12" style="align-items:start">
    <div class="g" style="min-width:0">
      <div class="card">${cardH('fa-chart-column', 'azul', 'Entradas e saídas', 'Últimos 12 meses', `<div class="dir"><button class="btn btn-sec btn-p" onclick="irPara('financeiro')">Ver caixa</button></div>`)}<div class="card-c"><div class="grafico"><canvas id="g-fluxo"></canvas></div></div></div>
      <div class="card">${cardH('fa-bed', 'viol', 'Ocupação dos próximos 14 dias', 'Hóspedes por dia, com reservas confirmadas', `<div class="dir"><button class="btn btn-sec btn-p" onclick="irPara('agenda')">Agenda</button></div>`)}<div class="card-c"><div class="grafico baixo"><canvas id="g-ocup"></canvas></div></div></div>
    </div>
    <div class="g" style="min-width:0">
      <div class="card">${cardH('fa-right-to-bracket', 'azul', 'Chegadas', 'Aguardando check-in', `<span class="qt">${cheg.length}</span>`)}<div class="lista">${cheg.slice(0, 6).map(e => itemEstadia(e, 'chegada')).join('') || vazio('Nenhuma chegada pendente para hoje.')}</div></div>
      <div class="card">${cardH('fa-right-from-bracket', 'rosa', 'Saídas', 'Check-out previsto até hoje', `<span class="qt">${sai.length}</span>`)}<div class="lista">${sai.slice(0, 6).map(e => itemEstadia(e, 'saida')).join('') || vazio('Nenhuma saída prevista para hoje.')}</div></div>
      <div class="card">${cardH('fa-chart-pie', 'ambar', 'Pacotes mais vendidos', 'Últimos 90 dias')}<div class="card-c"><div class="grafico baixo"><canvas id="g-pac"></canvas></div></div></div>
    </div>
  </div>
  <div class="card">${cardH('fa-dog', 'verde', 'Hospedados agora', 'Toque em um hóspede para ver a ficha da hospedagem', `<span class="qt">${hosp.length}</span>`)}
    <div class="lista">${hosp.map(e => itemEstadia(e)).join('') || vazio('O hotel está vazio no momento.', 'fa-moon')}</div></div>`;

  const meses = ultimosMeses(12);
  const r = porMes('Receita', meses), dsp = porMes('Despesa', meses);
  grafico('g-fluxo', { type: 'bar', data: { labels: meses.map(mesCurto), datasets: [
    { label: 'Entradas', data: r, backgroundColor: '#db2777', borderRadius: 6, maxBarThickness: 22, order: 2 },
    { label: 'Saídas', data: dsp, backgroundColor: '#fda4af', borderRadius: 6, maxBarThickness: 22, order: 3 },
    { label: 'Resultado', type: 'line', data: r.map((v, i) => v - dsp[i]), borderColor: '#a855f7', backgroundColor: '#a855f7', tension: .35, pointRadius: 3, borderWidth: 2.5, order: 1 }] },
    options: { plugins: { tooltip: tipMoeda, legend: { position: 'bottom' } }, scales: { y: eixoMoeda, x: { grid: { display: false } } } } });
  const dias = Array.from({ length: 14 }, (_, i) => addDias(H, i));
  const oc = dias.map(ocupacaoDia);
  grafico('g-ocup', { type: 'bar', data: { labels: dias.map(x => i0(x)), datasets: [
    { label: 'Hóspedes', data: oc, backgroundColor: oc.map(v => v >= cap ? '#dc2626' : v >= cap * .8 ? '#f59e0b' : '#a855f7'), borderRadius: 6, maxBarThickness: 26,
      datalabels: { display: true, anchor: 'end', align: 'end', color: '#8f6f85', font: { weight: 700, size: 10 } } },
    { label: 'Capacidade', type: 'line', data: dias.map(() => cap), borderColor: '#b99aae', borderDash: [5, 5], pointRadius: 0, borderWidth: 1.5 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: cap + 2, ticks: { precision: 0 } }, x: { grid: { display: false } } }, layout: { padding: { top: 16 } } } });
  const lim = addDias(H, -90), cont = {};
  S.d.estadias.filter(e => e.status !== 'Cancelada' && dEnt(e) >= lim).forEach(e => { const p = pacoteDe(e.pacoteId); const n = p ? p.nome : 'Outro'; cont[n] = (cont[n] || 0) + 1; });
  const top = Object.entries(cont).sort((a, b) => b[1] - a[1]);
  grafico('g-pac', { type: 'doughnut', data: { labels: top.map(x => x[0]), datasets: [{ data: top.map(x => x[1]), backgroundColor: top.map(x => (S.d.pacotes.find(p => p.nome === x[0]) || {}).cor || '#b99aae'), borderWidth: 2, borderColor: getComputedStyle(document.body).getPropertyValue('--card') }] },
    options: { cutout: '62%', plugins: { legend: { position: 'right', labels: { font: { size: 11 } } } } } });
};
const i0 = iso => { const d = dataDe(iso); return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] + ' ' + d.getDate(); };

/* =========================================================================
 * HOSPEDAGENS
 * ========================================================================= */
RENDER.hospedagens = el => {
  const H = hoje(), f = S.f;
  const grupos = {
    agora: ['Hospedados', e => e.status === 'Hospedado', (a, b) => dSai(a).localeCompare(dSai(b))],
    reservas: ['Reservas', e => e.status === 'Reservada', (a, b) => dEnt(a).localeCompare(dEnt(b))],
    finalizadas: ['Finalizadas', e => e.status === 'Finalizada', (a, b) => dSai(b).localeCompare(dSai(a))],
    pendentes: ['A receber', e => e.status !== 'Cancelada' && saldoDe(e) > 0, (a, b) => dEnt(a).localeCompare(dEnt(b))],
    canceladas: ['Canceladas', e => e.status === 'Cancelada', (a, b) => dEnt(b).localeCompare(dEnt(a))],
    todas: ['Todas', () => true, (a, b) => dEnt(b).localeCompare(dEnt(a))]
  };
  const [, filtro, ordem] = grupos[f.hosp] || grupos.agora;
  const q = f.hospBusca.toLowerCase();
  let lista = S.d.estadias.filter(filtro).filter(e => {
    if (!q) return true;
    const c = caoDe(e.caoId), t = tutorDe(e.tutorId);
    return [e.codigo, c && c.nome, c && c.raca, t && t.nome, t && t.telefone].join(' ').toLowerCase().includes(q);
  }).sort(ordem);
  const total = lista.length;
  const limite = S.f.hospLimite || 60;
  const visao = f.hosp === 'agora' ? f.hospVisao : 'lista';
  el.innerHTML = `<div class="card">
    <div class="barra-f">
      <div class="seg">${Object.entries(grupos).map(([k, g]) => `<button class="${f.hosp === k ? 'ativo' : ''}" onclick="S.f.hosp='${k}';S.f.hospLimite=60;renderTela()">${g[0]} <span class="n">${S.d.estadias.filter(g[1]).length}</span></button>`).join('')}</div>
      <div class="busca"><i class="fa-solid fa-magnifying-glass"></i><input id="h-busca" placeholder="Buscar cão, tutor, telefone ou código" value="${esc(f.hospBusca)}"></div>
      ${f.hosp === 'agora' ? `<div class="seg" style="margin-left:auto"><button class="${visao === 'lista' ? 'ativo' : ''}" onclick="S.f.hospVisao='lista';renderTela()"><i class="fa-solid fa-list"></i>Lista</button><button class="${visao === 'baias' ? 'ativo' : ''}" onclick="S.f.hospVisao='baias';renderTela()"><i class="fa-solid fa-border-all"></i>Baias</button></div>` : ''}
    </div>
    ${visao === 'baias' ? mapaBaias(lista) : `<div class="lista">${lista.slice(0, limite).map(e => itemEstadia(e)).join('') || `<div class="vazio-grande"><i class="fa-solid fa-dog"></i><b>Nada por aqui</b>Nenhuma hospedagem neste filtro.</div>`}</div>
    ${total > limite ? `<button class="btn btn-sec" style="width:100%;border-radius:0;border:0;border-top:1px solid var(--linha2)" onclick="S.f.hospLimite=${limite + 60};renderTela()">Mostrar mais (${total - limite} restantes)</button>` : ''}`}
  </div>`;
  const inp = $('#h-busca');
  inp.oninput = () => { S.f.hospBusca = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { renderTela(); const n = $('#h-busca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
};
function mapaBaias(hosp) {
  const cap = capacidade();
  const porBaia = {}; const semBaia = [];
  hosp.forEach(e => { if (e.baia && +e.baia >= 1 && +e.baia <= cap && !porBaia[e.baia]) porBaia[e.baia] = e; else semBaia.push(e); });
  let html = '';
  for (let b = 1; b <= cap; b++) {
    const e = porBaia[String(b)];
    if (e) { const c = caoDe(e.caoId); html += `<button class="baia" onclick="detalheEstadia('${e.id}')"><span class="nb">Baia ${b}</span>${avatar(c, 'g')}<span class="nm">${esc(c ? c.nome : '—')}</span><span class="sd">sai ${fDataC(dSai(e))}</span></button>`; }
    else html += `<button class="baia livre" onclick="formEstadia(null,'checkin',{baia:'${b}'})"><span class="nb">Baia ${b}</span><i class="fa-solid fa-plus"></i><span class="sd">Livre</span></button>`;
  }
  return `<div class="baias">${html}</div>${semBaia.length ? `<div style="padding:0 14px 14px"><div class="aviso"><i class="fa-solid fa-circle-info"></i>${semBaia.length} hóspede(s) sem baia definida: ${semBaia.map(e => `<a href="#" onclick="event.preventDefault();detalheEstadia('${e.id}')">${esc((caoDe(e.caoId) || {}).nome || '')}</a>`).join(', ')}.</div></div>` : ''}`;
}
function baiasLivres(excetoId) {
  const ocupadas = new Set(S.d.estadias.filter(e => e.status === 'Hospedado' && e.id !== excetoId && e.baia).map(e => String(e.baia)));
  return Array.from({ length: capacidade() }, (_, i) => String(i + 1)).filter(b => !ocupadas.has(b));
}

/* ---------- Formulário de reserva / check-in direto ---------- */
function opcoesCaes() {
  return S.d.caes.filter(c => sim(c.ativo) || c.ativo === '' || c.ativo == null).sort((a, b) => a.nome.localeCompare(b.nome))
    .map(c => [c.id, c.nome + (tutorDe(c.tutorId) ? ' — ' + tutorDe(c.tutorId).nome : '')]);
}
function formEstadia(id, modo, pre) {
  const e = id ? JSON.parse(JSON.stringify(S.idx.estadia[id])) : Object.assign({ status: modo === 'checkin' ? 'Hospedado' : 'Reservada', entradaPrevista: hoje(), saidaPrevista: addDias(hoje(), 2), extras: [], desconto: 0 }, pre || {});
  const ehCheckin = !id && modo === 'checkin';
  const pacs = S.d.pacotes.filter(p => sim(p.ativo) && p.categoria !== 'Extra');
  const extras = S.d.pacotes.filter(p => sim(p.ativo) && p.categoria === 'Extra');
  if (!e.pacoteId && pacs[0]) { e.pacoteId = pacs[0].id; }
  const pac0 = pacoteDe(e.pacoteId);
  if (!id) { e.qtd = qtdPadrao(pac0, e.entradaPrevista, e.saidaPrevista); e.valorUnit = pac0 ? pac0.valor : 0; }
  const exSel = Object.fromEntries((e.extras || []).map(x => [x.pacoteId, x]));
  const m = modal({
    titulo: id ? 'Editar hospedagem ' + esc(e.codigo) : ehCheckin ? 'Check-in direto' : 'Nova reserva',
    sub: ehCheckin ? 'Cão chegando agora, sem reserva prévia' : 'Escolha o cão, o pacote e as datas — os valores podem ser ajustados',
    icone: ehCheckin ? 'fa-right-to-bracket' : 'fa-calendar-plus', cor: ehCheckin ? 'verde' : 'azul', tam: 'lg',
    corpo: `<form class="form" id="f-est" onsubmit="return false">
      ${secao('Hóspede e pacote', 'fa-dog')}
      <label class="campo full"><span>Cão *</span><div class="fl"><select name="caoId" required style="flex:1"><option value="">Selecione o cão</option>${opcoesCaes().map(([v, t]) => `<option value="${v}" ${v === e.caoId ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <button type="button" class="btn btn-sec" id="b-novo-cao" title="Cadastrar novo cão"><i class="fa-solid fa-plus"></i><span class="so-desk">Novo cão</span></button></div></label>
      ${campo('Pacote', 'pacoteId', e.pacoteId, { opcoes: pacs.map(p => [p.id, `${p.nome} — ${moeda(p.valor)} ${unidade(p.cobranca)}`]), req: true, full: true })}
      ${campo('Entrada', 'entradaPrevista', dEnt(e) || hoje(), { tipo: 'date', req: true })}
      ${campo('Saída prevista', 'saidaPrevista', (e.saidaPrevista || '').slice(0, 10), { tipo: 'date', req: true })}
      ${secao('Valores (editáveis)', 'fa-tags', 'ambar')}
      ${campo('Quantidade', 'qtd', e.qtd, { tipo: 'number', passo: '1', ajuda: 'Diárias calculadas pelas datas' })}
      ${campo('Valor unitário (R$)', 'valorUnit', e.valorUnit, { tipo: 'number' })}
      <div class="full">${extras.length ? `<div class="campo"><span>Serviços extras</span></div><div class="g" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px">${extras.map(x => `
        <div class="fl" style="border:1px solid var(--linha);border-radius:11px;padding:6px 8px"><label class="fl" style="flex:1;cursor:pointer;font-size:13px;font-weight:600"><input type="checkbox" data-extra="${x.id}" ${exSel[x.id] ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--azul)">${esc(x.nome)}</label>
        <input class="inp-mini" style="width:86px" type="number" step="0.01" data-extra-v="${x.id}" value="${exSel[x.id] ? exSel[x.id].valor : x.valor}"></div>`).join('')}</div>` : ''}</div>
      ${campo('Desconto (R$)', 'desconto', e.desconto || 0, { tipo: 'number' })}
      ${campo('Baia', 'baia', e.baia || '', { opcoes: baiasLivres(e.id).concat(e.baia && !baiasLivres(e.id).includes(String(e.baia)) ? [String(e.baia)] : []).map(b => [b, 'Baia ' + b]), vazio: 'Definir no check-in' })}
      <div class="full"><div class="resumo" id="resumo"></div></div>
      ${!id ? `${secao('Pagamento antecipado (opcional)', 'fa-hand-holding-dollar', 'verde')}${campo('Valor recebido agora (R$)', 'sinal', '', { tipo: 'number', ph: '0,00' })}${campo('Forma de pagamento', 'forma', 'Pix', { opcoes: FORMAS })}` : ''}
      ${ehCheckin ? `${secao('Chegada', 'fa-camera', 'verde')}<div>${caixaFoto('fotoEntradaId', 'Foto da chegada')}</div><div class="form" style="grid-template-columns:1fr;align-content:start">
        ${campo('Peso na chegada (kg)', 'pesoEntrada', (caoDe(e.caoId) || {}).peso || '', { tipo: 'number' })}${campo('Estado na chegada', 'condicaoEntrada', 'Bom estado geral', { opcoes: ['Bom estado geral', 'Com observações', 'Machucado / ferida', 'Com pulgas ou carrapatos', 'Agitado / estressado'] })}${campo('Pertences', 'pertences', '', { ph: 'Coleira, cama, ração...' })}</div>` : ''}
      ${campo('Observações', 'obs', e.obs, { tipo: 'textarea', full: true, ph: 'Cuidados especiais, horários, recados do tutor...' })}
    </form>`,
    rodape: `<button class="btn btn-sec esq" id="b-orc"><i class="fa-solid fa-file-invoice-dollar"></i><span class="so-desk">Orçamento PDF</span></button><button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn ${ehCheckin ? 'btn-verde' : 'btn-pri'}" id="b-salvar"><i class="fa-solid fa-check"></i>${id ? 'Salvar' : ehCheckin ? 'Fazer check-in' : 'Reservar'}</button>`
  });
  ligarFotos(m.el);
  const F = m.q('#f-est');
  const ler = () => {
    const o = { qtd: num(m.val('qtd')), valorUnit: num(m.val('valorUnit')), desconto: num(m.val('desconto')),
      extras: m.qa('[data-extra]').filter(c => c.checked).map(c => { const p = pacoteDe(c.dataset.extra); return { pacoteId: p.id, nome: p.nome, valor: num(m.q(`[data-extra-v="${p.id}"]`).value), qtd: 1 }; }) };
    o.valorTotal = calcTotal(o); return o;
  };
  const resumo = () => {
    const o = ler(), p = pacoteDe(m.val('pacoteId'));
    m.q('#resumo').innerHTML = `<div class="ln"><span>${esc(p ? p.nome : 'Pacote')} — ${o.qtd} × ${moeda(o.valorUnit)}</span><b>${moeda(o.qtd * o.valorUnit)}</b></div>
      ${o.extras.map(x => `<div class="ln"><span>${esc(x.nome)}</span><b>${moeda(x.valor)}</b></div>`).join('')}
      ${o.desconto ? `<div class="ln"><span>Desconto</span><b class="verm">− ${moeda(o.desconto)}</b></div>` : ''}
      <div class="ln tot"><span>Total</span><b>${moeda(o.valorTotal)}</b></div>`;
  };
  const recalcQtd = () => { const p = pacoteDe(m.val('pacoteId')); F.qtd.value = qtdPadrao(p, m.val('entradaPrevista'), m.val('saidaPrevista')); resumo(); };
  F.pacoteId.onchange = () => {
    const p = pacoteDe(F.pacoteId.value); if (!p) return;
    F.valorUnit.value = p.valor;
    if (p.cobranca === 'pacote' && num(p.dias)) F.saidaPrevista.value = addDias(F.entradaPrevista.value, num(p.dias));
    if (p.categoria === 'Day Care') F.saidaPrevista.value = F.entradaPrevista.value;
    recalcQtd();
  };
  F.entradaPrevista.onchange = () => { if (F.saidaPrevista.value < F.entradaPrevista.value) F.saidaPrevista.value = F.entradaPrevista.value; recalcQtd(); };
  F.saidaPrevista.onchange = recalcQtd;
  F.addEventListener('input', ev => { if (!['entradaPrevista', 'saidaPrevista'].includes(ev.target.name)) resumo(); });
  F.addEventListener('change', resumo);
  if (F.caoId && ehCheckin) F.caoId.onchange = () => { const c = caoDe(F.caoId.value); if (c && F.pesoEntrada) F.pesoEntrada.value = c.peso || ''; };
  resumo();
  m.q('#b-novo-cao').onclick = () => formCao(null, c => {
    F.caoId.insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.nome)}${tutorDe(c.tutorId) ? ' — ' + esc(tutorDe(c.tutorId).nome) : ''}</option>`);
    F.caoId.value = c.id;
  });
  m.q('#b-orc').onclick = () => {
    if (!F.caoId.value) return toast('Escolha o cão para montar o orçamento.', 'aviso');
    const o = Object.assign({}, e, ler(), { caoId: F.caoId.value, tutorId: (caoDe(F.caoId.value) || {}).tutorId, pacoteId: F.pacoteId.value, entradaPrevista: F.entradaPrevista.value, saidaPrevista: F.saidaPrevista.value, obs: m.val('obs') });
    gerarPdfDireto('orcamento', { estadia: o });
  };
  m.q('#b-salvar').onclick = async () => {
    if (!F.caoId.value) return toast('Escolha o cão.', 'aviso');
    if (!F.entradaPrevista.value || !F.saidaPrevista.value) return toast('Informe as datas.', 'aviso');
    if (F.saidaPrevista.value < F.entradaPrevista.value) return toast('A saída não pode ser antes da entrada.', 'aviso');
    const c = caoDe(F.caoId.value);
    const o = Object.assign(e, ler(), { caoId: c.id, tutorId: c.tutorId, pacoteId: F.pacoteId.value, entradaPrevista: F.entradaPrevista.value, saidaPrevista: F.saidaPrevista.value, baia: m.val('baia'), obs: m.val('obs') });
    try {
      await comCarga(ehCheckin ? 'Fazendo check-in' : 'Salvando', 'Gravando na planilha...', async () => {
        if (ehCheckin) {
          const fotos = await enviarFotos(m.el, c.nome);
          Object.assign(o, fotos, { entradaReal: agoraIso(), pesoEntrada: m.val('pesoEntrada'), condicaoEntrada: m.val('condicaoEntrada'), pertences: m.val('pertences') });
          if (!o.baia) o.baia = baiasLivres()[0] || '';
        }
        const salvo = await salvar('Estadias', o);
        const sinal = num(m.val('sinal'));
        if (!id && sinal > 0) await salvar('Lancamentos', { data: hoje(), tipo: 'Receita', categoria: categoriaReceita(pacoteDe(o.pacoteId)), descricao: (ehCheckin ? 'Hospedagem ' : 'Sinal da reserva ') + salvo.codigo + ' — ' + c.nome, valor: sinal, status: 'Pago', forma: m.val('forma'), estadiaId: salvo.id });
      });
      m.fechar(); renderTela(); if (!id) festa();
      toast(id ? 'Hospedagem atualizada.' : ehCheckin ? `Check-in de ${c.nome} feito!` : `Reserva de ${c.nome} criada.`);
    } catch (err) { /* aviso já exibido */ }
  };
}

/* ---------- Check-in ---------- */
function formCheckin(id) {
  const e = S.idx.estadia[id], c = caoDe(e.caoId), t = tutorDe(e.tutorId);
  const venc = c ? vacinasVencidas(c) : [];
  const livres = baiasLivres(e.id);
  const m = modal({ titulo: 'Check-in de ' + esc(c ? c.nome : ''), sub: `${esc(e.codigo)} · ${esc((pacoteDe(e.pacoteId) || {}).nome || '')} · até ${fData(e.saidaPrevista)}`, icone: 'fa-right-to-bracket', cor: 'verde', tam: 'lg',
    corpo: `${venc.length ? `<div class="aviso" style="margin-bottom:14px"><i class="fa-solid fa-syringe"></i>Vacina vencida: ${venc.map(v => esc(v.nome) + ' (' + fData(v.validade) + ')').join(', ')}. Confira a carteirinha antes de receber.</div>` : ''}
    <form class="form" onsubmit="return false">
      <div>${caixaFoto('fotoEntradaId', 'Foto da chegada', '', 'Registre como o cão chegou')}</div>
      <div class="form" style="grid-template-columns:1fr;align-content:start">
        ${campo('Data e hora da chegada', 'entradaReal', agoraIso(), { tipo: 'datetime-local' })}
        ${campo('Peso na chegada (kg)', 'pesoEntrada', c ? c.peso : '', { tipo: 'number' })}
        ${campo('Baia', 'baia', e.baia && livres.includes(String(e.baia)) ? e.baia : livres[0] || '', { opcoes: livres.map(b => [b, 'Baia ' + b]), vazio: 'Sem baia' })}
      </div>
      ${campo('Estado na chegada', 'condicaoEntrada', 'Bom estado geral', { opcoes: ['Bom estado geral', 'Com observações', 'Machucado / ferida', 'Com pulgas ou carrapatos', 'Agitado / estressado'] })}
      ${campo('Pertences entregues', 'pertences', e.pertences || '', { ph: 'Coleira, cama, ração, brinquedo...' })}
      ${campo('Observações da chegada', 'obsEntrada', '', { tipo: 'textarea', full: true, ph: 'Recados do tutor, horários de remédio, alimentação...' })}
      ${t ? `<div class="full peq mut"><i class="fa-solid fa-user"></i> Tutor: <b>${esc(t.nome)}</b> · ${esc(t.telefone || '')}${c && c.alergias ? ` · <b class="verm">Alergias: ${esc(c.alergias)}</b>` : ''}${c && c.medicacoes ? ` · Medicação: ${esc(c.medicacoes)}` : ''}</div>` : ''}
    </form>`,
    rodape: `<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-verde" id="b-ok"><i class="fa-solid fa-check"></i>Confirmar chegada</button>` });
  ligarFotos(m.el);
  m.q('#b-ok').onclick = async () => {
    if (!m.q('[data-foto]').dataset.nova && !(await confirmar('Sem foto de chegada', 'Você não registrou a foto de chegada. Deseja continuar mesmo assim?', 'Continuar sem foto', 'azul'))) return;
    try {
      await comCarga('Fazendo check-in', 'Enviando a foto e gravando...', async () => {
        const fotos = await enviarFotos(m.el, c ? c.nome : 'cao');
        const o = Object.assign({}, e, fotos, { status: 'Hospedado', entradaReal: m.val('entradaReal') || agoraIso(), pesoEntrada: m.val('pesoEntrada'), baia: m.val('baia'), condicaoEntrada: m.val('condicaoEntrada'), pertences: m.val('pertences'), obsEntrada: m.val('obsEntrada') });
        await salvar('Estadias', o);
      });
      m.fechar(); renderTela(); festa(); toast(`${c ? c.nome : 'Hóspede'} está hospedado! 🐶`);
    } catch (err) {}
  };
}

/* ---------- Check-out ---------- */
function formCheckout(id) {
  const e = S.idx.estadia[id], c = caoDe(e.caoId), p = pacoteDe(e.pacoteId);
  const agora = agoraIso();
  const m = modal({ titulo: 'Check-out de ' + esc(c ? c.nome : ''), sub: `${esc(e.codigo)} · entrou em ${fDataHora(e.entradaReal || e.entradaPrevista)}`, icone: 'fa-right-from-bracket', cor: 'rosa', tam: 'lg',
    corpo: `<form class="form" onsubmit="return false">
      <div><div class="campo"><span>Como chegou</span></div><div class="foto-rot">${e.fotoEntradaId ? imgFoto(e.fotoEntradaId) : '<i class="fa-solid fa-image" style="font-size:26px"></i>'}<span class="rot ent">Entrada · ${fDataC(dEnt(e))}</span></div></div>
      <div><div class="campo"><span>Como está saindo</span></div>${caixaFoto('fotoSaidaId', 'Foto da saída', '', 'Registre como o cão está saindo')}</div>
      ${campo('Data e hora da saída', 'saidaReal', agora, { tipo: 'datetime-local' })}
      ${campo('Peso na saída (kg)', 'pesoSaida', e.pesoEntrada || (c && c.peso) || '', { tipo: 'number' })}
      ${campo('Estado na saída', 'condicaoSaida', 'Saiu bem', { opcoes: ['Saiu bem', 'Saiu bem, banho tomado', 'Com observações', 'Precisa de atenção veterinária'] })}
      ${campo('Pertences devolvidos', 'pertDev', e.pertences || '', { ph: 'Confira com a lista de entrada' })}
      ${campo('Observações da saída', 'obsSaida', '', { tipo: 'textarea', full: true, ph: 'Como foi a estadia, comportamento, recados para o tutor...' })}
      ${p && p.cobranca === 'diaria' ? `<label class="tg full"><input type="checkbox" name="recalc"> Recalcular diárias pela data real de saída <span class="mut" id="recalc-info" style="margin-left:auto;font-weight:500"></span></label>` : ''}
      ${secao('Acerto financeiro', 'fa-hand-holding-dollar', 'verde')}
      <div class="full"><div class="resumo" id="res-co"></div></div>
      ${campo('Receber agora (R$)', 'receber', saldoDe(e).toFixed(2), { tipo: 'number' })}
      ${campo('Forma de pagamento', 'forma', 'Pix', { opcoes: FORMAS })}
    </form>`,
    rodape: `<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-pri" id="b-ok" style="background:var(--rosa)"><i class="fa-solid fa-flag-checkered"></i>Finalizar hospedagem</button>` });
  ligarFotos(m.el);
  const F = m.q('form');
  const novoTotal = () => {
    if (!F.recalc || !F.recalc.checked) return { qtd: num(e.qtd), total: num(e.valorTotal) };
    const qtd = Math.max(1, difDias(dEnt(e), (F.saidaReal.value || agora).slice(0, 10)));
    return { qtd, total: calcTotal(Object.assign({}, e, { qtd })) };
  };
  const res = () => {
    const n = novoTotal(), pago = pagoDe(e), saldo = Math.max(0, n.total - pago);
    if (m.q('#recalc-info')) m.q('#recalc-info').textContent = `${num(e.qtd)} → ${n.qtd} diária(s)`;
    m.q('#res-co').innerHTML = `<div class="ln"><span>Total da hospedagem</span><b>${moeda(n.total)}</b></div><div class="ln"><span>Já pago</span><b class="verde">${moeda(pago)}</b></div><div class="ln tot"><span>Saldo a receber</span><b>${moeda(saldo)}</b></div>`;
    return saldo;
  };
  F.addEventListener('change', ev => { const s = res(); if (ev.target.name === 'recalc' || ev.target.name === 'saidaReal') F.receber.value = s.toFixed(2); });
  res();
  m.q('#b-ok').onclick = async () => {
    try {
      await comCarga('Finalizando hospedagem', 'Enviando a foto e registrando o pagamento...', async () => {
        const fotos = await enviarFotos(m.el, c ? c.nome : 'cao');
        const n = novoTotal();
        const o = Object.assign({}, e, fotos, { status: 'Finalizada', saidaReal: m.val('saidaReal') || agora, pesoSaida: m.val('pesoSaida'), condicaoSaida: m.val('condicaoSaida'), obsSaida: [m.val('obsSaida'), m.val('pertDev') ? 'Pertences devolvidos: ' + m.val('pertDev') : ''].filter(Boolean).join('\n'), qtd: n.qtd, valorTotal: n.total });
        const itens = [{ entidade: 'Estadias', obj: o }];
        const v = num(m.val('receber'));
        if (v > 0) itens.push({ entidade: 'Lancamentos', obj: { data: (o.saidaReal || hoje()).slice(0, 10), tipo: 'Receita', categoria: categoriaReceita(p), descricao: 'Hospedagem ' + e.codigo + ' — ' + (c ? c.nome : ''), valor: v, status: 'Pago', forma: m.val('forma'), estadiaId: e.id } });
        await salvarVarios(itens);
      });
      m.fechar(); renderTela(); festa(); toast(`Check-out de ${c ? c.nome : 'hóspede'} concluído.`);
      setTimeout(() => detalheEstadia(id), 250);
    } catch (err) {}
  };
}

/* ---------- Pagamento avulso ---------- */
function formPagamento(id) {
  const e = S.idx.estadia[id], c = caoDe(e.caoId);
  const m = modal({ titulo: 'Registrar pagamento', sub: `${esc(e.codigo)} · ${esc(c ? c.nome : '')} · saldo de ${moeda(saldoDe(e))}`, icone: 'fa-hand-holding-dollar', cor: 'verde', tam: 'sm',
    corpo: `<form class="form" style="grid-template-columns:1fr" onsubmit="return false">${campo('Valor (R$)', 'valor', saldoDe(e).toFixed(2), { tipo: 'number', req: true })}${campo('Forma', 'forma', 'Pix', { opcoes: FORMAS })}${campo('Data', 'data', hoje(), { tipo: 'date' })}</form>`,
    rodape: `<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-verde" id="b-ok"><i class="fa-solid fa-check"></i>Registrar</button>` });
  m.q('#b-ok').onclick = async () => {
    const v = num(m.val('valor')); if (v <= 0) return toast('Informe o valor.', 'aviso');
    try {
      await comCarga('Registrando', 'Gravando o pagamento...', () => salvar('Lancamentos', { data: m.val('data'), tipo: 'Receita', categoria: categoriaReceita(pacoteDe(e.pacoteId)), descricao: 'Hospedagem ' + e.codigo + ' — ' + (c ? c.nome : ''), valor: v, status: 'Pago', forma: m.val('forma'), estadiaId: e.id }));
      m.fechar(); renderTela(); toast('Pagamento registrado.');
    } catch (err) {}
  };
}

/* ---------- Ficha da hospedagem ---------- */
function detalheEstadia(id) {
  const e = S.idx.estadia[id]; if (!e) return;
  const c = caoDe(e.caoId), t = tutorDe(e.tutorId), p = pacoteDe(e.pacoteId), sp = statusPag(e);
  const pags = S.d.lancamentos.filter(l => String(l.estadiaId) === String(e.id)).sort((a, b) => a.data.localeCompare(b.data));
  const d = (l, v) => `<div class="det"><span>${l}</span><b>${v || '—'}</b></div>`;
  const acoes = [];
  if (e.status === 'Reservada') acoes.push(`<button class="btn btn-verde" onclick="fecharTopo();formCheckin('${id}')"><i class="fa-solid fa-right-to-bracket"></i>Check-in</button>`);
  if (e.status === 'Hospedado') acoes.push(`<button class="btn btn-pri" style="background:var(--rosa)" onclick="fecharTopo();formCheckout('${id}')"><i class="fa-solid fa-right-from-bracket"></i>Check-out</button>`);
  const m = modal({ titulo: esc(c ? c.nome : 'Hospedagem') + ' · ' + esc(e.codigo), sub: `${esc(p ? p.nome : '')} · ${fData(dEnt(e))} a ${fData(dSai(e))}`, icone: (ST_EST[e.status] || {}).i, cor: { Reservada: 'azul', Hospedado: 'verde', Finalizada: 'viol', Cancelada: 'verm' }[e.status], tam: 'lg',
    corpo: `<div class="fl fl-w" style="margin-bottom:14px">${chipSt(e.status)} ${chipPag(sp)} ${e.baia ? `<span class="chip">Baia ${esc(e.baia)}</span>` : ''}</div>
    <div class="fotos-par"><div class="foto-rot">${e.fotoEntradaId ? imgFoto(e.fotoEntradaId) : '<div class="mut peq" style="text-align:center"><i class="fa-solid fa-camera" style="font-size:22px"></i><br>Sem foto de chegada</div>'}<span class="rot ent">Chegada ${e.entradaReal ? '· ' + fDataHora(e.entradaReal) : ''}</span></div>
      <div class="foto-rot">${e.fotoSaidaId ? imgFoto(e.fotoSaidaId) : '<div class="mut peq" style="text-align:center"><i class="fa-solid fa-camera" style="font-size:22px"></i><br>Sem foto de saída</div>'}<span class="rot sai">Saída ${e.saidaReal ? '· ' + fDataHora(e.saidaReal) : ''}</span></div></div>
    <div class="g g2" style="margin-top:14px;gap:14px">
      <div><div class="campo"><span>Hóspede e tutor</span></div><div class="det-grid">${d('Cão', esc(c ? c.nome + ' (' + (c.raca || 'SRD') + ')' : ''))}${d('Porte', esc(c && c.porte))}${d('Tutor', esc(t && t.nome))}${d('Telefone', esc(t && t.telefone))}${d('Peso entrada', e.pesoEntrada ? esc(e.pesoEntrada) + ' kg' : '')}${d('Peso saída', e.pesoSaida ? esc(e.pesoSaida) + ' kg' : '')}${d('Estado na chegada', esc(e.condicaoEntrada))}${d('Estado na saída', esc(e.condicaoSaida))}</div>
        ${e.pertences ? `<div class="det" style="margin-top:8px"><span>Pertences</span><b>${esc(e.pertences)}</b></div>` : ''}
        ${[e.obs, e.obsEntrada, e.obsSaida].filter(Boolean).length ? `<div class="det" style="margin-top:8px"><span>Observações</span><b style="font-weight:500;white-space:pre-wrap">${esc([e.obs, e.obsEntrada, e.obsSaida].filter(Boolean).join('\n'))}</b></div>` : ''}</div>
      <div><div class="campo"><span>Valores</span></div><div class="resumo">
        <div class="ln"><span>${esc(p ? p.nome : '')} — ${num(e.qtd)} × ${moeda(e.valorUnit)}</span><b>${moeda(num(e.qtd) * num(e.valorUnit))}</b></div>
        ${(e.extras || []).map(x => `<div class="ln"><span>${esc(x.nome)}</span><b>${moeda(x.valor)}</b></div>`).join('')}
        ${num(e.desconto) ? `<div class="ln"><span>Desconto</span><b class="verm">− ${moeda(e.desconto)}</b></div>` : ''}
        <div class="ln"><span>Pago</span><b class="verde">${moeda(pagoDe(e))}</b></div>
        <div class="ln tot"><span>Total · saldo ${moeda(saldoDe(e))}</span><b>${moeda(e.valorTotal)}</b></div></div>
        <div class="campo" style="margin-top:12px"><span>Pagamentos</span></div>
        <div class="tl">${pags.map(l => `<div class="p" style="--c:${l.status === 'Pago' ? 'var(--verde)' : 'var(--ambar)'}"><b>${moeda(l.valor)}</b> · ${esc(l.forma || '')}<div>${fData(l.data)} · ${esc(l.status)}</div></div>`).join('') || '<div class="mut peq">Nenhum pagamento registrado.</div>'}</div>
      </div></div>`,
    rodape: `<div class="esq fl"><button class="btn btn-verm btn-p" id="b-exc" title="Excluir"><i class="fa-solid fa-trash"></i></button>${['Reservada', 'Hospedado'].includes(e.status) ? `<button class="btn btn-sec btn-p" id="b-canc">Cancelar</button>` : ''}</div>
      <button class="btn btn-sec" onclick="gerarPdfDireto('${e.status === 'Reservada' ? 'orcamento' : 'comprovante'}',{estadiaId:'${id}'})"><i class="fa-solid fa-file-pdf"></i><span class="so-desk">${e.status === 'Reservada' ? 'Orçamento' : 'Comprovante'}</span></button>
      ${saldoDe(e) > 0 && e.status !== 'Cancelada' ? `<button class="btn btn-sec" onclick="fecharTopo();formPagamento('${id}')"><i class="fa-solid fa-hand-holding-dollar"></i><span class="so-desk">Pagamento</span></button>` : ''}
      <button class="btn btn-sec" onclick="fecharTopo();formEstadia('${id}')"><i class="fa-solid fa-pen"></i><span class="so-desk">Editar</span></button>${acoes.join('')}` });
  m.q('#b-exc').onclick = async () => {
    if (!(await confirmar('Excluir hospedagem', `Excluir ${esc(e.codigo)} de ${esc(c ? c.nome : '')}? Os pagamentos vinculados continuam no caixa. Esta ação não pode ser desfeita.`, 'Excluir'))) return;
    try { await comCarga('Excluindo', '', () => excluir('Estadias', id)); m.fechar(); renderTela(); toast('Hospedagem excluída.'); } catch (err) {}
  };
  if (m.q('#b-canc')) m.q('#b-canc').onclick = async () => {
    if (!(await confirmar('Cancelar hospedagem', `Marcar ${esc(e.codigo)} como cancelada? Ela deixa de ocupar vaga na agenda.`, 'Cancelar hospedagem'))) return;
    try { await comCarga('Cancelando', '', () => salvar('Estadias', Object.assign({}, e, { status: 'Cancelada' }))); m.fechar(); renderTela(); toast('Hospedagem cancelada.'); } catch (err) {}
  };
}
function fecharTopo() { const f = $$('.modal-fundo').pop(); if (f) f.querySelector('[data-fechar]').click(); }

/* =========================================================================
 * AGENDA
 * ========================================================================= */
RENDER.agenda = el => {
  const mes = S.f.agMes || mesDe(hoje()); S.f.agMes = mes;
  const H = hoje(), cap = capacidade();
  const ini = dataDe(mes + '-01'); const inicioGrade = addDias(mes + '-01', -ini.getDay());
  const dias = Array.from({ length: 42 }, (_, i) => addDias(inicioGrade, i));
  const ativos = S.d.estadias.filter(e => e.status !== 'Cancelada');
  const doMes = dias.filter(d => mesDe(d) === mes);
  const ocs = doMes.map(ocupacaoDia);
  const media = ocs.reduce((a, b) => a + b, 0) / (ocs.length || 1);
  const pico = Math.max(0, ...ocs);
  const cheios = ocs.filter(v => v >= cap).length;
  el.innerHTML = `<div class="kpis">${kpi('fa-bed', 'viol', pct(media / cap * 100), 'Ocupação média', nomeMes(mes))}${kpi('fa-arrow-up-right-dots', 'ambar', pico + ' cães', 'Pico do mês', 'de ' + cap + ' vagas')}
    ${kpi('fa-right-to-bracket', 'verde', ativos.filter(e => mesDe(dEnt(e)) === mes).length, 'Chegadas no mês', '')}${kpi('fa-triangle-exclamation', cheios ? 'verm' : 'azul', cheios, 'Dias lotados', cheios ? 'considere lista de espera' : 'sem lotação')}</div>
  <div class="card">${cardH('fa-calendar-days', 'azul', nomeMes(mes).replace(/^./, x => x.toUpperCase()), 'Toque em um dia para ver chegadas, saídas e hóspedes',
    `<div class="dir"><button class="btn btn-sec btn-p" onclick="S.f.agMes=addMes(S.f.agMes,-1);renderTela()" aria-label="Mês anterior"><i class="fa-solid fa-chevron-left"></i></button><button class="btn btn-sec btn-p" onclick="S.f.agMes=mesDe(hoje());renderTela()">Hoje</button><button class="btn btn-sec btn-p" onclick="S.f.agMes=addMes(S.f.agMes,1);renderTela()" aria-label="Próximo mês"><i class="fa-solid fa-chevron-right"></i></button></div>`)}
    <div class="cal">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<div class="dsem">${x}</div>`).join('')}
    ${dias.map(d => {
      const oc = ocupacaoDia(d), ent = ativos.filter(e => dEnt(e) === d), sai = ativos.filter(e => dSai(e) === d && dSai(e) !== dEnt(e));
      const p = oc / cap * 100, cor = p >= 100 ? '#dc2626' : p >= 80 ? '#f59e0b' : '#a855f7';
      return `<button class="dia ${mesDe(d) !== mes ? 'fora' : ''} ${d === H ? 'hoje' : ''}" onclick="diaAgenda('${d}')">
        <span class="n"><b>${+d.slice(8)}</b>${oc ? `<span class="chip" style="--c:${cor};--bg:transparent">${oc}/${cap}</span>` : ''}</span>
        <span class="ocup"><span style="width:${Math.min(100, p)}%;background:${cor}"></span></span>
        ${ent.slice(0, 2).map(e => `<span class="mini e">↘ ${esc((caoDe(e.caoId) || {}).nome || '')}</span>`).join('')}${ent.length > 2 ? `<span class="mini e">+${ent.length - 2} chegadas</span>` : ''}
        ${sai.slice(0, 2).map(e => `<span class="mini s">↗ ${esc((caoDe(e.caoId) || {}).nome || '')}</span>`).join('')}${sai.length > 2 ? `<span class="mini s">+${sai.length - 2} saídas</span>` : ''}
        <span class="pontos">${ent.length ? '<i style="background:var(--verde)"></i>' : ''}${sai.length ? '<i style="background:var(--rosa)"></i>' : ''}</span></button>`;
    }).join('')}</div>
    <div class="fl fl-w peq mut" style="padding:10px 14px;gap:14px"><span class="fl"><span class="chip" style="--c:var(--verde);--bg:var(--verdebg)">↘ chegada</span></span><span class="fl"><span class="chip" style="--c:var(--rosa);--bg:var(--rosabg)">↗ saída</span></span><span>Barra: lotação do dia (roxo normal, âmbar ≥ 80%, vermelho lotado)</span></div>
  </div>`;
};
function diaAgenda(d) {
  const ativos = S.d.estadias.filter(e => e.status !== 'Cancelada');
  const ent = ativos.filter(e => dEnt(e) === d), sai = ativos.filter(e => dSai(e) === d && dSai(e) !== dEnt(e)), fica = ativos.filter(e => ocupaDia(e, d) && dEnt(e) !== d);
  const dt = dataDe(d);
  const m = modal({ titulo: `${DSEM[dt.getDay()].replace(/^./, x => x.toUpperCase())}, ${fData(d)}`, sub: `${ocupacaoDia(d)} de ${capacidade()} vagas ocupadas`, icone: 'fa-calendar-day', cor: 'viol', tam: 'lg',
    corpo: `<div class="g" style="gap:12px">
      <div class="card">${cardH('fa-right-to-bracket', 'verde', 'Chegadas', '', `<span class="qt">${ent.length}</span>`)}<div class="lista">${ent.map(e => itemEstadia(e)).join('') || vazio('Nenhuma chegada.', 'fa-minus')}</div></div>
      <div class="card">${cardH('fa-right-from-bracket', 'rosa', 'Saídas', '', `<span class="qt">${sai.length}</span>`)}<div class="lista">${sai.map(e => itemEstadia(e)).join('') || vazio('Nenhuma saída.', 'fa-minus')}</div></div>
      <div class="card">${cardH('fa-house-chimney', 'azul', 'Continuam hospedados', '', `<span class="qt">${fica.length}</span>`)}<div class="lista">${fica.map(e => itemEstadia(e)).join('') || vazio('Ninguém.', 'fa-minus')}</div></div></div>`,
    rodape: `<button class="btn btn-sec" data-fechar>Fechar</button><button class="btn btn-pri" onclick="fecharTopo();formEstadia(null,null,{entradaPrevista:'${d}',saidaPrevista:'${addDias(d, 2)}'})"><i class="fa-solid fa-plus"></i>Reservar neste dia</button>` });
  m.el.addEventListener('click', ev => { if (ev.target.closest('.item')) m.fechar(); }, true);
}

/* ---------- Ação rápida (botão + do celular) ---------- */
function acaoRapida() {
  const b = (ic, cor, t, s, fn) => `<button style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}" onclick="fecharTopo();${fn}"><span class="ic"><i class="fa-solid ${ic}"></i></span><b>${t}</b><span>${s}</span></button>`;
  modal({ titulo: 'O que você quer fazer?', icone: 'fa-bolt', tam: 'sm', rodape: false,
    corpo: `<div class="acao-rapida">${b('fa-calendar-plus', 'azul', 'Nova reserva', 'Agendar hospedagem', 'formEstadia()')}${b('fa-right-to-bracket', 'verde', 'Check-in', 'Cão chegando agora', "formEstadia(null,'checkin')")}
      ${b('fa-dog', 'viol', 'Novo cão', 'Cadastrar hóspede', 'formCao()')}${b('fa-wallet', 'ambar', 'Lançamento', 'Entrada ou saída', "formLanc(null,'Despesa')")}
      ${b('fa-calendar-days', 'rosa', 'Agenda', 'Ocupação do mês', "irPara('agenda')")}${b('fa-file-pdf', 'ciano', 'Relatórios', 'Gerar PDF', "irPara('relatorios')")}</div>` });
}

/* =========================================================================
 * PetLove — Cães, Tutores, Pacotes, Entradas e saídas, Orçamento, Previsões, Configurações
 * ========================================================================= */
const VACINAS = ['V8/V10', 'Antirrábica', 'Gripe (tosse dos canis)', 'Giárdia'];

/* =========================== CÃES E TUTORES =========================== */
RENDER.caes = el => {
  const aba = S.f.caesAba, q = S.f.caesBusca.toLowerCase();
  const H = hoje();
  let corpo;
  if (aba === 'caes') {
    const lista = S.d.caes.filter(c => !q || [c.nome, c.raca, c.porte, (tutorDe(c.tutorId) || {}).nome].join(' ').toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome));
    corpo = lista.length ? `<div class="cards-caes">${lista.map(c => {
      const t = tutorDe(c.tutorId), aqui = S.d.estadias.some(e => e.caoId === c.id && e.status === 'Hospedado');
      const prox = S.d.estadias.filter(e => e.caoId === c.id && e.status === 'Reservada').sort((a, b) => dEnt(a).localeCompare(dEnt(b)))[0];
      const venc = vacinasVencidas(c);
      const nNotas = (c.anotacoes || []).length, nFotos = (c.galeria || []).length;
      return `<button class="cao-card card-3d" onclick="perfilCao('${c.id}')">
        <div class="capa">${c.fotoId ? imgFoto(c.fotoId, c.nome) : `<span class="ini">${esc(iniciais(c.nome))}</span>`}
          <div class="marcas">${aqui ? '<span class="chip" style="--c:var(--verde)">No hotel</span>' : ''}${prox ? `<span class="chip" style="--c:var(--azul)">Reserva ${fDataC(dEnt(prox))}</span>` : ''}${venc.length ? '<span class="chip" style="--c:var(--verm)">Vacina vencida</span>' : ''}${c.alergias ? '<span class="chip" style="--c:var(--ambar)">Alergia</span>' : ''}${!sim(c.ativo) && c.ativo ? '<span class="chip">Inativo</span>' : ''}</div>
          <span class="sexo" style="color:${c.sexo === 'F' ? '#ec4899' : '#8b5cf6'}"><i class="fa-solid ${c.sexo === 'F' ? 'fa-venus' : 'fa-mars'}"></i></span></div>
        <div class="cc"><div class="nm">${esc(c.nome)}</div><div class="rc">${esc(c.raca || 'SRD')} · ${esc(c.porte || '')}${c.nascimento ? ' · ' + idade(c.nascimento) : ''}</div>
          <div class="fl peq mut" style="gap:12px"><span><i class="fa-solid fa-note-sticky"></i> ${nNotas} anotaç${nNotas === 1 ? 'ão' : 'ões'}</span><span><i class="fa-solid fa-images"></i> ${nFotos} foto${nFotos === 1 ? '' : 's'}</span></div>
          <div class="tut"><i class="fa-solid fa-user"></i>${esc(t ? t.nome : 'Sem tutor')}${t && t.telefone ? ` · ${esc(t.telefone)}` : ''}</div></div></button>`;
    }).join('')}</div>` : `<div class="vazio-grande"><i class="fa-solid fa-dog"></i><b>Nenhum cão encontrado</b>Cadastre o primeiro hóspede pelo botão “Novo cão”.</div>`;
  } else {
    const lista = S.d.tutores.filter(t => !q || [t.nome, t.telefone, t.email].join(' ').toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome));
    corpo = lista.length ? `<div class="tab-wrap"><table class="tb"><thead><tr><th>Tutor</th><th>Telefone</th><th class="so-desk">E-mail</th><th>Cães</th><th class="num">Hospedagens</th><th class="num">Total gasto</th></tr></thead><tbody>${lista.map(t => {
      const cs = S.d.caes.filter(c => c.tutorId === t.id), es = S.d.estadias.filter(e => e.tutorId === t.id && e.status !== 'Cancelada');
      const gasto = soma(S.d.lancamentos.filter(l => l.tipo === 'Receita' && es.some(e => e.id === l.estadiaId)), l => l.valor);
      return `<tr style="cursor:pointer" onclick="formTutor('${t.id}')"><td><div class="fl"><div class="av" style="width:32px;height:32px;border-radius:10px;font-size:12px;background:${corDe(t.nome, .14)};color:${corDe(t.nome)}">${esc(iniciais(t.nome))}</div><b>${esc(t.nome)}</b></div></td><td class="tnum">${esc(t.telefone || '—')}</td><td class="so-desk mut">${esc(t.email || '—')}</td><td>${cs.map(c => esc(c.nome)).join(', ') || '—'}</td><td class="num">${es.length}</td><td class="num neg">${moeda(gasto)}</td></tr>`;
    }).join('')}</tbody></table></div>` : `<div class="vazio-grande"><i class="fa-solid fa-users"></i><b>Nenhum tutor encontrado</b></div>`;
  }
  el.innerHTML = `<div class="card"><div class="barra-f"><div class="seg"><button class="${aba === 'caes' ? 'ativo' : ''}" onclick="S.f.caesAba='caes';renderTela()"><i class="fa-solid fa-dog"></i>Cães <span class="n">${S.d.caes.length}</span></button><button class="${aba === 'tutores' ? 'ativo' : ''}" onclick="S.f.caesAba='tutores';renderTela()"><i class="fa-solid fa-users"></i>Tutores <span class="n">${S.d.tutores.length}</span></button></div>
    <div class="busca"><i class="fa-solid fa-magnifying-glass"></i><input id="c-busca" placeholder="${aba === 'caes' ? 'Buscar por nome, raça ou tutor' : 'Buscar tutor, telefone ou e-mail'}" value="${esc(S.f.caesBusca)}"></div></div>${corpo}</div>`;
  const inp = $('#c-busca');
  inp.oninput = () => { S.f.caesBusca = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { renderTela(); const n = $('#c-busca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
};

function formCao(id, cb) {
  const c = id ? JSON.parse(JSON.stringify(caoDe(id))) : { porte: 'Médio', sexo: 'M', castrado: 'não', ativo: 'sim', vacinas: [] };
  const vac = Object.fromEntries((c.vacinas || []).map(v => [v.nome, v.validade]));
  const tutores = S.d.tutores.slice().sort((a, b) => a.nome.localeCompare(b.nome));
  const m = modal({ titulo: id ? 'Editar ' + esc(c.nome) : 'Novo cão', sub: 'Ficha do hóspede: dados, saúde e cuidados', icone: 'fa-dog', cor: 'viol', tam: 'lg',
    corpo: `<form class="form" onsubmit="return false">
      <div>${caixaFoto('fotoId', 'Foto de perfil', c.fotoId, 'JPG ou PNG · toque para tirar ou escolher')}</div>
      <div class="form" style="grid-template-columns:1fr 1fr;align-content:start">
        ${campo('Nome', 'nome', c.nome, { req: true, full: true })}${campo('Raça', 'raca', c.raca, { ph: 'SRD', attr: 'list="racas"' })}${campo('Porte', 'porte', c.porte, { opcoes: PORTES })}
        ${campo('Sexo', 'sexo', c.sexo, { opcoes: [['M', 'Macho'], ['F', 'Fêmea']] })}${campo('Nascimento', 'nascimento', c.nascimento, { tipo: 'date' })}
        ${campo('Peso (kg)', 'peso', c.peso, { tipo: 'number' })}<label class="tg" style="align-self:end"><input type="checkbox" name="castrado" ${sim(c.castrado) ? 'checked' : ''}> Castrado</label>
      </div>
      <datalist id="racas">${['SRD (vira-lata)', 'Shih Tzu', 'Poodle', 'Yorkshire', 'Golden Retriever', 'Labrador', 'Bulldog Francês', 'Spitz Alemão', 'Lhasa Apso', 'Pinscher', 'Maltês', 'Border Collie', 'Pastor Alemão', 'Rottweiler', 'Beagle', 'Dachshund', 'Pit Bull', 'Husky Siberiano', 'Chow Chow', 'Pug'].map(r => `<option value="${r}">`).join('')}</datalist>
      ${secao('Tutor', 'fa-user', 'azul')}
      ${campo('Tutor responsável', 'tutorId', c.tutorId || (tutores.length ? '' : '__novo'), { opcoes: [['__novo', '+ Cadastrar novo tutor']].concat(tutores.map(t => [t.id, t.nome + (t.telefone ? ' · ' + t.telefone : '')])), vazio: 'Selecione', full: true })}
      <div class="full form" id="novo-tutor" style="display:none">${campo('Nome do tutor', 'tNome', '', {})}${campo('Telefone / WhatsApp', 'tTel', '', { tipo: 'tel' })}</div>
      ${secao('Saúde e cuidados', 'fa-heart-pulse', 'verm')}
      ${VACINAS.map((v, i) => campo('Validade ' + v, 'vac' + i, vac[v] || '', { tipo: 'date' })).join('')}
      ${campo('Alergias', 'alergias', c.alergias, { ph: 'Ex.: frango, picada de pulga' })}${campo('Medicações', 'medicacoes', c.medicacoes, { ph: 'Nome, dose e horário' })}
      ${campo('Alimentação', 'alimentacao', c.alimentacao, { ph: 'Ração, quantidade e horários' })}${campo('Comportamento', 'comportamento', c.comportamento, { ph: 'Sociável, medroso, não gosta de gatos...' })}
      ${campo('Veterinário de confiança', 'veterinario', c.veterinario, { ph: 'Nome e telefone' })}${campo('Cor / sinais', 'cor', c.cor, { ph: 'Caramelo com mancha branca' })}
      ${campo('Observações', 'obs', c.obs, { tipo: 'textarea', full: true })}
      ${id ? `<label class="tg"><input type="checkbox" name="ativo" ${sim(c.ativo) || !c.ativo ? 'checked' : ''}> Cadastro ativo</label>` : ''}
    </form>`,
    rodape: `<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-pri" id="b-ok"><i class="fa-solid fa-check"></i>Salvar</button>` });
  ligarFotos(m.el);
  const sel = m.q('[name=tutorId]'), nt = m.q('#novo-tutor');
  const ver = () => nt.style.display = sel.value === '__novo' ? 'grid' : 'none';
  sel.onchange = ver; ver();
  m.q('#b-ok').onclick = async () => {
    if (!m.val('nome')) return toast('Informe o nome do cão.', 'aviso');
    if (sel.value === '__novo' && !m.val('tNome')) return toast('Informe o nome do tutor.', 'aviso');
    try {
      const salvo = await comCarga('Salvando', 'Gravando a ficha do cão...', async () => {
        let tutorId = sel.value;
        if (tutorId === '__novo') tutorId = (await salvar('Tutores', { nome: m.val('tNome'), telefone: m.val('tTel') })).id;
        const fotos = await enviarFotos(m.el, m.val('nome'));
        const o = Object.assign(c, fotos, { tutorId, ativo: id ? m.val('ativo') : 'sim', vacinas: VACINAS.map((v, i) => ({ nome: v, validade: m.val('vac' + i) })).filter(v => v.validade) });
        ['nome', 'raca', 'porte', 'sexo', 'nascimento', 'peso', 'alergias', 'medicacoes', 'alimentacao', 'comportamento', 'veterinario', 'cor', 'obs'].forEach(k => o[k] = m.val(k));
        o.castrado = m.val('castrado');
        return salvar('Caes', o);
      });
      m.fechar(); renderTela(); toast(`${salvo.nome} ${id ? 'atualizado' : 'cadastrado'}!`); if (!id) festa();
      if (cb) cb(salvo);
    } catch (err) {}
  };
}

/* =========================================================================
 * PERFIL DO CÃO — organizado por tópicos, com anotações e galeria de fotos
 * ========================================================================= */
const CAT_NOTAS = { Geral: ['fa-note-sticky', 'azul'], 'Saúde': ['fa-heart-pulse', 'verm'], Comportamento: ['fa-face-smile', 'viol'], 'Alimentação': ['fa-bowl-food', 'ambar'], Lembrete: ['fa-bell', 'ciano'] };
const topico = (ic, cor, titulo, inner, dir) => `<div class="topico" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}"><h4><span class="ic"><i class="fa-solid ${ic}"></i></span>${titulo}${dir ? `<span class="dir">${dir}</span>` : ''}</h4>${inner}</div>`;
const lin = (l, v) => `<div class="lin"><span>${l}</span><b>${v === undefined || v === null || v === '' ? '<span class="mut" style="font-weight:600">—</span>' : v}</b></div>`;
function statusVacina(v) {
  const d = difDias(hoje(), v.validade);
  if (d < 0) return ['Vencida há ' + Math.abs(d) + ' dia(s)', 'verm'];
  if (d <= 30) return ['Vence em ' + d + ' dia(s)', 'ambar'];
  return ['Em dia', 'verde'];
}
function notaHtml(n, idCao, compacta) {
  const [ic, cor] = CAT_NOTAS[n.cat] || CAT_NOTAS.Geral;
  return `<div class="nota" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}"><div class="nh"><span class="chip" style="--c:${CORES[cor][0]}"><i class="fa-solid ${ic}"></i> ${esc(n.cat || 'Geral')}</span>${fDataHora(n.data)}
    ${compacta ? '' : `<button title="Excluir anotação" data-exc-nota="${esc(n.id)}"><i class="fa-solid fa-trash-can"></i></button>`}</div><p>${esc(n.texto)}</p></div>`;
}
function fotosDoCao(c) {
  const g = (Array.isArray(c.galeria) ? c.galeria : []).map(f => ({ id: f.id, leg: f.legenda || '', data: f.data, tipo: 'galeria' }));
  const h = [];
  S.d.estadias.filter(e => e.caoId === c.id).sort((a, b) => dEnt(b).localeCompare(dEnt(a))).forEach(e => {
    if (e.fotoEntradaId) h.push({ id: e.fotoEntradaId, leg: 'Chegada · ' + e.codigo + ' · ' + fData(dEnt(e)), tipo: 'hosp' });
    if (e.fotoSaidaId) h.push({ id: e.fotoSaidaId, leg: 'Saída · ' + e.codigo + ' · ' + fData(dSai(e)), tipo: 'hosp' });
  });
  return { g, h };
}
function perfilCao(id, abaInicial) {
  if (!caoDe(id)) return;
  const P = { aba: abaInicial || 'resumo', filtro: 'Todas', cat: 'Geral' };
  const m = modal({ titulo: '', tam: 'lg xl perfil', rodape: false, corpo: '' });
  const corpo = m.q('.modal-c');
  const desenhar = () => {
    const c = caoDe(id); if (!c) return m.fechar();
    const t = tutorDe(c.tutorId);
    const es = S.d.estadias.filter(e => e.caoId === id).sort((a, b) => dEnt(b).localeCompare(dEnt(a)));
    const val = es.filter(e => e.status !== 'Cancelada');
    const gasto = soma(S.d.lancamentos.filter(l => l.tipo === 'Receita' && val.some(e => e.id === l.estadiaId)), l => l.valor);
    const diarias = soma(val.filter(e => e.status !== 'Reservada'), e => Math.max(1, difDias(dEnt(e), dSai(e))));
    const notas = (Array.isArray(c.anotacoes) ? c.anotacoes : []).slice().sort((a, b) => String(b.data).localeCompare(String(a.data)));
    const { g: gal, h: fotosH } = fotosDoCao(c);
    const aqui = es.find(e => e.status === 'Hospedado');
    const venc = vacinasVencidas(c);
    const ultima = val.filter(e => e.status === 'Finalizada')[0];
    const abas = [['resumo', 'fa-paw', 'Resumo'], ['saude', 'fa-heart-pulse', 'Saúde'], ['rotina', 'fa-bowl-food', 'Rotina e comportamento'],
      ['notas', 'fa-note-sticky', 'Anotações', notas.length], ['fotos', 'fa-images', 'Fotos', gal.length + fotosH.length], ['hosp', 'fa-house-chimney', 'Hospedagens', es.length], ['tutor', 'fa-user', 'Tutor']];
    let html = '';
    if (P.aba === 'resumo') {
      html = `<div class="pf-stats">${[['Hospedagens', val.length, 'azul'], ['Diárias', diarias, 'viol'], ['Total pago', moedaK(gasto), 'verde'], ['Última visita', ultima ? fDataC(dSai(ultima)) : '—', 'rosa']]
        .map(([l, v, cor]) => `<div class="pf-stat" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
      <div class="pf-grade" style="margin-top:16px">
        ${topico('fa-id-card', 'azul', 'Informações básicas', lin('Nome', esc(c.nome)) + lin('Raça', esc(c.raca || 'SRD')) + lin('Porte', esc(c.porte)) + lin('Sexo', c.sexo === 'F' ? 'Fêmea' : 'Macho') + lin('Nascimento', c.nascimento ? fData(c.nascimento) + ' · ' + idade(c.nascimento) : '') + lin('Peso', c.peso ? esc(c.peso) + ' kg' : '') + lin('Cor / sinais', esc(c.cor)) + lin('Castrado', sim(c.castrado) ? 'Sim' : 'Não'))}
        ${topico('fa-triangle-exclamation', 'ambar', 'Cuidados importantes', lin('Alergias', c.alergias ? `<span class="verm">${esc(c.alergias)}</span>` : 'Nenhuma') + lin('Medicações', esc(c.medicacoes) || 'Nenhuma') + lin('Alimentação', esc(c.alimentacao)) + lin('Comportamento', esc(c.comportamento)) + lin('Vacinas', venc.length ? `<span class="verm">${venc.length} vencida(s)</span>` : (c.vacinas || []).length ? '<span class="verde">Em dia</span>' : ''))}
        ${topico('fa-note-sticky', 'viol', 'Últimas anotações', notas.length ? `<div style="padding-top:12px">${notas.slice(0, 2).map(n => notaHtml(n, id, true)).join('')}</div>` : '<div class="vazio-t">Nenhuma anotação ainda.</div>', `<button class="btn btn-sec btn-p" data-aba="notas">Ver todas</button>`)}
        ${topico('fa-images', 'rosa', 'Fotos recentes', gal.length ? `<div class="galeria" style="grid-template-columns:repeat(4,minmax(0,1fr))">${gal.slice(-4).reverse().map(f => `<div class="gal-item" data-ver="${esc(f.id)}">${imgFoto(f.id)}</div>`).join('')}</div>` : '<div class="vazio-t">Nenhuma foto na galeria.</div>', `<button class="btn btn-sec btn-p" data-aba="fotos">Galeria</button>`)}
        ${c.obs ? `<div class="full">${topico('fa-comment-dots', 'ciano', 'Observações gerais', `<div class="txt">${esc(c.obs)}</div>`)}</div>` : ''}
      </div>
      <div style="margin-top:16px;display:flex;justify-content:flex-end"><button class="btn btn-verm btn-p" id="pf-exc"><i class="fa-solid fa-trash"></i>Excluir cadastro</button></div>`;
    } else if (P.aba === 'saude') {
      const vac = (c.vacinas || []).slice().sort((a, b) => String(a.validade).localeCompare(String(b.validade)));
      const pesos = val.filter(e => e.pesoEntrada).slice(0, 6);
      html = `<div class="pf-grade">
        ${topico('fa-syringe', 'verde', 'Vacinas', vac.length ? vac.map(v => { const [txt, cor] = statusVacina(v); return `<div class="vac"><span class="nm">${esc(v.nome)}</span><span class="mut peq">${fData(v.validade)}</span><span class="st" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}">${txt}</span></div>`; }).join('') : '<div class="vazio-t">Nenhuma vacina registrada. Use “Editar” para incluir.</div>')}
        ${topico('fa-kit-medical', 'verm', 'Saúde', lin('Alergias', esc(c.alergias) || 'Nenhuma') + lin('Medicações', esc(c.medicacoes) || 'Nenhuma') + lin('Veterinário', esc(c.veterinario)) + lin('Castrado', sim(c.castrado) ? 'Sim' : 'Não') + lin('Peso cadastrado', c.peso ? esc(c.peso) + ' kg' : ''))}
        ${topico('fa-weight-scale', 'azul', 'Peso nas hospedagens', pesos.length ? pesos.map(e => lin(fData(dEnt(e)), esc(e.pesoEntrada) + ' kg' + (e.pesoSaida ? ' → ' + esc(e.pesoSaida) + ' kg' : ''))).join('') : '<div class="vazio-t">Sem registros de peso.</div>')}
        ${topico('fa-notes-medical', 'viol', 'Anotações de saúde', notas.filter(n => n.cat === 'Saúde').length ? `<div style="padding-top:12px">${notas.filter(n => n.cat === 'Saúde').slice(0, 4).map(n => notaHtml(n, id, true)).join('')}</div>` : '<div class="vazio-t">Nenhuma anotação de saúde.</div>')}
      </div>`;
    } else if (P.aba === 'rotina') {
      const ultPert = val.find(e => e.pertences);
      html = `<div class="pf-grade">
        ${topico('fa-bowl-food', 'ambar', 'Alimentação', `<div class="txt">${esc(c.alimentacao) || '<span class="mut">Não informada.</span>'}</div>`)}
        ${topico('fa-face-smile', 'viol', 'Comportamento', `<div class="txt">${esc(c.comportamento) || '<span class="mut">Não informado.</span>'}</div>`)}
        ${topico('fa-suitcase', 'ciano', 'Pertences habituais', `<div class="txt">${ultPert ? esc(ultPert.pertences) + `<div class="mut peq" style="margin-top:4px">na hospedagem ${esc(ultPert.codigo)}</div>` : '<span class="mut">Nenhum registro.</span>'}</div>`)}
        ${topico('fa-comment-dots', 'azul', 'Observações gerais', `<div class="txt">${esc(c.obs) || '<span class="mut">Sem observações.</span>'}</div>`)}
        <div class="full">${topico('fa-lightbulb', 'rosa', 'Anotações de rotina', notas.filter(n => ['Comportamento', 'Alimentação', 'Lembrete'].includes(n.cat)).length ? `<div style="padding-top:12px">${notas.filter(n => ['Comportamento', 'Alimentação', 'Lembrete'].includes(n.cat)).slice(0, 6).map(n => notaHtml(n, id, true)).join('')}</div>` : '<div class="vazio-t">Nenhuma anotação de comportamento, alimentação ou lembrete.</div>')}</div>
      </div>`;
    } else if (P.aba === 'notas') {
      const filtradas = notas.filter(n => P.filtro === 'Todas' || n.cat === P.filtro);
      html = `<div class="pf-grade">
        <div>${topico('fa-pen-to-square', 'azul', 'Nova anotação', `<div class="notas-form"><div class="cat-notas">${Object.entries(CAT_NOTAS).map(([k, [ic, cor]]) => `<button type="button" data-cat="${k}" class="${P.cat === k ? 'ativo' : ''}" style="--c:${CORES[cor][0]};--bg:${CORES[cor][1]}"><i class="fa-solid ${ic}"></i>${k}</button>`).join('')}</div>
          <textarea id="pf-nota" placeholder="Ex.: Comeu bem hoje, brincou com a Luna e dormiu cedo 💕" maxlength="2000"></textarea>
          <button class="btn btn-pri" id="pf-salvar-nota" type="button"><i class="fa-solid fa-heart"></i>Salvar anotação</button></div>`)}</div>
        <div>${topico('fa-list', 'viol', 'Anotações', `<div class="notas-form" style="padding-bottom:4px"><div class="cat-notas">${['Todas'].concat(Object.keys(CAT_NOTAS)).map(k => `<button type="button" data-filtro="${k}" class="${P.filtro === k ? 'ativo' : ''}" style="--c:var(--azul);--bg:var(--azulbg)">${k} <span class="mut">${k === 'Todas' ? notas.length : notas.filter(n => n.cat === k).length}</span></button>`).join('')}</div></div>
          ${filtradas.length ? filtradas.map(n => notaHtml(n, id)).join('') : '<div class="vazio-t">Nenhuma anotação nesta categoria.</div>'}`)}</div>
      </div>`;
    } else if (P.aba === 'fotos') {
      html = `${topico('fa-images', 'rosa', 'Galeria ' + (c.sexo === 'F' ? 'da ' : 'do ') + esc(c.nome), `<div class="galeria">
          <label class="gal-up"><i class="fa-solid fa-cloud-arrow-up"></i><b>Adicionar fotos</b><small>JPG ou PNG · várias de uma vez</small><input type="file" id="pf-up" accept="image/jpeg,image/jpg,image/png,image/webp" multiple></label>
          ${gal.slice().reverse().map(f => `<div class="gal-item" data-ver="${esc(f.id)}" tabindex="0">${imgFoto(f.id)}${f.id === c.fotoId ? '<span class="perfil">Foto de perfil</span>' : ''}${f.leg ? `<span class="leg">${esc(f.leg)}</span>` : ''}
            <div class="ac"><button title="Usar como foto de perfil" data-perfil="${esc(f.id)}"><i class="fa-solid fa-user-check"></i></button><button title="Legenda" data-leg="${esc(f.id)}"><i class="fa-solid fa-pen"></i></button><button title="Remover da galeria" data-tira="${esc(f.id)}"><i class="fa-solid fa-trash-can"></i></button></div></div>`).join('')}
        </div>`, `<span class="peq mut">${gal.length} foto(s)</span>`)}
        <div style="margin-top:16px">${topico('fa-camera', 'viol', 'Fotos das hospedagens', fotosH.length ? `<div class="galeria">${fotosH.map(f => `<div class="gal-item" data-ver="${esc(f.id)}">${imgFoto(f.id)}<span class="leg">${esc(f.leg)}</span></div>`).join('')}</div>` : '<div class="vazio-t">As fotos de chegada e saída aparecem aqui automaticamente.</div>')}</div>`;
    } else if (P.aba === 'hosp') {
      html = topico('fa-house-chimney', 'azul', 'Histórico de hospedagens', `<div class="lista">${es.map(e => itemEstadia(e)).join('') || '<div class="vazio-t">Ainda não se hospedou.</div>'}</div>`, `<button class="btn btn-pri btn-p" id="pf-reservar2"><i class="fa-solid fa-plus"></i>Reservar</button>`);
    } else if (P.aba === 'tutor') {
      const outros = t ? S.d.caes.filter(x => x.tutorId === t.id && x.id !== id) : [];
      const zap = t && t.telefone ? String(t.telefone).replace(/\D/g, '') : '';
      html = `<div class="pf-grade">
        ${topico('fa-user', 'azul', 'Tutor responsável', t ? lin('Nome', esc(t.nome)) + lin('Telefone', esc(t.telefone)) + lin('E-mail', esc(t.email)) + lin('CPF', esc(t.documento)) + lin('Endereço', esc(t.endereco)) + lin('Emergência', esc(t.contatoEmergencia)) : '<div class="vazio-t">Sem tutor vinculado.</div>',
          t ? `<button class="btn btn-sec btn-p" id="pf-ed-tutor"><i class="fa-solid fa-pen"></i>Editar</button>` : '')}
        <div class="g" style="gap:16px">
          ${t ? topico('fa-comments', 'verde', 'Contato rápido', `<div class="notas-form">${zap ? `<a class="btn btn-verde" href="https://wa.me/${zap.length <= 11 ? '55' + zap : zap}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i>WhatsApp · ${esc(t.telefone)}</a>` : ''}${t.email ? `<a class="btn btn-sec" href="mailto:${esc(t.email)}"><i class="fa-solid fa-envelope"></i>${esc(t.email)}</a>` : ''}${!zap && !t.email ? '<span class="mut peq">Sem contatos cadastrados.</span>' : ''}</div>`) : ''}
          ${topico('fa-dog', 'viol', 'Outros cães do tutor', outros.length ? `<div class="notas-form" style="flex-direction:row;flex-wrap:wrap">${outros.map(o => `<button class="btn btn-sec" data-outro="${o.id}">${esc(o.nome)}</button>`).join('')}</div>` : '<div class="vazio-t">Nenhum outro cão.</div>')}
        </div>
      </div>`;
    }
    corpo.innerHTML = `<div class="pf-banner"><button class="fechar" data-fechar aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="pf-topo"><div class="pf-foto" ${c.fotoId ? `data-ver="${esc(c.fotoId)}"` : ''}>${c.fotoId ? imgFoto(c.fotoId, c.nome) : `<span class="ini">${esc(iniciais(c.nome))}</span>`}</div>
        <div class="pf-id"><div class="pf-nome">${esc(c.nome)} <i class="fa-solid ${c.sexo === 'F' ? 'fa-venus' : 'fa-mars'}" style="font-size:18px;color:${c.sexo === 'F' ? '#ec4899' : '#8b5cf6'}"></i></div>
          <div class="pf-sub">${esc(c.raca || 'SRD')} · ${esc(c.porte || '')}${c.nascimento ? ' · ' + idade(c.nascimento) : ''}${t ? ' · tutor ' + esc(t.nome) : ''}</div>
          <div class="pf-chips">${aqui ? `<span class="st" style="--c:var(--verde);--bg:var(--verdebg)">No hotel · baia ${esc(aqui.baia || '—')}</span>` : ''}${venc.length ? '<span class="st" style="--c:var(--verm);--bg:var(--vermbg)">Vacina vencida</span>' : ''}${c.alergias ? '<span class="st" style="--c:var(--ambar);--bg:var(--ambarbg)">Alergia</span>' : ''}${c.medicacoes ? '<span class="st" style="--c:var(--viol);--bg:var(--violbg)">Medicação</span>' : ''}${!sim(c.ativo) && c.ativo ? '<span class="st">Inativo</span>' : ''}</div></div>
        <div class="pf-acoes"><button class="btn btn-sec" id="pf-pdf"><i class="fa-solid fa-file-pdf"></i><span class="so-desk">Ficha PDF</span></button><button class="btn btn-sec" id="pf-editar"><i class="fa-solid fa-pen"></i>Editar</button><button class="btn btn-pri" id="pf-reservar"><i class="fa-solid fa-calendar-plus"></i>Reservar</button></div></div>
      <nav class="pf-abas">${abas.map(([k, ic, txt, n]) => `<button class="${P.aba === k ? 'ativo' : ''}" data-aba="${k}"><i class="fa-solid ${ic}"></i>${txt}${n !== undefined ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</nav>
      <div class="pf-conteudo">${html}</div>`;
    ligar(c, gal.concat(fotosH));
  };
  const salvarCao = async (c, titulo) => { await comCarga(titulo || 'Salvando', 'Gravando na planilha...', () => salvar('Caes', c)); renderTela(); };
  const ligar = (c, todasFotos) => {
    const q = s => corpo.querySelector(s), qa = s => Array.from(corpo.querySelectorAll(s));
    qa('[data-aba]').forEach(b => b.onclick = () => { P.aba = b.dataset.aba; desenhar(); const a = corpo.querySelector('.pf-abas'); if (a && corpo.parentElement.scrollTop > a.offsetTop) corpo.parentElement.scrollTop = a.offsetTop; });
    qa('[data-ver]').forEach(el => el.onclick = ev => { if (ev.target.closest('.ac')) return; const lista = todasFotos.length ? todasFotos : [{ id: el.dataset.ver, leg: c.nome }]; const i = Math.max(0, lista.findIndex(f => f.id === el.dataset.ver)); abrirLightbox(lista.map(f => ({ src: fotoSrc(f.id, 1600), id: f.id, leg: f.leg || c.nome })), i); });
    q('#pf-editar').onclick = () => formCao(id, () => desenhar());
    q('#pf-reservar').onclick = () => { m.fechar(); formEstadia(null, null, { caoId: id }); };
    if (q('#pf-reservar2')) q('#pf-reservar2').onclick = q('#pf-reservar').onclick;
    q('#pf-pdf').onclick = () => { m.fechar(); gerarPdfDireto('ficha', { caoId: id }); };
    if (q('#pf-ed-tutor')) q('#pf-ed-tutor').onclick = () => formTutor(c.tutorId, () => desenhar());
    qa('[data-outro]').forEach(b => b.onclick = () => { m.fechar(); perfilCao(b.dataset.outro); });
    if (q('#pf-exc')) q('#pf-exc').onclick = async () => {
      if (S.d.estadias.some(e => e.caoId === id)) return toast('Este cão tem hospedagens. Desative o cadastro em “Editar” em vez de excluir.', 'aviso');
      if (!(await confirmar('Excluir cão', `Excluir a ficha de ${esc(c.nome)}? Esta ação não pode ser desfeita.`, 'Excluir'))) return;
      try { await comCarga('Excluindo', '', () => excluir('Caes', id)); m.fechar(); renderTela(); toast('Cadastro excluído.'); } catch (err) {}
    };
    // Anotações
    qa('[data-cat]').forEach(b => b.onclick = () => { P.cat = b.dataset.cat; qa('[data-cat]').forEach(x => x.classList.toggle('ativo', x === b)); });
    qa('[data-filtro]').forEach(b => b.onclick = () => { P.filtro = b.dataset.filtro; desenhar(); });
    if (q('#pf-salvar-nota')) q('#pf-salvar-nota').onclick = async ev => {
      const texto = q('#pf-nota').value.trim();
      if (!texto) return toast('Escreva a anotação.', 'aviso');
      const novo = JSON.parse(JSON.stringify(c));
      novo.anotacoes = [{ id: uid(), data: agoraIso(), cat: P.cat, texto }].concat(Array.isArray(c.anotacoes) ? c.anotacoes : []);
      try { await salvarCao(novo, 'Salvando anotação'); festa(ev); toast('Anotação salva.'); desenhar(); } catch (e) {}
    };
    qa('[data-exc-nota]').forEach(b => b.onclick = async () => {
      if (!(await confirmar('Excluir anotação', 'Excluir esta anotação?', 'Excluir'))) return;
      const novo = JSON.parse(JSON.stringify(c));
      novo.anotacoes = (novo.anotacoes || []).filter(n => n.id !== b.dataset.excNota);
      try { await salvarCao(novo); toast('Anotação excluída.'); desenhar(); } catch (e) {}
    });
    // Galeria
    if (q('#pf-up')) q('#pf-up').onchange = async ev => {
      const arqs = Array.from(ev.target.files || []).filter(f => /^image\/(jpe?g|png|webp)$/i.test(f.type));
      if (!arqs.length) return toast('Escolha imagens JPG ou PNG.', 'aviso');
      const novo = JSON.parse(JSON.stringify(c));
      novo.galeria = Array.isArray(novo.galeria) ? novo.galeria : [];
      try {
        await comCarga('Enviando fotos', '', async () => {
          for (let i = 0; i < arqs.length; i++) {
            $('#carr-desc').textContent = `Foto ${i + 1} de ${arqs.length}...`;
            const url = await comprimir(arqs[i], 1600, .85);
            const r = await chamar('foto', { base64: url, nome: (c.nome || 'cao') + '_galeria_' + hoje() + '_' + (i + 1) });
            S.fotoCache[r.id] = url;
            novo.galeria.push({ id: r.id, data: agoraIso(), legenda: '' });
          }
          if (!novo.fotoId && novo.galeria[0]) novo.fotoId = novo.galeria[0].id;
          await salvar('Caes', novo);
        });
        renderTela(); festa(); toast(arqs.length + ' foto(s) adicionada(s) à galeria!'); desenhar();
      } catch (e) {}
    };
    qa('[data-perfil]').forEach(b => b.onclick = async () => { const novo = Object.assign({}, c, { fotoId: b.dataset.perfil }); try { await salvarCao(novo); toast('Foto de perfil atualizada.'); desenhar(); } catch (e) {} });
    qa('[data-tira]').forEach(b => b.onclick = async () => {
      if (!(await confirmar('Remover foto', 'Remover esta foto da galeria? (O arquivo continua no seu Google Drive.)', 'Remover'))) return;
      const novo = JSON.parse(JSON.stringify(c));
      novo.galeria = (novo.galeria || []).filter(f => f.id !== b.dataset.tira);
      if (novo.fotoId === b.dataset.tira) novo.fotoId = novo.galeria.length ? novo.galeria[novo.galeria.length - 1].id : '';
      try { await salvarCao(novo); toast('Foto removida.'); desenhar(); } catch (e) {}
    });
    qa('[data-leg]').forEach(b => b.onclick = () => {
      const f = (c.galeria || []).find(x => x.id === b.dataset.leg);
      const mm = modal({ titulo: 'Legenda da foto', icone: 'fa-pen', tam: 'sm', corpo: `<div class="form" style="grid-template-columns:1fr">${campo('Legenda', 'leg', f ? f.legenda : '', { ph: 'Ex.: Brincando no jardim' })}</div>`,
        rodape: '<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-pri" id="lg-ok">Salvar</button>' });
      mm.q('#lg-ok').onclick = async () => { const novo = JSON.parse(JSON.stringify(c)); (novo.galeria || []).forEach(x => { if (x.id === b.dataset.leg) x.legenda = mm.val('leg'); }); try { await salvarCao(novo); mm.fechar(); desenhar(); } catch (e) {} };
    });
  };
  desenhar();
}
const detalheCao = id => perfilCao(id);

/* ---------- Visualizador de fotos ---------- */
const LB = { lista: [], i: 0 };
function abrirLightbox(lista, i) { LB.lista = lista; LB.i = i || 0; $('#lightbox').classList.remove('oculto'); lbMostrar(); }
function lbMostrar() {
  const f = LB.lista[LB.i]; if (!f) return;
  const img = $('#lb-img'); img.src = f.src; img.dataset.fid = f.id || ''; delete img.dataset.tentou; img.onerror = () => fotoFalhou(img);
  $('#lb-leg').textContent = (f.leg || '') + (LB.lista.length > 1 ? `  ·  ${LB.i + 1} de ${LB.lista.length}` : '');
  $$('#lightbox .lb-n').forEach(b => b.style.display = LB.lista.length > 1 ? '' : 'none');
}
function lbIr(d) { LB.i = (LB.i + d + LB.lista.length) % LB.lista.length; lbMostrar(); }
function fecharLightbox() { $('#lightbox').classList.add('oculto'); }
document.addEventListener('keydown', ev => {
  if ($('#lightbox').classList.contains('oculto')) return;
  if (ev.key === 'Escape') { fecharLightbox(); ev.stopImmediatePropagation(); }
  if (ev.key === 'ArrowRight') lbIr(1);
  if (ev.key === 'ArrowLeft') lbIr(-1);
}, true);

function formTutor(id, cb) {
  const t = id ? Object.assign({}, tutorDe(id)) : {};
  const cs = id ? S.d.caes.filter(c => c.tutorId === id) : [];
  const m = modal({ titulo: id ? esc(t.nome) : 'Novo tutor', sub: id ? 'Dados de contato do tutor' : 'Cadastre o responsável pelo cão', icone: 'fa-user', cor: 'azul',
    corpo: `<form class="form" onsubmit="return false">${campo('Nome completo', 'nome', t.nome, { req: true, full: true })}${campo('Telefone / WhatsApp', 'telefone', t.telefone, { tipo: 'tel' })}${campo('E-mail', 'email', t.email, { tipo: 'email' })}
      ${campo('CPF', 'documento', t.documento)}${campo('Contato de emergência', 'contatoEmergencia', t.contatoEmergencia, { ph: 'Nome e telefone' })}${campo('Endereço', 'endereco', t.endereco, { full: true })}${campo('Observações', 'obs', t.obs, { tipo: 'textarea', full: true })}
      ${cs.length ? `<div class="full"><div class="campo"><span>Cães</span></div><div class="fl fl-w">${cs.map(c => `<button type="button" class="chip" style="padding:4px 10px;font-size:12px" onclick="fecharTopo();detalheCao('${c.id}')">${esc(c.nome)}</button>`).join('')}</div></div>` : ''}</form>`,
    rodape: `${id ? '<button class="btn btn-verm btn-p esq" id="b-exc"><i class="fa-solid fa-trash"></i></button>' : ''}<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-pri" id="b-ok"><i class="fa-solid fa-check"></i>Salvar</button>` });
  m.q('#b-ok').onclick = async () => {
    if (!m.val('nome')) return toast('Informe o nome.', 'aviso');
    ['nome', 'telefone', 'email', 'documento', 'contatoEmergencia', 'endereco', 'obs'].forEach(k => t[k] = m.val(k));
    try { const s = await comCarga('Salvando', '', () => salvar('Tutores', t)); m.fechar(); renderTela(); toast('Tutor salvo.'); if (cb) cb(s); } catch (err) {}
  };
  if (m.q('#b-exc')) m.q('#b-exc').onclick = async () => {
    if (cs.length) return toast('Este tutor tem cães cadastrados. Transfira ou exclua os cães antes.', 'aviso');
    if (!(await confirmar('Excluir tutor', `Excluir ${esc(t.nome)}?`, 'Excluir'))) return;
    try { await comCarga('Excluindo', '', () => excluir('Tutores', id)); m.fechar(); renderTela(); toast('Tutor excluído.'); } catch (err) {}
  };
}

/* =============================== PACOTES =============================== */
RENDER.pacotes = el => {
  const cat = S.f.pacCat, cats = ['Todas', 'Hospedagem', 'Day Care', 'Extra'];
  const lim = addDias(hoje(), -90);
  const lista = S.d.pacotes.filter(p => cat === 'Todas' || p.categoria === cat).sort((a, b) => (sim(b.ativo) - sim(a.ativo)) || cats.indexOf(a.categoria) - cats.indexOf(b.categoria) || num(a.valor) - num(b.valor));
  const vendas = id => {
    const es = S.d.estadias.filter(e => e.status !== 'Cancelada' && dEnt(e) >= lim && (e.pacoteId === id || (e.extras || []).some(x => x.pacoteId === id)));
    return [es.length, soma(es, e => e.pacoteId === id ? num(e.qtd) * num(e.valorUnit) : soma((e.extras || []).filter(x => x.pacoteId === id), x => x.valor))];
  };
  el.innerHTML = `<div class="card"><div class="barra-f"><div class="seg">${cats.map(c => `<button class="${cat === c ? 'ativo' : ''}" onclick="S.f.pacCat='${c}';renderTela()">${c} <span class="n">${c === 'Todas' ? S.d.pacotes.length : S.d.pacotes.filter(p => p.categoria === c).length}</span></button>`).join('')}</div>
    <span class="peq mut" style="margin-left:auto"><i class="fa-solid fa-pen" style="font-size:10px"></i> Toque no preço para editar direto no cartão</span></div>
    <div style="padding:14px"><div class="pacotes">${lista.map(p => { const [n, r] = vendas(p.id); return `
      <div class="pac card-3d ${sim(p.ativo) ? '' : 'inativo'}" style="--c:${esc(p.cor || '#db2777')}">
        <div class="topo-p"><div class="fl entre"><span class="cat">${esc(p.categoria)}</span>${sim(p.ativo) ? '' : '<span class="chip">Inativo</span>'}</div><h3>${esc(p.nome)}</h3>
          <div class="preco"><span class="rs">R$</span><span class="vl celula-ed" contenteditable="true" inputmode="decimal" spellcheck="false" data-pac="${p.id}" title="Clique para editar o valor">${num(p.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span class="un">${unidade(p.cobranca)}${p.cobranca === 'pacote' && num(p.dias) ? ' · ' + num(p.dias) + ' dias' : ''}</span></div></div>
        <div class="desc">${esc(p.descricao || '')}</div>
        <div class="rod"><i class="fa-solid fa-chart-simple"></i>${n} venda(s) · ${moedaK(r)} em 90 dias<div class="acoes-i" style="margin-left:auto"><button title="${sim(p.ativo) ? 'Desativar' : 'Ativar'}" onclick="alternarPacote('${p.id}')"><i class="fa-solid ${sim(p.ativo) ? 'fa-eye-slash' : 'fa-eye'}"></i></button><button title="Editar" onclick="formPacote('${p.id}')"><i class="fa-solid fa-pen"></i></button></div></div>
      </div>`; }).join('') || '<div class="vazio-grande"><i class="fa-solid fa-tags"></i><b>Nenhum pacote</b>Crie o primeiro pelo botão “Novo pacote”.</div>'}</div></div></div>`;
  $$('[data-pac]', el).forEach(sp => {
    sp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); sp.blur(); } if (ev.key === 'Escape') { sp.textContent = num(pacoteDe(sp.dataset.pac).valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); sp.blur(); } });
    sp.addEventListener('focus', () => { const r = document.createRange(); r.selectNodeContents(sp); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    sp.addEventListener('blur', async () => {
      const p = pacoteDe(sp.dataset.pac);
      const v = num(sp.textContent.replace(/\./g, '').replace(',', '.'));
      if (!(v >= 0) || v === num(p.valor)) { sp.textContent = num(p.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); return; }
      try { await salvar('Pacotes', Object.assign({}, p, { valor: v })); toast(`${p.nome}: novo valor ${moeda(v)}.`); renderTela(); } catch (e) { toast(e.message, 'erro'); renderTela(); }
    });
  });
};
async function alternarPacote(id) {
  const p = pacoteDe(id);
  try { await comCarga('Salvando', '', () => salvar('Pacotes', Object.assign({}, p, { ativo: sim(p.ativo) ? 'não' : 'sim' }))); renderTela(); toast(sim(p.ativo) ? 'Pacote desativado.' : 'Pacote ativado.'); } catch (e) {}
}
function formPacote(id) {
  const p = id ? Object.assign({}, pacoteDe(id)) : { categoria: 'Hospedagem', cobranca: 'diaria', cor: PALETA[S.d.pacotes.length % PALETA.length], ativo: 'sim', dias: 1 };
  const m = modal({ titulo: id ? 'Editar pacote' : 'Novo pacote', sub: 'O valor pode ser alterado a qualquer momento; hospedagens já feitas mantêm o valor combinado', icone: 'fa-tags', cor: 'ambar',
    corpo: `<form class="form" onsubmit="return false">${campo('Nome do pacote', 'nome', p.nome, { req: true, full: true, ph: 'Ex.: Diária Premium' })}
      ${campo('Categoria', 'categoria', p.categoria, { opcoes: ['Hospedagem', 'Day Care', 'Extra'] })}${campo('Forma de cobrança', 'cobranca', p.cobranca, { opcoes: [['diaria', 'Por diária'], ['pacote', 'Pacote fechado'], ['unico', 'Por serviço (valor único)']] })}
      ${campo('Valor (R$)', 'valor', p.valor, { tipo: 'number', req: true })}${campo('Dias incluídos', 'dias', p.dias, { tipo: 'number', passo: '1', ajuda: 'Para pacotes fechados (ex.: 7)' })}
      ${campo('Descrição / o que inclui', 'descricao', p.descricao, { tipo: 'textarea', full: true })}
      <label class="campo"><span>Cor</span><input type="color" name="cor" value="${esc(p.cor || '#db2777')}" style="padding:4px;height:40px"></label>
      <label class="tg" style="align-self:end"><input type="checkbox" name="ativo" ${sim(p.ativo) ? 'checked' : ''}> Disponível para venda</label></form>`,
    rodape: `${id ? '<button class="btn btn-verm btn-p esq" id="b-exc"><i class="fa-solid fa-trash"></i></button>' : ''}<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-pri" id="b-ok"><i class="fa-solid fa-check"></i>Salvar</button>` });
  m.q('#b-ok').onclick = async () => {
    if (!m.val('nome')) return toast('Informe o nome.', 'aviso');
    ['nome', 'categoria', 'cobranca', 'descricao', 'cor', 'ativo'].forEach(k => p[k] = m.val(k));
    p.valor = num(m.val('valor')); p.dias = num(m.val('dias'));
    try { await comCarga('Salvando', '', () => salvar('Pacotes', p)); m.fechar(); renderTela(); toast('Pacote salvo.'); } catch (e) {}
  };
  if (m.q('#b-exc')) m.q('#b-exc').onclick = async () => {
    if (S.d.estadias.some(e => e.pacoteId === id)) return toast('Já existem hospedagens com este pacote. Desative-o em vez de excluir.', 'aviso');
    if (!(await confirmar('Excluir pacote', `Excluir “${esc(p.nome)}”?`, 'Excluir'))) return;
    try { await comCarga('Excluindo', '', () => excluir('Pacotes', id)); m.fechar(); renderTela(); toast('Pacote excluído.'); } catch (e) {}
  };
}
function reajustarPrecos() {
  const m = modal({ titulo: 'Reajustar preços', sub: 'Aplica um percentual sobre os valores atuais', icone: 'fa-percent', cor: 'ambar',
    corpo: `<form class="form" onsubmit="return false">${campo('Reajuste (%)', 'pct', '5', { tipo: 'number', ajuda: 'Use valor negativo para reduzir' })}${campo('Aplicar em', 'cat', 'Todas', { opcoes: ['Todas', 'Hospedagem', 'Day Care', 'Extra'] })}
      <label class="tg full"><input type="checkbox" name="arred" checked> Arredondar para o real mais próximo</label><div class="full" id="prev-r"></div></form>`,
    rodape: `<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-ambar" id="b-ok"><i class="fa-solid fa-check"></i>Aplicar reajuste</button>` });
  const calc = () => {
    const k = 1 + num(m.val('pct')) / 100, cat = m.val('cat'), arr = m.val('arred') === 'sim';
    return S.d.pacotes.filter(p => sim(p.ativo) && (cat === 'Todas' || p.categoria === cat)).map(p => { let v = num(p.valor) * k; v = arr ? Math.round(v) : Math.round(v * 100) / 100; return [p, v]; });
  };
  const prev = () => { m.q('#prev-r').innerHTML = `<div class="resumo">${calc().map(([p, v]) => `<div class="ln"><span>${esc(p.nome)}</span><b>${moeda(p.valor)} → <span class="azul">${moeda(v)}</span></b></div>`).join('')}</div>`; };
  m.q('form').addEventListener('input', prev); m.q('form').addEventListener('change', prev); prev();
  m.q('#b-ok').onclick = async () => {
    const itens = calc().map(([p, v]) => ({ entidade: 'Pacotes', obj: Object.assign({}, p, { valor: v }) }));
    if (!itens.length) return;
    try { await comCarga('Reajustando', itens.length + ' pacote(s)', () => salvarVarios(itens)); m.fechar(); renderTela(); toast('Preços reajustados.'); } catch (e) {}
  };
}

/* ========================== ENTRADAS E SAÍDAS ========================== */
const navMes = (chave) => `<div class="fl"><button class="btn btn-sec btn-p" onclick="S.f.${chave}=addMes(S.f.${chave},-1);renderTela()" aria-label="Mês anterior"><i class="fa-solid fa-chevron-left"></i></button><b style="min-width:132px;text-align:center;font-size:13px">${nomeMes(S.f[chave]).replace(/^./, x => x.toUpperCase())}</b><button class="btn btn-sec btn-p" onclick="S.f.${chave}=addMes(S.f.${chave},1);renderTela()" aria-label="Próximo mês"><i class="fa-solid fa-chevron-right"></i></button></div>`;
RENDER.financeiro = el => {
  S.f.finMes = S.f.finMes || mesDe(hoje());
  const mes = S.f.finMes, mAnt = addMes(mes, -1), tipo = S.f.finTipo, q = S.f.finBusca.toLowerCase();
  const doMes = S.d.lancamentos.filter(l => mesDe(l.data) === mes);
  const ent = soma(doMes.filter(l => l.tipo === 'Receita' && l.status === 'Pago'), l => l.valor);
  const sai = soma(doMes.filter(l => l.tipo === 'Despesa' && l.status === 'Pago'), l => l.valor);
  const corte = mes === mesDe(hoje()) ? hoje().slice(8, 10) : '31';
  const entA = soma(S.d.lancamentos.filter(l => mesDe(l.data) === mAnt && l.data.slice(8, 10) <= corte && l.tipo === 'Receita' && l.status === 'Pago'), l => l.valor);
  const pendD = doMes.filter(l => l.tipo === 'Despesa' && l.status !== 'Pago');
  const aRec = S.d.estadias.filter(e => e.status !== 'Cancelada' && saldoDe(e) > 0).sort((a, b) => dEnt(a).localeCompare(dEnt(b)));
  const lista = doMes.filter(l => tipo === 'Todos' || l.tipo === tipo).filter(l => !q || [l.descricao, l.categoria, l.forma].join(' ').toLowerCase().includes(q)).sort((a, b) => b.data.localeCompare(a.data));
  const v = entA ? (ent - entA) / entA * 100 : 0;
  el.innerHTML = `<div class="kpis">${kpi('fa-arrow-trend-up', 'verde', moedaK(ent), 'Entradas recebidas', entA ? (v >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(v)) + ' vs mesmo período do mês anterior' : '', v >= 0 ? 'up' : 'down')}${kpi('fa-arrow-trend-down', 'verm', moedaK(sai), 'Saídas pagas', pendD.length ? pendD.length + ' conta(s) a pagar: ' + moeda(soma(pendD, l => l.valor)) : 'nenhuma pendente')}
    ${kpi('fa-scale-balanced', ent - sai >= 0 ? 'azul' : 'verm', moedaK(ent - sai), 'Saldo do mês', ent ? 'margem ' + pct((ent - sai) / ent * 100) : '')}${kpi('fa-hand-holding-dollar', 'ambar', moedaK(soma(aRec, saldoDe)), 'A receber de clientes', aRec.length + ' hospedagem(ns)')}</div>
  <div class="g g3">
    <div class="card">${cardH('fa-chart-pie', 'verm', 'Saídas por categoria', nomeMes(mes))}<div class="card-c"><div class="grafico baixo"><canvas id="g-desp"></canvas></div></div></div>
    <div class="card">${cardH('fa-chart-bar', 'verde', 'Entradas por categoria', nomeMes(mes))}<div class="card-c"><div class="grafico baixo"><canvas id="g-rec"></canvas></div></div></div>
    <div class="card">${cardH('fa-hand-holding-dollar', 'ambar', 'A receber', 'Saldos de hospedagens', `<span class="qt">${aRec.length}</span>`)}<div class="lista" style="max-height:232px;overflow:auto">${aRec.map(e => { const c = caoDe(e.caoId); return `<div class="item" style="--c:var(--ambar)"><span class="faixa"></span><div class="ci"><div class="tit">${esc(c ? c.nome : '')} <span class="chip">${esc(e.codigo)}</span></div><div class="meta">${esc(e.status)} · ${fDataC(dEnt(e))} → ${fDataC(dSai(e))}</div></div><div class="val">${moeda(saldoDe(e))}</div><div class="acoes-i"><button class="ok" title="Receber" onclick="formPagamento('${e.id}')"><i class="fa-solid fa-check"></i></button></div></div>`; }).join('') || vazio('Nenhum valor em aberto.')}</div></div>
  </div>
  <div class="card"><div class="barra-f">${navMes('finMes')}<div class="seg">${['Todos', 'Receita', 'Despesa'].map(t => `<button class="${tipo === t ? 'ativo' : ''}" onclick="S.f.finTipo='${t}';renderTela()">${{ Todos: 'Todos', Receita: 'Entradas', Despesa: 'Saídas' }[t]}</button>`).join('')}</div>
    <div class="busca"><i class="fa-solid fa-magnifying-glass"></i><input id="f-busca" placeholder="Buscar lançamento" value="${esc(S.f.finBusca)}"></div></div>
    <div class="lista">${lista.map(l => { const r = l.tipo === 'Receita'; return `<div class="item" style="--c:${r ? 'var(--verde)' : 'var(--verm)'}"><span class="faixa"></span>
      <div class="av" style="width:36px;height:36px;border-radius:11px;font-size:13px;background:${r ? 'var(--verdebg)' : 'var(--vermbg)'};color:${r ? 'var(--verde)' : 'var(--verm)'}"><i class="fa-solid ${r ? 'fa-arrow-down' : 'fa-arrow-up'}"></i></div>
      <div class="ci"><div class="tit" style="font-weight:600">${esc(l.descricao || l.categoria)}</div><div class="meta">${esc(l.categoria)} · ${fData(l.data)}${l.forma ? ' · ' + esc(l.forma) : ''}</div></div>
      <button onclick="alternarPago('${l.id}')" title="Alternar pago/pendente">${chipPag(l.status === 'Pago' ? 'Pago' : 'Pendente')}</button>
      <div class="val ${r ? 'verde' : 'verm'}" style="min-width:96px">${r ? '+' : '−'} ${moeda(l.valor)}</div>
      <div class="acoes-i"><button title="Editar" onclick="formLanc('${l.id}')"><i class="fa-solid fa-pen"></i></button><button class="x" title="Excluir" onclick="excluirLanc('${l.id}')"><i class="fa-solid fa-trash"></i></button></div></div>`; }).join('') || `<div class="vazio-grande"><i class="fa-solid fa-receipt"></i><b>Nenhum lançamento</b>Nada registrado neste mês com esse filtro.</div>`}</div>
    ${lista.length ? `<div class="fl entre" style="padding:12px 16px;border-top:1px solid var(--linha);background:var(--campo);font-size:13px"><span class="mut">${lista.length} lançamento(s)</span><b>Saldo da lista: <span class="${soma(lista, l => (l.tipo === 'Receita' ? 1 : -1) * num(l.valor)) >= 0 ? 'verde' : 'verm'}">${moeda(soma(lista, l => (l.tipo === 'Receita' ? 1 : -1) * num(l.valor)))}</span></b></div>` : ''}
  </div>`;
  const inp = $('#f-busca');
  inp.oninput = () => { S.f.finBusca = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { renderTela(); const n = $('#f-busca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  const agrupar = t => { const g = {}; doMes.filter(l => l.tipo === t).forEach(l => g[l.categoria] = (g[l.categoria] || 0) + num(l.valor)); return Object.entries(g).sort((a, b) => b[1] - a[1]); };
  const dp = agrupar('Despesa'), rc = agrupar('Receita');
  grafico('g-desp', { type: 'doughnut', data: { labels: dp.map(x => x[0]), datasets: [{ data: dp.map(x => x[1]), backgroundColor: PALETA.slice().reverse().concat(PALETA), borderWidth: 2, borderColor: getComputedStyle(document.body).getPropertyValue('--card') }] },
    options: { cutout: '60%', plugins: { legend: { position: 'right', labels: { font: { size: 10.5 } } }, tooltip: { callbacks: { label: c => ' ' + c.label + ': ' + moeda(c.parsed) } } } } });
  grafico('g-rec', { type: 'bar', data: { labels: rc.map(x => x[0]), datasets: [{ label: 'Entradas', data: rc.map(x => x[1]), backgroundColor: '#059669', borderRadius: 6, maxBarThickness: 22,
    datalabels: { display: true, anchor: 'end', align: 'end', formatter: v => moedaK(v), color: '#8f6f85', font: { size: 10, weight: 700 } } }] },
    options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: tipMoeda }, scales: { x: Object.assign({ grace: '25%' }, eixoMoeda), y: { grid: { display: false } } } } });
};
async function alternarPago(id) {
  const l = S.d.lancamentos.find(x => x.id === id);
  try { await salvar('Lancamentos', Object.assign({}, l, { status: l.status === 'Pago' ? 'Pendente' : 'Pago' })); renderTela(); } catch (e) { toast(e.message, 'erro'); }
}
async function excluirLanc(id) {
  const l = S.d.lancamentos.find(x => x.id === id);
  if (!(await confirmar('Excluir lançamento', `Excluir “${esc(l.descricao || l.categoria)}” de ${moeda(l.valor)}?`, 'Excluir'))) return;
  try { await comCarga('Excluindo', '', () => excluir('Lancamentos', id)); renderTela(); toast('Lançamento excluído.'); } catch (e) {}
}
function formLanc(id, tipo) {
  const l = id ? Object.assign({}, S.d.lancamentos.find(x => x.id === id)) : { tipo: tipo || 'Despesa', data: hoje(), status: 'Pago', forma: 'Pix' };
  const m = modal({ titulo: id ? 'Editar lançamento' : l.tipo === 'Receita' ? 'Nova entrada' : 'Nova saída', sub: 'Registro no fluxo de caixa', icone: l.tipo === 'Receita' ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down', cor: l.tipo === 'Receita' ? 'verde' : 'verm',
    corpo: `<form class="form" onsubmit="return false">${campo('Tipo', 'tipo', l.tipo, { opcoes: [['Receita', 'Entrada (receita)'], ['Despesa', 'Saída (despesa)']] })}${campo('Categoria', 'categoria', l.categoria, { opcoes: CATEGORIAS[l.tipo] })}
      ${campo('Descrição', 'descricao', l.descricao, { full: true, ph: 'Ex.: Compra de ração, conta de luz...' })}${campo('Valor (R$)', 'valor', l.valor, { tipo: 'number', req: true })}${campo('Data', 'data', l.data, { tipo: 'date' })}
      ${campo('Situação', 'status', l.status, { opcoes: [['Pago', 'Pago / recebido'], ['Pendente', 'A pagar / a receber']] })}${campo('Forma', 'forma', l.forma, { opcoes: FORMAS, vazio: '—' })}
      ${!id ? `<label class="tg full"><input type="checkbox" name="repetir"> Repetir nos próximos meses <input name="vezes" type="number" value="3" min="1" max="24" class="inp-mini" style="width:70px;margin-left:auto"> meses</label>` : ''}</form>`,
    rodape: `<button class="btn btn-sec" data-fechar>Cancelar</button><button class="btn btn-pri" id="b-ok"><i class="fa-solid fa-check"></i>Salvar</button>` });
  const F = m.q('form');
  F.tipo.onchange = () => { F.categoria.innerHTML = CATEGORIAS[F.tipo.value].map(c => `<option>${c}</option>`).join(''); };
  m.q('#b-ok').onclick = async () => {
    const v = num(m.val('valor')); if (v <= 0) return toast('Informe o valor.', 'aviso');
    ['tipo', 'categoria', 'descricao', 'data', 'status', 'forma'].forEach(k => l[k] = m.val(k)); l.valor = v;
    const itens = [{ entidade: 'Lancamentos', obj: l }];
    if (!id && m.val('repetir') === 'sim') for (let i = 1; i <= Math.min(24, num(m.val('vezes'))); i++) {
      const dt = addMes(mesDe(l.data), i) + '-' + l.data.slice(8, 10);
      itens.push({ entidade: 'Lancamentos', obj: Object.assign({}, l, { id: '', data: dt, status: 'Pendente' }) });
    }
    try { await comCarga('Salvando', '', () => salvarVarios(itens)); m.fechar(); renderTela(); toast(itens.length > 1 ? itens.length + ' lançamentos criados.' : 'Lançamento salvo.'); } catch (e) {}
  };
}

/* ============================== ORÇAMENTO ============================== */
function orcLinhas(mes) {
  const lin = [];
  ['Receita', 'Despesa'].forEach(tipo => {
    const cats = new Set(CATEGORIAS[tipo]);
    S.d.orcamento.filter(o => o.mes === mes && o.tipo === tipo).forEach(o => cats.add(o.categoria));
    S.d.lancamentos.filter(l => mesDe(l.data) === mes && l.tipo === tipo).forEach(l => cats.add(l.categoria));
    cats.forEach(cat => {
      const o = S.d.orcamento.find(x => x.mes === mes && x.tipo === tipo && x.categoria === cat);
      lin.push({ tipo, cat, prev: o ? num(o.valorPrevisto) : 0, real: soma(S.d.lancamentos.filter(l => mesDe(l.data) === mes && l.tipo === tipo && l.categoria === cat), l => l.valor), o });
    });
  });
  return lin;
}
RENDER.orcamento = el => {
  S.f.orcMes = S.f.orcMes || mesDe(hoje());
  const mes = S.f.orcMes, lin = orcLinhas(mes);
  const tot = (t, k) => soma(lin.filter(l => l.tipo === t), l => l[k]);
  const rp = tot('Receita', 'prev'), rr = tot('Receita', 'real'), dp = tot('Despesa', 'prev'), dr = tot('Despesa', 'real');
  const passou = lin.filter(l => l.tipo === 'Despesa' && l.prev > 0 && l.real > l.prev);
  const tabela = tipo => {
    const L = lin.filter(l => l.tipo === tipo && (l.prev || l.real || CATEGORIAS[tipo].includes(l.cat)));
    const ehR = tipo === 'Receita';
    return `<div class="tab-wrap"><table class="tb"><thead><tr><th>Categoria</th><th class="num">Previsto</th><th class="num">Realizado</th><th style="width:28%" class="so-desk">Execução</th><th class="num">Diferença</th></tr></thead><tbody>${L.map(l => {
      const p = l.prev ? l.real / l.prev * 100 : (l.real ? 100 : 0), dif = l.real - l.prev;
      const cor = ehR ? (p >= 100 ? '#059669' : p >= 70 ? '#db2777' : '#f59e0b') : (p > 100 ? '#dc2626' : p >= 85 ? '#f59e0b' : '#059669');
      return `<tr><td><b style="font-weight:600">${esc(l.cat)}</b></td><td class="num"><input class="inp-mini" type="number" step="0.01" inputmode="decimal" value="${l.prev || ''}" placeholder="0,00" data-orc="${esc(tipo)}|${esc(l.cat)}"></td><td class="num">${moeda(l.real)}</td>
        <td class="so-desk"><div class="fl"><div class="trilho" style="flex:1;--c:${cor}"><span style="width:${Math.min(100, p)}%"></span></div><span class="peq tnum" style="width:42px;text-align:right;color:${cor};font-weight:700">${l.prev ? pct(p) : '—'}</span></div></td>
        <td class="num" style="color:${(ehR ? dif >= 0 : dif <= 0) ? 'var(--verde)' : 'var(--verm)'};font-weight:700">${dif >= 0 ? '+' : '−'} ${moeda(Math.abs(dif))}</td></tr>`;
    }).join('')}</tbody><tfoot><tr><td>Total</td><td class="num">${moeda(tot(tipo, 'prev'))}</td><td class="num">${moeda(tot(tipo, 'real'))}</td><td class="so-desk"></td><td class="num">${moeda(tot(tipo, 'real') - tot(tipo, 'prev'))}</td></tr></tfoot></table></div>`;
  };
  el.innerHTML = `<div class="card"><div class="barra-f">${navMes('orcMes')}<span class="peq mut" style="margin-left:auto">Digite o valor previsto em cada categoria — salva automaticamente. O realizado vem dos lançamentos do mês.</span></div></div>
  <div class="kpis">${kpi('fa-arrow-trend-up', 'verde', moedaK(rr), 'Receita realizada', 'de ' + moeda(rp) + ' previstos (' + (rp ? pct(rr / rp * 100) : '—') + ')')}${kpi('fa-arrow-trend-down', 'verm', moedaK(dr), 'Despesa realizada', 'de ' + moeda(dp) + ' previstos (' + (dp ? pct(dr / dp * 100) : '—') + ')')}
    ${kpi('fa-scale-balanced', 'azul', moedaK(rr - dr), 'Resultado realizado', 'previsto: ' + moeda(rp - dp))}${kpi('fa-triangle-exclamation', passou.length ? 'verm' : 'verde', passou.length, 'Categorias estouradas', passou.length ? passou.map(l => l.cat).slice(0, 2).join(', ') : 'tudo dentro do orçamento')}</div>
  <div class="card">${cardH('fa-chart-column', 'azul', 'Previsto × realizado', 'Despesas por categoria')}<div class="card-c"><div class="grafico"><canvas id="g-orc"></canvas></div></div></div>
  <div class="g g2" style="align-items:start"><div class="card">${cardH('fa-arrow-trend-up', 'verde', 'Receitas', 'Quanto espera receber')}${tabela('Receita')}</div><div class="card">${cardH('fa-arrow-trend-down', 'verm', 'Despesas', 'Quanto planeja gastar')}${tabela('Despesa')}</div></div>`;
  $$('[data-orc]', el).forEach(inp => inp.addEventListener('change', () => { const [t, c] = inp.dataset.orc.split('|'); orcSalvar(mes, t, c, num(inp.value)); }));
  const D = lin.filter(l => l.tipo === 'Despesa' && (l.prev || l.real));
  grafico('g-orc', { type: 'bar', data: { labels: D.map(l => l.cat.length > 16 ? l.cat.slice(0, 15) + '…' : l.cat), datasets: [
    { label: 'Previsto', data: D.map(l => l.prev), backgroundColor: '#ecd0e0', borderRadius: 5, maxBarThickness: 20 },
    { label: 'Realizado', data: D.map(l => l.real), backgroundColor: D.map(l => l.prev && l.real > l.prev ? '#dc2626' : '#db2777'), borderRadius: 5, maxBarThickness: 20 }] },
    options: { plugins: { tooltip: tipMoeda, legend: { position: 'bottom' } }, scales: { y: eixoMoeda, x: { grid: { display: false } } } } });
};
async function orcSalvar(mes, tipo, cat, valor) {
  const o = S.d.orcamento.find(x => x.mes === mes && x.tipo === tipo && x.categoria === cat);
  try { await salvar('Orcamento', Object.assign(o ? Object.assign({}, o) : { mes, tipo, categoria: cat }, { valorPrevisto: valor })); toast(`Orçamento de ${cat}: ${moeda(valor)}.`); renderTela(); } catch (e) { toast(e.message, 'erro'); }
}
async function orcAplicar(valores, origem) {
  const mes = S.f.orcMes;
  const itens = valores.filter(v => v.valor > 0).map(v => { const o = S.d.orcamento.find(x => x.mes === mes && x.tipo === v.tipo && x.categoria === v.cat); return { entidade: 'Orcamento', obj: Object.assign(o ? Object.assign({}, o) : { mes, tipo: v.tipo, categoria: v.cat }, { valorPrevisto: Math.round(v.valor) }) }; });
  if (!itens.length) return toast('Não há valores para ' + origem + '.', 'aviso');
  if (!(await confirmar('Preencher orçamento', `Substituir os valores previstos de ${nomeMes(mes)} (${itens.length} categorias) usando ${origem}?`, 'Preencher', 'azul'))) return;
  try { await comCarga('Salvando orçamento', '', () => salvarVarios(itens)); renderTela(); toast('Orçamento preenchido.'); } catch (e) {}
}
function orcCopiar() { const ant = addMes(S.f.orcMes, -1); orcAplicar(S.d.orcamento.filter(o => o.mes === ant).map(o => ({ tipo: o.tipo, cat: o.categoria, valor: num(o.valorPrevisto) })), 'o mês anterior'); }
function orcMedia() {
  const ms = [1, 2, 3].map(i => addMes(S.f.orcMes, -i)), v = [];
  ['Receita', 'Despesa'].forEach(t => CATEGORIAS[t].forEach(cat => v.push({ tipo: t, cat, valor: soma(S.d.lancamentos.filter(l => l.tipo === t && l.categoria === cat && ms.includes(mesDe(l.data))), l => l.valor) / 3 })));
  orcAplicar(v, 'a média dos últimos 3 meses');
}

/* ============================== PREVISÕES ============================== */
function calcPrevisoes() {
  const H = hoje(), mes = mesDe(H), cap = capacidade();
  const hist = ultimosMeses(12, addMes(mes, -1));
  const r = porMes('Receita', hist), d = porMes('Despesa', hist);
  const base = r.slice(-6), n = base.length, xm = (n - 1) / 2, ym = base.reduce((a, b) => a + b, 0) / n;
  let nu = 0, de = 0; base.forEach((y, x) => { nu += (x - xm) * (y - ym); de += (x - xm) ** 2; });
  const incl = de ? nu / de : 0, inter = ym - incl * xm;
  const futuros = [0, 1, 2, 3].map(i => addMes(mes, i));
  const tend = futuros.map((m, i) => Math.max(0, inter + incl * (n + i)));
  const ativos = S.d.estadias.filter(e => e.status === 'Reservada' || e.status === 'Hospedado');
  const confirm = futuros.map(m => soma(ativos.filter(e => mesDe(dSai(e)) === m), saldoDe));
  const realizadoMes = soma(S.d.lancamentos.filter(l => l.tipo === 'Receita' && mesDe(l.data) === mes && l.status === 'Pago'), l => l.valor);
  const confirmMes = soma(ativos.filter(e => mesDe(dSai(e)) <= mes), saldoDe);
  const diaHoje = +H.slice(8), diasMes = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate();
  const ritmo = realizadoMes / Math.max(1, diaHoje) * diasMes;
  const frac = diaHoje / diasMes;
  const fechamento = Math.max(realizadoMes + confirmMes, frac * ritmo + (1 - frac) * tend[0]);
  const prev = futuros.map((m, i) => i === 0 ? fechamento : Math.max(tend[i], confirm[i]));
  const despMedia = d.slice(-3).reduce((a, b) => a + b, 0) / 3;
  const dias30 = Array.from({ length: 30 }, (_, i) => addDias(H, i));
  const oc30 = dias30.map(ocupacaoDia);
  const fin90 = S.d.estadias.filter(e => e.status === 'Finalizada' && dSai(e) >= addDias(H, -90));
  const ano = S.d.estadias.filter(e => dEnt(e) >= addDias(H, -365));
  const porTutor = {}; S.d.estadias.filter(e => e.status !== 'Cancelada').forEach(e => porTutor[e.tutorId] = (porTutor[e.tutorId] || 0) + 1);
  const tutoresAt = Object.keys(porTutor).length;
  const melhorI = r.indexOf(Math.max(...r));
  return { hist, r, d, futuros, tend, confirm, prev, despMedia, dias30, oc30, cap, fechamento, realizadoMes, confirmMes, incl,
    ticket: fin90.length ? soma(fin90, e => e.valorTotal) / fin90.length : 0,
    permanencia: fin90.length ? soma(fin90, e => Math.max(1, difDias(dEnt(e), dSai(e)))) / fin90.length : 0,
    cancel: ano.length ? ano.filter(e => e.status === 'Cancelada').length / ano.length * 100 : 0,
    recorrencia: tutoresAt ? Object.values(porTutor).filter(v => v > 1).length / tutoresAt * 100 : 0,
    melhor: hist[melhorI], melhorV: r[melhorI] };
}
function gauge(p, cor) {
  const v = Math.max(0, Math.min(1, p / 100)), R = 80, cx = 100, cy = 92;
  const a = Math.PI * (1 - v), x = cx + R * Math.cos(a), y = cy - R * Math.sin(a);
  return `<svg viewBox="0 0 200 104" width="100%"><path d="M20 92 A80 80 0 0 1 180 92" fill="none" stroke="var(--linha2)" stroke-width="16" stroke-linecap="round"/>
    ${v > 0 ? `<path d="M20 92 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${cor}" stroke-width="16" stroke-linecap="round"/>` : ''}</svg>`;
}
RENDER.previsoes = el => {
  const P = calcPrevisoes(), meta = num(cfg('metaReceitaMensal'));
  const pm = meta ? P.fechamento / meta * 100 : 0;
  const ocMed = P.oc30.reduce((a, b) => a + b, 0) / 30 / P.cap * 100;
  const altos = P.dias30.filter((d, i) => P.oc30[i] >= P.cap * .8);
  const saldo3 = soma([1, 2, 3].map(i => P.prev[i] - P.despMedia));
  el.innerHTML = `<div class="kpis">${kpi('fa-flag-checkered', 'azul', moedaK(P.fechamento), 'Fechamento previsto do mês', 'realizado ' + moedaK(P.realizadoMes) + ' + a receber')}
    ${kpi('fa-calendar-plus', 'viol', moedaK(P.prev[1]), 'Receita prevista · ' + mesCurto(P.futuros[1]), moedaK(P.confirm[1]) + ' já reservados')}
    ${kpi('fa-bed', 'ambar', pct(ocMed), 'Ocupação média · 30 dias', altos.length + ' dia(s) acima de 80%')}
    ${kpi('fa-piggy-bank', saldo3 >= 0 ? 'verde' : 'verm', moedaK(saldo3), 'Saldo projetado · 3 meses', 'despesa média ' + moedaK(P.despMedia) + '/mês')}</div>
  <div class="prev-nota"><i class="fa-solid fa-circle-info"></i><div><b>Como a previsão é feita:</b> a tendência é uma reta ajustada à receita dos últimos 6 meses (${P.incl >= 0 ? 'crescendo' : 'caindo'} cerca de ${moeda(Math.abs(P.incl))} por mês). Para cada mês futuro usamos o maior valor entre a tendência e o que já está reservado. As despesas projetadas são a média dos últimos 3 meses.</div></div>
  <div class="g g-12" style="align-items:start">
    <div class="card">${cardH('fa-chart-line', 'azul', 'Receita: histórico e projeção', '12 meses realizados + 4 meses previstos')}<div class="card-c"><div class="grafico alto"><canvas id="g-prev"></canvas></div></div></div>
    <div class="card">${cardH('fa-bullseye', 'verde', 'Meta do mês', meta ? 'Meta de ' + moeda(meta) + ' (ajuste em Configurações)' : 'Defina a meta em Configurações')}<div class="card-c">
      <div class="meta-gauge">${gauge(pm, pm >= 100 ? '#059669' : pm >= 75 ? '#db2777' : '#f59e0b')}<div class="valor"><b>${meta ? pct(pm) : '—'}</b><span>da meta, se a previsão se confirmar</span></div></div>
      <div class="resumo" style="margin-top:12px"><div class="ln"><span>Já recebido</span><b>${moeda(P.realizadoMes)}</b></div><div class="ln"><span>A receber de hospedagens do mês</span><b>${moeda(P.confirmMes)}</b></div><div class="ln tot"><span>Fechamento previsto</span><b>${moeda(P.fechamento)}</b></div></div>
      <div class="peq mut" style="margin-top:10px">${meta ? (P.fechamento >= meta ? '<b class="verde">No ritmo para bater a meta.</b>' : `Faltam <b>${moeda(meta - P.fechamento)}</b> — cerca de ${Math.ceil((meta - P.fechamento) / Math.max(1, P.ticket))} hospedagem(ns) a mais no ticket médio.`) : ''}</div></div></div>
  </div>
  <div class="g g-12" style="align-items:start">
    <div class="card">${cardH('fa-bed', 'viol', 'Ocupação prevista · próximos 30 dias', 'Com base nas reservas e hóspedes atuais')}<div class="card-c"><div class="grafico"><canvas id="g-oc30"></canvas></div></div></div>
    <div class="card">${cardH('fa-lightbulb', 'ambar', 'Indicadores do negócio')}<div class="lista">
      ${[['fa-receipt', 'Ticket médio (90 dias)', moeda(P.ticket)], ['fa-moon', 'Permanência média', P.permanencia.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' diárias'], ['fa-rotate', 'Clientes que voltaram', pct(P.recorrencia)], ['fa-ban', 'Cancelamentos (12 meses)', pct(P.cancel)], ['fa-trophy', 'Melhor mês', P.melhor ? nomeMes(P.melhor) + ' · ' + moedaK(P.melhorV) : '—'], ['fa-triangle-exclamation', 'Dias com lotação ≥ 80%', altos.length ? altos.slice(0, 4).map(fDataC).join(', ') + (altos.length > 4 ? '…' : '') : 'nenhum']]
        .map(([i, l, v]) => `<div class="item"><i class="fa-solid ${i} mut" style="width:18px;text-align:center"></i><div class="ci"><div class="meta" style="font-size:12.5px;color:var(--tx2)">${l}</div></div><div class="val" style="font-size:13px">${v}</div></div>`).join('')}</div></div>
  </div>`;
  const lab = P.hist.concat(P.futuros).map(mesCurto), nh = P.hist.length;
  grafico('g-prev', { type: 'bar', data: { labels: lab, datasets: [
    { label: 'Receita realizada', data: P.r.concat(P.futuros.map(() => null)), backgroundColor: '#db2777', borderRadius: 5, maxBarThickness: 22, order: 3 },
    { label: 'Já reservado', data: P.hist.map(() => null).concat(P.futuros.map((m, i) => i === 0 ? P.realizadoMes + P.confirmMes : P.confirm[i])), backgroundColor: 'rgba(168,85,247,.35)', borderColor: '#a855f7', borderWidth: 1.5, borderRadius: 5, maxBarThickness: 22, order: 3 },
    { label: 'Previsão', type: 'line', data: P.hist.map((m, i) => i === nh - 1 ? P.r[i] : null).concat(P.prev), borderColor: '#f43f5e', backgroundColor: '#f43f5e', borderDash: [6, 5], pointRadius: 4, tension: .3, borderWidth: 2.5, order: 1, spanGaps: true },
    { label: 'Despesas', type: 'line', data: P.d.concat(P.futuros.map(() => P.despMedia)), borderColor: '#b99aae', backgroundColor: '#b99aae', pointRadius: 0, tension: .3, borderWidth: 1.5, order: 2 }] },
    options: { plugins: { tooltip: tipMoeda, legend: { position: 'bottom' } }, scales: { y: eixoMoeda, x: { grid: { display: false } } } } });
  grafico('g-oc30', { type: 'bar', data: { labels: P.dias30.map(fDataC), datasets: [
    { label: 'Hóspedes', data: P.oc30, backgroundColor: P.oc30.map(v => v >= P.cap ? '#dc2626' : v >= P.cap * .8 ? '#f59e0b' : '#a855f7'), borderRadius: 4, maxBarThickness: 16 },
    { label: 'Capacidade', type: 'line', data: P.dias30.map(() => P.cap), borderColor: '#b99aae', borderDash: [5, 5], pointRadius: 0, borderWidth: 1.5 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: P.cap + 2, ticks: { precision: 0 } }, x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 10 } } } } });
};

/* ============================ CONFIGURAÇÕES ============================ */
RENDER.config = el => {
  const c = S.d.config;
  el.innerHTML = `<div class="g g-12" style="align-items:start">
    <div class="card">${cardH('fa-hotel', 'azul', 'Dados do hotel', 'Aparecem no menu e nos relatórios em PDF')}<div class="card-c"><form class="form" id="f-cfg" onsubmit="return false">
      ${campo('Nome do hotel', 'nomeHotel', c.nomeHotel, { full: true })}${campo('CNPJ / CPF', 'documento', c.documento)}${campo('Telefone / WhatsApp', 'telefone', c.telefone)}
      ${campo('Endereço', 'endereco', c.endereco, { full: true })}${campo('Responsável', 'responsavel', c.responsavel)}${campo('Capacidade (vagas / baias)', 'capacidade', c.capacidade, { tipo: 'number', passo: '1' })}
      ${campo('Horário de check-in', 'horaCheckin', c.horaCheckin, { tipo: 'time' })}${campo('Horário de check-out', 'horaCheckout', c.horaCheckout, { tipo: 'time' })}
      ${campo('Meta de receita mensal (R$)', 'metaReceitaMensal', c.metaReceitaMensal, { tipo: 'number' })}<div></div>
      ${campo('Mensagem no rodapé dos relatórios', 'rodapeRelatorio', c.rodapeRelatorio, { tipo: 'textarea', full: true, linhas: 2 })}
      <div class="full fl" style="justify-content:flex-end"><button class="btn btn-pri" id="b-cfg"><i class="fa-solid fa-check"></i>Salvar configurações</button></div></form></div></div>
    <div class="g">
      ${cardConexao()}
      <div class="card">${cardH('fa-lock', 'verm', 'Senha de acesso', 'Usada por toda a equipe para entrar no sistema')}<div class="card-c"><form class="form" style="grid-template-columns:1fr" id="f-senha" onsubmit="return false">
        ${campo('Senha atual', 'atual', '', { tipo: 'password' })}${campo('Nova senha', 'nova', '', { tipo: 'password' })}${campo('Repita a nova senha', 'nova2', '', { tipo: 'password' })}
        <button class="btn btn-sec" id="b-senha"><i class="fa-solid fa-key"></i>Trocar senha</button></form></div></div>
      <div class="card">${cardH('fa-circle-half-stroke', 'viol', 'Aparência')}<div class="card-c fl entre"><span class="peq">Tema ${document.documentElement.classList.contains('escuro') ? 'escuro' : 'claro'}</span><button class="btn btn-sec" onclick="alternarTema()"><i class="fa-solid fa-circle-half-stroke"></i>Alternar tema</button></div></div>
    </div></div>`;
  $('#b-cfg').onclick = async () => {
    const F = $('#f-cfg'), novo = {};
    $$('[name]', F).forEach(i => novo[i.name] = i.value.trim());
    try { S.d.config = await comCarga('Salvando', 'Gravando configurações...', () => chamar('salvarConfig', { config: novo })); renderTela(); toast('Configurações salvas.'); } catch (e) {}
  };
  ligarConexao();
  $('#b-senha').onclick = async () => {
    const F = $('#f-senha');
    if (F.nova.value !== F.nova2.value) return toast('As senhas novas não conferem.', 'aviso');
    if (F.nova.value.length < 4) return toast('Use ao menos 4 caracteres.', 'aviso');
    try { await comCarga('Trocando senha', '', () => chamar('trocarSenha', { atual: F.atual.value, nova: F.nova.value })); F.reset(); toast('Senha alterada.'); } catch (e) {}
  };
};

/* ---------- Administração: conexão com a planilha ---------- */
function cardConexao() {
  const demo = DEMO(), pers = apiPersonalizada(), pl = (S.d.servidor && S.d.servidor.planilha) || null;
  const st = demo ? ['Modo demonstração', 'ambar', 'fa-flask'] : pers ? ['Planilha personalizada (este aparelho)', 'viol', 'fa-plug-circle-check'] : ['Planilha do hotel conectada', 'verde', 'fa-plug-circle-check'];
  return `<div class="card" id="cx-card">${cardH('fa-database', st[1], 'Conexão com a planilha', 'Banco de dados do sistema (Google Sheets + Apps Script)', `<span class="st" style="margin-left:auto;--c:${CORES[st[1]][0]};--bg:${CORES[st[1]][1]}">${demo ? 'Demo' : 'Online'}</span>`)}
    <div class="card-c" style="display:flex;flex-direction:column;gap:10px">
      <div class="peq" style="color:var(--tx2)"><b>${st[0]}.</b> ${demo ? 'Os dados são fictícios e nada é gravado.' : 'Tudo o que é cadastrado aqui é gravado nas abas da planilha; as fotos vão para a pasta <b>PetLove - Fotos</b> do Drive.'}</div>
      ${!demo && pl ? `<div class="det"><span>Planilha</span><b>${esc(pl.nome || '')}</b>${pl.url ? ` · <a href="${esc(pl.url)}" target="_blank" rel="noopener">Abrir no Google Sheets <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10px"></i></a>` : ''}</div>` : ''}
      <label class="campo"><span>URL do App da Web (Apps Script)</span>
        <div class="fl"><input id="cx-url" type="url" inputmode="url" spellcheck="false" autocomplete="off" value="${esc(demo ? '' : apiUrl())}" placeholder="https://script.google.com/macros/s/…/exec" style="flex:1;font-family:ui-monospace,Menlo,monospace;font-size:12px">
        <button class="btn btn-sec" id="cx-copiar" title="Copiar URL" type="button" style="width:40px;padding:0"><i class="fa-solid fa-copy"></i></button></div>
        <div class="ajuda">${pers ? 'Este aparelho usa uma URL diferente da padrão do sistema.' : 'Padrão do sistema (definido no app.js).'} A troca vale só para este aparelho; para mudar em todos, altere <code>API_URL</code> no app.js do GitHub.</div></label>
      <div id="cx-res" class="peq" style="min-height:18px"></div>
      <div class="fl fl-w">
        <button class="btn btn-sec" id="cx-testar" type="button"><i class="fa-solid fa-stethoscope"></i>Testar conexão</button>
        <button class="btn btn-pri" id="cx-salvar" type="button"><i class="fa-solid fa-floppy-disk"></i>Salvar e reconectar</button>
        ${pers || demo ? `<button class="btn btn-sec" id="cx-padrao" type="button"><i class="fa-solid fa-rotate-left"></i>${demo ? 'Usar a planilha do hotel' : 'Restaurar padrão'}</button>` : ''}
        ${!demo ? '<button class="btn btn-sec" id="cx-demo" type="button" title="Abrir com dados fictícios"><i class="fa-solid fa-flask"></i>Demonstração</button>' : ''}
      </div>
      <div class="fl fl-w">${['caes', 'tutores', 'estadias', 'lancamentos'].map(k => `<span class="chip">${S.d[k].length} ${{ caes: 'cães', tutores: 'tutores', estadias: 'hospedagens', lancamentos: 'lançamentos' }[k]}</span>`).join('')}${S.d.servidor && S.d.servidor.versao ? `<span class="chip" style="--c:var(--azul);--bg:var(--azulbg)">API v${esc(S.d.servidor.versao)}</span>` : ''}</div>
    </div></div>`;
}
function ligarConexao() {
  const inp = $('#cx-url'), res = $('#cx-res');
  const msg = (txt, tipo) => { res.innerHTML = `<span class="${tipo === 'ok' ? 'verde' : tipo === 'erro' ? 'verm' : 'mut'}"><i class="fa-solid ${tipo === 'ok' ? 'fa-circle-check' : tipo === 'erro' ? 'fa-circle-exclamation' : 'fa-spinner fa-spin'}"></i> ${txt}</span>`; };
  $('#cx-copiar').onclick = async () => { try { await navigator.clipboard.writeText(inp.value); toast('URL copiada.'); } catch (e) { inp.select(); toast('Selecione e copie (Ctrl+C).', 'aviso'); } };
  $('#cx-testar').onclick = async () => {
    const url = inp.value.trim(); if (!url) return msg('Informe a URL.', 'erro');
    msg('Testando...', 'carregando');
    try { const r = await testarApi(url); msg(`API do PetLove v${esc(r.versao)} respondeu em ${r.ms} ms.`, 'ok'); }
    catch (e) { msg(esc(e.message), 'erro'); }
  };
  const reconectar = async (nova, texto) => {
    try { await chamar('sair'); } catch (e) {}
    definirApi(nova);
    sessaoExpirada(); menuMobile(false); $('#senha').value = '';
    toast(texto);
  };
  $('#cx-salvar').onclick = async () => {
    const url = inp.value.trim();
    if (!urlApiValida(url)) return msg('Formato inválido. Use o link do App da Web: https://script.google.com/macros/s/…/exec', 'erro');
    if (url === apiUrl() && !DEMO()) return msg('Esta já é a conexão atual.', 'ok');
    msg('Testando antes de salvar...', 'carregando');
    try { await testarApi(url); }
    catch (e) {
      msg(esc(e.message), 'erro');
      if (!(await confirmar('A URL não passou no teste', esc(e.message) + '<br><br>Salvar mesmo assim?', 'Salvar mesmo assim', 'azul'))) return;
    }
    if (!(await confirmar('Trocar a planilha', 'O sistema vai se conectar a esta planilha <b>neste aparelho</b> e pedir a senha dela. Continuar?', 'Trocar e reconectar', 'azul'))) return;
    reconectar(url, 'Conexão alterada. Entre com a senha da planilha.');
  };
  if ($('#cx-padrao')) $('#cx-padrao').onclick = async () => {
    if (!API_URL) return toast('Não há planilha padrão definida no app.js.', 'aviso');
    if (!(await confirmar('Usar a planilha do hotel', 'Voltar para a planilha padrão do sistema neste aparelho?', 'Voltar ao padrão', 'azul'))) return;
    reconectar('', 'Conectado à planilha do hotel. Entre com a senha.');
  };
  if ($('#cx-demo')) $('#cx-demo').onclick = async () => {
    if (!(await confirmar('Modo demonstração', 'Abrir o sistema com dados fictícios neste aparelho? Nada será gravado. Para voltar, use “Usar a planilha do hotel”.', 'Abrir demonstração', 'azul'))) return;
    reconectar(MARCA_DEMO, 'Modo demonstração: digite qualquer senha.');
  };
}

/* =========================================================================
 * PetLove — Relatórios em PDF (html2pdf) e Modo Apresentação
 * ========================================================================= */
const MODELOS = [
  ['gerencial', 'fa-chart-pie', '#db2777', 'Relatório gerencial', 'Ocupação, receitas, despesas e pacotes do período'],
  ['financeiro', 'fa-wallet', '#059669', 'Entradas e saídas', 'Fluxo de caixa detalhado por categoria'],
  ['hospedes', 'fa-dog', '#a855f7', 'Hóspedes e cuidados', 'Lista para a equipe: baia, alimentação, remédios'],
  ['comprovante', 'fa-camera', '#f43f5e', 'Comprovante de hospedagem', 'Fotos de chegada e saída, valores e assinatura'],
  ['orcamento', 'fa-file-invoice-dollar', '#f59e0b', 'Orçamento para cliente', 'Proposta com pacote, datas e valores'],
  ['ficha', 'fa-id-card', '#0891b2', 'Ficha do cão', 'Dados, saúde e histórico do hóspede']
];
const REL = { de: null, ate: null, estadiaId: '', caoId: '', obs: '', orc: null };

RENDER.relatorios = el => {
  const H = hoje();
  if (!REL.de) { REL.de = addDias(H, -30); REL.ate = H; }
  const mod = S.f.relModelo;
  const usaPeriodo = ['gerencial', 'financeiro'].includes(mod);
  const ests = S.d.estadias.slice().sort((a, b) => dEnt(b).localeCompare(dEnt(a)));
  if (['comprovante', 'orcamento'].includes(mod) && !REL.estadiaId && !REL.orc) {
    const pref = mod === 'orcamento' ? ests.find(e => e.status === 'Reservada') : ests.find(e => e.status === 'Finalizada') || ests[0];
    REL.estadiaId = pref ? pref.id : '';
  }
  if (mod === 'ficha' && !REL.caoId && S.d.caes[0]) REL.caoId = S.d.caes[0].id;
  const preset = (rot, de, ate) => `<button class="chip" style="padding:4px 10px;font-size:11.5px;cursor:pointer;${REL.de === de && REL.ate === ate ? '--c:#fff;--bg:var(--escuro)' : ''}" onclick="REL.de='${de}';REL.ate='${ate}';renderTela()">${rot}</button>`;
  const mAnt = addMes(mesDe(H), -1);
  el.innerHTML = `<div class="rel-layout">
    <div class="card">${cardH('fa-sliders', 'azul', 'Montar relatório', 'Escolha o modelo e os filtros')}<div class="card-c" style="display:flex;flex-direction:column;gap:8px">
      ${MODELOS.map(([id, ic, cor, t, s]) => `<button class="rel-modelo ${mod === id ? 'ativo' : ''}" onclick="S.f.relModelo='${id}';REL.orc=null;renderTela()"><i class="fa-solid ${ic}" style="color:${cor}"></i><b>${t}</b><span>${s}</span></button>`).join('')}
      <div style="border-top:1px dashed var(--linha);margin:6px 0"></div>
      ${usaPeriodo ? `<div class="fl fl-w" style="gap:5px">${preset('Este mês', mesDe(H) + '-01', H)}${preset('Mês passado', mAnt + '-01', addDias(mesDe(H) + '-01', -1))}${preset('30 dias', addDias(H, -30), H)}${preset('90 dias', addDias(H, -90), H)}${preset('Este ano', H.slice(0, 4) + '-01-01', H)}</div>
        <div class="form">${campo('De', 'rde', REL.de, { tipo: 'date' })}${campo('Até', 'rate', REL.ate, { tipo: 'date' })}</div>` : ''}
      ${['comprovante', 'orcamento'].includes(mod) ? (REL.orc ? `<div class="aviso"><i class="fa-solid fa-circle-info"></i>Orçamento montado a partir do formulário de reserva.</div>` : campo('Hospedagem', 'rest', REL.estadiaId, { opcoes: ests.filter(e => mod === 'orcamento' ? e.status !== 'Cancelada' : e.status !== 'Reservada').map(e => [e.id, `${e.codigo} · ${(caoDe(e.caoId) || {}).nome || ''} · ${fDataC(dEnt(e))}`]), vazio: 'Selecione' })) : ''}
      ${mod === 'ficha' ? campo('Cão', 'rcao', REL.caoId, { opcoes: S.d.caes.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map(c => [c.id, c.nome]) }) : ''}
      ${campo('Observação no relatório (opcional)', 'robs', REL.obs, { tipo: 'textarea', linhas: 2, ph: 'Texto que aparece em destaque no PDF' })}
      <button class="btn btn-pri" style="width:100%;height:44px;margin-top:4px" onclick="baixarPdf()"><i class="fa-solid fa-file-arrow-down"></i>Baixar PDF</button>
    </div></div>
    <div class="card" style="min-width:0">${cardH('fa-eye', 'viol', 'Pré-visualização', 'É exatamente o que vai para o PDF (A4)')}<div class="rel-mesa" id="rel-mesa"><div id="rel-escala"><div class="rel-folha" id="rel-folha"><div class="mut peq">Montando...</div></div></div></div></div>
  </div>`;
  const liga = (n, fn) => { const i = el.querySelector(`[name="${n}"]`); if (i) i.onchange = () => { fn(i.value); renderTela(); }; };
  liga('rde', v => REL.de = v); liga('rate', v => REL.ate = v); liga('rest', v => REL.estadiaId = v); liga('rcao', v => REL.caoId = v);
  const ob = el.querySelector('[name=robs]'); ob.oninput = () => { REL.obs = ob.value; clearTimeout(ob._t); ob._t = setTimeout(atualizarFolha, 400); };
  atualizarFolha();
};
async function atualizarFolha() {
  const f = $('#rel-folha'); if (!f) return;
  try { await prepararFotos(); f.innerHTML = montarDoc(S.f.relModelo); } catch (e) { f.innerHTML = `<div class="rel-vazio">${esc(e.message)}</div>`; }
  ajustarFolha();
}
function ajustarFolha() {
  const mesa = $('#rel-mesa'), esc_ = $('#rel-escala'), f = $('#rel-folha'); if (!mesa || !f) return;
  const k = Math.min(1, (mesa.clientWidth - 40) / 794);
  f.style.transform = `scale(${k})`; f.style.marginLeft = k < 1 ? '0' : 'auto';
  esc_.style.height = (f.offsetHeight * k) + 'px'; esc_.style.width = k < 1 ? (794 * k) + 'px' : 'auto';
}
/* Fotos do Drive precisam virar base64 para entrar no PDF */
async function prepararFotos() {
  const ids = [];
  const e = S.idx.estadia[REL.estadiaId], c = caoDe(REL.caoId);
  if (e) ids.push(e.fotoEntradaId, e.fotoSaidaId, (caoDe(e.caoId) || {}).fotoId);
  if (c) { ids.push(c.fotoId); (c.galeria || []).slice(-8).forEach(f => ids.push(f.id)); }
  if (e) { const ce = caoDe(e.caoId); if (ce) ids.push(ce.fotoId); }
  if (S.f.relModelo === 'hospedes') S.d.estadias.filter(x => x.status === 'Hospedado').forEach(x => ids.push((caoDe(x.caoId) || {}).fotoId));
  const faltam = ids.filter(id => id && !String(id).startsWith('data:') && !S.fotoCache[id]);
  for (const id of [...new Set(faltam)]) { try { S.fotoCache[id] = await chamar('fotoBase64', { id }); } catch (err) {} }
}
const fotoPdf = id => id ? (S.fotoCache[id] || (String(id).startsWith('data:') ? id : '')) : '';

async function baixarPdf() {
  const mod = S.f.relModelo;
  await comCarga('Gerando PDF', 'Montando o documento...', async () => {
    await prepararFotos();
    const palco = $('#pdf-palco');
    palco.innerHTML = montarDoc(mod);
    await new Promise(r => setTimeout(r, 300));
    await rasterizarSvgs(palco);
    const nome = { gerencial: 'relatorio-gerencial', financeiro: 'entradas-e-saidas', hospedes: 'hospedes-e-cuidados', comprovante: 'comprovante-hospedagem', orcamento: 'orcamento', ficha: 'ficha-do-cao' }[mod];
    await html2pdf().set({
      margin: [10, 10, 12, 10], filename: `${nome}-${hoje()}.pdf`, image: { type: 'jpeg', quality: .95 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: '.rel-avoid' }
    }).from(palco.firstElementChild).save();
    palco.innerHTML = '';
  });
  toast('PDF gerado.');
}
/* O gerador de PDF não desenha SVG: ícones e imagens SVG viram PNG antes */
async function rasterizarSvgs(raiz) {
  const paraPng = (src, w, h) => new Promise(ok => {
    const im = new Image();
    im.onload = () => { const k = 3, cv = document.createElement('canvas'); cv.width = Math.max(1, w * k); cv.height = Math.max(1, h * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); try { ok(cv.toDataURL('image/png')); } catch (e) { ok(''); } };
    im.onerror = () => ok(''); im.src = src;
  });
  for (const svg of $$('svg', raiz)) {
    const r = svg.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cl = svg.cloneNode(true), cor = getComputedStyle(svg).color;
    cl.setAttribute('width', r.width); cl.setAttribute('height', r.height); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const txt = new XMLSerializer().serializeToString(cl).replace(/currentColor/g, cor);
    const png = await paraPng('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt), r.width, r.height);
    if (png) { const img = document.createElement('img'); img.src = png; img.style.cssText = `width:${r.width}px;height:${r.height}px;display:inline-block;vertical-align:${getComputedStyle(svg).verticalAlign}`; svg.replaceWith(img); }
  }
  for (const img of $$('img', raiz)) {
    if (!/^data:image\/svg/.test(img.src)) continue;
    const r = img.getBoundingClientRect(); const png = await paraPng(img.src, r.width || 200, r.height || 150); if (png) img.src = png;
  }
}
function gerarPdfDireto(modelo, o) {
  $$('.modal-fundo').forEach(f => f.remove());
  S.f.relModelo = modelo; REL.orc = null;
  if (o.estadiaId) REL.estadiaId = o.estadiaId;
  if (o.caoId) REL.caoId = o.caoId;
  if (o.estadia) REL.orc = o.estadia;
  irPara('relatorios');
}

/* ---------- Peças do documento ---------- */
function relCab(titulo, filtros) {
  const c = S.d.config;
  return `<div class="rel-cab"><div class="rel-marca"><div class="lg">${logoSvg('lgR')}</div><div><div class="nome">Pet<span>Love</span></div><div class="sub">${esc(c.nomeHotel || '')}</div></div></div>
    <div class="rel-cab-dir"><b>${esc(c.nomeHotel || '')}</b><br>${[c.documento, c.telefone].filter(Boolean).map(esc).join(' · ')}<br>${esc(c.endereco || '')}</div></div><div class="rel-faixa"></div>
    <div class="rel-h1">${titulo}</div><div class="rel-filtros">${filtros.map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join('')}<span>Emitido em: <b>${fData(hoje())} às ${fHora(agoraIso())}</b></span></div>
    ${REL.obs ? `<div class="rel-obs" style="margin-top:12px">${esc(REL.obs)}</div>` : ''}`;
}
const relTit = (ic, cor, t, qt) => `<div class="rel-tit" style="--c:${cor}"><span class="ic"><i class="fa-solid ${ic}"></i></span>${t}${qt ? `<span class="qt">${qt}</span>` : ''}</div>`;
const relKpis = arr => `<div class="rel-kpis">${arr.map(([l, v, s, c]) => `<div class="rel-kpi" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`).join('')}</div>`;
function relTab(cols, cab, linhas, vazioTxt) {
  if (!linhas.length) return `<div class="rel-vazio">${vazioTxt || 'Nada no período.'}</div>`;
  return `<div class="rel-tab"><div class="rel-tr th" style="grid-template-columns:${cols}">${cab.map(h => `<span${/^>/.test(h) ? ' class="dir"' : ''}>${h.replace(/^>/, '')}</span>`).join('')}</div>${linhas.map(l => `<div class="rel-tr ${l.cls || ''} rel-avoid" style="grid-template-columns:${cols}">${(l.c || l).map(x => `<span${/^>/.test(x) ? ' class="dir"' : ''}>${String(x).replace(/^>/, '')}</span>`).join('')}</div>`).join('')}</div>`;
}
function relHb(itens, cor, fmt) {
  const max = Math.max(1, ...itens.map(x => x[1]));
  return itens.map(([l, v, c]) => `<div class="rel-hb"><span>${esc(l)}</span><div class="t"><span style="width:${v / max * 100}%;background:${c || cor}"></span></div><b>${fmt ? fmt(v) : v}</b></div>`).join('') || '<div class="rel-vazio">Sem dados.</div>';
}
function relFecho(a, b) {
  return `<div class="rel-fecho rel-avoid"><div class="rel-assin"><div class="linha">${a[0]}</div><div class="cargo">${a[1]}</div></div><div class="rel-assin"><div class="linha">${b[0]}</div><div class="cargo">${b[1]}</div></div></div>
    <div class="rel-nota">${esc(cfg('rodapeRelatorio') || '')} · Documento gerado pelo PetLove</div>`;
}
const stRel = st => { const s = ST_EST[st] || ST_PAG[st] || ST_PAG['—']; return `<span class="rel-st" style="color:${s.hex};background:${s.hex}1a">${st}</span>`; };

/* ---------- Modelos ---------- */
function montarDoc(mod) {
  const f = DOCS[mod]; return `<div class="rel-doc">${f ? f() : ''}</div>`;
}
const DOCS = {
  gerencial() {
    const de = REL.de, ate = REL.ate, cap = capacidade();
    const ests = S.d.estadias.filter(e => e.status !== 'Cancelada' && dEnt(e) <= ate && dSai(e) >= de);
    const L = S.d.lancamentos.filter(l => l.data >= de && l.data <= ate);
    const rec = soma(L.filter(l => l.tipo === 'Receita'), l => l.valor), desp = soma(L.filter(l => l.tipo === 'Despesa'), l => l.valor);
    const nDias = Math.max(1, difDias(de, ate) + 1), dias = Array.from({ length: Math.min(nDias, 400) }, (_, i) => addDias(de, i));
    const ocMed = dias.reduce((a, d) => a + ocupacaoDia(d), 0) / dias.length;
    const diarias = soma(ests, e => { const a = dEnt(e) < de ? de : dEnt(e), b = dSai(e) > ate ? addDias(ate, 1) : dSai(e); return Math.max(e.status === 'Finalizada' || a !== b ? 1 : 1, difDias(a, b)); });
    const meses = []; for (let m = mesDe(de); m <= mesDe(ate); m = addMes(m, 1)) meses.push(m);
    const mr = porMes('Receita', meses), md = porMes('Despesa', meses), mx = Math.max(1, ...mr, ...md);
    const cont = {}; ests.forEach(e => { const p = pacoteDe(e.pacoteId); const k = p ? p.nome : 'Outro'; cont[k] = cont[k] || [0, 0, p ? p.cor : '#b99aae']; cont[k][0]++; cont[k][1] += num(e.valorTotal); });
    const pacs = Object.entries(cont).sort((a, b) => b[1][1] - a[1][1]);
    const porte = {}; ests.forEach(e => { const c = caoDe(e.caoId); const k = (c && c.porte) || 'N/I'; porte[k] = (porte[k] || 0) + 1; });
    return relCab('Relatório gerencial', [['Período', fData(de) + ' a ' + fData(ate)], ['Capacidade', cap + ' vagas']]) +
      relTit('fa-gauge-high', '#db2777', 'Indicadores do período') +
      relKpis([['Hospedagens', ests.length, diarias + ' diárias', '#db2777'], ['Ocupação média', pct(ocMed / cap * 100), ocMed.toFixed(1).replace('.', ',') + ' cães/dia', '#a855f7'], ['Receitas', moeda(rec), 'ticket ' + moeda(ests.length ? soma(ests, e => e.valorTotal) / ests.length : 0), '#059669'], ['Resultado', moeda(rec - desp), 'despesas ' + moeda(desp), rec - desp >= 0 ? '#34102e' : '#dc2626']]) +
      `<div class="rel-g2 rel-avoid" style="margin-top:10px"><div class="rel-card"><h4>Receitas × despesas por mês</h4><div class="sub">Azul: receitas · Rosa: despesas</div>
        <div class="rel-cols">${meses.map((m, i) => `<div><div class="b" style="height:${mr[i] / mx * 100}%;background:#db2777"></div><div class="b" style="height:${md[i] / mx * 100}%;background:#fda4af"></div></div>`).join('')}</div>
        <div class="rel-cols-l">${meses.map(m => `<span>${mesCurto(m)}</span>`).join('')}</div></div>
        <div class="rel-card"><h4>Pacotes vendidos</h4><div class="sub">Por valor no período</div>${relHb(pacs.slice(0, 7).map(([k, v]) => [k, v[1], v[2]]), '#db2777', moedaK)}</div></div>
      <div class="rel-g2 rel-avoid" style="margin-top:10px"><div class="rel-card"><h4>Hóspedes por porte</h4><div class="sub">Quantidade de hospedagens</div>${relHb(PORTES.concat(['N/I']).filter(p => porte[p]).map((p, i) => [p, porte[p], PALETA[i]]), '#a855f7')}</div>
        <div class="rel-card"><h4>Despesas por categoria</h4><div class="sub">Total no período</div>${relHb(Object.entries(L.filter(l => l.tipo === 'Despesa').reduce((g, l) => (g[l.categoria] = (g[l.categoria] || 0) + num(l.valor), g), {})).sort((a, b) => b[1] - a[1]).slice(0, 7), '#f43f5e', moedaK)}</div></div>` +
      relTit('fa-list', '#a855f7', 'Hospedagens do período', ests.length + ' registro(s)') +
      relTab('52px 1.3fr 1.3fr 92px 74px 76px', ['Código', 'Cão / tutor', 'Pacote', 'Período', 'Situação', '>Valor'], ests.sort((a, b) => dEnt(a).localeCompare(dEnt(b))).map(e => {
        const c = caoDe(e.caoId), t = tutorDe(e.tutorId), p = pacoteDe(e.pacoteId);
        return [`<b class="num">${esc(e.codigo)}</b>`, `<b>${esc(c ? c.nome : '')}</b><br><span class="mut">${esc(t ? t.nome : '')}</span>`, esc(p ? p.nome : ''), `${fDataC(dEnt(e))} → ${fDataC(dSai(e))}`, stRel(e.status), '>' + moeda(e.valorTotal)];
      }).concat([{ cls: 'tot', c: ['', 'Total', '', '', '', '>' + moeda(soma(ests, e => e.valorTotal))] }])) +
      relFecho([esc(cfg('responsavel') || 'Responsável'), 'Gestão do hotel'], ['Conferido por', 'Data: ____/____/______']);
  },
  financeiro() {
    const de = REL.de, ate = REL.ate;
    const L = S.d.lancamentos.filter(l => l.data >= de && l.data <= ate).sort((a, b) => a.data.localeCompare(b.data));
    const R = L.filter(l => l.tipo === 'Receita'), D = L.filter(l => l.tipo === 'Despesa');
    const pend = soma(L.filter(l => l.status !== 'Pago' && l.tipo === 'Despesa'), l => l.valor);
    const ag = arr => Object.entries(arr.reduce((g, l) => (g[l.categoria] = (g[l.categoria] || 0) + num(l.valor), g), {})).sort((a, b) => b[1] - a[1]);
    const formas = ag(R.map(l => Object.assign({}, l, { categoria: l.forma || 'Não informado' })));
    let saldo = 0;
    return relCab('Entradas e saídas', [['Período', fData(de) + ' a ' + fData(ate)], ['Lançamentos', L.length]]) +
      relTit('fa-scale-balanced', '#059669', 'Resumo do caixa') +
      relKpis([['Entradas', moeda(soma(R, l => l.valor)), R.length + ' lançamento(s)', '#059669'], ['Saídas', moeda(soma(D, l => l.valor)), D.length + ' lançamento(s)', '#dc2626'], ['Saldo', moeda(soma(R, l => l.valor) - soma(D, l => l.valor)), 'entradas − saídas', '#34102e'], ['Contas a pagar', moeda(pend), 'despesas pendentes', '#f59e0b']]) +
      `<div class="rel-g2 rel-avoid" style="margin-top:10px"><div class="rel-card"><h4>Entradas por categoria</h4><div class="sub">&nbsp;</div>${relHb(ag(R), '#059669', moedaK)}</div><div class="rel-card"><h4>Saídas por categoria</h4><div class="sub">&nbsp;</div>${relHb(ag(D), '#dc2626', moedaK)}</div></div>
       <div class="rel-g2 rel-avoid" style="margin-top:10px"><div class="rel-card"><h4>Recebimentos por forma de pagamento</h4><div class="sub">&nbsp;</div>${relHb(formas, '#db2777', moedaK)}</div><div class="rel-card"><h4>Margem</h4><div class="sub">Resultado sobre as entradas</div><div style="font-size:30px;font-weight:900;letter-spacing:-.03em">${soma(R, l => l.valor) ? pct((soma(R, l => l.valor) - soma(D, l => l.valor)) / soma(R, l => l.valor) * 100) : '—'}</div></div></div>` +
      relTit('fa-list', '#db2777', 'Lançamentos', L.length + ' registro(s)') +
      relTab('58px 1.8fr 1fr 64px 80px 82px', ['Data', 'Descrição', 'Categoria', 'Situação', '>Valor', '>Saldo'], L.map(l => {
        const v = (l.tipo === 'Receita' ? 1 : -1) * num(l.valor); saldo += v;
        return [fDataC(l.data), esc(l.descricao || l.categoria) + (l.forma ? `<br><span class="mut">${esc(l.forma)}</span>` : ''), esc(l.categoria), stRel(l.status === 'Pago' ? 'Pago' : 'Pendente'), `><b style="color:${v >= 0 ? '#059669' : '#dc2626'}">${v >= 0 ? '+' : '−'} ${moeda(Math.abs(v))}</b>`, '>' + moeda(saldo)];
      })) + relFecho([esc(cfg('responsavel') || 'Responsável'), 'Financeiro'], ['Conferido por', 'Data: ____/____/______']);
  },
  hospedes() {
    const h = S.d.estadias.filter(e => e.status === 'Hospedado').sort((a, b) => (num(a.baia) || 999) - (num(b.baia) || 999));
    return relCab('Hóspedes e cuidados', [['Data', fData(hoje())], ['Hospedados', h.length + ' de ' + capacidade()]]) +
      relTit('fa-dog', '#a855f7', 'Quem está no hotel', h.length + ' cão(es)') +
      relTab('36px 34px 1.1fr 1.4fr 1.4fr 62px', ['Baia', '', 'Cão / tutor', 'Alimentação e comportamento', 'Saúde (alergias, remédios)', 'Saída'], h.map(e => {
        const c = caoDe(e.caoId) || {}, t = tutorDe(e.tutorId) || {};
        return [`<b class="num">${esc(e.baia || '—')}</b>`, fotoPdf(c.fotoId) ? `<img src="${fotoPdf(c.fotoId)}" style="width:30px;height:30px;border-radius:8px;object-fit:cover">` : '', `<b>${esc(c.nome || '')}</b> <span class="mut">${esc(c.porte || '')}</span><br><span class="mut">${esc(t.nome || '')} · ${esc(t.telefone || '')}</span>`,
          `${esc(c.alimentacao || '—')}<br><span class="mut">${esc(c.comportamento || '')}</span>`, `${c.alergias ? `<b style="color:#dc2626">Alergia: ${esc(c.alergias)}</b><br>` : ''}${esc(c.medicacoes || 'Sem medicação')}${e.obsEntrada ? `<br><span class="mut">${esc(e.obsEntrada)}</span>` : ''}`, `<b>${fDataC(dSai(e))}</b>`];
      }), 'Nenhum hóspede no momento.') +
      relTit('fa-right-to-bracket', '#db2777', 'Chegadas previstas hoje') +
      relTab('60px 1.4fr 1.4fr 1fr', ['Código', 'Cão', 'Tutor', 'Saída prevista'], S.d.estadias.filter(e => e.status === 'Reservada' && dEnt(e) <= hoje()).map(e => [esc(e.codigo), `<b>${esc((caoDe(e.caoId) || {}).nome || '')}</b>`, esc((tutorDe(e.tutorId) || {}).nome || ''), fData(dSai(e))]), 'Nenhuma chegada pendente.') +
      relFecho(['Cuidador do turno', 'Assinatura'], ['Responsável', esc(cfg('responsavel') || '')]);
  },
  comprovante() {
    const e = S.idx.estadia[REL.estadiaId];
    if (!e) return relCab('Comprovante de hospedagem', []) + '<div class="rel-vazio" style="margin-top:14px">Selecione uma hospedagem.</div>';
    const c = caoDe(e.caoId) || {}, t = tutorDe(e.tutorId) || {}, p = pacoteDe(e.pacoteId) || {};
    const pags = S.d.lancamentos.filter(l => l.estadiaId === e.id && l.tipo === 'Receita').sort((a, b) => String(a.data).localeCompare(String(b.data)));
    const pago = pagoDe(e), saldo = Math.max(0, num(e.valorTotal) - pago);
    const dd = (l, v) => `<div><span>${l}</span><b>${v || '—'}</b></div>`;
    let n = 0;
    const sec = (ic, tit, inner, dir) => `<div class="rel-sec rel-avoid"><div class="rel-sec-h"><span class="n">${++n}</span><i class="fa-solid ${ic}" style="color:#db2777"></i>${tit}${dir ? `<small>${dir}</small>` : ''}</div><div class="rel-sec-c">${inner}</div></div>`;
    const linhas = String(e.obsSaida || '').split('\n');
    const devolvidos = (linhas.find(l => /^Pertences devolvidos:/i.test(l)) || '').replace(/^Pertences devolvidos:\s*/i, '');
    const obsSaida = linhas.filter(l => !/^Pertences devolvidos:/i.test(l)).join('\n').trim();
    const diarias = p.cobranca === 'diaria' ? num(e.qtd) + ' diária(s)' : num(e.qtd) + ' unidade(s)';
    const sp = statusPag(e);
    return relCab('Comprovante de hospedagem', [['Código', esc(e.codigo)], ['Tutor', esc(t.nome || '')], ['Hóspede', esc(c.nome || '')]]) +
      `<div class="rel-resumo rel-avoid"><div><span>Código</span><b>${esc(e.codigo)}</b></div><div><span>Situação</span><b>${esc(e.status)}</b></div>
        <div><span>Período</span><b>${fDataC(dEnt(e))} → ${fDataC(dSai(e))}</b></div><div><span>Total · ${sp === '—' ? 'sem cobrança' : sp.toLowerCase()}</span><b style="color:#db2777">${moeda(e.valorTotal)}</b></div></div>` +
      sec('fa-user', 'Tutor responsável', `<div class="rel-dados">${dd('Nome', esc(t.nome))}${dd('Telefone / WhatsApp', esc(t.telefone))}${dd('E-mail', esc(t.email))}${dd('CPF', esc(t.documento))}${dd('Contato de emergência', esc(t.contatoEmergencia))}${dd('Endereço', esc(t.endereco))}</div>`) +
      sec('fa-dog', 'Hóspede', `<div class="rel-dados">${dd('Nome', esc(c.nome))}${dd('Raça', esc(c.raca || 'SRD'))}${dd('Porte / sexo', esc(c.porte || '') + ' · ' + (c.sexo === 'F' ? 'Fêmea' : 'Macho'))}${dd('Idade', c.nascimento ? idade(c.nascimento) : '')}${dd('Alergias', esc(c.alergias) || 'Nenhuma')}${dd('Medicações', esc(c.medicacoes) || 'Nenhuma')}</div>
        ${c.alimentacao || c.comportamento ? `<div class="rel-dados" style="grid-template-columns:1fr 1fr;margin-top:6px">${dd('Alimentação', esc(c.alimentacao))}${dd('Comportamento', esc(c.comportamento))}</div>` : ''}`) +
      sec('fa-calendar-days', 'Dados da hospedagem', `<div class="rel-dados">${dd('Pacote', esc(p.nome))}${dd('Quantidade', diarias)}${dd('Baia', esc(e.baia))}${dd('Entrada prevista', fData(e.entradaPrevista))}${dd('Saída prevista', fData(e.saidaPrevista))}${dd('Situação', esc(e.status))}${dd('Check-in realizado', e.entradaReal ? fDataHora(e.entradaReal) : 'Pendente')}${dd('Check-out realizado', e.saidaReal ? fDataHora(e.saidaReal) : 'Pendente')}${dd('Horários do hotel', 'Entrada ' + esc(cfg('horaCheckin') || '08:00') + ' · saída ' + esc(cfg('horaCheckout') || '18:00'))}</div>`) +
      sec('fa-camera', 'Registro fotográfico', `<div class="rel-fotos"><div class="rel-foto"><div class="img">${fotoPdf(e.fotoEntradaId) ? `<img src="${fotoPdf(e.fotoEntradaId)}">` : 'Sem foto de chegada'}</div><div class="lg"><b style="color:#059669">Chegada</b><span>${fDataHora(e.entradaReal || e.entradaPrevista)}</span></div></div>
        <div class="rel-foto"><div class="img">${fotoPdf(e.fotoSaidaId) ? `<img src="${fotoPdf(e.fotoSaidaId)}">` : 'Sem foto de saída'}</div><div class="lg"><b style="color:#db2777">Saída</b><span>${e.saidaReal ? fDataHora(e.saidaReal) : 'Prevista ' + fData(e.saidaPrevista)}</span></div></div></div>`) +
      sec('fa-clipboard-check', 'Condições na chegada e na saída', relTab('1fr 1.4fr 1.4fr', ['Item', 'Na chegada', 'Na saída'], [
        ['<b>Data e hora</b>', e.entradaReal ? fDataHora(e.entradaReal) : '—', e.saidaReal ? fDataHora(e.saidaReal) : '—'],
        ['<b>Peso</b>', e.pesoEntrada ? esc(e.pesoEntrada) + ' kg' : '—', e.pesoSaida ? esc(e.pesoSaida) + ' kg' : '—'],
        ['<b>Estado geral</b>', esc(e.condicaoEntrada) || '—', esc(e.condicaoSaida) || '—'],
        ['<b>Pertences</b>', esc(e.pertences) || '—', esc(devolvidos) || (e.status === 'Finalizada' ? 'Devolvidos' : '—')]])) +
      ([e.obs, e.obsEntrada, obsSaida].filter(Boolean).length ? sec('fa-comment-dots', 'Observações', [['Gerais', e.obs], ['Na chegada', e.obsEntrada], ['Na saída', obsSaida]].filter(x => x[1]).map(([l, v]) => `<div class="rel-nota-i"><b>${l}</b><br>${esc(v)}</div>`).join('')) : '') +
      sec('fa-receipt', 'Valores', docValores(e)) +
      sec('fa-hand-holding-dollar', 'Pagamentos', (pags.length ? relTab('80px 1fr 1fr 90px', ['Data', 'Forma', 'Situação', '>Valor'], pags.map(l => [fData(l.data), esc(l.forma || ''), stRel(l.status), '>' + moeda(l.valor)])) : '<div class="rel-vazio">Nenhum pagamento registrado.</div>') +
        `<div class="rel-dados" style="margin-top:8px">${dd('Total', moeda(e.valorTotal))}${dd('Pago', `<span style="color:#059669">${moeda(pago)}</span>`)}${dd('Saldo', `<span style="color:${saldo > 0 ? '#dc2626' : '#059669'}">${moeda(saldo)}</span>`)}</div>`) +
      sec('fa-file-signature', 'Declaração', `<div class="rel-decl">${e.status === 'Finalizada'
        ? `Declaro que retirei ${c.sexo === 'F' ? 'a' : 'o'} <b>${esc(c.nome || '')}</b> do <b>${esc(cfg('nomeHotel') || '')}</b> em ${e.saidaReal ? fDataHora(e.saidaReal) : fData(e.saidaPrevista)}, nas condições descritas neste comprovante, e recebi os pertences listados acima.`
        : `Declaro que entreguei ${c.sexo === 'F' ? 'a' : 'o'} <b>${esc(c.nome || '')}</b> aos cuidados do <b>${esc(cfg('nomeHotel') || '')}</b> nas condições descritas neste comprovante, e estou ciente dos valores e horários informados.`}</div>`) +
      relFecho([esc(t.nome || 'Tutor'), 'Tutor responsável'], [esc(cfg('responsavel') || cfg('nomeHotel') || ''), esc(cfg('nomeHotel') || '')]);
  },
  orcamento() {
    const e = REL.orc || S.idx.estadia[REL.estadiaId];
    if (!e) return relCab('Orçamento', []) + '<div class="rel-vazio" style="margin-top:14px">Selecione uma reserva.</div>';
    const c = caoDe(e.caoId) || {}, t = tutorDe(e.tutorId) || {}, p = pacoteDe(e.pacoteId) || {};
    return relCab('Orçamento de hospedagem', [['Cliente', esc(t.nome || '')], ['Cão', esc(c.nome || '')], ['Validade', fData(addDias(hoje(), 7))]]) +
      `<div class="rel-g2 rel-avoid" style="margin-top:14px"><div class="rel-card"><h4>${esc(p.nome || 'Pacote')}</h4><div class="sub">${esc(p.categoria || '')} · ${unidade(p.cobranca)}</div><div style="font-size:11px;color:#5b3a52">${esc(p.descricao || '')}</div></div>
        <div class="rel-card"><h4>Período</h4><div class="sub">Check-in a partir de ${esc(cfg('horaCheckin') || '08:00')} · check-out até ${esc(cfg('horaCheckout') || '18:00')}</div><div style="font-size:15px;font-weight:800">${fData(e.entradaPrevista)} → ${fData(e.saidaPrevista)}</div><div style="font-size:10.5px;color:#8f6f85">${num(e.qtd)} ${p.cobranca === 'diaria' ? 'diária(s)' : 'unidade(s)'}</div></div></div>` +
      relTit('fa-receipt', '#f59e0b', 'Valores') + docValores(e, true) +
      relTit('fa-circle-info', '#db2777', 'Condições') +
      `<div class="rel-card rel-avoid" style="font-size:10.5px;color:#5b3a52;line-height:1.6">• Reserva confirmada mediante sinal de 30% do valor total.<br>• Obrigatório apresentar carteira de vacinação em dia (V8/V10 e antirrábica).<br>• Trazer a ração habitual do cão evita mudanças bruscas na alimentação.<br>• Orçamento válido por 7 dias a partir da emissão.${e.obs ? '<br>• ' + esc(e.obs) : ''}</div>` +
      relFecho([esc(cfg('responsavel') || cfg('nomeHotel') || ''), esc(cfg('nomeHotel') || '')], ['De acordo: ' + esc(t.nome || 'Cliente'), 'Data: ____/____/______']);
  },
  ficha() {
    const c = caoDe(REL.caoId);
    if (!c) return relCab('Ficha do cão', []) + '<div class="rel-vazio" style="margin-top:14px">Selecione um cão.</div>';
    const t = tutorDe(c.tutorId) || {};
    const es = S.d.estadias.filter(e => e.caoId === c.id).sort((a, b) => dEnt(b).localeCompare(dEnt(a)));
    const notas = (c.anotacoes || []).slice().sort((a, b) => String(b.data).localeCompare(String(a.data)));
    const gal = (c.galeria || []).slice(-8).reverse();
    const dd = (l, v) => `<div><span>${l}</span><b>${v || '—'}</b></div>`;
    let n = 0;
    const sec = (ic, tit, inner, dir) => `<div class="rel-sec rel-avoid"><div class="rel-sec-h"><span class="n">${++n}</span><i class="fa-solid ${ic}" style="color:#db2777"></i>${tit}${dir ? `<small>${dir}</small>` : ''}</div><div class="rel-sec-c">${inner}</div></div>`;
    const corNota = { Geral: '#db2777', 'Saúde': '#dc2626', Comportamento: '#a855f7', 'Alimentação': '#d97706', Lembrete: '#0891b2' };
    return relCab('Ficha do cão · ' + esc(c.nome), [['Tutor', esc(t.nome || '')], ['Hospedagens', es.filter(e => e.status !== 'Cancelada').length]]) +
      sec('fa-id-card', 'Identificação', `<div style="display:grid;grid-template-columns:130px 1fr;gap:10px"><div class="rel-foto"><div class="img" style="height:130px">${fotoPdf(c.fotoId) ? `<img src="${fotoPdf(c.fotoId)}">` : 'Sem foto'}</div></div>
        <div class="rel-dados" style="align-content:start">${dd('Nome', esc(c.nome))}${dd('Raça', esc(c.raca || 'SRD'))}${dd('Porte', esc(c.porte))}${dd('Sexo', c.sexo === 'F' ? 'Fêmea' : 'Macho')}${dd('Nascimento', c.nascimento ? fData(c.nascimento) + ' (' + idade(c.nascimento) + ')' : '')}${dd('Peso', c.peso ? esc(c.peso) + ' kg' : '')}${dd('Castrado', sim(c.castrado) ? 'Sim' : 'Não')}${dd('Cor / sinais', esc(c.cor))}${dd('Veterinário', esc(c.veterinario))}</div></div>`) +
      sec('fa-user', 'Tutor', `<div class="rel-dados">${dd('Nome', esc(t.nome))}${dd('Telefone', esc(t.telefone))}${dd('E-mail', esc(t.email))}${dd('CPF', esc(t.documento))}${dd('Emergência', esc(t.contatoEmergencia))}${dd('Endereço', esc(t.endereco))}</div>`) +
      sec('fa-heart-pulse', 'Saúde e vacinas', `<div class="rel-dados">${dd('Alergias', esc(c.alergias) || 'Nenhuma')}${dd('Medicações', esc(c.medicacoes) || 'Nenhuma')}${(c.vacinas || []).map(v => dd('Vacina ' + esc(v.nome), `<span style="color:${v.validade < hoje() ? '#dc2626' : '#059669'}">${fData(v.validade)}${v.validade < hoje() ? ' (vencida)' : ''}</span>`)).join('')}</div>`) +
      sec('fa-bowl-food', 'Rotina e comportamento', `<div class="rel-dados" style="grid-template-columns:1fr 1fr">${dd('Alimentação', esc(c.alimentacao))}${dd('Comportamento', esc(c.comportamento))}</div>${c.obs ? `<div class="rel-obs" style="margin-top:8px">${esc(c.obs)}</div>` : ''}`) +
      (notas.length ? sec('fa-note-sticky', 'Anotações', notas.slice(0, 10).map(x => `<div class="rel-nota-i" style="--c:${corNota[x.cat] || '#db2777'}"><b>${esc(x.cat || 'Geral')} · ${fDataHora(x.data)}</b><br>${esc(x.texto)}</div>`).join(''), notas.length > 10 ? '10 mais recentes de ' + notas.length : notas.length + ' registro(s)') : '') +
      (gal.length ? sec('fa-images', 'Galeria de fotos', `<div class="rel-galeria">${gal.map(f => `<div>${fotoPdf(f.id) ? `<img src="${fotoPdf(f.id)}">` : ''}</div>`).join('')}</div>`, gal.length + ' foto(s)') : '') +
      sec('fa-clock-rotate-left', 'Histórico de hospedagens', relTab('56px 1.3fr 1fr 74px 80px', ['Código', 'Pacote', 'Período', 'Situação', '>Valor'], es.map(e => [esc(e.codigo), esc((pacoteDe(e.pacoteId) || {}).nome || ''), `${fDataC(dEnt(e))} → ${fDataC(dSai(e))}`, stRel(e.status), '>' + moeda(e.valorTotal)]), 'Ainda não se hospedou.'), es.length + ' registro(s)') +
      `<div class="rel-nota">${esc(cfg('rodapeRelatorio') || '')} · Documento gerado pelo PetLove</div>`;
  }
};
function docValores(e, orc) {
  const p = pacoteDe(e.pacoteId) || {}, pago = orc ? 0 : pagoDe(e);
  const linhas = [[esc(p.nome || 'Hospedagem'), num(e.qtd), moeda(e.valorUnit), moeda(num(e.qtd) * num(e.valorUnit))]]
    .concat((e.extras || []).map(x => [esc(x.nome), num(x.qtd) || 1, moeda(x.valor), moeda(num(x.valor) * (num(x.qtd) || 1))]));
  if (num(e.desconto)) linhas.push(['Desconto', '', '', '− ' + moeda(e.desconto)]);
  return relTab('1.8fr 50px 90px 100px', ['Descrição', '>Qtd.', '>Valor unit.', '>Subtotal'], linhas.map(l => [l[0], '>' + l[1], '>' + l[2], '>' + l[3]])) +
    `<div class="rel-total rel-avoid"><span style="font-size:12px;font-weight:700">${orc ? 'Total do orçamento' : `Total · pago ${moeda(pago)} · saldo ${moeda(Math.max(0, num(e.valorTotal) - pago))}`}</span><b>${moeda(calcTotal(e))}</b></div>`;
}

/* =========================================================================
 * MODO APRESENTAÇÃO (tela cheia, para reuniões ou TV da recepção)
 * ========================================================================= */
const AP = { i: 0, n: 0, play: true, t: null, ini: 0, dur: 12000 };
function abrirApresentacao() {
  menuMobile(false);
  const H = hoje(), mes = mesDe(H), cap = capacidade();
  const hosp = S.d.estadias.filter(e => e.status === 'Hospedado');
  const rec = soma(S.d.lancamentos.filter(l => l.tipo === 'Receita' && mesDe(l.data) === mes), l => l.valor);
  const desp = soma(S.d.lancamentos.filter(l => l.tipo === 'Despesa' && mesDe(l.data) === mes), l => l.valor);
  const P = calcPrevisoes();
  const ak = (ic, c, v, l) => `<div class="ap-kpi" style="--c:${c}"><i class="fa-solid ${ic}"></i><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const sl = [
    `<div class="eb">${esc(cfg('nomeHotel') || 'PetLove')} · ${fData(H)}</div><h2>Como está o hotel <span>hoje</span></h2>
     <div class="ap-kpis">${ak('fa-house-chimney', '#34d399', hosp.length + '<small style="font-size:.45em;color:#8f6f85"> / ' + cap + '</small>', 'hóspedes agora')}${ak('fa-bed', '#d8b4fe', pct(hosp.length / cap * 100), 'ocupação')}
       ${ak('fa-arrow-trend-up', '#f9a8d4', moedaK(rec), 'receita de ' + MESES[+mes.slice(5) - 1])}${ak('fa-calendar-check', '#fda4af', S.d.estadias.filter(e => e.status === 'Reservada' && dEnt(e) >= H).length, 'reservas futuras')}</div>`,
    `<div class="eb">Hospedados agora</div><h2>Nossos <span>hóspedes</span></h2>
     <div class="ap-hosp">${hosp.map(e => { const c = caoDe(e.caoId); return `<div>${avatar(c, '')}<b>${esc(c ? c.nome : '')}</b><span>${e.baia ? 'Baia ' + esc(e.baia) + ' · ' : ''}sai ${fDataC(dSai(e))}</span></div>`; }).join('') || '<div><b>Hotel vazio</b><span>Nenhum hóspede agora</span></div>'}</div>`,
    `<div class="eb">Últimos 12 meses</div><h2>Entradas, saídas e <span>resultado</span></h2><div class="ap-graf"><canvas id="ap-g1"></canvas></div>`,
    `<div class="eb">Próximos meses</div><h2>Previsão de <span>receita</span></h2>
     <div class="ap-kpis" style="margin-bottom:16px">${P.futuros.map((m, i) => ak(i ? 'fa-wand-magic-sparkles' : 'fa-flag-checkered', ['#f9a8d4', '#d8b4fe', '#fda4af', '#34d399'][i], moedaK(P.prev[i]), (i ? 'previsto · ' : 'fechamento · ') + mesCurto(m))).join('')}</div><div class="ap-graf" style="height:min(36vh,320px)"><canvas id="ap-g2"></canvas></div>`,
    `<div class="eb">Próximos 30 dias</div><h2>Ocupação <span>prevista</span></h2><div class="ap-graf"><canvas id="ap-g3"></canvas></div>`
  ];
  AP.n = sl.length; AP.i = 0; AP.play = true;
  const ap = $('#apres');
  ap.innerHTML = `<div class="ap-prog"><span id="ap-prog"></span></div><div class="ap-top"><div class="logo-ic">${logoSvg('lgA')}</div><div class="logo">Pet<span>Love</span></div>
    <div class="tt"><button onclick="apIr(AP.i-1)" aria-label="Anterior"><i class="fa-solid fa-chevron-left"></i></button><button onclick="apPlay()" id="ap-play" aria-label="Pausar"><i class="fa-solid fa-pause"></i></button><button onclick="apIr(AP.i+1)" aria-label="Próximo"><i class="fa-solid fa-chevron-right"></i></button>
    <button onclick="apTela()" aria-label="Tela cheia"><i class="fa-solid fa-expand"></i></button><button onclick="fecharApresentacao()" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div></div>
    <div class="palco" id="ap-palco">${sl.map(s => `<section class="sl">${s}</section>`).join('')}</div>
    <div class="ap-pts">${sl.map((_, i) => `<button onclick="apIr(${i})" aria-label="Slide ${i + 1}"></button>`).join('')}</div>`;
  ap.classList.add('vis');
  const dark = { color: '#b99aae', grid: 'rgba(185,154,174,.12)' };
  const sc = (moedaY) => ({ y: Object.assign({ ticks: Object.assign({ color: dark.color }, moedaY ? eixoMoeda.ticks : { precision: 0 }), grid: { color: dark.grid }, beginAtZero: true }), x: { ticks: { color: dark.color, maxRotation: 0, autoSkip: true }, grid: { display: false } } });
  const leg = { labels: { color: '#ecd0e0', usePointStyle: true, boxWidth: 8, font: { size: 13 } }, position: 'bottom' };
  const meses = ultimosMeses(12), r = porMes('Receita', meses), d = porMes('Despesa', meses);
  grafico('ap-g1', { type: 'bar', data: { labels: meses.map(mesCurto), datasets: [{ label: 'Entradas', data: r, backgroundColor: '#ec4899', borderRadius: 8, maxBarThickness: 34 }, { label: 'Saídas', data: d, backgroundColor: '#fda4af', borderRadius: 8, maxBarThickness: 34 }, { label: 'Resultado', type: 'line', data: r.map((v, i) => v - d[i]), borderColor: '#d8b4fe', backgroundColor: '#d8b4fe', tension: .35, borderWidth: 3, pointRadius: 4 }] },
    options: { plugins: { legend: leg, tooltip: tipMoeda }, scales: sc(true) } });
  grafico('ap-g2', { type: 'line', data: { labels: P.hist.slice(-6).concat(P.futuros).map(mesCurto), datasets: [{ label: 'Realizado', data: P.r.slice(-6).concat(P.futuros.map(() => null)), borderColor: '#f9a8d4', backgroundColor: 'rgba(249,168,212,.15)', fill: true, tension: .35, borderWidth: 3, pointRadius: 4 },
    { label: 'Previsão', data: P.r.slice(-6).map((v, i) => i === 5 ? v : null).concat(P.prev), borderColor: '#fda4af', borderDash: [8, 6], tension: .35, borderWidth: 3, pointRadius: 5, spanGaps: true }] },
    options: { plugins: { legend: leg, tooltip: tipMoeda }, scales: sc(true) } });
  grafico('ap-g3', { type: 'bar', data: { labels: P.dias30.map(fDataC), datasets: [{ label: 'Hóspedes', data: P.oc30, backgroundColor: P.oc30.map(v => v >= cap ? '#f87171' : v >= cap * .8 ? '#fbbf24' : '#d8b4fe'), borderRadius: 6, maxBarThickness: 22 }, { label: 'Capacidade', type: 'line', data: P.dias30.map(() => cap), borderColor: '#8f6f85', borderDash: [6, 6], pointRadius: 0, borderWidth: 2 }] },
    options: { plugins: { legend: { display: false } }, scales: Object.assign(sc(false), { y: { suggestedMax: cap + 2, beginAtZero: true, ticks: { color: dark.color, precision: 0 }, grid: { color: dark.grid } } }) } });
  const palco = $('#ap-palco');
  palco.addEventListener('scroll', () => { clearTimeout(palco._t); palco._t = setTimeout(() => { const i = Math.round(palco.scrollLeft / palco.clientWidth); if (i !== AP.i) { AP.i = i; apMarcar(); } }, 80); });
  document.addEventListener('keydown', apTecla);
  apMarcar(); apLoop();
}
function apIr(i) { AP.i = (i + AP.n) % AP.n; const p = $('#ap-palco'); p.scrollTo({ left: AP.i * p.clientWidth, behavior: 'smooth' }); apMarcar(); }
function apMarcar() { $$('#apres .ap-pts button').forEach((b, k) => b.classList.toggle('ativo', k === AP.i)); AP.ini = performance.now(); }
function apLoop() {
  cancelAnimationFrame(AP.t);
  const passo = now => {
    if (!$('#apres').classList.contains('vis')) return;
    const p = AP.play ? Math.min(1, (now - AP.ini) / AP.dur) : 0;
    const b = $('#ap-prog'); if (b) b.style.width = (p * 100) + '%';
    if (AP.play && p >= 1) apIr(AP.i + 1);
    AP.t = requestAnimationFrame(passo);
  };
  AP.t = requestAnimationFrame(passo);
}
function apPlay() { AP.play = !AP.play; AP.ini = performance.now(); $('#ap-play').innerHTML = `<i class="fa-solid ${AP.play ? 'fa-pause' : 'fa-play'}"></i>`; }
function apTela() { try { const ap = $('#apres'); if (document.fullscreenElement) document.exitFullscreen(); else ap.requestFullscreen().catch(() => toast('Tela cheia indisponível aqui.', 'aviso')); } catch (e) {} }
function apTecla(ev) { if (!$('#apres').classList.contains('vis')) return; if (ev.key === 'ArrowRight') apIr(AP.i + 1); if (ev.key === 'ArrowLeft') apIr(AP.i - 1); if (ev.key === 'Escape') fecharApresentacao(); if (ev.key === ' ') { ev.preventDefault(); apPlay(); } }
function fecharApresentacao() {
  cancelAnimationFrame(AP.t);
  ['ap-g1', 'ap-g2', 'ap-g3'].forEach(id => { if (S.graficos[id]) { S.graficos[id].destroy(); delete S.graficos[id]; } });
  $('#apres').classList.remove('vis'); $('#apres').innerHTML = '';
  document.removeEventListener('keydown', apTecla);
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
}
