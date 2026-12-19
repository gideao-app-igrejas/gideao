// 1.78 · Ministérios (modelo Padrão e modelo Arte): cadastro (admin), painel do líder e Modo ensaio
// Baixado só quando alguém abre um ministério ou o cadastro. Dados só por RPC (min_*), SQL 62.
(function () {
  const BS = window.BS, esc = BS.esc;
  let K = null, M = null, D = null, aba = 'geral', fun = 'Todos', busca = '', invItens = null, palcoParar = null;

  // ---------- ícones próprios (SVG, sem emoji) ----------
  const P = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',
    scroll: '<path d="M8 3h11v14a3 3 0 01-3 3H6a3 3 0 01-3-3v-2h11v2a3 3 0 003 3M8 3a3 3 0 00-3 3v9M11 8h5M11 12h5"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0114 0M16 4a4 4 0 010 8M22 21a6 6 0 00-4-5.7"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    shirt: '<path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 01-8 0z"/>',
    mask: '<path d="M4 4h16v7a8 8 0 01-16 0z"/><path d="M8 9h.01M16 9h.01M9 14a4 4 0 006 0"/>',
    clap: '<path d="M4 10h16v10H4zM4 10l1.5-5 15 2-1 3M9 5.7L8 10M14 6.3L13 10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l5 5 9-10"/>',
    circle: '<circle cx="12" cy="12" r="8"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 3l10 18H2L12 3zM12 10v4M12 17.5v.5"/>', pin: '<path d="M12 21s7-6.2 7-12a7 7 0 00-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-4M14 18v3"/>',
    zap: '<path d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-4-1.1z"/>', file: '<path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>', heart: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 6-8 11-8 11z"/>',
    star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    book: '<path d="M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z"/>', hand: '<path d="M7 11V5a1.5 1.5 0 013 0v5M10 10V4a1.5 1.5 0 013 0v6M13 10V5a1.5 1.5 0 013 0v7M16 12a1.5 1.5 0 013 0v2a7 7 0 01-7 7h-1a6 6 0 01-5-3l-3-5a1.5 1.5 0 012.5-1.5L7 14"/>',
    cam: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/>', play: '<path d="M7 4l13 8-13 8z"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
  };
  const ic = n => `<svg class="mn-ic" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.circle}</svg>`;
  const ICONES = ['mask', 'music', 'mic', 'users', 'heart', 'hand', 'book', 'star', 'cam', 'clap'];
  const TIPO = { teatro: 'Teatro', danca: 'Dança / coreografia', musical: 'Musical', esquete: 'Esquete' };
  const SIT = { roteiro: ['Em roteiro', 'am'], ensaios: ['Ensaios', 'az'], pronta: ['Pronta', 'ok'], arquivada: ['Arquivada', 'n'] };
  const OCAS = ['Natal', 'Páscoa', 'Culto de jovens', 'Kids', 'Evangelismo', 'Dia das mães', 'Aniversário da igreja'];
  const pill = (t, c) => `<span class="mn-pill ${c || 'az'}">${esc(t)}</span>`;
  const respPill = r => r === 'sim' ? pill('Confirmou', 'ok') : r === 'nao' ? pill('Não pode', 'vm') : pill('Sem resposta', 'am');
  const sitPill = s => pill((SIT[s] || SIT.roteiro)[0], (SIT[s] || SIT.roteiro)[1]);
  const ini = n => String(n || '?').replace(/^(Pr|Pra|Dc|Ev)\.?\s+/i, '').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const zap = (tel, txt) => tel ? 'https://api.whatsapp.com/send?phone=' + tel + '&text=' + encodeURIComponent(txt || '') : '#sem-whatsapp';
  const dt = s => new Date(s);
  const dd = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  const hh = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const sem = d => d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const dataBR = s => s ? s.split('-').reverse().join('/') : '';
  const isoLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const diasAte = s => Math.round((new Date(s + 'T12:00:00') - new Date(D.hoje + 'T12:00:00')) / 864e5);
  const erroTx = e => (e && (e.message || e.details)) || 'Tente de novo.';
  async function rpc(f, a) { const { data, error } = await K.sb.rpc(f, a || {}); if (error) throw error; return data; }
  async function acao(f, a, ok) { try { const r = await rpc(f, a); if (ok) BS.aviso(ok); return r === null || r === undefined ? true : r; } catch (e) { BS.alerta(erroTx(e)); return false; } }
  const futuros = () => (D.ensaios || []).filter(e => dt(e.fim || e.inicio).getTime() + (e.fim ? 0 : 3 * 36e5) > Date.now());
  const ensaioDe = id => (D.ensaios || []).find(e => e.id === id);
  const pecaDe = id => (D.pecas || []).find(p => p.id === id);
  const arte = () => D && D.min.modelo === 'arte';
  const lideres = () => (D.equipe || []).filter(e => e.papel === 'lider');

  // =====================================================================
  // CADASTRO (admin): Painel → Administração → Ministérios
  // =====================================================================
  async function config(box, ctx) {
    K = ctx; box.innerHTML = BS.esq('cartoes');
    let L; try { L = await rpc('min_lista'); } catch (e) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(erroTx(e))}</p><p class="mut">Confira se o SQL 62 foi rodado.</p>`; return; }
    if (!box.isConnected) return;
    box.innerHTML = BS.cab('users', 'Ministérios', 'Crie os ministérios e aponte quem lidera', { ajuda: 'Cada ministério criado aqui ganha dois cartões na ficha da pessoa (Membros → Editar → Perfis): Líder e Voluntário. O líder passa a ver o ministério no menu do Painel; o voluntário vê os ensaios e confirma presença no app.',
      ac: `<button type="button" class="btn pri" id="mnNovo">${ic('plus')} Novo ministério</button>` })
      + (L.length ? `<div class="mn-grid">${L.map(x => `<div class="card mn-cfg ${x.ativo ? '' : 'off'}">
          <div class="mn-cfg-t"><span class="mn-sic">${ic(x.icone)}</span><div><b>${esc(x.nome)}</b><div class="mut">${x.modelo === 'arte' ? 'Modelo Arte (peças, roteiros, cenas)' : 'Modelo padrão'}${x.ativo ? '' : ' · desativado'}</div></div></div>
          ${x.descricao ? `<p class="mut">${esc(x.descricao)}</p>` : ''}
          <div class="mn-cfg-n"><span><b>${x.lideres.length}</b> líder${x.lideres.length === 1 ? '' : 'es'}</span><span><b>${x.voluntarios}</b> voluntário${x.voluntarios === 1 ? '' : 's'}</span>${x.modelo === 'arte' ? `<span><b>${x.pecas}</b> peça${x.pecas === 1 ? '' : 's'}</span>` : ''}<span><b>${x.ensaios}</b> ensaio${x.ensaios === 1 ? '' : 's'}</span></div>
          <div class="mut">${x.lideres.length ? 'Líder: ' + x.lideres.map(l => esc(l.nome)).join(', ') : '<span class="mn-aten">Sem líder. Aponte em Equipe ou na ficha da pessoa.</span>'}</div>
          <div class="linha-acoes">${x.ativo ? `<button type="button" class="btn peq pri" data-mnabre="${x.id}">Abrir painel</button>` : ''}<button type="button" class="btn peq" data-mneq="${x.id}">Equipe</button><button type="button" class="btn peq" data-mned="${x.id}">Editar</button><button type="button" class="btn peq" data-mnex="${x.id}">Excluir</button></div></div>`).join('')}</div>`
        : `<div class="card mn-vazio">${ic('users')}<b>Nenhum ministério ainda</b><p class="mut">Ex.: Ministério de Arte, Louvor, Dança, Recepção, Intercessão.</p><button type="button" class="btn pri" id="mnNovo2">${ic('plus')} Criar o primeiro</button></div>`);
    const novo = () => cfgForm(null, () => config(box, ctx));
    $$(box, '#mnNovo,#mnNovo2').forEach(b => b.onclick = novo);
    $$(box, '[data-mned]').forEach(b => b.onclick = () => cfgForm(L.find(x => x.id === b.dataset.mned), () => config(box, ctx)));
    $$(box, '[data-mnabre]').forEach(b => b.onclick = () => ctx.irMin(b.dataset.mnabre));
    $$(box, '[data-mneq]').forEach(b => b.onclick = () => cfgEquipe(L.find(x => x.id === b.dataset.mneq), () => config(box, ctx)));
    $$(box, '[data-mnex]').forEach(b => b.onclick = async () => { const x = L.find(y => y.id === b.dataset.mnex);
      const tem = x.pecas || x.ensaios;
      if (!await BS.excluir(`Excluir o ${x.nome}?`, tem ? `Apaga também ${x.pecas} peça(s), ${x.ensaios} ensaio(s), elenco e respostas. Os itens do Inventário continuam no setor. Se for só uma pausa, use Editar → desativar.` : 'A equipe perde o acesso ao ministério.', tem ? { marcar: 'Entendo que isso não pode ser desfeito' } : {})) return;
      if (await acao('min_excluir', { p_id: x.id }, 'Ministério excluído')) { ctx.recarregarMenu(); config(box, ctx); } });
  }
  const $$ = (r, s) => [...r.querySelectorAll(s)];
  const $ = id => document.getElementById(id);

  function cfgForm(x, depois) {
    const n = !x; x = x || { nome: '', descricao: '', modelo: 'padrao', icone: 'users', funcoes: [], ativo: true, unidade_id: null };
    let mod = x.modelo, ico = x.icone;
    const uni = K.multi ? `<label class="mn-w2">Unidade<select id="mfU"><option value="">Igreja toda</option>${K.unidades.filter(u => u.ativo || u.id === x.unidade_id).map(u => `<option value="${u.id}" ${u.id === x.unidade_id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></label>` : '';
    K.abrirModal(`<form class="mn-form" id="mfF" novalidate><h2>${n ? 'Novo ministério' : 'Editar ministério'}</h2>
      <div class="mn-frm">
        <label class="mn-w2">Nome *<input id="mfN" maxlength="60" required value="${esc(x.nome)}" placeholder="Ex.: Ministério de Arte"></label>
        <div class="mn-w2"><span class="mn-lb">Modelo</span><div class="mn-tipo" id="mfM">
          <button type="button" data-mod="padrao" class="${mod === 'padrao' ? 'on' : ''}"><b>Padrão</b><span class="mut">Equipe, funções, ensaios ou reuniões, confirmação no app, presença por QR e materiais no Inventário.</span></button>
          <button type="button" data-mod="arte" class="${mod === 'arte' ? 'on' : ''}"><b>Arte</b><span class="mut">Tudo do padrão + peças e roteiros, cenas, elenco, checklist de produção, figurino e Modo ensaio.</span></button></div></div>
        <div class="mn-w2"><span class="mn-lb">Ícone</span><div class="mn-icos" id="mfI">${ICONES.map(i => `<button type="button" data-ico="${i}" class="${i === ico ? 'on' : ''}" aria-label="${i}">${ic(i)}</button>`).join('')}</div></div>
        <label class="mn-w2">Descrição<textarea id="mfD" maxlength="300" rows="2" placeholder="O que o ministério faz">${esc(x.descricao || '')}</textarea></label>
        <label class="mn-w2">Funções da equipe <span class="mut">(separe por vírgula)</span><input id="mfFu" maxlength="600" value="${esc((x.funcoes || []).join(', '))}" placeholder="Ex.: Atores, Direção, Dança, Som, Luz, Maquiagem, Cenografia"></label>
        ${uni}
        <label class="mn-ck mn-w2"><input type="checkbox" id="mfA" ${x.ativo ? 'checked' : ''}> Ministério ativo</label>
      </div><p class="erro" id="mfE"></p>
      <div class="linha-acoes"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">${n ? 'Criar ministério' : 'Salvar'}</button></div></form>`);
    $$($('mfM'), '[data-mod]').forEach(b => b.onclick = () => { mod = b.dataset.mod; $$($('mfM'), '[data-mod]').forEach(y => y.classList.toggle('on', y === b));
      if (mod === 'arte' && !$('mfFu').value.trim()) $('mfFu').value = 'Atores, Direção, Dança, Som, Luz, Maquiagem, Cenografia';
      if (mod === 'arte' && ico === 'users') { ico = 'mask'; $$($('mfI'), '[data-ico]').forEach(y => y.classList.toggle('on', y.dataset.ico === ico)); } });
    $$($('mfI'), '[data-ico]').forEach(b => b.onclick = () => { ico = b.dataset.ico; $$($('mfI'), '[data-ico]').forEach(y => y.classList.toggle('on', y === b)); });
    $('mfF').onsubmit = async ev => { ev.preventDefault(); const nome = $('mfN').value.trim();
      if (nome.length < 2) { $('mfE').textContent = 'Escreva o nome do ministério.'; return $('mfN').focus(); }
      const bt = ev.target.querySelector('button.pri'); bt.disabled = true;
      const r = await acao('min_salvar', { p_id: n ? null : x.id, p_nome: nome, p_descricao: $('mfD').value, p_modelo: mod, p_icone: ico, p_unidade: $('mfU') ? $('mfU').value || null : null,
        p_funcoes: $('mfFu').value.split(',').map(s => s.trim()).filter(Boolean), p_ativo: $('mfA').checked }, n ? 'Ministério criado' : 'Ministério salvo');
      bt.disabled = false; if (r === false) return;
      K.fecharModal(); K.recarregarMenu(); depois();
      if (n) BS.avisar('Agora aponte o líder', { p: `Em Membros → Editar, na parte Perfis, apareceram os cartões "Líder" e "Voluntário" do ${nome}. Ou use o botão Equipe aqui mesmo.` }); };
  }

  // equipe pelo cadastro (admin): líder e voluntários
  async function cfgEquipe(x, depois) {
    let pes; try { pes = await rpc('min_pessoas', { p_min: x.id }); } catch (e) { return BS.alerta(erroTx(e)); }
    let eq = []; try { const d = await rpc('min_dados', { p_min: x.id }); eq = d.equipe || []; } catch (e) { return BS.alerta(erroTx(e)); }
    const mudou = new Map(), papel = id => mudou.has(id) ? mudou.get(id) : ((eq.find(e => e.membro_id === id) || {}).papel || null);
    const nome = id => (pes.find(p => p.id === id) || eq.find(e => e.membro_id === id) || {}).nome || '?';
    K.abrirModal(`<form class="mn-form" id="meF"><h2>Equipe · ${esc(x.nome)}</h2>
      <label>Buscar pessoa<input type="search" id="meB" placeholder="Digite um nome" autocomplete="off"></label><ul class="mn-pl" id="meL"></ul>
      <div id="meS"></div><p class="mut">Líder vê o painel do ministério. Voluntário vê os ensaios no app e confirma presença.</p>
      <div class="linha-acoes"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div></form>`);
    const ids = () => [...new Set([...eq.map(e => e.membro_id), ...mudou.keys()])].filter(id => papel(id));
    const pintar = () => {
      const li = ids().sort((a, b) => (papel(a) === 'lider' ? 0 : 1) - (papel(b) === 'lider' ? 0 : 1) || nome(a).localeCompare(nome(b)));
      $('meS').innerHTML = li.length ? `<div class="mn-eqs">${li.map(id => `<div class="mn-eq"><span class="mn-av">${esc(ini(nome(id)))}</span><b>${esc(nome(id))}</b>
        <select data-pp="${id}"><option value="lider" ${papel(id) === 'lider' ? 'selected' : ''}>Líder</option><option value="voluntario" ${papel(id) === 'voluntario' ? 'selected' : ''}>Voluntário</option></select>
        <button type="button" class="mn-x" data-px="${id}" aria-label="Tirar">${ic('x')}</button></div>`).join('')}</div>` : '<p class="mut">Ninguém na equipe ainda.</p>';
      $$($('meS'), '[data-pp]').forEach(s => s.onchange = () => { mudou.set(s.dataset.pp, s.value); pintar(); });
      $$($('meS'), '[data-px]').forEach(b => b.onclick = () => { mudou.set(b.dataset.px, null); pintar(); });
    };
    const lista = () => { const q = BS.norm($('meB').value || ''); const f = q ? pes.filter(p => !papel(p.id) && BS.norm(p.nome).includes(q)).slice(0, 8) : [];
      $('meL').innerHTML = f.map(p => `<li><button type="button" data-pa="${p.id}"><b>${esc(p.nome)}</b><span class="mut">Adicionar</span></button></li>`).join('');
      $$($('meL'), '[data-pa]').forEach(b => b.onclick = () => { mudou.set(b.dataset.pa, ids().some(id => papel(id) === 'lider') ? 'voluntario' : 'lider'); $('meB').value = ''; lista(); pintar(); }); };
    $('meB').oninput = lista; pintar();
    $('meF').onsubmit = async ev => { ev.preventDefault();
      if (!ids().some(id => papel(id) === 'lider') && !await BS.confirmar('Salvar sem líder?', { p: 'Ninguém vai ver o painel deste ministério, só o administrador.', sim: 'Salvar assim' })) return;
      const bt = ev.target.querySelector('button.pri'); bt.disabled = true;
      for (const [id, pp] of mudou) { const r = await acao('min_equipe_definir', { p_membro: id, p_itens: [{ m: x.id, papel: pp }] }); if (r === false) { bt.disabled = false; return; } }
      BS.aviso('Equipe salva'); K.fecharModal(); depois(); };
  }

  // =====================================================================
  // PAINEL DO MINISTÉRIO (líder e admin)
  // =====================================================================
  async function abrir(box, ctx, id, sub) {
    K = ctx; aba = sub || aba || 'geral'; if (M !== id) { M = id; fun = 'Todos'; busca = ''; invItens = null; aba = sub || 'geral'; }
    if (!D || D.min.id !== id) box.innerHTML = BS.esq('cartoes');
    try { D = await rpc('min_dados', { p_min: id }); } catch (e) { if (box.isConnected) box.innerHTML = `<p class="erro">Não foi possível abrir o ministério: ${esc(erroTx(e))}</p>`; return; }
    if (!box.isConnected) return;
    if (!abas().some(a => a[0] === aba)) aba = 'geral';
    pintar(box);
  }
  const abas = () => arte() ? [['geral', 'Visão geral', 'home'], ['pecas', 'Peças e roteiros', 'scroll'], ['elenco', 'Equipe e elenco', 'users'], ['ensaios', 'Ensaios', 'cal'], ['fig', 'Figurino e cenário', 'shirt']]
    : [['geral', 'Visão geral', 'home'], ['elenco', 'Equipe', 'users'], ['ensaios', 'Ensaios e reuniões', 'cal']].concat(D.min.inv_setor_id ? [['fig', 'Materiais', 'shirt']] : []);
  function pintar(box) {
    box = box || $('minAdm'); if (!box) return;
    const sr = semResposta().length, lid = lideres().map(l => l.nome).join(', ');
    box.innerHTML = `<div class="mn">
      <header class="mn-hd"><span class="mn-hic">${ic(D.min.icone)}</span><div class="mn-tx"><h1>${esc(D.min.nome)}</h1><div class="mut">${esc(D.min.descricao || (arte() ? 'Teatro, dança e coreografia' : 'Ministério'))}${lid ? ' · Líder: ' + esc(lid) : ''}</div></div>
        ${arte() ? `<label class="mn-bus">${ic('search')}<input id="mnQ" type="search" placeholder="Buscar peça, pessoa ou papel" aria-label="Buscar" value="${esc(busca)}"></label>` : ''}
        <button type="button" class="btn" id="mnPalco">${ic('clap')}Modo ensaio</button>
        ${arte() ? `<button type="button" class="btn pri" id="mnNova">${ic('plus')}Nova peça</button>` : `<button type="button" class="btn pri" id="mnNovoE">${ic('plus')}Marcar ensaio</button>`}</header>
      <nav class="mn-tabs" role="tablist">${abas().map(([k, t]) => `<button type="button" role="tab" class="${k === aba ? 'on' : ''}" data-mt="${k}">${esc(t)}${k === 'elenco' && sr ? ` <span class="mn-sel">${sr} sem resposta</span>` : ''}</button>`).join('')}</nav>
      <section id="mnVw"></section></div>`;
    $$(box, '[data-mt]').forEach(b => b.onclick = () => ir(b.dataset.mt));
    if ($('mnQ')) $('mnQ').oninput = e => { busca = e.target.value; if (aba !== 'pecas') ir('pecas', true); else vista(); };
    $('mnPalco').onclick = () => escolherPalco();
    if ($('mnNova')) $('mnNova').onclick = () => pecaForm(null);
    if ($('mnNovoE')) $('mnNovoE').onclick = () => ensaioForm(null);
    vista();
  }
  function ir(k, manterFoco) {
    aba = k; $$(document, '[data-mt]').forEach(b => b.classList.toggle('on', b.dataset.mt === k));
    if (K.marcar) K.marcar(M, k);
    vista(); if (manterFoco && $('mnQ')) { const q = $('mnQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }
  const recarregar = async () => { try { D = await rpc('min_dados', { p_min: M }); } catch (e) { return BS.alerta(erroTx(e)); } pintar(); };
  function vista() { const v = $('mnVw'); if (!v) return; v.innerHTML = (V[aba] || V.geral)(); ligar(v); }

  const semResposta = () => D.prox_ensaio ? (D.equipe || []).filter(e => !e.resposta) : [];
  const proxPeca = () => (D.pecas || []).filter(p => p.situacao !== 'arquivada' && p.data && p.data >= D.hoje).sort((a, b) => a.data.localeCompare(b.data))[0]
    || (D.pecas || []).find(p => p.situacao !== 'arquivada');
  const pct = p => p.check.length ? Math.round(p.check.filter(c => c.feito).length / p.check.length * 100) : 0;
  const ensLinha = (e, cls) => { const d = dt(e.inicio); return `<div class="mn-ens ${cls || ''}"><div class="mn-dt">${dd(d)}<small>${esc(sem(d))}</small></div><div class="mn-tx"><b>${esc(e.peca || 'Ensaio')}</b><div class="mut">${hh(d)}${e.fim ? ' às ' + hh(dt(e.fim)) : ''}${e.local ? ' · ' + esc(e.local) : ''}</div></div><span class="mut">${e.sim}/${D.equipe.length}</span></div>`; };

  const V = {
    geral() {
      const pa = (D.pecas || []).filter(p => p.situacao !== 'arquivada'), fu = futuros(), p = proxPeca(), conf = (D.equipe || []).filter(e => e.resposta === 'sim').length;
      const dias = p && p.data ? diasAte(p.data) : null, e0 = fu[0];
      const k = (i, b, t, al) => `<div class="card mn-kpi ${al ? 'al' : ''}"><span class="mn-kic">${ic(i)}</span><div><b>${b}</b><span class="mut">${t}</span></div></div>`;
      const kp = arte() ? k('clap', pa.length, 'peças em andamento') + k('clock', dias === null ? '—' : dias === 0 ? 'Hoje' : dias + (dias === 1 ? ' dia' : ' dias'), p ? 'para ' + esc(p.titulo.length > 22 ? p.titulo.slice(0, 22) + '…' : p.titulo) : 'sem data marcada')
        : k('cal', e0 ? dd(dt(e0.inicio)) : '—', e0 ? 'próximo · ' + hh(dt(e0.inicio)) : 'nenhum marcado') + k('alert', semResposta().length, 'sem resposta', semResposta().length > 0);
      let hero = '';
      if (arte() && p) { const c = pct(p);
        hero = `<div class="mn-hero"><div><span class="mn-tg">Próxima apresentação${p.ocasiao ? ' · ' + esc(p.ocasiao) : ''}</span><h2>${esc(p.titulo)}</h2>${p.sinopse ? `<p>${esc(p.sinopse)}</p>` : ''}
          <div class="mn-meta">${p.data ? `<span>${ic('cal')}${dataBR(p.data)}${p.hora ? ' · ' + p.hora.slice(0, 5) : ''}</span>` : ''}${p.duracao ? `<span>${ic('clock')}${p.duracao} min</span>` : ''}<span>${ic('users')}${p.elenco.length} no elenco</span>${p.unidade_id && K.multi ? `<span>${ic('pin')}${esc(K.nomeUnid(p.unidade_id))}</span>` : ''}</div></div>
          <div class="mn-prep"><div class="mn-prep-t"><span>Preparação</span><span>${c}%</span></div><div class="mn-bar"><i style="width:${c}%"></i></div>
          ${p.check.map(x => `<div class="mn-li ${x.feito ? '' : 'n'}">${ic(x.feito ? 'check' : 'circle')}${esc(x.nome)}</div>`).join('')}
          <button type="button" class="btn" data-peca="${p.id}">Abrir roteiro e cenas</button></div></div>`;
      } else if (arte()) hero = `<div class="card mn-vazio">${ic('mask')}<b>Nenhuma peça ainda</b><p class="mut">Crie a primeira peça ou apresentação.</p><button type="button" class="btn pri" data-novapeca>${ic('plus')} Nova peça</button></div>`;
      else if (e0) { const d = dt(e0.inicio);
        hero = `<div class="mn-hero"><div><span class="mn-tg">Próximo ensaio</span><h2>${esc(sem(d))}, ${dd(d)} às ${hh(d)}</h2>${e0.obs ? `<p>${esc(e0.obs)}</p>` : ''}<div class="mn-meta">${e0.local ? `<span>${ic('pin')}${esc(e0.local)}</span>` : ''}<span>${ic('users')}${e0.sim} de ${D.equipe.length} confirmaram</span></div></div>
          <div class="mn-prep"><div class="mn-prep-t"><span>Respostas</span><span>${D.equipe.length ? Math.round(e0.sim / D.equipe.length * 100) : 0}%</span></div><div class="mn-bar"><i style="width:${D.equipe.length ? Math.round(e0.sim / D.equipe.length * 100) : 0}%"></i></div>
          <button type="button" class="btn" data-palcoe="${e0.id}">Abrir Modo ensaio</button></div></div>`; }
      // precisa de atenção
      const at = [], sr = semResposta();
      if (sr.length && D.prox_ensaio) { const e = ensaioDe(D.prox_ensaio);
        at.push(`<div class="mn-al">${ic('alert')}<div><b>${sr.length} ${sr.length === 1 ? 'pessoa sem resposta' : 'pessoas sem resposta'}</b> para o ensaio de ${e ? esc(sem(dt(e.inicio))) + ' ' + dd(dt(e.inicio)) : 'breve'}<div class="mut">${sr.slice(0, 6).map(x => esc(x.nome)).join(', ')}${sr.length > 6 ? '…' : ''}</div><button type="button" class="btn peq" data-lembrar="${D.prox_ensaio}">Lembrar no app</button></div></div>`); }
      (D.pecas || []).filter(x => x.situacao !== 'arquivada').forEach(x => x.elenco.filter(el => el.resposta === 'nao').forEach(el =>
        at.push(`<div class="mn-al">${ic('alert')}<div><b>${esc(el.nome.split(' ')[0])} não pode</b> em "${esc(x.titulo)}"<div class="mut">Papel: ${esc(el.papel)} · escolher substituto</div><button type="button" class="btn peq" data-peca="${x.id}">Abrir a peça</button></div></div>`)));
      (D.pecas || []).filter(x => x.situacao !== 'arquivada' && x.data && diasAte(x.data) >= 0 && diasAte(x.data) <= 14 && pct(x) < 100).forEach(x =>
        at.push(`<div class="mn-al">${ic('alert')}<div><b>${esc(x.titulo)}</b> em ${diasAte(x.data)} dia(s) com a preparação em ${pct(x)}%<div class="mut">Falta: ${x.check.filter(c => !c.feito).map(c => esc(c.nome)).join(', ')}</div></div></div>`));
      if (!lideres().length) at.push(`<div class="mn-al">${ic('alert')}<div><b>Ministério sem líder</b><div class="mut">O administrador aponta em Membros → Editar → Perfis.</div></div></div>`);
      return `<div class="mn-kpis">${kp}${k('users', D.equipe.length, 'na equipe · ' + conf + ' confirmados')}${k('cal', fu.length, 'ensaios marcados')}</div>${hero}
        <div class="mn-dois"><div class="card"><div class="mn-hdl"><h2>Próximos ensaios</h2><button type="button" class="btn peq" data-novoens>${ic('plus')}Marcar</button></div><div class="mn-lin">${fu.slice(0, 4).map(e => ensLinha(e)).join('') || '<p class="mut">Nenhum ensaio marcado.</p>'}</div></div>
        <div class="card"><div class="mn-hdl"><h2>Precisa de atenção</h2></div>${at.join('') || `<p class="mut mn-ok">${ic('check')} Tudo em dia.</p>`}</div></div>`;
    },
    pecas() {
      const q = BS.norm(busca || ''), L = (D.pecas || []).filter(p => !q || BS.norm([p.titulo, p.ocasiao, TIPO[p.tipo], p.sinopse, ...p.elenco.map(e => e.nome + ' ' + e.papel)].join(' ')).includes(q));
      if (!(D.pecas || []).length) return `<div class="card mn-vazio">${ic('scroll')}<b>Nenhuma peça ainda</b><button type="button" class="btn pri" data-novapeca>${ic('plus')} Nova peça</button></div>`;
      return L.length ? `<div class="mn-grid">${L.map(p => { const e = p.cenas.filter(c => c.feito).length;
        return `<button type="button" class="card mn-it" data-peca="${p.id}"><div class="mn-top">${pill(TIPO[p.tipo] + (p.ocasiao ? ' · ' + p.ocasiao : ''), 'az')}${sitPill(p.situacao)}</div><h3>${esc(p.titulo)}</h3>${p.sinopse ? `<span class="mut mn-sin">${esc(p.sinopse)}</span>` : ''}
          <div class="mut mn-row">${p.duracao ? `<span>${p.duracao} min</span>` : ''}${p.data ? `<span>${dataBR(p.data)}</span>` : ''}${p.roteiro ? `<span>${ic('file')}roteiro</span>` : ''}</div>
          <div class="mn-rod"><span>${e}/${p.cenas.length} cenas ensaiadas</span><span class="mn-ab">Abrir</span></div></button>`; }).join('')}</div>` : `<p class="mut">Nada encontrado para "${esc(busca)}".</p>`;
    },
    elenco() {
      const fs = ['Todos', ...(D.min.funcoes || [])], q = BS.norm(busca || '');
      const L = (D.equipe || []).filter(e => (fun === 'Todos' || e.funcao === fun) && (!q || BS.norm(e.nome + ' ' + (e.funcao || '')).includes(q)));
      const papeis = id => (D.pecas || []).filter(p => p.situacao !== 'arquivada').flatMap(p => p.elenco.filter(el => el.membro_id === id).map(el => el.papel));
      return `<div class="mn-chips">${fs.length > 1 ? fs.map(f => `<button type="button" class="${f === fun ? 'on' : ''}" data-fun="${esc(f)}">${esc(f)}</button>`).join('') : ''}<button type="button" class="btn peq pri mn-add" data-addeq>${ic('plus')}Adicionar à equipe</button></div>
        ${L.length ? `<div class="mn-grid">${L.map(e => { const pp = papeis(e.membro_id);
          return `<div class="card mn-pes"><span class="mn-av">${esc(ini(e.nome))}</span><div class="mn-tx"><b>${esc(e.nome)}</b><div class="mut">${e.papel === 'lider' ? 'Líder' : esc(e.funcao || 'Voluntário')}${pp.length ? ' · ' + esc(pp.join(', ')) : ''}${e.papel === 'lider' && e.funcao ? ' · ' + esc(e.funcao) : ''}</div></div>
            <div class="mn-pa">${D.prox_ensaio ? respPill(e.resposta) : ''}<span class="mn-bts"><a class="mn-x" href="${esc(zap(e.telefone, 'Oi, ' + e.nome.split(' ')[0] + '! '))}" target="_blank" rel="noopener" title="WhatsApp" aria-label="WhatsApp">${ic('zap')}</a><button type="button" class="mn-x" data-edeq="${e.membro_id}" title="Editar" aria-label="Editar">${ic('edit')}</button></span></div></div>`; }).join('')}</div>`
          : '<p class="mut">Ninguém aqui ainda. Toque em "Adicionar à equipe".</p>'}
        <p class="mut mn-nota">A situação vem da resposta da pessoa no app (Confirmo / Não posso) para o próximo ensaio. O líder não marca por ela.</p>`;
    },
    ensaios() {
      const fu = futuros(), pas = (D.ensaios || []).filter(e => !fu.includes(e)).reverse();
      const card = e => { const d = dt(e.inicio), fut = fu.includes(e);
        return `<div class="card mn-ens ${fut ? '' : 'pas'}"><div class="mn-dt">${dd(d)}<small>${esc(sem(d))}</small></div><div class="mn-tx"><b>${esc(e.peca || (arte() ? 'Ensaio geral' : 'Ensaio'))}</b> ${pill(hh(d) + (e.fim ? ' às ' + hh(dt(e.fim)) : ''), 'az')}<div class="mut">${esc(e.local || '')}</div>${e.obs ? `<div class="mn-obs">${esc(e.obs)}</div>` : ''}</div>
          <div class="mn-pa"><span class="mut">${fut ? `${e.sim} de ${D.equipe.length} confirmaram${e.nao ? ' · ' + e.nao + ' não pode' + (e.nao > 1 ? 'm' : '') : ''}` : `${e.presentes} presente${e.presentes === 1 ? '' : 's'}`}</span>
            <span class="mn-bts"><button type="button" class="btn peq" data-palcoe="${e.id}">${ic('clap')}Modo ensaio</button>${fut ? `<button type="button" class="btn peq" data-lembrar="${e.id}">Lembrar</button>` : ''}<button type="button" class="btn peq" data-edens="${e.id}">Editar</button><button type="button" class="btn peq" data-exens="${e.id}">Excluir</button></span></div></div>`; };
      return `<div class="mn-topo"><button type="button" class="btn pri" data-novoens>${ic('plus')}Marcar ensaio</button></div><div class="mn-lin">${fu.map(card).join('') || '<p class="mut">Nenhum ensaio marcado.</p>'}</div>
        ${pas.length ? `<details class="mn-pas"><summary>Ensaios que já passaram (${pas.length})</summary><div class="mn-lin">${pas.map(card).join('')}</div></details>` : ''}`;
    },
    fig() {
      if (!D.min.inv_setor_id) return `<div class="card mn-vazio">${ic('shirt')}<b>Use o Inventário</b><p class="mut">Figurino, cenário, som e luz ficam no Inventário, setor ${esc(D.min.nome)}. Peça ao administrador para preparar o Inventário (Operação → Inventário); o setor é criado sozinho.</p></div>`;
      if (invItens === null) { carregarInv(); return BS.esq('lista'); }
      if (invItens === false) return '<p class="erro">Não foi possível ler o Inventário.</p>';
      const EST = { novo: ['Novo', 'ok'], bom: ['Bom', 'ok'], reparo: ['Em reparo', 'vm'], quebrado: ['Quebrado', 'vm'] };
      return `<div class="mn-faixa"><b>É o Inventário, setor ${esc(D.min.nome)}.</b> Nada é cadastrado duas vezes. Para reservar um item para outra área ou cadastrar um novo, abra o Inventário.<a class="btn peq" href="admin.html?aba=inventario">${ic('shirt')}Abrir o Inventário</a></div>
        ${invItens.length ? `<div class="mn-tab"><table class="mn-ls"><thead><tr><th>Item</th><th class="mn-hm">Categoria</th><th>Qtd</th><th>Situação</th></tr></thead><tbody>${invItens.map(x => { const e = x.emp, est = EST[x.estado] || EST.bom;
          return `<tr><td><b>${esc(x.nome)}</b><div class="mn-cod">${esc(x.codigo || '')}</div></td><td class="mn-hm">${esc(x.categoria || '')}</td><td>${x.quantidade || 1}</td><td>${e ? pill(e.status === 'entregue' ? 'Com ' + (e.para_nome || '') : 'Separado', e.status === 'entregue' ? 'am' : 'az') : (x.estado === 'reparo' || x.estado === 'quebrado' ? pill(est[0], est[1]) : pill('No setor', 'ok'))}</td></tr>`; }).join('')}</tbody></table></div>`
          : '<p class="mut">Nenhum item no setor ainda. Cadastre no Inventário escolhendo este setor.</p>'}`;
    }
  };
  async function carregarInv() {
    try { const d = await rpc('inv_dados'); invItens = (d.itens || []).filter(x => x.setor_id === D.min.inv_setor_id && x.situacao === 'ativo'); } catch (e) { invItens = false; }
    if (aba === 'fig') vista();
  }

  function ligar(v) {
    $$(v, '[data-peca]').forEach(b => b.onclick = () => ficha(b.dataset.peca));
    $$(v, '[data-novapeca]').forEach(b => b.onclick = () => pecaForm(null));
    $$(v, '[data-novoens]').forEach(b => b.onclick = () => ensaioForm(null));
    $$(v, '[data-edens]').forEach(b => b.onclick = () => ensaioForm(ensaioDe(b.dataset.edens)));
    $$(v, '[data-exens]').forEach(b => b.onclick = async () => { const e = ensaioDe(b.dataset.exens), fut = futuros().includes(e);
      if (!await BS.excluir('Excluir este ensaio?', fut ? 'A equipe recebe um aviso de que o ensaio foi cancelado.' : 'As presenças desse ensaio também saem.')) return;
      if (await acao('min_ensaio_excluir', { p_id: e.id }, 'Ensaio excluído')) recarregar(); });
    $$(v, '[data-lembrar]').forEach(b => b.onclick = async () => { b.disabled = true; const n = await acao('min_lembrar', { p_ensaio: b.dataset.lembrar });
      b.disabled = false; if (n !== false) BS.aviso(n ? `Lembrete enviado para ${n} pessoa${n > 1 ? 's' : ''}` : 'Todos já responderam'); });
    $$(v, '[data-palcoe]').forEach(b => b.onclick = () => palco(b.dataset.palcoe));
    $$(v, '[data-fun]').forEach(b => b.onclick = () => { fun = b.dataset.fun; vista(); });
    $$(v, '[data-addeq]').forEach(b => b.onclick = () => equipeForm(null));
    $$(v, '[data-edeq]').forEach(b => b.onclick = () => equipeForm((D.equipe || []).find(e => e.membro_id === b.dataset.edeq)));
  }

  // ---------- equipe (líder) ----------
  async function equipeForm(e) {
    const n = !e; let pes = [];
    if (n) { try { pes = await rpc('min_pessoas', { p_min: M }); } catch (x) { return BS.alerta(erroTx(x)); } }
    const ja = new Set((D.equipe || []).map(x => x.membro_id)); let sel = e ? e.membro_id : null;
    const fs = D.min.funcoes || [];
    K.abrirModal(`<form class="mn-form" id="eqF"><h2>${n ? 'Adicionar à equipe' : esc(e.nome)}</h2><div class="mn-frm">
      ${n ? `<label class="mn-w2">Pessoa *<input type="search" id="eqB" placeholder="Digite um nome" autocomplete="off"></label><ul class="mn-pl mn-w2" id="eqL"></ul><div class="mn-w2" id="eqS"></div>` : ''}
      <label>Função${fs.length ? `<select id="eqFu"><option value="">—</option>${fs.map(f => `<option ${e && e.funcao === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}${e && e.funcao && !fs.includes(e.funcao) ? `<option selected>${esc(e.funcao)}</option>` : ''}</select>` : `<input id="eqFu" maxlength="40" value="${esc(e && e.funcao || '')}" placeholder="Ex.: Ator, Som">`}</label>
      ${D.admin ? `<label>Papel<select id="eqP"><option value="voluntario" ${!e || e.papel !== 'lider' ? 'selected' : ''}>Voluntário</option><option value="lider" ${e && e.papel === 'lider' ? 'selected' : ''}>Líder</option></select></label>` : ''}
      </div><p class="erro" id="eqE"></p>
      <div class="linha-acoes">${!n && (D.admin || e.papel !== 'lider') ? `<button type="button" class="btn mn-exc" id="eqX">Tirar da equipe</button>` : ''}<button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">Salvar</button></div></form>`);
    if (n) { const lista = () => { const q = BS.norm($('eqB').value || ''); const f = q ? pes.filter(p => !ja.has(p.id) && BS.norm(p.nome).includes(q)).slice(0, 8) : [];
        $('eqL').innerHTML = f.map(p => `<li><button type="button" data-pa="${p.id}"><b>${esc(p.nome)}</b><span class="mut">Escolher</span></button></li>`).join('');
        $$($('eqL'), '[data-pa]').forEach(b => b.onclick = () => { sel = b.dataset.pa; $('eqS').innerHTML = `<span class="mn-pill az">${esc((pes.find(p => p.id === sel) || {}).nome)}</span>`; $('eqB').value = ''; lista(); }); };
      $('eqB').oninput = lista; $('eqB').focus(); }
    if ($('eqX')) $('eqX').onclick = async () => { if (!await BS.excluir(`Tirar ${e.nome.split(' ')[0]} da equipe?`, 'Sai também do elenco das peças que ainda vão acontecer.', { sim: 'Tirar' })) return;
      if (await acao('min_equipe_tirar', { p_min: M, p_membro: e.membro_id }, 'Tirado da equipe')) { K.fecharModal(); recarregar(); } };
    $('eqF').onsubmit = async ev => { ev.preventDefault(); if (!sel) { $('eqE').textContent = 'Escolha a pessoa.'; return; }
      const r = await acao('min_equipe_salvar', { p_min: M, p_membro: sel, p_papel: $('eqP') ? $('eqP').value : null, p_funcao: $('eqFu').value }, n ? 'Adicionado à equipe' : 'Salvo');
      if (r !== false) { K.fecharModal(); if (K.recarregarMenu && $('eqP')) K.recarregarMenu(); recarregar(); } };
  }

  // ---------- peça ----------
  function pecaForm(p) {
    const n = !p; p = p || { titulo: '', tipo: 'teatro', ocasiao: '', data: '', hora: '', duracao: '', unidade_id: null, situacao: 'roteiro', sinopse: '', agenda_id: null };
    let tipo = p.tipo;
    K.abrirModal(`<form class="mn-form" id="pcF" novalidate><h2>${n ? 'Nova peça ou apresentação' : 'Editar peça'}</h2><div class="mn-frm">
      <label class="mn-w2">Título *<input id="pcT" maxlength="100" value="${esc(p.titulo)}" placeholder="Ex.: O Bom Samaritano"></label>
      <div class="mn-w2"><span class="mn-lb">Tipo</span><div class="mn-tipo q4" id="pcTi">${Object.entries(TIPO).map(([k, t]) => `<button type="button" data-tp="${k}" class="${k === tipo ? 'on' : ''}"><b>${t}</b></button>`).join('')}</div></div>
      <label>Ocasião<input id="pcO" maxlength="40" list="pcOl" value="${esc(p.ocasiao || '')}" placeholder="Ex.: Natal"><datalist id="pcOl">${OCAS.map(o => `<option value="${o}">`).join('')}</datalist></label>
      <label>Situação<select id="pcS">${Object.entries(SIT).map(([k, v]) => `<option value="${k}" ${k === p.situacao ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>
      <label>Data da apresentação<input type="date" id="pcD" value="${esc(p.data || '')}"></label>
      <label>Horário<input type="time" id="pcH" value="${esc((p.hora || '').slice(0, 5))}"></label>
      <label>Duração (min)<input type="number" id="pcDu" min="1" max="600" value="${esc(p.duracao || '')}" placeholder="25"></label>
      ${K.multi ? `<label>Unidade<select id="pcU"><option value="">Igreja toda</option>${K.unidades.filter(u => u.ativo || u.id === p.unidade_id).map(u => `<option value="${u.id}" ${u.id === p.unidade_id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></label>` : ''}
      <label class="mn-w2">Sinopse<textarea id="pcSi" rows="3" maxlength="1000" placeholder="Mensagem central da peça">${esc(p.sinopse || '')}</textarea></label>
      ${n ? '<label class="mn-w2">Roteiro (PDF, opcional)<input type="file" id="pcR" accept="application/pdf"></label>' : ''}
      <label class="mn-ck mn-w2"><input type="checkbox" id="pcA" ${n || p.agenda_id ? 'checked' : ''}> Publicar a apresentação na Agenda da igreja <span class="mut">(precisa de data e horário)</span></label>
      </div><p class="erro" id="pcE"></p>
      <div class="linha-acoes"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">${n ? 'Criar peça' : 'Salvar'}</button></div></form>`);
    $$($('pcTi'), '[data-tp]').forEach(b => b.onclick = () => { tipo = b.dataset.tp; $$($('pcTi'), '[data-tp]').forEach(y => y.classList.toggle('on', y === b)); });
    $('pcF').onsubmit = async ev => { ev.preventDefault(); const t = $('pcT').value.trim();
      if (t.length < 2) { $('pcE').textContent = 'Escreva o título.'; return $('pcT').focus(); }
      const arq = $('pcR') && $('pcR').files[0]; if (arq && (arq.type !== 'application/pdf' || arq.size > 10 * 1024 * 1024)) { $('pcE').textContent = 'O roteiro precisa ser PDF de até 10 MB.'; return; }
      const bt = ev.target.querySelector('button.pri'); bt.disabled = true;
      const r = await acao('min_peca_salvar', { p_id: n ? null : p.id, p_min: M, p: { titulo: t, tipo, ocasiao: $('pcO').value, data: $('pcD').value, hora: $('pcH').value, duracao: $('pcDu').value,
        unidade: $('pcU') ? $('pcU').value : '', situacao: $('pcS').value, sinopse: $('pcSi').value, agenda: $('pcA').checked } });
      if (r === false) { bt.disabled = false; return; }
      if (arq) await enviarRoteiro(r.id, arq);
      K.fecharModal(); BS.aviso(n ? 'Peça criada' : 'Peça salva'); if (r.aviso) BS.avisar('Atenção', { p: r.aviso });
      await recarregar(); if (n) ficha(r.id); };
  }
  async function enviarRoteiro(pid, arq) {
    const nome = (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2)).slice(0, 24);
    const path = `${K.eu.igreja_id}/${pid}/${nome}.pdf`;
    const { error } = await K.sb.storage.from('min-arquivos').upload(path, arq, { contentType: 'application/pdf', upsert: false });
    if (error) { BS.alerta('O roteiro não foi enviado: ' + erroTx(error)); return false; }
    const p = pecaDe(pid), ant = p && p.roteiro;
    if (await acao('min_roteiro', { p_peca: pid, p_path: path }) === false) { K.sb.storage.from('min-arquivos').remove([path]); return false; }
    if (ant) K.sb.storage.from('min-arquivos').remove([ant]);
    return true;
  }

  function ficha(id) {
    const p = pecaDe(id); if (!p) return;
    const eqOps = (D.equipe || []).map(e => `<option value="${e.membro_id}">${esc(e.nome)}</option>`).join('');
    const prox = futuros().find(e => e.peca_id === p.id);
    K.abrirModal(`<div class="mn-ficha"><div class="mn-fh"><span class="mn-sic">${ic('mask')}</span><div class="mn-tx"><h2>${esc(p.titulo)}</h2><div class="mut">${[TIPO[p.tipo], p.ocasiao, p.duracao ? p.duracao + ' min' : '', p.data ? dataBR(p.data) + (p.hora ? ' · ' + p.hora.slice(0, 5) : '') : ''].filter(Boolean).map(esc).join(' · ')}${p.agenda_id ? ' · na Agenda' : ''}</div></div>${sitPill(p.situacao)}<button type="button" class="mn-x" data-fechar aria-label="Fechar">${ic('x')}</button></div>
      <div class="mn-fic"><div>
        ${p.sinopse ? `<div class="mn-dl"><small>Sinopse</small>${esc(p.sinopse)}</div>` : ''}
        <h3>Cenas <span class="mut">(toque para marcar como ensaiada)</span></h3><div id="fcC"></div>
        <div class="mn-add2"><input id="fcCn" maxlength="100" placeholder="Nova cena"><input id="fcCm" type="number" min="0" max="300" placeholder="min" aria-label="Minutos"><button type="button" class="btn peq" id="fcCa">${ic('plus')}Cena</button></div>
        <h3>Elenco</h3><div id="fcE"></div>
        ${D.equipe.length ? `<div class="mn-add2"><select id="fcEm" aria-label="Pessoa"><option value="">Pessoa da equipe</option>${eqOps}</select><input id="fcEp" maxlength="80" placeholder="Papel (ex.: Pedro)"><button type="button" class="btn peq" id="fcEa">${ic('plus')}Elenco</button></div>` : '<p class="mut">Coloque pessoas na equipe para montar o elenco.</p>'}
      </div><div>
        <div class="card mn-ckl"><h3>Checklist de produção</h3><div id="fcK"></div><div class="mn-add2"><input id="fcKn" maxlength="100" placeholder="Novo item"><button type="button" class="btn peq" id="fcKa">${ic('plus')}</button></div></div>
        <div class="mn-acs">
          ${p.roteiro ? `<button type="button" class="btn" id="fcRo">${ic('file')}Roteiro em PDF</button><label class="btn">${ic('file')}Trocar roteiro<input type="file" id="fcRf" accept="application/pdf" hidden></label><button type="button" class="btn" id="fcRx">Tirar roteiro</button>`
            : `<label class="btn">${ic('file')}Enviar roteiro (PDF)<input type="file" id="fcRf" accept="application/pdf" hidden></label>`}
          <button type="button" class="btn" id="fcPal">${ic('clap')}Modo ensaio</button><button type="button" class="btn" id="fcEns">${ic('cal')}Marcar ensaio</button>
          <button type="button" class="btn" id="fcEd">${ic('edit')}Editar peça</button><button type="button" class="btn mn-exc" id="fcX">Excluir</button></div>
      </div></div></div>`);
    const item = (x, k) => `<div class="mn-cena ${x.feito ? 'ok' : ''}"><button type="button" class="mn-cb" data-it="${x.id}" data-v="${x.feito ? 0 : 1}">${ic(x.feito ? 'check' : 'circle')}<span>${k}${esc(x.nome)}</span>${x.minutos ? `<small class="mut">${x.minutos} min</small>` : ''}</button><button type="button" class="mn-x mn-x2" data-itx="${x.id}" aria-label="Excluir">${ic('x')}</button></div>`;
    const pint = () => { const q = pecaDe(id); if (!q || !$('fcC')) return;
      $('fcC').innerHTML = q.cenas.map((c, i) => item(c, `Cena ${i + 1} · `)).join('') || '<p class="mut">Nenhuma cena ainda.</p>';
      $('fcK').innerHTML = q.check.map(c => item(c, '')).join('') || '<p class="mut">Sem itens.</p>';
      $('fcE').innerHTML = q.elenco.map(el => `<div class="mn-pes mn-pes2"><span class="mn-av sm">${esc(ini(el.nome))}</span><div class="mn-tx"><b>${esc(el.papel)}</b><div class="mut">${esc(el.nome)}</div></div>${prox ? respPill(el.resposta) : ''}<button type="button" class="mn-x mn-x2" data-elx="${el.id}" aria-label="Tirar do elenco">${ic('x')}</button></div>`).join('') || '<p class="mut">Ninguém no elenco ainda.</p>';
      $$(document, '#modalCorpo [data-it]').forEach(b => b.onclick = async () => { b.disabled = true; if (await acao('min_item_marcar', { p_id: b.dataset.it, p_feito: b.dataset.v === '1' }) !== false) await atualiza(); else b.disabled = false; });
      $$(document, '#modalCorpo [data-itx]').forEach(b => b.onclick = async () => { if (!await BS.confirmar('Excluir este item?', { sim: 'Excluir', ic: 'trash' })) return; if (await acao('min_item_excluir', { p_id: b.dataset.itx }) !== false) await atualiza(); });
      $$(document, '#modalCorpo [data-elx]').forEach(b => b.onclick = async () => { if (!await BS.confirmar('Tirar do elenco?', { sim: 'Tirar', ic: 'users' })) return; if (await acao('min_elenco_excluir', { p_id: b.dataset.elx }) !== false) await atualiza(); });
    };
    const atualiza = async () => { try { D = await rpc('min_dados', { p_min: M }); } catch (e) { return; } pint(); vista(); };
    pint();
    const add = async (tp, nEl, mEl) => { const nome = $(nEl).value.trim(); if (!nome) return $(nEl).focus();
      if (await acao('min_item_salvar', { p_id: null, p_peca: id, p_tipo: tp, p_nome: nome, p_minutos: mEl && $(mEl).value ? +$(mEl).value : null }) !== false) { $(nEl).value = ''; if (mEl) $(mEl).value = ''; await atualiza(); $(nEl).focus(); } };
    $('fcCa').onclick = () => add('c', 'fcCn', 'fcCm'); $('fcKa').onclick = () => add('k', 'fcKn');
    $('fcCn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add('c', 'fcCn', 'fcCm'); } };
    $('fcKn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add('k', 'fcKn'); } };
    if ($('fcEa')) $('fcEa').onclick = async () => { const m = $('fcEm').value, pp = $('fcEp').value.trim(); if (!m) return $('fcEm').focus(); if (!pp) return $('fcEp').focus();
      if (await acao('min_elenco_salvar', { p_id: null, p_peca: id, p_membro: m, p_papel: pp }) !== false) { $('fcEp').value = ''; $('fcEm').value = ''; await atualiza(); } };
    if ($('fcRo')) $('fcRo').onclick = async () => { const w = window.open('', '_blank'); const u = await BS.urlDe('min-arquivos', p.roteiro); if (!u) { if (w) w.close(); return BS.alerta('Roteiro indisponível.'); } if (w) w.location = u; else location.href = u; };
    $('fcRf').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.type !== 'application/pdf' || f.size > 10 * 1024 * 1024) return BS.alerta('Use um PDF de até 10 MB.');
      BS.aviso('Enviando o roteiro…'); if (await enviarRoteiro(id, f)) { BS.aviso('Roteiro salvo'); await atualiza(); ficha(id); } };
    if ($('fcRx')) $('fcRx').onclick = async () => { if (!await BS.excluir('Tirar o roteiro?', 'O PDF é apagado.', { sim: 'Tirar' })) return;
      const ant = p.roteiro; if (await acao('min_roteiro', { p_peca: id, p_path: null }, 'Roteiro tirado') !== false) { K.sb.storage.from('min-arquivos').remove([ant]); await atualiza(); ficha(id); } };
    $('fcPal').onclick = () => { const e = futuros().find(x => x.peca_id === id) || futuros()[0]; K.fecharModal(); e ? palco(e.id, id) : palcoSem(id); };
    $('fcEns').onclick = () => ensaioForm(null, id);
    $('fcEd').onclick = () => pecaForm(pecaDe(id));
    $('fcX').onclick = async () => { if (!await BS.excluir(`Excluir "${p.titulo}"?`, 'Cenas, elenco e checklist saem junto. Os ensaios ficam, sem a peça.' + (p.agenda_id ? ' O evento sai da Agenda.' : ''), { marcar: 'Entendo que isso não pode ser desfeito' })) return;
      const ant = p.roteiro; if (await acao('min_peca_excluir', { p_id: id }, 'Peça excluída') !== false) { if (ant) K.sb.storage.from('min-arquivos').remove([ant]); K.fecharModal(); recarregar(); } };
  }

  // ---------- ensaio ----------
  function ensaioForm(e, pecaId) {
    const n = !e, d = e ? dt(e.inicio) : null, f = e && e.fim ? dt(e.fim) : null;
    const ps = (D.pecas || []).filter(p => p.situacao !== 'arquivada' || (e && p.id === e.peca_id));
    K.abrirModal(`<form class="mn-form" id="enF" novalidate><h2>${n ? 'Marcar ensaio' : 'Editar ensaio'}</h2><div class="mn-frm">
      ${arte() ? `<label class="mn-w2">Peça<select id="enP"><option value="">Ensaio geral (sem peça)</option>${ps.map(p => `<option value="${p.id}" ${(e ? e.peca_id : pecaId) === p.id ? 'selected' : ''}>${esc(p.titulo)}</option>`).join('')}</select></label>` : ''}
      <label>Data *<input type="date" id="enD" value="${d ? isoLocal(d) : ''}" ${n ? `min="${D.hoje}"` : ''}></label>
      <label>Começa *<input type="time" id="enI" value="${d ? hh(d) : ''}"></label>
      <label>Termina<input type="time" id="enT" value="${f ? hh(f) : ''}"></label>
      <label>Local<input id="enL" maxlength="100" value="${esc(e && e.local || '')}" placeholder="Ex.: Templo principal"></label>
      <label class="mn-w2">O que vai ser feito<textarea id="enO" rows="2" maxlength="300" placeholder="Ex.: Passagem das cenas 1 a 4 com som e luz">${esc(e && e.obs || '')}</textarea></label>
      </div><p class="mut">${n ? 'A equipe recebe um aviso no app e um lembrete 24 h antes.' : 'Se mudar o horário, a equipe recebe um aviso.'}</p><p class="erro" id="enE"></p>
      <div class="linha-acoes"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn pri">${n ? 'Marcar e avisar' : 'Salvar'}</button></div></form>`);
    $('enF').onsubmit = async ev => { ev.preventDefault(); const dia = $('enD').value, hi = $('enI').value, ht = $('enT').value;
      if (!dia || !hi) { $('enE').textContent = 'Escolha a data e a hora de começar.'; return; }
      if (ht && ht <= hi) { $('enE').textContent = 'O fim precisa ser depois do começo.'; return; }
      const bt = ev.target.querySelector('button.pri'); bt.disabled = true;
      const r = await acao('min_ensaio_salvar', { p_id: n ? null : e.id, p_min: M, p_peca: $('enP') ? $('enP').value || null : null, p_inicio: dia + 'T' + hi, p_fim: ht ? dia + 'T' + ht : null, p_local: $('enL').value, p_obs: $('enO').value }, n ? 'Ensaio marcado e equipe avisada' : 'Ensaio salvo');
      if (r === false) { bt.disabled = false; return; } K.fecharModal(); recarregar(); };
  }

  // =====================================================================
  // MODO ENSAIO (tela escura: cronômetro, cenas, presença e QR)
  // =====================================================================
  function escolherPalco() {
    const fu = futuros(); if (!fu.length) return BS.avisar('Nenhum ensaio marcado', { p: 'Marque um ensaio para usar o Modo ensaio com presença e QR.' });
    const hoje = fu.find(e => isoLocal(dt(e.inicio)) === isoLocal(new Date()));
    if (hoje || fu.length === 1) return palco((hoje || fu[0]).id);
    K.abrirModal(`<div class="mn-form"><h2>Qual ensaio?</h2><div class="mn-lin">${fu.slice(0, 8).map(e => `<button type="button" class="mn-esc" data-pe="${e.id}">${ensLinha(e)}</button>`).join('')}</div>
      <div class="linha-acoes"><button type="button" class="btn" data-fechar>Cancelar</button></div></div>`);
    $$(document, '#modalCorpo [data-pe]').forEach(b => b.onclick = () => { K.fecharModal(); palco(b.dataset.pe); });
  }
  function palcoSem(pid) { BS.avisar('Marque um ensaio', { p: 'O Modo ensaio usa o ensaio para a presença e o QR. Marque um ensaio desta peça e abra de novo.' }); ensaioForm(null, pid); }
  async function qrTok(seg, jan) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seg + ':' + jan)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12); }

  async function palco(eid, pidPref) {
    if (palcoParar) palcoParar();
    const e = ensaioDe(eid); if (!e) return;
    let p = pecaDe(pidPref || e.peca_id), seg = 0, tim = null, cat = 0, vivo = true, lock = null, pres = [], qr = null, qrJan = null, qrOff = 0;
    if (p) { const i = p.cenas.findIndex(c => !c.feito); cat = i < 0 ? 0 : i; }
    const el = document.createElement('div'); el.className = 'mn-palco'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Modo ensaio');
    document.body.appendChild(el); document.body.classList.add('mn-palco-on');
    const d = dt(e.inicio);
    el.innerHTML = `<div class="mn-ph"><button type="button" class="btn peq" id="plSair" aria-label="Sair">${ic('x')}</button><h2>${esc(p ? p.titulo : D.min.nome)} · ${esc(sem(d))} ${dd(d)}</h2><button type="button" class="btn peq" id="plQr">${ic('qr')}QR de presença</button></div>
      <div class="mn-relo" id="plRelo">00:00</div><div class="mn-psub" id="plSub"></div>
      <div class="mn-pbts"><button type="button" class="btn pri" id="plPlay">${ic('play')}Começar</button>${p && p.cenas.length ? '<button type="button" class="btn" id="plProx">Próxima cena</button>' : ''}</div>
      <div class="mn-pg2"><div class="mn-pbox"><h3>${p ? 'Cenas (toque para marcar como ensaiada)' : 'Ensaio'}</h3><div id="plCenas"></div></div><div class="mn-pbox"><h3 id="plPt">Presença</h3><div id="plPres"></div></div></div>
      <div class="mn-qrw oculto" id="plQrW"><div class="mn-qrc"><div id="plQrB" class="mn-qrb"></div><div class="mn-qrbar"><i id="plQrT"></i></div><p>Equipe: app Gideão → Meus ministérios → <b>Marcar presença</b>, ou a câmera do celular.</p><button type="button" class="btn" id="plQrF">Fechar QR</button></div></div>`;
    const pintaCenas = () => {
      const c = $('plCenas'); if (!c) return;
      if (!p) { c.innerHTML = `<p class="mn-pmut">${esc(e.obs || 'Sem roteiro de cenas.')}</p>`; $('plSub').textContent = e.local || ''; return; }
      c.innerHTML = p.cenas.map((x, i) => `<button type="button" class="mn-pcena ${i === cat ? 'at' : ''} ${x.feito ? 'ok' : ''}" data-pc="${i}">${ic(x.feito ? 'check' : 'circle')}<span>${i + 1}. ${esc(x.nome)}</span>${x.minutos ? `<small>${x.minutos} min</small>` : ''}</button>`).join('') || '<p class="mn-pmut">Nenhuma cena cadastrada.</p>';
      $('plSub').textContent = p.cenas.length ? `Cena ${cat + 1} de ${p.cenas.length}${p.duracao ? ' · previsto ' + p.duracao + ' min' : ''}` : (e.local || '');
      $$(c, '[data-pc]').forEach(b => b.onclick = async () => { const i = +b.dataset.pc; if (i === cat) await marcarCena(i, !p.cenas[i].feito); cat = i; pintaCenas(); });
    };
    const marcarCena = async (i, v) => { const x = p.cenas[i]; x.feito = v; pintaCenas(); if (await acao('min_item_marcar', { p_id: x.id, p_feito: v }) === false) { x.feito = !v; pintaCenas(); } };
    const pintaPres = () => { const b = $('plPres'); if (!b) return; const n = pres.filter(x => x.presente).length;
      $('plPt').textContent = `Presença · ${n} de ${pres.length}`;
      b.innerHTML = pres.map(x => `<div class="mn-ppes"><span>${esc(x.nome)}<br><small>${esc(x.funcao || (x.resposta === 'sim' ? 'confirmou' : x.resposta === 'nao' ? 'disse que não pode' : 'sem resposta'))}</small></span><button type="button" class="${x.presente ? 's' : ''}" data-pp="${x.membro_id}">${x.presente ? 'Presente' : 'Marcar'}</button></div>`).join('') || '<p class="mn-pmut">Ninguém na equipe.</p>';
      $$(b, '[data-pp]').forEach(bt => bt.onclick = async () => { const x = pres.find(y => y.membro_id === bt.dataset.pp); x.presente = !x.presente; pintaPres();
        if (await acao('min_presenca', { p_ensaio: eid, p_membro: x.membro_id, p_presente: x.presente }) === false) { x.presente = !x.presente; pintaPres(); } }); };
    const lerPres = async () => { if (!vivo) return; try { pres = await rpc('min_ensaio_ver', { p_ensaio: eid }); } catch (x) { return; } if (vivo) pintaPres(); };
    const tiqueQr = async () => { if (!vivo || !qr || $('plQrW').classList.contains('oculto')) return; const ms = Date.now() + qrOff, j = Math.floor(ms / 30000);
      const t = $('plQrT'); if (t) t.style.width = (100 - (ms % 30000) / 300) + '%';
      if (j !== qrJan) { qrJan = j; const tok = await qrTok(qr.segredo, j), url = new URL('index.html', location.href).href + `#minpres?e=${eid}&t=${tok}`, svg = await BS.qrSvg(url, 320); if (vivo && qrJan === j && $('plQrB')) $('plQrB').innerHTML = svg; } };
    const travar = () => { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {}); };
    const relogio = () => { $('plRelo').textContent = String(seg / 60 | 0).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0'); };
    $('plPlay').onclick = () => { if (tim) { clearInterval(tim); tim = null; $('plPlay').innerHTML = ic('play') + 'Continuar'; } else { tim = setInterval(() => { seg++; relogio(); }, 1000); $('plPlay').textContent = 'Pausar'; } };
    if ($('plProx')) $('plProx').onclick = async () => { if (!p.cenas[cat].feito) await marcarCena(cat, true); cat = Math.min(cat + 1, p.cenas.length - 1); pintaCenas(); };
    $('plQr').onclick = async () => { if (!(window.crypto && crypto.subtle)) return BS.alerta('Este navegador não gera o QR.');
      if (!qr) { try { qr = await rpc('min_qr_abrir', { p_ensaio: eid }); qrOff = Number(qr.agora_ms) - Date.now(); } catch (x) { return BS.alerta(erroTx(x)); } }
      $('plQrW').classList.remove('oculto'); qrJan = null; tiqueQr(); };
    $('plQrF').onclick = () => $('plQrW').classList.add('oculto');
    const sair = () => { if (palcoParar) palcoParar(); };
    const tecla = ev => { if (ev.key === 'Escape') { if (!$('plQrW').classList.contains('oculto')) $('plQrW').classList.add('oculto'); else sair(); } };
    $('plSair').onclick = sair; document.addEventListener('keydown', tecla); document.addEventListener('visibilitychange', travar);
    const i1 = setInterval(tiqueQr, 1000), i2 = setInterval(lerPres, 5000);
    palcoParar = () => { vivo = false; clearInterval(i1); clearInterval(i2); if (tim) clearInterval(tim); document.removeEventListener('keydown', tecla); document.removeEventListener('visibilitychange', travar);
      try { if (lock) lock.release(); } catch (x) {} el.remove(); document.body.classList.remove('mn-palco-on'); palcoParar = null; recarregar(); };
    travar(); pintaCenas(); relogio(); lerPres();
  }
  window.addEventListener('popstate', () => { if (palcoParar) palcoParar(); });

  window.GID_MIN = { config, abrir, parar: () => { if (palcoParar) palcoParar(); } };
})();
