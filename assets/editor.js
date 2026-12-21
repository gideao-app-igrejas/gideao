// Editor de conteúdo (somente super administrador): páginas, trilhas, plano e importação de .md
(function () {
  const { sb, esc, norm, markdown, montarAlias, carregarArquivo } = BS;
  const slugify = t => norm(t).replace(/ /g, '-').slice(0, 120);
  const MINUSC = new Set(['e', 'de', 'da', 'do', 'das', 'dos', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'ao']);
  const bonito = t => t.toLowerCase().split(/\s+/).map((p, i) => (i && MINUSC.has(p)) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  const TIPOS = { pessoa: '👤 Pessoa', tema: '🧵 Tema', lugar: '📍 Lugar', estudo: '✝️ Estudo', pergunta: '❓ Pergunta' };
  let U, box, T = [], P = [], S = [], CFG = {}, selT = null, selP = null, sub = 'paginas';
  const $ = id => document.getElementById(id);
  const area = () => $('edArea');
  const limparCache = () => { try { localStorage.removeItem('bs-conteudo'); } catch (e) {} };
  async function meuId() { const { data } = await sb.auth.getUser(); return data.user && data.user.id; }

  async function carregar() {
    const [t, p, s, c] = await Promise.all([
      sb.from('conteudo_trilhas').select('*').order('ordem'),
      sb.from('conteudo_paginas').select('*'),
      sb.from('conteudo_semanas').select('*').order('n'),
      sb.from('conteudo_config').select('*')
    ]);
    if (t.error) throw t.error;
    T = t.data; P = p.data || []; S = s.data || [];
    CFG = Object.fromEntries((c.data || []).map(r => [r.chave, r.valor]));
    if (!selT || !T.find(x => x.id === selT)) selT = T[0] ? T[0].id : null;
  }

  async function abrir(el, utils) {
    U = utils; box = el;
    box.innerHTML = BS.esq('lista');
    try { await carregar(); } catch (e) { box.innerHTML = `<p class="erro">Erro: ${esc(e.message)}. Rodou o arquivo 03_conteudo.sql?</p>`; return; }
    render();
  }

  function render() {
    if (!T.length) return telaPrimeiraImportacao();
    box.innerHTML = `${BS.cab('folder', 'Conteúdo', 'As alterações aparecem para todos assim que você salva')}
      <div class="linha-acoes" style="margin-bottom:14px">${[['paginas', '📄 Páginas'], ['trilhas', '🧭 Trilhas'], ['importar', '⬆️ Importar .md']]
        .map(([k, t]) => `<button class="btn peq ${sub === k ? 'pri' : ''}" data-sub="${k}">${t}</button>`).join('')}</div><div id="edArea"></div>`;
    box.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { sub = b.dataset.sub; selP = null; triEd = null; render(); });
    ({ paginas: telaPaginas, trilhas: telaTrilhas, plano: telaPlano, importar: telaImportarMd })[sub]();
  }

  // ---------------- primeira importação ----------------
  function telaPrimeiraImportacao() {
    box.innerHTML = `${BS.cab('folder', 'Conteúdo', '')}<div class="card"><h2 style="margin-top:0">Importar o conteúdo inicial</h2>
      <p>O banco ainda está vazio. Este botão copia para o banco todo o conteúdo atual do site (trilhas de Jesus e Gênesis e o plano de estudo). Depois disso, tudo pode ser editado aqui.</p>
      <button class="btn pri" id="btImp">Importar conteúdo inicial</button><p class="mut" id="impMsg"></p></div>`;
    $('btImp').onclick = async () => {
      $('btImp').disabled = true;
      const msg = t => { $('impMsg').textContent = t; };
      try {
        const j = await carregarArquivo();
        msg('Importando trilhas…');
        let r = await sb.from('conteudo_trilhas').upsert(j.trilhas.map((t, i) => ({ id: t.id, titulo: t.titulo, descricao: t.descricao || '', ordem: i + 1, publicado: true })));
        if (r.error) throw r.error;
        const uid = await meuId();
        const pags = Object.entries(j.paginas).map(([slug, p]) => ({ slug, trilha_id: p.trilha, secao: p.secao || '', ordem: p.ordem || 0, titulo: p.titulo, subtitulo: p.subtitulo || '', tipo: p.tipo, aliases: p.aliases || [], md: p.md, publicado: true, atualizado_por: uid }));
        for (let i = 0; i < pags.length; i += 12) {
          msg(`Importando páginas ${i + 1}–${Math.min(i + 12, pags.length)} de ${pags.length}…`);
          r = await sb.from('conteudo_paginas').upsert(pags.slice(i, i + 12)); if (r.error) throw r.error;
        }
        msg('Importando plano de estudo…');
        r = await sb.from('conteudo_semanas').upsert(j.plano.semanas.map(s => ({ n: s.n, titulo: s.titulo, leitura: s.leitura, perguntas: s.perguntas })));
        if (r.error) throw r.error;
        r = await sb.from('conteudo_config').upsert([{ chave: 'plano_titulo', valor: j.plano.titulo }, { chave: 'plano_rodape', valor: j.plano.rodape || '' }]);
        if (r.error) throw r.error;
        limparCache(); await carregar(); U.alertaRapido('Conteúdo importado ✓'); render();
      } catch (e) { $('btImp').disabled = false; msg('Erro: ' + e.message); }
    };
  }

  // ---------------- páginas ----------------
  const paginasDaTrilha = id => P.filter(p => p.trilha_id === id).sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));
  function aliasAtual() {
    const obj = {}; P.forEach(p => { obj[p.slug] = { titulo: p.titulo, tipo: p.tipo, aliases: p.aliases || [] }; });
    return montarAlias(obj);
  }

  function telaPaginas() {
    const lista = paginasDaTrilha(selT);
    let sec = null;
    area().innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:18px;align-items:start">
      <div><label for="edT">Trilha</label><select id="edT">${T.map(t => `<option value="${esc(t.id)}" ${t.id === selT ? 'selected' : ''}>${esc(t.titulo)}</option>`).join('')}</select>
        <p><button class="btn pri" id="edNova" style="width:100%">+ Nova página nesta trilha</button></p>
        <input id="qEd" type="search" placeholder="Buscar página nesta trilha" autocomplete="off" style="margin-bottom:8px">
        <div class="lista" id="edLista">${lista.map((p, i) => {
          let h = '';
          if (p.secao !== sec) { sec = p.secao; h += `<p class="mut" style="margin:10px 0 0;font-weight:700">${esc(sec || 'Sem seção')}</p>`; }
          return h + `<div class="item" style="cursor:default;${selP === p.slug ? 'border-color:var(--az);background:#fff' : ''}">
            <span class="dot">${i + 1}</span>
            <button style="all:unset;cursor:pointer;flex:1" data-sel="${esc(p.slug)}">${esc(p.titulo)}${p.publicado ? '' : ' <span class="pill pend">rascunho</span>'}</button>
            <button class="btn peq" data-up="${i}" ${i ? '' : 'disabled'} title="Subir">↑</button><button class="btn peq" data-dn="${i}" ${i < lista.length - 1 ? '' : 'disabled'} title="Descer">↓</button></div>`;
        }).join('') || '<p class="mut">Nenhuma página nesta trilha.</p>'}</div></div>
      <div id="edForm"><div class="card"><p class="mut">Escolha uma página à esquerda para editar, ou crie uma nova.</p></div></div></div>`;
    $('edT').onchange = e => { selT = e.target.value; selP = null; telaPaginas(); };
    $('qEd').oninput = () => { const q = norm($('qEd').value); let tit = null, vis = false;
      [...$('edLista').children].forEach(el => { if (el.tagName === 'P') { if (tit) tit.hidden = q && !vis; tit = el; vis = false; return; }
        el.hidden = !!q && !norm(el.textContent).includes(q); if (!el.hidden) vis = true; });
      if (tit) tit.hidden = q && !vis; };
    $('edNova').onclick = () => { selP = null; formPagina(null); };
    area().querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { selP = b.dataset.sel; telaPaginas(); });
    area().querySelectorAll('[data-up],[data-dn]').forEach(b => b.onclick = () => mover(lista, +(b.dataset.up ?? b.dataset.dn), b.dataset.up !== undefined ? -1 : 1));
    if (selP) formPagina(P.find(p => p.slug === selP));
  }

  async function mover(lista, i, d) {
    const nova = lista.slice(); const [x] = nova.splice(i, 1); nova.splice(i + d, 0, x);
    const mud = nova.map((p, k) => ({ p, o: k + 1 })).filter(({ p, o }) => p.ordem !== o);
    for (const { p, o } of mud) {
      const { error } = await sb.from('conteudo_paginas').update({ ordem: o }).eq('slug', p.slug);
      if (error) return BS.alerta(error.message);
      p.ordem = o;
    }
    limparCache(); telaPaginas();
  }

  function formPagina(p) {
    const novo = !p;
    const secoes = [...new Set(paginasDaTrilha(selT).map(x => x.secao).filter(Boolean))];
    $('edForm').innerHTML = `<div class="card">
      <h2 style="margin-top:0">${novo ? 'Nova página' : 'Editar página'}</h2>
      <label>Título</label><input id="fTit" maxlength="160" value="${esc(p ? p.titulo : '')}">
      <label>Endereço (slug) ${novo ? '' : '<span class="mut">— não pode ser alterado</span>'}</label><input id="fSlug" maxlength="120" value="${esc(p ? p.slug : '')}" ${novo ? '' : 'disabled'}>
      <label>Subtítulo</label><input id="fSub" maxlength="240" value="${esc(p ? p.subtitulo : '')}">
      <div class="grade"><div><label>Tipo</label><select id="fTipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${(p ? p.tipo : 'estudo') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label>Trilha</label><select id="fTri">${T.map(t => `<option value="${esc(t.id)}" ${(p ? p.trilha_id : selT) === t.id ? 'selected' : ''}>${esc(t.titulo)}</option>`).join('')}</select></div></div>
      <label>Seção / época</label><input id="fSec" list="dlSec" maxlength="120" value="${esc(p ? p.secao : '')}"><datalist id="dlSec">${secoes.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <label>Outros nomes para os links [[ ]] (separados por vírgula)</label><input id="fAli" value="${esc(p ? (p.aliases || []).join(', ') : '')}">
      <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="fPub" ${!p || p.publicado ? 'checked' : ''} style="width:22px;height:22px"> Publicada (desmarque para deixar como rascunho, visível só para você)</label>
      <label>Texto (Markdown)</label>
      <p class="mut" style="margin:0 0 6px">## Título · ### Subtítulo · **negrito** · - lista · 1. lista numerada · | tabela | · [[Nome da página]] para link</p>
      <textarea id="fMd" style="min-height:420px;font-family:ui-monospace,Consolas,monospace;font-size:14px">${esc(p ? p.md : '')}</textarea>
      <p class="mut" id="fLinks"></p><p class="erro" id="fErro"></p>
      <div class="linha-acoes"><button class="btn pri" id="fSalvar">Salvar</button><button class="btn" id="fPrev">👁 Pré-visualizar</button>${novo ? '' : '<button class="btn" id="fDel">Excluir</button>'}</div>
      <div id="fPreview" class="conteudo oculto" style="margin-top:16px;border-top:1px solid var(--lin);padding-top:10px"></div></div>`;
    if (novo) $('fTit').oninput = () => { if (!$('fSlug').dataset.mexeu) $('fSlug').value = slugify($('fTit').value); };
    $('fSlug').oninput = () => { $('fSlug').dataset.mexeu = '1'; };
    const checarLinks = () => {
      const al = aliasAtual(); const falt = new Set();
      for (const m of $('fMd').value.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) if (!al[norm(m[1])]) falt.add(m[1]);
      $('fLinks').textContent = falt.size ? `Links que ainda não têm página (aparecem como "em breve"): ${[...falt].join(', ')}` : 'Todos os links apontam para páginas existentes ✓';
    };
    let tm; $('fMd').oninput = () => { clearTimeout(tm); tm = setTimeout(checarLinks, 600); }; checarLinks();
    $('fPrev').onclick = () => { const d = $('fPreview'); d.classList.toggle('oculto'); d.innerHTML = `<h1>${esc($('fTit').value)}</h1>` + markdown($('fMd').value, aliasAtual()); };
    $('fSalvar').onclick = async () => {
      const erro = t => { $('fErro').textContent = t; };
      const rec = {
        titulo: $('fTit').value.trim(), subtitulo: $('fSub').value.trim(), tipo: $('fTipo').value, trilha_id: $('fTri').value,
        secao: $('fSec').value.trim(), aliases: $('fAli').value.split(',').map(x => x.trim()).filter(Boolean),
        md: $('fMd').value, publicado: $('fPub').checked, atualizado_por: await meuId()
      };
      if (!rec.titulo) return erro('Preencha o título.');
      let res;
      if (novo) {
        const slug = $('fSlug').value.trim();
        if (!/^[a-z0-9-]{1,120}$/.test(slug)) return erro('Endereço inválido: use só letras minúsculas sem acento, números e hífen.');
        if (P.find(x => x.slug === slug)) return erro('Já existe uma página com este endereço.');
        rec.slug = slug; rec.ordem = Math.max(0, ...paginasDaTrilha(rec.trilha_id).map(x => x.ordem)) + 1;
        res = await sb.from('conteudo_paginas').insert(rec);
        selP = slug;
      } else res = await sb.from('conteudo_paginas').update(rec).eq('slug', p.slug);
      if (res.error) return erro(res.error.message);
      selT = rec.trilha_id; limparCache(); await carregar(); U.alertaRapido('Salvo ✓'); telaPaginas();
    };
    if (!novo) $('fDel').onclick = () => {
      U.abrirModal(`<h2 style="margin-top:0">Excluir "${esc(p.titulo)}"?</h2><p>A página some para todos. Isso não pode ser desfeito. Se quiser só esconder, desmarque "Publicada".</p>
        <div class="linha-acoes"><button class="btn pri" id="dSim">Excluir</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('dSim').onclick = async () => {
        const { error } = await sb.from('conteudo_paginas').delete().eq('slug', p.slug);
        if (error) return BS.alerta(error.message);
        U.fecharModal(); selP = null; limparCache(); await carregar(); telaPaginas();
      };
    };
  }

  // ---------------- trilhas ----------------
  // 1.85.2 · trilhas em lista, com Editar e Excluir
  let triEd = null; // id da trilha aberta para editar
  function telaTrilhas() {
    const qtd = id => P.filter(p => p.trilha_id === id).length;
    area().innerHTML = `<div class="lista tri-lista">${T.map(t => triEd === t.id ? `<div class="card tri-form" data-tri="${esc(t.id)}">
        <h3 style="margin-top:0">Editar trilha</h3>
        <div class="grade"><div><label>Título</label><input class="tTit" value="${esc(t.titulo)}" maxlength="120"></div>
        <div><label>Ordem na tela inicial</label><input class="tOrd" type="number" value="${t.ordem}"></div></div>
        <label>Livros (linha pequena no cartão)</label><input class="tLiv" value="${esc(t.livros || '')}" maxlength="120" placeholder="Ex.: Josué a 1 Reis">
        <label>Descrição</label><textarea class="tDesc" maxlength="400" rows="3">${esc(t.descricao || '')}</textarea>
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" class="tPub" ${t.publicado ? 'checked' : ''} style="width:22px;height:22px"> Publicada</label>
        <p class="mut">${qtd(t.id)} páginas · endereço: ${esc(t.id)}</p>
        <div class="linha-acoes"><button class="btn pri peq tSalvar">Salvar</button><button class="btn peq tCanc">Cancelar</button></div></div>`
      : `<div class="card tri-lin" data-tri="${esc(t.id)}"><div class="tri-tx"><b>${esc(t.titulo)}</b>
        <span class="mut">${t.livros ? esc(t.livros) + ' · ' : ''}${qtd(t.id)} páginas · ordem ${t.ordem}</span></div>
        <span class="pill ${t.publicado ? 'ok' : 'pend'}">${t.publicado ? 'Publicada' : 'Rascunho'}</span>
        <div class="linha-acoes"><button class="btn peq tEdit">Editar</button><button class="btn peq tDel">Excluir</button></div></div>`).join('')}</div>` +
      `<div class="card"><h3 style="margin-top:0">+ Nova trilha</h3>
        <div class="grade"><div><label>Título</label><input id="ntTit" maxlength="120" placeholder="Ex.: Deus liberta o seu povo"></div><div><label>Endereço</label><input id="ntId" maxlength="40" placeholder="exodo"></div></div>
        <label>Livros (linha pequena)</label><input id="ntLiv" maxlength="120" placeholder="Ex.: Êxodo a Deuteronômio">
        <label>Descrição</label><textarea id="ntDesc" maxlength="400" rows="3"></textarea><p class="erro" id="ntErro"></p><button class="btn pri" id="ntSalvar">Criar trilha</button></div>`;
    area().querySelectorAll('[data-tri]').forEach(c => {
      const id = c.dataset.tri, q = s => c.querySelector(s);
      if (q('.tEdit')) q('.tEdit').onclick = () => { triEd = id; telaTrilhas(); const f = area().querySelector('.tri-form'); if (f) { f.scrollIntoView({ block: 'nearest' }); f.querySelector('.tTit').focus(); } };
      if (q('.tCanc')) q('.tCanc').onclick = () => { triEd = null; telaTrilhas(); };
      if (q('.tSalvar')) q('.tSalvar').onclick = async () => {
        const titulo = q('.tTit').value.trim();
        if (!titulo) return BS.alerta('Preencha o título da trilha.');
        q('.tSalvar').disabled = true;
        const { error } = await sb.from('conteudo_trilhas').update({ titulo, descricao: q('.tDesc').value.trim(), livros: q('.tLiv').value.trim(), ordem: +q('.tOrd').value || 0, publicado: q('.tPub').checked }).eq('id', id);
        if (error) { if (c.isConnected) q('.tSalvar').disabled = false; return BS.alerta(error.message); }
        triEd = null; limparCache(); await carregar(); U.alertaRapido('Trilha salva ✓'); if (sub === 'trilhas' && area()) telaTrilhas();
      };
      if (q('.tDel')) q('.tDel').onclick = async () => {
        if (P.some(p => p.trilha_id === id)) return BS.alerta('Mova ou exclua as páginas desta trilha antes de excluí-la.');
        if (!await BS.excluir('Excluir esta trilha?', '', { sim: 'Excluir trilha' })) return;
        const { error } = await sb.from('conteudo_trilhas').delete().eq('id', id);
        if (error) return BS.alerta(error.message);
        limparCache(); await carregar(); render();
      };
    });
    $('ntTit').oninput = () => { if (!$('ntId').dataset.mexeu) $('ntId').value = slugify($('ntTit').value).slice(0, 40); };
    $('ntId').oninput = () => { $('ntId').dataset.mexeu = '1'; };
    $('ntSalvar').onclick = async () => {
      const id = $('ntId').value.trim(), titulo = $('ntTit').value.trim();
      if (!titulo || !/^[a-z0-9-]{2,40}$/.test(id)) return ($('ntErro').textContent = 'Preencha o título e um endereço válido (letras minúsculas, números e hífen).');
      const { error } = await sb.from('conteudo_trilhas').insert({ id, titulo, descricao: $('ntDesc').value.trim(), livros: $('ntLiv').value.trim(), ordem: Math.max(0, ...T.map(t => t.ordem)) + 1, publicado: false });
      if (error) return ($('ntErro').textContent = /duplicate/i.test(error.message) ? 'Já existe uma trilha com este endereço.' : error.message);
      limparCache(); await carregar(); U.alertaRapido('Trilha criada (como não publicada) ✓'); telaTrilhas();
    };
  }

  // ---------------- plano ----------------
  function telaPlano() {
    area().innerHTML = `<div class="card" style="margin-bottom:12px"><label>Título do plano</label><input id="plTit" value="${esc(CFG.plano_titulo || '')}">
        <label>Texto final (Markdown)</label><textarea id="plRod">${esc(CFG.plano_rodape || '')}</textarea>
        <button class="btn pri" id="plSalvar" style="margin-top:8px">Salvar</button></div>
      ${S.map(s => `<div class="card" style="margin-bottom:10px" data-sem="${s.n}"><b>Semana ${s.n}</b>
        <label>Título</label><input class="sTit" value="${esc(s.titulo)}"><label>Leitura</label><input class="sLei" value="${esc(s.leitura)}">
        <label>Perguntas (uma por linha)</label><textarea class="sPer" style="min-height:80px">${esc((s.perguntas || []).join('\n'))}</textarea>
        <div class="linha-acoes"><button class="btn pri peq sSalvar">Salvar</button><button class="btn peq sDel">Excluir semana</button></div></div>`).join('')}
      <button class="btn" id="plNova">+ Nova semana</button>`;
    $('plSalvar').onclick = async () => {
      const { error } = await sb.from('conteudo_config').upsert([{ chave: 'plano_titulo', valor: $('plTit').value.trim() }, { chave: 'plano_rodape', valor: $('plRod').value }]);
      if (error) return BS.alerta(error.message); limparCache(); U.alertaRapido('Salvo ✓');
    };
    area().querySelectorAll('[data-sem]').forEach(c => {
      const n = +c.dataset.sem;
      c.querySelector('.sSalvar').onclick = async () => {
        const { error } = await sb.from('conteudo_semanas').update({ titulo: c.querySelector('.sTit').value.trim(), leitura: c.querySelector('.sLei').value.trim(), perguntas: c.querySelector('.sPer').value.split('\n').map(x => x.trim()).filter(Boolean) }).eq('n', n);
        if (error) return BS.alerta(error.message); limparCache(); await carregar(); U.alertaRapido(`Semana ${n} salva ✓`);
      };
      c.querySelector('.sDel').onclick = async () => {
        if (!await BS.excluir(`Excluir a semana ${n}?`, '', { sim: 'Excluir semana' })) return;
        const { error } = await sb.from('conteudo_semanas').delete().eq('n', n);
        if (error) return BS.alerta(error.message); limparCache(); await carregar(); telaPlano();
      };
    });
    $('plNova').onclick = async () => {
      const n = Math.max(0, ...S.map(s => s.n)) + 1;
      const { error } = await sb.from('conteudo_semanas').insert({ n, titulo: 'Nova semana', leitura: '', perguntas: [] });
      if (error) return BS.alerta(error.message); limparCache(); await carregar(); telaPlano();
    };
  }

  // ---------------- importar .md ----------------
  function parseMd(txt) {
    const TIP = { '👤': 'pessoa', '🧵': 'tema', '📍': 'lugar', '❓': 'pergunta' }, out = [];
    const limpar = c => c.replace(/\n-{3,}\s*\n-{3,}\s*$/, '').replace(/\n-{3,}\s*$/, '').trim();
    for (const b of txt.replace(/\r/g, '').split(/^# /m).slice(1)) {
      const cab = b.split('\n')[0].trim(); let corpo = limpar(b.slice(b.indexOf('\n') + 1));
      if (/^Onda /i.test(cab)) continue;
      const em = [...cab][0]; let resto = TIP[em] ? cab.slice(em.length).trim() : cab;
      if (/^LUGARES DE/i.test(resto)) {
        corpo.split(/^## /m).slice(1).forEach(sb2 => {
          const t2 = sb2.split('\n')[0].replace('📍', '').trim();
          let md2 = limpar(sb2.slice(sb2.indexOf('\n') + 1)), al2 = [], sec2 = '';
          md2 = md2.replace(/<!--\s*secao:\s*([\s\S]*?)-->\s*/i, (_, l) => { sec2 = l.trim(); return ''; }).trim();
          md2 = md2.replace(/<!--\s*aliases:\s*([\s\S]*?)-->\s*/i, (_, l) => { al2 = l.split(',').map(x => x.trim()).filter(Boolean); return ''; }).trim();
          out.push({ titulo: bonito(t2), subtitulo: '', tipo: 'lugar', md: md2, aliases: al2, secao: sec2 });
        });
        continue;
      }
      if (/^TEMA:/i.test(resto)) resto = resto.slice(5).trim();
      if (TIP[em] === 'pergunta') { // perguntas: o título fica como foi escrito (sem subtítulo)
        let al = [], sc = '';
        corpo = corpo.replace(/<!--\s*secao:\s*([\s\S]*?)-->\s*/i, (_, l) => { sc = l.trim(); return ''; }).trim();
        corpo = corpo.replace(/<!--\s*aliases:\s*([\s\S]*?)-->\s*/i, (_, l) => { al = l.split(',').map(x => x.trim()).filter(Boolean); return ''; }).trim();
        out.push({ titulo: resto.trim(), subtitulo: '', tipo: 'pergunta', md: corpo, aliases: al, secao: sc });
        continue;
      }
      const i = resto.indexOf(':');
      let aliases = [], secao = '';
      corpo = corpo.replace(/<!--\s*secao:\s*([\s\S]*?)-->\s*/i, (_, l) => { secao = l.trim(); return ''; }).trim();
      corpo = corpo.replace(/<!--\s*aliases:\s*([\s\S]*?)-->\s*/i, (_, l) => { aliases = l.split(',').map(x => x.trim()).filter(Boolean); return ''; }).trim();
      out.push({ titulo: bonito((i >= 0 ? resto.slice(0, i) : resto).trim()), subtitulo: i >= 0 ? resto.slice(i + 1).trim() : '', tipo: TIP[em] || 'estudo', md: corpo, aliases, secao });
    }
    return out;
  }

  function telaImportarMd() {
    area().innerHTML = `<div class="card"><h2 style="margin-top:0">Importar páginas de um arquivo .md</h2>
      <p>Use para os arquivos de conteúdo novo (ex.: as próximas ondas). Cada página começa com <b># 👤</b> (pessoa), <b># 🧵 TEMA:</b> (tema) ou <b># 📍</b> (lugar).</p>
      <label>Arquivo</label><input type="file" id="imFile" accept=".md,.txt,text/markdown,text/plain">
      <div class="grade"><div><label>Trilha de destino</label><select id="imT">${T.map(t => `<option value="${esc(t.id)}">${esc(t.titulo)}</option>`).join('')}</select></div>
        <div><label>Seção / época (opcional: usada quando o arquivo não indica)</label><input id="imSec" placeholder="Ex.: Moisés (Êxodo 1–15)"></div></div>
      <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="imRasc" checked style="width:22px;height:22px"> Importar como rascunho (revisar antes de publicar)</label>
      <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="imAtu" checked style="width:22px;height:22px"> Atualizar páginas que já existem com o mesmo nome</label>
      <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="imOrd" checked style="width:22px;height:22px"> Organizar a trilha na ordem do arquivo (as páginas do arquivo vêm primeiro, na ordem cronológica dele)</label>
      <div id="imPrev"></div></div>`;
    let itens = [];
    $('imFile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      itens = parseMd(await f.text()).map(x => ({ ...x, slug: slugify(x.titulo) }));
      $('imPrev').innerHTML = itens.length ? `<h3>${itens.length} páginas encontradas</h3><div class="lista">${itens.map(x => {
        const ex = P.find(p => p.slug === x.slug);
        return `<div class="item" style="cursor:default"><span class="tag">${TIPOS[x.tipo]}</span><span style="flex:1">${esc(x.titulo)}${x.secao ? `<br><span class="mut">${esc(x.secao)}</span>` : ''}</span>${ex ? '<span class="pill pend">já existe</span>' : '<span class="pill ok">nova</span>'}</div>`;
      }).join('')}</div><p class="mut" id="imMsg"></p><button class="btn pri" id="imGo">Importar</button>` : '<p class="erro">Nenhuma página encontrada no arquivo.</p>';
      if (itens.length) $('imGo').onclick = importar;
    };
    async function importar() {
      $('imGo').disabled = true;
      const trilha = $('imT').value, secao = $('imSec').value.trim(), atu = $('imAtu').checked, pub = !$('imRasc').checked, usarOrdem = $('imOrd').checked, uid = await meuId();
      let ordem = Math.max(0, ...paginasDaTrilha(trilha).map(x => x.ordem));
      const recs = [];
      for (const x of itens) {
        const ex = P.find(p => p.slug === x.slug);
        if (ex && !atu) continue;
        recs.push({ slug: x.slug, trilha_id: trilha, secao: x.secao || secao || (ex ? ex.secao : ''), ordem: ex && ex.trilha_id === trilha ? ex.ordem : ++ordem, titulo: x.titulo, subtitulo: x.subtitulo, tipo: x.tipo, aliases: [...new Set([...(ex ? ex.aliases || [] : []), ...(x.aliases || [])])], md: x.md, publicado: ex && atu ? ex.publicado : pub, atualizado_por: uid });
      }
      if (usarOrdem) {
        recs.forEach((r, i) => { r.ordem = i + 1; });
        const resto = paginasDaTrilha(trilha).filter(p => !recs.some(r => r.slug === p.slug));
        for (let i = 0; i < resto.length; i++) {
          const o = recs.length + i + 1;
          if (resto[i].ordem !== o) await sb.from('conteudo_paginas').update({ ordem: o }).eq('slug', resto[i].slug);
        }
      }
      for (let i = 0; i < recs.length; i += 12) {
        $('imMsg').textContent = `Gravando ${Math.min(i + 12, recs.length)} de ${recs.length}…`;
        const { error } = await sb.from('conteudo_paginas').upsert(recs.slice(i, i + 12));
        if (error) { $('imMsg').textContent = 'Erro: ' + error.message; $('imGo').disabled = false; return; }
      }
      limparCache(); await carregar(); selT = trilha; sub = 'paginas';
      U.alertaRapido(`${recs.length} páginas importadas ✓`); render();
    }
  }

  window.BS_EDITOR = { abrir, parseMd };
})();
