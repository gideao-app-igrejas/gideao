// Gideão 1.71 · Financeiro, etapa 6 (SQL 53): aba Folha. Prebenda de pastor, autônomo (RPA) e totais da CLT.
// O banco calcula INSS, IRRF e ISS (tabelas por ano, confirmadas por alguém) e faz os lançamentos; aqui só se mostra e se confere.
// Carregado antes do financeiro.js, que chama GID_FOLHA.tela(kit). Valores por pessoa: só admin, fin_gerir, fin_folha e a própria pessoa.
(function () {
  'use strict';
  let K = null, D = null, F = null, sub = 'lista', ano = null, nova = false; // K: ajudantes do financeiro.js · D: dados · F: folha aberta
  const sel = new Set(); // obrigações marcadas para pagar: folha|tipo|item
  const $ = id => document.getElementById(id);
  const TIPO = { pastor: 'Pastor (prebenda)', rpa: 'Autônomo (RPA)' };
  const OB = { pessoa: 'Líquido', clt: 'Salários líquidos (CLT)', inss: 'INSS', fgts: 'FGTS', irrf: 'IRRF', iss: 'ISS', outros: 'Outros descontos (CLT)' };
  const CLT = [['salarios', 'Salários (bruto)'], ['inss', 'INSS descontado'], ['irrf', 'IRRF descontado'], ['outros', 'Outros descontos'], ['patronal', 'INSS patronal'], ['fgts', 'FGTS']];
  const n = () => D.nivel; // 1 monta e confere · 2 lança e paga · 3 configura
  const e = s => K.e(s), brl = v => K.brl(v), M = m => K.mesTitM(m);
  const br = v => { const t = K.v2(v); return t === '0.00' ? '' : t.replace('.', ','); };
  const pctBr = v => String(+v || 0).replace('.', ',');
  const multi = () => K.X.multi;
  const corpo = h => { const c = $('flCorpo'); if (c) c.innerHTML = h; return c; };
  const grava = (d, b) => { if (b) b.disabled = d; };
  // campo de dinheiro: vazio ou zero vale 0.00; inválido avisa
  const din = (id, nome) => { const t = $(id).value.trim(); if (!t || /^0*[.,]?0*$/.test(t)) return '0.00'; const v = K.valorTxt(t); if (!v) throw new Error(nome + ': valor inválido. Use 1.234,56.'); return v; };
  const pct = (id, nome) => { const t = $(id).value.trim().replace('%', '').replace(',', '.') || '0'; if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) throw new Error(nome + ': percentual inválido.'); return t; };
  const campo = (id, t, v, x) => `<div><label for="${id}">${t}</label><input id="${id}" inputmode="decimal" placeholder="0,00" value="${v}" ${x || ''}></div>`;
  const opsF = s => D.fundos.filter(f => f.ativo || f.id === s).map(f => `<option value="${f.id}" ${(s ? f.id === s : f.padrao) ? 'selected' : ''}>${e(f.nome)}${f.restrito ? ' (destino certo)' : ''}</option>`).join('');
  const somaC = (L, f) => L.reduce((a, x) => a + K.cent(K.v2(f(x))), 0n);

  async function tela(kit) {
    K = kit; if (K.pend) nova = true;
    try { D = await K.rpc('fin_folha_dados', { p_ano: ano }); }
    catch (er) { return K.corpo(/fin_folha_dados/.test(er.message || '') ? '<p class="erro">Rode o supabase/53_fin_folha.sql (e depois o 16) no Supabase.</p>' : `<p class="erro">${e(K.erro(er))}</p>`); }
    ano = D.ano;
    const tabs = [['lista', 'Folhas'], ['pagar', 'A pagar'], ['pessoas', 'Pessoas'], ['tabelas', 'Tabelas']]; if (n() >= 3) tabs.push(['config', 'Configurar']);
    if (!tabs.some(t => t[0] === sub)) sub = 'lista';
    K.corpo(`${F ? '' : K.segHtml(tabs, sub, 'data-fls')}<div id="flCorpo"></div>`);
    document.querySelectorAll('[data-fls]').forEach(b => b.onclick = () => { sub = b.dataset.fls; sel.clear(); refaz(); });
    if (F) { try { F = await K.rpc('fin_folha_ver', { p_id: F.id }); return folha(); } catch (er) { F = null; return refaz(); } }
    ({ lista, pagar, pessoas, tabelas, config }[sub])();
    if (nova) { nova = false; criar(); }
  }
  const refaz = msg => { if (msg) K.X.alertaRapido(msg); K.X.fecharModal(); return tela(Object.assign(K, { pend: false })); };
  const abre = async id => { try { F = await K.rpc('fin_folha_ver', { p_id: id }); sel.clear(); refaz(); } catch (er) { BS.alerta(K.erro(er)); } };

  const avisos = () => {
    const a = D.hoje.slice(0, 4), tem = y => D.tabelas.some(t => t.vigencia.slice(0, 4) === y), prox = String(+a + 1);
    return (!D.pronto ? `<p class="fin-aviso">${n() >= 3 ? 'Antes da primeira folha, abra Configurar e use o botão Preparar.' : 'O tesoureiro geral ainda não configurou a folha.'}</p>` : '')
      + (D.pronto && !tem(a) ? `<p class="fin-aviso">Falta confirmar a tabela de INSS e IRRF de ${a}. Sem ela a folha não calcula.</p>`
        : D.hoje.slice(5, 7) === '12' && !tem(prox) ? `<p class="fin-aviso">Pagamento em ${prox} só calcula depois de confirmar a tabela de ${prox} em Tabelas.</p>` : '');
  };

  // ---------- folhas ----------
  function lista() {
    const ab = D.folhas.flatMap(f => f.status === 'lancada' ? f.obrig.filter(o => !o.pago) : []), ras = D.folhas.filter(f => f.status === 'rascunho'), lan = D.folhas.filter(f => f.status === 'lancada' && f.competencia.slice(0, 4) === String(D.ano));
    const k = (cls, r, v, s) => `<div class="${cls}"><span><i></i>${r}</span><b>${v}</b><small>${s}</small></div>`;
    const linha = f => { const falta = f.obrig.filter(o => !o.pago).length, r = f.status === 'rascunho';
      return `<div class="fn-it" data-flf="${f.id}" tabindex="0" role="button"><div class="fn-dt"><b>${f.competencia.slice(5, 7)}</b><small>${f.competencia.slice(0, 4)}</small></div>
        <div class="fn-nm"><b>Folha de ${e(K.mesTit(f.competencia))}</b><small>${+f.pessoas} pessoa(s)${f.clt ? ' + CLT' : ''} · pagamento ${K.dBR(f.pagamento)}${multi() ? ' · ' + e(K.nomeU(f.unidade_id)) : ''}</small>
        <span class="fn-tag ${r ? 'a' : falta ? 'p' : 'ok'}">${r ? 'rascunho' : falta ? falta + ' a pagar' : 'paga'}</span></div><div class="fn-vl"><b>${brl(f.total)}</b><small>custo total</small></div><div class="fn-ac"></div></div>`; };
    const c = corpo(`${avisos()}${D.folhas.length ? `<div class="fn-res fl-res">${k('b', 'A pagar', K.brlC(somaC(ab, o => o.valor)), ab.length + ' item(ns)')}${k('a', 'Rascunhos', ras.length, 'ainda não lançados')}${k('ok', 'Custo em ' + D.ano, K.brlC(somaC(lan, f => f.total)), lan.length + ' folha(s) lançada(s)')}</div>` : ''}
      <div class="fin-bar"><label class="fn-sel">${K.ic('cal')}<select id="flAno" aria-label="Ano">${[0, 1, 2, 3].map(i => +D.hoje.slice(0, 4) - i).map(a => `<option ${a === D.ano ? 'selected' : ''}>${a}</option>`).join('')}</select></label><span style="flex:1"></span>
        ${D.pronto ? `<button type="button" class="fn-pri" id="flNova">${K.ic('mais')} Nova folha</button>` : ''}</div>
      ${D.folhas.length ? `<div class="fn-lst">${D.folhas.map(linha).join('')}</div>` : K.vazio('pessoas', 'Nenhuma folha em ' + D.ano, 'Cadastre quem recebe em Pessoas. Todo mês a folha já vem montada com os valores de cada um.', '')}`);
    $('flAno').onchange = () => { ano = +$('flAno').value; refaz(); };
    if ($('flNova')) $('flNova').onclick = criar;
    c.querySelectorAll('[data-flf]').forEach(b => { b.onclick = () => abre(b.dataset.flf); b.onkeydown = ev => { if (ev.key === 'Enter') b.onclick(); }; });
  }

  function criar() {
    if (!D.pronto) return K.X.alertaRapido('Configure antes a folha.');
    const h = D.hoje, ms = [0, -1, -2, -3].map(i => K.mesMais(h.slice(0, 8) + '01', i)).filter(m => m >= D.data_corte.slice(0, 8) + '01');
    K.X.abrirModal(`<h2>Nova folha</h2><div class="grade fin-g"><div><label for="fcM">Mês trabalhado</label><select id="fcM">${ms.map(m => `<option value="${m}">${M(m)}</option>`).join('')}</select></div>
      <div><label for="fcP">Data do pagamento</label><input type="date" id="fcP" value="${h}"></div>${K.selUnid('fcU', K.unidF)}</div>
      <p class="mut fin-nota">O INSS segue o mês trabalhado. O IRRF segue o mês do pagamento.</p><p class="fin-aviso" id="fcAv" hidden></p>
      <p class="erro" id="fcErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="fcOk">Montar folha</button><button type="button" class="btn" id="fcCanc">Cancelar</button></div>`);
    const av = () => { const u = K.unidDe('fcU'), q = D.folhas.filter(f => f.competencia === $('fcM').value && f.unidade_id === u).length; $('fcAv').hidden = !q; $('fcAv').textContent = q ? 'Já existe folha deste mês. Esta será complementar: quem já está na outra não entra sozinho.' : ''; };
    $('fcM').onchange = av; if ($('fcU')) $('fcU').onchange = av; av();
    $('fcCanc').onclick = K.X.fecharModal;
    $('fcOk').onclick = async ev => { grava(true, ev.currentTarget); const b = $('fcOk');
      try { F = await K.rpc('fin_folha_criar', { p_unidade: K.unidDe('fcU'), p_competencia: $('fcM').value, p_pagamento: $('fcP').value || null }); refaz('Folha montada ✓'); }
      catch (er) { grava(false, b); $('fcErro').textContent = K.erro(er); } };
  }

  // ---------- folha aberta ----------
  const corpoItem = i => ({ pessoa_id: i.pessoa_id, fundo_id: i.fundo_id, servico: i.servico, bruto: K.v2(i.bruto), ajudas: (i.ajudas || []).map(a => ({ ...a, valor: K.v2(a.valor) })), dependentes: String(i.dependentes), inss_proprio: K.v2(i.inss_proprio),
    outras_ded: K.v2(i.outras_ded), inss_outras: K.v2(i.inss_outras), iss_pct: String(i.iss_pct) });
  const salvar = async (itens, clt, pag) => { F = await K.rpc('fin_folha_salvar', { p_id: F.id, p_pagamento: pag || F.pagamento, p_itens: itens, p_clt: clt === undefined ? F.clt : clt }); };

  function folha() {
    const r = F.status === 'rascunho', I = F.itens, c = F.clt;
    const desc = i => [+i.inss && 'INSS ' + brl(i.inss), +i.irrf && 'IRRF ' + brl(i.irrf), +i.iss && 'ISS ' + brl(i.iss)].filter(Boolean).join(' · ') || 'sem descontos';
    const el = corpo(`<div class="fl-top"><button type="button" class="fn-ico" id="foV">${K.ic('esq')}<span>Folhas</span></button><div class="fl-tit"><h2>Folha de ${e(K.mesTit(F.competencia))}</h2>
        <p class="mut">${multi() ? e(K.nomeU(F.unidade_id)) + ' · ' : ''}${r ? 'rascunho: nada foi para a contabilidade ainda' : `lançada em ${K.dBR(F.data_lanc)} · nº ${F.numero}`}</p></div></div>
      ${r ? `<div class="fin-bar"><label class="fn-sel">${K.ic('cal')}Pagamento <input type="date" id="foP" value="${F.pagamento}" class="fl-dt"></label><span style="flex:1"></span><button type="button" class="fn-ico" id="foC">${c ? 'Editar CLT' : 'Totais da CLT'}</button><button type="button" class="fn-pri" id="foA">${K.ic('mais')} Pessoa</button></div>` : ''}
      ${I.length ? `<div class="fin-tab"><table><thead><tr><th>Pessoa</th><th class="n">Valor</th><th class="n">Descontos</th><th class="n">Líquido</th><th></th></tr></thead><tbody>${I.map((i, q) => `<tr>
          <td data-l="Pessoa"><b>${e(i.nome)}</b><br><small class="mut">${TIPO[i.tipo]}${i.servico ? ' · ' + e(i.servico) : ''}</small></td><td data-l="Valor" class="n">${brl(+i.bruto + +i.aj_junto)}</td>
          <td data-l="Descontos" class="n">${brl(+i.inss + +i.irrf + +i.iss)}<br><small class="mut">${desc(i)}</small></td><td data-l="Líquido" class="n"><b>${brl(i.liquido)}</b></td>
          <td class="fin-acs"><button type="button" class="btn peq" data-foi="${q}">${r ? 'Editar' : 'Ver conta'}</button>${r ? `<button type="button" class="btn peq perigo" data-fox="${q}">Tirar</button>` : `<button type="button" class="btn peq" data-for="${i.id}">Recibo</button>`}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${c ? `<div class="card fl-clt"><b>Funcionários CLT (totais da contadora)</b>${CLT.filter(([k]) => +c[k]).map(([k, t]) => `<div class="fin-ln"><span>${t}</span><span>${brl(c[k])}</span></div>`).join('')}</div>` : ''}
      ${!I.length && !c ? K.vazio('pessoas', 'Folha vazia', 'Adicione pessoas ou os totais da CLT.', '') : `<h3 class="fin-h3">${r ? 'O que esta folha vai gerar para pagar' : 'Para pagar'}</h3>${r ? `<div class="card">${F.obrig.map(o => `<div class="fin-ln"><span>${OB[o.tipo]}${o.nome ? ' · ' + e(o.nome) : ''}</span><span>${brl(o.valor)}</span></div>`).join('')}<div class="fin-ln"><b>Custo total para a igreja</b><b>${brl(F.total)}</b></div></div>` : obrHtml([F])}`}
      <div class="linha-acoes" style="margin-top:14px">${r && F.obrig.length ? (n() >= 2 ? '<button type="button" class="btn pri" id="foL">Conferir e lançar</button>' : '<p class="mut" style="margin:0">Pronta? Avise o tesoureiro: ele confere e lança.</p>') : ''}
        ${r ? '<button type="button" class="btn perigo" id="foE">Excluir rascunho</button>' : n() >= 2 ? '<button type="button" class="btn perigo" id="foEst">Estornar para corrigir</button>' : ''}</div>`);
    $('foV').onclick = () => { F = null; sel.clear(); refaz(); };
    const seg = async f => { try { await f(); folha(); } catch (er) { BS.alerta(K.erro(er)); folha(); } };
    if ($('foP')) $('foP').onchange = () => { if ($('foP').value) seg(() => salvar(F.itens.map(corpoItem), undefined, $('foP').value)); };
    if ($('foC')) $('foC').onclick = cltEditar;
    if ($('foA')) $('foA').onclick = addPessoa;
    el.querySelectorAll('[data-foi]').forEach(b => b.onclick = () => itemModal(+b.dataset.foi));
    el.querySelectorAll('[data-fox]').forEach(b => b.onclick = async () => { const i = F.itens[+b.dataset.fox]; if (await BS.excluir(`Tirar ${i.nome} desta folha?`, '', { sim: 'Tirar', ic: 'person' })) seg(() => salvar(F.itens.filter(x => x !== i).map(corpoItem))); });
    el.querySelectorAll('[data-for]').forEach(b => b.onclick = async () => { const w = window.open('', '_blank'); if (!w) return BS.alerta('Libere as janelas (pop-up) para imprimir.'); // abre já no clique: o navegador bloqueia depois do await
      try { window.BS.reciboFolha(await K.rpc('fin_folha_recibo', { p_item: b.dataset.for }), w); } catch (er) { w.close(); BS.alerta(K.erro(er)); } });
    if ($('foE')) $('foE').onclick = async () => { if (!await BS.excluir('Excluir este rascunho?', '', { sim: 'Excluir rascunho' })) return; try { await K.rpc('fin_folha_excluir', { p_id: F.id }); F = null; refaz('Rascunho excluído ✓'); } catch (er) { BS.alerta(K.erro(er)); } };
    if ($('foL')) $('foL').onclick = lancar;
    if ($('foEst')) $('foEst').onclick = () => estornar(F.lancamento_id, 'A folha volta a rascunho para você corrigir e lançar de novo. Se já foi paga, estorne antes o pagamento.');
    if (!r) obrLigar(el, [F]);
  }

  function lancar() {
    const ult = new Date(+F.competencia.slice(0, 4), +F.competencia.slice(5, 7), 0), fim = F.competencia.slice(0, 8) + String(ult.getDate()).padStart(2, '0'), d = fim < D.hoje ? fim : D.hoje, min = F.competencia > D.data_corte ? F.competencia : D.data_corte;
    const liq = somaC(F.obrig.filter(o => ['pessoa', 'clt'].includes(o.tipo)), o => o.valor), tot = F.obrig.reduce((a, o) => a + K.cent(K.v2(o.valor)), 0n);
    K.X.abrirModal(`<h2>Lançar a folha de ${e(K.mesTit(F.competencia))}</h2><div class="fin-ln"><span>Para as pessoas (líquido)</span><b>${K.brlC(liq)}</b></div><div class="fin-ln"><span>INSS, IRRF, ISS, FGTS e outros</span><b>${K.brlC(tot - liq)}</b></div><div class="fin-ln"><span>Custo total</span><b>${K.brlC(tot)}</b></div>
      <label for="flD" style="margin-top:12px">Data do lançamento (dentro do mês)</label><input type="date" id="flD" value="${d}" min="${min}" max="${d}">
      <p class="mut fin-nota">Na contabilidade aparece só "Folha ${F.competencia.slice(5, 7)}/${F.competencia.slice(0, 4)}", sem nomes. Nada sai do banco agora. Confira os impostos com a contadora.</p>
      <p class="erro" id="flErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="flOk">Conferi, lançar</button><button type="button" class="btn" id="flCanc">Voltar</button></div>`);
    $('flCanc').onclick = K.X.fecharModal;
    $('flOk').onclick = async () => { const b = $('flOk'); grava(true, b);
      try { F = await K.rpc('fin_folha_lancar', { p_id: F.id, p_data: $('flD').value || null, p_total: K.centTxt(tot) }); K.limpa(); refaz('Folha lançada ✓'); } catch (er) { grava(false, b); $('flErro').textContent = K.erro(er); } };
  }

  function estornar(id, txt) {
    K.X.abrirModal(`<h2>Estornar</h2><p class="mut">${txt}</p><label for="esM">Motivo</label><input id="esM" maxlength="150"><p class="erro" id="esErro"></p><div class="linha-acoes"><button type="button" class="btn perigo" id="esOk">Confirmar estorno</button><button type="button" class="btn" id="esCanc">Voltar</button></div>`);
    $('esCanc').onclick = K.X.fecharModal; $('esM').focus();
    $('esOk').onclick = async () => { const b = $('esOk'); grava(true, b); try { await K.rpc('fin_estornar', { p_id: id, p_motivo: $('esM').value }); K.limpa(); refaz('Estornado ✓'); } catch (er) { grava(false, b); $('esErro').textContent = K.erro(er); } };
  }

  // ---------- ajudas (aluguel, plano de saúde…) ----------
  const ajLinha = a => `<div class="fl-aj"><input data-aj="nome" maxlength="60" placeholder="Ex.: Aluguel" aria-label="Ajuda" value="${e(a.nome || '')}"><input data-aj="valor" inputmode="decimal" placeholder="0,00" aria-label="Valor" value="${br(a.valor)}">
    <label><input type="checkbox" data-aj="ir" ${a.ir === false ? '' : 'checked'}> Soma no IRRF</label><label><input type="checkbox" data-aj="fora" ${a.fora ? 'checked' : ''}> A igreja paga direto</label><button type="button" class="btn peq perigo" data-aj="x" aria-label="Tirar ajuda">×</button></div>`;
  const ajHtml = L => `<h3 class="fin-h3">Ajudas</h3><div id="ajL">${(L || []).map(ajLinha).join('')}</div><button type="button" class="btn peq" id="ajN">${K.ic('mais')} Ajuda</button>
    <p class="mut fin-nota">"A igreja paga direto": o aluguel ou o plano já sai por Contas a pagar. Aqui conta só para o IRRF. A contadora define o que soma.</p>`;
  const ajLigar = () => { const L = $('ajL'), x = () => L.querySelectorAll('[data-aj=x]').forEach(b => b.onclick = () => b.parentNode.remove()); x(); $('ajN').onclick = () => { L.insertAdjacentHTML('beforeend', ajLinha({})); x(); L.lastElementChild.firstElementChild.focus(); }; };
  const ajLer = () => [...$('ajL').children].map(r => { const g = k => r.querySelector(`[data-aj=${k}]`), nome = g('nome').value.trim(), v = K.valorTxt(g('valor').value); if (!nome && !g('valor').value.trim()) return null;
    if (nome.length < 2 || !v) throw new Error('Ajuda: preencha o nome e o valor (ex.: 1.200,00).'); return { nome, valor: v, ir: g('ir').checked, fora: g('fora').checked }; }).filter(Boolean);

  // ---------- item: valores do mês e a conta explicada ----------
  function conta(i) {
    const c = i.calc || {}, L = (t, v, b) => `<div class="fin-ln"><span>${t}</span>${b ? `<b>${v}</b>` : `<span>${v}</span>`}</div>`, p = pctBr;
    let h = L(i.tipo === 'pastor' ? 'Prebenda' : 'Serviço', brl(i.bruto)) + (i.ajudas || []).map(a => L(`${e(a.nome)}${a.fora ? ' (pago direto pela igreja)' : ''}${a.ir ? '' : ' · não soma no IRRF'}`, brl(a.valor))).join('');
    if (i.tipo === 'rpa') h += L(`INSS: ${p(c.inss_pct)}% de ${brl(i.inss_base)}${+i.inss_base < +i.bruto ? ' (limitado ao teto)' : ''}`, '- ' + brl(i.inss));
    h += L('Rendimento do mês para o IRRF' + (+c.rend_ant ? ` (inclui ${brl(c.rend_ant)} de outra folha)` : ''), brl(c.rend)) + L(`Dedução (${c.ded_tipo === 'legais' ? 'INSS, dependentes e outras' : 'desconto simplificado'})`, brl(c.ded)) + L('Base do IRRF', brl(c.base))
      + L(`Imposto pela tabela (faixa de ${p(c.aliq)}%)`, brl(c.imposto)) + (+c.reducao ? L('Redução da Lei 15.270', '- ' + brl(c.reducao)) : '') + (+c.irrf_ant ? L('Já retido em outra folha do mês', '- ' + brl(c.irrf_ant)) : '') + (c.dispensa ? L('Valor mínimo: não retém', '') : '') + L('IRRF retido', (+i.irrf ? '- ' : '') + brl(i.irrf));
    if (+i.iss) h += L(`ISS: ${p(i.iss_pct)}%`, '- ' + brl(i.iss));
    h += L('Líquido a receber', brl(i.liquido), 1); if (+i.patronal) h += L(`INSS patronal (${p(c.patronal_pct)}%, custo da igreja)`, brl(i.patronal));
    return h;
  }
  function itemModal(q) {
    const i = F.itens[q], r = F.status === 'rascunho', ps = i.tipo === 'pastor';
    if (!r) { K.X.abrirModal(`<h2>${e(i.nome)}</h2>${conta(i)}<div class="linha-acoes" style="margin-top:12px"><button type="button" class="btn" id="itF">Fechar</button></div>`); $('itF').onclick = K.X.fecharModal; return; }
    K.X.abrirModal(`<div class="fin-wide"><h2>${e(i.nome)}</h2><p class="mut">${TIPO[i.tipo]} · valores só desta folha. Para mudar todo mês, edite em Pessoas.</p><div class="grade fin-g">
      ${campo('itV', ps ? 'Prebenda' : 'Valor do serviço', br(i.bruto))}${ps ? campo('itG', 'INSS que ele pagou (guia)', br(i.inss_proprio)) : campo('itO', 'Já contribuiu ao INSS em outro lugar sobre', br(i.inss_outras))}
      ${ps ? '' : campo('itS', 'ISS (%)', pctBr(i.iss_pct))}<div><label for="itD">Dependentes</label><input id="itD" type="number" min="0" max="30" value="${i.dependentes}"></div>
      ${campo('itX', 'Outras deduções do IRRF', br(i.outras_ded))}<div><label for="itF">Fundo</label><select id="itF">${opsF(i.fundo_id)}</select></div>
      <div class="fin-span"><label for="itT">${ps ? 'Referência' : 'Serviço prestado'}</label><input id="itT" maxlength="150" value="${e(i.servico || '')}"></div></div>
      ${ps ? ajHtml(i.ajudas) : '<p class="mut fin-nota">Transporte de carga ou de pessoas tem base reduzida de INSS e IRRF, que o sistema não calcula. Nesse caso, lance em Contas a pagar com os valores da contadora.</p>'}
      <details class="fl-det" open><summary>A conta</summary><div id="itC">${conta(i)}</div></details><p class="erro" id="itErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="itOk">Salvar e recalcular</button><button type="button" class="btn" id="itCanc">Fechar</button></div></div>`);
    if (ps) ajLigar();
    $('itCanc').onclick = K.X.fecharModal;
    $('itOk').onclick = async () => { const b = $('itOk'); $('itErro').textContent = '';
      try {
        const x = Object.assign(corpoItem(i), { bruto: din('itV', 'Valor'), outras_ded: din('itX', 'Outras deduções'), dependentes: $('itD').value || '0', fundo_id: $('itF').value, servico: $('itT').value });
        if (ps) { x.inss_proprio = din('itG', 'INSS'); x.ajudas = ajLer(); } else { x.inss_outras = din('itO', 'INSS em outro lugar'); x.iss_pct = pct('itS', 'ISS'); }
        grava(true, b); await salvar(F.itens.map((y, k) => k === q ? x : corpoItem(y))); folha(); itemModal(q); K.X.alertaRapido('Recalculado ✓');
      } catch (er) { grava(false, b); $('itErro').textContent = K.erro(er); } };
  }

  async function addPessoa() {
    const tem = new Set(F.itens.filter(i => i.tipo === 'pastor').map(i => i.pessoa_id)), L = D.pessoas.filter(p => p.ativo && !tem.has(p.id) && (p.unidade_id === F.unidade_id || !p.unidade_id || !F.unidade_id));
    if (!L.length) { if (await BS.confirmar('Não há mais ninguém para adicionar', { p: 'Quer cadastrar uma pessoa?', sim: 'Cadastrar', ic: 'userplus' })) pesEditar(null, async () => { D = await K.rpc('fin_folha_dados', { p_ano: ano }); addPessoa(); }); return; }
    K.X.abrirModal(`<h2>Adicionar à folha</h2><label for="apP">Pessoa</label><select id="apP">${L.map(p => `<option value="${p.id}">${e(p.nome)} · ${TIPO[p.tipo]}</option>`).join('')}</select>${campo('apV', 'Valor', br(L[0].valor))}
      <div><label for="apT">Serviço ou referência</label><input id="apT" maxlength="150" value="${e(L[0].servico || '')}"></div><p class="erro" id="apErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="apOk">Adicionar</button><button type="button" class="btn" id="apN">Cadastrar outra pessoa</button><button type="button" class="btn" id="apCanc">Cancelar</button></div>`);
    const p = () => L.find(x => x.id === $('apP').value);
    $('apP').onchange = () => { $('apV').value = br(p().valor); $('apT').value = p().servico || ''; };
    $('apCanc').onclick = K.X.fecharModal; $('apN').onclick = () => pesEditar(null, async () => { D = await K.rpc('fin_folha_dados', { p_ano: ano }); addPessoa(); });
    $('apOk').onclick = async () => { const b = $('apOk'); try { const x = Object.assign(corpoItem({ ...p(), pessoa_id: p().id }), { bruto: din('apV', 'Valor'), servico: $('apT').value }); grava(true, b);
      await salvar(F.itens.map(corpoItem).concat([x])); K.X.fecharModal(); folha(); } catch (er) { grava(false, b); $('apErro').textContent = K.erro(er); } };
  }

  function cltEditar() {
    const c = F.clt || {};
    K.X.abrirModal(`<div class="fin-wide"><h2>Totais da CLT</h2><p class="mut">Copie do resumo da folha que a contadora manda. Férias, 13º e rescisão entram aqui somados, se ela já os calculou.</p><div class="grade fin-g">${CLT.map(([k, t]) => campo('cl_' + k, t, br(c[k]))).join('')}
      <div><label for="clF">Fundo</label><select id="clF">${opsF(c.fundo_id)}</select></div></div><p class="erro" id="clErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="clOk">Salvar</button>${F.clt ? '<button type="button" class="btn perigo" id="clX">Tirar a CLT</button>' : ''}<button type="button" class="btn" id="clCanc">Cancelar</button></div></div>`);
    $('clCanc').onclick = K.X.fecharModal;
    const vai = async (f, b) => { try { const x = f(); grava(true, b); await salvar(F.itens.map(corpoItem), x); K.X.fecharModal(); folha(); } catch (er) { grava(false, b); $('clErro').textContent = K.erro(er); } };
    $('clOk').onclick = () => vai(() => Object.assign(Object.fromEntries(CLT.map(([k, t]) => [k, din('cl_' + k, t)])), { fundo_id: $('clF').value }), $('clOk'));
    if ($('clX')) $('clX').onclick = () => vai(() => null, $('clX'));
  }

  // ---------- obrigações e pagamento ----------
  const chv = (f, o) => f.id + '|' + o.tipo + '|' + (o.item_id || '');
  function obrHtml(FS) {
    return FS.map(f => `${FS.length > 1 || !F ? `<div class="fn-grp">Folha de ${e(K.mesTit(f.competencia))}${multi() ? ' · ' + e(K.nomeU(f.unidade_id)) : ''}</div>` : ''}<div class="fn-lst">${f.obrig.map(o => { const k = chv(f, o);
      return `<div class="fl-ob"><label>${!o.pago && n() >= 2 ? `<input type="checkbox" data-ob="${k}" ${sel.has(k) ? 'checked' : ''}>` : '<i></i>'}<span><b>${OB[o.tipo]}${o.nome ? ' · ' + e(o.nome) : ''}</b><small class="mut">${o.pago ? `pago em ${K.dBR(o.pago.data)} · ${e(o.pago.conta)} · nº ${o.pago.numero}` : 'em aberto'}</small></span></label>
        <b class="fl-v">${brl(o.valor)}</b>${o.pago ? `<span class="fn-tag ok">pago</span>${n() >= 2 ? `<button type="button" class="btn peq" data-obe="${o.pago.lancamento_id}">Estornar</button>` : ''}` : ''}</div>`; }).join('')}</div>`).join('') + (n() >= 2 ? '<div class="fl-pag" id="obP" hidden><span id="obT"></span><button type="button" class="fn-pri" id="obOk">Pagar marcados</button></div>' : '');
  }
  function obrLigar(el, FS) {
    const at = () => { if (!$('obP')) return; const L = marc(FS); $('obP').hidden = !L.length; $('obT').innerHTML = `${L.length} marcado(s) · <b>${K.brlC(somaC(L, x => x.o.valor))}</b>`; };
    el.querySelectorAll('[data-ob]').forEach(i => i.onchange = () => { i.checked ? sel.add(i.dataset.ob) : sel.delete(i.dataset.ob); at(); }); at();
    el.querySelectorAll('[data-obe]').forEach(b => b.onclick = () => estornar(b.dataset.obe, 'O dinheiro volta ao caixa ou banco. Se este pagamento juntou vários itens, todos voltam a ficar em aberto.'));
    if ($('obOk')) $('obOk').onclick = () => pagarModal(marc(FS));
  }
  const marc = FS => FS.flatMap(f => f.obrig.filter(o => !o.pago && sel.has(chv(f, o))).map(o => ({ f, o })));
  function pagar() {
    const FS = D.folhas.filter(f => f.status === 'lancada').map(f => ({ ...f, obrig: f.obrig.filter(o => !o.pago) })).filter(f => f.obrig.length);
    const el = corpo(FS.length ? `<p class="mut">Marque o que saiu junto do banco: vira um lançamento só, que casa com uma linha do extrato.</p>${obrHtml(FS)}` : K.vazio('calok', 'Nada a pagar', 'Quando uma folha é lançada, os líquidos e as guias aparecem aqui.', ''));
    obrLigar(el, FS);
  }
  function pagarModal(L) {
    const u = L[0].f.unidade_id; if (L.some(x => x.f.unidade_id !== u)) return BS.alerta('Pague uma unidade de cada vez.');
    const C = D.caixas.filter(c => !c.unidade_id || c.unidade_id === u); if (!C.length) return BS.alerta('Nenhum caixa ou banco ativo para esta unidade.');
    const tot = somaC(L, x => x.o.valor), guia = L.some(x => ['inss', 'fgts', 'irrf', 'iss'].includes(x.o.tipo)), pess = L.filter(x => x.o.tipo === 'pessoa');
    K.X.abrirModal(`<h2>Pagar</h2>${L.map(x => `<div class="fin-ln"><span>${OB[x.o.tipo]}${x.o.nome ? ' · ' + e(x.o.nome) : ''}</span><span>${brl(x.o.valor)}</span></div>`).join('')}
      <div class="grade fin-g" style="margin-top:12px"><div><label for="pfD">Data do pagamento</label><input type="date" id="pfD" value="${D.hoje}" max="${D.hoje}"></div>
      <div><label for="pfC">Saiu de</label><select id="pfC">${C.map(c => `<option value="${c.id}" ${c.tipo === 'banco' ? 'selected' : ''}>${e(c.nome)}</option>`).join('')}</select></div>${guia ? campo('pfJ', 'Juros e multa', '') : ''}</div>
      <p class="fin-aviso" id="pfA" hidden></p><p class="fin-aviso" id="pfT"></p><p class="erro" id="pfErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="pfOk">Confirmar pagamento</button><button type="button" class="btn" id="pfCanc">Voltar</button></div>`);
    const ju = () => $('pfJ') ? din('pfJ', 'Juros e multa') : '0.00';
    const at = () => { let j; try { j = ju(); } catch (er) { $('pfT').textContent = er.message; return; } $('pfT').innerHTML = `Sai de ${e(C.find(c => c.id === $('pfC').value).nome)}: <b>${K.brlC(tot + K.cent(j))}</b>`;
      const d = $('pfD').value, dif = pess.find(x => d && x.f.pagamento.slice(0, 7) !== d.slice(0, 7)); $('pfA').hidden = !dif; if (dif) $('pfA').textContent = `O IRRF foi calculado para pagamento em ${K.mesTit(dif.f.pagamento)}. Pagando em outro mês, o imposto pode mudar: estorne a folha, troque a data e lance de novo.`; };
    ['pfD', 'pfC', 'pfJ'].forEach(i => { if ($(i)) $(i).oninput = at; }); at();
    $('pfCanc').onclick = K.X.fecharModal;
    $('pfOk').onclick = async () => { const b = $('pfOk'); try { const j = ju(); grava(true, b);
      await K.rpc('fin_folha_pagar', { p_itens: L.map(x => ({ folha: x.f.id, tipo: x.o.tipo, item: x.o.item_id })), p_conta: $('pfC').value, p_data: $('pfD').value || null, p_juros: j }); sel.clear(); K.limpa(); refaz('Pagamento lançado ✓');
    } catch (er) { grava(false, b); $('pfErro').textContent = K.erro(er); } };
  }

  // ---------- pessoas ----------
  function pessoas() {
    const c = corpo(`<div class="fin-bar"><p class="mut" style="flex:1;margin:0">Só admin, tesoureiro geral e quem tem a permissão Folha veem estes valores.</p><button type="button" class="fn-pri" id="peN">${K.ic('mais')} Pessoa</button></div>
      ${D.pessoas.length ? `<div class="fin-cards">${D.pessoas.map(p => `<div class="card fin-ct ${p.ativo ? '' : 'inat'}"><b>${e(p.nome)}</b><small class="mut">${TIPO[p.tipo]}${p.cpf_mask ? ' · CPF ' + e(p.cpf_mask) : ''}${multi() ? ' · ' + e(K.nomeU(p.unidade_id)) : ''}</small>
        <span class="fin-sd">${brl(p.valor)}</span><small class="mut">${p.todo_mes ? 'entra todo mês' : 'só quando você adiciona'}${p.ajudas.length ? ` · ${p.ajudas.length} ajuda(s)` : ''}${p.membro ? ' · vê os recibos no app' : ''}</small>${p.ativo ? '' : '<span class="pill">inativo</span>'}
        <div class="linha-acoes"><button type="button" class="btn peq" data-pee="${p.id}">Editar</button>${p.usado ? (p.ativo ? `<button type="button" class="btn peq" data-pei="${p.id}">Inativar</button>` : '') : `<button type="button" class="btn peq perigo" data-pex="${p.id}">Excluir</button>`}</div></div>`).join('')}</div>`
        : K.vazio('pessoas', 'Ninguém cadastrado', 'Cadastre os pastores e os autônomos. Funcionários CLT não entram aqui: use os totais da contadora dentro da folha.', '')}`);
    const P = id => D.pessoas.find(p => p.id === id);
    $('peN').onclick = () => pesEditar(null);
    c.querySelectorAll('[data-pee]').forEach(b => b.onclick = () => pesEditar(P(b.dataset.pee)));
    c.querySelectorAll('[data-pei]').forEach(b => b.onclick = async () => { const p = P(b.dataset.pei); if (!await BS.confirmar(`Inativar ${p.nome}?`, { p: 'A pessoa deixa de entrar nas próximas folhas.', sim: 'Inativar', ic: 'person' })) return;
      try { await K.rpc('fin_folha_pessoa_salvar', { p_id: p.id, p_dados: Object.assign(pesDados(p), { ativo: false }) }); refaz('Inativado ✓'); } catch (er) { BS.alerta(K.erro(er)); } });
    c.querySelectorAll('[data-pex]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta pessoa?', '', { sim: 'Excluir pessoa' })) return; try { await K.rpc('fin_folha_pessoa_excluir', { p_id: b.dataset.pex }); refaz('Excluído ✓'); } catch (er) { BS.alerta(K.erro(er)); } });
  }
  const pesDados = p => ({ nome: p.nome, tipo: p.tipo, unidade_id: p.unidade_id, membro_id: p.membro_id, fundo_id: p.fundo_id, cpf_mask: p.cpf_mask, valor: K.v2(p.valor), ajudas: p.ajudas.map(a => ({ ...a, valor: K.v2(a.valor) })), dependentes: String(p.dependentes),
    inss_proprio: K.v2(p.inss_proprio), iss_pct: String(p.iss_pct), servico: p.servico, todo_mes: p.todo_mes, ativo: p.ativo });
  function pesEditar(p, depois) {
    let mid = p ? p.membro_id : null, t = 0;
    K.X.abrirModal(`<div class="fin-wide"><h2>${p ? 'Editar pessoa' : 'Nova pessoa'}</h2><div class="grade fin-g"><div><label for="peT">Tipo</label><select id="peT" ${p && p.usado ? 'disabled' : ''}>${Object.entries(TIPO).map(([k, v]) => `<option value="${k}" ${p && p.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label for="peNo">Nome completo</label><input id="peNo" maxlength="100" value="${e(p ? p.nome : '')}"></div>
      <div class="fin-pes fin-span"><label for="peM">Membro no app (para ver os próprios recibos)</label><input id="peM" autocomplete="off" placeholder="Digite o nome; opcional" value="${e(p && p.membro || '')}"><div id="peMl"></div></div>
      <div><label for="peC">CPF</label><input id="peC" inputmode="numeric" autocomplete="off" placeholder="${p && p.cpf_mask ? e(p.cpf_mask) : 'Opcional'}"><small class="mut">Guardamos só ***.456.789-**.</small></div>
      ${K.X.multi && !K.X.unidGestor ? K.selUnid('peU', p ? p.unidade_id : K.unidF) : ''}${campo('peV', 'Valor por mês', br(p && p.valor))}<div><label for="peF">Fundo</label><select id="peF">${opsF(p && p.fundo_id)}</select></div>
      <div><label for="peD">Dependentes (IRRF)</label><input id="peD" type="number" min="0" max="30" value="${p ? p.dependentes : 0}"></div><div data-so="pastor">${campo('peG', 'INSS que ele paga por mês (guia)', br(p && p.inss_proprio))}</div><div data-so="rpa">${campo('peS', 'ISS (%) do município', p ? pctBr(p.iss_pct) : '')}</div>
      <div class="fin-span"><label for="peR">Serviço ou referência no recibo</label><input id="peR" maxlength="150" value="${e(p && p.servico || '')}"></div></div>
      <label class="fl-ck"><input type="checkbox" id="peX" ${!p || p.todo_mes ? 'checked' : ''}> Entra sozinho na folha todo mês</label>${p ? `<label class="fl-ck"><input type="checkbox" id="peA" ${p.ativo ? 'checked' : ''}> Ativo</label>` : ''}
      <div data-so="pastor">${ajHtml(p && p.ajudas)}</div><p class="erro" id="peErro"></p><div class="linha-acoes"><button type="button" class="btn pri" id="peOk">Salvar</button><button type="button" class="btn" id="peCanc">Cancelar</button></div></div>`);
    ajLigar(); const so = () => document.querySelectorAll('[data-so]').forEach(x => { x.hidden = x.dataset.so !== $('peT').value; }); so();
    $('peT').onchange = () => { so(); if (!p) $('peX').checked = $('peT').value === 'pastor'; };
    $('peM').oninput = () => { mid = null; clearTimeout(t); const q = $('peM').value.trim(); if (q.length < 2) { $('peMl').innerHTML = ''; return; }
      t = setTimeout(async () => { let L = []; try { L = await K.rpc('fin_folha_membros', { p_txt: q }); } catch (x) { /* sem lista */ } if (!$('peMl') || $('peM').value.trim() !== q) return;
        $('peMl').innerHTML = L.map(m => `<button type="button" class="btn peq" data-pem="${m.id}">${e(m.nome)}</button>`).join('') || '<small class="mut">Ninguém com esse nome.</small>';
        $('peMl').querySelectorAll('[data-pem]').forEach(b => b.onclick = () => { mid = b.dataset.pem; $('peM').value = b.textContent; if (!$('peNo').value.trim()) $('peNo').value = b.textContent; $('peMl').innerHTML = ''; }); }, 250); };
    $('peCanc').onclick = K.X.fecharModal;
    $('peOk').onclick = async () => { const b = $('peOk'), tp = $('peT').value;
      try {
        const cpf = $('peC').value.replace(/\D/g, ''); if ($('peC').value.trim() && !K.cpfOk(cpf)) throw new Error('CPF inválido.');
        if ($('peM').value.trim() && !mid) throw new Error('Escolha o membro na lista ou apague o nome.');
        const d = { nome: $('peNo').value, tipo: tp, membro_id: mid, unidade_id: $('peU') ? $('peU').value || null : K.X.unidGestor || (p ? p.unidade_id : null), cpf_mask: cpf ? K.cpfMask(cpf) : p ? p.cpf_mask : null, fundo_id: $('peF').value, valor: din('peV', 'Valor'), dependentes: $('peD').value || '0',
          inss_proprio: tp === 'pastor' ? din('peG', 'INSS') : '0.00', iss_pct: tp === 'rpa' ? pct('peS', 'ISS') : '0', servico: $('peR').value, todo_mes: $('peX').checked, ativo: $('peA') ? $('peA').checked : true, ajudas: tp === 'pastor' ? ajLer() : [] };
        grava(true, b); await K.rpc('fin_folha_pessoa_salvar', { p_id: p ? p.id : null, p_dados: d }); if (depois) { K.X.alertaRapido('Salvo ✓'); return depois(); } refaz('Salvo ✓');
      } catch (er) { grava(false, b); $('peErro').textContent = K.erro(er); } };
  }

  // ---------- tabelas de INSS e IRRF ----------
  function tabelas() {
    const pode = !K.X.unidGestor || K.X.souAdmin;
    const c = corpo(`<div class="fin-bar"><p class="mut" style="flex:1;margin:0">Cada ano precisa da sua tabela. Folha já lançada não muda quando a tabela muda.</p>${pode && D.tabelas.length ? `<button type="button" class="fn-pri" id="tbN">${K.ic('mais')} Nova tabela</button>` : ''}</div>
      ${D.tabelas.length ? `<div class="fin-cards">${D.tabelas.map(t => `<div class="card fin-ct"><b>A partir de ${e(K.mesTit(t.vigencia))}</b><small class="mut">INSS: teto ${brl(t.inss_teto)} · desconto ${pctBr(t.inss_pct)}% · patronal ${pctBr(t.patronal_pct)}%</small><small class="mut">IRRF: ${t.ir_faixas.length} faixas · dependente ${brl(t.ir_dependente)} · simplificado ${brl(t.ir_simplificado)}</small>
        <small class="mut">Confirmada ${t.por ? 'por ' + e(t.por) + ' ' : ''}em ${new Date(t.confirmado_em).toLocaleDateString('pt-BR')}</small>${pode ? `<div class="linha-acoes"><button type="button" class="btn peq" data-tbe="${t.id}">Ver e editar</button>${n() >= 3 ? `<button type="button" class="btn peq perigo" data-tbx="${t.id}">Excluir</button>` : ''}</div>` : ''}</div>`).join('')}</div>`
        : K.vazio('lista', 'Nenhuma tabela', 'O botão Preparar, em Configurar, cria a tabela de 2026.', '')}`);
    if ($('tbN')) $('tbN').onclick = () => tabEditar(null);
    c.querySelectorAll('[data-tbe]').forEach(b => b.onclick = () => tabEditar(D.tabelas.find(t => t.id === b.dataset.tbe)));
    c.querySelectorAll('[data-tbx]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta tabela?', 'As folhas lançadas não mudam.', { sim: 'Excluir tabela' })) return; try { await K.rpc('fin_folha_tabela_excluir', { p_id: b.dataset.tbx }); refaz('Tabela excluída ✓'); } catch (er) { BS.alerta(K.erro(er)); } });
  }
  function tabEditar(t) {
    const b0 = t || D.tabelas[0], vig = t ? t.vigencia.slice(0, 7) : +b0.vigencia.slice(0, 4) + 1 + '-01', fx = b0.ir_faixas;
    const fl = f => `<tr><td><input data-fx="ate" inputmode="decimal" aria-label="Até" placeholder="sem limite" value="${f.ate ? br(f.ate) : ''}"></td><td><input data-fx="aliq" inputmode="decimal" aria-label="Alíquota" value="${pctBr(f.aliq)}"></td><td><input data-fx="ded" inputmode="decimal" aria-label="Deduzir" value="${br(f.ded) || '0,00'}"></td><td><button type="button" class="btn peq" data-fx="x" aria-label="Tirar faixa">×</button></td></tr>`;
    K.X.abrirModal(`<div class="fin-wide"><h2>${t ? 'Tabela' : 'Nova tabela'}</h2>${t ? '' : '<p class="fin-aviso">Os campos vêm copiados da última tabela. Troque pelos valores do ano novo: portaria do INSS e tabela do IRRF da Receita Federal.</p>'}<div class="grade fin-g">
      <div><label for="tbV">Vale a partir de</label><input type="month" id="tbV" value="${vig}"></div>${campo('tbT', 'Teto do INSS', br(b0.inss_teto))}${campo('tbP', 'INSS descontado do autônomo (%)', pctBr(b0.inss_pct))}${campo('tbA', 'INSS patronal (%)', pctBr(b0.patronal_pct))}</div>
      <p class="mut fin-nota">Igreja com imunidade do INSS patronal: patronal 0% e desconto de 20%. Confirme com a contadora.</p>
      <h3 class="fin-h3">Faixas do IRRF (mensal)</h3><div class="fin-tab fl-fx"><table><thead><tr><th>Até</th><th>Alíquota %</th><th>Deduzir</th><th></th></tr></thead><tbody id="tbF">${fx.map(fl).join('')}</tbody></table></div><button type="button" class="btn peq" id="tbM" style="margin:8px 0">${K.ic('mais')} Faixa</button>
      <div class="grade fin-g">${campo('tbD', 'Dedução por dependente', br(b0.ir_dependente))}${campo('tbS', 'Desconto simplificado', br(b0.ir_simplificado))}${campo('tbN1', 'Dispensa reter até', br(b0.ir_min))}</div>
      <h3 class="fin-h3">Redução do imposto</h3><div class="grade fin-g">${campo('tbR1', 'Rendimento até (redução cheia)', br(b0.red_ate1))}${campo('tbRm', 'Redução máxima', br(b0.red_max))}${campo('tbR2', 'Redução parcial até', br(b0.red_ate2))}${campo('tbRc', 'Valor fixo da fórmula', br(b0.red_const))}${campo('tbRf', 'Fator da fórmula', String(b0.red_coef).replace('.', ','))}</div>
      <label class="fl-ck"><input type="checkbox" id="tbC"> Conferi os valores com a contadora ou com a publicação oficial</label><p class="erro" id="tbErro"></p>
      <div class="linha-acoes"><button type="button" class="btn pri" id="tbOk">Confirmar tabela</button><button type="button" class="btn" id="tbCanc">Cancelar</button></div></div>`);
    const x = () => $('tbF').querySelectorAll('[data-fx=x]').forEach(b => b.onclick = () => b.closest('tr').remove()); x();
    $('tbM').onclick = () => { $('tbF').insertAdjacentHTML('beforeend', fl({ aliq: 0 })); x(); }; $('tbCanc').onclick = K.X.fecharModal;
    $('tbOk').onclick = async () => { const b = $('tbOk');
      try {
        if (!$('tbC').checked) throw new Error('Marque que você conferiu os valores.'); if (!/^\d{4}-\d{2}$/.test($('tbV').value)) throw new Error('Informe o mês (AAAA-MM).');
        const num = (i, z) => { const v = i.value.trim(); if (!v || /^0*[.,]?0*$/.test(v)) return z; const r = K.valorTxt(v); if (!r) throw new Error('Faixa do IRRF: valor inválido (' + v + ').'); return r; };
        const faixas = [...$('tbF').rows].map(r => { const g = k => r.querySelector(`[data-fx=${k}]`); return { ate: num(g('ate'), null), aliq: g('aliq').value.trim().replace(',', '.') || '0', ded: num(g('ded'), '0.00') }; });
        const d = { inss_teto: din('tbT', 'Teto'), inss_pct: pct('tbP', 'INSS'), patronal_pct: pct('tbA', 'Patronal'), ir_faixas: faixas, ir_dependente: din('tbD', 'Dependente'), ir_simplificado: din('tbS', 'Simplificado'), ir_min: din('tbN1', 'Dispensa'), red_ate1: din('tbR1', 'Redução'), red_max: din('tbRm', 'Redução'),
          red_ate2: din('tbR2', 'Redução'), red_const: din('tbRc', 'Redução'), red_coef: $('tbRf').value.trim().replace(',', '.') };
        grava(true, b); await K.rpc('fin_folha_tabela_salvar', { p_id: t ? t.id : null, p_vigencia: $('tbV').value + '-01', p_dados: d }); refaz('Tabela confirmada ✓');
      } catch (er) { grava(false, b); $('tbErro').textContent = K.erro(er); } };
  }

  // ---------- configurar ----------
  async function config() {
    corpo('' + BS.esq('lista')); const P = await K.plano();
    corpo(`<div class="card"><h3 style="margin-top:0">Contas contábeis da folha</h3><p class="mut">Preparar acha as contas do plano padrão e cria a tabela de 2026. Com o plano da contadora, escolha à mão.</p><button type="button" class="btn pri" id="cgP">Preparar</button>
      <div class="grade fin-g" style="margin-top:14px">${D.contas.map(k => `<div><label for="cg_${k.chave}">${e(k.nome)}</label><select id="cg_${k.chave}"><option value="">Escolha…</option>${P.filter(p => p.tipo === k.tipo && p.analitica && p.ativo).map(p => `<option value="${p.id}" ${p.id === k.plano_id ? 'selected' : ''}>${e(p.codigo + ' ' + p.nome)}</option>`).join('')}</select></div>`).join('')}</div>
      <p class="erro" id="cgErro"></p><button type="button" class="btn" id="cgOk">Salvar contas</button></div>`);
    $('cgP').onclick = async () => { try { const r = await K.rpc('fin_folha_preparar'); refaz((r.feito.length ? 'Pronto ✓' : 'Já estava pronto ✓') + (r.falta.length ? ' Falta escolher: ' + r.falta.join(', ') : '')); } catch (er) { $('cgErro').textContent = K.erro(er); } };
    $('cgOk').onclick = async () => { try { await K.rpc('fin_folha_config', { p_contas: Object.fromEntries(D.contas.map(k => [k.chave, $('cg_' + k.chave).value])) }); refaz('Salvo ✓'); } catch (er) { $('cgErro').textContent = K.erro(er); } };
  }

  window.GID_FOLHA = { tela, inicio: () => { F = null; sub = 'lista'; sel.clear(); } };
})();
