// Página do aluno: login, primeiro acesso, estudo, progresso e anotações
(function () {
  const diasLeitura = new Set(), capsLidos = new Set(), marcas = new Map(), notasV = new Map();
  let meuPlano = null, planosIgreja = [], igreja = null;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  // Fila offline: o que não conseguiu ir para o servidor fica guardado e vai quando a internet voltar
  const minhaFila = () => LS.get('bs-fila', []).filter(o => o.u === uid); // 1.62: a fila guarda de quem é cada item
  const enfileirar = op => { const f = LS.get('bs-fila', []); f.push({ ...op, u: uid }); LS.set('bs-fila', f.slice(-500)); avisoFila(); };
  // Faixa discreta: mostra quantas alterações ainda não foram para a nuvem
  function avisoFila() {
    const n = minhaFila().length; let el = document.getElementById('avisoFila');
    if (!n) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'avisoFila'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = `⏳ ${n} ${n === 1 ? 'alteração aguardando' : 'alterações aguardando'} internet` + (navigator.onLine ? ' · tentando enviar…' : '');
  }
  window.addEventListener('offline', avisoFila);
  setInterval(() => { if (navigator.onLine && minhaFila().length) enviarFila(); }, 60000);
  async function enviarFila() {
    if (!navigator.onLine || !uid || !membro) return;
    const f = LS.get('bs-fila', []); if (!f.length) return;
    const resto = [];
    for (const op of f) {
      if (op.u !== uid) { resto.push(op); continue; } // 1.62: item de outra conta fica guardado para ela
      let r = null;
      try {
        if (op.k === 'prog') r = op.feito ? await sb.from('progresso').upsert({ user_id: uid, igreja_id: membro.igreja_id, tipo: op.tipo, item: op.item, atualizado_em: op.em })
          : await sb.from('progresso').delete().match({ user_id: uid, tipo: op.tipo, item: op.item });
        else if (op.k === 'nota') r = await sb.from('anotacoes').upsert({ user_id: uid, chave: op.chave, texto: op.texto, atualizado_em: op.em });
        else if (op.k === 'marc') r = temMarca(op) ? await sb.from('marcacoes').upsert(linhaMarca(op.ref, op, op.em))
          : await sb.from('marcacoes').delete().match({ user_id: uid, ref: op.ref });
        else if (op.k === 'plano') r = op.parar ? await sb.from('planos_usuario').delete().eq('user_id', uid)
          : await sb.from('planos_usuario').upsert({ user_id: uid, igreja_id: membro.igreja_id, plano: op.plano, dias: op.dias, inicio: op.inicio, atualizado_em: op.em });
      } catch (e) { r = { error: e }; }
      if (r && r.error) resto.push(op);
    }
    LS.set('bs-fila', resto); avisoFila();
  }
  window.addEventListener('online', () => enviarFila());
  const salvarProgLocal = () => LS.set('bs-prog', [...[...lidos].map(i => ['topico', i]), ...[...capsLidos].map(i => ['cap', i]), ...[...semanasFeitas].map(i => ['semana', i])]);
  const diaLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function marcarDia() {
    const h = diaLocal(new Date()); diasLeitura.add(h);
    try { const a = JSON.parse(localStorage.getItem('bs-dias') || '[]'); if (!a.includes(h)) { a.push(h); localStorage.setItem('bs-dias', JSON.stringify(a.slice(-60))); } } catch (e) {}
  }
  function diasDaSemana() { // domingo a sábado
    const hoje = new Date(), ini = new Date(hoje); ini.setDate(hoje.getDate() - hoje.getDay());
    let n = 0; for (let i = 0; i < 7; i++) { const d = new Date(ini); d.setDate(ini.getDate() + i); if (diasLeitura.has(diaLocal(d))) n++; }
    return n;
  }
  const IC = {
    seta: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    volta: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    ok: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    chama: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#F2C46B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z"/></svg>',
    cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    lupa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    lapis: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
  };
  const { sb, esc, norm, telefoneLimpo, emailInterno, telefoneFormatado, markdown, mudarFonte, carregarConteudo, lembrar, setLembrar } = BS;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  let C = null, membro = null, uid = null;
  const lidos = new Set(), semanasFeitas = new Set(), citadoPor = {};
  const TIPO_ROTULO = { pessoa: '👤 Pessoa', tema: '🧵 Tema', lugar: '📍 Lugar', estudo: '✝️ Estudo', pergunta: '❓ Pergunta' };
  const perguntasCap = {}, capsPergunta = {}, capsPagCache = {};
  // Nomes de pessoas e lugares que viram link no texto da Bíblia. Só liga o nome ao estudo quando o estudo
  // cita aquele capítulo e o livro é um dos principais do estudo (evita ligar "José" de Gênesis em Mateus 1).
  let nomesIdx = null;
  function construirNomes() {
    nomesIdx = {}; const B = window.BS_BIBLIA; if (!B || !C) return nomesIdx;
    for (const [sl, p] of Object.entries(C.paginas)) {
      if (p.tipo !== 'pessoa' && p.tipo !== 'lugar') continue;
      const caps = new Set(), porLivro = {};
      B.inicio();
      p.md.split('\n').forEach(l => { if (/^#{1,3} /.test(l)) B.cabecalho(l);
        for (const m of B.linkar(l).matchAll(/data-r="([^.]+)\.(\d+)\./g)) { caps.add(m[1] + '.' + m[2]); porLivro[m[1]] = (porLivro[m[1]] || 0) + 1; } });
      const topo = Math.max(0, ...Object.values(porLivro));
      const principais = new Set(Object.keys(porLivro).filter(b => porLivro[b] >= 2 && porLivro[b] >= topo * 0.3));
      const formas = p.titulo.split(':')[0].replace(/^(O|A|Os|As)\s+/, '').split(/,\s*|\s+e\s+/).map(x => x.trim()).filter(x => x.length > 2 && /^[A-ZÀ-Ú]/.test(x));
      if (!formas.length) continue;
      const frase = ((p.md.match(/\*\*Em uma frase:\*\*\s*(.*)/) || [])[1] || '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a).replace(/\*\*/g, '');
      caps.forEach(k => { if (principais.has(k.split('.')[0])) (nomesIdx[k] ||= []).push({ sl, titulo: p.titulo, formas, frase }); });
    }
    // um nome que aponta para dois estudos no mesmo capítulo fica sem link
    Object.values(nomesIdx).forEach(lst => { const cont = {}; lst.forEach(x => x.formas.forEach(f => cont[f] = (cont[f] || 0) + 1)); lst.forEach(x => { x.formas = x.formas.filter(f => cont[f] === 1); }); });
    return nomesIdx;
  } // 'JHN.3' → [slugs de perguntas cuja passagem principal está nesse capítulo]

  $('fMenos').onclick = () => mudarFonte(-1);
  $('fMais').onclick = () => mudarFonte(1);
  $('btSair').onclick = async () => {
    await BS.desfazerJa(); if (!await BS.confirmar('Sair da conta?', { p: 'Para entrar de novo será preciso digitar telefone e senha.', sim: 'Sair', ic: 'logout' })) return;
    // as notificações deste aparelho deixam de ir para esta conta
    try { const sub = await inscricaoAtual(); if (sub) await sb.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); } catch (e) {}
    await sb.auth.signOut(); location.href = location.pathname;
  };
  const caixaLembrar = () => `<label style="display:flex;gap:10px;align-items:center;font-weight:400;margin:14px 0 4px"><input type="checkbox" id="lembrar" ${lembrar() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--az)"> Manter-me conectado neste aparelho</label>`;

  // Linha do tempo: [rótulo, título EXATO da página]. Só vira link se a página com esse título existir.
  // Linha do tempo agrupada em eras (ordem dos fatos). [rótulo, alvo, promessa?]
  const ERAS = [
    ['Criação e queda', [['Criação', 'A Criação'], ['A queda', 'Adão e Eva'], ['Dilúvio', 'Noé'], ['Babel', 'A Torre de Babel']]],
    ['Patriarcas', [['Abraão', 'Abraão'], ['Isaque', 'Isaque e Rebeca'], ['Jacó', 'Jacó'], ['José', 'José']]],
    ['Êxodo e Lei', [['Êxodo', 'Moisés']]],
    ['Conquista e Juízes', [['Conquista', 'Josué'], ['Juízes', 'Juízes']]],
    ['Reino unido', [['1º rei', 'Saul'], ['Davi', 'Davi'], ['Salomão', 'Salomão']]],
    ['Reino dividido', [['Reino dividido', 'O reino dividido'], ['Queda de Israel', 'Samaria']]],
    ['Exílio', [['Exílio', 'Babilônia']]],
    ['Retorno', [['Retorno', 'A volta do exílio'], ['Malaquias', 'Malaquias']]],
    ['Entre os Testamentos', [['400 anos', 'Os 400 anos entre Malaquias e Mateus']]],
    ['Jesus', [['Jesus nasce', '#j-o-nascimento-e-a-infancia-de-jesus'], ['A cruz', '#j-prisao-julgamentos-e-crucificacao'], ['Ressurreição', '#j-a-ressurreicao-e-a-ascensao']]],
    ['Igreja', [['A Igreja', '#j-pentecostes-e-o-nascimento-da-igreja'], ['Estêvão', 'Estêvão'], ['Paulo', 'Paulo'], ['Aos gentios', 'Cornélio'], ['Roma', 'Roma']]],
    ['Promessas futuras', [['A volta', '#j-a-volta-de-jesus', 1], ['Tudo novo', 'O Novo Céu e a Nova Terra', 1]]]
  ];
  const LINHA_TEMPO = ERAS.flatMap(([, its]) => its);
  // "#slug" = página pelo endereço; senão, pelo título exato (sem acento/maiúscula), nunca por apelido.
  function slugDoTempo(alvo) {
    if (alvo.startsWith('#')) return C.paginas[alvo.slice(1)] ? alvo.slice(1) : null;
    const n = norm(alvo);
    return Object.keys(C.paginas).find(sl => norm(C.paginas[sl].titulo) === n) || null;
  }
  const COMPLEMENTAR = 50; // trilhas com ordem >= 50 ficam em "Para estudar junto"

  // ---------------- início ----------------
  async function init() {
    const convite = new URLSearchParams(location.search).get('convite'), rec = new URLSearchParams(location.search).get('rec');
    if (rec) return telaNovaSenha(rec);
    const { data: { session } } = await sb.auth.getSession();
    if (convite) return telaConvite(convite, session);
    if (!session) {
      const c = LS.get('bs-membro', null);
      if (c && !navigator.onLine) return entrar({ id: c.user_id });
      return telaLogin();
    }
    entrar(session.user);
  }

  // 1.62: a memória do navegador é de uma conta só. Se outra conta entrar, apaga o que é pessoal (progresso, notas, diário, pedidos…)
  const LS_PESSOAL = ['bs-prog', 'bs-marc', 'bs-notasv', 'bs-meu-plano', 'bs-planos', 'bs-diario', 'bs-cuid', 'bs-celula', 'bs-igreja', 'bs-recados', 'bs-agenda', 'bs-bib-salvos', 'bs-dias', 'bs-ultima', 'bs-push'];
  function trocarDonoLocal() {
    let dono = null; try { dono = localStorage.getItem('bs-dono'); } catch (e) {}
    if (dono === uid) return;
    LS.set('bs-fila', LS.get('bs-fila', []).map(o => o.u ? o : { ...o, u: dono || uid })); // itens antigos sem dono: de quem estava antes
    if (dono) try { LS_PESSOAL.forEach(k => localStorage.removeItem(k)); } catch (e) {}
    try { localStorage.setItem('bs-dono', uid); } catch (e) {}
  }
  async function entrar(user) {
    uid = user.id;
    trocarDonoLocal(); // 1.62
    let { data: m, error } = await sb.from('membros').select('id,igreja_id,nome,papel,foto,permissoes').eq('user_id', uid).maybeSingle();
    if (error && /foto|permissoes|column/i.test(error.message || '')) ({ data: m, error } = await sb.from('membros').select('id,igreja_id,nome,papel').eq('user_id', uid).maybeSingle());
    if (m) m = { id: m.id, igreja_id: m.igreja_id, nome: m.nome, papel: m.papel, foto: m.foto || null, permissoes: m.permissoes || [] };
    if (error) { const c = LS.get('bs-membro', null); if (c && c.user_id === uid) m = c; }
    else if (m) LS.set('bs-membro', { ...m, user_id: uid });
    $('btSair').classList.remove('oculto');
    if (!m) {
      app.innerHTML = `<div class="auth"><div class="card"><h2>Conta sem cadastro</h2><p>Esta conta não está ligada a um cadastro ativo. Fale com o responsável pelo estudo.</p></div></div>`;
      return;
    }
    membro = m;
    // o aparelho (se já tem notificação ativada) passa a avisar quem acabou de entrar
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') inscricaoAtual().then(sub => { if (!sub) return; const j = sub.toJSON();
      sb.rpc('assumir_aparelho', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }).then(() => {}, () => {}); }).catch(() => {});
    const rIg = await sb.from('igrejas').select('*').eq('id', m.igreja_id).maybeSingle();
    if (rIg.error) igreja = LS.get('bs-igreja', null); else { igreja = rIg.data || null; LS.set('bs-igreja', igreja); }
    if (igreja && igreja.ativo === false) {
      app.innerHTML = `<div class="auth"><div class="card"><h2>Acesso suspenso</h2><p>O acesso da ${esc(igreja.nome)} está suspenso no momento. Fale com o responsável pela sua igreja.</p></div></div>`;
      return;
    }
    marcaIgreja();
    carregarIgrejaVida();
    if (m.papel === 'admin' || m.papel === 'lider') $('btAdmin').classList.remove('oculto'); // o texto vem dos perfis (botaoPainel)
    // 1.41 · acesso efetivo (perfis + permissões); sem o SQL 35, cai no minhas_funcoes
    const lerAcessoApp = async () => {
      const { data: a, error: ea } = await sb.rpc('meu_acesso');
      if (!ea && a) { membro.funcoes = a.funcoes || []; membro.perms = a.perms || []; membro.perfis = a.perfis || []; membro.papel = a.papel || membro.papel; if (a.nome_presidente) membro.nomePres = a.nome_presidente; return a; }
      if (membro.papel !== 'admin') { const { data: fs, error: ef } = await sb.rpc('minhas_funcoes'); membro.funcoes = ef ? (m.permissoes || []) : fs || []; }
      return null;
    };
    const botaoPainel = () => { const ba = $('btAdmin'), fs = membro.funcoes || [], pf = membro.perfis || [];
      const g0 = membro.papel !== 'membro' || pf.includes('pastor') || pf.includes('presidente') || (membro.perms || []).some(k => !['sala_kids', 'central', 'estacionamento', 'cuidado_pastoral'].includes(k)), ml = minLidApp(), gest = g0 || escResp || ml.length > 0;
      const cul = fs.some(k => ['midia', 'estacionamento', 'kids'].includes(k));
      ba.classList.toggle('oculto', !gest && !cul);
      // 1.44 · rótulo pelos perfis somados (ex.: Líder/Kids)
      const rot = [pf.includes('presidente') && (membro.nomePres || 'Presidente'), pf.includes('lider') && 'Líder', pf.includes('pastor') && 'Pastor', (pf.includes('kids') || fs.includes('kids')) && 'Kids', (pf.includes('midia') || fs.includes('midia')) && 'Mídia',
        fs.includes('estacionamento') && !fs.includes('midia') && 'Estacionamento', pf.includes('tesoureiro') && 'Tesoureiro', pf.includes('secretario') && 'Secretaria', ...ml.map(x => x.nome.replace(/^Minist[eé]rio (de |da |do )?/i, ''))].filter(Boolean).join('/');
      ba.textContent = ba.title = membro.papel === 'admin' || pf.includes('admin') ? 'Painel' : rot || (membro.papel === 'lider' ? 'Líder' : g0 ? 'Painel' : cul ? 'Avisar mídia' : 'Escala');
      ba.href = !g0 && !cul && escResp ? 'admin.html?aba=escala' : !g0 && !cul && ml.length ? 'admin.html?aba=min:' + ml[0].id + ':geral' : 'admin.html'; };
    refazPainel = botaoPainel;
    lerAcessoApp().then(a => { pintarMenuIg(); botaoPainel();
      if (a && BS.vigiarAcesso) BS.vigiarAcesso(a, async () => { await lerAcessoApp(); pintarMenuIg(); botaoPainel(); if (location.hash === '#sala') rota(); }); });
    if (m.papel === 'lider' && !LS.get('bs-tut-lider', 0)) setTimeout(tutorialLider, 1200);
    $('btSino').classList.remove('oculto'); contarAlertas(); setInterval(() => { if (document.visibilityState === 'visible') contarAlertas(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') contarAlertas(); });
    $('btConta').classList.remove('oculto');
    try { C = await carregarConteudo(); } catch (e) { app.innerHTML = `<p class="erro">${esc(e.message)}</p>`; return; }
    for (const [sl, p] of Object.entries(C.paginas)) {
      for (const mm of p.md.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
        const alvo = C.alias[norm(mm[1])];
        if (alvo && alvo !== sl) (citadoPor[alvo] ||= new Set()).add(sl);
      }
      if (p.tipo === 'pergunta' && window.BS_BIBLIA) {
        const linha = (p.md.match(/\*\*Passagem principal:\*\*(.*)/) || [])[1] || '';
        for (const m of BS_BIBLIA.linkar(linha).matchAll(/data-r="([^.]+)\.(\d+)\./g)) { (capsPergunta[sl] ||= new Set()).add(m[1] + '.' + m[2]); (perguntasCap[m[1] + '.' + m[2]] ||= []).includes(sl) || perguntasCap[m[1] + '.' + m[2]].push(sl); }
      }
    }
    sb.rpc('registrar_acesso').then(() => {}, () => {});
    const conj = t => t === 'topico' ? lidos : t === 'cap' ? capsLidos : semanasFeitas;
    const { data: prog, error: eProg } = await BS.todos(() => sb.from('progresso').select('tipo,item,atualizado_em').eq('user_id', uid).order('tipo').order('item')); // 1.62: admin/líder também enxergam o progresso dos outros pelo RLS
    if (eProg) LS.get('bs-prog', []).forEach(([t, i]) => conj(t).add(i));
    else { (prog || []).forEach(r => { conj(r.tipo).add(r.item); if (r.atualizado_em) diasLeitura.add(diaLocal(new Date(r.atualizado_em))); }); salvarProgLocal(); }
    minhaFila().filter(o => o.k === 'prog').forEach(o => o.feito ? conj(o.tipo).add(o.item) : conj(o.tipo).delete(o.item));
    const [rPlano, rPlanos] = await Promise.all([
      sb.from('planos_usuario').select('plano,dias,inicio').eq('user_id', uid).maybeSingle(),
      sb.from('planos').select('id,titulo,descricao,itens,dias').eq('publicado', true).order('criado_em')
    ]);
    if (rPlano.error) meuPlano = LS.get('bs-meu-plano', null); else { meuPlano = rPlano.data || null; LS.set('bs-meu-plano', meuPlano); }
    if (rPlanos.error) planosIgreja = LS.get('bs-planos', []); else { planosIgreja = rPlanos.data || []; LS.set('bs-planos', planosIgreja); }
    const [rMarc, rNotasV] = await Promise.all([
      BS.todos(() => sb.from('marcacoes').select('*').eq('user_id', uid).order('ref')),
      BS.todos(() => sb.from('anotacoes').select('chave,texto').eq('user_id', uid).like('chave', 'verso:%').order('chave'))
    ]);
    if (rMarc.error) LS.get('bs-marc', []).forEach(m => marcas.set(m.ref, m)); else { (rMarc.data || []).forEach(m => marcas.set(m.ref, m)); LS.set('bs-marc', [...marcas.values()]); }
    if (rNotasV.error) LS.get('bs-notasv', []).forEach(([k, t]) => notasV.set(k, t)); else { (rNotasV.data || []).forEach(n => n.texto && notasV.set(n.chave, n.texto)); LS.set('bs-notasv', [...notasV]); }
    minhaFila().forEach(o => { if (o.k === 'marc') { if (temMarca(o)) marcas.set(o.ref, { ref: o.ref, favorito: !!o.favorito, cor: o.cor || null, etiqueta: o.etiqueta || null, atualizado_em: o.em }); else marcas.delete(o.ref); }
      if (o.k === 'nota' && o.chave.startsWith('verso:')) { if (o.texto) notasV.set(o.chave, o.texto); else notasV.delete(o.chave); } });
    const filaPlano = minhaFila().filter(o => o.k === 'plano').pop();
    if (filaPlano) meuPlano = filaPlano.parar ? null : { plano: filaPlano.plano, dias: filaPlano.dias, inicio: filaPlano.inicio };
    avisoFila(); enviarFila();
    if (window.BS_BIBLIA) {
      BS_BIBLIA.estaLido = k => capsLidos.has(k);
      BS_BIBLIA.marca = ref => marcas.get(ref) || null;
      BS_BIBLIA.getNota = k => notasV.get(k) || '';
      BS_BIBLIA.aoMarcar = (refs, patch) => Promise.all(refs.map(r => salvarMarca(r, patch)));
      BS_BIBLIA.salvarNota = salvarNotaVerso;
      BS_BIBLIA.nomesDoCap = k => (nomesIdx || construirNomes())[k] || [];
      BS_BIBLIA.perguntasDoCap = k => (perguntasCap[k] || []).map(sl => ({ sl, titulo: C.paginas[sl].titulo }));
      document.addEventListener('bs-cap', async e => { await marcar('cap', e.detail.chave, e.detail.lido); e.detail.depois(); const h = location.hash; if (h === '#biblia' && refrescarBiblia) refrescarBiblia(); else if (h === '#plano' || h === '#biblia') rota(); });
    }
    try { (JSON.parse(localStorage.getItem('bs-dias') || '[]')).forEach(d => diasLeitura.add(d)); } catch (e) {}
    $('navBaixo').classList.remove('oculto'); $('menuTopo').classList.remove('oculto');
    // 1.37: o antigo bloco "Mais" do Início agora vive no menu lateral; o grupo da igreja só aparece com igreja
    const temIg = !!(igreja && igreja.nome); $('mtIgreja').classList.toggle('oculto', !temIg); pintarMenuIg();
    window.addEventListener('hashchange', rota);
    rota();
    if (temIg && !$('avatarIni')) pintarCuidado(); // fora do Início (que já pinta)
  }

  // ---------------- login ----------------
  function telaLogin(msg) {
    app.innerHTML = `<div class="auth">${BS.heroGideao()}<div class="card">
      <h1>Entrar</h1><p class="mut">Use o telefone cadastrado e a senha que você criou.</p>
      <form id="fLogin">
        <label for="lTel">Telefone com DDD</label><input id="lTel" inputmode="tel" autocomplete="username" placeholder="(21) 99999-9999" required>
        <label for="lSenha">Senha</label><input id="lSenha" type="password" autocomplete="current-password" required>
        ${caixaLembrar()}
        <p class="erro" id="lErro">${esc(msg || '')}</p>
        <button class="btn pri" style="width:100%">Entrar</button>
      </form>
      <p style="text-align:center;margin:10px 0 0"><a href="#" id="lEsqueci">Esqueci minha senha</a></p>
      <p class="mut">Primeiro acesso? Use o link que você recebeu pelo WhatsApp.</p>
    </div></div>`;
    $('lEsqueci').onclick = e => { e.preventDefault(); telaEsqueci($('lTel').value); };
    $('fLogin').onsubmit = async e => {
      e.preventDefault();
      const tel = telefoneLimpo($('lTel').value);
      if (!tel) { $('lErro').textContent = 'Telefone inválido. Use DDD + número.'; return; }
      const bt = e.target.querySelector('button'); bt.disabled = true;
      setLembrar($('lembrar').checked);
      const { data, error } = await sb.auth.signInWithPassword({ email: emailInterno(tel), password: $('lSenha').value });
      bt.disabled = false;
      if (error) { $('lErro').textContent = 'Telefone ou senha incorretos.'; return; }
      entrar(data.user);
    };
  }

  // ---------------- recuperar senha por e-mail ----------------
  // Nunca diz se o número existe: a resposta é sempre a mesma.
  function telaEsqueci(telIni) {
    app.innerHTML = `<div class="auth">${BS.heroGideao()}<div class="card">
      <h1>Recuperar senha</h1><p class="mut">Digite seu WhatsApp. Se houver um e-mail de recuperação cadastrado, enviamos um link para criar uma senha nova.</p>
      <form id="fEsq"><label for="eTel">WhatsApp com DDD</label><input id="eTel" inputmode="tel" placeholder="(21) 99999-9999" value="${esc(telIni || '')}" required>
        <p class="erro" id="eErro"></p><button class="btn pri" style="width:100%">Enviar link</button></form>
      <p class="mut" style="margin-top:12px">Não cadastrou e-mail? Peça ao administrador da igreja para redefinir sua senha.</p>
      <p style="text-align:center"><a href="#" id="eVoltar">← Voltar para entrar</a></p></div></div>`;
    $('eVoltar').onclick = e => { e.preventDefault(); telaLogin(); };
    $('fEsq').onsubmit = async e => {
      e.preventDefault(); const tel = telefoneLimpo($('eTel').value);
      if (!tel) { $('eErro').textContent = 'Telefone inválido. Use DDD + número.'; return; }
      const bt = e.target.querySelector('button'); bt.disabled = true; bt.textContent = 'Enviando…';
      try { await sb.functions.invoke('recuperar-senha', { body: { telefone: tel } }); } catch (er) {}
      e.target.outerHTML = `<div class="card alerta-ok"><b>Pronto!</b><p>Se este WhatsApp tiver e-mail de recuperação, o link chega em alguns minutos. Ele vale por 1 hora e só pode ser usado uma vez.</p><p class="mut"><b>Não chegou?</b> Veja a pasta <b>Spam</b> ou <b>Promoções</b>.</p></div>`;
    };
  }
  async function telaNovaSenha(token) {
    history.replaceState(null, '', location.pathname);
    app.innerHTML = `<div class="auth">${BS.heroGideao()}<div class="card"><h1>Criar nova senha</h1><p class="mut" id="nsMsg">Conferindo o link…</p></div></div>`;
    await sb.auth.signOut().catch(() => {});
    const { data, error } = await sb.auth.verifyOtp({ token_hash: token, type: 'recovery' });
    if (error || !data.session) { $('nsMsg').innerHTML = 'Este link venceu ou já foi usado. <a href="#" id="nsDeNovo">Pedir outro link</a>'; $('nsDeNovo').onclick = ev => { ev.preventDefault(); telaEsqueci(''); }; return; }
    $('nsMsg').outerHTML = `<form id="fNs"><label for="ns1">Nova senha</label><input id="ns1" type="password" autocomplete="new-password" minlength="6" required>
      <label for="ns2">Repita a nova senha</label><input id="ns2" type="password" autocomplete="new-password" minlength="6" required>
      <p class="erro" id="nsErro"></p><button class="btn pri" style="width:100%">Salvar e entrar</button></form>`;
    $('fNs').onsubmit = async e => {
      e.preventDefault(); const a = $('ns1').value, b = $('ns2').value;
      if (a.length < 6) return ($('nsErro').textContent = 'Use pelo menos 6 caracteres.'); if (a !== b) return ($('nsErro').textContent = 'As senhas não são iguais.');
      const { error: er } = await sb.auth.updateUser({ password: a });
      if (er) return ($('nsErro').textContent = /same|different/i.test(er.message) ? 'Escolha uma senha diferente da anterior.' : er.message);
      entrar(data.session.user);
    };
  }

  // ---------------- primeiro acesso ----------------
  // O link mostra a igreja, a célula e o líder; a pessoa só cria a senha (e, se quiser, foto e aniversário)
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const camposAniv = (p = {}) => `<label>Aniversário <span class="mut">(opcional)</span></label><div class="linha-acoes" style="flex-wrap:nowrap">
      <select id="aDia" aria-label="Dia" style="width:auto"><option value="">Dia</option>${Array.from({ length: 31 }, (_, i) => `<option ${p.aniv_dia === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
      <select id="aMes" aria-label="Mês"><option value="">Mês</option>${MESES.map((m, i) => `<option value="${i + 1}" ${p.aniv_mes === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <input id="aAno" inputmode="numeric" maxlength="4" placeholder="Ano (opcional)" value="${p.aniv_ano || ''}" aria-label="Ano" style="width:9em"></div>
    <label for="aSexo">Nas mensagens, chamar você de</label><select id="aSexo"><option value="">Prefiro não dizer</option><option value="M" ${p.sexo === 'M' ? 'selected' : ''}>Irmão</option><option value="F" ${p.sexo === 'F' ? 'selected' : ''}>Irmã</option></select>`;
  const lerAniv = () => ({ p_dia: +$('aDia').value || null, p_mes: +$('aMes').value || null, p_ano: +$('aAno').value || null, p_sexo: $('aSexo').value || null });
  function validaAniv(v) {
    if (!!v.p_dia !== !!v.p_mes) return 'Escolha o dia e o mês do aniversário (ou deixe os dois em branco).';
    if (v.p_ano && (v.p_ano < 1900 || v.p_ano > new Date().getFullYear())) return 'Ano de nascimento inválido.';
    if (v.p_dia) { const ano = v.p_ano || 2024, d = new Date(ano, v.p_mes - 1, v.p_dia); if (d.getMonth() !== v.p_mes - 1) return 'Essa data não existe.'; }
    return '';
  }
  async function telaConvite(token, session) {
    if (session) await sb.auth.signOut();
    const { data, error } = await sb.rpc('convite_info', { p_token: token });
    const info = data && data[0];
    const limparUrl = () => history.replaceState(null, '', location.pathname + '#inicio');
    if (error || !info) {
      limparUrl();
      return telaLogin('Este link de convite é inválido ou já foi usado. Se você já criou sua senha, entre abaixo.');
    }
    if (info.igreja_cor) BS.aplicarCorIgreja(info.igreja_cor);
    const logo = info.igreja_logo ? sb.storage.from('igrejas-publico').getPublicUrl(info.igreja_logo).data.publicUrl : '';
    const primeiro = String(info.nome || '').split(' ')[0], DS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    const papelTxt = info.papel === 'admin' ? 'como <b>administrador(a)</b>' : info.papel === 'lider' ? (info.lider_da_celula && info.celula ? `como <b>líder da ${esc(info.celula)}</b>` : 'como <b>líder</b>') : '';
    const quem = info.lider && info.papel === 'membro' ? `O líder <b>${esc(info.lider.split(' ')[0])}</b> convidou você` : 'Você foi convidado(a)';
    const para = info.papel === 'membro' && info.celula ? ` para a <b>${esc(info.celula)}</b>` : '';
    app.innerHTML = `<div class="auth"><div class="card">
      <div class="conv-topo"><div class="igreja-logo peq">${logo ? `<img src="${esc(logo)}" alt="">` : '⛪'}</div><b>${esc(info.igreja || 'Gideão')}</b></div>
      <h1 style="margin-bottom:6px">Olá, ${esc(primeiro)}! 👋</h1>
      <p style="margin-top:0">${quem}${papelTxt ? ' ' + papelTxt : ''}${para} da <b>${esc(info.igreja || 'igreja')}</b> no app <b>Gideão</b>.</p>
      ${info.celula && (info.celula_dia != null || (info.celula_horarios || []).length) ? `<p class="aviso-ev" style="margin:0 0 6px"><span class="ar-ico">🏠</span><span><b>${esc(info.celula)}</b><small>${(info.celula_horarios || []).length ? info.celula_horarios.map(h => DS[h.d] + ' às ' + h.h).join(' · ') : 'Toda ' + DS[info.celula_dia] + (info.celula_hora ? ' às ' + String(info.celula_hora).slice(0, 5) : '')}</small></span></p>` : ''}
      ${info.unidade ? `<p class="mut" style="margin:0 0 6px">⛪ ${esc(info.unidade)}</p>` : ''}
      <p class="gid-vers">“Vai nesta tua força… não te enviei eu?”<small>Juízes 6:14</small></p>
      <p class="mut" style="margin-top:12px">Falta pouco: crie sua senha.</p>
      <form id="fConv">
        <label for="cNome">Seu nome</label><input id="cNome" value="${esc(info.nome)}" required maxlength="120">
        <label>Telefone</label><input value="${esc(telefoneFormatado(info.telefone))}" disabled>
        <label for="cSenha">Crie uma senha (mínimo 6 caracteres)</label><input id="cSenha" type="password" autocomplete="new-password" minlength="6" required>
        <label for="cSenha2">Repita a senha</label><input id="cSenha2" type="password" autocomplete="new-password" minlength="6" required>
        <label for="cEmail">E-mail para recuperar a senha <span class="mut">(opcional)</span></label><input id="cEmail" type="email" autocomplete="email" maxlength="120" placeholder="voce@exemplo.com">
        <details class="conv-mais"><summary>Foto e aniversário (opcional)</summary>
          <label>Foto de perfil</label><div class="foto-linha"><div class="avatar grande" id="cvFoto">${esc(primeiro.charAt(0) || '?')}</div><label class="btn peq" style="cursor:pointer">📷 Escolher foto<input type="file" id="cvFotoArq" accept="image/*" hidden></label></div>
          ${camposAniv()}</details>
        <label class="perm" style="margin-top:12px"><input type="checkbox" id="cLgpd"><span>Li e aceito os <a href="termos.html" target="_blank" rel="noopener">termos de uso e a política de privacidade</a>.<small>Seus dados ficam com a sua igreja. Suas anotações são só suas: nem o pastor nem o líder conseguem ler.</small></span></label>
        <label class="perm"><input type="checkbox" id="cZap"><span>Aceito receber mensagens da igreja pelo WhatsApp<small>Recados e parabéns. Você pode mudar depois em Conta.</small></span></label>
        ${caixaLembrar()}
        <p class="erro" id="cErro"></p>
        <button class="btn pri" style="width:100%">Criar meu acesso</button>
      </form>
      <p class="mut">Para entrar depois, use seu telefone e esta senha.</p>
    <p class="gid-rodape">${BS.ESCUDO}feito com <b>Gideão</b></p></div></div>`;
    let fotoBlob = null;
    $('cvFotoArq').onchange = async e => { const f = e.target.files[0]; if (!f) return;
      try { fotoBlob = await BS.redimensionar(f, 400, 'image/jpeg'); const el = $('cvFoto'); el.style.backgroundImage = `url("${URL.createObjectURL(fotoBlob)}")`; el.classList.add('com-foto'); el.textContent = ''; } catch (err) { $('cErro').textContent = err.message; } };
    $('fConv').onsubmit = async e => {
      e.preventDefault();
      const erro = t => { $('cErro').textContent = t; bt.disabled = false; };
      const bt = e.target.querySelector('button[class~="pri"]');
      const senha = $('cSenha').value, an = lerAniv();
      if (senha.length < 6) return erro('A senha precisa ter pelo menos 6 caracteres.');
      if (senha !== $('cSenha2').value) return erro('As senhas não são iguais.');
      const emailRec = ($('cEmail') ? $('cEmail').value : '').trim().toLowerCase();
      if (emailRec && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailRec)) return erro('E-mail inválido (ou deixe em branco).');
      const ea = validaAniv(an); if (ea) return erro(ea);
      if (!$('cLgpd').checked) return erro('Para continuar, aceite os termos de uso e a política de privacidade.');
      bt.disabled = true;
      setLembrar($('lembrar').checked);
      const email = emailInterno(info.telefone);
      let { data: su, error: e1 } = await sb.auth.signUp({ email, password: senha });
      if (e1 && /registered|exists/i.test(e1.message)) {
        ({ data: su, error: e1 } = await sb.auth.signInWithPassword({ email, password: senha }));
        if (e1) return erro('Já existe uma conta para este telefone. Volte para a tela de entrar.');
      } else if (e1) return erro('Não foi possível criar o acesso: ' + e1.message);
      if (!su.session) return erro('Não foi possível concluir. Avise o responsável: a confirmação de e-mail precisa estar desligada no Supabase.');
      let { error: e2 } = await sb.rpc('aceitar_convite2', { p_token: token, p_nome: $('cNome').value, ...an, p_lgpd: true, p_whatsapp: $('cZap').checked });
      if (e2 && /aceitar_convite2|function/i.test(e2.message)) ({ error: e2 } = await sb.rpc('aceitar_convite', { p_token: token, p_nome: $('cNome').value }));
      if (e2) return erro('Não foi possível ativar o convite: ' + e2.message);
      if (emailRec) await sb.from('recuperacao_email').upsert({ user_id: su.user.id, email: emailRec }).then(() => {}, () => {});
      const { data: me } = await sb.from('membros').select('igreja_id').eq('user_id', su.user.id).maybeSingle();
      if (fotoBlob && me) { try { const cam = `${me.igreja_id}/fotos/${su.user.id}.jpg`; await BS.enviarImagem(cam, fotoBlob, 'image/jpeg'); await sb.rpc('salvar_minha_foto', { p_foto: cam }); } catch (err) {} }
      limparUrl();
      await entrar(su.user);
      boasVindas();
    };
  }
  // Primeira vez como líder: o que tem na Área do líder
  function tutorialLider() {
    if (document.querySelector('.bv-fundo')) return; LS.set('bs-tut-lider', 1);
    const P = [['⭐', 'Você agora é líder!', 'Toque em "Área do líder", no topo, para cuidar da sua célula e dos seus liderados.'],
      ['🏠', 'Sua célula', 'Adicione pessoas pelo WhatsApp, registre a presença em 1 minuto no Modo condução e veja quem faltou.'],
      ['🎂', 'Cuidado no dia a dia', 'Aniversariantes com mensagem pronta, recados para os liderados, discipulado e lembretes automáticos.']];
    let i = 0; const d = document.createElement('div'); d.className = 'bv-fundo'; document.body.appendChild(d);
    const pinta = () => { const [ic, t, x] = P[i];
      d.innerHTML = `<div class="bv-card" role="dialog" aria-modal="true" aria-label="${esc(t)}"><div class="bv-ic">${ic}</div><h2>${esc(t)}</h2><p>${esc(x)}</p><div class="bv-pontos">${P.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="linha-acoes" style="justify-content:center">${i < 2 ? '<button class="btn" id="tlF">Fechar</button><button class="btn pri" id="tlP">Próximo</button>' : '<button class="btn" id="tlF">Depois</button><a class="btn pri" href="admin.html?aba=inicio">Abrir Área do líder</a>'}</div></div>`;
      $('tlF').onclick = () => d.remove(); if ($('tlP')) $('tlP').onclick = () => { i++; pinta(); }; };
    pinta();
  }
  // 3 telas de boas-vindas depois do primeiro acesso (com ativar avisos e instalar o app)
  function boasVindas() {
    const ios = ehIOS(), inst = instalado();
    const P = [
      ['📖', 'Estude a Bíblia', 'Planos de leitura, estudos por tema, a Bíblia completa e o versículo do dia. Suas anotações são só suas.'],
      ['⛪', 'Sua igreja aqui', 'Recados, agenda, sua célula, seu discipulado e pedidos de oração, tudo num lugar só.'],
      ['🔔', 'Ative os avisos', inst ? 'Receba os recados e o lembrete da célula e do culto, mesmo com o app fechado.'
        : ios ? 'No iPhone, primeiro instale: toque em Compartilhar ⬆️ e em "Adicionar à Tela de Início". Depois abra pelo ícone e ative os avisos em Conta.'
        : 'Instale o app (menu ⋮ do navegador → "Instalar app" ou "Adicionar à tela inicial") e ative os avisos para receber recados e lembretes.']];
    let i = 0;
    const d = document.createElement('div'); d.className = 'bv-fundo'; document.body.appendChild(d);
    const pinta = () => { const [ic, t, x] = P[i];
      d.innerHTML = `<div class="bv-card" role="dialog" aria-modal="true" aria-label="${esc(t)}"><div class="bv-ic">${ic}</div><h2>${esc(t)}</h2><p>${esc(x)}</p>
        <div class="bv-pontos">${P.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><p class="erro" id="bvErro"></p>
        <div class="linha-acoes" style="justify-content:center">${i < 2 ? '<button class="btn" id="bvPular">Pular</button><button class="btn pri" id="bvProx">Próximo</button>'
          : `${!ios || inst ? '<button class="btn pri" id="bvAtivar">Ativar avisos</button>' : ''}<button class="btn${!ios || inst ? '' : ' pri'}" id="bvFim">Começar</button>`}</div></div>`;
      if ($('bvProx')) $('bvProx').onclick = () => { i++; pinta(); };
      if ($('bvPular')) $('bvPular').onclick = () => d.remove();
      if ($('bvFim')) $('bvFim').onclick = () => d.remove();
      if ($('bvAtivar')) $('bvAtivar').onclick = async () => { try { await ativarNotificacoes(); LS.set('bs-push', 1); d.remove(); } catch (err) { $('bvErro').textContent = err.message; } };
    };
    pinta();
  }

  // ---------------- rotas ----------------
  // Busca simples numa lista já desenhada: esconde itens sem o texto e os títulos que ficarem vazios
  function filtroLista(input, raiz, itens, titulos) {
    const q = semAcento(input.value).trim();
    raiz.querySelectorAll(itens).forEach(el => { el.hidden = !!q && !semAcento(el.textContent).includes(q); });
    if (titulos) raiz.querySelectorAll(titulos).forEach(h => { let n = h.nextElementSibling; while (n && !n.matches(titulos) && !n.querySelector(itens) && !n.matches(itens)) n = n.nextElementSibling; h.hidden = !!q && !(n && (n.matches(itens) ? !n.hidden : n.querySelector(itens + ':not([hidden])'))); });
    let vazio = raiz.querySelector('.busca-vazia'); const nada = q && !raiz.querySelector(itens + ':not([hidden])');
    if (nada && !vazio) { vazio = document.createElement('p'); vazio.className = 'mut busca-vazia'; vazio.textContent = 'Nada encontrado.'; raiz.appendChild(vazio); } else if (!nada && vazio) vazio.remove();
  }
  // Pergunta do dia: uma das perguntas publicadas, a mesma o dia inteiro, mudando a cada dia
  const VERSOS_DIA = ['JHN.3.16', 'PSA.23.1', 'GEN.1.1', 'ISA.41.10', 'PRO.3.5-6', 'MAT.11.28', 'PSA.46.1', 'JOS.1.9', 'ROM.5.8', '2CO.5.17', 'GAL.2.20', 'EPH.2.8', 'HEB.11.1', '1JN.4.8',
    'PSA.119.105', 'ISA.40.31', 'MAT.6.33', 'JHN.14.6', 'LAM.3.22-23', 'PSA.37.5', 'ROM.12.2', '1CO.13.4', 'PHP.4.6-7', 'PSA.121.1-2', 'MAT.5.14', 'JHN.8.32', 'ROM.15.13', '2TI.1.7',
    'PSA.27.1', 'ISA.26.3', 'MIC.6.8', 'JHN.15.5', 'COL.3.23', 'HEB.13.8', 'PSA.139.14', '1PE.5.7', 'NUM.6.24-26', 'DEU.31.8', 'ZEP.3.17', 'JHN.11.25', 'MAT.28.20', 'ROM.8.28', 'JER.29.11', 'PHP.4.13', 'REV.21.4'];
  function versoDoDia() {
    const d = new Date(), dia = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const r = VERSOS_DIA[(dia * 11) % VERSOS_DIA.length], [cod, c, vs] = r.split('.'), [v1, v2 = v1] = vs.split('-').map(Number);
    const ref = BS_BIBLIA.nomeCap(cod + '.' + c) + ':' + v1 + (v2 > v1 ? '-' + v2 : '');
    setTimeout(() => BS_BIBLIA.versos(cod, +c).then(cap => { const el = $('vdTxt'); if (!el) return; const t = cap.slice(v1 - 1, v2).join(' ').replace(/[{}]/g, '');
      el.textContent = '“' + t + '”'; $('vdImg').onclick = () => BS_IMAGEM(t, ref); $('vdImg').disabled = false; }).catch(() => { const el = $('vdTxt'); if (el) el.textContent = 'Abra o versículo para ler.'; }), 0);
    return `<div class="b-vd"><div class="secao-t"><h2>📖 Versículo do dia</h2></div><div class="vd-card"><p id="vdTxt" class="vd-t">…</p><b class="vd-r">${esc(ref)}</b>
      <div class="linha-acoes"><button class="btn peq" data-cap-v="${cod}.${c}.${v1}.${v2}">Ler no capítulo</button><button class="btn peq" id="vdImg" disabled>🖼️ Compartilhar imagem</button></div></div></div>`;
  }
  function perguntaDoDia() {
    const ps = Object.keys(C.paginas).filter(sl => C.paginas[sl].tipo === 'pergunta').sort(); if (!ps.length) return '';
    const d = new Date(), dia = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const sl = ps[(dia * 7) % ps.length], p = C.paginas[sl];
    let curta = ((p.md.match(/\*\*Resposta curta:\*\*\s*(.*)/) || [])[1] || '').replace(/\*\*/g, '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a);
    curta = curta.charAt(0).toUpperCase() + curta.slice(1);
    if (curta.length > 230) curta = curta.slice(0, curta.lastIndexOf(' ', 225)) + '…';
    return `<div class="b-perg"><div class="secao-t"><h2>❓ Pergunta do dia</h2></div>
      <a class="perg-dia" href="#p-${sl}"><b>${esc(p.titulo)}</b>${curta ? `<span>${esc(curta)}</span>` : ''}<small>Ler a resposta completa ${IC.seta}</small></a></div>`;
  }
  // Abreviações na busca: "Rm 8:28", "sl 23", "1Co 13" → nome completo do livro
  const ABREV = { gn: 'Gênesis', ex: 'Êxodo', 'êx': 'Êxodo', lv: 'Levítico', nm: 'Números', dt: 'Deuteronômio', js: 'Josué', jz: 'Juízes', rt: 'Rute',
    '1sm': '1 Samuel', '2sm': '2 Samuel', '1rs': '1 Reis', '2rs': '2 Reis', '1cr': '1 Crônicas', '2cr': '2 Crônicas', ed: 'Esdras', esd: 'Esdras', ne: 'Neemias', et: 'Ester',
    'jó': 'Jó', job: 'Jó', sl: 'Salmos', pv: 'Provérbios', ec: 'Eclesiastes', ct: 'Cantares', is: 'Isaías', jr: 'Jeremias', lm: 'Lamentações', ez: 'Ezequiel', dn: 'Daniel',
    os: 'Oseias', jl: 'Joel', am: 'Amós', ob: 'Obadias', jn: 'Jonas', mq: 'Miqueias', na: 'Naum', hc: 'Habacuque', sf: 'Sofonias', ag: 'Ageu', zc: 'Zacarias', ml: 'Malaquias',
    mt: 'Mateus', mc: 'Marcos', lc: 'Lucas', jo: 'João', at: 'Atos', rm: 'Romanos', '1co': '1 Coríntios', '2co': '2 Coríntios', gl: 'Gálatas', ef: 'Efésios', fp: 'Filipenses',
    cl: 'Colossenses', '1ts': '1 Tessalonicenses', '2ts': '2 Tessalonicenses', '1tm': '1 Timóteo', '2tm': '2 Timóteo', tt: 'Tito', fm: 'Filemom', hb: 'Hebreus', tg: 'Tiago',
    '1pe': '1 Pedro', '2pe': '2 Pedro', '1jo': '1 João', '2jo': '2 João', '3jo': '3 João', jd: 'Judas', ap: 'Apocalipse' };
  function expandirAbrev(q) {
    const m = String(q).trim().match(/^([123]?)\s*([A-Za-zÀ-ú]{1,4})\.?\s*(\d.*)$/); if (!m) return q;
    const k = (m[1] + m[2]).toLowerCase(), nome = ABREV[k] || ABREV[semAcento(k)];
    return nome ? nome + ' ' + m[3].replace(/\s+/g, '') : q;
  }
  let rotaAnterior = '', buscaPendente = null, celQrParar = null, presParar = null;
  function rota() {
    const h = decodeURIComponent(location.hash.slice(1)) || 'inicio';
    if (h !== 'sala' && typeof salaParar === 'function') { salaParar(); salaParar = null; }
    if (h !== 'celqr' && celQrParar) { celQrParar(); celQrParar = null; }
    if (h !== 'presenca' && presParar) { presParar(); presParar = null; }
    if (!h.startsWith('minpres') && minParar) { minParar(); minParar = null; }
    if (h === 'biblia' && rotaAnterior !== 'biblia') { livroAberto = null; capAtual = null; buscaBib = buscaPendente || ''; resBusca = null; vezBusca++; }
    rotaAnterior = h;
    if (h.startsWith('t-')) trilha(h.slice(2));
    else if (h.startsWith('p-')) pagina(h.slice(2));
    else if (h === 'plano') planos();
    else if (h === 'biblia') bibliaTela();
    else if (h === 'livros') { location.replace('#biblia'); return; }
    else if (h === 'favoritos') favoritosTela();
    else if (h === 'revisar') revisarTela();
    else if (h === 'arvore') arvoreTela();
    else if (h === 'diario') diarioTela();
    else if (h === 'igreja') igrejaTela();
    else if (h === 'recados') recadosTela();
    else if (h === 'agenda') agendaTela();
    else if (h === 'oracao') oracaoTela();
    else if (h === 'cuidado') cuidadoTela();
    else if (h.startsWith('c-')) cuidadoPedidoTela(h.slice(2));
    else if (h === 'ajuda') ajudaTela();
    else if (h === 'testemunhos') testemunhosTela();
    else if (h === 'celula') celulaTela();
    else if (h === 'celqr') celQrTela();
    else if (h === 'escalas') escalasTela();
    else if (h === 'ministerio') ministerioTela(); // 1.78
    else if (h.startsWith('minpres')) minPresTela(h);
    else if (h === 'dizimos') { location.replace('#contribuicoes'); return; } // link antigo
    else if (h === 'contribuicoes') contribuicoesTela();
    else if (h === 'recibos') recibosTela();
    else if (h === 'documentos') documentosTela(); // 1.84
    else if (h === 'eventos') eventosTela(); // 1.87
    else if (h === 'presenca') presencaQrTela();
    else if (h === 'passos') passosTela();
    else if (h === 'discipulado') discipuladoTela();
    else if (h === 'alertas') alertasTela();
    else if (h === 'biblioteca') bibliotecaTela();
    else if (h === 'filhos') filhosTela();
    else if (h === 'sala') salaTela();
    else if (h.startsWith('x-')) textoPlanoTela(h.slice(2));
    else if (h === 'explorar') explorar();
    else if (h === 'conta') conta();
    else inicio();
    const r = h.startsWith('t-') || h.startsWith('p-') ? 'inicio' : h;
    document.querySelectorAll('#navBaixo [data-r],#menuTopo [data-r]').forEach(a => a.classList.toggle('ativo', a.dataset.r === r));
    app.dataset.tela = h.startsWith('t-') ? 'trilha' : h.startsWith('p-') ? 'pagina' : ['plano', 'biblia', 'explorar', 'conta', 'favoritos'].includes(h) ? h : 'inicio';
    window.scrollTo(0, 0);
    garantirVoltar(h);
  }
  // toda tela que não é do menu principal ganha "voltar", mesmo as que não desenham o próprio
  const RAIZ = ['inicio', 'biblia', 'plano', 'explorar', 'conta', 'favoritos'];
  let obsVoltar = null;
  function garantirVoltar(h) {
    if (obsVoltar) { obsVoltar.disconnect(); obsVoltar = null; }
    if (RAIZ.includes(h) || h.startsWith('t-') || h.startsWith('p-')) return;
    const porVoltar = () => { if (!app.firstElementChild || app.querySelector('.pg-topo, .voltar')) return;
      app.insertAdjacentHTML('afterbegin', `<div class="pg-topo auto"><button type="button" class="voltar" aria-label="Voltar">${IC.volta}</button><span class="onde"></span><span style="width:44px"></span></div>`);
      app.querySelector('.pg-topo.auto .voltar').onclick = () => history.length > 1 ? history.back() : (location.hash = '#inicio'); };
    porVoltar(); obsVoltar = new MutationObserver(porVoltar); obsVoltar.observe(app, { childList: true });
  }

  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  const barra = (a, b, cls = '') => `<div class="barra ${cls}"><i style="width:${pct(a, b)}%"></i></div>`;

  async function marcar(tipo, item, feito) {
    const set = tipo === 'topico' ? lidos : tipo === 'cap' ? capsLidos : semanasFeitas;
    feito ? set.add(item) : set.delete(item);
    if (feito) marcarDia();
    salvarProgLocal();
    const em = new Date().toISOString();
    let r;
    try {
      r = feito ? await sb.from('progresso').upsert({ user_id: uid, igreja_id: membro.igreja_id, tipo, item, atualizado_em: em })
        : await sb.from('progresso').delete().match({ user_id: uid, tipo, item });
    } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'prog', tipo, item, feito, em });
    return true;
  }

  const temMarca = m => !!(m.favorito || m.cor || m.etiqueta);
  const linhaMarca = (ref, m, em) => { const l = { user_id: uid, ref, favorito: !!m.favorito, cor: m.cor || null, atualizado_em: em }; if (m.etiqueta) l.etiqueta = m.etiqueta; return l; };
  // Favoritos e cores: o que não for para a nuvem agora vai pela fila
  async function salvarMarca(ref, patch) {
    const atual = marcas.get(ref) || { ref, favorito: false, cor: null };
    const novo = { ...atual, ...patch, ref, atualizado_em: new Date().toISOString() };
    if (temMarca(novo)) marcas.set(ref, novo); else marcas.delete(ref);
    LS.set('bs-marc', [...marcas.values()]);
    let r;
    try {
      r = temMarca(novo) ? await sb.from('marcacoes').upsert(linhaMarca(ref, novo, novo.atualizado_em))
        : await sb.from('marcacoes').delete().match({ user_id: uid, ref });
    } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'marc', ref, favorito: !!novo.favorito, cor: novo.cor || null, etiqueta: novo.etiqueta || null, em: novo.atualizado_em });
  }
  async function salvarNotaVerso(chave, texto) {
    if (texto) notasV.set(chave, texto); else notasV.delete(chave);
    LS.set('bs-notasv', [...notasV]);
    const em = new Date().toISOString();
    let r;
    try { r = texto ? await sb.from('anotacoes').upsert({ user_id: uid, chave, texto, atualizado_em: em }) : await sb.from('anotacoes').delete().match({ user_id: uid, chave }); } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'nota', chave, texto, em });
  }

  function autosave(el, chave, estado) {
    let t = null;
    el.addEventListener('input', () => {
      estado.textContent = 'Digitando…';
      clearTimeout(t);
      t = setTimeout(async () => {
        estado.textContent = 'Salvando…';
        const em = new Date().toISOString();
        LS.set('bs-nota:' + chave, el.value);
        let r; try { r = await sb.from('anotacoes').upsert({ user_id: uid, chave, texto: el.value, atualizado_em: em }); } catch (e) { r = { error: e }; }
        if (r.error) { enfileirar({ k: 'nota', chave, texto: el.value, em }); estado.textContent = 'Salvo no aparelho ✓ (vai para a nuvem quando a internet voltar)'; }
        else estado.textContent = 'Salvo ✓';
      }, 1200);
    });
  }


  // ---------------- telas ----------------
  function inicio() {
    const primeiro = esc((membro.nome || '').split(' ')[0]);
    const agora = new Date(), hora = agora.getHours();
    const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const dataTxt = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    let ultima = null; try { ultima = localStorage.getItem('bs-ultima'); } catch (e) {}
    const up = ultima && C.paginas[ultima], tUp = up && C.trilhas.find(x => x.paginas.includes(ultima));
    const nDias = Math.min(diasDaSemana(), 4);
    const st = estadoPlano();
    const cam = C.trilhas.filter(t => !(t.ordem >= COMPLEMENTAR)), comp = C.trilhas.filter(t => t.ordem >= COMPLEMENTAR);
    const iProx = cam.findIndex(t => t.paginas.length && t.paginas.some(s => !lidos.has(s)));
    const tempoAtual = (() => { // ponto da linha do tempo mais adiantado já lido
      let k = -1; LINHA_TEMPO.forEach(([, alvo], i) => { const s = slugDoTempo(alvo); if (s && lidos.has(s)) k = i; }); return k;
    })();
    app.innerHTML = `<div class="ini"><div class="b-sem">
      <section class="ola"><div><p>${esc(dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1))}</p><h1>${saud}, ${primeiro}</h1></div>
        <a class="avatar" id="avatarIni" href="#conta" aria-label="Minha conta">${esc(primeiro.charAt(0) || '?')}</a></section>
      <section class="semanal">
        <div class="topo2"><div><p class="rot">SUA SEMANA COM A PALAVRA</p><p class="num">${nDias} de 4 dias</p></div>${IC.chama}</div>
        <div class="dias">${[0, 1, 2, 3].map(i => `<i class="${i < nDias ? 'on' : ''}"></i>`).join('')}</div>
        <p class="dica">${nDias >= 4 ? 'Meta da semana alcançada! Continue firme.' : 'Estudar a Palavra pelo menos 4 dias por semana faz diferença.'}</p>
        ${up ? `<a class="continuar" href="#p-${ultima}"><span><small>Continuar de onde parou</small><b>${esc(up.titulo)}${tUp ? ' · ' + esc(tUp.titulo) : ''}</b></span>${IC.seta}</a>`
          : (iProx >= 0 ? `<a class="continuar" href="#t-${cam[iProx].id}"><span><small>Comece por aqui</small><b>${esc(cam[iProx].titulo)}</b></span>${IC.seta}</a>` : '')}
      </section><div id="iniIgreja"></div><div id="iniPush"></div></div>
      <div class="b-lado"><div class="b-plano"><div class="secao-t"><h2>${st ? 'Hoje no seu plano' : 'Plano de leitura'}</h2><a href="#plano">${st ? 'Ver plano' : 'Escolher'}</a></div>
      ${st ? `<div class="caminho" id="hojePlano">${st.pend.length ? st.hoje.slice(0, 3).map(linhaItem).join('') : '<p class="mut">Plano concluído! 🎉 Escolha o próximo.</p>'}</div><p class="mut" style="margin:8px 0 0">${esc(st.pl.titulo)} · dia ${st.dia} de ${st.D}${st.atrasados > st.porDia ? ` · ${st.atrasados} atrasadas` : ''}</p>`
        : `<a class="atalho" href="#plano"><span class="ico">${IC.cal}</span><span><b>Escolha um plano de leitura</b><small>A Bíblia em ordem, a Bíblia inteira, o Novo Testamento e mais</small></span></a>`}</div>
      ${versoDoDia()}
      ${perguntaDoDia()}
      ${comoEstou()}
      </div>
      <div class="b-tempo"><div class="secao-t"><h2>Linha do tempo da Bíblia</h2></div>
      <div class="tempo">${(() => { let i = -1; return ERAS.map(([era, its]) => `<div class="era"><p class="era-t">${esc(era)}</p><div class="era-i">${its.map(([t, alvo, prom]) => { i++; const s = slugDoTempo(alvo), pr = prom ? '<small class="prom">promessa</small>' : '';
        return s ? `<a href="#p-${s}" class="${i === tempoAtual ? 'atual' : ''}${prom ? ' promessa' : ''}"><em>${i + 1}</em>${esc(t)}${pr}</a>` : `<span><em>${i + 1}</em>${esc(t)}<small>em breve</small></span>`; }).join('')}</div></div>`).join(''); })()}</div></div>
      <div class="b-cam"><div class="secao-t"><h2>Seu caminho</h2></div>
      <p class="mut" style="margin:-4px 0 12px">Para aprender em ordem, siga os passos. Você pode abrir qualquer estudo quando quiser.</p>
      <div class="caminho" id="caminho">${cam.map((t, i) => {
        const testa = typeof t.ordem === 'number' ? (t.ordem < 10 ? 'Antigo Testamento' : 'Novo Testamento') : '';
        const rotT = testa && (i === 0 || (typeof cam[i - 1].ordem === 'number' && (cam[i - 1].ordem < 10) !== (t.ordem < 10))) ? `<p class="testamento">${testa}</p>` : '';
        const n = t.paginas.filter(s => lidos.has(s)).length, tot = t.paginas.length, feito = tot && n === tot, prox = i === iProx;
        const rot = feito ? `Passo ${i + 1} · Concluído` : prox ? 'Seu próximo passo' : `Passo ${i + 1} · ${tot} ${tot === 1 ? 'página' : 'páginas'}`;
        return rotT + `<a class="passo2${feito ? ' feito' : ''}${prox ? ' prox' : ''}" href="#t-${t.id}"><span class="l"><span class="n">${feito ? IC.ok : i + 1}</span><span class="t"><small>${rot}${t.livros ? ' · ' + esc(t.livros) : ''}</small><b>${esc(t.titulo)}</b>${t.descricao ? `<span class="d">${esc(t.descricao)}</span>` : ''}</span>${!feito && n ? `<span class="q">${n}/${tot}</span>` : ''}</span>${prox && n ? barra(n, tot) : ''}</a>`;
      }).join('')}</div></div>
      ${comp.length ? `<div class="b-comp"><div class="secao-t"><h2>Para estudar junto</h2></div><p class="mut" style="margin:-4px 0 12px">Estes estudos atravessam toda a Bíblia. Leia junto com o caminho.</p>
        <div class="grade">${comp.map(t => { const n = t.paginas.filter(s => lidos.has(s)).length;
          return `<a class="card trilha" style="text-decoration:none;color:inherit" href="#t-${t.id}">${t.livros ? `<small class="livrostxt">${esc(t.livros)}</small>` : ''}<h3>${esc(t.titulo)}</h3><p>${esc(t.descricao)}</p>${barra(n, t.paginas.length)}<p class="mut" style="margin:6px 0 0">${n} de ${t.paginas.length} lidas</p></a>`; }).join('')}</div></div>` : ''}
</div>`;
    ligarCaps(app); ligarSentir(app); fotoNoAvatar($('avatarIni')); pintarIgrejaVida(); pintarCuidado(); convitePush();
    app.querySelectorAll('[data-cap-v]').forEach(b => b.onclick = () => { const [cd, c, a, z] = b.dataset.capV.split('.'); BS_BIBLIA.abrir(cd, +c, +a, +z); });
  }


  function trilha(id) {
    const t = C.trilhas.find(x => x.id === id);
    if (!t) return inicio();
    const n = t.paginas.filter(s => lidos.has(s)).length;
    app.innerHTML = `<p><a href="#inicio">← Início</a></p>${t.livros ? `<p class="livrostxt">${esc(t.livros)}</p>` : ''}<h1>${esc(t.titulo)}</h1><p class="mut">${esc(t.descricao)}</p>
      ${barra(n, t.paginas.length)}<p class="mut">${n} de ${t.paginas.length} lidas</p>
      ${t.paginas.length > 8 ? '<div class="busca"><input id="qTri" type="search" placeholder="Buscar nesta trilha" autocomplete="off"></div>' : ''}<div id="triLista">${(() => {
        let html = '', sec = null;
        t.paginas.forEach((s, i) => {
          const p = C.paginas[s], l = lidos.has(s);
          if ((p.secao || '') !== sec) { if (sec !== null) html += '</div>'; sec = p.secao || ''; html += (sec ? `<h2>${esc(sec)}</h2>` : '') + '<div class="lista">'; }
          html += `<a class="item ${l ? 'lido' : ''}" href="#p-${s}"><span class="dot">${l ? '✓' : i + 1}</span><span>${p.tipo === 'estudo' ? '' : `<span class="tag">${TIPO_ROTULO[p.tipo]}</span>`}${esc(p.titulo)}${p.publicado === false ? ' <span class="pill pend">rascunho</span>' : ''}</span></a>`;
        });
        return html + (sec !== null ? '</div>' : '');
      })()}</div>`;
    if ($('qTri')) $('qTri').oninput = () => filtroLista($('qTri'), $('triLista'), 'a.item', 'h2');
  }

  // Dá forma às partes do estudo: "Em uma frase", "Ligações rápidas", "Onde Jesus aparece" e "Oração"
  function arrumarConteudo(art) {
    if (!art) return;
    art.querySelectorAll('p').forEach(p => {
      const b = p.querySelector('b'); if (!b || p.firstElementChild !== b) return;
      const t = norm(b.textContent);
      if (t.startsWith('em uma frase')) p.classList.add('frase');
      if (t.startsWith('ligacoes rapidas') && p.nextElementSibling && p.nextElementSibling.tagName === 'UL') p.nextElementSibling.classList.add('ligacoes');
    });
    const embrulhar = (teste, cls) => art.querySelectorAll('h2,h3').forEach(h => {
      if (!teste(norm(h.textContent))) return;
      const box = document.createElement('div'); box.className = cls;
      h.before(box); let n = h;
      while (n && !(n !== h && /^(H2|H3|HR)$/.test(n.tagName))) { const prox = n.nextElementSibling; box.appendChild(n); n = prox; }
    });
    embrulhar(t => t.includes('onde jesus aparece'), 'jesus');
    embrulhar(t => t.includes('oracao'), 'oracao');
  }

  // ---------------- quiz: "Onde a Bíblia diz isto?" (frases do próprio estudo, conferidas na Bíblia — assets/quiz.js) ----------------
  const candCache = {};
  const candidatasDe = sl => candCache[sl] ||= BS_QUIZ.candidatas(C.paginas[sl].md, BS_BIBLIA);
  const refTxt = o => BS_BIBLIA.nomeCap(o.cod + '.' + o.c) + ':' + o.v1 + (o.v2 > o.v1 ? '-' + o.v2 : '');
  const capDe = async o => (await BS_BIBLIA.carregar(o.cod)).c[o.c - 1];
  const validas = async lista => (await Promise.all(lista.map(async o => { try { return BS_QUIZ.confere(o, await capDe(o)) ? o : null; } catch (e) { return null; } }))).filter(Boolean);
  let poolQuiz = null;
  const rnd = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const embaralhar = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  async function montarPergunta(o, r) {
    poolQuiz ||= Object.keys(C.paginas).filter(sl => C.paginas[sl].tipo !== 'pergunta').flatMap(candidatasDe);
    const capOk = x => x.cod + '.' + x.c, usados = new Set([capOk(o)]), dist = [];
    const mesmo = embaralhar(poolQuiz.filter(x => x.cod === o.cod && !usados.has(capOk(x))), r).slice(0, 2);
    for (const x of [...mesmo, ...embaralhar(poolQuiz.filter(x => x.cod !== o.cod), r)]) {
      if (dist.length >= 3) break; if (usados.has(capOk(x))) continue;
      let cap; try { cap = await capDe(x); } catch (e) { continue; }
      if (BS_QUIZ.confere({ ...o, cod: x.cod, c: x.c, v1: x.v1, v2: x.v2 }, cap)) continue; // a opção errada não pode conter a frase
      usados.add(capOk(x)); dist.push(x);
    }
    if (dist.length < 3) return null;
    const ops = embaralhar([o, ...dist], r);
    return { o, ops, certo: ops.indexOf(o) };
  }
  const htmlPergunta = (q, i) => `<div class="qz" data-certo="${q.certo}"><p class="qz-p"><small>Pergunta ${i + 1}</small>Onde a Bíblia diz: <q>${esc(q.o.q)}</q>?</p>
    <div class="qz-op">${q.ops.map((x, k) => `<button type="button" data-k="${k}" data-r="${x.cod}.${x.c}.${x.v1}.${x.v2}">${esc(refTxt(x))}</button>`).join('')}</div><p class="qz-fb" aria-live="polite"></p></div>`;
  function ligarQuiz(raiz, aoResponder) {
    raiz.querySelectorAll('.qz').forEach(qz => qz.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      if (qz.dataset.feito) return; qz.dataset.feito = 1;
      const certo = +qz.dataset.certo, ok = +b.dataset.k === certo, bc = qz.querySelector(`[data-k="${certo}"]`);
      b.classList.add(ok ? 'certo' : 'errado'); bc.classList.add('certo');
      const fb = qz.querySelector('.qz-fb');
      fb.innerHTML = (ok ? '✓ Isso mesmo! ' : `A resposta é <b>${esc(bc.textContent)}</b>. `) + `<button type="button" class="qz-abrir">Ler o versículo</button>`;
      const [cod, c, v1, v2] = bc.dataset.r.split('.');
      fb.querySelector('.qz-abrir').onclick = () => BS_BIBLIA.abrir(cod, +c, +v1, +v2);
      if (aoResponder) aoResponder(ok);
    }));
  }
  const quizDaPagina = sl => C.paginas[sl].tipo === 'pergunta' || !window.BS_QUIZ ? '' : '<section class="quiz oculto" id="quizPag"></section>';
  async function montarQuizPagina(sl) {
    const box = $('quizPag'); if (!box) return;
    let h = 0; for (const ch of sl) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
    const r = rnd(h || 1), boas = embaralhar(await validas(candidatasDe(sl)), r);
    const qs = []; for (const o of boas) { if (qs.length >= 3) break; const q = await montarPergunta(o, r); if (q) qs.push(q); }
    if (location.hash !== '#p-' + sl || qs.length < 2) { box.remove(); return; }
    box.innerHTML = `<h3>🧠 Teste o que aprendeu</h3><p class="mut" style="margin:-4px 0 10px">Frases deste estudo. Onde estão na Bíblia?</p>${qs.map(htmlPergunta).join('')}`;
    box.classList.remove('oculto'); ligarQuiz(box);
  }
  async function revisarTela() {
    const base = Object.keys(C.paginas).filter(sl => lidos.has(sl) && C.paginas[sl].tipo !== 'pergunta');
    const fonte = base.length >= 3 ? base : Object.keys(C.paginas).filter(sl => C.paginas[sl].tipo !== 'pergunta');
    const r = rnd(Date.now() % 2147483647 || 1);
    app.innerHTML = '<p class="mut">Preparando a revisão…</p>';
    const qs = [];
    for (const o of embaralhar(fonte.flatMap(candidatasDe), r)) {
      if (qs.length >= 10) break;
      if (!(await validas([o])).length) continue;
      const q = await montarPergunta(o, r); if (q) qs.push(q);
    }
    if (location.hash !== '#revisar') return;
    let modo = 'quiz', pos = 0, acertos = 0;
    const topo = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Revisar</span><span style="width:44px"></span></div>
      <section class="semanal"><p class="rot">REVISAR</p><p class="num">Onde a Bíblia diz isto?</p><p class="dica">${base.length >= 3 ? 'Frases dos estudos que você já leu.' : 'Leia alguns estudos e a revisão passa a usar o que você leu. Por enquanto, frases de todos os estudos.'}</p></section>
      <div class="abas" role="tablist"><button type="button" class="aba" data-modo="quiz">🧠 Quiz</button><button type="button" class="aba" data-modo="cartoes">🃏 Cartões</button></div><div id="rvCorpo"></div>`;
    app.innerHTML = topo;
    const corpo = $('rvCorpo');
    const desenhar = () => {
      app.querySelectorAll('[data-modo]').forEach(b => b.classList.toggle('on', b.dataset.modo === modo));
      if (!qs.length) { corpo.innerHTML = '<p class="mut">Ainda não há frases para revisar.</p>'; return; }
      if (pos >= qs.length) { corpo.innerHTML = `<div class="card" style="text-align:center"><p class="num" style="font-size:22px;margin:0">${modo === 'quiz' ? `${acertos} de ${qs.length} 🎉` : 'Fim dos cartões 🎉'}</p><p class="mut">Cada vez que você revisa, as frases mudam.</p><button class="btn pri" id="rvDe">Revisar de novo</button></div>`; $('rvDe').onclick = revisarTela; return; }
      const q = qs[pos];
      if (modo === 'quiz') {
        corpo.innerHTML = `<p class="mut">${pos + 1} de ${qs.length}</p>${htmlPergunta(q, pos)}<button class="btn pri oculto" id="rvProx" style="margin-top:10px">Próxima</button>`;
        ligarQuiz(corpo, ok => { if (ok) acertos++; $('rvProx').classList.remove('oculto'); });
      } else {
        corpo.innerHTML = `<p class="mut">${pos + 1} de ${qs.length}</p><div class="cartao" id="rvCart"><q>${esc(q.o.q)}</q><p class="cartao-r oculto"><b>${esc(refTxt(q.o))}</b> <button type="button" class="qz-abrir">Ler</button></p><small class="mut">Toque para ver onde está</small></div><button class="btn pri" id="rvProx" style="margin-top:10px">Próximo</button>`;
        $('rvCart').onclick = e => { if (e.target.closest('.qz-abrir')) return BS_BIBLIA.abrir(q.o.cod, q.o.c, q.o.v1, q.o.v2); $('rvCart').querySelector('.cartao-r').classList.remove('oculto'); $('rvCart').querySelector('small').classList.add('oculto'); };
      }
      $('rvProx').onclick = () => { pos++; desenhar(); window.scrollTo(0, 0); };
    };
    app.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { modo = b.dataset.modo; pos = 0; acertos = 0; desenhar(); });
    desenhar();
  }

  // ---------------- árvore de personagens (genealogias da própria Bíblia) ----------------
  // [nome, referência, página a ligar (título/apelido) ou null, observação]
  const ARVORE = [
    ['De Adão a Noé', 'Gênesis 4–5', [
      ['Adão', 'Gênesis 5:3', 'Adão e Eva', 'com Eva'], ['Sete', 'Gênesis 4:25', null, 'irmãos: Caim e Abel'], ['Enos', 'Gênesis 5:6'], ['Cainã', 'Gênesis 5:9'], ['Maalalel', 'Gênesis 5:12'],
      ['Jarede', 'Gênesis 5:15'], ['Enoque', 'Gênesis 5:18', null, '"Caminhou, pois, Enoque com Deus" (Gênesis 5:24)'], ['Matusalém', 'Gênesis 5:21'], ['Lameque', 'Gênesis 5:25'],
      ['Noé', 'Gênesis 5:28-29', 'Noé', 'filhos: Sem, Cam e Jafé (Gênesis 6:10)']]],
    ['De Noé a Abraão', 'Gênesis 11:10-27', [
      ['Sem', 'Gênesis 11:10'], ['Arfaxade', 'Gênesis 11:10'], ['Salá', 'Gênesis 11:12'], ['Héber', 'Gênesis 11:14'], ['Pelegue', 'Gênesis 11:16'], ['Reú', 'Gênesis 11:18'],
      ['Serugue', 'Gênesis 11:20'], ['Naor', 'Gênesis 11:22'], ['Terá', 'Gênesis 11:24'], ['Abrão (Abraão)', 'Gênesis 11:26', 'Abraão', 'irmãos: Naor e Harã; Ló era filho de Harã (Gênesis 11:27)']]],
    ['Os patriarcas', 'Gênesis 16–41', [
      ['Abraão', 'Gênesis 21:3', 'Abraão', 'com Sara; com Agar teve Ismael (Gênesis 16:15)'], ['Isaque', 'Gênesis 21:3', 'Isaque e Rebeca', 'com Rebeca'],
      ['Jacó (Israel)', 'Gênesis 25:26', 'Jacó', 'irmão gêmeo: Esaú'], ['TRIBOS']]],
    ['De Levi a Moisés', 'Êxodo 6:16-20', [
      ['Levi', 'Êxodo 6:16'], ['Coate', 'Êxodo 6:16'], ['Anrão', 'Êxodo 6:18', null, 'com Joquebede (Números 26:59)'], ['Moisés e Arão', 'Êxodo 6:20', 'Moisés', 'irmã: Miriã (Números 26:59)']]],
    ['De Judá a Davi', 'Gênesis 38; Rute 4:18-22', [
      ['Judá', 'Gênesis 38:29', null, 'com Tamar'], ['Perez', 'Rute 4:18'], ['Hezrom', 'Rute 4:19'], ['Rão', 'Rute 4:19'], ['Aminadabe', 'Rute 4:20'], ['Naassom', 'Rute 4:20'],
      ['Salmom', 'Rute 4:21', null, 'com Raabe (Mateus 1:5)'], ['Boaz', 'Rute 4:21', 'Rute', 'com Rute (Rute 4:13)'], ['Obede', 'Rute 4:22'], ['Jessé', 'Rute 4:22'], ['Davi', 'Rute 4:22', 'Davi']]],
    ['De Davi a Jesus', 'Mateus 1; Lucas 3', [
      ['Davi', 'Mateus 1:6', 'Davi', 'com Bate-Seba (2 Samuel 12:24)'], ['Salomão', 'Mateus 1:6', 'Salomão'], ['Os reis de Judá', 'Mateus 1:7-11', 'O reino dividido', 'de Roboão até Jeconias; depois veio o exílio'],
      ['Salatiel e Zorobabel', 'Mateus 1:12', 'A volta do exílio', 'depois do exílio'], ['José, o marido de Maria', 'Mateus 1:16'], ['Jesus, chamado o Cristo', 'Mateus 1:16', 'Jesus']]]
  ];
  const TRIBOS = [['Lia', 'Gênesis 35:23', ['Rúben', 'Simeão', 'Levi', 'Judá', 'Issacar', 'Zebulom'], 'e a filha Diná (Gênesis 30:21)'], ['Raquel', 'Gênesis 35:24', ['José', 'Benjamim'], 'filhos de José: Manassés e Efraim (Gênesis 41:51-52)'],
    ['Bila, serva de Raquel', 'Gênesis 35:25', ['Dã', 'Naftali']], ['Zilpa, serva de Lia', 'Gênesis 35:26', ['Gade', 'Aser']]];
  function arvoreTela() {
    const lk = (nome, alvo) => { const it = alvo && itemJornada(alvo); return it && it.t === 'p' ? `<a href="#p-${it.v}">${esc(nome)}</a>` : `<span>${esc(nome)}</span>`; };
    const L = t => BS_BIBLIA.linkar(esc(t));
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Árvore de personagens</span><span style="width:44px"></span></div>
      <h1>Árvore de personagens</h1><p class="mut">As famílias da Bíblia, de Adão até Jesus, como a própria Bíblia registra. Toque num nome para abrir o estudo e numa referência para ler o texto.</p>
      ${ARVORE.map(([tit, ref, its]) => `<section class="arv"><h2>${esc(tit)}</h2><p class="mut arv-ref">${L(ref)}</p><ol class="arv-l">${its.map(([n, r, alvo, obs]) => n === 'TRIBOS'
        ? `<li class="arv-trib"><b class="arv-n">Os 12 filhos de Jacó: as tribos de Israel</b><div class="arv-g">${TRIBOS.map(([m, rr, fs, ob]) => `<div><small>${esc(m)} · ${L(rr)}</small><p>${fs.map(f => f === 'José' ? lk(f, 'José') : f === 'Judá' || f === 'Levi' ? `<b>${esc(f)}</b>` : esc(f)).join(', ')}</p>${ob ? `<small>${L(ob)}</small>` : ''}</div>`).join('')}</div>
          <small class="arv-obs">Judá e Levi continuam nas famílias abaixo. 🔗 ${lk('As doze tribos de Israel', 'As Doze Tribos de Israel')}</small></li>`
        : `<li><span class="arv-n">${lk(n, alvo)}</span><small>${L(r)}</small>${obs ? `<small class="arv-obs">${L(obs)}</small>` : ''}</li>`).join('')}</ol></section>`).join('')}
      <div class="card arv-nota">⚖️ <b>Ponto em que as interpretações divergem:</b> Mateus 1 traça a família de Jesus por Salomão, e ${L('Lucas 3:23-38')} por Natã, outro filho de Davi (${L('Lucas 3:31')}). Muitos entendem que Lucas mostra a família de Maria; outros, que os dois mostram a família de José (uma pela lei, outra natural). Os dois Evangelhos concordam que Jesus é descendente de Davi e de Abraão (${L('Mateus 1:1')}).</div>`;
  }

  // ---------------- meu diário: anotações do culto e diário de oração (privado, tabela anotacoes) ----------------
  let diario = null, abaDiario = 'culto';
  async function carregarDiario() {
    const [a, b] = await Promise.all(['culto:%', 'oracao:%'].map(k => BS.todos(() => sb.from('anotacoes').select('chave,texto,atualizado_em').eq('user_id', uid).like('chave', k).order('chave'))));
    if (a.error || b.error) return LS.get('bs-diario', {});
    const m = {}; [...a.data, ...b.data].forEach(r => { if (r.texto) try { m[r.chave] = JSON.parse(r.texto); } catch (e) {} });
    minhaFila().forEach(o => { if (o.k === 'nota' && /^(culto|oracao):/.test(o.chave)) { if (o.texto) try { m[o.chave] = JSON.parse(o.texto); } catch (e) {} else delete m[o.chave]; } });
    LS.set('bs-diario', m); return m;
  }
  async function salvarDiario(chave, obj) {
    const texto = obj ? JSON.stringify(obj) : '', em = new Date().toISOString();
    if (obj) diario[chave] = obj; else delete diario[chave];
    LS.set('bs-diario', diario);
    let r; try { r = await sb.from('anotacoes').upsert({ user_id: uid, chave, texto, atualizado_em: em }); } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'nota', chave, texto, em });
  }
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const dataCurta = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  async function diarioTela(editar) {
    if (!diario) { app.innerHTML = BS.esq('lista'); diario = await carregarDiario(); if (location.hash !== '#diario') return; }
    const itens = pre => Object.entries(diario).filter(([k]) => k.startsWith(pre)).sort((x, y) => (y[1].data || '').localeCompare(x[1].data || '') || y[0].localeCompare(x[0]));
    const cultos = itens('culto:'), oracoes = itens('oracao:'), resp = oracoes.filter(([, o]) => o.respondida);
    const L = t => BS_BIBLIA.linkar(esc(t || ''));
    let corpo = '';
    if (abaDiario === 'culto') {
      const e = editar && editar.startsWith('culto:') ? (diario[editar] || {}) : null;
      corpo = e ? `<form class="card dia-form" id="fCulto">
          <label>Data</label><input type="date" id="cData" value="${esc(e.data || hojeISO())}" required>
          <label>Tema ou título da mensagem</label><input id="cTema" maxlength="150" value="${esc(e.tema || '')}" placeholder="Ex.: O bom pastor">
          <label>Quem pregou</label><input id="cPreg" maxlength="100" value="${esc(e.preg || '')}">
          <label>Passagens lidas</label><input id="cRefs" maxlength="300" value="${esc(e.refs || '')}" placeholder="Ex.: João 10:11-18; Salmos 23">
          <label>Anotações</label><textarea id="cTxt" rows="7" maxlength="12000">${esc(e.txt || '')}</textarea>
          <label>O que vou praticar</label><textarea id="cPrat" rows="3" maxlength="2000">${esc(e.prat || '')}</textarea>
          <div class="linha-acoes"><button class="btn pri">Salvar</button><button type="button" class="btn" id="cCanc">Cancelar</button>${diario[editar] ? '<button type="button" class="btn" id="cDel">Excluir</button>' : ''}</div></form>`
        : `<button class="btn pri" id="cNovo">+ Anotar um culto</button>
          ${cultos.length ? `<div class="dia-lista">${cultos.map(([k, o]) => `<div class="card dia-item"><small>${esc(dataCurta(o.data))}${o.preg ? ' · ' + esc(o.preg) : ''}</small><b>${esc(o.tema || 'Culto')}</b>${o.refs ? `<p class="dia-refs">${L(o.refs)}</p>` : ''}${o.txt ? `<p class="dia-txt">${esc(o.txt.length > 220 ? o.txt.slice(0, 220) + '…' : o.txt)}</p>` : ''}${o.prat ? `<p class="dia-prat">✅ ${esc(o.prat)}</p>` : ''}<button class="btn peq" data-ed="${esc(k)}">Abrir</button></div>`).join('')}</div>`
            : '<p class="mut">Leve o celular para o culto e anote a mensagem, as passagens e o que você vai praticar. Só você vê.</p>'}`;
    } else {
      const e = editar && editar.startsWith('oracao:') ? (diario[editar] || {}) : null;
      corpo = e ? `<form class="card dia-form" id="fOra">
          <label>Pedido</label><textarea id="oTxt" rows="4" maxlength="3000" required>${esc(e.txt || '')}</textarea>
          <label>Por quem (opcional)</label><input id="oPor" maxlength="100" value="${esc(e.por || '')}">
          ${e.respondida ? `<label>Como Deus respondeu</label><textarea id="oResp" rows="3" maxlength="3000">${esc(e.resp || '')}</textarea>` : ''}
          <div class="linha-acoes"><button class="btn pri">Salvar</button><button type="button" class="btn" id="oCanc">Cancelar</button>${diario[editar] ? '<button type="button" class="btn" id="oDel">Excluir</button>' : ''}</div></form>`
        : `<p class="dia-vers">"Não estejais ansiosos por coisa alguma; mas em tudo, por meio de orações e súplicas com ações de gratidão, sejam os vossos pedidos conhecidos por Deus" (${L('Filipenses 4:6')}).</p>
          <button class="btn pri" id="oNovo">+ Novo pedido de oração</button>
          ${resp.length ? `<p class="dia-cont">🙌 ${resp.length} ${resp.length === 1 ? 'oração respondida' : 'orações respondidas'}</p>` : ''}
          ${oracoes.length ? `<div class="dia-lista">${oracoes.map(([k, o]) => `<div class="card dia-item${o.respondida ? ' resp' : ''}"><small>${esc(dataCurta(o.data))}${o.por ? ' · por ' + esc(o.por) : ''}${o.respondida ? ' · ✓ respondida em ' + esc(dataCurta(o.respEm)) : ''}</small><p class="dia-txt">${esc(o.txt)}</p>${o.resp ? `<p class="dia-prat">🙌 ${esc(o.resp)}</p>` : ''}
              <div class="linha-acoes">${o.respondida ? '' : `<button class="btn peq ok" data-resp="${esc(k)}">✓ Deus respondeu</button>`}<button class="btn peq" data-ed="${esc(k)}">Editar</button></div></div>`).join('')}</div>`
            : '<p class="mut">Anote os seus pedidos e volte aqui para marcar quando Deus responder. Só você vê.</p>'}`;
    }
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Meu diário</span><span style="width:44px"></span></div>
      <h1>Meu diário</h1><p class="mut">Privado: nem os líderes veem.</p>
      <div class="abas" role="tablist"><button type="button" class="aba${abaDiario === 'culto' ? ' on' : ''}" data-aba="culto">⛪ Cultos (${cultos.length})</button><button type="button" class="aba${abaDiario === 'oracao' ? ' on' : ''}" data-aba="oracao">🙏 Oração (${oracoes.length})</button></div>${corpo}`;
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { abaDiario = b.dataset.aba; diarioTela(); });
    app.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { diarioTela(b.dataset.ed); window.scrollTo(0, 0); });
    app.querySelectorAll('[data-resp]').forEach(b => b.onclick = async () => { const k = b.dataset.resp; await salvarDiario(k, { ...diario[k], respondida: true, respEm: hojeISO() }); diarioTela(k); window.scrollTo(0, 0); });
    const ir = id => () => { diarioTela(id); window.scrollTo(0, 0); };
    if ($('cNovo')) $('cNovo').onclick = ir('culto:' + novoId());
    if ($('oNovo')) $('oNovo').onclick = ir('oracao:' + novoId());
    ['cCanc', 'oCanc'].forEach(id => { if ($(id)) $(id).onclick = () => diarioTela(); });
    ['cDel', 'oDel'].forEach(id => { if ($(id)) $(id).onclick = async () => { const k = editar, velho = diario[k]; await salvarDiario(k, null); diarioTela();
      BS.aviso('Anotação excluída', { bt: 'Desfazer', fn: async () => { await salvarDiario(k, velho); if (location.hash === '#diario') diarioTela(); } }); }; });
    if ($('fCulto')) $('fCulto').onsubmit = async ev => { ev.preventDefault();
      await salvarDiario(editar, { data: $('cData').value, tema: $('cTema').value.trim(), preg: $('cPreg').value.trim(), refs: $('cRefs').value.trim(), txt: $('cTxt').value, prat: $('cPrat').value.trim() }); diarioTela(); };
    if ($('fOra')) $('fOra').onsubmit = async ev => { ev.preventDefault(); const o = diario[editar] || { data: hojeISO() };
      await salvarDiario(editar, { ...o, txt: $('oTxt').value.trim(), por: $('oPor').value.trim(), ...($('oResp') ? { resp: $('oResp').value.trim() } : {}) }); diarioTela(); };
  }

  // "Perguntas sobre este assunto": só entra a pergunta que (1) o próprio estudo cita, ou (2) cuja passagem principal
  // está nos capítulos que o estudo trabalha, ou (3) cujo título fala do assunto do estudo (nome/apelido).
  const PARADA_T = new Set('sobre entre quando porque como onde qual quais quem para pelo pela isso essa esse esta este biblia deus senhor'.split(' '));
  function capsDaPagina(sl) {
    if (capsPagCache[sl]) return capsPagCache[sl];
    const set = new Set(), B = BS_BIBLIA;
    C.paginas[sl].md.split('\n').forEach(l => { if (/^#{1,3}\s/.test(l)) B.cabecalho(l); for (const m of B.linkar(l).matchAll(/data-r="([^.]+)\.(\d+)\./g)) set.add(m[1] + '.' + m[2]); });
    B.inicio(); return (capsPagCache[sl] = set);
  }
  function perguntaDoAssunto(ps, sl) {
    const p = C.paginas[sl], q = C.paginas[ps];
    if ([...p.md.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].some(m => C.alias[norm(m[1])] === ps)) return true;
    const cp = capsPergunta[ps]; if (cp && [...cp].some(k => capsDaPagina(sl).has(k))) return true;
    const tq = ' ' + norm(q.titulo) + ' ';
    return [p.titulo, ...(p.aliases || [])].some(t => norm(t).split(' ').filter(w => w.length >= 5 && !PARADA_T.has(w)).some(w => tq.includes(' ' + w + ' ')));
  }
  async function pagina(sl) {
    const p = C.paginas[sl];
    if (!p) { app.innerHTML = '<p>Página não encontrada.</p><p><a href="#inicio">Voltar ao início</a></p>'; return; }
    try { localStorage.setItem('bs-ultima', sl); } catch (e) {}
    const t = C.trilhas.find(x => x.paginas.includes(sl));
    const i = t.paginas.indexOf(sl), ant = t.paginas[i - 1], prox = t.paginas[i + 1];
    const citT = [...(citadoPor[sl] || [])], perg = citT.filter(s => C.paginas[s].tipo === 'pergunta' && p.tipo !== 'pergunta' && perguntaDoAssunto(s, sl)), cit = citT.filter(s => !perg.includes(s));
    const lido = lidos.has(sl);
    marcarDia();
    let secI = null;
    const indice = t.paginas.map((s, k) => { const q = C.paginas[s], sc = q.secao || '';
      const h = sc !== secI ? `<p class="ind-sec">${esc(sc.replace(/\s*\(.*\)\s*$/, ''))}</p>` : ''; secI = sc;
      return h + `<a href="#p-${s}" class="${s === sl ? 'on' : ''}${lidos.has(s) ? ' lido' : ''}"><i>${lidos.has(s) ? '✓' : s === sl ? '•' : ''}</i>${esc(q.titulo)}</a>`; }).join('');
    const nT = t.paginas.filter(s => lidos.has(s)).length;
    app.innerHTML = `<div class="pag-g"><nav class="pag-ind" aria-label="Páginas da trilha"><div class="card"><a class="ind-tit" href="#t-${t.id}"><small>${t.livros ? esc(t.livros) : 'Trilha'}</small>${esc(t.titulo)}</a>${barra(nT, t.paginas.length)}${indice}</div></nav><div class="pagina">
      <div class="pg-topo"><a class="voltar" href="#t-${t.id}" aria-label="Voltar para ${esc(t.titulo)}">${IC.volta}</a><span class="onde">${esc(t.titulo)} · ${i + 1} de ${t.paginas.length}</span><span style="width:44px"></span></div>
      <div class="pg-prog"><i style="width:${pct(i + 1, t.paginas.length)}%"></i></div>
      <div class="chips"><button type="button" class="chip chip-fav${marcas.get('p:' + sl) ? ' on' : ''}" id="btFav">${marcas.get('p:' + sl) ? '★ Favorito' : '☆ Favoritar'}</button>${window.BS_VOZ && BS_VOZ.ok ? '<button type="button" class="chip" id="btOuvir">🔊 Ouvir</button>' : ''}<span class="chip">${TIPO_ROTULO[p.tipo]}</span>${p.secao ? `<span class="chip cinza">${esc(p.secao)}</span>` : ''}</div>
      <h1>${esc(p.titulo)}</h1>${p.subtitulo ? `<p class="sub">${esc(p.subtitulo)}</p>` : ''}
      <article class="conteudo" id="conteudo">${markdown(p.md, C.alias)}</article>
      ${quizDaPagina(sl)}
      <section class="nota" id="secNota"><h3>📝 O que Deus falou comigo</h3>
        <textarea id="nota" placeholder="Escreva aqui o que você aprendeu ou sentiu. Só você vê estas anotações."></textarea>
        <div class="estado" id="notaEstado"></div></section>
      ${perg.length ? `<section class="citado perguntas-ligadas"><h3>❓ Perguntas sobre este assunto</h3><div class="lista">${perg.map(s => `<a class="item" href="#p-${s}"><span class="dot">?</span><span>${esc(C.paginas[s].titulo)}</span></a>`).join('')}</div></section>` : ''}
      ${cit.length ? `<section class="citado"><h3>🔗 Esta página aparece em</h3>${cit.map(s => `<a class="btn peq" href="#p-${s}">${esc(C.paginas[s].titulo)}</a>`).join('')}</section>` : ''}
      <div class="barra-acao">
        ${ant ? `<a class="btn" href="#p-${ant}" aria-label="Página anterior">${IC.volta}</a>` : ''}
        <a class="btn" href="#secNota" aria-label="Minhas anotações">${IC.lapis}</a>
        <button class="btn ${lido ? 'ok' : 'pri'}" id="btLido">${lido ? '✓ Lida' : 'Marcar como lida'}</button>
        ${prox ? `<a class="btn" href="#p-${prox}" aria-label="Próxima página">${IC.seta}</a>` : ''}
      </div></div><aside class="pag-lig" id="pagLig"></aside></div>`;
    arrumarConteudo($('conteudo'));
    montarQuizPagina(sl);
    if ($('btOuvir')) $('btOuvir').onclick = () => { const b = $('btOuvir'); if (BS_VOZ.ativo) return BS_VOZ.parar();
      const partes = [p.titulo + '.', ...[...$('conteudo').querySelectorAll('h2,h3,p,li,blockquote')].filter(el => !el.closest('.lig-orig') && !el.querySelector('p,li')).map(el => el.innerText)];
      b.textContent = '⏹ Parar'; BS_VOZ.falar(partes, () => { if ($('btOuvir')) $('btOuvir').textContent = '🔊 Ouvir'; }); };
    const lig = app.querySelector('.ligacoes');
    if (lig) { const tit = lig.previousElementSibling; $('pagLig').innerHTML = `<div class="card"><p class="rot-lig">Ligações</p>${lig.outerHTML}</div>`; lig.classList.add('lig-orig'); if (tit) tit.classList.add('lig-orig'); }
    const atual = app.querySelector('.pag-ind a.on'), cx = app.querySelector('.pag-ind .card'); if (atual && cx && atual.offsetTop > cx.clientHeight - 80) cx.scrollTop = atual.offsetTop - cx.clientHeight / 2;
        document.querySelector('.barra-acao a[href="#secNota"]').onclick = e => { e.preventDefault(); $('secNota').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('nota').focus(), 400); };
    $('btFav').onclick = async () => {
      const on = !marcas.get('p:' + sl); await salvarMarca('p:' + sl, { favorito: on });
      const b = $('btFav'); if (b) { b.classList.toggle('on', on); b.textContent = on ? '★ Favorito' : '☆ Favoritar'; }
    };
    $('btLido').onclick = async () => {
      const novo = !lidos.has(sl);
      if (await marcar('topico', sl, novo)) { const b = $('btLido'); b.className = 'btn ' + (novo ? 'ok' : 'pri'); b.textContent = novo ? '✓ Lida' : 'Marcar como lida'; if (novo) marcarDia(); }
    };
    const nota = $('nota'), est = $('notaEstado');
    nota.disabled = true; est.textContent = 'Carregando…';
    const { data, error: eNota } = await sb.from('anotacoes').select('texto').eq('user_id', uid).eq('chave', 'pagina:' + sl).maybeSingle();
    if (location.hash !== '#p-' + sl) return;
    nota.value = eNota ? LS.get('bs-nota:pagina:' + sl, '') : (data ? data.texto : ''); nota.disabled = false; est.textContent = '';
    autosave(nota, 'pagina:' + sl, est);
  }

  // ---------------- planos de leitura (gerados a partir do conteúdo) ----------------
  const DIA = 864e5;
  const hojeISO = () => diaLocal(new Date());
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DIA);
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return diaLocal(d); };
  const dataBR = iso => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const chaveLk = u => 'l:' + [...String(u)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
  const feitoItem = it => it.t === 'p' ? lidos.has(it.v) : it.t === 'x' ? lidos.has('x:' + it.v) : it.t === 'l' ? lidos.has(chaveLk(it.v)) : capsLidos.has(it.v);
  const ritmoTxt = d => d % 30 === 0 && d >= 60 ? (d / 30) + ' meses' : d === 30 || d === 31 ? '1 mês' : d === 7 ? '1 semana' : d % 7 === 0 ? (d / 7) + ' semanas' : d + ' dias';

  // "Como estou hoje?": versículos para o momento (só o texto bíblico) + jornada ligada.
  const SENTIR = [
    ['😟', 'Ansioso', ['PHP.4.6-7', '1PE.5.7', 'MAT.6.34', 'PSA.94.19', 'ISA.26.3', 'JHN.14.27', 'MAT.6.25-26', 'PSA.55.22', 'PRO.12.25', 'PSA.56.3', 'ISA.41.13', 'COL.3.15'], 'aprendendo-a-orar'],
    ['😢', 'Triste', ['PSA.34.18', 'MAT.5.4', 'PSA.30.5', 'PSA.147.3', 'REV.21.4', 'PSA.42.11', 'JHN.16.22', '2CO.1.3-4', 'ISA.61.3', 'PSA.126.5', 'ROM.8.28', 'LAM.3.22-23'], 'fe-em-tempos-dificeis'],
    ['😨', 'Com medo', ['ISA.41.10', 'PSA.23.4', 'JOS.1.9', 'PSA.27.1', '2TI.1.7', 'PSA.56.3-4', 'ISA.43.1', 'PSA.46.1-2', 'DEU.31.6', 'PSA.91.1-2', 'JHN.14.27', '1JN.4.18'], 'fe-em-tempos-dificeis'],
    ['😩', 'Cansado', ['MAT.11.28-29', 'ISA.40.29', 'ISA.40.31', 'PSA.23.1-3', 'GAL.6.9', '2CO.4.16', 'PSA.73.26', 'EXO.33.14', 'PHP.4.13', 'HEB.12.3', 'PSA.62.1-2', '2CO.12.9'], 'fe-em-tempos-dificeis'],
    ['😔', 'Culpado', ['1JN.1.9', 'PSA.32.5', 'ROM.8.1', 'PSA.103.12', 'ISA.1.18', 'MIC.7.18-19', 'PSA.51.10', 'ACT.3.19', '2CO.5.17', 'EPH.1.7', 'HEB.8.12', 'PSA.130.3-4'], 'vencendo-o-pecado'],
    ['🫥', 'Sozinho', ['HEB.13.5', 'PSA.27.10', 'MAT.28.20', 'DEU.31.8', 'ISA.41.10', 'PSA.68.6', 'JHN.14.18', 'PSA.139.7-10', 'ROM.8.38-39', 'ISA.49.15', 'PSA.25.16', 'ZEP.3.17'], 'quem-e-jesus'],
    ['😠', 'Com raiva', ['EPH.4.26', 'JAS.1.19-20', 'PRO.15.1', 'EPH.4.31-32', 'PRO.29.11', 'COL.3.8', 'PSA.37.8', 'ECC.7.9', 'PRO.16.32', 'ROM.12.19', 'PRO.19.11', 'MAT.5.44'], 'vencendo-o-pecado'],
    ['🧭', 'Sem direção', ['PRO.3.5-6', 'PSA.119.105', 'JAS.1.5', 'PSA.32.8', 'ISA.30.21', 'PRO.16.9', 'JER.29.11', 'PSA.37.5', 'ISA.58.11', 'PRO.16.3', 'PSA.25.4-5', 'JHN.8.12'], 'aprendendo-a-orar'],
    ['⚔️', 'Tentado', ['1CO.10.13', 'HEB.4.15-16', 'MAT.26.41', 'JAS.4.7', 'JAS.1.12', 'HEB.2.18', 'PSA.119.11', 'GAL.5.16', 'EPH.6.11', '2PE.2.9', 'ROM.6.14', '1PE.5.8-9'], 'vencendo-o-pecado'],
    ['🙌', 'Grato', ['PSA.103.1-2', '1TH.5.18', 'PSA.136.1', 'PSA.100.4', 'COL.3.17', 'PSA.118.24', 'JAS.1.17', 'PSA.9.1', 'EPH.5.20', 'PSA.107.1', 'PHP.4.4', 'PSA.92.1'], null]
  ];
  // 1.77.2: 3 versículos por dia (muda todo dia, igual para a mesma pessoa no mesmo dia) e "Outros versículos" anda pela lista
  const sentDia = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const sentPega = (refs, k) => { const n = refs.length, ini = (k * 3) % n; return [0, 1, 2].map(i => refs[(ini + i) % n]); };
  function comoEstou() {
    return `<div class="b-sentir"><div class="secao-t"><h2>💬 Como estou hoje?</h2></div>
      <div class="sent-chips">${SENTIR.map(([e, r], i) => `<button type="button" class="sent-chip" data-sent="${i}">${e} ${esc(r)}</button>`).join('')}</div>
      <div id="sentRes" aria-live="polite"></div></div>`;
  }
  function ligarSentir(raiz) {
    raiz.querySelectorAll('[data-sent]').forEach(b => b.onclick = async () => {
      const ja = b.classList.contains('on');
      raiz.querySelectorAll('.sent-chip').forEach(x => x.classList.remove('on'));
      const res = $('sentRes'); if (ja) { res.innerHTML = ''; return; }
      b.classList.add('on');
      const [, rot, todas, jor] = SENTIR[+b.dataset.sent], B = BS_BIBLIA, ix = +b.dataset.sent;
      let k = sentDia() + ix;
      const pintar = async () => {
      const refs = sentPega(todas, k);
      res.innerHTML = BS.esq('lista');
      try {
        const blocos = await Promise.all(refs.map(async r => {
          const [cod, c, vs] = r.split('.'), [v1, v2 = v1] = vs.split('-').map(Number), cap = await B.versos(cod, +c);
          const txt = cap.slice(v1 - 1, v2).join(' ').replace(/\{\([^)]*\)\}:\s*/g, '').replace(/[{}]/g, '');
          return `<blockquote class="sent-v">${esc(txt)}<button type="button" class="sent-ref" data-r="${cod}.${c}.${v1}.${v2}">${esc(B.nomeCap(cod + '.' + c))}:${v1}${v2 > v1 ? '-' + v2 : ''}</button></blockquote>`;
        }));
        const j = jor && catalogo().find(x => x.id === 'jor:' + jor);
        res.innerHTML = `<p class="mut" style="margin:10px 0 6px">A Bíblia para quem está ${esc(rot.toLowerCase())}:</p>${blocos.join('')}`
          + `<button type="button" class="sent-mais" id="sentMais">Outros versículos</button>`
          + (j ? `<a class="sent-jor" href="#plano">Jornada: <b>${esc(j.titulo)}</b> ${IC.seta}</a>` : '');
        res.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const [cd, c, a, z] = x.dataset.r.split('.'); B.abrir(cd, +c, +a, +z); });
        $('sentMais').onclick = () => { k++; pintar(); };
      } catch (e) { res.innerHTML = '<p class="mut">Não foi possível carregar agora. Tente de novo com internet.</p>'; }
      };
      pintar();
    });
  }
  const itemJornada = x => BS_PLANOS.item(C, x);
  // Planos da igreja + planos do app (automáticos, com os ajustes feitos em "Planos do app" no Painel)
  function catalogo() {
    const B = window.BS_BIBLIA, pub = s => C.paginas[s] && C.paginas[s].publicado !== false;
    return planosIgreja.map(p => ({ id: 'igreja:' + p.id, grupo: 'igreja', titulo: p.titulo, desc: p.descricao,
      itens: (p.itens || []).filter(it => it.t === 'x' || (it.t === 'l' && BS.urlOk(it.v)) || (it.t === 'c' ? B.INFO[String(it.v).split('.')[0]] : pub(it.v))), ritmos: [p.dias] }))
      .concat(BS_PLANOS.catalogo(C).filter(x => !x.oculto));
  }

  function estadoPlano() {
    if (!meuPlano) return null;
    const pl = catalogo().find(x => x.id === meuPlano.plano);
    if (!pl || !pl.itens.length) return null;
    const n = pl.itens.length, D = meuPlano.dias;
    const dia = Math.min(Math.max(diasEntre(meuPlano.inicio, hojeISO()) + 1, 1), D);
    const esperado = Math.ceil(dia * n / D), porDia = Math.max(1, Math.ceil(n / D));
    const feitos = pl.itens.filter(feitoItem).length;
    const pend = pl.itens.map((it, i) => ({ ...it, i })).filter(it => !feitoItem(it));
    const atrasados = pend.filter(it => it.i < Math.ceil((dia - 1) * n / D)).length;
    const hoje = pend.filter(it => it.i < esperado).slice(0, porDia);
    return { pl, n, D, dia, esperado, porDia, feitos, pend, atrasados, hoje: hoje.length ? hoje : pend.slice(0, porDia), fim: somaDias(meuPlano.inicio, D - 1) };
  }
  const nomeItem = it => it.t === 'p' ? (C.paginas[it.v] ? C.paginas[it.v].titulo : it.v) : it.t === 'x' || it.t === 'l' ? it.n || 'Leitura' : BS_BIBLIA.nomeCap(it.v);
  const linhaItem = it => {
    const f = feitoItem(it);
    if (it.t === 'l') return `<a class="passo2${f ? ' feito' : ''}" href="${esc(it.v)}" target="_blank" rel="noopener noreferrer" data-lk="${esc(it.v)}"><span class="l"><span class="n">${f ? IC.ok : '•'}</span><span class="t"><small>${BS.ytId(it.v) ? '🎬 Vídeo' : '🔗 Link'} · ${esc(BS.dominio(it.v))}</small><b>${esc(nomeItem(it))}</b></span>${IC.seta}</span></a>`;
    if (it.t === 'x') return `<a class="passo2${f ? ' feito' : ''}" href="#x-${esc(it.v)}"><span class="l"><span class="n">${f ? IC.ok : '•'}</span><span class="t"><small>Leitura</small><b>${esc(nomeItem(it))}</b></span>${IC.seta}</span></a>`;
    return it.t === 'p'
      ? `<a class="passo2${f ? ' feito' : ''}" href="#p-${it.v}"><span class="l"><span class="n">${f ? IC.ok : '•'}</span><span class="t"><small>Estudo</small><b>${esc(nomeItem(it))}</b></span>${IC.seta}</span></a>`
      : `<button type="button" class="passo2${f ? ' feito' : ''}" data-cap="${it.v}" style="width:100%;text-align:left;cursor:pointer;font:inherit"><span class="l"><span class="n">${f ? IC.ok : '•'}</span><span class="t"><small>Leitura bíblica</small><b>${esc(nomeItem(it))}</b></span>${IC.seta}</span></button>`;
  };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-lk]'); if (a && !feitoItem({ t: 'l', v: a.dataset.lk })) marcar('topico', chaveLk(a.dataset.lk), true); });
  const ligarCaps = el => el.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { const [c, n] = b.dataset.cap.split('.'); BS_BIBLIA.abrir(c, +n, 0, 0); });

  function escolherPlano(id, dias) {
    const inicio = hojeISO(), em = new Date().toISOString();
    meuPlano = { plano: id, dias, inicio }; LS.set('bs-meu-plano', meuPlano);
    sb.from('planos_usuario').upsert({ user_id: uid, igreja_id: membro.igreja_id, plano: id, dias, inicio, atualizado_em: em })
      .then(r => { if (r.error) enfileirar({ k: 'plano', plano: id, dias, inicio, em }); }, () => enfileirar({ k: 'plano', plano: id, dias, inicio, em }));
  }
  function pararPlano() {
    meuPlano = null; LS.set('bs-meu-plano', null);
    sb.from('planos_usuario').delete().eq('user_id', uid).then(r => { if (r.error) enfileirar({ k: 'plano', parar: true }); }, () => enfileirar({ k: 'plano', parar: true }));
  }

  function planos() {
    const st = estadoPlano(), cat = catalogo();
    const grupo = (g, tit, sub) => { const its = cat.filter(x => x.grupo === g); if (!its.length) return '';
      return `<div class="secao-t"><h2>${tit}</h2></div>${sub ? `<p class="mut" style="margin:-4px 0 12px">${sub}</p>` : ''}<div class="caminho">${its.map(x => `
        <div class="passo2"><span class="t"><b>${esc(x.titulo)}</b><small style="margin-top:2px">${esc(x.desc || '')} · ${x.itens.length} ${x.grupo === 'leitura' ? 'capítulos' : 'leituras'}</small>${x.grupo === 'jornada' ? `<details class="jor-lista"><summary>📖 Ver o que vamos ler</summary><ol>${x.itens.map(it => `<li>${esc(nomeItem(it))}</li>`).join('')}</ol></details>` : ''}</span>
          <span class="linha-acoes">${x.ritmos.map(d => `<button class="btn peq${meuPlano && meuPlano.plano === x.id && meuPlano.dias === d ? ' pri' : ''}" data-plano="${esc(x.id)}" data-dias="${d}">${ritmoTxt(d)} · ${Math.max(1, Math.ceil(x.itens.length / d))}/dia</button>`).join('')}</span></div>`).join('')}</div>`; };
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Planos de leitura</span><span style="width:44px"></span></div>
      ${st ? `<section class="semanal">
        <div class="topo2"><div><p class="rot">SEU PLANO</p><p class="num">${esc(st.pl.titulo)}</p></div></div>
        <div class="barra ouro semanal-barra"><i style="width:${pct(st.feitos, st.n)}%"></i></div>
        <p class="dica">Dia ${st.dia} de ${st.D} · ${st.feitos} de ${st.n} concluídas · término previsto em ${dataBR(st.fim)}</p>
      </section>
      ${st.atrasados > st.porDia ? `<div class="card aviso-atraso"><b>Você tem ${st.atrasados} leituras atrasadas.</b> Tudo bem! Continue de onde parou, ou recomece o plano a partir de hoje sem perder o que já leu.
        <div class="linha-acoes" style="margin-top:10px"><button class="btn peq" id="plRecomecar">Recomeçar a partir de hoje</button></div></div>` : ''}
      <div class="secao-t"><h2>${st.pend.length ? 'Para hoje' : 'Plano concluído! 🎉'}</h2></div>
      <div class="caminho" id="plHoje">${st.hoje.map(linhaItem).join('')}</div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn peq" id="plParar">Parar este plano</button></div>`
      : `<section class="semanal"><p class="rot">PLANOS DE LEITURA</p><p class="num">Escolha um plano e o seu ritmo</p><p class="dica">O app divide a leitura pelos dias e mostra o que ler a cada dia. Se atrasar, é só continuar.</p></section>`}
      ${grupo('igreja', 'Planos da sua igreja', '')}
      ${grupo('app', 'Planos recomendados', '')}
      ${grupo('jornada', 'Jornadas por tema', 'Estudos e capítulos escolhidos sobre um assunto, no seu ritmo.')}
      ${grupo('estudo', 'A Bíblia em ordem', 'Os estudos do app, na ordem da história.')}
      ${grupo('leitura', 'Leitura da Bíblia', 'O texto bíblico, capítulo por capítulo. Marque cada capítulo como lido no leitor.')}
      ${grupo('trilha', 'Uma trilha por vez', '')}`;
    ligarCaps(app);
    app.querySelectorAll('[data-plano]').forEach(b => b.onclick = async () => {
      if (meuPlano && !await BS.confirmar('Trocar de plano?', { p: 'O que você já leu continua marcado.', sim: 'Trocar', ic: 'calcheck' })) return;
      escolherPlano(b.dataset.plano, +b.dataset.dias); planos(); window.scrollTo(0, 0);
    });
    if ($('plParar')) $('plParar').onclick = async () => { if (await BS.confirmar('Parar este plano?', { p: 'O que você já leu continua marcado.', sim: 'Parar plano', ic: 'calcheck' })) { pararPlano(); planos(); } };
    if ($('plRecomecar')) $('plRecomecar').onclick = () => {
      const inicio = somaDias(hojeISO(), -Math.floor(st.feitos * st.D / st.n)), em = new Date().toISOString();
      meuPlano = { ...meuPlano, inicio }; LS.set('bs-meu-plano', meuPlano);
      sb.from('planos_usuario').upsert({ user_id: uid, igreja_id: membro.igreja_id, plano: meuPlano.plano, dias: meuPlano.dias, inicio, atualizado_em: em })
        .then(r => { if (r.error) enfileirar({ k: 'plano', ...meuPlano, em }); }, () => enfileirar({ k: 'plano', ...meuPlano, em }));
      planos();
    };
  }

  // ---------------- Bíblia: livros e capítulos ----------------
  let livroAberto = null;
  const LARGO = () => matchMedia('(min-width:1100px)').matches;
  function livroInfo(c) {
    const L = window.BS_LIVROS && BS_LIVROS[c]; if (!L) return '';
    const lk = t => BS_BIBLIA.linkar(esc(t)), sl = L.estudo && C.alias[norm(L.estudo)], nome = BS_BIBLIA.INFO[c].n;
    const comece = L.comece.split(';').map((x, i) => { x = x.trim(); return i && /^\d/.test(x) ? BS_BIBLIA.linkar(esc(nome + ' ' + x)).replace('>' + esc(nome) + ' ', '>') : lk(x); }).join('; ');
    return `<div class="livro-info"><p class="li-r">${esc(L.resumo)}</p><dl>
      <dt>Quem escreveu</dt><dd>${lk(L.autor)}</dd>${L.epoca ? `<dt>Quando</dt><dd>${lk(L.epoca)}</dd>` : ''}
      <dt>Versículo-chave</dt><dd>${lk(L.chave)}</dd><dt>Por onde começar</dt><dd>${comece}</dd></dl>
      ${sl ? `<a class="btn peq" href="#p-${sl}">📖 Estudo: ${esc(C.paginas[sl].titulo)}</a>` : ''}</div>`;
  }
  let refrescarBiblia = null, capAtual = null, buscaBib = '', resBusca = null, vezBusca = 0;
  const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function bibliaTela() {
    const B = window.BS_BIBLIA; if (!B) { app.innerHTML = '<p>Leitor indisponível.</p>'; return; }
    let ult = null; try { ult = localStorage.getItem('bs-cap'); } catch (e) {}
    const largo = LARGO(), LG = window.BS_LIVROS;
    const blocoLivros = livros => `<div class="livros">${livros.map(([c, n, k]) => {
      const lid = Array.from({ length: k }, (_, i) => c + '.' + (i + 1)).filter(x => capsLidos.has(x)).length;
      return `<button type="button" class="livro${livroAberto === c ? ' aberto' : ''}${lid === k ? ' completo' : ''}" data-livro="${c}" data-nome="${esc(semAcento(n))}"><b>${esc(n)}</b><small>${lid ? lid + '/' : ''}${k} cap.</small></button>
        ${livroAberto === c ? livroInfo(c) + `<div class="caps">${Array.from({ length: k }, (_, i) => { const ch = c + '.' + (i + 1); return `<button type="button" class="${capsLidos.has(ch) ? 'lido' : ''}${largo && ch === capAtual ? ' atual' : ''}" data-cap="${ch}" aria-label="${esc(n)} ${i + 1}">${i + 1}</button>`; }).join('')}</div>` : ''}`;
    }).join('')}</div>`;
    const bloco = (tit, livros) => `<div class="bloco-test"><div class="secao-t"><h2>${tit}</h2></div>${LG ? [...new Set(livros.map(([c]) => LG[c] && LG[c].g))].map(g => `<div class="grupo"><p class="grupo-livros">${esc(LG.G[g] || '')}</p>${blocoLivros(livros.filter(([c]) => LG[c] && LG[c].g === g))}</div>`).join('') : blocoLivros(livros)}</div>`;
    const continuar = ult ? `<a class="continuar" style="border:1px solid var(--lin);margin:0 0 8px" href="#biblia" id="contLer"><span><small>Continuar lendo</small><b>${esc(B.nomeCap(ult))}</b></span>${IC.seta}</a>` : '';
    const topoLista = `<div class="busca bib-busca"><input id="qBib" type="search" placeholder="Buscar livro, referência (João 3:16) ou palavra" autocomplete="off" value="${esc(buscaBib)}"></div><div id="bibRes"></div>
      <div class="links-bib"><a class="link-livros" href="#favoritos">⭐ Meus favoritos</a></div>`;
    if (!largo) {
      B.painel = null;
      app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Bíblia · Bíblia Livre</span><span style="width:44px"></span></div>${topoLista}${continuar}<div id="bibLivros"></div>`;
    } else {
      app.innerHTML = `<h1 class="tit-tela">Bíblia</h1><div class="bib-g"><div class="bib-lista" id="bibLista">${topoLista}<div id="bibLivros"></div></div><div class="bib-leitor" id="bibLeitor"></div></div>`;
      B.painel = $('bibLeitor');
      if (capAtual) { const [c, n] = capAtual.split('.'); B.abrir(c, +n, 0, 0); }
      else $('bibLeitor').innerHTML = `<div class="card bib-vazio"><h2>Escolha um livro</h2><p class="mut">Toque num livro à esquerda e depois no capítulo. Você também pode buscar um livro, uma referência (ex.: João 3:16) ou uma palavra.</p>${continuar}</div>`;
    }
    const desenharLista = () => {
      const el = $('bibLivros'); if (!el) return;
      el.innerHTML = bloco('Antigo Testamento', B.LIVROS.slice(0, 39)) + bloco('Novo Testamento', B.LIVROS.slice(39));
      el.querySelectorAll('[data-livro]').forEach(b => b.onclick = () => { livroAberto = livroAberto === b.dataset.livro ? null : b.dataset.livro; desenharLista(); });
      ligarCaps(el); filtrar();
    };
    // filtra os livros pelo nome e mostra atalhos de referência / busca por palavra
    const filtrar = () => {
      const q = semAcento(buscaBib).trim(), el = $('bibLivros'), res = $('bibRes'); if (!el || !res) return;
      const ref = q ? (B.linkar(esc(expandirAbrev(buscaBib))).match(/data-r="([^"]+)"/) || [])[1] : null;
      const soNome = q && !ref;
      el.querySelectorAll('.livro').forEach(b => { b.hidden = soNome && !b.dataset.nome.includes(q); });
      el.querySelectorAll('.grupo').forEach(g => { g.hidden = soNome && !g.querySelector('.livro:not([hidden])'); });
      el.querySelectorAll('.bloco-test').forEach(g => { g.hidden = soNome && !g.querySelector('.livro:not([hidden])'); });
      const nada = soNome && !el.querySelector('.livro:not([hidden])');
      let h = '';
      if (ref) { const [cod, c, v1, v2] = ref.split('.'); h += `<button type="button" class="res-acao" data-abrir="${ref}">📖 Abrir ${esc(B.nomeCap(cod + '.' + c))}${+v1 ? ':' + v1 + (+v2 && v2 !== v1 ? '-' + v2 : '') : ''}</button>`; }
      if (q.length >= 3 && !ref) h += `<button type="button" class="res-acao" data-palavra="1">🔎 Procurar “${esc(buscaBib.trim())}” em toda a Bíblia</button>`;
      if (nada && q.length < 3) h += '<p class="mut sm">Nenhum livro com esse nome.</p>';
      if (resBusca && resBusca.q === q) h += resBusca.html;
      res.innerHTML = h;
      const ab = res.querySelector('[data-abrir]'); if (ab) ab.onclick = () => { const [cod, c, v1, v2] = ab.dataset.abrir.split('.'); B.abrir(cod, +c, +v1 || 0, +v2 || 0); };
      const pl = res.querySelector('[data-palavra]'); if (pl) pl.onclick = () => buscarPalavra(q);
      res.querySelectorAll('[data-vs]').forEach(a => a.onclick = () => { const [cod, c, v] = a.dataset.vs.split('.'); B.abrir(cod, +c, +v, +v); });
    };
    async function buscarPalavra(q) {
      const minha = ++vezBusca, todos = q.split(/[^a-z0-9]+/).filter(Boolean), longos = todos.filter(w => w.length > 2), termos = longos.length ? longos : todos, achados = [], MAX = 300;
      const testes = termos.map(w => new RegExp('(^|[^a-z0-9])' + w));
      const marca = t => { let x = esc(t); termos.forEach(w => { const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').map(ch => ({ a: '[aáàâã]', e: '[eéê]', i: '[ií]', o: '[oóôõ]', u: '[uúü]', c: '[cç]' })[ch] || ch).join('') + ')', 'gi'); x = x.replace(re, '<mark>$1</mark>'); }); return x; };
      for (let i = 0; i < B.LIVROS.length && achados.length < MAX; i++) {
        const [cod, nome] = B.LIVROS[i];
        resBusca = { q, html: `<p class="mut sm">Procurando… ${esc(nome)} (${i + 1} de 66)</p>` }; if (minha === vezBusca) filtrar();
        let L; try { L = await B.carregar(cod); } catch (e) { resBusca = { q, html: '<p class="mut sm">Sem internet: a busca por palavra só funciona nos livros já abertos antes.</p>' }; continue; }
        if (minha !== vezBusca) return;
        L.c.forEach((vs, ci) => vs.forEach((t, vi) => { if (achados.length >= MAX || !t) return; const tl = semAcento(t.replace(/[{}]/g, '')); if (testes.every(re => re.test(tl))) achados.push([cod, ci + 1, vi + 1, t.replace(/[{}]/g, '')]); }));
      }
      if (minha !== vezBusca) return;
      resBusca = { q, html: `<p class="res-tot">${achados.length >= MAX ? 'Mais de ' + MAX + ' versículos. Use mais palavras para refinar.' : achados.length + (achados.length === 1 ? ' versículo encontrado' : ' versículos encontrados')}</p>
        <div class="res-lista">${achados.map(([cod, c, v, t]) => `<button type="button" class="res-vs" data-vs="${cod}.${c}.${v}"><b>${esc(B.INFO[cod].n)} ${c}:${v}</b><span>${marca(t)}</span></button>`).join('')}</div>` };
      filtrar();
    }
    $('qBib').oninput = e => { buscaBib = e.target.value; filtrar(); };
    if ($('contLer')) $('contLer').onclick = e => { e.preventDefault(); const [c, n] = ult.split('.'); B.abrir(c, +n, 0, 0); };
    refrescarBiblia = desenharLista;
    desenharLista();
    if (buscaPendente) { const q = semAcento(buscaPendente).trim(); buscaPendente = null; buscarPalavra(q); }
    if (largo) { const a = $('bibLista').querySelector('.livro.aberto'); if (a) $('bibLista').scrollTop = a.offsetTop - 70; }
  }
  document.addEventListener('bs-abriu', e => { if (refrescarBiblia && location.hash === '#biblia') { livroAberto = e.detail.cod; capAtual = e.detail.cod + '.' + e.detail.c; refrescarBiblia(); } });

  let abaFav = 'versos', corFav = '';
  async function favoritosTela() {
    const B = window.BS_BIBLIA;
    const ordemLivro = cod => (B.INFO[cod] || { i: 99 }).i;
    const chaveOrd = r => { const [cod, c, v] = r.split('.'); return ordemLivro(cod) * 1e6 + (+c) * 1e3 + (+v); };
    const ETQ = B.ETIQ || {}, ordemEtq = Object.keys(ETQ);
    const versos = [...marcas.values()].filter(m => m.ref.startsWith('v:') && (abaFav === 'cores' ? m.cor && (!corFav || m.cor === corFav) : abaFav === 'caderno' ? m.etiqueta : m.favorito)).map(m => m.ref.slice(2));
    const notas = [...notasV.keys()].map(k => k.slice(6));
    const estudos = [...marcas.values()].filter(m => m.ref.startsWith('p:') && m.favorito && C.paginas[m.ref.slice(2)]).map(m => m.ref.slice(2));
    const abas = [['versos', '⭐ Versículos'], ['caderno', '🏷️ Caderno'], ['cores', '🖍️ Marcados'], ['notas', '📝 Notas'], ['estudos', '📖 Estudos']];
    const etqDe = r => (marcas.get('v:' + r) || {}).etiqueta;
    const refs = (abaFav === 'notas' ? notas : versos).sort((a, b) => abaFav === 'caderno' ? (ordemEtq.indexOf(etqDe(a)) - ordemEtq.indexOf(etqDe(b))) || (chaveOrd(a) - chaveOrd(b)) : chaveOrd(a) - chaveOrd(b));
    let etqAtual = null;
    const cab = r => { if (abaFav !== 'caderno' || etqDe(r) === etqAtual) return ''; etqAtual = etqDe(r); return `<h2 class="cad-tit">${esc(ETQ[etqAtual] || '')}</h2>`; };
    app.innerHTML = `<h1 class="tit-tela">Meus favoritos</h1>
      <p class="mut" style="margin-top:-8px">Só você vê seus favoritos, marcações e notas. Na Bíblia, toque num versículo para marcar.</p>
      <div class="abas">${abas.map(([k, t]) => `<button type="button" class="aba${abaFav === k ? ' on' : ''}" data-aba="${k}">${t}</button>`).join('')}</div>
      ${abaFav === 'cores' ? `<div class="abas cores-filtro">${['', 'amarelo', 'verde', 'azul', 'rosa'].map(k => `<button type="button" class="aba${corFav === k ? ' on' : ''}" data-corf="${k}">${k ? `<i class="bola c-${k}"></i>${k}` : 'Todas'}</button>`).join('')}</div>` : ''}
      <div class="busca"><input id="qFav" type="search" placeholder="Buscar nos favoritos e nas notas" autocomplete="off"></div>
      <div id="favLista" class="fav-lista">${abaFav === 'estudos'
        ? (estudos.length ? estudos.map(sl => `<a class="item" href="#p-${sl}"><span class="dot">★</span><span>${esc(C.paginas[sl].titulo)}</span></a>`).join('') : '<p class="mut">Nenhum estudo favorito. Toque em ☆ Favoritar no topo de um estudo.</p>')
        : (refs.length ? refs.map(r => cab(r) + `<div class="fav-v" data-r="${r}">${BS.esq('mini')}</div>`).join('') : `<p class="mut">${abaFav === 'notas' ? 'Nenhuma nota ainda.' : abaFav === 'caderno' ? 'Seu caderno de descobertas está vazio. Na Bíblia, toque num versículo e escolha uma etiqueta: Promessa, Caráter de Deus, Para praticar ou Dúvida.' : 'Nada por aqui ainda.'} Abra a Bíblia, toque num versículo e use a barra que aparece.</p>`)}</div>`;
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { abaFav = b.dataset.aba; favoritosTela(); });
    app.querySelectorAll('[data-corf]').forEach(b => b.onclick = () => { corFav = b.dataset.corf; favoritosTela(); });
    const fil = () => $('qFav') && filtroLista($('qFav'), $('favLista'), '.fav-v, .item');
    $('qFav').oninput = fil;
    for (const el of app.querySelectorAll('.fav-v')) {
      const [cod, c, v] = el.dataset.r.split('.'), m = marcas.get('v:' + el.dataset.r) || {}, nota = notasV.get('verso:' + el.dataset.r);
      let t = ''; try { t = (await B.versos(cod, +c))[+v - 1] || ''; } catch (e) { t = ''; }
      if (!document.body.contains(el)) return;
      el.className = 'fav-v' + (m.cor ? ' m-' + m.cor : '');
      el.innerHTML = `<a class="ref" role="button" tabindex="0" data-r="${cod}.${c}.${v}.${v}">${esc(B.nomeCap(cod + '.' + c))}:${v}</a>${m.favorito ? ' <span class="estrela">★</span>' : ''}
        <p class="fav-t">${t ? esc(t.replace(/[{}]/g, '')) : '<span class="mut">Abra para ler (sem internet agora).</span>'}</p>${nota ? `<p class="fav-n">📝 ${esc(nota)}</p>` : ''}`;
    }
    fil();
  }

  // ---------------- vida da igreja: recados (com aviso de novo), agenda, oração e testemunhos ----------------
  let souAniversariante = false, nParabens = 0;
  let temRec = false, secDocs = null, meusEv = null; // 1.71 · 1.84 · 1.87
  let recados = null, recadosLidos = new Set(), agendaIg = null, minhaCel = null, meusPassos = null, meuDisc = null, meusPedidos = [], meuPerfil = null;
  var minApp = null, minParar = null; // 1.78 · ministérios
  var minhasEsc = [], escResp = false, refazPainel = null, minhasInd = null, minhasTrocas = null, trocaItem = null; // 1.53 · escala de serviço · 1.54 indisponibilidade
  async function carregarIgrejaVida() {
    const [r, l, a, ce, ps, dc] = await Promise.all([
      sb.from('recados').select('*').order('publicar_em', { ascending: false }).limit(50),
      sb.from('recados_lidos').select('recado_id'),
      sb.from('agenda').select('*'),
      sb.rpc('minha_celula_info'),
      sb.rpc('integracao_situacao', { p_membro: membro.id }),
      sb.rpc('meu_discipulado')
    ]);
    const [pv, pf, me, er, mi, tr, rc, mn, sd, ev] = await Promise.all([sb.rpc('vinculo_pedidos_lista'), sb.rpc('meu_perfil'), sb.rpc('minhas_escalas'), sb.rpc('esc_entra'), sb.rpc('minhas_indisp'), sb.rpc('esc_trocas'),
      sb.rpc('fin_folha_meus', { p_ano: null }), sb.rpc('min_app'), sb.rpc('sec_meus'), sb.rpc('evento_meus')]);
    meusEv = ev.error ? null : ev.data; // 1.87 · eventos e retiros (SQL 71)
    { const l0 = minLidApp().map(x => x.id).join(); minApp = mn.error ? null : mn.data; if (l0 !== minLidApp().map(x => x.id).join() && refazPainel) refazPainel(); } // 1.78
    secDocs = sd.error ? null : sd.data; // 1.84 · Meus documentos (SQL 68)
    temRec = !rc.error && !!(rc.data && rc.data.length); // 1.71 · Meus recibos só aparece para quem recebe pela folha
    if (!me.error) minhasEsc = me.data || [];
    minhasTrocas = tr.error ? null : tr.data; // 1.56
    minhasInd = mi.error ? null : mi.data;
    if (!er.error) { const r0 = escResp; escResp = er.data === true; if (r0 !== escResp && refazPainel) refazPainel(); }
    if (!pv.error) meusPedidos = (pv.data || []).filter(x => x.e_comigo && x.status === 'pendente');
    if (!pf.error) meuPerfil = (pf.data || [])[0] || null;
    const hj = new Date(); souAniversariante = !!(meuPerfil && meuPerfil.aniv_dia === hj.getDate() && meuPerfil.aniv_mes === hj.getMonth() + 1);
    if (souAniversariante) { hj.setHours(0, 0, 0, 0); const { count } = await sb.from('alertas').select('id', { count: 'exact', head: true }).eq('tag', 'parabens').gte('criado_em', hj.toISOString()); nParabens = count || 0; }
    if (!ps.error) meusPassos = ps.data || [];
    if (!dc.error) meuDisc = (dc.data || [])[0] || null;
    if (!ce.error) { minhaCel = (ce.data || [])[0] || null; LS.set('bs-celula', minhaCel); } else minhaCel = LS.get('bs-celula', null);
    if (!r.error) { recados = (r.data || []).filter(x => new Date(x.publicar_em) <= new Date()); LS.set('bs-recados', recados); } else recados = LS.get('bs-recados', []);
    if (!l.error) recadosLidos = new Set((l.data || []).map(x => x.recado_id));
    if (!a.error) { agendaIg = (a.data || []).filter(x => x.ativo); LS.set('bs-agenda', agendaIg); } else agendaIg = LS.get('bs-agenda', []);
    pintarIgrejaVida();
  }
  const naoLidos = () => (recados || []).filter(r => !recadosLidos.has(r.id));
  // Próximas ocorrências da agenda (semanal ou data única), em ordem
  function proximos(dias = 28) {
    const out = [], hoje = new Date(), agora = new Date(); hoje.setHours(0, 0, 0, 0);
    const lista = [...(agendaIg || [])];
    if (minhaCel && ((minhaCel.horarios || []).length || (minhaCel.dia_semana != null && minhaCel.hora))) lista.push({ id: 'cel', titulo: '🏠 ' + minhaCel.nome, local: minhaCel.anfitriao ? 'Casa de ' + minhaCel.anfitriao : minhaCel.endereco,
      horarios: minhaCel.horarios, dia_semana: minhaCel.dia_semana, hora: minhaCel.hora, inicio: minhaCel.inicio, fim: minhaCel.fim, data: null });
    for (const a of lista) {
      if (a.data) { if (!a.hora) continue; const [h, m] = String(a.hora).split(':').map(Number), d = new Date(a.data + 'T00:00'); d.setHours(h, m); if (d >= agora) out.push({ a, d }); continue; }
      const hs = (a.horarios && a.horarios.length) ? a.horarios : a.dia_semana != null && a.hora ? [{ d: a.dia_semana, h: String(a.hora).slice(0, 5) }] : [];
      const ini = a.inicio ? new Date(a.inicio + 'T00:00') : null, fim = a.fim ? new Date(a.fim + 'T23:59') : null;
      for (let k = 0; k < dias; k++) { const dia = new Date(hoje); dia.setDate(dia.getDate() + k); if ((ini && dia < ini) || (fim && dia > fim)) continue;
        for (const x of hs) { if (x.d !== dia.getDay()) continue; const [h, m] = x.h.split(':').map(Number), d = new Date(dia); d.setHours(h, m); if (d >= agora) out.push({ a, d }); } }
    }
    const pd = meuDisc && proxDisc(meuDisc); if (pd) out.push({ a: { id: 'disc', titulo: '🤝 Discipulado com ' + meuDisc.discipulador.split(' ')[0], local: meuDisc.modo === 'online' ? 'online' : meuDisc.local }, d: pd });
    return out.sort((x, y) => x.d - y.d);
  }
  // Próximo encontro do discipulado (dias/horários combinados; quinzenal conta a partir do início; mensal = 1ª semana do mês)
  function proxDisc(d) {
    const hs = d.horarios || []; if (!hs.length) return null;
    const agora = new Date(), h0 = new Date(); h0.setHours(0, 0, 0, 0); const ini = new Date(d.inicio + 'T00:00');
    for (let k = 0; k < 70; k++) {
      const dia = new Date(h0); dia.setDate(dia.getDate() + k);
      if (d.ate && dia > new Date(d.ate + 'T23:59')) return null;
      if (dia < ini) continue;
      if (d.frequencia === 'quinzenal' && Math.floor(Math.round((dia - ini) / 864e5) / 7) % 2 !== 0) continue;
      if (d.frequencia === 'mensal' && dia.getDate() > 7) continue;
      for (const h of hs.filter(x => x.d === dia.getDay()).sort((a, b) => a.h.localeCompare(b.h))) { const t = new Date(dia), [hh, mm] = h.h.split(':'); t.setHours(+hh, +mm); if (t >= agora) return t; }
    }
    return null;
  }
  const DIAS_C = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  // Pedido para entrar na célula (o líder adicionou e a igreja pede confirmação)
  const cartaoPedidos = () => meusPedidos.map(p => `<div class="card pedido-cel" style="margin:0 0 12px"><p style="margin:0">📩 <b>${esc((p.pedido_por || 'Um líder').split(' ')[0])}</b> quer adicionar você à <b>${esc(p.celula)}</b>.</p>
    <div class="linha-acoes" style="margin-top:10px"><button class="btn pri peq" data-pv="${p.id}" data-v="1">Aceitar</button><button class="btn peq" data-pv="${p.id}" data-v="0">Agora não</button></div></div>`).join('');
  function ligarPedidos(raiz) {
    raiz.querySelectorAll('[data-pv]').forEach(b => b.onclick = async () => {
      b.disabled = true; const { error } = await sb.rpc('responder_vinculo', { p_id: b.dataset.pv, p_aceitar: b.dataset.v === '1' });
      if (error) { b.disabled = false; return BS.alerta('Não foi possível responder: ' + error.message); }
      meusPedidos = meusPedidos.filter(x => x.id !== b.dataset.pv); await carregarIgrejaVida(); rota();
    });
  }
  // Quem já usava o app antes dos termos: pede o aceite uma vez
  const cartaoTermos = () => meuPerfil && !meuPerfil.lgpd_aceite_em ? `<div class="card" style="margin:0 0 12px"><p style="margin:0">🔒 Atualizamos os <a href="termos.html" target="_blank" rel="noopener">termos de uso e a política de privacidade</a>. Suas anotações continuam só suas.</p>
    <button class="btn pri peq" id="btTermos" style="margin-top:10px">Li e aceito</button></div>` : '';
  function ligarTermos() { const b = $('btTermos'); if (b) b.onclick = async () => { const { error } = await sb.rpc('aceitar_termos'); if (error) return BS.alerta(error.message); meuPerfil.lgpd_aceite_em = new Date().toISOString(); b.closest('.card').remove(); }; }
  const quandoEv = d => { const h = new Date(); h.setHours(0, 0, 0, 0); const k = Math.round((new Date(d).setHours(0, 0, 0, 0) - h) / 864e5);
    const hr = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return (k === 0 ? 'Hoje' : k === 1 ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })) + ' às ' + hr; };
  // 1.38: itens da igreja que dependem do membro aparecem no menu lateral
  function pintarMenuIg() {
    const v = (id, ok) => { const el = $(id); if (el) el.classList.toggle('oculto', !ok); };
    v('mtCel', !!minhaCel); if (minhaCel && $('mtCelN')) $('mtCelN').textContent = minhaCel.sou_lider ? 'Minha célula (líder)' : 'Minha célula';
    v('mtDisc', !!meuDisc);
    v('mtEsc', !!((minhasEsc || []).length || trocasP().length || escResp || (minhasInd && (minhasInd.dep || (minhasInd.itens || []).length))));
    v('mtRec', temRec);
    v('mtEv', !!(meusEv && (meusEv.minhas.length || meusEv.abertos.length))); // 1.87
    v('mtDoc', !!(secDocs && (secDocs.carteira || secDocs.credencial || secDocs.registros.length || secDocs.cartas.length)));
    { const mm = (minApp && minApp.ministerios) || []; v('mtMin', mm.length > 0); if ($('mtMin')) $('mtMin').textContent = mm.length === 1 ? mm[0].nome : 'Meus ministérios'; }
    v('mtPassos', !!(meusPassos && meusPassos.length && meusPassos.some(x => !x.feito)));
    v('mtSala', !!soEquipeInfantil());
  }
  // 1.53 · escala: o que falta confirmar (ou o próximo serviço em até 3 dias)
  const trocasP = () => (minhasTrocas && minhasTrocas.pedidos) || []; // 1.56 · pedidos de troca que posso assumir
  // 1.78 · ensaio para confirmar (ou o próximo em até 2 dias)
  const minLidApp = () => ((minApp && minApp.ministerios) || []).filter(x => x.papel === 'lider');
  function cartaoMin() {
    const es = (minApp && minApp.ensaios) || [], pend = es.filter(x => !x.resposta && new Date(x.inicio) > Date.now()), prox = es.filter(x => x.resposta === 'sim' && new Date(x.inicio) - Date.now() < 2 * 864e5 && new Date(x.inicio) > Date.now());
    const x = pend[0] || prox[0]; if (!x) return '';
    return `<a class="aviso-ev" href="#ministerio"><span class="ar-ico">🎭</span><span><small>${pend.length ? (pend.length > 1 ? pend.length + ' ensaios para confirmar' : 'Ensaio para confirmar') : 'Você tem ensaio em breve'}</small><b>${esc(x.peca || x.ministerio)}</b><small>${esc(quandoEv(new Date(x.inicio)))}${x.local ? ' · ' + esc(x.local) : ''}</small></span>${IC.seta}</a>`;
  }
  function cartaoEsc() {
    const tp = trocasP()[0];
    if (tp) return `<a class="aviso-ev" href="#escalas"><span class="ar-ico">🔁</span><span><small>${trocasP().length > 1 ? trocasP().length + ' pedidos de troca' : esc(tp.nome.split(' ')[0]) + ' pede troca' + (tp.para_mim ? ' com você' : '')}</small><b>${esc(tp.departamento)} · ${esc(tp.funcao)}</b><small>${esc(tp.evento)} · ${esc(quandoEv(new Date(tp.inicio)))}</small></span>${IC.seta}</a>`;
    const pend = (minhasEsc || []).filter(x => x.status === 'pendente' && new Date(x.inicio) > Date.now());
    const prox = (minhasEsc || []).filter(x => x.status === 'confirmado' && new Date(x.inicio) > Date.now() && new Date(x.inicio) - Date.now() < 3 * 864e5);
    const x = pend[0] || prox[0]; if (!x) return '';
    return `<a class="aviso-ev" href="#escalas"><span class="ar-ico">📋</span><span><small>${pend.length ? (pend.length > 1 ? pend.length + ' escalas para confirmar' : 'Escala para confirmar') : 'Você serve em breve'}</small><b>${esc(x.departamento)} · ${esc(x.funcao)}</b><small>${esc(x.evento)} · ${esc(quandoEv(new Date(x.inicio)))}</small></span>${IC.seta}</a>`;
  }
  function pintarIgrejaVida() {
    pintarMenuIg();
    const n = naoLidos().length, bd = $('bdIgreja');
    if (bd) { bd.textContent = n; bd.classList.toggle('oculto', !n); }
    document.title = (n ? `(${n}) ` : '') + 'Gideão';
    const box = $('iniIgreja'); if (!box) return;
    const r = naoLidos()[0], evs = proximos(8), ev = evs[0], sem = evs.filter(x => x.d - Date.now() < 7 * 864e5);
    const cartaoAniv = souAniversariante ? `<a class="card" href="#alertas" style="display:block;margin:0 0 12px;text-decoration:none;color:inherit;border:2px solid var(--ouro)"><b style="font-size:18px">🎂 Feliz aniversário, ${esc(membro.nome.split(' ')[0])}!</b>
      <p style="margin:6px 0 0">“O SENHOR te abençoe, e te guarde” (Números 6:24).${nParabens ? ` <b>Você recebeu ${nParabens} mensage${nParabens > 1 ? 'ns' : 'm'} de parabéns 💌</b>` : ''}</p></a>` : '';
    box.innerHTML = cartaoAniv + cartaoMin() + cartaoEsc() + cartaoPedidos() + cartaoTermos() + (r ? `<a class="aviso-recado" href="#recados"><span class="ar-ico">📣</span><span><small>${n > 1 ? n + ' recados novos' : 'Recado novo'} · ${esc(r.autor_nome)}</small><b>${esc(r.titulo)}</b></span>${IC.seta}</a>` : '')
      + (ev ? `<a class="aviso-ev" href="#agenda"><span class="ar-ico">📅</span><span><small>${sem.length > 1 ? sem.length + ' programações nos próximos 7 dias · ' : ''}${esc(quandoEv(ev.d))}</small><b>${esc(ev.a.titulo)}</b>${ev.a.local ? `<small>${esc(ev.a.local)}</small>` : ''}
          ${sem.slice(1, 3).map(x => `<small class="ev-prox">• ${esc(quandoEv(x.d))} · ${esc(x.a.titulo)}</small>`).join('')}${sem.length > 3 ? `<small class="ev-prox">e mais ${sem.length - 3}…</small>` : ''}</span>${IC.seta}</a>` : '');
    ligarPedidos(box); ligarTermos();
  }
  const topoIg = (tit, volta = '#inicio') => `<div class="pg-topo"><a class="voltar" href="${volta}" aria-label="Voltar">${IC.volta}</a><span class="onde">${esc(tit)}</span><span style="width:44px"></span></div>`;
  let cargosCache = null;
  async function recadosTela() {
    if (recados === null) await carregarIgrejaVida();
    if (cargosCache === null && (recados || []).some(r => r.publico === 'cargo')) { const { data } = await sb.from('cargos').select('id,nome'); cargosCache = new Map((data || []).map(c => [c.id, c.nome])); }
    const alvo = r => r.publico === 'pessoa' ? `<span class="rc-alvo">✉️ ${r.para_membro === membro.id ? 'Só para você' : 'Individual'}</span>` : r.publico === 'cargo' ? `<span class="rc-alvo">👔 ${esc((cargosCache && cargosCache.get(r.cargo_id)) || 'Cargo')}</span>` : '';
    const novos = new Set(naoLidos().map(r => r.id));
    app.innerHTML = topoIg('Recados') + `<h1>📣 Recados</h1>${(recados || []).length ? (recados || []).map(r => `<article class="card recado${novos.has(r.id) ? ' novo' : ''}">
      <small class="mut">${novos.has(r.id) ? '<b class="rc-novo">NOVO</b> · ' : ''}${esc(r.autor_nome)} · ${new Date(r.publicar_em).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
      <h3>${esc(r.titulo)}${alvo(r)}</h3>${r.texto ? `<p style="white-space:pre-wrap">${esc(r.texto)}</p>` : ''}${htmlAnexos(r)}<div data-rlk="${r.id}"></div></article>`).join('') : '<p class="mut">Nenhum recado por enquanto.</p>'}`;
    ligarAnexos(app);
    const ids = (recados || []).map(r => r.id);
    if (ids.length) sb.from('links').select('*').eq('origem', 'recado').in('origem_id', ids).order('criado_em').then(({ data }) => { (data || []).forEach(l => { const el = app.querySelector(`[data-rlk="${l.origem_id}"]`); if (el) el.insertAdjacentHTML('beforeend', BS.cartaoLink(l)); }); BS.ligarYouTube(app); });
    if (novos.size) { const regs = [...novos].map(id => ({ recado_id: id, user_id: uid }));
      sb.from('recados_lidos').upsert(regs, { ignoreDuplicates: true }).then(() => {}, () => {}); novos.forEach(id => recadosLidos.add(id)); pintarIgrejaVida(); }
  }
  // anexos do recado: "Ver" e "Baixar" geram um link temporário só quando a pessoa toca (a tela fica leve)
  const htmlAnexos = r => (r.anexos || []).length ? `<div class="anexos">${r.anexos.map((a, i) => `<span class="anexo">${/pdf/.test(a.tipo) ? '📄' : '🖼️'} <span>${esc(a.nome)}</span>
      <button class="btn peq" data-anv="${esc(a.path)}">Ver</button><button class="btn peq" data-anb="${esc(a.path)}" data-nome="${esc(a.nome)}">⬇️ Baixar</button></span>`).join('')}</div>`
    : r.anexos_removidos ? '<p class="mut" style="font-size:13px">📎 Os anexos deste recado já foram removidos.</p>' : '';
  function ligarAnexos(raiz) {
    raiz.querySelectorAll('[data-anv]').forEach(b => b.onclick = async () => { const u = await BS.urlDe('anexos', b.dataset.anv); if (u) window.open(u, '_blank', 'noopener'); else BS.alerta('O anexo não está mais disponível.'); });
    raiz.querySelectorAll('[data-anb]').forEach(b => b.onclick = async () => { const u = await BS.urlDe('anexos', b.dataset.anb, b.dataset.nome); if (u) location.href = u; else BS.alerta('O anexo não está mais disponível.'); });
  }

  // ---------------- 📚 Biblioteca: histórico de todos os links, separado por tipo ----------------
  let bibAba = 'video', bibQ = '';
  const ORIGEM_LK = { biblioteca: 'Biblioteca', recado: 'Recado', celula: 'Célula', discipulado: 'Discipulado' };
  async function bibliotecaTela() {
    app.innerHTML = topoIg('Biblioteca', '#inicio') + '<h1>📚 Biblioteca</h1>' + BS.esq('lista');
    const { data, error } = await sb.from('links').select('*').eq('oculto', false).order('criado_em', { ascending: false }).limit(500);
    if (error) { app.innerHTML = topoIg('Biblioteca', '#inicio') + '<h1>📚 Biblioteca</h1><p class="mut">Disponível em breve.</p>'; return; }
    const salvos = new Set(LS.get('bs-bib-salvos', [])), todos = data || [];
    const abas = [['video', '🎬 Pregações'], ['livro', '📚 Livros'], ['estudo', '📖 Estudos'], ['louvor', '🎵 Louvor'], ['outro', '🔗 Outros'], ['meus', '🤝 Meus'], ['salvos', '⭐ Salvos']];
    const doTipo = a => a === 'salvos' ? todos.filter(l => salvos.has(l.id)) : a === 'meus' ? todos.filter(l => l.discipulado_id || l.celula_id) : todos.filter(l => l.tipo === a && !l.discipulado_id);
    const qn = BS.norm(bibQ), lista = doTipo(bibAba).filter(l => !qn || BS.norm(l.titulo + ' ' + l.autor + ' ' + l.descricao).includes(qn));
    app.innerHTML = topoIg('Biblioteca', '#inicio') + `<h1>📚 Biblioteca</h1><p class="mut">Tudo o que a igreja indicou: pregações, livros, estudos e louvores. Os links ficam aqui mesmo depois que o recado sai do ar.</p>
      <input id="bibQ" placeholder="Buscar por título ou autor…" value="${esc(bibQ)}">
      <div class="linha-acoes" style="margin:10px 0">${abas.map(([k, t]) => { const n = doTipo(k).length; return n || k === bibAba ? `<button class="btn peq ${bibAba === k ? 'pri' : ''}" data-ba="${k}">${t} (${n})</button>` : ''; }).join('')}</div>
      <div id="bibL">${lista.map(l => `<div class="bib-it">${BS.cartaoLink(l, (l.celula_id ? 'Célula' : l.discipulado_id ? 'Discipulado' : ORIGEM_LK[l.origem] || '') + ' · ' + new Date(l.criado_em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }))}
        ${l.descricao ? `<p class="mut" style="margin:-4px 0 4px;font-size:14px">${esc(l.descricao)}</p>` : ''}<div class="linha-acoes" style="margin-bottom:10px"><button class="btn peq" data-sv="${l.id}">${salvos.has(l.id) ? '⭐ Salvo' : '☆ Salvar'}</button>
        <a class="btn peq" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(l.titulo + '\n' + l.url)}">📤 Compartilhar</a></div></div>`).join('') || '<p class="mut">Nada aqui ainda.</p>'}</div>`;
    BS.ligarYouTube(app);
    $('bibQ').oninput = e => { bibQ = e.target.value; clearTimeout(bibliotecaTela._t); bibliotecaTela._t = setTimeout(() => { bibliotecaTela().then(() => { const i = $('bibQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 300); };
    app.querySelectorAll('[data-ba]').forEach(b => b.onclick = () => { bibAba = b.dataset.ba; bibliotecaTela(); });
    app.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { const id = b.dataset.sv; salvos.has(id) ? salvos.delete(id) : salvos.add(id); LS.set('bs-bib-salvos', [...salvos]); b.textContent = salvos.has(id) ? '⭐ Salvo' : '☆ Salvar'; });
  }

  // ---------------- 🔔 central de alertas: tudo o que chegou, de uma vez ----------------
  let alertasNovos = 0;
  async function contarAlertas() {
    if (!membro) return; const { count, error } = await sb.from('alertas').select('id', { count: 'exact', head: true }).eq('lido', false);
    if (error) return; alertasNovos = count || 0; const b = $('bdSino'); if (b) { b.textContent = alertasNovos > 99 ? '99+' : alertasNovos; b.classList.toggle('oculto', !alertasNovos); }
  }
  async function alertasTela() {
    app.innerHTML = '<h1>🔔 Alertas</h1>' + BS.esq('lista');
    const { data, error } = await sb.from('alertas').select('*').order('criado_em', { ascending: false }).limit(300);
    if (error) { app.innerHTML = `<h1>🔔 Alertas</h1><p class="mut">${navigator.onLine === false || /fetch|network|Failed/i.test(error.message || '') ? '📡 Sem internet. Conecte-se e toque em tentar de novo.' : 'Não foi possível carregar os alertas agora.'}</p><button class="btn" id="alDeNovo">🔄 Tentar de novo</button>`; $('alDeNovo').onclick = alertasTela; return; }
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0); const sem = new Date(hoje - 6 * 864e5);
    const novos = data.filter(a => !a.lido), lidos = data.filter(a => a.lido);
    const grupo = (t, l) => l.length ? `<h3 style="margin:16px 0 8px">${t}</h3>${l.map(item).join('')}` : '';
    const item = a => `<a class="alerta-it${a.lido ? '' : ' novo'}" href="${esc(a.url || '#alertas')}" data-al="${a.id}"><span style="flex:1"><b>${esc(a.titulo)}</b>${a.corpo ? `<small>${esc(a.corpo)}</small>` : ''}<small>${esc(new Date(a.criado_em).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small></span>${a.lido ? '' : '<b class="rc-novo">NOVO</b>'}</a>`;
    app.innerHTML = `<h1>🔔 Alertas</h1><p class="mut">Tudo o que chegou no seu celular fica aqui por um tempo, mesmo que você tenha apagado a notificação.</p>
      ${data.length ? `<div class="linha-acoes">${novos.length ? '<button class="btn pri peq" id="alTodos">Marcar todos como lidos</button>' : ''}${lidos.length ? '<button class="btn peq" id="alLimpar">Limpar os lidos</button>' : ''}</div>` : ''}
      ${novos.length ? grupo(`Não lidos (${novos.length})`, novos) : ''}
      ${grupo('Hoje', lidos.filter(a => new Date(a.criado_em) >= hoje))}${grupo('Esta semana', lidos.filter(a => new Date(a.criado_em) < hoje && new Date(a.criado_em) >= sem))}${grupo('Mais antigos', lidos.filter(a => new Date(a.criado_em) < sem))}
      ${data.length ? '' : '<p class="mut">Nenhum alerta por enquanto. 🙌</p>'}`;
    app.querySelectorAll('[data-al]').forEach(el => el.addEventListener('click', ev => { const a = data.find(x => String(x.id) === el.dataset.al);
      if (a && !a.lido) sb.from('alertas').update({ lido: true }).eq('id', a.id).then(contarAlertas);
      if (a && /^admin\.html/.test(a.url)) { ev.preventDefault(); location.href = a.url; } }));
    if ($('alTodos')) $('alTodos').onclick = async () => { await sb.from('alertas').update({ lido: true }).eq('lido', false); await contarAlertas(); alertasTela(); };
    if ($('alLimpar')) $('alLimpar').onclick = async () => { const ids = lidos.map(a => a.id), ate = lidos.reduce((m, a) => a.criado_em > m ? a.criado_em : m, ''); BS.desfazer({ css: ids.map(i => `[data-al="${i}"]`).join(','), txt: 'Alertas lidos apagados', plural: 'grupos apagados', apagar: () => sb.from('alertas').delete().eq('lido', true).lte('criado_em', ate), depois: alertasTela }); };
  }

  // ---------------- 🧸 Ministério Infantil: pais ----------------
  const idadeDe = n => { const d = new Date(n + 'T12:00'), h = new Date(); let a = h.getFullYear() - d.getFullYear(); if (h < new Date(h.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
  const soEquipeInfantil = () => membro && (membro.papel === 'admin' || (membro.perms ? membro.perms.includes('infantil') : membro.papel === 'lider' && (membro.permissoes || []).includes('infantil')) || (membro.funcoes || []).includes('kids'));
  // 1.73 · nome da congregação do culto (só quando a igreja tem mais de uma). Sem o SQL 56, não mostra
  let unidNm = null;
  async function nomesUnid() {
    if (!unidNm) { const { data, error } = await sb.rpc('unidades_nomes'); if (!error) unidNm = new Map((data || []).map(u => [u.id, u.nome])); }
    return unidNm || new Map();
  }
  async function filhosTela() {
    app.innerHTML = topoIg('Meus filhos') + BS.esq('lista');
    const hj = new Date(); const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const [fR, sR, uN] = await Promise.all([sb.rpc('meus_filhos'), sb.from('infantil_sessoes').select('*').gte('data', ymd(hj)).lte('data', ymd(new Date(Date.now() + 14 * 864e5))).order('data').order('hora'),
      nomesUnid()]);
    if (fR.error) { app.innerHTML = topoIg('Meus filhos') + '<p class="mut">Disponível em breve.</p>'; return; }
    const filhos = fR.data || [], sess = sR.data || [];
    const chk = filhos.length && sess.length ? (await sb.from('infantil_checkins').select('id,sessao_id,crianca_id,status,codigo,curto').in('crianca_id', filhos.map(f => f.id)).in('sessao_id', sess.map(s => s.id))).data || [] : [];
    app.innerHTML = topoIg('Meus filhos') + `<h1>🧸 Meus filhos</h1><p class="mut">Cadastre seus filhos para o Ministério Infantil. No dia do culto, gere o QR Code e mostre na sala. Na saída, mostre o mesmo QR.</p>
      ${filhos.map(f => { const al = [f.alergias && '⚠️ Alergia: ' + f.alergias, f.atencao && '💛 ' + f.atencao].filter(Boolean);
        return `<div class="card" style="margin-bottom:12px"><div class="linha-acoes" style="flex-wrap:nowrap;align-items:flex-start"><div class="foto-cri" style="width:64px;height:64px;font-size:26px" ${f.foto ? `data-fc="${esc(f.foto)}"` : ''}>🧒</div>
          <div style="flex:1"><b>${esc(f.nome)}</b><br><span class="mut">${idadeDe(f.nascimento)} anos · ${esc(f.responsaveis || '')}</span>${al.map(t => `<div class="mut" style="font-size:13px">${esc(t)}</div>`).join('')}</div><button class="btn peq" data-edf="${f.id}">✏️</button></div>
          ${sess.length ? `<div class="lista" style="margin-top:10px">${sess.map(s => { const c = chk.find(x => x.sessao_id === s.id && x.crianca_id === f.id);
            return `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(s.titulo)}</b><br><span class="mut">${new Date(s.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })} · ${String(s.hora).slice(0, 5)}${uN.get(s.unidade_id) ? ' · ' + esc(uN.get(s.unidade_id)) : ''}${c ? ' · ' + ({ reservado: 'QR gerado', presente: '✅ na sala', saiu: '👋 já saiu' })[c.status] : ''}</span></span>
              <button class="btn ${c ? '' : 'pri '}peq" data-qr="${s.id}" data-f="${f.id}">${c ? 'Ver QR' : 'Fazer check-in'}</button></div>`; }).join('')}</div>` : '<p class="mut" style="margin:10px 0 0;font-size:13px">Nenhum culto com Ministério Infantil nos próximos 14 dias.</p>'}</div>`; }).join('')}
      <button class="btn pri" id="fNovo">+ Cadastrar filho(a)</button>`;
    app.querySelectorAll('[data-fc]').forEach(el => BS.urlDe('infantil', el.dataset.fc).then(u => { if (u) { el.style.backgroundImage = `url("${u}")`; el.textContent = ''; } }));
    $('fNovo').onclick = () => formFilho(null);
    app.querySelectorAll('[data-edf]').forEach(b => b.onclick = () => formFilho(filhos.find(f => f.id === b.dataset.edf)));
    app.querySelectorAll('[data-qr]').forEach(b => b.onclick = async () => { b.disabled = true;
      const { data, error } = await sb.rpc('infantil_reservar', { p_sessao: b.dataset.qr, p_crianca: b.dataset.f }); b.disabled = false;
      if (error) return BS.alerta(error.message); const r = data[0], f = filhos.find(x => x.id === b.dataset.f), s = sess.find(x => x.id === b.dataset.qr);
      app.innerHTML = topoIg('Check-in', '#filhos') + `<div style="text-align:center"><h1 style="margin-bottom:4px">${esc(f.nome.split(' ')[0])}</h1><p class="mut">${esc(s.titulo)} · ${new Date(s.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${String(s.hora).slice(0, 5)}</p>
        <div class="qr-box">${await BS.qrSvg(r.codigo, 260)}</div><div class="qr-cod">${esc(r.curto)}</div>
        <p class="mut">Mostre este QR na entrada da sala. <b>Na saída, mostre o mesmo QR</b> para buscar ${esc(f.nome.split(' ')[0])}.<br>Se a câmera não ler, diga o código acima.</p></div>`; });
  }
  function formFilho(f) {
    const p = f || {}, aut = (p.autorizados || []).concat([{}, {}]).slice(0, Math.max(2, (p.autorizados || []).length + 1));
    app.innerHTML = topoIg(f ? 'Editar' : 'Cadastrar filho(a)', '#filhos') + `<h1>${f ? '✏️ ' + esc(p.nome) : '🧸 Cadastrar filho(a)'}</h1>
      <form id="fFilho" class="card">${BS.campoFoto('ffFoto', 'Ajuda a equipe a reconhecer a criança.')}
        <label for="ffN">Nome completo</label><input id="ffN" maxlength="120" required value="${esc(p.nome || '')}">
        <div class="grade"><div><label for="ffD">Nascimento</label><input id="ffD" type="date" required value="${esc(p.nascimento || '')}"></div>
          <div><label for="ffS">Sexo</label><select id="ffS"><option value="">—</option><option value="F" ${p.sexo === 'F' ? 'selected' : ''}>Menina</option><option value="M" ${p.sexo === 'M' ? 'selected' : ''}>Menino</option></select></div>
          ${f ? '' : `<div><label for="ffP">Você é</label><select id="ffP"><option>Mãe</option><option>Pai</option><option>Avó</option><option>Avô</option><option>Responsável</option></select></div>`}</div>
        <label for="ffA">⚠️ Alergias (alimentos, remédios…)</label><input id="ffA" maxlength="600" value="${esc(p.alergias || '')}" placeholder="Ex.: amendoim, dipirona · deixe em branco se não tiver">
        <label for="ffR">Restrições alimentares</label><input id="ffR" maxlength="600" value="${esc(p.restricoes || '')}">
        <label for="ffM">Medicamentos de uso contínuo</label><input id="ffM" maxlength="600" value="${esc(p.medicamentos || '')}">
        <label for="ffT">💛 Precisa de atenção especial?</label><textarea id="ffT" maxlength="800" style="min-height:60px" placeholder="Ex.: autismo, TDAH, medo de barulho alto… o que ajuda a equipe a cuidar bem">${esc(p.atencao || '')}</textarea>
        <label>Quem mais pode buscar (além de vocês)</label>${aut.map((a, i) => `<div class="grade" data-aut><input placeholder="Nome" maxlength="80" value="${esc(a.nome || '')}"><input placeholder="Parentesco" maxlength="40" value="${esc(a.parentesco || '')}"><input placeholder="WhatsApp" inputmode="tel" value="${esc(a.telefone || '')}"></div>`).join('')}
        ${f ? '' : '<label class="perm" style="margin-top:10px"><input type="checkbox" id="ffC"><span>Autorizo a igreja a guardar estes dados para cuidar do meu filho(a) no Ministério Infantil.<small>Só a equipe do Infantil e os responsáveis veem.</small></span></label>'}
        <p class="erro" id="ffErro"></p><button class="btn pri" style="width:100%">Salvar</button>${f ? '<button type="button" class="btn perigo" id="ffDel" style="width:100%;margin-top:8px">🗑 Excluir cadastro</button>' : ''}</form>
      ${f ? `<div class="card" style="margin-top:12px"><b>Adicionar outro responsável</b><p class="mut" style="margin:4px 0">Pai ou mãe que também é membro e usa o app.</p><div class="grade"><input id="ffRT" inputmode="tel" placeholder="WhatsApp"><input id="ffRP" placeholder="Parentesco (ex.: Pai)" maxlength="40"></div><button class="btn peq" id="ffRAdd" style="margin-top:6px">Adicionar</button> <span class="okmsg" id="ffROk"></span></div>` : ''}`;
    const foto = BS.ligarCampoFoto('ffFoto', 480);
    if (p.foto) BS.urlDe('infantil', p.foto).then(u => { const pv = document.querySelector('#ffFoto .cf-prev'); if (u && pv) { pv.style.backgroundImage = `url("${u}")`; pv.textContent = ''; } });
    if ($('ffDel')) $('ffDel').onclick = async () => { if (!await BS.excluir('Excluir o cadastro de ' + f.nome + '?', 'Se já tiver presenças no Kids, a ficha é arquivada para manter o histórico.', { sim: 'Excluir cadastro' })) return;
      const { data: r, error: er } = await sb.rpc('excluir_crianca', { p_id: f.id }); if (er) { $('ffErro').textContent = er.message; return; }
      if (String(r || '').startsWith('apagada:')) await sb.storage.from('infantil').remove([String(r).slice(8)]).catch(() => {});
      location.hash = '#filhos'; filhosTela(); };
    $('fFilho').onsubmit = async e => {
      e.preventDefault(); const bt = e.target.querySelector('button.pri'), err = t => { $('ffErro').textContent = t; bt.disabled = false; };
      if (!f && !$('ffC').checked) return err('Para cadastrar, marque a autorização de uso dos dados.');
      bt.disabled = true;
      const dados = { nome: $('ffN').value.trim(), nascimento: $('ffD').value, sexo: $('ffS').value, alergias: $('ffA').value.trim(), restricoes: $('ffR').value.trim(), medicamentos: $('ffM').value.trim(),
        atencao: $('ffT').value.trim(), obs: p.obs || '', consentimento: f ? true : $('ffC').checked, parentesco: $('ffP') ? $('ffP').value : '', sou_responsavel: true,
        autorizados: [...document.querySelectorAll('[data-aut]')].map(l => { const [n, pa, t] = l.querySelectorAll('input'); return { nome: n.value.trim(), parentesco: pa.value.trim(), telefone: t.value }; }).filter(a => a.nome.length >= 2) };
      const { data: id, error } = await sb.rpc('salvar_crianca', { p_id: f ? f.id : null, p: dados });
      if (error) return err(error.message);
      if (foto.blob()) { const cam = `${membro.igreja_id}/${id}.jpg`; const { error: e2 } = await sb.storage.from('infantil').upload(cam, foto.blob(), { upsert: true, contentType: 'image/jpeg' });
        if (!e2) await sb.rpc('salvar_foto_crianca', { p_crianca: id, p_foto: cam }); }
      location.hash = '#filhos'; filhosTela();
    };
    if ($('ffRAdd')) $('ffRAdd').onclick = async () => { const { data, error } = await sb.rpc('adicionar_responsavel', { p_crianca: f.id, p_tel: $('ffRT').value, p_parentesco: $('ffRP').value.trim() });
      $('ffROk').textContent = error ? error.message : '✓ ' + data + ' agora também é responsável.'; };
  }

  // ---------------- 🧸 Modo sala (equipe do Infantil): lê o QR com a câmera ----------------
  let salaSessao = null, salaParar = null, salaFila = LS.get('bs-sala-fila', []);
  async function salaSync() {
    if (!salaFila.length || !navigator.onLine) return;
    const resto = [];
    for (const op of salaFila) { const { error } = await sb.rpc(op.fn, op.args); if (error && /fetch|network|Failed/i.test(error.message)) resto.push(op); }
    salaFila = resto; LS.set('bs-sala-fila', salaFila);
  }
  window.addEventListener('online', salaSync); setInterval(salaSync, 20000);
  async function salaRpc(fn, args) {
    try { const { error } = await sb.rpc(fn, args); if (error && /fetch|network|Failed/i.test(error.message)) throw error; return error; }
    catch (e) { salaFila.push({ fn, args }); LS.set('bs-sala-fila', salaFila); return null; }   // sem internet: guarda e envia depois
  }
  async function salaTela() {
    if (salaParar) { salaParar(); salaParar = null; }
    if (!soEquipeInfantil()) { app.innerHTML = topoIg('Modo sala') + '<p class="mut">Só a equipe do Ministério Infantil usa esta tela.</p>'; return; }
    const hj = new Date(); const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const { data: ss, error } = await sb.from('infantil_sessoes').select('*').gte('data', ymd(new Date(Date.now() - 864e5))).lte('data', ymd(new Date(Date.now() + 864e5))).order('data').order('hora');
    if (error) { app.innerHTML = topoIg('Modo sala') + '<p class="mut">Disponível em breve.</p>'; return; }
    const uN = await nomesUnid();
    if (!salaSessao && ss.length === 1) salaSessao = ss[0].id;
    const s = ss.find(x => x.id === salaSessao);
    if (!s) { app.innerHTML = topoIg('Modo sala') + `<h1>🧸 Modo sala</h1><p class="mut">Escolha o culto:</p><div class="lista">${ss.map(x => `<button class="item" data-ses="${x.id}" style="width:100%;text-align:left"><span style="flex:1"><b>${esc(x.titulo)}</b><br><span class="mut">${new Date(x.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })} · ${String(x.hora).slice(0, 5)}${uN.get(x.unidade_id) ? ' · ' + esc(uN.get(x.unidade_id)) : ''}</span></span>${IC.seta}</button>`).join('') || '<p class="mut">Nenhum culto do Infantil hoje. Cadastre no Painel → Infantil → Cronograma.</p>'}</div>`;
      app.querySelectorAll('[data-ses]').forEach(b => b.onclick = () => { salaSessao = b.dataset.ses; salaTela(); }); return; }
    const { data: lst } = await sb.rpc('infantil_lista', { p_sessao: s.id });
    const lista = lst || LS.get('bs-sala-' + s.id, []); if (lst) LS.set('bs-sala-' + s.id, lst);
    const pres = lista.filter(x => x.status === 'presente');
    app.innerHTML = topoIg('Modo sala') + `<h1 style="margin-bottom:4px">🧸 ${esc(s.titulo)}</h1><p class="mut" style="margin-top:0">${String(s.hora).slice(0, 5)}${uN.get(s.unidade_id) ? ' · ' + esc(uN.get(s.unidade_id)) : ''} · ${pres.length} na sala · ${lista.filter(x => x.status === 'saiu').length} já saíram${salaFila.length ? ` · ⏳ ${salaFila.length} aguardando internet` : ''}</p>
      <div class="linha-acoes"><button class="btn pri" id="slLer">📷 Ler QR Code</button><button class="btn" id="slTroca">Trocar culto</button></div>
      <div id="slCam" style="margin-top:10px"></div>
      <form id="slCod" class="linha-acoes" style="margin-top:8px"><input id="slTxt" placeholder="ou digite o código (4 letras)" maxlength="40" style="flex:1;text-transform:uppercase"><button class="btn">OK</button></form>
      <div id="slRes"></div>
      <h3>Na sala (${pres.length})</h3><div class="lista">${pres.map(x => `<button class="item" data-cod="${esc(x.codigo)}" style="width:100%;text-align:left"><span style="flex:1"><b>${esc(x.nome)}</b> ${x.tem_alerta ? '⚠️' : ''}<br><span class="mut">${x.idade} anos · ${esc(x.turma || '')}${x.unidade ? ' · ⛪ ' + esc(x.unidade) : ''}</span></span>${IC.seta}</button>`).join('') || '<p class="mut">Ninguém ainda.</p>'}</div>
      <h3>Com QR gerado, ainda não chegaram (${lista.filter(x => x.status === 'reservado').length})</h3><p class="mut">${lista.filter(x => x.status === 'reservado').map(x => esc(x.nome.split(' ')[0])).join(', ') || '—'}</p>`;
    $('slTroca').onclick = () => { salaSessao = null; salaTela(); };
    app.querySelectorAll('[data-cod]').forEach(b => b.onclick = () => abrir(b.dataset.cod));
    $('slCod').onsubmit = e => { e.preventDefault(); abrir($('slTxt').value.trim().toUpperCase()); };
    $('slLer').onclick = async () => {
      if (salaParar) { salaParar(); salaParar = null; $('slLer').textContent = '📷 Ler QR Code'; return; }
      try { salaParar = await BS.lerQR($('slCam'), cod => abrir(cod)); $('slLer').textContent = '⏹ Fechar câmera'; } catch (err) { BS.alerta(err.message || 'Não foi possível abrir a câmera.'); }
    };
    async function abrir(cod) {
      if (!cod) return;
      const res = $('slRes'); res.innerHTML = '<p class="mut">Buscando…</p>';
      let { data, error } = await sb.rpc('infantil_ler', { p_sessao: s.id, p_codigo: cod });
      let x = data && data[0];
      if (error && /fetch|network|Failed/i.test(error.message)) { const l = lista.find(y => y.codigo === cod || y.curto === cod); if (l) x = { ...l, checkin_id: l.checkin_id, offline: true, responsaveis: [], autorizados: [] }; error = null; }
      if (error || !x) { res.innerHTML = `<div class="alerta-cri">❌ ${esc(error ? error.message : 'QR Code não encontrado')}</div>`; return; }
      const foto = x.foto ? await BS.urlDe('infantil', x.foto) : null;
      const al = [x.alergias && '⚠️ ALERGIA: ' + x.alergias, x.restricoes && '🍽️ Restrição: ' + x.restricoes, x.medicamentos && '💊 Medicamento: ' + x.medicamentos, x.atencao && '💛 Atenção: ' + x.atencao].filter(Boolean);
      res.innerHTML = `<div class="card" style="margin-top:12px;border:2px solid var(--az)"><div class="linha-acoes" style="flex-wrap:nowrap;align-items:flex-start"><div class="foto-cri" ${foto ? `style="background-image:url('${esc(foto)}')"` : ''}>${foto ? '' : '🧒'}</div>
        <div style="flex:1"><h2 style="margin:0">${esc(x.nome)}</h2><p class="mut" style="margin:2px 0">${x.idade} anos · ${esc(x.turma || 'sem turma')} · ${({ reservado: 'chegando', presente: '✅ na sala', saiu: '👋 já saiu' })[x.status]}${x.offline ? ' · sem internet' : ''}</p>${x.unidade ? `<p style="margin:4px 0 0">⛪ Congregação: <b>${esc(x.unidade)}</b></p>` : ''}</div></div>
        ${al.map(t => `<div class="alerta-cri"><b>${esc(t)}</b></div>`).join('')}
        ${(x.responsaveis || []).length ? `<p style="margin:8px 0 0"><b>Responsáveis:</b> ${x.responsaveis.map(r => esc(r.nome) + ' (' + esc(r.parentesco) + ')').join(', ')}</p>` : ''}
        ${(x.autorizados || []).length ? `<p style="margin:4px 0 0"><b>Também podem buscar:</b> ${x.autorizados.map(a => esc(a.nome) + (a.parentesco ? ' (' + esc(a.parentesco) + ')' : '')).join(', ')}</p>` : ''}
        <div class="linha-acoes" style="margin-top:12px">${x.status === 'reservado' ? '<button class="btn pri" id="slEnt">✅ Confirmar entrada</button>' : ''}${x.status === 'presente' ? '<button class="btn pri" id="slSai">👋 Confirmar saída</button><button class="btn" id="slCh">🚨 Chamar responsável</button>' : ''}</div><p class="erro" id="slErro"></p></div>`;
      if ($('slEnt')) $('slEnt').onclick = async () => { const e2 = await salaRpc('infantil_entrada', { p_checkin: x.checkin_id, p_turma: x.turma_id || null }); if (e2) return ($('slErro').textContent = e2.message); salaTela(); };
      if ($('slSai')) $('slSai').onclick = async () => { const com = await BS.perguntar('Quem veio buscar?', { l: 'Nome de quem buscou', v: (x.responsaveis[0] || {}).nome || '', max: 120 }, { sim: 'Registrar saída', ic: 'baby' }); if (com === null) return;
        const e2 = await salaRpc('infantil_saida', { p_checkin: x.checkin_id, p_com: com }); if (e2) return ($('slErro').textContent = e2.message); salaTela(); };
      if ($('slCh')) $('slCh').onclick = async () => { const m = await BS.perguntar('Chamar os responsáveis', { l: 'Mensagem (opcional)', v: 'Por favor, venha até a sala.', max: 200 }, { sim: 'Chamar agora', ic: 'bell' }); if (m === null) return;
        const { error: e2 } = await sb.rpc('infantil_chamar', { p_checkin: x.checkin_id, p_msg: m }); $('slErro').textContent = e2 ? e2.message : '';
        if (!e2) BS.aviso('Os responsáveis foram avisados no celular.'); };
    }
  }

  // ---------------- 📄 leitura de plano feito de PDF/texto ----------------
  async function textoPlanoTela(v) {
    const [pid, n] = v.split(':'); app.innerHTML = BS.esq('lista');
    const { data, error } = await sb.from('plano_textos').select('*').eq('plano_id', pid).eq('n', +n).maybeSingle();
    if (error || !data) { app.innerHTML = topoIg('Leitura', '#plano') + '<p class="mut">Leitura não encontrada.</p>'; return; }
    const f = lidos.has('x:' + v);
    app.innerHTML = topoIg('Leitura', '#plano') + `<article class="card"><small class="mut">Dia ${esc(n)}</small><h1 style="margin-top:4px">${esc(data.titulo)}</h1>
      ${String(data.texto).split(/\n{2,}/).map(p => `<p style="white-space:pre-wrap">${esc(p.trim())}</p>`).join('')}</article>
      <button class="btn ${f ? '' : 'pri'}" id="xLido" style="width:100%;margin-top:12px">${f ? '✓ Lido · desmarcar' : 'Marcar como lido'}</button>`;
    $('xLido').onclick = async () => { await marcar('topico', 'x:' + v, !f); textoPlanoTela(v); };
  }

  // 1.53 · Minhas escalas: o membro confirma ou avisa que não pode
  // 1.72 · Minhas contribuições (assets/contrib.js): controle pessoal + o que a tesouraria registrou (antes, "Meus dízimos")
  function contribuicoesTela() {
    if (!window.GID_CONTRIB) { app.innerHTML = topoIg('Minhas contribuições') + '<p class="mut">Não foi possível abrir agora. Atualize a página.</p>'; return; }
    window.GID_CONTRIB.abrir(app, { sb, esc, nome: membro.nome });
  }
  // 1.71 · Meus recibos: prebenda ou serviço lançados na folha no meu nome
  let recAno = null;
  async function recibosTela() {
    const T = 'Meus recibos', a0 = new Date().getFullYear(), ano = recAno || a0;
    app.innerHTML = topoIg(T) + '<h1>Meus recibos</h1>' + BS.esq('lista');
    const { data, error } = await sb.rpc('fin_folha_meus', { p_ano: ano });
    if (location.hash !== '#recibos') return;
    if (error) { app.innerHTML = topoIg(T) + '<h1>Meus recibos</h1><p class="mut">Não foi possível carregar agora.</p>'; return; }
    const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), L = data || [];
    app.innerHTML = topoIg(T) + `<h1>Meus recibos</h1><p class="mut">O que a igreja lançou para você. Só você e quem cuida da folha veem estes valores.</p>
      <div class="diz-anos" role="group" aria-label="Ano">${[0, 1, 2, 3].map(k => a0 - k).map(a => `<button type="button" class="btn peq ${a === ano ? 'pri' : ''}" data-rca="${a}">${a}</button>`).join('')}</div>
      ${L.length ? L.map((r, i) => `<div class="card rec-it"><div><b>${r.competencia.slice(5, 7)}/${r.competencia.slice(0, 4)} · ${r.tipo === 'pastor' ? 'Prebenda' : esc(r.servico || 'Serviço')}</b><br><small class="mut">${r.pago ? 'pago em ' + r.pagamento.split('-').reverse().join('/') : 'ainda não pago'}${+r.inss + +r.irrf + +r.iss ? ' · descontos ' + brl(+r.inss + +r.irrf + +r.iss) : ''}</small></div>
        <div class="rec-v"><b>${brl(r.liquido)}</b><button type="button" class="btn peq" data-rci="${i}">Recibo</button></div></div>`).join('') : `<div class="card"><p class="mut">Nada em ${ano}.</p></div>`}`;
    app.querySelectorAll('[data-rca]').forEach(b => b.onclick = () => { recAno = +b.dataset.rca; recibosTela(); });
    app.querySelectorAll('[data-rci]').forEach(b => b.onclick = () => BS.reciboFolha(L[+b.dataset.rci]));
  }
  // 1.87 · Eventos: minhas inscrições e os que estão abertos. A inscrição e o PIX ficam na página inscricao.html.
  async function eventosTela() {
    const T = 'Eventos', H = '<h1>Eventos</h1>'; app.innerHTML = topoIg(T) + H + BS.esq('lista');
    const { data: D, error } = await sb.rpc('evento_meus'); if (location.hash !== '#eventos') return;
    if (error || !D) { app.innerHTML = topoIg(T) + H + '<p class="mut">Não foi possível carregar agora.</p>'; return; }
    meusEv = D; pintarMenuIg();
    const brl = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), dt = d => String(d).split('-').reverse().join('/');
    const st = x => ['cancelada', 'recusada'].includes(x.status) ? ['parado', x.status] : x.espera ? ['pend', 'lista de espera'] : x.total && x.pago >= x.total ? ['ok', 'pago'] : x.total ? ['pend', brl(x.pago) + ' de ' + brl(x.total)] : ['ok', 'inscrito'];
    app.innerHTML = topoIg(T) + H + `${D.minhas.length ? `<h2>Minhas inscrições</h2>${D.minhas.map(x => { const s = st(x), viva = !['cancelada', 'recusada'].includes(x.status); return `<div class="card ev-c"><b>${esc(x.titulo)}</b> <span class="pill ${s[0]}">${esc(s[1])}</span><p class="mut">${esc(x.nome)}${x.data ? ' · ' + dt(x.data) : ''}${viva && !x.espera && x.prox ? `<br>Próxima parcela: ${brl(x.prox.valor)} até ${dt(x.prox.vence)}` : ''}</p><a class="btn ${viva && !x.espera && x.prox ? 'pri' : ''} peq" href="inscricao.html?c=${encodeURIComponent(x.codigo)}">${viva && !x.espera && x.prox ? 'Pagar com PIX' : 'Ver inscrição'}</a></div>`; }).join('')}` : ''}
      ${D.abertos.length ? `<h2>Inscrições abertas</h2>${D.abertos.map(x => `<div class="card ev-c"><b>${esc(x.titulo)}</b>${x.espera ? ' <span class="pill pend">lotado</span>' : ''}<p class="mut">${[x.data && dt(x.data), x.local && esc(x.local), x.pago ? 'a partir de ' + brl(x.desde) : 'gratuito', !x.espera && x.vagas != null && x.vagas + (x.vagas === 1 ? ' vaga' : ' vagas')].filter(Boolean).join(' · ')}</p>${x.descricao ? `<p style="white-space:pre-wrap">${esc(x.descricao)}</p>` : ''}<a class="btn pri peq" href="inscricao.html?f=${encodeURIComponent(x.token)}">${x.espera ? 'Entrar na lista de espera' : 'Fazer inscrição'}</a></div>`).join('')}` : ''}
      ${!D.minhas.length && !D.abertos.length ? '<div class="card"><p class="mut">Nenhum evento aberto agora.</p></div>' : ''}`;
  }
  // 1.84 · Meus documentos: carteirinha, certificados e cartas emitidos pela secretaria (secretaria.js baixado só aqui)
  async function documentosTela() {
    const T = 'Meus documentos', H = '<h1>Meus documentos</h1>';
    app.innerHTML = topoIg(T) + H + BS.esq('cartoes');
    const [r] = await Promise.all([sb.rpc('sec_meus'), window.GID_SEC ? 0 : BS.carregarScript('assets/secretaria.js?v=' + BS.VERSAO).catch(() => {})]);
    if (location.hash !== '#documentos') return;
    if (r.error || !r.data || !window.GID_SEC) { app.innerHTML = topoIg(T) + H + '<p class="mut">Não foi possível carregar agora.</p>'; return; }
    const D = secDocs = r.data, S = window.GID_SEC, dt = d => String(d).split('-').reverse().join('/'), n4 = x => String(x.numero).padStart(4, '0') + '/' + x.ano;
    const docs = [...D.registros.map((x, i) => ({ k: 'cert', i, t: S.TIPO[x.tipo][1] + (x.tipo === 'curso' ? ' · ' + x.curso : x.filho ? ' · ' + x.nome : x.tipo === 'casamento' ? ' · ' + x.nome + ' e ' + (x.nome2 || '') : ''), s: dt(x.data) + ' · Nº ' + n4(x) })),
      ...D.cartas.map((x, i) => ({ k: 'carta', i, t: 'Carta de transferência', s: dt(x.data) + ' · para ' + x.outra_igreja }))];
    app.innerHTML = topoIg(T) + H + `<p class="mut">Documentos que a secretaria da igreja emitiu para você${D.registros.some(x => x.filho) ? ' e para seus filhos' : ''}. Cada um tem um QR Code que confirma se é válido.</p>
      ${D.carteira ? `<div class="card"><h2 style="margin-top:0">Carteira de membro</h2><div id="docCart"></div><button type="button" class="btn" id="docCartImp" style="margin-top:10px">Imprimir</button></div>` : ''}
      ${D.credencial ? `<div class="card"><h2 style="margin-top:0">Credencial de ministro</h2><div id="docCred"></div><button type="button" class="btn" id="docCredImp" style="margin-top:10px">Imprimir</button></div>` : ''}
      ${docs.length ? `<div class="card"><h2 style="margin-top:0">Certificados e cartas</h2>${docs.map(d => `<div class="rec-it"><div><b>${esc(d.t)}</b><br><small class="mut">${esc(d.s)}</small></div><button type="button" class="btn peq" data-doc="${d.k}:${d.i}">Ver e imprimir</button></div>`).join('')}</div>` : ''}
      ${!D.carteira && !D.credencial && !docs.length ? '<div class="card"><p class="mut">Nenhum documento ainda.</p></div>' : ''}`;
    if (D.carteira) { S.cartao($('docCart'), D.carteira, D.igreja); $('docCartImp').onclick = () => S.imprimir('cart', [D.carteira], D.igreja); }
    if (D.credencial) { S.cartao($('docCred'), D.credencial, D.igreja, true); $('docCredImp').onclick = () => S.imprimir('cred', [D.credencial], D.igreja); } // 1.85
    app.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.doc.split(':'); S.imprimir(k, [(k === 'cert' ? D.registros : D.cartas)[+i]], D.igreja); });
  }
  async function escalasTela() {
    const T = 'Minhas escalas';
    if (!app.querySelector('.esc-lista')) app.innerHTML = topoIg(T) + BS.esq('lista');
    const [{ data, error }, mi, tr] = await Promise.all([sb.rpc('minhas_escalas'), sb.rpc('minhas_indisp'), sb.rpc('esc_trocas')]);
    if (location.hash !== '#escalas') return;
    minhasInd = mi.error ? null : mi.data; minhasTrocas = tr.error ? null : tr.data;
    if (error) { app.innerHTML = topoIg(T) + '<h1>📋 Minhas escalas</h1><p class="mut">A escala ainda não está disponível na sua igreja.</p>'; return; }
    minhasEsc = data || []; pintarMenuIg();
    const ST = { pendente: ['⏳', 'Falta confirmar', 'pendente'], confirmado: ['✓', 'Confirmado', 'confirmado'], recusado: ['✗', 'Você avisou que não pode', 'recusado'] };
    const agora = new Date(), pend = minhasEsc.filter(x => x.status === 'pendente' && new Date(x.inicio) > agora).length;
    const card = x => { const d = new Date(x.inicio), s = ST[x.status] || ST.pendente, passou = d < agora;
      return `<div class="card esc-it ${s[2]}${passou ? ' passou' : ''}"><div class="esc-top"><span class="dot">${d.getDate()}</span><span style="flex:1"><b>${esc(x.departamento)} · ${esc(x.funcao)}</b><br><span class="mut">${esc(x.evento)} · ${esc(quandoEv(d))}</span></span><span class="esc-st ${s[2]}">${s[0]} ${s[1]}</span></div>
        ${x.status === 'recusado' && x.motivo ? `<p class="mut esc-p">Motivo: ${esc(x.motivo)}</p>` : ''}
        ${(x.equipe || []).length ? `<p class="mut esc-p">Com você: ${x.equipe.map(esc).join(', ')}</p>` : ''}
        ${x.responsavel ? `<p class="mut esc-p">Responsável: ${esc(x.responsavel)}</p>` : ''}
        ${passou ? '' : trocaHtml(x)}
        ${passou ? '' : `<div class="linha-acoes" style="margin-top:10px">${x.status !== 'confirmado' ? `<button type="button" class="btn pri peq" data-esim="${x.id}">${x.status === 'recusado' ? 'Posso sim' : 'Confirmo'}</button>` : ''}${x.status !== 'recusado' ? `<button type="button" class="btn peq" data-enao="${x.id}">${x.status === 'confirmado' ? 'Não vou mais poder' : 'Não posso'}</button>` : ''}</div>`}</div>`; };
    app.innerHTML = topoIg(T) + `<h1>📋 Minhas escalas</h1>
      <p class="mut">${minhasEsc.length ? (pend ? `${pend === 1 ? '1 escala espera' : pend + ' escalas esperam'} a sua resposta.` : 'Tudo respondido. Obrigado por servir!') : 'Você não está em nenhuma escala por enquanto.'}</p>
      ${escResp ? '<p><a class="btn peq" href="admin.html?aba=escala">Montar a escala do meu departamento</a></p>' : ''}
      ${trocasRecHtml()}<div class="esc-lista">${minhasEsc.map(card).join('')}</div>${indHtml()}`;
    indLigar(); trocaLigar();
    const responder = async (b, sim) => { let mot = null;
      if (!sim) { mot = await BS.perguntar('Tudo bem! Quer contar o motivo?', { l: 'O responsável vai ver (opcional)', max: 200 }, { sim: 'Enviar resposta', ic: 'calclock' }); if (mot === null) return; }
      b.disabled = true;
      const { error: er } = await sb.rpc('esc_responder', { p_item: b.dataset[sim ? 'esim' : 'enao'], p_sim: sim, p_motivo: mot });
      if (er) { b.disabled = false; return BS.alerta('Não foi possível responder: ' + er.message); }
      escalasTela(); };
    app.querySelectorAll('[data-esim]').forEach(b => b.onclick = () => responder(b, true));
    app.querySelectorAll('[data-enao]').forEach(b => b.onclick = () => responder(b, false));
  }
  // 1.56 · troca entre membros: pedir (para um colega ou qualquer um), cancelar, assumir ou "agora não"
  let trocaCol = null;
  const minhaTroca = id => ((minhasTrocas && minhasTrocas.minhas) || []).find(t => t.item_id === id);
  function trocaHtml(x) {
    if (!minhasTrocas || x.status === 'recusado') return '';
    const t = minhaTroca(x.id);
    if (t && t.status === 'aberta') return `<div class="troca-box"><span>🔁 Troca pedida ${t.para ? 'para <b>' + esc(t.para) + '</b>' : 'para qualquer um do departamento'}. Você continua escalado(a) até alguém assumir.</span><button type="button" class="btn peq" data-trcanc="${t.id}">Cancelar pedido</button></div>`;
    const rec = t && t.status === 'recusada' ? `<p class="mut esc-p">🔁 ${esc(t.para || 'A pessoa')} não pode assumir.</p>` : '';
    if (trocaItem !== x.id) return rec + `<div class="linha-acoes" style="margin-top:10px"><button type="button" class="btn peq" data-trped="${x.id}">🔁 Pedir troca</button></div>`;
    const op = trocaCol === null ? '<option value="">Carregando…</option>' : '<option value="">Qualquer um do departamento</option>' + trocaCol.map(c => `<option value="${c.id}">${esc(c.nome)}${c.indisponivel ? ' (indisponível nesta data)' : c.ocupado ? ' (já serve neste horário)' : ''}</option>`).join('');
    return rec + `<form class="troca-f grade" data-trf="${x.id}"><div style="grid-column:1/-1"><label for="trPara">Quem pode assumir?</label><select id="trPara" ${trocaCol === null ? 'disabled' : ''}>${op}</select></div>
      <div style="grid-column:1/-1"><label for="trRec">Recado (opcional)</label><input id="trRec" maxlength="200" placeholder="Ex.: vou viajar nesse fim de semana"></div>
      <div class="linha-acoes" style="grid-column:1/-1"><button class="btn pri peq" ${trocaCol === null ? 'disabled' : ''}>Enviar pedido</button><button type="button" class="btn peq" id="trCanc">Voltar</button></div></form>`;
  }
  function trocasRecHtml() {
    const ps = trocasP(); if (!ps.length) return '';
    return `<section class="card troca-rec"><h2 style="margin-top:0">🔁 Pedidos de troca</h2>${ps.map(t => { const d = new Date(t.inicio);
      return `<div class="troca-it"><b>${esc(t.nome)}</b> ${t.para_mim ? 'pede que <b>você</b> assuma' : 'pede troca'}: ${esc(t.departamento)} · ${esc(t.funcao)}<br><span class="mut">${esc(t.evento)} · ${esc(quandoEv(d))}</span>
        ${t.recado ? `<p class="mut esc-p">“${esc(t.recado)}”</p>` : ''}
        ${t.indisponivel ? '<p class="aviso-atraso ind-av">⚠️ Você marcou que não pode servir nesta data.</p>' : ''}
        ${(t.conflitos || []).length ? `<p class="aviso-atraso ind-av">⚠️ Você já serve perto deste horário: ${t.conflitos.map(esc).join('; ')}.</p>` : ''}
        <div class="linha-acoes" style="margin-top:8px"><button type="button" class="btn pri peq" data-trass="${t.id}">Assumir</button><button type="button" class="btn peq" data-trnao="${t.id}">Agora não</button></div></div>`; }).join('')}</section>`;
  }
  function trocaLigar() {
    const q = s => app.querySelectorAll(s);
    const rpc = async (b, fn, args, ok) => { b.disabled = true; const { error } = await sb.rpc(fn, args);
      if (error) { b.disabled = false; return BS.alerta('Não foi possível: ' + error.message); } if (ok) BS.aviso(ok); escalasTela(); };
    q('[data-trped]').forEach(b => b.onclick = async () => { trocaItem = b.dataset.trped; trocaCol = null; escalasTela();
      const { data, error } = await sb.rpc('esc_troca_colegas', { p_item: trocaItem });
      if (error) { trocaItem = null; BS.alerta('Não foi possível: ' + error.message); } else trocaCol = data || [];
      escalasTela(); });
    if ($('trCanc')) $('trCanc').onclick = () => { trocaItem = null; escalasTela(); };
    q('[data-trf]').forEach(f => f.onsubmit = async ev => { ev.preventDefault(); const b = f.querySelector('button');
      b.disabled = true; const { error } = await sb.rpc('esc_troca_pedir', { p_item: f.dataset.trf, p_para: $('trPara').value || null, p_recado: $('trRec').value });
      if (error) { b.disabled = false; return BS.alerta('Não foi possível: ' + error.message); }
      trocaItem = null; escalasTela(); });
    q('[data-trcanc]').forEach(b => b.onclick = async () => { if (await BS.confirmar('Cancelar o pedido de troca?', { p: 'Você continua na escala.', sim: 'Cancelar troca', nao: 'Voltar', ic: 'repeat' })) rpc(b, 'esc_troca_cancelar', { p_id: b.dataset.trcanc }); });
    q('[data-trass]').forEach(b => b.onclick = async () => { if (await BS.confirmar('Assumir esta escala?', { p: 'Você fica confirmado(a) no lugar da pessoa.', sim: 'Assumir', ic: 'repeat' })) rpc(b, 'esc_troca_assumir', { p_id: b.dataset.trass }, 'Pronto! A escala agora é sua.'); });
    q('[data-trnao]').forEach(b => b.onclick = () => rpc(b, 'esc_troca_recusar', { p_id: b.dataset.trnao }));
  }
  // 1.54 · "Não posso servir nestas datas": só o membro vê o motivo; o responsável vê "indisponível"
  const diaCurto = d => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
  let indEdit = null;
  function indHtml() {
    if (!minhasInd || !(minhasInd.dep || minhasEsc.length || (minhasInd.itens || []).length)) return '';
    const its = minhasInd.itens || [], e = indEdit && indEdit !== 'novo' ? its.find(x => x.id === indEdit) : null, h = hojeISO();
    const form = indEdit ? `<form id="indF" class="grade ind-f"><div><label for="indDe">De</label><input id="indDe" type="date" required min="${h}" value="${esc(e ? e.de : '')}"></div>
        <div><label for="indAte">Até</label><input id="indAte" type="date" min="${h}" value="${esc(e ? e.ate : '')}"></div>
        <div style="grid-column:1/-1"><label for="indMot">Motivo (só você vê, opcional)</label><input id="indMot" maxlength="100" value="${esc(e ? e.motivo || '' : '')}" placeholder="Ex.: viagem, plantão"></div>
        <div class="linha-acoes" style="grid-column:1/-1"><button class="btn pri peq">Salvar</button><button type="button" class="btn peq" id="indCanc">Cancelar</button></div></form>` : '';
    const per = x => x.de === x.ate ? esc(diaCurto(x.de)) : esc(diaCurto(x.de)) + ' até ' + esc(diaCurto(x.ate));
    return `<section class="card ind-card"><h2 style="margin-top:0">📅 Datas em que não posso servir</h2>
      <p class="mut" style="margin-top:0">Marque viagens, plantões e outros dias. Quem monta a escala vê só que você está indisponível. O motivo fica só com você.</p>
      ${its.map(x => `<div class="ind-it"><div class="linha-acoes" style="align-items:center"><span style="flex:1"><b>${per(x)}</b>${x.motivo ? ` <span class="mut">· ${esc(x.motivo)}</span>` : ''}</span>
        <button type="button" class="btn peq" data-inded="${x.id}">Editar</button><button type="button" class="btn peq perigo" data-inddel="${x.id}">Excluir</button></div>
        ${(x.escalas || []).length ? `<p class="aviso-atraso ind-av">⚠️ Você já está escalado(a) nessas datas: ${x.escalas.map(esc).join('; ')}. Use “Não posso” na escala acima para avisar o responsável.</p>` : ''}</div>`).join('')
        || (indEdit ? '' : '<p class="mut">Nenhuma data marcada.</p>')}
      ${form || '<button type="button" class="btn peq" id="indNovo">+ Marcar datas</button>'}</section>`;
  }
  function indLigar() {
    const q = s => app.querySelectorAll(s);
    if ($('indNovo')) $('indNovo').onclick = () => { indEdit = 'novo'; escalasTela(); };
    if ($('indCanc')) $('indCanc').onclick = () => { indEdit = null; escalasTela(); };
    q('[data-inded]').forEach(b => b.onclick = () => { indEdit = b.dataset.inded; escalasTela(); });
    q('[data-inddel]').forEach(b => b.onclick = async () => { const id = b.dataset.inddel; if (indEdit === id) { indEdit = null; await escalasTela(); }
      BS.desfazer({ css: BS.itemDe('.ind-it', 'data-inddel', id), txt: 'Datas excluídas', plural: 'períodos excluídos', apagar: () => sb.rpc('indisp_excluir', { p_id: id }), depois: escalasTela }); });
    if ($('indDe')) { $('indDe').onchange = () => { if (!$('indAte').value || $('indAte').value < $('indDe').value) $('indAte').value = $('indDe').value; }; }
    if ($('indF')) $('indF').onsubmit = async ev => { ev.preventDefault(); const bt = ev.target.querySelector('button'); bt.disabled = true;
      const { error } = await sb.rpc('indisp_salvar', { p_id: indEdit === 'novo' ? null : indEdit, p_de: $('indDe').value, p_ate: $('indAte').value || $('indDe').value, p_motivo: $('indMot').value });
      if (error) { bt.disabled = false; return BS.alerta('Não foi possível salvar: ' + error.message); }
      indEdit = null; escalasTela(); };
  }
  async function agendaTela() {
    if (agendaIg === null) await carregarIgrejaVida();
    const ps = proximos(35);
    app.innerHTML = topoIg('Agenda') + `<h1>📅 Agenda</h1>${ps.length ? `<div class="lista">${ps.map(({ a, d }) => `<div class="item" style="cursor:default"><span class="dot">${d.getDate()}</span><span style="flex:1"><b>${esc(a.titulo)}</b><br><span class="mut">${esc(quandoEv(d))}${a.local ? ' · ' + esc(a.local) : ''}</span>${a.link_ao_vivo || a.link_mapa ? `<span class="linha-acoes" style="margin-top:6px">${a.link_ao_vivo ? `<a class="btn peq pri" target="_blank" rel="noopener noreferrer" href="${esc(a.link_ao_vivo)}">🔴 Ao vivo</a>` : ''}${a.link_mapa ? `<a class="btn peq" target="_blank" rel="noopener noreferrer" href="${esc(a.link_mapa)}">📍 Mapa</a>` : ''}</span>` : ''}</span></div>`).join('')}</div>` : '<p class="mut">Nenhuma programação nas próximas semanas.</p>'}`;
  }
  async function oracaoTela() {
    app.innerHTML = topoIg('Pedidos de oração') + BS.esq('lista');
    const [p, ap] = await Promise.all([sb.from('pedidos_oracao').select('*').order('criado_em', { ascending: false }).limit(100), sb.from('oracao_apoios').select('pedido_id')]);
    if (location.hash !== '#oracao') return;
    if (p.error) { app.innerHTML = topoIg('Pedidos de oração') + '<p class="mut">Os pedidos de oração ainda não estão disponíveis na sua igreja.</p>'; return; }
    const eu = new Set((ap.data || []).map(x => x.pedido_id)), meus = p.data.filter(x => x.user_id === uid), mural = p.data.filter(x => !x.privado && ['publicado', 'respondido'].includes(x.status));
    const card = x => `<div class="card pedido"><small class="mut">${x.anonimo ? 'Anônimo' : esc(x.nome)} · ${new Date(x.criado_em).toLocaleDateString('pt-BR')}${x.status === 'respondido' ? ' · <b>🙌 Deus respondeu</b>' : ''}</small><p style="white-space:pre-wrap;margin:6px 0">${esc(x.texto)}</p>${x.resposta ? `<p class="dia-prat">🙌 ${esc(x.resposta)}</p>` : ''}
      <button type="button" class="btn peq${eu.has(x.id) ? ' ok' : ''}" data-orar="${x.id}">${eu.has(x.id) ? '✓ Estou orando' : '🙏 Vou orar'} · ${x.orando}</button></div>`;
    const stTxt = { pendente: 'aguardando a liderança', publicado: 'no mural', oculto: 'guardado pela liderança', respondido: '🙌 respondido' };
    app.innerHTML = topoIg('Pedidos de oração') + `<h1>🙏 Pedidos de oração</h1>
      <p class="dia-vers">"Orai uns pelos outros" (${BS_BIBLIA.linkar('Tiago 5:16')}).</p>
      <form class="card" id="fPed"><label for="pdT">Seu pedido</label><textarea id="pdT" maxlength="1500" required style="min-height:90px"></textarea>
        <label class="perm"><input type="radio" name="pdV" value="c" checked><span><b>🔒 Só para meu líder (protegido)</b><small>Vai cifrado. Só o seu líder lê; nem o administrador nem a plataforma.</small></span></label>
        <label class="perm"><input type="radio" name="pdV" value="m"><span><b>Mural da igreja</b><small>Depois de aprovado, todos podem orar com você.</small></span></label>
        <label style="display:flex;gap:10px;align-items:center;font-weight:400;margin-top:8px" id="pdAl"><input type="checkbox" id="pdA" style="width:20px;height:20px"> Não mostrar meu nome no mural</label>
        <p class="erro" id="pdErro"></p><button class="btn pri" id="pdEnv">Enviar pedido</button> <a class="btn" href="#cuidado">🔒 Meus pedidos protegidos</a></form>
      ${meus.length ? `<h2>Meus pedidos</h2>${meus.map(x => `<div class="card pedido"><small class="mut">${new Date(x.criado_em).toLocaleDateString('pt-BR')} · ${x.privado ? '🔒 liderança' : 'mural'} · ${stTxt[x.status]}</small><p style="white-space:pre-wrap;margin:6px 0">${esc(x.texto)}</p>${x.resposta ? `<p class="dia-prat">🙌 ${esc(x.resposta)}</p>` : ''}<button class="btn peq" data-apagar="${x.id}">Apagar</button></div>`).join('')}` : ''}
      <h2>Mural de oração</h2>${mural.length ? mural.map(card).join('') : '<p class="mut">Nenhum pedido no mural.</p>'}`;
    const pdModo = () => app.querySelector('[name="pdV"]:checked').value;
    const pdVer = () => { $('pdAl').style.display = pdModo() === 'm' ? 'flex' : 'none'; }; pdVer();
    app.querySelectorAll('[name="pdV"]').forEach(r => r.onchange = pdVer);
    $('fPed').onsubmit = async e => { e.preventDefault();
      if (pdModo() === 'c') { const bt = $('pdEnv'); bt.disabled = true; bt.textContent = 'Enviando…'; $('pdErro').textContent = '';
        try { if (!CZ.ok) throw new Error('Este navegador não tem a proteção necessária. Use o mural ou atualize o app.');
          await enviarProtegido('oracao', $('pdT').value.trim()); BS.aviso('Pedido enviado ao seu líder 🙏'); location.hash = '#cuidado';
        } catch (er) { $('pdErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Enviar pedido'; } return; }
      const { error } = await sb.from('pedidos_oracao').insert({ igreja_id: membro.igreja_id, user_id: uid, nome: membro.nome, texto: $('pdT').value.trim(), privado: false, anonimo: $('pdA').checked });
      if (error) { $('pdErro').textContent = 'Não foi possível enviar: ' + error.message; return; } oracaoTela(); };
    app.querySelectorAll('[data-orar]').forEach(b => b.onclick = async () => { const id = b.dataset.orar;
      const r = eu.has(id) ? await sb.from('oracao_apoios').delete().eq('pedido_id', id).eq('user_id', uid) : await sb.from('oracao_apoios').insert({ pedido_id: id, user_id: uid });
      if (r.error) return BS.alerta('Sem conexão. Tente de novo.'); oracaoTela(); });
    app.querySelectorAll('[data-apagar]').forEach(b => b.onclick = () => BS.desfazer({ css: BS.itemDe('.pedido', 'data-apagar', b.dataset.apagar), txt: 'Pedido apagado', plural: 'pedidos apagados', apagar: () => sb.from('pedidos_oracao').delete().eq('id', b.dataset.apagar), depois: oracaoTela }));
  }
  // ---------------- 2D · Cuidado pastoral: oração protegida e 🆘 Preciso de ajuda ----------------
  // Cifra de ponta a ponta no navegador (WebCrypto). O servidor só guarda o que já chegou cifrado.
  // Cada líder/pastor tem um par RSA-OAEP; a chave privada fica cifrada com a "senha de orações"
  // e com um código de recuperação de 24 letras. Cada mensagem tem a própria chave AES-GCM,
  // com uma cópia cifrada para cada destinatário.
  const CZ = (() => {
    const S = crypto.subtle, te = new TextEncoder(), td = new TextDecoder(), ITER = 600000, LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
    const de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const ale = n => crypto.getRandomValues(new Uint8Array(n));
    const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
    async function derivar(segredo, sal) {
      const base = await S.importKey('raw', te.encode(segredo), 'PBKDF2', false, ['deriveKey']);
      return S.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    async function embrulhar(bytes, segredo) { const s = ale(16), i = ale(12), k = await derivar(segredo, s);
      return JSON.stringify({ v: 1, s: b64(s), i: b64(i), c: b64(await S.encrypt({ name: 'AES-GCM', iv: i }, k, bytes)) }); }
    async function desembrulhar(txt, segredo) { const o = JSON.parse(txt), k = await derivar(segredo, de64(o.s));
      return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: de64(o.i) }, k, de64(o.c))); }
    const normCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z]/g, '');
    function novoCodigo() { let c = ''; while (c.length < 24) for (const x of ale(32)) { if (x < 240 && c.length < 24) c += LETRAS[x % 24]; } return c; }
    async function novoPar() {
      const par = await S.generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
      return { publica: b64(await S.exportKey('spki', par.publicKey)), pkcs8: new Uint8Array(await S.exportKey('pkcs8', par.privateKey)) };
    }
    const privada = pk => S.importKey('pkcs8', pk, RSA, false, ['decrypt']);
    const publica = s => S.importKey('spki', de64(s), RSA, false, ['encrypt']);
    // abre o blob da privada com a senha ou com o código de recuperação
    async function abrirPkcs8(linha, segredo) {
      try { return await desembrulhar(linha.priv_senha, segredo); } catch (e) {}
      const cod = normCodigo(segredo);
      if (cod.length === 24) try { return await desembrulhar(linha.priv_codigo, cod); } catch (e) {}
      return null;
    }
    async function cifrar(obj, dest) { // dest: [{ m: membro_id, publica }]
      const raw = ale(32), i = ale(12), k = await S.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
      const dados = b64(await S.encrypt({ name: 'AES-GCM', iv: i }, k, te.encode(JSON.stringify(obj))));
      const chaves = []; const vistos = new Set();
      for (const d of dest) { if (vistos.has(d.m)) continue; vistos.add(d.m); chaves.push({ m: d.m, k: b64(await S.encrypt(RSA, await publica(d.publica), raw)) }); }
      return { iv: b64(i), dados, chaves };
    }
    const abrirChave = async (priv, chave) => new Uint8Array(await S.decrypt(RSA, priv, de64(chave)));
    async function decifrar(priv, msg) {
      const k = await S.importKey('raw', await abrirChave(priv, msg.chave), 'AES-GCM', false, ['decrypt']);
      return JSON.parse(td.decode(await S.decrypt({ name: 'AES-GCM', iv: de64(msg.iv) }, k, de64(msg.dados))));
    }
    const recifrar = async (priv, chave, pub) => b64(await S.encrypt(RSA, await publica(pub), await abrirChave(priv, chave)));
    // chave do aparelho (para ler as respostas do líder): sem senha, privada não exportável, guardada no IndexedDB
    const idb = (modo, fn) => new Promise((ok, erro) => { const r = indexedDB.open('gideao-cuid', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => erro(r.error);
      r.onsuccess = () => { const t = r.result.transaction('k', modo), q = fn(t.objectStore('k')); t.oncomplete = () => ok(q && q.result); t.onerror = () => erro(t.error); }; });
    async function chaveAparelho(id, criar) {
      try { const v = await idb('readonly', st => st.get('autor-' + id)); if (v || !criar) return v || null;
        const par = await S.generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, false, ['encrypt', 'decrypt']);
        const novo = { priv: par.privateKey, pub: b64(await S.exportKey('spki', par.publicKey)) };
        await idb('readwrite', st => st.put(novo, 'autor-' + id)); return novo;
      } catch (e) { return null; }
    }
    return { embrulhar, abrirPkcs8, normCodigo, novoCodigo, novoPar, privada, cifrar, decifrar, recifrar, chaveAparelho, ok: !!(window.crypto && crypto.subtle) };
  })();
  let cuidPriv = null, cuidLinha = null, cuidEstado = null, cuidAposAbrir = null; // a chave aberta fica só na memória desta sessão
  const cuidLocal = { get: () => LS.get('bs-cuid', {}), set(id, t) { const m = LS.get('bs-cuid', {}); if (t == null) delete m[id]; else m[id] = { t, em: Date.now() }; LS.set('bs-cuid', m); } };
  const grupos = c => c.match(/.{1,4}/g).join(' ');
  async function carregarCuidEstado() { const { data, error } = await sb.rpc('cuidado_estado'); cuidEstado = error ? null : data; return cuidEstado; }

  // Início: 🆘 para todos e, para líder/cuidado pastoral, a caixa protegida
  async function pintarCuidado() {
    if (!$('bdCuid') || !membro || !CZ.ok) return;
    const st = await carregarCuidEstado(); const bd = $('bdCuid'); if (!st || !bd) return;
    const nResp = (st.respostas || []).length, n = (st.chave ? st.novos : 0) + nResp;
    bd.textContent = n; bd.classList.toggle('oculto', !n);
    const sub = $('cuidSub'); if (sub) sub.textContent = nResp ? (nResp > 1 ? nResp + ' respostas novas' : 'Resposta nova para você')
      : (st.lider || st.pastoral) ? (!st.chave ? 'Ative para receber os pedidos' : st.novos ? st.novos + (st.novos > 1 ? ' pedidos novos' : ' pedido novo') : 'Oração e ajuda em sigilo') : 'Oração e ajuda em sigilo';
  }

  async function enviarProtegido(tipo, texto) {
    const { data: dest, error } = await sb.rpc('cuidado_destinatarios', { p_tipo: tipo });
    if (error) throw new Error('Sem conexão. Tente de novo.');
    if (!dest || !dest.length || (tipo === 'oracao' && !dest.some(d => d.papel === 'lider')))
      throw new Error(tipo === 'oracao' ? 'Seu líder ainda não ativou as orações protegidas. Você pode pôr o pedido no mural ou falar com ele pessoalmente.'
        : 'Ainda não há ninguém com as orações protegidas ativadas na sua igreja. Procure o seu líder ou o pastor pessoalmente.');
    const c = await CZ.cifrar({ t: texto }, dest.map(d => ({ m: d.membro_id, publica: d.publica })));
    const ap = await CZ.chaveAparelho(membro.id, true);
    const { data: id, error: e2 } = await sb.rpc('cuidado_enviar', { p_tipo: tipo, p_iv: c.iv, p_dados: c.dados, p_chaves: c.chaves, p_autor_publica: ap ? ap.pub : null });
    if (e2) throw new Error(e2.message);
    cuidLocal.set(id, texto); // cópia só neste aparelho, para a pessoa reler o que escreveu
    return dest;
  }

  function ajudaTela() {
    app.innerHTML = topoIg('Preciso de ajuda', '#inicio') + `<h1>🆘 Preciso de ajuda</h1>
      <div class="card acolhe"><p>Você não está sozinho. Seja o que for, há pessoas na sua igreja que querem caminhar com você.</p>
        <p class="dia-vers">“Levai as cargas uns dos outros, e assim cumprireis a lei de Cristo” (${BS_BIBLIA.linkar('Gálatas 6:2')}).</p></div>
      <form class="card" id="fAj"><label for="ajT">Conte o que está acontecendo</label><textarea id="ajT" maxlength="1500" required style="min-height:120px" placeholder="Escreva com as suas palavras. Pode ser curto."></textarea>
        <p class="mut" style="font-size:14px">🔒 Vai cifrado para o seu líder e para o cuidado pastoral da igreja. Nem o administrador nem a plataforma conseguem ler.</p>
        <p class="erro" id="ajErro"></p><button class="btn pri" id="ajEnv">Enviar pedido de ajuda</button></form>`;
    if (!CZ.ok) { $('ajErro').textContent = 'Este navegador não tem a proteção necessária. Atualize o app ou use outro navegador.'; $('ajEnv').disabled = true; return; }
    $('fAj').onsubmit = async e => { e.preventDefault(); const t = $('ajT').value.trim(); if (t.length < 3) return;
      const bt = $('ajEnv'); bt.disabled = true; bt.textContent = 'Enviando…'; $('ajErro').textContent = '';
      try { const dest = await enviarProtegido('ajuda', t);
        app.innerHTML = topoIg('Preciso de ajuda', '#inicio') + `<h1>🆘 Pedido enviado</h1><div class="card acolhe"><p><b>Recebemos o seu pedido.</b> ${dest.some(d => d.papel === 'lider') ? 'Seu líder e o cuidado pastoral' : 'O cuidado pastoral'} já foram avisados e vão falar com você.</p>
          <p class="dia-vers">“Levai as cargas uns dos outros” (${BS_BIBLIA.linkar('Gálatas 6:2')}).</p></div><p><a class="btn" href="#cuidado">Ver meus pedidos</a> <a class="btn" href="#inicio">Voltar ao início</a></p>`;
      } catch (er) { $('ajErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Enviar pedido de ajuda'; } };
  }

  const ST_MEU = { novo: 'enviado', lido: 'recebido 🙏', encaminhado: 'recebido 🙏', devolvido: 'recebido 🙏', concluido: 'concluído ✓' };
  function stRecebido(p) {
    if (p.status === 'novo') return '🆕 novo'; if (p.status === 'concluido') return 'concluído ✓';
    if (p.status === 'encaminhado') return p.pastor_id === membro.id ? '💛 encaminhado a você' : 'encaminhado a ' + (p.pastor_nome || 'pastor');
    if (p.status === 'devolvido') return p.lider_id === membro.id ? '💛 orientação do pastor' : 'devolvido ao líder';
    return 'lido';
  }
  const TIPO_C = { oracao: '🙏 Oração', ajuda: '🆘 Ajuda' };

  // ativar / trocar senha / recriar chave
  function formSenhaHtml(titulo, comAtual) {
    return `<form class="card" id="fCs"><h2 style="margin-top:0">${titulo}</h2>
      ${comAtual ? '<label for="csA">Senha atual ou código de recuperação</label><input id="csA" type="password" autocomplete="off" required>' : ''}
      <label for="csN">${comAtual ? 'Nova senha de orações' : 'Crie uma senha de orações'}</label><input id="csN" type="password" minlength="8" autocomplete="new-password" required>
      <label for="csC">Repita a senha</label><input id="csC" type="password" minlength="8" autocomplete="new-password" required>
      <p class="mut" style="font-size:14px">Use uma senha diferente da senha do app (mínimo 8 caracteres). Sem ela e sem o código de recuperação, ninguém abre os pedidos, nem a igreja nem a plataforma.</p>
      <p class="erro" id="csErro"></p><button class="btn pri" id="csOk">${comAtual ? 'Trocar senha' : 'Ativar'}</button> <a class="btn" href="#cuidado">Cancelar</a></form>`;
  }
  function lerSenhaNova() { const n = $('csN').value, c = $('csC').value;
    if (n.length < 8) { $('csErro').textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return null; }
    if (n !== c) { $('csErro').textContent = 'As senhas não conferem.'; return null; } return n; }
  async function criarChave(recriar) {
    app.innerHTML = topoIg('Orações protegidas', '#cuidado') + `<h1>🔒 ${recriar ? 'Recriar chave' : 'Ativar orações protegidas'}</h1>
      ${recriar ? '<p class="erro">Atenção: os pedidos que você já recebeu não poderão mais ser abertos. Use só se perdeu a senha e o código.</p>' : '<p class="mut">Os pedidos dos seus liderados chegam cifrados. Só você abre, com a senha de orações.</p>'}` + formSenhaHtml(recriar ? 'Nova senha' : 'Senha de orações', false);
    $('fCs').onsubmit = async e => { e.preventDefault(); const senha = lerSenhaNova(); if (!senha) return;
      if (recriar && !await BS.excluir('Recriar a chave das orações?', 'Você perde o acesso a todos os pedidos que já recebeu.', { sim: 'Recriar chave', marcar: 'Entendo que não dá para desfazer', ic: 'key' })) return;
      const bt = $('csOk'); bt.disabled = true; bt.textContent = 'Gerando a chave…';
      try { const par = await CZ.novoPar(), cod = CZ.novoCodigo();
        const [ps, pc] = await Promise.all([CZ.embrulhar(par.pkcs8, senha), CZ.embrulhar(par.pkcs8, cod)]);
        app.innerHTML = topoIg('Orações protegidas', '#cuidado') + `<h1>🔑 Seu código de recuperação</h1>
          <div class="card"><p>Anote este código num lugar seguro (papel guardado ou gerenciador de senhas). <b>Ele aparece uma única vez.</b> Se você esquecer a senha, só ele abre os pedidos.</p>
          <p class="cod-recup" id="csCod">${grupos(cod)}</p><button type="button" class="btn peq" id="csCop">Copiar código</button>
          <label class="perm" style="margin-top:12px"><input type="checkbox" id="csAnot"><span><b>Anotei o código em lugar seguro</b><small>Senha e código perdidos = pedidos perdidos.</small></span></label>
          <p class="erro" id="csErro"></p><button class="btn pri" id="csFim" disabled>Concluir</button></div>`;
        $('csCop').onclick = () => navigator.clipboard && navigator.clipboard.writeText(grupos(cod)).then(() => { $('csCop').textContent = 'Copiado ✓'; }, () => {});
        $('csAnot').onchange = () => { $('csFim').disabled = !$('csAnot').checked; };
        $('csFim').onclick = async () => { $('csFim').disabled = true; $('csFim').textContent = 'Salvando…';
          const { error } = await sb.rpc('salvar_chave_oracao', { p_publica: par.publica, p_senha: ps, p_codigo: pc });
          if (error) { $('csErro').textContent = 'Não foi possível salvar: ' + error.message; $('csFim').disabled = false; $('csFim').textContent = 'Concluir'; return; }
          cuidPriv = await CZ.privada(par.pkcs8); cuidLinha = null; cuidadoTela(); };
      } catch (er) { $('csErro').textContent = 'Erro ao gerar a chave: ' + er.message; bt.disabled = false; bt.textContent = 'Ativar'; } };
  }
  async function minhaLinhaChave() { if (cuidLinha) return cuidLinha;
    const { data, error } = await sb.from('chaves_oracao').select('*').eq('membro_id', membro.id).maybeSingle(); if (error) throw new Error('Sem conexão.'); return (cuidLinha = data); }
  async function trocarSenha() {
    app.innerHTML = topoIg('Orações protegidas', '#cuidado') + '<h1>🔑 Trocar a senha de orações</h1>' + formSenhaHtml('Nova senha', true);
    $('fCs').onsubmit = async e => { e.preventDefault(); const senha = lerSenhaNova(); if (!senha) return;
      const bt = $('csOk'); bt.disabled = true; bt.textContent = 'Conferindo…'; $('csErro').textContent = '';
      try { const l = await minhaLinhaChave(), pk = l && await CZ.abrirPkcs8(l, $('csA').value);
        if (!pk) { $('csErro').textContent = 'Senha atual ou código incorreto.'; bt.disabled = false; bt.textContent = 'Trocar senha'; return; }
        const ps = await CZ.embrulhar(pk, senha);
        const { error } = await sb.rpc('salvar_chave_oracao', { p_publica: l.publica, p_senha: ps, p_codigo: l.priv_codigo });
        if (error) throw new Error(error.message);
        cuidPriv = await CZ.privada(pk); cuidLinha = null; BS.aviso('Senha trocada ✓'); cuidadoTela();
      } catch (er) { $('csErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Trocar senha'; } };
  }

  async function cuidadoTela() {
    app.innerHTML = topoIg('Pedidos protegidos') + BS.esq('lista');
    const [st, li] = await Promise.all([carregarCuidEstado(), sb.rpc('cuidado_lista')]);
    if (location.hash !== '#cuidado') return;
    if (!st || li.error) { app.innerHTML = topoIg('Pedidos protegidos') + '<p class="mut">Os pedidos protegidos ainda não estão disponíveis na sua igreja.</p>'; return; }
    const caixa = st.lider || st.pastoral, todos = li.data || [], meus = todos.filter(p => p.meu), receb = todos.filter(p => !p.meu), loc = cuidLocal.get();
    let html = topoIg('Pedidos protegidos') + '<h1>🔒 Pedidos protegidos</h1>';
    if (caixa) {
      if (!CZ.ok) html += '<p class="erro">Este navegador não tem a proteção necessária para abrir os pedidos.</p>';
      else if (!st.chave) html += `<div class="card"><h2 style="margin-top:0">Ative as orações protegidas</h2><p>Os pedidos de oração dos seus liderados${st.pastoral ? ' e os 🆘 pedidos de ajuda' : ''} chegam cifrados. Você cria uma senha de orações e só você consegue ler.</p><button class="btn pri" id="cAtivar">Ativar agora</button></div>`;
      else if (!cuidPriv) html += `<form class="card" id="fAbrir"><h2 style="margin-top:0">🔑 Abrir a caixa</h2><label for="abS">Senha de orações (ou código de recuperação)</label><input id="abS" type="password" autocomplete="off" required>
        <p class="erro" id="abErro"></p><button class="btn pri" id="abOk">Abrir</button></form>
        <p class="mut">${receb.length} ${receb.length === 1 ? 'pedido' : 'pedidos'} na caixa${st.novos ? ` · <b>${st.novos} ${st.novos > 1 ? 'novos' : 'novo'}</b>` : ''}.</p>`;
      else {
        const ajuda = receb.filter(p => p.tipo === 'ajuda'), oracao = receb.filter(p => p.tipo !== 'ajuda');
        const linha = p => `<a class="card pedido cuid-item${['novo'].includes(p.status) || (p.status === 'encaminhado' && p.pastor_id === membro.id) || (p.status === 'devolvido' && p.lider_id === membro.id) ? ' novo' : ''}" href="#c-${p.id}">
          <small class="mut">${TIPO_C[p.tipo]} · ${new Date(p.criado_em).toLocaleDateString('pt-BR')} · ${esc(stRecebido(p))}</small><b>${esc(p.autor_nome || '')}</b>${p.celula ? `<small class="mut">🏠 ${esc(p.celula)}</small>` : ''}</a>`;
        html += (st.pastoral ? `<h2>🆘 Pedidos de ajuda</h2>${ajuda.length ? ajuda.map(linha).join('') : '<p class="mut">Nenhum pedido de ajuda.</p>'}` : (ajuda.length ? `<h2>🆘 Pedidos de ajuda</h2>${ajuda.map(linha).join('')}` : ''))
          + `<h2>🙏 Pedidos de oração</h2>${oracao.length ? oracao.map(linha).join('') : '<p class="mut">Nenhum pedido de oração.</p>'}
          <div class="linha-acoes" style="margin-top:16px">${receb.some(p => p.status !== 'concluido') ? '<button class="btn peq" id="cTransf">📤 Transferir meus pedidos</button>' : ''}<button class="btn peq" id="cFechar">🔒 Fechar a caixa</button><button class="btn peq" id="cTrocar">Trocar senha</button><button class="btn peq" id="cRecriar">Perdi senha e código</button></div><div id="cTrBox"></div>`;
      }
      if (st.chave && !cuidPriv) html += '<p><button class="btn peq" id="cRecriar">Perdi a senha e o código</button></p>';
    }
    const novasR = new Set(st.respostas || []), ap = meus.length ? await CZ.chaveAparelho(membro.id, false) : null, resp = {};
    await Promise.all(meus.map(async p => { const { data } = await sb.rpc('cuidado_msgs_de', { p_pedido: p.id });
      const rs = (data || []).filter(m => m.tipo === 'resposta'); if (!rs.length) return;
      resp[p.id] = await Promise.all(rs.map(async m => { try { return { ...m, o: ap ? await CZ.decifrar(ap.priv, m) : null }; } catch (e) { return { ...m, o: null }; } })); }));
    if (location.hash !== '#cuidado') return;
    html += `<h2>Meus pedidos</h2><p class="mut" style="margin-top:-6px">O texto e as respostas ficam legíveis só neste aparelho. Ninguém da igreja vê esta lista.</p>
      ${meus.length ? meus.map(p => `<div class="card pedido${novasR.has(p.id) ? ' cuid-item novo' : ''}"><small class="mut">${TIPO_C[p.tipo]} · ${new Date(p.criado_em).toLocaleDateString('pt-BR')} · ${ST_MEU[p.status]}${p.tipo === 'oracao' && p.lider_nome ? ' · para ' + esc(p.lider_nome.split(' ')[0]) : ''}</small>
        <p style="white-space:pre-wrap;margin:6px 0">${loc[p.id] ? esc(loc[p.id].t) : '<i class="mut">🔒 Texto cifrado (enviado de outro aparelho)</i>'}</p>
        ${(resp[p.id] || []).map(m => `<div class="cuid-resp"><small class="mut">💬 ${esc(m.autor_nome || 'Resposta')} · ${new Date(m.criado_em).toLocaleString('pt-BR')}${novasR.has(p.id) ? ' · <b>nova</b>' : ''}</small><p style="white-space:pre-wrap;margin:4px 0">${m.o ? esc(m.o.t) : '<i class="mut">🔒 Resposta enviada para o aparelho onde você fez o pedido.</i>'}</p></div>`).join('')}
        <button class="btn peq" data-cexc="${p.id}">Excluir</button></div>`).join('') : '<p class="mut">Você ainda não enviou pedidos protegidos.</p>'}
      <p><a class="btn" href="#oracao">🙏 Novo pedido de oração</a> <a class="btn" href="#ajuda">🆘 Preciso de ajuda</a></p>`;
    app.innerHTML = html;
    novasR.forEach(id => sb.rpc('cuidado_visto', { p_pedido: id }).then(() => pintarCuidado(), () => {}));
    if ($('cAtivar')) $('cAtivar').onclick = () => criarChave(false);
    if ($('cRecriar')) $('cRecriar').onclick = () => criarChave(true);
    if ($('cTrocar')) $('cTrocar').onclick = trocarSenha;
    if ($('cFechar')) $('cFechar').onclick = () => { cuidPriv = null; cuidadoTela(); };
    // 1.45: quem sai do ministério passa os pedidos abertos para outra pessoa do cuidado pastoral (recifrando aqui)
    if ($('cTransf')) $('cTransf').onclick = async () => {
      const { data: pas, error } = await sb.rpc('cuidado_pastores'); if (error) return BS.alerta('Sem conexão.');
      if (!(pas || []).length) return BS.alerta('Ainda não há ninguém do cuidado pastoral com as orações protegidas ativadas.');
      $('cTrBox').innerHTML = `<form class="card" id="fTr" style="margin-top:12px"><h2 style="margin-top:0">📤 Transferir meus pedidos</h2>
        <p class="mut">Os pedidos abertos da sua caixa vão para a pessoa escolhida, cifrados para ela. Use quando você vai sair do ministério.</p>
        <label for="trP">Para quem</label><select id="trP">${pas.map(x => `<option value="${x.membro_id}">${esc(x.nome)}${x.presidente ? ' · ' + esc(membro.nomePres || 'Pastor presidente') : ''}</option>`).join('')}</select>
        <p class="erro" id="trErro"></p><button class="btn pri" id="trOk">Transferir</button> <button type="button" class="btn" id="trC">Cancelar</button></form>`;
      $('trC').onclick = () => { $('cTrBox').innerHTML = ''; };
      $('fTr').onsubmit = async e => { e.preventDefault(); const ps = pas.find(x => x.membro_id === $('trP').value), bt = $('trOk'), ab = receb.filter(p => p.status !== 'concluido');
        bt.disabled = true; let ok = 0, falha = 0;
        for (const p of ab) { try { const { data: ms } = await sb.rpc('cuidado_msgs_de', { p_pedido: p.id }), copias = [];
            for (const m of ms || []) { try { copias.push({ msg: m.id, m: ps.membro_id, k: await CZ.recifrar(cuidPriv, m.chave, ps.publica) }); } catch (er) {} }
            const { error: er } = copias.length ? await sb.rpc('cuidado_passar', { p_pedido: p.id, p_para: [ps.membro_id], p_copias: copias, p_iv: '', p_dados: '', p_chaves: [] }) : { error: 1 };
            er ? falha++ : ok++; } catch (er) { falha++; } bt.textContent = `Transferindo… ${ok + falha}/${ab.length}`; }
        BS.aviso(`${ok} pedido(s) transferido(s) para ${ps.nome.split(' ')[0]}`, falha ? { erro: 1, ms: 0, d: `${falha} não foi possível transferir.` } : {}); cuidadoTela(); };
    };
    if ($('fAbrir')) $('fAbrir').onsubmit = async e => { e.preventDefault(); const bt = $('abOk'); bt.disabled = true; bt.textContent = 'Abrindo…'; $('abErro').textContent = '';
      try { const l = await minhaLinhaChave(), pk = l && await CZ.abrirPkcs8(l, $('abS').value);
        if (!pk) { $('abErro').textContent = 'Senha ou código incorreto.'; bt.disabled = false; bt.textContent = 'Abrir'; return; }
        cuidPriv = await CZ.privada(pk);
        if (cuidAposAbrir) { const h = cuidAposAbrir; cuidAposAbrir = null; location.hash = h; } else cuidadoTela();
      } catch (er) { $('abErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Abrir'; } };
    app.querySelectorAll('[data-cexc]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir este pedido?', 'Ele some também para quem recebeu.', { sim: 'Excluir pedido' })) return;
      const { error } = await sb.rpc('cuidado_excluir', { p_pedido: b.dataset.cexc }); if (error) return BS.alerta(error.message); cuidLocal.set(b.dataset.cexc, null); cuidadoTela(); });
  }

  async function cuidadoPedidoTela(id) {
    if (!cuidPriv) { cuidAposAbrir = '#c-' + id; location.hash = '#cuidado'; return; }
    app.innerHTML = topoIg('Pedido protegido', '#cuidado') + '<p class="mut">Abrindo…</p>';
    const [li, ms] = await Promise.all([sb.rpc('cuidado_lista'), sb.rpc('cuidado_msgs_de', { p_pedido: id })]);
    if (location.hash !== '#c-' + id) return;
    const p = (li.data || []).find(x => x.id === id);
    if (!p || ms.error || !(ms.data || []).length) { app.innerHTML = topoIg('Pedido protegido', '#cuidado') + '<p class="mut">Pedido não encontrado.</p>'; return; }
    const msgs = [];
    for (const m of ms.data) { try { msgs.push({ ...m, o: await CZ.decifrar(cuidPriv, m) }); } catch (e) { msgs.push({ ...m, o: null }); } }
    if (p.status === 'novo' && !p.meu) sb.rpc('cuidado_status', { p_pedido: id, p_status: 'lido' }).then(() => {}, () => {});
    const souLider = p.lider_id === membro.id, souPastor = cuidEstado && cuidEstado.pastoral;
    const rot = { pedido: p.tipo === 'ajuda' ? '🆘 Pedido de ajuda' : '🙏 Pedido de oração', encaminhamento: '📝 Nota do líder', orientacao: '💛 Orientação', resposta: '💬 Resposta para ' + (p.autor_nome || '').split(' ')[0] };
    const pubAutor = (souLider || souPastor) && !p.meu ? (await sb.rpc('cuidado_autor_publica', { p_pedido: id })).data : null;
    if (location.hash !== '#c-' + id) return;
    const tel = t => t ? `<a href="https://wa.me/${esc(t)}" target="_blank" rel="noopener">${esc(BS.telefoneFormatado(t))}</a>` : '';
    app.innerHTML = topoIg('Pedido protegido', '#cuidado') + `<h1>${TIPO_C[p.tipo]}</h1>
      <div class="card"><b>${esc(p.autor_nome || '')}</b>${p.autor_tel ? ' · ' + tel(p.autor_tel) : ''}${p.celula ? `<br><span class="mut">🏠 ${esc(p.celula)}</span>` : ''}
        ${p.lider_nome ? `<br><span class="mut">Líder: ${esc(p.lider_nome)}${p.lider_tel && !souLider ? ' · ' + tel(p.lider_tel) : ''}</span>` : ''}${p.pastor_nome ? `<br><span class="mut">Cuidado pastoral: ${esc(p.pastor_nome)}</span>` : ''}
        <br><small class="mut">${new Date(p.criado_em).toLocaleString('pt-BR')} · ${esc(stRecebido(p))}</small></div>
      ${msgs.map(m => `<div class="card pedido"><small class="mut">${rot[m.tipo]}${m.tipo !== 'pedido' && m.autor_nome ? ' · ' + esc(m.autor_nome) : ''} · ${new Date(m.criado_em).toLocaleString('pt-BR')}</small>
        <p style="white-space:pre-wrap;margin:6px 0">${m.o ? esc(m.o.t) : '<i class="erro">Não foi possível abrir esta mensagem.</i>'}</p></div>`).join('')}
      <div id="cAcao"></div>
      <div class="linha-acoes" style="margin-top:12px">
        ${pubAutor && p.status !== 'concluido' ? `<button class="btn pri" id="cResp">💬 Responder a ${esc((p.autor_nome || '').split(' ')[0])}</button>` : ''}
        ${(souLider || souPastor) && !p.meu && p.status !== 'concluido' ? '<button class="btn" id="cPass">📤 Encaminhar</button>' : ''}
        ${p.status !== 'concluido' ? '<button class="btn" id="cConc">✓ Concluir</button>' : ''}
        <button class="btn" id="cExc">Excluir da minha caixa</button></div>`;
    const caixaTexto = (tit, ph, obrig, extra) => { $('cAcao').innerHTML = `<form class="card" id="fAc"><h2 style="margin-top:0">${tit}</h2>${extra || ''}<label for="acT">${ph}</label>
      <textarea id="acT" maxlength="1500" ${obrig ? 'required' : ''} style="min-height:90px"></textarea><p class="mut" style="font-size:14px">🔒 Vai cifrado.</p><p class="erro" id="acErro"></p>
      <button class="btn pri" id="acOk">Enviar</button> <button type="button" class="btn" id="acCanc">Cancelar</button></form>`;
      $('acCanc').onclick = () => { $('cAcao').innerHTML = ''; }; $('cAcao').scrollIntoView({ behavior: 'smooth' }); };
    if ($('cEnc')) $('cEnc').onclick = async () => {
      const { data: pas, error } = await sb.rpc('cuidado_pastores'); if (error) return BS.alerta('Sem conexão.');
      if (!(pas || []).length) return BS.alerta('Ainda não há ninguém do cuidado pastoral com as orações protegidas ativadas.');
      caixaTexto('💛 Encaminhar ao pastor', 'Nota para o pastor (opcional)', false, `<label for="acP">Para quem</label><select id="acP">${pas.map(x => `<option value="${x.membro_id}">${esc(x.nome)}</option>`).join('')}</select>
        <p class="mut" style="font-size:14px">Vão juntos: o pedido, o nome, a célula e os seus dados de líder.</p>`);
      $('fAc').onsubmit = async e => { e.preventDefault(); const bt = $('acOk'); bt.disabled = true; bt.textContent = 'Enviando…';
        try { const ps = pas.find(x => x.membro_id === $('acP').value), copias = [];
          for (const m of msgs) if (m.o) copias.push({ msg: m.id, k: await CZ.recifrar(cuidPriv, m.chave, ps.publica) });
          const nota = $('acT').value.trim(); let c = { iv: '', dados: '', chaves: [] };
          if (nota) c = await CZ.cifrar({ t: nota }, [{ m: membro.id, publica: (await minhaLinhaChave()).publica }, { m: ps.membro_id, publica: ps.publica }]);
          const { error: er } = await sb.rpc('cuidado_encaminhar', { p_pedido: id, p_pastor: ps.membro_id, p_copias: copias, p_iv: c.iv, p_dados: c.dados, p_chaves: c.chaves });
          if (er) throw new Error(er.message); BS.aviso('Encaminhado'); cuidadoPedidoTela(id);
        } catch (er) { $('acErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Enviar'; } };
    };
    // 1.45: líder → pastor ou presidente; pastor → líder ou presidente; presidente → pastor, líder ou os dois
    if ($('cPass')) $('cPass').onclick = async () => {
      const { data: pas, error } = await sb.rpc('cuidado_pastores'); if (error) return BS.alerta('Sem conexão.');
      const alvos = (pas || []).filter(x => x.membro_id !== p.lider_id).map(x => ({ m: x.membro_id, nome: x.nome, publica: x.publica, rot: x.presidente ? membro.nomePres || 'Pastor presidente' : 'Pastor' }));
      if (p.lider_id && !souLider) { const { data: pubL } = await sb.rpc('cuidado_chave_publica', { p_membro: p.lider_id }); if (pubL) alvos.unshift({ m: p.lider_id, nome: p.lider_nome || 'Líder', publica: pubL, rot: 'Líder da célula' }); }
      if (!alvos.length) return BS.alerta('Ainda não há ninguém com as orações protegidas ativadas para receber.');
      caixaTexto('📤 Encaminhar', 'Nota ou orientação (opcional)', false, `<label>Para quem</label><div class="perms">${alvos.map(a => `<label class="perm"><input type="checkbox" data-alvo="${a.m}"><span><b>${esc(a.nome)}</b><small>${esc(a.rot)}</small></span></label>`).join('')}</div>
        <p class="mut" style="font-size:14px">Vão juntos: o pedido, as notas e o nome de quem pediu.</p>`);
      $('fAc').onsubmit = async e => { e.preventDefault(); const sel = [...document.querySelectorAll('[data-alvo]:checked')].map(x => alvos.find(a => a.m === x.dataset.alvo));
        if (!sel.length) return ($('acErro').textContent = 'Escolha para quem.');
        const bt = $('acOk'); bt.disabled = true; bt.textContent = 'Enviando…';
        try { const copias = [];
          for (const a of sel) for (const m of msgs) if (m.o) copias.push({ msg: m.id, m: a.m, k: await CZ.recifrar(cuidPriv, m.chave, a.publica) });
          const nota = $('acT').value.trim(); let c = { iv: '', dados: '', chaves: [] };
          if (nota) c = await CZ.cifrar({ t: nota }, [{ m: membro.id, publica: (await minhaLinhaChave()).publica }, ...sel.map(a => ({ m: a.m, publica: a.publica }))]);
          const { error: er } = await sb.rpc('cuidado_passar', { p_pedido: id, p_para: sel.map(a => a.m), p_copias: copias, p_iv: c.iv, p_dados: c.dados, p_chaves: c.chaves });
          if (er) throw new Error(/cuidado_passar|function/i.test(er.message) ? 'Peça ao administrador para rodar o SQL 36.' : er.message);
          BS.aviso('Encaminhado'); cuidadoPedidoTela(id);
        } catch (er) { $('acErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Enviar'; } };
    };
    if ($('cResp')) $('cResp').onclick = () => {
      caixaTexto('💬 Responder a ' + esc((p.autor_nome || '').split(' ')[0]), 'Sua resposta', true, '<p class="mut" style="font-size:14px">Só o aparelho onde a pessoa fez o pedido consegue ler.</p>');
      $('fAc').onsubmit = async e => { e.preventDefault(); const bt = $('acOk'); bt.disabled = true; bt.textContent = 'Enviando…';
        try { const dest = [{ m: membro.id, publica: (await minhaLinhaChave()).publica }, { m: pubAutor.id, publica: pubAutor.publica }];
          if (!souLider && p.lider_id) { const { data: pubL } = await sb.rpc('cuidado_chave_publica', { p_membro: p.lider_id }); if (pubL) dest.push({ m: p.lider_id, publica: pubL }); }
          const c = await CZ.cifrar({ t: $('acT').value.trim() }, dest);
          const { error: er } = await sb.rpc('cuidado_responder', { p_pedido: id, p_iv: c.iv, p_dados: c.dados, p_chaves: c.chaves });
          if (er) throw new Error(er.message); BS.aviso('Resposta enviada ✓'); cuidadoPedidoTela(id);
        } catch (er) { $('acErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Enviar'; } };
    };
    if ($('cDev')) $('cDev').onclick = () => {
      caixaTexto('↩️ Devolver ao líder', 'Orientação para o líder', true);
      $('fAc').onsubmit = async e => { e.preventDefault(); const bt = $('acOk'); bt.disabled = true; bt.textContent = 'Enviando…';
        try { const { data: pubL, error: e1 } = await sb.rpc('cuidado_chave_publica', { p_membro: p.lider_id });
          if (e1) throw new Error('Sem conexão.'); if (!pubL) throw new Error('O líder ainda não ativou as orações protegidas.');
          const c = await CZ.cifrar({ t: $('acT').value.trim() }, [{ m: membro.id, publica: (await minhaLinhaChave()).publica }, { m: p.lider_id, publica: pubL }]);
          const { error: er } = await sb.rpc('cuidado_devolver', { p_pedido: id, p_iv: c.iv, p_dados: c.dados, p_chaves: c.chaves });
          if (er) throw new Error(er.message); BS.aviso('Devolvido ao líder ✓'); cuidadoPedidoTela(id);
        } catch (er) { $('acErro').textContent = er.message; bt.disabled = false; bt.textContent = 'Enviar'; } };
    };
    if ($('cConc')) $('cConc').onclick = async () => { const { error } = await sb.rpc('cuidado_status', { p_pedido: id, p_status: 'concluido' }); if (error) return BS.alerta(error.message); cuidadoPedidoTela(id); };
    $('cExc').onclick = async () => { if (!await BS.excluir('Tirar este pedido da sua caixa?', 'Você não poderá mais abri-lo.', { sim: 'Tirar' })) return;
      const { error } = await sb.rpc('cuidado_excluir', { p_pedido: id }); if (error) return BS.alerta(error.message); location.hash = '#cuidado'; };
  }
  async function testemunhosTela() {
    app.innerHTML = topoIg('Testemunhos') + BS.esq('lista');
    const { data, error } = await sb.from('testemunhos').select('*').order('publicado_em', { ascending: false }).limit(100);
    if (location.hash !== '#testemunhos') return;
    if (error) { app.innerHTML = topoIg('Testemunhos') + '<p class="mut">Os testemunhos ainda não estão disponíveis na sua igreja.</p>'; return; }
    const pub = data.filter(t => t.status === 'publicado'), meus = data.filter(t => t.user_id === uid && t.status !== 'publicado');
    app.innerHTML = topoIg('Testemunhos') + `<h1>✨ Testemunhos</h1><p class="dia-vers">"Contai a sua glória entre as nações, as suas maravilhas entre todos os povos" (${BS_BIBLIA.linkar('Salmos 96:3')}).</p>
      ${pub.map(t => `<article class="card recado"><small class="mut">${esc(t.nome)} · ${new Date(t.publicado_em || t.criado_em).toLocaleDateString('pt-BR')}</small><h3>${esc(t.titulo)}</h3><p style="white-space:pre-wrap">${esc(t.texto)}</p></article>`).join('') || '<p class="mut">Ainda não há testemunhos publicados.</p>'}
      <details class="card" style="margin-top:14px"><summary><b>✍️ Contar o que Deus fez</b></summary>
        <form id="fTes" style="margin-top:10px"><label for="tsT">Título</label><input id="tsT" maxlength="120" required placeholder="Ex.: Deus abriu uma porta de emprego">
        <label for="tsX">Seu testemunho</label><textarea id="tsX" maxlength="4000" required style="min-height:120px"></textarea>
        <p class="mut" style="font-size:13px">A liderança lê antes de publicar para a igreja.</p><p class="erro" id="tsErro"></p><button class="btn pri">Enviar</button></form></details>
      ${meus.length ? `<h2>Enviados por você</h2>${meus.map(t => `<div class="card"><b>${esc(t.titulo)}</b> <span class="pill ${t.status === 'pendente' ? 'pend' : ''}">${t.status === 'pendente' ? 'aguardando a liderança' : 'não publicado'}</span></div>`).join('')}` : ''}`;
    $('fTes').onsubmit = async e => { e.preventDefault();
      const { error: er } = await sb.from('testemunhos').insert({ igreja_id: membro.igreja_id, user_id: uid, nome: membro.nome, titulo: $('tsT').value.trim(), texto: $('tsX').value.trim() });
      if (er) { $('tsErro').textContent = 'Não foi possível enviar: ' + er.message; return; } BS.aviso('Obrigado! A liderança vai ler o seu testemunho. 🙌'); testemunhosTela(); };
  }

  // ---------------- 🌱 primeiros passos e 🤝 meu discipulado ----------------
  async function passosTela() {
    if (meusPassos === null) await carregarIgrejaVida();
    const ps = meusPassos || [], ok = ps.filter(x => x.feito).length;
    const ajuda = { acesso: '', estudo: '<a href="#plano">Escolher um plano →</a>', celula: minhaCel ? '<a href="#celula">Ver minha célula →</a>' : 'Fale com seu líder para encontrar uma célula perto de você.', discipulado: 'Seu líder vai indicar alguém para caminhar com você.', manual: '' };
    app.innerHTML = topoIg('Primeiros passos') + `<h1>🌱 Primeiros passos</h1><p class="mut">${ok} de ${ps.length} concluídos. Cada passo é marcado pela liderança ou automaticamente.</p>
      <div class="barra" style="margin:0 0 14px"><i style="width:${ps.length ? ok / ps.length * 100 : 0}%"></i></div>
      ${ps.map(x => `<div class="card passo${x.feito ? ' feito' : ''}"><b>${x.feito ? '✅' : '⬜'} ${esc(x.titulo)}</b>${x.descricao ? `<p class="mut" style="margin:4px 0 0">${esc(x.descricao)}</p>` : ''}${!x.feito && ajuda[x.tipo] ? `<p style="margin:6px 0 0;font-size:14px">${ajuda[x.tipo]}</p>` : ''}</div>`).join('') || '<p class="mut">A igreja ainda não definiu os primeiros passos.</p>'}`;
  }
  async function discipuladoTela() {
    if (meuDisc === null) await carregarIgrejaVida();
    const d = meuDisc;
    if (!d) { app.innerHTML = topoIg('Meu discipulado') + '<p class="mut">Você ainda não tem um discipulador. Converse com o seu líder.</p>'; return; }
    const { data: enc } = await sb.from('discipulado_encontros').select('data,tema,combinado').eq('discipulado_id', d.id).order('data', { ascending: false });
    const tel = d.discipulador_tel ? String(d.discipulador_tel).replace(/\D/g, '') : '';
    app.innerHTML = topoIg('Meu discipulado') + `<h1>🤝 Meu discipulado</h1>
      <div class="card"><p style="margin:0"><b>${esc(d.discipulador)}</b> caminha com você desde ${new Date(d.inicio + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}${d.ate ? ' até ' + new Date(d.ate + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : ''}.${d.total_encontros ? ` Encontro ${d.encontros || 0} de ${d.total_encontros}.` : ''}</p>
        ${(d.horarios || []).length ? `<p style="margin:10px 0 0">📅 ${esc(d.horarios.map(h => DIAS_C[h.d] + ' às ' + h.h).join(' e '))} · ${{ semanal: 'toda semana', quinzenal: 'a cada 15 dias', mensal: '1 vez por mês' }[d.frequencia] || ''}${d.modo === 'online' ? ' · online' : d.local ? ' · ' + esc(d.local) : ''}</p>` : ''}
        ${(() => { const t = proxDisc(d); return t ? `<p class="aviso-ev" style="margin:10px 0 0"><span class="ar-ico">⏰</span><span><small>Próximo encontro</small><b>${esc(quandoEv(t))}</b></span></p>` : ''; })()}
        ${tel ? `<a class="btn pri" style="margin-top:10px" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?phone=${tel}">💬 Falar no WhatsApp</a>` : ''}
        ${d.estudo && C.paginas[d.estudo] ? `<p style="margin:12px 0 0">📖 Estudando juntos: <a href="#p-${esc(d.estudo)}">${esc(C.paginas[d.estudo].titulo)}</a></p>` : ''}</div>
      <p class="dia-vers">"E o que de mim ouviste entre muitas testemunhas, confia-o a pessoas fiéis, que sejam competentes para ensinar também a outros" (${BS_BIBLIA.linkar('2 Timóteo 2:2')}).</p>
      <div id="discLk"></div>
      <h2>Nossos encontros</h2>${(enc || []).map(e => `<div class="card" style="margin-bottom:10px"><small class="mut">${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}</small>${e.tema ? `<h3 style="margin:4px 0">${esc(e.tema)}</h3>` : ''}${e.combinado ? `<p class="dia-prat" style="margin:6px 0 0">✅ ${esc(e.combinado)}</p>` : ''}</div>`).join('') || '<p class="mut">Ainda não há encontros registrados.</p>'}`;
    linksDe('discipulado_id', d.id, 'discLk', '🔗 Materiais do discipulado');
  }

  async function linksDe(campo, valor, alvo, titulo, apagar) {
    const { data } = await sb.from('links').select('*').eq(campo, valor).order('criado_em', { ascending: false }).limit(15);
    const el = $(alvo); if (!el) return; el.innerHTML = (data || []).length ? `<h2>${titulo}</h2>${data.map(l => BS.cartaoLink(l, new Date(l.criado_em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }))
      + (apagar && l.criado_por === membro.id ? `<button class="btn peq" data-lkx="${l.id}" style="margin:-4px 0 8px">✕ Tirar</button>` : '')).join('')}` : '';
    BS.ligarYouTube(el);
    el.querySelectorAll('[data-lkx]').forEach(b => b.onclick = () => { const at = `[data-lkx="${b.dataset.lkx}"]`; BS.desfazer({ css: `${at},:has(+ ${at})`, txt: 'Link tirado', plural: 'links tirados', apagar: () => sb.from('links').delete().eq('id', b.dataset.lkx), depois: () => linksDe(campo, valor, alvo, titulo, apagar) }); });
    return data || [];
  }

  // ---------------- 🏠 minha célula: informações, modo condução e presença em 1 minuto ----------------
  const DIAS_S = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  // Partes do estudo usadas na condução (direto do texto do estudo, sem inventar nada)
  function roteiroDoEstudo(sl) {
    const p = C.paginas[sl]; if (!p) return null;
    const md = p.md, sec = re => { const m = md.match(new RegExp('^#{2,3}\\s*' + re + '[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|$(?![\\s\\S]))', 'm')); return m ? m[1].trim() : ''; };
    const itens = t => t.split('\n').map(l => l.replace(/^\s*[-*]\s*/, '').trim()).filter(l => l && !/^---$/.test(l));
    const frase = (md.match(/\*\*Em uma frase:\*\*\s*([^\n]+)/) || [])[1] || '';
    const passagem = (md.match(/\*\*Passagem principal:\*\*\s*([^\n]+)/) || [])[1] || itens(sec('📖'))[0] || (md.match(/^#{2,3}\s*\d+[.)][^\n]*\(([^)]*\d[^)]*)\)/m) || [])[1] || '';
    const pontos = [...md.matchAll(/^#{2,3}\s*(\d+[.)]\s*[^\n]+)/gm)].map(m => m[1].replace(/\s*\([^)]*\)\s*$/, ''));
    return { titulo: p.titulo, frase, passagem, pontos, conversar: itens(sec('💭')), oracao: sec('🙏'), licoes: itens(sec('📌')) };
  }
  const limpaMd = t => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => b || a);
  let celPasso = null;
  async function celulaTela() {
    if (recados === null) await carregarIgrejaVida();
    const c = minhaCel;
    if (!c) { app.innerHTML = topoIg('Minha célula') + '<p class="mut">Você ainda não está em uma célula. Fale com o seu líder.</p>'; return; }
    if (celPasso !== null && c.sou_lider) return conducao(c);
    const est = c.estudo_slug && C.paginas[c.estudo_slug];
    const tel = c.lider_telefone ? String(c.lider_telefone).replace(/\D/g, '') : '';
    app.innerHTML = topoIg('Minha célula') + `<section class="igreja-capa" style="margin-bottom:10px"><div class="igreja-logo" style="width:90px;height:90px;font-size:40px">🏠</div><h1>${esc(c.nome)}</h1>
        <p class="mut">${(c.horarios || []).length ? (() => { const por = {}; c.horarios.forEach(h => (por[h.d] ||= []).push(h.h)); return Object.keys(por).map(Number).sort((x, y) => x - y).map(d => DIAS_S[d] + ' às ' + por[d].sort().join(' e ')).join(' · '); })() : (c.dia_semana != null ? 'Toda ' + DIAS_S[c.dia_semana] : '') + (c.hora ? ' às ' + String(c.hora).slice(0, 5) : '')}</p></section>
      ${!c.sou_lider ? (() => { const d = new Date().getDay(), hj = (c.horarios || []).some(h => h.d === d) || (!(c.horarios || []).length && c.dia_semana === d);
        return `<div class="card mp-cta${hj ? ' hoje' : ''}"><div><b>${hj ? 'Hoje tem célula' : 'Presença na célula'}</b><small>Leia o QR que está na tela do líder.</small></div><a class="btn pri" href="#presenca">Marcar presença</a></div>`; })() : ''}
      <div class="card">${c.anfitriao ? `<p style="margin:0 0 6px"><b>Onde:</b> casa de ${esc(c.anfitriao)}</p>` : ''}${c.endereco ? `<p style="margin:0 0 6px">📍 <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}">${esc(c.endereco)}</a></p>` : ''}
        <p style="margin:0"><b>Líder:</b> ${esc(c.lider_nome || '—')}${tel && !c.sou_lider ? ` · <a target="_blank" rel="noopener" href="https://api.whatsapp.com/send?phone=${tel}">💬 falar no WhatsApp</a>` : ''}</p></div>
      <div class="card" style="margin-top:12px"><small class="mut">📖 ESTUDO DA SEMANA</small>${est ? `<h3 style="margin:4px 0">${esc(est.titulo)}</h3><a class="btn pri" href="#p-${esc(c.estudo_slug)}">Ler o estudo</a>` : '<p class="mut" style="margin:6px 0 0">O líder ainda não escolheu o estudo desta semana.</p>'}</div>
      <div id="celLk"></div>
      ${c.sou_lider ? `<div class="card" style="margin-top:12px"><b>🔗 Material da semana</b><p class="mut" style="margin:4px 0">Cole a pregação, o estudo ou um livro indicado. Só a sua célula vê.</p>${BS.camposLinks('celLkF', [], 3)}<button class="btn pri peq" id="celLkS" style="margin-top:8px">Publicar para a célula</button> <span class="okmsg" id="celLkOk"></span></div>` : ''}
      ${c.sou_lider ? `<h2>Para o líder</h2><div class="ig-grade"><button type="button" class="ig-bt" id="celConduzir"><span>▶️</span><b>Modo condução</b><small>O roteiro do estudo, passo a passo</small></button><a class="ig-bt" href="#celqr"><span>📱</span><b>QR de presença</b><small>Cada um marca com o celular</small></a><button type="button" class="ig-bt" id="celPres"><span>✅</span><b>Presença</b><small>Marcar ou corrigir à mão</small></button></div>
        <div class="card"><label for="celEst">Escolher o estudo da semana</label><select id="celEst"><option value="">— nenhum —</option>${(C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(sl => `<option value="${esc(sl)}" ${c.estudo_slug === sl ? 'selected' : ''}>${esc(C.paginas[sl].titulo)}</option>`).join('')}</optgroup>`).join('')}</select><p class="mut" id="celEstOk" style="font-size:13px"></p></div>` : ''}`;
    if ($('celConduzir')) $('celConduzir').onclick = () => { celPasso = 0; conducao(c); };
    if ($('celPres')) $('celPres').onclick = () => presencaCelula(c);
    linksDe('celula_id', c.id, 'celLk', '🔗 Material da célula', c.sou_lider);
    if ($('celLkS')) { BS.ligarLinks('celLkF'); $('celLkS').onclick = async () => { let ls; try { ls = BS.lerLinks('celLkF'); } catch (err) { return ($('celLkOk').textContent = err.message); }
      if (!ls.length) return ($('celLkOk').textContent = 'Cole pelo menos um link.');
      const { error } = await BS.salvarLinks(ls, { igreja_id: membro.igreja_id, origem: 'celula', celula_id: c.id }) || {};
      if (error) return ($('celLkOk').textContent = 'Não foi possível publicar: ' + error.message); celulaTela(); }; }
    if ($('celEst')) $('celEst').onchange = async () => { const v = $('celEst').value || null;
      const { error } = await sb.from('celulas').update({ estudo_slug: v }).eq('id', c.id);
      $('celEstOk').textContent = error ? 'Não foi possível salvar: ' + error.message : 'Estudo da semana salvo ✓'; if (!error) { c.estudo_slug = v; LS.set('bs-celula', c); } };
  }
  function conducao(c) {
    const r = c.estudo_slug ? roteiroDoEstudo(c.estudo_slug) : null;
    const passos = [
      ['🙏', 'Boas-vindas e oração', '<p>Receba cada pessoa pelo nome, apresente os visitantes e comece orando, pedindo que Deus fale pela Palavra.</p>'],
      ...(r ? [
        ['📖', 'Leitura', r.passagem ? `<p>Leiam juntos:</p><p class="cond-ref">${BS_BIBLIA.linkar(esc(r.passagem))}</p><p class="mut">Toque na referência para abrir o texto.</p>` : '<p>Leiam juntos a passagem do estudo.</p>'],
        ['💡', 'A Palavra em uma frase', `<p class="cond-frase">${limpaMd(r.frase || r.titulo)}</p>`],
        ...(r.pontos.length ? [['📝', 'O que vamos ver', `<ol class="cond-lista">${r.pontos.map(t => `<li>${limpaMd(t.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol><p class="mut">Abra o estudo completo se quiser ler cada parte.</p><a class="btn" href="#p-${esc(c.estudo_slug)}">Abrir o estudo</a>`]] : []),
        ...(r.conversar.length ? [['💭', 'Para conversar', `<ol class="cond-lista">${r.conversar.map(t => `<li>${limpaMd(t)}</li>`).join('')}</ol>`]] : []),
        ...(r.licoes.length ? [['📌', 'Para levar para a semana', `<ul class="cond-lista">${r.licoes.map(t => `<li>${limpaMd(t)}</li>`).join('')}</ul>`]] : [])
      ] : [['📖', 'Estudo da semana', '<p>Nenhum estudo escolhido. Volte e escolha o estudo da semana para ver o roteiro.</p>']]),
      ['🙌', 'Oração e pedidos', (r && r.oracao ? `<p class="cond-frase">${limpaMd(r.oracao)}</p>` : '') + '<p>Ouça os pedidos de oração e orem uns pelos outros.</p>'],
      ['✅', 'Presença', '<p>Para terminar, registre quem veio e os visitantes. Leva 1 minuto.</p><button type="button" class="btn pri" id="condPres">Registrar presença</button>']
    ];
    const i = Math.max(0, Math.min(celPasso, passos.length - 1)), [ic, tit, html] = passos[i];
    app.innerHTML = `<div class="pg-topo"><button type="button" class="voltar" id="condSair" aria-label="Sair do modo condução">${IC.volta}</button><span class="onde">${esc(c.nome)} · ${i + 1} de ${passos.length}</span><span style="width:44px"></span></div>
      <div class="barra-cond"><i style="width:${(i + 1) / passos.length * 100}%"></i></div>
      <section class="cond"><div class="cond-ic">${ic}</div><h1>${esc(tit)}</h1>${r && i === 0 ? `<p class="mut">Estudo: <b>${esc(r.titulo)}</b></p>` : ''}${html}</section>
      <div class="cond-nav"><button type="button" class="btn" id="condAnt" ${i === 0 ? 'disabled' : ''}>← Anterior</button><button type="button" class="btn pri" id="condProx" ${i === passos.length - 1 ? 'disabled' : ''}>Próximo →</button></div>`;
    $('condSair').onclick = () => { celPasso = null; celulaTela(); };
    $('condAnt').onclick = () => { celPasso = i - 1; conducao(c); window.scrollTo(0, 0); };
    $('condProx').onclick = () => { celPasso = i + 1; conducao(c); window.scrollTo(0, 0); };
    if ($('condPres')) $('condPres').onclick = () => { celPasso = null; presencaCelula(c); };
  }
  async function presencaCelula(c) {
    app.innerHTML = topoIg('Presença', '#celula') + BS.esq('lista');
    const hoje = hojeISO();
    const [m, e] = await Promise.all([BS.todos(() => sb.rpc('membros_para_celula').order('nome').order('id')), sb.from('celula_encontros').select('*').eq('celula_id', c.id).eq('data', hoje).maybeSingle()]);
    if (m.error) { app.innerHTML = topoIg('Presença', '#celula') + `<p class="erro">Não foi possível carregar: ${esc(m.error.message)}</p>`; return; }
    const mem = (m.data || []).filter(x => x.celula_id === c.id), ja = e.data && !Array.isArray(e.data) ? e.data : null, pres = new Set(ja && Array.isArray(ja.presentes) ? ja.presentes : []), vis = ja && Array.isArray(ja.visitantes) ? [...ja.visitantes] : [];
    const desenhar = () => {
      app.innerHTML = topoIg('Presença', '#celula') + `<h1>✅ Presença</h1><p class="mut">${esc(c.nome)} · ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${ja ? ' · já registrada, você pode corrigir' : ''}</p>
        <div class="card"><div class="linha-acoes" style="justify-content:space-between"><b>Quem veio (${pres.size} de ${mem.length})</b><button type="button" class="btn peq" id="prTodos">Marcar todos</button></div>
          <div class="pres-lista">${mem.map(x => `<button type="button" class="pres${pres.has(x.id) ? ' on' : ''}" data-p="${x.id}">${pres.has(x.id) ? '✓' : '○'} ${esc(x.nome)}</button>`).join('') || '<p class="mut">Nenhum membro na célula ainda. O administrador ou você pode adicionar pelo Painel.</p>'}</div></div>
        <div class="card" style="margin-top:12px"><b>Visitantes (${vis.length})</b>${vis.map((v, k) => `<div class="linha-acoes" style="margin-top:6px"><span style="flex:1">${esc(v.nome)}${v.telefone ? ' · ' + esc(v.telefone) : ''}</span><button type="button" class="btn peq" data-tira="${k}">✕</button></div>`).join('')}
          <div class="grade" style="margin-top:8px"><input id="vNome" placeholder="Nome do visitante" maxlength="80"><input id="vTel" placeholder="WhatsApp (opcional)" inputmode="tel" maxlength="20"></div><button type="button" class="btn" id="vAdd" style="margin-top:8px">+ Adicionar visitante</button></div>
        <p class="erro" id="prErro"></p><button type="button" class="btn pri" id="prSalvar" style="margin-top:12px;width:100%">Salvar presença</button>`;
      app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pres.has(b.dataset.p) ? pres.delete(b.dataset.p) : pres.add(b.dataset.p); desenhar(); });
      $('prTodos').onclick = () => { mem.forEach(x => pres.add(x.id)); desenhar(); };
      app.querySelectorAll('[data-tira]').forEach(b => b.onclick = () => { vis.splice(+b.dataset.tira, 1); desenhar(); });
      $('vAdd').onclick = () => { const n = $('vNome').value.trim(); if (n.length < 2) return; let t = $('vTel').value.replace(/\D/g, ''); if (t && t.length <= 11) t = '55' + t; vis.push({ nome: n.slice(0, 80), telefone: t }); desenhar(); };
      $('prSalvar').onclick = async () => { $('prSalvar').disabled = true;
        const { error } = await sb.from('celula_encontros').upsert({ celula_id: c.id, igreja_id: membro.igreja_id, data: hoje, estudo: c.estudo_slug && C.paginas[c.estudo_slug] ? C.paginas[c.estudo_slug].titulo : '', presentes: [...pres], visitantes: vis, registrado_por: membro.id }, { onConflict: 'celula_id,data' });
        if (error) { $('prErro').textContent = 'Não foi possível salvar: ' + error.message; $('prSalvar').disabled = false; return; }
        BS.aviso('Presença salva ✓ Deus abençoe a sua célula!'); location.hash = '#celula'; };
    };
    desenhar();
  }

  // ---------------- 1.48 · presença da célula por QR (o QR muda a cada 30 s) ----------------
  const qrBase = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  async function qrTok(seg, jan) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seg + ':' + jan));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
  }
  const hojeLongo = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  async function celQrTela() {
    if (recados === null) await carregarIgrejaVida();
    const c = minhaCel, topo = topoIg('QR de presença', '#celula');
    if (!c || !c.sou_lider) { app.innerHTML = topo + '<p class="mut">Só o líder da célula abre o QR de presença.</p>'; return; }
    if (!(window.crypto && crypto.subtle)) { app.innerHTML = topo + '<p class="erro">Este navegador não gera o QR. Atualize o navegador ou use a presença à mão.</p>'; return; }
    app.innerHTML = topo + '<p class="mut">Abrindo o QR…</p>';
    const [q, m] = await Promise.all([sb.rpc('celula_qr_abrir', { p_celula: c.id }), BS.todos(() => sb.rpc('membros_para_celula').order('nome').order('id'))]);
    const r = q.data && q.data[0];
    if (location.hash !== '#celqr') return;
    if (q.error || !r) { app.innerHTML = topo + `<p class="erro">Não foi possível abrir o QR${q.error ? ': ' + esc(q.error.message) : ''}.</p>`; return; }
    const off = Number(r.agora_ms) - Date.now(), mem = (m.data || []).filter(x => x.celula_id === c.id), nomeDe = id => (mem.find(x => x.id === id) || {}).nome || 'Membro';
    app.innerHTML = topo + `<div class="cqr"><h1>${esc(c.nome)}</h1><p class="mut">${hojeLongo()}</p>
      <div class="qr-box cqr-box" id="cqrQ"></div><div class="cqr-bar" title="O QR muda a cada 30 segundos"><i id="cqrT"></i></div>
      <p class="mut cqr-dica">Membros: app Gideão → Minha célula → <b>Marcar presença</b>. Visitantes: câmera do próprio celular.</p>
      <div class="card" style="text-align:left"><div class="linha-acoes" style="justify-content:space-between"><b id="cqrN">Presentes</b><button type="button" class="btn peq" id="cqrLista">Corrigir à mão</button></div><div class="cqr-nomes" id="cqrP"></div></div></div>`;
    let jan = null, vivo = true, lock = null;
    const travar = () => { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {}); };
    const tique = async () => {
      if (!vivo) return; const ms = Date.now() + off, j = Math.floor(ms / 30000), t = $('cqrT');
      if (t) t.style.width = (100 - (ms % 30000) / 300) + '%';
      if (j !== jan) { jan = j; const tok = await qrTok(r.segredo, j), svg = await BS.qrSvg(`${qrBase()}presenca.html?e=${r.encontro_id}&t=${tok}`, 300); const b = $('cqrQ'); if (b && vivo && jan === j) b.innerHTML = svg; }
    };
    const ver = async () => {
      if (!vivo) return; const { data: e } = await sb.from('celula_encontros').select('presentes,visitantes').eq('id', r.encontro_id).maybeSingle();
      if (!e || !vivo || !$('cqrP')) return; const p = e.presentes || [], v = e.visitantes || [];
      $('cqrN').textContent = `Presentes: ${p.length} de ${mem.length}${v.length ? ' · ' + v.length + ' visitante(s)' : ''}`;
      $('cqrP').innerHTML = p.map(id => `<span class="pill">${esc(nomeDe(id))}</span>`).join('') + v.map(x => `<span class="pill">${esc(x.nome)} · visitante</span>`).join('') || '<span class="mut">Ninguém marcou ainda.</span>';
    };
    travar(); tique(); ver();
    const i1 = setInterval(tique, 1000), i2 = setInterval(ver, 5000);
    document.addEventListener('visibilitychange', travar);
    celQrParar = () => { vivo = false; clearInterval(i1); clearInterval(i2); document.removeEventListener('visibilitychange', travar); try { if (lock) lock.release(); } catch (e) {} };
    $('cqrLista').onclick = () => { if (celQrParar) { celQrParar(); celQrParar = null; } presencaCelula(c); };
  }
  // liderado: lê o QR do líder pelo app
  async function presencaQrTela() {
    app.innerHTML = topoIg('Marcar presença', '#celula') + `<h1>Marcar presença</h1><p class="mut">Aponte a câmera para o QR que está na tela do líder.</p>
      <div id="mpCam" class="mp-cam"></div><div id="mpMsg"></div><button type="button" class="btn pri" id="mpLer" style="width:100%;margin-top:12px">Abrir câmera</button>`;
    const parar = () => { if (presParar) { presParar(); presParar = null; } const k = $('mpCam'); if (k) k.innerHTML = ''; };
    let ocupado = false;
    const ler = async cod => {
      if (ocupado) return; let u = null; try { u = new URL(cod); } catch (e) {}
      const e = u && u.searchParams.get('e'), t = u && u.searchParams.get('t');
      if (!e || !t || !/\/presenca(\.html)?$/.test(u.pathname)) { $('mpMsg').innerHTML = '<p class="erro">Esse não é o QR de presença da célula.</p>'; return; }
      ocupado = true; parar(); $('mpMsg').innerHTML = '<p class="mut">Confirmando…</p>';
      const { data, error } = await sb.rpc('celula_checkin', { p_encontro: e, p_token: t }), x = data && data[0];
      ocupado = false; if (location.hash !== '#presenca') return;
      if (error || !x || !x.ok) { $('mpMsg').innerHTML = `<p class="erro">${esc(x ? x.msg : 'Não foi possível marcar' + (error ? ': ' + error.message : '.'))}</p>`; $('mpLer').textContent = 'Ler de novo'; $('mpLer').onclick = abrir; return; }
      if (navigator.vibrate) navigator.vibrate(80);
      $('mpMsg').innerHTML = `<div class="card mp-ok"><b>Presença confirmada</b><small>${esc(x.celula || '')} · ${hojeLongo()}</small></div>`;
      $('mpLer').textContent = 'Voltar para a célula'; $('mpLer').onclick = () => { location.hash = '#celula'; };
    };
    async function abrir() {
      parar(); $('mpMsg').innerHTML = '';
      try { presParar = await BS.lerQR($('mpCam'), ler); if (location.hash !== '#presenca') { parar(); return; } $('mpLer').textContent = 'Fechar câmera'; $('mpLer').onclick = () => { parar(); $('mpLer').textContent = 'Abrir câmera'; $('mpLer').onclick = abrir; }; }
      catch (err) { $('mpMsg').innerHTML = `<p class="erro">${esc(err.message || 'Não foi possível abrir a câmera.')}</p>`; }
    }
    $('mpLer').onclick = abrir; abrir();
  }

  // ---------------- 1.78 · Meus ministérios (ensaios, papel, roteiro e presença por QR) ----------------
  async function ministerioTela() {
    const topo = topoIg('Meus ministérios');
    app.innerHTML = topo + BS.esq('lista');
    const { data, error } = await sb.rpc('min_app'); if (location.hash !== '#ministerio') return;
    if (error) { app.innerHTML = topo + `<p class="erro">Não foi possível carregar: ${esc(error.message)}</p>`; return; }
    minApp = data; pintarMenuIg();
    const mm = data.ministerios || [], es = data.ensaios || [], pp = data.papeis || [];
    if (!mm.length) { app.innerHTML = topo + '<p class="mut">Você ainda não está na equipe de um ministério.</p>'; return; }
    const quando = s => { const d = new Date(s); return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '') + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
    const pend = es.filter(x => !x.resposta), resto = es.filter(x => x.resposta);
    const card = x => { const comecou = new Date(x.inicio) <= Date.now();
      return `<div class="card mn-app"><span class="mn-pill ${x.resposta === 'sim' ? 'ok' : x.resposta === 'nao' ? 'vm' : 'am'}">${x.resposta === 'sim' ? 'Você confirmou' : x.resposta === 'nao' ? 'Você não pode' : 'Responda'}</span>${x.presente ? ' <span class="mn-pill ok">Presença marcada</span>' : ''}
        <h3>Ensaio · ${esc(quando(x.inicio))}</h3><div class="mut">${esc(x.peca || x.ministerio)}${x.local ? ' · ' + esc(x.local) : ''}</div>${x.obs ? `<p class="mn-obs">${esc(x.obs)}</p>` : ''}
        ${comecou ? `<div class="mn-ab2"><a class="btn pri" href="#minpres">Marcar presença</a></div>` : `<div class="mn-ab2"><button type="button" class="btn ${x.resposta === 'sim' ? 'pri' : ''}" data-mns="${x.id}">Confirmo</button><button type="button" class="btn ${x.resposta === 'nao' ? 'pri' : ''}" data-mnn="${x.id}">Não posso</button></div>`}</div>`; };
    app.innerHTML = topo + `<h1>${mm.length === 1 ? esc(mm[0].nome) : 'Meus ministérios'}</h1><p class="mut">${mm.map(x => esc(x.nome) + ' · ' + (x.papel === 'lider' ? 'líder' : esc(x.funcao || 'voluntário'))).join('<br>')}</p>
      ${mm.some(x => x.papel === 'lider') ? `<a class="btn" href="admin.html?aba=min:${minLidApp()[0].id}:geral" style="margin:6px 0 12px">Abrir o painel do ministério</a>` : ''}
      <div class="mn-appl">${pend.map(card).join('')}
      ${pp.map(x => `<div class="card mn-app"><div class="mut">Seu papel</div><h3>${esc(x.papel)}</h3><div class="mut">${esc(x.peca)}${x.data ? ' · ' + esc(x.data.split('-').reverse().slice(0, 2).join('/')) : ''}</div>
        <div class="mn-ab2">${x.roteiro ? `<button type="button" class="btn" data-mnr="${esc(x.roteiro)}">Roteiro</button>` : ''}<a class="btn" href="#minpres">Marcar presença</a></div></div>`).join('')}
      ${resto.length ? `<div class="card mn-app"><h3>Próximos</h3>${resto.map(x => `<div class="mn-prox"><b>${esc(quando(x.inicio))}</b> · ${esc(x.peca || x.ministerio)} ${x.resposta === 'sim' ? '<span class="mn-pill ok">vou</span>' : '<span class="mn-pill vm">não vou</span>'} <button type="button" class="btn peq" data-mnmud="${x.id}">Mudar</button></div>`).join('')}</div>` : ''}
      ${!es.length ? '<p class="mut">Nenhum ensaio marcado por enquanto.</p>' : ''}</div>`;
    const responder = async (id, sim) => { let mot = null;
      if (!sim) { mot = await BS.perguntar('Não pode ir?', { l: 'Quer contar o motivo? (opcional)', max: 200 }, { sim: 'Avisar o líder' }); if (mot === null) return; }
      const { error: e } = await sb.rpc('min_responder', { p_ensaio: id, p_sim: sim, p_motivo: mot || null });
      if (e) return BS.alerta(e.message); BS.aviso(sim ? 'Presença confirmada' : 'Avisamos o líder'); ministerioTela(); };
    app.querySelectorAll('[data-mns]').forEach(b => b.onclick = () => responder(b.dataset.mns, true));
    app.querySelectorAll('[data-mnn]').forEach(b => b.onclick = () => responder(b.dataset.mnn, false));
    app.querySelectorAll('[data-mnmud]').forEach(b => b.onclick = () => { const x = es.find(y => y.id === b.dataset.mnmud); responder(x.id, x.resposta !== 'sim'); });
    app.querySelectorAll('[data-mnr]').forEach(b => b.onclick = async () => { const w = window.open('', '_blank'); const u = await BS.urlDe('min-arquivos', b.dataset.mnr); if (!u) { if (w) w.close(); return BS.alerta('Roteiro indisponível.'); } if (w) w.location = u; else location.href = u; });
  }
  async function minPresTela(h) {
    const topo = topoIg('Marcar presença', '#ministerio'), q = new URLSearchParams(h.split('?')[1] || '');
    const marcar = async (e, t) => {
      $('mnMsg').innerHTML = '<p class="mut">Confirmando…</p>';
      const { data, error } = await sb.rpc('min_checkin', { p_ensaio: e, p_token: t }); if (!location.hash.startsWith('#minpres')) return;
      if (error || !data || !data.ok) { $('mnMsg').innerHTML = `<p class="erro">${esc(data ? data.msg : 'Não foi possível marcar' + (error ? ': ' + error.message : '.'))}</p>`; $('mnLer').textContent = 'Ler de novo'; $('mnLer').onclick = abrir; return; }
      if (navigator.vibrate) navigator.vibrate(80);
      $('mnMsg').innerHTML = `<div class="card mp-ok"><b>Presença confirmada</b><small>${esc(data.ministerio || '')} · ${hojeLongo()}</small></div>`;
      $('mnLer').textContent = 'Voltar'; $('mnLer').onclick = () => { location.hash = '#ministerio'; };
    };
    app.innerHTML = topo + `<h1>Marcar presença</h1><p class="mut">Aponte a câmera para o QR que está na tela do líder.</p><div id="mnCam" class="mp-cam"></div><div id="mnMsg"></div><button type="button" class="btn pri" id="mnLer" style="width:100%;margin-top:12px">Abrir câmera</button>`;
    const parar = () => { if (minParar) { minParar(); minParar = null; } const k = $('mnCam'); if (k) k.innerHTML = ''; };
    let ocupado = false;
    const ler = async cod => { if (ocupado) return; let u = null; try { u = new URL(cod); } catch (e) {}
      const p = u && u.hash.startsWith('#minpres') ? new URLSearchParams(u.hash.split('?')[1] || '') : null, e = p && p.get('e'), t = p && p.get('t');
      if (!e || !t) { $('mnMsg').innerHTML = '<p class="erro">Esse não é o QR de presença do ensaio.</p>'; return; }
      ocupado = true; parar(); await marcar(e, t); ocupado = false; };
    async function abrir() { parar(); $('mnMsg').innerHTML = '';
      try { minParar = await BS.lerQR($('mnCam'), ler); if (!location.hash.startsWith('#minpres')) { parar(); return; } $('mnLer').textContent = 'Fechar câmera'; $('mnLer').onclick = () => { parar(); $('mnLer').textContent = 'Abrir câmera'; $('mnLer').onclick = abrir; }; }
      catch (err) { $('mnMsg').innerHTML = `<p class="erro">${esc(err.message || 'Não foi possível abrir a câmera.')}</p>`; } }
    $('mnLer').onclick = abrir;
    if (q.get('e') && q.get('t')) { history.replaceState(null, '', '#minpres'); marcar(q.get('e'), q.get('t')); } else abrir();
  }

  // ---------------- notificações no celular ----------------
  const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushPossivel = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!(window.BS_CONFIG || {}).VAPID_PUBLIC;
  const chaveApp = b => { const p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  async function inscricaoAtual() { if (!pushPossivel()) return null; const reg = await navigator.serviceWorker.getRegistration(); return reg ? reg.pushManager.getSubscription() : null; }
  // Por que o aviso não liga neste aparelho? (iPhone tem regras próprias)
  const versaoIOS = () => { const m = navigator.userAgent.match(/OS (\d+)_(\d+)/); return m ? +m[1] + +m[2] / 100 : null; };
  const navegadorDentro = () => /FBAN|FBAV|Instagram|WhatsApp|Line\/|GSA\//i.test(navigator.userAgent);
  function diagPush() {
    if (!ehIOS()) return null;
    const v = versaoIOS();
    if (navegadorDentro()) return { tipo: 'safari', txt: 'Você abriu o link dentro de outro app (WhatsApp, Instagram…). Toque nos três pontinhos ou em "Abrir no Safari" e siga os passos abaixo.' };
    if (/CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent) && !instalado()) return { tipo: 'safari', txt: 'No iPhone, instale pelo Safari: copie o endereço e abra no Safari.' };
    if (v && v < 16.4) return { tipo: 'versao', txt: `Seu iPhone está no iOS ${String(v).replace('.', ',')}. Os avisos funcionam a partir do iOS 16.4: atualize em Ajustes → Geral → Atualização de Software.` };
    if (!instalado()) return { tipo: 'instalar' };
    if ('Notification' in window && Notification.permission === 'denied') return { tipo: 'negado', txt: 'Os avisos foram recusados antes. Libere em Ajustes → Notificações → Bíblia → Permitir Notificações. Depois volte aqui.' };
    return null;
  }
  const passosIOS = `<ol class="passos-ios"><li>Abra este endereço no <b>Safari</b> (não pelo link do WhatsApp).</li><li>Toque em <b>Compartilhar ⬆️</b> (no iOS mais novo, fica no menu <b>•••</b>).</li>
    <li>Toque em <b>"Adicionar à Tela de Início"</b>. Se aparecer <b>"Abrir como App Web"</b>, deixe ligado. Toque em Adicionar.</li><li><b>Feche o Safari</b> e abra pelo ícone <b>Bíblia</b> na tela inicial. Aberto do jeito certo, <b>não aparece a barra de endereço</b> embaixo.</li>
    <li>Entre em <b>Conta → Ativar notificações</b> e toque em <b>Permitir</b>.</li></ol>`;
  async function ativarNotificacoes() {
    const dg = diagPush();
    if (dg) throw new Error(dg.txt || 'No iPhone, primeiro instale o app pelos passos abaixo e abra pelo ícone.');
    if (!pushPossivel()) throw new Error('Este aparelho ou navegador não aceita notificações.');
    const ok = await Notification.requestPermission();
    if (ok !== 'granted') throw new Error(ehIOS() ? 'Os avisos foram recusados. Libere em Ajustes → Notificações → Bíblia → Permitir Notificações.' : 'As notificações foram bloqueadas. Libere nas configurações do navegador para este site (cadeado ao lado do endereço).');
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveApp(BS_CONFIG.VAPID_PUBLIC) });
    const j = sub.toJSON();
    let { error } = await sb.rpc('assumir_aparelho', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    if (error && /assumir_aparelho|function/i.test(error.message)) ({ error } = await sb.from('push_inscricoes').upsert({ endpoint: j.endpoint, user_id: uid, igreja_id: membro.igreja_id, p256dh: j.keys.p256dh, auth: j.keys.auth }));
    if (error) throw new Error('Não foi possível salvar: ' + error.message);
    await sb.from('notif_prefs').upsert({ user_id: uid, igreja_id: membro.igreja_id }, { onConflict: 'user_id', ignoreDuplicates: true });
    LS.set('bs-push', 1);
  }
  async function desativarNotificacoes() {
    const sub = await inscricaoAtual(); if (sub) { await sb.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe().catch(() => {}); }
    LS.set('bs-push', 0);
  }
  async function cartaoNotificacoes() {
    const box = $('cNotif'); if (!box) return;
    if (!(window.BS_CONFIG || {}).VAPID_PUBLIC) { box.innerHTML = '<h2 style="margin-top:0">🔔 Notificações</h2><p class="mut">As notificações ainda não foram ligadas na plataforma.</p>'; return; }
    const sub = await inscricaoAtual(), { data: pr } = await sb.from('notif_prefs').select('*').eq('user_id', uid).maybeSingle();
    const p = pr || { estudo_hora: null, recados: true, agenda: true };
    box.innerHTML = `<h2 style="margin-top:0">🔔 Notificações</h2>
      ${sub ? '<p class="okmsg" style="margin-top:0">Ativadas neste aparelho ✓</p>' : `<p class="mut">Receba os recados da igreja, o aviso antes do culto e o lembrete do seu estudo, mesmo com o app fechado.</p>${(() => { const dg = diagPush(); if (!dg) return ''; return `<div class="aviso-ios">📱 <b>No iPhone, os avisos só funcionam com o app instalado na tela inicial.</b>${dg.txt ? `<p style="margin:6px 0 0">${esc(dg.txt)}</p>` : ''}${dg.tipo === 'instalar' || dg.tipo === 'safari' ? passosIOS : ''}</div>`; })()}`}
      <div class="linha-acoes">${sub ? '<button class="btn" id="nDes">Desativar neste aparelho</button><button class="btn" id="nTeste">Testar</button>' : (diagPush() && diagPush().tipo !== 'negado' ? '' : '<button class="btn pri" id="nAt">🔔 Ativar notificações</button>')}</div>
      <p class="erro" id="nErro"></p>
      ${sub ? `<label for="nHora" style="margin-top:12px">Lembrete do estudo</label><select id="nHora"><option value="">Desligado</option>${Array.from({ length: 17 }, (_, i) => i + 6).map(h => `<option value="${h}" ${p.estudo_hora === h ? 'selected' : ''}>Todo dia às ${h}h</option>`).join('')}</select>
        <label class="perm" style="margin-top:8px"><input type="checkbox" id="nRec" ${p.recados !== false ? 'checked' : ''}><span><b>Recados da igreja e do meu líder</b></span></label>
        <label class="perm"><input type="checkbox" id="nAg" ${p.agenda !== false ? 'checked' : ''}><span><b>Lembretes da agenda</b><small>Ex.: 1 hora antes do culto e da célula.</small></span></label>
        <p class="mut" id="nEst" style="font-size:13px"></p>` : ''}`;
    const erro = t => { const e = $('nErro'); if (e) e.textContent = t; };
    if ($('nAt')) $('nAt').onclick = async () => { $('nAt').disabled = true; try { await ativarNotificacoes(); cartaoNotificacoes(); } catch (err) { erro(err.message); $('nAt').disabled = false;
      // vai para o log da igreja e da plataforma, com o diagnóstico do aparelho
      BS.registrarErro('app', 'Não conseguiu ativar as notificações: ' + err.message, JSON.stringify({ ios: versaoIOS(), instalado: instalado(), permissao: 'Notification' in window ? Notification.permission : 'sem-api', sw: 'serviceWorker' in navigator, push: 'PushManager' in window, dentroDeApp: navegadorDentro() })); } };
    if ($('nDes')) $('nDes').onclick = async () => { await desativarNotificacoes(); cartaoNotificacoes(); };
    if ($('nTeste')) $('nTeste').onclick = async () => { const r = await navigator.serviceWorker.ready; r.showNotification('🔔 Tudo certo!', { body: 'É assim que os avisos vão aparecer.', icon: 'assets/icone-192.png' }); };
    const salvar = async () => { $('nEst').textContent = 'Salvando…';
      const op = { estudo_hora: $('nHora').value === '' ? null : +$('nHora').value, recados: $('nRec').checked, agenda: $('nAg').checked, atualizado_em: new Date().toISOString() };
      // 1.73: user_id e igreja_id não podem ser regravados (permissão por coluna): cria a linha se faltar e atualiza só as opções
      let { error } = await sb.from('notif_prefs').upsert({ user_id: uid, igreja_id: membro.igreja_id }, { onConflict: 'user_id', ignoreDuplicates: true });
      if (!error) ({ error } = await sb.from('notif_prefs').update(op).eq('user_id', uid));
      $('nEst').textContent = error ? 'Não foi possível salvar: ' + error.message : 'Salvo ✓'; };
    ['nHora', 'nRec', 'nAg'].forEach(id => { if ($(id)) $(id).onchange = salvar; });
  }
  // Convite discreto no Início (uma vez a cada 15 dias, até ativar)
  async function convitePush() {
    const box = $('iniPush'); if (!box || !pushPossivel() || LS.get('bs-push', 0)) return;
    if (Date.now() - LS.get('bs-push-adiado', 0) < 15 * 864e5) return;
    if (await inscricaoAtual()) { LS.set('bs-push', 1); return; }
    box.innerHTML = `<div class="aviso-ev"><span class="ar-ico">🔔</span><span><b>Ative os avisos</b><small>Recados, culto e lembrete do estudo, mesmo com o app fechado.</small></span><a class="btn peq pri" href="#conta">Ativar</a><button class="btn peq" id="pushDepois" aria-label="Agora não">✕</button></div>`;
    $('pushDepois').onclick = () => { LS.set('bs-push-adiado', Date.now()); box.innerHTML = ''; };
  }

  // ---------------- igreja: marca no topo, cor, "Nossa igreja" e foto de perfil ----------------
  function marcaIgreja() {
    if (!igreja) return;
    BS.aplicarCorIgreja(igreja.cor);
    if (!igreja.nome) return; BS.marcaIgreja(igreja.nome);
    if (igreja.logo) BS.urlArquivo(igreja.logo).then(u => { const s = document.querySelector('.topo .marca-ig'); if (!u || !s) return; const img = new Image(); img.className = 'marca-logo'; img.alt = ''; img.onload = () => s.prepend(img); img.src = u; });
  }
  async function fotoNoAvatar(el) {
    if (!el || !membro.foto) return; const u = await BS.urlArquivo(membro.foto);
    if (u && el.isConnected) { el.style.backgroundImage = `url("${u}")`; el.classList.add('com-foto'); el.textContent = ''; }
  }
  async function igrejaTela() {
    if (!igreja) { location.hash = '#inicio'; return; }
    if (recados === null) carregarIgrejaVida().then(() => { if (location.hash === '#igreja') igrejaTela(); });
    const paras = String(igreja.historia || '').split(/\n{2,}|\n/).map(t => t.trim()).filter(Boolean);
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Sobre a igreja</span><span style="width:44px"></span></div>
      ${cartaoPedidos()}<section class="igreja-capa"><div class="igreja-logo" id="igLogo">⛪</div><h1>${esc(igreja.nome)}</h1>${igreja.cidade ? `<p class="mut">${esc(igreja.cidade)}</p>` : ''}</section>
      <div class="card igreja-hist"><h2 style="margin-top:0">Nossa história</h2>${paras.length ? paras.map(t => `<p>${esc(t)}</p>`).join('') : `<p class="mut">A história da igreja ainda não foi cadastrada.${membro && membro.papel === 'admin' ? ' Cadastre no Painel → Minha igreja → Nossa história.' : ''}</p>`}</div>`;
    ligarPedidos(app);
    if (igreja.logo) { const u = await BS.urlArquivo(igreja.logo); const el = $('igLogo'); if (u && el) el.innerHTML = `<img src="${esc(u)}" alt="Logo da ${esc(igreja.nome)}">`; }
  }
  function ligarFoto() {
    const box = $('cFoto'); if (!box) return;
    const atual = $('cFotoImg'); if (membro.foto) BS.urlArquivo(membro.foto).then(u => { if (u) { atual.style.backgroundImage = `url("${u}")`; atual.textContent = ''; } });
    $('cFotoArq').onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const est = $('cFotoEst'); est.textContent = 'Enviando…';
      try {
        const blob = await BS.redimensionar(f, 400, 'image/jpeg'), cam = `${membro.igreja_id}/fotos/${uid}.jpg`;
        await BS.enviarImagem(cam, blob, 'image/jpeg');
        const { error } = await sb.rpc('salvar_minha_foto', { p_foto: cam }); if (error) throw new Error(error.message);
        membro.foto = cam; LS.set('bs-membro', { ...LS.get('bs-membro', {}), foto: cam }); est.textContent = 'Foto salva ✓'; conta();
      } catch (err) { est.textContent = 'Não foi possível enviar: ' + err.message; }
    };
    if ($('cFotoTirar')) $('cFotoTirar').onclick = async () => {
      if (!await BS.excluir('Tirar a sua foto de perfil?', '', { sim: 'Tirar foto' })) return;
      const cam = membro.foto; await sb.storage.from('igrejas').remove([cam]).catch(() => {}); BS.esquecerUrl(cam);
      const { error } = await sb.rpc('salvar_minha_foto', { p_foto: null }); if (error) return BS.alerta('Não foi possível tirar: ' + error.message);
      membro.foto = null; LS.set('bs-membro', { ...LS.get('bs-membro', {}), foto: null }); conta();
    };
  }

  function conta() {
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>Minha conta</h1>
      <div class="card" id="cFoto"><div class="foto-linha"><div class="avatar grande" id="cFotoImg">${esc((membro.nome || '?').charAt(0))}</div>
        <div><p style="margin:0"><b>${esc(membro.nome)}</b></p>${igreja && igreja.nome ? `<p class="mut" style="margin:0"><a href="#igreja">${esc(igreja.nome)}</a></p>` : ''}
        <div class="linha-acoes" style="margin-top:8px"><label class="btn peq" style="cursor:pointer">📷 ${membro.foto ? 'Trocar foto' : 'Colocar foto'}<input type="file" id="cFotoArq" accept="image/*" hidden></label>${membro.foto ? '<button class="btn peq" id="cFotoTirar">Tirar foto</button>' : ''}</div>
        <p class="mut" id="cFotoEst" style="margin:4px 0 0;font-size:13px">A foto aparece só para a sua igreja.</p></div></div></div>
      <div class="card" style="margin-top:14px">
        <label style="display:flex;gap:10px;align-items:center;font-weight:400"><input type="checkbox" id="cLembrar" ${lembrar() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--az)"> Manter-me conectado neste aparelho</label>
        <p class="mut">Desmarque se este aparelho for usado por outras pessoas: o acesso termina ao fechar o navegador.</p>
        <p style="margin:14px 0 4px"><b>Tamanho da letra</b></p><div class="linha-acoes"><button class="btn" id="cfMenos">A− Diminuir</button><button class="btn" id="cfMais">A+ Aumentar</button></div>
        <p style="margin:14px 0 4px"><b>Aparência</b></p><div class="linha-acoes" id="cfTema">${[['claro', '☀️ Claro'], ['creme', '📜 Creme'], ['escuro', '🌙 Escuro']].map(([k, t]) => `<button class="btn${(document.documentElement.dataset.tema || 'claro') === k ? ' pri' : ''}" data-tema="${k}">${t}</button>`).join('')}</div></div>
      <div class="card" id="cDados" style="margin-top:14px"><h2 style="margin-top:0">Meus dados</h2><div id="cDadosC">${BS.esq('mini')}</div></div>
      <div class="card" id="cLgpd" style="margin-top:14px"><h2 style="margin-top:0">Privacidade e meus dados</h2><div id="cLgpdC">${BS.esq('mini')}</div></div>
      <div class="card oculto" id="cCarros" style="margin-top:14px"><h2 style="margin-top:0">🚗 Meus carros</h2><p class="mut" style="font-size:13px">Se o seu carro estiver com farol aceso ou bloqueando a saída durante o culto, a equipe do estacionamento consegue te avisar aqui no app. Só o estacionamento e a mídia consultam, e toda consulta fica registrada.</p><div id="cCarrosC"></div></div>
      <div class="card" id="cNotif" style="margin-top:14px"></div>
      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">🛟 Relatar um problema</h2><p class="mut" style="margin-top:0">Algo não funcionou? Conte o que aconteceu. Vai para a equipe da sua igreja e para o suporte do app.</p>
        <textarea id="rpTxt" maxlength="480" style="min-height:70px" placeholder="Ex.: Ao registrar a presença da célula, o botão não salva."></textarea><p class="erro" id="rpErro"></p><button class="btn" id="rpEnviar">Enviar</button> <span class="okmsg" id="rpOk"></span></div>
      <p class="mut" style="text-align:center;font-size:12px;margin-top:18px">Gideão · versão ${esc(BS.VERSAO)}</p>
      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">Trocar senha</h2>
        <form id="fSenha"><label for="s1">Nova senha (mínimo 6 caracteres)</label><input id="s1" type="password" minlength="6" autocomplete="new-password" required>
        <label for="s2">Repita a nova senha</label><input id="s2" type="password" minlength="6" autocomplete="new-password" required>
        <p class="erro" id="sErro"></p><p class="okmsg" id="sOk"></p><button class="btn pri">Salvar nova senha</button></form></div>`;
    ligarFoto(); cartaoNotificacoes(); meusDados(); meusCarros(); privacidade();
    $('rpEnviar').onclick = async () => { const t = $('rpTxt').value.trim(); $('rpErro').textContent = ''; if (t.length < 5) return ($('rpErro').textContent = 'Descreva o problema em poucas palavras.');
      $('rpEnviar').disabled = true; const r = await BS.registrarErro('relato', t, ''); $('rpEnviar').disabled = false;
      if (r && r.error) return ($('rpErro').textContent = 'Não foi possível enviar agora.'); $('rpTxt').value = ''; $('rpOk').textContent = 'Recebido, obrigado! 🙏'; };
    $('cfMenos').onclick = () => mudarFonte(-1); $('cfMais').onclick = () => mudarFonte(1);
    $('cfTema').querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { BS.mudarTema(b.dataset.tema); $('cfTema').querySelectorAll('[data-tema]').forEach(x => x.classList.toggle('pri', x === b)); });
    $('cLembrar').onchange = async e => {
      setLembrar(e.target.checked);
      const { data: { session } } = await sb.auth.getSession();
      if (session) await sb.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    };
    $('fSenha').onsubmit = async e => {
      e.preventDefault(); $('sErro').textContent = ''; $('sOk').textContent = '';
      if ($('s1').value.length < 6) return ($('sErro').textContent = 'A senha precisa ter pelo menos 6 caracteres.');
      if ($('s1').value !== $('s2').value) return ($('sErro').textContent = 'As senhas não são iguais.');
      const { error } = await sb.auth.updateUser({ password: $('s1').value });
      if (error) return ($('sErro').textContent = 'Não foi possível trocar a senha: ' + error.message);
      e.target.reset(); $('sOk').textContent = 'Senha alterada ✓';
    };
  }

  // 1.82 · LGPD: baixar os próprios dados e pedir a exclusão da conta (7 dias para desistir)
  async function privacidade() {
    const box = $('cLgpdC'); if (!box) return;
    const { data: st, error } = await sb.rpc('lgpd_status'); if (!box.isConnected) return;
    if (error) { $('cLgpd').classList.add('oculto'); return; }
    const ped = st && st.pedido, dia = ped ? new Date(ped.executar_em).toLocaleDateString('pt-BR') : '';
    box.innerHTML = `<p class="mut" style="margin-top:0">Você pode baixar tudo o que o Gideão guarda sobre você. <a href="termos.html" target="_blank" rel="noopener">Termos e privacidade</a></p>
      <div class="linha-acoes"><button class="btn" id="lgJson">Baixar meus dados (arquivo)</button><button class="btn" id="lgVer">Ver para ler ou imprimir</button></div>
      ${ped ? `<div class="lgpd-aviso"><b>Sua conta será excluída em ${esc(dia)}.</b><span>Até lá, você pode desistir. Depois disso, os dados pessoais são apagados e não dá para recuperar.</span>
        <button class="btn pri" id="lgCancelar">Desistir da exclusão</button></div>`
      : `<p style="margin:16px 0 4px"><b>Excluir minha conta</b></p><p class="mut" style="margin-top:0">Seus dados pessoais são apagados 7 dias depois do pedido. O que a igreja precisa guardar (como dízimos já registrados) fica, mas sem o seu nome.</p>
        ${st && st.bloqueio ? `<p class="mut">${esc(st.bloqueio)}</p>` : '<button class="btn exc" id="lgExcluir">Pedir exclusão da conta</button>'}`}
      <p class="erro" id="lgErro"></p>`;
    const erro = t => { const e = $('lgErro'); if (e) e.textContent = t; };
    const ler = async () => {
      const [{ data, error: e }, sd] = await Promise.all([sb.rpc('lgpd_meus_dados'), sb.rpc('sec_meus')]);
      if (e) { erro('Não foi possível juntar os dados agora: ' + BS.erroTx(e.message)); return null; }
      // 1.85 · documentos da secretaria (SQL 68/69): sem código do QR, que é a "chave" do documento
      if (data && !sd.error && sd.data) { const x = sd.data, sem = o => { const { codigo, foto, ...r } = o || {}; return r; };
        data.dados = data.dados || {};
        data.dados.documentos_da_secretaria = [...(x.registros || []).map(r => ({ documento: r.tipo, ...sem(r) })), ...(x.cartas || []).map(r => ({ documento: 'carta de transferência', ...sem(r) })),
          ...(x.carteira ? [{ documento: 'carteira de membro', ...sem(x.carteira) }] : []), ...(x.credencial ? [{ documento: 'credencial de ministro', ...sem(x.credencial) }] : [])]; }
      return data;
    };
    $('lgJson').onclick = async () => {
      erro(''); const b = $('lgJson'); b.disabled = true; const d = await ler(); b.disabled = false; if (!d) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
      a.download = 'meus-dados-gideao-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    $('lgVer').onclick = async () => {
      erro(''); const w = window.open('', '_blank'); if (!w) return BS.alerta('Libere as janelas (pop-up) para ver os dados.');
      w.document.write('<p style="font:16px system-ui;margin:28px">Juntando os seus dados…</p>');
      const d = await ler(); if (!d) { w.close(); return; }
      w.document.open(); w.document.write(lgpdPagina(d)); w.document.close();
      const bp = w.document.querySelector('.bt'); if (bp) bp.addEventListener('click', () => w.print()); // sem onclick (CSP)
    };
    if ($('lgExcluir')) $('lgExcluir').onclick = async () => {
      if (!await BS.excluir('Excluir a sua conta?', 'Daqui a 7 dias, seu login, cadastro, anotações, leituras, contribuições e o resto dos seus dados pessoais são apagados. Até lá, dá para desistir aqui. Se quiser, baixe os seus dados antes.',
        { sim: 'Pedir exclusão', marcar: 'Entendo que, depois de 7 dias, não dá para recuperar' })) return;
      const { error: e } = await sb.rpc('lgpd_pedir_exclusao'); if (e) return erro(BS.erroTx(e.message));
      BS.aviso('Pedido registrado. Você tem 7 dias para desistir.'); privacidade();
    };
    if ($('lgCancelar')) $('lgCancelar').onclick = async () => {
      const { error: e } = await sb.rpc('lgpd_cancelar'); if (e) return erro(BS.erroTx(e.message));
      BS.aviso('Pronto, sua conta não será excluída.'); privacidade();
    };
  }
  function lgpdPagina(d) {
    const rot = k => k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
    const val = v => v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    const tab = lista => {
      if (!Array.isArray(lista)) return `<p>${esc(val(lista))}</p>`;
      if (!lista.length) return '<p class="v">Nada guardado.</p>';
      const cols = [...new Set(lista.flatMap(o => Object.keys(o || {})))];
      return `<table><tr>${cols.map(c => `<th>${esc(rot(c))}</th>`).join('')}</tr>${lista.map(o => `<tr>${cols.map(c => `<td>${esc(val(o[c]))}</td>`).join('')}</tr>`).join('')}</table>`;
    };
    const secs = Object.entries(d.dados || {}).map(([k, v]) => `<h2>${esc(rot(k))}</h2>${tab(v)}`).join('');
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Meus dados no Gideão</title><style>body{font:14px/1.45 system-ui,sans-serif;color:#17233E;margin:28px}h1{font-size:22px;margin:0}h2{font-size:16px;margin:22px 0 6px;border-bottom:1px solid #ccd3e0;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #e3e8f0;padding:4px 6px;text-align:left;vertical-align:top;word-break:break-word}th{background:#f4f6fb}.v{color:#6B778E}.bt{margin:12px 0;padding:8px 16px;font:inherit;cursor:pointer}@media print{.bt{display:none}}</style></head>
      <body><h1>Meus dados no Gideão</h1><p class="v">Gerado em ${esc(new Date(d.gerado_em).toLocaleString('pt-BR'))}. ${esc(d.sobre || '')}</p><button class="bt">Imprimir ou salvar em PDF</button>${secs}</body></html>`;
  }
  async function meusCarros() {
    const box = $('cCarrosC'); if (!box) return;
    const { data, error } = await sb.from('membro_placas').select('id,placa,descricao').order('criado_em'); if (error || !box.isConnected) return;
    $('cCarros').classList.remove('oculto');
    box.innerHTML = `${(data || []).map(c => `<div class="item" style="cursor:default"><b style="flex:1;white-space:nowrap">${esc(c.placa.slice(0, 3) + '-' + c.placa.slice(3))}</b><span class="mut" style="flex:2">${esc(c.descricao || '')}</span><button class="btn peq" data-delcar="${c.id}">Remover</button></div>`).join('')}
      <form id="fCar" class="grade" style="align-items:end;margin-top:8px"><div><label for="carP">Placa</label><input id="carP" maxlength="8" placeholder="ABC1D23" style="text-transform:uppercase" required></div>
      <div><label for="carD">Carro <span class="mut">(opcional)</span></label><input id="carD" maxlength="40" placeholder="Ex.: Gol prata"></div><div><button class="btn pri" style="width:100%">Adicionar</button></div></form><p class="erro" id="carErro"></p>`;
    box.querySelectorAll('[data-delcar]').forEach(b => b.onclick = async () => { await sb.from('membro_placas').delete().eq('id', b.dataset.delcar); meusCarros(); });
    $('fCar').onsubmit = async e => { e.preventDefault(); const pl = $('carP').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(pl)) return ($('carErro').textContent = 'Placa inválida. Ex.: ABC1D23 ou ABC1234.');
      const { error: er } = await sb.from('membro_placas').insert({ placa: pl, descricao: $('carD').value.trim() || null });
      if (er) return ($('carErro').textContent = /duplicate|unique/i.test(er.message) ? 'Esta placa já está cadastrada.' : er.message); meusCarros(); };
  }
  async function meusDados() {
    const box = $('cDadosC'); if (!box) return;
    const [{ data, error }, er] = await Promise.all([sb.rpc('meu_perfil'), sb.from('recuperacao_email').select('email').maybeSingle()]); if (!box.isConnected) return;
    const emailRec = er.error ? null : (er.data || {}).email || '';
    if (error) { box.innerHTML = '<p class="mut">Disponível em breve.</p>'; return; }
    const p = (data || [])[0] || {};
    box.innerHTML = `${emailRec === null ? '' : `<label for="dEmail">E-mail para recuperar a senha <span class="mut">(opcional)</span></label><input id="dEmail" type="email" autocomplete="email" maxlength="120" placeholder="voce@exemplo.com" value="${esc(emailRec)}"><p class="mut" style="font-size:13px;margin:4px 0 10px">Só serve para mandar o link de "Esqueci minha senha". A igreja não usa esse e-mail.</p>`}${camposAniv(p)}
      <label class="perm" style="margin-top:12px"><input type="checkbox" id="dOculto" ${p.aniv_oculto ? 'checked' : ''}><span>Não mostrar meu aniversário para os líderes</span></label>
      <label class="perm"><input type="checkbox" id="dZap" ${p.aceita_whatsapp ? 'checked' : ''}><span>Aceito receber mensagens da igreja pelo WhatsApp</span></label>
      <p class="mut" style="font-size:13px">${p.lgpd_aceite_em ? 'Termos aceitos em ' + new Date(p.lgpd_aceite_em).toLocaleDateString('pt-BR') + ' · ' : ''}<a href="termos.html" target="_blank" rel="noopener">Termos e privacidade</a></p>
      <p class="erro" id="dErro"></p><button class="btn pri" id="dSalvar">Salvar meus dados</button> <span class="okmsg" id="dOk"></span>`;
    $('dSalvar').onclick = async () => {
      $('dErro').textContent = ''; $('dOk').textContent = ''; const an = lerAniv(), ea = validaAniv(an); if (ea) return ($('dErro').textContent = ea);
      const { error: e2 } = await sb.rpc('salvar_meu_perfil', { ...an, p_oculto: $('dOculto').checked, p_whatsapp: $('dZap').checked });
      if (e2) return ($('dErro').textContent = e2.message);
      if ($('dEmail')) { const em = $('dEmail').value.trim().toLowerCase();
        if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return ($('dErro').textContent = 'E-mail inválido.');
        const r3 = em ? await sb.from('recuperacao_email').upsert({ user_id: uid, email: em }) : await sb.from('recuperacao_email').delete().eq('user_id', uid);
        if (r3.error) return ($('dErro').textContent = r3.error.message); }
      $('dOk').textContent = 'Salvo ✓';
    };
  }

  let indiceBusca = null;
  // Explorar: mesma lógica da Bíblia (referência abre o versículo, palavra pelo começo, acentos ignorados),
  // resultados por relevância com trecho destacado, glossário e busca na Bíblia inteira.
  function explorar() {
    indiceBusca ||= Object.entries(C.paginas).map(([s, p]) => [s, p, semAcento(p.titulo), semAcento((p.aliases || []).join(' | ')), semAcento(p.md)]);
    const grupos = [['pergunta', '❓ Perguntas'], ['pessoa', '👤 Pessoas'], ['tema', '🧵 Temas'], ['lugar', '📍 Lugares'], ['estudo', '✝️ Estudos sobre Jesus']];
    const ROT = { pergunta: '❓ Pergunta', pessoa: '👤 Pessoa', tema: '🧵 Tema', lugar: '📍 Lugar', estudo: '✝️ Jesus' };
    app.innerHTML = `<h1 class="tit-tela">Explorar</h1>
      <div class="busca"><input id="q" type="search" placeholder="Busque um assunto, pessoa, lugar ou referência (Rm 8:28)" autocomplete="off"></div>
      <div id="res"></div>`;
    const B = window.BS_BIBLIA, item = ([s, p]) => `<a class="item ${lidos.has(s) ? 'lido' : ''}" href="#p-${s}"><span class="dot">${lidos.has(s) ? '✓' : '•'}</span><span>${esc(p.titulo)}</span></a>`;
    const escRe = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const marcar = (txt, termos) => { let x = esc(txt); termos.forEach(w => { const re = new RegExp('(^|[^\\p{L}\\d])(' + escRe(w).split('').map(ch => ({ a: '[aáàâã]', e: '[eéê]', i: '[ií]', o: '[oóôõ]', u: '[uúü]', c: '[cç]' })[ch] || ch).join('') + ')', 'giu'); x = x.replace(re, '$1<mark>$2</mark>'); }); return x; };
    const limpo = md => md.replace(/\*\*Ligações rápidas\*\*[\s\S]*?\n---/, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => b || a).replace(/[#*_>|`]/g, ' ').replace(/\s+/g, ' ');
    function trecho(p, termos) {
      const t = limpo(p.md), tl = semAcento(t), re = new RegExp('(^|[^a-z0-9])' + escRe(termos[0])), m = re.exec(tl);
      if (!m) return '';
      const i = Math.max(0, m.index - 60), f = Math.min(t.length, m.index + 140);
      return (i ? '…' : '') + marcar(t.slice(i, f).trim(), termos) + (f < t.length ? '…' : '');
    }
    const render = () => {
      const bruto = $('q').value, q = semAcento(bruto).trim();
      if (!q) {
        $('res').innerHTML = grupos.map(([tipo, rot]) => { const its = indiceBusca.filter(([, p]) => p.tipo === tipo).sort((a, b) => a[1].titulo.localeCompare(b[1].titulo, 'pt'));
          return its.length ? `<h2>${rot} <span class="mut">(${its.length})</span></h2><div class="lista">${its.map(item).join('')}</div>` : ''; }).join('');
        return;
      }
      let h = '';
      const ref = (B.linkar(esc(expandirAbrev(bruto))).match(/data-r="([^"]+)"/) || [])[1];
      if (ref) { const [cod, c, v1, v2] = ref.split('.'); h += `<button type="button" class="res-acao" data-abrir="${ref}">📖 Abrir ${esc(B.nomeCap(cod + '.' + c))}${+v1 ? ':' + v1 + (+v2 && v2 !== v1 ? '-' + v2 : '') : ''}</button>`; }
      const todos = q.split(/[^a-z0-9]+/).filter(Boolean), longos = todos.filter(w => w.length > 2), termos = longos.length ? longos : todos;
      const testa = w => new RegExp('(^|[^a-z0-9])' + escRe(w));
      // glossário: palavra antiga ou difícil
      const glo = (window.BS_GLOSSARIO || []).filter(g => g.f.some(f => semAcento(f) === q || (q.length >= 4 && semAcento(f).startsWith(q)))).slice(0, 2);
      h += glo.map(g => `<div class="card res-glo"><small class="mut">📘 Significado</small><b>${esc(g.t)}</b><p style="margin:4px 0">${esc(g.d)}</p><small>${B.linkar(esc(g.r))}</small></div>`).join('');
      // estudos por relevância
      const res = termos.length && !(ref && !longos.length) ? indiceBusca.map(([s, p, tt, al, md]) => {
        const tudo = tt + ' ' + al + ' ' + md; if (!termos.every(w => testa(w).test(tudo))) return null;
        let pt = 0;
        if (tt === q) pt += 1000; else if (tt.startsWith(q)) pt += 400;
        termos.forEach(w => { const re = testa(w); if (re.test(tt)) pt += 200; if (re.test(al)) pt += 150; pt += Math.min(40, (md.match(new RegExp('(^|[^a-z0-9])' + escRe(w), 'g')) || []).length * 4); });
        if (p.tipo === 'pergunta' && !/^(o|a|os|as|qual|quais|como|por|quem|onde|quando|jesus|o que)\b/.test(q)) pt -= 5;
        return [s, p, pt];
      }).filter(Boolean).sort((a, b) => b[2] - a[2]) : [];
      if (res.length) h += `<p class="res-tot">${res.length} ${res.length === 1 ? 'estudo encontrado' : 'estudos encontrados'}</p><div class="res-lista">${res.slice(0, 40).map(([s, p]) => `<a class="res-est ${lidos.has(s) ? 'lido' : ''}" href="#p-${s}"><small>${ROT[p.tipo] || ''}${lidos.has(s) ? ' · ✓ lido' : ''}</small><b>${marcar(p.titulo, termos)}</b><span>${trecho(p, termos)}</span></a>`).join('')}</div>${res.length > 40 ? '<p class="mut sm">Mostrando os 40 mais relevantes. Use mais palavras para refinar.</p>' : ''}`;
      else if (!ref && !glo.length) h += '<p class="mut">Nenhum estudo com essa palavra.</p>';
      if (q.length >= 3 && !ref) h = `<button type="button" class="res-acao" data-biblia="1">🔎 Procurar “${esc(bruto.trim())}” em toda a Bíblia</button>` + h;
      $('res').innerHTML = h;
      const ab = $('res').querySelector('[data-abrir]'); if (ab) ab.onclick = () => { const [cod, c, v1, v2] = ab.dataset.abrir.split('.'); B.abrir(cod, +c, +v1 || 0, +v2 || 0); };
      const bb = $('res').querySelector('[data-biblia]'); if (bb) bb.onclick = () => { buscaPendente = bruto.trim(); location.hash = '#biblia'; };
    };
    let t; $('q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 120); });
    render(); $('q').focus();
  }


  init();
})();
