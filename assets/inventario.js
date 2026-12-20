// Gideão 1.77 · Inventário (patrimônio por setor, empréstimo entre setores, conferência do ano e etiquetas com QR)
// Baixado só por quem abre a aba (admin.js → abrirInv). O banco (SQL 59) confere tudo de novo: setor, área, valor e igreja.
(() => {
  'use strict';
  const EST = { novo: ['Novo', 'ok'], bom: ['Bom', 'ok'], reparo: ['Precisa de reparo', 'am'], quebrado: ['Quebrado', 'vm'] };
  const BAIXA = { quebrou: 'Quebrou', doado: 'Doado', perdido: 'Perdido', vendido: 'Vendido', outro: 'Outro motivo' };
  const EMP = { pedido: 'Pedido', aprovado: 'Aprovado, falta entregar', entregue: 'Emprestado', devolvido: 'Devolvido', recusado: 'Recusado', cancelado: 'Cancelado' };
  const ic = (i, c) => `<span class="tt-ic${c ? ' ' + c : ''}" data-i="${i}" aria-hidden="true"></span>`;
  const $ = id => document.getElementById(id);
  let K, D = null, box = null, fichaId = null;
  const S = { aba: 'itens', setor: '', est: '', uni: '', q: '', vis: 'cartoes' };
  try { S.vis = localStorage.getItem('gid-inv-vis') || 'cartoes'; } catch (e) {}
  const fotos = new Map();

  // ---------- ajudantes ----------
  const esc = s => K.esc(s);
  const dBR = d => d ? new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const dCurto = d => d ? new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
  const quando = t => t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const cent = s => { if (s == null || s === '') return 0n; const [a, b = ''] = String(s).split('.'); return BigInt(a) * 100n + BigInt((b + '00').slice(0, 2)); };
  const brl = c => (Number(c) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const setor = id => (D.setores.find(s => s.id === id) || {});
  const sNome = id => setor(id).nome || '—';
  const atrasado = e => e && e.status === 'entregue' && e.prazo < D.hoje;
  const ativos = () => D.itens.filter(x => x.situacao === 'ativo');
  const meusSetores = () => D.setores.filter(s => s.ativo && (D.geral || D.resp.includes(s.id)));
  const urlItem = id => new URL('admin.html?aba=inventario&i=' + id, location.href).href;
  const chip = (t, c) => `<span class="iv-chip ${c || ''}">${t}</span>`;
  const estChip = x => chip(EST[x.estado][0], EST[x.estado][1]);
  function sitChip(x) {
    if (x.situacao === 'baixado') return chip('Baixado · ' + (BAIXA[x.baixa_motivo] || ''), 'vm');
    const e = x.emp; if (!e) return '';
    if (e.status === 'entregue') return chip(`Com: ${esc(e.para_nome)} até ${dCurto(e.prazo)}`, atrasado(e) ? 'vm' : 'az');
    return chip(e.status === 'pedido' ? 'Pedido por ' + esc(e.para_nome) : 'Separado para ' + esc(e.para_nome), 'am');
  }
  const erroTx = e => (e && (e.message || e.details)) || 'Tente de novo.';
  async function rpc(f, a) { const { data, error } = await K.sb.rpc(f, a || {}); if (error) throw error; return data; }
  async function acao(f, a, ok) { try { const r = await rpc(f, a); if (ok) BS.aviso(ok); return r === undefined ? true : r ?? true; } catch (e) { BS.alerta(erroTx(e)); return false; } }
  async function urlFoto(p) { if (!p) return null; if (!fotos.has(p)) fotos.set(p, BS.urlDe('inv-fotos', p)); return fotos.get(p); }
  function pintarFotos(raiz) { (raiz || document).querySelectorAll('[data-ivfoto]').forEach(async el => { const u = await urlFoto(el.dataset.ivfoto); if (u) { el.style.backgroundImage = `url("${u}")`; el.classList.add('tem'); } }); }
  const thumb = (x, c) => `<span class="iv-th ${c || ''}" ${x.foto ? `data-ivfoto="${esc(x.foto)}"` : ''}>${x.foto ? '' : ic('box')}</span>`;

  // ---------- abrir e carregar ----------
  async function abrir(b, ctx) {
    K = ctx; box = b; if (ctx.sub) { S.aba = ctx.sub; ctx.sub = null; }
    box.innerHTML = BS.cab('box', 'Inventário', 'Patrimônio da igreja por setor') + BS.esq('cartoes');
    const ok = await carregar(); if (!ok) return;
    const i = new URLSearchParams(location.search).get('i');
    if (i) { const u = new URL(location.href); u.searchParams.delete('i'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); ficha(i); }
  }
  async function carregar() {
    try { D = await rpc('inv_dados'); }
    catch (e) {
      if (!box.isConnected) return false;
      box.innerHTML = BS.cab('box', 'Inventário', '') + (e.code === 'PGRST202' ? '<p class="erro">Rode o 59_inventario.sql no Supabase.</p>' : /Acesso negado/.test(e.message || '') ? '<p class="mut">Você não tem acesso ao inventário.</p>' : `<p class="erro">Não foi possível carregar: ${esc(erroTx(e))}</p>`);
      return false;
    }
    if (!box.isConnected) return false;
    D.resp = D.resp || []; pintar(); return true;
  }
  const recarregar = async () => { await carregar(); if (fichaId && !$('modal').classList.contains('oculto') && $('ivFicha')) ficha(fichaId); };

  // ---------- tela ----------
  function pintar() {
    if (!D.preparado) {
      box.innerHTML = BS.cab('box', 'Inventário', 'Patrimônio da igreja por setor') + `<section class="card iv-vz">${ic('box')}<h2>Comece o inventário</h2>
        <p class="mut">O sistema cria o setor fixo <b>Igreja (patrimônio geral)</b>. Depois você cria os setores dos ministérios (Kids, Mídia, Células…) e escolhe os responsáveis.</p>
        ${D.total ? '<button type="button" class="btn pri" id="ivPrep">Preparar o inventário</button>' : '<p class="mut">Peça a um administrador para preparar o inventário.</p>'}</section>`;
      if ($('ivPrep')) $('ivPrep').onclick = async () => { if (await acao('inv_preparar', {}, 'Inventário pronto')) { await carregar(); S.aba = 'setores'; pintar(); } };
      return;
    }
    const pode = D.geral || D.resp.length, abas = [['itens', 'Itens'], ['emp', 'Empréstimos'], ['man', 'Manutenção e baixas'], ['eti', 'Etiquetas'], ...(D.total ? [['setores', 'Setores']] : [])];
    if (!abas.some(a => a[0] === S.aba)) S.aba = 'itens';
    const nEmp = D.emprestimos.filter(e => (e.status === 'pedido' && e.gere) || atrasado(e)).length;
    box.innerHTML = BS.cab('box', 'Inventário', 'Patrimônio da igreja por setor', { ajuda: 'Cada item tem um código (PAT-0001) e uma etiqueta com QR. O responsável de cada setor cuida dos itens dele. Empréstimo é só entre setores: o setor dono aprova, entrega e recebe de volta lendo o QR. Uma vez por ano, use o Modo conferência para ler as etiquetas e conferir o que existe.',
        ac: `<button type="button" class="btn" id="ivConf">${ic('camera')} Modo conferência</button>${pode ? `<button type="button" class="btn pri" id="ivNovo">${ic('plus')} Novo item</button>` : ''}` })
      + `<div class="iv-busca"><input type="search" id="ivQ" placeholder="Buscar por nome, código, local ou série" value="${esc(S.q)}" autocomplete="off"></div>
      ${kpis()}${confSetores()}
      <div class="iv-seg iv-tabs" role="tablist">${abas.map(([k, t]) => `<button type="button" class="${S.aba === k ? 'on' : ''}" data-ivaba="${k}">${t}${k === 'emp' && nEmp ? ` <b class="iv-bd">${nEmp}</b>` : ''}</button>`).join('')}</div>
      <div id="ivCorpo"></div>`;
    $('ivConf').onclick = modoConf;
    if ($('ivNovo')) $('ivNovo').onclick = () => form(null);
    $('ivQ').oninput = e => { S.q = e.target.value; if (S.aba !== 'itens') { S.aba = 'itens'; pintar(); $('ivQ').focus(); } else corpo(); };
    box.querySelectorAll('[data-ivaba]').forEach(b => b.onclick = () => { S.aba = b.dataset.ivaba; pintar(); });
    box.querySelectorAll('[data-ivset]').forEach(b => b.onclick = () => { S.setor = S.setor === b.dataset.ivset ? '' : b.dataset.ivset; S.aba = 'itens'; pintar(); });
    box.querySelectorAll('[data-ivk]').forEach(b => b.onclick = () => { const k = b.dataset.ivk; if (k === 'emp') S.aba = 'emp'; else if (k === 'man') S.aba = 'man'; else { S.aba = 'itens'; S.est = k === 'conf' ? 'naoconf' : ''; } pintar(); });
    corpo();
  }
  function kpis() {
    const at = ativos(), conf = at.filter(x => x.conferido).length, emp = at.filter(x => x.emp && x.emp.status === 'entregue'), atr = emp.filter(x => atrasado(x.emp)).length;
    const rep = at.filter(x => x.estado === 'reparo' || x.estado === 'quebrado').length;
    const tot = at.reduce((s, x) => s + cent(x.valor), 0n), semV = at.filter(x => x.valor == null).length;
    const k = (id, i, n, t, s, c) => `<button type="button" class="iv-kpi ${c || ''}" data-ivk="${id}"><i class="iv-ki">${ic(i)}</i><span><b>${n}</b><em>${t}</em><small>${s}</small></span></button>`;
    return `<div class="iv-kpis">${k('conf', 'box', at.length, at.length === 1 ? 'item' : 'itens', `${conf} conferido${conf === 1 ? '' : 's'} em ${D.ano}`)}
      ${k('valor', 'wallet', D.valor ? brl(tot) : 'oculto', 'valor', D.valor ? (semV ? semV + ' sem valor' : 'de compra, somado') : 'só admin e tesouraria')}
      ${k('emp', 'repeat', emp.length, emp.length === 1 ? 'emprestado' : 'emprestados', atr ? atr + ' atrasado' + (atr > 1 ? 's' : '') : 'nenhum atrasado', atr ? 'vm' : '')}
      ${k('man', 'alert', rep, 'para reparo', 'precisam de conserto', rep ? 'am' : '')}</div>`;
  }
  function confSetores() {
    const at = ativos(), L = D.setores.map(s => { const it = at.filter(x => x.setor_id === s.id); return { s, n: it.length, c: it.filter(x => x.conferido).length }; }).filter(x => x.n);
    if (!L.length) return '';
    return `<section class="card iv-cs"><h3>Conferência de ${D.ano} por setor</h3><div class="iv-csl">${L.map(({ s, n, c }) => { const p = Math.round(c * 100 / n);
      return `<button type="button" class="iv-csi ${S.setor === s.id ? 'at' : ''} ${p === 100 ? 'ok' : ''}" data-ivset="${s.id}"><span class="t"><b>${esc(s.nome)}</b><em>${p === 100 ? 'Conferido' : c + ' de ' + n}</em></span><span class="iv-bar"><i style="width:${p}%"></i></span></button>`; }).join('')}</div></section>`;
  }
  function corpo() {
    const c = $('ivCorpo'); if (!c) return;
    ({ itens: telaItens, emp: telaEmp, man: telaMan, eti: telaEti, setores: telaSetores })[S.aba](c);
    pintarFotos(c);
  }

  // ---------- Itens ----------
  function filtrar(lista) {
    const q = BS.norm(S.q || '');
    return lista.filter(x => (!S.setor || x.setor_id === S.setor) && (!S.uni || x.unidade_id === S.uni)
      && (!S.est || (S.est === 'emp' ? x.emp && x.emp.status === 'entregue' : S.est === 'naoconf' ? !x.conferido : S.est === 'bom' ? ['novo', 'bom'].includes(x.estado) : x.estado === S.est))
      && (!q || BS.norm([x.nome, x.codigo, x.local, x.serie, x.marca, x.categoria, sNome(x.setor_id)].join(' ')).includes(q)));
  }
  function telaItens(c) {
    const L = filtrar(ativos()), setCom = D.setores.filter(s => ativos().some(x => x.setor_id === s.id));
    const uni = K.multi ? `<select id="ivUni"><option value="">Todas as unidades</option>${K.unidades.filter(u => u.ativo !== false).map(u => `<option value="${u.id}" ${S.uni === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>` : '';
    c.innerHTML = `<div class="iv-fil"><select id="ivSet"><option value="">Todos os setores</option>${setCom.map(s => `<option value="${s.id}" ${S.setor === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>
        <select id="ivEst"><option value="">Qualquer situação</option>${[['bom', 'Novo ou bom'], ['reparo', 'Precisa de reparo'], ['quebrado', 'Quebrado'], ['emp', 'Emprestados'], ['naoconf', `Não conferidos em ${D.ano}`]].map(([k, t]) => `<option value="${k}" ${S.est === k ? 'selected' : ''}>${t}</option>`).join('')}</select>${uni}
        <div class="iv-seg iv-vis"><button type="button" class="${S.vis === 'cartoes' ? 'on' : ''}" data-ivvis="cartoes">Cartões</button><button type="button" class="${S.vis === 'lista' ? 'on' : ''}" data-ivvis="lista">Lista</button></div></div>
      ${!L.length ? `<div class="iv-vz card">${ic('box')}<p class="mut">${ativos().length ? 'Nenhum item com esse filtro.' : 'Nenhum item cadastrado ainda.'}</p></div>`
        : S.vis === 'lista' ? `<div class="card iv-tab"><table><thead><tr><th>Código</th><th>Item</th><th>Setor</th><th>Local</th><th>Estado</th><th>Situação</th>${D.valor ? '<th class="r">Valor</th>' : ''}</tr></thead><tbody>
            ${L.map(x => `<tr data-ivit="${x.id}"><td><b>${x.codigo}</b></td><td>${esc(x.nome)}${x.quantidade > 1 ? ` <span class="mut">×${x.quantidade}</span>` : ''}</td><td>${esc(sNome(x.setor_id))}</td><td>${esc(x.local || '')}</td><td>${estChip(x)}</td><td>${sitChip(x)}${x.conferido ? chip('Conferido', 'ok') : ''}</td>${D.valor ? `<td class="r">${x.valor ? brl(cent(x.valor)) : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`
        : `<div class="iv-grid">${L.map(cartao).join('')}</div>`}`;
    $('ivSet').onchange = e => { S.setor = e.target.value; pintar(); };
    $('ivEst').onchange = e => { S.est = e.target.value; corpo(); };
    if ($('ivUni')) $('ivUni').onchange = e => { S.uni = e.target.value; corpo(); };
    c.querySelectorAll('[data-ivvis]').forEach(b => b.onclick = () => { S.vis = b.dataset.ivvis; try { localStorage.setItem('gid-inv-vis', S.vis); } catch (e) {} corpo(); });
    c.querySelectorAll('[data-ivit]').forEach(b => b.onclick = () => ficha(b.dataset.ivit));
  }
  const cartao = x => `<button type="button" class="iv-card" data-ivit="${x.id}">${thumb(x)}<span class="tx"><small>${x.codigo}${x.quantidade > 1 ? ' · ×' + x.quantidade : ''}</small><b>${esc(x.nome)}</b>
    <em>${esc(sNome(x.setor_id))}${x.local ? ' · ' + esc(x.local) : ''}</em><span class="ch">${estChip(x)}${sitChip(x)}${x.conferido ? chip(ic('check') + ' ' + D.ano, 'ok') : ''}</span></span></button>`;

  // ---------- ficha ----------
  async function ficha(id) {
    fichaId = id;
    let x; try { x = await rpc('inv_item_ver', { p_id: id }); } catch (e) { return BS.alerta(erroTx(e)); }
    const st = setor(x.setor_id), e = x.emp, cel = x.celula_id ? (D.celulas.find(c => c.id === x.celula_id) || {}).nome : '';
    const dado = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '';
    const bt = (k, t, c) => `<button type="button" class="btn peq ${c || ''}" data-iva="${k}">${t}</button>`;
    const B = [];
    if (x.situacao === 'ativo') {
      if (e && x.gere && e.status === 'pedido') B.push(bt('aprovar', 'Aprovar pedido', 'pri'), bt('recusar', 'Recusar'));
      if (e && x.gere && ['pedido', 'aprovado'].includes(e.status)) B.push(bt('entregar', 'Entregar', e.status === 'aprovado' ? 'pri' : ''));
      if (e && x.gere && e.status === 'entregue') B.push(bt('devolver', 'Receber de volta', 'pri'), bt('prazo', 'Mudar prazo'));
      if (e && e.meu && ['pedido', 'aprovado'].includes(e.status)) B.push(bt('cancelar', 'Cancelar pedido'));
      if (!e && x.pode_emprestar && D.pede && ['novo', 'bom'].includes(x.estado) && destinosDe(x).length) B.push(bt('emprestar', x.gere ? 'Emprestar' : 'Pedir emprestado'));
      if (x.confere) B.push(bt('conf', x.conferido ? 'Desfazer conferência' : 'Marcar conferido'));
      if (['reparo', 'quebrado'].includes(x.estado) && x.gere) B.push(bt('conserto', 'Consertado'));
      else if (x.confere || (e && e.meu && e.status === 'entregue')) B.push(bt('defeito', 'Reportar defeito'));
      if (x.gere) B.push(bt('editar', 'Editar'), bt('baixa', 'Dar baixa'));
    } else if (x.gere) B.push(bt('reativar', 'Reativar', 'pri'));
    if (x.gere) B.push(bt('excluir', 'Excluir', 'exc'));
    const tl = { criado: 'plus', editado: 'pencil', conferido: 'check', defeito: 'alert', reparo: 'check', baixa: 'trash', reativado: 'refresh', pedido: 'repeat', aprovado: 'check', recusado: 'x', emprestado: 'share', devolvido: 'download', cancelado: 'x', prazo: 'clock' };
    K.abrirModal(`<div class="iv-fi" id="ivFicha"><div class="iv-fh">${thumb(x, 'gr')}<div><small>${x.codigo}</small><h2>${esc(x.nome)}</h2><div class="ch">${estChip(x)}${sitChip(x)}${x.conferido ? chip('Conferido em ' + D.ano, 'ok') : chip('Não conferido em ' + D.ano)}</div></div></div>
      ${e && e.status === 'entregue' ? `<p class="iv-av ${atrasado(e) ? 'vm' : ''}">${ic(atrasado(e) ? 'alert' : 'repeat')} Com <b>${esc(e.para_nome)}</b> até ${dBR(e.prazo)}${e.retirou ? ' · retirou: ' + esc(e.retirou) : ''}${atrasado(e) ? ' · <b>atrasado</b>' : ''}</p>` : ''}
      ${x.situacao === 'baixado' ? `<p class="iv-av vm">${ic('trash')} Baixado em ${dBR(x.baixa_em)}: ${BAIXA[x.baixa_motivo] || ''}${x.baixa_obs ? ' · ' + esc(x.baixa_obs) : ''}</p>` : ''}
      <div class="iv-fc"><dl class="iv-dl">${dado('Setor', esc(st.nome || ''))}${dado('Célula', esc(cel || ''))}${K.multi && x.unidade_id ? dado('Unidade', esc(K.nomeUnid(x.unidade_id))) : ''}${dado('Local', esc(x.local || ''))}
        ${dado('Categoria', esc(x.categoria || ''))}${dado('Quantidade', x.quantidade > 1 ? x.quantidade : '')}${dado('Marca / modelo', esc(x.marca || ''))}${dado('Nº de série', esc(x.serie || ''))}
        ${dado('Valor', x.valor ? brl(cent(x.valor)) : x.valor_oculto ? 'oculto' : '')}${dado('Compra', dBR(x.data_compra))}${dado('Empréstimo', x.pode_emprestar ? 'Pode emprestar' : 'Não empresta')}${dado('Descrição', esc(x.descricao || ''))}</dl>
        <div class="iv-qr"><div id="ivQr" class="qr-box"></div><small>${x.codigo}</small><button type="button" class="btn peq" data-iva="etiqueta">${ic('printer')} Imprimir etiqueta</button></div></div>
      ${B.length ? `<div class="linha-acoes iv-ac">${B.join('')}</div>` : ''}
      <h3 class="iv-h3">Histórico</h3><ol class="iv-tl">${(x.historico || []).map(h => `<li><i class="iv-ti">${ic(tl[h.tipo] || 'dot')}</i><span><b>${esc(h.texto || h.tipo)}</b><small>${quando(h.em)}${h.por ? ' · ' + esc(h.por) : ''}</small></span></li>`).join('') || '<li class="mut">Sem histórico.</li>'}</ol>
      <div class="linha-acoes iv-pe"><button type="button" class="btn" data-fechar>Fechar</button></div></div>`);
    pintarFotos($('ivFicha'));
    BS.qrSvg(urlItem(x.id), 140).then(s => { if ($('ivQr')) $('ivQr').innerHTML = s; });
    $('ivFicha').querySelectorAll('[data-iva]').forEach(b => b.onclick = () => fichaAcao(b.dataset.iva, x));
  }
  async function fichaAcao(k, x) {
    const e = x.emp, id = x.id;
    const feito = async (r) => { if (r !== false) await recarregar(); };
    if (k === 'etiqueta') return etiquetas([x]);
    if (k === 'editar') return form(x);
    if (k === 'conf') return feito(await acao('inv_conferir', { p_item: id, p_sim: !x.conferido }, x.conferido ? 'Conferência desfeita' : 'Conferido'));
    if (k === 'defeito') { const r = await BS.janela({ t: 'Reportar defeito', ic: 'alert', p: x.codigo + ' · ' + x.nome, campos: [{ l: 'O que aconteceu?', area: 1, max: 250 }], sim: 'Enviar' }); if (!r) return;
      const q = await BS.confirmar('Ainda dá para usar?', { ic: 'alert', p: 'Se não dá para usar de jeito nenhum, marque como quebrado.', sim: 'Precisa de reparo', nao: 'Está quebrado' });
      return feito(await acao('inv_estado', { p_item: id, p_estado: q ? 'reparo' : 'quebrado', p_texto: r[0] }, 'Defeito registrado')); }
    if (k === 'conserto') { const t = await BS.perguntar('Consertado', { l: 'O que foi feito? (opcional)', max: 250 }, { sim: 'Marcar em bom estado' }); if (t === null) return;
      return feito(await acao('inv_estado', { p_item: id, p_estado: 'bom', p_texto: t }, 'Item em bom estado')); }
    if (k === 'baixa') return baixa(x);
    if (k === 'reativar') { if (!await BS.confirmar('Reativar este item?', { p: 'Ele volta para a lista do setor ' + sNome(x.setor_id) + '.', sim: 'Reativar' })) return; return feito(await acao('inv_reativar', { p_item: id }, 'Item reativado')); }
    if (k === 'excluir') {
      if (!await BS.excluir('Excluir ' + x.codigo + '?', 'Use só para cadastro errado: o item e o histórico somem. Para item que saiu da igreja, use "Dar baixa".')) return;
      const foto = await acao('inv_item_excluir', { p_id: id }, 'Item excluído'); if (foto === false) return;
      if (typeof foto === 'string' && foto) K.sb.storage.from('inv-fotos').remove([foto]).catch(() => {});
      K.fecharModal(); fichaId = null; return carregar();
    }
    if (k === 'emprestar') return emprestar(x);
    if (k === 'aprovar') return feito(await acao('inv_emp_responder', { p_id: e.id, p_aceitar: true, p_motivo: null }, 'Pedido aprovado'));
    if (k === 'recusar') { const t = await BS.perguntar('Recusar o pedido', { l: 'Motivo (o setor vai ver)', max: 200 }, { sim: 'Recusar' }); if (t === null) return;
      return feito(await acao('inv_emp_responder', { p_id: e.id, p_aceitar: false, p_motivo: t }, 'Pedido recusado')); }
    if (k === 'cancelar') { if (!await BS.confirmar('Cancelar este pedido?', { sim: 'Cancelar pedido', nao: 'Voltar' })) return; return feito(await acao('inv_emp_cancelar', { p_id: e.id }, 'Pedido cancelado')); }
    if (k === 'prazo') { const r = await dataJanela('Novo prazo de devolução', e.prazo); if (!r) return; return feito(await acao('inv_emp_prazo', { p_id: e.id, p_prazo: r }, 'Prazo alterado')); }
    if (k === 'entregar') return entregar(x, e, true);
    if (k === 'devolver') return devolver(x, e, true);
  }
  // data por um campo de data dentro do modal de apoio (o BS.janela só tem texto)
  function dataJanela(t, v) {
    return new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'jn';
      d.innerHTML = `<form class="in"><div class="ci">${ic('cal')}</div><h2>${esc(t)}</h2><div class="cp"><input type="date" id="ivDt" value="${v || D.hoje}" min="${D.hoje}" required></div><div class="bt"><button type="button" class="btn" data-n>Cancelar</button><button class="btn pri">Salvar</button></div></form>`;
      document.body.appendChild(d); let r = null;
      d.querySelector('form').onsubmit = ev => { ev.preventDefault(); r = d.querySelector('#ivDt').value || null; d.close(); };
      d.querySelector('[data-n]').onclick = () => d.close();
      d.addEventListener('keydown', ev => ev.stopPropagation()); d.addEventListener('close', () => { d.remove(); res(r); }); d.showModal();
    });
  }

  // ---------- cadastro ----------
  function form(x) {
    const novo = !x; x = x || { estado: 'bom', quantidade: 1, pode_emprestar: true, setor_id: S.setor && meusSetores().some(s => s.id === S.setor) ? S.setor : (meusSetores()[0] || {}).id };
    const sets = meusSetores(); if (!sets.length) return BS.avisar('Nenhum setor para cadastrar', { p: 'Peça ao administrador para criar o setor e colocar você como responsável.' });
    if (!novo && !sets.some(s => s.id === x.setor_id)) sets.unshift(setor(x.setor_id));
    const cats = [...new Set(D.itens.map(i => i.categoria).filter(Boolean))].sort();
    const opt = (l, v) => l.map(([k, t]) => `<option value="${k}" ${String(v ?? '') === String(k) ? 'selected' : ''}>${esc(t)}</option>`).join('');
    K.abrirModal(`<form class="iv-form" id="ivForm"><h2>${novo ? 'Novo item' : 'Editar ' + x.codigo}</h2>
      <label for="fNome">Nome do item *</label><input id="fNome" maxlength="120" required value="${esc(x.nome || '')}" placeholder="Ex.: Mesa de som Yamaha 16 canais">
      <div class="iv-2"><div><label for="fSet">Setor *</label><select id="fSet">${opt(sets.map(s => [s.id, s.nome]), x.setor_id)}</select></div>
        <div id="fCelW"><label for="fCel">Célula *</label><select id="fCel"><option value="">Escolha</option>${opt(D.celulas.map(c => [c.id, c.nome]), x.celula_id)}</select></div></div>
      <div class="iv-2">${K.multi && D.geral ? `<div><label for="fUni">Unidade</label><select id="fUni"><option value="">${K.unidGestor ? 'A minha' : 'Igreja toda'}</option>${opt(K.unidades.filter(u => u.ativo !== false).map(u => [u.id, u.nome]), x.unidade_id)}</select></div>` : ''}
        <div><label for="fLoc">Local</label><input id="fLoc" maxlength="80" value="${esc(x.local || '')}" placeholder="Ex.: Sala 2, armário azul"></div></div>
      <div class="iv-2"><div><label for="fCat">Categoria</label><input id="fCat" maxlength="60" list="fCats" value="${esc(x.categoria || '')}" placeholder="Som, mobília, cozinha…"><datalist id="fCats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div><label for="fEst">Estado</label><select id="fEst">${opt(Object.entries(EST).map(([k, v]) => [k, v[0]]), x.estado)}</select></div></div>
      <div class="iv-2"><div><label for="fQtd">Quantidade</label><input id="fQtd" type="number" min="1" max="100000" value="${x.quantidade || 1}"></div>
        ${D.valor ? `<div><label for="fVal">Valor de compra (R$)</label><input id="fVal" inputmode="decimal" value="${x.valor ? String(x.valor).replace('.', ',') : ''}" placeholder="0,00"></div>` : ''}</div>
      <div class="iv-2">${D.valor ? `<div><label for="fData">Data da compra</label><input id="fData" type="date" max="${D.hoje}" value="${x.data_compra || ''}"></div>` : ''}<div><label for="fMarca">Marca / modelo</label><input id="fMarca" maxlength="80" value="${esc(x.marca || '')}"></div></div>
      <label for="fSerie">Nº de série</label><input id="fSerie" maxlength="80" value="${esc(x.serie || '')}">
      <label for="fDesc">Descrição</label><textarea id="fDesc" maxlength="500" rows="2">${esc(x.descricao || '')}</textarea>
      <label class="iv-ck"><input type="checkbox" id="fEmp" ${x.pode_emprestar ? 'checked' : ''}> Pode ser emprestado a outros setores</label>
      <label for="fFoto">Foto</label><div class="iv-ft">${thumb(x)}<input type="file" id="fFoto" accept="image/*" capture="environment">${x.foto ? '<label class="iv-ck"><input type="checkbox" id="fTira"> Tirar a foto</label>' : ''}</div>
      ${!D.valor ? '<p class="mut iv-p">O valor fica oculto para você.</p>' : ''}
      <div class="linha-acoes iv-pe"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri" id="fOk">Salvar</button></div></form>`);
    pintarFotos($('ivForm'));
    const celVis = () => { $('fCelW').style.display = setor($('fSet').value).tipo === 'celulas' ? '' : 'none'; };
    $('fSet').onchange = celVis; celVis();
    $('ivForm').onsubmit = async ev => {
      ev.preventDefault();
      let val = null;
      if ($('fVal')) { val = $('fVal').value.trim().replace(/\s|R\$/g, ''); if (val.includes(',')) val = val.replace(/\./g, '').replace(',', '.');
        if (val && !/^\d{1,9}(\.\d{1,2})?$/.test(val)) return BS.alerta('Valor inválido. Ex.: 1500,00'); }
      const p = { nome: $('fNome').value, setor_id: $('fSet').value, celula_id: $('fCel').value, unidade_id: $('fUni') ? $('fUni').value : x.unidade_id || '', local: $('fLoc').value, categoria: $('fCat').value,
        estado: $('fEst').value, quantidade: $('fQtd').value, valor: val, data_compra: $('fData') ? $('fData').value : x.data_compra || '', marca: $('fMarca').value, serie: $('fSerie').value,
        descricao: $('fDesc').value, pode_emprestar: $('fEmp').checked };
      const bt = $('fOk'); bt.disabled = true;
      let r; try { r = await rpc('inv_item_salvar', { p_id: novo ? null : x.id, p }); } catch (e) { bt.disabled = false; return BS.alerta(erroTx(e)); }
      const arq = $('fFoto').files[0], tira = $('fTira') && $('fTira').checked;
      if (arq || tira) {
        try {
          let cam = null;
          if (arq) { const bl = await BS.redimensionar(arq, 1024, 'image/jpeg'); cam = `${K.eu.igreja_id}/${r.id}/${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}.jpg`;
            const up = await K.sb.storage.from('inv-fotos').upload(cam, bl, { contentType: 'image/jpeg' }); if (up.error) throw up.error; }
          const velha = await rpc('inv_item_foto', { p_id: r.id, p_caminho: cam });
          if (velha) { K.sb.storage.from('inv-fotos').remove([velha]).catch(() => {}); fotos.delete(velha); }
        } catch (e) { BS.alerta('O item foi salvo, mas a foto não: ' + erroTx(e)); }
      }
      BS.aviso(novo ? r.codigo + ' cadastrado' : 'Item salvo'); await carregar(); ficha(r.id);
    };
  }
  async function baixa(x) {
    const r = await new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'jn risco';
      d.innerHTML = `<form class="in"><div class="ci">${ic('trash')}</div><h2>Dar baixa em ${x.codigo}</h2><p>O item sai da lista e o histórico fica guardado.</p>
        <div class="cp"><label for="ivBm">Motivo</label><select id="ivBm">${Object.entries(BAIXA).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
        <div class="cp"><label for="ivBo">Observação (opcional)</label><input id="ivBo" maxlength="300"></div>
        <div class="bt"><button type="button" class="btn" data-n>Cancelar</button><button class="btn exc">Dar baixa</button></div></form>`;
      document.body.appendChild(d); let v = null;
      d.querySelector('form').onsubmit = ev => { ev.preventDefault(); v = [d.querySelector('#ivBm').value, d.querySelector('#ivBo').value]; d.close(); };
      d.querySelector('[data-n]').onclick = () => d.close();
      d.addEventListener('keydown', ev => ev.stopPropagation()); d.addEventListener('close', () => { d.remove(); res(v); }); d.showModal();
    });
    if (!r) return;
    if (await acao('inv_baixa', { p_item: x.id, p_motivo: r[0], p_obs: r[1] }, 'Baixa registrada') !== false) await recarregar();
  }

  // ---------- empréstimos ----------
  const destinosDe = x => D.setores.filter(s => s.ativo && s.id !== x.setor_id && (D.geral || D.resp.includes(s.id)));
  async function emprestar(x) {
    const destinos = destinosDe(x);
    if (!destinos.length) return BS.avisar('Nenhum setor para receber', { p: 'O pedido é feito em nome de um setor do qual você é responsável.' });
    const r = await new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'jn';
      d.innerHTML = `<form class="in"><div class="ci">${ic('repeat')}</div><h2>${x.gere ? 'Emprestar' : 'Pedir emprestado'}</h2><p>${esc(x.codigo + ' · ' + x.nome)} (setor ${esc(sNome(x.setor_id))})</p>
        <div class="cp"><label for="ivEp">Para o setor</label><select id="ivEp">${destinos.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join('')}</select></div>
        <div class="cp"><label for="ivEd">Devolver até</label><input type="date" id="ivEd" min="${D.hoje}" value="${D.hoje}" required></div>
        <div class="cp"><label for="ivEo">Para quê? (opcional)</label><input id="ivEo" maxlength="200" placeholder="Ex.: culto de jovens no sábado"></div>
        <div class="bt"><button type="button" class="btn" data-n>Cancelar</button><button class="btn pri">${x.gere ? 'Separar' : 'Pedir'}</button></div></form>`;
      document.body.appendChild(d); let v = null;
      d.querySelector('form').onsubmit = ev => { ev.preventDefault(); v = [d.querySelector('#ivEp').value, d.querySelector('#ivEd').value, d.querySelector('#ivEo').value]; d.close(); };
      d.querySelector('[data-n]').onclick = () => d.close();
      d.addEventListener('keydown', ev => ev.stopPropagation()); d.addEventListener('close', () => { d.remove(); res(v); }); d.showModal();
    });
    if (!r) return;
    if (await acao('inv_emp_pedir', { p_item: x.id, p_para: r[0], p_prazo: r[1], p_obs: r[2] }, x.gere ? 'Separado: falta entregar' : 'Pedido enviado ao setor ' + sNome(x.setor_id)) !== false) await recarregar();
  }
  // entregar e receber: lendo o QR da etiqueta (ou confirmando sem ler)
  function qrPasso(x, titulo, extra, botao, fim) {
    let parar = null, lido = false;
    const fechar = () => { if (parar) { parar(); parar = null; } };
    K.abrirModal(`<form class="iv-form" id="ivQf"><h2>${titulo}</h2><p class="mut">${esc(x.codigo + ' · ' + x.nome)}</p>
      <div class="iv-qrl" id="ivQrl"><button type="button" class="btn" id="ivQrb">${ic('camera')} Ler o QR da etiqueta</button><small class="mut">Confere se é o item certo</small></div>${extra}
      <div class="linha-acoes iv-pe"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri" id="ivQok">${botao} sem ler o QR</button></div></form>`);
    const ob = new MutationObserver(() => { if ($('modal').classList.contains('oculto') || !$('ivQf')) { fechar(); ob.disconnect(); } });
    ob.observe($('modal'), { attributes: true, childList: true, subtree: true });
    $('ivQrb').onclick = async () => {
      try { parar = await BS.lerQR($('ivQrl'), async t => { const id = idDe(t); if (id === x.id || (!id && t.toUpperCase().includes(x.codigo))) { lido = true; fechar(); $('ivQrl').innerHTML = `<p class="iv-av ok">${ic('check')} Item certo: ${x.codigo}</p>`; $('ivQok').textContent = botao; }
        else BS.alerta('Este QR é de outro item.'); }); }
      catch (e) { BS.alerta(erroTx(e)); }
    };
    $('ivQf').onsubmit = async ev => { ev.preventDefault(); fechar(); const b = $('ivQok'); b.disabled = true; if (await fim(lido) === false) b.disabled = false; };
  }
  function entregar(x, e, deFicha) {
    qrPasso(x, 'Entregar a ' + esc(e.para_nome), `<label for="ivRet">Quem retirou *</label><input id="ivRet" maxlength="80" list="ivRetL" placeholder="Nome de quem levou" autocomplete="off">
      <datalist id="ivRetL">${(K.membros || []).slice(0, 3000).map(m => `<option value="${esc(m.nome)}">`).join('')}</datalist><p class="mut iv-p">Devolver até ${dBR(e.prazo)}.</p>`, 'Confirmar entrega', async () => {
      const n = $('ivRet').value.trim(); if (!n) { BS.alerta('Diga quem retirou o item.'); return false; }
      const m = (K.membros || []).find(p => p.nome === n);
      const r = await acao('inv_emp_entregar', { p_id: e.id, p_retirou_nome: n, p_retirou_id: m ? m.id : null }, 'Entregue a ' + n);
      if (r === false) return false; K.fecharModal(); await carregar(); if (deFicha) ficha(x.id);
    });
  }
  function devolver(x, e, deFicha) {
    qrPasso(x, 'Receber de volta', `<label for="ivVe">Como voltou?</label><select id="ivVe">${Object.entries(EST).map(([k, v]) => `<option value="${k}" ${k === x.estado ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
      <label for="ivVo">Observação (opcional)</label><input id="ivVo" maxlength="200">`, 'Confirmar devolução', async () => {
      const r = await acao('inv_emp_devolver', { p_id: e.id, p_estado: $('ivVe').value, p_obs: $('ivVo').value }, 'Devolvido');
      if (r === false) return false; K.fecharModal(); await carregar(); if (deFicha) ficha(x.id);
    });
  }
  function telaEmp(c) {
    const E = D.emprestimos, it = id => D.itens.find(x => x.id === id), lin = (e, bts) => `<li class="iv-el ${atrasado(e) ? 'atr' : ''}"><button type="button" class="tx" data-ivit="${e.item_id}" ${it(e.item_id) ? '' : 'disabled'}>
        <b>${e.codigo} · ${esc(e.item)}</b><small>${esc(sNome(e.dono))} → ${esc(sNome(e.para))} · até ${dBR(e.prazo)}${e.retirou ? ' · retirou: ' + esc(e.retirou) : ''}${e.por && e.status === 'pedido' ? ' · pedido por ' + esc(e.por) : ''}${e.obs ? ' · ' + esc(e.obs) : ''}${e.motivo && ['recusado', 'cancelado'].includes(e.status) ? ' · ' + esc(e.motivo) : ''}</small></button>
        <span class="ch">${atrasado(e) ? chip('Atrasado', 'vm') : chip(EMP[e.status], { entregue: 'az', pedido: 'am', aprovado: 'am', devolvido: 'ok' }[e.status] || '')}</span>${bts ? `<span class="bt">${bts}</span>` : ''}</li>`;
    const b = (k, id, t, cl) => `<button type="button" class="btn peq ${cl || ''}" data-ive="${k}" data-id="${id}">${t}</button>`;
    const sec = (t, l, f, vz) => l.length ? `<section class="card iv-sec"><h3>${t} <span class="mut">${l.length}</span></h3><ul class="iv-ul">${l.map(f).join('')}</ul></section>` : vz || '';
    const apr = E.filter(e => e.status === 'pedido' && e.gere), ent = E.filter(e => e.status === 'aprovado' && e.gere), fora = E.filter(e => e.status === 'entregue').sort((a, b2) => a.prazo < b2.prazo ? -1 : 1);
    const meus = E.filter(e => ['pedido', 'aprovado'].includes(e.status) && e.meu && !e.gere), hist = E.filter(e => ['devolvido', 'recusado', 'cancelado'].includes(e.status));
    c.innerHTML = `${D.pede ? `<div class="linha-acoes iv-topo"><button type="button" class="btn pri" id="ivPedir">${ic('repeat')} Pedir emprestado</button></div>` : ''}
      ${sec('Para você aprovar', apr, e => lin(e, b('apr', e.id, 'Aprovar', 'pri') + b('rec', e.id, 'Recusar')))}
      ${sec('Para entregar', ent, e => lin(e, b('ent', e.id, 'Entregar', 'pri')))}
      ${sec('Emprestados agora', fora, e => lin(e, e.gere ? b('dev', e.id, 'Receber de volta', 'pri') : ''))}
      ${sec('Pedidos do seu setor', meus, e => lin(e, b('can', e.id, 'Cancelar')))}
      ${sec('Últimos 60 dias', hist, e => lin(e, ''))}
      ${!E.length ? `<div class="iv-vz card">${ic('repeat')}<p class="mut">Nenhum empréstimo ainda.${D.pede ? ' Use "Pedir emprestado" para pedir um item de outro setor.' : ''}</p></div>` : ''}`;
    if ($('ivPedir')) $('ivPedir').onclick = pedirLista;
    c.querySelectorAll('[data-ivit]').forEach(x => x.onclick = () => ficha(x.dataset.ivit));
    c.querySelectorAll('[data-ive]').forEach(x => x.onclick = async () => {
      const e = E.find(z => z.id === x.dataset.id), item = it(e.item_id) || { id: e.item_id, codigo: e.codigo, nome: e.item, estado: 'bom' }, k = x.dataset.ive;
      const emp = Object.assign({}, e, { para_nome: sNome(e.para) });
      if (k === 'apr') { if (await acao('inv_emp_responder', { p_id: e.id, p_aceitar: true, p_motivo: null }, 'Pedido aprovado') !== false) await carregar(); }
      else if (k === 'rec') { const t = await BS.perguntar('Recusar o pedido', { l: 'Motivo (o setor vai ver)', max: 200 }, { sim: 'Recusar' }); if (t !== null && await acao('inv_emp_responder', { p_id: e.id, p_aceitar: false, p_motivo: t }, 'Pedido recusado') !== false) await carregar(); }
      else if (k === 'can') { if (await BS.confirmar('Cancelar este pedido?', { sim: 'Cancelar pedido', nao: 'Voltar' }) && await acao('inv_emp_cancelar', { p_id: e.id }, 'Pedido cancelado') !== false) await carregar(); }
      else if (k === 'ent') entregar(item, emp);
      else if (k === 'dev') devolver(item, emp);
    });
  }
  function pedirLista() {
    const L = D.emprestaveis.filter(x => !(D.resp.includes(x.setor_id) && !D.geral));
    const pinta = q => { q = BS.norm(q || ''); const f = L.filter(x => !q || BS.norm(x.nome + ' ' + x.codigo + ' ' + sNome(x.setor_id) + ' ' + (x.categoria || '')).includes(q)).slice(0, 80);
      $('ivPl').innerHTML = f.map(x => `<li><button type="button" class="iv-pi" data-ivp="${x.id}" ${x.livre ? '' : 'disabled'}><b>${x.codigo} · ${esc(x.nome)}</b><small>${esc(sNome(x.setor_id))}${x.livre ? '' : ' · já está emprestado ou pedido'}</small></button></li>`).join('') || '<li class="mut">Nenhum item disponível.</li>';
      $('ivPl').querySelectorAll('[data-ivp]').forEach(b => b.onclick = () => { const x = L.find(z => z.id === b.dataset.ivp); K.fecharModal(); emprestar(Object.assign({ gere: D.itens.some(i => i.id === x.id && i.gere) }, x)); }); };
    K.abrirModal(`<div class="iv-form"><h2>Pedir emprestado</h2><p class="mut">Itens que outros setores emprestam. O setor dono aprova e entrega.</p>
      <input type="search" id="ivPq" placeholder="Buscar item ou setor" autocomplete="off"><ul class="iv-pl" id="ivPl"></ul>
      <div class="linha-acoes iv-pe"><button type="button" class="btn" data-fechar>Fechar</button></div></div>`);
    $('ivPq').oninput = e => pinta(e.target.value); pinta(''); $('ivPq').focus();
  }

  // ---------- Manutenção e baixas ----------
  function telaMan(c) {
    const rep = ativos().filter(x => ['reparo', 'quebrado'].includes(x.estado)), bx = D.itens.filter(x => x.situacao === 'baixado');
    const lin = (x, bts, s) => `<li class="iv-el"><button type="button" class="tx" data-ivit="${x.id}">${thumb(x, 'pq')}<span><b>${x.codigo} · ${esc(x.nome)}</b><small>${esc(sNome(x.setor_id))}${s ? ' · ' + s : ''}</small></span></button>${bts ? `<span class="bt">${bts}</span>` : ''}</li>`;
    c.innerHTML = `<section class="card iv-sec"><h3>Precisam de conserto <span class="mut">${rep.length}</span></h3>${rep.length ? `<ul class="iv-ul">${rep.map(x => lin(x, x.gere ? `<button type="button" class="btn peq pri" data-ivm="${x.id}">Consertado</button>` : '', EST[x.estado][0])).join('')}</ul>` : '<p class="mut">Nada em reparo.</p>'}</section>
      <section class="card iv-sec"><h3>Baixados <span class="mut">${bx.length}</span></h3>${bx.length ? `<ul class="iv-ul">${bx.map(x => lin(x, x.gere ? `<button type="button" class="btn peq" data-ivr="${x.id}">Reativar</button>` : '', (BAIXA[x.baixa_motivo] || '') + ' em ' + dBR(x.baixa_em))).join('')}</ul>` : '<p class="mut">Nenhum item baixado.</p>'}</section>`;
    c.querySelectorAll('[data-ivit]').forEach(b => b.onclick = () => ficha(b.dataset.ivit));
    c.querySelectorAll('[data-ivm]').forEach(b => b.onclick = async () => { const t = await BS.perguntar('Consertado', { l: 'O que foi feito? (opcional)', max: 250 }, { sim: 'Marcar em bom estado' }); if (t !== null && await acao('inv_estado', { p_item: b.dataset.ivm, p_estado: 'bom', p_texto: t }, 'Item em bom estado') !== false) carregar(); });
    c.querySelectorAll('[data-ivr]').forEach(b => b.onclick = async () => { if (await BS.confirmar('Reativar este item?', { sim: 'Reativar' }) && await acao('inv_reativar', { p_item: b.dataset.ivr }, 'Item reativado') !== false) carregar(); });
  }

  // ---------- Etiquetas (folha A4 com QR) ----------
  function telaEti(c) {
    const L = filtrar(ativos()), sel = new Set(L.map(x => x.id));
    c.innerHTML = `<section class="card iv-sec"><h3>Etiquetas com QR</h3><p class="mut">Folha A4 com 24 etiquetas (3 × 8, 70 × 37 mm). Use o filtro de setor ou a busca para escolher. Ao ler o QR com a câmera do celular, abre a ficha do item.</p>
      <div class="iv-fil"><select id="ivEs"><option value="">Todos os setores</option>${D.setores.filter(s => ativos().some(x => x.setor_id === s.id)).map(s => `<option value="${s.id}" ${S.setor === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>
        <label class="iv-ck"><input type="checkbox" id="ivEt" checked> Marcar todos</label><button type="button" class="btn pri" id="ivEi">${ic('printer')} Imprimir <span id="ivEn">${sel.size}</span></button></div>
      <ul class="iv-eti">${L.map(x => `<li><label class="iv-ck"><input type="checkbox" data-ivet="${x.id}" checked> <b>${x.codigo}</b> ${esc(x.nome)} <span class="mut">· ${esc(sNome(x.setor_id))}</span></label></li>`).join('') || '<li class="mut">Nenhum item.</li>'}</ul></section>`;
    const conta = () => { $('ivEn').textContent = sel.size; };
    $('ivEs').onchange = e => { S.setor = e.target.value; pintar(); };
    $('ivEt').onchange = e => { c.querySelectorAll('[data-ivet]').forEach(b => { b.checked = e.target.checked; e.target.checked ? sel.add(b.dataset.ivet) : sel.delete(b.dataset.ivet); }); conta(); };
    c.querySelectorAll('[data-ivet]').forEach(b => b.onchange = () => { b.checked ? sel.add(b.dataset.ivet) : sel.delete(b.dataset.ivet); conta(); });
    $('ivEi').onclick = () => { const l = L.filter(x => sel.has(x.id)); if (!l.length) return BS.alerta('Marque pelo menos um item.'); etiquetas(l); };
  }
  function etiquetas(l) {
    const w = window.open('', '_blank'); // antes do await (o navegador bloqueia janela aberta depois)
    if (!w) return BS.alerta('O navegador bloqueou a janela. Permita pop-ups para imprimir.');
    w.document.write('<p style="font:16px sans-serif;padding:20px">Preparando as etiquetas…</p>');
    Promise.all(l.map(x => BS.qrSvg(urlItem(x.id), 110))).then(qs => {
      const ig = esc(K.nomeIgreja || '');
      w.document.open(); w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiquetas do inventário</title><style>
        @page{size:A4;margin:10mm 0}*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif;color:#000}
        .f{display:grid;grid-template-columns:repeat(3,70mm);grid-auto-rows:37mm;justify-content:center}
        .e{display:flex;gap:2mm;align-items:center;padding:2mm 3mm;border:.2mm dashed #bbb;overflow:hidden;break-inside:avoid}
        .e svg{width:30mm;height:30mm;flex:none}.e div{min-width:0}.e b{display:block;font-size:13pt;letter-spacing:.3px}
        .e span{display:block;font-size:8.5pt;line-height:1.2;max-height:3.6em;overflow:hidden}.e small{display:block;font-size:7pt;color:#444;margin-top:1mm}
        @media print{.e{border-color:#eee}.np{display:none}}.np{font:14px sans-serif;padding:10px;text-align:center}</style></head><body>
        <p class="np">Confira a escala da impressão em 100% (sem "ajustar à página"). <button class="bt-imp">Imprimir</button></p>
        <div class="f">${l.map((x, i) => `<div class="e">${qs[i]}<div><b>${x.codigo}</b><span>${esc(x.nome)}</span><small>${esc(sNome(x.setor_id))}${ig ? ' · ' + ig : ''}</small></div></div>`).join('')}</div>
        </body></html>`);
      w.document.close(); const bi = w.document.querySelector('.bt-imp'); if (bi) bi.addEventListener('click', () => w.print()); setTimeout(() => w.print(), 400); // 1.80: CSP
    }).catch(() => { w.close(); BS.alerta('Não foi possível gerar as etiquetas.'); });
  }

  // ---------- Setores (admin) ----------
  function telaSetores(c) {
    const sug = D.sugestoes || [];
    c.innerHTML = `<div class="linha-acoes iv-topo"><button type="button" class="btn pri" id="ivSn">${ic('plus')} Novo setor</button></div>
      ${sug.length ? `<section class="card iv-sec"><h3>Sugestões dos ministérios</h3><div class="linha-acoes">${sug.map((s, i) => `<button type="button" class="btn peq" data-ivsg="${i}">${ic('plus')} ${esc(s.nome)}</button>`).join('')}</div></section>` : ''}
      <section class="card iv-sec"><ul class="iv-ul">${D.setores.map(s => `<li class="iv-el ${s.ativo ? '' : 'off'}"><span class="tx"><span><b>${esc(s.nome)}</b><small>${s.tipo === 'igreja' ? 'Estoque da igreja · cuida quem tem a permissão Inventário' : s.tipo === 'celulas' ? 'Itens ligados a cada célula · o líder confere os da célula dele' : 'Ministério'}
          · ${s.itens} ite${s.itens === 1 ? 'm' : 'ns'}${s.resp.length ? ' · responsável: ' + s.resp.map(r => esc(r.nome)).join(', ') : ''}${s.ativo ? '' : ' · desativado'}</small></span></span>
        <span class="bt"><button type="button" class="btn peq" data-ivse="${s.id}">Editar</button>${s.tipo !== 'igreja' ? `<button type="button" class="btn peq exc" data-ivsx="${s.id}">Excluir</button>` : ''}</span></li>`).join('')}</ul></section>`;
    $('ivSn').onclick = () => setorForm(null);
    c.querySelectorAll('[data-ivsg]').forEach(b => b.onclick = () => setorForm(null, sug[+b.dataset.ivsg]));
    c.querySelectorAll('[data-ivse]').forEach(b => b.onclick = () => setorForm(setor(b.dataset.ivse)));
    c.querySelectorAll('[data-ivsx]').forEach(b => b.onclick = async () => { const s = setor(b.dataset.ivsx);
      if (await BS.excluir('Excluir o setor ' + s.nome + '?', 'Só dá para excluir setor sem itens. Se tiver, desative em Editar.') && await acao('inv_setor_excluir', { p_id: s.id }, 'Setor excluído') !== false) carregar(); });
  }
  function setorForm(s, sug) {
    const novo = !s; s = s || { nome: sug ? sug.nome : '', tipo: sug ? sug.tipo : 'ministerio', ref: sug ? sug.ref : null, ativo: true, resp: [] };
    const marcados = new Set(s.resp.map(r => r.id)), M = (K.membros || []).filter(m => m.nome);
    K.abrirModal(`<form class="iv-form" id="ivSf"><h2>${novo ? 'Novo setor' : 'Editar setor'}</h2>
      <label for="sNome">Nome *</label><input id="sNome" maxlength="60" required value="${esc(s.nome)}" ${s.tipo === 'igreja' ? '' : 'placeholder="Ex.: Kids, Mídia, Louvor, Cozinha"'}>
      ${novo ? `<label for="sTipo">Tipo</label><select id="sTipo"><option value="ministerio">Ministério ou departamento</option>${D.setores.some(x => x.tipo === 'celulas') ? '' : `<option value="celulas" ${s.tipo === 'celulas' ? 'selected' : ''}>Células (cada item ligado a uma célula)</option>`}</select>` : ''}
      ${s.tipo !== 'igreja' || !novo ? `<label class="iv-ck"><input type="checkbox" id="sAtivo" ${s.ativo ? 'checked' : ''} ${s.tipo === 'igreja' ? 'disabled' : ''}> Setor ativo</label>` : ''}
      <label>Responsáveis <span class="mut">(até 10; cuidam dos itens do setor)</span></label><input type="search" id="sBusca" placeholder="Buscar pessoa" autocomplete="off">
      <div class="iv-resp" id="sSel"></div><ul class="iv-pl" id="sLista"></ul>
      <div class="linha-acoes iv-pe"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div></form>`);
    const nome = id => (M.find(m => m.id === id) || s.resp.find(r => r.id === id) || {}).nome || '?';
    const pSel = () => { $('sSel').innerHTML = [...marcados].map(id => `<button type="button" class="iv-chip az" data-rx="${id}">${esc(nome(id))} ×</button>`).join('') || '<span class="mut">Ninguém ainda.</span>';
      $('sSel').querySelectorAll('[data-rx]').forEach(b => b.onclick = () => { marcados.delete(b.dataset.rx); pSel(); pLista(); }); };
    const pLista = () => { const q = BS.norm($('sBusca').value || ''); const f = q ? M.filter(m => !marcados.has(m.id) && BS.norm(m.nome).includes(q)).slice(0, 8) : [];
      $('sLista').innerHTML = f.map(m => `<li><button type="button" class="iv-pi" data-ra="${m.id}"><b>${esc(m.nome)}</b></button></li>`).join('');
      $('sLista').querySelectorAll('[data-ra]').forEach(b => b.onclick = () => { if (marcados.size >= 10) return BS.alerta('No máximo 10 responsáveis.'); marcados.add(b.dataset.ra); $('sBusca').value = ''; pSel(); pLista(); }); };
    $('sBusca').oninput = pLista; pSel();
    $('ivSf').onsubmit = async ev => { ev.preventDefault();
      const r = await acao('inv_setor_salvar', { p_id: novo ? null : s.id, p_nome: $('sNome').value, p_tipo: novo ? $('sTipo').value : s.tipo, p_ref: s.ref || null, p_ativo: $('sAtivo') ? $('sAtivo').checked : true, p_resp: [...marcados] }, 'Setor salvo');
      if (r !== false) { K.fecharModal(); carregar(); } };
  }

  // ---------- Modo conferência ----------
  // texto lido → id do item (link da etiqueta, id puro) ou nulo (aí procura pelo código)
  function idDe(t) { t = String(t || ''); try { const u = new URL(t); const i = u.searchParams.get('i'); if (i) return i; } catch (e) {} const m = t.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i); return m ? m[0].toLowerCase() : null; }
  function modoConf() {
    let parar = null, setorC = S.setor || '', ult = null, ocupado = false;
    const el = document.createElement('div'); el.className = 'iv-mc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Modo conferência');
    const total = () => ativos().filter(x => x.confere && (!setorC || x.setor_id === setorC)), feitos = () => total().filter(x => x.conferido);
    const sets = D.setores.filter(s => ativos().some(x => x.confere && x.setor_id === s.id));
    const sair = () => { if (parar) { parar(); parar = null; } el.remove(); document.removeEventListener('keydown', tecla); pintar(); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); sair(); } };
    function pinta() {
      const t = total().length, f = feitos().length;
      el.innerHTML = `<div class="iv-mch"><b>Modo conferência ${D.ano}</b><select id="mcSet"><option value="">Todos os setores</option>${sets.map(s => `<option value="${s.id}" ${setorC === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select><button type="button" class="iv-mcx" id="mcX" aria-label="Sair">${ic('x')}</button></div>
        <div class="iv-mcb"><div class="iv-cam" id="mcCam"><span class="mold"></span><button type="button" class="btn pri" id="mcIni">${ic('camera')} Abrir a câmera</button></div>
          <div class="iv-mcu" id="mcUlt">${ult || '<span>Aponte para a etiqueta do item.</span>'}</div>
          <form class="iv-mcm" id="mcMan"><input id="mcCod" placeholder="Ou digite o código (PAT-0001)" autocomplete="off"><button class="btn">Conferir</button></form>
          <div class="iv-mcp"><span><b>${f}</b> de ${t} conferidos${setorC ? ' neste setor' : ''}</span><span class="iv-bar"><i style="width:${t ? Math.round(f * 100 / t) : 0}%"></i></span>
          <button type="button" class="btn peq" id="mcFalta">Ver o que falta (${t - f})</button></div><div id="mcLista"></div></div>`;
      el.querySelector('#mcX').onclick = sair;
      el.querySelector('#mcSet').onchange = e => { setorC = e.target.value; const c = parar; parar = null; pinta(); if (c) { c(); abrirCam(); } };
      el.querySelector('#mcIni').onclick = abrirCam;
      el.querySelector('#mcMan').onsubmit = e => { e.preventDefault(); const v = el.querySelector('#mcCod').value.trim(); if (v) { lido(v); el.querySelector('#mcCod').value = ''; } };
      el.querySelector('#mcFalta').onclick = () => { const L = total().filter(x => !x.conferido); el.querySelector('#mcLista').innerHTML = `<ul class="iv-mcl">${L.map(x => `<li><b>${x.codigo}</b> ${esc(x.nome)} <span>${esc(sNome(x.setor_id))}${x.local ? ' · ' + esc(x.local) : ''}</span></li>`).join('') || '<li>Tudo conferido.</li>'}</ul>`; };
    }
    async function abrirCam() {
      const cx = el.querySelector('#mcCam'); if (!cx) return;
      try { parar = await BS.lerQR(cx, t => lido(t)); cx.insertAdjacentHTML('beforeend', '<span class="mold"></span>'); }
      catch (e) { BS.alerta(erroTx(e)); }
    }
    async function lido(t) {
      if (ocupado) return; ocupado = true;
      try {
        let id = idDe(t);
        if (!id) { const b = await rpc('inv_buscar', { p_txt: t }); if (b.erro) { aviso('vm', b.erro === 'acesso' ? `${esc(b.codigo)} não é de um setor seu.` : 'Código não encontrado.'); return; } id = b.id; }
        const x = D.itens.find(i => i.id === id);
        if (!x) { aviso('vm', 'Este item não é de um setor seu (ou é de outra igreja).'); return; }
        if (!x.confere) { aviso('vm', `${x.codigo} · ${esc(x.nome)}: você não confere este item.`); return; }
        if (x.situacao === 'baixado') { aviso('vm', `${x.codigo} · ${esc(x.nome)} foi baixado.`); return; }
        const r = await rpc('inv_conferir', { p_item: id, p_sim: true });
        x.conferido = x.conferido || new Date().toISOString();
        const outro = setorC && x.setor_id !== setorC;
        aviso(outro ? 'am' : r.ja ? 'az' : 'ok', `<b>${x.codigo} · ${esc(x.nome)}</b><small>${r.ja ? 'Já estava conferido' : 'Conferido'}${outro ? ` · é do setor <b>${esc(sNome(x.setor_id))}</b>: está no lugar certo?` : ''}</small>`, true);
        if (navigator.vibrate) navigator.vibrate(outro ? [80, 60, 80] : 60);
      } catch (e) { aviso('vm', esc(erroTx(e))); }
      finally { ocupado = false; }
    }
    function aviso(c, h, ok) {
      ult = `<p class="${c}">${ic(c === 'vm' ? 'alert' : 'check')}<span>${h}</span></p>`;
      const u = el.querySelector('#mcUlt'); if (!u) return;
      if (ok) pintaParcial();
      el.querySelector('#mcUlt').innerHTML = ult;
    }
    function pintaParcial() { const t = total().length, f = feitos().length, p = el.querySelector('.iv-mcp');
      if (p) { p.querySelector('span b').textContent = f; p.querySelector('span').lastChild.textContent = ` de ${t} conferidos${setorC ? ' neste setor' : ''}`; p.querySelector('.iv-bar i').style.width = (t ? Math.round(f * 100 / t) : 0) + '%'; p.querySelector('#mcFalta').textContent = `Ver o que falta (${t - f})`; } }
    document.body.appendChild(el); document.addEventListener('keydown', tecla); pinta();
  }

  window.GID_INV = { abrir, ir: s => { S.aba = s; if (box && box.isConnected && D) pintar(); } };
})();
