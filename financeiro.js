'use strict';
/* Financeiro do Morales Life OS.
   Lógica da planilha: Lançamentos -> Resumo mensal -> Landing Pages -> Parcelas (fatura, virada dia 15).
   Acréscimo: "bolsos" (Disponível, Investimento, Cofrinho Mãe) separam o dinheiro livre do reservado.
   Só entra no saldo o que está "Pago". Pendente = comprometido / a receber. Planejado = ainda não conta. */
let C;
export const init = ctx => { C = ctx; css(); };

const BOLSOS = ['Disponível', 'Investimento', 'Cofrinho Mãe'];
const CATS = ['Sem categoria', 'Salário', 'Renda extra', 'Investimentos', 'Outras receitas', 'Landing Page', 'Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Contas e assinaturas', 'Cartão de crédito', 'Compras', 'Outras despesas', 'Custos Landing Page', 'Pagamento Laion', 'Iphone 17'];
const PAY = ['Pix', 'Dinheiro', 'Débito', 'Crédito', 'Boleto', 'Transferência'];
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIA_VIRADA = 15; // cartão: compra neste dia ou depois entra na fatura do mês seguinte

export const SCHEMA = [
  ['kind', 'Tipo', 'select', 1, ['Receita', 'Despesa', 'Transferência', 'Ajuste', 'Dívida', 'Compra parcelada']],
  ['title', 'Descrição', 'text', 1], ['amount', 'Valor (R$)', 'number', 1], ['date', 'Data / vencimento', 'date'],
  ['category', 'Categoria', 'select', 0, CATS], ['payment', 'Forma de pagamento', 'select', 0, PAY],
  ['status', 'Situação', 'select', 0, ['Pago', 'Pendente', 'Planejado']],
  ['bucket', 'Bolso (origem)', 'select', 0, BOLSOS], ['dest', 'Destino (só transferência)', 'select', 0, ['—', ...BOLSOS]],
  ['installments', 'Parcelas (dívida ou cartão)', 'number'], ['paidInstallments', 'Parcelas já pagas (dívida)', 'number'],
  ['notes', 'Observações', 'textarea']];

/* ---------- cálculos ---------- */
const all = () => C.active().filter(r => r.module === 'financeiro' && r.v === 2);
const amt = r => Number(r.amount || 0), pago = r => r.status === 'Pago';
const sum = a => a.reduce((s, r) => s + amt(r), 0), M = v => C.money(v), E = v => C.esc(v);
const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999');
const restante = d => { const n = Number(d.installments) || 1; return amt(d) - Math.round(amt(d) / n * (Number(d.paidInstallments) || 0)); };

export function saldos(a = all()) {
  const s = Object.fromEntries(BOLSOS.map(b => [b, 0]));
  for (const r of a.filter(pago)) {
    const b = r.bucket || 'Disponível', v = amt(r);
    if (r.kind === 'Receita' || r.kind === 'Ajuste') s[b] += v;
    else if (r.kind === 'Despesa') s[b] -= v;
    else if (r.kind === 'Transferência') { s[b] -= v; if (s[r.dest] !== undefined) s[r.dest] += v; }
  }
  return s;
}
export function data() { // formato usado pelo assistente
  const a = all(), s = saldos(a), ok = k => a.filter(r => r.kind === k);
  return { income: sum(ok('Receita').filter(pago)), expense: sum(ok('Despesa').filter(pago)), pending: sum(ok('Despesa').filter(r => r.status === 'Pendente')),
    receivable: sum(ok('Receita').filter(r => r.status === 'Pendente')), reserve: s['Cofrinho Mãe'], invest: s['Investimento'], free: s['Disponível'],
    debt: ok('Dívida').reduce((x, d) => x + restante(d), 0), all: a };
}
export function summary() {
  const f = data(), c = (l, v, k = '') => `<div><span class="metric-label">${l}</span><div class="metric ${k}">${M(v)}</div></div>`;
  return `<div class="grid">${c('Disponível', f.free, f.free < 0 ? 'negative' : 'positive')}${c('Reservado', f.reserve)}${c('Investido', f.invest)}${c('A receber', f.receivable)}</div>`;
}

/* ---------- estado da tela ---------- */
let tab = 'geral', year = new Date().getFullYear(), q = '', fk = '', fs = '';

export function page() {
  const body = { geral, lanc, resumo, cartao }[tab]();
  return `<div class="page-head"><div><h1>Financeiro</h1><p>Disponível, reservado e comprometido, com a lógica da sua planilha.</p></div><button class="primary" data-fin="new:Despesa">＋ Lançamento</button></div>
  <div class="fin-tabs">${[['geral', 'Visão geral'], ['lanc', 'Lançamentos'], ['resumo', 'Resumo anual'], ['cartao', 'Cartão e parcelas']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-fin="tab:${k}">${n}</button>`).join('')}</div>${body}`;
}

function row(r, pay) {
  const late = r.status === 'Pendente' && r.date && r.date < C.today(), tr = r.kind === 'Transferência';
  const sg = r.kind === 'Receita' ? '+' : r.kind === 'Despesa' ? '−' : '', cls = r.kind === 'Receita' ? 'positive' : '';
  const tag = late ? '<span class="tag red">Vencida</span>' : r.status === 'Pendente' ? '<span class="tag amber">Pendente</span>' : r.status === 'Planejado' ? '<span class="tag">Planejado</span>' : '';
  const kind = ['Receita', 'Despesa'].includes(r.kind) ? '' : `<span class="tag">${E(r.kind)}</span>`;
  return `<div class="record"><div><div class="record-title">${E(r.title)}</div><div class="record-meta">${r.date ? C.dateBR(r.date) : 'Sem data'} · ${E(r.category || 'Sem categoria')}${tr ? ` · ${E(r.bucket)} → ${E(r.dest)}` : r.payment ? ' · ' + E(r.payment) : ''}</div></div>
  <div class="record-side">${kind}${tag}<b class="record-value ${cls}">${sg}${M(amt(r))}</b>
  ${pay && r.status !== 'Pago' ? `<button class="mini-button" data-fin="pay:${r.id}">${r.kind === 'Receita' ? 'Recebi' : 'Paguei'}</button>` : ''}
  <button class="mini-button" data-fin="edit:${r.id}">Editar</button><button class="mini-button" data-fin="del:${r.id}">Excluir</button></div></div>`;
}

/* ---------- visão geral ---------- */
function geral() {
  const a = all(), s = saldos(a), disp = s['Disponível'], res = s['Cofrinho Mãe'], inv = s['Investimento'];
  const pend = a.filter(r => r.kind === 'Despesa' && r.status === 'Pendente').sort(byDate), rec = a.filter(r => r.kind === 'Receita' && r.status === 'Pendente').sort(byDate);
  const comp = sum(pend), debts = a.filter(r => r.kind === 'Dívida'), rest = debts.reduce((x, d) => x + restante(d), 0);
  const tot = Math.max(disp, 0) + res + inv || 1, w = v => Math.max(v, 0) / tot * 100;
  const leg = (l, v, c) => `<div><small style="display:flex;align-items:center;gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:${c}"></i>${l}</small><b>${M(v)}</b></div>`;
  const dv = debts.map(d => { const r = restante(d), g = s[d.bucket || 'Cofrinho Mãe'] || 0, p = r > 0 ? Math.min(100, g / r * 100) : 100;
    return `<div class="record" style="grid-template-columns:1fr"><div><div class="record-title">${E(d.title)}</div><div class="progress"><span style="width:${p}%"></span></div>
    <div class="record-meta">Reservado ${M(g)} de ${M(r)} (${p.toFixed(0)}%) · falta ${M(Math.max(r - g, 0))} · ${Number(d.installments) || 1} parcelas de ${M(Math.round(amt(d) / (Number(d.installments) || 1)))}</div></div></div>`; }).join('');
  return `<div class="card fin-hero"><span class="metric-label">Disponível agora</span><div class="metric fin-big ${disp < 0 ? 'negative' : ''}">${M(disp)}</div>
  <span class="metric-label">Livre depois das contas pendentes: <b>${M(disp - comp)}</b></span>
  <div class="bar"><i style="width:${w(disp)}%;background:#d8d5cc"></i><i style="width:${w(res)}%;background:#8fa9c9"></i><i style="width:${w(inv)}%;background:#d8b77d"></i></div>
  <div class="legend" style="grid-template-columns:repeat(3,1fr)">${leg('Disponível', disp, '#d8d5cc')}${leg('Reservado (cofrinho)', res, '#8fa9c9')}${leg('Investido', inv, '#d8b77d')}</div>
  <p class="hint">Dinheiro reservado para uma dívida não conta como livre para gastar.</p></div>
  <div class="grid three section-gap"><div class="card"><span class="metric-label">Comprometido (a pagar)</span><div class="metric">${M(comp)}</div></div>
  <div class="card"><span class="metric-label">A receber</span><div class="metric positive">${M(sum(rec))}</div></div>
  <div class="card"><span class="metric-label">Situação líquida (tudo que tem − dívidas)</span><div class="metric ${disp + res + inv - rest < 0 ? 'negative' : ''}">${M(disp + res + inv - rest)}</div></div></div>
  <div class="card section-gap"><h2>Dívidas</h2>${dv || '<p class="empty">Nenhuma dívida cadastrada.</p>'}</div>
  <div class="grid section-gap"><div class="card"><h2>Contas a pagar</h2>${pend.map(r => row(r, 1)).join('') || '<p class="empty">Nenhuma conta pendente.</p>'}</div>
  <div class="card"><h2>A receber</h2>${rec.map(r => row(r, 1)).join('') || '<p class="empty">Nada a receber.</p>'}</div></div>
  <div class="data-actions section-gap"><button class="secondary" data-fin="new:Receita">＋ Receita</button><button class="secondary" data-fin="new:Despesa">＋ Despesa</button><button class="secondary" data-fin="new:Transferência">＋ Transferência entre bolsos</button></div>`;
}

/* ---------- lançamentos ---------- */
function list() {
  const t = q.toLowerCase(), a = all().filter(r => (!fk || r.kind === fk) && (!fs || r.status === fs) && (!t || `${r.title} ${r.category}`.toLowerCase().includes(t))).sort((x, y) => byDate(y, x));
  return `<p class="hint">${a.length} registros</p>` + (a.map(r => row(r, 1)).join('') || '<p class="empty">Nada encontrado com esses filtros.</p>');
}
function lanc() {
  const sel = (id, v, o) => `<select id="${id}">${o.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  return `<div class="filters"><input id="fin-q" placeholder="Buscar por descrição ou categoria" value="${E(q)}">
  ${sel('fin-k', fk, [['', 'Todos os tipos'], ...['Receita', 'Despesa', 'Transferência', 'Ajuste', 'Dívida', 'Compra parcelada'].map(x => [x, x])])}
  ${sel('fin-s', fs, [['', 'Toda situação'], ['Pago', 'Pago'], ['Pendente', 'Pendente'], ['Planejado', 'Planejado']])}</div><div class="card" id="fin-list">${list()}</div>`;
}

/* ---------- resumo anual (abas Resumo e Landing Pages da planilha) ---------- */
function resumo() {
  const a = all().filter(r => pago(r) && (r.date || '').startsWith(year + '-')), z = () => Array(12).fill(0);
  const rec = z(), des = z(), gua = z(), lpQ = z(), lpR = z(), lpC = z(), cat = {};
  for (const r of a) {
    const m = +r.date.slice(5, 7) - 1, v = amt(r), c = r.category || 'Sem categoria';
    if (r.kind === 'Receita') { rec[m] += v; if (c === 'Landing Page') { lpR[m] += v; lpQ[m]++; } }
    else if (r.kind === 'Despesa') { des[m] += v; if (c === 'Custos Landing Page') lpC[m] += v; }
    else if (r.kind === 'Transferência' && r.bucket === 'Disponível' && r.dest && !['Disponível', '—'].includes(r.dest)) gua[m] += v;
    if (r.kind === 'Receita' || r.kind === 'Despesa') { const k = r.kind + '|' + c; cat[k] = (cat[k] || 0) + v; }
  }
  const T = x => x.reduce((s, v) => s + v, 0), P = (x, y) => y > 0 ? (x / y * 100).toFixed(1) + '%' : '—', td = (...c) => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`;
  const mrow = (i, n) => td(n, M(rec[i]), M(des[i]), `<span class="${rec[i] - des[i] < 0 ? 'negative' : ''}">${M(rec[i] - des[i])}</span>`, M(gua[i]), P(gua[i], rec[i]));
  const tDes = T(des), cats = Object.entries(cat).map(([k, v]) => [...k.split('|'), v]).sort((x, y) => x[0].localeCompare(y[0]) || y[2] - x[2]);
  const lp = (i, n) => td(n, lpQ[i], M(lpR[i]), M(lpC[i]), M(lpR[i] - lpC[i]), P(lpR[i] - lpC[i], lpR[i]));
  return `<div class="metric-row"><button class="secondary" data-fin="year:-1">‹</button><h2>${year}</h2><button class="secondary" data-fin="year:1">›</button></div>
  <div class="card section-gap"><h2>Mês a mês</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Sobrou</th><th>Guardado</th><th>% guardado</th></tr></thead><tbody>${MES.map((n, i) => mrow(i, n)).join('')}</tbody>
  <tfoot>${td('Total', M(T(rec)), M(tDes), M(T(rec) - tDes), M(T(gua)), P(T(gua), T(rec)))}</tfoot></table></div>
  <p class="hint">Guardado = valor movido do Disponível para Investimento ou Cofrinho. Não conta como despesa.</p></div>
  <div class="card section-gap"><h2>Total por categoria</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Categoria</th><th>Tipo</th><th>Total</th><th>% das despesas</th></tr></thead><tbody>${cats.map(([k, c, v]) => td(E(c), k, M(v), k === 'Despesa' ? P(v, tDes) : '')).join('') || td('Sem dados', '', '', '')}</tbody></table></div></div>
  <div class="card section-gap"><h2>Landing Pages</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mês</th><th>Vendas</th><th>Receita</th><th>Custos</th><th>Lucro</th><th>Margem</th></tr></thead><tbody>${MES.map((n, i) => lp(i, n)).join('')}</tbody>
  <tfoot>${td('Total', T(lpQ), M(T(lpR)), M(T(lpC)), M(T(lpR) - T(lpC)), P(T(lpR) - T(lpC), T(lpR)))}</tfoot></table></div>
  <p class="hint">Venda = Receita na categoria Landing Page. Custo = Despesa na categoria Custos Landing Page.</p></div>`;
}

/* ---------- cartão e parcelas (aba Parcelas) ---------- */
function cartao() {
  const buys = all().filter(r => r.kind === 'Compra parcelada').sort(byDate), fat = {};
  for (const r of buys.filter(x => x.date)) {
    const n = Math.max(1, Number(r.installments) || 1), d = new Date(r.date + 'T12:00:00'), base = Math.floor(amt(r) / n), m0 = d.getMonth() + (d.getDate() >= DIA_VIRADA ? 1 : 0);
    for (let i = 0; i < n; i++) { const k = new Date(d.getFullYear(), m0 + i, 1), key = k.getFullYear() + '-' + String(k.getMonth() + 1).padStart(2, '0'); fat[key] = (fat[key] || 0) + (i === n - 1 ? amt(r) - base * (n - 1) : base); }
  }
  const now = new Date(), months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  return `<div class="card"><div class="metric-row"><h2>Compras parceladas</h2><button class="secondary" data-fin="new:Compra parcelada">＋ Compra</button></div>${buys.map(r => row(r, 0)).join('') || '<p class="empty">Nenhuma compra parcelada.</p>'}
  <p class="hint">Compra a partir do dia ${DIA_VIRADA} entra na fatura do mês seguinte.</p></div>
  <div class="card section-gap"><h2>Fatura dos próximos 12 meses</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mês</th><th>Fatura</th></tr></thead><tbody>${months.map(d => { const v = fat[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')] || 0; return `<tr><td>${MES[d.getMonth()]} ${d.getFullYear()}</td><td>${v ? M(v) : '—'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}

/* ---------- eventos ---------- */
export function onClick(e) {
  const b = e.target.closest('[data-fin]'); if (!b) return;
  const [a, v] = b.dataset.fin.split(':'), r = all().find(x => x.id === v);
  if (a === 'tab') { tab = v; C.render(); }
  else if (a === 'year') { year += Number(v); C.render(); }
  else if (a === 'new') C.openForm('financeiro', { kind: v, status: 'Pago', bucket: 'Disponível', dest: v === 'Transferência' ? 'Investimento' : '—', payment: 'Pix', category: 'Sem categoria', date: C.today() });
  else if (a === 'edit' && r) C.openForm('financeiro', r);
  else if (a === 'pay' && r) C.save({ ...r, status: 'Pago' }, r.id);
  else if (a === 'del' && r && confirm(`Excluir "${r.title}"?`)) C.save({ ...r, deleted: true }, r.id);
}
export function onInput(e) {
  if (!e.target.id?.startsWith('fin-')) return;
  q = document.getElementById('fin-q').value; fk = document.getElementById('fin-k').value; fs = document.getElementById('fin-s').value;
  document.getElementById('fin-list').innerHTML = list();
}

/* ---------- importação inicial (uma vez) ---------- */
export async function seed() {
  const rec = C.getRecords();
  if (rec.some(r => r.id === 'f2-init')) return;
  for (const r of rec) if (r.module === 'financeiro' && !r.v && String(r.id).startsWith('fin-')) { const { id, ...rest } = r; await C.saveSilent(id, { ...rest, deleted: true }); }
  const T = (id, date, title, kind, category, amount, x = {}) => [id, { module: 'financeiro', v: 2, kind, date, title, category, payment: 'Pix', amount, status: 'Pago', bucket: 'Disponível', dest: '—', ...x }];
  const seeds = [
    T('f2-01', '2026-10-09', 'Salário (exemplo)', 'Receita', 'Salário', 80000), T('f2-02', '2026-10-09', 'Despesas Mensais', 'Despesa', 'Cartão de crédito', 79129),
    T('f2-03', '2026-11-02', 'Favores prestados', 'Receita', 'Outras receitas', 16000), T('f2-04', '2026-11-02', 'Favores prestados', 'Despesa', 'Outras despesas', 14190),
    T('f2-05', '2026-11-10', 'Salário', 'Receita', 'Salário', 150000), T('f2-06', '2026-11-10', 'Despesas Mensais', 'Despesa', 'Outras despesas', 130851),
    T('f2-07', '2026-11-15', 'Favores prestados', 'Receita', 'Outras receitas', 1300), T('f2-08', '2026-11-15', 'Venda Landing Page', 'Receita', 'Landing Page', 5000),
    T('f2-09', '2026-11-19', 'Venda Landing Page', 'Receita', 'Landing Page', 5000), T('f2-10', '2026-11-24', 'Equilibrar saldo', 'Despesa', 'Outras despesas', 8302),
    T('f2-11', '2026-11-14', 'Melhoria setup', 'Despesa', 'Custos Landing Page', 12116), T('f2-12', '2026-12-01', 'Melhoria setup', 'Despesa', 'Custos Landing Page', 12116),
    T('f2-13', '2026-12-08', 'Salário', 'Receita', 'Salário', 150000), T('f2-14', '2026-12-08', 'Despesas Mensais', 'Despesa', 'Pagamento Laion', 55917),
    T('f2-15', '2026-12-08', 'Despesas Mensais', 'Despesa', 'Cartão de crédito', 18298), T('f2-16', '2026-12-08', 'Despesas Mensais', 'Despesa', 'Iphone 17', 8029),
    // Na planilha este valor era uma despesa. Aqui é transferência: sai do Disponível e fica reservado para a mãe.
    T('f2-17', '2026-12-08', 'Cofrinho (pagar a Dayana em janeiro)', 'Transferência', 'Iphone 17', 45490, { dest: 'Cofrinho Mãe' }),
    T('f2-18', '2026-12-08', 'Investimento', 'Transferência', 'Investimentos', 5000, { dest: 'Investimento' }),
    T('f2-19', '2026-12-01', 'Saldo inicial do cofrinho (venda do iPhone 13 + rendimento)', 'Ajuste', 'Iphone 17', 90043, { bucket: 'Cofrinho Mãe' }),
    T('f2-20', '2026-12-09', 'Ajuste de conciliação (centavos)', 'Ajuste', 'Sem categoria', 2),
    T('f2-21', '2027-01-01', 'Reembolso à mãe — iPhone 17', 'Dívida', 'Iphone 17', 454900, { status: 'Pendente', installments: 10, paidInstallments: 0, bucket: 'Cofrinho Mãe', notes: '10 parcelas de R$ 454,90. Primeiro vencimento em janeiro/2027.' }),
    T('f2-22', '', 'Saldo restante — Diana Modas e Yara Braids', 'Receita', 'Landing Page', 30000, { status: 'Pendente', notes: 'R$ 150,00 de cada cliente. Os sinais de R$ 50,00 já estão nas vendas de novembro.' }),
    T('f2-23', '', 'Conta de luz', 'Despesa', 'Moradia', 17219, { status: 'Planejado' }), T('f2-24', '', 'Academia', 'Despesa', 'Saúde', 3600, { status: 'Planejado' }),
    T('f2-25', '', 'Cabelo', 'Despesa', 'Outras despesas', 4500, { status: 'Planejado' }), T('f2-26', '', 'Internet', 'Despesa', 'Moradia', 7790, { status: 'Planejado' }),
    T('f2-27', '', 'Computador / setup', 'Despesa', 'Compras', 27308, { status: 'Planejado', notes: 'Informado em 2 parcelas. Confirmar se o valor é a parcela ou o total.' }),
    T('f2-28', '2026-12-14', 'Melhoria Setup (cartão)', 'Compra parcelada', 'Custos Landing Page', 12116, { status: 'Pendente', installments: 1 })];
  for (const [id, d] of seeds) await C.saveSilent(id, d);
  await C.saveSilent('f2-init', { module: 'meta', v: 2 });
}

/* ---------- estilos próprios (injetados) ---------- */
function css() {
  const s = document.createElement('style');
  s.textContent = `.fin-tabs{display:flex;gap:6px;margin-bottom:16px;overflow-x:auto;-webkit-overflow-scrolling:touch}
  .fin-tabs button{flex:none;background:#24262a;border:1px solid var(--line);color:var(--muted);border-radius:10px;padding:9px 14px;font-size:11px;font-weight:600}
  .fin-tabs button.on{background:#343238;color:#e5d2ad;border-color:#5a5448}
  .fin-big{font-size:clamp(34px,6vw,52px);letter-spacing:-2px;margin:2px 0 8px}
  .fin-hero .bar{height:12px}.fin-hero .legend b{font-size:15px}
  .tbl-wrap{overflow-x:auto}.tbl{width:100%;border-collapse:collapse;font-size:11px}
  .tbl th,.tbl td{padding:9px 8px;text-align:right;border-bottom:1px solid #34373c;white-space:nowrap}
  .tbl th:first-child,.tbl td:first-child{text-align:left}.tbl th{color:var(--muted);font-size:10px;font-weight:600}
  .tbl tfoot td{font-weight:700;border-bottom:0}`;
  document.head.appendChild(s);
}
