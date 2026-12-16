// Gideão 1.74 · Financeiro: aba Relatórios. Baixado só ao abrir o Financeiro; aberto pelo telaRel do financeiro.js.
// Balanço e Superávit ou déficit (SQL 52, vieram do financeiro.js sem mudar) + 7 relatórios (SQL 57): prestação de contas, entradas e saídas
// por mês, movimento por fundo, balancete, razão, Livro Diário e CSV. Tudo só leitura; o banco nunca manda nome de dizimista.
(function () {
  'use strict';
  let K = null, X, E, rpc, e, ic, brlC, cent, dBR, plano, vazio, corpo, erro, cnpjF, imprimir, nomeU, unidF = '';
  const $ = id => document.getElementById(id);
  const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MENU = [['Para a igreja', [['prest', 'Prestação de contas', 'Para mostrar aos membros e na assembleia'], ['mes', 'Entradas e saídas por mês', 'Como foi cada mês do ano'], ['fundo', 'Movimento por fundo', 'Geral, Missões, Construção e outros']]],
    ['Demonstrações', [['bal', 'Balanço patrimonial', 'Comparado com o mesmo período do ano anterior'], ['dsp', 'Superávit ou déficit', 'Comparado com o mesmo período do ano anterior']]],
    ['Para a contadora', [['balc', 'Balancete', 'Saldo e movimento de cada conta'], ['razao', 'Razão por conta', 'Cada movimento de uma conta'], ['diario', 'Livro Diário', 'Todos os lançamentos, em ordem'], ['csv', 'Exportar CSV', 'Arquivo para o sistema da contadora']]]];
  const ITEM = Object.fromEntries(MENU.flatMap(g => g[1]).map(x => [x[0], x]));
  let rel = 'prest', rlPer = 'ano', rlDe = '', rlAte = '', rlNiv = 3, ano = 0, det = 'tot', detP = 'grupo', conta = '', fundoId = '', csv = 'lanc', termos = false, livro = 0, lim = 60, guarda = {}, vez = 0;

  // ---------- ajudantes ----------
  const centT = t => { t = String(t == null ? '0' : t); const n = t[0] === '-', c = cent(n ? t.slice(1) : t); return n ? -c : c; }; // "-160.00" → -16000n
  const numD = c => c === 0n ? '—' : c < 0n ? '(' + brlC(-c).slice(3) + ')' : brlC(c).slice(3); // negativo entre parênteses, como nas demonstrações
  const dc = c => c === 0n ? '—' : brlC(c < 0n ? -c : c).slice(3) + (c > 0n ? ' D' : ' C'); // saldo devedor ou credor
  const somaB = (L, f) => L.reduce((a, x) => a + f(x), 0n);
  const perTxt = (de, ate) => de.slice(0, 4) === ate.slice(0, 4) ? `${dBR(de).slice(0, 5)} a ${dBR(ate)}` : `${dBR(de)} a ${dBR(ate)}`;
  const previaTx = R => `<b>Prévia:</b> ${R.abertos} mês(es) do período ainda não ${R.abertos > 1 ? 'foram fechados' : 'foi fechado'}. Os valores podem mudar até o fechamento.`;
  const previa = R => R.abertos ? [previaTx(R)] : [];
  const pct = (v, t) => t === 0n ? '—' : (Math.round(Number(v * 10000n / t) / 10) / 10).toFixed(1).replace('.', ',') + '%';
  const faltaSql = er => /fin_rel_|fin_demonstracoes/.test(er && er.message || '') && /does not exist|schema cache|Could not find/i.test(er.message);
  function rlDatas() {
    const h = E.hoje, y = +h.slice(0, 4), ma = new Date(y, +h.slice(5, 7) - 1, 0), p2 = n => String(n).padStart(2, '0');
    if (rlPer === 'anoant') return [(y - 1) + '-01-01', (y - 1) + '-12-31'];
    if (rlPer === 'mes') return [h.slice(0, 8) + '01', h];
    if (rlPer === 'mesant') { const m = ma.getFullYear() + '-' + p2(ma.getMonth() + 1) + '-'; return [m + '01', m + p2(ma.getDate())]; }
    if (rlPer === 'pers') return [rlDe || y + '-01-01', rlAte || h];
    return [y + '-01-01', h];
  }
  // guarda o que já veio do banco enquanto a aba está aberta (trocar o detalhe não busca de novo)
  async function pega(f, a) { const k = f + JSON.stringify(a); if (!(k in guarda)) guarda[k] = await rpc(f, a); return guarda[k]; }
  const per = (de, ate) => ({ p_de: de, p_ate: ate, p_unidade: unidF || null });
  // Diário inteiro, em páginas de 1.000
  async function diario(de, ate) {
    const k = 'diario' + de + ate + unidF; if (guarda[k]) return guarda[k];
    let R = null; const itens = [];
    try {
      do { const r = await rpc('fin_rel_diario', { ...per(de, ate), p_offset: itens.length }); R = R || r; if (!r.itens.length) break; for (const x of r.itens) itens.push(x);
        if (itens.length < R.total) X.tarefa('Carregando lançamentos…', Math.round(itens.length * 100 / R.total)); } while (itens.length < R.total);
    } finally { X.tarefa(''); }
    return (guarda[k] = { ...R, itens });
  }

  // ---------- peças de tela ----------
  const sel = (id, i, lab, ops, cur) => `<label class="fn-sel">${ic(i)}<select id="${id}" aria-label="${lab}">${ops.map(([k, t]) => `<option value="${e(k)}" ${String(cur) === String(k) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
  const tab = (h, rows, cl) => `<div class="fn-dem ${cl || ''}" tabindex="0" role="region" aria-label="Tabela do relatório"><table><thead><tr>${h.map(t => `<th class="${t[1] || ''}">${t[0]}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const td = (v, n) => `<td${n ? ' class="n"' : ''}>${v}</td>`, lin = (cl, c) => `<tr class="${cl}">${c.join('')}</tr>`;
  const mais = n => n > lim ? `<p class="rl-mais"><button type="button" class="btn" id="rlMais">Mostrar mais (faltam ${n - lim})</button></p>` : '';
  const nadaH = () => vazio('lista', 'Nada lançado neste período', 'Escolha outro período ou confira a data de corte do financeiro.');
  const cabecalho = R => `<div class="cab"><h1>${e(R.igreja)}</h1><p class="mut">${R.unidade ? e(R.unidade) + ' · ' : ''}${R.cnpj ? 'CNPJ ' + cnpjF(R.cnpj) : R.cnpj_sede ? (R.unidade ? 'CNPJ da sede ' : 'CNPJ ') + cnpjF(R.cnpj_sede) : ''}</p></div>`;

  // ---------- Balanço patrimonial e DSP (1.69) ----------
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
    if (R.abertos) N.push(`${previaTx(R)}`);
    if (R.ant_ate < R.data_corte) N.push(`A coluna do ano anterior fica vazia: o financeiro começa em ${dBR(R.data_corte)} no sistema.`);
    if (F.length && !semFundos) N.push(`Recursos com restrição (já incluídos no patrimônio líquido): ${F.map(f => `${e(f.nome)} ${numD(centT(f.at))}${impr ? '' : ` <small class="mut">(ano anterior ${numD(centT(f.an))})</small>`}`).join(' · ')}.`);
    return N;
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

  // cada relatório devolve { R (cabeçalho), h(tudo) (html), notas, ass (assinaturas), vz (vazio) }
  const REL = {};
  const demonst = bal => async (de, ate) => {
    const R = await pega('fin_demonstracoes', per(de, ate)), B = rlBal(R), S = rlDsp(R), X1 = bal ? B : S;
    const h1 = bal ? dBR(R.ate) : perTxt(R.de, R.ate), h2 = bal ? dBR(R.ant_ate) : perTxt(R.ant_de, R.ant_ate);
    return { R, vz: !R.contas.length, h: () => (X1.ok ? '' : '<p class="fin-aviso neg">Os totais não fecham. Avise o suporte: isso não deveria acontecer.</p>') + rlTab(X1.rows, h1, h2),
      notas: rlNotas(R, false, !bal), imp: () => rlImprimir(R, B, S), sub: bal ? 'Em ' + dBR(R.ate) : perTxt(R.de, R.ate) };
  };
  REL.bal = demonst(true); REL.dsp = demonst(false);

  REL.prest = async (de, ate) => {
    const R = await pega('fin_rel_contas', per(de, ate)), C = R.contas.map(c => ({ ...c, v: c.tipo === 'R' ? centT(c.cre) - centT(c.deb) : centT(c.deb) - centT(c.cre) }));
    // entradas por conta (Dízimos, Ofertas, Missões…); saídas por grupo, para não mostrar quanto cada um recebe da folha
    const gr = t => C.filter(c => c.tipo === t && (t === 'R' || detP === 'conta' ? c.analitica : c.nivel === 3 || (c.nivel < 3 && c.analitica)) && c.v !== 0n), tot = t => somaB(C.filter(c => c.tipo === t && c.nivel === 1), c => c.v);
    const te = tot('R'), ts = tot('D'), i = centT(R.caixa_ini), f = centT(R.caixa_fim), dif = f - i - te + ts, ap = centT(R.a_pagar), cr = centT(R.cartoes), res = te < ts ? 'Faltou no período' : 'Sobrou no período';
    const bl = (t, L, tt) => [lin('g1', [td(t), td(numD(tt), 1), td(tt === 0n ? '—' : '100%', 1)]), ...L.map(x => lin('', [`<td class="rc">${e(x.nome)}</td>`, td(numD(x.v), 1), td(pct(x.v, tt), 1)]))];
    const N = [];
    if (R.fundos.length) N.push(`Do total em caixa e bancos, têm destino certo: ${R.fundos.map(x => e(x.nome) + ' ' + numD(centT(x.caixa))).join(' · ')}.`);
    if (ap || cr) N.push([ap ? `Em ${dBR(R.ate)} a igreja tinha ${numD(ap)} a pagar (contas, folha e dívidas)` : '', cr ? `${ap ? 'e' : `Em ${dBR(R.ate)} a igreja tinha`} ${numD(cr)} de cartões a receber` : ''].filter(Boolean).join(' ') + '.');
    N.push('As despesas contam no mês em que foram lançadas, mesmo que o pagamento seja depois.', 'Só totais: este relatório não mostra o nome de ninguém.', ...previa(R));
    const avisoP = detP === 'conta' ? ['<b>Atenção:</b> no detalhe por conta aparecem a prebenda e os salários. Se só uma pessoa recebe, dá para saber o valor dela.'] : [];
    return { R, vz: !C.length, notas: [...avisoP, ...N], notasImp: N, ass: ['Presidente', 'Tesoureiro(a)', 'Conselho fiscal'],
      h: () => `<div class="rl-res"><div><span>Tinha no começo</span><b>${numD(i)}</b></div><div><span>Entrou</span><b class="fin-okt">${numD(te)}</b></div><div><span>Saiu</span><b class="neg">${numD(ts)}</b></div><div><span>Tem no fim</span><b>${numD(f)}</b></div></div>
        ${tab([['Em R$'], ['Valor', 'n'], ['Parte', 'n']], [...bl('Entradas', gr('R'), te), ...bl('Saídas', gr('D'), ts), lin('tt', [td(res), td(numD(te - ts), 1), td('')])])}
        <h3 class="rl-h3">Como o dinheiro chegou a ${numD(f)}</h3>
        ${tab([['Em R$'], ['Valor', 'n']], [lin('', [td('Caixa e bancos no começo'), td(numD(i), 1)]), lin('', [td(res), td(numD(te - ts), 1)]), ...(dif ? [lin('', [td('Contas ainda não pagas, cartões a receber, compra de bens e outros acertos'), td(numD(dif), 1)])] : []), lin('tt', [td('Caixa e bancos no fim'), td(numD(f), 1)])])}` };
  };

  REL.mes = async () => {
    const R = await pega('fin_rel_meses', { p_ano: ano, p_unidade: unidF || null }), hj = E.hoje.slice(0, 7), dcorte = E.data_corte.slice(0, 7);
    const ms = MES3.map((m, i) => ({ m, i, k: ano + '-' + String(i + 1).padStart(2, '0') })).filter(x => x.k <= hj && x.k >= dcorte);
    const C = R.contas.map(c => ({ ...c, c: c.v.map(centT) })), T = (t, i) => somaB(C.filter(c => c.tipo === t), c => c.c[i]);
    const D = ms.map(x => ({ ...x, en: T('R', x.i), sa: T('D', x.i) })), mx = D.reduce((a, x) => [a, x.en, x.sa].reduce((p, q) => q > p ? q : p), 1n), alt = v => v > 0n ? Number(v * 1000n / mx) / 10 : 0, te = somaB(D, x => x.en), ts = somaB(D, x => x.sa);
    const graf = `<div class="card rl-graf"><div class="fin-barras" role="img" aria-label="Entradas e saídas de cada mês. Os valores estão na tabela.">${D.map(x => `<div class="fin-bm"><div class="fin-bb"><i class="ok" style="height:${alt(x.en)}%" title="Entradas ${brlC(x.en)}"></i><i class="sai" style="height:${alt(x.sa)}%" title="Saídas ${brlC(x.sa)}"></i></div><small>${x.m}</small></div>`).join('')}</div><p class="fin-leg"><span><i class="ok"></i>Entradas</span><span><i class="sai"></i>Saídas</span></p></div>`;
    const porMes = () => { let ac = 0n; return tab([['Mês'], ['Entradas', 'n'], ['Saídas', 'n'], ['Resultado', 'n'], ['Acumulado', 'n']], [...D.map(x => { ac += x.en - x.sa; return lin('', [td(x.m + '/' + ano), td(numD(x.en), 1), td(numD(x.sa), 1), td(numD(x.en - x.sa), 1), td(numD(ac), 1)]); }), lin('tt', [td('Total'), td(numD(te), 1), td(numD(ts), 1), td(numD(te - ts), 1), td('')])]); };
    const linha = (cl, n, v) => lin(cl, [td(e(n)), ...v.map(y => td(numD(y), 1)), td(numD(somaB(v, y => y)), 1)]);
    const porConta = () => tab([['Conta'], ...D.map(x => [x.m, 'n']), ['Total', 'n']], [['R', 'Entradas'], ['D', 'Saídas']].flatMap(([t, n]) => [linha('g1', n, D.map(x => t === 'R' ? x.en : x.sa)), ...C.filter(c => c.tipo === t).map(c => linha('', c.nome, D.map(x => c.c[x.i])))]).concat(linha('tt', 'Resultado', D.map(x => x.en - x.sa))), 'largo');
    return { R, vz: !C.length, sub: 'Ano de ' + ano, notas: previa(R), larg: det === 'conta', h: () => det === 'conta' ? porConta() : graf + porMes() };
  };

  REL.fundo = async (de, ate) => {
    const R = await pega('fin_rel_fundos', per(de, ate)), F = R.fundos, v = k => somaB(F, f => centT(f[k])); if (!F.some(f => f.id === fundoId)) fundoId = '';
    const M = fundoId ? await pega('fin_rel_razao', { p_plano: null, p_fundo: fundoId, ...per(de, ate) }) : null;
    const mov = tudo => { if (!M) return ''; let s = centT(M.ini); const L = M.itens, n = tudo ? L.length : lim;
      return `<h3 class="rl-h3">Movimentos do fundo ${e(M.fundo)}</h3>` + tab([['Data'], ['Histórico'], ['Entrou', 'n'], ['Saiu', 'n'], ['Saldo', 'n']], [lin('sa', [td(dBR(de)), td('Saldo anterior'), td(''), td(''), td(numD(s), 1)]),
        ...L.slice(0, n).map(x => { const c = centT(x.v); s += c; return lin('', [td(dBR(x.data)), td(`${e(x.h)} <small class="mut">nº ${x.n}</small>`), td(c > 0n ? numD(c) : '', 1), td(c < 0n ? numD(-c) : '', 1), td(numD(s), 1)]); })]) + (tudo ? '' : mais(L.length)) + corte(M); };
    return { R, vz: !F.length, notas: ['Toque no nome do fundo para ver os movimentos.', 'Saldo final = tudo o que o fundo tem (dinheiro, cartões a receber e bens) menos o que ele deve. "Em dinheiro" é só o que está em caixa e bancos, igual à tela Fundos.', ...previa(R)], notasImp: previa(R),
      h: tudo => tab([['Fundo'], ['Anterior', 'n'], ['Entradas', 'n'], ['Saídas', 'n'], ['Transf.', 'n'], ['Saldo final', 'n'], ['Em dinheiro', 'n']], [...F.map(f => lin(f.id === fundoId ? 'sel' : '', [td(`<button type="button" class="rl-lk" data-rlf="${f.id}" aria-expanded="${f.id === fundoId}">${e(f.nome)}</button>${f.restrito ? ' <span class="pill fin-rest">Destino certo</span>' : ''}`), ...['ini', 'ent', 'sai', 'tr', 'fim', 'caixa'].map(k => td(numD(centT(f[k])), 1))])),
        lin('tt', [td('Total'), ...['ini', 'ent', 'sai', 'tr', 'fim', 'caixa'].map(k => td(numD(v(k)), 1))])]) + mov(tudo) };
  };
  const corte = M => M.total > M.itens.length ? `<p class="fin-aviso neg">Mostrando os primeiros ${M.itens.length} de ${M.total} movimentos. Escolha um período menor para ver todos.</p>` : '';

  REL.balc = async (de, ate) => {
    const R = await pega('fin_rel_contas', per(de, ate)), C = R.contas, ra = centT(R.res_ant), n1 = C.filter(c => c.nivel === 1), an = C.filter(c => c.analitica), td1 = somaB(n1, c => centT(c.deb)), tc = somaB(n1, c => centT(c.cre));
    const sd = [...an.map(c => centT(c.fim)), ra], dev = somaB(sd.filter(x => x > 0n), x => x), cre = somaB(sd.filter(x => x < 0n), x => -x), ok = td1 === tc && dev === cre;
    const L = [], ult = C.reduce((a, c, i) => 'APL'.includes(c.tipo) ? i : a, -1);
    const extra = () => ra ? L.push(lin('g2', ['<td class="cod"></td>', '<td style="padding-left:24px">Resultado de anos anteriores</td>', td(dc(ra), 1), td('—', 1), td('—', 1), td(dc(ra), 1)])) : 0;
    if (ult < 0) extra();
    C.forEach((c, i) => { if (c.nivel <= rlNiv) L.push(lin(c.nivel === 1 ? 'g1' : !c.analitica && c.nivel < rlNiv ? 'g2' : '', [`<td class="cod">${e(c.codigo)}</td>`, `<td style="padding-left:${12 + (c.nivel - 1) * 12}px">${c.analitica ? `<button type="button" class="rl-lk" data-rlz="${c.id}">${e(c.nome)}</button>` : e(c.nome)}</td>`, td(dc(centT(c.ini)), 1), td(numD(centT(c.deb)), 1), td(numD(centT(c.cre)), 1), td(dc(centT(c.fim)), 1)])); if (i === ult) extra(); });
    L.push(lin('tt', [td(''), td('Total do período'), td('', 1), td(numD(td1), 1), td(numD(tc), 1), td('', 1)]));
    const N = [`${ok ? 'Débitos e créditos conferem.' : '<b class="neg">Débitos e créditos não conferem. Avise o suporte.</b>'} Saldos devedores ${numD(dev)} e credores ${numD(cre)}.`, 'D = saldo devedor, C = saldo credor. Os saldos iniciais da data de corte entram em "Saldo anterior". Receitas e despesas recomeçam em janeiro.'];
    return { R, vz: !C.length, notas: [...N, 'Toque numa conta para abrir o razão dela (em "Todas as contas").', ...previa(R)], notasImp: [...N, ...previa(R)], ass: ['Tesoureiro(a)', 'Contador(a) · CRC'],
      h: () => tab([['Código', 'cod'], ['Conta'], ['Saldo anterior', 'n'], ['Débitos', 'n'], ['Créditos', 'n'], ['Saldo atual', 'n']], L) };
  };

  REL.razao = async (de, ate) => {
    const P = (await plano()).filter(p => p.analitica && p.mov);
    if (!P.length) return { vz: true, notas: [] };
    if (!P.some(p => p.id === conta)) conta = (P.find(p => p.caixa) || P[0]).id;
    const R = await pega('fin_rel_razao', { p_plano: conta, p_fundo: null, ...per(de, ate) }), L = R.itens, i0 = centT(R.ini), fim = i0 + centT(R.deb) - centT(R.cre), uni = X.multi && !unidF;
    return { R, vz: false, sub: e(R.conta) + ' · ' + perTxt(de, ate), contas: P, notas: ['Os dízimos de cada culto saem somados. Os nomes ficam só em Culto, Dízimos por pessoa.', ...previa(R)], notasImp: previa(R),
      h: tudo => { let s = i0; const n = tudo ? L.length : lim;
        return tab([['Data'], ['Nº', 'n nn'], ['Histórico', 'hi'], ['Contrapartida'], ['Débito', 'n'], ['Crédito', 'n'], ['Saldo', 'n']], [lin('sa', [td(dBR(de)), td(''), td('Saldo anterior'), td(''), td(''), td(''), td(dc(i0), 1)]),
          ...L.slice(0, n).map(x => { const d = centT(x.d), c = centT(x.c); s += d - c; const ob = [x.f, uni && x.u ? nomeU(x.u) : ''].filter(Boolean).join(' · ');
            return lin('', [td(dBR(x.data)), td(x.n, 1), td(e(x.h) + (ob ? ` <small class="mut">${e(ob)}</small>` : '')), td(e(x.ct)), td(d ? numD(d) : '', 1), td(c ? numD(c) : '', 1), td(dc(s), 1)]); }),
          lin('tt', [td(''), td(''), td('Total do período'), td(''), td(numD(centT(R.deb)), 1), td(numD(centT(R.cre)), 1), td(dc(fim), 1)])]) + (tudo ? '' : mais(L.length)) + corte(R); } };
  };

  REL.diario = async (de, ate) => {
    const R = await diario(de, ate), L = R.itens, t = numD(centT(R.soma)), uni = X.multi && !unidF, lv = livro || Math.max(1, +de.slice(0, 4) - +E.data_corte.slice(0, 4) + 1), cn = R.cnpj || R.cnpj_sede;
    const termo = x => `<div class="rl-termo"><h3>Termo de ${x}</h3><p>Este livro Diário nº ${lv} ${x === 'abertura' ? 'serve' : 'serviu'} para a escrituração de ${e(R.igreja)}${R.unidade ? ', ' + e(R.unidade) : ''}${cn ? ', CNPJ ' + cnpjF(cn) : ''}, no período de ${dBR(de)} a ${dBR(ate)}, com ${R.total} lançamento(s), do nº ${R.n1} ao nº ${R.n2}.</p></div>`;
    return { R, vz: !L.length, lv, notas: ['Na impressão sai completo, com as folhas numeradas. Lançamento estornado continua aparecendo, e o estorno também.', 'Os dízimos de cada culto saem somados, sem nomes.', ...previa(R)], notasImp: previa(R), ass: ['Presidente', 'Contador(a) · CRC'],
      h: tudo => (termos ? termo('abertura') : '') + tab([['Data'], ['Nº', 'n nn'], ['Conta e histórico', 'hi'], ['Débito', 'n'], ['Crédito', 'n']], [...L.slice(0, tudo ? L.length : lim).flatMap(l => [
          lin('g2', [td(dBR(l.data)), td(l.n, 1), `<td colspan="3">${e(l.h)}${uni && l.u ? ` <small class="mut">${e(nomeU(l.u))}</small>` : ''}${l.est ? ` <small class="mut">estornado pelo nº ${l.est}</small>` : ''}</td>`]),
          ...l.p.map(p => { const d = centT(p.d), c = centT(p.k); return lin('pt', [td(''), td(''), `<td style="padding-left:${d ? 12 : 32}px">${e(p.n)} <small class="mut">${e(p.c)}</small></td>`, td(d ? numD(d) : '', 1), td(c ? numD(c) : '', 1)]); })]),
        lin('tt', [td(''), td(''), td(`Total de ${R.total} lançamento(s)`), td(t, 1), td(t, 1)])]) + (tudo ? '' : mais(L.length)) + (termos ? termo('encerramento') : '') };
  };

  // ---------- CSV (; e vírgula nos centavos, com BOM: abre direto no Excel em português) ----------
  const cel = v => { v = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' '); if (/^[=+\-@]/.test(v) && !/^-?\d+(,\d+)?$/.test(v)) v = "'" + v; return /[;"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; // ' evita que o Excel execute uma fórmula
  const vc = t => String(t).replace('.', ','), vz0 = t => +t ? vc(t) : '';
  const fimT = c => { const s = c < 0n ? '-' : '', a = c < 0n ? -c : c; return s + (a / 100n) + ',' + String(a % 100n).padStart(2, '0'); };
  const CSV = {
    lanc: ['Lançamentos', 'Uma linha para cada débito ou crédito', async (de, ate) => { const R = await diario(de, ate);
      return [['Data', 'Numero', 'Unidade', 'Conta', 'Conta contadora', 'Nome da conta', 'Fundo', 'Debito', 'Credito', 'Historico'], ...R.itens.flatMap(l => l.p.map(p => [dBR(l.data), l.n, l.u ? nomeU(l.u) : 'Igreja toda', p.c, p.x, p.n, p.f, vz0(p.d), vz0(p.k), l.h]))]; }],
    balc: ['Balancete', 'Saldo e movimento de cada conta', async (de, ate) => { const R = await pega('fin_rel_contas', per(de, ate)), ra = centT(R.res_ant);
      return [['Conta', 'Conta contadora', 'Nome', 'Saldo anterior', 'Debitos', 'Creditos', 'Saldo atual'], ...R.contas.filter(c => c.analitica).map(c => [c.codigo, c.ext, c.nome, vc(c.ini), vc(c.deb), vc(c.cre), vc(c.fim)]), ...(ra ? [['', '', 'Resultado de anos anteriores', fimT(ra), '0,00', '0,00', fimT(ra)]] : [])]; }],
    plano: ['Plano de contas', 'Com o código usado pela contadora', async () => [['Conta', 'Conta contadora', 'Nome', 'Tipo', 'Natureza', 'Aceita lancamento', 'Ativa'], ...(await plano()).map(p => [p.codigo, p.codigo_ext, p.nome, p.tipo, p.natureza, p.analitica ? 'Sim' : 'Nao', p.ativo ? 'Sim' : 'Nao'])]] };
  REL.csv = async (de, ate) => {
    const M = await CSV[csv][2](de, ate);
    return { M, sub: csv === 'plano' ? 'Plano atual' : perTxt(de, ate), notas: [`${M.length - 1} linha(s). Separado por ponto e vírgula; abre direto no Excel.`, csv === 'balc' ? 'Saldo positivo = devedor, negativo = credor.' : '', csv === 'lanc' ? 'Sem nome de dizimistas: os dízimos de cada culto saem somados. O nome do fornecedor aparece no histórico das contas a pagar.' : '', '"Conta contadora" é o código que você grava em Cadastros, Plano de contas.'].filter(Boolean),
      h: () => `<div class="rl-csv" role="group" aria-label="O que exportar">${Object.entries(CSV).map(([k, x]) => `<button type="button" aria-pressed="${csv === k}" class="${csv === k ? 'on' : ''}" data-rlc="${k}"><b>${x[0]}</b><span>${x[1]}</span></button>`).join('')}</div>
        ${M.length > 1 ? `<h3 class="rl-h3">Primeiras linhas do arquivo</h3>${tab(M[0].map(x => [x]), M.slice(1, 9).map(r => lin('', r.map(v => td(e(v))))), 'largo')}` : nadaH()}` };
  };
  function baixar(M, de, ate) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + M.map(r => r.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = { lanc: 'lancamentos', balc: 'balancete', plano: 'plano_de_contas' }[csv] + (csv === 'plano' ? '' : `_${de}_a_${ate}`) + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------- impressão dos relatórios novos ----------
  function imprimirRel(D, titulo, subt) {
    const st = `<style>@page{size:A4${D.larg ? ' landscape' : ''};margin:14mm;@bottom-right{content:"Folha " counter(page);font:10px sans-serif}}@media print{body{margin:0}}
      .cab{border-bottom:2px solid #17233E;padding-bottom:8px;margin-bottom:6px}.cab h1{margin:0}.cab p{margin:2px 0 0}h2{font-size:17px;margin:10px 0 0}.sb{margin:0 0 8px;color:#555}
      table{font-size:${D.larg ? 10 : 12}px}thead{display:table-header-group}tr{break-inside:avoid}th,td{padding:${D.larg ? '3px 4px' : '4px 6px'}}th.n{text-align:right}.n{font-variant-numeric:tabular-nums}.cod{white-space:nowrap;color:#555}.rc{padding-left:24px}
      .g1 td{font-weight:700;text-transform:uppercase;padding-top:10px}.g2 td{font-weight:600}.pt td{border:0;padding:1px 6px}.tt td{font-weight:700;border-top:2px solid #17233E;border-bottom:2px solid #17233E}small{color:#555;font-weight:400}
      .rl-lk{display:inline!important;border:0;background:none;padding:0;font:inherit;color:inherit;text-align:left}.rl-mais{display:none}.rl-res{display:flex;border:1px solid #ccd3e0;margin:8px 0}.rl-res div{flex:1;padding:8px 12px}.rl-res span{display:block;font-size:12px;color:#555}.rl-res b{font-size:16px}
      .rl-termo{border:1px solid #ccd3e0;padding:8px 12px;margin:10px 0;break-inside:avoid}.rl-termo h3{margin:0 0 4px}.rl-termo p{margin:0}.pill{font-size:11px;color:#555;white-space:nowrap}.nota{font-size:12px;color:#444;margin:4px 0}.ass{break-inside:avoid}
      .fin-barras{display:flex;align-items:flex-end;gap:10px;height:130px}.fin-bm{flex:1;display:flex;flex-direction:column;align-items:center;height:100%}.fin-bb{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:3px}.fin-bb i{width:40%;max-width:20px}
      .fin-bm small{font-size:11px}i.ok{background:#159B70}i.sai{background:#C0392B}.fin-leg{font-size:12px}.fin-leg span{margin-right:14px}.fin-leg i{display:inline-block;width:9px;height:9px;margin-right:5px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>`;
    imprimir(`${titulo} · ${subt}`, `${st}${cabecalho(D.R)}<h2>${titulo}</h2><p class="sb">${subt}</p>${D.h(true)}${(D.notasImp || D.notas).map(n => `<p class="nota">${n}</p>`).join('')}${D.ass ? `<div class="ass">${D.ass.map(a => `<span>${a}</span>`).join('')}</div>` : ''}`);
  }

  // ---------- tela ----------
  async function tela(kit) {
    K = kit; ({ X, E, rpc, e, ic, brlC, cent, dBR, plano, vazio, corpo, erro, cnpjF, imprimir, nomeU, unidF } = kit); guarda = {}; lim = 60; if (!ano) ano = +E.hoje.slice(0, 4);
    await pinta();
  }
  async function pinta(foco) {
    const minha = ++vez, [de, ate] = rlDatas(), it = ITEM[rel], eMes = rel === 'mes', uTx = unidF ? nomeU(unidF) : 'Igreja toda';
    const c = corpo(`<div class="rl-lay"><nav class="rl-menu" aria-label="Relatórios">${MENU.map(([g, L]) => `<p>${g}</p>${L.map(x => `<button type="button" data-rl="${x[0]}" class="${rel === x[0] ? 'on' : ''}" ${rel === x[0] ? 'aria-current="true"' : ''}>${x[1]}</button>`).join('')}`).join('')}</nav>
      <label class="rl-cel">Relatório<select id="rlCel">${MENU.map(([g, L]) => `<optgroup label="${g}">${L.map(x => `<option value="${x[0]}" ${rel === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <section class="rl-sec"><div class="rl-tit"><h2>${it[1]}</h2><p id="rlSub">${it[2]}</p></div><div class="fn-rlf" id="rlFil"></div><div id="rlCorpo" aria-live="polite"><p class="mut">Carregando…</p></div></section></div>`);
    if (!c) return;
    const troca = r => { rel = r; lim = 60; pinta(); };
    c.querySelectorAll('[data-rl]').forEach(b => b.onclick = () => troca(b.dataset.rl)); $('rlCel').onchange = () => troca($('rlCel').value);
    const PER = [['ano', 'Este ano até hoje'], ['anoant', 'Ano passado'], ['mes', 'Este mês'], ['mesant', 'Mês passado'], ['pers', 'Outro período']], anos = []; for (let y = +E.hoje.slice(0, 4); y >= +E.data_corte.slice(0, 4); y--) anos.push([y, y]);
    const NIV = [[2, 'Resumido'], [3, 'Padrão'], [9, 'Todas as contas']];
    const filtros = D => { // contas só depois de carregar (razão)
      $('rlFil').innerHTML = `${eMes ? sel('rlAno', 'cal', 'Ano', anos, ano) : rel === 'csv' && csv === 'plano' ? '' : sel('rlPer', 'cal', 'Período', PER, rlPer)}
        ${!eMes && rlPer === 'pers' && !(rel === 'csv' && csv === 'plano') ? `<span class="fn-rld"><input type="date" id="rlDe" value="${de}" max="${E.hoje}" aria-label="De"><span class="mut">a</span><input type="date" id="rlAte" value="${ate}" max="${E.hoje}" aria-label="Até"></span>` : ''}
        ${['bal', 'dsp', 'balc'].includes(rel) ? sel('rlNiv', 'lista', 'Detalhe', NIV, rlNiv) : ''}${rel === 'prest' ? sel('rlDetP', 'lista', 'Detalhe', [['grupo', 'Saídas por grupo'], ['conta', 'Saídas por conta']], detP) : ''}${eMes ? sel('rlDet', 'lista', 'Detalhe', [['tot', 'Só totais'], ['conta', 'Por conta']], det) : ''}
        ${rel === 'razao' && D && D.contas ? sel('rlCta', 'lista', 'Conta', D.contas.map(p => [p.id, p.codigo + ' ' + p.nome]), conta) : ''}
        ${rel === 'diario' ? `<label class="rl-chk"><input type="checkbox" id="rlTm" ${termos ? 'checked' : ''}> Termos de abertura e encerramento</label>${termos && D && D.lv ? `<label class="rl-chk">Livro nº <input type="number" id="rlLv" min="1" max="999" value="${D.lv}"></label>` : ''}` : ''}
        <span class="fn-sp"></span>${rel === 'csv' ? `<button type="button" class="btn pri" id="rlBx" ${D && D.M.length > 1 ? '' : 'disabled'}>${ic('desce')} Baixar CSV</button>` : `<button type="button" class="btn" id="rlImp" ${D && !D.vz ? '' : 'disabled'}>${ic('impr')} Imprimir ou PDF</button>`}`;
      const v = (id, f) => { const x = $(id); if (x) x.onchange = () => { f(x); lim = 60; pinta(id); }; };
      v('rlPer', x => { rlPer = x.value; if (rlPer === 'pers') { rlDe = de; rlAte = ate; } }); v('rlAno', x => { ano = +x.value; }); v('rlNiv', x => { rlNiv = +x.value; }); v('rlDet', x => { det = x.value; }); v('rlDetP', x => { detP = x.value; }); v('rlCta', x => { conta = x.value; });
      v('rlTm', x => { termos = x.checked; }); v('rlLv', x => { livro = Math.min(999, Math.max(1, parseInt(x.value, 10) || 1)); });
      if ($('rlDe')) [$('rlDe'), $('rlAte')].forEach(i => i.onchange = () => { if ($('rlDe').value && $('rlAte').value) { rlDe = $('rlDe').value; rlAte = $('rlAte').value; pinta(i.id); } });
    };
    filtros(null); const rc = $('rlCorpo');
    let D; try { D = await REL[rel](de, ate); }
    catch (er) { if (minha === vez && rc.isConnected) rc.innerHTML = `<p class="erro">${faltaSql(er) ? `Rode o supabase/${/fin_demonstracoes/.test(er.message) ? '52_fin_relatorios' : '57_relatorios_inicio'}.sql no Supabase.` : e(erro(er))}</p>`; return; }
    if (minha !== vez || !rc.isConnected) return; // trocou de relatório ou de tela enquanto carregava
    filtros(D); const subt = `${e(uTx)} · ${D.sub || perTxt(de, ate)}`; $('rlSub').innerHTML = rel === 'csv' ? subt : `${it[2]} · ${subt}`;
    const mostra = () => {
      rc.innerHTML = D.vz ? nadaH() : D.h(false) + (D.notas.length ? `<div class="fn-rln">${D.notas.map(n => `<p>${n}</p>`).join('')}</div>` : '');
      if ($('rlMais')) $('rlMais').onclick = () => { lim += 200; mostra(); };
      rc.querySelectorAll('[data-rlf]').forEach(b => b.onclick = () => { fundoId = fundoId === b.dataset.rlf ? '' : b.dataset.rlf; lim = 60; pinta(); });
      rc.querySelectorAll('[data-rlz]').forEach(b => b.onclick = () => { conta = b.dataset.rlz; troca('razao'); scrollTo(0, 0); });
      rc.querySelectorAll('[data-rlc]').forEach(b => b.onclick = () => { csv = b.dataset.rlc; pinta(); });
    };
    mostra();
    if ($('rlImp')) $('rlImp').onclick = () => D.imp ? D.imp() : imprimirRel(D, it[1], subt);
    if ($('rlBx')) $('rlBx').onclick = () => baixar(D.M, de, ate);
    if (foco && $(foco)) $(foco).focus();
  }
  window.GID_REL = { tela, _t: { cel } };
})();
