// Gideão 1.63 · Financeiro, etapa 1 (base): visão geral, lançamentos em partidas dobradas, plano de contas,
// caixas e bancos, fundos, fechamento do mês e auditoria. Tudo pelas RPCs fin_* (SQL 48); o banco confere cada regra.
// 1.65 · etapa 2 (SQL 49): aba Culto (contagem com 2 testemunhas, cartões a receber, dízimos por pessoa, recibo, configurar).
(function () {
  'use strict';
  let X = null, box = null, E = null, sub = 'geral', mes = null, unidF = '', cache = {};
  const $ = id => document.getElementById(id);
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const TIPOS = { A: 'Ativo', P: 'Passivo', L: 'Patrimônio líquido', R: 'Receita', D: 'Despesa' };
  const T_CONTA = { caixa: 'Caixa', banco: 'Banco', aplicacao: 'Aplicação' };
  const ORIG = { manual: 'Manual', culto: 'Culto', transf: 'Transferência', abertura: 'Saldo inicial', estorno: 'Estorno', pagar: 'Contas a pagar', ofx: 'Extrato', fundo: 'Entre fundos' };
  const AUD_T = { fin_config: 'Configuração', fin_plano: 'Plano de contas', fin_contas: 'Caixa/banco', fin_fundos: 'Fundo', fin_lancamentos: 'Lançamento', fin_periodos: 'Fechamento', fin_reaberturas: 'Reabertura',
    fin_rapidos: 'Botão do culto', fin_contagens: 'Contagem do culto', fin_contagem_testemunhas: 'Testemunha', fin_cartao_baixas: 'Baixa de cartão' };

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
  const ICON = { mais: '<path d="M12 5v14M5 12h14"/>', esq: '<path d="M15 18l-6-6 6-6"/>', dir: '<path d="M9 18l6-6-6-6"/>', cad: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' };
  const ic = k => `<svg class="fin-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  async function rpc(f, a) { const r = await X.sb.rpc(f, a || {}); if (r.error) throw r.error; return r.data; }

  // ---------- entrada ----------
  async function abrir(el, ctx) {
    X = ctx; box = el; if (!mes) { const h = new Date(); mes = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-01'; }
    if (X.unidGestor) unidF = X.unidGestor;
    box.innerHTML = '<h1>Financeiro</h1><p class="mut">Carregando…</p>';
    try { E = await rpc('fin_estado'); }
    catch (er) { box.innerHTML = `<h1>Financeiro</h1><p class="erro">${faltaSql(er) ? 'Rode o supabase/48_fin_base.sql (e depois o 16) no Supabase.' : 'Não foi possível carregar: ' + e(erro(er))}</p>`; return; }
    if (!E.nivel && !E.contar) { box.innerHTML = '<h1>Financeiro</h1><p class="mut">Você não tem acesso ao financeiro.</p>'; return; }
    if (!E.iniciado) return E.nivel ? telaIniciar() : (box.innerHTML = '<h1>Financeiro</h1><div class="card"><p>O financeiro ainda não foi iniciado nesta igreja. Peça ao tesoureiro geral ou ao admin.</p></div>');
    if (!E.nivel) sub = 'culto'; // 1.65: quem só conta a oferta vê só a aba Culto
    pintar();
  }

  function topo() {
    const subs = !E.nivel ? [['culto', 'Culto']] : [['geral', 'Visão geral'], ['culto', 'Culto'], ['lanc', 'Lançamentos'], ['plano', 'Plano de contas'], ['contas', 'Caixas e bancos'], ['fundos', 'Fundos'], ['fech', 'Fechamento']];
    if (E.nivel && (X.souAdmin || !X.unidGestor)) subs.push(['aud', 'Auditoria']);
    const comMes = ['geral', 'lanc'].includes(sub) || (sub === 'culto' && cuSub === 'lista' && !CG);
    const selU = X.multi && !X.unidGestor && comMes ? `<select id="finU" class="fin-sel" aria-label="Unidade"><option value="">Igreja toda</option>${X.unidades.filter(u => u.ativo !== false).map(u => `<option value="${u.id}" ${u.id === unidF ? 'selected' : ''}>${e(u.nome)}</option>`).join('')}</select>` : '';
    return `<div class="fin-hd"><div><h1>Financeiro</h1><p class="mut">${E.nivel >= 3 ? 'Tesouraria' : E.nivel === 2 ? 'Lançamentos' : E.nivel ? 'Consulta' : 'Contagem do culto'}${X.unidGestor ? ' · ' + e(nomeU(X.unidGestor)) : ''} · corte em ${dBR(E.data_corte)}</p></div>
      ${comMes ? `<div class="fin-mes"><button type="button" class="btn peq" data-fmes="-1" aria-label="Mês anterior">${ic('esq')}</button><b>${mesTitM(mes)}</b><button type="button" class="btn peq" data-fmes="1" aria-label="Próximo mês" ${mes >= E.hoje.slice(0, 8) + '01' ? 'disabled' : ''}>${ic('dir')}</button>${selU}</div>` : ''}</div>
      <div class="linha-acoes fin-subs" ${subs.length < 2 ? 'style="display:none"' : ''}>${subs.map(([k, t]) => `<button type="button" class="btn ${sub === k ? 'pri' : ''}" data-fsub="${k}">${t}</button>`).join('')}</div><div id="finCorpo"><p class="mut">Carregando…</p></div>`;
  }

  function pintar() {
    box.innerHTML = topo();
    box.querySelectorAll('[data-fsub]').forEach(b => b.onclick = () => { sub = b.dataset.fsub; if (sub === 'culto') { cuSub = 'lista'; CG = null; } pintar(); });
    box.querySelectorAll('[data-fmes]').forEach(b => b.onclick = () => { mes = mesMais(mes, +b.dataset.fmes); pintar(); });
    if ($('finU')) $('finU').onchange = () => { unidF = $('finU').value; pintar(); };
    const f = { geral: telaGeral, lanc: telaLanc, plano: telaPlano, contas: telaContas, fundos: telaFundos, fech: telaFech, aud: telaAud, culto: telaCulto }[sub] || telaGeral;
    f().catch(er => { const c = $('finCorpo'); if (c) c.innerHTML = `<p class="erro">${e(erro(er))}</p>`; });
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
    const kpi = (r, v, s, cls = '') => `<div class="card fin-kpi ${cls}"><span class="r">${r}</span><b>${v}</b><small>${s}</small></div>`;
    const cs = C.filter(c => c.ativo && (!unidF || c.unidade_id === unidF || !c.unidade_id));
    const totG = (R.despesas_grupo || []).reduce((a, g) => a + (+g.valor), 0) || 1;
    corpo(`${R.fechado ? `<p class="fin-aviso">${ic('cad')} ${mesTit(mes)} está fechado. Correção, só com o admin reabrindo o mês.</p>` : ''}
      <div class="fin-kpis">${kpi('Entradas', brl(m.receitas), R.lancamentos + ' lançamento(s) no mês', 'ok')}${kpi('Saídas', brl(m.despesas), 'despesas do mês', 'sai')}
        ${kpi('Resultado', brl(res), res >= 0 ? 'superávit' : 'déficit', res >= 0 ? 'ok' : 'sai')}${kpi('Disponível', brl(R.disponivel), (+R.restrito ? brl(R.restrito) + ' com destino certo' : 'caixa, bancos e aplicações') + ' no fim do mês')}</div>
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
    const c = corpo(`<div class="fin-bar"><input type="search" id="finBusca" placeholder="Buscar no histórico ou nº" value="${e(busca)}">
        ${pode ? `<button type="button" class="btn pri" id="finNovo">${ic('mais')} Novo lançamento</button>` : R.fechado ? `<span class="pill fin-fech">${ic('cad')} mês fechado</span>` : ''}</div>
      ${L.itens.length ? `<div class="fin-tab"><table><thead><tr><th>Nº</th><th>Data</th><th>Histórico</th><th class="n">Valor</th></tr></thead><tbody>${L.itens.map(l => `<tr data-flanc="${l.id}" class="${l.estornado_por ? 'estornado' : ''}">
          <td data-l="Nº">${l.numero}</td><td data-l="Data">${dBR(l.data)}</td><td data-l="Histórico"><b>${e(l.historico)}</b><br><small class="mut">${e(ORIG[l.origem] || l.origem)}${X.multi ? ' · ' + e(nomeU(l.unidade_id)) : ''}${l.estornado_por ? ' · estornado pelo nº ' + l.estornado_por : ''}${l.estorno_de ? ' · estorna o nº ' + l.estorno_de : ''}</small></td>
          <td data-l="Valor" class="n">${brl(l.valor)}</td></tr>`).join('')}</tbody></table></div>${L.total > L.itens.length ? `<p class="mut">Mostrando ${L.itens.length} de ${L.total}. Use a busca.</p>` : ''}`
      : `<p class="mut">Nenhum lançamento em ${mesTit(mes)}${busca ? ' com essa busca' : ''}.</p>`}`);
    let t; $('finBusca').oninput = () => { clearTimeout(t); t = setTimeout(() => { busca = $('finBusca').value.trim(); telaLanc(); }, 400); };
    if ($('finNovo')) $('finNovo').onclick = () => novoLanc();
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
  async function novoLanc() {
    const [P, C, F] = await Promise.all([plano(), contas(), fundos()]);
    const an = P.filter(p => p.analitica && p.ativo), cAt = C.filter(c => c.ativo), fAt = F.filter(f => f.ativo);
    const vinc = new Set(C.map(c => c.plano_id));
    const opsPl = tipos => an.filter(p => tipos.includes(p.tipo) && !vinc.has(p.id)).map(p => `<option value="${p.id}">${e(p.codigo + ' ' + p.nome)}</option>`).join('');
    const opsF = fAt.map(f => `<option value="${f.id}" ${f.padrao ? 'selected' : ''}>${e(f.nome)}${f.restrito ? ' (destino certo)' : ''}</option>`).join('');
    const opsC = u => cAt.filter(c => !c.unidade_id || c.unidade_id === u).map(c => `<option value="${c.id}">${e(c.nome)}</option>`).join('');
    if (!cAt.length) return alert('Cadastre antes um caixa ou banco (aba Caixas e bancos).');
    let modo = 'ent';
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
    c.querySelectorAll('[data-ffech]').forEach(b => b.onclick = async () => { if (!confirm(`Fechar ${mesTit(b.dataset.ffech)}? Depois disso só o admin reabre.`)) return;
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
    corpo(`${tabs.length > 1 ? `<div class="linha-acoes fin-cus">${tabs.map(([k, t]) => `<button type="button" class="btn peq ${cuSub === k ? 'pri' : ''}" data-cus="${k}">${t}</button>`).join('')}</div>` : ''}<div id="cuCorpo"><p class="mut">Carregando…</p></div>`);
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
      <div class="fin-bar"><span class="mut">Quem contou fecha a contagem e 2 testemunhas conferem no próprio celular. Na 2ª confirmação vira um lançamento.</span>
        ${CU.contar ? `<button type="button" class="btn pri" id="cgNova" ${semCfg ? 'disabled' : ''}>${ic('mais')} Nova contagem</button>` : ''}</div>
      ${semCfg ? `<p class="fin-aviso">${CU.nivel >= 3 ? 'Antes da primeira contagem, configure os botões (Dízimo, Oferta…) na aba Configurar.' : 'O tesoureiro ainda não configurou os botões do culto (Dízimo, Oferta…).'}</p>` : ''}
      ${L.length ? `<div class="fin-cards">${espera.concat(L.filter(k => !espera.includes(k))).map(card).join('')}</div>` : `<p class="mut">Nenhuma contagem em ${mesTit(mes)}.</p>`}`);
    if ($('cgNova')) $('cgNova').onclick = () => {
      const u = X.unidGestor || unidF || null, pri = t => (CU.contas.find(x => x.tipo === t && x.unidade_id === u) || CU.contas.find(x => x.tipo === t && !x.unidade_id) || {}).id || null;
      CG = { id: null, unidade_id: u, data: CU.hoje, culto: '', evento_id: null, caixa_id: pri('caixa'), banco_id: pri('banco'), obs: '', itens: [], cedulas: {}, devolvida: null };
      cgEdit = -1; ent = null; cgEditar();
    };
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

  window.GID_FIN = { abrir, _t: { valorTxt, cent, brlC } };
})();
