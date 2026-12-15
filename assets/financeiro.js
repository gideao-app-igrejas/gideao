// Gideão 1.63 · Financeiro, etapa 1 (base): visão geral, lançamentos em partidas dobradas, plano de contas,
// caixas e bancos, fundos, fechamento do mês e auditoria. Tudo pelas RPCs fin_* (SQL 48); o banco confere cada regra.
// 1.65 · etapa 2 (SQL 49): aba Culto (contagem com 2 testemunhas, cartões a receber, dízimos por pessoa, recibo, configurar).
// 1.67 · tela organizada: cabeçalho com Novo, menu numa linha (+ Cadastros), sub-abas compactas, resumo em faixa, listas por prazo.
// 1.66 · etapa 3 (SQL 50): aba Contas a pagar (fornecedores, parcelas, pagamento parcial, contas fixas, comprovantes no Storage).
// 1.68 · etapa 4 (SQL 51): aba Banco (importa OFX/CSV, concilia com o que já foi lançado, Lançar agora com regras, aviso no fechamento).
// 1.71 · etapa 6 (SQL 53): aba Folha, em assets/folha.js (este arquivo só abre a aba e empresta os ajudantes).
// 1.69 · etapa 5 (SQL 52): aba Relatórios (Balanço patrimonial e DSP da ITG 2002, com o mesmo período do ano anterior; imprimir/PDF).
(function () {
  'use strict';
  let X = null, box = null, E = null, sub = 'geral', mes = null, unidF = '', cache = {};
  const $ = id => document.getElementById(id);
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const TIPOS = { A: 'Ativo', P: 'Passivo', L: 'Patrimônio líquido', R: 'Receita', D: 'Despesa' };
  const T_CONTA = { caixa: 'Caixa', banco: 'Banco', aplicacao: 'Aplicação' };
  const ORIG = { manual: 'Manual', culto: 'Culto', transf: 'Transferência', abertura: 'Saldo inicial', estorno: 'Estorno', pagar: 'Contas a pagar', ofx: 'Extrato', fundo: 'Entre fundos', folha: 'Folha' };
  const AUD_T = { fin_config: 'Configuração', fin_plano: 'Plano de contas', fin_contas: 'Caixa/banco', fin_fundos: 'Fundo', fin_lancamentos: 'Lançamento', fin_periodos: 'Fechamento', fin_reaberturas: 'Reabertura',
    fin_rapidos: 'Botão do culto', fin_contagens: 'Contagem do culto', fin_contagem_testemunhas: 'Testemunha', fin_cartao_baixas: 'Baixa de cartão',
    fin_fornecedores: 'Fornecedor', fin_pagar: 'Conta a pagar', fin_pagar_baixas: 'Pagamento de conta', fin_pagar_recorrentes: 'Conta fixa', fin_pagar_anexos: 'Comprovante',
    fin_extrato_imports: 'Importação de extrato', fin_extrato: 'Linha do extrato', fin_extrato_grupos: 'Conciliação', fin_extrato_glanc: 'Conciliação (lançamento)', fin_extrato_regras: 'Regra do extrato',
    fin_folhas: 'Folha', fin_folha_pessoas: 'Pessoa da folha', fin_folha_tabelas: 'Tabela INSS/IRRF', fin_folha_contas: 'Contas da folha', fin_folha_pagamentos: 'Pagamento da folha' };

  // ---------- dinheiro sem float: texto → "1234.56" e centavos em BigInt ----------
  function valorTxt(t) {
    t = String(t == null ? '' : t).trim().replace(/\s|R\$/g, ''); if (!t) return null;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (!/^\d+(\.\d{1,2})?$/.test(t)) t = t.replace(/\./g, '');
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(t)) return null;
    const [i, d = ''] = t.split('.'); const s = i.replace(/^0+(?=\d)/, '') + '.' + (d + '00').slice(0, 2);
    return s === '0.00' ? null : s;
  }
  const cent = s => { const [i, d] = String(s).split('.'); return BigInt(i) * 100n + BigInt((d || '0').padEnd(2, '0').slice(0, 2)); };
  const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const brlC = c => { const n = c < 0n, a = n ? -c : c, i = (a / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n ? '-' : '') + 'R$ ' + i + ',' + (a % 100n).toString().padStart(2, '0'); };
  const dBR = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  const mesTit = m => MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4), mesTitM = m => { const t = mesTit(m); return t[0].toUpperCase() + t.slice(1); };
  const mesMais = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01'; };
  const e = s => X.esc(s == null ? '' : String(s));
  const erro = er => (er && er.message || String(er)).replace(/^.*?ERROR:\s*/, '');
  const faltaSql = er => /fin_estado/.test(er && er.message || '') && /does not exist|schema cache|Could not find/i.test(er.message);
  const nivel = () => E ? E.nivel : 0; // 4 admin · 3 gerir · 2 lançar · 1 ver
  const nomeU = u => u ? X.nomeUnid(u) || 'unidade' : 'Igreja toda';
  const ICON = { mais: '<path d="M12 5v14M5 12h14"/>', esq: '<path d="M15 18l-6-6 6-6"/>', dir: '<path d="M9 18l6-6-6-6"/>', cad: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    carteira: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    baixo: '<path d="M6 9l6 6 6-6"/>', predio: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>', engr: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    cfg: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    entra: '<path d="M12 19V5M5 12l7-7 7 7"/>', sai: '<path d="M12 5v14M19 12l-7 7-7-7"/>', troca: '<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', calok: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/>',
    lista: '<path d="M3 7h18M3 12h18M3 17h18"/>', busca: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', filtro: '<path d="M3 6h18M7 12h10M10 18h4"/>',
    banco: '<path d="M3 21h18M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M12 3l9 5H3z"/>', imp: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
    impr: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    pessoas: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>' };
  const ic = k => `<svg class="fin-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  async function rpc(f, a) { const r = await X.sb.rpc(f, a || {}); if (r.error) throw r.error; return r.data; }

  // ---------- entrada ----------
  async function abrir(el, ctx) {
    X = ctx; box = el; if (!mes) { const h = new Date(); mes = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-01'; }
    if (X.unidGestor) unidF = X.unidGestor;
    box.innerHTML = '<h1>Financeiro</h1><p class="mut">Carregando…</p>';
    try { E = await rpc('fin_estado'); }
    catch (er) { box.innerHTML = `<h1>Financeiro</h1><p class="erro">${faltaSql(er) ? 'Rode o supabase/48_fin_base.sql (e depois o 16) no Supabase.' : 'Não foi possível carregar: ' + e(erro(er))}</p>`; return; }
    if (!E.nivel && !E.contar && !E.folha) { box.innerHTML = '<h1>Financeiro</h1><p class="mut">Você não tem acesso ao financeiro.</p>'; return; }
    if (!E.iniciado) return E.nivel ? telaIniciar() : (box.innerHTML = '<h1>Financeiro</h1><div class="card"><p>O financeiro ainda não foi iniciado nesta igreja. Peça ao tesoureiro geral ou ao admin.</p></div>');
    if (!E.nivel && !(sub === 'folha' && E.folha) && !(sub === 'culto' && E.contar)) sub = E.contar ? 'culto' : 'folha'; // 1.65: quem só conta a oferta vê só a aba Culto · 1.71: quem só cuida da folha, só a Folha
    if (E.nivel >= 2) { try { const A = await rpc('fin_pagar_alertas'); venc = A ? (A.vencidas || []).length : 0; } catch (x) { venc = 0; } await bcAtualizaPend(); }
    pintar();
  }

  // 1.67 · menu: 5 telas do dia a dia como abas; cadastros e auditoria no menu "Cadastros"
  const NAV = [['geral', 'Visão geral'], ['culto', 'Culto'], ['pagar', 'Contas a pagar'], ['folha', 'Folha'], ['banco', 'Banco'], ['lanc', 'Lançamentos'], ['rel', 'Relatórios'], ['fech', 'Fechamento']];
  const cadItens = () => [['plano', 'Plano de contas', 'Contas contábeis'], ['contas', 'Caixas e bancos', 'Saldos e saldo inicial'], ['fundos', 'Fundos', 'Geral, Missões, Construção…']]
    .concat(E.nivel && (X.souAdmin || !X.unidGestor) ? [['aud', 'Auditoria', 'Quem mudou o quê']] : []);
  let pend = null, venc = 0; // pend: ação do Novo que espera a aba carregar · venc: contas vencidas (selo do menu)
  function novoItens() {
    const L = [];
    if (E.nivel >= 2) L.push(['ent', 'entra', 'Entrada', 'Dízimo, oferta, doação'], ['sai', 'sai', 'Saída paga agora', 'Já saiu do caixa ou banco'], ['tr', 'troca', 'Transferência', 'Entre caixas e bancos'], ['pagar', 'cal', 'Conta a pagar', 'Boleto, nota, parcelas'], ['ofx', 'imp', 'Importar extrato', 'OFX ou CSV do banco']);
    if (E.contar) L.push(['contagem', 'lista', 'Contagem do culto', 'Com 2 testemunhas']);
    if (E.folha) L.push(['folha', 'pessoas', 'Folha do mês', 'Pastores, autônomos e CLT']);
    return L;
  }
  const ddHtml = L => `<div class="fn-dd">${L.map(([k, i, t, d]) => `<button type="button" ${k}>${i ? ic(i) : ''}<span>${t}<small>${d}</small></span></button>`).join('')}</div>`;
  function topo() {
    const comMes = ['geral', 'lanc'].includes(sub) || (sub === 'culto' && cuSub === 'lista' && !CG) || (sub === 'pagar' && pgSub === 'lista' && pgFil !== 'abertas') || (sub === 'banco' && bcSub === 'conc');
    const comU = X.multi && !X.unidGestor && sub !== 'banco' && (comMes || sub === 'pagar' || sub === 'rel');
    const selU = comU ? `<label class="fn-sel">${ic('predio')}<select id="finU" aria-label="Unidade"><option value="">Igreja toda</option>${X.unidades.filter(u => u.ativo !== false).map(u => `<option value="${u.id}" ${u.id === unidF ? 'selected' : ''}>${e(u.nome)}</option>`).join('')}</select></label>` : '';
    const mesH = comMes ? `<div class="fn-mes"><button type="button" data-fmes="-1" aria-label="Mês anterior">${ic('esq')}</button><b>${mesTitM(mes)}</b><button type="button" data-fmes="1" aria-label="Próximo mês" ${mes >= E.hoje.slice(0, 8) + '01' && !(sub === 'pagar' && pgFil === 'mes') ? 'disabled' : ''}>${ic('dir')}</button></div>` : '';
    const NV = novoItens(), novo = NV.length ? `<div class="fn-ddw"><button type="button" class="fn-pri" data-fdd>${ic('mais')} Novo</button>${ddHtml(NV.map(([k, i, t, d]) => [`data-fnovo="${k}"`, i, t, d]))}</div>` : '';
    const CAD = cadItens(), cadOn = CAD.find(c => c[0] === sub);
    const nav = !E.nivel && !E.folha ? '' : `<nav class="fn-nav">${NAV.filter(([k]) => k === 'folha' ? E.folha : E.nivel || (k === 'culto' && E.contar)).map(([k, t]) => `<button type="button" class="${sub === k ? 'on' : ''}" data-fsub="${k}">${t}${k === 'pagar' && venc ? ` <span class="fn-bdg">${venc}</span>` : ''}${k === 'banco' && bcPend ? ` <span class="fn-bdg az">${bcPend}</span>` : ''}</button>`).join('')}
      ${!E.nivel ? '' : `<span class="fn-sp"></span><div class="fn-ddw fn-dir"><button type="button" class="${cadOn ? 'on' : ''}" data-fdd>${ic('cfg')} ${cadOn ? cadOn[1] : 'Cadastros'} ${ic('baixo')}</button>${ddHtml(CAD.map(([k, t, d]) => [`data-fsub="${k}"`, '', t, d]))}</div>`}</nav>`;
    const papel = E.nivel >= 3 ? 'Tesouraria' : E.nivel === 2 ? 'Lançamentos' : E.nivel ? 'Consulta' : E.contar ? 'Contagem do culto' : 'Folha';
    return `<div class="fn-hd"><div class="fn-hic">${ic('carteira')}</div><div class="fn-ht"><h1>Financeiro</h1><p>${papel}${X.unidGestor ? ' · ' + e(nomeU(X.unidGestor)) : ''} · desde ${dBR(E.data_corte)}</p></div>
      <div class="fn-hac">${mesH}${selU}${novo}</div></div>${nav}<div id="finCorpo"><p class="mut">Carregando…</p></div>`;
  }
  // sub-abas compactas (segmentado) + botão Configurar à direita
  function segHtml(tabs, cur, attr, cfg) {
    const t = tabs.filter(x => x[0] !== 'config'), c = tabs.find(x => x[0] === 'config');
    return `<div class="fn-sub">${t.length > 1 ? `<div class="fn-seg">${t.map(([k, n]) => `<button type="button" class="${cur === k ? 'on' : ''}" ${attr}="${k}">${n}</button>`).join('')}</div>` : '<span></span>'}
      ${c && cfg !== false ? `<button type="button" class="fn-ico ${cur === 'config' ? 'on' : ''}" ${attr}="config" title="Configurar">${ic('engr')}<span>Configurar</span></button>` : ''}</div>`;
  }
  const vazio = (i, t, d, bts) => `<div class="fn-vazio"><div class="fn-bola">${ic(i)}</div><h3>${t}</h3><p>${d}</p>${bts ? `<div class="linha-acoes">${bts}</div>` : ''}</div>`;
  let ddLig = false;
  function pintar() {
    box.innerHTML = topo();
    box.querySelectorAll('[data-fsub]').forEach(b => b.onclick = () => { sub = b.dataset.fsub; if (sub === 'culto') { cuSub = 'lista'; CG = null; } if (sub === 'pagar') pgSub = 'lista'; if (sub === 'folha' && window.GID_FOLHA) window.GID_FOLHA.inicio(); bcSel.clear(); pintar(); });
    box.querySelectorAll('[data-fmes]').forEach(b => b.onclick = () => { mes = mesMais(mes, +b.dataset.fmes); pintar(); });
    box.querySelectorAll('[data-fdd]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const d = b.nextElementSibling, ab = !d.classList.contains('on');
      box.querySelectorAll('.fn-dd.on').forEach(x => x.classList.remove('on')); d.classList.toggle('on', ab);
      if (ab && b.closest('.fn-nav')) { const r = b.getBoundingClientRect(); Object.assign(d.style, { position: 'fixed', top: r.bottom + 6 + 'px', right: Math.max(12, innerWidth - r.right) + 'px' }); } }); // no menu que desliza (celular), fixo na tela para não ser cortado
    if (!ddLig) { ddLig = true; const fe = () => document.querySelectorAll('.fn-dd.on').forEach(x => x.classList.remove('on')); document.addEventListener('click', fe); addEventListener('resize', fe); }
    box.querySelectorAll('[data-fnovo]').forEach(b => b.onclick = () => novoExec(b.dataset.fnovo));
    if ($('finU')) $('finU').onchange = () => { unidF = $('finU').value; pintar(); };
    const f = { geral: telaGeral, lanc: telaLanc, plano: telaPlano, contas: telaContas, fundos: telaFundos, fech: telaFech, aud: telaAud, culto: telaCulto, pagar: telaPagar, banco: telaBanco, rel: telaRel, folha: telaFolha }[sub] || telaGeral;
    f().catch(er => { const c = $('finCorpo'); if (c) c.innerHTML = `<p class="erro">${e(erro(er))}</p>`; });
  }
  // o "Novo" do cabeçalho: lançamento abre direto; conta a pagar e contagem abrem quando a aba carregar
  function novoExec(k) {
    box.querySelectorAll('.fn-dd.on').forEach(x => x.classList.remove('on'));
    if (['ent', 'sai', 'tr'].includes(k)) return novoLanc(k);
    if (k === 'folha') { pend = k; sub = 'folha'; if (window.GID_FOLHA) window.GID_FOLHA.inicio(); return pintar(); }
    if (k === 'ofx') { pend = k; sub = 'banco'; bcSub = 'conc'; return pintar(); }
    pend = k; sub = k === 'pagar' ? 'pagar' : 'culto'; pgSub = 'lista'; cuSub = 'lista'; CG = null; pintar();
  }
  const corpo = h => { const c = $('finCorpo'); if (c) c.innerHTML = h; return c; };
  const recarregar = msg => { if (msg) X.alertaRapido(msg); cache = {}; X.fecharModal(); pintar(); };
  async function dados(k, f) { if (!cache[k]) cache[k] = await f(); return cache[k]; }
  const plano = () => dados('plano', () => rpc('fin_plano_lista'));
  const contas = () => dados('contas', () => rpc('fin_contas_lista'));
  const fundos = () => dados('fundos', () => rpc('fin_fundos_lista'));

  // ---------- primeira vez ----------
  function telaIniciar() {
    if (E.nivel < 3) { box.innerHTML = '<h1>Financeiro</h1><div class="card"><p>O financeiro ainda não foi iniciado nesta igreja. Peça ao tesoureiro geral ou ao admin.</p></div>'; return; }
    const ini = E.hoje.slice(0, 4) + '-01-01';
    box.innerHTML = `<h1>Financeiro</h1><div class="card fin-ini"><h2>Vamos começar</h2>
      <p class="mut">A <b>data de corte</b> é o dia em que o Gideão passa a valer. Os saldos de caixa e banco desse dia entram como saldo inicial, e nada se lança antes dela. Depois do primeiro lançamento, ela não muda.</p>
      <label for="finCorte">Data de corte</label><input type="date" id="finCorte" value="${ini}" max="${E.hoje}">
      <p style="margin:16px 0 8px"><b>Plano de contas</b></p>
      <div class="fin-opc"><button type="button" class="card fin-op" data-fini="itg"><b>Usar o padrão</b><span class="mut">Modelo de entidade religiosa (ITG 2002). Dá para editar depois.</span></button>
        <button type="button" class="card fin-op" data-fini="csv"><b>Importar o meu</b><span class="mut">Arquivo CSV da contadora. Você confere antes de gravar.</span></button>
        <button type="button" class="card fin-op" data-fini="vazio"><b>Começar em branco</b><span class="mut">Você digita as contas uma a uma.</span></button></div>
      <p class="erro" id="finIniErro"></p></div>`;
    box.querySelectorAll('[data-fini]').forEach(b => b.onclick = async () => {
      const dc = $('finCorte').value; if (!dc) return ($('finIniErro').textContent = 'Informe a data de corte.');
      if (b.dataset.fini === 'csv') return importarCsv(async linhas => { await rpc('fin_iniciar', { p_data_corte: dc, p_modelo: 'vazio' }); return rpc('fin_plano_importar', { p_linhas: linhas }); });
      b.disabled = true;
      try { E = await rpc('fin_iniciar', { p_data_corte: dc, p_modelo: b.dataset.fini }); sub = b.dataset.fini === 'vazio' ? 'plano' : 'contas'; cache = {}; X.alertaRapido('Financeiro iniciado ✓'); pintar(); }
      catch (er) { b.disabled = false; $('finIniErro').textContent = erro(er); }
    });
  }

  // ---------- Visão geral ----------
  async function telaGeral() {
    const [R, F, C] = await Promise.all([rpc('fin_resumo', { p_mes: mes, p_unidade: unidF || null }), fundos(), contas()]);
    const m = R.meses[R.meses.length - 1] || { receitas: 0, despesas: 0 }, res = (+m.receitas) - (+m.despesas);
    const max = Math.max(1, ...R.meses.map(x => Math.max(+x.receitas, +x.despesas)));
    const kpi = (r, v, s, cls = '') => `<div class="${cls}"><span><i></i>${r}</span><b>${v}</b><small>${s}</small></div>`;
    const cs = C.filter(c => c.ativo && (!unidF || c.unidade_id === unidF || !c.unidade_id));
    const totG = (R.despesas_grupo || []).reduce((a, g) => a + (+g.valor), 0) || 1;
    corpo(`${R.fechado ? `<p class="fin-aviso">${ic('cad')} ${mesTit(mes)} está fechado. Correção, só com o admin reabrindo o mês.</p>` : ''}
      <div class="fn-res">${kpi('Entradas', brl(m.receitas), R.lancamentos + ' lançamento(s) no mês', 'ok')}${kpi('Saídas', brl(m.despesas), 'despesas do mês', 'sai')}
        ${kpi('Resultado', brl(res), res >= 0 ? 'superávit' : 'déficit', res >= 0 ? 'ok' : 'sai')}${kpi('Disponível', brl(R.disponivel), (+R.restrito ? brl(R.restrito) + ' com destino certo' : 'caixa, bancos e aplicações') + ' no fim do mês', 'b')}</div>
      <div class="fin-2">
        <section class="card"><h3>Entradas e saídas · 6 meses</h3><div class="fin-barras">${R.meses.map(x => `<div class="fin-bm" title="${mesTit(x.mes)}: entradas ${brl(x.receitas)}, saídas ${brl(x.despesas)}"><div class="fin-bb"><i class="ok" style="height:${(+x.receitas) / max * 100}%"></i><i class="sai" style="height:${(+x.despesas) / max * 100}%"></i></div><small>${MESES[+x.mes.slice(5, 7) - 1].slice(0, 3)}</small></div>`).join('')}</div>
          <p class="fin-leg"><span><i class="ok"></i>Entradas</span><span><i class="sai"></i>Saídas</span></p></section>
        <section class="card"><h3>Para onde foi o dinheiro</h3>${(R.despesas_grupo || []).length ? R.despesas_grupo.map(g => `<div class="fin-gr"><span>${e(g.grupo || 'Outras')}</span><b>${brl(g.valor)}</b><div class="barra"><i style="width:${Math.round((+g.valor) / totG * 100)}%"></i></div></div>`).join('') : '<p class="mut">Nenhuma saída neste mês.</p>'}</section>
      </div>
      <div class="fin-2">
        <section class="card"><h3>Fundos</h3>${F.filter(f => f.ativo).map(f => `<div class="fin-ln"><span>${e(f.nome)}${f.restrito ? ' <span class="pill fin-rest">destino certo</span>' : ''}</span><b class="${+f.saldo < 0 ? 'neg' : ''}">${brl(f.saldo)}</b></div>`).join('')}<p class="mut fin-nota">Saldo de hoje em caixa, bancos e aplicações.</p></section>
        <section class="card"><h3>Caixas e bancos</h3>${cs.length ? cs.map(c => `<div class="fin-ln"><span>${e(c.nome)}${X.multi ? `<small class="mut"> · ${e(nomeU(c.unidade_id))}</small>` : ''}</span><b class="${+c.saldo < 0 ? 'neg' : ''}">${brl(c.saldo)}</b></div>`).join('') : `<p class="mut">Nenhum caixa ou banco cadastrado.</p>${nivel() >= 3 ? '<button type="button" class="btn peq" data-fir="contas">Cadastrar</button>' : ''}`}</section>
      </div>`);
    box.querySelectorAll('[data-fir]').forEach(b => b.onclick = () => { sub = b.dataset.fir; pintar(); });
  }

  // ---------- Lançamentos ----------
  let busca = '';
  async function telaLanc() {
    const [L, R] = await Promise.all([rpc('fin_lista', { p_mes: mes, p_unidade: unidF || null, p_busca: busca || null, p_limite: 300 }), rpc('fin_resumo', { p_mes: mes, p_unidade: unidF || null })]);
    const pode = nivel() >= 2 && !R.fechado;
    const c = corpo(`<div class="fin-bar"><label class="fn-busca">${ic('busca')}<input type="search" id="finBusca" placeholder="Buscar no histórico ou nº" value="${e(busca)}"></label>
        ${R.fechado ? `<span class="pill fin-fech">${ic('cad')} mês fechado</span>` : ''}</div>
      ${L.itens.length ? `<div class="fin-tab"><table><thead><tr><th>Nº</th><th>Data</th><th>Histórico</th><th class="n">Valor</th></tr></thead><tbody>${L.itens.map(l => `<tr data-flanc="${l.id}" class="${l.estornado_por ? 'estornado' : ''}">
          <td data-l="Nº">${l.numero}</td><td data-l="Data">${dBR(l.data)}</td><td data-l="Histórico"><b>${e(l.historico)}</b><br><small class="mut">${e(ORIG[l.origem] || l.origem)}${X.multi ? ' · ' + e(nomeU(l.unidade_id)) : ''}${l.estornado_por ? ' · estornado pelo nº ' + l.estornado_por : ''}${l.estorno_de ? ' · estorna o nº ' + l.estorno_de : ''}</small></td>
          <td data-l="Valor" class="n">${brl(l.valor)}</td></tr>`).join('')}</tbody></table></div>${L.total > L.itens.length ? `<p class="mut">Mostrando ${L.itens.length} de ${L.total}. Use a busca.</p>` : ''}`
      : busca ? `<p class="mut">Nenhum lançamento em ${mesTit(mes)} com essa busca.</p>` : vazio('lista', 'Nenhum lançamento em ' + mesTit(mes), 'Entradas, saídas e transferências do mês aparecem aqui. As contagens do culto e as contas pagas entram sozinhas.', pode ? `<button type="button" class="fn-pri" id="lcNovo">${ic('mais')} Novo lançamento</button>` : '')}`);
    let t; $('finBusca').oninput = () => { clearTimeout(t); t = setTimeout(() => { busca = $('finBusca').value.trim(); telaLanc(); }, 400); };
    if ($('lcNovo')) $('lcNovo').onclick = () => novoLanc();
    c.querySelectorAll('[data-flanc]').forEach(r => r.onclick = () => verLanc(r.dataset.flanc));
  }

  async function verLanc(id) {
    let l; try { l = await rpc('fin_ver_lanc', { p_id: id }); } catch (er) { return alert(erro(er)); }
    const podeEst = nivel() >= 2 && !l.estornado_por && l.origem !== 'estorno';
    X.abrirModal(`<div class="fin-wide"><h2>Lançamento nº ${l.numero}</h2><p class="mut">${dBR(l.data)} · ${e(ORIG[l.origem] || l.origem)}${X.multi ? ' · ' + e(nomeU(l.unidade_id)) : ''} · por ${e(l.autor || '—')}</p>
      <p><b>${e(l.historico)}</b></p>${l.estornado_por ? `<p class="fin-aviso">Estornado pelo lançamento nº ${l.estornado_por}.</p>` : ''}${l.estorno_de ? `<p class="fin-aviso">Este é o estorno do nº ${l.estorno_de}. Motivo: ${e(l.motivo)}</p>` : ''}
      <div class="fin-tab"><table><thead><tr><th>Conta</th><th>Fundo</th><th class="n">Débito</th><th class="n">Crédito</th></tr></thead><tbody>${l.partidas.map(p => `<tr><td data-l="Conta">${e(p.plano)}${p.conta ? `<br><small class="mut">${e(p.conta)}</small>` : ''}${p.historico ? `<br><small class="mut">${e(p.historico)}</small>` : ''}</td><td data-l="Fundo">${e(p.fundo)}</td><td data-l="Débito" class="n">${+p.debito ? brl(p.debito) : ''}</td><td data-l="Crédito" class="n">${+p.credito ? brl(p.credito) : ''}</td></tr>`).join('')}</tbody></table></div>
      <div id="finEst"></div><div class="linha-acoes" style="margin-top:14px">${podeEst ? '<button type="button" class="btn perigo" id="finEstBt">Estornar</button>' : ''}<button type="button" class="btn" id="finFecha">Fechar</button></div></div>`);
    $('finFecha').onclick = X.fecharModal;
    if ($('finEstBt')) $('finEstBt').onclick = () => {
      $('finEst').innerHTML = `<div class="card fin-sub"><p class="mut" style="margin-top:0">O estorno lança o inverso deste lançamento (mesma data se o mês está aberto; senão, hoje). Nada é apagado.</p>
        <label for="finMot">Motivo</label><input id="finMot" maxlength="150" placeholder="Ex.: valor contado errado"><p class="erro" id="finEstErro"></p>
        <button type="button" class="btn perigo" id="finEstOk">Confirmar estorno</button></div>`;
      $('finEstBt').remove(); $('finMot').focus();
      $('finEstOk').onclick = async () => { $('finEstOk').disabled = true;
        try { await rpc('fin_estornar', { p_id: id, p_motivo: $('finMot').value }); recarregar('Estornado ✓'); } catch (er) { $('finEstOk').disabled = false; $('finEstErro').textContent = erro(er); } };
    };
  }

  // formulário: Entrada, Saída, Transferência entre caixas/bancos ou Partidas (avançado)
  async function novoLanc(m0) {
    const [P, C, F] = await Promise.all([plano(), contas(), fundos()]);
    const an = P.filter(p => p.analitica && p.ativo), cAt = C.filter(c => c.ativo), fAt = F.filter(f => f.ativo);
    const vinc = new Set(C.map(c => c.plano_id));
    const opsPl = tipos => an.filter(p => tipos.includes(p.tipo) && !vinc.has(p.id)).map(p => `<option value="${p.id}">${e(p.codigo + ' ' + p.nome)}</option>`).join('');
    const opsF = fAt.map(f => `<option value="${f.id}" ${f.padrao ? 'selected' : ''}>${e(f.nome)}${f.restrito ? ' (destino certo)' : ''}</option>`).join('');
    const opsC = u => cAt.filter(c => !c.unidade_id || c.unidade_id === u).map(c => `<option value="${c.id}">${e(c.nome)}</option>`).join('');
    if (!cAt.length) return alert('Cadastre antes um caixa ou banco (aba Caixas e bancos).');
    let modo = m0 || 'ent';
    const selU = X.multi && !X.unidGestor ? `<div><label for="flU">Unidade</label><select id="flU"><option value="">Igreja toda</option>${X.unidades.filter(u => u.ativo !== false).map(u => `<option value="${u.id}" ${u.id === unidF ? 'selected' : ''}>${e(u.nome)}</option>`).join('')}</select></div>` : '';
    const hojeM = E.hoje.slice(0, 7) === mes.slice(0, 7) ? E.hoje : mes.slice(0, 8) + String(new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate()).padStart(2, '0');
    X.abrirModal(`<div class="fin-wide"><h2>Novo lançamento</h2>
      <div class="linha-acoes fin-modos">${[['ent', 'Entrada'], ['sai', 'Saída'], ['tr', 'Transferência'], ['av', 'Partidas']].map(([k, t]) => `<button type="button" class="btn peq ${k === modo ? 'pri' : ''}" data-fmodo="${k}">${t}</button>`).join('')}</div>
      <div class="grade fin-g"><div><label for="flD">Data</label><input type="date" id="flD" value="${hojeM}" min="${E.data_corte}" max="${E.hoje}"></div>${selU}
        <div class="fin-span"><label for="flH">Histórico</label><input id="flH" maxlength="200" placeholder="Ex.: Dízimos e ofertas do culto de domingo"></div></div>
      <div id="flCorpo"></div><p class="erro" id="flErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="flOk">Lançar</button><button type="button" class="btn" id="flCanc">Cancelar</button></div></div>`);
    const un = () => X.unidGestor || ($('flU') ? $('flU').value : '') || null;
    const linhaAv = () => `<div class="fin-pl"><select data-k="p"><option value="">Conta…</option>${an.map(p => `<option value="${p.id}">${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</select>
      <select data-k="c" style="visibility:hidden" aria-label="Caixa/banco"></select><select data-k="f">${opsF}</select><input data-k="d" inputmode="decimal" placeholder="Débito"><input data-k="k" inputmode="decimal" placeholder="Crédito"><button type="button" class="btn peq" data-fdel aria-label="Tirar linha">×</button></div>`;
    const pinta = () => {
      document.querySelectorAll('[data-fmodo]').forEach(b => b.classList.toggle('pri', b.dataset.fmodo === modo));
      const u = un(), val = `<div><label for="flV">Valor</label><input id="flV" inputmode="decimal" placeholder="0,00"></div>`, fu = `<div><label for="flF">Fundo</label><select id="flF">${opsF}</select></div>`;
      $('flCorpo').innerHTML = modo === 'ent' ? `<div class="grade fin-g">${val}<div><label for="flC">Entrou em</label><select id="flC">${opsC(u)}</select></div><div><label for="flP">Conta de receita</label><select id="flP">${opsPl(['R'])}</select></div>${fu}</div>`
        : modo === 'sai' ? `<div class="grade fin-g">${val}<div><label for="flC">Saiu de</label><select id="flC">${opsC(u)}</select></div><div><label for="flP">Conta de despesa</label><select id="flP">${opsPl(['D', 'P', 'A'])}</select></div>${fu}</div>`
        : modo === 'tr' ? `<div class="grade fin-g">${val}<div><label for="flC">De</label><select id="flC">${opsC(u)}</select></div><div><label for="flC2">Para</label><select id="flC2">${opsC(u)}</select></div>${fu}</div><p class="mut">Ex.: depósito do caixa no banco.</p>`
        : `<p class="mut" style="margin:0 0 8px">Débitos e créditos precisam fechar no total e em cada fundo.</p><div id="flLinhas">${linhaAv()}${linhaAv()}</div>
          <div class="linha-acoes"><button type="button" class="btn peq" id="flMais">${ic('mais')} Linha</button><span id="flSoma" class="mut"></span></div>`;
      if (modo === 'av') {
        const lig = () => { document.querySelectorAll('.fin-pl').forEach(l => {
            const sp = l.querySelector('[data-k=p]'), sc = l.querySelector('[data-k=c]');
            sp.onchange = () => { const ok = vinc.has(sp.value); sc.style.visibility = ok ? 'visible' : 'hidden'; sc.innerHTML = ok ? cAt.filter(c => c.plano_id === sp.value && (!c.unidade_id || c.unidade_id === un())).map(c => `<option value="${c.id}">${e(c.nome)}</option>`).join('') : ''; };
            l.querySelector('[data-fdel]').onclick = () => { if (document.querySelectorAll('.fin-pl').length > 2) l.remove(); soma(); };
            l.querySelectorAll('input').forEach(i => i.oninput = soma); }); };
        const soma = () => { let d = 0n, c = 0n; document.querySelectorAll('.fin-pl').forEach(l => { const a = valorTxt(l.querySelector('[data-k=d]').value), b = valorTxt(l.querySelector('[data-k=k]').value); if (a) d += cent(a); if (b) c += cent(b); });
          $('flSoma').innerHTML = `Débitos ${brlC(d)} · Créditos ${brlC(c)} ${d === c && d > 0n ? '<b class="fin-okt">fecha</b>' : `<b class="neg">diferença ${brlC(d - c)}</b>`}`; };
        $('flMais').onclick = () => { $('flLinhas').insertAdjacentHTML('beforeend', linhaAv()); lig(); };
        lig(); soma();
      }
    };
    document.querySelectorAll('[data-fmodo]').forEach(b => b.onclick = () => { modo = b.dataset.fmodo; pinta(); });
    if ($('flU')) $('flU').onchange = pinta;
    $('flCanc').onclick = X.fecharModal; pinta(); $('flH').focus();
    $('flOk').onclick = async () => {
      const er = t => ($('flErro').textContent = t), cid = id => cAt.find(c => c.id === id);
      let parts = [];
      if (modo === 'av') {
        for (const l of document.querySelectorAll('.fin-pl')) {
          const p = l.querySelector('[data-k=p]').value, d = l.querySelector('[data-k=d]').value.trim(), k = l.querySelector('[data-k=k]').value.trim();
          if (!p && !d && !k) continue; if (!p) return er('Escolha a conta de todas as linhas.');
          const dv = d ? valorTxt(d) : null, kv = k ? valorTxt(k) : null;
          if ((d && !dv) || (k && !kv)) return er('Valor inválido. Use 1.234,56.'); if (!!dv === !!kv) return er('Cada linha tem débito ou crédito (só um).');
          const sc = l.querySelector('[data-k=c]');
          parts.push({ plano_id: p, conta_id: vinc.has(p) ? sc.value || null : null, fundo_id: l.querySelector('[data-k=f]').value, debito: dv, credito: kv });
        }
        if (parts.length < 2) return er('Preencha pelo menos 2 linhas.');
      } else {
        const v = valorTxt($('flV').value); if (!v) return er('Informe o valor (ex.: 150,00).');
        const f = $('flF').value, c1 = cid($('flC').value); if (!c1) return er('Escolha o caixa ou banco.');
        if (modo === 'tr') { const c2 = cid($('flC2').value); if (!c2 || c2.id === c1.id) return er('Escolha caixas/bancos diferentes.');
          parts = [{ plano_id: c2.plano_id, conta_id: c2.id, fundo_id: f, debito: v }, { plano_id: c1.plano_id, conta_id: c1.id, fundo_id: f, credito: v }]; }
        else { const p = $('flP').value; if (!p) return er('Escolha a conta.');
          parts = modo === 'ent' ? [{ plano_id: c1.plano_id, conta_id: c1.id, fundo_id: f, debito: v }, { plano_id: p, fundo_id: f, credito: v }]
                                 : [{ plano_id: p, fundo_id: f, debito: v }, { plano_id: c1.plano_id, conta_id: c1.id, fundo_id: f, credito: v }]; }
      }
      $('flOk').disabled = true;
      try { await rpc('fin_lancar', { p_unidade: un(), p_data: $('flD').value, p_historico: $('flH').value, p_partidas: parts }); mes = $('flD').value.slice(0, 8) + '01'; recarregar('Lançado ✓'); }
      catch (x) { $('flOk').disabled = false; er(erro(x)); }
    };
  }

  // ---------- Plano de contas ----------
  async function telaPlano() {
    const P = await plano(), g = nivel() >= 3, livre = g && !E.tem_mov;
    const fil = (cache.plFil || '').toLowerCase(), viz = fil ? P.filter(p => (p.codigo + ' ' + p.nome + ' ' + (p.codigo_ext || '')).toLowerCase().includes(fil)) : P;
    const c = corpo(`<div class="fin-bar"><input type="search" id="plBusca" placeholder="Buscar conta" value="${e(cache.plFil || '')}">
        ${g ? `<button type="button" class="btn pri" id="plNova">${ic('mais')} Nova conta</button>` : ''}${livre ? '<button type="button" class="btn" id="plCsv">Importar CSV</button><button type="button" class="btn" id="plItg">Usar o padrão ITG</button>' : ''}</div>
      ${P.length ? `<div class="fin-tab fin-plano"><table><thead><tr><th>Código</th><th>Conta</th><th>Tipo</th><th>Cód. contadora</th>${g ? '<th></th>' : ''}</tr></thead><tbody>${viz.map(p => `<tr class="${p.analitica ? '' : 'sint'} ${p.ativo ? '' : 'inat'}">
          <td data-l="Código">${e(p.codigo)}</td><td data-l="Conta" style="padding-left:${8 + (p.codigo.split('.').length - 1) * 14}px">${e(p.nome)}${p.ativo ? '' : ' <span class="pill">inativa</span>'}${p.caixa ? ' <small class="mut">· caixa/banco</small>' : ''}</td>
          <td data-l="Tipo">${TIPOS[p.tipo]}${p.natureza !== ({ A: 'D', D: 'D' }[p.tipo] || 'C') ? ' <small class="mut">(redutora)</small>' : ''}</td><td data-l="Contadora">${e(p.codigo_ext || '')}</td>
          ${g ? `<td class="fin-acs"><button type="button" class="btn peq" data-pled="${p.id}">Editar</button>${!p.analitica ? '' : p.mov || p.caixa ? (p.ativo ? `<button type="button" class="btn peq" data-plina="${p.id}">Inativar</button>` : '') : `<button type="button" class="btn peq perigo" data-pldel="${p.id}">Excluir</button>`}</td>` : ''}</tr>`).join('')}</tbody></table></div>`
      : `<p class="mut">O plano de contas está vazio.${g ? ' Use “Nova conta”, “Importar CSV” ou “Usar o padrão ITG”.' : ''}</p>`}
      <p class="mut fin-nota">Só as contas analíticas (sem contas dentro) recebem lançamento. Conta com lançamento não é excluída: inative.${E.tem_mov ? ' Como já existem lançamentos, o plano muda conta a conta.' : ''}</p>`);
    let t; $('plBusca').oninput = () => { clearTimeout(t); t = setTimeout(() => { cache.plFil = $('plBusca').value.trim(); telaPlano(); }, 300); };
    if ($('plNova')) $('plNova').onclick = () => editarPlano(null, P);
    if ($('plItg')) $('plItg').onclick = async () => { if (P.length && !confirm('Trocar o plano atual pelo padrão ITG 2002?')) return;
      try { const n = await rpc('fin_plano_padrao'); recarregar(n + ' contas carregadas ✓'); } catch (er) { alert(erro(er)); } };
    if ($('plCsv')) $('plCsv').onclick = () => importarCsv(linhas => rpc('fin_plano_importar', { p_linhas: linhas }));
    c.querySelectorAll('[data-pled]').forEach(b => b.onclick = () => editarPlano(P.find(p => p.id === b.dataset.pled), P));
    c.querySelectorAll('[data-pldel]').forEach(b => b.onclick = async () => { const p = P.find(x => x.id === b.dataset.pldel); if (!confirm(`Excluir a conta ${p.codigo} ${p.nome}?`)) return;
      try { await rpc('fin_plano_excluir', { p_id: p.id }); recarregar('Conta excluída ✓'); } catch (er) { alert(erro(er)); } });
    c.querySelectorAll('[data-plina]').forEach(b => b.onclick = async () => { const p = P.find(x => x.id === b.dataset.plina);
      try { await rpc('fin_plano_salvar', { p_id: p.id, p_codigo: p.codigo, p_nome: p.nome, p_tipo: p.tipo, p_natureza: p.natureza, p_codigo_ext: p.codigo_ext, p_ativo: false }); recarregar('Conta inativada ✓'); } catch (er) { alert(erro(er)); } });
  }

  function editarPlano(p, P) {
    const trava = p && p.mov;
    X.abrirModal(`<h2>${p ? 'Editar conta' : 'Nova conta'}</h2>
      <div class="grade fin-g"><div><label for="pcC">Código</label><input id="pcC" value="${e(p ? p.codigo : '')}" placeholder="Ex.: 5.2.1.11" ${trava ? 'disabled' : ''}></div>
        <div class="fin-span"><label for="pcN">Nome</label><input id="pcN" maxlength="100" value="${e(p ? p.nome : '')}"></div>
        <div><label for="pcT">Tipo</label><select id="pcT" ${trava ? 'disabled' : ''}><option value="">Igual ao da conta-mãe</option>${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${p && p.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label for="pcNa">Natureza</label><select id="pcNa" ${trava ? 'disabled' : ''}><option value="">Normal do tipo</option><option value="D" ${p && p.natureza === 'D' ? 'selected' : ''}>Devedora</option><option value="C" ${p && p.natureza === 'C' ? 'selected' : ''}>Credora</option></select></div>
        <div><label for="pcE">Código na contadora</label><input id="pcE" maxlength="30" value="${e(p ? p.codigo_ext : '')}"></div>
        ${p ? `<div><label class="fin-chk"><input type="checkbox" id="pcA" ${p.ativo ? 'checked' : ''}> Ativa</label></div>` : ''}</div>
      <p class="mut" id="pcPai"></p>${trava ? '<p class="mut">Esta conta tem lançamentos: código, tipo e natureza não mudam.</p>' : ''}<p class="erro" id="pcErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="pcOk">Salvar</button><button type="button" class="btn" id="pcCanc">Cancelar</button></div>`);
    const mae = () => { const c = $('pcC').value.trim(); const m = P.filter(x => c.startsWith(x.codigo + '.') && (!p || x.id !== p.id)).sort((a, b) => b.codigo.length - a.codigo.length)[0];
      $('pcPai').textContent = c ? (m ? `Fica dentro de ${m.codigo} ${m.nome} (${TIPOS[m.tipo]}).` : 'Conta de primeiro nível: escolha o tipo.') : ''; };
    $('pcC').oninput = mae; mae(); $('pcCanc').onclick = X.fecharModal;
    $('pcOk').onclick = async () => { $('pcOk').disabled = true;
      try { await rpc('fin_plano_salvar', { p_id: p ? p.id : null, p_codigo: $('pcC').value, p_nome: $('pcN').value, p_tipo: $('pcT').value || null, p_natureza: $('pcNa').value || null,
          p_codigo_ext: $('pcE').value, p_ativo: $('pcA') ? $('pcA').checked : true }); recarregar('Conta salva ✓'); }
      catch (er) { $('pcOk').disabled = false; $('pcErro').textContent = erro(er); } };
  }

  // CSV da contadora: código; nome; tipo; natureza; código dela (cabeçalho opcional; ; , ou tab)
  function importarCsv(gravar) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.txt,text/csv';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return; if (f.size > 1024 * 1024) return alert('Arquivo grande demais (máximo 1 MB).');
      let txt = await f.text(); if (/�/.test(txt)) txt = new TextDecoder('windows-1252').decode(await f.arrayBuffer());
      const ls = txt.split(/\r?\n/).filter(l => l.trim()), sep = [';', '\t', ','].find(s => (ls[0] || '').includes(s)) || ';';
      const tp = t => { t = (t || '').trim().toUpperCase(); return { ATIVO: 'A', PASSIVO: 'P', 'PATRIMÔNIO LÍQUIDO': 'L', 'PATRIMONIO LIQUIDO': 'L', PL: 'L', RECEITA: 'R', RECEITAS: 'R', DESPESA: 'D', DESPESAS: 'D' }[t] || t.slice(0, 1) || null; };
      const nt = t => { t = (t || '').trim().toUpperCase(); return t ? (t.startsWith('C') ? 'C' : t.startsWith('D') ? 'D' : t) : null; };
      const cel = l => l.split(sep).map(x => x.trim().replace(/^"|"$/g, ''));
      const linhas = [], erros = [], vistos = new Set();
      ls.forEach((l, i) => { const [cod, nome, ti, na, ext] = cel(l); if (i === 0 && !/^\d/.test(cod || '')) return;
        const o = { codigo: (cod || '').replace(/\s/g, ''), nome: nome || '', tipo: tp(ti), natureza: nt(na), codigo_ext: ext || null };
        if (!/^\d{1,6}(\.\d{1,6}){0,7}$/.test(o.codigo)) erros.push(`Linha ${i + 1}: código "${cod || ''}" inválido.`);
        else if (vistos.has(o.codigo)) erros.push(`Linha ${i + 1}: código ${o.codigo} repetido.`);
        if (o.nome.length < 2) erros.push(`Linha ${i + 1}: falta o nome.`);
        if (o.tipo && !'APLRD'.includes(o.tipo)) erros.push(`Linha ${i + 1}: tipo "${ti}" (use Ativo, Passivo, PL, Receita ou Despesa).`);
        vistos.add(o.codigo); linhas.push(o); });
      if (!linhas.length) return alert('Nenhuma conta encontrada no arquivo.');
      X.abrirModal(`<div class="fin-wide"><h2>Conferir o plano importado</h2><p class="mut">${linhas.length} conta(s) em <b>${e(f.name)}</b>. Colunas: código, nome, tipo, natureza, código da contadora. Tipo e natureza em branco seguem a conta-mãe.</p>
        ${erros.length ? `<div class="fin-aviso neg">${erros.slice(0, 12).map(e).join('<br>')}${erros.length > 12 ? `<br>… e mais ${erros.length - 12}` : ''}</div>` : ''}
        <div class="fin-tab fin-prev"><table><thead><tr><th>Código</th><th>Nome</th><th>Tipo</th><th>Nat.</th><th>Contadora</th></tr></thead><tbody>${linhas.slice(0, 400).map(o => `<tr><td>${e(o.codigo)}</td><td>${e(o.nome)}</td><td>${e(o.tipo ? TIPOS[o.tipo] || o.tipo : '↑')}</td><td>${e(o.natureza || '↑')}</td><td>${e(o.codigo_ext || '')}</td></tr>`).join('')}</tbody></table></div>
        ${linhas.length > 400 ? `<p class="mut">Mostrando 400 de ${linhas.length}.</p>` : ''}<p class="erro" id="imErro"></p>
        <div class="linha-acoes"><button type="button" class="btn pri" id="imOk" ${erros.length ? 'disabled' : ''}>Gravar o plano</button><button type="button" class="btn" id="imCanc">Cancelar</button></div></div>`);
      $('imCanc').onclick = X.fecharModal;
      $('imOk').onclick = async () => { $('imOk').disabled = true;
        try { const n = await gravar(linhas); E = await rpc('fin_estado'); sub = 'plano'; recarregar(n + ' contas importadas ✓'); }
        catch (er) { $('imOk').disabled = false; $('imErro').textContent = erro(er); } };
    };
    inp.click();
  }

  // ---------- Caixas e bancos ----------
  async function telaContas() {
    const [C, P] = await Promise.all([contas(), plano()]), g = nivel() >= 3;
    const c = corpo(`<div class="fin-bar"><span class="mut">Cada caixa, conta bancária ou aplicação fica ligada a uma conta analítica do Ativo.</span>
        ${g ? `<button type="button" class="btn pri" id="ctNova">${ic('mais')} Novo caixa/banco</button>` : ''}${nivel() === 4 && C.some(x => x.ativo) ? '<button type="button" class="btn" id="ctAbre">Saldo inicial</button>' : ''}</div>
      ${C.length ? `<div class="fin-cards">${C.map(x => `<div class="card fin-ct ${x.ativo ? '' : 'inat'}"><span class="pill">${T_CONTA[x.tipo]}</span><b>${e(x.nome)}</b>
          <small class="mut">${e(x.plano)}${x.banco ? ' · ' + e(x.banco) : ''}${x.agencia ? ' ag. ' + e(x.agencia) : ''}${x.numero ? ' c/c ' + e(x.numero) : ''}${X.multi ? ' · ' + e(nomeU(x.unidade_id)) : ''}</small>
          <span class="fin-sd ${+x.saldo < 0 ? 'neg' : ''}">${brl(x.saldo)}</span>${x.ativo ? '' : '<span class="pill">inativo</span>'}
          ${g ? `<div class="linha-acoes"><button type="button" class="btn peq" data-cted="${x.id}">Editar</button>${x.mov ? (x.ativo ? `<button type="button" class="btn peq" data-ctina="${x.id}">Inativar</button>` : '') : `<button type="button" class="btn peq perigo" data-ctdel="${x.id}">Excluir</button>`}</div>` : ''}</div>`).join('')}</div>`
      : '<p class="mut">Nenhum caixa ou banco ainda.</p>'}`);
    if ($('ctNova')) $('ctNova').onclick = () => editarConta(null, P);
    if ($('ctAbre')) $('ctAbre').onclick = () => saldoInicial(C, P);
    const salvar = (x, extra) => rpc('fin_conta_salvar', Object.assign({ p_id: x.id, p_unidade: x.unidade_id, p_nome: x.nome, p_tipo: x.tipo, p_plano: x.plano_id, p_banco: x.banco, p_agencia: x.agencia, p_numero: x.numero, p_ativo: x.ativo }, extra));
    c.querySelectorAll('[data-cted]').forEach(b => b.onclick = () => editarConta(C.find(x => x.id === b.dataset.cted), P));
    c.querySelectorAll('[data-ctina]').forEach(b => b.onclick = async () => { try { await salvar(C.find(x => x.id === b.dataset.ctina), { p_ativo: false }); recarregar('Inativado ✓'); } catch (er) { alert(erro(er)); } });
    c.querySelectorAll('[data-ctdel]').forEach(b => b.onclick = async () => { const x = C.find(y => y.id === b.dataset.ctdel); if (!confirm(`Excluir ${x.nome}?`)) return;
      try { await rpc('fin_conta_excluir', { p_id: x.id }); recarregar('Excluído ✓'); } catch (er) { alert(erro(er)); } });
  }

  function editarConta(x, P) {
    const at = P.filter(p => p.tipo === 'A' && p.analitica && p.ativo), trava = x && x.mov;
    if (!at.length) return alert('O plano de contas não tem conta analítica de Ativo (ex.: 1.1.1.01 Caixa).');
    const pad = t => (at.find(p => p.codigo === ({ caixa: '1.1.1.01', banco: '1.1.1.02', aplicacao: '1.1.1.03' })[t]) || at[0]).id;
    const selU = X.multi ? `<div><label for="ctU">Unidade</label><select id="ctU" ${trava ? 'disabled' : ''}>${X.unidGestor ? '' : '<option value="">Igreja toda</option>'}${X.unidades.filter(u => u.ativo !== false && (!X.unidGestor || u.id === X.unidGestor)).map(u => `<option value="${u.id}" ${x && x.unidade_id === u.id ? 'selected' : ''}>${e(u.nome)}</option>`).join('')}</select></div>` : '';
    X.abrirModal(`<h2>${x ? 'Editar' : 'Novo'} caixa/banco</h2>
      <div class="grade fin-g"><div><label for="ctT">Tipo</label><select id="ctT">${Object.entries(T_CONTA).map(([k, t]) => `<option value="${k}" ${x && x.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="fin-span"><label for="ctN">Nome</label><input id="ctN" maxlength="60" value="${e(x ? x.nome : '')}" placeholder="Ex.: Caixa da sede, Banco do Brasil"></div>${selU}
        <div class="fin-span"><label for="ctP">Conta contábil</label><select id="ctP" ${trava ? 'disabled' : ''}>${at.map(p => `<option value="${p.id}" ${(x ? x.plano_id : pad('caixa')) === p.id ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</select></div>
        <div><label for="ctB">Banco</label><input id="ctB" maxlength="60" value="${e(x ? x.banco : '')}"></div><div><label for="ctA">Agência</label><input id="ctA" maxlength="20" value="${e(x ? x.agencia : '')}"></div>
        <div><label for="ctC">Conta</label><input id="ctC" maxlength="30" value="${e(x ? x.numero : '')}"></div>${x ? `<div><label class="fin-chk"><input type="checkbox" id="ctAt" ${x.ativo ? 'checked' : ''}> Ativo</label></div>` : ''}</div>
      ${trava ? '<p class="mut">Já tem lançamentos: conta contábil e unidade não mudam.</p>' : ''}<p class="erro" id="ctErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="ctOk">Salvar</button><button type="button" class="btn" id="ctCanc">Cancelar</button></div>`);
    if (!x) $('ctT').onchange = () => { $('ctP').value = pad($('ctT').value); };
    $('ctCanc').onclick = X.fecharModal;
    $('ctOk').onclick = async () => { $('ctOk').disabled = true;
      try { await rpc('fin_conta_salvar', { p_id: x ? x.id : null, p_unidade: $('ctU') ? $('ctU').value || null : X.unidGestor || null, p_nome: $('ctN').value, p_tipo: $('ctT').value, p_plano: $('ctP').value,
          p_banco: $('ctB').value, p_agencia: $('ctA').value, p_numero: $('ctC').value, p_ativo: $('ctAt') ? $('ctAt').checked : true }); recarregar('Salvo ✓'); }
      catch (er) { $('ctOk').disabled = false; $('ctErro').textContent = erro(er); } };
  }

  // saldo inicial (admin): na data de corte, contrapartida no Patrimônio Líquido
  async function saldoInicial(C, P) {
    const F = await fundos(), pl = P.filter(p => p.tipo === 'L' && p.analitica && p.ativo);
    if (!pl.length) return alert('O plano não tem conta analítica de Patrimônio Líquido (ex.: 3.1.1.01 Patrimônio social).');
    X.abrirModal(`<h2>Saldo inicial</h2><p class="mut">Valor que cada caixa/banco tinha em ${dBR(E.data_corte)} (data de corte). Entra como lançamento de abertura.</p>
      <div class="grade fin-g"><div class="fin-span"><label for="siC">Caixa/banco</label><select id="siC">${C.filter(c => c.ativo).map(c => `<option value="${c.id}">${e(c.nome)}</option>`).join('')}</select></div>
        <div><label for="siV">Valor</label><input id="siV" inputmode="decimal" placeholder="0,00"></div><div><label for="siF">Fundo</label><select id="siF">${F.filter(f => f.ativo).map(f => `<option value="${f.id}" ${f.padrao ? 'selected' : ''}>${e(f.nome)}</option>`).join('')}</select></div>
        <div class="fin-span"><label for="siP">Contrapartida</label><select id="siP">${pl.map(p => `<option value="${p.id}" ${p.codigo === '3.1.1.01' ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</select></div></div>
      <p class="erro" id="siErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="siOk">Lançar saldo inicial</button><button type="button" class="btn" id="siCanc">Cancelar</button></div>`);
    $('siCanc').onclick = X.fecharModal;
    $('siOk').onclick = async () => { const v = valorTxt($('siV').value); if (!v) return ($('siErro').textContent = 'Informe o valor.');
      const ct = C.find(c => c.id === $('siC').value), f = $('siF').value; $('siOk').disabled = true;
      try { await rpc('fin_abertura', { p_unidade: ct.unidade_id, p_partidas: [{ plano_id: ct.plano_id, conta_id: ct.id, fundo_id: f, debito: v }, { plano_id: $('siP').value, fundo_id: f, credito: v }] }); recarregar('Saldo inicial lançado ✓'); }
      catch (er) { $('siOk').disabled = false; $('siErro').textContent = erro(er); } };
  }

  // ---------- Fundos ----------
  async function telaFundos() {
    const F = await fundos(), g = nivel() >= 3;
    const c = corpo(`<div class="fin-bar"><span class="mut">Fundo com destino certo (Missões, Construção, Social…) só paga o que é dele e nunca fica negativo.</span>
        ${g ? `<button type="button" class="btn pri" id="fuNovo">${ic('mais')} Novo fundo</button>` : ''}${nivel() === 4 ? '<button type="button" class="btn" id="fuTr">Transferir entre fundos</button>' : ''}</div>
      <div class="fin-cards">${F.map(f => `<div class="card fin-ct ${f.ativo ? '' : 'inat'}"><span class="pill ${f.restrito ? 'fin-rest' : ''}">${f.restrito ? 'destino certo' : 'livre'}</span><b>${e(f.nome)}</b>
        <span class="fin-sd ${+f.saldo < 0 ? 'neg' : ''}">${brl(f.saldo)}</span>${f.ativo ? '' : '<span class="pill">inativo</span>'}
        ${g ? `<div class="linha-acoes"><button type="button" class="btn peq" data-fued="${f.id}">Editar</button>${f.padrao ? '' : f.mov ? (f.ativo ? `<button type="button" class="btn peq" data-fuina="${f.id}">Inativar</button>` : '') : `<button type="button" class="btn peq perigo" data-fudel="${f.id}">Excluir</button>`}</div>` : ''}</div>`).join('')}</div>`);
    if ($('fuNovo')) $('fuNovo').onclick = () => editarFundo(null);
    if ($('fuTr')) $('fuTr').onclick = () => transferirFundo(F);
    c.querySelectorAll('[data-fued]').forEach(b => b.onclick = () => editarFundo(F.find(f => f.id === b.dataset.fued)));
    c.querySelectorAll('[data-fuina]').forEach(b => b.onclick = async () => { const f = F.find(x => x.id === b.dataset.fuina);
      try { await rpc('fin_fundo_salvar', { p_id: f.id, p_nome: f.nome, p_restrito: f.restrito, p_ativo: false }); recarregar('Fundo inativado ✓'); } catch (er) { alert(erro(er)); } });
    c.querySelectorAll('[data-fudel]').forEach(b => b.onclick = async () => { const f = F.find(x => x.id === b.dataset.fudel); if (!confirm(`Excluir o fundo ${f.nome}?`)) return;
      try { await rpc('fin_fundo_excluir', { p_id: f.id }); recarregar('Fundo excluído ✓'); } catch (er) { alert(erro(er)); } });
  }

  function editarFundo(f) {
    X.abrirModal(`<h2>${f ? 'Editar' : 'Novo'} fundo</h2><label for="fuN">Nome</label><input id="fuN" maxlength="60" value="${e(f ? f.nome : '')}" placeholder="Ex.: Missões" ${f && f.padrao ? 'disabled' : ''}>
      ${f && f.padrao ? '<p class="mut">O fundo Geral é livre e fica sempre ativo.</p>' : `<label class="fin-chk"><input type="checkbox" id="fuR" ${f && f.restrito ? 'checked' : ''}> Destino certo (só paga o que é dele)</label>${f ? `<label class="fin-chk"><input type="checkbox" id="fuA" ${f.ativo ? 'checked' : ''}> Ativo</label>` : ''}`}
      <p class="erro" id="fuErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="fuOk" ${f && f.padrao ? 'disabled' : ''}>Salvar</button><button type="button" class="btn" id="fuCanc">Cancelar</button></div>`);
    $('fuCanc').onclick = X.fecharModal;
    $('fuOk').onclick = async () => { $('fuOk').disabled = true;
      try { await rpc('fin_fundo_salvar', { p_id: f ? f.id : null, p_nome: $('fuN').value, p_restrito: $('fuR') ? $('fuR').checked : false, p_ativo: $('fuA') ? $('fuA').checked : true }); recarregar('Fundo salvo ✓'); }
      catch (er) { $('fuOk').disabled = false; $('fuErro').textContent = erro(er); } };
  }

  async function transferirFundo(F) {
    const [C, P] = await Promise.all([contas(), plano()]), pl = P.filter(p => p.tipo === 'L' && p.analitica && p.ativo), fa = F.filter(f => f.ativo);
    if (!pl.length) return alert('O plano não tem conta analítica de Patrimônio Líquido.');
    const opF = fa.map(f => `<option value="${f.id}">${e(f.nome)}</option>`).join('');
    X.abrirModal(`<h2>Transferir entre fundos</h2><p class="mut">O dinheiro continua no mesmo caixa/banco; muda o destino dele. Fica registrado com o motivo.</p>
      <div class="grade fin-g"><div><label for="tfD">Do fundo</label><select id="tfD">${opF}</select></div><div><label for="tfP">Para o fundo</label><select id="tfP">${opF}</select></div>
        <div><label for="tfC">Caixa/banco</label><select id="tfC">${C.filter(c => c.ativo).map(c => `<option value="${c.id}">${e(c.nome)}</option>`).join('')}</select></div><div><label for="tfV">Valor</label><input id="tfV" inputmode="decimal" placeholder="0,00"></div>
        <div class="fin-span"><label for="tfL">Contrapartida no PL</label><select id="tfL">${pl.map(p => `<option value="${p.id}" ${p.codigo === '3.3.1.01' ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</select></div>
        <div class="fin-span"><label for="tfM">Motivo</label><input id="tfM" maxlength="150" placeholder="Ex.: decisão da assembleia de 10/12"></div></div>
      <p class="erro" id="tfErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="tfOk">Transferir</button><button type="button" class="btn" id="tfCanc">Cancelar</button></div>`);
    $('tfCanc').onclick = X.fecharModal;
    $('tfOk').onclick = async () => { const v = valorTxt($('tfV').value); if (!v) return ($('tfErro').textContent = 'Informe o valor.'); $('tfOk').disabled = true;
      try { await rpc('fin_transferir_fundo', { p_conta: $('tfC').value, p_de: $('tfD').value, p_para: $('tfP').value, p_valor: v, p_plano_pl: $('tfL').value, p_motivo: $('tfM').value }); recarregar('Transferido ✓'); }
      catch (er) { $('tfOk').disabled = false; $('tfErro').textContent = erro(er); } };
  }

  // ---------- Fechamento ----------
  async function telaFech() {
    const M = await rpc('fin_periodos'), g = nivel() >= 3, adm = nivel() === 4;
    const prox = M.slice().reverse().find(m => m.status === 'aberto'), ult = M.find(m => m.status === 'fechado');
    const c = corpo(`<p class="mut" style="margin-top:0">Mês fechado não recebe lançamento nem estorno. Fecha-se em ordem, do mais antigo para o mais novo. Só o admin reabre, com motivo, e o motivo fica registrado.</p>
      <div class="fin-tab"><table><thead><tr><th>Mês</th><th>Situação</th><th></th></tr></thead><tbody>${M.map(m => `<tr><td data-l="Mês"><b>${mesTitM(m.mes)}</b></td>
        <td data-l="Situação">${m.status === 'fechado' ? `<span class="pill fin-fech">${ic('cad')} fechado</span> <small class="mut">${m.fechado_em ? 'em ' + new Date(m.fechado_em).toLocaleDateString('pt-BR') : ''}${m.fechado_por ? ' por ' + e(m.fechado_por) : ''}</small>` : '<span class="pill">aberto</span>'}${m.reaberturas ? ` <small class="mut">· reaberto ${m.reaberturas}×</small>` : ''}</td>
        <td class="fin-acs">${g && prox && m.mes === prox.mes ? `<button type="button" class="btn peq pri" data-ffech="${m.mes}">Fechar o mês</button>` : ''}${adm && ult && m.mes === ult.mes ? `<button type="button" class="btn peq" data-freab="${m.mes}">Reabrir</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`);
    c.querySelectorAll('[data-ffech]').forEach(b => b.onclick = async () => {
      let av = ''; try { const p = await rpc('fin_extrato_pendentes', { p_mes: b.dataset.ffech }); if (+p.total) av = `Atenção: ${p.total} linha(s) do extrato de ${mesTit(b.dataset.ffech)} ainda não foram conciliadas (${p.contas.map(x => x.nome + ': ' + x.n).join(', ')}).\n\n`; } catch (x) { /* SQL 51 ainda não rodado */ }
      if (!confirm(`${av}Fechar ${mesTit(b.dataset.ffech)}${av ? ' mesmo assim' : ''}? Depois disso só o admin reabre.`)) return;
      try { await rpc('fin_fechar', { p_mes: b.dataset.ffech }); recarregar('Mês fechado ✓'); } catch (er) { alert(erro(er)); } });
    c.querySelectorAll('[data-freab]').forEach(b => b.onclick = () => {
      X.abrirModal(`<h2>Reabrir ${mesTit(b.dataset.freab)}</h2><label for="rbM">Motivo</label><input id="rbM" maxlength="300" placeholder="Ex.: a contadora pediu correção do nº 152">
        <p class="erro" id="rbErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="rbOk">Reabrir</button><button type="button" class="btn" id="rbCanc">Cancelar</button></div>`);
      $('rbCanc').onclick = X.fecharModal;
      $('rbOk').onclick = async () => { $('rbOk').disabled = true;
        try { await rpc('fin_reabrir', { p_mes: b.dataset.freab, p_motivo: $('rbM').value }); recarregar('Mês reaberto ✓'); } catch (er) { $('rbOk').disabled = false; $('rbErro').textContent = erro(er); } };
    });
  }

  // ---------- Auditoria ----------
  let audPag = 0;
  async function telaAud() {
    const A = await rpc('fin_auditoria', { p_limite: 50, p_offset: audPag * 50 });
    const ACAO = { insert: 'criou', update: 'alterou', delete: 'excluiu' };
    const dif = a => { if (a.acao !== 'update' || !a.antes || !a.depois) return ''; return Object.keys(a.depois).filter(k => JSON.stringify(a.antes[k]) !== JSON.stringify(a.depois[k]))
      .map(k => `${e(k)}: ${e(JSON.stringify(a.antes[k]))} → ${e(JSON.stringify(a.depois[k]))}`).join('<br>'); };
    const nome = a => { const r = a.depois || a.antes || {}; return r.numero ? 'nº ' + r.numero : r.culto ? r.culto + ' · ' + dBR(r.data) : r.codigo ? r.codigo + ' ' + (r.nome || '') : r.nome || (r.competencia ? mesTit(r.competencia) : ''); };
    const c = corpo(`<p class="mut" style="margin-top:0">Tudo o que muda no financeiro fica aqui. Ninguém apaga.</p>
      ${A.length ? `<div class="fin-tab"><table><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr></thead><tbody>${A.map(a => `<tr><td data-l="Quando">${new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td><td data-l="Quem">${e(a.quem || 'sistema')}</td>
        <td data-l="O quê"><b>${ACAO[a.acao] || e(a.acao)}</b> ${e(AUD_T[a.tabela] || a.tabela)} <span class="mut">${e(nome(a))}</span>${dif(a) ? `<br><small class="mut fin-dif">${dif(a)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Nada registrado.</p>'}
      <div class="linha-acoes">${audPag ? '<button type="button" class="btn peq" data-fpag="-1">Mais novos</button>' : ''}${A.length === 50 ? '<button type="button" class="btn peq" data-fpag="1">Mais antigos</button>' : ''}</div>`);
    c.querySelectorAll('[data-fpag]').forEach(b => b.onclick = () => { audPag = Math.max(0, audPag + +b.dataset.fpag); telaAud(); });
  }

  // ================= 1.65 · Culto: contagem com 2 testemunhas, cartões a receber, dízimos (SQL 49) =================
  let cuSub = 'lista', CU = null, CG = null, cgEdit = -1, ent = null;
  const FORMAS = { dinheiro: 'Dinheiro', pix: 'PIX', debito: 'Débito', credito: 'Crédito' };
  const CEDS = ['200', '100', '50', '20', '10', '5', '2', '1', '0.50', '0.25', '0.10', '0.05'];
  const v2 = n => (+n || 0).toFixed(2); // número do banco → "12.30"
  const cnpjF = c => (c || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  const cuCorpo = h => { const c = $('cuCorpo'); if (c) c.innerHTML = h; return c; };

  async function telaCulto() {
    CU = await rpc('fin_culto_dados', { p_mes: mes });
    if (CG) return cgEditar();
    const tabs = [['lista', 'Contagens']];
    if (CU.nivel >= 2) tabs.push(['cartoes', 'Cartões a receber'], ['dizimos', 'Dízimos por pessoa']);
    if (CU.nivel >= 3) tabs.push(['config', 'Configurar']);
    if (!tabs.some(t => t[0] === cuSub)) cuSub = 'lista';
    corpo(`${tabs.length > 1 ? segHtml(tabs, cuSub, 'data-cus') : ''}<div id="cuCorpo"><p class="mut">Carregando…</p></div>`);
    box.querySelectorAll('[data-cus]').forEach(b => b.onclick = () => { cuSub = b.dataset.cus; pintar(); });
    await ({ lista: cuLista, cartoes: cuCartoes, dizimos: cuDizimos, config: cuConfig }[cuSub])();
  }

  // ---------- lista de contagens ----------
  function cuLista() {
    const L = CU.lista, semCfg = !CU.rapidos.some(r => r.ativo);
    const espera = L.filter(k => k.status === 'aguardando' && k.testemunhas.some(t => t.eu && !t.ok));
    const card = k => { const ok = k.testemunhas.filter(t => t.ok).length, eu = espera.includes(k);
      const st = k.status === 'lancada' ? (k.estornado ? '<span class="pill fin-estp">estornada</span>' : `<span class="pill fin-okp">lançada nº ${k.numero}</span>`)
        : k.status === 'aguardando' ? `<span class="pill fin-esp">${eu ? 'confira' : 'testemunhas ' + ok + '/2'}</span>` : '<span class="pill">rascunho</span>';
      return `<button type="button" class="card fin-cg ${eu ? 'eu' : ''}" data-cg="${k.id}"><span class="fin-cg-t"><b>${e(k.culto)}</b>${st}</span>
        <small class="mut">${dBR(k.data)}${X.multi ? ' · ' + e(nomeU(k.unidade_id)) : ''} · contou ${e(k.contou || '—')}</small>
        <span class="fin-cg-f">${Object.keys(FORMAS).filter(f => +k.formas[f]).map(f => `<span>${FORMAS[f]} ${brl(k.formas[f])}</span>`).join('')}</span>
        <b class="fin-cg-v">${brl(k.total)}</b>${k.devolvida && k.status === 'rascunho' ? `<small class="fin-dev">Devolvida: ${e(k.devolvida)}</small>` : ''}</button>`; };
    const c = cuCorpo(`${espera.length ? `<p class="fin-aviso">${espera.length > 1 ? espera.length + ' contagens esperam' : 'Uma contagem espera'} a sua conferência como testemunha.</p>` : ''}
      ${semCfg ? `<p class="fin-aviso">${CU.nivel >= 3 ? 'Antes da primeira contagem, configure os botões (Dízimo, Oferta…) na aba Configurar.' : 'O tesoureiro ainda não configurou os botões do culto (Dízimo, Oferta…).'}</p>` : ''}
      ${L.length ? `<div class="fin-cards">${espera.concat(L.filter(k => !espera.includes(k))).map(card).join('')}</div><p class="mut fin-nota">Quem contou fecha a contagem e 2 testemunhas conferem no próprio celular. Na 2ª confirmação vira um lançamento.</p>`
        : vazio('lista', 'Nenhuma contagem em ' + mesTit(mes), 'Quem contou fecha a contagem e 2 testemunhas conferem no próprio celular. Na 2ª confirmação vira um lançamento.', CU.contar && !semCfg ? `<button type="button" class="fn-pri" id="cgNova">${ic('mais')} Nova contagem</button>` : '')}`);
    const nova = () => {
      const u = X.unidGestor || unidF || null, pri = t => (CU.contas.find(x => x.tipo === t && x.unidade_id === u) || CU.contas.find(x => x.tipo === t && !x.unidade_id) || {}).id || null;
      CG = { id: null, unidade_id: u, data: CU.hoje, culto: '', evento_id: null, caixa_id: pri('caixa'), banco_id: pri('banco'), obs: '', itens: [], cedulas: {}, devolvida: null };
      cgEdit = -1; ent = null; cgEditar();
    };
    if ($('cgNova')) $('cgNova').onclick = nova;
    if (pend === 'contagem') { pend = null; if (semCfg) X.alertaRapido('Configure antes os botões do culto.'); else return nova(); }
    c.querySelectorAll('[data-cg]').forEach(b => b.onclick = () => cgAbrir(b.dataset.cg));
  }

  async function cgAbrir(id) {
    let v; try { v = await rpc('fin_contagem_ver', { p_id: id }); } catch (er) { return alert(erro(er)); }
    if (v.status === 'rascunho' && CU.contar && (v.minha || CU.nivel >= 2)) {
      CG = { id: v.id, unidade_id: v.unidade_id, data: v.data, culto: v.culto, evento_id: v.evento_id, caixa_id: v.caixa_id, banco_id: v.banco_id, obs: v.obs || '', devolvida: v.devolvida,
        itens: v.itens.map(i => ({ rapido_id: i.rapido_id, forma: i.forma, valor: v2(i.valor), membro_id: i.membro_id, membro: i.membro })),
        cedulas: Object.fromEntries(v.cedulas.map(c => [v2(c.valor).replace(/\.00$/, ''), String(c.qtd)])) };
      cgEdit = -1; ent = null; return cgEditar();
    }
    cgVer(v);
  }

  // ---------- editar a contagem (rascunho) ----------
  function cgEditar() {
    const rap = CU.rapidos.filter(r => r.ativo), nomeR = id => (CU.rapidos.find(r => r.id === id) || {}).nome || '?';
    if (!ent) ent = { r: (rap[0] || {}).id, f: 'dinheiro', membro: null };
    const u = () => CG.unidade_id, cts = t => CU.contas.filter(c => c.tipo === t && (!c.unidade_id || c.unidade_id === u()));
    const evs = CU.eventos.filter(v => !v.unidade_id || !u() || v.unidade_id === u());
    const optC = t => `<option value="">${t === 'caixa' ? 'Sem dinheiro' : 'Sem PIX'}</option>` + cts(t).map(c => `<option value="${c.id}" ${(t === 'caixa' ? CG.caixa_id : CG.banco_id) === c.id ? 'selected' : ''}>${e(c.nome)}</option>`).join('');
    const selU = X.multi && !X.unidGestor ? `<div><label for="cgU">Unidade</label><select id="cgU"><option value="">Igreja toda</option>${X.unidades.filter(x => x.ativo !== false).map(x => `<option value="${x.id}" ${x.id === CG.unidade_id ? 'selected' : ''}>${e(x.nome)}</option>`).join('')}</select></div>` : '';
    corpo(`<div class="fin-cgh"><button type="button" class="btn peq" id="cgVolta" aria-label="Voltar">${ic('esq')}</button><h2>${CG.id ? 'Contagem do culto' : 'Nova contagem'}</h2></div>
      ${CG.devolvida ? `<p class="fin-aviso neg"><b>A testemunha devolveu:</b> ${e(CG.devolvida)}</p>` : ''}
      <div class="grade fin-g">
        ${evs.length ? `<div><label for="cgEv">Culto</label><select id="cgEv">${evs.map(v => `<option value="${v.id}" ${CG.evento_id === v.id ? 'selected' : ''}>${e(v.nome)} · ${new Date(v.inicio).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</option>`).join('')}<option value="" ${CG.evento_id ? '' : 'selected'}>Outro (digitar)</option></select></div>` : ''}
        <div id="cgNomeW" ${evs.length && CG.evento_id ? 'hidden' : ''}><label for="cgNome">Nome do culto</label><input id="cgNome" maxlength="80" value="${e(CG.evento_id ? '' : CG.culto)}" placeholder="Ex.: Culto de domingo à noite"></div>
        <div><label for="cgD">Data</label><input type="date" id="cgD" value="${CG.data}" min="${CU.data_corte}" max="${CU.hoje}"></div>${selU}
        <div><label for="cgCx">Dinheiro fica no</label><select id="cgCx">${optC('caixa')}</select></div><div><label for="cgBc">PIX cai no</label><select id="cgBc">${optC('banco')}</select></div></div>
      <section class="card fin-ent"><div class="fin-chips" role="group" aria-label="Tipo">${rap.map(r => `<button type="button" class="${ent.r === r.id ? 'on' : ''}" data-cgr="${r.id}">${e(r.nome)}</button>`).join('')}</div>
        <div class="fin-chips peq" role="group" aria-label="Forma">${Object.entries(FORMAS).map(([k, t]) => `<button type="button" class="${ent.f === k ? 'on' : ''}" data-cgf="${k}">${t}</button>`).join('')}</div>
        <div class="fin-entl"><input id="cgV" inputmode="decimal" placeholder="Valor (0,00)" autocomplete="off"><div id="cgPw" class="fin-pes"></div>
          <button type="button" class="btn pri" id="cgAdd">${cgEdit >= 0 ? 'Salvar linha' : ic('mais') + ' Adicionar'}</button>${cgEdit >= 0 ? '<button type="button" class="btn" id="cgAddC">Cancelar</button>' : ''}</div><p class="erro" id="cgEntErro"></p></section>
      <div id="cgItens"></div>
      <details class="card fin-cedw" ${Object.values(CG.cedulas).some(q => +q) ? 'open' : ''}><summary>Cédulas e moedas <span class="mut">(opcional: confere o dinheiro)</span></summary>
        <div class="fin-ced">${CEDS.map(c => `<label><span>${brl(c)}</span><input data-ced="${c.replace(/\.00$/, '')}" inputmode="numeric" value="${e(CG.cedulas[c.replace(/\.00$/, '')] || '')}" placeholder="0"></label>`).join('')}</div><p id="cgCedS" class="mut"></p></details>
      <label for="cgObs">Observação</label><input id="cgObs" maxlength="300" value="${e(CG.obs)}" placeholder="Opcional">
      <p class="erro" id="cgErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="cgFechar">Fechar e chamar testemunhas</button><button type="button" class="btn" id="cgSalvar">Salvar rascunho</button>${CG.id ? '<button type="button" class="btn perigo" id="cgExc">Excluir</button>' : ''}</div>`);
    const lerCab = () => { CG.data = $('cgD').value; CG.caixa_id = $('cgCx').value || null; CG.banco_id = $('cgBc').value || null; CG.obs = $('cgObs').value;
      CG.evento_id = $('cgEv') ? $('cgEv').value || null : null; CG.culto = CG.evento_id ? (evs.find(v => v.id === CG.evento_id) || {}).nome || '' : $('cgNome').value.trim(); };
    if ($('cgEv')) $('cgEv').onchange = () => { $('cgNomeW').hidden = !!$('cgEv').value; if (!$('cgEv').value) $('cgNome').focus(); };
    if ($('cgU')) $('cgU').onchange = () => { lerCab(); CG.unidade_id = $('cgU').value || null; CG.caixa_id = CG.banco_id = null; cgEditar(); };
    $('cgVolta').onclick = () => { if (CG.itens.length && !CG.id && !confirm('Sair sem salvar a contagem?')) return; CG = null; pintar(); };
    // entrada rápida
    const pintaPes = () => { const r = CU.rapidos.find(x => x.id === ent.r), w = $('cgPw');
      if (!r || !r.pede_membro) { ent.membro = null; w.innerHTML = ''; return; }
      w.innerHTML = ent.membro ? `<span class="fin-pesn">${e(ent.membro.nome)} <button type="button" id="cgPx" aria-label="Tirar pessoa">×</button></span>`
        : `<input id="cgP" placeholder="Quem deu? (opcional)" autocomplete="off"><div id="cgPr" class="fin-pesr"></div>`;
      if ($('cgPx')) $('cgPx').onclick = () => { ent.membro = null; pintaPes(); };
      if ($('cgP')) { let t; $('cgP').oninput = () => { clearTimeout(t); const q = $('cgP').value.trim(); if (q.length < 2) return ($('cgPr').innerHTML = '');
        t = setTimeout(async () => { let L = []; try { L = await rpc('fin_membros_busca', { p_txt: q }); } catch (x) { /* sem lista */ }
          if (!$('cgPr')) return; $('cgPr').innerHTML = L.length ? L.map(p => `<button type="button" data-pid="${p.id}">${e(p.nome)}</button>`).join('') : '<small class="mut">Ninguém com esse nome.</small>';
          $('cgPr').querySelectorAll('[data-pid]').forEach(b => b.onclick = () => { ent.membro = { id: b.dataset.pid, nome: b.textContent }; pintaPes(); $('cgV').focus(); }); }, 300); }; }
    };
    box.querySelectorAll('[data-cgr]').forEach(b => b.onclick = () => { ent.r = b.dataset.cgr; box.querySelectorAll('[data-cgr]').forEach(x => x.classList.toggle('on', x === b)); pintaPes(); $('cgV').focus(); });
    box.querySelectorAll('[data-cgf]').forEach(b => b.onclick = () => { ent.f = b.dataset.cgf; box.querySelectorAll('[data-cgf]').forEach(x => x.classList.toggle('on', x === b)); $('cgV').focus(); });
    const add = () => { const v = valorTxt($('cgV').value); if (!v) return ($('cgEntErro').textContent = 'Informe o valor (ex.: 50,00).');
      if (!ent.r) return ($('cgEntErro').textContent = 'Escolha Dízimo, Oferta…');
      const it = { rapido_id: ent.r, forma: ent.f, valor: v, membro_id: ent.membro ? ent.membro.id : null, membro: ent.membro ? ent.membro.nome : null };
      if (cgEdit >= 0) { CG.itens[cgEdit] = it; cgEdit = -1; lerCab(); ent.membro = null; return cgEditar(); }
      CG.itens.push(it); $('cgV').value = ''; $('cgEntErro').textContent = ''; ent.membro = null; pintaPes(); pintaItens(); $('cgV').focus(); };
    $('cgAdd').onclick = add; $('cgV').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } };
    if ($('cgAddC')) $('cgAddC').onclick = () => { cgEdit = -1; lerCab(); ent.membro = null; cgEditar(); };
    if (cgEdit >= 0) { const it = CG.itens[cgEdit]; $('cgV').value = it.valor.replace('.', ','); }
    pintaPes();
    // itens e totais
    const din = () => CG.itens.filter(i => i.forma === 'dinheiro').reduce((a, i) => a + cent(i.valor), 0n);
    const somaCed = () => CEDS.reduce((a, c) => a + cent(c) * BigInt(parseInt(CG.cedulas[c.replace(/\.00$/, '')] || '0', 10) || 0), 0n);
    const pintaCed = () => { const s = somaCed(), d = din(); $('cgCedS').innerHTML = s ? `Cédulas e moedas: <b>${brlC(s)}</b> · dinheiro lançado: <b>${brlC(d)}</b> ${s === d ? '<b class="fin-okt">confere</b>' : `<b class="neg">diferença ${brlC(s - d)}</b>`}` : 'Preencha a quantidade de cada cédula e moeda para conferir o dinheiro.'; };
    box.querySelectorAll('[data-ced]').forEach(i => i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); CG.cedulas[i.dataset.ced] = i.value; pintaCed(); });
    function pintaItens() {
      const I = CG.itens, tot = I.reduce((a, i) => a + cent(i.valor), 0n);
      const porR = {}, porF = {}; I.forEach(i => { const n = nomeR(i.rapido_id); porR[n] = (porR[n] || 0n) + cent(i.valor); porF[i.forma] = (porF[i.forma] || 0n) + cent(i.valor); });
      $('cgItens').innerHTML = I.length ? `<div class="fin-tot"><div><span>Total</span><b>${brlC(tot)}</b></div>${Object.entries(porR).map(([n, v]) => `<div><span>${e(n)}</span><b>${brlC(v)}</b></div>`).join('')}${Object.keys(FORMAS).filter(f => porF[f]).map(f => `<div class="f"><span>${FORMAS[f]}</span><b>${brlC(porF[f])}</b></div>`).join('')}</div>
        <div class="fin-tab"><table><thead><tr><th>#</th><th>Tipo</th><th>Forma</th><th>Pessoa</th><th class="n">Valor</th><th></th></tr></thead><tbody>${I.map((i, n) => `<tr class="${n === cgEdit ? 'fin-edit' : ''}"><td data-l="#">${n + 1}</td><td data-l="Tipo">${e(nomeR(i.rapido_id))}</td><td data-l="Forma">${FORMAS[i.forma]}</td><td data-l="Pessoa">${e(i.membro || '—')}</td><td data-l="Valor" class="n">${brlC(cent(i.valor))}</td>
          <td class="fin-acs"><button type="button" class="btn peq" data-cged="${n}">Editar</button><button type="button" class="btn peq perigo" data-cgdel="${n}">Excluir</button></td></tr>`).reverse().join('')}</tbody></table></div>`
        : '<p class="mut">Escolha o tipo e a forma, digite o valor e tecle Enter. Repita para cada envelope ou oferta.</p>';
      $('cgItens').querySelectorAll('[data-cgdel]').forEach(b => b.onclick = () => { const n = +b.dataset.cgdel; if (!confirm(`Excluir a linha ${n + 1} (${brlC(cent(CG.itens[n].valor))})?`)) return; CG.itens.splice(n, 1); if (cgEdit === n) cgEdit = -1; lerCab(); cgEditar(); });
      $('cgItens').querySelectorAll('[data-cged]').forEach(b => b.onclick = () => { cgEdit = +b.dataset.cged; const it = CG.itens[cgEdit]; ent = { r: it.rapido_id, f: it.forma, membro: it.membro_id ? { id: it.membro_id, nome: it.membro } : null }; lerCab(); cgEditar(); });
      pintaCed();
    }
    pintaItens();
    const salvar = async () => { lerCab();
      const id = await rpc('fin_contagem_salvar', { p_id: CG.id, p_unidade: CG.unidade_id, p_data: CG.data, p_culto: CG.culto, p_evento: CG.evento_id, p_caixa: CG.caixa_id, p_banco: CG.banco_id, p_obs: CG.obs,
        p_itens: CG.itens.map(i => ({ rapido_id: i.rapido_id, forma: i.forma, valor: i.valor, membro_id: i.membro_id })),
        p_cedulas: Object.entries(CG.cedulas).filter(([, q]) => +q).map(([c, q]) => ({ valor: +c, qtd: +q })) });
      CG.id = id; return id; };
    const trava = (b, ok) => { ['cgSalvar', 'cgFechar', 'cgExc'].forEach(k => { if ($(k)) $(k).disabled = !ok; }); };
    $('cgSalvar').onclick = async () => { trava(0, false); try { await salvar(); CG = null; recarregar('Rascunho salvo ✓'); } catch (er) { trava(0, true); $('cgErro').textContent = erro(er); } };
    $('cgFechar').onclick = async () => {
      if (cgEdit >= 0) return ($('cgErro').textContent = 'Termine de editar a linha antes.');
      if (!CG.itens.length) return ($('cgErro').textContent = 'A contagem está vazia.');
      trava(0, false); let T;
      try { await salvar(); T = await rpc('fin_testemunhas_opcoes'); } catch (er) { trava(0, true); return ($('cgErro').textContent = erro(er)); }
      trava(0, true);
      if (T.length < 2) return ($('cgErro').textContent = 'Faltam pessoas com a permissão “Contar a oferta do culto” para serem testemunhas (precisa de 2). O rascunho foi salvo.');
      X.abrirModal(`<h2>Quem vai conferir?</h2><p class="mut">Escolha 2 testemunhas. Elas conferem no próprio celular (Financeiro → Culto) e confirmam. Quem contou não pode ser testemunha.</p>
        <div class="fin-tst">${T.map(p => `<label class="fin-chk"><input type="checkbox" value="${p.id}"> ${e(p.nome)}</label>`).join('')}</div><p class="erro" id="tsErro"></p>
        <div class="linha-acoes"><button type="button" class="btn pri" id="tsOk">Fechar a contagem</button><button type="button" class="btn" id="tsCanc">Cancelar</button></div>`);
      const cks = [...document.querySelectorAll('.fin-tst input')];
      cks.forEach(c => c.onchange = () => { const n = cks.filter(x => x.checked).length; cks.forEach(x => { if (!x.checked) x.disabled = n >= 2; }); });
      $('tsCanc').onclick = X.fecharModal;
      $('tsOk').onclick = async () => { const ids = cks.filter(x => x.checked).map(x => x.value); if (ids.length !== 2) return ($('tsErro').textContent = 'Marque 2 pessoas.');
        $('tsOk').disabled = true;
        try { await rpc('fin_contagem_fechar', { p_id: CG.id, p_testemunhas: ids }); CG = null; recarregar('Contagem fechada ✓ Agora as testemunhas conferem.'); }
        catch (er) { $('tsOk').disabled = false; $('tsErro').textContent = erro(er); } };
    };
    if ($('cgExc')) $('cgExc').onclick = async () => { if (!confirm('Excluir esta contagem?')) return;
      try { await rpc('fin_contagem_excluir', { p_id: CG.id }); CG = null; recarregar('Contagem excluída ✓'); } catch (er) { $('cgErro').textContent = erro(er); } };
  }

  // ---------- ver / conferir (testemunha) / boletim ----------
  function boletimHtml(v) {
    const porRF = {}; v.itens.forEach(i => { porRF[i.rapido] = porRF[i.rapido] || {}; porRF[i.rapido][i.forma] = (porRF[i.rapido][i.forma] || 0n) + cent(v2(i.valor)); });
    const fs = Object.keys(FORMAS).filter(f => v.itens.some(i => i.forma === f)), tot = v.itens.reduce((a, i) => a + cent(v2(i.valor)), 0n);
    const somaF = f => Object.values(porRF).reduce((a, r) => a + (r[f] || 0n), 0n);
    return `<div class="fin-tab"><table><thead><tr><th>Tipo</th>${fs.map(f => `<th class="n">${FORMAS[f]}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>
        ${Object.entries(porRF).map(([n, r]) => `<tr><td data-l="Tipo"><b>${e(n)}</b></td>${fs.map(f => `<td data-l="${FORMAS[f]}" class="n">${r[f] ? brlC(r[f]) : '—'}</td>`).join('')}<td data-l="Total" class="n"><b>${brlC(Object.values(r).reduce((a, x) => a + x, 0n))}</b></td></tr>`).join('')}
        <tr class="fin-trt"><td data-l="Tipo"><b>Total</b></td>${fs.map(f => `<td data-l="${FORMAS[f]}" class="n"><b>${brlC(somaF(f))}</b></td>`).join('')}<td data-l="Total" class="n"><b>${brlC(tot)}</b></td></tr></tbody></table></div>
      <h3 class="fin-h3">Lançamentos (${v.itens.length})</h3><div class="fin-tab"><table><thead><tr><th>#</th><th>Tipo</th><th>Forma</th>${v.nomes ? '<th>Pessoa</th>' : ''}<th class="n">Valor</th></tr></thead><tbody>
        ${v.itens.map((i, n) => `<tr><td data-l="#">${n + 1}</td><td data-l="Tipo">${e(i.rapido)}</td><td data-l="Forma">${FORMAS[i.forma]}</td>${v.nomes ? `<td data-l="Pessoa">${e(i.membro || '—')}</td>` : ''}<td data-l="Valor" class="n">${brlC(cent(v2(i.valor)))}</td></tr>`).join('')}</tbody></table></div>
      ${v.nomes ? '' : '<p class="mut fin-nota">Quem deu cada dízimo só aparece para o tesoureiro.</p>'}
      ${v.cedulas.length ? `<h3 class="fin-h3">Cédulas e moedas</h3><p class="fin-cedv">${v.cedulas.map(c => `<span>${c.qtd} × ${brl(c.valor)}</span>`).join('')}</p>` : ''}
      ${v.obs ? `<p><b>Observação:</b> ${e(v.obs)}</p>` : ''}`;
  }

  function cgVer(v) {
    const euT = v.testemunhas.find(t => t.eu), conf = v.status === 'aguardando' && euT && !euT.ok;
    const podeMexer = v.status !== 'lancada' && CU.contar && (v.minha || CU.nivel >= 2);
    const st = v.status === 'lancada' ? `lançada nº ${v.numero}${v.estornado ? ' (estornada)' : ''}` : v.status === 'aguardando' ? 'aguardando as testemunhas' : 'rascunho';
    corpo(`<div class="fin-cgh"><button type="button" class="btn peq" id="cgVolta" aria-label="Voltar">${ic('esq')}</button><h2>${e(v.culto)}</h2></div>
      <p class="mut">${dBR(v.data)}${X.multi ? ' · ' + e(nomeU(v.unidade_id)) : ''} · contou ${e(v.contou || '—')} · ${st}${v.caixa ? ' · dinheiro no ' + e(v.caixa) : ''}${v.banco ? ' · PIX no ' + e(v.banco) : ''}</p>
      ${conf ? `<p class="fin-aviso"><b>Você é testemunha.</b>&nbsp;Confira o dinheiro e os comprovantes com esta lista antes de confirmar.</p>` : ''}
      ${boletimHtml(v)}
      <h3 class="fin-h3">Testemunhas</h3><div class="fin-tsv">${v.testemunhas.length ? v.testemunhas.map(t => `<span class="pill ${t.ok ? 'fin-okp' : 'fin-esp'}">${e(t.nome)} · ${t.ok ? 'conferiu' : 'falta conferir'}</span>`).join('') : '<span class="mut">Ainda não escolhidas.</span>'}</div>
      <div id="cgDev"></div><p class="erro" id="cgErro"></p>
      <div class="linha-acoes">${conf ? '<button type="button" class="btn pri" id="cgConf">Confere: confirmar</button><button type="button" class="btn perigo" id="cgNao">Não confere</button>' : ''}
        ${v.status === 'aguardando' && podeMexer ? '<button type="button" class="btn" id="cgPuxa">Voltar para rascunho</button>' : ''}
        ${podeMexer ? '<button type="button" class="btn perigo" id="cgExc">Excluir</button>' : ''}
        ${v.lancamento_id && E.nivel ? `<button type="button" class="btn" id="cgLanc">Ver lançamento nº ${v.numero}</button>` : ''}
        <button type="button" class="btn" id="cgImp">Imprimir boletim</button></div>`);
    const ok = msg => { CG = null; recarregar(msg); }, falha = er => ($('cgErro').textContent = erro(er));
    $('cgVolta').onclick = () => pintar();
    $('cgImp').onclick = () => imprimir(`Boletim do culto · ${v.culto}`, `<h1>Boletim do culto</h1><p><b>${e(v.culto)}</b> · ${dBR(v.data)}${X.multi ? ' · ' + e(nomeU(v.unidade_id)) : ''} · contou ${e(v.contou || '—')} · ${st}</p>${boletimHtml(v)}
      <p>Testemunhas: ${v.testemunhas.map(t => `${e(t.nome)} ${t.ok ? '(conferiu em ' + new Date(t.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '(falta conferir)'}`).join(' · ') || '—'}</p>
      <div class="ass"><span>Quem contou</span><span>Testemunha</span><span>Testemunha</span></div>`);
    if ($('cgLanc')) $('cgLanc').onclick = () => verLanc(v.lancamento_id);
    if ($('cgConf')) $('cgConf').onclick = async () => { $('cgConf').disabled = true;
      try { const r = await rpc('fin_contagem_confirmar', { p_id: v.id }); ok(r.status === 'lancada' ? `Confirmado ✓ Lançado com o nº ${r.numero}.` : 'Confirmado ✓ Falta a outra testemunha.'); } catch (er) { $('cgConf').disabled = false; falha(er); } };
    if ($('cgNao')) $('cgNao').onclick = () => { $('cgDev').innerHTML = `<div class="card fin-sub"><label for="cgMot">O que não confere?</label><input id="cgMot" maxlength="200" placeholder="Ex.: o dinheiro tem R$ 10,00 a menos">
        <button type="button" class="btn perigo" id="cgMotOk" style="margin-top:8px">Devolver para quem contou</button></div>`; $('cgMot').focus();
      $('cgMotOk').onclick = async () => { $('cgMotOk').disabled = true; try { await rpc('fin_contagem_devolver', { p_id: v.id, p_motivo: $('cgMot').value }); ok('Devolvida ✓'); } catch (er) { $('cgMotOk').disabled = false; falha(er); } }; };
    if ($('cgPuxa')) $('cgPuxa').onclick = async () => { if (!confirm('Voltar para rascunho? As confirmações das testemunhas caem.')) return;
      try { await rpc('fin_contagem_voltar', { p_id: v.id }); ok('De volta ao rascunho ✓'); } catch (er) { falha(er); } };
    if ($('cgExc')) $('cgExc').onclick = async () => { if (!confirm('Excluir esta contagem?')) return;
      try { await rpc('fin_contagem_excluir', { p_id: v.id }); ok('Contagem excluída ✓'); } catch (er) { falha(er); } };
  }

  function imprimir(tit, html) {
    const w = window.open('', '_blank'); if (!w) return alert('Libere as janelas (pop-up) para imprimir.');
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${e(tit)}</title><style>body{font:14px/1.45 system-ui,sans-serif;color:#17233E;margin:28px}h1{font-size:20px;margin:0 0 6px}h3{font-size:15px;margin:18px 0 6px}
      table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border-bottom:1px solid #ccd3e0;padding:6px 8px;text-align:left}th{font-size:12px;text-transform:uppercase;color:#555}.n{text-align:right;white-space:nowrap}
      .mut{color:#666}.fin-cedv span{margin-right:14px}.ass{display:flex;gap:24px;margin-top:56px}.ass span{flex:1;border-top:1px solid #17233E;padding-top:4px;text-align:center;font-size:12px}button{display:none}</style></head>
      <body>${html}<script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);
    w.document.close();
  }

  // ---------- cartões a receber ----------
  async function cuCartoes() {
    const P = await rpc('fin_cartoes_pendentes'), bancos = CU.contas.filter(c => c.tipo === 'banco');
    const nota = '<p class="mut fin-nota">Quando o dinheiro do cartão cai no banco, marque o que caiu e informe o valor que entrou. A diferença é a taxa da maquininha: vai para a despesa da taxa e sai do fundo Geral. Missões e outros fundos com destino certo recebem o valor cheio.</p>';
    if (!P.length) return cuCorpo('<p class="mut">Nenhum cartão esperando cair no banco.</p>' + nota);
    const c = cuCorpo(`<div class="fin-tab"><table><thead><tr><th></th><th>Data</th><th>Culto</th><th>Forma</th><th class="n">Vendido</th></tr></thead><tbody>${P.map((p, n) => `<tr>
        <td><input type="checkbox" data-cb="${n}" aria-label="Marcar"></td><td data-l="Data">${dBR(p.data)}</td><td data-l="Culto">${e(p.culto)}${X.multi ? `<br><small class="mut">${e(nomeU(p.unidade_id))}</small>` : ''}</td><td data-l="Forma">${FORMAS[p.forma]}</td><td data-l="Vendido" class="n">${brl(p.valor)}</td></tr>`).join('')}</tbody></table></div>
      <div class="card fin-sub"><div class="grade fin-g"><div><label for="bxB">Caiu no banco</label><select id="bxB">${bancos.map(b => `<option value="${b.id}">${e(b.nome)}</option>`).join('')}</select></div>
        <div><label for="bxD">Data em que caiu</label><input type="date" id="bxD" value="${CU.hoje}" min="${CU.data_corte}" max="${CU.hoje}"></div>
        <div><label for="bxV">Valor que caiu</label><input id="bxV" inputmode="decimal" placeholder="0,00"></div></div>
        <p id="bxS" class="mut">Marque o que caiu.</p><p class="erro" id="bxErro"></p><button type="button" class="btn pri" id="bxOk">Dar baixa</button></div>${nota}`);
    const sel = () => [...c.querySelectorAll('[data-cb]:checked')].map(x => P[+x.dataset.cb]);
    const calc = () => { const S = sel(), b = S.reduce((a, p) => a + cent(v2(p.valor)), 0n), l = valorTxt($('bxV').value);
      $('bxS').innerHTML = S.length ? `Vendido: <b>${brlC(b)}</b>${l ? ` · caiu: <b>${brlC(cent(l))}</b> · taxa: <b class="${cent(l) > b ? 'neg' : ''}">${brlC(b - cent(l))}</b>` : ''}` : 'Marque o que caiu.'; };
    c.querySelectorAll('[data-cb]').forEach(x => x.onchange = () => { const S = sel(); if (S.length && !$('bxV').value) $('bxV').value = brlC(S.reduce((a, p) => a + cent(v2(p.valor)), 0n)).replace('R$ ', ''); calc(); });
    $('bxV').oninput = calc;
    $('bxOk').onclick = async () => { const S = sel(), l = valorTxt($('bxV').value);
      if (!S.length) return ($('bxErro').textContent = 'Marque o que caiu no banco.'); if (!l) return ($('bxErro').textContent = 'Informe o valor que caiu.');
      if (!$('bxB').value) return ($('bxErro').textContent = 'Cadastre um banco antes.');
      $('bxOk').disabled = true;
      try { await rpc('fin_cartao_baixar', { p_itens: S.map(p => ({ contagem_id: p.contagem_id, forma: p.forma })), p_banco: $('bxB').value, p_data: $('bxD').value, p_liquido: l }); recarregar('Baixa lançada ✓'); }
      catch (er) { $('bxOk').disabled = false; $('bxErro').textContent = erro(er); } };
  }

  // ---------- dízimos por pessoa e recibo ----------
  let dzDe = null, dzAte = null;
  async function cuDizimos() {
    if (!dzDe) { dzDe = CU.hoje.slice(0, 4) + '-01-01'; dzAte = CU.hoje; }
    const L = await rpc('fin_dizimos_lista', { p_de: dzDe, p_ate: dzAte }), tot = L.reduce((a, x) => a + cent(v2(x.valor)), 0n);
    const c = cuCorpo(`<div class="fin-bar"><label class="fin-per">De <input type="date" id="dzDe" value="${dzDe}"></label><label class="fin-per">até <input type="date" id="dzAte" value="${dzAte}" max="${CU.hoje}"></label>
        <span class="mut">Só quem lança no financeiro vê os valores por pessoa.</span></div>
      ${L.length ? `<div class="fin-tab"><table><thead><tr><th>Pessoa</th><th class="n">Vezes</th><th class="n">Total</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td data-l="Pessoa"><b>${e(x.nome)}</b></td><td data-l="Vezes" class="n">${x.vezes}</td><td data-l="Total" class="n">${brl(x.valor)}</td>
          <td class="fin-acs"><button type="button" class="btn peq" data-rec="${x.membro_id}">Recibo</button></td></tr>`).join('')}<tr class="fin-trt"><td><b>Total identificado</b></td><td></td><td class="n"><b>${brlC(tot)}</b></td><td></td></tr></tbody></table></div>`
      : '<p class="mut">Nenhuma contribuição identificada no período.</p>'}`);
    const per = () => { dzDe = $('dzDe').value; dzAte = $('dzAte').value; if (dzDe && dzAte) cuDizimos().catch(er => cuCorpo(`<p class="erro">${e(erro(er))}</p>`)); };
    $('dzDe').onchange = per; $('dzAte').onchange = per;
    c.querySelectorAll('[data-rec]').forEach(b => b.onclick = async () => {
      let R; try { R = await rpc('fin_recibo', { p_membro: b.dataset.rec, p_de: dzDe, p_ate: dzAte }); } catch (er) { return alert(erro(er)); }
      X.abrirModal(`<div class="fin-wide">${reciboHtml(R)}<div class="linha-acoes" style="margin-top:12px"><button type="button" class="btn pri" id="rcImp">Imprimir</button><button type="button" class="btn" id="rcF">Fechar</button></div></div>`);
      $('rcF').onclick = X.fecharModal; $('rcImp').onclick = () => imprimir('Recibo · ' + R.membro, reciboHtml(R) + '<div class="ass"><span>Tesouraria</span></div>');
    });
  }
  function reciboHtml(R) {
    const tot = R.itens.reduce((a, i) => a + cent(v2(i.valor)), 0n);
    return `<h2>Recibo de contribuições</h2><p><b>${e(R.igreja)}</b>${R.unidades.map(u => `<br><small class="mut">${e(u.nome)} · CNPJ ${e(cnpjF(u.cnpj))}</small>`).join('')}</p>
      <p>Recebemos de <b>${e(R.membro)}</b>, de ${dBR(R.de)} a ${dBR(R.ate)}, as contribuições abaixo, no total de <b>${brlC(tot)}</b>.</p>
      <div class="fin-tab"><table><thead><tr><th>Data</th><th>Tipo</th><th class="n">Valor</th></tr></thead><tbody>${R.itens.map(i => `<tr><td data-l="Data">${dBR(i.data)}</td><td data-l="Tipo">${e(i.tipo)}</td><td data-l="Valor" class="n">${brl(i.valor)}</td></tr>`).join('') || '<tr><td colspan="3" class="mut">Nada no período.</td></tr>'}</tbody></table></div>
      <p class="mut">Emitido em ${new Date().toLocaleDateString('pt-BR')}.</p>`;
  }

  // ---------- configurar (nível 3) ----------
  async function cuConfig() {
    const [P, F, C] = await Promise.all([plano(), fundos(), contas()]), vinc = new Set(C.map(c => c.plano_id));
    const A = P.filter(p => p.tipo === 'A' && p.analitica && p.ativo && !vinc.has(p.id)), D = P.filter(p => p.tipo === 'D' && p.analitica && p.ativo);
    const op = (L, sel) => '<option value="">Escolha…</option>' + L.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('');
    const falta = !CU.rapidos.length || !CU.cartao_plano_id || !CU.taxa_plano_id;
    const c = cuCorpo(`${falta ? `<div class="fin-aviso"><span>Comece pelo automático: cria a conta Cartões a receber, escolhe a conta da taxa e os botões Dízimo, Oferta e Missões (com o fundo Missões). Dá para mudar tudo depois.</span><button type="button" class="btn pri peq" id="cfAuto">Preparar</button></div>` : ''}
      <section class="card"><h3>Contas do culto</h3><div class="grade fin-g"><div><label for="cfC">Cartões a receber (Ativo)</label><select id="cfC">${op(A, CU.cartao_plano_id)}</select></div>
        <div><label for="cfT">Taxa da maquininha (Despesa)</label><select id="cfT">${op(D, CU.taxa_plano_id)}</select></div></div><p class="erro" id="cfErro"></p><button type="button" class="btn" id="cfOk">Salvar contas</button></section>
      <div class="fin-bar" style="margin-top:14px"><span class="mut">Botões que aparecem na contagem. “Pede a pessoa” serve para o dízimo (vai para o recibo).</span><button type="button" class="btn pri" id="rpNovo">${ic('mais')} Novo botão</button></div>
      ${CU.rapidos.length ? `<div class="fin-cards">${CU.rapidos.map(r => `<div class="card fin-ct ${r.ativo ? '' : 'inat'}"><b>${e(r.nome)}</b><small class="mut">${e(r.plano)} · fundo ${e(r.fundo)}${r.pede_membro ? ' · pede a pessoa' : ''}</small>${r.ativo ? '' : '<span class="pill">inativo</span>'}
        <div class="linha-acoes"><button type="button" class="btn peq" data-rped="${r.id}">Editar</button>${r.usado ? (r.ativo ? `<button type="button" class="btn peq" data-rpina="${r.id}">Inativar</button>` : '') : `<button type="button" class="btn peq perigo" data-rpdel="${r.id}">Excluir</button>`}</div></div>`).join('')}</div>` : '<p class="mut">Nenhum botão ainda.</p>'}`);
    if ($('cfAuto')) $('cfAuto').onclick = async () => { $('cfAuto').disabled = true;
      try { const r = await rpc('fin_culto_preparar'); recarregar(r.feito.length ? 'Pronto ✓ ' + r.feito.join(', ') : 'Nada a criar: já estava preparado.'); } catch (er) { $('cfAuto').disabled = false; alert(erro(er)); } };
    $('cfOk').onclick = async () => { try { await rpc('fin_culto_config', { p_cartao: $('cfC').value || null, p_taxa: $('cfT').value || null }); recarregar('Contas salvas ✓'); } catch (er) { $('cfErro').textContent = erro(er); } };
    $('rpNovo').onclick = () => editarRapido(null, P, F);
    const R = id => CU.rapidos.find(r => r.id === id), salvaR = (r, x) => rpc('fin_rapido_salvar', Object.assign({ p_id: r.id, p_nome: r.nome, p_plano: r.plano_id, p_fundo: r.fundo_id, p_pede_membro: r.pede_membro, p_ordem: r.ordem, p_ativo: r.ativo }, x));
    c.querySelectorAll('[data-rped]').forEach(b => b.onclick = () => editarRapido(R(b.dataset.rped), P, F));
    c.querySelectorAll('[data-rpina]').forEach(b => b.onclick = async () => { try { await salvaR(R(b.dataset.rpina), { p_ativo: false }); recarregar('Botão inativado ✓'); } catch (er) { alert(erro(er)); } });
    c.querySelectorAll('[data-rpdel]').forEach(b => b.onclick = async () => { const r = R(b.dataset.rpdel); if (!confirm(`Excluir o botão ${r.nome}?`)) return;
      try { await rpc('fin_rapido_excluir', { p_id: r.id }); recarregar('Botão excluído ✓'); } catch (er) { alert(erro(er)); } });
  }
  function editarRapido(r, P, F) {
    const RC = P.filter(p => p.tipo === 'R' && p.analitica && p.ativo), FA = F.filter(f => f.ativo);
    X.abrirModal(`<h2>${r ? 'Editar' : 'Novo'} botão</h2><div class="grade fin-g"><div class="fin-span"><label for="rpN">Nome</label><input id="rpN" maxlength="40" value="${e(r ? r.nome : '')}" placeholder="Ex.: Dízimo, Oferta, Construção"></div>
        <div class="fin-span"><label for="rpP">Conta de receita</label><select id="rpP">${RC.map(p => `<option value="${p.id}" ${r && r.plano_id === p.id ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</select></div>
        <div><label for="rpF">Fundo</label><select id="rpF">${FA.map(f => `<option value="${f.id}" ${(r ? r.fundo_id === f.id : f.padrao) ? 'selected' : ''}>${e(f.nome)}${f.restrito ? ' (destino certo)' : ''}</option>`).join('')}</select></div>
        <div><label for="rpO">Ordem</label><input id="rpO" type="number" min="0" max="99" value="${r ? r.ordem : CU.rapidos.length + 1}"></div></div>
      <label class="fin-chk"><input type="checkbox" id="rpM" ${r && r.pede_membro ? 'checked' : ''}> Pede a pessoa (dízimo, para o recibo)</label>${r ? `<label class="fin-chk"><input type="checkbox" id="rpA" ${r.ativo ? 'checked' : ''}> Ativo</label>` : ''}
      <p class="erro" id="rpErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="rpOk">Salvar</button><button type="button" class="btn" id="rpCanc">Cancelar</button></div>`);
    $('rpCanc').onclick = X.fecharModal;
    $('rpOk').onclick = async () => { $('rpOk').disabled = true;
      try { await rpc('fin_rapido_salvar', { p_id: r ? r.id : null, p_nome: $('rpN').value, p_plano: $('rpP').value || null, p_fundo: $('rpF').value || null, p_pede_membro: $('rpM').checked, p_ordem: +$('rpO').value || 0, p_ativo: $('rpA') ? $('rpA').checked : true }); recarregar('Botão salvo ✓'); }
      catch (er) { $('rpOk').disabled = false; $('rpErro').textContent = erro(er); } };
  }


  // ================= 1.66 · Contas a pagar (SQL 50): fornecedores, provisão por competência, pagamento, contas fixas, comprovantes =================
  let pgSub = 'lista', pgFil = 'abertas', pgRes = 'aberto', PG = null;
  const PG_ST = { aberta: '', paga: '<span class="pill fin-okp">paga</span>', cancelada: '<span class="pill fin-estp">cancelada</span>' };
  const PIX_T = { cnpj: 'CNPJ', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Aleatória' };
  const pgCorpo = h => { const c = $('pgCorpo'); if (c) c.innerHTML = h; return c; };
  const forns = () => dados('forn', () => rpc('fin_fornecedores_lista'));
  const centTxt = c => (c / 100n).toString() + '.' + (c % 100n).toString().padStart(2, '0'); // centavos → "1234.56"
  const pgCfgOk = () => PG && PG.config.pagar_plano_id;
  const cpfOk = c => { if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false; const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = s * 10 % 11; return r === 10 ? 0 : r; }; return dv(9) === +c[9] && dv(10) === +c[10]; };
  const cpfMask = c => '***.' + c.slice(3, 6) + '.' + c.slice(6, 9) + '-**'; // o CPF inteiro nunca sai do aparelho
  const dMaisD = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const dMais = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + n); return x.toISOString().slice(0, 10); };
  const opsPlanoDesp = (P, C, sel) => { const vinc = new Set(C.map(c => c.plano_id));
    return ['D', 'A'].map(t => `<optgroup label="${TIPOS[t]}">${P.filter(p => p.tipo === t && p.analitica && p.ativo && !vinc.has(p.id)).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</optgroup>`).join(''); };
  const opsFundo = (F, sel) => F.filter(f => f.ativo || f.id === sel).map(f => `<option value="${f.id}" ${(sel ? f.id === sel : f.padrao) ? 'selected' : ''}>${e(f.nome)}${f.restrito ? ' (destino certo)' : ''}</option>`).join('');
  const opsForn = (L, sel) => '<option value="">Escolha…</option>' + L.filter(f => f.ativo || f.id === sel).map(f => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${e(f.nome)}</option>`).join('');
  const selUnid = (id, sel) => X.multi && !X.unidGestor ? `<div><label for="${id}">Unidade</label><select id="${id}"><option value="">Igreja toda</option>${X.unidades.filter(u => u.ativo !== false).map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${e(u.nome)}</option>`).join('')}</select></div>` : '';
  const unidDe = id => X.unidGestor || ($(id) ? $(id).value : '') || null;

  async function telaPagar() {
    const tabs = [['lista', 'Contas'], ['forn', 'Fornecedores'], ['fixas', 'Contas fixas']];
    if (nivel() >= 3) tabs.push(['config', 'Configurar']);
    if (!tabs.some(t => t[0] === pgSub) || pend === 'pagar') pgSub = 'lista';
    corpo(`${segHtml(tabs, pgSub, 'data-pgs')}<div id="pgCorpo"><p class="mut">Carregando…</p></div>`);
    box.querySelectorAll('[data-pgs]').forEach(b => b.onclick = () => { pgSub = b.dataset.pgs; pintar(); });
    PG = await rpc('fin_pagar_dados', { p_filtro: pgFil, p_mes: mes, p_unidade: unidF || null });
    await ({ lista: pgLista, forn: pgForn, fixas: pgFixas, config: pgConfig }[pgSub])();
  }

  // ---------- lista (1.67: resumo em faixa que filtra, lista por prazo, Pagar na linha) ----------
  function pgLista() {
    const R = PG.resumo, h = PG.hoje, pode = nivel() >= 2 && pgCfgOk(), sem = dMaisD(h, 7);
    const dd = d => d.slice(8, 10), mm = d => MESES[+d.slice(5, 7) - 1].slice(0, 3);
    const ab = pgFil === 'abertas';
    const res = (k, cls, r, o) => `<button type="button" class="${cls} ${ab && pgRes === k ? 'on' : ''}" data-pgr="${k}"><span><i></i>${r}</span><b>${brl(o.valor)}</b><small>${+o.n ? o.n + (+o.n === 1 ? ' conta' : ' contas') : 'nenhuma'}</small></button>`;
    let I = PG.itens;
    if (ab) I = I.filter(p => pgRes === 'venc' ? p.vencimento < h : pgRes === 'hoje' ? p.vencimento === h : pgRes === 'semana' ? p.vencimento > h && p.vencimento <= sem : true);
    const grupos = ab ? [['Vencidas', 'r', I.filter(p => p.vencimento < h)], ['Vencem hoje', 'a', I.filter(p => p.vencimento === h)], ['Próximos 7 dias', '', I.filter(p => p.vencimento > h && p.vencimento <= sem)], ['Mais adiante', '', I.filter(p => p.vencimento > sem)]]
      : pgFil === 'mes' ? [['Em aberto', '', I.filter(p => p.status === 'aberta')], ['Pagas', '', I.filter(p => p.status === 'paga')], ['Canceladas', '', I.filter(p => p.status === 'cancelada')]]
      : [['Pagas em ' + mesTit(mes), '', I]];
    const tag = p => p.status === 'cancelada' ? '<span class="fn-tag r">cancelada</span>' : p.status === 'paga' ? '<span class="fn-tag ok">paga</span>'
      : p.vencimento < h ? `<span class="fn-tag r">vencida há ${Math.round((new Date(h) - new Date(p.vencimento)) / 864e5)} dia(s)</span>` : p.vencimento === h ? '<span class="fn-tag a">vence hoje</span>' : +p.pago ? `<span class="fn-tag p">falta ${brl(p.saldo)}</span>` : '';
    const linha = p => `<div class="fn-it ${p.status === 'aberta' && p.vencimento < h ? 'venc' : ''} ${p.status === 'cancelada' ? 'canc' : ''}" data-pg="${p.id}" data-bx="${e((p.fornecedor + ' ' + p.descricao + ' ' + (p.documento || '')).toLowerCase())}">
        <div class="fn-dt"><b>${dd(p.vencimento)}</b><small>${mm(p.vencimento)}</small></div>
        <div class="fn-nm"><b>${e(p.descricao)}${p.parcelas > 1 ? ` ${p.parcela}/${p.parcelas}` : ''}</b><small>${e(p.fornecedor)} · ${e(p.plano.replace(/^[\d.]+ /, ''))}${X.multi ? ' · ' + e(nomeU(p.unidade_id)) : ''}${+p.anexos ? ' · ' + p.anexos + ' anexo(s)' : ''}</small>${tag(p)}</div>
        <div class="fn-vl"><b>${brl(p.valor)}</b>${+p.pago && p.status === 'aberta' ? `<small>pago ${brl(p.pago)}</small>` : ''}</div>
        <div class="fn-ac">${pode && p.status === 'aberta' ? `<button type="button" class="fn-pag" data-pgp="${p.id}">Pagar</button>` : ''}</div></div>`;
    const tot = L => brl(L.reduce((a, p) => a + (+(p.status === 'aberta' ? p.saldo : p.valor) || 0), 0));
    const lista = grupos.filter(g => g[2].length).map(([t, cls, L]) => `<div class="fn-grp ${cls}" data-grp>${t}<em>${tot(L)}</em></div><div class="fn-lst">${L.map(linha).join('')}</div>`).join('');
    const vz = !PG.itens.length && ab ? vazio('calok', 'Nenhuma conta a pagar', 'Lance boletos, notas e parcelas. A despesa entra no mês certo e você vê aqui o que vence primeiro.',
        pode ? `<button type="button" class="fn-pri" id="pgNova">${ic('mais')} Nova conta</button><button type="button" class="fn-ico" id="pgFx">Cadastrar conta fixa</button>` : '')
      : !I.length ? `<p class="mut">${ab ? 'Nenhuma conta neste filtro.' : pgFil === 'mes' ? 'Nenhuma conta vence em ' + mesTit(mes) + '.' : 'Nenhum pagamento em ' + mesTit(mes) + '.'}</p>` : '';
    const c = pgCorpo(`${!pgCfgOk() ? `<p class="fin-aviso">${nivel() >= 3 ? 'Antes da primeira conta, escolha as contas contábeis em Configurar (o botão Preparar faz sozinho).' : 'O tesoureiro geral ainda não configurou as contas a pagar.'}</p>` : ''}
      ${PG.rec_pend && pode ? `<div class="fin-aviso"><span>${ic('troca')}</span><span style="flex:1">${PG.rec_pend === 1 ? 'Uma conta fixa deste mês ainda não foi lançada.' : PG.rec_pend + ' contas fixas deste mês ainda não foram lançadas.'}</span><button type="button" class="fn-pri peq" id="pgGerar">Lançar agora</button></div>` : ''}
      ${PG.itens.length || !ab || +R.aberto.n ? `<div class="fn-res">${res('venc', 'r', 'Vencidas', R.vencidas)}${res('hoje', 'a', 'Vencem hoje', R.hoje)}${res('semana', 'b', 'Próximos 7 dias', R.semana)}${res('aberto', '', 'Em aberto', R.aberto)}</div>
      <div class="fin-bar"><label class="fn-busca">${ic('busca')}<input type="search" id="pgBusca" placeholder="Buscar fornecedor ou descrição" value="${e(cache.pgBusca || '')}"></label>
        <label class="fn-sel">${ic('filtro')}<select id="pgFil" aria-label="Mostrar">${[['abertas', 'Em aberto'], ['mes', 'Vencem no mês'], ['pagas', 'Pagas no mês']].map(([k, t]) => `<option value="${k}" ${pgFil === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>` : ''}
      ${lista}${vz}`);
    const filtra = () => { const q = (cache.pgBusca || '').toLowerCase();
      c.querySelectorAll('[data-bx]').forEach(r => { r.style.display = !q || r.dataset.bx.includes(q) ? '' : 'none'; });
      c.querySelectorAll('[data-grp]').forEach(g => { g.style.display = [...g.nextElementSibling.children].some(x => x.style.display !== 'none') ? '' : 'none'; g.nextElementSibling.style.display = g.style.display; }); };
    if ($('pgBusca')) { $('pgBusca').oninput = () => { cache.pgBusca = $('pgBusca').value.trim(); filtra(); }; filtra(); }
    if ($('pgFil')) $('pgFil').onchange = () => { pgFil = $('pgFil').value; pgRes = 'aberto'; pintar(); };
    c.querySelectorAll('[data-pgr]').forEach(b => b.onclick = () => { const k = b.dataset.pgr; if (!ab) { pgFil = 'abertas'; pgRes = k; return pintar(); } pgRes = pgRes === k ? 'aberto' : k; pgLista(); });
    c.querySelectorAll('[data-pg]').forEach(r => r.onclick = () => pgVer(r.dataset.pg));
    c.querySelectorAll('[data-pgp]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); const p = PG.itens.find(x => x.id === b.dataset.pgp), L = await forns().catch(() => []);
      pgPagar(p, L.find(f => f.id === p.fornecedor_id) || {}); });
    if ($('pgNova')) $('pgNova').onclick = () => pgEditar(null);
    if ($('pgFx')) $('pgFx').onclick = () => { pgSub = 'fixas'; pintar(); };
    if ($('pgGerar')) $('pgGerar').onclick = () => pgGerar();
    if (pend === 'pagar') { pend = null; if (pode) pgEditar(null); else X.alertaRapido(pgCfgOk() ? 'Você não pode lançar contas.' : 'Configure antes as contas a pagar.'); }
  }

  // ---------- nova conta (com parcelas) ou edição dos campos livres ----------
  async function pgEditar(p, fSel) {
    const [P, C, F, L] = await Promise.all([plano(), contas(), fundos(), forns()]);
    if (!L.some(f => f.ativo)) { if (confirm('Cadastre antes o fornecedor. Abrir o cadastro agora?')) pgFornEditar(null, id => pgEditar(p, id)); return; }
    const ed = !!p, trava = ed ? 'disabled' : '';
    X.abrirModal(`<div class="fin-wide"><h2>${ed ? 'Editar conta a pagar' : 'Nova conta a pagar'}</h2>
      <div class="grade fin-g"><div class="fin-span"><label for="pgF">Fornecedor</label><div class="linha-acoes" style="flex-wrap:nowrap"><select id="pgF" style="margin:0">${opsForn(L, p ? p.fornecedor_id : fSel)}</select><button type="button" class="btn peq" id="pgFn">${ic('mais')} Novo</button></div></div>
        <div class="fin-span"><label for="pgD">Descrição</label><input id="pgD" maxlength="150" value="${e(p ? p.descricao : '')}" placeholder="Ex.: Conta de luz, Compra de cadeiras"></div>
        <div><label for="pgDoc">Nº do documento</label><input id="pgDoc" maxlength="40" value="${e(p ? p.documento : '')}" placeholder="NF, boleto…"></div>
        <div><label for="pgE">Emissão (competência)</label><input type="date" id="pgE" value="${p ? p.emissao : PG.hoje}" min="${PG.data_corte}" max="${PG.hoje}" ${trava}></div>
        ${ed ? '' : selUnid('pgU', unidF)}
        <div class="fin-span"><label for="pgP">Conta de despesa</label><select id="pgP" ${trava}>${opsPlanoDesp(P, C, p && p.plano_id)}</select></div>
        <div><label for="pgFu">Fundo</label><select id="pgFu" ${trava}>${opsFundo(F, p && p.fundo_id)}</select></div>
        <div><label for="pgV">Valor total</label><input id="pgV" inputmode="decimal" placeholder="0,00" value="${p ? v2(p.valor).replace('.', ',') : ''}" ${trava}></div>
        ${ed ? `<div><label for="pgVc">Vencimento</label><input type="date" id="pgVc" value="${p.vencimento}" min="${p.emissao}"></div>`
          : `<div><label for="pgN">Parcelas</label><input id="pgN" type="number" min="1" max="60" value="1"></div><div><label for="pgVc">1º vencimento</label><input type="date" id="pgVc" value="${PG.hoje}"></div>`}
        <div class="fin-span"><label for="pgO">Observação</label><input id="pgO" maxlength="300" value="${e(p ? p.obs : '')}"></div></div>
      ${ed ? '<p class="mut">Valor, conta, fundo e emissão já foram lançados na contabilidade. Para mudar, cancele a conta e lance de novo.</p>' : '<div id="pgParc"></div><p class="mut fin-nota">A despesa entra no mês da emissão (competência). O dinheiro só sai do caixa ou banco quando você marcar o pagamento.</p>'}
      <p class="erro" id="pgErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="pgOk">${ed ? 'Salvar' : 'Lançar'}</button><button type="button" class="btn" id="pgCanc">Cancelar</button></div></div>`);
    $('pgCanc').onclick = X.fecharModal;
    $('pgFn').onclick = () => pgFornEditar(null, id => { cache.forn = null; pgEditar(p ? Object.assign({}, p, { fornecedor_id: id }) : null, id); });
    let parc = [];
    const montaParc = () => {
      if (ed) return; const n = Math.min(60, Math.max(1, +$('pgN').value || 1)), v = valorTxt($('pgV').value), v1 = $('pgVc').value;
      if (n < 2) { parc = []; $('pgParc').innerHTML = ''; return; }
      if (!v || !v1) { $('pgParc').innerHTML = '<p class="mut">Informe o valor e o 1º vencimento para ver as parcelas.</p>'; return; }
      const tot = cent(v), base = tot / BigInt(n), resto = tot - base * BigInt(n);
      parc = Array.from({ length: n }, (_, i) => ({ v: centTxt(base + (i === n - 1 ? resto : 0n)), d: dMais(v1, i) }));
      $('pgParc').innerHTML = `<h3 class="fin-h3">Parcelas</h3><div class="fin-tab"><table><tbody>${parc.map((x, i) => `<tr><td>${i + 1}/${n}</td><td><input type="date" data-pd="${i}" value="${x.d}" style="margin:0"></td><td><input data-pv="${i}" inputmode="decimal" value="${x.v.replace('.', ',')}" style="margin:0"></td></tr>`).join('')}</tbody></table></div><p class="mut fin-nota" id="pgSoma"></p>`;
      const soma = () => { let s = 0n; for (const i of $('pgParc').querySelectorAll('[data-pv]')) { const t = valorTxt(i.value); if (t) s += cent(t); }
        $('pgSoma').innerHTML = s === tot ? `Soma ${brlC(s)} <b class="fin-okt">confere</b>` : `<b class="neg">Soma ${brlC(s)}: diferença de ${brlC(s - tot)}</b>`; };
      $('pgParc').querySelectorAll('[data-pv]').forEach(i => i.oninput = soma); soma();
    };
    if (!ed) ['pgN', 'pgV', 'pgVc'].forEach(id => $(id).addEventListener('change', montaParc));
    $('pgOk').onclick = async () => {
      const er = t => ($('pgErro').textContent = t);
      if (!$('pgF').value) return er('Escolha o fornecedor.');
      let venc, vals;
      if (ed) { venc = [$('pgVc').value]; vals = null; }
      else {
        const v = valorTxt($('pgV').value); if (!v) return er('Informe o valor (ex.: 150,00).'); if (!$('pgVc').value) return er('Informe o vencimento.');
        if (parc.length > 1) {
          venc = [...$('pgParc').querySelectorAll('[data-pd]')].map(i => i.value); vals = [...$('pgParc').querySelectorAll('[data-pv]')].map(i => valorTxt(i.value));
          if (venc.some(d => !d) || vals.some(x => !x)) return er('Confira as datas e os valores das parcelas.');
          if (vals.reduce((s, x) => s + cent(x), 0n) !== cent(v)) return er('A soma das parcelas não bate com o valor total.');
        } else { venc = [$('pgVc').value]; vals = [v]; }
      }
      $('pgOk').disabled = true;
      try {
        await rpc('fin_pagar_salvar', { p_id: ed ? p.id : null, p_unidade: ed ? p.unidade_id : unidDe('pgU'), p_fornecedor: $('pgF').value, p_descricao: $('pgD').value, p_documento: $('pgDoc').value,
          p_plano: ed ? p.plano_id : $('pgP').value, p_fundo: ed ? p.fundo_id : $('pgFu').value, p_emissao: ed ? p.emissao : $('pgE').value, p_vencimentos: venc, p_valores: vals, p_obs: $('pgO').value });
        recarregar(ed ? 'Salvo ✓' : (venc.length > 1 ? venc.length + ' parcelas lançadas ✓' : 'Conta lançada ✓'));
      } catch (x) { $('pgOk').disabled = false; er(erro(x)); }
    };
  }

  // ---------- ver uma conta: pagamentos, anexos e ações ----------
  async function pgVer(id) {
    let p; try { p = await rpc('fin_pagar_ver', { p_id: id }); } catch (er) { return alert(erro(er)); }
    const L = await forns().catch(() => []), f = L.find(x => x.id === p.fornecedor_id) || {}, n2 = nivel() >= 2, ab = p.status === 'aberta';
    const pix = f.pix_chave ? `<p class="fin-aviso"><span>PIX (${PIX_T[f.pix_tipo] || ''}): <b>${e(f.pix_tipo === 'cnpj' ? cnpjF(f.pix_chave) : f.pix_chave)}</b></span><button type="button" class="btn peq" id="pvPix">Copiar</button></p>` : '';
    X.abrirModal(`<div class="fin-wide"><h2>${e(p.descricao)}${p.parcelas > 1 ? ` ${p.parcela}/${p.parcelas}` : ''} ${PG_ST[p.status] || ''}</h2>
      <p class="mut">${e(p.fornecedor)}${f.cnpj ? ' · CNPJ ' + cnpjF(f.cnpj) : f.cpf_mask ? ' · CPF ' + e(f.cpf_mask) : ''}${f.membro ? ' · ' + e(f.membro) : ''}</p>
      <div class="fin-tot"><div><span>Valor</span><b>${brl(p.valor)}</b></div><div><span>Pago</span><b>${brl(p.pago)}</b></div><div class="${ab ? '' : 'f'}"><span>Falta</span><b class="${ab && p.vencimento < PG.hoje ? 'neg' : ''}">${brl(p.status === 'cancelada' ? 0 : p.saldo)}</b></div></div>
      <div class="fin-ln"><span>Vencimento</span><b>${dBR(p.vencimento)}</b></div><div class="fin-ln"><span>Emissão (competência)</span><span>${dBR(p.emissao)} · lançamento nº ${p.provisao_num}</span></div>
      <div class="fin-ln"><span>Conta e fundo</span><span>${e(p.plano)} · ${e(p.fundo)}</span></div>${X.multi ? `<div class="fin-ln"><span>Unidade</span><span>${e(nomeU(p.unidade_id))}</span></div>` : ''}
      ${p.documento ? `<div class="fin-ln"><span>Documento</span><span>${e(p.documento)}</span></div>` : ''}${p.obs ? `<div class="fin-ln"><span>Observação</span><span>${e(p.obs)}</span></div>` : ''}
      ${p.outras.length ? `<div class="fin-ln"><span>Outras parcelas</span><span>${p.outras.map(o => `${o.parcela}ª ${dBR(o.vencimento)} ${brl(o.valor)}`).join(' · ')}</span></div>` : ''}
      ${ab ? pix : ''}
      <h3 class="fin-h3">Pagamentos</h3>${p.baixas.length ? `<div class="fin-tab"><table><tbody>${p.baixas.map(b => `<tr class="${b.estornada ? 'estornado' : ''}"><td data-l="Data">${dBR(b.data)}</td><td data-l="Saiu de"><b>${e(b.conta)}</b><br><small class="mut">nº ${b.numero}${+b.desconto ? ' · desconto ' + brl(b.desconto) : ''}${+b.juros ? ' · juros ' + brl(b.juros) : ''}${+b.multa ? ' · multa ' + brl(b.multa) : ''}${b.estornada ? ' · estornado' : ''}</small></td>
          <td data-l="Valor" class="n">${brl(b.pago)}</td><td class="fin-acs">${n2 && !b.estornada ? `<button type="button" class="btn peq" data-pvest="${b.id}">Estornar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Nenhum pagamento ainda.</p>'}
      <h3 class="fin-h3">Comprovantes e notas</h3><div id="pvAnx">${p.anexos.length ? p.anexos.map(a => `<div class="fin-ln"><button type="button" class="btn peq" data-pvab="${e(a.caminho)}">${e(a.nome)}</button><span class="mut">${Math.max(1, Math.round(a.tamanho / 1024))} KB ${n2 ? `<button type="button" class="btn peq perigo" data-pvax="${a.id}">Excluir</button>` : ''}</span></div>`).join('') : '<p class="mut">Nenhum arquivo.</p>'}</div>
      ${n2 && p.status !== 'cancelada' ? `<button type="button" class="btn peq" id="pvAdd">${ic('mais')} Anexar (PDF ou foto, até 5 MB)</button>` : ''}
      <div id="pvAc"></div><p class="erro" id="pvErro"></p>
      <div class="linha-acoes" style="margin-top:14px">${n2 && ab ? '<button type="button" class="btn pri" id="pvPagar">Pagar</button>' : ''}${n2 && p.status !== 'cancelada' ? '<button type="button" class="btn" id="pvEd">Editar</button>' : ''}
        ${n2 && ab && !+p.pago ? '<button type="button" class="btn perigo" id="pvCan">Cancelar conta</button>' : ''}<button type="button" class="btn" id="pvFecha">Fechar</button></div></div>`);
    const er = t => ($('pvErro').textContent = t);
    $('pvFecha').onclick = X.fecharModal;
    if ($('pvPix')) $('pvPix').onclick = () => navigator.clipboard.writeText(f.pix_chave).then(() => X.alertaRapido('Chave copiada ✓'), () => {});
    if ($('pvPagar')) $('pvPagar').onclick = () => pgPagar(p, f);
    if ($('pvEd')) $('pvEd').onclick = () => pgEditar(p);
    const motivo = (tit, ok) => { $('pvAc').innerHTML = `<div class="card fin-sub"><p class="mut" style="margin-top:0">${tit}</p><label for="pvMot">Motivo</label><input id="pvMot" maxlength="150"><button type="button" class="btn perigo" id="pvMotOk" style="margin-top:8px">Confirmar</button></div>`;
      $('pvMot').focus(); $('pvMotOk').onclick = async () => { $('pvMotOk').disabled = true; try { await ok($('pvMot').value); } catch (x) { $('pvMotOk').disabled = false; er(erro(x)); } }; };
    if ($('pvCan')) $('pvCan').onclick = () => motivo('Cancelar lança o estorno da despesa (nada é apagado).', async m => { await rpc('fin_pagar_cancelar', { p_id: p.id, p_motivo: m }); recarregar('Conta cancelada ✓'); });
    document.querySelectorAll('[data-pvest]').forEach(b => b.onclick = () => motivo('O estorno devolve o valor ao caixa/banco e a conta volta a ficar em aberto.', async m => {
      await rpc('fin_pagar_estornar_baixa', { p_baixa: b.dataset.pvest, p_motivo: m }); cache = {}; X.alertaRapido('Pagamento estornado ✓'); pgVer(p.id); }));
    document.querySelectorAll('[data-pvab]').forEach(b => b.onclick = async () => {
      const w = window.open('', '_blank'); const r = await X.sb.storage.from('fin-anexos').createSignedUrl(b.dataset.pvab, 120);
      if (r.error) { if (w) w.close(); return er('Não foi possível abrir: ' + r.error.message); } if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl; });
    document.querySelectorAll('[data-pvax]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este arquivo?')) return;
      try { const cam = await rpc('fin_pagar_anexo_excluir', { p_id: b.dataset.pvax }); await X.sb.storage.from('fin-anexos').remove([cam]); cache = {}; pgVer(p.id); } catch (x) { er(erro(x)); } });
    if ($('pvAdd')) $('pvAdd').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,image/jpeg,image/png,image/webp';
      inp.onchange = async () => {
        const fl = inp.files[0]; if (!fl) return; const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[fl.type];
        if (!ext) return er('Envie PDF, JPG, PNG ou WEBP.'); if (fl.size > 5242880) return er('Arquivo grande demais (máximo 5 MB).');
        const rnd = [...crypto.getRandomValues(new Uint8Array(10))].map(x => x.toString(16).padStart(2, '0')).join(''), cam = `${X.eu.igreja_id}/${p.id}/${rnd}.${ext}`;
        $('pvAdd').disabled = true; $('pvAdd').textContent = 'Enviando…';
        const up = await X.sb.storage.from('fin-anexos').upload(cam, fl, { contentType: fl.type, upsert: false });
        if (up.error) { $('pvAdd').disabled = false; return er('Não foi possível enviar: ' + up.error.message); }
        try { await rpc('fin_pagar_anexo_add', { p_pagar: p.id, p_caminho: cam, p_nome: fl.name, p_tamanho: fl.size }); cache = {}; X.alertaRapido('Arquivo anexado ✓'); pgVer(p.id); }
        catch (x) { await X.sb.storage.from('fin-anexos').remove([cam]); $('pvAdd').disabled = false; er(erro(x)); }
      };
      inp.click();
    };
  }

  // ---------- pagar (total ou parcial) ----------
  async function pgPagar(p, f) {
    const C = (await contas()).filter(c => c.ativo && (!c.unidade_id || c.unidade_id === p.unidade_id));
    if (!C.length) return alert('Nenhum caixa ou banco ativo para esta unidade.');
    const pri = (C.find(c => c.tipo === 'banco' && f.pix_chave) || C.find(c => c.tipo === 'banco') || C[0]).id;
    X.abrirModal(`<h2>Pagar</h2><p class="mut">${e(p.descricao)}${p.parcelas > 1 ? ` ${p.parcela}/${p.parcelas}` : ''} · ${e(p.fornecedor)} · falta ${brl(p.saldo)}</p>
      <div class="grade fin-g"><div><label for="bxD">Data do pagamento</label><input type="date" id="bxD" value="${PG.hoje}" min="${p.emissao > PG.data_corte ? p.emissao : PG.data_corte}" max="${PG.hoje}"></div>
        <div><label for="bxC">Saiu de</label><select id="bxC">${C.map(c => `<option value="${c.id}" ${c.id === pri ? 'selected' : ''}>${e(c.nome)}</option>`).join('')}</select></div>
        <div><label for="bxP">Valor da conta quitado</label><input id="bxP" inputmode="decimal" value="${v2(p.saldo).replace('.', ',')}"></div>
        <div><label for="bxDe">Desconto</label><input id="bxDe" inputmode="decimal" placeholder="0,00"></div>
        <div><label for="bxJ">Juros</label><input id="bxJ" inputmode="decimal" placeholder="0,00"></div><div><label for="bxM">Multa</label><input id="bxM" inputmode="decimal" placeholder="0,00"></div></div>
      <p class="fin-aviso" id="bxTot"></p><p class="mut fin-nota">Pagou só uma parte? Ponha o valor quitado: o resto continua em aberto. Juros e multa saem do fundo Geral.</p>
      <p class="erro" id="bxErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="bxOk">Confirmar pagamento</button><button type="button" class="btn" id="bxCanc">Voltar</button></div>`);
    const vl = id => { const t = $(id).value.trim(); return !t || /^0*[.,]?0*$/.test(t) ? '0.00' : valorTxt(t); };
    const tot = () => { const a = [vl('bxP'), vl('bxDe'), vl('bxJ'), vl('bxM')]; if (a.some(x => !x)) { $('bxTot').textContent = 'Valor inválido. Use 1.234,56.'; return null; }
      const [pr, de, ju, mu] = a.map(cent), s = pr - de + ju + mu; $('bxTot').innerHTML = `Sai de ${e(C.find(c => c.id === $('bxC').value).nome)}: <b>${brlC(s)}</b>${pr < cent(v2(p.saldo)) ? ` · continua em aberto ${brlC(cent(v2(p.saldo)) - pr)}` : ''}`; return a; };
    ['bxP', 'bxDe', 'bxJ', 'bxM'].forEach(id => $(id).oninput = tot); $('bxC').onchange = tot; tot();
    $('bxCanc').onclick = () => pgVer(p.id);
    $('bxOk').onclick = async () => { const a = tot(); if (!a) return; if (a[0] === '0.00') return ($('bxErro').textContent = 'Informe o valor quitado.');
      $('bxOk').disabled = true;
      try { await rpc('fin_pagar_baixar', { p_id: p.id, p_data: $('bxD').value, p_conta: $('bxC').value, p_principal: a[0], p_desconto: a[1], p_juros: a[2], p_multa: a[3] }); recarregar('Pagamento lançado ✓'); }
      catch (x) { $('bxOk').disabled = false; $('bxErro').textContent = erro(x); } };
  }

  // ---------- fornecedores ----------
  async function pgForn() {
    const L = await forns(), n2 = nivel() >= 2;
    const c = pgCorpo(`${L.length ? `<div class="fin-bar"><label class="fn-busca">${ic('busca')}<input type="search" id="fnBusca" placeholder="Buscar fornecedor"></label>${n2 ? `<button type="button" class="fn-pri" id="fnNovo">${ic('mais')} Novo fornecedor</button>` : ''}</div>` : ''}
      ${L.length ? `<div class="fin-cards">${L.map(f => `<div class="card fin-ct ${f.ativo ? '' : 'inat'}" data-fnb="${e((f.nome + ' ' + (f.cnpj || '')).toLowerCase())}"><b>${e(f.nome)}</b>
          <small class="mut">${f.tipo === 'pj' ? (f.cnpj ? 'CNPJ ' + cnpjF(f.cnpj) : 'Pessoa jurídica') : (f.cpf_mask ? 'CPF ' + e(f.cpf_mask) : 'Pessoa física')}${f.membro ? ' · ' + e(f.membro) : ''}</small>
          ${f.pix_chave ? `<small class="mut">PIX ${PIX_T[f.pix_tipo]}: ${e(f.pix_tipo === 'cnpj' ? cnpjF(f.pix_chave) : f.pix_chave)}</small>` : ''}${f.telefone || f.email ? `<small class="mut">${e([f.telefone, f.email].filter(Boolean).join(' · '))}</small>` : ''}
          ${f.ativo ? '' : '<span class="pill">inativo</span>'}
          ${n2 ? `<div class="linha-acoes"><button type="button" class="btn peq" data-fned="${f.id}">Editar</button>${f.usado ? (f.ativo ? `<button type="button" class="btn peq" data-fnina="${f.id}">Inativar</button>` : '') : `<button type="button" class="btn peq perigo" data-fndel="${f.id}">Excluir</button>`}</div>` : ''}</div>`).join('')}</div>`
      : vazio('pessoas', 'Nenhum fornecedor ainda', 'Empresas e pessoas que recebem da igreja: luz, aluguel, diarista, reembolso de um membro.', n2 ? `<button type="button" class="fn-pri" id="fnNovo">${ic('mais')} Novo fornecedor</button>` : '')}`);
    if ($('fnBusca')) $('fnBusca').oninput = () => { const q = $('fnBusca').value.trim().toLowerCase(); c.querySelectorAll('[data-fnb]').forEach(x => { x.style.display = !q || x.dataset.fnb.includes(q) ? '' : 'none'; }); };
    if ($('fnNovo')) $('fnNovo').onclick = () => pgFornEditar(null);
    const F = id => L.find(f => f.id === id);
    c.querySelectorAll('[data-fned]').forEach(b => b.onclick = () => pgFornEditar(F(b.dataset.fned)));
    c.querySelectorAll('[data-fnina]').forEach(b => b.onclick = async () => { const f = F(b.dataset.fnina);
      try { await rpc('fin_fornecedor_salvar', { p_id: f.id, p_nome: f.nome, p_tipo: f.tipo, p_cnpj: f.cnpj, p_cpf_mask: f.cpf_mask, p_membro: f.membro_id, p_pix_tipo: f.pix_tipo, p_pix_chave: f.pix_chave, p_telefone: f.telefone, p_email: f.email, p_obs: f.obs, p_ativo: false }); recarregar('Inativado ✓'); } catch (er) { alert(erro(er)); } });
    c.querySelectorAll('[data-fndel]').forEach(b => b.onclick = async () => { const f = F(b.dataset.fndel); if (!confirm(`Excluir ${f.nome}?`)) return;
      try { await rpc('fin_fornecedor_excluir', { p_id: f.id }); recarregar('Excluído ✓'); } catch (er) { alert(erro(er)); } });
  }

  function pgFornEditar(f, depois) {
    let tipo = f ? f.tipo : 'pj', membro = f && f.membro_id ? { id: f.membro_id, nome: f.membro } : null;
    X.abrirModal(`<h2>${f ? 'Editar' : 'Novo'} fornecedor</h2>
      <div class="linha-acoes fin-modos">${[['pj', 'Empresa (CNPJ)'], ['pf', 'Pessoa (CPF)']].map(([k, t]) => `<button type="button" class="btn peq ${k === tipo ? 'pri' : ''}" data-fnt="${k}">${t}</button>`).join('')}</div>
      <div class="grade fin-g"><div class="fin-span"><label for="fnN">Nome</label><input id="fnN" maxlength="100" value="${e(f ? f.nome : '')}"></div>
        <div id="fnDocW"></div>
        <div class="fin-span"><label for="fnPes">Pessoa da igreja (reembolso, opcional)</label><div class="fin-pes" id="fnPesW"></div></div>
        <div><label for="fnPt">Chave PIX</label><select id="fnPt"><option value="">Sem PIX</option>${Object.entries(PIX_T).map(([k, t]) => `<option value="${k}" ${f && f.pix_tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label for="fnPc">Chave</label><input id="fnPc" maxlength="100" value="${e(f ? f.pix_chave || '' : '')}"></div>
        <div><label for="fnT">Telefone</label><input id="fnT" maxlength="20" inputmode="tel" value="${e(f ? f.telefone || '' : '')}"></div>
        <div><label for="fnE">E-mail</label><input id="fnE" maxlength="120" type="email" value="${e(f ? f.email || '' : '')}"></div>
        <div class="fin-span"><label for="fnO">Observação</label><input id="fnO" maxlength="300" value="${e(f ? f.obs || '' : '')}"></div>
        ${f ? `<div><label class="fin-chk"><input type="checkbox" id="fnA" ${f.ativo ? 'checked' : ''}> Ativo</label></div>` : ''}</div>
      <p class="mut fin-nota">O CPF fica só mascarado (***.456.789-**). Chave PIX por CPF não é aceita: use e-mail, telefone ou chave aleatória.</p>
      <p class="erro" id="fnErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="fnOk">Salvar</button><button type="button" class="btn" id="fnCanc">Cancelar</button></div>`);
    const pintaDoc = () => { document.querySelectorAll('[data-fnt]').forEach(b => b.classList.toggle('pri', b.dataset.fnt === tipo));
      $('fnDocW').innerHTML = tipo === 'pj' ? `<label for="fnDoc">CNPJ</label><input id="fnDoc" inputmode="numeric" maxlength="18" value="${e(f && f.cnpj ? cnpjF(f.cnpj) : '')}">`
        : `<label for="fnDoc">CPF</label><input id="fnDoc" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="${f && f.cpf_mask ? e(f.cpf_mask) + ' (deixe em branco para manter)' : 'Só os dígitos do meio ficam guardados'}">`; };
    const pintaPes = () => { const w = $('fnPesW');
      w.innerHTML = membro ? `<span class="fin-pesn">${e(membro.nome)} <button type="button" id="fnPx" aria-label="Tirar pessoa">×</button></span>` : `<input id="fnPes" placeholder="Buscar pelo nome" autocomplete="off"><div id="fnPr" class="fin-pesr"></div>`;
      if ($('fnPx')) $('fnPx').onclick = () => { membro = null; pintaPes(); };
      if ($('fnPes')) { let t; $('fnPes').oninput = () => { clearTimeout(t); const q = $('fnPes').value.trim(); if (q.length < 2) return ($('fnPr').innerHTML = '');
        t = setTimeout(async () => { let L = []; try { L = await rpc('fin_membros_busca', { p_txt: q }); } catch (x) { /* sem lista */ }
          if (!$('fnPr')) return; $('fnPr').innerHTML = L.length ? L.map(p => `<button type="button" data-pid="${p.id}">${e(p.nome)}</button>`).join('') : '<small class="mut">Ninguém com esse nome.</small>';
          $('fnPr').querySelectorAll('[data-pid]').forEach(b => b.onclick = () => { membro = { id: b.dataset.pid, nome: b.textContent }; if (!$('fnN').value.trim()) $('fnN').value = membro.nome; pintaPes(); }); }, 300); }; } };
    document.querySelectorAll('[data-fnt]').forEach(b => b.onclick = () => { tipo = b.dataset.fnt; pintaDoc(); });
    pintaDoc(); pintaPes(); $('fnCanc').onclick = X.fecharModal; $('fnN').focus();
    $('fnOk').onclick = async () => {
      const er = t => ($('fnErro').textContent = t), doc = $('fnDoc').value.replace(/\D/g, '');
      let cnpj = null, cpf = f && f.tipo === 'pf' ? f.cpf_mask : null;
      if (tipo === 'pj') { if (doc && doc.length !== 14) return er('CNPJ com 14 dígitos.'); cnpj = doc || null; cpf = null; }
      else if (doc) { if (!cpfOk(doc)) return er('CPF inválido.'); cpf = cpfMask(doc); }
      const pt = $('fnPt').value, pc = $('fnPc').value.trim();
      if (pt && !pc) return er('Escreva a chave PIX.'); if (pc && /^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(pc) && pt !== 'telefone') return er('Chave PIX por CPF não é aceita.');
      $('fnOk').disabled = true;
      try { const id = await rpc('fin_fornecedor_salvar', { p_id: f ? f.id : null, p_nome: $('fnN').value, p_tipo: tipo, p_cnpj: cnpj, p_cpf_mask: cpf, p_membro: membro ? membro.id : null,
          p_pix_tipo: pt || null, p_pix_chave: pc || null, p_telefone: $('fnT').value, p_email: $('fnE').value, p_obs: $('fnO').value, p_ativo: $('fnA') ? $('fnA').checked : true });
        cache.forn = null; if (depois) { X.alertaRapido('Fornecedor salvo ✓'); return depois(id); } recarregar('Fornecedor salvo ✓'); }
      catch (x) { $('fnOk').disabled = false; er(erro(x)); }
    };
  }

  // ---------- contas fixas (aluguel, luz, internet…) ----------
  async function pgFixas() {
    const R = await rpc('fin_recorrentes_lista'), n2 = nivel() >= 2, falta = R.filter(r => r.ativo && !r.gerada);
    const c = pgCorpo(`${R.length ? `<div class="fin-bar"><span class="mut">Contas que se repetem todo mês. Lance as do mês de uma vez (dá para ajustar o valor de cada uma).</span>
        ${n2 && falta.length && pgCfgOk() ? `<button type="button" class="fn-pri" id="fxGerar">Lançar as do mês (${falta.length})</button>` : ''}${n2 ? `<button type="button" class="fn-ico" id="fxNova">${ic('mais')} Nova conta fixa</button>` : ''}</div>` : ''}
      ${R.length ? `<div class="fin-cards">${R.map(r => `<div class="card fin-ct ${r.ativo ? '' : 'inat'}"><b>${e(r.descricao)}</b><small class="mut">${e(r.fornecedor)} · vence dia ${r.dia}${X.multi ? ' · ' + e(nomeU(r.unidade_id)) : ''}</small>
          <small class="mut">${e(r.plano)} · ${e(r.fundo)}</small><span class="fin-sd">${brl(r.valor)}</span>${r.ativo ? (r.gerada ? '<span class="pill fin-okp">lançada este mês</span>' : '<span class="pill fin-esp">falta lançar este mês</span>') : '<span class="pill">inativa</span>'}
          ${n2 ? `<div class="linha-acoes"><button type="button" class="btn peq" data-fxed="${r.id}">Editar</button><button type="button" class="btn peq perigo" data-fxdel="${r.id}">Excluir</button></div>` : ''}</div>`).join('')}</div>`
      : vazio('troca', 'Nenhuma conta fixa ainda', 'Aluguel, luz, água, internet: cadastre uma vez e lance todo mês com um clique.', n2 ? `<button type="button" class="fn-pri" id="fxNova">${ic('mais')} Nova conta fixa</button>` : '')}`);
    if ($('fxNova')) $('fxNova').onclick = () => pgFixaEditar(null);
    if ($('fxGerar')) $('fxGerar').onclick = () => pgGerar(R);
    c.querySelectorAll('[data-fxed]').forEach(b => b.onclick = () => pgFixaEditar(R.find(r => r.id === b.dataset.fxed)));
    c.querySelectorAll('[data-fxdel]').forEach(b => b.onclick = async () => { const r = R.find(x => x.id === b.dataset.fxdel); if (!confirm(`Excluir a conta fixa ${r.descricao}? As contas já lançadas continuam.`)) return;
      try { await rpc('fin_recorrente_excluir', { p_id: r.id }); recarregar('Excluída ✓'); } catch (er) { alert(erro(er)); } });
  }

  async function pgFixaEditar(r) {
    const [P, C, F, L] = await Promise.all([plano(), contas(), fundos(), forns()]);
    if (!L.some(f => f.ativo)) { if (confirm('Cadastre antes o fornecedor. Abrir o cadastro agora?')) pgFornEditar(null, () => pgFixaEditar(r)); return; }
    X.abrirModal(`<h2>${r ? 'Editar' : 'Nova'} conta fixa</h2>
      <div class="grade fin-g"><div class="fin-span"><label for="fxF">Fornecedor</label><select id="fxF">${opsForn(L, r && r.fornecedor_id)}</select></div>
        <div class="fin-span"><label for="fxD">Descrição</label><input id="fxD" maxlength="150" value="${e(r ? r.descricao : '')}" placeholder="Ex.: Aluguel, Energia, Internet"></div>
        ${selUnid('fxU', r ? r.unidade_id : unidF)}
        <div class="fin-span"><label for="fxP">Conta de despesa</label><select id="fxP">${opsPlanoDesp(P, C, r && r.plano_id)}</select></div>
        <div><label for="fxFu">Fundo</label><select id="fxFu">${opsFundo(F, r && r.fundo_id)}</select></div>
        <div><label for="fxV">Valor de costume</label><input id="fxV" inputmode="decimal" value="${r ? v2(r.valor).replace('.', ',') : ''}" placeholder="0,00"></div>
        <div><label for="fxDia">Vence no dia</label><input id="fxDia" type="number" min="1" max="28" value="${r ? r.dia : 10}"></div>
        ${r ? `<div><label class="fin-chk"><input type="checkbox" id="fxA" ${r.ativo ? 'checked' : ''}> Ativa</label></div>` : ''}</div>
      <p class="erro" id="fxErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="fxOk">Salvar</button><button type="button" class="btn" id="fxCanc">Cancelar</button></div>`);
    $('fxCanc').onclick = X.fecharModal;
    $('fxOk').onclick = async () => { const v = valorTxt($('fxV').value); if (!v) return ($('fxErro').textContent = 'Informe o valor.'); $('fxOk').disabled = true;
      try { await rpc('fin_recorrente_salvar', { p_id: r ? r.id : null, p_unidade: r && !$('fxU') ? r.unidade_id : unidDe('fxU'), p_fornecedor: $('fxF').value || null, p_descricao: $('fxD').value, p_plano: $('fxP').value,
          p_fundo: $('fxFu').value, p_valor: v, p_dia: +$('fxDia').value || 0, p_ativo: $('fxA') ? $('fxA').checked : true }); recarregar('Conta fixa salva ✓'); }
      catch (x) { $('fxOk').disabled = false; $('fxErro').textContent = erro(x); } };
  }

  async function pgGerar(R) {
    R = R || await rpc('fin_recorrentes_lista');
    const F = R.filter(r => r.ativo && !r.gerada), m = PG.hoje.slice(0, 8);
    if (!F.length) return X.alertaRapido('As contas fixas deste mês já foram lançadas.');
    X.abrirModal(`<div class="fin-wide"><h2>Contas fixas de ${mesTit(m + '01')}</h2><p class="mut">Confira o valor e o vencimento de cada uma (a conta de luz muda todo mês).</p>
      <div class="fin-tab"><table><thead><tr><th></th><th>Conta</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>${F.map(r => `<tr><td><input type="checkbox" data-gx="${r.id}" checked style="width:20px;height:20px;margin:0"></td>
        <td><b>${e(r.descricao)}</b><br><small class="mut">${e(r.fornecedor)}</small></td><td><input type="date" data-gd="${r.id}" value="${m + String(r.dia).padStart(2, '0')}" style="margin:0"></td>
        <td><input data-gv="${r.id}" inputmode="decimal" value="${v2(r.valor).replace('.', ',')}" style="margin:0;max-width:130px"></td></tr>`).join('')}</tbody></table></div>
      <p class="erro" id="gxErro"></p><div class="linha-acoes" style="margin-top:12px"><button type="button" class="btn pri" id="gxOk">Lançar</button><button type="button" class="btn" id="gxCanc">Cancelar</button></div></div>`);
    $('gxCanc').onclick = X.fecharModal;
    $('gxOk').onclick = async () => {
      const it = []; for (const ch of document.querySelectorAll('[data-gx]')) { if (!ch.checked) continue; const id = ch.dataset.gx, v = valorTxt(document.querySelector(`[data-gv="${id}"]`).value);
        if (!v) return ($('gxErro').textContent = 'Confira os valores.'); it.push({ id, valor: v, vencimento: document.querySelector(`[data-gd="${id}"]`).value }); }
      if (!it.length) return ($('gxErro').textContent = 'Marque pelo menos uma.');
      $('gxOk').disabled = true;
      try { const n = await rpc('fin_pagar_gerar', { p_mes: m + '01', p_itens: it }); pgSub = 'lista'; pgFil = 'abertas'; recarregar(n + ' conta(s) lançada(s) ✓'); }
      catch (x) { $('gxOk').disabled = false; $('gxErro').textContent = erro(x); }
    };
  }

  // ---------- configurar ----------
  async function pgConfig() {
    const [P, C] = await Promise.all([plano(), contas()]), vinc = new Set(C.map(c => c.plano_id)), K = PG.config;
    const op = (t, sel) => '<option value="">Escolha…</option>' + P.filter(p => p.tipo === t && p.analitica && p.ativo && !vinc.has(p.id)).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('');
    const falta = !K.pagar_plano_id || !K.juros_plano_id || !K.desconto_plano_id;
    pgCorpo(`${falta ? `<div class="fin-aviso"><span>Comece pelo automático: usa 2.1.1.01 Fornecedores e 5.4.1.02 Juros e multas e cria 4.3.1.02 Descontos obtidos (se o plano for o padrão).</span><button type="button" class="btn pri peq" id="pcAuto">Preparar</button></div>` : ''}
      <section class="card"><h3>Contas contábeis</h3><div class="grade fin-g"><div><label for="pcFo">Fornecedores a pagar (Passivo)</label><select id="pcFo">${op('P', K.pagar_plano_id)}</select></div>
        <div><label for="pcJu">Juros e multas (Despesa)</label><select id="pcJu">${op('D', K.juros_plano_id)}</select></div>
        <div><label for="pcDe">Descontos obtidos (Receita)</label><select id="pcDe">${op('R', K.desconto_plano_id)}</select></div></div>
        <p class="mut fin-nota">Ao lançar: débito na despesa e crédito em Fornecedores. Ao pagar: débito em Fornecedores e crédito no caixa ou banco.</p>
        <p class="erro" id="pcErro2"></p><button type="button" class="btn" id="pcOk2">Salvar contas</button></section>`);
    if ($('pcAuto')) $('pcAuto').onclick = async () => { $('pcAuto').disabled = true;
      try { const r = await rpc('fin_pagar_preparar'); recarregar(r.feito.length ? 'Pronto ✓ ' + r.feito.join(', ') : 'Nada a fazer.' + (r.falta.length ? ' Escolha à mão: ' + r.falta.join(', ') : '')); }
      catch (er) { $('pcAuto').disabled = false; alert(erro(er)); } };
    $('pcOk2').onclick = async () => { try { await rpc('fin_pagar_config', { p_pagar: $('pcFo').value || null, p_juros: $('pcJu').value || null, p_desconto: $('pcDe').value || null }); recarregar('Contas salvas ✓'); }
      catch (er) { $('pcErro2').textContent = erro(er); } };
  }

  // ---------- 1.68 · Banco: extrato (OFX/CSV) e conciliação (SQL 51) ----------
  let bcSub = 'conc', bcConta = null, bcFil = 'pendente', BC = null, bcSel = new Set(), bcPend = 0;
  const bcCorpo = h => { const c = $('bcCorpo'); if (c) c.innerHTML = h; return c; };
  const faltaExt = er => /fin_extrato/.test(er && er.message || '') && /does not exist|schema cache|Could not find/i.test(er.message);
  const cS = n => (+n < 0 ? -1n : 1n) * cent(v2(Math.abs(+n))); // número do banco → centavos com sinal
  const centS = c => (c < 0n ? '-' : '') + centTxt(c < 0n ? -c : c);
  const dias = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
  const normT = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const regrasL = () => dados('bcRegras', () => rpc('fin_extrato_regras'));
  const bcBancos = () => dados('bcBancos', () => rpc('fin_extrato_resumo'));
  const valCor = v => `<b class="${+v < 0 ? 'neg' : 'fin-okt'}">${+v < 0 ? '−' : '+'} ${brl(Math.abs(+v))}</b>`;
  const sugTexto = d => normT(d).replace(/[0-9]+/g, ' ').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(w => w.length > 1).slice(0, 4).join(' ').slice(0, 40);

  async function telaBanco() {
    const tabs = [['conc', 'Conciliar'], ['imp', 'Importações'], ['regras', 'Regras']];
    corpo(`${segHtml(tabs, bcSub, 'data-bcs')}<div id="bcCorpo"><p class="mut">Carregando…</p></div>`);
    box.querySelectorAll('[data-bcs]').forEach(b => b.onclick = () => { bcSub = b.dataset.bcs; bcSel.clear(); pintar(); });
    let R; try { R = await bcBancos(); } catch (er) { if (faltaExt(er)) return bcCorpo('<p class="erro">Rode o supabase/51_fin_extrato.sql (e depois o 16) no Supabase.</p>'); throw er; }
    if (!R.length) { pend = null; return bcCorpo(vazio('banco', 'Nenhum banco cadastrado', 'Cadastre a conta bancária em Cadastros → Caixas e bancos. Depois é só importar o extrato que o banco fornece.')); }
    if (!bcConta || !R.some(r => r.conta_id === bcConta)) bcConta = (R.find(r => r.ativo && +r.pendentes) || R.find(r => r.ativo) || R[0]).conta_id;
    await ({ conc: bcConc, imp: bcImps, regras: bcRegras }[bcSub] || bcConc)(R);
  }
  const bcSelConta = R => `<label class="fn-sel">${ic('banco')}<select id="bcC" aria-label="Banco">${R.map(r => `<option value="${r.conta_id}" ${r.conta_id === bcConta ? 'selected' : ''}>${e(r.nome)}${+r.pendentes ? ' · ' + r.pendentes + ' pendente(s)' : ''}${r.ativo ? '' : ' (inativo)'}</option>`).join('')}</select></label>`;
  const bcLigConta = () => { if ($('bcC')) $('bcC').onchange = () => { bcConta = $('bcC').value; bcSel.clear(); pintar(); }; };

  // ---------- conciliar ----------
  async function bcConc(R) {
    const n2 = nivel() >= 2;
    BC = await rpc('fin_extrato_dados', { p_conta: bcConta, p_mes: mes });
    BC.cand = []; BC.regras = [];
    if (n2) [BC.cand, BC.regras] = await Promise.all([rpc('fin_extrato_candidatos', { p_conta: bcConta, p_de: dMaisD(mes, -7), p_ate: dMaisD(mesMais(mes, 1), 6) }), regrasL()]);
    bcSugerir(); bcLista(R);
    if (pend === 'ofx') { pend = null; if (n2) bcImportar(R); }
  }
  function bcRegra(l) {
    const d = normT(l.descricao), s = +l.valor > 0 ? 'E' : 'S';
    return BC.regras.filter(r => (!r.conta_id || r.conta_id === bcConta) && (!r.sentido || r.sentido === s) && d.includes(normT(r.texto)))
      .sort((a, b) => (!!b.conta_id - !!a.conta_id) || b.texto.length - a.texto.length)[0] || null;
  }
  // sugestão: mesmo valor, até 3 dias de diferença, o mais perto primeiro; cada lançamento serve uma linha só
  function bcSugerir() {
    const pen = BC.linhas.filter(l => l.status === 'pendente'), par = [], usado = new Set();
    BC.sug = {}; BC.reg = {};
    pen.forEach(l => BC.cand.forEach(c => { const d = Math.abs(dias(l.data, c.data)); if (d <= 3 && cS(l.valor) === cS(c.valor)) par.push([d, l.id, c.id]); }));
    par.sort((a, b) => a[0] - b[0]).forEach(([, l, c]) => { if (!BC.sug[l] && !usado.has(c)) { BC.sug[l] = BC.cand.find(x => x.id === c); usado.add(c); } });
    pen.forEach(l => { if (!BC.sug[l.id]) { const r = bcRegra(l); if (r) BC.reg[l.id] = r; } });
  }
  function bcLista(R) {
    const n2 = nivel() >= 2, L = BC.linhas, sb = BC.saldo_banco, dd = d => d.slice(8, 10), mm = d => MESES[+d.slice(5, 7) - 1].slice(0, 3);
    const cnt = s => L.filter(l => l.status === s).length, soma = s => L.filter(l => l.status === s).reduce((a, l) => a + cS(l.valor), 0n);
    const dif = sb ? cS(sb.valor) - cS(sb.sistema) : null, nSug = Object.keys(BC.sug).length;
    const I = L.filter(l => bcFil === 'todas' || l.status === bcFil);
    const tag = l => l.status === 'conciliado' ? `<span class="fn-tag ok">conciliada · ${l.lancs.map(x => 'nº ' + x.numero).join(', ')}${+l.grupo_n > 1 ? ' · junto com ' + (l.grupo_n - 1) + ' linha(s)' : ''}</span>`
      : l.status === 'ignorado' ? `<span class="fn-tag ig">ignorada: ${e(l.motivo)}</span>`
      : BC.sug[l.id] ? `<span class="fn-tag ok">sugestão: nº ${BC.sug[l.id].numero} · ${e(BC.sug[l.id].historico)}</span>`
      : BC.reg[l.id] ? `<span class="fn-tag p">regra: ${e((BC.reg[l.id].plano || BC.reg[l.id].contra || '').replace(/^[\d.]+ /, ''))}</span>` : '<span class="fn-tag a">pendente</span>';
    const bt = l => !n2 || l.status !== 'pendente' ? '' : `<button type="button" class="fn-pag" data-bcv="${l.id}">${BC.sug[l.id] ? 'Confirmar' : BC.reg[l.id] ? 'Lançar' : 'Resolver'}</button>`;
    const linha = l => `<div class="fn-it bc-it ${l.status !== 'pendente' ? 'feito' : ''}" data-bcl="${l.id}" data-bx="${e(normT(l.descricao + ' ' + (l.documento || '')))}">
        <span class="bc-ck">${n2 && l.status === 'pendente' ? `<input type="checkbox" data-bck="${l.id}" ${bcSel.has(l.id) ? 'checked' : ''} aria-label="Marcar">` : ''}</span>
        <div class="fn-dt"><b>${dd(l.data)}</b><small>${mm(l.data)}</small></div>
        <div class="fn-nm"><b>${e(l.descricao || 'Sem descrição')}</b><small>${l.documento ? 'doc. ' + e(l.documento) : (+l.valor > 0 ? 'Entrada' : 'Saída')}</small>${tag(l)}</div>
        <div class="fn-vl">${valCor(l.valor)}</div><div class="fn-ac">${bt(l)}</div></div>`;
    const pa = BC.pend_antes ? `<div class="fin-aviso"><span style="flex:1">${BC.pend_antes === 1 ? 'Há 1 linha pendente' : 'Há ' + BC.pend_antes + ' linhas pendentes'} em meses anteriores deste banco.</span><button type="button" class="fn-pri peq" id="bcAntes">Ver</button></div>` : '';
    const vz = !L.length ? vazio('imp', 'Nenhum movimento em ' + mesTit(mes), 'Baixe o extrato no site ou aplicativo do banco (de preferência em OFX; CSV também serve) e importe aqui. O Gideão compara cada linha com o que já foi lançado.',
        n2 ? `<button type="button" class="fn-pri" id="bcImp2">${ic('imp')} Importar extrato</button>` : '') : !I.length ? '<p class="mut">Nada neste filtro.</p>' : '';
    const c = bcCorpo(`${pa}<div class="fn-res">
        <button type="button" class="a ${bcFil === 'pendente' ? 'on' : ''}" data-bcf="pendente"><span><i></i>Pendentes</span><b>${cnt('pendente')}</b><small>${brlC(soma('pendente'))}</small></button>
        <button type="button" class="ok ${bcFil === 'conciliado' ? 'on' : ''}" data-bcf="conciliado"><span><i></i>Conciliadas</span><b>${cnt('conciliado')}</b><small>${cnt('ignorado') ? cnt('ignorado') + ' ignorada(s)' : 'no mês'}</small></button>
        <div class="b"><span><i></i>Saldo no banco</span><b>${sb ? brl(sb.valor) : '—'}</b><small>${sb ? 'em ' + dBR(sb.data) : 'vem do arquivo OFX'}</small></div>
        <div class="${dif === null ? '' : dif === 0n ? 'ok' : 'r'}"><span><i></i>Diferença</span><b>${dif === null ? '—' : brlC(dif)}</b><small>${sb ? 'no sistema: ' + brl(sb.sistema) : 'banco − sistema'}</small></div></div>
      <div class="fin-bar"><label class="fn-busca">${ic('busca')}<input type="search" id="bcBusca" placeholder="Buscar no extrato" value="${e(cache.bcBusca || '')}"></label>${bcSelConta(R)}
        <label class="fn-sel">${ic('filtro')}<select id="bcFil" aria-label="Mostrar">${[['pendente', 'Pendentes'], ['conciliado', 'Conciliadas'], ['ignorado', 'Ignoradas'], ['todas', 'Todas']].map(([k, t]) => `<option value="${k}" ${bcFil === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${n2 ? `<button type="button" class="fn-ico" id="bcImp">${ic('imp')}<span>Importar</span></button>` : ''}</div>
      ${n2 && nSug && bcFil !== 'conciliado' && bcFil !== 'ignorado' ? `<div class="fin-aviso"><span style="flex:1">${nSug === 1 ? '1 linha tem' : nSug + ' linhas têm'} um lançamento com o mesmo valor e data parecida.</span><button type="button" class="fn-pri peq" id="bcAceita">Conciliar ${nSug === 1 ? 'a sugestão' : 'as ' + nSug + ' sugestões'}</button></div>` : ''}
      ${I.length ? `<div class="fn-lst">${I.map(linha).join('')}</div>` : ''}${vz}
      <div class="bc-barra oculto" id="bcBarra"><span id="bcBarraT"></span><button type="button" class="fn-pri peq" id="bcJuntas">Conciliar juntas</button><button type="button" class="fn-ico" id="bcIgnS">Ignorar</button><button type="button" class="fn-ico" id="bcLimpa">Limpar</button></div>`);
    bcLigConta();
    const filtra = () => { const q = normT(cache.bcBusca); c.querySelectorAll('[data-bx]').forEach(r => { r.style.display = !q || r.dataset.bx.includes(q) ? '' : 'none'; }); };
    $('bcBusca').oninput = () => { cache.bcBusca = $('bcBusca').value; filtra(); }; filtra();
    $('bcFil').onchange = () => { bcFil = $('bcFil').value; bcLista(R); };
    c.querySelectorAll('[data-bcf]').forEach(b => b.onclick = () => { bcFil = bcFil === b.dataset.bcf ? 'todas' : b.dataset.bcf; bcLista(R); });
    [$('bcImp'), $('bcImp2')].forEach(b => { if (b) b.onclick = () => bcImportar(R); });
    if ($('bcAntes')) $('bcAntes').onclick = () => { const r = R.find(x => x.conta_id === bcConta); if (r && r.primeira_pend) { mes = r.primeira_pend.slice(0, 8) + '01'; pintar(); } };
    if ($('bcAceita')) $('bcAceita').onclick = bcAceitar;
    c.querySelectorAll('[data-bcl]').forEach(r => r.onclick = ev => { if (ev.target.closest('.bc-ck')) return; bcVer(L.find(l => l.id === r.dataset.bcl)); });
    c.querySelectorAll('[data-bcv]').forEach(b => b.onclick = ev => { ev.stopPropagation(); bcVer(L.find(l => l.id === b.dataset.bcv)); });
    const barra = () => { const S = L.filter(l => bcSel.has(l.id)); $('bcBarra').classList.toggle('oculto', !S.length);
      $('bcBarraT').innerHTML = `${S.length} marcada(s) · <b>${brlC(S.reduce((a, l) => a + cS(l.valor), 0n))}</b>`; };
    c.querySelectorAll('[data-bck]').forEach(k => k.onchange = () => { k.checked ? bcSel.add(k.dataset.bck) : bcSel.delete(k.dataset.bck); barra(); });
    $('bcLimpa').onclick = () => { bcSel.clear(); bcLista(R); };
    $('bcJuntas').onclick = () => bcJa(L.filter(l => bcSel.has(l.id)));
    $('bcIgnS').onclick = () => bcIgnorar(L.filter(l => bcSel.has(l.id)));
    barra();
  }
  const bcRec = msg => { cache.bcBancos = null; cache.bcRegras = null; bcSel.clear(); if (msg) X.alertaRapido(msg); X.fecharModal(); bcAtualizaPend().then(() => pintar()); };
  async function bcAtualizaPend() { try { const R = await bcBancos(); bcPend = R.reduce((a, r) => a + (+r.pendentes || 0), 0); } catch (x) { bcPend = 0; } }

  async function bcAceitar() {
    const ids = Object.keys(BC.sug); if (!confirm(`Conciliar ${ids.length} linha(s) do extrato com os lançamentos sugeridos (mesmo valor e data parecida)?`)) return;
    $('bcAceita').disabled = true; let ok = 0; const fal = [];
    for (const [i, id] of ids.entries()) { X.tarefa(`Conciliando ${i + 1} de ${ids.length}…`, i * 100 / ids.length); try { await rpc('fin_extrato_conciliar', { p_linhas: [id], p_lancs: [BC.sug[id].id] }); ok++; } catch (er) { fal.push(erro(er)); } }
    X.tarefa(); if (fal.length) alert(`${ok} conciliada(s). ${fal.length} não deu: ${fal[0]}`);
    bcRec(ok ? ok + ' conciliada(s) ✓' : '');
  }

  // ---------- uma linha (ou várias): ver, conciliar, lançar, ignorar ----------
  async function bcVer(l) {
    const n2 = nivel() >= 2, cab = `<h2>${+l.valor > 0 ? 'Entrada' : 'Saída'} de ${brl(Math.abs(+l.valor))}</h2><p class="mut">${dBR(l.data)} · ${e(BC.conta.nome)}${l.documento ? ' · doc. ' + e(l.documento) : ''}</p><p><b>${e(l.descricao || 'Sem descrição')}</b></p>`;
    if (l.status === 'conciliado') {
      X.abrirModal(`<div class="fin-wide">${cab}<p class="fin-aviso">Conciliada${l.tratado_por ? ' por ' + e(l.tratado_por) : ''}${l.tratado_em ? ' em ' + new Date(l.tratado_em).toLocaleDateString('pt-BR') : ''}${+l.grupo_n > 1 ? ` · junto com mais ${l.grupo_n - 1} linha(s) do extrato` : ''}.</p>
        <div class="fn-lst">${l.lancs.map(x => `<div class="fn-it bc-li" data-bclv="${x.id}"><div class="fn-nm"><b>nº ${x.numero} · ${e(x.historico)}</b><small>${dBR(x.data)} · ${e(ORIG[x.origem] || x.origem)}</small></div><div class="fn-vl">${valCor(x.valor)}</div></div>`).join('')}</div>
        <p class="erro" id="bvErro"></p><div class="linha-acoes" style="margin-top:14px">${n2 ? '<button type="button" class="btn" id="bvDesf">Desfazer conciliação</button>' : ''}<button type="button" class="btn" id="bvF">Fechar</button></div></div>`);
      document.querySelectorAll('[data-bclv]').forEach(r => r.onclick = () => verLanc(r.dataset.bclv));
    } else if (l.status === 'ignorado') {
      X.abrirModal(`<div class="fin-wide">${cab}<p class="fin-aviso">Ignorada${l.tratado_por ? ' por ' + e(l.tratado_por) : ''}: ${e(l.motivo)}</p><p class="erro" id="bvErro"></p>
        <div class="linha-acoes">${n2 ? '<button type="button" class="btn" id="bvDesf">Voltar para pendente</button>' : ''}<button type="button" class="btn" id="bvF">Fechar</button></div></div>`);
    } else if (!n2) {
      X.abrirModal(`<div class="fin-wide">${cab}<p class="fin-aviso">Pendente: ainda não ligada a nenhum lançamento.</p><div class="linha-acoes"><button type="button" class="btn" id="bvF">Fechar</button></div></div>`);
    } else return bcResolver(l, cab);
    $('bvF').onclick = X.fecharModal;
    if ($('bvDesf')) $('bvDesf').onclick = async () => {
      if (l.status === 'conciliado' && !confirm('Desfazer a conciliação? Os lançamentos continuam no sistema; se algum foi lançado errado, estorne em Lançamentos.')) return;
      $('bvDesf').disabled = true;
      try { await rpc('fin_extrato_desfazer', { p_linha: l.id }); bcRec('Desfeito ✓'); } catch (er) { $('bvDesf').disabled = false; $('bvErro').textContent = erro(er); } };
  }

  async function bcResolver(l, cab) {
    const sug = BC.sug[l.id], reg = BC.reg[l.id], temVal = BC.cand.some(c => cS(c.valor) === cS(l.valor));
    let modo = sug || (!reg && temVal) ? 'ja' : 'lanc';
    X.abrirModal(`<div class="fin-wide">${cab}<div class="linha-acoes fin-modos">${[['ja', 'Já está lançado'], ['lanc', 'Lançar agora'], ['ign', 'Ignorar']].map(([k, t]) => `<button type="button" class="btn peq" data-bcm="${k}">${t}</button>`).join('')}</div>
      <div id="brCorpo"></div></div>`);
    const pinta = () => { document.querySelectorAll('[data-bcm]').forEach(b => b.classList.toggle('pri', b.dataset.bcm === modo));
      if (modo === 'ja') bcJaPane([l], $('brCorpo')); else if (modo === 'lanc') bcLancPane(l, $('brCorpo')); else bcIgnPane([l], $('brCorpo')); };
    document.querySelectorAll('[data-bcm]').forEach(b => b.onclick = () => { modo = b.dataset.bcm; pinta(); });
    pinta();
  }
  function bcJa(Ls) { if (!Ls.length) return; X.abrirModal(`<div class="fin-wide"><h2>Conciliar ${Ls.length} linha(s)</h2><p class="mut">${e(BC.conta.nome)} · ${Ls.map(l => dBR(l.data) + ' ' + brl(l.valor)).slice(0, 6).join(' · ')}${Ls.length > 6 ? '…' : ''}</p><div id="brCorpo"></div></div>`); bcJaPane(Ls, $('brCorpo')); }
  function bcIgnorar(Ls) { if (!Ls.length) return; X.abrirModal(`<div class="fin-wide"><h2>Ignorar ${Ls.length} linha(s)</h2><div id="brCorpo"></div></div>`); bcIgnPane(Ls, $('brCorpo')); }

  // "Já está lançado": marcar os lançamentos; os totais têm de bater
  function bcJaPane(Ls, el) {
    const alvo = Ls.reduce((a, l) => a + cS(l.valor), 0n), ini = Ls.map(l => l.data).sort(), sel = new Set(Ls.map(l => BC.sug[l.id] && BC.sug[l.id].id).filter(Boolean));
    let C = BC.cand.slice(), de = dMaisD(ini[0], -7), ate = dMaisD(ini[ini.length - 1], 7); if (ate > BC.hoje) ate = BC.hoje;
    const ordem = () => C.slice().sort((a, b) => (sel.has(b.id) - sel.has(a.id)) || ((cS(a.valor) === alvo ? 0 : 1) - (cS(b.valor) === alvo ? 0 : 1)) || Math.abs(dias(a.data, ini[0])) - Math.abs(dias(b.data, ini[0])));
    el.innerHTML = `<p class="mut" style="margin-top:0">Marque o lançamento (ou os lançamentos) que corresponde${Ls.length > 1 ? 'm' : ''} a ${Ls.length > 1 ? 'estas linhas' : 'esta linha'}. Ex.: vários PIX do culto entram num lançamento só.</p>
      <div class="fin-bar"><label class="fn-busca">${ic('busca')}<input type="search" id="bjQ" placeholder="Nº, histórico ou valor"></label>
        <input type="date" id="bjDe" value="${de}" aria-label="De" style="width:auto;margin:0"><input type="date" id="bjAte" value="${ate}" aria-label="Até" style="width:auto;margin:0"><button type="button" class="fn-ico" id="bjBusca">Buscar</button></div>
      <div class="fn-lst bc-cand" id="bjL"></div><p class="fin-aviso" id="bjT"></p><p class="erro" id="bjErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="bjOk">Conciliar</button><button type="button" class="btn" id="bjCanc">Cancelar</button></div>`;
    const tot = () => { const m = C.filter(c => sel.has(c.id)).reduce((a, c) => a + cS(c.valor), 0n), ok = sel.size && m === alvo;
      $('bjT').innerHTML = `Extrato <b>${brlC(alvo)}</b> · marcados <b>${brlC(m)}</b> ${ok ? '<b class="fin-okt">batem</b>' : sel.size ? `<b class="neg">diferença ${brlC(alvo - m)}</b>` : ''}`; $('bjOk').disabled = !ok; };
    const lista = () => { const q = normT($('bjQ').value), O = ordem().filter(c => !q || normT(c.numero + ' ' + c.historico + ' ' + v2(Math.abs(c.valor)).replace('.', ',')).includes(q));
      $('bjL').innerHTML = O.length ? O.map(c => `<label class="fn-it bc-li"><input type="checkbox" data-bjc="${c.id}" ${sel.has(c.id) ? 'checked' : ''}><div class="fn-nm"><b>nº ${c.numero} · ${e(c.historico)}</b><small>${dBR(c.data)} · ${e(ORIG[c.origem] || c.origem)}${cS(c.valor) === alvo ? ' · mesmo valor' : ''}</small></div><div class="fn-vl">${valCor(c.valor)}</div></label>`).join('')
        : `<p class="mut" style="padding:12px 16px;margin:0">Nenhum lançamento livre neste banco entre ${dBR($('bjDe').value)} e ${dBR($('bjAte').value)}. Mude as datas ou use "Lançar agora".</p>`;
      $('bjL').querySelectorAll('[data-bjc]').forEach(k => k.onchange = () => { k.checked ? sel.add(k.dataset.bjc) : sel.delete(k.dataset.bjc); tot(); }); tot(); };
    $('bjQ').oninput = lista;
    $('bjBusca').onclick = async () => { $('bjBusca').disabled = true;
      try { C = await rpc('fin_extrato_candidatos', { p_conta: bcConta, p_de: $('bjDe').value, p_ate: $('bjAte').value }); sel.forEach(id => { if (!C.some(c => c.id === id)) sel.delete(id); }); $('bjErro').textContent = ''; lista(); }
      catch (er) { $('bjErro').textContent = erro(er); } $('bjBusca').disabled = false; };
    $('bjCanc').onclick = X.fecharModal;
    $('bjOk').onclick = async () => { $('bjOk').disabled = true;
      try { await rpc('fin_extrato_conciliar', { p_linhas: Ls.map(l => l.id), p_lancs: [...sel] }); bcRec('Conciliado ✓'); } catch (er) { $('bjOk').disabled = false; $('bjErro').textContent = erro(er); } };
    lista();
  }

  // "Lançar agora": vira um lançamento (origem Extrato) e já fica conciliada
  async function bcLancPane(l, el) {
    const [P, C, F] = await Promise.all([plano(), contas(), fundos()]), ent = +l.valor > 0, reg = BC.reg[l.id];
    const Cu = C.filter(c => c.id !== bcConta && c.ativo && (!c.unidade_id || c.unidade_id === BC.conta.unidade_id));
    const selD = reg ? (reg.plano_id ? 'p:' + reg.plano_id : 'c:' + reg.contra_id) : '';
    el.innerHTML = `<div class="grade fin-g"><div class="fin-span"><label for="blD">${ent ? 'De onde veio (crédito)' : 'Para onde foi (débito)'}</label><select id="blD">${opsDestino(P, C, Cu, ent, selD)}</select></div>
        <div><label for="blF">Fundo</label><select id="blF">${opsFundo(F, reg ? reg.fundo_id : null)}</select></div>
        <div class="fin-span"><label for="blH">Histórico</label><input id="blH" maxlength="200" value="${e(l.descricao)}"></div></div>
      ${reg ? `<p class="fin-aviso">Preenchido pela regra "${e(reg.texto)}". Confira antes de lançar.</p>` : ''}
      <label class="fin-chk"><input type="checkbox" id="blR" ${reg ? '' : 'checked'}> Lembrar para as próximas: quando a descrição tiver</label>
      <div class="grade fin-g" id="blRw"><div class="fin-span"><input id="blRt" maxlength="60" value="${e(reg ? reg.texto : sugTexto(l.descricao))}" aria-label="Texto da regra"></div>
        ${X.unidGestor ? '' : '<div class="fin-span"><label class="fin-chk" style="margin:0"><input type="checkbox" id="blRa"> Vale para todos os bancos</label></div>'}</div>
      <p class="mut fin-nota">Lança ${ent ? 'débito no banco e crédito na conta escolhida' : 'débito na conta escolhida e crédito no banco'}, na data ${dBR(l.data)}.</p>
      <p class="erro" id="blErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="blOk">Lançar e conciliar</button><button type="button" class="btn" id="blCanc">Cancelar</button></div>`;
    const rw = () => { $('blRw').style.display = $('blR').checked ? '' : 'none'; }; $('blR').onchange = rw; rw();
    $('blCanc').onclick = X.fecharModal;
    $('blOk').onclick = async () => { const d = $('blD').value; if (!d) return ($('blErro').textContent = 'Escolha a conta.');
      const rt = $('blR').checked ? $('blRt').value.trim() : ''; if ($('blR').checked && rt.length < 3) return ($('blErro').textContent = 'O texto da regra precisa de 3 letras ou mais (ou desmarque "Lembrar").');
      $('blOk').disabled = true;
      try { await rpc('fin_extrato_lancar', { p_linha: l.id, p_plano: d[0] === 'p' ? d.slice(2) : null, p_contra: d[0] === 'c' ? d.slice(2) : null, p_fundo: $('blF').value, p_historico: $('blH').value,
          p_regra: rt || null, p_regra_todas: !!($('blRa') && $('blRa').checked) }); cache = {}; bcRec('Lançado e conciliado ✓'); }
      catch (er) { $('blOk').disabled = false; $('blErro').textContent = erro(er); } };
  }
  function opsDestino(P, C, Cu, ent, sel) {
    const vinc = new Set(C.map(c => c.plano_id)), an = P.filter(p => p.analitica && p.ativo && !vinc.has(p.id));
    const ord = ent === true ? ['R', 'L', 'P', 'A', 'D'] : ent === false ? ['D', 'P', 'A', 'L', 'R'] : ['R', 'D', 'P', 'A', 'L'];
    return '<option value="">Escolha…</option>' + ord.map(t => { const L = an.filter(p => p.tipo === t); return L.length ? `<optgroup label="${TIPOS[t]}">${L.map(p => `<option value="p:${p.id}" ${sel === 'p:' + p.id ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</optgroup>` : ''; }).join('')
      + (Cu.length ? `<optgroup label="Outro caixa/banco (transferência)">${Cu.map(c => `<option value="c:${c.id}" ${sel === 'c:' + c.id ? 'selected' : ''}>${e(c.nome)}</option>`).join('')}</optgroup>` : '');
  }
  function bcIgnPane(Ls, el) {
    el.innerHTML = `<p class="mut" style="margin-top:0">Use para linha repetida ou que não deve entrar na contabilidade. Dá para desfazer depois.</p>
      <label for="biM">Motivo</label><input id="biM" maxlength="200" placeholder="Ex.: repetida, já lançada em outro banco"><p class="erro" id="biErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="biOk">Ignorar ${Ls.length > 1 ? Ls.length + ' linhas' : ''}</button><button type="button" class="btn" id="biCanc">Cancelar</button></div>`;
    $('biCanc').onclick = X.fecharModal; $('biM').focus();
    $('biOk').onclick = async () => { $('biOk').disabled = true;
      try { await rpc('fin_extrato_ignorar', { p_linhas: Ls.map(l => l.id), p_motivo: $('biM').value }); bcRec('Ignorada ✓'); } catch (er) { $('biOk').disabled = false; $('biErro').textContent = erro(er); } };
  }

  // ---------- importar (o arquivo é lido aqui no navegador) ----------
  function numSinal(t) { // "-1.234,56", "1234.5", "(12,00)", "12,00 D" → "-1234.56"
    t = String(t == null ? '' : t).trim().replace(/\s|R\$| /g, ''); if (!t) return null; let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/^[-−]/.test(t)) { neg = !neg; t = t.slice(1); } else if (t[0] === '+') t = t.slice(1);
    if (/-$/.test(t)) { neg = !neg; t = t.slice(0, -1); }
    const u = t.slice(-1).toUpperCase(); if (u === 'D' || u === 'C') { if (u === 'D') neg = !neg; t = t.slice(0, -1); }
    const p = Math.max(t.lastIndexOf(','), t.lastIndexOf('.')), nd = p < 0 ? 0 : t.length - p - 1;
    let i = t, d = ''; if (p >= 0 && nd >= 1 && nd <= 2) { i = t.slice(0, p); d = t.slice(p + 1); }
    i = i.replace(/[.,]/g, ''); if (!/^\d{1,12}$/.test(i) || !/^\d{0,2}$/.test(d)) return null;
    const s = i.replace(/^0+(?=\d)/, '') + '.' + (d + '00').slice(0, 2); return (neg && s !== '0.00' ? '-' : '') + s;
  }
  function dataTxt(t) {
    t = String(t || '').trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/), y, mo, d;
    if (m) [, y, mo, d] = m; else if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/))) { [, d, mo, y] = m; if (y.length === 2) y = '20' + y; } else if ((m = t.match(/^(\d{4})(\d{2})(\d{2})/))) [, y, mo, d] = m; else return null;
    const s = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0'), x = new Date(s + 'T12:00:00');
    return isNaN(x) || x.toISOString().slice(0, 10) !== s ? null : s;
  }
  function lerOfx(txt) {
    const tag = (b, t) => { const m = b.match(new RegExp('<' + t + '>\\s*([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
    const ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
    const L = [], ruins = [];
    txt.split(/<STMTTRN>/i).slice(1).forEach((b, i) => { b = b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
      const data = dataTxt(tag(b, 'DTPOSTED')), valor = numSinal(tag(b, 'TRNAMT')), nm = ent(tag(b, 'NAME')), me = ent(tag(b, 'MEMO'));
      if (!data || !valor) return ruins.push(i + 1);
      L.push({ data, valor, fitid: tag(b, 'FITID'), descricao: [nm, me].filter((x, k, a) => x && a.indexOf(x) === k && !(k && a[0].includes(x))).join(' · ').slice(0, 200), documento: (tag(b, 'CHECKNUM') || tag(b, 'REFNUM')).slice(0, 40) }); });
    const lb = (txt.match(/<LEDGERBAL>([\s\S]*?)(<\/LEDGERBAL>|<AVAILBAL>|<\/STMTRS>|$)/i) || [])[1] || '';
    return { L, ruins, saldo: lb ? numSinal(tag(lb, 'BALAMT')) : null, saldoData: lb ? dataTxt(tag(lb, 'DTASOF')) : null,
      conta: tag(txt, 'ACCTID'), banco: tag(txt, 'BANKID'), contas: (txt.match(/<ACCTID>/gi) || []).length };
  }
  function lerCsv(txt) {
    const linhas = txt.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
    const corta = (l, d) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; }
      else if (ch === '"') q = true; else if (ch === d) { o.push(c.trim()); c = ''; } else c += ch; } o.push(c.trim()); return o; };
    const d = [';', '\t', ','].map(d => [d, linhas.slice(0, 15).map(l => corta(l, d).length)]).filter(([, n]) => Math.max(...n) > 1)
      .sort((a, b) => Math.max(...b[1]) - Math.max(...a[1]) || new Set(a[1]).size - new Set(b[1]).size)[0];
    return d ? linhas.map(l => corta(l, d[0])) : linhas.map(l => [l]);
  }
  // chave de cada linha: FITID do OFX; se faltar (ou repetir no arquivo) ou for CSV, data|valor|descrição|ordem
  function chaves(L, pre) { const vis = {};
    return L.map(l => { const base = l.fitid ? 'o:' + l.fitid.slice(0, 150) : pre + ':' + l.data + '|' + l.valor + '|' + normT(l.descricao).slice(0, 80);
      const n = vis[base] = (vis[base] || 0) + 1; return { chave: n > 1 || !l.fitid ? base + '|' + (n - 1) : base, data: l.data, valor: l.valor, descricao: l.descricao, documento: l.documento || null }; }); }

  function bcImportar(R) {
    const Ra = R.filter(r => r.ativo); if (!Ra.length) return alert('Nenhum banco ativo.');
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.ofx,.qfx,.csv,.txt,text/csv';
    inp.onchange = async () => {
      const fl = inp.files[0]; if (!fl) return; if (fl.size > 8e6) return alert('Arquivo grande demais (máximo 8 MB). Exporte um período menor.');
      const buf = await fl.arrayBuffer(); let txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (x) { txt = new TextDecoder('windows-1252').decode(buf); }
      if (/<OFX>|<STMTTRN>/i.test(txt)) bcPrevOfx(Ra, fl.name, lerOfx(txt)); else bcPrevCsv(Ra, fl.name, lerCsv(txt));
    };
    inp.click();
  }
  const bcContaSel = Ra => `<div class="fin-span"><label for="biC">Importar para</label><select id="biC">${Ra.map(r => `<option value="${r.conta_id}" ${r.conta_id === bcConta ? 'selected' : ''}>${e(r.nome)}</option>`).join('')}</select></div>`;
  const resumoL = L => { const en = L.filter(l => l.valor[0] !== '-'), sa = L.filter(l => l.valor[0] === '-'), s = A => A.reduce((a, l) => a + cent(l.valor.replace('-', '')), 0n), dt = L.map(l => l.data).sort();
    return `<b>${L.length}</b> movimento(s)${dt.length ? ` de ${dBR(dt[0])} a ${dBR(dt[dt.length - 1])}` : ''} · entradas <b class="fin-okt">${brlC(s(en))}</b> · saídas <b class="neg">${brlC(s(sa))}</b>`; };
  const previa = L => `<div class="fin-tab bc-prev"><table><thead><tr><th>Data</th><th>Descrição</th><th class="n">Valor</th></tr></thead><tbody>${L.slice(0, 8).map(l => `<tr><td>${dBR(l.data)}</td><td>${e(l.descricao)}</td><td class="n ${l.valor[0] === '-' ? 'neg' : 'fin-okt'}">${brlC(cent(l.valor.replace('-', '')) * (l.valor[0] === '-' ? -1n : 1n))}</td></tr>`).join('')}</tbody></table></div>${L.length > 8 ? `<p class="mut">… e mais ${L.length - 8}.</p>` : ''}`;

  function bcPrevOfx(Ra, nome, O) {
    const L = O.L.filter(l => l.valor !== '0.00'), num = s => String(s || '').replace(/\D/g, '');
    const confere = () => { const r = Ra.find(x => x.conta_id === $('biC').value), a = num(r && r.numero), b = num(O.conta);
      $('biAv').innerHTML = a && b && !b.endsWith(a) && !b.includes(a.slice(0, -1)) ? `<p class="fin-aviso neg">O arquivo é da conta ${e(O.conta)}${O.banco ? ' (banco ' + e(O.banco) + ')' : ''} e o banco escolhido está cadastrado com a conta ${e(r.numero)}. Confira antes de importar.</p>` : ''; };
    const auto = num(O.conta) && Ra.find(r => num(r.numero) && num(O.conta).endsWith(num(r.numero)));
    if (auto) bcConta = auto.conta_id; // o arquivo diz a conta: já escolhe o banco cadastrado com o mesmo número
    X.abrirModal(`<div class="fin-wide"><h2>Importar extrato (OFX)</h2><p class="mut">${e(nome)}${O.conta ? ' · conta ' + e(O.conta) : ''}${O.banco ? ' · banco ' + e(O.banco) : ''}</p>
      <div class="grade fin-g">${bcContaSel(Ra)}</div><div id="biAv"></div>
      ${O.contas > 1 ? '<p class="fin-aviso neg">Este arquivo tem mais de uma conta. Exporte uma conta por arquivo.</p>' : ''}
      ${L.length ? `<p>${resumoL(L)}</p>${previa(L)}` : '<p class="erro">Nenhum movimento encontrado no arquivo.</p>'}
      ${O.ruins.length ? `<p class="mut">${O.ruins.length} movimento(s) com data ou valor ilegível ficaram de fora.</p>` : ''}
      ${O.saldo ? `<p class="fin-aviso">Saldo informado pelo banco: <b>${brlC(cent(O.saldo.replace('-', '')) * (O.saldo[0] === '-' ? -1n : 1n))}</b>${O.saldoData ? ' em ' + dBR(O.saldoData) : ''}. Ele é comparado com o saldo do sistema.</p>` : ''}
      <p class="mut fin-nota">Movimento que já foi importado não entra de novo. Movimentos antes da data de corte (${dBR(E.data_corte)}) ficam de fora.</p>
      <p class="erro" id="biErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="biOk" ${L.length && O.contas <= 1 ? '' : 'disabled'}>Importar</button><button type="button" class="btn" id="biCanc">Cancelar</button></div></div>`);
    $('biC').onchange = confere; confere();
    $('biCanc').onclick = X.fecharModal;
    $('biOk').onclick = () => bcEnviar('ofx', nome, chaves(L, 'h'), O.saldo && O.saldoData && O.saldoData <= E.hoje ? O.saldo : null, O.saldoData);
  }

  function bcPrevCsv(Ra, nome, rows) {
    const nc = Math.max(...rows.map(r => r.length)); if (nc < 2) return alert('Não reconheci colunas neste arquivo. Use OFX ou um CSV separado por ponto e vírgula.');
    const okD = c => rows.slice(0, 30).filter(r => dataTxt(r[c])).length, cab = !rows[0].some(c => dataTxt(c)) ? rows[0] : null;
    const achar = re => cab ? cab.findIndex(h => re.test(normT(h))) : -1;
    const colD = achar(/^(data|dt)/) >= 0 ? achar(/^(data|dt)/) : [...Array(nc).keys()].sort((a, b) => okD(b) - okD(a))[0];
    let colV = achar(/^(valor|montante|quantia)/), colCr = achar(/credito|entrada/), colDb = achar(/debito|saida/);
    if (colV < 0 && (colCr < 0 || colDb < 0)) colV = [...Array(nc).keys()].reverse().find(c => c !== colD && rows.slice(1, 20).filter(r => numSinal(r[c])).length > 3) ?? -1;
    const colH = achar(/hist|descr|lanc|memo|detalhe/) >= 0 ? achar(/hist|descr|lanc|memo|detalhe/) : [...Array(nc).keys()].find(c => c !== colD && c !== colV && rows.slice(1, 10).some(r => /[a-z]{3}/i.test(r[c] || ''))) ?? -1;
    const colDoc = achar(/^(doc|documento|n[º°o]? ?doc)/);
    const nomeC = i => cab ? (cab[i] || 'Coluna ' + (i + 1)) : 'Coluna ' + (i + 1) + (rows[0][i] ? ' (' + rows[0][i].slice(0, 18) + ')' : '');
    const opC = (id, sel, vaz) => `<select id="${id}">${vaz ? `<option value="-1">${vaz}</option>` : ''}${[...Array(nc).keys()].map(i => `<option value="${i}" ${i === sel ? 'selected' : ''}>${e(nomeC(i))}</option>`).join('')}</select>`;
    X.abrirModal(`<div class="fin-wide"><h2>Importar extrato (CSV)</h2><p class="mut">${e(nome)} · ${rows.length} linha(s). Diga qual coluna é qual.</p>
      <div class="grade fin-g">${bcContaSel(Ra)}
        <div><label for="bvD">Data</label>${opC('bvD', colD)}</div><div><label for="bvH">Descrição</label>${opC('bvH', colH, '(nenhuma)')}</div>
        <div><label for="bvM">Valor em</label><select id="bvM"><option value="1">Uma coluna (com sinal)</option><option value="2" ${colV < 0 ? 'selected' : ''}>Crédito e débito separados</option></select></div>
        <div id="bvW1"><label for="bvV">Valor</label>${opC('bvV', colV, '(escolha)')}</div>
        <div id="bvW2a"><label for="bvCr">Crédito (entrada)</label>${opC('bvCr', colCr, '(nenhuma)')}</div><div id="bvW2b"><label for="bvDb">Débito (saída)</label>${opC('bvDb', colDb, '(nenhuma)')}</div>
        <div><label for="bvDoc">Documento</label>${opC('bvDoc', colDoc, '(nenhuma)')}</div></div>
      <label class="fin-chk"><input type="checkbox" id="bvCab" ${cab ? 'checked' : ''}> A primeira linha é o cabeçalho</label>
      <label class="fin-chk"><input type="checkbox" id="bvInv"> Inverter o sinal (o banco mostra as saídas como positivas)</label>
      <div class="grade fin-g" style="margin-top:10px"><div><label for="bvS">Saldo final no banco (opcional)</label><input id="bvS" inputmode="decimal" placeholder="Ex.: 1.234,56 ou -50,00"></div><div><label for="bvSd">Data do saldo</label><input type="date" id="bvSd" max="${E.hoje}"></div></div>
      <div id="bvPrev"></div><p class="erro" id="biErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="biOk">Importar</button><button type="button" class="btn" id="biCanc">Cancelar</button></div></div>`);
    let L = [];
    const calc = () => {
      const m2 = $('bvM').value === '2', g = id => +$(id).value; $('bvW1').style.display = m2 ? 'none' : ''; $('bvW2a').style.display = $('bvW2b').style.display = m2 ? '' : 'none';
      let ruins = 0; L = [];
      rows.slice($('bvCab').checked ? 1 : 0).forEach(r => { const data = dataTxt(r[g('bvD')]); let v = null;
        if (m2) { const cr = g('bvCr') >= 0 ? numSinal(r[g('bvCr')]) : null, db = g('bvDb') >= 0 ? numSinal(r[g('bvDb')]) : null;
          if (cr && cr !== '0.00' && cr !== '-0.00') v = cr.replace('-', ''); else if (db && db.replace('-', '') !== '0.00') v = '-' + db.replace('-', ''); else if (cr || db) v = '0.00'; }
        else if (g('bvV') >= 0) v = numSinal(r[g('bvV')]);
        if (v && $('bvInv').checked && v !== '0.00') v = v[0] === '-' ? v.slice(1) : '-' + v;
        if (!data || !v) return ruins++;
        if (v === '0.00') return;
        L.push({ data, valor: v, descricao: (g('bvH') >= 0 ? r[g('bvH')] || '' : '').replace(/\s+/g, ' ').trim().slice(0, 200), documento: g('bvDoc') >= 0 ? (r[g('bvDoc')] || '').slice(0, 40) : '' }); });
      $('bvPrev').innerHTML = L.length ? `<p>${resumoL(L)}</p>${previa(L)}${ruins ? `<p class="mut">${ruins} linha(s) sem data ou valor ficaram de fora (cabeçalho, saldo do dia…).</p>` : ''}` : '<p class="erro">Nenhuma linha válida com estas colunas.</p>';
      $('biOk').disabled = !L.length;
    };
    ['bvD', 'bvH', 'bvM', 'bvV', 'bvCr', 'bvDb', 'bvDoc', 'bvCab', 'bvInv'].forEach(id => $(id).onchange = calc); calc();
    $('biCanc').onclick = X.fecharModal;
    $('biOk').onclick = () => { const st = $('bvS').value.trim(), s = st ? numSinal(st) : null;
      if (st && !s) return ($('biErro').textContent = 'Saldo inválido. Use 1.234,56 (negativo com -).');
      if (s && !$('bvSd').value) return ($('biErro').textContent = 'Informe a data do saldo.');
      bcEnviar('csv', nome, chaves(L, 'c'), s, s ? $('bvSd').value : null); };
  }

  async function bcEnviar(fmt, nome, L, saldo, saldoData) {
    const conta = $('biC').value; if (L.length > 5000) return ($('biErro').textContent = 'Arquivo grande demais (máximo 5.000 movimentos). Exporte um período menor.');
    $('biOk').disabled = true; $('biOk').textContent = 'Importando…'; X.tarefa(`Importando ${L.length} movimento(s)…`);
    try {
      const r = await rpc('fin_extrato_importar', { p_conta: conta, p_arquivo: nome.slice(0, 120), p_formato: fmt, p_linhas: L, p_saldo: saldo, p_saldo_data: saldoData });
      const ex = [r.repetidas ? r.repetidas + ' já estavam importados' : '', r.antes_corte ? r.antes_corte + ' antes da data de corte' : '', r.futuras ? r.futuras + ' com data futura' : ''].filter(Boolean);
      bcConta = conta; bcSub = 'conc'; bcFil = 'pendente';
      const dt = L.map(l => l.data).filter(d => d >= E.data_corte && d <= E.hoje).sort(); if (r.novas && dt.length) mes = dt[dt.length - 1].slice(0, 8) + '01';
      bcRec(`${r.novas} movimento(s) novo(s) ✓${ex.length ? ' · ' + ex.join(', ') : ''}`);
      if (r.parecidas) setTimeout(() => alert(`${r.parecidas} movimento(s) novo(s) têm a mesma data e o mesmo valor de outros já importados por outro arquivo. Se forem repetidos, marque e use Ignorar.`), 300);
    } catch (er) { $('biOk').disabled = false; $('biOk').textContent = 'Importar'; $('biErro').textContent = erro(er); } finally { X.tarefa(); }
  }

  // ---------- importações ----------
  async function bcImps(R) {
    const I = await rpc('fin_extrato_imports_lista', { p_conta: bcConta }), n2 = nivel() >= 2;
    const c = bcCorpo(`<div class="fin-bar">${bcSelConta(R)}<span class="fn-sp" style="flex:1"></span>${n2 ? `<button type="button" class="fn-pri" id="bcImp">${ic('imp')} Importar extrato</button>` : ''}</div>
      ${I.length ? `<div class="fn-lst">${I.map(i => `<div class="fn-it bc-li"><div class="fn-nm"><b>${e(i.arquivo || 'arquivo')} <span class="pill">${i.formato.toUpperCase()}</span></b>
          <small>${new Date(i.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${i.criado_por ? ' · ' + e(i.criado_por) : ''}${i.de ? ' · movimentos de ' + dBR(i.de) + ' a ' + dBR(i.ate) : ''}</small>
          <small>${i.novas} novo(s) de ${i.linhas} · ${i.conciliadas} conciliado(s)${i.saldo != null ? ' · saldo ' + brl(i.saldo) + ' em ' + dBR(i.saldo_data) : ''}</small></div>
          <div class="fn-ac" style="display:block">${n2 && +i.ficam > +i.conciliadas ? `<button type="button" class="fn-pag" data-bie="${i.id}" data-n="${i.ficam - i.conciliadas}">Excluir</button>` : ''}</div></div>`).join('')}</div>`
        : vazio('imp', 'Nenhuma importação neste banco', 'Baixe o extrato no site ou aplicativo do banco (OFX ou CSV) e importe.', n2 ? `<button type="button" class="fn-pri" id="bcImp2">${ic('imp')} Importar extrato</button>` : '')}`);
    bcLigConta();
    [$('bcImp'), $('bcImp2')].forEach(b => { if (b) b.onclick = () => bcImportar(R); });
    c.querySelectorAll('[data-bie]').forEach(b => b.onclick = async () => {
      if (!confirm(`Excluir esta importação? ${b.dataset.n} linha(s) pendente(s) ou ignorada(s) somem. As já conciliadas ficam.`)) return;
      try { const r = await rpc('fin_extrato_import_excluir', { p_id: b.dataset.bie }); bcRec(r.apagadas + ' linha(s) excluída(s) ✓'); } catch (er) { alert(erro(er)); } });
  }

  // ---------- regras ----------
  async function bcRegras(R) {
    const G = await regrasL(), n2 = nivel() >= 2, SEN = { E: 'entradas', S: 'saídas' };
    const c = bcCorpo(`<div class="fin-bar"><span class="mut" style="flex:1">Quando a descrição do extrato tiver o texto, o "Lançar agora" já vem preenchido. Nada é lançado sozinho.</span>
        ${n2 ? `<button type="button" class="fn-pri" id="brNova">${ic('mais')} Nova regra</button>` : ''}</div>
      ${G.length ? `<div class="fn-lst">${G.map(r => `<div class="fn-it bc-li"><div class="fn-nm"><b>contém "${e(r.texto)}"</b>
          <small>→ ${e(r.plano || r.contra)} · fundo ${e(r.fundo)}</small><small>${r.conta ? e(r.conta) : 'todos os bancos'}${r.sentido ? ' · só ' + SEN[r.sentido] : ''} · usada ${r.usos}×</small></div>
          <div class="fn-ac" style="display:flex;gap:6px">${n2 ? `<button type="button" class="fn-pag" data-bre="${r.id}">Editar</button><button type="button" class="fn-pag" data-brx="${r.id}">Excluir</button>` : ''}</div></div>`).join('')}</div>`
        : vazio('filtro', 'Nenhuma regra ainda', 'Ao usar "Lançar agora" numa linha do extrato, marque "Lembrar para as próximas". Ex.: TAR PACOTE → Tarifas bancárias.', '')}`);
    if ($('brNova')) $('brNova').onclick = () => bcRegraEd(null, R);
    c.querySelectorAll('[data-bre]').forEach(b => b.onclick = () => bcRegraEd(G.find(r => r.id === b.dataset.bre), R));
    c.querySelectorAll('[data-brx]').forEach(b => b.onclick = async () => { const r = G.find(x => x.id === b.dataset.brx); if (!confirm(`Excluir a regra "${r.texto}"?`)) return;
      try { await rpc('fin_extrato_regra_excluir', { p_id: r.id }); bcRec('Regra excluída ✓'); } catch (er) { alert(erro(er)); } });
  }
  async function bcRegraEd(r, R) {
    const [P, C, F] = await Promise.all([plano(), contas(), fundos()]);
    const sel = r ? (r.plano_id ? 'p:' + r.plano_id : 'c:' + r.contra_id) : '';
    X.abrirModal(`<div class="fin-wide"><h2>${r ? 'Editar' : 'Nova'} regra</h2><div class="grade fin-g">
        <div class="fin-span"><label for="rgT">Quando a descrição tiver</label><input id="rgT" maxlength="60" value="${e(r ? r.texto : '')}" placeholder="Ex.: tar pacote"></div>
        <div><label for="rgC">Banco</label><select id="rgC">${X.unidGestor ? '' : `<option value="">Todos os bancos</option>`}${R.map(b => `<option value="${b.conta_id}" ${r && r.conta_id === b.conta_id ? 'selected' : ''}>${e(b.nome)}</option>`).join('')}</select></div>
        <div><label for="rgS">Vale para</label><select id="rgS"><option value="">Entradas e saídas</option><option value="E" ${r && r.sentido === 'E' ? 'selected' : ''}>Só entradas</option><option value="S" ${r && r.sentido === 'S' ? 'selected' : ''}>Só saídas</option></select></div>
        <div class="fin-span"><label for="rgD">Conta</label><select id="rgD">${opsDestino(P, C, C.filter(c => c.ativo), null, sel)}</select></div>
        <div><label for="rgF">Fundo</label><select id="rgF">${opsFundo(F, r ? r.fundo_id : null)}</select></div></div>
      <p class="erro" id="rgErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="rgOk">Salvar</button><button type="button" class="btn" id="rgCanc">Cancelar</button></div></div>`);
    $('rgCanc').onclick = X.fecharModal;
    $('rgOk').onclick = async () => { const d = $('rgD').value; if (!d) return ($('rgErro').textContent = 'Escolha a conta.'); $('rgOk').disabled = true;
      try { await rpc('fin_extrato_regra_salvar', { p_id: r ? r.id : null, p_conta: $('rgC').value || null, p_texto: $('rgT').value, p_sentido: $('rgS').value || null,
          p_plano: d[0] === 'p' ? d.slice(2) : null, p_contra: d[0] === 'c' ? d.slice(2) : null, p_fundo: $('rgF').value }); bcRec('Regra salva ✓'); }
      catch (er) { $('rgOk').disabled = false; $('rgErro').textContent = erro(er); } };
  }

  // ---------- 1.69 · Relatórios (SQL 52): Balanço patrimonial e DSP (ITG 2002), com o mesmo período do ano anterior ----------
  let rlSub = 'bal', rlPer = 'ano', rlDe = '', rlAte = '', rlNiv = 3, RL = null, rlChave = '';
  const centT = t => { t = String(t == null ? '0' : t); const n = t[0] === '-', c = cent(n ? t.slice(1) : t); return n ? -c : c; }; // "-160.00" → -16000n
  const numD = c => c === 0n ? '—' : c < 0n ? '(' + brlC(-c).slice(3) + ')' : brlC(c).slice(3); // negativo entre parênteses, como nas demonstrações
  const perTxt = (de, ate) => de.slice(0, 4) === ate.slice(0, 4) ? `${dBR(de).slice(0, 5)} a ${dBR(ate)}` : `${dBR(de)} a ${dBR(ate)}`;
  function rlDatas() {
    const h = E.hoje, y = +h.slice(0, 4);
    if (rlPer === 'anoant') return [(y - 1) + '-01-01', (y - 1) + '-12-31'];
    if (rlPer === 'mes') return [h.slice(0, 8) + '01', h];
    if (rlPer === 'pers') return [rlDe || y + '-01-01', rlAte || h];
    return [y + '-01-01', h];
  }
  // linhas de um grupo (A, P, L, R ou D): cabeçalho com o total do grupo e as contas até o nível escolhido
  function rlGrupo(R, t, nome, extra) {
    const C = R.contas.filter(c => c.tipo === t), raiz = C.filter(c => c.nivel === 1);
    const soma = k => raiz.reduce((a, c) => a + centT(c[k]), 0n) + (extra ? extra.reduce((a, x) => a + x[k], 0n) : 0n);
    const L = [{ t: raiz.length === 1 ? raiz[0].nome : nome, n: 1, at: soma('at'), an: soma('an'), c: 'g1' }];
    C.filter(c => c.nivel > 1 && c.nivel <= rlNiv).forEach(c => L.push({ t: (rlNiv > 3 ? c.codigo + ' ' : '') + c.nome, n: c.nivel, at: centT(c.at), an: centT(c.an), c: c.nivel === 2 ? 'g2' : '' }));
    (extra || []).filter(x => x.at || x.an).forEach(x => L.push({ t: x.t, n: 2, at: x.at, an: x.an, c: 'g2' }));
    return { L, at: soma('at'), an: soma('an') };
  }
  function rlBal(R) {
    const ex = [{ t: 'Superávits ou déficits acumulados', at: centT(R.res_pre_at), an: centT(R.res_pre_an) }, { t: 'Superávit ou déficit do período', at: centT(R.res_per_at), an: centT(R.res_per_an) }];
    const A = rlGrupo(R, 'A', 'Ativo'), P = rlGrupo(R, 'P', 'Passivo'), PL = rlGrupo(R, 'L', 'Patrimônio líquido', ex);
    return { rows: [...A.L, { t: 'Total do ativo', n: 1, at: A.at, an: A.an, c: 'tt' }, ...P.L, ...PL.L,
      { t: 'Total do passivo e do patrimônio líquido', n: 1, at: P.at + PL.at, an: P.an + PL.an, c: 'tt' }], ok: A.at === P.at + PL.at && A.an === P.an + PL.an };
  }
  function rlDsp(R) {
    const Rc = rlGrupo(R, 'R', 'Receitas'), D = rlGrupo(R, 'D', 'Despesas'), at = centT(R.res_per_at), an = centT(R.res_per_an);
    return { rows: [...Rc.L, ...D.L, { t: at < 0n ? 'Déficit do período' : 'Superávit do período', n: 1, at, an, c: 'tt' }], ok: Rc.at - D.at === at && Rc.an - D.an === an };
  }
  const rlTab = (rows, h1, h2) => `<div class="fn-dem"><table><thead><tr><th>Em R$</th><th class="n">${h1}</th><th class="n">${h2}</th></tr></thead><tbody>${rows.map(r =>
    `<tr class="${r.c}"><td style="padding-left:${12 + (r.n - 1) * 16}px">${e(r.t)}</td><td class="n">${numD(r.at)}</td><td class="n">${numD(r.an)}</td></tr>`).join('')}</tbody></table></div>`;
  function rlNotas(R, impr, semFundos) { // semFundos: na DSP a nota dos fundos (saldo) não se aplica
    const N = [], F = R.fundos.filter(f => +f.at || +f.an);
    if (R.abertos) N.push(`<b>Prévia:</b> ${R.abertos} mês(es) do período ainda não ${R.abertos > 1 ? 'foram fechados' : 'foi fechado'}. Os valores podem mudar até o fechamento.`);
    if (R.ant_ate < R.data_corte) N.push(`A coluna do ano anterior fica vazia: o financeiro começa em ${dBR(R.data_corte)} no sistema.`);
    if (F.length && !semFundos) N.push(`Recursos com restrição (já incluídos no patrimônio líquido): ${F.map(f => `${e(f.nome)} ${numD(centT(f.at))}${impr ? '' : ` <small class="mut">(ano anterior ${numD(centT(f.an))})</small>`}`).join(' · ')}.`);
    return N;
  }
  async function telaRel() {
    const [de, ate] = rlDatas(), ch = de + '|' + ate + '|' + (unidF || '');
    const PER = [['ano', 'Este ano até hoje'], ['anoant', 'Ano passado'], ['mes', 'Este mês'], ['pers', 'Outro período']], NIV = [[2, 'Resumido'], [3, 'Padrão'], [9, 'Todas as contas']];
    const c = corpo(`${segHtml([['bal', 'Balanço patrimonial'], ['dsp', 'Superávit ou déficit']], rlSub, 'data-rls')}
      <div class="fn-rlf"><label class="fn-sel">${ic('cal')}<select id="rlPer" aria-label="Período">${PER.map(([k, t]) => `<option value="${k}" ${rlPer === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${rlPer === 'pers' ? `<span class="fn-rld"><input type="date" id="rlDe" value="${de}" aria-label="De"><span class="mut">a</span><input type="date" id="rlAte" value="${ate}" max="${E.hoje}" aria-label="Até"></span>` : ''}
        <label class="fn-sel">${ic('lista')}<select id="rlNiv" aria-label="Detalhe">${NIV.map(([k, t]) => `<option value="${k}" ${rlNiv === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <span class="fn-sp"></span><button type="button" class="btn" id="rlImp" disabled>${ic('impr')} Imprimir ou PDF</button></div>
      <div id="rlCorpo"><p class="mut">Carregando…</p></div>`);
    c.querySelectorAll('[data-rls]').forEach(b => b.onclick = () => { rlSub = b.dataset.rls; telaRel(); });
    $('rlPer').onchange = () => { rlPer = $('rlPer').value; if (rlPer === 'pers') { rlDe = de; rlAte = ate; } telaRel(); };
    $('rlNiv').onchange = () => { rlNiv = +$('rlNiv').value; telaRel(); };
    if ($('rlDe')) [$('rlDe'), $('rlAte')].forEach(i => i.onchange = () => { if ($('rlDe').value && $('rlAte').value) { rlDe = $('rlDe').value; rlAte = $('rlAte').value; telaRel(); } });
    const rc = $('rlCorpo');
    if (rlChave !== ch || !RL) {
      try { RL = await rpc('fin_demonstracoes', { p_de: de, p_ate: ate, p_unidade: unidF || null }); rlChave = ch; }
      catch (er) { RL = null; rlChave = ''; if ($('rlCorpo')) $('rlCorpo').innerHTML = `<p class="erro">${/fin_demonstracoes/.test(er.message || '') && /does not exist|schema cache|Could not find/i.test(er.message) ? 'Rode o supabase/52_fin_relatorios.sql (e depois o 16) no Supabase.' : e(erro(er))}</p>`; return; }
      if (!document.body.contains(rc)) return; // trocou de tela enquanto carregava
    }
    const R = RL, B = rlBal(R), S = rlDsp(R), bal = rlSub === 'bal', X1 = bal ? B : S;
    const h1 = bal ? dBR(R.ate) : perTxt(R.de, R.ate), h2 = bal ? dBR(R.ant_ate) : perTxt(R.ant_de, R.ant_ate), notas = rlNotas(R, false, !bal);
    rc.innerHTML = `<p class="fn-rlt"><b>${bal ? 'Balanço patrimonial em ' + dBR(R.ate) : 'Demonstração do superávit ou déficit · ' + perTxt(R.de, R.ate)}</b><span class="mut">${e(R.unidade || 'Igreja toda')} · comparado com o mesmo período do ano anterior</span></p>
      ${X1.ok ? '' : '<p class="fin-aviso neg">Os totais não fecham. Avise o suporte: isso não deveria acontecer.</p>'}
      ${R.contas.length ? rlTab(X1.rows, h1, h2) : vazio('lista', 'Nada lançado neste período', 'Escolha outro período ou confira a data de corte do financeiro.')}
      ${notas.length ? `<div class="fn-rln">${notas.map(n => `<p>${n}</p>`).join('')}</div>` : ''}`;
    $('rlImp').disabled = !R.contas.length;
    $('rlImp').onclick = () => rlImprimir(R, B, S);
  }
  function rlImprimir(R, B, S) {
    const st = `<style>.dem table td:first-child{text-align:left}.g1 td{font-weight:700;text-transform:uppercase;font-size:13px;padding-top:12px}.g2 td{font-weight:600}.tt td{font-weight:700;border-top:2px solid #17233E;border-bottom:2px solid #17233E}
      .pb{page-break-before:always}.nota{font-size:12px;color:#444}.cab{border-bottom:2px solid #17233E;padding-bottom:8px;margin-bottom:6px}@media print{body{margin:14mm}}</style>`;
    const tab = (X1, h1, h2) => rlTab(X1.rows, h1, h2).replace('class="fn-dem"', 'class="dem"');
    const cab = `<div class="cab"><h1>${e(R.igreja)}</h1><p class="mut">${R.unidade ? e(R.unidade) + ' · ' : ''}${R.cnpj ? 'CNPJ ' + cnpjF(R.cnpj) : R.cnpj_sede ? (R.unidade ? 'CNPJ da sede ' : 'CNPJ ') + cnpjF(R.cnpj_sede) : ''}</p></div>`;
    const notas = rlNotas(R, true).map(n => `<p class="nota">${n}</p>`).join('');
    const ass = '<div class="ass"><span>Presidente</span><span>Tesoureiro(a)</span><span>Contador(a) · CRC</span></div>';
    imprimir(`Demonstrações · ${perTxt(R.de, R.ate)}`, `${st}${cab}<h3>Balanço patrimonial em ${dBR(R.ate)}</h3>${tab(B, dBR(R.ate), dBR(R.ant_ate))}${notas}${ass}
      <div class="pb"></div>${cab}<h3>Demonstração do superávit ou déficit · ${perTxt(R.de, R.ate)}</h3>${tab(S, perTxt(R.de, R.ate), perTxt(R.ant_de, R.ant_ate))}${rlNotas(R, true, true).map(n => `<p class="nota">${n}</p>`).join('')}${ass}`);
  }

  // 1.71 · Folha (assets/folha.js)
  async function telaFolha() {
    if (!window.GID_FOLHA) return corpo('<p class="erro">Falta o arquivo assets/folha.js.</p>');
    const p = pend === 'folha'; if (p) pend = null;
    await window.GID_FOLHA.tela({ X, rpc, e, ic, brl, brlC, cent, centTxt, valorTxt, v2, dBR, mesTit, mesTitM, mesMais, plano, selUnid, unidDe, segHtml, vazio, corpo, cpfOk, cpfMask, nomeU, erro, unidF, pend: p, limpa: () => { cache = {}; } });
  }

  // 1.66: o Início do painel abre direto numa aba (ex.: alerta de contas vencidas → Contas a pagar)
  const ir = s => { sub = s; if (s === 'pagar') { pgSub = 'lista'; pgFil = 'abertas'; } if (s === 'banco') { bcSub = 'conc'; bcFil = 'pendente'; } };
  window.GID_FIN = { abrir, ir, _t: { valorTxt, cent, brlC } };
})();
