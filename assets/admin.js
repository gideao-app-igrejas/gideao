// Painel do administrador: membros, convites, progresso e mensagens de WhatsApp
(function () {
  const { sb, esc, telefoneLimpo, telefoneFormatado, diasDesde, quando, carregarConteudo } = BS;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  let C, eu, membros = [], modelos = [], filtro = { q: '', tipo: 'todos', cel: '', uni: '' }, souSuper = false, souAdmin = false, perms = new Set(), aba = new URLSearchParams(location.search).get('aba') || 'inicio';
  const BASE = new URL('./', location.href).href; // 1.72.1: vale com e sem .html no endereço (Cloudflare)
  const linkConvite = tok => BASE + 'index.html?convite=' + tok;
  // api.whatsapp.com/send (e não wa.me): o redirecionamento do wa.me estraga emojis no WhatsApp do computador
  const zap = (tel, txt) => tel ? 'https://api.whatsapp.com/send?phone=' + tel + '&text=' + encodeURIComponent(txt) : '#sem-whatsapp';
  // 1.51: cadastro sem WhatsApp não abre link quebrado
  document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('a[href="#sem-whatsapp"]'); if (!a) return; ev.preventDefault(); ev.stopPropagation(); BS.alerta('Esta pessoa não tem WhatsApp cadastrado. Abra o cadastro dela e coloque o número.'); }, true);
  let nomeIgreja = '';
  // cargos (diácono, obreiro…): lista da igreja e quem tem cada um
  let cargos = [], mcargos = [];
  const porCargo = id => mcargos.filter(x => x.cargo_id === id).map(x => x.membro_id);
  const cargosDe = mid => mcargos.filter(x => x.membro_id === mid).map(x => cargos.find(c => c.id === x.cargo_id)).filter(Boolean);
  const nomeCargo = id => (cargos.find(c => c.id === id) || {}).nome || 'cargo';
  const nomeMembro = id => ((membros || []).find(m => m.membro_id === id) || {}).nome || 'pessoa';
  async function carregarCargos() {
    const [c, mc] = await Promise.all([sb.from('cargos').select('*').order('ordem').order('nome'), BS.todos(() => sb.from('membro_cargos').select('membro_id,cargo_id,desde').order('membro_id').order('cargo_id'))]);
    cargos = c.error ? [] : c.data || []; mcargos = mc.error ? [] : mc.data || [];
  }

  $('btSair').onclick = async () => {
    try { const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration(); const sub = reg && reg.pushManager && await reg.pushManager.getSubscription();
      if (sub) await sb.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); } catch (e) {}
    await sb.auth.signOut(); location.href = 'index.html'; };

  // Módulos que o admin pode liberar para cada líder (mesma lista do banco: 12_igreja.sql)
  const MODULOS = [
    ['membros', 'Membros', 'Ver a lista e o progresso, cadastrar membros, gerar link de convite e mandar mensagens.', true],
    ['avisos', 'Recados para a igreja toda', 'Mandar recados para todos os membros (os próprios liderados todo líder já pode).', true], ['agenda', 'Agenda', 'Cultos e programações.', true],
    ['oracao', 'Pedidos de oração (mural)', 'Aprovar e cuidar dos pedidos do mural. Os protegidos só o líder lê.', true], ['testemunhos', 'Testemunhos', 'Aprovar e publicar testemunhos.', true],
    ['celulas', 'Todas as células', 'Criar células, escolher líderes e acompanhar todas (o líder de célula já cuida da sua sem precisar disto).', true], ['discipulado', 'Todo o discipulado e a integração', 'Formar duplas de discipulado, ver todas e definir as etapas da integração (cada líder já cuida dos seus).', true],
    ['eventos', 'Eventos e inscrições', 'Criar formulários de inscrição por link (Encontro com Deus, conferências…), ver inscritos, crachás e check-in.', true], ['eventos_caixa', 'Caixa dos eventos', 'Pagamentos, parcelas e despesas.'],
    ['eventos_saude', 'Saúde nos eventos', 'Ver fichas médicas e alergias dos inscritos.', true], ['infantil', 'Ministério Infantil', 'Crianças, turmas, cronograma dos cultos e check-in pelo QR (Modo sala).', true], ['biblioteca', 'Biblioteca', 'Organizar os links de pregações, livros e estudos da igreja.', true], ['checkin', 'Check-in', 'Recepção dos eventos.'],
    ['departamentos', 'Departamentos e escala', 'Departamentos, cultos fixos e escala de serviço.'], ['financeiro', 'Financeiro', 'Entradas e saídas da igreja.'], ['relatorios', 'Relatórios', 'Números e acompanhamento.']
  ];
  const nomeModulo = k => (MODULOS.find(m => m[0] === k) || [k, k])[1];
  // funções no culto: valem para qualquer perfil (membro, líder, admin)
  const FUNCOES = [['midia', '📺 Mídia', 'Vê a Central ao vivo com os avisos do Kids, do estacionamento e da liderança, e busca placas.'],
    ['estacionamento', '🚗 Estacionamento', 'Manda avisos para a mídia e busca o dono do carro pela placa.'], ['kids', '🧸 Equipe do Kids', 'Manda avisos do Kids para a mídia.']];
  let funcoes = new Set();
  // 1.41 · perfis que se somam + permissões (padrão do perfil, tiradas e extras) · espelha o 35_perfis_permissoes.sql
  let PF = new Set(), acessoIni = null;
  const PERFIS = [['lider', '🧭 Líder', 'Sua célula, seus liderados e discipulado.'], ['pastor', '⛪ Pastor', 'Visão pastoral da unidade dele.'],
    ['kids', '🧸 Voluntário do Kids', 'Sala, leitor de QR e chamar responsável.'], ['midia', '📺 Mídia', 'Central ao vivo durante o culto.'], ['presidente', '👑 Presidente', 'Recebe os 🆘 e os encaminhamentos. Vê a igreja toda.'], ['tesoureiro', '💰 Tesoureiro', 'Lança no Financeiro (onde as permissões valem).'], ['secretario', '📋 Secretário(a)', 'Certificados, cartas de transferência e carteirinhas (onde as permissões valem).'], ['admin', '🛡️ Admin', 'Pode tudo na igreja.']];
  const NOME_PERFIL = { lider: 'Líder', pastor: 'Pastor', kids: 'Kids', midia: 'Mídia', presidente: 'Pastor presidente', tesoureiro: 'Tesoureiro', secretario: 'Secretaria', admin: 'Admin' };
  let nomePres = 'Pastor presidente'; // 1.45: cada igreja chama de um jeito (Bispo, Apóstolo…)
  const MINIST = ['lider', 'pastor', 'presidente', 'kids', 'midia']; // perfis que podem ser donos de permissões extras
  const PERMS = [['Pessoas', [['membros', 'Membros', 'Lista, cadastro e convites.'], ['celulas', 'Todas as células', 'Criar células e escolher líderes.'], ['discipulado', 'Discipulado e integração', 'Duplas e etapas da integração.']]],
    ['Comunicação', [['avisos', 'Recados para a igreja toda', ''], ['agenda', 'Agenda', 'Cultos e programações.'], ['oracao', 'Pedidos de oração (mural)', ''], ['testemunhos', 'Testemunhos', ''], ['biblioteca', 'Biblioteca', '']]],
    ['Cuidado', [['cuidado_pastoral', '💛 Cuidado pastoral', 'Recebe os pedidos protegidos e os 🆘 (cifrados). Vale só com esta marcação, até para o admin.']]],
    ['Culto', [['sala_kids', 'Sala do Kids (leitor de QR)', 'Entrada, saída e chamar responsável.'], ['infantil', 'Gestão do Infantil', 'Crianças, turmas e cronograma.'], ['central', 'Central ao vivo', 'Ver os avisos na tela da mídia.'], ['estacionamento', '🚗 Estacionamento', 'Avisar a mídia e buscar placa.']]],
    ['Eventos', [['eventos', 'Eventos e inscrições', ''], ['checkin', 'Check-in dos eventos', ''], ['eventos_caixa', 'Caixa dos eventos', ''], ['eventos_saude', 'Saúde nos eventos', 'Fichas médicas.']]],
    ['Escala', [['departamentos', 'Departamentos e escala', 'Departamentos, cultos fixos e escala de serviço (na unidade dela).']]],
    ['Financeiro', [['fin_contar', 'Contar a oferta do culto', 'Diáconos e voluntários: fazem a contagem do culto e são testemunhas. Não veem saldos nem lançamentos.'], ['fin_ver', 'Ver o financeiro', 'Conselho Fiscal e contadora: lançamentos, saldos, relatórios e exportação.'], ['fin_lancar', 'Lançar no financeiro', 'Tesoureiro: lançar e estornar (na unidade dele).'],
      ['fin_gerir', 'Gerir o financeiro', 'Tesoureiro geral: plano de contas, caixas e bancos, fundos, folha e fechamento do mês.'],
      ['fin_folha', 'Folha (pastores e autônomos)', 'Contadora: vê quanto cada pessoa recebe, cadastra e monta a folha. Para lançar e pagar, precisa também de Lançar no financeiro.']]],
    ['Secretaria', [['secretaria', 'Secretaria', 'Certificados de batismo, apresentação e cursos, cartas de transferência e carteirinhas (na unidade dela).']]],
    ['Inventário', [['inventario', 'Inventário (patrimônio)', 'Itens, setores, empréstimos e etiquetas (na unidade dela). Vê os valores. O responsável de um setor não precisa desta marcação.']]],
    ['Em breve', [['relatorios', 'Relatórios', 'Números e acompanhamento.']]]];
  const PADRAO = { pastor: ['membros', 'discipulado', 'oracao', 'testemunhos', 'cuidado_pastoral', 'avisos'], presidente: ['membros', 'celulas', 'discipulado', 'oracao', 'testemunhos', 'cuidado_pastoral', 'avisos', 'fin_ver'], kids: ['sala_kids'], midia: ['central'], tesoureiro: ['fin_lancar'], secretario: ['secretaria'] };
  // 1.44 · rótulo do topo a partir dos perfis (ex.: Líder/Kids)
  const rotuloPerfis = () => [PF.has('presidente') && nomePres, PF.has('lider') && 'Líder', PF.has('pastor') && 'Pastor', (PF.has('kids') || funcoes.has('kids')) && 'Kids',
    (PF.has('midia') || funcoes.has('midia')) && 'Mídia', funcoes.has('estacionamento') && !funcoes.has('midia') && 'Estacionamento', PF.has('tesoureiro') && 'Tesoureiro', PF.has('secretario') && 'Secretaria', ...minLid().map(x => x.nome.replace(/^Minist[eé]rio (de |da |do )?/i, ''))].filter(Boolean).join('/');
  const nomePerm = k => ((PERMS.flatMap(g => g[1]).find(x => x[0] === k) || [k, nomeModulo(k)])[1]).replace(/^\S+\s(?=[A-Z])/u, '');

  // ---------- modal ----------
  function abrirModal(html) { $('modalCorpo').innerHTML = html; $('modal').classList.remove('oculto'); }
  function fecharModal() { $('modal').classList.add('oculto'); }
  $('modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.dataset.fechar !== undefined) fecharModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal(); });

  // ---------- planos da igreja (criados pelo pastor/admin) ----------
  let planosAdm = [], plEdit = null;
  const nomeIt = it => it.t === 'l' ? (BS.ytId(it.v) ? '🎬 ' : '🔗 ') + (it.n || it.v) : it.t === 'x' ? '📄 ' + (it.n || 'Leitura') : it.t === 'p' ? (C.paginas[it.v] ? '📄 ' + C.paginas[it.v].titulo : '⚠️ página removida') : '📖 ' + BS_BIBLIA.nomeCap(it.v);
  async function telaPlanos() {
    const box = $('planosAdm');
    const { data, error } = await sb.from('planos').select('*').order('criado_em');
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar os planos: ${esc(error.message)}. Rode o arquivo supabase/05_planos.sql no Supabase.</p>`; return; }
    planosAdm = data || [];
    if (plEdit) return formPlano(box);
    box.innerHTML = `${BS.cab('layers', 'Planos da igreja', 'Leituras criadas para a sua igreja')}
      <p class="mut">Crie planos com os estudos do app e capítulos da Bíblia. O app divide a leitura pelos dias. Os planos publicados aparecem para todos os membros em "Planos". Os planos automáticos (Bíblia em ordem, Bíblia inteira, Novo Testamento…) já aparecem sozinhos.</p>
      <p class="linha-acoes"><button class="btn pri" id="plNovo">+ Novo plano</button><button class="btn" id="plPdf">📄 Criar de PDF ou texto</button></p>
      <div class="lista">${planosAdm.map(p => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(p.titulo)}</b><br><span class="mut">${(p.itens || []).length} leituras · ${p.dias} dias</span></span>
        <span class="pill ${p.publicado ? 'ok' : 'pend'}">${p.publicado ? 'publicado' : 'rascunho'}</span>
        <button class="btn peq" data-ed="${p.id}">Editar</button></div>`).join('') || '<p class="mut">Nenhum plano criado ainda.</p>'}</div>`;
    $('plPdf').onclick = planoDeTexto;
    $('plNovo').onclick = () => { plEdit = { titulo: '', descricao: '', dias: 30, itens: [], publicado: false }; formPlano(box); };
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { plEdit = JSON.parse(JSON.stringify(planosAdm.find(p => p.id === b.dataset.ed))); formPlano(box); });
  }
  function formPlano(box) {
    const P = plEdit;
    const opcoes = (C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(s => `<option value="${esc(s)}">${esc(C.paginas[s].titulo)}</option>`).join('')}</optgroup>`).join('');
    box.innerHTML = `<p><button class="btn peq" id="plVoltar">← Planos</button></p>
      <div class="card"><h2 style="margin-top:0">${P.id ? 'Editar plano' : 'Novo plano'}</h2>
        <label for="plT">Título</label><input id="plT" maxlength="120" value="${esc(P.titulo)}" placeholder="Ex.: 21 dias de oração">
        <label for="plD">Descrição</label><textarea id="plD" maxlength="1000" style="min-height:70px">${esc(P.descricao)}</textarea>
        <label for="plDias">Duração (dias)</label><input id="plDias" type="number" min="1" max="730" value="${P.dias}" style="max-width:160px">
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="plPub" ${P.publicado ? 'checked' : ''} style="width:22px;height:22px"> Publicado (os membros veem)</label>
      </div>
      <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Leituras (${P.itens.length})</h3>
        <label for="plPag">Adicionar um estudo do app</label>
        <div class="linha-acoes"><select id="plPag" style="flex:1">${opcoes}</select><button class="btn" id="plAddPag">Adicionar</button></div>
        <label for="plRef">Adicionar capítulos da Bíblia</label>
        <div class="linha-acoes"><input id="plRef" placeholder="Ex.: João 3; Salmos 1-10; Rute" style="flex:1"><button class="btn" id="plAddRef">Adicionar</button></div>
        <div class="estado" id="plRefEst"></div>
        <label for="plLkU">Adicionar vídeo ou link (pregação do YouTube, leitura em site oficial…)</label>
        <div class="linha-acoes"><input id="plLkU" inputmode="url" placeholder="https://…" style="flex:2"><input id="plLkT" placeholder="Título" maxlength="160" style="flex:2"><button class="btn" id="plAddLk">Adicionar</button></div>
        <div class="lista" style="margin-top:10px">${P.itens.map((it, i) => `<div class="item" style="cursor:default"><span class="dot">${i + 1}</span><span style="flex:1">${esc(nomeIt(it))}</span>
          <button class="btn peq" data-up="${i}" aria-label="Subir">↑</button><button class="btn peq" data-dn="${i}" aria-label="Descer">↓</button><button class="btn peq" data-rm="${i}" aria-label="Remover">✕</button></div>`).join('')}</div>
        ${P.itens.length ? `<p class="mut">≈ ${Math.max(1, Math.ceil(P.itens.length / (P.dias || 1)))} leitura(s) por dia.</p>` : ''}
      </div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri" id="plSalvar">Salvar</button>${P.id ? '<button class="btn" id="plExcluir">Excluir plano</button>' : ''}</div>`;
    const ler = () => { P.titulo = $('plT').value.trim(); P.descricao = $('plD').value.trim(); P.dias = Math.min(730, Math.max(1, +$('plDias').value || 30)); P.publicado = $('plPub').checked; };
    const redesenhar = () => { ler(); formPlano(box); };
    $('plVoltar').onclick = () => { plEdit = null; telaPlanos(); };
    $('plAddPag').onclick = () => { P.itens.push({ t: 'p', v: $('plPag').value }); redesenhar(); };
    $('plAddRef').onclick = () => {
      const r = BS_BIBLIA.capitulos($('plRef').value);
      const msg = r.erros.length ? 'Não entendi: ' + r.erros.join('; ') + '. Use o nome completo do livro, como "1 Coríntios 13".' : '';
      if (!r.caps.length) { $('plRefEst').textContent = msg; return; }
      r.caps.forEach(v => P.itens.push({ t: 'c', v })); redesenhar(); if (msg) $('plRefEst').textContent = msg;
    };
    $('plAddLk').onclick = () => { const u = $('plLkU').value.trim(), t = $('plLkT').value.trim(); if (!BS.urlOk(u)) return ($('plRefEst').textContent = 'Link inválido: use o endereço completo começando com https://');
      P.itens.push({ t: 'l', v: u, n: (t || BS.dominio(u)).slice(0, 160) }); redesenhar(); };
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { P.itens.splice(+b.dataset.rm, 1); redesenhar(); });
    box.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) [P.itens[i - 1], P.itens[i]] = [P.itens[i], P.itens[i - 1]]; redesenhar(); });
    box.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < P.itens.length - 1) [P.itens[i + 1], P.itens[i]] = [P.itens[i], P.itens[i + 1]]; redesenhar(); });
    $('plSalvar').onclick = async () => {
      ler();
      if (P.titulo.length < 2) return BS.alerta('Dê um título ao plano.');
      if (!P.itens.length) return BS.alerta('Adicione pelo menos uma leitura.');
      const rec = { igreja_id: eu.igreja_id, titulo: P.titulo, descricao: P.descricao, dias: P.dias, itens: P.itens, publicado: P.publicado, atualizado_em: new Date().toISOString() };
      const { error } = P.id ? await sb.from('planos').update(rec).eq('id', P.id) : await sb.from('planos').insert(rec);
      if (error) return BS.alerta('Não foi possível salvar: ' + error.message);
      plEdit = null; alertaRapido('Plano salvo ✓'); telaPlanos();
    };
    if ($('plExcluir')) $('plExcluir').onclick = async () => {
      if (!await BS.excluir('Excluir este plano?', 'Quem estiver seguindo deixa de vê-lo.', { sim: 'Excluir plano' })) return;
      const { error } = await sb.from('planos').delete().eq('id', P.id);
      if (error) return BS.alerta('Não foi possível excluir: ' + error.message);
      plEdit = null; telaPlanos();
    };
  }

  // ---------- planos do app (só o dono da plataforma): ocultar, editar, incluir estudos, criar ----------
  let appEdit = null;
  const GRUPO_APP = [['app', 'Criados por você (aparecem como "Planos recomendados")'], ['jornada', 'Jornadas por tema'], ['estudo', 'A Bíblia em ordem'], ['leitura', 'Leitura da Bíblia'], ['trilha', 'Uma trilha por vez']];
  const ritmoTxtA = d => d === 7 ? '1 semana' : d % 7 === 0 ? (d / 7) + ' semanas' : d + ' dias';
  async function salvarCfgApp(cfg) {
    const { error } = await sb.from('conteudo_config').upsert({ chave: 'planos_app', valor: JSON.stringify(cfg) });
    if (error) { BS.alerta('Não foi possível salvar: ' + error.message); return false; }
    try { C = await carregarConteudo(true); } catch (e) { C.planosApp = JSON.stringify(cfg); }
    return true;
  }
  function telaPlanosApp() {
    const box = $('planosApp'); if (appEdit) return formPlanoApp(box);
    const lista = BS_PLANOS.catalogo(C), cfg = BS_PLANOS.config(C);
    box.innerHTML = `${BS.cab('phone', 'Planos do app', 'Valem para todas as igrejas', { ajuda: 'Valem para todas as igrejas. Oculte o que não quer mostrar, edite título, ritmos e leituras, ou crie planos novos. Os planos de cada igreja continuam na aba "Planos".' })}
      <p><button class="btn pri" id="paNovo">+ Novo plano do app</button></p>
      ${GRUPO_APP.map(([g, rot]) => { const its = lista.filter(x => x.grupo === g); return its.length ? `<h3>${esc(rot)}</h3><div class="lista">${its.map(x => `<div class="item" style="cursor:default${x.oculto ? ';opacity:.55' : ''}"><span style="flex:1"><b>${esc(x.titulo)}</b><br><span class="mut">${x.itens.length} leituras · ${x.ritmos.map(ritmoTxtA).join(', ')}</span></span>
        ${x.oculto ? '<span class="pill pend">oculto</span>' : ''}${x.editado ? '<span class="pill">editado</span>' : ''}
        <button class="btn peq" data-oc="${esc(x.id)}">${x.oculto ? 'Mostrar' : 'Ocultar'}</button><button class="btn peq" data-ped="${esc(x.id)}">Editar</button></div>`).join('')}</div>` : ''; }).join('')}`;
    $('paNovo').onclick = () => { appEdit = { id: 'app:' + Date.now().toString(36), titulo: '', desc: '', ritmos: [30], itens: [], novo: true }; formPlanoApp(box); };
    box.querySelectorAll('[data-oc]').forEach(b => b.onclick = async () => {
      const id = b.dataset.oc, o = new Set(cfg.ocultos); o.has(id) ? o.delete(id) : o.add(id);
      if (await salvarCfgApp({ ...cfg, ocultos: [...o] })) { alertaRapido(o.has(id) ? 'Plano oculto ✓' : 'Plano visível ✓'); telaPlanosApp(); }
    });
    box.querySelectorAll('[data-ped]').forEach(b => b.onclick = () => { const x = lista.find(y => y.id === b.dataset.ped); appEdit = JSON.parse(JSON.stringify({ id: x.id, titulo: x.titulo, desc: x.desc, ritmos: x.ritmos, itens: x.itens, novo: !!x.novo, editado: !!x.editado })); formPlanoApp(box); });
  }
  function formPlanoApp(box) {
    const P = appEdit;
    const opcoes = (C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(s => `<option value="${esc(s)}">${esc(C.paginas[s].titulo)}</option>`).join('')}</optgroup>`).join('');
    box.innerHTML = `<p><button class="btn peq" id="paVoltar">← Planos do app</button></p>
      <div class="card"><h2 style="margin-top:0">${P.novo && !P.titulo ? 'Novo plano do app' : 'Editar plano do app'}</h2>
        <label for="paT">Título</label><input id="paT" maxlength="120" value="${esc(P.titulo)}">
        <label for="paD">Descrição</label><textarea id="paD" maxlength="1000" style="min-height:70px">${esc(P.desc || '')}</textarea>
        <label for="paR">Ritmos em dias (até 4, separados por vírgula)</label><input id="paR" value="${esc(P.ritmos.join(', '))}" placeholder="Ex.: 7, 14" style="max-width:240px">
      </div>
      <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Leituras (${P.itens.length})</h3>
        <label for="paQ">Adicionar um estudo do app</label>
        <input id="paQ" placeholder="Digite parte do título para filtrar…" autocomplete="off">
        <div class="linha-acoes" style="margin-top:6px"><select id="paPag" style="flex:1">${opcoes}</select><button class="btn" id="paAddPag">Adicionar</button></div>
        <label for="paRef">Adicionar capítulos da Bíblia</label>
        <div class="linha-acoes"><input id="paRef" placeholder="Ex.: João 3; Salmos 1-10; Rute" style="flex:1"><button class="btn" id="paAddRef">Adicionar</button></div>
        <div class="estado" id="paRefEst"></div>
        <div class="lista" style="margin-top:10px">${P.itens.map((it, i) => `<div class="item" style="cursor:default"><span class="dot">${i + 1}</span><span style="flex:1">${esc(nomeIt(it))}</span>
          <button class="btn peq" data-up="${i}" aria-label="Subir">↑</button><button class="btn peq" data-dn="${i}" aria-label="Descer">↓</button><button class="btn peq" data-rm="${i}" aria-label="Remover">✕</button></div>`).join('')}</div>
      </div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri" id="paSalvar">Salvar</button>
        ${!P.novo && P.editado ? '<button class="btn" id="paPadrao">Voltar ao original</button>' : ''}${P.novo && BS_PLANOS.config(C).novos.some(n => n.id === P.id) ? '<button class="btn" id="paExcluir">Excluir plano</button>' : ''}</div>`;
    const ler = () => { P.titulo = $('paT').value.trim(); P.desc = $('paD').value.trim(); P.ritmos = $('paR').value.split(/[,;\s]+/).map(Number).filter(n => n >= 1 && n <= 730).slice(0, 4); };
    const redesenhar = () => { ler(); formPlanoApp(box); };
    $('paVoltar').onclick = () => { appEdit = null; telaPlanosApp(); };
    $('paQ').oninput = () => { const q = BS.norm($('paQ').value); $('paPag').querySelectorAll('option').forEach(o => { o.hidden = !!q && !BS.norm(o.textContent).includes(q); }); const v = [...$('paPag').options].find(o => !o.hidden); if (v) $('paPag').value = v.value; };
    $('paAddPag').onclick = () => { if (!$('paPag').value) return; P.itens.push({ t: 'p', v: $('paPag').value }); redesenhar(); };
    $('paAddRef').onclick = () => {
      const r = BS_BIBLIA.capitulos($('paRef').value);
      const msg = r.erros.length ? 'Não entendi: ' + r.erros.join('; ') + '. Use o nome completo do livro, como "1 Coríntios 13".' : '';
      if (!r.caps.length) { $('paRefEst').textContent = msg; return; }
      r.caps.forEach(v => P.itens.push({ t: 'c', v })); redesenhar(); if (msg) $('paRefEst').textContent = msg;
    };
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { P.itens.splice(+b.dataset.rm, 1); redesenhar(); });
    box.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) [P.itens[i - 1], P.itens[i]] = [P.itens[i], P.itens[i - 1]]; redesenhar(); });
    box.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < P.itens.length - 1) [P.itens[i + 1], P.itens[i]] = [P.itens[i], P.itens[i + 1]]; redesenhar(); });
    $('paSalvar').onclick = async () => {
      ler();
      if (P.titulo.length < 2) return BS.alerta('Dê um título ao plano.');
      if (!P.itens.length) return BS.alerta('Adicione pelo menos uma leitura.');
      if (!P.ritmos.length) return BS.alerta('Informe pelo menos um ritmo, em dias.');
      const cfg = BS_PLANOS.config(C);
      if (P.novo) cfg.novos = [...cfg.novos.filter(n => n.id !== P.id), { id: P.id, titulo: P.titulo, desc: P.desc, ritmos: P.ritmos, itens: P.itens }];
      else {
        const orig = BS_PLANOS.catalogo({ ...C, planosApp: JSON.stringify({ ...cfg, edits: {} }) }).find(x => x.id === P.id);
        const mudouItens = !orig || JSON.stringify(orig.itens) !== JSON.stringify(P.itens);
        cfg.edits = { ...cfg.edits, [P.id]: { titulo: P.titulo, desc: P.desc, ritmos: P.ritmos, ...(mudouItens ? { itens: P.itens } : {}) } };
      }
      if (await salvarCfgApp(cfg)) { appEdit = null; alertaRapido('Plano salvo ✓'); telaPlanosApp(); }
    };
    if ($('paPadrao')) $('paPadrao').onclick = async () => {
      if (!await BS.confirmar('Voltar este plano ao original?', { p: 'Título, ritmos e leituras voltam ao automático.', sim: 'Voltar ao original', ic: 'rotate' })) return;
      const cfg = BS_PLANOS.config(C); delete cfg.edits[P.id];
      if (await salvarCfgApp(cfg)) { appEdit = null; telaPlanosApp(); }
    };
    if ($('paExcluir')) $('paExcluir').onclick = async () => {
      if (!await BS.excluir('Excluir este plano do app?', 'Quem estiver seguindo deixa de vê-lo, em todas as igrejas.', { sim: 'Excluir plano' })) return;
      const cfg = BS_PLANOS.config(C); cfg.novos = cfg.novos.filter(n => n.id !== P.id); cfg.ocultos = cfg.ocultos.filter(x => x !== P.id);
      if (await salvarCfgApp(cfg)) { appEdit = null; telaPlanosApp(); }
    };
  }

  // ---------- ⛪ Igreja (admin): nome, cidade, logo, cor e história ----------
  let igEdit = null, igLogoBlob = null;
  // 1.72 · PIX da igreja: aparece para os membros em Minhas contribuições. Só o admin edita; CPF não é aceito.
  // 1.79 · cidade (SQL 63): com ela, o membro também vê o QR Code com valor.
  async function telaPix() {
    const b = $('igPixBox'), [{ data: x, error }, { data: q, error: eq }] = await Promise.all([sb.rpc('igreja_pix_ler'), sb.rpc('igreja_pix_qr')]);
    if (!b || !b.isConnected || error) return; // sem o SQL 54 ou sem ser admin: não mostra
    const temCid = !eq, cid = q && q.cidade ? q.cidade : ''; // sem o SQL 63: sem o campo Cidade
    const T = { cnpj: 'CNPJ', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Chave aleatória' };
    b.innerHTML = `<h2 style="margin-top:28px">PIX da igreja</h2><div class="card"><div class="grade"><div><label for="pxT">Tipo da chave</label><select id="pxT">${Object.entries(T).map(([k, t]) => `<option value="${k}" ${x && x.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label for="pxC">Chave</label><input id="pxC" maxlength="100" autocomplete="off" value="${esc(x ? x.chave : '')}"></div></div>
      <div class="grade"><div><label for="pxN">Nome que aparece no banco</label><input id="pxN" maxlength="100" value="${esc(x ? x.titular : '')}" placeholder="Ex.: Igreja Evangélica…"></div>
      ${temCid ? `<div><label for="pxCi">Cidade</label><input id="pxCi" maxlength="60" autocomplete="address-level2" value="${esc(cid)}" placeholder="Ex.: Rio de Janeiro"></div>` : ''}</div>
      <p class="mut" style="font-size:13px">Aparece para os membros em Minhas contribuições, com o botão Copiar. CPF não é aceito, porque todos os membros veem a chave.${temCid ? ' Com a cidade preenchida, eles também veem o QR Code, com o valor que digitarem. No QR vão as 25 primeiras letras do nome e as 15 da cidade, sem acento.' : ''}${x && x.em ? ` Última mudança: ${new Date(x.em).toLocaleDateString('pt-BR')}${x.por ? ', por ' + esc(x.por) : ''}.` : ''}</p>
      <p class="erro" id="pxE" role="alert"></p><div class="linha-acoes"><button type="button" class="btn pri" id="pxS">Salvar PIX</button>${x ? '<button type="button" class="btn" id="pxX">Tirar</button>' : ''}</div></div>`;
    const gravar = async (c, msg) => {
      const { error: er } = await sb.rpc('igreja_pix_salvar', { p_tipo: $('pxT').value, p_chave: c, p_titular: $('pxN').value }); if (er) return ($('pxE').textContent = er.message);
      if (c && temCid) { const { error: e2 } = await sb.rpc('igreja_pix_cidade_salvar', { p_cidade: $('pxCi').value }); if (e2) return ($('pxE').textContent = e2.message); }
      alertaRapido(msg); telaPix(); };
    $('pxS').onclick = () => { const c = $('pxC').value.trim(); if (!c) return ($('pxE').textContent = 'Digite a chave.'); gravar(c, 'PIX salvo'); };
    if ($('pxX')) $('pxX').onclick = async () => { if (await BS.excluir('Tirar o PIX?', 'Os membros deixam de ver a chave.', { sim: 'Tirar PIX' })) gravar('', 'PIX retirado'); };
  }
  // 1.80 · login em 2 etapas dos administradores (SQL 64 + Edge Function admin-liberar-2fa)
  async function liberar2fa(id, nome) {
    if (!await BS.confirmar(`Liberar o login em 2 etapas de ${nome}?`, { p: 'O celular antigo deixa de valer. A pessoa tem 24 horas para cadastrar o novo, na próxima vez que abrir o Painel. Confirme antes, por telefone ou pessoalmente, que foi ela quem pediu.', sim: 'Liberar', ic: 'shield' })) return false;
    const { data, error } = await sb.functions.invoke('admin-liberar-2fa', { body: { membro_id: id } });
    let msg = error ? (error.message || 'Erro') : (data && data.error);
    if (error && error.context && error.context.json) { try { msg = (await error.context.json()).error || msg; } catch (e) {} }
    if (msg) { BS.alerta('Não foi possível liberar: ' + msg); return false; }
    BS.aviso(`${nome} liberado(a). Prazo de 24 horas para cadastrar o celular novo.`); return true;
  }
  async function telaMfa() {
    const b = $('igMfaBox'); if (!b || !souAdmin) return;
    const { data, error } = await sb.rpc('mfa_admins'); if (!b.isConnected || error) return; // sem o SQL 64: não mostra
    const ag = Date.now(), dm = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      dh = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const st = a => !a.ativado ? '<span class="pill pend">ainda sem acesso</span>' : a.fator ? '<span class="pill ok">ativado</span>'
      : a.lib && Date.parse(a.lib) > ag ? `<span class="pill pend">liberado até ${dh(a.lib)}</span>`
      : a.prazo && Date.parse(a.prazo) > ag ? `<span class="pill pend">ativar até ${dm(a.prazo)}</span>` : '<span class="pill parado">prazo vencido</span>';
    b.innerHTML = `<h2 style="margin-top:28px">Login em 2 etapas</h2><div class="card">
      <p class="mut" style="font-size:13px;margin-top:0">Todo administrador entra com a senha e um código de 6 dígitos do app autenticador (Google Authenticator, Microsoft Authenticator…). Quem não ativar no prazo de 7 dias continua usando o app, mas sem os poderes de administrador. Se alguém perder o celular, outro administrador libera aqui.</p>
      <div class="mfa-l">${(data || []).map(a => { const u = (a.liberacoes || [])[0];
        return `<div class="linha-acoes mfa-i"><span style="flex:1"><b>${esc(a.nome)}</b>${a.eu ? ' <span class="mut">(você)</span>' : ''} ${st(a)}${u ? `<small class="mut">Última liberação: ${dh(u.em)}, por ${esc(u.por)}</small>` : ''}</span>
          ${!a.eu && a.ativado ? `<button type="button" class="btn peq" data-mfalib="${a.id}">Liberar</button>` : ''}</div>`; }).join('')}</div></div>`;
    b.querySelectorAll('[data-mfalib]').forEach(x => x.onclick = async () => { const a = data.find(y => y.id === x.dataset.mfalib);
      x.disabled = true; if (await liberar2fa(a.id, a.nome)) telaMfa(); else x.disabled = false; });
  }
  async function telaIgreja() {
    const box = $('igrejaAdm');
    if (!igEdit) {
      const { data, error } = await sb.from('igrejas').select('*').eq('id', eu.igreja_id).maybeSingle();
      if (error || !data) { box.innerHTML = `<p class="erro">Não foi possível carregar a igreja${error ? ': ' + esc(error.message) : ''}.</p>`; return; }
      if (data.cor === undefined) { box.innerHTML = '<p class="erro">Rode o arquivo supabase/12_igreja.sql no Supabase para liberar esta tela.</p>'; return; }
      igEdit = data; igLogoBlob = null;
    }
    const I = igEdit, cores = BS.CORES_IGREJA;
    box.innerHTML = `${BS.cab('church', 'Nossa igreja', 'Dados que os membros veem no app', { ajuda: 'Estes dados aparecem para os membros no app: o logo e o nome no topo, a cor nos botões e a história na tela "Nossa igreja".' })}
      <div class="card"><label for="igN">Nome da igreja</label><input id="igN" maxlength="120" value="${esc(I.nome)}">
        <label for="igC">Cidade</label><input id="igC" maxlength="80" value="${esc(I.cidade || '')}" placeholder="Ex.: Mesquita, RJ">
        <label>Logo</label><div class="foto-linha"><div class="igreja-logo peq" id="igLogoPrev">⛪</div>
          <div class="linha-acoes"><label class="btn peq" style="cursor:pointer">📷 ${I.logo ? 'Trocar logo' : 'Enviar logo'}<input type="file" id="igLogoArq" accept="image/*" hidden></label>${I.logo || igLogoBlob ? '<button class="btn peq" id="igLogoTirar">Tirar logo</button>' : ''}</div></div>
        <p class="mut" style="font-size:13px">PNG com fundo transparente fica melhor. A imagem é reduzida automaticamente.</p>
        <label>Cor da igreja</label><div class="cores-ig">${Object.entries(cores).map(([k, c]) => `<button type="button" class="cor-ig${I.cor === k ? ' on' : ''}" data-cor="${k}" style="--c:${c[1]}"><i></i>${esc(c[0])}</button>`).join('')}</div>
        <label for="igH">Nossa história</label><textarea id="igH" maxlength="6000" style="min-height:180px" placeholder="Como a igreja começou, a visão, os pastores…">${esc(I.historia || '')}</textarea>
      </div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri" id="igSalvar">Salvar</button><span class="estado" id="igEst"></span></div>
      <h2 style="margin-top:28px">🔔 Alertas e armazenamento</h2>
      <div class="card"><div class="grade"><div><label for="igAl">Prazo padrão na central de alertas</label><select id="igAl">${[7, 15, 30, 60, 90].map(d => `<option value="${d}" ${(I.alerta_dias || 30) === d ? 'selected' : ''}>${d} dias</option>`).join('')}</select></div>
        <div><label>Arquivos da igreja (anexos e fotos de inscrição)</label><p id="igUso" class="mut" style="margin:8px 0">calculando…</p></div></div>
        <p class="mut" style="font-size:13px;margin:0">O prazo de cada recado pode ser trocado na hora de criar.</p></div>
      ${I.nome_presidente !== undefined ? `<h2 style="margin-top:28px">👑 Liderança maior</h2>
      <div class="card"><label for="igPres">Como a igreja chama o líder maior</label><input id="igPres" maxlength="40" value="${esc(I.nome_presidente || 'Pastor presidente')}" placeholder="Pastor presidente, Bispo, Apóstolo…">
        <p class="mut" style="font-size:13px;margin-bottom:0">Aparece no perfil 👑 da ficha e nos pedidos protegidos. Quem tem esse perfil recebe os 🆘 e os encaminhamentos, e vê a igreja toda.</p></div>` : ''}
      <div id="igMfaBox"></div><div id="igImplBox"></div><div id="igPixBox"></div>
      <h2 style="margin-top:28px">⛪ Unidades (sede e congregações)</h2>
      <div class="card" id="unBox"></div>
      <h2 style="margin-top:28px">🔗 Quando o líder adiciona alguém que já é membro</h2>
      <div class="card"><div class="perms">
        <label class="perm"><input type="radio" name="vmodo" value="confirmar" ${(I.vinculo_modo || 'confirmar') === 'confirmar' ? 'checked' : ''}><span><b>A pessoa confirma (recomendado)</b><small>Ela recebe um aviso no app e aceita ou recusa entrar na célula. Evita que alguém seja colocado numa célula sem saber.</small></span></label>
        <label class="perm"><input type="radio" name="vmodo" value="auto" ${I.vinculo_modo === 'auto' ? 'checked' : ''}><span><b>Automático</b><small>O líder adiciona e a pessoa já entra na célula dele.</small></span></label></div>
        <p class="mut" style="font-size:13px;margin-bottom:0">Nos dois casos, tirar alguém de outra célula só acontece com a aprovação do administrador.</p></div>
      <h2 style="margin-top:28px">💬 WhatsApp Business (API paga, opcional)</h2>
      <div class="card" id="waBox">${BS.esq('mini')}</div>`;
    const prev = $('igLogoPrev');
    if (igLogoBlob) prev.innerHTML = `<img src="${URL.createObjectURL(igLogoBlob)}" alt="">`;
    else if (I.logo) BS.urlArquivo(I.logo).then(u => { if (u && prev.isConnected) prev.innerHTML = `<img src="${esc(u)}" alt="">`; });
    const ler = () => { I.nome = $('igN').value; I.cidade = $('igC').value; I.historia = $('igH').value; };
    box.querySelectorAll('[name=vmodo]').forEach(r => r.onchange = async () => { const { error } = await sb.rpc('definir_vinculo_modo', { p_modo: r.value });
      if (error) return BS.alerta(/definir_vinculo_modo|function/i.test(error.message) ? 'Rode o arquivo supabase/19_lideranca.sql.' : error.message); I.vinculo_modo = igrejaModo = r.value; alertaRapido('Configuração salva ✓'); });
    telaWhatsApp(); telaUnidades(); telaPix(); implIgreja(); telaMfa();
    if ($('igPres')) $('igPres').onchange = async () => { const v = $('igPres').value.trim(); const { error } = await sb.rpc('definir_nome_presidente', { p_nome: v });
      if (error) return BS.alerta(error.message); I.nome_presidente = v; nomePres = NOME_PERFIL.presidente = v; alertaRapido('Nome salvo ✓'); };
    if ($('igAl')) $('igAl').onchange = async () => { const { error } = await sb.rpc('definir_alerta_dias', { p_dias: +$('igAl').value }); if (error) return BS.alerta(error.message); igCfg.alerta_dias = +$('igAl').value; alertaRapido('Prazo salvo ✓'); };
    sb.rpc('uso_anexos').then(({ data, error }) => { const el = $('igUso'); if (!el) return; el.textContent = error ? 'Rode o 22_alertas_anexos.sql.' : `${(data / 1048576).toFixed(1)} MB de ${I.cota_anexos_mb || 300} MB usados`; });
    box.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { ler(); I.cor = b.dataset.cor; telaIgreja(); });
    $('igLogoArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; ler();
      try { igLogoBlob = await BS.redimensionar(f, 512, 'image/png'); telaIgreja(); } catch (err) { $('igEst').textContent = err.message; } };
    if ($('igLogoTirar')) $('igLogoTirar').onclick = () => { ler(); igLogoBlob = null; I.logo = null; I._tirarLogo = true; telaIgreja(); };
    $('igSalvar').onclick = async () => {
      ler(); const est = $('igEst'); est.textContent = 'Salvando…'; $('igSalvar').disabled = true;
      try {
        let logo = I.logo || null;
        const pub = async blob => { const cam = `${eu.igreja_id}/logo.png`, { error: eP } = await sb.storage.from('igrejas-publico').upload(cam, blob, { upsert: true, contentType: 'image/png', cacheControl: '3600' });
          if (!eP) await sb.rpc('salvar_logo_publico', { p_logo: cam }); };   // cópia pública: aparece no convite, antes do login
        if (igLogoBlob) { logo = await BS.enviarImagem(`${eu.igreja_id}/logo.png`, igLogoBlob, 'image/png'); await pub(igLogoBlob); }
        else if (I._tirarLogo) { await sb.storage.from('igrejas').remove([`${eu.igreja_id}/logo.png`]).catch(() => {}); BS.esquecerUrl(`${eu.igreja_id}/logo.png`);
          await sb.storage.from('igrejas-publico').remove([`${eu.igreja_id}/logo.png`]).catch(() => {}); await sb.rpc('salvar_logo_publico', { p_logo: null }); }
        else if (logo && !I.logo_publico) { const { data: b } = await sb.storage.from('igrejas').download(logo); if (b) await pub(b); }
        const { error } = await sb.rpc('salvar_minha_igreja', { p_nome: I.nome, p_cidade: I.cidade, p_cor: I.cor, p_historia: I.historia, p_logo: logo });
        if (error) throw new Error(error.message);
        igEdit = null; alertaRapido('Igreja salva ✓'); try { localStorage.removeItem('bs-igreja'); } catch (e) {} telaIgreja();
      } catch (err) { est.textContent = 'Não foi possível salvar: ' + err.message; $('igSalvar').disabled = false; }
    };
  }

  // ---------- 🏢 Igrejas (só o dono da plataforma) ----------
  let unEdit = null;
  const fmtCnpj = c => String(c || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  async function telaUnidades() {
    const box = $('unBox'); if (!box) return; await carregarUnidades();
    const cont = id => membros.filter(m => m.unidade_id === id).length, ed = unEdit && unidades.find(u => u.id === unEdit);
    box.innerHTML = `<p class="mut" style="margin-top:0">Cada célula, membro, programação da agenda e recado pode ser de uma unidade. O membro vê a agenda e os recados da igreja toda e da unidade dele.
      Para um pastor cuidar só de uma congregação, dê a ele o perfil Líder com as permissões e escolha "Só na …" em Membros → Editar.</p>
      ${unidades.length ? `<div class="lista">${unidades.map(u => `<div class="item" style="cursor:default${u.ativo ? '' : ';opacity:.55'}"><span style="flex:1"><b>${esc(u.nome)}</b>${u.sede ? ' <span class="tag">sede</span>' : ''}${u.ativo ? '' : ' <span class="pill">inativa</span>'}<br><span class="mut">${cont(u.id)} membro(s)${u.cnpj ? ' · CNPJ ' + esc(fmtCnpj(u.cnpj)) : ''}${u.cidade ? ' · ' + esc(u.cidade) : ''}${u.endereco ? ' · ' + esc(u.endereco) : ''}</span></span>
        <button class="btn peq" data-uned="${u.id}">✏️ Editar</button>${u.sede ? '' : `<button class="btn peq" data-unat="${u.id}" data-v="${u.ativo ? 0 : 1}">${u.ativo ? 'Desativar' : 'Ativar'}</button><button class="btn peq perigo" data-undel="${u.id}">🗑 Excluir</button>`}</div>`).join('')}</div>` : '<p class="erro">Rode o arquivo supabase/20_unidades.sql no Supabase.</p>'}
      <form id="fUn" class="grade" style="margin-top:12px;align-items:end${unidades.length ? '' : ';display:none'}"><div><label for="unN">${ed ? '✏️ Nome' : 'Nova unidade'}</label><input id="unN" maxlength="80" required placeholder="Ex.: Congregação Mesquita" value="${esc(ed ? ed.nome : '')}"></div>
        <div><label for="unC">Cidade</label><input id="unC" maxlength="80" value="${esc(ed ? ed.cidade : '')}"></div><div><label for="unE">Endereço</label><input id="unE" maxlength="200" value="${esc(ed ? ed.endereco : '')}"></div>
        <div><label for="unJ">CNPJ <span class="mut" style="font-weight:400">(opcional)</span></label><input id="unJ" inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00" value="${esc(ed && ed.cnpj ? fmtCnpj(ed.cnpj) : '')}"></div>
        <div class="linha-acoes"><button class="btn pri">${ed ? 'Salvar' : '+ Adicionar'}</button>${ed ? '<button type="button" class="btn" id="unCanc">Cancelar</button>' : ''}</div></form><p class="erro" id="unErro"></p>`;
    box.querySelectorAll('[data-uned]').forEach(b => b.onclick = () => { unEdit = b.dataset.uned; telaUnidades(); });
    box.querySelectorAll('[data-undel]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta unidade?', 'A unidade sai da lista da igreja.', { sim: 'Excluir unidade' })) return;
      const { error } = await sb.rpc('excluir_unidade', { p_id: b.dataset.undel }); if (error) return BS.alerta(/excluir_unidade/.test(error.message) ? 'Rode o 30_funcoes_cargo_excluir.sql.' : error.message);
      await carregarUnidades(); telaUnidades(); });
    box.querySelectorAll('[data-unat]').forEach(b => b.onclick = async () => { const { error } = await sb.from('unidades').update({ ativo: b.dataset.v === '1' }).eq('id', b.dataset.unat); if (error) return BS.alerta(error.message); telaUnidades(); });
    if ($('unCanc')) $('unCanc').onclick = () => { unEdit = null; telaUnidades(); };
    $('fUn').onsubmit = async e => { e.preventDefault(); const reg = { nome: $('unN').value.trim(), cidade: $('unC').value.trim(), endereco: $('unE').value.trim() };
      const cnpj = $('unJ').value.replace(/\D/g, '');
      if (cnpj && cnpj.length !== 14) return ($('unErro').textContent = 'O CNPJ tem 14 números.');
      const { data: ud, error } = ed ? await sb.from('unidades').update(reg).eq('id', ed.id).select('id').maybeSingle() : await sb.from('unidades').insert({ ...reg, igreja_id: eu.igreja_id }).select('id').maybeSingle();
      if (error) return ($('unErro').textContent = error.message);
      const uid = ed ? ed.id : ud && ud.id; // 1.63: CNPJ da filial pela RPC (confere os dígitos)
      if (uid && cnpj !== ((ed && ed.cnpj) || '')) { const { error: ej } = await sb.rpc('unidade_cnpj', { p_unidade: uid, p_cnpj: cnpj || null });
        if (ej) { unEdit = uid; await carregarUnidades(); return ($('unErro').textContent = /unidade_cnpj/.test(ej.message) ? 'Unidade salva. Para o CNPJ, rode o 48_fin_base.sql.' : ej.message); } }
      unEdit = null; alertaRapido('Unidade salva ✓'); telaUnidades(); };
  }
  async function telaWhatsApp() {
    const box = $('waBox'); if (!box) return;
    const [{ data: cfg, error }, { data: fila }] = await Promise.all([sb.from('whatsapp_config').select('*').eq('igreja_id', eu.igreja_id).maybeSingle(),
      sb.from('whatsapp_fila').select('status,criado_em,erro,tipo').order('criado_em', { ascending: false }).limit(10)]);
    if (error) { box.innerHTML = '<p class="mut">Rode o arquivo supabase/19_lideranca.sql para liberar esta parte.</p>'; return; }
    const c = cfg || { ativo: false, phone_number_id: '', waba_id: '', numero: '', modelo_aniversario: '', idioma: 'pt_BR', token_definido: false };
    box.innerHTML = `<p class="mut" style="margin-top:0">Hoje os botões abrem o WhatsApp com a mensagem pronta (grátis). Com a API paga da Meta, o app envia sozinho, por exemplo os parabéns às 8h para quem aceitou receber mensagens.
      A Meta cobra por mensagem enviada e cada modelo precisa ser aprovado por ela antes. Deixe desligado até ter tudo aprovado.</p>
      <p>Situação: ${c.ativo ? '<span class="pill ok">ligado</span>' : '<span class="pill">desligado</span>'} · Token: ${c.token_definido ? '<span class="pill ok">guardado com segurança</span>' : '<span class="pill pend">não informado</span>'}</p>
      <div class="grade"><div><label for="waNum">Número do WhatsApp da igreja</label><input id="waNum" maxlength="20" value="${esc(c.numero)}" placeholder="+55 21 99999-9999"></div>
        <div><label for="waPh">ID do número (Phone number ID)</label><input id="waPh" inputmode="numeric" maxlength="30" value="${esc(c.phone_number_id)}"></div>
        <div><label for="waWa">ID da conta (WhatsApp Business Account ID)</label><input id="waWa" inputmode="numeric" maxlength="30" value="${esc(c.waba_id)}"></div></div>
      <div class="grade"><div><label for="waMod">Nome do modelo aprovado de aniversário</label><input id="waMod" maxlength="512" value="${esc(c.modelo_aniversario)}" placeholder="ex.: parabens_igreja"></div>
        <div><label for="waId">Idioma do modelo</label><input id="waId" maxlength="5" value="${esc(c.idioma)}"></div></div>
      <label for="waTk">Token de acesso permanente ${c.token_definido ? '(deixe em branco para manter o atual)' : ''}</label><input id="waTk" type="password" autocomplete="off" placeholder="${c.token_definido ? '•••••••• guardado' : 'cole aqui o token do usuário do sistema'}">
      <p class="mut" style="font-size:13px">O token fica guardado só no servidor: depois de salvo, ninguém consegue vê-lo pelo app, nem o administrador.</p>
      <label class="perm" style="margin-top:8px"><input type="checkbox" id="waAt" ${c.ativo ? 'checked' : ''}><span><b>Ligar envio automático</b><small>Só funciona com o ID do número, o token e o nome do modelo preenchidos.</small></span></label>
      <p class="erro" id="waErro"></p><div class="linha-acoes"><button class="btn pri" id="waSalvar">Salvar WhatsApp</button>${c.token_definido ? '<button class="btn" id="waTirar">Apagar token</button>' : ''}</div>
      ${(fila || []).length ? `<p style="margin-top:14px"><b>Últimos envios</b></p><div class="lista">${fila.map(f => `<div class="item" style="cursor:default"><span style="flex:1">${esc(f.tipo)} · ${quando(f.criado_em)}${f.erro ? `<br><span class="mut">${esc(f.erro)}</span>` : ''}</span><span class="pill ${f.status === 'enviado' ? 'ok' : f.status === 'falhou' ? 'parado' : 'pend'}">${esc(f.status)}</span></div>`).join('')}</div>` : ''}`;
    $('waSalvar').onclick = async () => {
      const { error: e } = await sb.rpc('whatsapp_salvar', { p_ativo: $('waAt').checked, p_phone_id: $('waPh').value.replace(/\D/g, ''), p_waba: $('waWa').value.replace(/\D/g, ''),
        p_numero: $('waNum').value.trim(), p_modelo: $('waMod').value.trim().toLowerCase(), p_idioma: $('waId').value.trim() || 'pt_BR', p_token: $('waTk').value.trim() || null });
      if (e) return ($('waErro').textContent = e.message); alertaRapido('WhatsApp salvo ✓'); telaWhatsApp();
    };
    if ($('waTirar')) $('waTirar').onclick = async () => { if (!await BS.excluir('Apagar o token?', 'O envio automático pelo WhatsApp é desligado.', { sim: 'Apagar token' })) return; const { error: e } = await sb.rpc('whatsapp_apagar_token'); if (e) return BS.alerta(e.message); telaWhatsApp(); };
  }

  // ---------- 📝 Inscrições por link (cadastro de membro e eventos) ----------
  const CAMPOS = [['foto', 'Foto (tirar pela câmera)'], ['nascimento', 'Data de nascimento'], ['sexo', 'Sexo'], ['email', 'E-mail'], ['endereco', 'Endereço (CEP preenche sozinho)'],
    ['saude', 'Ficha de saúde (alergias, medicamentos)'], ['emergencia', 'Contato de emergência'], ['autorizacao', 'Autorização dos pais (menor de idade)'], ['lider', 'Líder / célula'],
    ['conjuge', 'Dados do cônjuge'], ['tempo_casados', 'Tempo de casados'], ['igreja_origem', 'Igreja de origem'], ['camiseta', 'Tamanho de camiseta']];
  const MODELOS_INSC = {
    membro: ['Cadastro de membro', 'membro', [['nascimento', 1], ['sexo'], ['email'], ['endereco'], ['foto'], ['lider']]],
    encontro: ['Encontro com Deus', 'evento', [['foto', 1], ['nascimento', 1], ['sexo', 1], ['endereco'], ['saude'], ['emergencia', 1], ['autorizacao'], ['lider'], ['camiseta']]],
    casais: ['Encontro de Casais', 'evento', [['foto'], ['nascimento'], ['conjuge', 1], ['tempo_casados'], ['endereco'], ['saude'], ['emergencia']]],
    conferencia: ['Conferência', 'evento', [['email'], ['igreja_origem'], ['camiseta']]],
    personalizado: ['Personalizado', 'evento', [['nascimento']]]
  };
  const INFO = [['local', 'Local'], ['horario', 'Datas e horários'], ['saida', '🚌 Saída (local e hora)'], ['chegada', '🚌 Chegada / volta'], ['levar', '🎒 O que levar'], ['nao_levar', '🚫 O que NÃO levar'],
    ['valor', '💰 Valor e lotes'], ['pix', 'Chave PIX / como pagar'], ['avisos', '📣 Avisos']];
  const ST_INSC = { pendente: 'pendente', confirmada: 'confirmada', aprovada: 'aprovada', cancelada: 'cancelada', recusada: 'recusada' };
  const PAG = { pendente: 'a pagar', parcial: 'parcial', pago: 'pago', isento: 'isento' };
  let inscVer = null, inscFiltro = '', checkParar = null;
  const linkForm = f => new URL('inscricao.html?f=' + f.token, location.href).href;
  // 1.87 · eventos.js (pagamento e inscritos, SQL 71) só é baixado por quem abre um evento
  let evArq = null;
  async function abrirEv() {
    if (window.GID_EV) return window.GID_EV;
    try { await (evArq ||= baixarJs('eventos.js')); if (!window.GID_EV) throw new Error('eventos.js'); return window.GID_EV; }
    catch (e) { evArq = null; BS.alerta('Não foi possível abrir os eventos. Confira a internet.'); return null; }
  }
  async function telaInscricoes() {
    const box = $('inscAdm');
    const [fR, eR] = await Promise.all([sb.from('formularios').select('*').order('criado_em', { ascending: false }), sb.rpc('evento_lista')]);
    const ev = Object.fromEntries((!eR.error && eR.data || []).map(x => [x.id, x])), iR = eR.error ? await sb.from('inscricoes').select('formulario_id,status') : null; // sem o SQL 71: conta como antes
    if (!box || !box.isConnected) return;
    if (fR.error) { box.innerHTML = BS.cab('clipboard', 'Inscrições', '') + '<p class="erro">Rode o arquivo supabase/23_inscricoes.sql no Supabase.</p>'; return; }
    const forms = fR.data || [], cont = id => ev[id] ? ev[id].inscritos : ((iR && iR.data) || []).filter(x => x.formulario_id === id && !['cancelada', 'recusada'].includes(x.status)).length;
    if (inscVer) { const f = forms.find(x => x.id === inscVer); if (f) return telaInscritos(f); inscVer = null; }
    const din = f => { const x = ev[f.id]; if (!x || !x.pago) return ''; const r = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      return `<span class="barra ev-b"><i style="width:${x.previsto ? Math.min(100, Math.round(x.recebido / x.previsto * 100)) : 0}%"></i></span><span class="mut">${r(x.recebido)} recebidos de ${r(x.previsto)}</span>${x.conferir ? ` <span class="pill pend">${x.conferir} para conferir</span>` : ''}`; };
    box.innerHTML = `${BS.cab('clipboard', 'Inscrições por link', 'A pessoa abre o link e se inscreve sozinha', { ajuda: 'Crie um formulário, mande o link no WhatsApp e as pessoas se inscrevem sozinhas, com foto pela câmera e CEP. Tudo já entra no sistema.' })}
      <div class="linha-acoes">${Object.entries(MODELOS_INSC).filter(([k, m]) => m[1] === 'membro' ? pode('membros') : pode('eventos')).map(([k, m]) => `<button class="btn ${k === 'encontro' ? 'pri' : ''}" data-novo="${k}">+ ${esc(m[0])}</button>`).join('')}</div>
      <div class="lista" style="margin-top:12px">${forms.map(f => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(f.titulo)}</b> <span class="pill ${f.aberto ? 'ok' : ''}">${f.aberto ? 'aberto' : 'fechado'}</span> <span class="tag">${f.tipo === 'membro' ? 'cadastro de membro' : esc((MODELOS_INSC[f.modelo] || ['evento'])[0])}</span><br>
        <span class="mut">${cont(f.id)} inscrito(s)${f.vagas ? ' de ' + f.vagas + ' vagas' : ''}${f.data_evento ? ' · ' + dataBR(f.data_evento) : ''}${f.unidade_id && multiUnid() ? ' · ' + esc(nomeUnid(f.unidade_id)) : ''}${ev[f.id] && ev[f.id].espera ? ' · ' + ev[f.id].espera + ' na espera' : ''}</span>${din(f)}</span>
        <button class="btn pri peq" data-ver="${f.id}">Inscritos</button><button class="btn peq" data-link="${f.id}">🔗 Link</button><button class="btn peq" data-edf="${f.id}">✏️ Editar</button></div>`).join('') || '<p class="mut">Nenhum formulário ainda.</p>'}</div>`;
    box.querySelectorAll('[data-novo]').forEach(b => b.onclick = () => formInscricao(null, b.dataset.novo));
    box.querySelectorAll('[data-edf]').forEach(b => b.onclick = () => formInscricao(forms.find(f => f.id === b.dataset.edf)));
    box.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { inscVer = b.dataset.ver; telaInscricoes(); });
    box.querySelectorAll('[data-link]').forEach(b => b.onclick = () => compartilharForm(forms.find(f => f.id === b.dataset.link)));
  }
  async function compartilharForm(f) {
    const l = linkForm(f);
    abrirModal(`<h2 style="margin-top:0">🔗 ${esc(f.titulo)}</h2><p class="mut">Mande este link no WhatsApp ou imprima o QR Code para colar no mural.</p>
      <input readonly value="${esc(l)}" data-sel><div style="text-align:center;margin:12px 0"><div class="qr-box">${await BS.qrSvg(l, 220)}</div></div>
      <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`📝 ${f.titulo}\nFaça sua inscrição pelo link:\n${l}`)}">Enviar no WhatsApp</a><button class="btn" id="lkCp">Copiar link</button><button class="btn" data-fechar>Fechar</button></div>`);
    $('lkCp').onclick = async () => { try { await navigator.clipboard.writeText(l); alertaRapido('Link copiado ✓'); } catch (e) {} };
  }
  async function formInscricao(f, modelo) {
    const md = f ? f.modelo : modelo, M = MODELOS_INSC[md], tipo = f ? f.tipo : M[1];
    const cs = f ? f.campos : M[2].map(([k, o]) => ({ k, obr: !!o })), on = k => cs.find(c => c.k === k), info = f ? f.info || {} : {};
    const custom = cs.filter(c => /^x\d$/.test(c.k)).concat([{}, {}, {}]).slice(0, 5);
    let EV = null, evD = null; // 1.87 · pagamento do evento
    if (tipo === 'evento') { const r = await sb.rpc('evento_cfg_ler', { p_form: f ? f.id : null });
      if (r.error && r.error.code !== 'PGRST202') return BS.alerta(r.error.message);
      if (!r.error) { EV = await abrirEv(); if (!EV) return; evD = r.data; } }
    abrirModal(`<h2 style="margin-top:0">${f ? '✏️ ' + esc(f.titulo) : '📝 ' + esc(M[0])}</h2>
      <label for="fmT">Título</label><input id="fmT" maxlength="120" value="${esc(f ? f.titulo : M[0] + (tipo === 'evento' ? ' ' + new Date().getFullYear() : ''))}">
      <label for="fmD">Descrição (aparece no topo do formulário)</label><textarea id="fmD" maxlength="3000" style="min-height:70px">${esc(f ? f.descricao : '')}</textarea>
      <div class="grade">${tipo === 'evento' ? `<div><label for="fmDt">Data do evento</label><input id="fmDt" type="date" value="${f && f.data_evento || ''}"></div><div><label for="fmV">Vagas (opcional)</label><input id="fmV" type="number" min="1" value="${f && f.vagas || ''}"></div>` : ''}
        <div><label for="fmAte">Inscrições até (opcional)</label><input id="fmAte" type="datetime-local" value="${f && f.inscricoes_ate ? localISO(new Date(f.inscricoes_ate)) : ''}"></div>${selUnid('fmU', f ? f.unidade_id : unidGestor() || '', true)}</div>
      <label class="perm"><input type="checkbox" id="fmAb" ${!f || f.aberto ? 'checked' : ''}><span><b>Inscrições abertas</b></span></label>
      <h3>Campos do formulário</h3><p class="mut" style="margin-top:0;font-size:13px">Nome e WhatsApp sempre são pedidos. Marque o que mais quer pedir e o que é obrigatório.</p>
      <div class="lista">${CAMPOS.filter(([k]) => !(EV && k === 'autorizacao')).map(([k, t]) => `<div class="item" style="cursor:default;padding:8px 12px"><label style="flex:1;display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" data-cp="${k}" ${on(k) ? 'checked' : ''}> ${esc(t)}</label><label style="display:flex;gap:6px;align-items:center;margin:0;font-size:13px"><input type="checkbox" data-ob="${k}" ${on(k) && on(k).obr ? 'checked' : ''}> obrigatório</label></div>`).join('')}</div>
      <label>Perguntas extras (opcional)</label>${custom.map((c, i) => `<div class="linha-acoes" style="margin-bottom:6px"><input data-xr="${i}" maxlength="80" placeholder="Ex.: Qual sua expectativa?" value="${esc(c.rot || '')}" style="flex:1"><label style="display:flex;gap:6px;align-items:center;margin:0;font-size:13px"><input type="checkbox" data-xo="${i}" ${c.obr ? 'checked' : ''}> obrigatória</label></div>`).join('')}
      ${EV ? EV.formHtml(evD, cs, !f) : ''}
      ${tipo === 'evento' ? `<h3>Informações para quem se inscreve</h3>${INFO.map(([k, t]) => `<label for="fi_${k}">${t}</label><textarea id="fi_${k}" maxlength="1500" style="min-height:${['levar', 'nao_levar', 'avisos'].includes(k) ? 70 : 44}px">${esc(info[k] || '')}</textarea>`).join('')}` : ''}
      <p class="erro" id="fmErro"></p><div class="linha-acoes"><button class="btn pri" id="fmSalvar">Salvar</button>${f ? '<button class="btn" id="fmApagar">Excluir formulário</button>' : ''}<button class="btn" data-fechar>Cancelar</button></div>`);
    if (EV) EV.formLigar();
    let novo = !f; // 1.87: se o evento for salvo e o pagamento não, o próximo Salvar só atualiza
    $('fmSalvar').onclick = async () => {
      const ec = EV ? EV.formLer() : null; if (ec && ec.erro) return ($('fmErro').textContent = ec.erro);
      let campos = CAMPOS.filter(([k]) => document.querySelector(`[data-cp="${k}"]`)).filter(([k]) => document.querySelector(`[data-cp="${k}"]`).checked).map(([k]) => ({ k, obr: document.querySelector(`[data-ob="${k}"]`).checked }))
        .concat([...document.querySelectorAll('[data-xr]')].map((el, i) => ({ k: 'x' + (i + 1), rot: el.value.trim(), obr: document.querySelector(`[data-xo="${i}"]`).checked })).filter(c => c.rot));
      if (EV) campos = EV.camposMenor(campos);
      const reg = { titulo: $('fmT').value.trim(), descricao: $('fmD').value.trim(), campos, aberto: $('fmAb').checked, inscricoes_ate: $('fmAte').value ? new Date($('fmAte').value).toISOString() : null,
        unidade_id: $('fmU') ? $('fmU').value || null : null, info: tipo === 'evento' ? Object.fromEntries(INFO.map(([k]) => [k, $('fi_' + k).value.trim()]).filter(([, v]) => v)) : {} };
      if (tipo === 'evento') { reg.data_evento = $('fmDt').value || null; reg.vagas = +$('fmV').value || null; if (ec && ec.p.pago) { delete reg.info.valor; delete reg.info.pix; } }
      const bs = $('fmSalvar'); if (bs.disabled) return; bs.disabled = true;
      const { data: g, error } = f ? await sb.from('formularios').update(reg).eq('id', f.id).select().single() : await sb.from('formularios').insert({ ...reg, igreja_id: eu.igreja_id, tipo, modelo: md }).select().single();
      if (error) { bs.disabled = false; return ($('fmErro').textContent = error.message); }
      if (EV) { f = g; const { error: e2 } = await sb.rpc('evento_cfg_salvar', { p_form: g.id, p: ec.p }); if (e2) { bs.disabled = false; return ($('fmErro').textContent = 'O evento foi salvo, mas o pagamento não: ' + BS.erroTx(e2.message)); } }
      fecharModal(); alertaRapido('Formulário salvo ✓'); await telaInscricoes(); if (novo) compartilharForm(g);
    };
    if ($('fmApagar')) $('fmApagar').onclick = async () => { if (!await BS.excluir('Excluir o formulário ' + f.titulo + '?', 'Todas as inscrições dele são apagadas junto.', { sim: 'Excluir tudo', marcar: 'Entendo que não dá para desfazer' })) return; const { error } = await sb.from('formularios').delete().eq('id', f.id); if (error) return BS.alerta(error.message); fecharModal(); telaInscricoes(); };
  }
  // 1.87 · leitor de QR do check-in (usado pela tela nova e pela antiga)
  async function evCheckin(f, bt, cam, res, depois) {
    if (checkParar) { checkParar(); checkParar = null; bt.textContent = 'Check-in'; if (depois) depois(); return; }
    try { checkParar = await BS.lerQR(cam, async cod => { const { data: r, error: er } = await sb.rpc('evento_checkin', { p_form: f.id, p_codigo: cod }); const x = r && r[0];
      res.innerHTML = er ? `<div class="alerta-cri">❌ ${esc(er.message)}</div>` : `<div class="card" style="border:2px solid var(--ok);margin:10px 0"><h2 style="margin:0">${x.ja_estava ? '⚠️ Já tinha feito check-in' : '✅ Check-in feito'}</h2><p style="font-size:20px;margin:6px 0"><b>${esc(x.nome)}</b></p><p class="mut" style="margin:0">Pagamento: <b>${PAG[x.pagamento]}</b></p>${x.saude && (x.saude.alergias || x.saude.condicoes) ? `<div class="alerta-cri">⚠️ ${esc([x.saude.alergias, x.saude.condicoes].filter(Boolean).join(' · '))}</div>` : ''}</div>`; });
      bt.textContent = 'Fechar câmera'; } catch (err) { BS.alerta(err.message || 'Não foi possível abrir a câmera.'); }
  }
  async function telaInscritos(f) {
    const box = $('inscAdm');
    if (f.tipo === 'evento') { const EV = await abrirEv(); if (!EV) { inscVer = null; return telaInscricoes(); } if (!box.isConnected) return;
      const voltar = () => { inscVer = null; if (checkParar) { checkParar(); checkParar = null; } box.innerHTML = ''; telaInscricoes(); };
      if (await EV.inscritos(box, f, { zap, abrirModal, fecharModal, voltar, link: () => compartilharForm(f), crachas: l => imprimirCrachas(f, l), checkin: (...a) => evCheckin(f, ...a), saude: souAdmin || perms.has('eventos_saude') })) return; } // sem o SQL 71, segue a tela antiga
    const { data, error } = await sb.from('inscricoes').select('*').eq('formulario_id', f.id).order('criado_em', { ascending: false });
    if (error) { box.innerHTML = `<p class="erro">${esc(error.message)}</p>`; return; }
    const todos = data || [], q = inscFiltro, lista = todos.filter(x => !q || (q === 'presentes' ? x.presente_em : x.status === q || x.pagamento === q));
    const ativos = todos.filter(x => !['cancelada', 'recusada'].includes(x.status)), xr = (f.campos || []).filter(c => /^x\d$/.test(c.k));
    const idade = n => n ? Math.floor((Date.now() - new Date(n + 'T12:00')) / 31557600000) : null;
    box.innerHTML = `${BS.cab('clipboard', esc(f.titulo), 'Inscritos', { vt: 'isVolta' })}
      <div class="resumo"><div class="card"><b>${ativos.length}</b>inscritos${f.vagas ? ' de ' + f.vagas : ''}</div>${f.tipo === 'evento' ? `<div class="card"><b>${ativos.filter(x => x.pagamento === 'pago' || x.pagamento === 'isento').length}</b>pagos</div><div class="card"><b>${todos.filter(x => x.presente_em).length}</b>presentes (check-in)</div>` : `<div class="card"><b>${todos.filter(x => x.status === 'pendente').length}</b>aguardando aprovação</div>`}</div>
      <div class="linha-acoes" style="margin:12px 0"><button class="btn" id="isLink">🔗 Link</button>${f.tipo === 'evento' ? '<button class="btn pri" id="isCheck">📷 Check-in</button><button class="btn" id="isCracha">🪪 Imprimir crachás</button>' : ''}<button class="btn" id="isCsv">⬇️ Planilha (CSV)</button>
        <select id="isF"><option value="">Todos</option>${Object.keys(ST_INSC).map(k => `<option value="${k}" ${q === k ? 'selected' : ''}>${ST_INSC[k]}</option>`).join('')}${f.tipo === 'evento' ? Object.keys(PAG).map(k => `<option value="${k}" ${q === k ? 'selected' : ''}>pagamento: ${PAG[k]}</option>`).join('') + `<option value="presentes" ${q === 'presentes' ? 'selected' : ''}>fizeram check-in</option>` : ''}</select></div>
      <div id="isCam"></div><div id="isRes"></div>
      <div class="lista">${lista.map(x => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${esc(x.nome)}</b>${x.presente_em ? ' <span class="pill ok">✓ presente</span>' : ''}<br>
        <span class="mut" style="font-size:13px">${esc(telefoneFormatado(x.telefone))}${x.nascimento ? ' · ' + idade(x.nascimento) + ' anos' : ''}${x.endereco && x.endereco.bairro ? ' · ' + esc(x.endereco.bairro) + (x.endereco.cidade ? '/' + esc(x.endereco.cidade) : '') : ''} · ${quando(x.criado_em)}</span>
        ${Object.keys(x.dados || {}).length ? `<br><span class="mut" style="font-size:13px">${Object.entries(x.dados).map(([k, v]) => esc((xr.find(c => c.k === k) || {}).rot || k.replace('_', ' ')) + ': ' + esc(v)).join(' · ')}</span>` : ''}
        <span class="linha-acoes" style="margin-top:6px"><select data-st="${x.id}" style="width:auto">${Object.keys(ST_INSC).filter(k => f.tipo === 'membro' ? k !== 'confirmada' : k !== 'aprovada').map(k => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${ST_INSC[k]}</option>`).join('')}</select>
          ${f.tipo === 'evento' ? `<select data-pg="${x.id}" style="width:auto">${Object.keys(PAG).map(k => `<option value="${k}" ${x.pagamento === k ? 'selected' : ''}>${PAG[k]}</option>`).join('')}</select><input data-vp="${x.id}" type="number" min="0" step="0.01" value="${x.valor_pago}" style="width:7em" aria-label="Valor pago">` : ''}</span></span>
        <span class="linha-acoes" style="flex-direction:column">${x.foto ? `<button class="btn peq" data-foto="${esc(x.foto)}">🖼️ Ver foto</button>` : ''}<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(x.telefone, `Oi, ${x.nome.split(' ')[0]}! `))}">WhatsApp</a>
          ${(f.campos || []).some(c => c.k === 'saude') && (souAdmin || perms.has('eventos_saude')) ? `<button class="btn peq" data-sd="${x.id}">🩺 Saúde</button>` : ''}${f.tipo === 'membro' && x.status === 'pendente' ? `<button class="btn pri peq" data-apr="${x.id}">Aprovar</button>` : ''}<button class="btn peq" data-del="${x.id}">Excluir</button></span></div>`).join('') || '<p class="mut">Nenhuma inscrição.</p>'}</div>`;
    $('isVolta').onclick = () => { inscVer = null; inscFiltro = ''; if (checkParar) { checkParar(); checkParar = null; } telaInscricoes(); };
    $('isLink').onclick = () => compartilharForm(f);
    $('isF').onchange = e => { inscFiltro = e.target.value; telaInscritos(f); };
    const upd = async (id, v) => { const { error: er } = await sb.from('inscricoes').update(v).eq('id', id); if (er) return BS.alerta(er.message); alertaRapido('Salvo ✓'); };
    box.querySelectorAll('[data-st]').forEach(el => el.onchange = () => upd(el.dataset.st, { status: el.value }));
    box.querySelectorAll('[data-pg]').forEach(el => el.onchange = () => upd(el.dataset.pg, { pagamento: el.value }));
    box.querySelectorAll('[data-vp]').forEach(el => el.onchange = () => upd(el.dataset.vp, { valor_pago: +el.value || 0 }));
    box.querySelectorAll('[data-foto]').forEach(b => b.onclick = async () => { const u = await BS.urlDe('inscricoes', b.dataset.foto); if (!u) return BS.alerta('Foto indisponível.'); abrirModal(`<img src="${esc(u)}" alt="Foto" style="max-width:100%;border-radius:14px"><div class="linha-acoes" style="margin-top:10px"><button class="btn" data-fechar>Fechar</button></div>`); });
    box.querySelectorAll('[data-sd]').forEach(b => b.onclick = async () => { const { data: sd, error: er } = await sb.rpc('inscricao_saude', { p_id: b.dataset.sd }); if (er) return BS.alerta(er.message);
      const T = { alergias: 'Alergias', medicamentos: 'Medicamentos', restricoes: 'Restrições alimentares', condicoes: 'Condições de saúde', plano_saude: 'Plano de saúde' };
      abrirModal(`<h2 style="margin-top:0">🩺 Ficha de saúde</h2>${Object.entries(sd || {}).filter(([, v]) => v).map(([k, v]) => `<p><b>${esc(T[k] || k)}:</b> ${esc(v)}</p>`).join('') || '<p class="mut">Nada informado.</p>'}<button class="btn" data-fechar>Fechar</button>`); });
    box.querySelectorAll('[data-apr]').forEach(b => b.onclick = async () => { const { data: tok, error: er } = await sb.rpc('aprovar_inscricao_membro', { p_id: b.dataset.apr, p_celula: null }); if (er) return BS.alerta(er.message);
      const x = todos.find(y => y.id === b.dataset.apr); await carregarMembros();
      if (tok) { const l = linkConvite(tok); abrirModal(`<h2 style="margin-top:0">✓ ${esc(x.nome)} agora é membro</h2><p>Mande o link de primeiro acesso:</p><input readonly value="${esc(l)}" data-sel><div class="linha-acoes" style="margin-top:10px"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(x.telefone, `Olá, ${x.nome.split(' ')[0]}! 🙏 Seu cadastro na ${nomeIgreja} foi aprovado. Crie sua senha pelo link:\n${l}`))}">Enviar convite no WhatsApp</a><button class="btn" data-fechar>Fechar</button></div>`); }
      else alertaRapido('Ligado ao cadastro que já existia ✓'); telaInscritos(f); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta inscrição?', 'Os dados e a foto da pessoa são apagados.', { sim: 'Excluir inscrição' })) return; const x = todos.find(y => y.id === b.dataset.del);
      if (x.foto) await sb.storage.from('inscricoes').remove([x.foto]); const { error: er } = await sb.from('inscricoes').delete().eq('id', x.id); if (er) return BS.alerta(er.message); telaInscritos(f); });
    $('isCsv').onclick = () => { const cols = ['nome', 'telefone', 'email', 'nascimento', 'sexo', 'cep', 'status', 'pagamento', 'valor_pago', 'presente_em', 'criado_em'];
      const ex = [...new Set(todos.flatMap(x => Object.keys(x.dados || {})))], en = ['logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'];
      const q2 = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = [cols.concat(en, ex.map(k => (xr.find(c => c.k === k) || {}).rot || k)).map(q2).join(';')].concat(todos.map(x => cols.map(c => x[c]).concat(en.map(k => (x.endereco || {})[k]), ex.map(k => (x.dados || {})[k])).map(q2).join(';'))).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = f.titulo.replace(/[^\w]+/g, '_') + '.csv'; a.click(); };
    if ($('isCracha')) $('isCracha').onclick = () => imprimirCrachas(f, ativos);
    if ($('isCheck')) $('isCheck').onclick = async () => {
      if (checkParar) { checkParar(); checkParar = null; $('isCheck').textContent = '📷 Check-in'; return; }
      try { checkParar = await BS.lerQR($('isCam'), async cod => { const { data: r, error: er } = await sb.rpc('evento_checkin', { p_form: f.id, p_codigo: cod }); const x = r && r[0];
        $('isRes').innerHTML = er ? `<div class="alerta-cri">❌ ${esc(er.message)}</div>` : `<div class="card" style="border:2px solid var(--ok);margin:10px 0"><h2 style="margin:0">${x.ja_estava ? '⚠️ Já tinha feito check-in' : '✅ Check-in feito'}</h2><p style="font-size:20px;margin:6px 0"><b>${esc(x.nome)}</b></p><p class="mut" style="margin:0">Pagamento: <b>${PAG[x.pagamento]}</b></p>${x.saude && (x.saude.alergias || x.saude.condicoes) ? `<div class="alerta-cri">⚠️ ${esc([x.saude.alergias, x.saude.condicoes].filter(Boolean).join(' · '))}</div>` : ''}</div>`; });
        $('isCheck').textContent = '⏹ Fechar câmera'; } catch (err) { BS.alerta(err.message || 'Não foi possível abrir a câmera.'); }
    };
  }
  async function imprimirCrachas(f, lista) {
    if (!lista.length) return BS.alerta('Nenhum inscrito ainda.');
    const w = window.open('', '_blank'); if (!w) return BS.alerta('Libere as janelas (pop-up) para imprimir.');
    w.document.write('<p style="font:16px sans-serif">Preparando crachás…</p>');
    const itens = [];
    for (const x of lista) itens.push({ x, foto: x.foto ? await BS.urlDe('inscricoes', x.foto) : null, qr: await BS.qrSvg(x.codigo, 90) });
    w.document.open(); w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Crachás · ${esc(f.titulo)}</title><style>
      @page{size:A4;margin:8mm}body{margin:0;font-family:Arial,sans-serif}.g{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
      .c{border:1px dashed #999;border-radius:4mm;height:62mm;padding:4mm;display:flex;gap:4mm;align-items:center;break-inside:avoid}
      .f{width:30mm;height:38mm;border-radius:3mm;background:#eee center/cover no-repeat;flex:none}.t{flex:1;min-width:0}
      .n{font-size:17pt;font-weight:700;line-height:1.1;margin-bottom:2mm}.e{font-size:9pt;color:#555}.q{margin-top:2mm}
      @media screen{body{padding:10px}.bt{margin-bottom:10px}}@media print{.bt{display:none}}</style></head><body>
      <button class="bt">🖨️ Imprimir</button><div class="g">${itens.map(({ x, foto, qr }) => `<div class="c"><div class="f" ${foto ? `style="background-image:url('${foto}')"` : ''}></div><div class="t"><div class="n">${esc(x.nome.split(' ').slice(0, 2).join(' '))}</div><div class="e">${esc(f.titulo)}</div><div class="q">${qr}</div></div></div>`).join('')}</div></body></html>`);
    w.document.close(); const bp = w.document.querySelector('.bt'); if (bp) bp.addEventListener('click', () => w.print()); // 1.80: sem onclick (CSP)
  }

  // ---------- 🧸 Ministério Infantil (equipe) ----------
  let infAba = 'criancas';
  const unTx = x => multiUnid() && x.unidade_id && nomeUnid(x.unidade_id) ? ' · ' + esc(nomeUnid(x.unidade_id)) : ''; // 1.73: congregação do culto
  async function telaInfantil() {
    const box = $('infAdm');
    const subs = [['criancas', '🧒 Crianças'], ['turmas', '🏫 Turmas'], ['cronograma', '📅 Cronograma'], ['presenca', '✅ Presença']];
    const topo = `${BS.cab('baby', 'Ministério Infantil', 'Crianças, turmas e cronograma', { ajuda: 'Os pais cadastram os filhos pelo app (Igreja → Meus filhos) e geram o QR no dia do culto. A professora lê o QR no Leitor de QR do painel, pelo celular.' })}
      <div class="linha-acoes" style="margin-bottom:12px">${subs.map(([k, t]) => `<button class="btn ${infAba === k ? 'pri' : ''}" data-ia="${k}">${t}</button>`).join('')}</div><div id="infC"></div>`;
    box.innerHTML = topo; box.querySelectorAll('[data-ia]').forEach(b => b.onclick = () => { infAba = b.dataset.ia; telaInfantil(); });
    const c = $('infC'), hj = hojeISO();
    if (infAba === 'turmas') {
      const { data, error } = await sb.from('infantil_turmas').select('*').order('idade_min'); if (!c.isConnected) return; // 1.85.1: trocou de aba/tela enquanto carregava
      if (error) { c.innerHTML = '<p class="erro">Rode o arquivo supabase/24_infantil.sql no Supabase.</p>'; return; }
      c.innerHTML = `<div class="lista">${data.map(t => `<div class="item" style="cursor:default${t.ativo ? '' : ';opacity:.55'}"><span style="flex:1"><b>${esc(t.nome)}</b><br><span class="mut">${t.idade_min} a ${t.idade_max} anos${t.sala ? ' · ' + esc(t.sala) : ''}</span></span><button class="btn peq" data-te="${t.id}">✏️ Editar</button><button class="btn peq" data-td="${t.id}">Excluir</button></div>`).join('') || '<p class="mut">Nenhuma turma. Crie por idade, ex.: Berçário 0–2, Kids 3–5, Juniores 6–9.</p>'}</div>
        <form id="fTu" class="grade card" style="margin-top:12px;align-items:end"><div><label for="tuN">Nova turma</label><input id="tuN" maxlength="60" required placeholder="Ex.: Kids 3–5"></div><div><label for="tuA">Idade de</label><input id="tuA" type="number" min="0" max="17" value="3"></div><div><label for="tuB">até</label><input id="tuB" type="number" min="0" max="17" value="5"></div><div><label for="tuS">Sala</label><input id="tuS" maxlength="60"></div><div><button class="btn pri">Adicionar</button></div></form>`;
      $('fTu').onsubmit = async e => { e.preventDefault(); const { error: er } = await sb.from('infantil_turmas').insert({ igreja_id: eu.igreja_id, nome: $('tuN').value.trim(), idade_min: +$('tuA').value, idade_max: +$('tuB').value, sala: $('tuS').value.trim() }); if (er) return BS.alerta(er.message); telaInfantil(); };
      c.querySelectorAll('[data-td]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta turma?', '', { sim: 'Excluir turma' })) return; await sb.from('infantil_turmas').delete().eq('id', b.dataset.td); telaInfantil(); });
      c.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { const t = data.find(x => x.id === b.dataset.te);
        abrirModal(`<h2 style="margin-top:0">✏️ ${esc(t.nome)}</h2><label for="teN">Nome</label><input id="teN" maxlength="60" value="${esc(t.nome)}"><div class="grade"><div><label for="teA">Idade de</label><input id="teA" type="number" min="0" max="17" value="${t.idade_min}"></div><div><label for="teB">até</label><input id="teB" type="number" min="0" max="17" value="${t.idade_max}"></div><div><label for="teS">Sala</label><input id="teS" maxlength="60" value="${esc(t.sala)}"></div></div>
          <label class="perm"><input type="checkbox" id="teAt" ${t.ativo ? 'checked' : ''}><span>Turma ativa</span></label><div class="linha-acoes"><button class="btn pri" id="teOk">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
        $('teOk').onclick = async () => { const { error: er } = await sb.from('infantil_turmas').update({ nome: $('teN').value.trim(), idade_min: +$('teA').value, idade_max: +$('teB').value, sala: $('teS').value.trim(), ativo: $('teAt').checked }).eq('id', t.id); if (er) return BS.alerta(er.message); fecharModal(); telaInfantil(); }; });
      return;
    }
    if (infAba === 'cronograma') {
      const [sR, aR] = await Promise.all([sb.from('infantil_sessoes').select('*').gte('data', hj).order('data').order('hora').limit(120), sb.from('agenda').select('*').eq('ativo', true)]); if (!c.isConnected) return; // 1.85.1: trocou de aba/tela enquanto carregava
      if (sR.error) { c.innerHTML = '<p class="erro">Rode o arquivo supabase/24_infantil.sql no Supabase.</p>'; return; }
      const ag = (aR.data || []).filter(a => a.data ? a.data >= hj && a.hora : agHorarios(a).length); // 1.73: também evento de um dia só
      c.innerHTML = `<div class="card"><b>Gerar a partir da Agenda</b><p class="mut" style="margin:4px 0">Programação semanal: cria um culto do Infantil para cada dia e horário do mês. Evento de um dia só: cria o culto na data dele.</p>
          <div class="grade" style="align-items:end"><div><label for="crA">Programação</label><select id="crA">${ag.map(a => `<option value="${a.id}">${esc(a.titulo)} · ${a.data ? dataBR(a.data) + ' ' + String(a.hora).slice(0, 5) : esc(hzTxt(agHorarios(a)))}${unTx(a)}</option>`).join('')}</select></div><div id="crMB"><label for="crM">Mês</label><input id="crM" type="month" value="${hj.slice(0, 7)}"></div><div><button class="btn pri" id="crGerar" ${ag.length ? '' : 'disabled'}>Gerar</button></div></div></div>
        <form id="fCr" class="grade card" style="margin-top:12px;align-items:end"><div><label for="crT">Ou adicione um culto</label><input id="crT" maxlength="120" required placeholder="Ex.: Culto da Família"></div><div><label for="crD">Data</label><input id="crD" type="date" required value="${hj}"></div><div><label for="crH">Hora</label><input id="crH" type="time" required value="18:00"></div>${selUnid('crU', unidGestor() || '', true)}<div><button class="btn">Adicionar</button></div></form>
        <div class="lista" style="margin-top:12px">${sR.data.map(x => `<div class="item" style="cursor:default"><span class="dot">${+x.data.slice(8)}</span><span style="flex:1"><b>${esc(x.titulo)}</b><br><span class="mut">${new Date(x.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })} · ${String(x.hora).slice(0, 5)}${unTx(x)}</span></span><span class="linha-acoes"><button class="btn peq" data-se="${x.id}">Editar</button><button class="btn peq perigo" data-sd="${x.id}">Excluir</button></span></div>`).join('') || '<p class="mut">Nenhum culto programado.</p>'}</div>`;
      $('fCr').onsubmit = async e => { e.preventDefault(); const { error: er } = await sb.from('infantil_sessoes').insert({ igreja_id: eu.igreja_id, unidade_id: $('crU') ? $('crU').value || null : unidGestor() || null, titulo: $('crT').value.trim(), data: $('crD').value, hora: $('crH').value }); if (er) return BS.alerta(/duplicate|unique/.test(er.message) ? 'Esse culto já está no cronograma.' : er.message); telaInfantil(); };
      // 1.85 · editar culto do cronograma (SQL 69 cria a política de edição se faltar)
      c.querySelectorAll('[data-se]').forEach(b => b.onclick = () => { const x = sR.data.find(y => y.id === b.dataset.se); if (!x) return;
        abrirModal(`<h2 style="margin-top:0">Editar culto do Infantil</h2><label for="seT">Nome</label><input id="seT" maxlength="120" value="${esc(x.titulo)}">
          <div class="grade"><div><label for="seD">Data</label><input id="seD" type="date" value="${x.data}"></div><div><label for="seH">Hora</label><input id="seH" type="time" value="${String(x.hora).slice(0, 5)}"></div>${selUnid('seU', x.unidade_id || '', true)}</div>
          <p class="mut" style="font-size:13px">Os check-ins já feitos continuam ligados a este culto.</p><div class="linha-acoes"><button class="btn pri" id="seOk">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
        $('seOk').onclick = async () => { const t = $('seT').value.trim(), d = $('seD').value, h = $('seH').value; if (!t || !d || !h) return BS.alerta('Preencha nome, data e hora.');
          const v = { titulo: t, data: d, hora: h }; if ($('seU')) v.unidade_id = $('seU').value || null;
          const bt = $('seOk'); bt.disabled = true;
          const { data: ok, error: er } = await sb.from('infantil_sessoes').update(v).eq('id', x.id).select('id'); bt.disabled = false;
          if (er) return BS.alerta(/duplicate|unique/.test(er.message) ? 'Já existe um culto do Infantil nesse dia e horário.' : er.message);
          if (!ok || !ok.length) return BS.alerta('Não foi possível salvar. Rode o 69_secretaria_mais.sql no Supabase.');
          fecharModal(); BS.aviso('Culto salvo'); telaInfantil(); }; });
      c.querySelectorAll('[data-sd]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir este culto do cronograma?', 'Os check-ins dele também saem.', { sim: 'Excluir culto' })) return; await sb.from('infantil_sessoes').delete().eq('id', b.dataset.sd); telaInfantil(); });
      const crMes = () => { const a = ag.find(x => x.id === $('crA').value); $('crMB').classList.toggle('oculto', !!(a && a.data)); }; $('crA').onchange = crMes; crMes();
      if ($('crGerar')) $('crGerar').onclick = async () => { const a = ag.find(x => x.id === $('crA').value), [y, m] = $('crM').value.split('-').map(Number), regs = [];
        if (a.data) regs.push({ igreja_id: eu.igreja_id, unidade_id: a.unidade_id, titulo: a.titulo, data: a.data, hora: String(a.hora).slice(0, 5) });
        else         for (let d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) { const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          if (iso < hj || (a.inicio && iso < a.inicio) || (a.fim && iso > a.fim)) continue; agHorarios(a).filter(h => h.d === d.getDay()).forEach(h => regs.push({ igreja_id: eu.igreja_id, unidade_id: a.unidade_id, titulo: a.titulo, data: iso, hora: h.h })); }
        if (!regs.length) return BS.alerta('Nenhum horário dessa programação no mês escolhido.');
        const gr = ch => sb.from('infantil_sessoes').upsert(regs, { onConflict: ch, ignoreDuplicates: true }).select('id');
        let { data: nv, error: er } = await gr('igreja_id,data,hora,titulo,unidade_id');
        if (er && er.code === '42P10') ({ data: nv, error: er } = await gr('igreja_id,data,hora,titulo')); // antes do SQL 56
        if (er) return BS.alerta(er.message); const ja = regs.length - (nv || []).length;
        alertaRapido((nv || []).length + ' culto(s) criado(s) ✓' + (ja ? ' · ' + ja + ' já existia(m)' : '')); telaInfantil(); };
      return;
    }
    if (infAba === 'presenca') {
      const { data: ss, error } = await sb.from('infantil_sessoes').select('*').lte('data', hj).order('data', { ascending: false }).order('hora', { ascending: false }).limit(30); if (!c.isConnected) return; // 1.85.1: trocou de aba/tela enquanto carregava
      if (error) { c.innerHTML = '<p class="erro">Rode o arquivo supabase/24_infantil.sql no Supabase.</p>'; return; }
      c.innerHTML = `<div class="linha-acoes"><select id="prS">${ss.map(x => `<option value="${x.id}">${dataBR(x.data)} · ${String(x.hora).slice(0, 5)} · ${esc(x.titulo)}${unTx(x)}</option>`).join('')}</select></div><div id="prL" style="margin-top:10px"></div>`;
      const pinta = async () => { if (!ss.length) return ($('prL').innerHTML = '<p class="mut">Nenhum culto ainda.</p>'); const { data: l, error: e2 } = await sb.rpc('infantil_lista', { p_sessao: $('prS').value }); if (!$('prL')) return; if (e2) return ($('prL').innerHTML = `<p class="erro">${esc(e2.message)}</p>`);
        const st = { reservado: 'não veio', presente: 'ainda na sala', saiu: 'presente' };
        $('prL').innerHTML = `<div class="resumo"><div class="card"><b>${l.filter(x => x.status !== 'reservado').length}</b>presentes</div><div class="card"><b>${l.filter(x => x.status === 'reservado').length}</b>geraram QR e não vieram</div></div>
          <div class="lista" style="margin-top:10px">${l.map(x => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(x.nome)}</b> ${x.tem_alerta ? '⚠️' : ''}<br><span class="mut">${x.idade} anos · ${esc(x.turma || '—')}${x.unidade ? ' · ⛪ ' + esc(x.unidade) : ''}${x.entrada_em ? ' · entrou ' + new Date(x.entrada_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}${x.saida_em ? ' · saiu ' + new Date(x.saida_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</span></span><span class="pill ${x.status === 'reservado' ? '' : 'ok'}">${st[x.status]}</span></div>`).join('') || '<p class="mut">Nenhum check-in.</p>'}</div>`; };
      if ($('prS')) $('prS').onchange = pinta; pinta(); return;
    }
    const { data, error } = await BS.todos(() => sb.from('criancas').select('*').order('nome').order('id')); if (!c.isConnected) return; // 1.85.1: trocou de aba/tela enquanto carregava
    if (error) { c.innerHTML = '<p class="erro">Rode o arquivo supabase/24_infantil.sql no Supabase.</p>'; return; }
    const idade = n => Math.floor((Date.now() - new Date(n + 'T12:00')) / 31557600000);
    c.innerHTML = `<div class="linha-acoes"><input id="crQ" placeholder="Buscar criança…" style="flex:1"><button class="btn pri" id="crNova">+ Criança visitante</button></div>
      <div class="lista" style="margin-top:10px" id="crL">${data.map(x => `<div class="item" style="cursor:default${x.ativo ? '' : ';opacity:.55'}" data-nm="${esc(BS.norm ? BS.norm(x.nome) : x.nome.toLowerCase())}"><span style="flex:1"><b>${esc(x.nome)}</b> ${x.alergias ? '<span class="pill parado">⚠️ alergia</span>' : ''}${x.atencao ? ' <span class="pill pend">💛 atenção</span>' : ''}<br>
        <span class="mut">${idade(x.nascimento)} anos${x.consentimento_em ? '' : ' · sem autorização dos pais'}</span></span>${x.foto ? `<button class="btn peq" data-cf="${esc(x.foto)}">🖼️ Ver foto</button>` : ''}<button class="btn peq" data-ce="${x.id}">✏️ Editar</button></div>`).join('') || '<p class="mut">Nenhuma criança cadastrada. Os pais cadastram pelo app.</p>'}</div>`;
    $('crQ').oninput = e => { const q = e.target.value.toLowerCase(); c.querySelectorAll('[data-nm]').forEach(el => el.classList.toggle('oculto', q && !el.dataset.nm.toLowerCase().includes(q))); };
    c.querySelectorAll('[data-cf]').forEach(b => b.onclick = async () => { const u = await BS.urlDe('infantil', b.dataset.cf); if (u) abrirModal(`<img src="${esc(u)}" alt="Foto" style="max-width:100%;border-radius:14px"><div class="linha-acoes" style="margin-top:10px"><button class="btn" data-fechar>Fechar</button></div>`); });
    const form = x => { const p = x || {};
      abrirModal(`<h2 style="margin-top:0">${x ? '✏️ ' + esc(p.nome) : '🧒 Criança visitante'}</h2>
        <label for="ckN">Nome</label><input id="ckN" maxlength="120" value="${esc(p.nome || '')}"><div class="grade"><div><label for="ckD">Nascimento</label><input id="ckD" type="date" value="${p.nascimento || ''}"></div><div><label for="ckS">Sexo</label><select id="ckS"><option value="">—</option><option value="F" ${p.sexo === 'F' ? 'selected' : ''}>Menina</option><option value="M" ${p.sexo === 'M' ? 'selected' : ''}>Menino</option></select></div></div>
        <label for="ckA">⚠️ Alergias</label><input id="ckA" maxlength="600" value="${esc(p.alergias || '')}"><label for="ckR">Restrições alimentares</label><input id="ckR" maxlength="600" value="${esc(p.restricoes || '')}">
        <label for="ckM">Medicamentos</label><input id="ckM" maxlength="600" value="${esc(p.medicamentos || '')}"><label for="ckT">💛 Atenção especial</label><textarea id="ckT" maxlength="800" style="min-height:60px">${esc(p.atencao || '')}</textarea>
        <label for="ckO">Observações da equipe</label><textarea id="ckO" maxlength="800" style="min-height:50px">${esc(p.obs || '')}</textarea>
        <label for="ckAu">Quem pode buscar (nome, parentesco, WhatsApp — um por linha)</label><textarea id="ckAu" style="min-height:60px">${esc((p.autorizados || []).map(a => [a.nome, a.parentesco, a.telefone].filter(Boolean).join(', ')).join('\n'))}</textarea>
        ${x ? `<label class="perm"><input type="checkbox" id="ckAt" ${p.ativo ? 'checked' : ''}><span>Cadastro ativo</span></label>` : ''}
        <p class="erro" id="ckErro"></p><div class="linha-acoes"><button class="btn pri" id="ckOk">Salvar</button><button class="btn" data-fechar>Cancelar</button>${x ? '<button class="btn perigo" id="ckDel" style="margin-left:auto">🗑 Excluir</button>' : ''}</div>`);
      if ($('ckDel')) $('ckDel').onclick = async () => { if (!await BS.excluir('Excluir o cadastro de ' + p.nome + '?', 'Se já tiver presenças, a ficha é arquivada para manter o histórico.', { sim: 'Excluir cadastro' })) return;
        const { data: r, error: er } = await sb.rpc('excluir_crianca', { p_id: x.id }); if (er) return ($('ckErro').textContent = /excluir_crianca/.test(er.message) ? 'Rode o 30_funcoes_cargo_excluir.sql.' : er.message);
        if (String(r || '').startsWith('apagada:')) await sb.storage.from('infantil').remove([String(r).slice(8)]).catch(() => {});
        fecharModal(); alertaRapido(r === 'arquivada' ? 'Ficha arquivada (tinha presenças).' : 'Cadastro excluído.'); telaInfantil(); };
      $('ckOk').onclick = async () => {
        const aut = $('ckAu').value.split('\n').map(l => l.split(',').map(t => t.trim())).filter(a => a[0] && a[0].length >= 2).map(([nome, parentesco, telefone]) => ({ nome, parentesco: parentesco || '', telefone: telefone || '' }));
        const { error: er } = await sb.rpc('salvar_crianca', { p_id: x ? x.id : null, p: { nome: $('ckN').value.trim(), nascimento: $('ckD').value, sexo: $('ckS').value, alergias: $('ckA').value.trim(), restricoes: $('ckR').value.trim(),
          medicamentos: $('ckM').value.trim(), atencao: $('ckT').value.trim(), obs: $('ckO').value.trim(), autorizados: aut, consentimento: false } });
        if (er) return ($('ckErro').textContent = er.message);
        if (x && $('ckAt').checked !== x.ativo) await sb.from('criancas').update({ ativo: $('ckAt').checked }).eq('id', x.id);
        fecharModal(); alertaRapido('Salvo ✓'); telaInfantil(); }; };
    $('crNova').onclick = () => form(null);
    c.querySelectorAll('[data-ce]').forEach(b => b.onclick = () => form(data.find(x => x.id === b.dataset.ce)));
  }

  // ---------- 📄 Plano a partir de PDF ou texto (lido no navegador; o PDF não é guardado) ----------
  async function lerPdf(arq, aoProgresso) {
    await BS.carregarScript('assets/lib/pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/lib/pdf.worker.min.js';
    const pdf = await window.pdfjsLib.getDocument({ data: await arq.arrayBuffer() }).promise, pags = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const tc = await (await pdf.getPage(i)).getTextContent(); let txt = '', y = null;
      for (const it of tc.items) { const yy = it.transform ? Math.round(it.transform[5]) : y; if (y !== null && yy !== y) txt += '\n'; txt += it.str; y = yy; }
      pags.push(txt.replace(/[ \t]+\n/g, '\n').trim()); aoProgresso && aoProgresso(i, pdf.numPages);
    }
    return pags;
  }
  function dividirTexto(pags, modo, n) {
    const tudo = pags.join('\n\n'), dias = [];
    if (modo === 'paginas') { for (let i = 0; i < pags.length; i += n) dias.push({ titulo: `Páginas ${i + 1}${n > 1 ? '–' + Math.min(pags.length, i + n) : ''}`, texto: pags.slice(i, i + n).join('\n\n') }); }
    else if (modo === 'titulos') {
      const ehTit = l => { const t = l.trim(); return t.length >= 3 && t.length <= 80 && (/^(cap[íi]tulo|parte|li[çc][ãa]o|semana|dia|estudo)\b/i.test(t) || /^\d{1,3}[.)\-–]\s+\S/.test(t) || (t === t.toUpperCase() && /[A-ZÀ-Ú]{3}/.test(t) && !/[.,;]$/.test(t))); };
      let atual = null; tudo.split('\n').forEach(l => { if (ehTit(l)) { if (atual && atual.texto.trim()) dias.push(atual); atual = { titulo: l.trim().slice(0, 160), texto: '' }; } else { atual = atual || { titulo: 'Introdução', texto: '' }; atual.texto += l + '\n'; } });
      if (atual && atual.texto.trim()) dias.push(atual);
    } else { const ps = tudo.split(/\n\s*\n/).map(p => p.replace(/\n/g, ' ').trim()).filter(Boolean), tam = Math.ceil(ps.length / Math.max(1, n));
      for (let i = 0; i < ps.length; i += tam) dias.push({ titulo: `Dia ${dias.length + 1}`, texto: ps.slice(i, i + tam).join('\n\n') }); }
    return dias.filter(d => d.texto.trim()).slice(0, 730).map((d, i) => ({ titulo: d.titulo || `Dia ${i + 1}`, texto: d.texto.trim().slice(0, 30000) }));
  }
  function planoDeTexto() {
    const box = $('planosAdm'); let pags = null, dias = [];
    box.innerHTML = `${BS.cab('file', 'Plano a partir de PDF ou texto', '', { vt: 'ptVolta' })}
      <div class="card"><p class="mut" style="margin-top:0">O navegador lê o PDF e separa em dias. Você revisa e edita antes de publicar. O PDF não fica guardado, só o texto.<br>
        <b>Use só material que a igreja pode usar</b> (próprio ou de domínio público). PDF escaneado (foto do texto) não pode ser lido.</p>
        <label for="ptT">Título do plano</label><input id="ptT" maxlength="120" placeholder="Ex.: Estudo do livro de Rute">
        <label for="ptArq">Arquivo PDF</label><input id="ptArq" type="file" accept="application/pdf"><p class="mut" id="ptEst" style="font-size:13px"></p>
        <label for="ptTxt">…ou cole o texto aqui</label><textarea id="ptTxt" style="min-height:120px" placeholder="Separe os dias com títulos (Capítulo 1, Dia 1…) ou deixe em parágrafos."></textarea>
        <div class="grade" style="align-items:end"><div><label for="ptM">Como dividir</label><select id="ptM"><option value="titulos">Pelos títulos (Capítulo, Dia, Lição…)</option><option value="paginas">Por páginas do PDF</option><option value="partes">Em partes iguais</option></select></div>
          <div><label for="ptN">Páginas por dia / nº de dias</label><input id="ptN" type="number" min="1" max="730" value="7"></div><div><button class="btn pri" id="ptDiv">Separar em dias</button></div></div></div>
      <div id="ptDias"></div>`;
    $('ptVolta').onclick = () => telaPlanos();
    $('ptArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 30 * 1048576) return ($('ptEst').textContent = 'PDF muito grande (máximo 30 MB).');
      try { pags = await lerPdf(f, (i, t) => { $('ptEst').textContent = `Lendo página ${i} de ${t}…`; }); const letras = pags.join('').replace(/\s/g, '').length;
        $('ptEst').textContent = letras < 200 ? '⚠️ Quase não há texto: o PDF parece escaneado (imagem). Cole o texto manualmente.' : `✓ ${pags.length} páginas lidas.`; if (!$('ptT').value) $('ptT').value = f.name.replace(/\.pdf$/i, '').slice(0, 120); }
      catch (err) { $('ptEst').textContent = 'Não foi possível ler o PDF: ' + err.message; } };
    const pintar = () => { $('ptDias').innerHTML = dias.length ? `<h2>${dias.length} dias</h2><p class="mut">Revise os títulos e os textos. Você pode juntar ou apagar dias.</p>
      ${dias.map((d, i) => `<div class="card" style="margin-bottom:10px"><div class="linha-acoes"><b style="min-width:3em">Dia ${i + 1}</b><input data-dt="${i}" maxlength="160" value="${esc(d.titulo)}" style="flex:1">${i ? `<button class="btn peq" data-jn="${i}" title="Juntar com o dia anterior">⤴ Juntar</button>` : ''}<button class="btn peq" data-dx="${i}">✕</button></div>
        <details><summary class="mut" style="cursor:pointer;margin-top:6px">${esc(d.texto.slice(0, 120))}… (${d.texto.length} letras)</summary><textarea data-dd="${i}" style="min-height:160px;margin-top:6px">${esc(d.texto)}</textarea></details></div>`).join('')}
      <label class="perm"><input type="checkbox" id="ptDir"><span><b>Este material é próprio, de domínio público ou temos autorização para usar.</b><small>Se for gratuito em outro site, prefira montar o plano com o link.</small></span></label>
      <div class="grade" style="align-items:end"><div><label for="ptDu">Duração do plano (dias)</label><input id="ptDu" type="number" min="1" max="730" value="${dias.length}"></div><div><label class="perm"><input type="checkbox" id="ptPub"><span>Publicar agora</span></label></div><div><button class="btn pri" id="ptSalvar">Salvar plano</button></div></div><p class="erro" id="ptErro"></p>` : '';
      $('ptDias').querySelectorAll('[data-dt]').forEach(el => el.oninput = () => { dias[+el.dataset.dt].titulo = el.value; });
      $('ptDias').querySelectorAll('[data-dd]').forEach(el => el.oninput = () => { dias[+el.dataset.dd].texto = el.value; });
      $('ptDias').querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { dias.splice(+b.dataset.dx, 1); pintar(); });
      $('ptDias').querySelectorAll('[data-jn]').forEach(b => b.onclick = () => { const i = +b.dataset.jn; dias[i - 1].texto += '\n\n' + dias[i].texto; dias.splice(i, 1); pintar(); });
      if ($('ptSalvar')) $('ptSalvar').onclick = salvar; };
    $('ptDiv').onclick = () => { const txt = $('ptTxt').value.trim(), base = txt ? [txt] : pags;
      if (!base || !base.length) return BS.alerta('Escolha um PDF ou cole um texto.');
      const modo = txt && $('ptM').value === 'paginas' ? 'partes' : $('ptM').value; dias = dividirTexto(base, modo, Math.max(1, +$('ptN').value || 7));
      if (modo === 'titulos' && dias.length < 2) { dias = dividirTexto(base, 'partes', Math.max(1, +$('ptN').value || 7)); alertaRapido('Não achei títulos: dividi em partes iguais.'); }
      pintar(); };
    async function salvar() {
      const tit = $('ptT').value.trim(); if (tit.length < 2) return ($('ptErro').textContent = 'Dê um título ao plano.');
      if (dias.some(d => !d.titulo.trim())) return ($('ptErro').textContent = 'Todo dia precisa de um título.');
      if (!$('ptDir').checked) return ($('ptErro').textContent = 'Confirme que a igreja pode usar este material.');
      $('ptSalvar').disabled = true;
      const { data: pl, error } = await sb.from('planos').insert({ igreja_id: eu.igreja_id, titulo: tit, descricao: 'Plano de leitura em ' + dias.length + ' dias.', dias: Math.min(730, Math.max(1, +$('ptDu').value || dias.length)), itens: [], publicado: false }).select('id').single();
      if (error) { $('ptSalvar').disabled = false; return ($('ptErro').textContent = error.message); }
      const { error: e2 } = await sb.from('plano_textos').insert(dias.map((d, i) => ({ plano_id: pl.id, n: i + 1, titulo: d.titulo.trim().slice(0, 160), texto: d.texto })));
      if (e2) { await sb.from('planos').delete().eq('id', pl.id); $('ptSalvar').disabled = false; return ($('ptErro').textContent = /plano_textos/.test(e2.message) ? 'Rode o arquivo supabase/22_alertas_anexos.sql.' : e2.message); }
      await sb.from('planos').update({ itens: dias.map((d, i) => ({ t: 'x', v: pl.id + ':' + (i + 1), n: d.titulo.trim().slice(0, 160) })), publicado: $('ptPub').checked }).eq('id', pl.id);
      alertaRapido('Plano criado ✓'); telaPlanos();
    }
  }

  // ---------- 📚 Biblioteca (painel): todos os links, adicionar, editar, ocultar ----------
  let bibF = '';
  async function telaBiblioteca() {
    const box = $('bibAdm');
    const { data, error } = await sb.from('links').select('*').order('criado_em', { ascending: false }).limit(800);
    if (error) { box.innerHTML = BS.cab('library', 'Biblioteca', '') + '<p class="erro">Rode o arquivo supabase/25_links.sql no Supabase.</p>'; return; }
    const ORI = { biblioteca: 'Biblioteca', recado: 'Recado', celula: 'Célula', discipulado: 'Discipulado' };
    const lista = (data || []).filter(l => !bibF || l.tipo === bibF);
    box.innerHTML = `${BS.cab('library', 'Biblioteca', 'Todos os links publicados na igreja', { ajuda: 'Todos os links publicados na igreja ficam aqui, separados por tipo. Os membros veem no app em Mais → Biblioteca (os da célula e do discipulado só quem participa).' })}
      <form id="fBib" class="card"><b>Adicionar à biblioteca</b><div class="grade"><div><label for="bbU">Link</label><input id="bbU" inputmode="url" maxlength="500" placeholder="https://…" required></div><div><label for="bbT">Título</label><input id="bbT" maxlength="160" required></div>
        <div><label for="bbTp">Tipo</label><select id="bbTp">${Object.entries(BS.TIPOS_LINK).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div></div>
        <div class="grade"><div><label for="bbA">Autor / pregador (opcional)</label><input id="bbA" maxlength="120"></div><div><label for="bbD">Por que indicamos (opcional)</label><input id="bbD" maxlength="500"></div>${selUnid('bbUn', unidGestor() || '', true)}</div>
        <p class="erro" id="bbErro"></p><button class="btn pri">Adicionar</button></form>
      <div class="linha-acoes" style="margin:12px 0"><select id="bbF"><option value="">Todos os tipos (${(data || []).length})</option>${Object.entries(BS.TIPOS_LINK).map(([k, t]) => `<option value="${k}" ${bibF === k ? 'selected' : ''}>${t} (${(data || []).filter(l => l.tipo === k).length})</option>`).join('')}</select></div>
      <div>${lista.map(l => `<div class="card" style="margin-bottom:8px;${l.oculto ? 'opacity:.55' : ''}">${BS.cartaoLink(l, (l.celula_id ? 'Célula' : l.discipulado_id ? 'Discipulado' : ORI[l.origem]) + ' · ' + dataBR(l.criado_em.slice(0, 10)))}
        <div class="linha-acoes"><button class="btn peq" data-be="${l.id}">✏️ Editar</button><button class="btn peq" data-bo="${l.id}" data-v="${l.oculto ? 0 : 1}">${l.oculto ? 'Mostrar' : 'Ocultar'}</button><button class="btn peq" data-bx="${l.id}">Remover</button>${l.oculto ? ' <span class="pill">oculto</span>' : ''}</div></div>`).join('') || '<p class="mut">Nenhum link ainda.</p>'}</div>`;
    BS.ligarYouTube(box);
    $('bbU').onchange = () => { const u = $('bbU').value.trim(); if (u) $('bbTp').value = BS.tipoSugerido(u); };
    $('bbF').onchange = e => { bibF = e.target.value; telaBiblioteca(); };
    $('fBib').onsubmit = async e => { e.preventDefault(); const u = $('bbU').value.trim(); if (!BS.urlOk(u)) return ($('bbErro').textContent = 'Link inválido: use o endereço completo começando com https://');
      const { error: er } = await sb.from('links').insert({ igreja_id: eu.igreja_id, url: u, titulo: $('bbT').value.trim(), tipo: $('bbTp').value, autor: $('bbA').value.trim(), descricao: $('bbD').value.trim(), origem: 'biblioteca', unidade_id: $('bbUn') ? $('bbUn').value || null : null });
      if (er) return ($('bbErro').textContent = er.message); alertaRapido('Adicionado ✓'); telaBiblioteca(); };
    box.querySelectorAll('[data-bo]').forEach(b => b.onclick = async () => { const { error: er } = await sb.from('links').update({ oculto: b.dataset.v === '1' }).eq('id', b.dataset.bo); if (er) return BS.alerta(er.message); telaBiblioteca(); });
    box.querySelectorAll('[data-bx]').forEach(b => b.onclick = () => BS.desfazer({ css: BS.itemDe('.card', 'data-bx', b.dataset.bx), txt: 'Link removido', plural: 'links removidos', apagar: () => sb.from('links').delete().eq('id', b.dataset.bx), depois: telaBiblioteca }));
    box.querySelectorAll('[data-be]').forEach(b => b.onclick = () => { const l = data.find(x => x.id === b.dataset.be);
      abrirModal(`<h2 style="margin-top:0">✏️ Link</h2><label for="beU">Link</label><input id="beU" maxlength="500" value="${esc(l.url)}"><label for="beT">Título</label><input id="beT" maxlength="160" value="${esc(l.titulo)}">
        <div class="grade"><div><label for="beTp">Tipo</label><select id="beTp">${Object.entries(BS.TIPOS_LINK).map(([k, t]) => `<option value="${k}" ${l.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label for="beA">Autor / pregador</label><input id="beA" maxlength="120" value="${esc(l.autor)}"></div></div>
        <label for="beD">Por que indicamos</label><input id="beD" maxlength="500" value="${esc(l.descricao)}"><p class="erro" id="beErro"></p><div class="linha-acoes"><button class="btn pri" id="beOk">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('beOk').onclick = async () => { const u = $('beU').value.trim(); if (!BS.urlOk(u)) return ($('beErro').textContent = 'Link inválido.');
        const { error: er } = await sb.from('links').update({ url: u, titulo: $('beT').value.trim(), tipo: $('beTp').value, autor: $('beA').value.trim(), descricao: $('beD').value.trim() }).eq('id', l.id);
        if (er) return ($('beErro').textContent = er.message); fecharModal(); telaBiblioteca(); }; });
  }

  // ---------- 🚨 Erros (plataforma: todas as igrejas) · 🩺 Saúde (admin: só a igreja dele) ----------
  let errFiltro = { ig: '', st: 'abertos', or: '' };
  const ORIG = { app: '📱 app', painel: '🖥️ painel', servidor: '⚙️ servidor', relato: '🛟 relato' };
  // 📨 registro de envios: mostra cada recado/alerta processado e o que aconteceu
  async function painelEnvios(alvo) {
    const { data, error } = await sb.from('envios_log').select('*').order('criado_em', { ascending: false }).limit(40);
    if (error) { alvo.innerHTML = '<p class="mut">Rode o 31_envios_log.sql para ver o registro de envios.</p>'; return; }
    alvo.innerHTML = `<h2>📨 Envios recentes</h2><p class="mut" style="font-size:13px">Cada recado e aviso que o sistema mandou. "Sem celular" = a pessoa não ativou as notificações no aparelho (ela ainda vê no 🔔).</p>
      ${(data || []).length ? `<div class="tabela-rol"><table class="tab"><thead><tr><th>Quando</th><th>Tipo</th><th>Título</th><th>Pessoas</th><th>🔔 Alertas</th><th>📱 Desceu</th><th>Sem celular</th><th>Falhas</th><th>Detalhe</th></tr></thead><tbody>
      ${data.map(x => `<tr${x.push_falha || x.tipo === 'falha' ? ' class="ln-falha"' : ''}><td>${new Date(x.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(x.tipo)}</td><td>${esc(x.titulo || '')}</td><td>${x.alvos}</td><td>${x.alertas}</td><td>${x.push_ok}</td><td>${x.sem_celular}</td><td>${x.push_falha}</td><td style="font-size:12px">${esc(x.detalhe || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Nada enviado ainda. Mande um recado e espere 1 minuto.</p>'}`;
  }
  async function telaErros(todas) {
    const box = $('errosAdm');
    const [eR, iR] = await Promise.all([sb.from('erros_log').select('*').order('ultimo_em', { ascending: false }).limit(400), todas ? sb.rpc('super_painel') : Promise.resolve({ data: [] })]);
    if (eR.error) { box.innerHTML = `${BS.cab('pulse', todas ? 'Erros' : 'Saúde do sistema', '')}<p class="erro">Rode o arquivo supabase/21_plataforma.sql no Supabase.</p>`; return; }
    const igs = new Map((iR.data || []).map(i => [i.id, i.nome]));
    let lista = eR.data || [];
    if (!todas) lista = lista.filter(e => e.igreja_id === eu.igreja_id);
    const abertos = lista.filter(e => e.status !== 'resolvido'), dia = lista.filter(e => Date.now() - new Date(e.ultimo_em) < 864e5);
    const vis = lista.filter(e => (!errFiltro.ig || (errFiltro.ig === '-' ? !e.igreja_id : e.igreja_id === errFiltro.ig)) && (!errFiltro.or || e.origem === errFiltro.or)
      && (errFiltro.st === 'todos' || (errFiltro.st === 'abertos' ? e.status !== 'resolvido' : e.status === errFiltro.st)));
    const ST = { novo: '<span class="pill parado">novo</span>', visto: '<span class="pill pend">visto</span>', resolvido: '<span class="pill ok">resolvido</span>' };
    box.innerHTML = `${BS.cab('pulse', todas ? 'Erros de todas as igrejas' : 'Saúde do sistema', 'Erros e envios')}
      <p class="mut">${todas ? 'Cada erro igual vira uma linha só, com a contagem. Você recebe aviso no celular quando surge um erro novo e um resumo às 8h.' : 'Problemas que aconteceram no app da sua igreja e relatos enviados pelos membros. A equipe do Gideão também recebe e trata os erros técnicos.'}</p>
      <div class="resumo"><div class="card"><b>${abertos.length}</b>em aberto</div><div class="card"><b>${dia.reduce((t, e) => t + e.contagem, 0)}</b>ocorrências em 24h</div><div class="card"><b>${lista.filter(e => e.origem === 'relato' && e.status !== 'resolvido').length}</b>relatos de membros</div></div>
      <div class="linha-acoes" style="margin:12px 0">${todas ? `<select id="erIg"><option value="">Todas as igrejas</option><option value="-" ${errFiltro.ig === '-' ? 'selected' : ''}>Antes do login / servidor</option>${[...igs].map(([id, n]) => `<option value="${id}" ${errFiltro.ig === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
        <select id="erSt">${[['abertos', 'Em aberto'], ['novo', 'Novos'], ['visto', 'Vistos'], ['resolvido', 'Resolvidos'], ['todos', 'Todos']].map(([k, t]) => `<option value="${k}" ${errFiltro.st === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select id="erOr"><option value="">Todas as origens</option>${Object.entries(ORIG).map(([k, t]) => `<option value="${k}" ${errFiltro.or === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="lista">${vis.map(e => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1;min-width:0"><b>${e.origem === 'relato' ? '🛟 ' : ''}${esc(e.mensagem)}</b> ${ST[e.status]}<br>
        <span class="mut" style="font-size:13px">${ORIG[e.origem] || esc(e.origem)}${todas ? ' · ' + esc(e.igreja_id ? igs.get(e.igreja_id) || 'igreja' : 'antes do login') : ''}${e.unidade_id && multiUnid() ? ' · ' + esc(nomeUnid(e.unidade_id)) : ''} · <b>${e.contagem}×</b> · ${e.usuarios.length} pessoa(s) · último ${quando(e.ultimo_em)} ${new Date(e.ultimo_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${e.tela ? ' · ' + esc(e.tela) : ''}${e.versao ? ' · v' + esc(e.versao) : ''}</span>
        ${todas && (e.detalhe || e.aparelho) ? `<details style="margin-top:4px"><summary class="mut" style="font-size:13px;cursor:pointer">detalhes técnicos</summary><pre style="white-space:pre-wrap;font-size:12px;margin:6px 0">${esc(e.detalhe)}\n${esc(e.aparelho)}</pre></details>` : ''}</span>
        ${e.status === 'novo' ? `<button class="btn peq" data-est="${e.id}" data-v="visto">Visto</button>` : ''}${e.status !== 'resolvido' ? `<button class="btn peq pri" data-est="${e.id}" data-v="resolvido">Resolvido</button>` : `<button class="btn peq" data-est="${e.id}" data-v="novo">Reabrir</button>`}</div>`).join('') || '<p class="mut">Nenhum erro aqui. 🙌</p>'}</div>`;
    const f = (id, k) => { if ($(id)) $(id).onchange = ev => { errFiltro[k] = ev.target.value; telaErros(todas); }; };
    f('erIg', 'ig'); f('erSt', 'st'); f('erOr', 'or');
    box.querySelectorAll('[data-est]').forEach(b => b.onclick = async () => { const { error } = await sb.rpc('erro_status', { p_id: +b.dataset.est, p_status: b.dataset.v }); if (error) return BS.alerta(error.message); telaErros(todas); });
  }

  // ---------- 🏢 Igrejas (plataforma): situação, plano, recursos, números e saúde ----------
  const SIT = { teste: '<span class="pill pend">teste</span>', ativa: '<span class="pill ok">ativa</span>', suspensa: '<span class="pill parado">suspensa</span>', cancelada: '<span class="pill">cancelada</span>' };
  async function telaIgrejas(novo) {
    const box = $('igrejasAdm');
    let { data, error } = await sb.rpc('super_painel');
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/21_plataforma.sql.</p>`; return; }
    const hoje = hojeISO(), ativas = data.filter(r => r.situacao === 'ativa').length, vence = data.filter(r => r.vencimento && r.vencimento <= hoje && ['ativa', 'teste'].includes(r.situacao));
    box.innerHTML = `${BS.cab('building', 'Igrejas da plataforma', 'Cada igreja com as suas unidades', { ajuda: 'Cada igreja é uma matriz com as suas unidades. Uma atualização vale para todas. Crie uma igreja e envie o link de primeiro acesso ao responsável.' })}
      <div class="resumo"><div class="card"><b>${data.length}</b>igrejas</div><div class="card"><b>${ativas}</b>ativas</div><div class="card"><b>${data.reduce((t, r) => t + r.ativos_7d, 0)}</b>pessoas ativas (7 dias)</div><div class="card"><b>${data.reduce((t, r) => t + r.erros_abertos, 0)}</b>erros em aberto</div></div>
      ${vence.length ? `<div class="card" style="border-color:var(--erro);margin-top:12px">⚠️ Vencimento chegou: ${vence.map(r => esc(r.nome)).join(', ')}</div>` : ''}
      ${novo ? `<div class="card" style="border-color:var(--ok);margin-top:12px"><h3 style="margin-top:0">✓ ${esc(novo.igreja)} criada</h3><p>Link de primeiro acesso de <b>${esc(novo.nome)}</b>:</p><p><input readonly value="${esc(novo.link)}" data-sel></p>
        <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(novo.tel, novo.msg))}">Enviar no WhatsApp</a><button class="btn" id="igCopiar">Copiar link</button></div></div>` : ''}
      <div class="lista" style="margin-top:12px">${data.map(r => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${esc(r.nome)}</b> ${SIT[r.situacao] || ''} <span class="tag">${esc(r.plano)}</span>${r.id === eu.igreja_id ? ' <span class="mut">(sua)</span>' : ''}<br>
        <span class="mut" style="font-size:13px">${r.cidade ? esc(r.cidade) + ' · ' : ''}${r.ativados}/${r.membros} com acesso · ${r.ativos_7d} ativos em 7 dias · ${r.celulas} células · ${r.unidades} unidade(s) · último acesso ${quando(r.ultimo_acesso)}</span><br>
        <span class="mut" style="font-size:13px">Admin: ${esc(r.admins || '—')}${r.responsavel ? ' · Responsável: ' + esc(r.responsavel) : ''}${r.vencimento ? ' · vence ' + dataBR(r.vencimento) : ''}${(r.recursos_off || []).length ? ' · desligado: ' + r.recursos_off.map(nomeModulo).map(esc).join(', ') : ''}</span>
        ${r.erros_abertos ? `<br><a href="#" data-verr="${r.id}" style="font-size:13px;color:var(--erro)">🚨 ${r.erros_abertos} erro(s) em aberto · ${r.erros_7d} ocorrências em 7 dias</a>` : ''}</span>
        <button class="btn peq" data-iged="${r.id}">✏️ Editar</button></div>`).join('')}</div>
      <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Nova igreja</h3>
        <form id="fIgNova"><label for="niN">Nome da igreja</label><input id="niN" maxlength="120" required>
        <label for="niC">Cidade</label><input id="niC" maxlength="80">
        <label for="niP">Nome do pastor ou responsável</label><input id="niP" maxlength="120" required>
        <label for="niT">WhatsApp do responsável</label><input id="niT" inputmode="tel" placeholder="(21) 99999-9999" required>
        <p class="erro" id="niErro"></p><button class="btn pri">Criar igreja</button></form></div>`;
    if ($('igCopiar')) $('igCopiar').onclick = async () => { try { await navigator.clipboard.writeText(novo.link); alertaRapido('Link copiado ✓'); } catch (e) {} };
    box.querySelectorAll('[data-verr]').forEach(a2 => a2.onclick = ev => { ev.preventDefault(); errFiltro = { ig: a2.dataset.verr, st: 'abertos', or: '' }; aba = 'erros'; render(); });
    box.querySelectorAll('[data-iged]').forEach(b => b.onclick = () => { const r = data.find(x => x.id === b.dataset.iged);
      abrirModal(`<h2 style="margin-top:0">✏️ ${esc(r.nome)}</h2>
        <div class="grade"><div><label for="ieS">Situação</label><select id="ieS">${Object.keys(SIT).map(k => `<option value="${k}" ${r.situacao === k ? 'selected' : ''}>${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select></div>
          <div><label for="ieP">Plano</label><input id="ieP" maxlength="40" value="${esc(r.plano)}" placeholder="Ex.: básico, completo"></div><div><label for="ieV">Vencimento</label><input id="ieV" type="date" value="${r.vencimento || ''}"></div></div>
        <p class="mut" style="font-size:13px">Suspensa ou cancelada: ninguém da igreja acessa a área da igreja até você reativar. Teste e ativa funcionam normalmente.</p>
        <label>Recursos ligados para esta igreja</label><div class="perms">${MODULOS.map(([k, t]) => `<label class="perm"><input type="checkbox" value="${k}" ${(r.recursos_off || []).includes(k) ? '' : 'checked'}><span><b>${esc(t)}</b></span></label>`).join('')}</div>
        <div id="ieAdm" class="ie-adm">${BS.esq('mini')}</div>
        <div class="grade"><div><label for="ieR">Responsável (contrato)</label><input id="ieR" maxlength="120" value="${esc(r.responsavel)}"></div><div><label for="ieT">WhatsApp do responsável</label><input id="ieT" inputmode="tel" value="${esc(r.responsavel_tel ? telefoneFormatado(r.responsavel_tel) : '')}"></div></div>
        <label for="ieO">Observações internas (só você vê)</label><textarea id="ieO" maxlength="2000" style="min-height:70px">${esc(r.obs_plataforma)}</textarea>
        <p class="erro" id="ieErro"></p><div class="linha-acoes"><button class="btn pri" id="ieSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
      admIgreja(r);
      $('ieSalvar').onclick = async () => {
        const off = [...document.querySelectorAll('#modalCorpo .perm input')].filter(x => !x.checked).map(x => x.value), sit = $('ieS').value;
        if (['suspensa', 'cancelada'].includes(sit) && sit !== r.situacao && !await BS.excluir(`Deixar ${r.nome} como ${sit}?`, 'Todos os membros perdem o acesso à área da igreja até você reativar.', { sim: 'Confirmar', ic: 'ban', marcar: 'Entendo que todos perdem o acesso' })) return;
        const { error: er } = await sb.rpc('super_salvar_igreja', { p_id: r.id, p_situacao: sit, p_plano: $('ieP').value.trim(), p_recursos_off: off, p_vencimento: $('ieV').value || null,
          p_responsavel: $('ieR').value.trim(), p_responsavel_tel: $('ieT').value, p_obs: $('ieO').value });
        if (er) return ($('ieErro').textContent = er.message); fecharModal(); alertaRapido('Igreja salva ✓'); telaIgrejas();
      }; });
    $('fIgNova').onsubmit = async e => {
      e.preventDefault(); const tel = telefoneLimpo($('niT').value), nome = $('niP').value.trim(), ig = $('niN').value.trim();
      if (!tel) { $('niErro').textContent = 'Telefone inválido. Use DDD + número.'; return; }
      const { data: tok, error: er } = await sb.rpc('super_criar_igreja', { p_nome: ig, p_cidade: $('niC').value.trim(), p_admin_nome: nome, p_admin_tel: tel });
      if (er) { $('niErro').textContent = er.message; return; }
      const link = linkConvite(tok);
      telaIgrejas({ igreja: ig, nome, tel, link, msg: `Olá, ${nome.split(' ')[0]}! 🙏 A ${ig} já está cadastrada no Gideão. Acesse pelo link abaixo, confirme seu nome e crie sua senha. Você entra como administrador e pode cadastrar os membros:\n${link}` });
    };
  }


  // 1.54 · administradores da igreja (dono da plataforma convida e reenvia o link)
  async function admIgreja(r) {
    const box = $('ieAdm'); if (!box) return;
    const { data, error } = await sb.rpc('super_admins', { p_igreja: r.id });
    if (!$('ieAdm')) return;
    if (error) { box.innerHTML = `<p class="erro">Administradores: ${esc(error.message)}. Rode o 42_super_admins.sql.</p>`; return; }
    const msg = (nome, link) => `Olá, ${nome.split(' ')[0]}! 🙏 Você foi convidado(a) para ser administrador(a) da ${r.nome} no Gideão. Acesse pelo link abaixo, confirme seu nome e crie sua senha:\n${link}`;
    box.innerHTML = `<label>Administradores da igreja</label>
      <div class="ie-adm-l">${(data || []).map(a => `<div class="linha-acoes ie-adm-i"><span style="flex:1"><b>${esc(a.nome)}</b> <span class="mut">${esc(a.telefone ? telefoneFormatado(a.telefone) : 'sem WhatsApp')}</span>
        ${a.ativado ? '<span class="pill ok">com acesso</span>' : '<span class="pill pend">convite pendente</span>'}</span>${!a.ativado && a.telefone ? `<button type="button" class="btn peq" data-iareenv="${a.id}">Reenviar convite</button>` : ''}${a.ativado ? `<button type="button" class="btn peq" data-ia2fa="${a.id}">Liberar 2 etapas</button>` : ''}<button type="button" class="btn peq perigo" data-iatira="${a.id}">${a.ativado ? 'Tirar admin' : 'Cancelar convite'}</button></div>`).join('') || '<p class="mut">Nenhum administrador.</p>'}</div>
      <div id="ieAdmLink"></div>
      <details class="ie-adm-n"><summary class="btn peq">+ Convidar administrador</summary>
        <div class="grade" style="align-items:end;margin-top:8px"><div><label for="iaN">Nome</label><input id="iaN" maxlength="120"></div><div><label for="iaT">WhatsApp</label><input id="iaT" inputmode="tel" placeholder="(21) 99999-9999"></div>
        <div><button type="button" class="btn pri" id="iaOk" style="width:100%">Convidar</button></div></div>
        <p class="mut" style="font-size:13px;margin:6px 0 0">Se o número já estiver cadastrado nesta igreja, a pessoa passa a ser administradora.</p><p class="erro" id="iaErro"></p></details>`;
    const mostrar = (nome, tel, tok) => { const link = linkConvite(tok);
      $('ieAdmLink').innerHTML = `<div class="card ie-adm-ok"><p style="margin:0 0 6px">Link de primeiro acesso de <b>${esc(nome)}</b>:</p><input readonly value="${esc(link)}" data-sel>
        <div class="linha-acoes" style="margin-top:8px"><a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(tel, msg(nome, link)))}">Enviar no WhatsApp</a><button type="button" class="btn peq" id="iaCp">Copiar link</button></div></div>`;
      $('iaCp').onclick = async () => { try { await navigator.clipboard.writeText(link); alertaRapido('Link copiado ✓'); } catch (e) {} }; };
    box.querySelectorAll('[data-iareenv]').forEach(b => b.onclick = async () => { const a = data.find(x => x.id === b.dataset.iareenv);
      if (!await BS.confirmar(`Gerar um novo link para ${a.nome}?`, { p: 'O link anterior deixa de funcionar.', sim: 'Gerar link', ic: 'link' })) return;
      b.disabled = true; const { data: tok, error: er } = await sb.rpc('super_novo_convite', { p_membro: a.id }); b.disabled = false;
      if (er) return BS.alerta(er.message); mostrar(a.nome, a.telefone, tok); });
    box.querySelectorAll('[data-ia2fa]').forEach(b => b.onclick = async () => { const a = data.find(x => x.id === b.dataset.ia2fa);
      b.disabled = true; await liberar2fa(a.id, a.nome); b.disabled = false; });
    box.querySelectorAll('[data-iatira]').forEach(b => b.onclick = async () => { const a = data.find(x => x.id === b.dataset.iatira);
      if (!await BS.excluir(a.ativado ? `Tirar ${a.nome} de administrador(a)?` : `Cancelar o convite de ${a.nome}?`, a.ativado ? `Continua na ${r.nome} como membro, e o menu muda na hora.` : 'O link deixa de funcionar. Se nada depender da pessoa, ela sai da igreja; senão, fica como membro.', { sim: a.ativado ? 'Tirar' : 'Cancelar convite', nao: 'Voltar', ic: 'person' })) return;
      b.disabled = true; const { data: res, error: er } = await sb.rpc('super_tirar_admin', { p_membro: a.id });
      if (er) { b.disabled = false; return BS.alerta(er.message); }
      alertaRapido({ tirado: a.nome + ' não é mais administrador(a) ✓', cancelado: 'Convite cancelado ✓', membro: 'Convite cancelado ✓ · ' + a.nome + ' ficou como membro' }[res] || 'Feito ✓');
      await admIgreja(r); telaIgrejas(); });
    $('iaOk').onclick = async () => { const nome = $('iaN').value.trim(), tel = telefoneLimpo($('iaT').value);
      if (nome.length < 2) return ($('iaErro').textContent = 'Informe o nome.');
      if (!tel) return ($('iaErro').textContent = 'Telefone inválido. Use DDD + número.');
      $('iaOk').disabled = true; const { data: tok, error: er } = await sb.rpc('super_convidar_admin', { p_igreja: r.id, p_nome: nome, p_tel: tel });
      if (!$('iaOk')) return; $('iaOk').disabled = false;
      if (er) return ($('iaErro').textContent = er.message);
      await admIgreja(r); telaIgrejas();
      if (tok) mostrar(nome, tel, tok); else alertaRapido(nome + ' agora é administrador(a) ✓'); };
  }

  // ---------- 📣 Recados: para a igreja toda (admin / permissão "avisos") ou para os liderados (líder) ----------
  const dataHora = iso => new Date(iso).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const localISO = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); };
  // ---------- unidades (sede e congregações) e horários múltiplos: peças usadas em várias telas ----------
  let unidades = [];
  async function carregarUnidades() { const { data, error } = await sb.from('unidades').select('*').order('sede', { ascending: false }).order('nome'); unidades = error ? [] : (data || []); }
  const nomeUnid = id => (unidades.find(u => u.id === id) || {}).nome || '';
  const multiUnid = () => unidades.filter(u => u.ativo).length > 1;
  const unidGestor = () => souAdmin ? null : eu.gestor_unidade || null;
  // select de unidade: "toda" = permite "Toda a igreja" (agenda/recados). Admin de unidade só vê a dele.
  const selUnid = (id, atual, toda) => { const g = unidGestor(), us = unidades.filter(u => u.ativo && (!g || u.id === g));
    if (!multiUnid() && !g) return `<input type="hidden" id="${id}" value="${toda ? '' : esc(atual || (us[0] || {}).id || '')}">`;
    return `<div><label for="${id}">Unidade</label><select id="${id}">${toda && !g ? `<option value="">Toda a igreja</option>` : ''}${us.map(u => `<option value="${u.id}" ${atual === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></div>`; };
  const hzLinha = h => `<div class="linha-acoes hz-h" style="margin-bottom:6px"><select class="hz-d" style="width:auto" aria-label="Dia">${DIAS.map((t, i) => `<option value="${i}" ${h.d === i ? 'selected' : ''}>${t}</option>`).join('')}</select><input class="hz-hr" type="time" value="${esc(h.h)}" style="width:auto" aria-label="Hora"><button type="button" class="btn peq hz-x" aria-label="Tirar horário">✕</button></div>`;
  const hzHtml = (cid, hs, rot) => `<label>${rot || 'Dias e horários'}</label><div id="${cid}">${((hs && hs.length) ? hs : [{ d: 0, h: '19:00' }]).map(hzLinha).join('')}</div><button type="button" class="btn peq" data-hzmais="${cid}" style="margin:2px 0 6px">+ outro dia/horário</button>`;
  function hzLigar(cid) { const c = $(cid); if (!c) return; const lig = () => c.querySelectorAll('.hz-x').forEach(b => b.onclick = () => { if (c.querySelectorAll('.hz-h').length > 1) b.closest('.hz-h').remove(); });
    document.querySelector(`[data-hzmais="${cid}"]`).onclick = () => { const u = [...c.querySelectorAll('.hz-h')].pop(); c.insertAdjacentHTML('beforeend', hzLinha({ d: u ? +u.querySelector('.hz-d').value : 0, h: u ? u.querySelector('.hz-hr').value : '19:00' })); lig(); }; lig(); }
  const hzLer = cid => [...$(cid).querySelectorAll('.hz-h')].map(l => ({ d: +l.querySelector('.hz-d').value, h: l.querySelector('.hz-hr').value })).filter(h => /^\d\d:\d\d$/.test(h.h))
    .filter((h, i, arr) => arr.findIndex(x => x.d === h.d && x.h === h.h) === i).sort((x, y) => x.d - y.d || x.h.localeCompare(y.h));
  // "Quarta 19:30 · Domingo 09:00 e 18:00"
  const hzTxt = hs => { const por = {}; (hs || []).forEach(h => (por[h.d] ||= []).push(h.h)); return Object.keys(por).map(Number).sort((a, b2) => a - b2).map(d => DIAS[d] + ' ' + por[d].sort().join(' e ')).join(' · '); };
  const periodo = (i, f) => i || f ? (i ? 'de ' + dataBR(i) : '') + (f ? (i ? ' ' : '') + 'até ' + dataBR(f) : '') : '';

  let recLinks = [];
  async function telaRecados() {
    const box = $('recadosAdm');
    recLinks = recEdit ? ((await sb.from('links').select('url,titulo,tipo').eq('origem', 'recado').eq('origem_id', recEdit)).data || []) : [];
    const { data, error } = await sb.from('recados').select('*').order('publicar_em', { ascending: false }).limit(60);
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    const meus = (data || []).filter(r => souAdmin || r.autor_id === eu.id), agora = Date.now();
    const podeIgreja = pode('avisos'), ed = recEdit && meus.find(r => r.id === recEdit);
    const diasV = ed && ed.expira_em ? Math.round((new Date(ed.expira_em) - new Date(ed.publicar_em)) / 864e5) : null;
    const ass = ((await sb.rpc('minhas_assinaturas')).data || []).map(x => x.rotulo);
    box.innerHTML = `${BS.cab('megaphone', 'Recados', 'Aparecem em destaque no app', { ajuda: 'O recado aparece em destaque no app, com aviso de novo. Você pode agendar para a hora certa e escolher até quando fica no ar.' })}
      <form class="card" id="fRec" ${ed ? 'style="border-color:var(--az)"' : ''}>${ed ? '<b>✏️ Editando recado</b>' : ''}<label for="rcT">Título</label><input id="rcT" maxlength="120" required placeholder="Ex.: Célula hoje às 20h" value="${esc(ed ? ed.titulo : '')}">
        <label for="rcX">Mensagem</label><textarea id="rcX" maxlength="3000" style="min-height:90px">${esc(ed ? ed.texto : '')}</textarea>
        <div class="grade"><div><label for="rcP">Para quem</label><select id="rcP">${podeIgreja ? `<option value="igreja" ${ed && ed.publico === 'igreja' ? 'selected' : ''}>A igreja (ou uma unidade)</option>` : ''}<option value="liderados" ${ed && ed.publico === 'liderados' ? 'selected' : ''}>Meus liderados</option>${podeIgreja && cargos.some(c => c.ativo) ? `<option value="cargo" ${(ed ? ed.publico === 'cargo' : recPre.cargo) ? 'selected' : ''}>Um cargo (diáconos, obreiros…)</option>` : ''}${podeIgreja ? `<option value="lideres" ${(ed ? ed.publico === 'lideres' : recPre.lideres) ? 'selected' : ''}>Todos os líderes</option>` : ''}<option value="pessoa" ${(ed ? ed.publico === 'pessoa' : recPre.pessoa) ? 'selected' : ''}>Uma pessoa só (individual)</option></select></div>
          <div id="rcUBox">${podeIgreja ? selUnid('rcU', ed ? ed.unidade_id : '', true) : ''}</div></div>
        ${ass.length ? `<label for="rcA">Assinar como</label><select id="rcA"><option value="">${esc(eu.nome)}</option>${ass.map(a => `<option value="${esc(a)}" ${ed && ed.assinatura === a ? 'selected' : ''}>${esc(a)} ${esc(eu.nome.split(' ')[0])}</option>`).join('')}</select>` : ''}
        <div id="rcCBox" class="oculto"><label for="rcC">Cargo</label><select id="rcC">${cargos.filter(c => c.ativo).map(c => `<option value="${c.id}" ${(ed ? ed.cargo_id : recPre.cargo) === c.id ? 'selected' : ''}>${esc(c.nome)} (${porCargo(c.id).length})</option>`).join('')}</select></div>
        <div id="rcMBox" class="oculto"><label for="rcM">Pessoa</label><select id="rcM"><option value="">— escolha —</option>${alvosRecado().map(m => `<option value="${m.membro_id}" ${(ed ? ed.para_membro : recPre.pessoa) === m.membro_id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select><p class="mut" style="font-size:13px;margin:4px 0 0">Só a pessoa escolhida vê. Chega no 🔔 e no celular.</p></div>
        <div class="grade"><div><label for="rcQ">Publicar em</label><input id="rcQ" type="datetime-local" value="${localISO(ed ? new Date(ed.publicar_em) : new Date())}"></div>
        <div><label for="rcV">Fica no ar</label><select id="rcV"><option value="">Até eu apagar</option>${[[1, '1 dia'], [3, '3 dias'], [7, '7 dias'], [15, '15 dias'], [30, '30 dias']].map(([v, t]) => `<option value="${v}" ${(ed ? diasV === v : v === 7) ? 'selected' : ''}>${t}</option>`).join('')}${ed && diasV && ![1, 3, 7, 15, 30].includes(diasV) ? `<option value="${diasV}" selected>${diasV} dias</option>` : ''}</select></div></div>
        <div class="grade"><div><label for="rcAl">Fica na central de alertas por</label><select id="rcAl">${[7, 15, 30, 60, 90].map(d => `<option value="${d}" ${(ed ? ed.alerta_dias : igCfg.alerta_dias || 30) === d ? 'selected' : ''}>${d} dias</option>`).join('')}</select></div>
          <div><label for="rcArq">📎 Anexar fotos ou PDF (até 6)</label><input id="rcArq" type="file" multiple accept="image/*,application/pdf"></div></div>
        <label class="perm oculto" id="rcDirBox"><input type="checkbox" id="rcDir"><span><b>Este material é próprio, de domínio público ou temos autorização para usar.</b><small>Se ele é gratuito em outro site, prefira colar o link abaixo em vez de anexar.</small></span></label>
        ${BS.camposLinks('rcLk', recLinks, 5)}
        ${ed && (ed.anexos || []).length ? `<div class="anexos">${ed.anexos.map((a, i) => `<span class="anexo">${/pdf/.test(a.tipo) ? '📄' : '🖼️'} ${esc(a.nome)} <button type="button" class="btn peq" data-anx="${i}">✕</button></span>`).join('')}</div>` : ''}
        <p class="mut" style="font-size:13px;margin:4px 0">Fotos são reduzidas antes de enviar; PDF até 5 MB. Os anexos são apagados ${igCfg.anexo_dias || 15} dias depois que o recado sai do ar (sem prazo: ${30 + (igCfg.anexo_dias || 15)} dias após publicar), para não pesar no armazenamento.</p>
        <p class="erro" id="rcErro"></p><div class="linha-acoes"><button class="btn pri">${ed ? 'Salvar alterações' : 'Enviar recado'}</button>${ed ? '<button type="button" class="btn" id="rcCanc">Cancelar</button>' : ''}</div></form>
      <h2>Enviados</h2><div class="lista">${meus.map(r => { const pub = new Date(r.publicar_em).getTime(), exp = r.expira_em && new Date(r.expira_em).getTime() < agora;
        const st = pub > agora ? `<span class="pill pend">agendado · ${esc(dataHora(r.publicar_em))}</span>` : exp ? '<span class="pill">expirado</span>' : '<span class="pill ok">no ar</span>';
        return `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${esc(r.titulo)}</b> ${st}<br><span class="mut">${r.publico === 'igreja' ? (r.unidade_id ? esc(nomeUnid(r.unidade_id)) : 'Toda a igreja') : r.publico === 'cargo' ? '👔 ' + esc(nomeCargo(r.cargo_id)) + (r.unidade_id ? ' · ' + esc(nomeUnid(r.unidade_id)) : '') : r.publico === 'pessoa' ? '✉️ Só para ' + esc(nomeMembro(r.para_membro)) : r.publico === 'lideres' ? '🧭 Todos os líderes' + (r.unidade_id ? ' · ' + esc(nomeUnid(r.unidade_id)) : '') : 'Liderados'} · ${esc(r.autor_nome)} · ${esc(dataHora(r.publicar_em))}${r.expira_em ? ' até ' + esc(dataHora(r.expira_em)) : ''}</span>${r.texto ? `<br><span style="white-space:pre-wrap">${esc(r.texto)}</span>` : ''}${(r.anexos || []).length ? `<br><span class="mut">📎 ${r.anexos.length} anexo(s) · apagados em ${r.anexos_ate ? dataBR(r.anexos_ate) : '—'}</span>` : r.anexos_removidos ? '<br><span class="mut">📎 anexos já removidos</span>' : ''}<span data-rlk="${r.id}"></span><br><span class="mut" data-vis="${r.id}"></span></span>
          <button class="btn peq" data-vistos="${r.id}">👁 Vistos</button><button class="btn peq" data-ed="${r.id}">✏️ Editar</button><button class="btn peq" data-apagar="${r.id}">Apagar</button></div>`; }).join('') || '<p class="mut">Nenhum recado ainda.</p>'}</div>`;
    if (!$('rcArq')) return; // 1.77.1: trocou de tela enquanto carregava
    BS.ligarLinks('rcLk'); $('rcArq').onchange = () => $('rcDirBox').classList.toggle('oculto', !$('rcArq').files.length);
    const togU = () => { const v = $('rcP').value, u = $('rcUBox'); if (u) u.classList.toggle('oculto', !['igreja', 'cargo', 'lideres'].includes(v)); $('rcCBox').classList.toggle('oculto', v !== 'cargo'); $('rcMBox').classList.toggle('oculto', v !== 'pessoa'); }; $('rcP').onchange = togU; togU(); recPre = {};
    if ($('rcCanc')) $('rcCanc').onclick = () => { recEdit = null; telaRecados(); };
    $('fRec').onsubmit = async e => {
      e.preventDefault(); const q = $('rcQ').value ? new Date($('rcQ').value) : new Date(), v = +$('rcV').value, pubIg = ['igreja', 'cargo', 'lideres'].includes($('rcP').value);
      const rec = { titulo: $('rcT').value.trim(), texto: $('rcX').value.trim(), publico: $('rcP').value,
        publicar_em: q.toISOString(), expira_em: v ? new Date(q.getTime() + v * 864e5).toISOString() : null };
      if (unidades.length) rec.unidade_id = pubIg && $('rcU') ? $('rcU').value || null : null;
      rec.alerta_dias = +$('rcAl').value;
      rec.cargo_id = rec.publico === 'cargo' ? $('rcC').value || null : null; rec.para_membro = rec.publico === 'pessoa' ? $('rcM').value || null : null;
      if (rec.publico === 'pessoa' && !rec.para_membro) { $('rcErro').textContent = 'Escolha a pessoa.'; return; }
      if (!['igreja', 'cargo', 'lideres'].includes(rec.publico)) rec.unidade_id = null;
      if ($('rcA')) rec.assinatura = $('rcA').value || null;
      let lks; try { lks = BS.lerLinks('rcLk'); } catch (err) { $('rcErro').textContent = err.message; return; }
      if ($('rcArq').files.length && !$('rcDir').checked) { $('rcErro').textContent = 'Confirme que a igreja pode usar o material anexado (ou cole o link).'; return; }
      const arqs = [...$('rcArq').files], ja = ed ? ed.anexos || [] : [];
      if (arqs.length + ja.length > 6) { $('rcErro').textContent = 'No máximo 6 anexos por recado.'; return; }
      if (arqs.some(f => f.type === 'application/pdf' && f.size > 5242880)) { $('rcErro').textContent = 'Cada PDF pode ter no máximo 5 MB.'; return; }
      e.submitter && (e.submitter.disabled = true);
      const r1 = ed ? await sb.from('recados').update(rec).eq('id', ed.id).select('id').single() : await sb.from('recados').insert({ ...rec, igreja_id: eu.igreja_id, autor_id: eu.id, autor_nome: eu.nome }).select('id').single();
      const er = r1.error;
      if (er) { e.submitter && (e.submitter.disabled = false); $('rcErro').textContent = 'Não foi possível salvar: ' + er.message; return; }
      const eL = await BS.salvarLinks(lks, { igreja_id: eu.igreja_id, origem: 'recado', origem_id: r1.data.id, unidade_id: ['igreja', 'cargo', 'lideres'].includes(rec.publico) ? rec.unidade_id || null : null, so_liderados_de: rec.publico === 'liderados' ? eu.id : null, cargo_id: rec.cargo_id, para_membro: rec.para_membro, so_lideres: rec.publico === 'lideres' });
      if (eL) $('rcErro').textContent = 'Recado salvo, mas os links falharam: ' + (/links/.test(eL.message) ? 'rode o 25_links.sql' : eL.message);
      if (arqs.length) {
        const novos = [];
        for (const f of arqs) {
          const img = /^image\//.test(f.type), corpo = img ? await BS.redimensionar(f, 1280, 'image/jpeg') : f;
          const nome = (img ? f.name.replace(/\.[^.]+$/, '') + '.jpg' : f.name).replace(/[^\w.\-]+/g, '_').slice(-80);
          const cam = `${eu.igreja_id}/recados/${r1.data.id}/${Date.now()}-${nome}`;
          const { error: eu2 } = await sb.storage.from('anexos').upload(cam, corpo, { contentType: img ? 'image/jpeg' : f.type });
          if (eu2) { $('rcErro').textContent = 'Recado salvo, mas um anexo falhou: ' + (/policy|row-level/i.test(eu2.message) ? 'limite de armazenamento da igreja atingido' : eu2.message); continue; }
          novos.push({ path: cam, nome, tipo: img ? 'image/jpeg' : f.type, tam: corpo.size });
        }
        const fim = rec.expira_em ? new Date(rec.expira_em) : new Date(new Date(rec.publicar_em).getTime() + 30 * 864e5);
        const ate = new Date(fim.getTime() + (igCfg.anexo_dias || 15) * 864e5).toISOString().slice(0, 10);
        await sb.from('recados').update({ anexos: ja.concat(novos), anexos_ate: ate }).eq('id', r1.data.id);
      }
      alertaRapido(ed ? 'Recado atualizado ✓' : q.getTime() > Date.now() + 6e4 ? 'Recado agendado ✓' : 'Recado enviado ✓'); recEdit = null; telaRecados();
    };
    if (meus.length) sb.from('links').select('*').eq('origem', 'recado').in('origem_id', meus.map(r => r.id)).order('criado_em').then(({ data: lk }) => {
      (lk || []).forEach(l => { const el = box.querySelector(`[data-rlk="${l.origem_id}"]`); if (el) el.insertAdjacentHTML('beforeend', BS.cartaoLink(l)); }); BS.ligarYouTube(box); });
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { recEdit = b.dataset.ed; telaRecados(); window.scrollTo(0, 0); });
    box.querySelectorAll('[data-anx]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Tirar este anexo?', 'O arquivo é apagado.', { sim: 'Tirar anexo' })) return; const l = [...ed.anexos], [a] = l.splice(+b.dataset.anx, 1);
      await sb.storage.from('anexos').remove([a.path]); const { error: er } = await sb.from('recados').update({ anexos: l }).eq('id', ed.id); if (er) return BS.alerta(er.message); telaRecados(); });
    box.querySelectorAll('[data-vistos]').forEach(b => b.onclick = async () => {
      const { data: v, error: er } = await sb.rpc('recado_vistos', { p_recado: b.dataset.vistos }); const el = box.querySelector(`[data-vis="${b.dataset.vistos}"]`);
      if (er) { el.textContent = er.message; return; } const x = (v || [])[0] || { vistos: 0, total: 0, nomes: [] };
      el.textContent = `Visto por ${x.vistos} de ${x.total}${x.nomes && x.nomes.length ? ': ' + x.nomes.join(', ') : ''}`;
    });
    box.querySelectorAll('[data-apagar]').forEach(b => b.onclick = async () => { const id = b.dataset.apagar; if (recEdit === id) { recEdit = null; await telaRecados(); }
      BS.desfazer({ css: BS.itemDe('.item', 'data-apagar', id), txt: 'Recado apagado', plural: 'recados apagados', apagar: () => sb.from('recados').delete().eq('id', id), depois: telaRecados }); });
  }

  // ---------- 👔 Cargos: diáconos, obreiros… num lugar só, com recado direto para o grupo ----------
  async function telaCargos() {
    const box = $('cargosAdm'); await carregarCargos();
    if (!cargos.length && !souAdmin) { box.innerHTML = BS.cab('badge', 'Cargos', '') + '<p class="mut">Nenhum cargo cadastrado. Rode o 27_cargos_recados.sql.</p>'; return; }
    const gerir = souAdmin || pode('membros'), mandar = pode('avisos');
    const opts = id => (membros || []).filter(m => !porCargo(id).includes(m.membro_id)).sort((a, b) => a.nome.localeCompare(b.nome)).map(m => `<option value="${m.membro_id}">${esc(m.nome)}</option>`).join('');
    box.innerHTML = `${BS.cab('badge', 'Cargos', 'Cada grupo com o seu espaço e os seus recados', { ajuda: 'Pastores, presbíteros, diáconos, obreiros… Cada grupo tem o seu espaço: veja quem é, mande recado só para eles (com vídeo, estudo e anexo) e eles recebem o alerta no celular.' })}
      ${souAdmin ? `<form class="card grade" id="fCargo" style="align-items:end;margin-bottom:12px"><div><label for="cgN">Novo cargo</label><input id="cgN" maxlength="40" placeholder="Ex.: Levita, Porteiro, Intercessor"></div><div><button class="btn pri" style="width:100%">Criar cargo</button></div></form>` : ''}
      <section class="card" id="cgLideres" style="margin-bottom:12px"><div class="linha-acoes" style="align-items:center"><h2 style="margin:0;flex:1">🧭 Líderes <span class="pill" id="cgLidN">…</span></h2>
        ${mandar ? '<button class="btn pri peq" data-cglrec>📣 Recado para todos os líderes</button><button class="btn zap peq" data-cglzap>📲 WhatsApp um a um</button>' : ''}</div><div class="linha-acoes" id="cgLidLista" style="margin-top:10px"><span class="mut">Carregando…</span></div></section>
      ${cargos.filter(c => c.ativo || souAdmin).map(c => { const ids = porCargo(c.id), ps = ids.map(id => (membros || []).find(m => m.membro_id === id)).filter(Boolean);
        return `<section class="card" style="margin-bottom:12px${c.ativo ? '' : ';opacity:.6'}"><div class="linha-acoes" style="align-items:center"><h2 style="margin:0;flex:1">${esc(c.nome)} <span class="pill">${ids.length}</span>${c.ativo ? '' : ' <span class="pill">desativado</span>'}</h2>
          ${mandar && c.ativo ? `<button class="btn pri peq" data-cgrec="${c.id}" ${ids.length ? '' : 'disabled'}>📣 Recado para o grupo</button><button class="btn zap peq" data-cgzap="${c.id}" ${ids.length ? '' : 'disabled'}>📲 WhatsApp um a um</button>` : ''}
          ${souAdmin ? `<button class="btn peq" data-cgren="${c.id}">✏️ Renomear</button><button class="btn peq" data-cgat="${c.id}">${c.ativo ? 'Desativar' : 'Ativar'}</button><button class="btn peq perigo" data-cgdelc="${c.id}">🗑 Excluir</button>` : ''}</div>
          ${souAdmin && c.funcoes ? `<div class="linha-acoes" style="margin-top:8px;align-items:center"><span class="mut" style="font-size:13px">Este cargo pode:</span>${FUNCOES.map(([k, t]) => `<label class="perm" style="margin:0;padding:6px 10px"><input type="checkbox" data-cgfn="${c.id}" value="${k}" ${(c.funcoes || []).includes(k) ? 'checked' : ''}><span><b>${t}</b></span></label>`).join('')}</div>` : ''}
          <div class="linha-acoes" style="margin-top:10px">${ps.map(m => `<span class="pill">${esc(m.nome)}${m.telefone ? ` <a class="btn zap peq" style="min-height:24px;padding:0 8px" target="_blank" rel="noopener" href="${esc(zap(m.telefone, 'Olá, ' + m.nome.split(' ')[0] + '! '))}" title="WhatsApp">💬</a>` : ''}${m.ativado && mandar ? ` <button class="btn peq" style="min-height:24px;padding:0 8px" data-cgind="${m.membro_id}" title="Recado só para esta pessoa">✉️</button>` : ''}${gerir ? ` <button class="btn peq" style="min-height:24px;padding:0 6px" data-cgdel="${c.id}" data-m="${m.membro_id}" title="Tirar do cargo">✕</button>` : ''}</span>`).join('') || '<span class="mut">Ninguém com este cargo ainda.</span>'}</div>
          ${gerir && c.ativo ? `<div class="grade" style="align-items:end;margin-top:8px"><div><select data-cgsel="${c.id}"><option value="">➕ Adicionar pessoa…</option>${opts(c.id)}</select></div></div>` : ''}</section>`; }).join('')}`;
    const recarregar = async er => { if (er) return BS.alerta(er.message); telaCargos(); };
    if ($('fCargo')) $('fCargo').onsubmit = async e => { e.preventDefault(); const n = $('cgN').value.trim(); if (n.length < 2) return;
      const { error } = await sb.from('cargos').insert({ igreja_id: eu.igreja_id, nome: n, ordem: cargos.length + 1 }); recarregar(error && (/unique|duplicate/i.test(error.message) ? { message: 'Já existe um cargo com esse nome.' } : error)); };
    box.querySelectorAll('[data-cgrec]').forEach(b => b.onclick = () => irRecado({ cargo: b.dataset.cgrec }));
    box.querySelectorAll('[data-cgind]').forEach(b => b.onclick = () => irRecado({ pessoa: b.dataset.cgind }));
    box.querySelectorAll('[data-cgzap]').forEach(b => b.onclick = () => zapUmAUm(nomeCargo(b.dataset.cgzap), porCargo(b.dataset.cgzap).map(id => (membros || []).find(m => m.membro_id === id)).filter(Boolean)));
    const { data: lid, error: eLid } = await sb.rpc('lideres_lista');
    if (eLid) { $('cgLideres').remove(); } else {
      $('cgLidN').textContent = (lid || []).length;
      $('cgLidLista').innerHTML = (lid || []).map(m => `<span class="pill">${esc(m.nome)}${m.telefone ? ` <a class="btn zap peq" style="min-height:24px;padding:0 8px" target="_blank" rel="noopener" href="${esc(zap(m.telefone, 'Olá, ' + m.nome.split(' ')[0] + '! '))}">💬</a>` : ''}${m.ativado && (mandar || m.membro_id) ? ` <button class="btn peq" style="min-height:24px;padding:0 8px" data-cgind="${m.membro_id}">✉️</button>` : ''}</span>`).join('') || '<span class="mut">Nenhum líder.</span>';
      $('cgLidLista').querySelectorAll('[data-cgind]').forEach(b => b.onclick = () => irRecado({ pessoa: b.dataset.cgind }));
      const bl = box.querySelector('[data-cglrec]'); if (bl) bl.onclick = () => irRecado({ lideres: true });
      const bz = box.querySelector('[data-cglzap]'); if (bz) bz.onclick = () => zapUmAUm('Líderes', lid || []);
    }
    box.querySelectorAll('[data-cgfn]').forEach(ch => ch.onchange = async () => { const id = ch.dataset.cgfn, fs = [...box.querySelectorAll(`[data-cgfn="${id}"]:checked`)].map(x => x.value);
      const { error } = await sb.from('cargos').update({ funcoes: fs }).eq('id', id); if (error) { ch.checked = !ch.checked; return BS.alerta(error.message); } alertaRapido('Funções do cargo salvas ✓'); });
    box.querySelectorAll('[data-cgdelc]').forEach(b => b.onclick = async () => { const c = cargos.find(x => x.id === b.dataset.cgdelc); if (!await BS.excluir(`Excluir o cargo ${c.nome}?`, 'As pessoas deixam de ter este cargo.', { sim: 'Excluir cargo' })) return;
      const { error } = await sb.rpc('excluir_cargo', { p_id: c.id }); recarregar(error && (/excluir_cargo/.test(error.message) ? { message: 'Rode o 30_funcoes_cargo_excluir.sql.' } : error)); });
    box.querySelectorAll('[data-cgren]').forEach(b => b.onclick = async () => { const c = cargos.find(x => x.id === b.dataset.cgren), n = await BS.perguntar('Mudar o nome do cargo', { l: 'Nome do cargo', v: c.nome, obr: 1, max: 60 }, { sim: 'Salvar nome', ic: 'badge' }); if (!n || n.trim().length < 2) return;
      recarregar((await sb.from('cargos').update({ nome: n.trim() }).eq('id', c.id)).error); });
    box.querySelectorAll('[data-cgat]').forEach(b => b.onclick = async () => { const c = cargos.find(x => x.id === b.dataset.cgat); recarregar((await sb.from('cargos').update({ ativo: !c.ativo }).eq('id', c.id)).error); });
    box.querySelectorAll('[data-cgdel]').forEach(b => b.onclick = () => { const c = b.dataset.cgdel, m = b.dataset.m;
      BS.desfazer({ css: BS.itemDe('.pill', 'data-cgdel', c, `[data-m="${m}"]`), txt: 'Pessoa tirada do cargo', plural: 'pessoas tiradas do cargo', apagar: () => sb.from('membro_cargos').delete().eq('cargo_id', c).eq('membro_id', m), depois: telaCargos }); });
    box.querySelectorAll('[data-cgsel]').forEach(sel => sel.onchange = async () => { if (!sel.value) return; await BS.desfazerJa();
      recarregar((await sb.from('membro_cargos').insert({ cargo_id: sel.dataset.cgsel, membro_id: sel.value, igreja_id: eu.igreja_id })).error); });
  }

  // ---------- 📋 Departamentos e escala de serviço (1.53 · 41_escalas.sql) ----------
  // Quem entra: admin, permissão "departamentos" (na unidade dela) e o responsável de um departamento (só o dele)
  let escPode = false, escSub = 'mes', escMes = null, escDep = null;
  // 1.77 · Inventário: permissão "inventario", responsável de setor ou líder com itens na célula (inv_entra, SQL 59)
  // 1.78 · ministérios (min_meus): admin vê todos; líder vê os dele no menu
  let minMeus = [], minArq = null;
  const minLid = () => minMeus.filter(x => x.papel === 'lider');
  const minVejo = id => minMeus.some(x => x.id === id && x.papel !== 'voluntario');
  async function lerMin() { minMeus = []; if (recursosOff.includes('ministerios')) return; try { const { data, error } = await sb.rpc('min_meus'); if (!error) minMeus = data || []; } catch (e) {} }
  let invPode = false, invSub = null;
  async function lerInvPode() {
    invPode = false; if (recursosOff.includes('inventario')) return;
    if (souAdmin || perms.has('inventario')) { invPode = true; return; }
    try { const { data } = await sb.rpc('inv_entra'); invPode = data === true; } catch (e) {}
  }
  async function lerEscPode() {
    escPode = false; if (recursosOff.includes('departamentos')) return;
    if (souAdmin || perms.has('departamentos')) { escPode = true; return; }
    try { const { data } = await sb.rpc('esc_entra'); escPode = data === true; } catch (e) {}
  }
  const DIAS_S = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MESES_N = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const isoMes = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';
  const ST_ESC = { pendente: ['⏳', 'Falta confirmar'], confirmado: ['✓', 'Confirmou'], recusado: ['✗', 'Não pode'] };
  async function telaEscala() {
    const box = $('escalaAdm'); if (!box) return;
    if (!escMes) { const h = new Date(); escMes = new Date(h.getFullYear(), h.getMonth(), 1); }
    if (!box.innerHTML) box.innerHTML = BS.cab('calclock', 'Escala de serviço', '') + BS.esq('lista');
    const [dl, dd, pp] = await Promise.all([sb.rpc('dep_lista'), sb.rpc('esc_dados', { p_mes: isoMes(escMes) }), sb.rpc('esc_pessoas')]);
    if (!$('escalaAdm')) return;
    const er = dl.error || dd.error;
    if (er) { box.innerHTML = `${BS.cab('calclock', 'Escala de serviço', '')}<p class="erro">Não foi possível carregar: ${esc(er.message)}. Rode o 41_escalas.sql no Supabase.</p>`; return; }
    if (!dd.data) { box.innerHTML = BS.cab('calclock', 'Escala de serviço', '') + '<p class="mut">Você não tem acesso à escala.</p>'; return; }
    const deps = dl.data || [], D = dd.data, pessoas = pp.data || [], ativos = deps.filter(d => d.ativo);
    const geral = souAdmin || pode('departamentos');
    if (escDep === null) { const meus = ativos.filter(d => d.posso); escDep = !geral && meus.length === 1 ? meus[0].id : ''; }
    if (!geral && escSub === 'fixos' && !D.fixos.length) escSub = 'mes';
    const multi = unidades.length > 1;
    const pillU = u => u && multi ? ` <span class="pill">${esc(nomeUnid(u))}</span>` : '';
    const selUnid = (id, val) => multi ? `<div><label for="${id}">Unidade</label><select id="${id}"><option value="">Igreja toda</option>${unidades.filter(u => u.ativo !== false || u.id === val)
      .map(u => `<option value="${u.id}" ${u.id === val ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></div>` : '';
    const selPessoa = (id, val) => `<select id="${id}"><option value="">Ninguém</option>${pessoas.map(p => `<option value="${p.id}" ${p.id === val ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>`;
    const uPadrao = () => souAdmin ? '' : unidGestor() || '';
    const hm = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const diaTxt = iso => { const d = new Date(iso); return DIAS_S[d.getDay()].slice(0, 3) + ' ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' · ' + hm(iso); };
    const ocupado = (mid, ev) => { const t = new Date(ev.inicio).getTime();
      return D.itens.some(i => i.membro_id === mid && i.status !== 'recusado' && Math.abs(new Date((D.eventos.find(e => e.id === i.evento_id) || {}).inicio).getTime() - t) < 3 * 36e5); };
    // 1.54: a pessoa marcou que não pode servir nesse dia (só a data; o motivo é dela)
    const diaLocal = iso => { const d = new Date(iso), p2 = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
    const indisp = (mid, ev) => { if (!ev) return false; const d = diaLocal(ev.inicio); return (D.indisp || []).some(x => x.membro_id === mid && x.de <= d && d <= x.ate); };
    const chip = (i, pos) => { const ind = i.status !== 'recusado' && indisp(i.membro_id, D.eventos.find(e => e.id === i.evento_id));
      return `<span class="esc-ch ${i.status}${ind ? ' ind' : ''}" title="${ST_ESC[i.status][1]}${i.motivo ? ': ' + esc(i.motivo) : ''}${ind ? ' · marcou que não pode nesta data' : ''}${i.troca ? ' · pediu troca, ninguém assumiu ainda' : ''}">${ST_ESC[i.status][0]} ${esc(i.nome)}${ind ? ' <small>indisponível</small>' : ''}${i.troca && i.status !== 'recusado' ? ' <small>🔁 troca pedida</small>' : ''}${pos ? `<button type="button" class="esc-x" data-itdel="${i.id}" aria-label="Tirar da escala">×</button>` : ''}</span>`; };
    const tit = MESES_N[escMes.getMonth()] + ' de ' + escMes.getFullYear();

    const htmlMes = () => {
      const vis = ativos.filter(d => !escDep || d.id === escDep), agora = new Date();
      const evHtml = e => {
        const futuro = new Date(e.inicio) > agora;
        const corpo = vis.map(d => {
          if (!d.funcoes.length) return '';
          const tem = D.itens.some(i => i.evento_id === e.id && i.departamento_id === d.id); if (!d.posso && !tem) return '';
          return `<div class="esc-dep"><b>${esc(d.nome)}</b>${d.funcoes.map(f => {
            const its = D.itens.filter(i => i.evento_id === e.id && i.funcao_id === f.id), ok = its.filter(i => i.status !== 'recusado').length;
            const opts = d.posso && futuro ? d.membros.filter(m => !its.some(i => i.membro_id === m.id && i.status !== 'recusado'))
              .map(m => `<option value="${m.id}">${esc(m.nome)}${indisp(m.id, e) ? ' (indisponível nesta data)' : ocupado(m.id, e) ? ' (já escalado neste horário)' : ''}</option>`).join('') : '';
            return `<div class="esc-fn"><span class="esc-fn-t">${esc(f.nome)} <small class="${ok < f.vagas ? 'falta' : ''}">${ok}/${f.vagas}</small></span><span class="esc-ps">${its.map(i => chip(i, d.posso && futuro)).join('')}
              ${d.posso && futuro ? `<select class="esc-add" data-ev="${e.id}" data-fn="${f.id}" aria-label="Escalar em ${esc(f.nome)}"><option value="">+ escalar…</option>${opts}</select>` : ''}</span></div>`; }).join('')}</div>`;
        }).join('');
        return `<section class="card esc-ev${futuro ? '' : ' passou'}"><div class="linha-acoes" style="align-items:center"><h2 style="margin:0;flex:1">${esc(diaTxt(e.inicio))} — ${esc(e.nome)}${pillU(e.unidade_id)}</h2>
          ${e.editar ? `<button class="btn peq" data-eved="${e.id}">Editar</button><button class="btn peq perigo" data-evdel="${e.id}">Excluir</button>` : ''}</div>
          ${corpo || `<p class="mut" style="margin:8px 0 0">${ativos.some(d => d.funcoes.length) ? 'Ninguém escalado.' : 'Cadastre os departamentos e as funções na aba Departamentos.'}</p>`}</section>`;
      };
      return `<div class="linha-acoes esc-nav"><button class="btn peq" data-mes="-1" aria-label="Mês anterior">‹</button><b class="esc-mes">${tit}</b><button class="btn peq" data-mes="1" aria-label="Próximo mês">›</button>
        ${ativos.length > 1 ? `<select id="escFDep" aria-label="Departamento"><option value="">Todos os departamentos</option>${ativos.map(d => `<option value="${d.id}" ${escDep === d.id ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select>` : ''}
        <span style="flex:1"></span><button class="btn peq" id="escGerar">Gerar cultos do mês</button><button class="btn peq" id="escCopiar">Copiar do mês anterior</button><button class="btn pri peq" id="escNovo">+ Culto avulso</button></div>
        <p class="mut esc-leg">⏳ falta confirmar · ✓ confirmou · ✗ não pode (passe o mouse para ver o motivo) · <b>indisponível</b> = a pessoa marcou que não pode nesta data · <b>🔁 troca pedida</b> = a pessoa pediu para alguém assumir</p>
        ${D.eventos.length ? D.eventos.map(evHtml).join('') : `<div class="card"><p class="mut" style="margin:0">Nenhum culto em ${tit}. ${D.fixos.some(f => f.ativo) ? 'Clique em "Gerar cultos do mês".' : 'Cadastre os cultos fixos (aba Cultos fixos) ou crie um culto avulso.'}</p></div>`}`;
    };

    const htmlDeps = () => `${geral ? `<form class="card grade" id="fDep" style="align-items:end;margin-bottom:12px"><div><label for="dpN">Novo departamento</label><input id="dpN" maxlength="60" placeholder="Ex.: Louvor, Mídia, Recepção"></div>
        ${selUnid('dpU', uPadrao())}<div><label for="dpR">Responsável</label>${selPessoa('dpR', '')}</div><div><button class="btn pri" style="width:100%">Criar</button></div></form>` : ''}
      ${deps.length ? deps.map(d => `<section class="card" style="margin-bottom:12px${d.ativo ? '' : ';opacity:.6'}"><div class="linha-acoes" style="align-items:center"><h2 style="margin:0;flex:1">${esc(d.nome)} <span class="pill">${d.membros.length}</span>${d.ativo ? '' : ' <span class="pill">desativado</span>'}${pillU(d.unidade_id)}</h2>
          ${d.editar ? `<button class="btn peq" data-dped="${d.id}">Editar</button><button class="btn peq perigo" data-dpdel="${d.id}">Excluir</button>` : ''}</div>
        <p class="mut" style="margin:6px 0 0">Responsável: ${d.responsavel ? esc(d.responsavel) : 'ninguém'}</p>
        <h3 class="esc-h3">Funções</h3><div class="linha-acoes">${d.funcoes.map(f => `<span class="pill">${esc(f.nome)} · ${f.vagas} vaga${f.vagas > 1 ? 's' : ''}${d.posso ? `<button type="button" class="esc-x" data-fned="${f.id}" data-dep="${d.id}" aria-label="Editar função">✎</button><button type="button" class="esc-x" data-fndel="${f.id}" aria-label="Excluir função">×</button>` : ''}</span>`).join('') || '<span class="mut">Nenhuma função ainda.</span>'}</div>
        ${d.posso ? `<form class="grade esc-fadd" data-fnadd="${d.id}"><div><input name="n" maxlength="40" placeholder="Nova função (ex.: Vocal, Câmera)" aria-label="Nova função"></div><div><input name="v" type="number" min="1" max="20" value="1" aria-label="Vagas" title="Quantas pessoas por culto"></div><div><button class="btn peq">Adicionar função</button></div></form>` : ''}
        <h3 class="esc-h3">Pessoas</h3><div class="linha-acoes">${d.membros.map(m => `<span class="pill">${esc(m.nome)}${d.posso ? `<button type="button" class="esc-x" data-dmdel="${m.id}" data-dep="${d.id}" aria-label="Tirar do departamento">×</button>` : ''}</span>`).join('') || '<span class="mut">Ninguém ainda.</span>'}</div>
        ${d.posso ? `<div class="grade" style="margin-top:8px"><div><select data-dmadd="${d.id}" aria-label="Adicionar pessoa"><option value="">➕ Adicionar pessoa…</option>${pessoas.filter(p => !d.membros.some(m => m.id === p.id)).map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select></div></div>` : ''}
      </section>`).join('') : '<div class="card"><p class="mut" style="margin:0">Nenhum departamento cadastrado.</p></div>'}`;

    const htmlFixos = () => `<p class="mut">Os cultos que se repetem toda semana. Na Escala do mês, "Gerar cultos do mês" cria as datas a partir daqui.</p>
      ${geral ? `<form class="card grade" id="fFixo" style="align-items:end;margin-bottom:12px"><div><label for="fxN">Culto</label><input id="fxN" maxlength="60" placeholder="Ex.: Culto da família"></div>
        <div><label for="fxD">Dia</label><select id="fxD">${DIAS_S.map((t, i) => `<option value="${i}">${t}</option>`).join('')}</select></div><div><label for="fxH">Hora</label><input id="fxH" type="time" value="19:00"></div>${selUnid('fxU', uPadrao())}<div><button class="btn pri" style="width:100%">Adicionar</button></div></form>` : ''}
      <div class="card">${D.fixos.length ? D.fixos.map(f => `<div class="linha-acoes esc-fx${f.ativo ? '' : ' off'}"><span style="flex:1"><b>${DIAS_S[f.dia]} · ${f.hora}</b> — ${esc(f.nome)}${pillU(f.unidade_id)}${f.ativo ? '' : ' <span class="pill">pausado</span>'}</span>
        ${f.editar ? `<button class="btn peq" data-fxed="${f.id}">Editar</button><button class="btn peq" data-fxat="${f.id}">${f.ativo ? 'Pausar' : 'Ativar'}</button><button class="btn peq perigo" data-fxdel="${f.id}">Excluir</button>` : ''}</div>`).join('') : '<p class="mut" style="margin:0">Nenhum culto fixo cadastrado.</p>'}</div>`;

    const sub = (k, t) => `<button class="btn ${escSub === k ? 'pri' : ''}" data-esub="${k}">${t}</button>`;
    box.innerHTML = `${BS.cab('calclock', 'Escala de serviço', 'Quem serve em cada culto', { ajuda: 'Monte a escala do mês por departamento. Cada pessoa recebe o aviso no celular e responde se pode servir.' })}<div class="pg-sub">${sub('mes', 'Escala do mês')}${sub('deps', 'Departamentos')}${geral || D.fixos.length ? sub('fixos', 'Cultos fixos') : ''}</div>
      ${escSub === 'deps' ? htmlDeps() : escSub === 'fixos' ? htmlFixos() : htmlMes()}`;

    const recarregar = async (error, ok) => { if (error) return BS.alerta(error.message); if (ok) alertaRapido(ok); telaEscala(); };
    const q = s => box.querySelectorAll(s);
    q('[data-esub]').forEach(b => b.onclick = () => { escSub = b.dataset.esub; telaEscala(); });
    // ---- escala do mês
    q('[data-mes]').forEach(b => b.onclick = () => { escMes = new Date(escMes.getFullYear(), escMes.getMonth() + +b.dataset.mes, 1); telaEscala(); });
    if ($('escFDep')) $('escFDep').onchange = () => { escDep = $('escFDep').value; telaEscala(); };
    if ($('escGerar')) $('escGerar').onclick = async () => { $('escGerar').disabled = true; alTarefa('Gerando os cultos de ' + tit + '…'); const { data, error } = await sb.rpc('esc_gerar_mes', { p_mes: isoMes(escMes) }); alTarefa(); if ($('escGerar')) $('escGerar').disabled = false;
      recarregar(error, data ? `${data} culto(s) criado(s)` : 'Nenhum culto novo (já existem ou não há cultos fixos ativos)'); };
    if ($('escCopiar')) $('escCopiar').onclick = async () => { const ant = new Date(escMes.getFullYear(), escMes.getMonth() - 1, 1);
      if (!await BS.confirmar(`Copiar a escala de ${MESES_N[ant.getMonth()]} para ${tit}?`, { p: 'Cada pessoa vai para o mesmo culto na mesma semana, por exemplo o 2º domingo.', lista: [`Os cultos fixos de ${MESES_N[escMes.getMonth()]} são criados.`, 'Quem já está escalado continua.', 'Todos recebem aviso para confirmar.'], sim: 'Copiar escala', ic: 'calclock' })) return;
      $('escCopiar').disabled = true; alTarefa('Copiando a escala de ' + MESES_N[ant.getMonth()] + '…'); const { data, error } = await sb.rpc('esc_copiar_mes', { p_de: isoMes(ant), p_para: isoMes(escMes) }); alTarefa(); if ($('escCopiar')) $('escCopiar').disabled = false;
      recarregar(error, data ? `${data} escalação(ões) copiada(s)` : 'Nada para copiar do mês anterior'); };
    const formEvento = e => { const d = e ? new Date(e.inicio) : null, p2 = n => String(n).padStart(2, '0');
      abrirModal(`<h2>${e ? 'Editar culto' : 'Culto avulso'}</h2><form id="fEv" class="grade" style="align-items:end"><div style="grid-column:1/-1"><label for="evN">Nome</label><input id="evN" maxlength="60" required value="${esc(e ? e.nome : '')}" placeholder="Ex.: Santa ceia, Vigília"></div>
        <div><label for="evD">Data</label><input id="evD" type="date" required value="${d ? d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) : ''}"></div><div><label for="evH">Hora</label><input id="evH" type="time" required value="${d ? p2(d.getHours()) + ':' + p2(d.getMinutes()) : '19:00'}"></div>
        ${selUnid('evU', e ? e.unidade_id || '' : uPadrao())}<div class="linha-acoes" style="grid-column:1/-1"><button class="btn pri">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>
        ${e && D.itens.some(i => i.evento_id === e.id) ? '<p class="mut" style="margin:10px 0 0">Se mudar a data ou a hora, quem está escalado recebe aviso.</p>' : ''}`);
      $('fEv').onsubmit = async ev => { ev.preventDefault();
        const { error } = await sb.rpc('esc_evento_salvar', { p_id: e ? e.id : null, p_nome: $('evN').value.trim(), p_inicio: $('evD').value + 'T' + $('evH').value + ':00', p_unidade: $('evU') ? $('evU').value || null : null });
        if (error) return BS.alerta(error.message); fecharModal(); recarregar(null, 'Culto salvo ✓'); }; };
    if ($('escNovo')) $('escNovo').onclick = () => formEvento(null);
    q('[data-eved]').forEach(b => b.onclick = () => formEvento(D.eventos.find(e => e.id === b.dataset.eved)));
    q('[data-evdel]').forEach(b => b.onclick = async () => { const e = D.eventos.find(x => x.id === b.dataset.evdel), n = D.itens.filter(i => i.evento_id === e.id && i.status !== 'recusado').length;
      if (!await BS.excluir(`Excluir ${e.nome} da escala?`, diaTxt(e.inicio) + (n ? `. ${n === 1 ? '1 pessoa escalada recebe' : n + ' pessoas escaladas recebem'} aviso de que foi cancelado.` : ''), { sim: 'Excluir culto' })) return;
      recarregar((await sb.rpc('esc_evento_excluir', { p_id: e.id })).error); });
    q('.esc-add').forEach(sel => sel.onchange = async () => { if (!sel.value) return; sel.disabled = true;
      const { data, error } = await sb.rpc('esc_por', { p_evento: sel.dataset.ev, p_funcao: sel.dataset.fn, p_membro: sel.value });
      if (error) { sel.disabled = false; sel.value = ''; return BS.alerta(error.message); }
      const av = [];
      if (data && data.indisponivel) av.push('Esta pessoa marcou que não pode servir nesta data.');
      if (data && (data.conflitos || []).length) av.push('Esta pessoa também está escalada em:\n' + data.conflitos.join('\n'));
      if (av.length) await BS.avisar('A pessoa foi escalada, mas confira', { lista: av, p: 'A escala foi salva. Se for um problema, tire a pessoa.' });
      recarregar(null, data && data.lotado ? 'Escalado ✓ (passou do número de vagas)' : 'Escalado ✓ · a pessoa recebe aviso para confirmar'); });
    q('[data-itdel]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Tirar esta pessoa da escala?', 'Ela recebe um aviso no celular.', { sim: 'Tirar da escala', ic: 'person' })) return;
      recarregar((await sb.rpc('esc_tirar', { p_item: b.dataset.itdel })).error); });
    // ---- departamentos
    if ($('fDep')) $('fDep').onsubmit = async e => { e.preventDefault(); const n = $('dpN').value.trim(); if (n.length < 2) return BS.alerta('Digite o nome do departamento.');
      const { error } = await sb.rpc('dep_salvar', { p_id: null, p_nome: n, p_unidade: $('dpU') ? $('dpU').value || null : null, p_responsavel: $('dpR').value || null, p_ativo: true });
      recarregar(error, 'Departamento criado ✓ · agora cadastre as funções e as pessoas'); };
    q('[data-dped]').forEach(b => b.onclick = () => { const d = deps.find(x => x.id === b.dataset.dped);
      abrirModal(`<h2>Editar departamento</h2><form id="fDepEd" class="grade" style="align-items:end"><div><label for="deN">Nome</label><input id="deN" maxlength="60" required value="${esc(d.nome)}"></div>
        ${selUnid('deU', d.unidade_id || '')}<div><label for="deR">Responsável</label>${selPessoa('deR', d.responsavel_id || '')}</div>
        <label class="perm" style="grid-column:1/-1;margin:0"><input type="checkbox" id="deA" ${d.ativo ? 'checked' : ''}> Ativo (aparece na escala)</label>
        <div class="linha-acoes" style="grid-column:1/-1"><button class="btn pri">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>
        <p class="mut" style="margin:10px 0 0">O responsável monta a escala só deste departamento. Ele recebe aviso.</p>`);
      $('fDepEd').onsubmit = async e => { e.preventDefault();
        const { error } = await sb.rpc('dep_salvar', { p_id: d.id, p_nome: $('deN').value.trim(), p_unidade: $('deU') ? $('deU').value || null : d.unidade_id, p_responsavel: $('deR').value || null, p_ativo: $('deA').checked });
        if (error) return BS.alerta(error.message); fecharModal(); recarregar(null, 'Departamento salvo ✓'); }; });
    q('[data-dpdel]').forEach(b => b.onclick = async () => { const d = deps.find(x => x.id === b.dataset.dpdel);
      if (!await BS.excluir(`Excluir o departamento ${d.nome}?`, 'Se só quiser parar de usar, edite e desmarque "Ativo".', { lista: ['As funções e as pessoas saem do departamento.', 'Todas as escalas dele são apagadas, as passadas e as futuras.'], sim: 'Excluir departamento' })) return;
      recarregar((await sb.rpc('dep_excluir', { p_id: d.id })).error, 'Departamento excluído'); });
    q('[data-fnadd]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const n = f.n.value.trim(); if (!n) return;
      recarregar((await sb.rpc('dep_funcao_salvar', { p_id: null, p_dep: f.dataset.fnadd, p_nome: n, p_vagas: +f.v.value || 1 })).error); });
    q('[data-fned]').forEach(b => b.onclick = async () => { const d = deps.find(x => x.id === b.dataset.dep), f = d.funcoes.find(x => x.id === b.dataset.fned);
      const r = await BS.janela({ t: 'Editar função', ic: 'users', sim: 'Salvar função', campos: [{ l: 'Nome da função', v: f.nome, obr: 1, max: 60 }, { l: 'Pessoas por culto (1 a 20)', v: f.vagas, num: [1, 20] }] }); if (!r) return; const [n, v] = r;
      recarregar((await sb.rpc('dep_funcao_salvar', { p_id: f.id, p_dep: d.id, p_nome: n.trim(), p_vagas: +v || 1 })).error); });
    q('[data-fndel]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta função?', 'As escalas dela são apagadas, as passadas e as futuras.', { sim: 'Excluir função' })) return;
      recarregar((await sb.rpc('dep_funcao_excluir', { p_id: b.dataset.fndel })).error); });
    q('[data-dmadd]').forEach(sel => sel.onchange = async () => { if (!sel.value) return;
      recarregar((await sb.rpc('dep_membro', { p_dep: sel.dataset.dmadd, p_membro: sel.value, p_entrar: true })).error); });
    q('[data-dmdel]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Tirar esta pessoa do departamento?', 'Ela sai também das escalas futuras dele.', { sim: 'Tirar', ic: 'person' })) return;
      recarregar((await sb.rpc('dep_membro', { p_dep: b.dataset.dep, p_membro: b.dataset.dmdel, p_entrar: false })).error); });
    // ---- cultos fixos
    if ($('fFixo')) $('fFixo').onsubmit = async e => { e.preventDefault(); const n = $('fxN').value.trim(); if (n.length < 2 || !$('fxH').value) return BS.alerta('Preencha o nome e a hora.');
      const { error } = await sb.rpc('esc_fixo_salvar', { p_id: null, p_nome: n, p_unidade: $('fxU') ? $('fxU').value || null : null, p_dia: +$('fxD').value, p_hora: $('fxH').value, p_ativo: true });
      recarregar(error, 'Culto fixo salvo ✓'); };
    const salvarFixo = (f, mud) => sb.rpc('esc_fixo_salvar', { p_id: f.id, p_nome: mud.nome ?? f.nome, p_unidade: mud.unidade !== undefined ? mud.unidade : f.unidade_id, p_dia: mud.dia ?? f.dia, p_hora: mud.hora ?? f.hora, p_ativo: mud.ativo ?? f.ativo });
    q('[data-fxat]').forEach(b => b.onclick = async () => { const f = D.fixos.find(x => x.id === b.dataset.fxat); recarregar((await salvarFixo(f, { ativo: !f.ativo })).error); });
    q('[data-fxed]').forEach(b => b.onclick = () => { const f = D.fixos.find(x => x.id === b.dataset.fxed);
      abrirModal(`<h2>Editar culto fixo</h2><form id="fFxEd" class="grade" style="align-items:end"><div style="grid-column:1/-1"><label for="feN">Culto</label><input id="feN" maxlength="60" required value="${esc(f.nome)}"></div>
        <div><label for="feD">Dia</label><select id="feD">${DIAS_S.map((t, i) => `<option value="${i}" ${i === f.dia ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label for="feH">Hora</label><input id="feH" type="time" required value="${f.hora}"></div>
        ${selUnid('feU', f.unidade_id || '')}<div class="linha-acoes" style="grid-column:1/-1"><button class="btn pri">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>
        <p class="mut" style="margin:10px 0 0">Vale para os próximos meses gerados. Os cultos já criados não mudam (edite cada um na Escala do mês).</p>`);
      $('fFxEd').onsubmit = async e => { e.preventDefault();
        const { error } = await salvarFixo(f, { nome: $('feN').value.trim(), dia: +$('feD').value, hora: $('feH').value, unidade: $('feU') ? $('feU').value || null : f.unidade_id });
        if (error) return BS.alerta(error.message); fecharModal(); recarregar(null, 'Culto fixo salvo ✓'); }; });
    q('[data-fxdel]').forEach(b => b.onclick = async () => { const f = D.fixos.find(x => x.id === b.dataset.fxdel);
      if (!await BS.excluir(`Excluir o culto fixo ${f.nome}?`, 'Os cultos já criados na escala continuam.', { sim: 'Excluir culto fixo' })) return;
      recarregar((await sb.rpc('esc_fixo_excluir', { p_id: f.id })).error); });
  }

  // ---------- 📺 Central ao vivo (Mídia) ----------
  let centralCanal = null, centralPoll = null, centralSom = true, centralVistos = new Set(), centralRelogio = null;
  function pararCentral() { try { if (centralCanal) sb.removeChannel(centralCanal); } catch (e) {} centralCanal = null; clearInterval(centralPoll); clearInterval(centralRelogio); }
  function bip() { if (!centralSom) return; try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.25, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .6); o.start(); o.stop(a.currentTime + .6); } catch (e) {} }
  const ORIG_CT = { kids: '🧸 Kids', estacionamento: '🚗 Estacionamento', lideranca: '🧭 Liderança', admin: '⛪ Administração' };
  async function telaCentral() {
    const box = $('centralAdm');
    box.innerHTML = `<div class="central-topo"><div style="flex:1">${BS.cab('tv', 'Central ao vivo', 'Deixe esta tela aberta durante o culto', { ajuda: 'Avisos do Kids, do estacionamento e da liderança chegam aqui na hora.' })}</div>
      <div class="central-rel" id="ctRel"></div></div>
      <div class="linha-acoes" style="margin:10px 0"><button class="btn" id="ctSom">${centralSom ? '🔔 Som ligado' : '🔕 Som desligado'}</button><button class="btn" id="ctTela">⛶ Tela cheia</button>
        <form id="ctPlaca" class="linha-acoes" style="margin:0"><input id="ctPl" placeholder="Buscar placa (ABC1D23)" maxlength="8" style="width:13em;text-transform:uppercase"><button class="btn">🔎 Buscar</button></form></div>
      <div id="ctPlRes"></div><div id="ctLista">${BS.esq('lista')}</div>`;
    const rel = () => { const e = $('ctRel'); if (e) e.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }; rel(); clearInterval(centralRelogio); centralRelogio = setInterval(rel, 15000);
    $('ctSom').onclick = () => { centralSom = !centralSom; $('ctSom').textContent = centralSom ? '🔔 Som ligado' : '🔕 Som desligado'; if (centralSom) bip(); };
    $('ctTela').onclick = () => { const el = document.documentElement; document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen && el.requestFullscreen().catch(() => {}); };
    $('ctPlaca').onsubmit = e => { e.preventDefault(); mostrarPlaca($('ctPl').value, $('ctPlRes'), true); };
    const carregar = async () => {
      const { data, error } = await sb.from('central_avisos').select('*').gte('criado_em', new Date(Date.now() - 864e5).toISOString()).order('criado_em', { ascending: false }).limit(80);
      const l = $('ctLista'); if (!l) return pararCentral();
      if (error) { l.innerHTML = `<p class="erro">${/central_avisos/.test(error.message) ? 'Rode o 29_central.sql.' : esc(error.message)}</p>`; return; }
      const novos = (data || []).filter(x => x.status === 'novo' && !centralVistos.has(x.id));
      if (centralVistos.size && novos.length) bip(); (data || []).forEach(x => centralVistos.add(x.id));
      l.innerHTML = (data || []).map(x => `<article class="ct-aviso st-${x.status}"><div class="ct-cab"><span class="ct-org">${ORIG_CT[x.origem] || x.origem}</span><b>${esc(x.autor_rotulo)}</b> enviou · ${new Date(x.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
        <p class="ct-txt">${esc(x.texto)}</p>${x.placa ? `<p class="mut" style="margin:0">🚗 Placa <b>${esc(x.placa)}</b>${x.dono_avisado ? ' · dono avisado no app ✓' : ''} <a href="#" data-ctpl="${esc(x.placa)}">quem é?</a></p>` : ''}
        <div class="linha-acoes" style="margin-top:8px">${x.status === 'novo' ? `<button class="btn pri" data-cts="${x.id}" data-v="recebido">✓ Recebido</button>` : ''}${x.status !== 'resolvido' ? `<button class="btn" data-cts="${x.id}" data-v="resolvido">Resolvido</button>` : `<span class="mut">✓ Resolvido${x.status_por ? ' por ' + esc(x.status_por) : ''}</span>`}${x.status === 'recebido' ? `<span class="mut">Recebido${x.status_por ? ' por ' + esc(x.status_por) : ''}</span>` : ''}</div></article>`).join('') || '<p class="mut">Nenhum aviso nas últimas 24 horas.</p>';
      l.querySelectorAll('[data-cts]').forEach(b => b.onclick = async () => { const { error: er } = await sb.rpc('central_status', { p_id: b.dataset.cts, p_status: b.dataset.v }); if (er) return BS.alerta(er.message); carregar(); });
      l.querySelectorAll('[data-ctpl]').forEach(a => a.onclick = ev => { ev.preventDefault(); $('ctPl').value = a.dataset.ctpl; mostrarPlaca(a.dataset.ctpl, $('ctPlRes'), true); window.scrollTo(0, 0); });
    };
    await carregar();
    pararCentral(); clearInterval(centralRelogio); centralRelogio = setInterval(rel, 15000);
    try { centralCanal = sb.channel('central-' + eu.igreja_id).on('postgres_changes', { event: '*', schema: 'public', table: 'central_avisos', filter: 'igreja_id=eq.' + eu.igreja_id }, () => carregar()).subscribe(); } catch (e) {}
    centralPoll = setInterval(carregar, 20000); // reserva, se o tempo real cair
  }
  async function mostrarPlaca(placa, alvo, podeAvisar) {
    alvo.innerHTML = '<p class="mut">Buscando…</p>';
    const { data, error } = await sb.rpc('buscar_placa', { p_placa: placa });
    if (error) { alvo.innerHTML = `<p class="erro">${esc(error.message)}</p>`; return; }
    alvo.innerHTML = (data || []).length ? (data || []).map(p => `<div class="card" style="margin:6px 0"><b>${esc(p.nome)}</b>${(p.cargos || []).map(c => ` <span class="tag cargo">👔 ${esc(c)}</span>`).join('')}
      <div class="mut">${p.celula ? '🏠 ' + esc(p.celula) + ' · ' : ''}${p.unidade ? esc(p.unidade) + ' · ' : ''}${p.descricao ? '🚗 ' + esc(p.descricao) : ''}${p.tem_app ? '' : ' · não usa o app'}</div></div>`).join('')
      : '<p class="mut">Nenhum irmão cadastrou esta placa.</p>';
  }

  // ---------- 🚗 Buscar placa (mídia e estacionamento) ----------
  function telaPlaca() {
    const box = $('placaAdm');
    box.innerHTML = `${BS.cab('car', 'Buscar placa', 'Digite a placa para saber de quem é o carro')}
      <form id="plF" class="linha-acoes"><input id="plQ" placeholder="ABC1D23" maxlength="8" style="flex:1;text-transform:uppercase" required><button class="btn pri">Buscar</button></form><div id="plRes"></div>`;
    $('plF').onsubmit = e => { e.preventDefault(); mostrarPlaca($('plQ').value.replace(/[^a-z0-9]/gi, '').toUpperCase(), $('plRes')); };
    $('plQ').focus();
  }
  // ---------- 🧸 Painel do Kids (Líder do Kids e admin): indicadores, presença por culto e cuidados ----------
  async function telaKids(id, emb) {
    const box = $(id); if (!box) return;
    const tit = emb ? '<h2 class="kd-tit">🧸 Ministério Infantil</h2>' : BS.cab('baby', 'Ministério Infantil', '');
    box.innerHTML = tit + BS.esq('lista');
    const hj = hojeISO();
    const [cri, tur, ses] = await Promise.all([dSeg(BS.todos(() => sb.from('criancas').select('id,nome,nascimento,alergias,restricoes,medicamentos,atencao,ativo').eq('ativo', true).order('id'))),
      dSeg(sb.from('infantil_turmas').select('id,nome,ativo').eq('ativo', true)), dSeg(sb.from('infantil_sessoes').select('*').lte('data', hj).order('data', { ascending: false }).order('hora', { ascending: false }).limit(8))]);
    const prox = await dSeg(sb.from('infantil_sessoes').select('*').gt('data', hj).order('data').order('hora').limit(3));
    const S = ses || [], ids = S.map(x => x.id);
    const chk = ids.length ? await dSeg(BS.todos(() => sb.from('infantil_checkins').select('sessao_id,status,turma_id,crianca_id').in('sessao_id', ids).order('id'))) || [] : [];
    if (!$(id)) return;
    if (!cri) { box.innerHTML = tit + '<p class="erro">Não foi possível carregar o Infantil.</p>'; return; }
    const T = tur || [], nomeT = t => (T.find(x => x.id === t) || {}).nome || 'Sem turma';
    const veio = x => x.status === 'presente' || x.status === 'saiu';
    const ult = S[0], noUlt = ult ? chk.filter(x => x.sessao_id === ult.id) : [], naSala = noUlt.filter(x => x.status === 'presente');
    const porSes = S.map(s => ({ s, n: chk.filter(x => x.sessao_id === s.id && veio(x)).length })).reverse();
    const media = porSes.length ? Math.round(porSes.reduce((a, x) => a + x.n, 0) / porSes.length) : 0, maxN = Math.max(1, ...porSes.map(x => x.n));
    const esp = cri.filter(c => c.alergias || c.restricoes || c.medicamentos || c.atencao);
    const mes = new Date().getMonth() + 1, anis = cri.filter(c => c.nascimento && +c.nascimento.slice(5, 7) === mes).sort((a, b) => a.nascimento.slice(8) - b.nascimento.slice(8));
    const turUlt = {}; noUlt.filter(veio).forEach(x => { const k = nomeT(x.turma_id); (turUlt[k] ||= [0, 0]); turUlt[k][0]++; if (x.status === 'presente') turUlt[k][1]++; });
    const ac = (t, attr, pri) => `<button type="button" class="btn ${pri ? 'pri' : ''}" ${attr}>${t}</button>`;
    box.innerHTML = `${emb ? tit : BS.cab('baby', 'Ministério Infantil', (souAdmin ? 'Visão do administrador' : 'Líder do Kids') + (nomeIgreja ? ' · ' + esc(nomeIgreja) : ''))}
      <div class="dsh-qa" style="margin:10px 0 14px">${ac('📷 Leitor de QR', 'data-aba="sala"', 1)}${ac('🧒 Crianças, turmas e cronograma', 'data-aba="infantil"')}${podeAvisar() ? ac('🚨 Chamar responsável', 'data-aba="avisar"') : ''}</div>
      <div class="kd-kpis">
        <div class="card"><b>${cri.length}</b>crianças cadastradas</div>
        <div class="card"><b>${ult ? noUlt.filter(veio).length : '—'}</b>${ult && ult.data === hj ? 'presentes hoje' : 'no último culto'}</div>
        <div class="card"><b>${media}</b>média por culto</div>
        <div class="card ${esp.length ? 'kd-at' : ''}"><b>${esp.length}</b>com cuidado especial</div></div>
      <div class="dsh-g2">
        <section class="card dsh-c"><h3>📊 Presença por culto</h3>${porSes.length ? `<div class="kd-graf">${porSes.map(x => `<div class="kd-bar" title="${esc(x.s.titulo)}"><span class="kd-n">${x.n}</span><i style="height:${Math.round(x.n / maxN * 100)}%"></i><small>${dataBR(x.s.data).slice(0, 5)}</small></div>`).join('')}</div><p class="mut dsh-sub">Últimos ${porSes.length} cultos do Infantil (entrada confirmada).</p>` : '<p class="mut">Nenhum culto registrado ainda.</p>'}</section>
        <section class="card dsh-c"><h3>🏫 ${ult ? (ult.data === hj ? 'Hoje' : 'Último culto') + ' por turma' : 'Turmas'}</h3>${ult ? `<p class="mut dsh-sub">${dataBR(ult.data)} · ${String(ult.hora || '').slice(0, 5)} · ${esc(ult.titulo)}${naSala.length ? ` · <b class="atr">${naSala.length} ainda na sala</b>` : ''}</p>` : ''}
          ${Object.keys(turUlt).length ? `<div class="dsh-ls">${Object.entries(turUlt).map(([t, [n, sl]]) => `<div class="dsh-li"><span class="t"><b>${esc(t)}</b><small>${n} criança(s)${sl ? ` · <b class="atr">${sl} na sala</b>` : ''}</small></span></div>`).join('')}</div>` : `<p class="mut">${T.length ? T.length + ' turma(s) ativa(s). Nenhum check-in nesse culto.' : 'Nenhuma turma cadastrada.'}</p>`}
          ${(prox || []).length ? `<p class="dsh-prox">➡️ Próximos: ${prox.map(x => `<b>${dataBR(x.data).slice(0, 5)} ${String(x.hora || '').slice(0, 5)}</b> ${esc(x.titulo)}`).join(' · ')}</p>` : ''}</section></div>
      <div class="dsh-g2">
        <section class="card dsh-c"><h3>⚠️ Cuidado especial (${esp.length})</h3>${esp.length ? `<div class="dsh-ls">${esp.slice(0, 12).map(c => `<div class="dsh-li"><span class="t"><b>${esc(c.nome)}</b><small>${esc([c.alergias && 'Alergia: ' + c.alergias, c.restricoes && 'Restrição: ' + c.restricoes, c.medicamentos && 'Medicamento: ' + c.medicamentos, c.atencao && 'Atenção: ' + c.atencao].filter(Boolean).join(' · ').slice(0, 140))}</small></span></div>`).join('')}</div>${esp.length > 12 ? `<p class="mut">e mais ${esp.length - 12}…</p>` : ''}` : '<p class="mut">Nenhuma criança com alergia ou cuidado especial cadastrado.</p>'}</section>
        <section class="card dsh-c"><h3>🎂 Aniversariantes do mês (${anis.length})</h3>${anis.length ? `<div class="dsh-ls">${anis.map(c => `<div class="dsh-li"><span class="dsh-dia"><b>${+c.nascimento.slice(8)}</b><small>${esc(['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][mes - 1])}</small></span><span class="t"><b>${esc(c.nome)}</b><small>faz ${new Date().getFullYear() - +c.nascimento.slice(0, 4)} anos</small></span></div>`).join('')}</div>` : '<p class="mut">Ninguém faz aniversário este mês.</p>'}</section></div>`;
    box.querySelectorAll('[data-aba]').forEach(b => b.onclick = ev => { ev.preventDefault(); irAba(b.dataset.aba); });
  }
  // ---------- 📷 Sala do Kids dentro do painel (mesmas regras do Modo sala do app) ----------
  let salaSessao = null, salaParar = null;
  async function telaSala() {
    const box = $('salaAdm'); if (!box) return;
    if (salaParar) { salaParar(); salaParar = null; }
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const { data: ss, error } = await sb.from('infantil_sessoes').select('*').gte('data', ymd(new Date(Date.now() - 864e5))).lte('data', ymd(new Date(Date.now() + 864e5))).order('data').order('hora');
    if (!$('salaAdm')) return;
    if (error) { box.innerHTML = `${BS.cab('baby', 'Sala do Kids', '')}<p class="erro">${esc(error.message)}</p>`; return; }
    if (!salaSessao && ss.length === 1) salaSessao = ss[0].id;
    const s = ss.find(x => x.id === salaSessao);
    if (!s) { box.innerHTML = `${BS.cab('baby', 'Sala do Kids', 'Escolha o culto')}<div class="lista">${ss.map(x => `<button class="item" data-ses="${x.id}" style="width:100%;text-align:left"><span style="flex:1"><b>${esc(x.titulo)}</b><br><span class="mut">${new Date(x.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })} · ${String(x.hora).slice(0, 5)}${unTx(x)}</span></span>›</button>`).join('') || `<p class="mut">Nenhum culto do Infantil hoje.${pode('infantil') ? ' Cadastre em Infantil → Cronograma.' : ''}</p>`}</div>`;
      box.querySelectorAll('[data-ses]').forEach(b => b.onclick = () => { salaSessao = b.dataset.ses; telaSala(); }); return; }
    const { data: lst } = await sb.rpc('infantil_lista', { p_sessao: s.id });
    if (!$('salaAdm')) return;
    const lista = lst || [], pres = lista.filter(x => x.status === 'presente'), res = lista.filter(x => x.status === 'reservado');
    box.innerHTML = `${BS.cab('baby', esc(s.titulo), `${String(s.hora).slice(0, 5)} · ${pres.length} na sala · ${lista.filter(x => x.status === 'saiu').length} já saíram`)}
      <div class="linha-acoes"><button class="btn pri" id="slLer">📷 Ler QR Code</button><button class="btn" id="slTroca">Trocar culto</button></div>
      <div id="slCam" style="margin-top:10px"></div>
      <form id="slCod" class="linha-acoes" style="margin-top:8px"><input id="slTxt" placeholder="ou digite o código (4 letras)" maxlength="40" style="flex:1;text-transform:uppercase"><button class="btn">OK</button></form>
      <div id="slRes"></div>
      <h3>Crianças na sala (${pres.length})</h3><div class="lista">${pres.map(x => `<button class="item" data-cod="${esc(x.codigo)}" style="width:100%;text-align:left"><span style="flex:1"><b>${esc(x.nome)}</b> ${x.tem_alerta ? '⚠️' : ''}<br><span class="mut">${x.idade} anos · ${esc(x.turma || '')}${x.unidade ? ' · ⛪ ' + esc(x.unidade) : ''}</span></span>›</button>`).join('') || '<p class="mut">Ninguém ainda.</p>'}</div>
      <h3>Com QR gerado, ainda não chegaram (${res.length})</h3><p class="mut">${res.map(x => esc(x.nome.split(' ')[0])).join(', ') || '—'}</p>`;
    $('slTroca').onclick = () => { salaSessao = null; telaSala(); };
    box.querySelectorAll('[data-cod]').forEach(b => b.onclick = () => abrir(b.dataset.cod));
    $('slCod').onsubmit = e => { e.preventDefault(); abrir($('slTxt').value.trim().toUpperCase()); };
    $('slLer').onclick = async () => {
      if (salaParar) { salaParar(); salaParar = null; $('slLer').textContent = '📷 Ler QR Code'; return; }
      try { salaParar = await BS.lerQR($('slCam'), cod => abrir(cod)); $('slLer').textContent = '⏹ Fechar câmera'; } catch (err) { BS.alerta(err.message || 'Não foi possível abrir a câmera.'); }
    };
    async function abrir(cod) {
      if (!cod) return;
      const res = $('slRes'); res.innerHTML = '<p class="mut">Buscando…</p>';
      const { data, error } = await sb.rpc('infantil_ler', { p_sessao: s.id, p_codigo: cod }); const x = data && data[0];
      if (error || !x) { res.innerHTML = `<div class="alerta-cri">❌ ${esc(error ? error.message : 'QR Code não encontrado')}</div>`; return; }
      const foto = x.foto ? await BS.urlDe('infantil', x.foto) : null;
      const al = [x.alergias && '⚠️ ALERGIA: ' + x.alergias, x.restricoes && '🍽️ Restrição: ' + x.restricoes, x.medicamentos && '💊 Medicamento: ' + x.medicamentos, x.atencao && '💛 Atenção: ' + x.atencao].filter(Boolean);
      res.innerHTML = `<div class="card" style="margin-top:12px;border:2px solid var(--az)"><div class="linha-acoes" style="flex-wrap:nowrap;align-items:flex-start"><div class="foto-cri" ${foto ? `style="background-image:url('${esc(foto)}')"` : ''}>${foto ? '' : '🧒'}</div>
        <div style="flex:1"><h2 style="margin:0">${esc(x.nome)}</h2><p class="mut" style="margin:2px 0">${x.idade} anos · ${esc(x.turma || 'sem turma')} · ${({ reservado: 'chegando', presente: '✅ na sala', saiu: '👋 já saiu' })[x.status] || ''}</p>${x.unidade ? `<p style="margin:4px 0 0">⛪ Congregação: <b>${esc(x.unidade)}</b></p>` : ''}</div></div>
        ${al.map(t => `<div class="alerta-cri"><b>${esc(t)}</b></div>`).join('')}
        ${(x.responsaveis || []).length ? `<p style="margin:8px 0 0"><b>Responsáveis:</b> ${x.responsaveis.map(r => esc(r.nome) + ' (' + esc(r.parentesco) + ')').join(', ')}</p>` : ''}
        ${(x.autorizados || []).length ? `<p style="margin:4px 0 0"><b>Também podem buscar:</b> ${x.autorizados.map(a => esc(a.nome) + (a.parentesco ? ' (' + esc(a.parentesco) + ')' : '')).join(', ')}</p>` : ''}
        <div class="linha-acoes" style="margin-top:12px">${x.status === 'reservado' ? '<button class="btn pri" id="slEnt">✅ Confirmar entrada</button>' : ''}${x.status === 'presente' ? '<button class="btn pri" id="slSai">👋 Confirmar saída</button><button class="btn" id="slCh">🚨 Chamar responsável</button>' : ''}</div><p class="erro" id="slErro"></p></div>`;
      if ($('slEnt')) $('slEnt').onclick = async () => { const { error: e2 } = await sb.rpc('infantil_entrada', { p_checkin: x.checkin_id, p_turma: x.turma_id || null }); if (e2) return ($('slErro').textContent = e2.message); telaSala(); };
      if ($('slSai')) $('slSai').onclick = async () => { const com = await BS.perguntar('Quem veio buscar?', { l: 'Nome de quem buscou', v: ((x.responsaveis || [])[0] || {}).nome || '', max: 120 }, { sim: 'Registrar saída', ic: 'baby' }); if (com === null) return;
        const { error: e2 } = await sb.rpc('infantil_saida', { p_checkin: x.checkin_id, p_com: com }); if (e2) return ($('slErro').textContent = e2.message); telaSala(); };
      if ($('slCh')) $('slCh').onclick = async () => { const m = await BS.perguntar('Chamar os responsáveis', { l: 'Mensagem (opcional)', v: 'Por favor, venha até a sala.', max: 200 }, { sim: 'Chamar agora', ic: 'bell' }); if (m === null) return;
        const { error: e2 } = await sb.rpc('infantil_chamar', { p_checkin: x.checkin_id, p_msg: m }); $('slErro').textContent = e2 ? e2.message : '';
        if (!e2) alertaRapido('Os responsáveis foram avisados no celular ✓'); };
    }
  }

  // ---------- 🚨 Avisar a mídia (Kids, estacionamento, liderança) ----------
  async function telaAvisar() {
    const box = $('avisarAdm');
    const [o, a] = await Promise.all([sb.rpc('minhas_origens_central'), sb.rpc('minhas_assinaturas')]);
    if (o.error) { box.innerHTML = `<p class="erro">${/minhas_origens/.test(o.error.message) ? 'Rode o 29_central.sql.' : esc(o.error.message)}</p>`; return; }
    const origens = o.data || [], ass = (a.data || []).map(x => x.rotulo);
    if (!origens.length) { box.innerHTML = BS.cab('siren', 'Avisar a mídia', '') + '<p class="mut">Você ainda não tem uma função que manda avisos (Kids, Estacionamento ou liderança). Peça ao administrador.</p>'; return; }
    const RAP = { kids: ['Chamar o responsável de ', 'Precisamos de mais um ajudante na sala', 'Criança chorando, chamar os pais de '], estacionamento: ['Farol aceso no carro placa ', 'Carro bloqueando a saída, placa ', 'Porta ou vidro aberto no carro placa '], lideranca: ['Chamar o pastor à frente', 'Precisamos de obreiros na entrada'], admin: ['Atenção: ', 'Projetar o aviso: '] };
    box.innerHTML = `${BS.cab('siren', 'Avisar a mídia', 'Aparece na hora na tela da mídia, com o seu nome')}
      <form class="card" id="fAv"><div class="grade"><div><label for="avO">De onde</label><select id="avO">${origens.map(x => `<option value="${x.origem}">${esc(x.rotulo)}</option>`).join('')}</select></div>
        <div><label for="avA">Assinar como</label><select id="avA"><option value="">Nome do lugar + ${esc(eu.nome.split(' ')[0])}</option>${ass.map(r => `<option>${esc(r)}</option>`).join('')}<option data-k="1">Tia</option><option data-k="1">Tio</option></select></div></div>
        <div class="linha-acoes" id="avRap" style="margin:8px 0"></div>
        <label for="avT">Aviso</label><textarea id="avT" maxlength="300" required style="min-height:80px"></textarea>
        <div id="avPlBox"><label for="avP">Placa do carro <span class="mut">(se for de carro)</span></label><div class="linha-acoes"><input id="avP" maxlength="8" placeholder="ABC1D23" style="width:10em;text-transform:uppercase"><button type="button" class="btn" id="avPB">🔎 Quem é?</button></div>
          <div id="avPRes"></div><label class="perm"><input type="checkbox" id="avDono" checked><span>Avisar também o dono do carro no app</span></label></div>
        <p class="erro" id="avErro"></p><button class="btn pri" style="width:100%">🚨 Enviar para a mídia</button></form>
      <h2>Meus avisos de hoje</h2><div id="avMeus">${BS.esq('mini')}</div>`;
    const ajusta = () => { const v = $('avO').value;
      $('avRap').innerHTML = (RAP[v] || []).map(t => `<button type="button" class="btn peq" data-rap="${esc(t)}">${esc(t.trim())}${/ $/.test(t) ? '…' : ''}</button>`).join('');
      $('avRap').querySelectorAll('[data-rap]').forEach(b => b.onclick = () => { $('avT').value = b.dataset.rap; $('avT').focus(); });
      $('avPlBox').classList.toggle('oculto', !['estacionamento', 'admin', 'lideranca'].includes(v));
      [...$('avA').options].forEach(op => { if (op.dataset.k) op.hidden = v !== 'kids'; }); if ($('avA').selectedOptions[0] && $('avA').selectedOptions[0].hidden) $('avA').value = ''; };
    $('avO').onchange = ajusta; ajusta();
    $('avPB').onclick = () => { if (funcoes.has('estacionamento') || funcoes.has('midia') || souAdmin) mostrarPlaca($('avP').value, $('avPRes')); else $('avPRes').innerHTML = '<p class="mut">Só o estacionamento e a mídia consultam placas. O aviso vai mesmo assim.</p>'; };
    const meus = async () => { const { data } = await sb.from('central_avisos').select('*').eq('autor_id', eu.id).gte('criado_em', new Date(Date.now() - 864e5).toISOString()).order('criado_em', { ascending: false });
      const el = $('avMeus'); if (!el) return; el.innerHTML = (data || []).map(x => `<div class="item" style="cursor:default"><span style="flex:1">${esc(x.texto)}${x.placa ? ' · 🚗 ' + esc(x.placa) : ''}</span><span class="pill">${x.status === 'novo' ? '⏳ enviado' : x.status === 'recebido' ? '👀 recebido' + (x.status_por ? ' por ' + esc(x.status_por) : '') : '✓ resolvido'}</span></div>`).join('') || '<p class="mut">Nenhum ainda.</p>'; };
    meus();
    $('fAv').onsubmit = async e => {
      e.preventDefault(); $('avErro').textContent = ''; const bt = e.target.querySelector('button.pri'); bt.disabled = true;
      const pl = $('avPlBox').classList.contains('oculto') ? null : $('avP').value.trim() || null;
      const { error } = await sb.rpc('enviar_central', { p_origem: $('avO').value, p_texto: $('avT').value, p_assinatura: $('avA').value || null, p_placa: pl, p_avisar_dono: !!pl && $('avDono').checked });
      bt.disabled = false; if (error) return ($('avErro').textContent = error.message);
      $('avT').value = ''; $('avP').value = ''; $('avPRes').innerHTML = ''; alertaRapido('Aviso enviado para a mídia ✓'); meus();
    };
  }

  // WhatsApp para um grupo, uma conversa por vez (sem API paga não existe envio em massa)
  function zapUmAUm(grupo, pessoas) {
    const ps = pessoas.filter(p => p.telefone);
    abrirModal(`<h2 style="margin-top:0">📲 WhatsApp · ${esc(grupo)}</h2><p class="mut">Escreva a mensagem uma vez. Depois toque em cada nome: o WhatsApp abre com o texto pronto. Use <b>{nome}</b> para o primeiro nome.</p>
      <textarea id="zuTxt" maxlength="1500" style="min-height:90px">Olá, {nome}! </textarea>
      <div class="lista" style="margin-top:10px">${ps.map((p, i) => `<div class="item" style="cursor:default"><b style="flex:1">${esc(p.nome)}</b><a class="btn zap peq" target="_blank" rel="noopener" data-zu="${i}" href="#">Enviar</a></div>`).join('') || '<p class="mut">Ninguém com WhatsApp cadastrado.</p>'}</div>
      <p class="mut" id="zuCont" style="margin-top:8px">0 de ${ps.length} enviados</p><div class="linha-acoes"><button class="btn" data-fechar>Fechar</button></div>`);
    let n = 0;
    document.querySelectorAll('[data-zu]').forEach(a => a.onclick = () => { const p = ps[+a.dataset.zu];
      a.href = zap(p.telefone, $('zuTxt').value.replace(/\{nome\}/g, p.nome.split(' ')[0]));
      if (!a.classList.contains('feito')) { a.classList.add('feito'); a.textContent = '✓ Enviado'; n++; $('zuCont').textContent = n + ' de ' + ps.length + ' enviados'; } });
  }

  // ---------- 📅 Agenda (permissão "agenda"): vários dias/horários, início e fim, por unidade ----------
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const LEMB = { 30: '30 min antes', 60: '1 hora antes', 120: '2 horas antes', 1440: '1 dia antes' };
  let recEdit = null, agEdit = null, recPre = {};
  const agHorarios = a => (a.horarios && a.horarios.length) ? a.horarios : a.dia_semana != null && a.hora ? [{ d: a.dia_semana, h: String(a.hora).slice(0, 5) }] : [];
  async function telaAgenda() {
    const box = $('agendaAdm');
    const { data, error } = await sb.from('agenda').select('*').order('criado_em');
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/20_unidades.sql.</p>`; return; }
    const lista = data || [], ed = agEdit && lista.find(a => a.id === agEdit), unica = ed ? !!ed.data : false, hoje = hojeISO();
    box.innerHTML = `${BS.cab('cal', 'Agenda', 'Cultos e programações que aparecem no app', { ajuda: 'Cultos e programações aparecem no app. Um mesmo culto pode ter vários dias e horários. Com o lembrete ligado, os membros recebem o aviso no celular antes de cada horário. Depois da data de fim, sai do app sozinho.' })}
      <form class="card" id="fAg" ${ed ? 'style="border-color:var(--az)"' : ''}>${ed ? '<b>✏️ Editando</b>' : ''}<div class="grade"><div><label for="agT">Nome</label><input id="agT" maxlength="120" required placeholder="Ex.: Culto da família" value="${esc(ed ? ed.titulo : '')}"></div><div><label for="agL">Local</label><input id="agL" maxlength="160" placeholder="Ex.: Templo sede" value="${esc(ed ? ed.local : '')}"></div>${selUnid('agU', ed ? ed.unidade_id : '', true)}</div>
        <div class="grade"><div><label for="agR">Repetição</label><select id="agR"><option value="s">Toda semana</option><option value="u" ${unica ? 'selected' : ''}>Uma vez só</option></select></div>
          <div><label for="agLm">Lembrete no celular</label><select id="agLm"><option value="">Sem lembrete</option>${Object.entries(LEMB).map(([k, t]) => `<option value="${k}" ${(ed ? String(ed.lembrete_min) === k : k === '60') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
        <div id="agSem" class="${unica ? 'oculto' : ''}">${hzHtml('agHs', ed && !unica ? agHorarios(ed) : [{ d: 0, h: '19:00' }])}
          <div class="grade"><div><label for="agI">Começa em</label><input id="agI" type="date" value="${ed ? ed.inicio || '' : hoje}"></div><div><label for="agF">Termina em (opcional)</label><input id="agF" type="date" value="${ed ? ed.fim || '' : ''}"></div></div></div>
        <div id="agUni" class="grade ${unica ? '' : 'oculto'}"><div><label for="agDt">Data</label><input id="agDt" type="date" value="${ed && ed.data ? ed.data : ''}"></div><div><label for="agH">Hora</label><input id="agH" type="time" value="${ed && ed.hora ? String(ed.hora).slice(0, 5) : '19:30'}"></div></div>
        <div class="grade"><div><label for="agAV">🔴 Link da transmissão ao vivo (opcional)</label><input id="agAV" inputmode="url" maxlength="500" placeholder="https://youtube.com/…" value="${esc(ed ? ed.link_ao_vivo || '' : '')}"></div>
          <div><label for="agMp">📍 Link do mapa (opcional)</label><input id="agMp" inputmode="url" maxlength="500" placeholder="https://maps.google.com/…" value="${esc(ed ? ed.link_mapa || '' : '')}"></div></div>
        <p class="erro" id="agErro"></p><div class="linha-acoes"><button class="btn pri">${ed ? 'Salvar alterações' : 'Adicionar'}</button>${ed ? '<button type="button" class="btn" id="agCanc">Cancelar</button>' : ''}</div></form>
      <div class="lista" style="margin-top:12px">${lista.map(a => { const acabou = a.fim && a.fim < hoje;
        return `<div class="item" style="cursor:default${a.ativo && !acabou ? '' : ';opacity:.55'}"><span style="flex:1"><b>${esc(a.titulo)}</b>${acabou ? ' <span class="pill">encerrado</span>' : ''}${unidades.length > 1 ? ` <span class="tag">${a.unidade_id ? esc(nomeUnid(a.unidade_id)) : 'Toda a igreja'}</span>` : ''}<br><span class="mut">${a.data ? new Date(a.data + 'T12:00').toLocaleDateString('pt-BR') + ' · ' + esc(String(a.hora).slice(0, 5)) : esc(hzTxt(agHorarios(a)))}${a.local ? ' · ' + esc(a.local) : ''}${a.lembrete_min ? ' · 🔔 ' + LEMB[a.lembrete_min] : ''}</span>${!a.data && (a.inicio || a.fim) ? `<br><span class="mut" style="font-size:13px">📆 ${esc(periodo(a.inicio, a.fim))}</span>` : ''}</span>
        <button class="btn peq" data-ed="${a.id}">✏️ Editar</button><button class="btn peq" data-on="${a.id}" data-v="${a.ativo ? 0 : 1}">${a.ativo ? 'Pausar' : 'Ativar'}</button><button class="btn peq" data-del="${a.id}">Excluir</button></div>`; }).join('') || '<p class="mut">Nada na agenda ainda.</p>'}</div>`;
    hzLigar('agHs');
    $('agR').onchange = () => { const u = $('agR').value === 'u'; $('agSem').classList.toggle('oculto', u); $('agUni').classList.toggle('oculto', !u); };
    if ($('agCanc')) $('agCanc').onclick = () => { agEdit = null; telaAgenda(); };
    $('fAg').onsubmit = async e => {
      e.preventDefault(); const u = $('agR').value === 'u', err = t => ($('agErro').textContent = t);
      const reg = { titulo: $('agT').value.trim(), local: $('agL').value.trim(), lembrete_min: +$('agLm').value || null, unidade_id: $('agU') ? $('agU').value || null : null, ultimo_aviso: null };
      if (u) { if (!$('agDt').value || !$('agH').value) return err('Escolha a data e a hora.'); Object.assign(reg, { data: $('agDt').value, hora: $('agH').value, horarios: [], dia_semana: null, inicio: null, fim: null }); }
      else { const hs = hzLer('agHs'); if (!hs.length) return err('Informe pelo menos um dia e horário.');
        if ($('agF').value && $('agI').value && $('agF').value < $('agI').value) return err('A data de fim precisa ser depois do início.');
        Object.assign(reg, { horarios: hs, data: null, dia_semana: hs[0].d, hora: hs[0].h, inicio: $('agI').value || null, fim: $('agF').value || null }); }
      delete reg.ultimo_aviso;
      for (const [id, k] of [['agAV', 'link_ao_vivo'], ['agMp', 'link_mapa']]) { const v = $(id).value.trim(); if (v && !BS.urlOk(v)) return err('Link inválido: use o endereço completo começando com https://'); reg[k] = v || null; }
      const { error: er } = ed ? await sb.from('agenda').update(reg).eq('id', ed.id) : await sb.from('agenda').insert({ ...reg, igreja_id: eu.igreja_id });
      if (er) return err(/horarios|inicio|unidade/.test(er.message) ? 'Rode o arquivo supabase/20_unidades.sql no Supabase.' : er.message);
      alertaRapido(ed ? 'Agenda atualizada ✓' : 'Adicionado ✓'); agEdit = null; telaAgenda();
    };
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { agEdit = b.dataset.ed; telaAgenda(); window.scrollTo(0, 0); });
    box.querySelectorAll('[data-on]').forEach(b => b.onclick = async () => { const { error: er } = await sb.from('agenda').update({ ativo: b.dataset.v === '1' }).eq('id', b.dataset.on); if (er) return BS.alerta(er.message); telaAgenda(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const id = b.dataset.del; if (agEdit === id) { agEdit = null; await telaAgenda(); }
      BS.desfazer({ css: BS.itemDe('.item', 'data-del', id), txt: 'Excluído da agenda', plural: 'excluídos da agenda', apagar: () => sb.from('agenda').delete().eq('id', id), depois: telaAgenda }); });
  }

  // ---------- 🙏 Pedidos de oração (permissão "oracao") ----------
  async function telaOracao() {
    const box = $('oracaoAdm');
    const { data, error } = await sb.from('pedidos_oracao').select('*').order('criado_em', { ascending: false }).limit(200);
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    const st = { pendente: '<span class="pill pend">novo</span>', publicado: '<span class="pill ok">no mural</span>', oculto: '<span class="pill">oculto</span>', respondido: '<span class="pill ok">🙌 respondido</span>' };
    box.innerHTML = `${BS.cab('heart', 'Pedidos de oração', 'O mural só mostra o que você publica', { ajuda: 'Pedidos privados ficam só com quem cuida da oração. Os pedidos para o mural só aparecem para a igreja depois que você publica. Use Editar para tirar algum detalhe pessoal antes de publicar.' })}
      <div class="lista">${(data || []).map(p => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${p.anonimo ? 'Anônimo' : esc(p.nome)}</b> ${p.privado ? '<span class="pill">🔒 privado</span>' : '<span class="pill">mural</span>'} ${st[p.status] || ''}<br><span class="mut">${esc(dataHora(p.criado_em))} · 🙏 ${p.orando} orando</span><br><span style="white-space:pre-wrap">${esc(p.texto)}</span>${p.resposta ? `<br><span class="mut">🙌 ${esc(p.resposta)}</span>` : ''}</span>
        <span class="linha-acoes" style="flex-direction:column">${!p.privado && p.status !== 'publicado' ? `<button class="btn peq pri" data-st="${p.id}" data-v="publicado">Publicar</button>` : ''}${p.status === 'publicado' ? `<button class="btn peq" data-st="${p.id}" data-v="oculto">Ocultar</button>` : ''}
        ${p.status !== 'respondido' ? `<button class="btn peq" data-resp="${p.id}">🙌 Respondido</button>` : ''}<button class="btn peq" data-ed="${p.id}">✏️ Editar</button><button class="btn peq" data-del="${p.id}">Apagar</button></span></div>`).join('') || '<p class="mut">Nenhum pedido ainda.</p>'}</div>`;
    const upd = async (id, v) => { const { error: er } = await sb.from('pedidos_oracao').update(v).eq('id', id); if (er) return BS.alerta(er.message); telaOracao(); };
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => upd(b.dataset.st, { status: b.dataset.v }));
    box.querySelectorAll('[data-resp]').forEach(b => b.onclick = async () => { const t = await BS.perguntar('Como Deus respondeu?', { l: 'Aparece junto do pedido (opcional)', area: 1, max: 1500 }, { sim: 'Marcar como respondido', ic: 'praise' }); if (t === null) return; upd(b.dataset.resp, { status: 'respondido', resposta: t.trim().slice(0, 1500) }); });
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const p = data.find(x => x.id === b.dataset.ed);
      abrirModal(`<h2 style="margin-top:0">✏️ Pedido de oração</h2><label for="poT">Pedido</label><textarea id="poT" maxlength="2000" style="min-height:120px">${esc(p.texto)}</textarea>
        <label for="poR">Resposta (opcional)</label><textarea id="poR" maxlength="1500" style="min-height:60px">${esc(p.resposta || '')}</textarea>
        <p class="erro" id="poErro"></p><div class="linha-acoes"><button class="btn pri" id="poSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('poSalvar').onclick = async () => { const { error: er } = await sb.from('pedidos_oracao').update({ texto: $('poT').value.trim(), resposta: $('poR').value.trim() }).eq('id', p.id);
        if (er) return ($('poErro').textContent = er.message); fecharModal(); telaOracao(); }; });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => BS.desfazer({ css: BS.itemDe('.item', 'data-del', b.dataset.del), txt: 'Pedido apagado', plural: 'pedidos apagados', apagar: () => sb.from('pedidos_oracao').delete().eq('id', b.dataset.del), depois: telaOracao }));
  }

  // ---------- ✨ Testemunhos (permissão "testemunhos") ----------
  async function telaTestemunhos() {
    const box = $('testAdm');
    const { data, error } = await sb.from('testemunhos').select('*').order('criado_em', { ascending: false }).limit(200);
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    const st = { pendente: '<span class="pill pend">aguardando</span>', publicado: '<span class="pill ok">publicado</span>', recusado: '<span class="pill">não publicado</span>' };
    box.innerHTML = `${BS.cab('sparkles', 'Testemunhos', 'Só aparecem depois que você publica', { ajuda: 'Os membros enviam pelo app. Só aparecem para a igreja depois que você publica. Use Editar para corrigir o texto.' })}
      <div class="lista">${(data || []).map(t => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${esc(t.titulo)}</b> ${st[t.status]}<br><span class="mut">${esc(t.nome)} · ${esc(dataHora(t.criado_em))}</span><br><span style="white-space:pre-wrap">${esc(t.texto)}</span></span>
        <span class="linha-acoes" style="flex-direction:column">${t.status !== 'publicado' ? `<button class="btn peq pri" data-st="${t.id}" data-v="publicado">Publicar</button>` : `<button class="btn peq" data-st="${t.id}" data-v="recusado">Tirar do ar</button>`}${t.status === 'pendente' ? `<button class="btn peq" data-st="${t.id}" data-v="recusado">Não publicar</button>` : ''}<button class="btn peq" data-ed="${t.id}">✏️ Editar</button><button class="btn peq" data-del="${t.id}">Apagar</button></span></div>`).join('') || '<p class="mut">Nenhum testemunho ainda.</p>'}</div>`;
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => { const v = b.dataset.v;
      const { error: er } = await sb.from('testemunhos').update({ status: v, publicado_em: v === 'publicado' ? new Date().toISOString() : null }).eq('id', b.dataset.st); if (er) return BS.alerta(er.message); telaTestemunhos(); });
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const t = data.find(x => x.id === b.dataset.ed);
      abrirModal(`<h2 style="margin-top:0">✏️ Testemunho</h2><label for="teT">Título</label><input id="teT" maxlength="120" value="${esc(t.titulo)}"><label for="teX">Texto</label><textarea id="teX" maxlength="4000" style="min-height:160px">${esc(t.texto)}</textarea>
        <p class="erro" id="teErro"></p><div class="linha-acoes"><button class="btn pri" id="teSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('teSalvar').onclick = async () => { const { error: er } = await sb.from('testemunhos').update({ titulo: $('teT').value.trim(), texto: $('teX').value.trim() }).eq('id', t.id);
        if (er) return ($('teErro').textContent = /check|between/.test(er.message) ? 'Título com 2 a 120 letras e texto com pelo menos 10.' : er.message); fecharModal(); telaTestemunhos(); }; });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => BS.desfazer({ css: BS.itemDe('.item', 'data-del', b.dataset.del), txt: 'Testemunho apagado', plural: 'testemunhos apagados', apagar: () => sb.from('testemunhos').delete().eq('id', b.dataset.del), depois: telaTestemunhos }));
  }

  // ---------- 🏠 Células: admin / permissão "celulas" veem todas; o líder vê as suas ----------
  let celSel = null;
  async function telaCelulas() {
    const box = $('celulasAdm');
    const [cR, pR, eR] = await Promise.all([sb.from('celulas').select('*').order('nome'), BS.todos(() => sb.rpc('membros_para_celula').order('nome').order('id')), BS.todos(() => sb.from('celula_encontros').select('id,celula_id,data,presentes,visitantes').gte('data', new Date(Date.now() - 70 * 864e5).toISOString().slice(0, 10)).order('data', { ascending: false }).order('id'))]);
    if (cR.error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(cR.error.message)}. Rode o arquivo supabase/19_lideranca.sql no Supabase (ele também refaz as permissões das células).</p>`; return; }
    const todas = cR.data || [], pessoas = pR.data || [], encs = eR.data || [];
    const cels = pode('celulas') ? todas : todas.filter(c => c.lider_id === eu.id || (PF.has('pastor') && (!unidGestor() || c.unidade_id === unidGestor())));
    const nomeDe = id => (pessoas.find(p => p.id === id) || {}).nome || '—';
    const lideres = pode('celulas') ? pessoas : pessoas.filter(p => p.papel === 'lider' || p.papel === 'admin');
    if (celSel && !cels.some(c => c.id === celSel)) celSel = null;
    const resumo = c => { const es = encs.filter(e => e.celula_id === c.id), mem = pessoas.filter(p => p.celula_id === c.id), ult4 = es.slice(0, 4);
      const media = ult4.length && mem.length ? Math.round(ult4.reduce((a, e) => a + e.presentes.length, 0) / ult4.length / mem.length * 100) : null;
      return { es, mem, media, vis: es.reduce((a, e) => a + (e.visitantes || []).length, 0) }; };
    const freqHtml = r => { const u8 = r.es.slice(0, 8).reverse();
      if (!u8.length || !r.mem.length) return '';
      const linhas = r.mem.map(m => { const p = u8.map(e => (e.presentes || []).includes(m.id)); let seg = 0; for (let i = p.length - 1; i >= 0 && !p[i]; i--) seg++;
        return { m, p, pct: Math.round(p.filter(Boolean).length * 100 / p.length), seg }; }).sort((a, b) => b.seg - a.seg || a.pct - b.pct || a.m.nome.localeCompare(b.m.nome));
      return `<section class="card" style="margin-top:12px"><h3 style="margin-top:0">📊 Frequência</h3><p class="mut" style="font-size:13px;margin-top:0">Últimos ${u8.length} encontros. Em destaque, quem faltou 3 ou mais seguidas.</p>
        <div class="freq-rol"><table class="freq"><thead><tr><th>Membro</th>${u8.map(e => `<th title="${esc(new Date(e.data + 'T12:00').toLocaleDateString('pt-BR'))}">${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</th>`).join('')}<th>%</th></tr></thead>
        <tbody>${linhas.map(l => `<tr${l.seg >= 3 ? ' class="freq-alerta"' : ''}><td><b>${esc(l.m.nome)}</b>${l.seg >= 2 ? `<br><span class="mut">${l.seg} faltas seguidas</span>` : ''}</td>${l.p.map(x => `<td><span class="freq-pt ${x ? 'ok' : 'no'}" title="${x ? 'presente' : 'faltou'}"></span></td>`).join('')}<td><b>${l.pct}%</b></td></tr>`).join('')}</tbody></table></div></section>`; };
    const formCel = c => `<form class="card" id="fCel" style="margin-top:12px"><h3 style="margin-top:0">${c ? 'Editar célula' : 'Nova célula'}</h3>
      <div class="grade"><div><label for="ceN">Nome</label><input id="ceN" maxlength="80" required value="${esc(c ? c.nome : '')}" placeholder="Ex.: Célula Vida"></div>
      <div><label for="ceL">Líder</label><select id="ceL" ${pode('celulas') ? '' : 'disabled'}><option value="">— escolher —</option>${lideres.map(p => `<option value="${p.id}" ${c && c.lider_id === p.id ? 'selected' : ''}>${esc(p.nome)}${p.papel === 'membro' ? ' (vira líder)' : ''}</option>`).join('')}</select></div>${selUnid('ceU', c ? c.unidade_id : unidGestor() || (unidades.find(u => u.sede) || {}).id, false)}</div>
      <div class="grade"><div><label for="ceA">Anfitrião (casa de quem)</label><input id="ceA" maxlength="80" value="${esc(c ? c.anfitriao : '')}"></div><div><label for="ceE">Endereço</label><input id="ceE" maxlength="200" value="${esc(c ? c.endereco : '')}"></div></div>
      ${hzHtml('ceHs', c ? ((c.horarios && c.horarios.length) ? c.horarios : c.dia_semana != null && c.hora ? [{ d: c.dia_semana, h: String(c.hora).slice(0, 5) }] : []) : [{ d: 3, h: '20:00' }], 'Dias e horários da reunião')}
      <div class="grade"><div><label for="ceI">Começou em (opcional)</label><input id="ceI" type="date" value="${esc(c ? c.inicio || '' : '')}"></div><div><label for="ceF">Termina em (opcional)</label><input id="ceF" type="date" value="${esc(c ? c.fim || '' : '')}"></div>
        <div><label for="ceLm">Lembrete no celular</label><select id="ceLm"><option value="">Sem lembrete</option>${Object.entries(LEMB).map(([k, t]) => `<option value="${k}" ${(c ? String(c.lembrete_min) === k : k === '60') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <label for="ceS">Estudo da semana</label><select id="ceS"><option value="">— nenhum —</option>${(C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(sl => `<option value="${esc(sl)}" ${c && c.estudo_slug === sl ? 'selected' : ''}>${esc(C.paginas[sl].titulo)}</option>`).join('')}</optgroup>`).join('')}</select>
      <p class="erro" id="ceErro"></p><div class="linha-acoes"><button class="btn pri">Salvar</button>${c ? '<button type="button" class="btn" id="ceCanc">Fechar</button>' : ''}${c && pode('celulas') ? '<button type="button" class="btn" id="ceDel">Excluir célula</button>' : ''}</div></form>`;
    const c = cels.find(x => x.id === celSel);
    let corpo = '', visitC = [];
    if (c) {
      const r = resumo(c), faltas = r.mem.filter(m => { const ult = r.es.slice(0, 3); return ult.length >= 2 && ult.filter(e => !e.presentes.includes(m.id)).length >= 2; });
      const telV = v => telefoneLimpo(v.telefone || v.tel || ''), telsMem = new Set(pessoas.map(p => telefoneLimpo(p.telefone)).filter(Boolean)), visto = new Set();
      const visit = r.es.flatMap(e => (e.visitantes || []).map(v => ({ ...v, tel: telV(v), data: e.data })))
        .filter(v => { const k = v.tel || String(v.nome || '').trim().toLowerCase(); if (!k || visto.has(k)) return false; visto.add(k); return true; }).slice(0, 15); visitC = visit;
      const msgVis = v => `Olá, ${String(v.nome).split(' ')[0]}! Foi muito bom ter você na ${c.nome}. Esperamos você de novo${c.dia_semana != null ? ' ' + DIAS[c.dia_semana].toLowerCase() : ''}! 🙏 ${eu.nome.split(' ')[0]} · ${nomeIgreja}`;
      const lidNome = nomeDe(c.lider_id).split(' ')[0];
      const msgConv = (m, tok) => `Olá, ${m.nome.split(' ')[0]}! 😊 Que alegria ter você na ${c.nome}${nomeIgreja ? ', da ' + nomeIgreja : ''}! ${c.lider_id === eu.id ? `Aqui é ${lidNome}, seu líder.` : `Seu líder é ${lidNome}.`}\n\nPreparamos um app para você acompanhar os encontros, os estudos e a Bíblia com a gente. É só tocar no link, conferir seu nome e criar sua senha:\n${linkConvite(tok)}\n\nQualquer dúvida, é só chamar. Deus abençoe! 🙏${c.lider_id === eu.id ? '' : '\n' + eu.nome.split(' ')[0]}`;
      const msgFal = m => `Oi, ${m.nome.split(' ')[0]}! Sentimos sua falta na ${c.nome}. Está tudo bem? Estamos orando por você. 🙏 ${eu.nome.split(' ')[0]}`;
      corpo = `<p><button class="btn peq" id="ceVolta">← Todas as células</button></p><h2>${esc(c.nome)}</h2>
        <div class="resumo"><div class="card"><b>${r.mem.length}</b>membros</div><div class="card"><b>${r.media == null ? '—' : r.media + '%'}</b>presença (4 últimas)</div><div class="card"><b>${r.es.length}</b>encontros (10 sem.)</div><div class="card"><b>${r.vis}</b>visitantes (10 sem.)</div></div>
        <section class="card" style="margin-top:12px"><h3 style="margin-top:0">💛 Radar de cuidado</h3>
          ${faltas.length ? `<p><b>Faltaram 2 das 3 últimas</b></p><div class="linha-acoes">${faltas.map(m => m.telefone ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(m.telefone, msgFal(m)))}">💬 ${esc(m.nome.split(' ')[0])}</a>` : `<span class="pill">${esc(m.nome)}</span>`).join('')}</div>` : '<p class="mut">Ninguém com faltas seguidas. 🙌</p>'}
          ${visit.length ? `<p style="margin-top:12px"><b>Visitantes recentes</b></p><div class="lista">${visit.map((v, i) => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(v.nome)}</b><br><span class="mut">veio em ${new Date(v.data + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}${v.tel ? ' · ' + esc(telefoneFormatado(v.tel)) : ' · sem telefone'}</span></span>
            ${v.tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(v.tel, msgVis(v)))}">WhatsApp</a>` : ''}${v.tel && telsMem.has(v.tel) ? '<span class="pill">já cadastrado</span>' : `<button class="btn peq" data-vcad="${i}">Cadastrar</button>`}</div>`).join('')}</div>` : ''}</section>
        ${freqHtml(r)}
        <section class="card" style="margin-top:12px"><div class="linha-acoes" style="justify-content:space-between"><h3 style="margin:0">👥 Membros da célula (${r.mem.length})</h3><button class="btn pri peq" id="ceAdd">+ Adicionar membro</button></div>
          ${r.mem.length ? `<div class="lista" style="margin-top:10px">${r.mem.map(m => { const u4 = r.es.slice(0, 4), pct = u4.length ? Math.round(u4.filter(e => e.presentes.includes(m.id)).length * 100 / u4.length) : null, ult = r.es.find(e => e.presentes.includes(m.id));
            return `<div class="item" style="cursor:default"><span class="mini-foto" ${m.foto ? `data-foto="${esc(m.foto)}"` : ''}></span><span style="flex:1"><b>${esc(m.nome)}</b>${m.id === c.lider_id ? ' <span class="tag">líder</span>' : ''}${m.ativado ? '' : ' <span class="pill pend">convite pendente</span>'}<br><span class="mut">presença ${pct == null ? '—' : pct + '%'} · ${ult ? 'última vez ' + quando(ult.data + 'T12:00') : 'ainda sem presença'}</span></span>
              ${m.telefone && m.id !== eu.id ? (() => { const tok = !m.ativado && (membros.find(x => x.membro_id === m.id) || {}).convite_token;
                return tok ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(m.telefone, msgConv(m, tok)))}">Enviar convite</a>`
                  : `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(m.telefone, `Oi, ${m.nome.split(' ')[0]}! `))}">WhatsApp</a>`; })() : ''}${membros.some(x => x.membro_id === m.id) ? `<button class="btn peq" data-medit="${m.id}">Editar</button>` : ''}${m.id !== c.lider_id ? `<button class="btn peq" data-tirar="${m.id}">Retirar</button>` : ''}</div>`; }).join('')}</div>` : '<p class="mut">Ninguém nesta célula ainda. Toque em "+ Adicionar membro".</p>'}</section>
        <section class="card" style="margin-top:12px"><div class="linha-acoes" style="justify-content:space-between"><h3 style="margin:0">📋 Encontros</h3>${c.lider_id === eu.id ? '<a class="btn pri peq" href="index.html#celqr">QR de presença</a>' : ''}</div><p class="mut" style="font-size:13px">Cada um marca a presença lendo o QR do líder no app (Minha célula → Marcar presença). O líder também pode marcar à mão.</p>
          ${r.es.length ? `<div class="lista">${r.es.map(e => `<div class="item" style="cursor:default"><span class="dot">${new Date(e.data + 'T12:00').getDate()}</span><span style="flex:1"><b>${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}</b><br><span class="mut">${e.presentes.length} presentes${(e.visitantes || []).length ? ' · ' + e.visitantes.length + ' visitante(s): ' + e.visitantes.map(v => esc(v.nome)).join(', ') : ''}</span></span><button class="btn peq" data-encd="${e.data}">✏️ Editar presença</button></div>`).join('')}</div>` : '<p class="mut">Nenhum encontro registrado ainda.</p>'}</section>
        ${formCel(c)}`;
    } else {
      corpo = `${cels.length ? `<div class="lista">${cels.map(x => { const r = resumo(x); return `<button class="item" data-cel="${x.id}"><span class="dot">🏠</span><span style="flex:1;text-align:left"><b>${esc(x.nome)}</b>${x.ativo ? '' : ' <span class="pill">pausada</span>'}<br><span class="mut">Líder: ${esc(nomeDe(x.lider_id))} · ${(x.horarios || []).length ? esc(hzTxt(x.horarios)) : x.dia_semana != null ? DIAS[x.dia_semana] + (x.hora ? ' ' + String(x.hora).slice(0, 5) : '') : 'dia a definir'}${unidades.length > 1 ? ' · ' + esc(nomeUnid(x.unidade_id)) : ''} · ${r.mem.length} membros · presença ${r.media == null ? '—' : r.media + '%'}</span></span><span aria-hidden="true">→</span></button>`; }).join('')}</div>`
        : `<p class="mut">${pode('celulas') ? 'Nenhuma célula cadastrada ainda.' : 'Você ainda não é líder de uma célula. O administrador cadastra as células e define o líder.'}</p>`}
        ${pode('celulas') ? formCel(null) : ''}`;
    }
    box.innerHTML = `${BS.cab('home', 'Células', cels.length === 1 ? '1 célula' : cels.length + ' células')}${corpo}`;
    box.querySelectorAll('[data-cel]').forEach(b => b.onclick = () => { celSel = b.dataset.cel; telaCelulas(); window.scrollTo(0, 0); });
    if ($('ceVolta')) $('ceVolta').onclick = () => { celSel = null; telaCelulas(); };
    if ($('ceCanc')) $('ceCanc').onclick = () => { celSel = null; telaCelulas(); };
    if ($('ceAdd')) $('ceAdd').onclick = () => adicionarMembro({ celula: c.id, depois: telaCelulas });
    box.querySelectorAll('[data-medit]').forEach(b => b.onclick = () => acao('editar', membros.find(x => x.membro_id === b.dataset.medit)));
    box.querySelectorAll('[data-vcad]').forEach(b => b.onclick = () => { const v = visitC[+b.dataset.vcad]; if (v) adicionarMembro({ celula: c.id, tel: v.tel || '', semTel: !v.tel, nome: v.nome || '', depois: telaCelulas }); });
    box.querySelectorAll('[data-foto]').forEach(el => BS.urlArquivo(el.dataset.foto).then(u => { if (u) el.style.backgroundImage = `url("${u}")`; }));
    box.querySelectorAll('[data-tirar]').forEach(b => b.onclick = async () => {
      if (!await BS.excluir('Retirar esta pessoa da célula?', 'O cadastro continua na igreja.', { sim: 'Retirar', ic: 'person' })) return;
      const { error } = await sb.rpc('celula_definir_membro', { p_membro: b.dataset.tirar, p_celula: null });
      if (error) return BS.alerta(error.message); alertaRapido('Retirado da célula ✓'); telaCelulas();
    });
    hzLigar('ceHs');
    box.querySelectorAll('[data-encd]').forEach(b => b.onclick = () => editarEncontroCel(c, resumo(c).mem, encs.find(e => e.celula_id === c.id && e.data === b.dataset.encd)));
    $('fCel') && ($('fCel').onsubmit = async ev => {
      ev.preventDefault();
      const hs = hzLer('ceHs');
      if ($('ceF').value && $('ceI').value && $('ceF').value < $('ceI').value) { $('ceErro').textContent = 'A data de fim precisa ser depois do início.'; return; }
      const dados = { nome: $('ceN').value.trim(), anfitriao: $('ceA').value.trim(), endereco: $('ceE').value.trim(), horarios: hs, dia_semana: hs.length ? hs[0].d : null,
        hora: hs.length ? hs[0].h : null, inicio: $('ceI').value || null, fim: $('ceF').value || null, lembrete_min: +$('ceLm').value || null, estudo_slug: $('ceS').value || null };
      if (pode('celulas')) { dados.lider_id = $('ceL').value || null; if ($('ceU') && $('ceU').value) dados.unidade_id = $('ceU').value; }
      const novoLider = dados.lider_id && dados.lider_id !== (c && c.lider_id) && (pessoas.find(p => p.id === dados.lider_id) || {}).papel === 'membro';
      if (novoLider && !await BS.confirmar(`Colocar ${(pessoas.find(p => p.id === dados.lider_id) || {}).nome} como líder?`, { p: 'A pessoa ganha o perfil Líder e a Área do líder.', sim: 'Colocar como líder', ic: 'compass' })) return;
      const r = c ? await sb.from('celulas').update(dados).eq('id', c.id) : await sb.from('celulas').insert({ ...dados, igreja_id: eu.igreja_id });
      if (r.error) { $('ceErro').textContent = /horarios|inicio|unidade/.test(r.error.message) ? 'Rode o arquivo supabase/20_unidades.sql no Supabase.' : r.error.message; return; }
      if (novoLider) await carregarMembros(); alertaRapido('Célula salva ✓'); telaCelulas();
    });
    if ($('ceDel')) $('ceDel').onclick = async () => { if (!await BS.excluir('Excluir esta célula?', 'Os membros continuam cadastrados, só saem da célula.', { sim: 'Excluir célula' })) return;
      const { error } = await sb.from('celulas').delete().eq('id', c.id); if (error) return BS.alerta(error.message); celSel = null; telaCelulas(); };
  }

  function editarEncontroCel(c, mem, e) {
    if (!e) return;
    abrirModal(`<h2 style="margin-top:0">✏️ Presença · ${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
      <div class="perms">${mem.map(m => `<label class="perm"><input type="checkbox" value="${m.id}" ${e.presentes.includes(m.id) ? 'checked' : ''}><span><b>${esc(m.nome)}</b></span></label>`).join('')}</div>
      <label for="evV" style="margin-top:10px">Visitantes (um por linha: nome, WhatsApp)</label><textarea id="evV" style="min-height:70px">${esc((e.visitantes || []).map(v => v.nome + (v.telefone ? ', ' + v.telefone : '')).join('\n'))}</textarea>
      <p class="erro" id="evErro"></p><div class="linha-acoes"><button class="btn pri" id="evSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
    $('evSalvar').onclick = async () => {
      const presentes = [...document.querySelectorAll('#modalCorpo .perm input:checked')].map(x => x.value);
      const visitantes = $('evV').value.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 50).map(l => { const [n, t] = l.split(','); return { nome: n.trim().slice(0, 80), telefone: (t || '').replace(/\D/g, '').slice(0, 13) }; });
      const { error } = await sb.from('celula_encontros').update({ presentes, visitantes }).eq('id', e.id);
      if (error) return ($('evErro').textContent = error.message); fecharModal(); alertaRapido('Presença atualizada ✓'); telaCelulas();
    };
  }

  // ---------- 🤝 Discipulado 1 a 1 ----------
  let discAberto = null, discForm = null, encEdit = null, encLinks = [], lksDisc = [];
  const hojeISO = () => { const h = new Date(); return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0'); };
  const opcoesEstudo = sel => (C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(sl => `<option value="${esc(sl)}" ${sel === sl ? 'selected' : ''}>${esc(C.paginas[sl].titulo)}</option>`).join('')}</optgroup>`).join('');
  const FREQ = { semanal: 'toda semana', quinzenal: 'a cada 15 dias', mensal: '1 vez por mês' };
  const dataBR = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR');
  const agendaTxt = d => (d.horarios || []).length ? (d.horarios || []).map(h => DIAS[h.d] + ' ' + h.h).join(' e ') + ' · ' + FREQ[d.frequencia || 'semanal'] + (d.modo === 'online' ? ' · online' : d.local ? ' · ' + d.local : '') : 'sem horário combinado';
  function formDiscAgenda(d) {
    const hs = (d && d.horarios && d.horarios.length) ? d.horarios : [{ d: 2, h: '20:00' }];
    return `<label>Dias e horários dos encontros</label><div id="dgHs">${hs.map(h => linhaHorario(h)).join('')}</div>
      <button type="button" class="btn peq" id="dgMais" style="margin:6px 0">+ outro dia/horário</button>
      <div class="grade"><div><label for="dgF">Frequência</label><select id="dgF">${Object.entries(FREQ).map(([k, t]) => `<option value="${k}" ${(d ? d.frequencia : 'semanal') === k ? 'selected' : ''}>${t[0].toUpperCase() + t.slice(1)}</option>`).join('')}</select></div>
        <div><label for="dgM">Onde</label><select id="dgM"><option value="presencial">Presencial</option><option value="online" ${d && d.modo === 'online' ? 'selected' : ''}>Online</option></select></div>
        <div><label for="dgLm">Aviso no celular</label><select id="dgLm"><option value="">Sem aviso</option>${Object.entries(LEMB).map(([k, t]) => `<option value="${k}" ${String(d ? d.lembrete_min : 60) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <label for="dgL">Local ou link (opcional)</label><input id="dgL" maxlength="200" value="${esc(d ? d.local || '' : '')}" placeholder="Ex.: Igreja, sala 2 · ou o link da chamada">`;
  }
  const linhaHorario = h => `<div class="linha-acoes dg-h" style="margin-bottom:6px"><select class="dg-d" style="width:auto">${DIAS.map((t, i) => `<option value="${i}" ${h.d === i ? 'selected' : ''}>${t}</option>`).join('')}</select><input class="dg-hr" type="time" value="${esc(h.h)}" style="width:auto"><button type="button" class="btn peq dg-x" aria-label="Tirar horário">✕</button></div>`;
  function ligarAgenda() {
    const lig = () => document.querySelectorAll('.dg-x').forEach(b => b.onclick = () => { if (document.querySelectorAll('.dg-h').length > 1) b.closest('.dg-h').remove(); });
    $('dgMais').onclick = () => { $('dgHs').insertAdjacentHTML('beforeend', linhaHorario({ d: 6, h: '09:00' })); lig(); }; lig();
  }
  const lerAgenda = () => ({ horarios: [...document.querySelectorAll('.dg-h')].map(l => ({ d: +l.querySelector('.dg-d').value, h: l.querySelector('.dg-hr').value })).filter(h => /^\d\d:\d\d$/.test(h.h)),
    frequencia: $('dgF').value, modo: $('dgM').value, local: $('dgL').value.trim(), lembrete_min: +$('dgLm').value || null });

  async function telaDiscipulado() {
    const box = $('discAdm');
    const [dR, nR] = await Promise.all([sb.rpc('painel_discipulados'), pode('discipulado') ? BS.todos(() => sb.rpc('membros_nomes')) : Promise.resolve({ data: null })]);
    if (dR.error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(dR.error.message)}. Rode o arquivo supabase/19_lideranca.sql.</p>`; return; }
    const lista = dR.data || [], nomes = nR.data || membros.map(m => ({ id: m.membro_id, nome: m.nome, papel: m.papel }));
    const ST = { ativo: '<span class="pill ok">ativo</span>', pausado: '<span class="pill pend">pausado</span>', concluido: '<span class="pill">concluído</span>' };
    let det = '', encs = [], notas = new Map();
    const d = discAberto && lista.find(x => x.id === discAberto);
    if (d) {
      const [eR, ntR] = await Promise.all([sb.from('discipulado_encontros').select('*').eq('discipulado_id', d.id).order('data', { ascending: false }), sb.from('discipulado_notas').select('encontro_id,texto')]);
      encs = eR.data || []; notas = new Map((ntR.data || []).map(n => [n.encontro_id, n.texto]));
      const lkR = await sb.from('links').select('*').eq('discipulado_id', d.id); lksDisc = lkR.data || [];
      encLinks = encEdit ? lksDisc.filter(l => l.origem_id === encEdit) : [];
      const meu = d.discipulador_id === eu.id, posso = meu || pode('discipulado'), ed = encEdit && encs.find(e => e.id === encEdit);
      const prog = d.total_encontros ? ` · encontro ${d.encontros} de ${d.total_encontros}` : '';
      det = `<section class="card" style="margin:12px 0;border-color:var(--az)"><div class="linha-acoes" style="justify-content:space-between"><h3 style="margin:0">${esc(d.discipulo)}</h3><div class="linha-acoes">${posso ? '<button class="btn peq" id="dcEdit">✏️ Editar</button>' : ''}<button class="btn peq" id="dcFecha">Fechar</button></div></div>
        <p class="mut">Discipulador: ${esc(d.discipulador)} · desde ${dataBR(d.inicio)}${d.ate ? ' · até ' + dataBR(d.ate) : ''}${prog}${d.estudo && C.paginas[d.estudo] ? ' · estudando: ' + esc(C.paginas[d.estudo].titulo) : ''}</p>
        <p class="mut" style="margin-top:-6px">📅 ${esc(agendaTxt(d))}${d.lembrete_min && (d.horarios || []).length ? ' · aviso ' + esc(LEMB[d.lembrete_min] || '') : ''}</p>
        ${meu ? `<form id="fDcEnc" class="card" style="background:var(--bg)"><b>${ed ? '✏️ Editar encontro' : 'Registrar encontro'}</b><div class="grade"><div><label for="deD">Data</label><input id="deD" type="date" value="${ed ? ed.data : hojeISO()}"></div><div><label for="deT">Tema</label><input id="deT" maxlength="160" placeholder="Ex.: Oração, Mateus 6" value="${esc(ed ? ed.tema : '')}"></div></div>
          <label for="deC">Combinado (o discípulo vê no app)</label><textarea id="deC" maxlength="2000" style="min-height:60px" placeholder="Ex.: Ler Mateus 6 e orar 10 minutos por dia">${esc(ed ? ed.combinado : '')}</textarea>
          ${BS.camposLinks('deLk', encLinks, 3)}
          <label for="deN">🔒 Anotação privada (só você vê)</label><textarea id="deN" maxlength="4000" style="min-height:60px">${esc(ed ? notas.get(ed.id) || '' : '')}</textarea>
          <div class="linha-acoes" style="margin-top:8px"><button class="btn pri">${ed ? 'Salvar alterações' : 'Salvar encontro'}</button>${ed ? '<button type="button" class="btn" id="deCanc">Cancelar</button>' : ''}</div></form>` : ''}
        ${encs.map((e, i) => `<div class="item" style="cursor:default;align-items:flex-start"><span class="dot">${encs.length - i}</span><span style="flex:1"><b>${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}${e.tema ? ' · ' + esc(e.tema) : ''}</b>${e.combinado ? `<br>✅ ${esc(e.combinado)}` : ''}${notas.get(e.id) ? `<br><span class="mut">🔒 ${esc(notas.get(e.id))}</span>` : ''}${lksDisc.filter(l => l.origem_id === e.id).map(l => `<br><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(l.titulo)}</a>`).join('')}</span>${meu ? `<button class="btn peq" data-ede="${e.id}" aria-label="Editar encontro">✏️</button><button class="btn peq" data-dele="${e.id}" aria-label="Apagar encontro">✕</button>` : ''}</div>`).join('') || '<p class="mut">Nenhum encontro registrado.</p>'}</section>`;
    }
    box.innerHTML = `${BS.cab('disc', 'Discipulado 1 a 1', 'Encontros, horários e combinados', { ajuda: 'Cada discipulador acompanha seus discípulos. O discípulo vê no app o discipulador, os horários e os combinados. A anotação 🔒 privada só quem escreveu vê.' })}
      ${det}
      <div class="lista">${lista.map(x => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(x.discipulo)}</b> ${ST[x.status]}<br><span class="mut">com ${esc(x.discipulador)} · ${x.encontros}${x.total_encontros ? ' de ' + x.total_encontros : ''} encontro(s)${x.ultimo ? ' · último ' + quando(x.ultimo + 'T12:00') : ''}${x.ate ? ' · até ' + dataBR(x.ate) : ''}</span><br><span class="mut" style="font-size:13px">📅 ${esc(agendaTxt(x))}</span></span>
        ${x.discipulo_tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(x.discipulo_tel, `Oi, ${x.discipulo.split(' ')[0]}! Vamos marcar nosso próximo encontro? 🙏 ${eu.nome.split(' ')[0]}`))}">WhatsApp</a>` : ''}
        <button class="btn peq" data-abre="${x.id}">Abrir</button>${x.status !== 'ativo' ? `<button class="btn peq" data-st="${x.id}" data-v="ativo">Reativar</button>` : `<button class="btn peq" data-st="${x.id}" data-v="concluido">Concluir</button>`}${pode('discipulado') ? `<button class="btn peq" data-del="${x.id}">Excluir</button>` : ''}</div>`).join('') || '<p class="mut">Nenhum discipulado ainda.</p>'}</div>
      <form class="card" id="fDisc" style="margin-top:12px"><h3 style="margin-top:0">Novo discipulado</h3><div class="grade">
        ${pode('discipulado') ? `<div><label for="dcA">Discipulador</label><select id="dcA" required>${nomes.filter(n => n.papel !== 'membro').map(n => `<option value="${n.id}" ${n.id === eu.id ? 'selected' : ''}>${esc(n.nome)}</option>`).join('')}</select></div>` : ''}
        <div><label for="dcB">Discípulo</label><select id="dcB" required><option value="">— escolher —</option>${nomes.filter(n => n.id !== eu.id).map(n => `<option value="${n.id}">${esc(n.nome)}</option>`).join('')}</select></div>
        <div><label for="dcE">Estudo que vão seguir (opcional)</label><select id="dcE"><option value="">—</option>${opcoesEstudo('')}</select></div></div>
        <p class="erro" id="dcErro"></p><button class="btn pri">Começar discipulado</button><p class="mut" style="font-size:13px;margin:8px 0 0">Depois de criar, toque em Abrir → ✏️ Editar para combinar os dias, os horários e até quando vai.</p></form>`;
    box.querySelectorAll('[data-abre]').forEach(b => b.onclick = () => { discAberto = b.dataset.abre; encEdit = null; telaDiscipulado(); window.scrollTo(0, 0); });
    if ($('dcFecha')) $('dcFecha').onclick = () => { discAberto = null; encEdit = null; telaDiscipulado(); };
    if ($('dcEdit')) $('dcEdit').onclick = () => editarDiscipulado(d, nomes);
    if ($('deCanc')) $('deCanc').onclick = () => { encEdit = null; telaDiscipulado(); };
    box.querySelectorAll('[data-ede]').forEach(b => b.onclick = () => { encEdit = b.dataset.ede; telaDiscipulado(); });
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => { const { error } = await sb.from('discipulados').update({ status: b.dataset.v }).eq('id', b.dataset.st); if (error) return BS.alerta(error.message); telaDiscipulado(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir este discipulado?', 'Todos os encontros dele são apagados junto.', { sim: 'Excluir discipulado' })) return; const { error } = await sb.from('discipulados').delete().eq('id', b.dataset.del); if (error) return BS.alerta(error.message); discAberto = null; telaDiscipulado(); });
    box.querySelectorAll('[data-dele]').forEach(b => b.onclick = async () => { const id = b.dataset.dele; if (encEdit === id) { encEdit = null; await telaDiscipulado(); }
      BS.desfazer({ css: BS.itemDe('.item', 'data-dele', id), txt: 'Encontro apagado', plural: 'encontros apagados', apagar: () => sb.from('discipulado_encontros').delete().eq('id', id), depois: telaDiscipulado }); });
    $('fDisc').onsubmit = async e => { e.preventDefault();
      const { data: novo, error } = await sb.from('discipulados').insert({ igreja_id: eu.igreja_id, discipulador_id: $('dcA') ? $('dcA').value : eu.id, discipulo_id: $('dcB').value, estudo: $('dcE').value || null }).select('id').single();
      if (error) { $('dcErro').textContent = /um_ativo|duplicate/.test(error.message) ? 'Esta pessoa já tem um discipulado ativo.' : error.message; return; }
      alertaRapido('Discipulado criado ✓'); discAberto = novo.id; await telaDiscipulado(); const n = (await sb.rpc('painel_discipulados')).data || []; editarDiscipulado(n.find(x => x.id === novo.id), nomes); };
    BS.ligarLinks('deLk');
    if ($('fDcEnc')) $('fDcEnc').onsubmit = async e => { e.preventDefault();
      let lks; try { lks = BS.lerLinks('deLk'); } catch (err) { return BS.alerta(err.message); }
      const dados = { data: $('deD').value, tema: $('deT').value.trim(), combinado: $('deC').value.trim() }, nota = $('deN').value.trim();
      let id = encEdit;
      if (id) { const { error } = await sb.from('discipulado_encontros').update(dados).eq('id', id); if (error) return BS.alerta(error.message); }
      else { const { data: enc, error } = await sb.from('discipulado_encontros').insert({ ...dados, discipulado_id: discAberto, igreja_id: eu.igreja_id }).select('id').single(); if (error) return BS.alerta(error.message); id = enc.id; }
      const eL = await BS.salvarLinks(lks, { igreja_id: eu.igreja_id, origem: 'discipulado', origem_id: id, discipulado_id: discAberto }); if (eL) BS.alerta('Os links não foram salvos: ' + eL.message);
      const tinha = notas.has(id);
      if (nota) { const { data: { session } } = await sb.auth.getSession(); await sb.from('discipulado_notas').upsert({ encontro_id: id, autor_user: session.user.id, texto: nota }, { onConflict: 'encontro_id' }); }
      else if (tinha) await sb.from('discipulado_notas').delete().eq('encontro_id', id);
      alertaRapido(encEdit ? 'Encontro atualizado ✓' : 'Encontro salvo ✓'); encEdit = null; telaDiscipulado(); };
  }
  function editarDiscipulado(d, nomes) {
    if (!d) return;
    abrirModal(`<h2 style="margin-top:0">✏️ Discipulado de ${esc(d.discipulo)}</h2>
      ${pode('discipulado') ? `<label for="dgA">Discipulador</label><select id="dgA">${nomes.filter(n => n.papel !== 'membro' && n.id !== d.discipulo_id).map(n => `<option value="${n.id}" ${n.id === d.discipulador_id ? 'selected' : ''}>${esc(n.nome)}</option>`).join('')}</select>` : ''}
      <label for="dgE">Estudo que estão seguindo</label><select id="dgE"><option value="">—</option>${opcoesEstudo(d.estudo || '')}</select>
      <div class="grade"><div><label for="dgI">Começou em</label><input id="dgI" type="date" value="${d.inicio}"></div><div><label for="dgAte">Vai até (opcional)</label><input id="dgAte" type="date" value="${d.ate || ''}"></div>
        <div><label for="dgT">Nº de encontros (opcional)</label><input id="dgT" type="number" min="1" max="200" value="${d.total_encontros || ''}" placeholder="Ex.: 12"></div></div>
      ${formDiscAgenda(d)}
      <p class="erro" id="dgErro"></p><div class="linha-acoes"><button class="btn pri" id="dgSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
    ligarAgenda();
    $('dgSalvar').onclick = async () => {
      const upd = { estudo: $('dgE').value || null, inicio: $('dgI').value, ate: $('dgAte').value || null, total_encontros: +$('dgT').value || null, ...lerAgenda() };
      if ($('dgA')) upd.discipulador_id = $('dgA').value;
      if (upd.ate && upd.ate < upd.inicio) return ($('dgErro').textContent = 'A data final precisa ser depois do início.');
      const { error } = await sb.from('discipulados').update(upd).eq('id', d.id);
      if (error) return ($('dgErro').textContent = error.message);
      fecharModal(); alertaRapido('Discipulado atualizado ✓'); telaDiscipulado();
    };
  }

  // ---------- 🌱 Integração: primeiros passos de quem chega ----------
  let integTodos = false;
  async function telaIntegracao() {
    const box = $('integAdm');
    const [eR, sR] = await Promise.all([sb.from('integracao_etapas').select('*').order('ordem'), sb.rpc('integracao_situacao')]);
    if (eR.error || sR.error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc((eR.error || sR.error).message)}. Rode o arquivo supabase/18_discipulado.sql.</p>`; return; }
    const etapas = eR.data || [], linhas = sR.data || [];
    const TIPO = { manual: 'marcada por um líder', acesso: 'automática: primeiro acesso', celula: 'automática: entrou numa célula', discipulado: 'automática: tem discipulador', estudo: 'automática: começou a estudar' };
    const pessoas = []; linhas.forEach(l => { let p = pessoas.find(x => x.id === l.membro_id); if (!p) pessoas.push(p = { id: l.membro_id, nome: l.nome, tel: l.telefone, criado: l.criado_em, et: [] }); p.et.push(l); });
    const vis = pessoas.filter(p => integTodos || p.et.some(e => !e.feito));
    box.innerHTML = `${BS.cab('sprout', 'Integração', 'Os primeiros passos de quem chega', { ajuda: 'Os primeiros passos de quem chega na igreja. As etapas automáticas se marcam sozinhas; as outras, o líder ou o discipulador marca.' })}
      ${!etapas.length ? (pode('discipulado') ? '<div class="card"><p>Nenhuma etapa cadastrada.</p><button class="btn pri" id="igPadrao">Usar etapas padrão</button></div>' : '<p class="mut">O administrador ainda não definiu as etapas.</p>') : `
      <label style="display:flex;gap:8px;align-items:center;font-weight:400;margin:8px 0"><input type="checkbox" id="igTodos" ${integTodos ? 'checked' : ''} style="width:20px;height:20px"> Mostrar também quem já completou</label>
      <div class="lista">${vis.map(p => { const ok = p.et.filter(e => e.feito).length; return `<div class="item" style="cursor:default;align-items:flex-start;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>${esc(p.nome)}</b> <span class="mut">${ok} de ${p.et.length}</span><div class="barra" style="margin:6px 0"><i style="width:${ok / p.et.length * 100}%"></i></div>
        <span class="etapas">${p.et.map(e => `<button type="button" class="etapa${e.feito ? ' on' : ''}" ${e.tipo === 'manual' ? `data-et="${e.etapa_id}" data-m="${p.id}" data-f="${e.feito ? 1 : 0}"` : 'disabled'} title="${esc(TIPO[e.tipo])}">${e.feito ? '✓' : '○'} ${esc(e.titulo)}</button>`).join('')}</span></span>
        ${p.tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(p.tel, `Oi, ${p.nome.split(' ')[0]}! Que alegria ter você na ${nomeIgreja}. Posso te ajudar com os próximos passos? 🙏 ${eu.nome.split(' ')[0]}`))}">WhatsApp</a>` : ''}</div>`; }).join('') || '<p class="mut">Todos completaram a integração. 🙌</p>'}</div>`}
      ${pode('discipulado') && etapas.length ? `<details class="card" style="margin-top:14px"><summary><b>⚙️ Etapas da integração</b></summary>
        ${etapas.map(e => `<div class="item" style="cursor:default"><span class="dot">${e.ordem}</span><span style="flex:1"><b>${esc(e.titulo)}</b>${e.ativo ? '' : ' <span class="pill">desligada</span>'}<br><span class="mut">${esc(TIPO[e.tipo])}${e.descricao ? ' · ' + esc(e.descricao) : ''}</span></span><button class="btn peq" data-on="${e.id}" data-v="${e.ativo ? 0 : 1}">${e.ativo ? 'Desligar' : 'Ligar'}</button><button class="btn peq" data-x="${e.id}">Excluir</button></div>`).join('')}
        <form id="fEt" class="grade" style="margin-top:10px"><input id="etT" maxlength="100" placeholder="Nova etapa, ex.: Curso de membros" required><input id="etD" maxlength="400" placeholder="Explicação (opcional)"><button class="btn">Adicionar</button></form></details>` : ''}`;
    if ($('igPadrao')) $('igPadrao').onclick = async () => { const { error } = await sb.rpc('integracao_padrao'); if (error) return BS.alerta(error.message); telaIntegracao(); };
    if ($('igTodos')) $('igTodos').onchange = () => { integTodos = $('igTodos').checked; telaIntegracao(); };
    box.querySelectorAll('[data-et]').forEach(b => b.onclick = async () => {
      const r = b.dataset.f === '1' ? await sb.from('integracao_feitas').delete().eq('etapa_id', b.dataset.et).eq('membro_id', b.dataset.m)
        : await sb.from('integracao_feitas').insert({ etapa_id: b.dataset.et, membro_id: b.dataset.m, igreja_id: eu.igreja_id, marcado_por: eu.id });
      if (r.error) return BS.alerta(r.error.message); telaIntegracao(); });
    box.querySelectorAll('[data-on]').forEach(b => b.onclick = async () => { await sb.from('integracao_etapas').update({ ativo: b.dataset.v === '1' }).eq('id', b.dataset.on); telaIntegracao(); });
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if (!await BS.excluir('Excluir esta etapa?', 'Ela sai da integração de todas as pessoas.', { sim: 'Excluir etapa' })) return; await sb.from('integracao_etapas').delete().eq('id', b.dataset.x); telaIntegracao(); });
    if ($('fEt')) $('fEt').onsubmit = async e => { e.preventDefault(); const { error } = await sb.from('integracao_etapas').insert({ igreja_id: eu.igreja_id, ordem: etapas.length + 1, titulo: $('etT').value.trim(), descricao: $('etD').value.trim() }); if (error) return BS.alerta(error.message); telaIntegracao(); };
  }

  // lê o acesso efetivo (SQL 35: meu_acesso). Sem o SQL 35, cai no jeito antigo (papel + permissoes).
  async function lerAcesso(m) {
    const { data: a, error } = await sb.rpc('meu_acesso');
    if (!error && a) {
      if (a.nome_presidente) nomePres = NOME_PERFIL.presidente = a.nome_presidente;
      acessoIni = a; PF = new Set(a.perfis || []); m.papel = a.papel || m.papel; m.gestor_unidade = a.unidade || null;
      souAdmin = (m.papel === 'admin' || PF.has('admin')) && a.admin_ok !== false; // 1.80: sem o código, segue sem os poderes de admin
      if (!souAdmin && (m.papel === 'admin' || PF.has('admin'))) { PF.delete('admin'); m.papel = PF.has('lider') ? 'lider' : 'membro'; }
      perms = new Set(souAdmin ? [] : a.perms || []); funcoes = new Set(souAdmin ? [] : a.funcoes || []);
    } else {
      souAdmin = m.papel === 'admin'; PF = new Set(souAdmin ? ['admin'] : m.papel === 'lider' ? ['lider'] : []);
      perms = new Set(m.papel === 'lider' ? m.permissoes || [] : []); funcoes = new Set((m.permissoes || []).filter(k => FUNCOES.some(f => f[0] === k)));
      const { data: mf, error: ef } = await sb.rpc('minhas_funcoes'); if (!ef && Array.isArray(mf)) funcoes = new Set(souAdmin ? [] : mf);
    }
    // "restrito": só Início, culto (Kids/Mídia/Estacionamento) e o que vier por permissão (sem lista de membros)
    m.restrito = !souAdmin && !['lider', 'pastor', 'presidente'].some(x => PF.has(x)) && !['membros', 'celulas', 'discipulado'].some(k => perms.has(k)); // 1.45: pelos perfis, não pelo papel
  }
  function titulos() {
    const sub = document.querySelector('.marca-sub');
    const t = souAdmin ? '' : rotuloPerfis() || (eu.restrito ? 'Início' : 'Painel');
    if (t) { document.title = t + ' · Gideão'; if (sub) sub.textContent = t; }
  }
  async function carregarTudo() {
    if (eu.restrito) { await carregarUnidades().catch(() => {}); return; }
    if (!C) { try { C = await carregarConteudo(); } catch (e) { C = { paginas: {}, plano: { semanas: [] } }; } }
    await Promise.all([carregarMembros(), carregarModelos(), carregarUnidades(), carregarCargos()]);
  }
  async function init() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { location.href = 'index.html'; return; }
    let { data: m, error: eM } = await sb.from('membros').select('id,igreja_id,nome,papel,permissoes,gestor_unidade').eq('user_id', session.user.id).maybeSingle();
    if (eM) ({ data: m, error: eM } = await sb.from('membros').select('id,igreja_id,nome,papel,permissoes').eq('user_id', session.user.id).maybeSingle());
    if (eM) ({ data: m } = await sb.from('membros').select('id,igreja_id,nome,papel').eq('user_id', session.user.id).maybeSingle());
    if (!m) { app.innerHTML = '<div class="card"><h2>Acesso restrito</h2><p>Esta área é para administradores e líderes.</p><p><a href="index.html">Voltar ao estudo</a></p></div>'; return; }
    contarAlertasP(); setInterval(contarAlertasP, 60000);
    // 1.70 · o sino abre a central de alertas por cima de qualquer tela
    const sinoP = $('btSinoP'); if (sinoP) sinoP.addEventListener('click', e => { e.preventDefault(); alAbrir(); });
    await lerAcesso(m); eu = m;
    // 1.80 · login em 2 etapas: o admin confirma o código (ou ativa) antes de abrir o Painel
    if (acessoIni && BS.mfaPortao && (acessoIni.papel === 'admin' || (acessoIni.perfis || []).includes('admin'))) {
      const r = await BS.mfaPortao(acessoIni, { outros: (acessoIni.perms || []).length > 0 || (acessoIni.perfis || []).some(x => x !== 'admin') });
      if (r === 'ok') { m.papel = acessoIni.papel; await lerAcesso(m); }
    }
    const { data: ig } = await sb.from('igrejas').select('*').eq('id', m.igreja_id).maybeSingle();
    if (ig) { nomeIgreja = ig.nome; BS.marcaIgreja(ig.nome); if (ig.cor) BS.aplicarCorIgreja(ig.cor); if (ig.vinculo_modo) igrejaModo = ig.vinculo_modo; igCfg = ig; recursosOff = ig.recursos_off || []; }
    await lerEscPode(); await lerInvPode(); await lerMin(); await lerFinTeste();
    titulos();
    if (souAdmin) { const { data: sa } = await sb.from('superadmins').select('user_id').eq('user_id', session.user.id).maybeSingle(); souSuper = !!sa; }
    await carregarTudo(); render(); alIniciar();
    // perfil ou permissão mudou no Painel: remonta o menu sem sair e entrar
    if (acessoIni && BS.vigiarAcesso) BS.vigiarAcesso(acessoIni, async () => {
      await lerAcesso(eu); await lerEscPode(); await lerInvPode(); await lerMin(); await lerFinTeste(); titulos();
      if (souAdmin && !souSuper) { const { data: sa } = await sb.from('superadmins').select('user_id').eq('user_id', session.user.id).maybeSingle(); souSuper = !!sa; }
      await carregarTudo(); render(); alNomes = null; if (aba !== 'inicio') alAtualizar(); });
  }

  // quem pode receber um recado individual meu (o banco confere de novo)
  function alvosRecado() {
    return (membros || []).filter(m => m.ativado && m.membro_id !== eu.id && (pode('avisos') || m.lider_id === eu.id)).sort((a, b) => a.nome.localeCompare(b.nome));
  }
  function irRecado(pre) { recPre = pre || {}; recEdit = null; irAba('recados'); }
  // 🔔 no topo do painel (mesmos alertas do app)
  let alertasP = 0, alertasIds = [];
  async function contarAlertasP() {
    const { data, count, error } = await sb.from('alertas').select('id', { count: 'exact' }).eq('lido', false).limit(200); if (error) return;
    alertasP = count || 0; alertasIds = (data || []).map(x => x.id); alSino();
    const c = $('alertaIni'); if (c) c.classList.toggle('oculto', !alertasP), c.querySelector('b').textContent = alertasP;
  }
  async function carregarMembros() {
    const { data, error } = await BS.todos(() => sb.rpc('painel_admin').order('nome').order('membro_id'));
    if (error) { BS.alerta('Erro ao carregar membros: ' + error.message); return; }
    membros = data || [];
    if (souAdmin) { const { data: pf, error: ep } = await BS.todos(() => sb.from('membros').select('id,perfis').order('id')); if (!ep) { const mp = new Map((pf || []).map(x => [x.id, x.perfis])); membros.forEach(r => { r.perfis = mp.get(r.membro_id) || []; }); } }
  }
  async function carregarModelos() {
    const { data } = await sb.from('mensagens_modelo').select('*').order('ordem');
    modelos = data || [];
  }

  const totPag = () => Object.keys(C.paginas).length;
  const totSem = () => C.plano.semanas.length;
  const parado = r => r.ativado && (diasDesde(r.ultima_atividade || r.ultimo_acesso) ?? 999) >= 7;

  let recursosOff = [], igCfg = {};
  const pode = k => !recursosOff.includes(k) && (souAdmin || perms.has(k));
  // ---------- 1.57 · 🧭 Acompanhamento: liderados + ficha (termômetro, próximo passo, presença, caminhada, linha do tempo, anotações) ----------
  let acD = null, acSel = null, acAba = 'geral', acFil = 'todos', acLid = '', acQ = '', acCache = new Map(), acPre = null, acEdit = null;
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-acp]'); if (b) { acSel = b.dataset.acp; acAba = 'geral'; acD = null; } const f = e.target.closest && e.target.closest('[data-acfil]'); if (f) { acFil = f.dataset.acfil; acSel = null; acD = null; } }, true);
  const AC_T = { nota: ['pencil', 'Anotação'], ligacao: ['phone', 'Ligação'], visita: ['home', 'Visita'], conversa: ['msg', 'Conversa'], oracao: ['heart', 'Oração'] }; // 1.59: ícones SVG (tt-ic)
  const acTi = k => `<i class="tt-ic" data-i="${(AC_T[k] || AC_T.nota)[0]}" aria-hidden="true"></i>`;
  const AC_COR = ['#2457D6', '#7C4DFF', '#0E9F8E', '#E46F2A', '#C2407A', '#3C8D2F', '#5B6B8C', '#B8860B', '#1747B9'];
  const acIni = n => String(n || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const acCor = id => AC_COR[parseInt(String(id).replace(/\D/g, '').slice(-4) || '0', 10) % AC_COR.length];
  const acNiver = p => { if (!p.aniv_dia || !p.aniv_mes) return null; const h = new Date(); h.setHours(0, 0, 0, 0);
    let d = new Date(h.getFullYear(), p.aniv_mes - 1, p.aniv_dia); if (d < h) d = new Date(h.getFullYear() + 1, p.aniv_mes - 1, p.aniv_dia); return Math.round((d - h) / 864e5); };
  const acDM = iso => new Date(iso + (String(iso).length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  function acCalc(p) {
    const pr = p.pres || [], tot = pr.filter(x => x.p).length; let seg = 0; for (let i = pr.length - 1; i >= 0 && !pr[i].p; i--) seg++;
    const desde = diasDesde(p.criado_em) ?? 0, dC = p.contato ? diasDesde(p.contato) : null, semC = dC === null ? desde : dC;
    const dA = p.ativado ? diasDesde(p.ultimo_acesso) : null, novo = desde <= 45, niv = acNiver(p), ret = p.retomar && p.retomar <= hojeISO();
    let s = 100 - seg * 14 - Math.max(0, pr.length - tot - seg) * 5 - (semC > 30 ? 20 : semC > 14 ? 8 : 0) - (!p.ativado || dA === null || dA > 14 ? 10 : 0);
    s = Math.max(5, Math.min(100, s));
    const tags = [];
    if (ret) tags.push('Retomar contato'); if (seg >= 2) tags.push(`Faltou ${seg} seguidas`);
    if (semC > 30) tags.push(dC === null ? 'Nenhum contato anotado' : `Sem contato há ${dC} dias`);
    if (niv !== null && niv <= 7) tags.push(niv === 0 ? 'Aniversário hoje 🎂' : niv === 1 ? 'Aniversário amanhã' : `Aniversário em ${niv} dias`);
    if (novo) tags.push('Novo'); if (!p.celula) tags.push('Sem célula'); if (!p.ativado) tags.push('Não ativou o app');
    if (!tags.length && pr.length >= 4 && tot === pr.length) tags.push('Firme');
    return { s, nv: s < 50 ? 'rd' : s < 75 ? 'at' : 'ok', seg, tot, semC, dC, dA, novo, niv, ret, tags };
  }
  const AC_FIL = { todos: ['Todos', () => true], aten: ['Precisam de atenção', c => c.nv !== 'ok'], contato: ['Sem contato 30+ dias', c => c.semC > 30],
    retomar: ['Retomar contato', c => c.ret], niver: ['Aniversários', c => c.niv !== null && c.niv <= 30], novos: ['Novos', c => c.novo] };
  function acSug(p, c, F) {
    const nm = esc(p.nome.split(' ')[0]);
    if (c.ret) return ['⏰', 'Retomar o contato', `Você marcou para retomar com ${nm} em ${acDM(p.retomar)}.`, 'ligacao', 'Retomei o contato.'];
    if (c.seg >= 3) return ['📞', 'Ligue esta semana', `${nm} faltou ${c.seg} encontros seguidos. Uma ligação curta mostra que faz falta.`, 'ligacao', ''];
    if (c.semC > 45) return ['🏠', 'Marque uma visita', `${c.dC === null ? 'Nenhum contato anotado ainda' : 'Sem contato há ' + c.dC + ' dias'}. Uma visita costuma reabrir a conversa.`, 'visita', ''];
    if (c.niv !== null && c.niv <= 7) return ['🎂', 'Prepare o parabéns', `Aniversário ${c.niv === 0 ? 'hoje' : c.niv === 1 ? 'amanhã' : 'em ' + c.niv + ' dias'}. Que tal uma mensagem ou um recado da célula?`, 'conversa', 'Mandei parabéns.'];
    if (!p.ativado) return ['📲', 'Convide para o app', `${nm} ainda não ativou o acesso. Reenvie o convite em Membros e ajude no primeiro acesso.`, 'conversa', 'Ajudei no acesso ao app.'];
    if (!p.celula) return ['👥', 'Convide para uma célula', 'Ainda não está em nenhuma célula. Apresente uma perto de casa.', 'conversa', ''];
    if (c.novo && !p.disc) return ['🌱', 'Comece o discipulado', 'Chegou há pouco e ainda não tem discipulador. Indique alguém ou assuma você.', 'conversa', ''];
    if (F && F.deps && F.deps.length && (p.pres || []).length >= 6 && c.tot === p.pres.length) return ['⭐', 'Pense em liderança', 'Presença total e já serve. Pode ser auxiliar de célula.', 'conversa', ''];
    return ['🙏', 'Ore e mande uma palavra', 'Está bem. Uma mensagem de incentivo mantém o vínculo.', 'oracao', 'Orei por ' + p.nome.split(' ')[0] + '.'];
  }
  async function telaAcomp(recarregar) {
    const box = $('acompAdm'); if (!box) return;
    if (!acD || recarregar) {
      if (recarregar) acCache.clear();
      if (!box.children.length) { if (acD) acPintar(); else box.innerHTML = BS.esq('lista'); }
      const { data, error } = await sb.rpc('acomp_lista'); if (!$('acompAdm')) return;
      if (error) { box.innerHTML = `${BS.cab('compass', 'Acompanhamento', '')}<p class="erro">${/acomp_lista/.test(error.message) ? 'Rode o arquivo supabase/46_acompanhamento.sql no Supabase.' : esc(error.message)}</p>`; return; }
      acD = data; acD.pessoas.forEach(p => { p.c = acCalc(p); });
    }
    if (acSel && !acD.pessoas.some(p => p.id === acSel)) acSel = null;
    acPintar();
  }
  function acPintar() {
    const box = $('acompAdm'); if (!box) return;
    const P = acD.pessoas, lids = [...new Map(P.filter(p => p.lider_id).map(p => [p.lider_id, p.lider])).entries()].sort((a, b) => String(a[1]).localeCompare(b[1]));
    const base = P.filter(p => !acLid || (acLid === '-' ? !p.lider_id : p.lider_id === acLid));
    const q = BS.norm ? BS.norm(acQ) : acQ.toLowerCase(), nq = s => BS.norm ? BS.norm(s) : String(s).toLowerCase();
    const L = base.filter(p => AC_FIL[acFil][1](p.c) && (!q || nq(p.nome).includes(q))).sort((a, b) => a.c.s - b.c.s || a.nome.localeCompare(b.nome));
    const pr4 = base.map(p => (p.pres || []).slice(-4)).filter(x => x.length), presM = pr4.length ? Math.round(pr4.flat().filter(x => x.p).length * 100 / pr4.flat().length) : null;
    const k = [['rd', base.filter(p => p.c.nv !== 'ok').length, 'precisam de atenção', 'aten'], ['at', base.filter(p => p.c.semC > 30).length, 'sem contato há 30+ dias', 'contato'],
      ['ok', presM === null ? '—' : presM + '%', 'presença nas últimas 4 semanas', 'todos'], ['', base.filter(p => p.c.niv !== null && p.c.niv <= 30).length, 'aniversários nos próximos 30 dias', 'niver']];
    const fils = Object.entries(AC_FIL).filter(([key]) => key !== 'retomar' || base.some(p => p.c.ret));
    box.innerHTML = `<div class="ac-top">${BS.cab('compass', 'Acompanhamento', `${base.length} ${base.length === 1 ? 'pessoa' : 'pessoas'} sob o seu cuidado · quem mais precisa aparece primeiro`)}</div>
      <div class="ac-kpis">${k.map(([c, v, t, f]) => `<button type="button" class="ac-kpi ${c} ${acFil === f && f !== 'todos' ? 'on' : ''}" data-acf="${f}"><b>${v}</b><small>${t}</small></button>`).join('')}</div>
      <div class="ac-lay"><aside class="ac-lista card">
        ${acD.amplo && lids.length ? `<select id="acLid" aria-label="Líder"><option value="">Todos os líderes</option>${lids.map(([id, n]) => `<option value="${id}" ${acLid === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="-" ${acLid === '-' ? 'selected' : ''}>Sem líder</option></select>` : ''}
        <input id="acQ" class="ac-busca" placeholder="Buscar pelo nome…" value="${esc(acQ)}" autocomplete="off">
        <div class="ac-chips">${fils.map(([key, [t]]) => `<button type="button" class="ac-chip ${acFil === key ? 'on' : ''}" data-acf="${key}">${t}</button>`).join('')}</div>
        <div id="acPes">${L.map(p => `<button type="button" class="ac-pes ${acSel === p.id ? 'on' : ''}" data-acsel="${p.id}"><span class="ac-av" style="background:${acCor(p.id)}">${acIni(p.nome)}<i class="${p.c.nv}"></i></span>
          <span class="ac-tx"><b>${esc(p.nome)}</b><small>${esc(p.c.tags[0] || 'Tudo em dia')}</small></span>${(p.pres || []).length ? `<span class="ac-mini" aria-hidden="true">${p.pres.map(x => `<i class="${x.p ? 'p' : 'f'}"></i>`).join('')}</span>` : ''}</button>`).join('')
          || `<p class="mut ac-vazio">${P.length ? 'Ninguém neste filtro 🙌' : 'Ninguém sob o seu cuidado ainda. O administrador define os liderados (campo "Líder responsável") e as células.'}</p>`}</div></aside>
        <section class="ac-ficha card ${acSel ? 'abre' : ''}" id="acFicha"></section></div>`;
    box.querySelectorAll('[data-acf]').forEach(b => b.onclick = () => { acFil = acFil === b.dataset.acf && b.classList.contains('ac-kpi') ? 'todos' : b.dataset.acf; acPintar(); });
    box.querySelectorAll('[data-acsel]').forEach(b => b.onclick = () => { acSel = b.dataset.acsel; acAba = 'geral'; acPre = null; acEdit = null; acPintar(); });
    if ($('acLid')) $('acLid').onchange = e => { acLid = e.target.value; acPintar(); };
    $('acQ').oninput = e => { acQ = e.target.value; const pos = e.target.selectionStart; acPintar(); const i = $('acQ'); i.focus(); i.setSelectionRange(pos, pos); };
    acFicha();
  }
  async function acFicha() {
    const el = $('acFicha'); if (!el) return;
    if (!acSel) { el.innerHTML = '<div class="ac-vazio">Escolha uma pessoa para ver o acompanhamento.</div>'; return; }
    const p = acD.pessoas.find(x => x.id === acSel); if (!p) return;
    let F = acCache.get(acSel);
    if (!F) { el.innerHTML = BS.esq('mini');
      const { data, error } = await sb.rpc('acomp_ficha', { p_membro: acSel });
      if (error) { el.innerHTML = `<p class="erro" style="padding:16px">${esc(error.message)}</p>`; return; }
      F = data; acCache.set(acSel, F); if (acSel !== p.id || !$('acFicha')) return; }
    const c = p.c, s = acSug(p, c, F), fp = F.pessoa, nm1 = p.nome.split(' ')[0];
    const T = { geral: 'Visão geral', linha: 'Linha do tempo', notas: `Anotações (${F.notas.length})` };
    el.innerHTML = `<div class="ac-fh"><button type="button" class="btn ac-volta" id="acVolta">← Voltar</button><span class="ac-av g" style="background:${acCor(p.id)}">${acIni(p.nome)}</span>
      <div class="ac-fn"><h2>${esc(p.nome)}</h2><small>${fp.idade ? fp.idade + ' anos · ' : ''}cadastrado ${esc(quando(fp.criado_em))}${fp.celula ? ' · ' + esc(fp.celula) : ''}${fp.lider ? ' · líder: ' + esc(fp.lider) : ''}</small>
        <div class="ac-tags">${c.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>
      <div class="linha-acoes ac-acoes">${fp.telefone ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(fp.telefone, `Oi, ${nm1}! `))}">WhatsApp</a>` : ''}
        <button type="button" class="btn peq" data-acaba="notas">Anotar</button>${fp.ativado ? '<button type="button" class="btn peq" id="acRec">Recado</button>' : ''}<button type="button" class="btn peq" id="acLemb">Lembrar</button></div></div>
      <div class="ac-tabs">${Object.entries(T).map(([key, v]) => `<button type="button" class="ac-tab ${acAba === key ? 'on' : ''}" data-acaba="${key}">${v}</button>`).join('')}</div>
      <div class="ac-corpo">${acAba === 'geral' ? acGeral(p, c, s, F) : acAba === 'linha' ? acLinha(F) : acNotas(p, F)}</div>`;
    el.querySelectorAll('[data-acaba]').forEach(b => b.onclick = () => { acAba = b.dataset.acaba; if (acAba !== 'notas') { acPre = null; acEdit = null; } acFicha(); });
    $('acVolta').onclick = () => { acSel = null; acPintar(); };
    if ($('acRec')) $('acRec').onclick = () => irRecado({ pessoa: p.id });
    $('acLemb').onclick = () => { acAba = 'notas'; acEdit = null; acPre = { tipo: 'nota', texto: '', ret: 7 }; acFicha(); };
    if ($('acFeito')) $('acFeito').onclick = () => { acAba = 'notas'; acEdit = null; acPre = { tipo: s[3], texto: s[4], ret: 0 }; acFicha(); };
    if (acAba === 'notas') acNotasLigar(p, F);
  }
  function acGeral(p, c, s, F) {
    const fp = F.pessoa, pr = F.pres || [], cor = { ok: 'var(--ok)', at: '#D98A00', rd: '#D13B3B' }, L = F.leitura;
    const et = F.etapas || [], at = et.findIndex(x => !x.feito), dt = k => `<i class="ac-d ${k}"></i>`;
    return `<div class="ac-sug"><span class="ic">${s[0]}</span><div><b>Próximo passo: ${s[1]}</b><br><small>${s[2]}</small></div><button type="button" class="btn pri peq" id="acFeito">Feito</button></div>
      <div class="ac-bx"><h3>Termômetro de cuidado</h3><div class="ac-termo"><div class="ac-gauge" style="--v:${c.s};--c:${cor[c.nv]}"><span>${c.s}</span></div>
        <ul class="ac-mot"><li>${pr.length ? (c.seg ? `${dt('rd')}${c.seg} falta(s) seguida(s)` : dt('ok') + 'Veio no último encontro') : dt('') + 'Sem célula ou sem encontros'}</li>
        <li>${dt(c.semC > 30 ? 'at' : 'ok')}${c.dC === null ? 'Nenhum contato anotado' : 'Último contato: ' + esc(quando(p.contato))}</li>
        <li>${!fp.ativado ? dt('') + 'Ainda não ativou o app' : dt(c.dA === null || c.dA > 14 ? 'at' : 'ok') + 'Abriu o app ' + esc(quando(fp.ultimo_acesso))}</li></ul></div></div>
      <div class="ac-bx"><h3>Presença na célula <span>${pr.length ? pr.filter(x => x.p).length + '/' + pr.length : ''}</span></h3>${pr.length ? `<div class="ac-freq">${pr.map(x => `<div class="${x.p ? 'p' : 'f'}" title="${x.p ? 'presente' : 'faltou'}"><span></span>${acDM(x.data)}</div>`).join('')}</div>` : '<p class="mut" style="margin:0">Sem encontros registrados na célula dela.</p>'}</div>
      ${et.length ? `<div class="ac-bx full"><h3>Caminhada <span>${et.filter(x => x.feito).length}/${et.length}</span></h3><div class="ac-passos">${et.map((x, i) => `<div class="ac-pas ${x.feito ? 'ok' : i === at ? 'at' : ''}"><b>${x.feito ? '✓' : i + 1}</b>${esc(x.titulo)}</div>`).join('')}</div></div>` : ''}
      <div class="ac-bx"><h3>Servindo e discipulado</h3><dl class="ac-kv"><dt>Departamentos</dt><dd>${F.deps.length ? F.deps.map(esc).join(', ') : 'Ainda não serve'}</dd>
        <dt>Próximas escalas</dt><dd>${F.escalas.length ? F.escalas.map(x => `${esc(x.quando)} · ${esc(x.dep)} (${x.troca ? 'troca pedida' : x.status === 'confirmado' ? 'confirmou' : x.status === 'recusado' ? 'não pode' : 'falta confirmar'})`).join('<br>') : '—'}</dd>
        <dt>Discipulador</dt><dd>${F.disc ? `${esc(F.disc.discipulador)}${F.disc.encontros ? ' · ' + F.disc.encontros + ' encontro(s)' : ''}` : 'Não tem'}</dd>${F.discipula ? `<dt>Discipula</dt><dd>${F.discipula} pessoa(s)</dd>` : ''}</dl></div>
      <div class="ac-bx"><h3>Pessoal</h3><dl class="ac-kv"><dt>Aniversário</dt><dd>${fp.aniv_dia ? String(fp.aniv_dia).padStart(2, '0') + '/' + String(fp.aniv_mes).padStart(2, '0') : '—'}</dd>
        <dt>Filhos no Kids</dt><dd>${F.filhos.length ? F.filhos.map(x => esc(x.nome) + (x.idade != null ? ` (${x.idade})` : '')).join(', ') : '—'}</dd>
        <dt>WhatsApp</dt><dd>${fp.telefone ? esc(telefoneFormatado(fp.telefone)) : 'Não tem'}</dd>
        <dt>Leitura no app</dt><dd>${L ? `${L.topicos} tópico(s) · ${L.semanas} semana(s)${L.ultima ? ' · ' + esc(quando(L.ultima)) : ''}` : '—'}</dd></dl></div>
      <div class="ac-bx full"><h3>Cuidado e oração</h3><p style="margin:0 0 8px">${F.pedidos ? `🙏 <b>${F.pedidos} pedido(s) protegido(s)</b> em aberto que você acompanha. <a href="index.html#cuidado">Abrir</a>` : 'Nenhum pedido protegido em aberto com você.'}</p>
        <p class="ac-priv">🔒 O conteúdo dos pedidos protegidos e as notas pessoais da pessoa não aparecem aqui.</p></div>`;
  }
  function acLinha(F) {
    const ev = [];
    (F.notas || []).forEach(n => ev.push([n.criado_em, 'az', `${AC_T[n.tipo] ? AC_T[n.tipo][1] : 'Anotação'}: ${n.texto.length > 120 ? n.texto.slice(0, 120) + '…' : n.texto}`, 'por você']));
    (F.hist || []).forEach(h => ev.push([h.em, 'mut', h.texto, '']));
    (F.pres || []).forEach(x => ev.push([x.data + 'T20:00:00', x.p ? 'ok' : 'rd', x.p ? 'Presente na célula' : 'Faltou à célula', '']));
    (F.escalas || []).forEach(x => ev.push([x.inicio, 'at', `Vai servir: ${x.dep} · ${x.funcao}`, x.quando]));
    ev.sort((a, b) => new Date(b[0]) - new Date(a[0]));
    return `<div class="ac-bx full"><h3>Tudo o que aconteceu</h3>${ev.length ? `<ul class="ac-tl">${ev.slice(0, 60).map(([d, c, t, s]) => `<li class="${c}"><b>${esc(t)}</b><small>${esc(quando(d))}${s ? ' · ' + esc(s) : ''}</small></li>`).join('')}</ul>` : '<p class="mut">Nada ainda.</p>'}</div>`;
  }
  function acNotas(p, F) {
    const n = acEdit ? F.notas.find(x => x.id === acEdit) : null, pre = acPre || {}, tipo = n ? n.tipo : pre.tipo || 'conversa';
    const retDias = n && n.retomar_em ? Math.max(0, Math.round((new Date(n.retomar_em + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 864e5)) : pre.ret || 0;
    const ops = [[0, 'Não lembrar'], [3, 'Em 3 dias'], [7, 'Em 7 dias'], [15, 'Em 15 dias'], [30, 'Em 30 dias']]; if (!ops.some(o => o[0] === retDias)) ops.push([retDias, `Em ${retDias} dias`]);
    return `<div class="ac-bx full"><h3>${n ? 'Editar anotação' : 'Nova anotação'}</h3><form id="acNF" class="ac-nf">
        <div class="ac-chips">${Object.entries(AC_T).map(([key, [ic, t]]) => `<button type="button" class="ac-chip ${tipo === key ? 'on' : ''}" data-actp="${key}">${acTi(key)}${t}</button>`).join('')}</div>
        <textarea id="acTx" maxlength="500" placeholder="Como foi? O que combinaram?">${esc(n ? n.texto : pre.texto || '')}</textarea>
        <div class="linha-acoes" style="align-items:center"><label for="acRet" style="margin:0">Me lembrar de retomar</label><select id="acRet" style="width:auto">${ops.map(([d, t]) => `<option value="${d}" ${d === retDias ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <span style="flex:1"></span>${n ? '<button type="button" class="btn peq" id="acNCanc">Cancelar</button>' : ''}<button class="btn pri peq">Salvar</button></div>
        <p class="ac-priv"><i class="tt-ic" data-i="lock" aria-hidden="true"></i>Só você vê, edita e exclui as suas anotações. Nem o pastor nem o administrador leem.</p></form></div>
      <div class="ac-bx full"><h3>Anotações</h3>${F.notas.length ? `<ul class="ac-tl">${F.notas.map(x => `<li class="az"><b>${acTi(x.tipo)}${AC_T[x.tipo] ? AC_T[x.tipo][1] : 'Anotação'}</b> · ${esc(x.texto)}
        <small>${esc(quando(x.criado_em))} · por ${x.meu ? 'você' : esc(x.autor || '—')}${x.editado_em ? ' · editada' : ''}${x.retomar_em ? ' · retomar em ' + acDM(x.retomar_em) : ''}</small>
        ${x.meu ? `<span class="linha-acoes" style="margin-top:4px"><button type="button" class="btn peq" data-acned="${x.id}">Editar</button><button type="button" class="btn peq perigo" data-acndel="${x.id}">Excluir</button></span>` : ''}</li>`).join('')}</ul>` : '<p class="mut">Nenhuma anotação ainda.</p>'}</div>`;
  }
  function acNotasLigar(p, F) {
    const el = $('acFicha'); let tipo = (el.querySelector('[data-actp].on') || {}).dataset?.actp || 'conversa';
    el.querySelectorAll('[data-actp]').forEach(b => b.onclick = () => { tipo = b.dataset.actp; el.querySelectorAll('[data-actp]').forEach(x => x.classList.toggle('on', x === b)); });
    const depois = async () => { acCache.delete(p.id); acPre = null; acEdit = null; await telaAcomp(true); };
    if ($('acNCanc')) $('acNCanc').onclick = () => { acEdit = null; acFicha(); };
    el.querySelectorAll('[data-acned]').forEach(b => b.onclick = () => { acEdit = b.dataset.acned; acPre = null; acFicha(); });
    el.querySelectorAll('[data-acndel]').forEach(b => b.onclick = () => { const id = b.dataset.acndel; if (acEdit === id) { acEdit = null; acFicha(); }
      BS.desfazer({ css: BS.itemDe('#acFicha li', 'data-acndel', id), txt: 'Anotação excluída', plural: 'anotações excluídas', depois,
        apagar: async () => { const r = await sb.rpc('acomp_nota_excluir', { p_id: id }); if (!r.error) acCache.delete(p.id); return r; } }); });
    $('acNF').onsubmit = async ev => { ev.preventDefault(); const bt = ev.target.querySelector('button.pri'), t = $('acTx').value.trim(); if (!t) return $('acTx').focus();
      const d = +$('acRet').value, ret = d ? (() => { const x = new Date(); x.setDate(x.getDate() + d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); })() : null;
      bt.disabled = true;
      const { error } = await sb.rpc('acomp_nota_salvar', { p_id: acEdit, p_membro: p.id, p_texto: t, p_tipo: tipo, p_retomar: ret });
      if (error) { bt.disabled = false; return BS.alerta('Não foi possível salvar: ' + error.message); }
      alertaRapido(ret ? 'Anotação salva · lembrete em ' + acDM(ret) : 'Anotação salva'); depois(); };
  }

  // menu somado: cada perfil acrescenta o seu grupo; o que vier por permissão vai para Operação
  function abas() {
    const usado = new Set();
    const bt = (k, t) => { if (usado.has(k)) return ''; usado.add(k); return `<button class="btn ${aba === k ? 'pri' : ''}" data-aba="${k}">${t}</button>`; };
    const lk = (h, t, ic) => `<a class="btn" href="${h}" data-ic="${ic}">${t}</a>`;
    const g = (t, h, sub) => h.trim() ? `<span class="grp-t">${t}${sub ? ' · ' + esc(sub) : ''}</span>${h}` : '';
    const off = k => recursosOff.includes(k);
    const voltar = aba !== 'inicio' ? '<div class="pg-voltar"><button class="btn" data-voltar type="button">← Voltar</button></div>' : '';
    const vKids = podeSala() && (PF.has('kids') || funcoes.has('kids')), vMid = podeCentral(), vEst = !vMid && funcoes.has('estacionamento');
    const pres = PF.has('presidente') && !souAdmin, pastor = (PF.has('pastor') || pres) && !souAdmin, cuidLk = lk('index.html#cuidado', pastor ? 'Cuidado pastoral' : 'Pedidos protegidos', 'cuidado');
    if (souAdmin) return `${voltar}<div class="linha-acoes abas-adm" style="margin-bottom:8px">
      ${g('Principal', `${bt('inicio', 'Início')}${lk('index.html', 'Estudo e Bíblia', 'biblia')}${lk('index.html#contribuicoes', 'Minhas contribuições', 'contrib')}${podeCentral() ? bt('central', 'Central') : ''}${bt('avisar', 'Avisar a mídia')}${cuidLk}${bt('membros', 'Membros')}${bt('recados', 'Recados')}${bt('cargos', 'Cargos')}`)}
      ${g('Pastoreio', `${bt('acomp', 'Acompanhamento')}${off('celulas') ? '' : bt('relpas', 'Relatório')}${off('celulas') ? '' : bt('celulas', 'Células')}${off('discipulado') ? '' : bt('discipulado', 'Discipulado')}${off('integracao') ? '' : bt('integracao', 'Integração')}${bt('oracao', 'Oração')}${bt('testemunhos', 'Testemunhos')}`)}
      ${g('Operação', `${bt('inscricoes', 'Inscrições')}${off('infantil') ? '' : bt('infantil', 'Infantil') + bt('sala', 'Leitor de QR')}${off('departamentos') ? '' : bt('escala', 'Escala')}${off('inventario') ? '' : bt('inventario', 'Inventário')}${bt('secretaria', 'Secretaria')}${bt('biblioteca', 'Biblioteca')}${bt('agenda', 'Agenda')}${bt('placa', 'Buscar placa')}`)}
      ${g('Ministérios', off('ministerios') ? '' : minMeus.map(x => bt('min:' + x.id + ':geral', x.nome)).join(''))}
      ${g('Administração', bt('igreja', 'Igreja') + (off('ministerios') ? '' : bt('ministerios', 'Ministérios')) + (off('financeiro') ? '' : bt('fin', finRot())) + bt('planos', 'Planos') + bt('saude', 'Saúde'))}
      ${g('Plataforma', souSuper ? bt('erros', 'Erros') + bt('igrejas', 'Igrejas') + bt('planosApp', 'Planos do app') + bt('conteudo', 'Conteúdo') : '')}</div>`;
    const pri = `${bt('inicio', 'Início')}${lk('index.html', 'Estudo e Bíblia', 'biblia')}${lk('index.html#contribuicoes', 'Minhas contribuições', 'contrib')}${podeAvisar() && !vKids ? bt('avisar', 'Avisar a mídia') : ''}${pastor ? '' : cuidLk}${eu.restrito ? '' : bt('recados', 'Recados')}`;
    const lid = PF.has('lider') ? `${bt('acomp', 'Acompanhamento')}${off('celulas') ? '' : bt('relpas', 'Relatório')}${off('celulas') ? '' : bt('celulas', 'Minha célula')}${bt('membros', pode('membros') ? 'Membros' : 'Meus liderados')}${off('discipulado') ? '' : bt('discipulado', 'Discipulado')}${off('integracao') ? '' : bt('integracao', 'Integração')}` : '';
    const pas = pastor ? `${bt('acomp', 'Acompanhamento')}${off('celulas') ? '' : bt('relpas', 'Relatório')}${bt('membros', pres ? 'Membros' : 'Membros da unidade')}${cuidLk}${off('celulas') ? '' : bt('celulas', pres ? 'Células' : 'Células da unidade')}${off('discipulado') ? '' : bt('discipulado', 'Discipulado')}${off('integracao') ? '' : bt('integracao', 'Integração')}` : '';
    const kLid = vKids && pode('infantil'); // Líder do Kids = perfil Kids + Gestão do Infantil
    const kid = vKids ? `${bt('sala', 'Leitor de QR')}${podeAvisar() ? bt('avisar', 'Chamar responsável') : ''}${kLid ? bt('infantil', 'Crianças, turmas e cronograma') : ''}` : '';
    const mid = vMid ? `${bt('central', 'Central ao vivo')}${bt('placa', 'Buscar placa')}` : vEst ? `${bt('placa', 'Buscar placa')}${bt('avisar', 'Avisar a mídia')}` : '';
    const op = `${!eu.restrito && pode('membros') ? bt('membros', 'Membros') : ''}${!eu.restrito && pode('celulas') ? bt('celulas', 'Todas as células') : ''}${!eu.restrito && pode('discipulado') ? bt('discipulado', 'Discipulado') + bt('integracao', 'Integração') : ''}${!eu.restrito && (pode('avisos') || pode('membros')) ? bt('cargos', 'Cargos') : ''}
      ${pode('eventos') || pode('checkin') || (!eu.restrito && pode('membros')) ? bt('inscricoes', 'Inscrições') : ''}${pode('infantil') ? bt('infantil', 'Infantil') : ''}${podeSala() ? bt('sala', 'Leitor de QR') : ''}${escPode ? bt('escala', 'Escala') : ''}${invPode ? bt('inventario', 'Inventário') : ''}${secPode() ? bt('secretaria', 'Secretaria') : ''}${pode('agenda') ? bt('agenda', 'Agenda') : ''}${pode('biblioteca') ? bt('biblioteca', 'Biblioteca') : ''}${pode('oracao') ? bt('oracao', 'Oração') : ''}${pode('testemunhos') ? bt('testemunhos', 'Testemunhos') : ''}`;
    return `${voltar}<div class="linha-acoes abas-adm" style="margin-bottom:8px">${g('Principal', pri)}${g('Líder', lid)}${g(pres ? nomePres : 'Pastor', pas, pres ? 'igreja toda' : pastor ? nomeUnid(unidGestor()) || 'igreja toda' : '')}${g(kLid ? 'Ministério Infantil' : 'Kids', kid)}${g(vMid ? 'Mídia' : 'Estacionamento', mid)}${minLid().map(x => g(x.nome, (x.modelo === 'arte' ? [['geral', 'Visão geral'], ['pecas', 'Peças e roteiros'], ['elenco', 'Equipe e elenco'], ['ensaios', 'Ensaios'], ['fig', 'Figurino e cenário']] : [['geral', 'Visão geral'], ['elenco', 'Equipe'], ['ensaios', 'Ensaios e reuniões']]).map(([k, t]) => bt('min:' + x.id + ':' + k, t)).join(''))).join('')}${g('Operação', op)}${g('Financeiro', finPode() ? bt('fin', finRot()) : '')}</div>`;
  }
  // abas com histórico: o botão voltar (da tela e do celular) volta para a aba anterior
  function irAba(a, trocar) {
    if (a === aba && !trocar) return render();
    aba = a; const url = 'admin.html' + (aba === 'inicio' ? '' : '?aba=' + aba);
    trocar ? history.replaceState({ gAba: aba }, '', url) : history.pushState({ gAba: aba }, '', url); render(); window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', () => { if (!$('modal').classList.contains('oculto')) fecharModal();
    aba = new URLSearchParams(location.search).get('aba') || 'inicio'; render(); });
  function ligarAbas() {
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => irAba(b.dataset.aba));
    app.querySelectorAll('[data-voltar]').forEach(b => b.onclick = () => { if (history.state && history.state.gAba) history.back(); else irAba('inicio', true); });
  }

  document.addEventListener('click', e => { if (!e.target.closest('[data-pgv]')) return; if (history.state && history.state.gAba) history.back(); else irAba('inicio', true); }); // 1.75 · voltar do cabeçalho padrão

  const podeCentral = () => souAdmin || funcoes.has('midia');
  const podeAvisar = () => souAdmin || PF.has('lider') || funcoes.has('kids') || funcoes.has('estacionamento') || funcoes.has('midia') || perms.has('infantil');
  const podeSala = () => !recursosOff.includes('infantil') && (souAdmin || perms.has('infantil') || funcoes.has('kids'));
  const podePlaca = () => souAdmin || funcoes.has('midia') || funcoes.has('estacionamento');
  // 1.63 · Financeiro (assets/financeiro.js): ver, lançar ou gerir; o banco confere tudo de novo
  // 1.81 · Financeiro "em teste" até completar os 5 passos com a contadora (SQL 65)
  let finTeste = false;
  const finRot = () => 'Financeiro' + (finTeste ? ' <span class="fin-teste">em teste</span>' : '');
  async function lerFinTeste() { finTeste = false; if (!finPode()) return; try { const { data, error } = await sb.rpc('fin_em_teste'); finTeste = !error && data === true; } catch (e) {} }
  const finPode = () => !recursosOff.includes('financeiro') && (souAdmin || ['fin_contar', 'fin_ver', 'fin_lancar', 'fin_gerir', 'fin_folha'].some(k => perms.has(k)));
  // 1.73 · financeiro.js, folha.js e relatorios.js (1.74) só são baixados por quem abre o Financeiro
  let finArq = null, finSub = null;
  const baixarJs = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/' + f + '?v=' + BS.VERSAO; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(f)); }; document.head.appendChild(s); });
  async function abrirFin() {
    const box = $('finAdm');
    if (!window.GID_FIN) {
      box.innerHTML = BS.esq('cartoes');
      try { await (finArq ||= (async () => { if (!window.GID_FOLHA) await baixarJs('folha.js'); if (!window.GID_REL) await baixarJs('relatorios.js'); await baixarJs('financeiro.js'); if (!window.GID_FIN) throw new Error('financeiro.js'); })()); }
      catch (e) { finArq = null; if (box.isConnected) { box.innerHTML = '<p class="erro">Não foi possível carregar o Financeiro. Confira a internet.</p><button type="button" class="btn pri" id="finDeNovo">Tentar de novo</button>'; $('finDeNovo').onclick = abrirFin; } return; }
      if (!box.isConnected) return; // saiu da tela enquanto baixava
    }
    if (finSub) { window.GID_FIN.ir(finSub); finSub = null; }
    return window.GID_FIN.abrir(box, finCtx());
  }
  // 1.77 · inventario.js só é baixado por quem abre o Inventário
  let invArq = null;
  async function abrirInv() {
    const box = $('invAdm');
    if (!window.GID_INV) {
      box.innerHTML = BS.esq('cartoes');
      try { await (invArq ||= baixarJs('inventario.js')); if (!window.GID_INV) throw new Error('inventario.js'); }
      catch (e) { invArq = null; if (box.isConnected) { box.innerHTML = '<p class="erro">Não foi possível carregar o Inventário. Confira a internet.</p><button type="button" class="btn pri" id="invDeNovo">Tentar de novo</button>'; $('invDeNovo').onclick = abrirInv; } return; }
      if (!box.isConnected) return;
    }
    const sub = invSub; invSub = null;
    return window.GID_INV.abrir(box, { sb, esc, abrirModal, fecharModal, unidades, nomeUnid, multi: multiUnid(), unidGestor: unidGestor(), eu, membros, nomeIgreja, sub });
  }
  // 1.84 · secretaria.js só é baixado por quem abre a Secretaria (SQL 68)
  const secPode = () => souAdmin || perms.has('secretaria');
  let secArq = null;
  async function abrirSec() {
    const box = $('secAdm');
    if (!window.GID_SEC) {
      box.innerHTML = BS.esq('lista');
      try { await (secArq ||= baixarJs('secretaria.js')); if (!window.GID_SEC) throw new Error('secretaria.js'); }
      catch (e) { secArq = null; if (box.isConnected) { box.innerHTML = '<p class="erro">Não foi possível carregar a Secretaria. Confira a internet.</p><button type="button" class="btn pri" id="secDeNovo">Tentar de novo</button>'; $('secDeNovo').onclick = abrirSec; } return; }
      if (!box.isConnected) return;
    }
    return window.GID_SEC.abrir(box, { sb, esc, abrirModal, fecharModal, unidades, multi: multiUnid(), unidGestor: unidGestor(), eu,
      podeInativar: souAdmin || perms.has('membros'), depoisInativar: () => carregarMembros().catch(() => {}) });
  }
  // 1.86 · pastor.js (Relatório do pastor, SQL 70) só é baixado por quem abre a aba
  const relPode = () => !recursosOff.includes('celulas') && (souAdmin || PF.has('lider') || PF.has('pastor') || PF.has('presidente'));
  let pasArq = null;
  async function abrirPas() {
    const box = $('pasAdm');
    if (!window.GID_PAS) {
      box.innerHTML = BS.esq('cartoes');
      try { await (pasArq ||= baixarJs('pastor.js')); if (!window.GID_PAS) throw new Error('pastor.js'); }
      catch (e) { pasArq = null; if (box.isConnected) { box.innerHTML = '<p class="erro">Não foi possível carregar o Relatório. Confira a internet.</p><button type="button" class="btn pri" id="pasDeNovo">Tentar de novo</button>'; $('pasDeNovo').onclick = abrirPas; } return; }
      if (!box.isConnected) return;
    }
    return window.GID_PAS.abrir(box, { sb, esc, zap, nomeIgreja, acomp: id => { acSel = id; acAba = 'geral'; acD = null; irAba('acomp'); } });
  }
  // 1.78 · ministerios.js só é baixado por quem abre um ministério ou o cadastro
  async function minJs(box) {
    if (window.GID_MIN) return true;
    box.innerHTML = BS.esq('cartoes');
    try { await (minArq ||= baixarJs('ministerios.js')); if (!window.GID_MIN) throw new Error('ministerios.js'); return box.isConnected; }
    catch (e) { minArq = null; if (box.isConnected) box.innerHTML = '<p class="erro">Não foi possível carregar. Confira a internet.</p>'; return false; }
  }
  const minCtx = () => ({ sb, esc, abrirModal, fecharModal, unidades, nomeUnid, multi: multiUnid(), eu,
    irMin: id => irAba('min:' + id + ':geral'),
    recarregarMenu: async () => { await lerMin(); const a = document.querySelector('.abas-adm'); if (a) { const t = document.createElement('div'); t.innerHTML = abas(); const n = t.querySelector('.abas-adm'); if (n) { a.replaceWith(n); ligarAbas(); } } },
    marcar: (id, sub) => { aba = 'min:' + id + ':' + sub; history.replaceState({ gAba: aba }, '', 'admin.html?aba=' + aba); document.querySelectorAll('.abas-adm [data-aba]').forEach(b => b.classList.toggle('pri', b.dataset.aba === aba || (souAdmin && b.dataset.aba === 'min:' + id + ':geral'))); } });
  async function abrirMin(id, sub) { const box = $('minAdm'); if (await minJs(box)) window.GID_MIN.abrir(box, minCtx(), id, sub); }
  async function abrirMinCfg() { const box = $('minCfg'); if (await minJs(box)) window.GID_MIN.config(box, minCtx()); }
  const finCtx = () => ({ finTeste, sb, esc, tarefa: alTarefa, abrirModal, fecharModal, alertaRapido, souAdmin, unidades, nomeUnid, multi: multiUnid(), unidGestor: unidGestor(), eu });
  function render() {
    const tela = (id, fn) => { app.innerHTML = abas() + `<div id="${id}"></div>`; ligarAbas(); fn(); };
    if (centralCanal && aba !== 'central') pararCentral();
    if (aba === 'central' && podeCentral()) return tela('centralAdm', telaCentral);
    if (aba !== 'sala' && salaParar) { salaParar(); salaParar = null; }
    if (aba === 'avisar' && podeAvisar()) return tela('avisarAdm', telaAvisar);
    if (aba === 'sala' && podeSala()) return tela('salaAdm', telaSala);
    if (aba === 'kids') aba = 'inicio'; // 1.44: o Painel do Kids agora fica dentro do Início
    if (aba === 'placa' && podePlaca()) return tela('placaAdm', telaPlaca);
    if (aba === 'inicio' && eu.restrito && finPode() && !podeSala() && !podeCentral() && !podeAvisar() && !escPode && !invPode) aba = 'fin'; // só financeiro (tesoureiro, contadora): abre direto nele
    if (aba === 'fin' && finPode()) return tela('finAdm', abrirFin);
    if (aba === 'inventario' && invPode) return tela('invAdm', abrirInv); // 1.77
    if (aba === 'inicio' && eu.restrito && secPode() && !finPode() && !podeSala() && !podeCentral() && !podeAvisar() && !escPode && !invPode && !minLid().length) aba = 'secretaria'; // 1.84: só secretaria
    if (aba === 'secretaria' && secPode()) return tela('secAdm', abrirSec); // 1.84
    if (aba === 'relpas' && relPode()) return tela('pasAdm', abrirPas); // 1.86
    if (!aba.startsWith('min:') && window.GID_MIN) window.GID_MIN.parar();
    if (aba === 'inicio' && eu.restrito && minLid().length && !finPode() && !podeSala() && !podeCentral() && !podeAvisar() && !escPode && !invPode) aba = 'min:' + minLid()[0].id + ':geral'; // 1.78: só líder de ministério
    if (aba.startsWith('min:')) { const [, mid, sub] = aba.split(':'); if (minVejo(mid)) return tela('minAdm', () => abrirMin(mid, sub || 'geral')); aba = 'inicio'; return render(); }
    if (aba === 'ministerios' && souAdmin && !recursosOff.includes('ministerios')) return tela('minCfg', abrirMinCfg); // 1.78
    if (aba === 'inicio') return tela('inicioAdm', eu.restrito ? telaInicioKids : telaInicio);
    if (aba === 'cargos' && !eu.restrito && (souAdmin || pode('avisos') || pode('membros'))) return tela('cargosAdm', telaCargos);
    const livres = eu.restrito ? ['agenda', 'oracao', 'testemunhos', 'inscricoes', 'biblioteca', 'infantil'] : ['membros', 'acomp', 'recados', 'celulas', 'discipulado', 'integracao', 'agenda', 'oracao', 'testemunhos', 'inscricoes', 'biblioteca', 'infantil'];
    if (!souAdmin && !livres.includes(aba)) { aba = eu.restrito ? 'inicio' : 'membros'; if (eu.restrito) return render(); }
    if (aba === 'acomp' && (souAdmin || PF.has('lider') || PF.has('pastor') || PF.has('presidente'))) return tela('acompAdm', () => telaAcomp(true)); // 1.57
    if (aba === 'discipulado') return tela('discAdm', telaDiscipulado);
    if (aba === 'integracao') return tela('integAdm', telaIntegracao);
    if (aba === 'celulas') return tela('celulasAdm', telaCelulas);
    if (['agenda', 'oracao', 'testemunhos'].includes(aba) && !pode(aba)) { aba = eu.restrito ? 'inicio' : 'membros'; if (eu.restrito) return render(); }
    if (aba === 'planos') return tela('planosAdm', telaPlanos);
    if (aba === 'recados') return tela('recadosAdm', telaRecados);
    if (aba === 'agenda') return tela('agendaAdm', telaAgenda);
    if (aba === 'escala' && escPode) return tela('escalaAdm', telaEscala);
    if (aba === 'oracao') return tela('oracaoAdm', telaOracao);
    if (aba === 'testemunhos') return tela('testAdm', telaTestemunhos);
    if (aba === 'igreja') { igEdit = null; app.innerHTML = abas() + '<div id="igrejaAdm"></div>'; ligarAbas(); telaIgreja(); return; }
    if (aba === 'inscricoes' && (pode('eventos') || pode('checkin') || pode('membros'))) { app.innerHTML = abas() + '<div id="inscAdm"></div>'; ligarAbas(); telaInscricoes(); return; }
    if (aba === 'biblioteca' && pode('biblioteca')) { app.innerHTML = abas() + '<div id="bibAdm"></div>'; ligarAbas(); telaBiblioteca(); return; }
    if (aba === 'infantil' && pode('infantil')) { app.innerHTML = abas() + '<div id="infAdm"></div>'; ligarAbas(); telaInfantil(); return; }
    if (aba === 'saude' && souAdmin) { app.innerHTML = abas() + '<div id="errosAdm"></div><section class="card" id="envAdm" style="margin-top:16px"></section>'; ligarAbas(); telaErros(false); painelEnvios($('envAdm')); return; }
    if (aba === 'erros' && souSuper) { app.innerHTML = abas() + '<div id="errosAdm"></div><section class="card" id="envAdm" style="margin-top:16px"></section>'; ligarAbas(); telaErros(true); painelEnvios($('envAdm')); return; }
    if (aba === 'igrejas' && souSuper) { app.innerHTML = abas() + '<div id="igrejasAdm"></div>'; ligarAbas(); telaIgrejas(); return; }
    if (aba === 'planosApp' && souSuper) { app.innerHTML = abas() + '<div id="planosApp"></div>'; ligarAbas(); telaPlanosApp(); return; }
    if (aba === 'conteudo' && souSuper) {
      app.innerHTML = abas() + '<div id="editor"></div>'; ligarAbas();
      window.BS_EDITOR.abrir($('editor'), { esc, abrirModal, fecharModal, alertaRapido });
      return;
    }
    if (eu.restrito) { aba = 'inicio'; return render(); } // sem lista de membros: volta ao Início
    const ativos = membros.filter(r => r.ativado).length;
    const pend = membros.length - ativos;
    const par = membros.filter(parado).length;
    app.innerHTML = abas() + `
      ${BS.cab('users', souAdmin || perms.has('membros') ? 'Membros' : 'Meus liderados', souAdmin || perms.has('membros') ? 'Cadastro, convites e perfis' : 'As pessoas que estão sob o seu cuidado')}
      <div class="resumo">
        <div class="card"><b>${membros.length}</b>membros</div>
        <div class="card"><b>${ativos}</b>ativos</div>
        <div class="card"><b>${pend}</b>aguardando 1º acesso</div>
        <div class="card"><b>${par}</b>parados há 7+ dias</div>
      </div>

      ${incentivo()}
      <section class="card"><div class="linha-acoes" style="justify-content:space-between"><div><h2 style="margin:0">➕ Adicionar ${souAdmin || perms.has('membros') ? 'membro' : 'liderado'}</h2>
        <p class="mut" style="margin:4px 0 0">Comece pelo WhatsApp: o sistema confere se a pessoa já tem cadastro, para não duplicar.</p></div><div class="linha-acoes">${souAdmin || perms.has('membros') ? '<button class="btn" id="btImp"><span class="tt-ic" data-i="download"></span> Importar planilha</button>' : ''}<button class="btn pri" id="btAdd">+ Adicionar</button></div></div></section>

      <h2>👥 Membros</h2>
      <div class="grade" style="margin-bottom:10px">
        <input id="fq" type="search" placeholder="Buscar por nome ou telefone" value="${esc(filtro.q)}">
        ${(() => { const cs = [...new Map(membros.filter(r => r.celula_id).map(r => [r.celula_id, r.celula_nome])).entries()].sort((a, b) => String(a[1]).localeCompare(b[1])); return cs.length ? `<select id="fc"><option value="">Todas as células</option><option value="-" ${filtro.cel === '-' ? 'selected' : ''}>Sem célula</option>${cs.map(([id, n]) => `<option value="${id}" ${filtro.cel === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''; })()}
        ${multiUnid() && !unidGestor() ? `<select id="fu"><option value="">Todas as unidades</option>${unidades.map(u => `<option value="${u.id}" ${filtro.uni === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>` : ''}
        <select id="ft">
          ${[['todos', 'Todos'], ['ativos', 'Ativos'], ['pendentes', 'Aguardando 1º acesso'], ['parados', 'Parados há 7+ dias'], ...(souAdmin ? [['inativos', 'Inativos']] : [])].map(([v, t]) => `<option value="${v}" ${filtro.tipo === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <div id="tabela"></div>

      ${souAdmin ? `<h2>💬 Mensagens prontas</h2>
      <p class="mut">Use <b>{nome}</b>, <b>{link}</b>, <b>{igreja}</b>, <b>{lider}</b> e <b>{semana}</b> no texto: eles são trocados automaticamente para cada pessoa.</p>
      <div id="modelos"></div>
      <div class="linha-acoes"><button class="btn" id="btNovoModelo">+ Nova mensagem</button><button class="btn" id="btPadrao">↺ Usar mensagens padrão</button><button class="btn" id="btPadraoAniv">🎂 Usar mensagens de aniversário padrão</button></div>
      <p class="mut" style="font-size:13px">Nas mensagens de aniversário use <b>{irmao}</b> (vira "irmão" ou "irmã" conforme o cadastro).</p>` : ''}`;
    ligarAbas();
    $('btAdd').onclick = () => adicionarMembro({ depois: async () => { await carregarMembros(); render(); } });
    if ($('btImp')) $('btImp').onclick = abrirImport;
    if ($('fc')) $('fc').onchange = e => { filtro.cel = e.target.value; tabela(); };
    if ($('fu')) $('fu').onchange = e => { filtro.uni = e.target.value; tabela(); };
    $('fq').oninput = e => { filtro.q = e.target.value; tabela(); };
    $('ft').onchange = e => { filtro.tipo = e.target.value; tabela(); };
    if ($('btNovoModelo')) { $('btNovoModelo').onclick = () => editarModelo(null); $('btPadrao').onclick = restaurarModelos; $('btPadraoAniv').onclick = restaurarAniv; listaModelos(); }
    tabela();
  }

  function tabela() {
    if (filtro.tipo === 'inativos') return tabelaInativos();
    const q = filtro.q.toLowerCase().replace(/\D/g, '') || null;
    const qt = filtro.q.toLowerCase();
    const rows = membros.filter(r => {
      if (filtro.tipo === 'ativos' && !r.ativado) return false;
      if (filtro.tipo === 'pendentes' && r.ativado) return false;
      if (filtro.tipo === 'parados' && !parado(r)) return false;
      if (filtro.cel && (filtro.cel === '-' ? r.celula_id : r.celula_id !== filtro.cel)) return false;
      if (filtro.uni && r.unidade_id !== filtro.uni) return false;
      return !qt || r.nome.toLowerCase().includes(qt) || (q && (r.telefone || '').includes(q));
    });
    if (!rows.length) { $('tabela').innerHTML = '<p class="mut">Nenhum membro encontrado.</p>'; return; }
    $('tabela').innerHTML = `<div class="scroll"><table class="adm"><thead><tr><th>Nome</th><th>Situação</th><th>Páginas lidas</th><th>Semanas</th><th>Última atividade</th><th>Ações</th></tr></thead><tbody>
      ${rows.map(r => {
        const sit = !r.ativado ? '<span class="pill pend">Aguardando 1º acesso</span>' : parado(r) ? '<span class="pill parado">Parado</span>' : '<span class="pill ok">Ativo</span>';
        const pp = totPag() ? Math.round(r.topicos_lidos * 100 / totPag()) : 0;
        return `<tr>
          <td data-l="Nome">${r.foto ? `<span class="mini-foto" data-foto="${esc(r.foto)}"></span>` : ''}<b>${esc(r.nome)}</b>${(r.perfis && r.perfis.length ? r.perfis : r.papel !== 'membro' ? [r.papel] : []).map(k => ` <span class="tag">${esc(NOME_PERFIL[k] || k)}</span>`).join('')}${cargosDe(r.membro_id).map(c => ` <span class="tag cargo">👔 ${esc(c.nome)}</span>`).join('')}${r.celula_nome || (multiUnid() && r.unidade_nome) || (r.lider_nome && (souAdmin || perms.has('membros'))) ? `<br><span class="mut" style="font-size:12px">${multiUnid() && r.unidade_nome ? '⛪ ' + esc(r.unidade_nome) + (r.celula_nome ? ' · ' : '') : ''}${r.celula_nome ? '🏠 ' + esc(r.celula_nome) : ''}${r.celula_nome && r.lider_nome && (souAdmin || perms.has('membros')) ? ' · ' : ''}${r.lider_nome && (souAdmin || perms.has('membros')) ? 'líder: ' + esc(r.lider_nome) : ''}</span>` : ''}${r.cadastrado_por_nome && (souAdmin || perms.has('membros')) ? `<br><span class="mut" style="font-size:12px">cadastrado por ${esc(r.cadastrado_por_nome)}</span>` : ''}${r.papel !== 'admin' && (r.permissoes || []).length ? `<br><span class="mut" style="font-size:12px">pode também: ${(r.permissoes || []).map(nomePerm).map(esc).join(', ')}${r.gestor_unidade ? ' · só na ' + esc(nomeUnid(r.gestor_unidade)) : ''}</span>` : ''}<br><span class="mut">${esc(telefoneFormatado(r.telefone))}</span></td>
          <td data-l="Situação">${sit}</td>
          <td data-l="Páginas">${r.topicos_lidos} de ${totPag()} (${pp}%)<div class="barra" style="margin-top:4px"><i style="width:${pp}%"></i></div></td>
          <td data-l="Semanas">${r.semanas_concluidas} de ${totSem()}</td>
          <td data-l="Atividade">${r.ativado ? quando(r.ultima_atividade || r.ultimo_acesso) : '—'}</td>
          <td><div class="linha-acoes">
            <button class="btn zap peq" data-acao="msg" data-id="${r.membro_id}">💬 WhatsApp</button>${r.ativado && r.membro_id !== eu.id && (pode('avisos') || r.lider_id === eu.id) ? `<button class="btn peq" data-acao="recado" data-id="${r.membro_id}">✉️ Recado</button>` : ''}
            ${!r.ativado && r.convite_token ? `<button class="btn peq" data-acao="copiar" data-id="${r.membro_id}">Copiar link</button>` : ''}${!r.ativado && (souAdmin || r.papel === 'membro') ? `<button class="btn peq" data-acao="novolink" data-id="${r.membro_id}">Novo link</button>` : ''}
            ${souAdmin && r.ativado ? `<button class="btn peq" data-acao="senha" data-id="${r.membro_id}">Nova senha</button>` : ''}
            ${souAdmin ? `<button class="btn peq" data-acao="editar" data-id="${r.membro_id}">Editar</button>` : secPode() ? `<button class="btn peq" data-acao="docs" data-id="${r.membro_id}">Documentos</button>` : ''}
            ${souAdmin && r.membro_id !== eu.id ? `<button class="btn peq" data-acao="remover" data-id="${r.membro_id}">Inativar</button>` : ''}
          </div></td></tr>`;
      }).join('')}</tbody></table></div>`;
    $('tabela').querySelectorAll('button[data-acao]').forEach(b => b.onclick = () => acao(b.dataset.acao, membros.find(r => r.membro_id === b.dataset.id)));
    $('tabela').querySelectorAll('[data-foto]').forEach(el => BS.urlArquivo(el.dataset.foto).then(u => { if (u) el.style.backgroundImage = `url("${u}")`; }));
  }

  // "Quem precisa de incentivo hoje": parados, esfriando e quem ainda não entrou — com a mensagem certa
  function incentivo() {
    const dias = r => diasDesde(r.ultima_atividade || r.ultimo_acesso) ?? 999;
    const g = [
      ['🕊️ Ainda não fizeram o primeiro acesso', membros.filter(r => !r.ativado && diasDesde(r.criado_em) >= 2), /link/i],
      ['🧊 Parados há 7 dias ou mais', membros.filter(r => r.ativado && dias(r) >= 7 && r.membro_id !== eu.id), /falta/i],
      ['⏳ Esfriando (3 a 6 dias sem estudar)', membros.filter(r => r.ativado && dias(r) >= 3 && dias(r) < 7 && r.membro_id !== eu.id), /lembrete/i]
    ].filter(x => x[1].length);
    if (!g.length) return '<section class="card" style="margin-bottom:14px"><h2 style="margin-top:0">💛 Quem precisa de incentivo hoje</h2><p class="mut" style="margin:0">Ninguém atrasado. Glória a Deus! 🙌</p></section>';
    const gerais = modelos.filter(m => (m.tipo || 'geral') === 'geral'), modelo = re => gerais.find(m => re.test(m.titulo) || re.test(m.texto)) || gerais[0];
    return `<section class="card" style="margin-bottom:14px"><h2 style="margin-top:0">💛 Quem precisa de incentivo hoje</h2>
      ${g.map(([t, rs, re]) => { const m = modelo(re); return `<p style="margin:12px 0 6px"><b>${t}</b> <span class="mut">(${rs.length})</span></p><div class="linha-acoes">${rs.slice(0, 30).map(r =>
        m ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(r.telefone, textoModelo(m, r)))}">💬 ${esc(r.nome.split(' ')[0])}</a>` : `<span class="pill">${esc(r.nome)}</span>`).join('')}</div>`; }).join('')}
      <p class="mut" style="font-size:13px;margin:10px 0 0">Cada botão abre o WhatsApp com a mensagem pronta. Você confere e envia.</p></section>`;
  }
  const MODELOS_PADRAO = [
    ['Convite de acesso', 'Olá, {nome}! 🙏 A {igreja} convidou você para estudar a Bíblia no app Gideão. Acesse pelo link abaixo, confirme seu nome e crie sua senha:\n{link}'],
    ['Lembrete', 'Olá, {nome}! Passando para lembrar do seu estudo bíblico. Separe alguns minutos hoje para estar com Deus. 📖 {link}'],
    ['Incentivo', '{nome}, "Lâmpada para os meus pés é tua palavra e luz para o meu caminho" (Salmos 119:105). Continue firme! 💛 {igreja}'],
    ['Sentimos sua falta', 'Oi, {nome}! Sentimos sua falta no estudo. Que tal voltar hoje? Estamos orando por você. 🙏 {lider} · {igreja}\n{link}'],
    ['Parabéns', 'Parabéns, {nome}! 🎉 Você está firme no estudo da Palavra. Que Deus continue falando ao seu coração! {igreja}']
  ];
  async function restaurarModelos() {
    if (!await BS.excluir('Trocar as mensagens prontas pelas mensagens padrão?', 'As mensagens atuais são apagadas e entram as padrão, com o nome da igreja.', { sim: 'Trocar mensagens', ic: 'msg' })) return;
    const { error: e1 } = await sb.from('mensagens_modelo').delete().eq('igreja_id', eu.igreja_id).eq('tipo', 'geral');
    if (e1) return BS.alerta(e1.message);
    const { error } = await sb.from('mensagens_modelo').insert(MODELOS_PADRAO.map(([titulo, texto], i) => ({ igreja_id: eu.igreja_id, titulo, texto, ordem: i + 1, tipo: 'geral' })));
    if (error) return BS.alerta(error.message);
    await carregarModelos(); render(); alertaRapido('Mensagens atualizadas ✓');
  }

  async function restaurarAniv() {
    if (!await BS.excluir('Trocar as mensagens de aniversário pelas 10 padrão?', 'As mensagens de aniversário atuais são apagadas.', { sim: 'Trocar mensagens', ic: 'cake' })) return;
    const { error: e1 } = await sb.from('mensagens_modelo').delete().eq('igreja_id', eu.igreja_id).eq('tipo', 'aniversario');
    if (e1) return BS.alerta(/tipo/.test(e1.message) ? 'Rode o arquivo supabase/19_lideranca.sql.' : e1.message);
    const { error } = await sb.from('mensagens_modelo').insert(ANIV_PADRAO.map(([titulo, texto], i) => ({ igreja_id: eu.igreja_id, titulo, texto, ordem: 100 + i, tipo: 'aniversario' })));
    if (error) return BS.alerta(error.message);
    await carregarModelos(); listaModelos(); alertaRapido('Mensagens de aniversário prontas ✓');
  }
  function textoModelo(mod, r) {
    const semana = Math.min(totSem() || 1, (r.semanas_concluidas || 0) + 1);
    return mod.texto
      .replaceAll('{nome}', r.nome.split(' ')[0])
      .replaceAll('{link}', r.convite_token ? linkConvite(r.convite_token) : BASE + 'index.html')
      .replaceAll('{semana}', semana)
      .replaceAll('{igreja}', nomeIgreja || 'nossa igreja')
      .replaceAll('{lider}', eu.nome.split(' ')[0]);
  }

  // 1.87 · Documentos da Secretaria na ficha (SQL 71). Só abre para quem tem acesso à Secretaria; o banco confere.
  async function fichaDocs(id) {
    const el = $('eDocL'); el.innerHTML = BS.esq('mini');
    const [{ data: D, error }] = await Promise.all([sb.rpc('sec_da_pessoa', { p_membro: id }), window.GID_SEC ? 0 : (secArq ||= baixarJs('secretaria.js')).catch(() => { secArq = null; })]);
    if (!el.isConnected) return;
    const G = window.GID_SEC;
    if (error || !G) { el.innerHTML = `<p class="mut">${error && error.code === 'PGRST202' ? 'Disponível depois de rodar o 71_eventos_pagos.sql.' : error ? esc(BS.erroTx(error.message)) : 'Não foi possível carregar agora.'}</p>`; return; }
    const n4 = x => 'Nº ' + String(x.numero).padStart(4, '0') + (x.ano ? '/' + x.ano : ''), dt = d => String(d).split('-').reverse().join('/'), val = x => x.validade ? 'vale até ' + dt(x.validade) : 'sem validade';
    const L = [...(D.carteira ? [['cart', D.carteira, 'Carteirinha de membro', n4(D.carteira) + ' · ' + val(D.carteira)]] : []), ...(D.credencial ? [['cred', D.credencial, 'Credencial de ministro', n4(D.credencial) + ' · ' + val(D.credencial)]] : []),
      ...D.registros.map(x => ['cert', x, G.TIPO[x.tipo][1] + (x.tipo === 'curso' ? ' · ' + x.curso : ''), n4(x) + ' · ' + dt(x.data)]), ...D.cartas.map(x => [x.tipo === 'saida' ? 'carta' : '', x, x.tipo === 'saida' ? 'Carta de transferência' : 'Carta de entrada', n4(x) + ' · ' + dt(x.data) + ' · ' + x.outra_igreja])];
    el.innerHTML = L.map(([k, , t, s], i) => `<div class="ev-d"><span><b>${esc(t)}</b><br><small class="mut">${esc(s)}</small></span>${k ? `<button type="button" class="btn peq" data-dcm="${i}">Imprimir</button>` : ''}</div>`).join('') || '<p class="mut">Nenhum documento emitido.</p>';
    el.querySelectorAll('[data-dcm]').forEach(b => b.onclick = () => { const [k, x] = L[+b.dataset.dcm]; G.imprimir(k, [x], D.igreja); });
  }
  async function acao(tipo, r) {
    if (tipo === 'recado') return irRecado({ pessoa: r.membro_id });
    if (!r) return;
    if (tipo === 'msg') {
      abrirModal(`<h2 style="margin-top:0">💬 Mensagem para ${esc(r.nome)}</h2>
        ${modelos.filter(m => (m.tipo || 'geral') === 'geral').map(m => `<div class="card" style="margin-bottom:10px"><b>${esc(m.titulo)}</b>
          <p style="white-space:pre-wrap;font-size:15px">${esc(textoModelo(m, r))}</p>
          <a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(r.telefone, textoModelo(m, r)))}">Abrir no WhatsApp</a></div>`).join('') || '<p>Nenhuma mensagem cadastrada.</p>'}
        <button class="btn" data-fechar>Fechar</button>`);
    }
    if (tipo === 'copiar') {
      try { await navigator.clipboard.writeText(linkConvite(r.convite_token)); alertaRapido('Link copiado!'); }
      catch (e) { abrirModal(`<h3>Link de convite</h3><input value="${esc(linkConvite(r.convite_token))}" readonly data-sel><p></p><button class="btn" data-fechar>Fechar</button>`); }
    }
    if (tipo === 'novolink') {
      if (souAdmin && r.telefone && await contaAntiga(r)) return;
      const { error } = await sb.rpc('gerar_novo_convite', { p_membro: r.membro_id });
      if (error) return BS.alerta(error.message);
      await carregarMembros(); tabela(); alertaRapido('Novo link gerado. O link anterior não funciona mais.');
    }
    if (tipo === 'senha') {
      const alfa = 'abcdefghjkmnpqrstuvwxyz23456789';
      const nova = Array.from(crypto.getRandomValues(new Uint32Array(8)), x => alfa[x % alfa.length]).join('');
      abrirModal(`<h2 style="margin-top:0">Nova senha para ${esc(r.nome)}</h2>
        <p>Use quando a pessoa esqueceu a senha. A senha atual deixa de funcionar e passa a ser:</p>
        <p style="font-size:26px;font-weight:700;letter-spacing:2px;text-align:center;background:var(--azc);border-radius:12px;padding:12px">${nova}</p>
        <p class="mut">Depois de entrar, a pessoa pode trocar em <b>Conta → Trocar senha</b>.</p><p class="erro" id="pErro"></p>
        <div class="linha-acoes"><button class="btn pri" id="pSim">Confirmar nova senha</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('pSim').onclick = async () => {
        $('pSim').disabled = true;
        const { data, error } = await sb.functions.invoke('admin-redefinir-senha', { body: { membro_id: r.membro_id, nova_senha: nova } });
        let msg = error ? (error.message || 'Erro') : (data && data.error);
        if (error && error.context && error.context.json) { try { msg = (await error.context.json()).error || msg; } catch (e) {} }
        if (msg) { $('pSim').disabled = false; return ($('pErro').textContent = 'Não foi possível: ' + msg); }
        const txt = `Olá, ${r.nome.split(' ')[0]}! Sua nova senha do estudo bíblico é: ${nova}\nEntre em ${BASE}index.html com seu telefone e essa senha. Depois, se quiser, troque em Conta → Trocar senha.`;
        abrirModal(`<h2 style="margin-top:0">✓ Senha alterada</h2><p>Nova senha de ${esc(r.nome)}: <b style="font-size:20px">${nova}</b></p>
          <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(r.telefone, txt))}">💬 Enviar pelo WhatsApp</a><button class="btn" data-fechar>Fechar</button></div>`);
      };
    }
    if (tipo === 'docs') { abrirModal(`<h2 style="margin-top:0">Documentos de ${esc(r.nome)}</h2><div id="eDocL"></div><div class="linha-acoes" style="margin-top:12px"><button type="button" class="btn" data-fechar>Fechar</button></div>`); return fichaDocs(r.membro_id); } // 1.87: a secretaria que não é admin não tem o Editar
    if (tipo === 'editar') {
      // perfis e permissões da pessoa (SQL 35)
      let ac = null;
      if (souAdmin) { let q = await sb.from('membros').select('perfis,perm_tiradas,permissoes,gestor_unidade,perm_dono').eq('id', r.membro_id).maybeSingle();
        if (q.error) q = await sb.from('membros').select('perfis,perm_tiradas,permissoes,gestor_unidade').eq('id', r.membro_id).maybeSingle(); // sem o SQL 36
        ac = q.error ? { erro: q.error.message } : q.data; }
      const eu0 = r.membro_id === eu.id, conhecidas = new Set(PERMS.flatMap(g => g[1].map(x => x[0])));
      const pf = new Set(ac && ac.perfis || []), tir = new Set(ac && ac.perm_tiradas || []), pf0 = new Set(pf);
      const temDono = !!(ac && ac.perm_dono), dono = Object.assign({}, ac && ac.perm_dono || {}); // 1.45: perfil dono de cada extra
      const donoPad = k => k === 'estacionamento' ? '' : MINIST.find(x => pf.has(x)) || '';
      const extra = new Set((ac && ac.permissoes || []).filter(k => conhecidas.has(k))), outras = (ac && ac.permissoes || []).filter(k => !conhecidas.has(k));
      const doPad = k => [...pf].some(x => (PADRAO[x] || []).includes(k));
      const tem = k => (pf.has('admin') && k !== 'cuidado_pastoral') || extra.has(k) || (doPad(k) && !tir.has(k));
      const selU = (id, rot, atual, toda) => multiUnid() ? `<label for="${id}">${rot}</label><select id="${id}">${toda ? '<option value="">Na igreja toda</option>' : ''}${unidades.filter(u => u.ativo || u.id === atual).map(u => `<option value="${u.id}" ${atual === u.id ? 'selected' : ''}>${toda ? 'Só na ' : ''}${esc(u.nome)}</option>`).join('')}</select>` : '';
      const blocoPerfis = !souAdmin ? '' : !ac || ac.erro ? `<p class="erro">Perfis e permissões: rode o supabase/35_perfis_permissoes.sql. ${esc(ac && ac.erro || '')}</p>` : `
        <label style="margin-top:12px">Perfis <span class="mut" style="font-weight:400">(marque todos que a pessoa exerce)</span></label>
        <div class="perfis-f" id="ePf"></div><div id="eKidsN"></div><div id="eSobra"></div><div id="eMin"></div>
        ${eu0 ? '<p class="mut">Você não pode mudar o seu próprio perfil. Peça a outro administrador.</p>' : ''}
        <div id="ePasU">${selU('ePU', 'Pastor da unidade', ac.gestor_unidade || r.unidade_id, false)}</div>
        <div id="eGestW">${selU('eGest', 'Onde as permissões valem', ac.gestor_unidade, true)}</div>
        <div class="linha-acoes" style="margin-top:12px"><button type="button" class="btn" id="ePermBt">🔑 Permissões <span class="tag pm-n" id="ePermN"></span></button></div>
        <div id="ePermBox" class="oculto"><p class="mut" style="margin:6px 0 0">Cada perfil já marca o seu padrão (<span class="tag pm-p">padrão</span>). Você pode tirar ou acrescentar (<span class="tag pm-x">extra</span>). Admin tem tudo, menos o cuidado pastoral, que é sempre por marcação.</p><div id="ePermL"></div></div>
        <p class="nota-pf">💡 Cada permissão extra pertence a um perfil. Desmarcou o perfil (a pessoa saiu do ministério)? Sai tudo dele na hora. Ao salvar, você escolhe quem assume células, liderados, discipulados, unidade ou o Kids.</p>`;
      abrirModal(`<h2 style="margin-top:0">Editar membro</h2>
        <label>Nome</label><input id="eNome" value="${esc(r.nome)}" maxlength="120">
        <label>Telefone</label><input id="eTel" value="${esc(telefoneFormatado(r.telefone))}" ${r.ativado ? 'disabled' : ''}>
        ${r.ativado ? '<p class="mut">O telefone é o login da pessoa e não pode ser alterado depois do primeiro acesso.</p>' : ''}
        ${multiUnid() ? `<label>Unidade</label><select id="eUni">${unidades.map(u => `<option value="${u.id}" ${r.unidade_id === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select><p class="mut" style="font-size:13px;margin:2px 0 0">Ao entrar numa célula, a pessoa passa para a unidade da célula.</p>` : ''}
        <label>Célula</label><select id="eCel"><option value="">— sem célula —</option></select>
        <label>Líder responsável</label><select id="eLider"><option value="">— nenhum —</option>${membros.filter(x => (x.papel === 'lider' || x.papel === 'admin') && x.membro_id !== r.membro_id).map(x => `<option value="${x.membro_id}" ${r.lider_id === x.membro_id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
        ${blocoPerfis}
        ${cargos.some(c => c.ativo) ? `<label style="margin-top:12px">Cargo na igreja</label><div class="perms" id="eCargos">${cargos.filter(c => c.ativo || cargosDe(r.membro_id).includes(c)).map(c => `<label class="perm"><input type="checkbox" value="${c.id}" ${cargosDe(r.membro_id).includes(c) ? 'checked' : ''}><span><b>${esc(c.nome)}</b></span></label>`).join('')}</div><p class="mut" style="font-size:13px;margin:2px 0 0">O cargo é o título na igreja. O que a pessoa pode fazer no sistema são os Perfis e as Permissões acima.</p>` : ''}
        <div id="eTroca"></div><p class="erro" id="eErro"></p>
        <div class="linha-acoes"><button class="btn pri" id="eSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>
        ${secPode() ? '<details style="margin-top:14px" id="eDocs"><summary><b>Documentos</b></summary><div id="eDocL" style="margin-top:8px"></div></details>' : ''}
        <details style="margin-top:14px"><summary><b>🕘 Histórico</b></summary><div id="eHist" class="mut" style="margin-top:8px">Carregando…</div></details>`);
      if ($('eDocs')) $('eDocs').ontoggle = () => { if ($('eDocs').open && !$('eDocL').innerHTML) fichaDocs(r.membro_id); }; // 1.87
      sb.rpc('historico_membro', { p_membro: r.membro_id }).then(({ data: h, error: eh }) => { const el = $('eHist'); if (!el) return;
        el.innerHTML = eh ? 'Disponível depois de rodar o 20_unidades.sql.' : (h || []).map(x => `<div style="padding:4px 0;border-bottom:1px solid var(--lin)">${esc(new Date(x.em).toLocaleDateString('pt-BR'))} · ${esc(x.texto)}${x.por ? ' <span style="font-size:12px">(por ' + esc(x.por.split(' ')[0]) + ')</span>' : ''}</div>`).join('') || 'Sem registros.'; });
      const pintarPf = () => {
        if (!$('ePf')) return; const adm = pf.has('admin');
        $('ePf').innerHTML = `<label class="pf fixo on"><input type="checkbox" checked disabled><span><b>👤 Membro</b><small>Base de todos: estudo, Bíblia, igreja.</small></span></label>` + PERFIS.map(([k, t, d]) => `<label class="pf ${pf.has(k) ? 'on' : ''} ${eu0 ? 'fixo' : ''}"><input type="checkbox" data-pf="${k}" ${pf.has(k) ? 'checked' : ''} ${eu0 ? 'disabled' : ''}><span><b>${k === 'presidente' ? '👑 ' + esc(nomePres) : t}</b><small>${esc(d)}</small></span></label>`).join('');
        const kl = extra.has('infantil') || (doPad('infantil') && !tir.has('infantil'));
        $('eKidsN').innerHTML = pf.has('kids') && !adm ? `<div class="kids-n"><span class="mut">No Kids, a pessoa é:</span>
          <label><input type="radio" name="eKn" value="v" ${kl ? '' : 'checked'}> <b>Voluntário</b> <small>leitor de QR e chamar responsável</small></label>
          <label><input type="radio" name="eKn" value="l" ${kl ? 'checked' : ''}> <b>Líder do Kids</b> <small>+ painel, crianças, turmas e cronograma</small></label></div>` : '';
        $('eKidsN').querySelectorAll('[name=eKn]').forEach(i => i.onchange = () => { if (i.value === 'l') { tir.delete('infantil'); extra.add('infantil'); dono.infantil = 'kids'; } else { extra.delete('infantil'); delete dono.infantil; } pintarPf(); });
        $('ePasU').classList.toggle('oculto', !pf.has('pastor') || adm); $('eGestW').classList.toggle('oculto', pf.has('pastor') || pf.has('presidente') || adm);
        const sobra = adm || ['lider', 'pastor', 'presidente'].some(x => pf.has(x)) ? [] : ['membros', 'celulas', 'discipulado'].filter(k => extra.has(k));
        $('eSobra').innerHTML = sobra.length ? `<div class="nota-pf sobra">⚠️ Sobrou acesso de líder: <b>${sobra.map(nomePerm).join(', ')}</b>. <button type="button" class="btn peq" id="eSobraT">Tirar</button></div>` : '';
        if ($('eSobraT')) $('eSobraT').onclick = () => { sobra.forEach(k => { extra.delete(k); delete dono[k]; }); pintarPf(); };
        $('ePermL').innerHTML = PERMS.map(([g, l]) => `<div class="pm-g"><h4>${esc(g)}</h4>${l.map(([k, t, d]) => { const on = tem(k), trava = adm && k !== 'cuidado_pastoral';
          const tg = trava ? '<span class="tag pm-a">admin</span>' : on ? (extra.has(k) ? '<span class="tag pm-x">extra</span>' : '<span class="tag pm-p">padrão</span>') : '';
          const ms = MINIST.filter(x => pf.has(x)), sel = temDono && extra.has(k) && !trava ? `<select class="pm-dono" data-dono="${k}" title="A quem esta permissão pertence">${ms.map(x => `<option value="${x}" ${dono[k] === x ? 'selected' : ''}>do ${esc(NOME_PERFIL[x])}</option>`).join('')}<option value="" ${ms.includes(dono[k]) ? '' : 'selected'}>avulsa (sem ministério)</option></select>` : '';
          return `<div class="pm-w"><label class="pm"><input type="checkbox" data-pm="${k}" ${on ? 'checked' : ''} ${trava ? 'disabled' : ''}><span><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ''}</span>${tg}</label>${sel}</div>`; }).join('')}</div>`).join('');
        const n = PERMS.flatMap(x => x[1]).filter(([k]) => tem(k)).length; $('ePermN').textContent = adm ? 'todas' : n;
        $('ePf').querySelectorAll('[data-pf]').forEach(i => i.onchange = () => { const k = i.dataset.pf; i.checked ? pf.add(k) : pf.delete(k);
          if (!i.checked) { [...extra].forEach(x => { if (dono[x] === k) { extra.delete(x); delete dono[x]; } }); // 1.45: desmarcou = sai tudo do perfil
            (PADRAO[k] || []).forEach(x => tir.delete(x)); if (k === 'kids') { extra.delete('infantil'); delete dono.infantil; } }
          pintarPf(); });
        $('ePermL').querySelectorAll('[data-pm]').forEach(i => i.onchange = () => { const k = i.dataset.pm;
          if (i.checked) { tir.delete(k); if (!doPad(k)) { extra.add(k); if (!(k in dono)) dono[k] = donoPad(k); } } else { extra.delete(k); delete dono[k]; if (doPad(k)) tir.add(k); } pintarPf(); });
        $('ePermL').querySelectorAll('[data-dono]').forEach(x => x.onchange = () => { dono[x.dataset.dono] = x.value; });
      };
      pintarPf(); if ($('ePermBt')) $('ePermBt').onclick = () => $('ePermBox').classList.toggle('oculto');
      // 1.78 · cada ministério criado em Administração → Ministérios ganha os cartões Líder e Voluntário
      let minF = null; const minQ = new Map(), minP = x => minQ.has(x.id) ? minQ.get(x.id) : x.papel || null;
      const pintarMin = () => { const bx = $('eMin'); if (!bx || !minF || !minF.length) { if (bx) bx.innerHTML = ''; return; }
        const nm = x => x.nome.replace(/^Minist[eé]rio (de |da |do )?/i, '');
        bx.innerHTML = `<label style="margin-top:12px">Ministérios <span class="mut" style="font-weight:400">(criados em Administração → Ministérios)</span></label><div class="perfis-f mn-pfs">${minF.map(x => [['lider', 'Líder', 'Vê o painel do ministério e cuida da equipe.'], ['voluntario', 'Voluntário', 'Vê os ensaios no app e confirma presença.']].map(([k, t, d]) =>
          `<label class="pf ${minP(x) === k ? 'on' : ''} ${eu0 ? 'fixo' : ''}"><input type="checkbox" data-mnp="${x.id}" data-k="${k}" ${minP(x) === k ? 'checked' : ''} ${eu0 ? 'disabled' : ''}><span><b>${t} ${/^(arte|dança|danca|música|musica|recepção|recepcao|intercessão|intercessao|mídia|midia)/i.test(nm(x)) ? 'da' : 'do'} ${esc(nm(x))}</b><small>${d}</small></span></label>`).join('')).join('')}</div>`;
        bx.querySelectorAll('[data-mnp]').forEach(i => i.onchange = () => { const x = minF.find(y => y.id === i.dataset.mnp); minQ.set(x.id, i.checked ? i.dataset.k : null); if (minQ.get(x.id) === (x.papel || null)) minQ.delete(x.id); pintarMin(); }); };
      if (souAdmin && !recursosOff.includes('ministerios')) sb.rpc('min_equipe_de', { p_membro: r.membro_id }).then(({ data, error }) => { if (!error) { minF = data || []; pintarMin(); } });
      sb.from('celulas').select('id,nome').order('nome').then(({ data }) => { if ($('eCel')) $('eCel').insertAdjacentHTML('beforeend', (data || []).map(c => `<option value="${c.id}" ${r.celula_id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')); });
      let trans = null; // 1.45: o que cada perfil desmarcado deixa (células, liderados, unidade, Kids, pedidos)
      const RS = { lider: 'Líder', pastor: 'Pastor', presidente: nomePres, kids: 'Kids', midia: 'Mídia' };
      $('eSalvar').onclick = async () => {
        const fora = souAdmin && ac && !ac.erro && !eu0 ? [...pf0].filter(k => !pf.has(k) && MINIST.includes(k)) : [];
        if (fora.length && $('eCargos')) { const cg = cargos.filter(c => [...document.querySelectorAll('#eCargos input:checked')].some(x => x.value === c.id) && (c.funcoes || []).some(f => fora.includes(f)));
          if (cg.length) return ($('eErro').textContent = `O cargo "${cg[0].nome}" ainda dá esse acesso. Desmarque o cargo também.`); }
        if (fora.length && !trans) {
          const rs = await Promise.all(fora.map(k => sb.rpc('ministerio_resumo', { p_membro: r.membro_id, p_perfil: k })));
          trans = {};
          if (!rs.some(x => x.error)) { // sem o SQL 36: só tira o perfil
            fora.forEach((k, i) => { const x = rs[i].data || {}, it = [];
              if ((x.celulas || []).length) it.push(x.celulas.length === 1 ? 'a célula ' + x.celulas[0].nome : x.celulas.length + ' células');
              if (x.liderados) it.push(x.liderados + ' liderado(s)'); if (x.discipulados) it.push(x.discipulados + ' discipulado(s)');
              if (x.unidade) it.push('a unidade ' + x.unidade); if (x.infantil) it.push('a gestão do Infantil');
              trans[k] = { it, obrig: k === 'lider' && it.length > 0, ped: x.pedidos || 0 }; });
            const mostrar = fora.filter(k => trans[k].it.length || trans[k].ped);
            if (mostrar.length) {
              const ops = membros.filter(x => x.membro_id !== r.membro_id).sort((a, b) => a.nome.localeCompare(b.nome)).map(x => `<option value="${x.membro_id}">${esc(x.nome)}</option>`).join('');
              $('eTroca').innerHTML = `<div class="card troca-m"><b>Antes de tirar: quem assume?</b>${mostrar.map(k => `<label for="eTr_${k}">${esc(RS[k])}${trans[k].it.length ? ': ' + esc(trans[k].it.join(', ')) : ''}</label>
                <select id="eTr_${k}"><option value="">${trans[k].obrig ? '— escolher —' : 'Ninguém (só tirar)'}</option>${ops}</select>
                ${trans[k].ped ? `<p class="mut troca-ped">🔒 ${trans[k].ped} pedido(s) protegido(s) só ${esc(r.nome.split(' ')[0])} consegue abrir. Peça para transferir no app dele(a): <b>Pedidos protegidos → Transferir meus pedidos</b>.</p>
                  <label class="perm"><input type="checkbox" id="eTrAg_${k}"><span><b>Tirar agora mesmo assim</b><small>Quem fez esses pedidos recebe um aviso para enviar de novo.</small></span></label>` : ''}`).join('')}</div>`;
              return ($('eErro').textContent = 'Confira quem assume e toque em Salvar de novo.'); } }
        }
        for (const k of fora) { const t = trans && trans[k]; if (!t) continue;
          if (t.obrig && !($('eTr_' + k) || {}).value) return ($('eErro').textContent = `Escolha quem assume ${t.it.join(', ')}.`);
          if (t.ped && !(($('eTrAg_' + k) || {}).checked)) return ($('eErro').textContent = `Antes de tirar o perfil ${RS[k]}, peça a transferência dos pedidos protegidos ou marque "Tirar agora mesmo assim".`); }
        // passa e tira no banco (tudo ou nada por perfil)
        for (const k of fora) { const t = trans && trans[k]; if (!t || !(t.it.length || t.ped)) continue;
          const { error: et } = await sb.rpc('transferir_ministerio', { p_de: r.membro_id, p_perfil: k, p_para: ($('eTr_' + k) || {}).value || null });
          if (et) return ($('eErro').textContent = `Não foi possível passar o perfil ${RS[k]}: ${et.message}`);
          t.it = []; t.ped = 0; }
        const upd = { nome: $('eNome').value.trim(), lider_id: $('eLider').value || null };
        const novaCel = $('eCel').value || null, mudouCel = novaCel !== (r.celula_id || null);
        if (mudouCel) upd.celula_id = novaCel;
        if (souAdmin && ac && !ac.erro) {
          if (!eu0) { upd.perfis = [...pf]; upd.papel = pf.has('admin') ? 'admin' : pf.has('lider') ? 'lider' : 'membro'; } // papel junto: os gatilhos antigos olham a coluna
          const pads = new Set([...pf].flatMap(x => PADRAO[x] || []));
          upd.permissoes = [...extra, ...outras.filter(k => !fora.includes(k))]; upd.perm_tiradas = [...tir].filter(k => pads.has(k));
          if (temDono) upd.perm_dono = Object.fromEntries([...extra].map(k => [k, MINIST.includes(dono[k]) && pf.has(dono[k]) ? dono[k] : '']));
          if (multiUnid()) upd.gestor_unidade = pf.has('admin') ? null : pf.has('pastor') ? ($('ePU') ? $('ePU').value || null : null) : ($('eGest') ? $('eGest').value || null : null);
          if (pf.has('pastor') && !pf.has('admin') && multiUnid() && !upd.gestor_unidade) return ($('eErro').textContent = 'Escolha a unidade do pastor.');
          if ((!pf.size && !extra.size) || (pf.has('presidente') && !pf.has('pastor'))) upd.gestor_unidade = null; // sem perfil/extra, ou presidente (igreja toda)
        }
        if ($('eUni') && !novaCel && $('eUni').value !== r.unidade_id) upd.unidade_id = $('eUni').value;
        if (!r.ativado) { const v = $('eTel').value.trim(), t = telefoneLimpo(v); if (v && !t) return ($('eErro').textContent = 'Telefone inválido. Use DDD + número, ou deixe em branco.'); if (t !== (r.telefone || null)) upd.telefone = t; }
        if (mudouCel && r.celula_id && novaCel && !await BS.confirmar(`Mover ${r.nome.split(' ')[0]} para a nova célula?`, { p: `Hoje está na ${r.celula_nome || 'outra célula'}.`, sim: 'Mover', ic: 'users' })) return;
        const minSai = minF ? [...minQ].filter(([id, pp]) => { const x = minF.find(y => y.id === id); return x && x.papel === 'lider' && pp !== 'lider' && Number(x.n_lideres) <= 1; }).map(([id]) => minF.find(y => y.id === id).nome) : [];
        if (minSai.length && !await BS.confirmar(`${minSai.join(', ')} vai ficar sem líder`, { p: 'Ninguém vai ver o painel do ministério até você apontar outro líder.', sim: 'Salvar assim', ic: 'users' })) return;
        const { error } = await sb.from('membros').update(upd).eq('id', r.membro_id);
        if (error) return ($('eErro').textContent = /duplicate|unique/i.test(error.message) ? 'Este telefone já está cadastrado.' : error.message);
        if (minQ.size) { const { error: em } = await sb.rpc('min_equipe_definir', { p_membro: r.membro_id, p_itens: [...minQ].map(([m, papel]) => ({ m, papel })) });
          if (em) return ($('eErro').textContent = 'Dados salvos, mas o ministério não: ' + em.message); }
        if ($('eCargos')) { const quer = new Set([...document.querySelectorAll('#eCargos input:checked')].map(x => x.value)), tem = new Set(cargosDe(r.membro_id).map(c => c.id));
          const add = [...quer].filter(id => !tem.has(id)), del = [...tem].filter(id => !quer.has(id));
          const e1 = add.length ? (await sb.from('membro_cargos').insert(add.map(cargo_id => ({ membro_id: r.membro_id, cargo_id, igreja_id: eu.igreja_id })))).error : null;
          const e2 = del.length ? (await sb.from('membro_cargos').delete().eq('membro_id', r.membro_id).in('cargo_id', del)).error : null;
          if (e1 || e2) return ($('eErro').textContent = 'Dados salvos, mas o cargo não: ' + (e1 || e2).message); await carregarCargos(); }
        fecharModal(); await carregarMembros(); render();
      };
    }
    if (tipo === 'remover') { // 1.77.1: inativar (o histórico fica; dá para reativar)
      const pn = r.nome.split(' ')[0];
      if ((r.perfis || []).length) return BS.avisar(`Antes, tire os perfis de ${pn}`, { p: 'Abra Editar, desmarque os perfis e salve: o sistema pergunta quem assume as células, os liderados e o resto. Depois volte e inative.' });
      const x = await BS.janela({ t: `Inativar ${r.nome}?`, ic: 'users', sim: 'Inativar',
        p: 'A pessoa perde o acesso na hora, sai da célula, dos cargos, dos departamentos e das escalas futuras. Presenças, leitura e contribuições ficam guardadas. Para trazer de volta: Membros → Inativos → Reativar.',
        campos: [{ l: 'Motivo (opcional, só os administradores veem)', max: 200 }] });
      if (!x) return;
      const { error } = await sb.rpc('membro_inativar', { p_membro: r.membro_id, p_motivo: x[0] || null });
      if (error) return BS.alerta(/membro_inativar|function/i.test(error.message) ? 'Rode o SQL 61 no Supabase.' : error.message);
      await carregarMembros(); render(); BS.aviso(`${pn} foi inativado(a).`, { d: 'Está em Membros → Inativos.' });
    }
  }

  // ---------- 1.77.1 · inativos: lista, reativar e conta antiga (SQL 61) ----------
  async function tabelaInativos() {
    const t = $('tabela'); t.innerHTML = BS.esq('lista');
    const { data, error } = await sb.rpc('membros_inativos');
    if (filtro.tipo !== 'inativos' || !$('tabela')) return;
    if (error) { t.innerHTML = `<p class="erro">${esc(/membros_inativos|function/i.test(error.message) ? 'Rode o SQL 61 no Supabase.' : BS.erroTx(error.message))}</p>`; return; }
    const qt = filtro.q.toLowerCase(), q = qt.replace(/\D/g, '');
    const rows = (data || []).filter(r => !qt || r.nome.toLowerCase().includes(qt) || (q && (r.telefone || '').includes(q)));
    if (!rows.length) { t.innerHTML = `<p class="mut">${qt ? 'Ninguém inativo com essa busca.' : 'Nenhuma pessoa inativa.'}</p>`; return; }
    t.innerHTML = `<div class="scroll"><table class="adm"><thead><tr><th>Nome</th><th>Inativo desde</th><th>Motivo</th><th>Ações</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td data-l="Nome"><b>${esc(r.nome)}</b> <span class="pill">Inativo</span>${r.unidade && multiUnid() ? `<br><span class="mut" style="font-size:12px">⛪ ${esc(r.unidade)}</span>` : ''}<br><span class="mut">${esc(telefoneFormatado(r.telefone))}</span></td>
        <td data-l="Desde">${new Date(r.inativo_em).toLocaleDateString('pt-BR')}${r.por ? `<br><span class="mut" style="font-size:12px">por ${esc(r.por)}</span>` : ''}</td>
        <td data-l="Motivo">${r.motivo ? esc(r.motivo) : '<span class="mut">—</span>'}</td>
        <td><div class="linha-acoes"><button class="btn pri peq" data-reat="${r.id}">Reativar</button></div></td></tr>`).join('')}</tbody></table></div>`;
    t.querySelectorAll('[data-reat]').forEach(b => b.onclick = () => reativar(rows.find(r => r.id === b.dataset.reat)));
  }
  async function reativar(r, depois) {
    if (!r) return;
    const pn = r.nome.split(' ')[0];
    if (!await BS.confirmar(`Reativar ${r.nome}?`, { ic: 'users', sim: 'Reativar',
      p: (r.conta ? 'O acesso volta com o mesmo telefone e a mesma senha. Em seguida você pode mandar uma senha nova pelo WhatsApp.' : 'Um convite novo é gerado para você mandar pelo WhatsApp.') + ' A pessoa volta sem célula e sem perfis: ajuste em Editar.' })) return;
    const { data: x, error } = await sb.rpc('membro_reativar', { p_membro: r.id });
    if (error) return BS.alerta(error.message);
    await carregarMembros();
    if (depois) depois(); else if (aba === 'membros') { filtro.tipo = 'todos'; render(); }
    const m = membros.find(z => z.membro_id === r.id) || { membro_id: r.id, nome: r.nome, telefone: r.telefone, convite_token: x.token };
    if (x.conta) return voltouComConta(m);
    if (!x.token || !m.telefone) return BS.aviso(`${pn} foi reativado(a).`);
    if (!m.convite_token) m.convite_token = x.token;
    const conv = modelos.find(y => (y.tipo || 'geral') === 'geral' && y.texto.includes('{link}')) || { texto: MODELOS_PADRAO[0][1] };
    abrirModal(`<h2 style="margin-top:0">✓ ${esc(r.nome)} voltou</h2><p>Agora mande o convite novo. O link antigo não vale mais.</p>
      <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(m.telefone, textoModelo(conv, m)))}">Enviar convite pelo WhatsApp</a><button class="btn" id="reCp">Copiar link</button><button class="btn" data-fechar>Fechar</button></div>`);
    $('reCp').onclick = () => acao('copiar', m);
  }
  function voltouComConta(m) {
    const pn = m.nome.split(' ')[0], txt = `Olá, ${pn}! Seu acesso ao app da igreja voltou. Entre em ${BASE}index.html com seu telefone e a sua senha de antes. Se não lembrar, me avise que eu mando uma nova.`;
    abrirModal(`<h2 style="margin-top:0">✓ ${esc(m.nome)} voltou</h2><p>O acesso é o mesmo de antes: telefone e senha. Se ${esc(pn)} não lembrar a senha, gere uma nova e mande pelo WhatsApp.</p>
      <div class="linha-acoes"><button class="btn pri" id="vcSenha">Gerar nova senha e mandar</button><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(m.telefone, txt))}">Avisar sem trocar a senha</a><button class="btn" data-fechar>Fechar</button></div>`);
    $('vcSenha').onclick = () => acao('senha', m);
  }
  // Excluído antes da 1.77.1 e cadastrado de novo: o telefone ainda tem a conta antiga, e o convite não funciona
  async function contaAntiga(r) {
    const { data: st, error } = await sb.rpc('membro_ligar_conta', { p_membro: r.membro_id, p_confirmo: false });
    if (error || st !== 'tem_conta') return false;
    const pn = r.nome.split(' ')[0];
    if (!await BS.confirmar(`${pn} já usou o app antes?`, { ic: 'users', sim: 'É a mesma pessoa', nao: 'Não é a mesma',
      p: 'Este telefone já tem uma conta de acesso, de um cadastro que foi excluído. Por isso o convite não funciona. Se for a mesma pessoa, a conta volta (com a leitura e as anotações dela) e você manda uma senha nova.' })) {
      BS.avisar('O convite não vai funcionar para este número', { p: 'Existe uma conta antiga com este telefone. Peça ao suporte do Gideão para liberar o número.' });
      return true;
    }
    const { data: l2, error: e2 } = await sb.rpc('membro_ligar_conta', { p_membro: r.membro_id, p_confirmo: true });
    if (e2) { BS.alerta(e2.message); return true; }
    if (l2 !== 'ligado') return false;
    await carregarMembros(); if (aba === 'membros') tabela();
    acao('senha', membros.find(z => z.membro_id === r.membro_id) || r);
    return true;
  }

  // ---------- 1.76 · importar membros por planilha (assets/importar.js, baixado só aqui) ----------
  let impArq = null;
  async function abrirImport() {
    if (!window.GID_IMP) {
      try { await (impArq ||= baixarJs('importar.js')); } catch (e) { impArq = null; return BS.alerta('Não foi possível abrir a importação. Confira a internet.'); }
    }
    window.GID_IMP.abrir({ sb, esc, abrirModal, fecharModal, unidades, multi: multiUnid(), souAdmin,
      depois: async () => { await carregarMembros(); if (aba === 'membros') render(); else if (aba === 'inicio' && $('implIni')) implCard(); },
      irConvites: () => { filtro.tipo = 'pendentes'; irAba('membros', aba === 'membros'); } });
  }

  // ---------- 1.76 · implantação da igreja (checklist do admin; SQL 58) ----------
  let implSt = null;
  function implItens(st) {
    const off = st.off || [], pct = st.com_tel ? Math.round(st.ativados * 100 / st.com_tel) : 0, pres = st.nome_presidente || 'Pastor presidente';
    return [
      { k: 'dados', ic: 'church', t: 'Dados da igreja', s: 'Nome, cidade e logo que os membros veem no app', ok: st.logo && st.cidade, aba: 'igreja' },
      { k: 'presidente', ic: 'crown', t: `Liderança maior (${pres})`, s: st.presidente ? 'Já marcado na ficha da pessoa' : `Abra a ficha da pessoa e marque o perfil ${pres}`, ok: st.presidente, aba: 'membros', na: 1 },
      { k: 'unidades', ic: 'building', t: 'Congregações', s: st.unidades > 1 ? `${st.unidades} unidades cadastradas` : 'Cadastre as congregações, se a igreja tiver', ok: st.unidades > 1, aba: 'igreja', na: 1 },
      { k: 'celulas', ic: 'users', t: 'Células e líderes', s: st.celulas ? `${st.celulas} célula(s)${st.cel_sem_lider ? `, ${st.cel_sem_lider} sem líder` : ', todas com líder'}` : 'Crie as células e escolha os líderes', ok: st.celulas > 0 && !st.cel_sem_lider, aba: 'celulas', na: 1, off: 'celulas' },
      { k: 'membros', ic: 'userplus', t: 'Membros', s: `${st.membros} cadastrado(s). Dá para importar a planilha da igreja de uma vez`, ok: st.membros >= 10, imp: 1 },
      { k: 'convites', ic: 'mail', t: 'Convites', s: st.com_tel ? `${st.ativados} de ${st.com_tel} já entraram no app (${pct}%)` : 'Mande o link de convite pelo WhatsApp', ok: st.com_tel > 1 && pct >= 50, conv: 1 },
      { k: 'agenda', ic: 'cal', t: 'Agenda', s: 'Cultos e eventos que os membros veem no app', ok: st.agenda, aba: 'agenda', na: 1 },
      { k: 'pix', ic: 'wallet', t: 'PIX da igreja', s: 'A chave aparece em Minhas contribuições', ok: st.pix, aba: 'igreja', na: 1, op: 1 },
      { k: 'kids', ic: 'baby', t: 'Ministério Infantil', s: 'Turmas e equipe do Kids', ok: st.kids, aba: 'infantil', na: 1, op: 1, off: 'infantil' },
      { k: 'escala', ic: 'calclock', t: 'Escala de serviço', s: 'Departamentos, funções e cultos fixos', ok: st.escala, aba: 'escala', na: 1, op: 1 },
      implFinItem(st)
    ].filter(x => !(x.off && off.includes(x.off)) && !(['agenda', 'pix', 'kids', 'escala', 'fin'].includes(x.k) && (st[x.k] === undefined || st[x.k] === null)))
     .map(x => ({ ...x, ok: !!x.ok, na: x.na ? 1 : 0, nao: !x.ok && ((st.cfg && st.cfg.na) || []).includes(x.k) }));
  }
  // 1.81 · Financeiro em 5 passos com a contadora (SQL 65; sem ele, st.fin é true/false como no 58)
  function implFinPassos(F) {
    const dt = x => x ? new Date(x + (x.length === 10 ? 'T12:00' : '')).toLocaleDateString('pt-BR') : '';
    return [
      { k: 'plano', t: 'Plano de contas conferido com a contadora', s: F.plano ? 'Marcado em ' + dt(F.plano.em) : 'Mostre o plano (Financeiro → Cadastros → Plano de contas) e ajuste o que ela pedir', ok: !!F.plano, man: 1 },
      { k: 'formato', t: 'Formato do arquivo para a contadora', s: F.formato ? F.formato.v : 'Pergunte qual formato de arquivo o sistema dela aceita e anote aqui', ok: !!F.formato, txt: 1 },
      { k: 'corte', t: 'Data de corte definida', s: F.corte ? 'Desde ' + dt(F.corte) : 'Escolha a data em que o Financeiro começa', ok: !!F.corte, auto: 1 },
      { k: 'saldos', t: 'Saldos iniciais lançados', s: F.saldos ? 'Lançado em Caixas e bancos → Saldo inicial' : F.sem_saldo ? 'Marcado: a igreja começou sem saldo' : 'Financeiro → Cadastros → Caixas e bancos → Saldo inicial', ok: !!(F.saldos || F.sem_saldo), auto: 1, sem: !F.saldos },
      { k: 'paralelo', t: '1º mês conferido com a contadora', s: F.paralelo ? 'Marcado em ' + dt(F.paralelo.em) : 'Use o Financeiro junto com o controle atual por 1 mês e confira com ela', ok: !!F.paralelo, man: 1 }
    ];
  }
  function implFinItem(st) {
    const F = st.fin && typeof st.fin === 'object' ? st.fin : null, base = { k: 'fin', ic: 'fin', t: 'Financeiro', aba: 'fin', na: 1, op: 1, off: 'financeiro' };
    if (!F) return { ...base, s: 'Data de corte, plano de contas, caixa e banco', ok: st.fin };
    if (!F.iniciado) return { ...base, s: 'Comece pela data de corte; depois são 5 passos com a contadora', ok: false, finP: [] };
    const P = implFinPassos(F), n = P.filter(x => x.ok).length;
    return { ...base, s: F.ok ? 'Os 5 passos com a contadora estão feitos' : `${n} de 5 passos com a contadora · fica "em teste" até completar`, ok: F.ok, finP: P };
  }
  async function implFinMarcar(k, v) {
    const { data, error } = await sb.rpc('implantacao_fin', { p_passo: k, p_valor: v });
    if (error) { BS.alerta(error.message); return false; }
    const era = finTeste; finTeste = !!(data && data.iniciado && !data.ok);
    await implLer(); implLista(); if ($('implIni')) implCard(); if ($('igImplBox')) implIgreja();
    if (era !== finTeste) { render(); BS.aviso(finTeste ? 'Financeiro voltou a ficar "em teste".' : 'Financeiro pronto: saiu do "em teste".'); }
    return true;
  }
  const implConta = L => ({ feitos: L.filter(x => x.ok || x.nao).length, total: L.length });
  async function implLer() { const { data, error } = await sb.rpc('implantacao_status'); implSt = error ? null : data; return implSt; }
  function implIr(x) {
    fecharModal();
    if (x.imp) return abrirImport();
    if (x.conv) { filtro.tipo = 'pendentes'; return irAba('membros', aba === 'membros'); }
    irAba(x.aba, aba === x.aba);
  }
  async function implSalvar(na, oculto) {
    const { error } = await sb.rpc('implantacao_salvar', { p_na: na, p_oculto: oculto });
    if (error) { BS.alerta(error.message); return false; }
    await implLer(); return true;
  }
  const implRing = (f, t) => `<span class="impl-ring" style="--p:${t ? Math.round(f * 100 / t) : 0}"><b>${f}/${t}</b></span>`;
  async function implCard() {
    const box = $('implIni'); if (!box) return;
    const st = await implLer(); if (!st || !box.isConnected) return;
    const L = implItens(st), { feitos, total } = implConta(L), prox = L.find(x => !x.ok && !x.nao && !x.op) || L.find(x => !x.ok && !x.nao);
    if ((st.cfg && st.cfg.oculto) || !prox) { box.innerHTML = ''; return; }
    box.innerHTML = `<section class="card impl-card">${implRing(feitos, total)}<div class="impl-tx"><h2>Implantação da igreja</h2>
        <p><span class="mut">Próximo passo:</span> <b>${esc(prox.t)}</b> <span class="mut">· ${esc(prox.s)}</span></p></div>
      <div class="impl-bts"><button class="btn pri peq" id="implGo">Fazer agora</button><button class="btn peq" id="implVer">Ver tudo</button><button class="btn peq" id="implEsc" title="Esconder este cartão">Esconder</button></div></section>`;
    $('implGo').onclick = () => implIr(prox);
    $('implVer').onclick = () => implLista();
    $('implEsc').onclick = async () => { if (await BS.confirmar('Esconder a implantação do Início?', { p: 'Você abre de novo em Igreja → Implantação da igreja.', sim: 'Esconder', ic: 'eye' }) && await implSalvar((st.cfg && st.cfg.na) || [], true)) implCard(); };
  }
  async function implLista() {
    const st = implSt || await implLer(); if (!st) return BS.alerta('Rode o arquivo supabase/58_importar_implantacao.sql no Supabase.');
    const L = implItens(st), { feitos, total } = implConta(L), na = (st.cfg && st.cfg.na) || [], oculto = !!(st.cfg && st.cfg.oculto);
    const item = x => `<li class="impl-it ${x.ok ? 'ok' : x.nao ? 'na' : ''}"><span class="impl-ck"><span class="tt-ic" data-i="${x.ok ? 'check' : x.ic}"></span></span>
      <span class="impl-c"><b>${esc(x.t)}</b><small>${x.nao ? 'Marcado como "não se aplica"' : esc(x.s)}</small></span>
      <span class="impl-a">${!x.ok && !x.nao ? `<button class="btn pri peq" data-igo="${x.k}">Fazer agora</button>` : ''}${x.na && !x.ok ? `<button class="btn peq" data-ina="${x.k}">${x.nao ? 'Desfazer' : 'Não se aplica'}</button>` : ''}${x.ok && (x.imp || x.conv) ? `<button class="btn peq" data-igo="${x.k}">Abrir</button>` : ''}</span></li>${x.finP && x.finP.length && !x.nao ? implFinHtml(x.finP) : ''}`;
    function implFinHtml(P) {
      return `<li class="impl-fin"><ol>${P.map(p => `<li class="${p.ok ? 'ok' : ''}"><span class="impl-ck">${p.ok ? '<span class="tt-ic" data-i="check"></span>' : ''}</span>
        <span class="impl-c"><b>${esc(p.t)}</b><small>${esc(p.s)}</small></span><span class="impl-a">${p.man ? `<button class="btn peq ${p.ok ? '' : 'pri'}" data-ifin="${p.k}" data-v="${p.ok ? '' : 'sim'}">${p.ok ? 'Desmarcar' : 'Marcar como feito'}</button>`
          : p.txt ? `<button class="btn peq ${p.ok ? '' : 'pri'}" data-ifmt>${p.ok ? 'Editar' : 'Anotar'}</button>`
          : p.k === 'saldos' && p.sem ? (p.ok ? '<button class="btn peq" data-ifin="sem_saldo" data-v="">Desfazer</button>' : '<button class="btn pri peq" data-igo="fin">Abrir</button><button class="btn peq" data-ifin="sem_saldo" data-v="sim">Começou sem saldo</button>')
          : !p.ok ? '<button class="btn pri peq" data-igo="fin">Abrir</button>' : ''}</span></li>`).join('')}</ol></li>`;
    }
    abrirModal(`<div class="impl-w"><div class="impl-mh">${implRing(feitos, total)}<div><h2>Implantação da igreja</h2><p class="mut">${feitos === total ? 'Tudo pronto. A igreja pode começar a usar.' : 'O que falta para a igreja começar a usar o app. Comece pelos líderes e a equipe; depois convide todos.'}</p></div></div>
      <h3 class="impl-g">Essencial</h3><ul class="impl-l">${L.filter(x => !x.op).map(item).join('')}</ul>
      ${L.some(x => x.op) ? `<h3 class="impl-g">Quando a igreja estiver pronta</h3><ul class="impl-l">${L.filter(x => x.op).map(item).join('')}</ul>` : ''}
      <label class="impl-mostra"><input type="checkbox" id="implMos" ${oculto ? '' : 'checked'}> Mostrar o cartão no Início</label>
      <div class="linha-acoes" style="justify-content:flex-end"><button class="btn" data-fechar>Fechar</button></div></div>`);
    document.querySelectorAll('[data-igo]').forEach(b => b.onclick = () => implIr(L.find(x => x.k === b.dataset.igo)));
    document.querySelectorAll('[data-ina]').forEach(b => b.onclick = async () => { const k = b.dataset.ina; b.disabled = true;
      if (await implSalvar(na.includes(k) ? na.filter(x => x !== k) : [...na, k], oculto)) { implLista(); if ($('implIni')) implCard(); if ($('igImplBox')) implIgreja(); } else b.disabled = false; });
    $('implMos').onchange = async e => { if (await implSalvar(na, !e.target.checked)) { if ($('implIni')) implCard(); implLista(); } };
    document.querySelectorAll('[data-ifin]').forEach(b => b.onclick = async () => { b.disabled = true; if (!await implFinMarcar(b.dataset.ifin, b.dataset.v || null)) b.disabled = false; });
    document.querySelectorAll('[data-ifmt]').forEach(b => b.onclick = async () => {
      const F = st.fin || {}, v = await BS.perguntar('Formato do arquivo para a contadora', { l: 'Qual formato o sistema dela aceita? (deixe em branco para desmarcar)', v: F.formato ? F.formato.v : '', max: 200 }, { sim: 'Salvar' });
      if (v === null) return implLista(); await implFinMarcar('formato', v); });
  }
  async function implIgreja() {
    const b = $('igImplBox'); if (!b || !souAdmin) return;
    const st = await implLer(); if (!st || !b.isConnected) return; // sem o SQL 58: não mostra
    const L = implItens(st), { feitos, total } = implConta(L);
    b.innerHTML = `<h2 style="margin-top:28px">Implantação da igreja</h2><div class="card impl-card">${implRing(feitos, total)}<div class="impl-tx"><p style="margin:0"><b>${feitos === total ? 'Tudo pronto' : `Faltam ${total - feitos} passo(s)`}</b></p><p class="mut" style="margin:2px 0 0">Checklist para a igreja começar a usar: dados, células, membros, convites e o resto.</p></div>
      <div class="impl-bts"><button class="btn peq pri" id="igImplVer">Abrir checklist</button></div></div>`;
    $('igImplVer').onclick = () => implLista();
  }

  // ---------- ➕ Adicionar membro: começa pelo WhatsApp (evita cadastro duplicado) ----------
  async function celulasQuePosso() {
    const { data } = await sb.from('celulas').select('id,nome,lider_id').eq('ativo', true).order('nome');
    return (data || []).filter(c => pode('celulas') || c.lider_id === eu.id);
  }
  async function adicionarMembro(opc = {}) {
    const cels = await celulasQuePosso(), depois = opc.depois || (() => {});
    const selCel = (id, vazio) => `<select id="adCel">${vazio ? '<option value="">— sem célula —</option>' : ''}${cels.map(c => `<option value="${c.id}" ${(opc.celula || (cels.length === 1 && !vazio ? cels[0].id : '')) === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`;
    abrirModal(`<h2 style="margin-top:0">➕ Adicionar membro</h2><p class="mut">Digite o WhatsApp da pessoa. Se ela já tiver cadastro, o sistema mostra e você só traz para a célula.</p>
      <form id="adBusca" class="grade" style="align-items:end"><div><label for="adTel">WhatsApp com DDD</label><input id="adTel" inputmode="tel" placeholder="(21) 99999-9999" required value="${esc(opc.tel ? telefoneFormatado(telefoneLimpo(opc.tel) || opc.tel) : '')}"></div><div><button class="btn pri" style="width:100%">Continuar</button></div></form>
      <p style="margin:6px 0 0"><button type="button" class="btn peq" id="adSemTel">A pessoa não tem WhatsApp</button></p>
      <p class="erro" id="adErro"></p><div id="adRes"></div><div class="linha-acoes" style="margin-top:12px"><button class="btn" data-fechar>Fechar</button></div>`);
    $('adTel').focus();
    const buscar = async semTel => {
      $('adErro').textContent = ''; $('adRes').innerHTML = '';
      const tel = semTel ? null : telefoneLimpo($('adTel').value);
      if (!semTel && !tel) return ($('adErro').textContent = 'Telefone inválido. Use DDD + número.');
      const { data: r, error } = semTel ? { data: { situacao: 'novo' }, error: null } : await sb.rpc('buscar_whatsapp', { p_tel: tel });
      if (error) return ($('adErro').textContent = /buscar_whatsapp|function/i.test(error.message) ? 'Rode o arquivo supabase/19_lideranca.sql no Supabase.' : error.message);
      const res = $('adRes');
      if (r.situacao === 'outra_igreja') { res.innerHTML = '<div class="card" style="background:var(--bg)">⚠️ Este número já está cadastrado <b>em outra igreja</b>. Se a pessoa mudou de igreja, o cadastro antigo precisa ser removido lá primeiro.</div>'; return; }
      if (r.situacao === 'inativo') { // 1.77.1
        res.innerHTML = `<div class="card" style="background:var(--bg)">Este número é de <b>${esc(r.nome)}</b>, que está <b>inativo(a)</b>. ${r.admin ? '<button class="btn pri peq" id="adReat">Reativar</button>' : 'Peça a um administrador para reativar.'}</div>`;
        if ($('adReat')) $('adReat').onclick = async () => { const { data: L, error: eL } = await sb.rpc('membros_inativos'); if (eL) return BS.alerta(eL.message); fecharModal(); reativar((L || []).find(x => x.id === r.membro_id), depois); };
        return;
      }
      if (r.situacao === 'novo') {
        res.innerHTML = `<div class="card" style="background:var(--bg)"><p style="margin-top:0">✨ Número sem cadastro. Vamos cadastrar:</p>
          <label for="adNome">Nome completo</label><input id="adNome" maxlength="120" required value="${esc(opc.nome || '')}">
          ${cels.length ? `<label for="adCel">Célula</label>${selCel(opc.celula, pode('celulas') || souAdmin || perms.has('membros'))}` : ''}
          ${(souAdmin || perms.has('membros')) && multiUnid() ? `<div id="adUniBox">${selUnid('adUni', unidGestor() || (unidades.find(u => u.sede) || {}).id, false)}<p class="mut" style="font-size:13px;margin:2px 0 0">Se escolher uma célula, vale a unidade da célula.</p></div>` : ''}
          ${tel ? '' : '<p class="mut" style="font-size:13px">Sem WhatsApp, a pessoa fica no cadastro, mas não recebe convite para o app. Quando tiver o número, edite o cadastro e coloque.</p>'}
          <p class="erro" id="adErro2"></p><button class="btn pri" id="adCriar" style="margin-top:8px">${tel ? 'Cadastrar e gerar convite' : 'Cadastrar sem WhatsApp'}</button></div>`;
        $('adCriar').onclick = async () => {
          const nome = $('adNome').value.trim(); if (nome.length < 2) return ($('adErro2').textContent = 'Informe o nome.');
          const novo = { igreja_id: eu.igreja_id, nome, papel: 'membro' }; if (tel) novo.telefone = tel;
          if ($('adCel') && $('adCel').value) novo.celula_id = $('adCel').value;
          else if ($('adUni') && $('adUni').value) novo.unidade_id = $('adUni').value;
          if (!souAdmin && !perms.has('membros')) novo.lider_id = eu.id;
          $('adCriar').disabled = true;
          const { data: ins, error: e2 } = await sb.from('membros').insert(novo).select('id').single();
          if (e2) { $('adCriar').disabled = false; return ($('adErro2').textContent = /duplicate|unique/i.test(e2.message) ? 'Este telefone já está cadastrado.' : e2.message); }
          await carregarMembros();
          if (!tel) { res.innerHTML = `<div class="card" style="background:var(--bg)"><p class="okmsg" style="margin:0">✓ ${esc(nome)} cadastrado(a) sem WhatsApp${novo.celula_id ? ' na ' + esc((cels.find(c => c.id === novo.celula_id) || {}).nome || 'célula') : ''}.</p></div>`; depois(); return; }
          const m = membros.find(x => x.membro_id === ins.id) || { nome, telefone: tel, convite_token: null };
          const conv = modelos.find(x => (x.tipo || 'geral') === 'geral' && x.texto.includes('{link}')) || { texto: MODELOS_PADRAO[0][1] };
          res.innerHTML = `<div class="card" style="background:var(--bg)"><p class="okmsg" style="margin-top:0">✓ ${esc(nome)} cadastrado(a)${novo.celula_id ? ' na ' + esc((cels.find(c => c.id === novo.celula_id) || {}).nome || 'célula') : ''}.</p>
            <p class="mut">Agora mande o convite. Pelo link, a pessoa vê a igreja, a célula e o líder e só cria a senha.</p>
            <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(tel, textoModelo(conv, m)))}">Enviar convite pelo WhatsApp</a>${m.convite_token ? '<button class="btn" id="adCp">Copiar link</button>' : ''}</div></div>`;
          if ($('adCp')) $('adCp').onclick = () => acao('copiar', m);
          depois();
        };
        $('adNome').focus(); if (opc.nome) $('adNome').select(); return;
      }
      const tagPed = r.pedido_pendente ? '<p class="pill pend" style="display:inline-block">já existe um pedido aguardando resposta</p>' : '';
      const conv = !r.ativado ? '<span class="pill pend">ainda não fez o primeiro acesso</span>' : '';
      if (r.situacao === 'minha_celula') { res.innerHTML = `<div class="card" style="background:var(--bg)">✓ <b>${esc(r.nome)}</b> já está na sua célula (${esc(r.celula || '')}). ${conv}</div>`; return; }
      const outra = r.situacao === 'outra_celula', direto = pode('celulas') || (!outra && (r.meu_liderado || igrejaModo === 'auto'));
      const txtBt = outra ? (pode('celulas') ? 'Mover para esta célula' : 'Pedir transferência ao administrador') : (direto ? 'Trazer para a célula' : 'Enviar pedido para a pessoa confirmar');
      res.innerHTML = `<div class="card" style="background:var(--bg)"><p style="margin-top:0">👤 <b>${esc(r.nome)}</b> já é membro da igreja ${conv}<br>
        <span class="mut">${outra ? 'Está na ' + esc(r.celula || 'outra célula') + '.' : 'Ainda não está em nenhuma célula.'}</span></p>${tagPed}
        ${r.pedido_pendente ? '' : cels.length ? `<label for="adCel">Para qual célula</label>${selCel(opc.celula, false)}
          <p class="mut" style="font-size:13px">${outra && !pode('celulas') ? 'Quem já está em outra célula só muda com a aprovação do administrador. O líder atual é avisado.' : direto ? 'A pessoa entra na célula agora e você passa a ser o líder dela.' : 'A pessoa recebe um aviso no app e confirma se quer entrar na sua célula.'}</p>
          <p class="erro" id="adErro2"></p><button class="btn pri" id="adVinc">${txtBt}</button>` : '<p class="mut">Você ainda não lidera uma célula.</p>'}</div>`;
      if ($('adVinc')) $('adVinc').onclick = async () => {
        $('adVinc').disabled = true;
        const { data: st, error: e3 } = await sb.rpc('vincular_membro', { p_membro: r.membro_id, p_celula: $('adCel').value });
        if (e3) { $('adVinc').disabled = false; return ($('adErro2').textContent = e3.message); }
        const MSG = { vinculado: '✓ Pronto! A pessoa já está na célula.', pedido_membro: '📩 Pedido enviado. Assim que a pessoa confirmar no app, ela entra na célula.',
          pedido_admin: '📨 Pedido de transferência enviado ao administrador.', ja_esta: '✓ A pessoa já está nesta célula.', pedido_existente: 'Já existe um pedido aguardando resposta para esta pessoa.' };
        res.innerHTML = `<div class="card" style="background:var(--bg)"><p class="okmsg" style="margin:0">${MSG[st] || st}</p></div>`;
        depois();
      };
    };
    $('adBusca').onsubmit = e => { e.preventDefault(); buscar(false); };
    $('adSemTel').onclick = () => buscar(true);
    if (opc.semTel) buscar(true); else if (opc.tel) buscar(false);
  }

  // ---------- 🏠 Início do líder/admin: aniversários, pedidos, quem precisa de cuidado ----------
  let aniPer = 'semana', igrejaModo = 'confirmar';
  const aniMsgIdx = {};
  const ANIV_PADRAO = [
    ['Aniversário · Números 6', 'Feliz aniversário, {irmao} {nome}! 🎉\n\n“O SENHOR te abençoe, e te guarde: Faça resplandecer o SENHOR seu rosto sobre ti, e tenha de ti misericórdia: O SENHOR levante a ti seu rosto, e ponha em ti paz.” (Números 6:24-26)\n\nCom carinho, {lider} · {igreja}'],
    ['Aniversário · Salmos 118', 'Parabéns, {irmao} {nome}! 🎂\n\n“Este é o dia que o SENHOR fez; jubilemos e nos alegremos nele.” (Salmos 118:24)\n\nQue Deus te encha de alegria hoje e sempre! {lider} · {igreja}'],
    ['Aniversário · Jeremias 29', 'Feliz aniversário, {irmao} {nome}! 🙏\n\n“Porque eu sei os pensamentos que penso quanto a vós, diz o SENHOR, pensamentos de paz, e não de calamidade, para vos dar um futuro com esperança.” (Jeremias 29:11)\n\nUm novo ano cheio da presença de Deus! {lider} · {igreja}'],
    ['Aniversário · Filipenses 1', 'Parabéns pelo seu dia, {irmao} {nome}! 🎉\n\n“E disto tenho certeza: aquele que começou em vós a boa obra irá completá-la até o dia de Jesus Cristo.” (Filipenses 1:6)\n\nCom carinho, {lider} · {igreja}'],
    ['Aniversário · Salmos 90', 'Feliz aniversário, {irmao} {nome}! 🎂\n\n“Ensina-nos a contar nossos dias, de maneira que alcancemos um coração sábio.” (Salmos 90:12)\n\nQue este novo ano seja de muita sabedoria e paz. {lider} · {igreja}'],
    ['Aniversário · Lamentações 3', 'Parabéns, {irmao} {nome}! 🌅\n\n“É pelas leais bondades do SENHOR que não somos consumidos, porque suas misericórdias não têm fim. Elas se renovam a cada manhã; grande é tua fidelidade.” (Lamentações 3:22-23)\n\nFeliz aniversário! {lider} · {igreja}'],
    ['Aniversário · Provérbios 9', 'Feliz aniversário, {irmao} {nome}! 🎉\n\n“Porque por mim teus dias serão multiplicados; e anos de vida a ti serão aumentados.” (Provérbios 9:11)\n\nDeus abençoe sua vida! {lider} · {igreja}'],
    ['Aniversário · Salmos 16', 'Parabéns, {irmao} {nome}! 🎂\n\n“Tu me farás ver o caminho da vida; em tua presença há fartura de alegrias; delícias estão à tua direita para sempre.” (Salmos 16:11)\n\nUm dia cheio de alegria para você! {lider} · {igreja}'],
    ['Aniversário · 3 João', 'Feliz aniversário, {irmao} {nome}! 🙏\n\n“Amado, eu desejo que estejas bem em todas as coisas, e que tenhas saúde, assim como bem está a tua alma.” (3 João 1:2)\n\nCom carinho, {lider} · {igreja}'],
    ['Aniversário · Salmos 121', 'Parabéns, {irmao} {nome}! 🎉\n\n“O SENHOR guardará tua saída e tua entrada, desde agora e para sempre.” (Salmos 121:8)\n\nQue Deus te guarde neste novo ano! {lider} · {igreja}']
  ];
  const modelosAniv = () => { const m = modelos.filter(x => x.tipo === 'aniversario'); return m.length ? m : ANIV_PADRAO.map(([titulo, texto]) => ({ titulo, texto })); };
  const textoAniv = (a, i) => { const ms = modelosAniv(), m = ms[((i % ms.length) + ms.length) % ms.length], irm = a.sexo === 'M' ? 'irmão' : a.sexo === 'F' ? 'irmã' : '';
    return m.texto.replaceAll('{irmao} ', irm ? irm + ' ' : '').replaceAll('{irmao}', irm).replaceAll('{nome}', a.nome.split(' ')[0]).replaceAll('{igreja}', nomeIgreja || 'nossa igreja').replaceAll('{lider}', eu.nome.split(' ')[0]); };
  const idxAniv = a => aniMsgIdx[a.membro_id] ?? ([...a.membro_id].reduce((t, ch) => t + ch.charCodeAt(0), 0) + new Date().getFullYear());
  // ===== 1.35 · Dashboard do Início (admin, líder, Kids e mídia) =====
  // Só leitura. Cada consulta passa pelas regras do banco: o líder só vê a área dele. Se faltar permissão, o bloco some.
  const dIni = n => String(n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const dISO = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dMenos = n => dISO(new Date(Date.now() - n * 864e5));
  const dSeg = p => Promise.resolve(p).then(r => (r && !r.error ? r.data : null), () => null);
  const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  // 1.58 · novo Início: abas, busca (Ctrl+K), menu Novo e "Foco de hoje"
  let dshTab = null, dshTabs = [], dshP = null, dshInt = null, dshExtraEl = null;
  const dshTabChave = () => 'gid-dsh-aba-' + (eu && eu.id || '');
  const podeAcomp = () => souAdmin || PF.has('lider') || PF.has('pastor') || PF.has('presidente');
  const AL_TAB = { recem: 'pessoas', aus: 'pessoas', disc: 'pessoas', conv: 'pessoas', ani: 'pessoas', pedcel: 'pessoas', acret: 'pessoas', integ: 'geral', finvenc: 'geral', finprox: 'geral', finrec: 'geral', invatr: 'geral', invped: 'geral', lgpd: 'geral', celsem: 'celulas', cem: 'celulas', kids: 'kids', sala: 'kids', cuidesp: 'kids', envios: 'sis', erros: 'sis' };
  const alTab = id => AL_TAB[id] || (/^(pres_|hojecel_)/.test(id) ? 'celulas' : '');
  const dshVz = t => `<div class="dsh-vz">${t}</div>`;
  const dshAddPessoa = () => adicionarMembro({ depois: async () => { await carregarMembros(); render(); } });
  function dshNovoItens() {
    const pastoral = !eu.restrito, L = [];
    if (pastoral) L.push({ t: 'Novo recado', ic: 'megaphone', aba: 'recados' }, { t: souAdmin || pode('membros') ? 'Adicionar pessoa' : 'Adicionar liderado', ic: 'userplus', dadd: 1 });
    if (pode('agenda')) L.push({ t: 'Evento na agenda', ic: 'cal', aba: 'agenda' });
    if (pode('eventos') || pode('membros')) L.push({ t: 'Nova inscrição', ic: 'clipboard', aba: 'inscricoes' });
    if (pastoral && PF.has('lider') && !recursosOff.includes('discipulado')) L.push({ t: 'Discipulado', ic: 'disc', aba: 'discipulado' });
    if (podeSala()) L.push({ t: 'Leitor de QR (Kids)', ic: 'camera', aba: 'sala' });
    if (podeAvisar()) L.push({ t: funcoes.has('kids') && !pastoral ? 'Chamar responsável' : 'Avisar a mídia', ic: 'siren', aba: 'avisar' });
    if (podeCentral()) L.push({ t: 'Central ao vivo', ic: 'tv', aba: 'central' });
    return L;
  }
  const dshAttr = o => o.aba ? `data-aba="${o.aba}"` : o.href ? `data-href="${o.href}"` : 'data-dadd';
  function dshExec(o) {
    if (o.fn) return o.fn();
    if (o.dadd) return dshAddPessoa();
    if (o.href) { location.href = o.href; return; }
    if (o.pessoa) { if (podeAcomp()) { acSel = o.pessoa; acAba = 'geral'; acD = null; return irAba('acomp', aba === 'acomp'); } return irAba('membros'); }
    if (o.aba) irAba(o.aba);
  }
  function dshAviso(t, desf) { BS.aviso(t, desf ? { bt: 'Desfazer', fn: desf } : {}); }
  // ---- busca global (Ctrl+K): pessoas, telas do menu e ações
  let cmdL = [], cmdI = 0;
  function cmdItens() {
    const L = [], vistos = new Set();
    if (!eu.restrito) membros.forEach(r => L.push({ t: r.nome, k: 'pessoa', pessoa: r.membro_id }));
    const tmp = document.createElement('div'); tmp.innerHTML = abas(); tmp.querySelectorAll('.fin-teste').forEach(x => x.remove());
    tmp.querySelectorAll('[data-aba],a[href]').forEach(b => { const t = b.textContent.trim(); if (!t || vistos.has(t)) return; vistos.add(t); L.push({ t, k: 'tela', aba: b.dataset.aba, href: b.dataset.aba ? null : b.getAttribute('href') }); });
    dshNovoItens().forEach(o => L.push({ ...o, k: 'ação' }));
    const ct = alLer().culto; L.push({ t: 'Abrir alertas', ic: 'bell', k: 'ação', fn: () => alAbrir() }, { t: ct ? 'Desligar o Modo culto' : 'Ligar o Modo culto por 2 horas', ic: 'belloff', k: 'ação', fn: () => alCulto(ct ? 0 : 2) });
    return L;
  }
  function cmdAbre() {
    if (!eu) return;
    let c = $('dshCmd');
    if (!c) { c = document.createElement('div'); c.id = 'dshCmd'; c.className = 'dsh-cmd';
      c.innerHTML = '<div class="bx" role="dialog" aria-label="Buscar"><input id="dshCmdQ" placeholder="Digite o nome de alguém ou o que quer fazer…" autocomplete="off"><div class="r" id="dshCmdR"></div></div>';
      document.body.appendChild(c);
      c.onclick = e => { if (e.target === c) cmdFecha(); };
      $('dshCmdQ').oninput = () => { cmdI = 0; cmdPinta(); };
      $('dshCmdQ').onkeydown = e => { const n = cmdL.length;
        if (e.key === 'ArrowDown' && n) { cmdI = (cmdI + 1) % n; cmdPinta(); e.preventDefault(); }
        else if (e.key === 'ArrowUp' && n) { cmdI = (cmdI - 1 + n) % n; cmdPinta(); e.preventDefault(); }
        else if (e.key === 'Enter' && cmdL[cmdI]) { e.preventDefault(); cmdIr(cmdL[cmdI]); }
        else if (e.key === 'Escape') { e.stopPropagation(); cmdFecha(); } }; }
    cmdAbre.base = cmdItens(); cmdI = 0; $('dshCmdQ').value = ''; c.classList.add('on'); cmdPinta(); $('dshCmdQ').focus();
  }
  function cmdFecha() { const c = $('dshCmd'); if (c) c.classList.remove('on'); }
  function cmdIr(o) { cmdFecha(); dshExec(o); }
  function cmdPinta() {
    const nq = x => BS.norm ? BS.norm(String(x || '')) : String(x || '').toLowerCase(), q = nq($('dshCmdQ').value.trim());
    const B = cmdAbre.base || [];
    cmdL = (q ? B.filter(o => nq(o.t).includes(q)) : B.filter(o => o.k !== 'pessoa').concat(B.filter(o => o.k === 'pessoa').slice(0, 5))).slice(0, 40);
    if (cmdI >= cmdL.length) cmdI = 0;
    const IC = { pessoa: 'person', 'ação': 'zap', tela: 'file' };
    const r = $('dshCmdR');
    r.innerHTML = cmdL.length ? cmdL.map((o, i) => `<button type="button" class="${i === cmdI ? 'sel' : ''}" data-ci="${i}"><i class="tt-ic" data-i="${o.ic || IC[o.k]}" aria-hidden="true"></i>${esc(o.t)}<small>${o.k}</small></button>`).join('') : '<p>Nada encontrado.</p>';
    r.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => cmdIr(cmdL[+b.dataset.ci]));
    const sel = r.querySelector('.sel'); if (sel) sel.scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' && eu) { e.preventDefault(); cmdAbre(); } });
  document.addEventListener('click', e => { const m = $('dshMenu'); if (m && !(e.target.closest && e.target.closest('.dsh-novo'))) m.classList.remove('on'); });
  // ---- abas do Início
  function dshTabsPintar() {
    const el = $('dshTabs'); if (!el) return;
    const V = alVis(), n = k => V.filter(a => alTab(a.id) === k).length;
    el.innerHTML = dshTabs.map(([k, t]) => { const c = n(k); return `<button type="button" role="tab" aria-selected="${dshTab === k}" class="dsh-tab ${dshTab === k ? 'on' : ''}" data-dtab="${k}">${t}${c ? `<em>${c}</em>` : ''}</button>`; }).join('');
    el.querySelectorAll('[data-dtab]').forEach(b => b.onclick = () => dshIrTab(b.dataset.dtab));
  }
  function dshIrTab(t, rolar) {
    if (!dshTabs.some(x => x[0] === t)) return false;
    dshTab = t; try { localStorage.setItem(dshTabChave(), t); } catch (e) {}
    dshTabsPintar(); dshPainel();
    if (rolar) { const el = $('dshTabs') || $('dshPainel'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    return true;
  }
  function dshPainel() {
    const el = $('dshPainel'); if (!el || !dshP) return;
    el.innerHTML = `<div class="dsh-grid" role="tabpanel">${dshP[dshTab] || ''}</div>`;
    alAcoes(el);
    el.querySelectorAll('[data-dadd]').forEach(b => b.onclick = dshAddPessoa);
    const slot = $('dshSlot'); if (slot && dshExtraEl) { slot.appendChild(dshExtraEl); dshExtraEl.hidden = false; }
    if ($('dshKids')) telaKids('dshKids', true);
  }
  // integração: quem está parado numa etapa (abre ao tocar na barra)
  function dshEtapa(t) {
    const L = ((dshInt && dshInt.get(t)) || []).slice().sort((a, b) => (diasDesde(b.criado) ?? 0) - (diasDesde(a.criado) ?? 0));
    abrirModal(`<div class="dsh-jan"><h2>🌱 ${esc(t)}</h2><p class="mut">${L.length} pessoa(s) parada(s) nesta etapa</p>
      ${L.length ? `<div class="dsh-ls">${L.slice(0, 40).map(p => { const dd = diasDesde(p.criado) ?? 0;
        return `<div class="dsh-li"><span class="dsh-av">${esc(dIni(p.nome))}</span><span class="t"><b>${esc(p.nome)}</b><small class="${dd >= 5 ? 'atr' : ''}">${dd >= 2 ? `Parado(a) há ${dd} dias` : dd ? 'Chegou ontem' : 'Chegou hoje'}</small></span>${p.tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(p.tel, `Oi, ${p.nome.split(' ')[0]}! Que alegria ter você na ${nomeIgreja}. Posso te ajudar com os próximos passos? 🙏 ${eu.nome.split(' ')[0]}`))}">WhatsApp</a>` : ''}</div>`; }).join('')}</div>${L.length > 40 ? `<p class="mut">+${L.length - 40} · veja todas em Integração</p>` : ''}` : dshVz('Ninguém parado nesta etapa.')}
      <div class="linha-acoes" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn" data-fechar>Voltar</button><button type="button" class="btn pri" data-aba="integracao">Abrir Integração</button></div></div>`);
    alAcoes($('modalCorpo'));
  }
  function dProximos(ag) {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0); const hj = dISO(hoje), lim = dISO(new Date(hoje.getTime() + 7 * 864e5)), out = [];
    (ag || []).forEach(a => {
      if (a.data) { if (a.data >= hj && a.data <= lim) out.push({ a, d: a.data, h: String(a.hora || '').slice(0, 5) }); return; }
      agHorarios(a).forEach(x => { for (let i = 0; i <= 7; i++) { const dt = new Date(hoje.getTime() + i * 864e5), s = dISO(dt);
        if (dt.getDay() === +x.d && (!a.inicio || a.inicio <= s) && (!a.fim || a.fim >= s)) out.push({ a, d: s, h: x.h }); } });
    });
    return out.sort((x, y) => (x.d + x.h).localeCompare(y.d + y.h));
  }
  // ---------- 1.70 · central de alertas: abre por cima de qualquer tela, com as ações no próprio alerta ----------
  // Cada alerta: { id, cat urg|hoje|cel, ic, t, s, ids[], bts, det, mod, em, trava, loc, pes[] }.
  //  ids  = o que ele representa (pedido, pessoa, item). "Concluir" guarda os ids: se chegar um id novo, o alerta volta.
  //  trava = só sai quando o problema for resolvido no banco (sem Concluir nem Lembrar depois); loc = ids que podem sair por aqui mesmo assim.
  //  pes  = linhas com ação: { k (id), n, d, id (membro), tel, msg, ops[] }.
  let dshAL = null, alVistos = null, alAba = 'aberto', alFil = 'todos', alPan = null, alSub = null, alMenu = null, alNovo = null, alFoco = null, alGuard = 0, alOcup = false, alDeNovo = false, alUlt = 0, alCav = null, alNomes = null, alNts = new Map();
  const AL_MOD = { pessoas: 'Pessoas', celulas: 'Células', cuidado: 'Cuidado', kids: 'Kids', midia: 'Mídia', escala: 'Escala', fin: 'Financeiro', inv: 'Inventário', sis: 'Sistema', voce: 'Para você' };
  const AL_DE = { kids: 'kids', sala: 'kids', cuidesp: 'kids', central: 'midia', cuid: 'cuidado', cuidand: 'cuidado', ora: 'cuidado', envios: 'sis', erros: 'sis', app: 'voce', pedcel: 'celulas', celsem: 'celulas', aus: 'celulas', cem: 'celulas' };
  const alMod = id => AL_DE[id] || (/^(pres_|hojecel_)/.test(id) ? 'celulas' : /^esc/.test(id) ? 'escala' : /^fin/.test(id) ? 'fin' : /^inv/.test(id) ? 'inv' : 'pessoas');
  const alTxt = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
  const alAch = id => (dshAL || []).find(a => a.id === id);
  const alOn = () => !!($('alCen') && $('alCen').classList.contains('on'));
  // o que a pessoa concluiu e adiou fica no banco (1.83) com uma cópia neste aparelho; som e modo culto, só aqui
  const alChave = () => 'gid-alertas-' + (eu && eu.id || '');
  function alLer() {
    let p = null; try { p = JSON.parse(localStorage.getItem(alChave()) || 'null'); } catch (e) {}
    const s = { ok: {}, ad: {}, log: [], som: false, culto: 0, ...(p || {}) }, lim = Date.now() - 3 * 864e5;
    s.log = s.log.filter(x => x.f > lim); if (s.culto > 0 && s.culto < Date.now()) s.culto = 0;
    return s;
  }
  function alGravar(s, so) { try { localStorage.setItem(alChave(), JSON.stringify(s)); } catch (e) {} if (!so) alNvSalvar(); }
  const alFeito = (a, k, s) => (!a.trava || a.loc.has(k)) && !!(s.ok[a.id] || {})[k];
  function alEst(a, s) {
    const pend = a.ids.filter(k => !alFeito(a, k, s)); if (!pend.length) return 'feito';
    const ad = s.ad[a.id]; return !a.trava && ad && ad.ate > Date.now() && pend.every(k => ad.ids.includes(k)) ? 'adiado' : 'aberto';
  }
  function alVis(q) { const s = alLer(); return (dshAL || []).filter(a => alEst(a, s) === (q || 'aberto')); }
  const alIds = L => { const s = alLer(), r = []; L.forEach(a => a.ids.forEach(k => { if (!alFeito(a, k, s)) r.push(a.id + '|' + k); })); return r; };
  function alMarcar(s, id, ks, txt) {
    const o = { ...(s.ok[id] || {}) }; ks.forEach(k => { delete o[k]; o[k] = txt; });
    s.ok[id] = Object.fromEntries(Object.entries(o).slice(-300));
  }
  const alLog = (s, a, ks, t, r) => { s.log.unshift({ i: a.id, k: ks, t, r, f: Date.now(), m: a.mod }); s.log = s.log.slice(0, 60); };

  // 1.83 · alertas iguais em todos os aparelhos (SQL 67). alertas_estado guarda ok/ad/log de cada pessoa.
  // A "base" é o que veio do banco na última vez: o que mudou aqui desde ela (inclusive o que foi apagado) vence na hora de juntar.
  // alertas_acoes: "Fulano está cuidando" (24 h) e quem resolveu (7 dias), vistos por todos que recebem o mesmo alerta.
  let alNvOk = true, alNvT = 0, alNvFila = Promise.resolve(), alAc = new Map();
  const alBaseCh = () => alChave() + '-nuvem';
  // texto com as chaves em ordem (o jsonb do banco reordena; sem isso, toda carga pareceria diferente)
  const alJ = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, c) => (o[c] = v[c], o), {}) : v);
  const alPl = s => ({ ok: (s && s.ok) || {}, ad: (s && s.ad) || {}, log: (s && s.log) || [] });
  function alBase() { try { return JSON.parse(localStorage.getItem(alBaseCh()) || 'null'); } catch (e) { return null; } }
  function alBaseGrava(v, p) { try { localStorage.setItem(alBaseCh(), alJ({ v, ...alPl(p) })); } catch (e) {} }
  const alLocal = p => alGravar({ ...alLer(), ...alPl(p) }, true);
  function alJunta(srv, loc, base) {
    const S = alPl(srv), L = alPl(loc), B = alPl(base), ok = JSON.parse(alJ(S.ok)), ad = { ...S.ad };
    new Set([...Object.keys(L.ok), ...Object.keys(B.ok)]).forEach(id => {
      const l = L.ok[id] || {}, b = B.ok[id] || {}, o = { ...(ok[id] || {}) };
      Object.keys(l).forEach(k => { if (l[k] !== b[k]) { delete o[k]; o[k] = l[k]; } });
      Object.keys(b).forEach(k => { if (!(k in l)) delete o[k]; });
      const e = Object.entries(o).slice(-300); if (e.length) ok[id] = Object.fromEntries(e); else delete ok[id];
    });
    new Set([...Object.keys(L.ad), ...Object.keys(B.ad)]).forEach(id => { if (!(id in L.ad)) delete ad[id]; else if (alJ(L.ad[id]) !== alJ(B.ad[id])) ad[id] = L.ad[id]; });
    const ch = x => x.i + '|' + x.f, lc = new Set(L.log.map(ch)), bc = new Set(B.log.map(ch)), sc = new Set(S.log.map(ch));
    const log = S.log.filter(x => !(bc.has(ch(x)) && !lc.has(ch(x)))).concat(L.log.filter(x => !bc.has(ch(x)) && !sc.has(ch(x)))).sort((x, y) => y.f - x.f).slice(0, 60);
    return { ok, ad, log };
  }
  const alNvFalta = e => /alertas_|schema cache|does not exist|PGRST202|42883/i.test((e.message || '') + ' ' + (e.code || ''));
  const alNvVez = f => (alNvFila = alNvFila.then(f).catch(() => {}));
  // lê o banco, junta com o daqui e, se ficou diferente, grava
  const alNvLer = () => alNvVez(async () => {
    if (!alNvOk || !eu) return;
    const { data, error } = await sb.rpc('alertas_meu'); if (error) { if (alNvFalta(error)) alNvOk = false; return; } if (!data) return;
    const b = alBase(), m = alJunta(data.estado, alLer(), b);
    alLocal(m); alBaseGrava(data.versao, data.estado);
    if (alJ(m) !== alJ(alPl(data.estado))) await alNvUm();
  });
  function alNvSalvar() { if (!alNvOk || !eu) return; clearTimeout(alNvT); alNvT = setTimeout(() => alNvVez(alNvUm), 700); }
  async function alNvUm() {
    for (let i = 0; i < 3; i++) {
      const b = alBase(), p = alPl(alLer()), v = (b && b.v) || 0;
      if (b && alJ(alPl(b)) === alJ(p)) return;
      const { data, error } = await sb.rpc('alertas_salvar', { p_estado: p, p_versao: v });
      if (error) { if (alNvFalta(error)) alNvOk = false; return; } if (!data) return;
      if (!data.conflito) return alBaseGrava(data.versao, p);
      alLocal(alJunta(data.estado, p, b)); alBaseGrava(data.versao, data.estado); // outro aparelho gravou antes: junta e tenta de novo
    }
  }
  async function alAcLer(L) {
    if (!alNvOk || !eu) return; const ch = []; L.forEach(a => a.ids.forEach(k => ch.push(a.id + '|' + k)));
    if (!ch.length) { alAc = new Map(); return; }
    const d = await dSeg(sb.rpc('alertas_acoes_ler', { p_chaves: ch.slice(0, 3000) })); if (!d) return;
    const M = new Map(); d.forEach(r => { if (!M.has(r.chave)) M.set(r.chave, []); M.get(r.chave).push(r); }); alAc = M;
  }
  const alNm = n => esc(String(n || '').split(' ').slice(0, 2).join(' '));
  const alAcDe = (a, k) => alAc.get(a.id + '|' + k) || [];
  const alPend = (a, s) => a.ids.filter(k => !alFeito(a, k, s));
  const alEuCuido = (a, s) => alPend(a, s).some(k => alAcDe(a, k).some(r => r.membro_id === eu.id && r.tipo === 'cuidando'));
  // linha "Fulano está cuidando" / "Fulano: resolvido há 2 h"
  function alQuem(a, ks, curto) {
    const R = ks.flatMap(k => alAcDe(a, k)), C = [...new Set(R.filter(r => r.tipo === 'cuidando' && r.membro_id !== eu.id).map(r => alNm(r.nome)))];
    if (C.length) return `${alIc('hand', 1)}${C.slice(0, 2).join(' e ')}${C.length > 2 ? ` e mais ${C.length - 2}` : ''} ${C.length > 1 ? 'estão' : 'está'} cuidando`;
    if (R.some(r => r.tipo === 'cuidando' && r.membro_id === eu.id)) return `${alIc('hand', 1)}Você está cuidando`;
    const f = (curto || ks.length === 1) && R.find(r => r.tipo === 'feito' && r.membro_id !== eu.id);
    return f ? `${alIc('check', 1)}${alNm(f.nome)}${f.texto ? ': ' + esc(f.texto) : ''} · ${alHa(f.em)}` : '';
  }
  const alAcPoe = (ch, r) => ch.forEach(c => alAc.set(c, [...(r ? [{ chave: c, membro_id: eu.id, nome: eu.nome, em: new Date().toISOString(), ...r }] : []), ...(alAc.get(c) || []).filter(x => x.membro_id !== eu.id || (r && r.tipo === 'cuidando' && x.tipo === 'feito'))]));
  async function alCuidar(a) {
    const s = alLer(), eu1 = alEuCuido(a, s), ch = alPend(a, s).map(k => a.id + '|' + k).slice(0, 300); if (!ch.length) return;
    const { error } = await sb.rpc('alertas_acao', { p_tipo: eu1 ? 'soltar' : 'cuidando', p_chaves: ch });
    if (error) return BS.alerta(error.message);
    alAcPoe(ch, eu1 ? null : { tipo: 'cuidando' }); alMenu = null; alPintar(); dshAviso(eu1 ? 'Você deixou de cuidar' : 'Quem recebe este alerta vai ver que você está cuidando');
  }
  function alAcFeito(a, ks, t) {
    if (!alNvOk || !eu) return; const ch = ks.map(k => a.id + '|' + k);
    sb.rpc('alertas_acao', { p_tipo: 'feito', p_chaves: ch, p_texto: t }).then(() => {}, () => {}); alAcPoe(ch, { tipo: 'feito', texto: t });
  }
  function alSoltar(L) { // concluiu sem ação: deixa de aparecer "você está cuidando" para os outros
    if (!alNvOk || !eu) return; const ch = []; L.forEach(a => a.ids.forEach(k => { if (alAcDe(a, k).some(r => r.membro_id === eu.id && r.tipo === 'cuidando')) ch.push(a.id + '|' + k); }));
    if (ch.length) { sb.rpc('alertas_acao', { p_tipo: 'soltar', p_chaves: ch.slice(0, 300) }).then(() => {}, () => {}); alAcPoe(ch, null); }
  }

  function alSpark(v) {
    if (!v || v.length < 2 || !v.some(Boolean)) return '';
    const w = 96, h = 34, mx = Math.max(...v), mn = Math.min(...v), r = mx - mn || 1;
    const p = v.map((y, i) => [i * w / (v.length - 1), h - 4 - (y - mn) * (h - 8) / r]), d = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' '), u = p[p.length - 1];
    return `<svg class="dsh-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d} L${w} ${h} L0 ${h}Z" fill="currentColor" opacity=".12"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${u[0].toFixed(1)}" cy="${u[1].toFixed(1)}" r="3" fill="currentColor"/></svg>`;
  }
  const alBt = ([t, attr, c]) => `<button type="button" class="btn peq ${c || ''}" ${attr}>${t}</button>`;
  const alIc = (n, so) => `<i class="tt-ic${so ? ' so' : ''}" data-i="${n}" aria-hidden="true"></i>`;

  // ---- cartão "Foco de hoje" do Início (computador): resumo; tudo abre a central
  function alCorpo() {
    const V = alVis(), L = V.slice(0, 8);
    return `<div class="dsh-alt"><h3><i class="pulso"></i>Foco de hoje</h3><button type="button" class="dsh-tudo" data-alabrir="">Abrir alertas</button></div>
      <div class="dsh-all">${L.length ? L.map(a => `<div class="dsh-al ${a.cat}" data-al="${esc(a.id)}"><span class="ic">${alIc(a.ic)}</span><button type="button" class="t" data-alabrir="${esc(a.id)}"><b>${a.t}</b><small>${a.s}</small></button></div>`).join('') + (V.length > 8 ? `<p class="mut dsh-nota">+${V.length - 8} na central</p>` : '') : `<div class="dsh-emdia"><b>${alIc('check', 1)}</b>Tudo em dia por aqui.</div>`}</div>`;
  }
  function alResumo() {
    const V = alVis(), n = k => V.filter(a => a.cat === k).length, u = n('urg'), h = n('hoje'), c = n('cel');
    return V.length ? `${u ? `<span class="ch u">${u} urgente${u > 1 ? 's' : ''}</span>` : ''}${h ? `<span class="ch h">${h} hoje</span>` : ''}${c ? `<span class="ch c">${c} ${c > 1 ? 'celebrações' : 'celebração'}</span>` : ''}<span class="ver">Ver</span>`
      : '<span class="mut">Nenhum alerta aberto.</span>';
  }
  function alSino() {
    const b = $('bdSinoP'); if (!b) return;
    const n = dshAL ? alVis().length : alertasP, c = !!(eu && alLer().culto);
    b.textContent = n > 99 ? '99+' : n; b.classList.toggle('oculto', !n);
    const s = $('btSinoP'); if (s) { s.title = c ? 'Alertas · Modo culto ligado' : 'Alertas (Alt+N)'; s.classList.toggle('culto', c); s.setAttribute('aria-label', `Alertas, ${n} em aberto`); }
  }
  function alPintar() {
    const g = $('dshAlc'); if (g) { g.innerHTML = alCorpo(); alLigar(g); }
    const r = $('dshRes'); if (r) r.innerHTML = alResumo();
    alSino(); dshTabsPintar();
    if (alOn() && !alSub) alCentral(); // com um formulário aberto, não repinta (a pessoa está escrevendo)
  }
  function alLigar(g) { g.querySelectorAll('[data-alabrir]').forEach(b => b.onclick = () => alAbrir(b.dataset.alabrir || undefined)); }
  // os botões de navegação dos alertas e dos cartões do Início
  function alAcoes(root) {
    const fecha = () => { alFechar(true); if (!$('modal').classList.contains('oculto')) fecharModal(); };
    root.querySelectorAll('[data-aba]').forEach(b => b.onclick = ev => { ev.preventDefault(); fecha(); if (b.dataset.finsub) finSub = b.dataset.finsub; if (b.dataset.invsub) invSub = b.dataset.invsub; irAba(b.dataset.aba); });
    root.querySelectorAll('[data-href]').forEach(b => b.onclick = () => { location.href = b.dataset.href; });
    root.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { fecha(); dshEtapa(b.dataset.et); });
  }

  // ---- a central
  const alHa = t => { if (!t) return 'hoje'; const m = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 6e4)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : m < 2880 ? 'ontem' : `há ${Math.floor(m / 1440)} dias`; };
  const alQuando = t => new Date(t).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const AL_OP = { zap: 'WhatsApp', vis: 'Visita', not: 'Anotar', disc: 'Discipulador', ani: 'Parabenizar', apr: 'Aprovar', rec: 'Recusar', rcb: 'Recebido', res: 'Responsável avisado', cui: 'Abrir pedido', sub: 'Escolher substituto' };
  function alOps(a, p, um) {
    return p.ops.map((o, i) => { const c = `btn peq ${um && !i ? 'pri' : ''}`, at = `data-alop="${o}" data-alk="${esc(p.k)}"`;
      return o === 'zap' ? `<a class="${c}" target="_blank" rel="noopener" href="${esc(zap(p.tel, p.msg))}" ${at}>WhatsApp</a>` : `<button type="button" class="${c}" ${at}>${AL_OP[o]}</button>`; }).join('');
  }
  function alForm(a, p) {
    if (!alSub || alSub.a !== a.id || alSub.k !== p.k) return '';
    const o = alSub.op, fi = (t, ex) => `<p class="erro" id="alErr"></p><div class="al-fi"><button type="button" class="btn peq" data-alcanc>Cancelar</button>${ex || ''}${t ? `<button type="button" class="btn peq pri" data-alok>${t}</button>` : ''}</div>`;
    const h = new Date(), am = dISO(new Date(h.getFullYear(), h.getMonth(), h.getDate() + 1));
    if (o === 'vis') return `<div class="al-form"><label for="alCp">Dia da visita</label><input id="alCp" type="date" min="${hojeISO()}" value="${am}"><p class="mut">Fica no Acompanhamento e o lembrete volta nesse dia.</p>${fi('Agendar visita')}</div>`;
    if (o === 'not') return `<div class="al-form"><label for="alCp">Anotação (só você vê)</label><textarea id="alCp" maxlength="500" rows="3" placeholder="Ex.: liguei, está doente, volta semana que vem"></textarea>${fi('Salvar anotação')}</div>`;
    if (o === 'disc') return `<div class="al-form"><label for="alCp">Quem vai acompanhar?</label><select id="alCp">${(alNomes || [{ id: eu.id, nome: eu.nome }]).filter(n => n.id !== p.id).map(n => `<option value="${n.id}" ${n.id === eu.id ? 'selected' : ''}>${esc(n.nome)}</option>`).join('')}</select>${fi('Atribuir')}</div>`;
    if (o === 'ani') return `<div class="al-form"><label for="alCp">Mensagem</label><textarea id="alCp" rows="5">${esc(p.msg)}</textarea>${fi(p.app ? 'Enviar pelo app' : '', p.tel ? '<button type="button" class="btn peq" data-alzap>Abrir no WhatsApp</button>' : '')}</div>`;
    if (o === 'sub') { const L = p.subs || [], i0 = L.findIndex(x => !x.av); return `<div class="al-form" role="radiogroup" aria-label="Substituto">${L.length ? L.map((x, i) => `<label class="al-opc"><input type="radio" name="alSb" value="${x.id}" ${i === Math.max(0, i0) ? 'checked' : ''}><span>${esc(x.nome)}</span><small>${x.av || 'livre'}</small></label>`).join('') : '<p class="mut">Não há outra pessoa neste departamento.</p>'}${fi(L.length ? 'Escalar e avisar' : '')}</div>`; }
    return '';
  }
  function alItem(a, s, est) {
    const pend = a.pes.filter(p => !alFeito(a, p.k, s)), um = a.pes.length === 1, ab = alPan === a.id, M = [];
    if (est === 'adiado') M.push(`<button type="button" class="btn peq" data-alvolta="${esc(a.id)}">Trazer de volta</button>`);
    else {
      if (um) M.push(alOps(a, a.pes[0], true));
      else if (a.pes.length) M.push(`<button type="button" class="btn peq ${ab ? '' : 'pri'}" data-alpan="${esc(a.id)}" aria-expanded="${ab}">${ab ? 'Recolher' : a.bt || 'Cuidar agora'}</button>`);
      M.push(...a.bts.map(alBt));
      if (!a.pes.length && a.det.length) M.push(`<button type="button" class="btn peq" data-alpan="${esc(a.id)}" aria-expanded="${ab}">${ab ? 'Recolher' : 'Ver lista'}</button>`);
      if (alNvOk) { const c = alEuCuido(a, s); M.push(`<button type="button" class="btn peq al-so" data-alcui="${esc(a.id)}" aria-pressed="${c}" title="${c ? 'Deixar de cuidar' : 'Vou cuidar'}" aria-label="${c ? 'Deixar de cuidar' : 'Vou cuidar'}">${alIc('hand', 1)}</button>`); }
      if (!a.trava) M.push(`<button type="button" class="btn peq al-so" data-aldep="${esc(a.id)}" title="Lembrar depois" aria-label="Lembrar depois">${alIc('clock', 1)}</button><button type="button" class="btn peq al-so" data-alfim="${esc(a.id)}" title="Concluir" aria-label="Concluir">${alIc('check', 1)}</button>`);
    }
    const qm = est === 'adiado' ? '' : alQuem(a, pend.length ? pend.map(p => p.k) : alPend(a, s)), qp = p => { const t = alQuem(a, [p.k], 1); return t ? `<small class="al-qm">${t}</small>` : ''; };
    const nota = p => { const n = p.id && alNts.get(p.id); return n ? `<small>Sua anotação de ${new Date(n.criado_em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}: ${esc(n.texto)}</small>` : ''; };
    return `<article class="al-i ${a.cat} ${alNovo === a.id ? 'novo' : ''}" data-al="${esc(a.id)}"><span class="al-ic">${alIc(a.ic, 1)}</span><div class="al-c">
      <div class="al-m"><span>${AL_MOD[a.mod]}</span><span>${est === 'adiado' ? 'volta ' + esc(alQuando(s.ad[a.id].ate)) : alHa(a.em)}</span></div><h3>${a.t}</h3><p>${a.s}${!um && a.pes.length && pend.length < a.pes.length ? ` · ${a.pes.length - pend.length} de ${a.pes.length} já feitos` : ''}</p>${qm ? `<p class="al-qm">${qm}</p>` : ''}
      <div class="al-bt">${M.join('')}${alMenu === a.id ? `<div class="al-mn">${[['1h', 'em 1 hora'], ['am', 'amanhã às 8h'], ['sg', 'segunda às 8h']].map(([k, t]) => `<button type="button" data-alad="${k}">Lembrar ${t}</button>`).join('')}</div>` : ''}</div>
      ${est === 'adiado' ? '' : um ? `${nota(a.pes[0])}${alForm(a, a.pes[0])}` : ab ? `<div class="al-pn">${a.pes.length ? a.pes.slice(0, 40).map(p => { const f = alFeito(a, p.k, s);
        return `<div class="al-p ${f ? 'ok' : ''}"><span class="al-n"><b>${esc(p.n)}</b><small>${f ? esc(s.ok[a.id][p.k]) : esc(p.d || '')}</small>${f ? '' : qp(p)}${nota(p)}</span>${f ? alIc('check', 1) : alOps(a, p)}</div>${f ? '' : alForm(a, p)}`; }).join('') + (a.pes.length > 40 ? `<p class="mut">+${a.pes.length - 40}</p>` : '')
        : a.det.slice(0, 30).map(([q, t]) => `<div class="al-p"><span class="al-n"><b>${t}</b><small>${q}</small></span></div>`).join('') + (a.det.length > 30 ? `<p class="mut">+${a.det.length - 30}</p>` : '')}</div>` : ''}</div></article>`;
  }
  function alCasca() {
    if ($('alCen')) return;
    const v = document.createElement('div'); v.id = 'alVela'; v.className = 'al-vela'; v.onclick = () => alFechar();
    const c = document.createElement('aside'); c.id = 'alCen'; c.className = 'al-cen'; c.tabIndex = -1;
    c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-label', 'Central de alertas'); c.onclick = alClique;
    document.body.append(v, c);
  }
  function alCentral() {
    alCasca(); const c = $('alCen'), s = alLer(), rol = c.querySelector('.al-ls'), y = rol ? rol.scrollTop : 0;
    const Q = { aberto: alVis(), adiado: alVis('adiado'), feito: s.log }, L0 = Q[alAba], mo = x => x.mod || x.m;
    const ms = Object.keys(AL_MOD).filter(m => L0.some(x => mo(x) === m)); if (alFil !== 'todos' && !ms.includes(alFil)) alFil = 'todos';
    const L = L0.filter(x => alFil === 'todos' || mo(x) === alFil), ct = s.culto ? (s.culto < 0 ? 'até você desligar' : 'até ' + new Date(s.culto).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })) : '';
    const vz = { aberto: ['Tudo em dia', 'Nenhum alerta esperando por você.'], adiado: ['Nada adiado', 'O que você deixar para depois fica aqui.'], feito: ['Nada concluído ainda', 'O que você resolver fica aqui por 3 dias.'] }[alAba];
    const G = alAba === 'aberto' ? [['urg', 'Urgente'], ['hoje', 'Para hoje'], ['cel', 'Celebrações']].map(([k, t]) => [k, t, L.filter(a => a.cat === k)]).filter(g => g[2].length) : [];
    const log = x => { const a = alAch(x.i), pode = a && x.k.some(k => a.ids.includes(k) && alFeito(a, k, s));
      return `<article class="al-i fim"><span class="al-ic">${alIc('check', 1)}</span><div class="al-c"><div class="al-m"><span>${AL_MOD[x.m] || ''}</span><span>${alHa(x.f)}</span></div><h3>${esc(x.t)}</h3><p>${esc(x.r)}</p>${pode ? `<div class="al-bt"><button type="button" class="btn peq" data-alreab="${s.log.indexOf(x)}">Reabrir</button></div>` : ''}</div></article>`; };
    c.innerHTML = `<div class="al-cb"><h2>Alertas</h2><button type="button" class="btn peq ${ct ? 'on' : ''}" data-alculto aria-expanded="${alMenu === '#culto'}">${alIc('belloff', 1)}Modo culto</button>
        <button type="button" class="al-ib" data-alsom aria-pressed="${s.som}" aria-label="Som dos alertas" title="${s.som ? 'Som ligado' : 'Som desligado'}">${alIc(s.som ? 'volume' : 'mudo', 1)}</button><button type="button" class="al-ib" data-alx aria-label="Fechar">${alIc('x', 1)}</button>
        ${alMenu === '#culto' ? `<div class="al-mn">${ct ? '<button type="button" data-alct="0">Desligar agora</button>' : `<p>Os avisos ficam guardados aqui. Só os urgentes, como chamado do Kids e pedido de ajuda, aparecem na tela, sem som.</p>${[['1', 'Por 1 hora'], ['2', 'Por 2 horas'], ['-1', 'Até eu desligar']].map(([k, t]) => `<button type="button" data-alct="${k}">${t}</button>`).join('')}`}</div>` : ''}</div>
      <div class="al-sg">${[['aberto', 'Abertos'], ['adiado', 'Adiados'], ['feito', 'Concluídos']].map(([k, t]) => `<button type="button" class="${alAba === k ? 'on' : ''}" data-alseg="${k}" aria-pressed="${alAba === k}">${t}${Q[k].length ? ' · ' + Q[k].length : ''}</button>`).join('')}</div>
      ${ms.length > 1 ? `<div class="al-fl">${['todos', ...ms].map(m => `<button type="button" class="${alFil === m ? 'on' : ''}" data-alfil="${m}" aria-pressed="${alFil === m}">${m === 'todos' ? 'Todos' : AL_MOD[m]} ${m === 'todos' ? L0.length : L0.filter(x => mo(x) === m).length}</button>`).join('')}</div>` : ''}
      ${ct ? `<div class="al-fx">${alIc('belloff', 1)}<span>Modo culto ${ct}.${alGuard ? ` ${alGuard} aviso${alGuard > 1 ? 's' : ''} guardado${alGuard > 1 ? 's' : ''}.` : ''}</span><button type="button" data-alct="0">Desligar</button></div>` : ''}
      <div class="al-ls">${!dshAL && alAba === 'aberto' ? BS.esq('lista') : !L.length ? `<div class="dsh-emdia"><b>${alIc('check', 1)}</b><strong>${vz[0]}</strong><br>${vz[1]}</div>`
        : alAba === 'feito' ? L.map(log).join('') : alAba === 'adiado' ? L.map(a => alItem(a, s, 'adiado')).join('')
        : G.map(([k, t, l]) => `<div class="al-gr">${t}${l.filter(a => !a.trava).length > 1 ? `<button type="button" data-algrp="${k}">Concluir todos</button>` : ''}</div>${l.map(a => alItem(a, s)).join('')}`).join('')}</div>
      <div class="al-rd"><span>Problemas urgentes só saem quando resolvidos</span><span class="al-tc"><kbd>Alt</kbd> + <kbd>N</kbd></span></div>`;
    c.querySelector('.al-ls').scrollTop = y; alNovo = null; alAcoes(c);
  }
  async function alNotas(a) { // minhas anotações dessas pessoas (cada um só vê as suas)
    const ids = a.pes.slice(0, 40).filter(p => p.ops.includes('not')).map(p => p.id); if (!ids.length) return;
    const d = await dSeg(sb.rpc('acomp_notas_de', { p_membros: ids })); if (!d) return;
    ids.forEach(i => alNts.delete(i)); d.slice().sort((x, y) => String(y.criado_em).localeCompare(String(x.criado_em))).forEach(n => { if (!alNts.has(n.membro_id)) alNts.set(n.membro_id, n); });
    if (alOn() && !alSub) alCentral();
  }
  function alAbrir(id) {
    if (!eu) return; alCasca(); if (!alOn()) { alFoco = document.activeElement; alAba = 'aberto'; alSub = alMenu = null; }
    const a = id && alAch(id); if (a) { alAba = 'aberto'; alFil = 'todos'; alSub = alMenu = null; alNovo = id; alPan = a.pes.length > 1 || (!a.pes.length && a.det.length) ? id : null; alNotas(a); }
    const z = $('dshToasts'); if (z) z.innerHTML = '';
    document.body.classList.remove('menu-aberto'); alCentral(); $('alCen').classList.add('on'); $('alVela').classList.add('on'); document.body.classList.add('al-aberta');
    $('alCen').focus({ preventScroll: true });
    if (a) { const el = $('alCen').querySelector(`[data-al="${CSS.escape(id)}"]`); if (el) el.scrollIntoView({ block: 'center' }); }
    if (Date.now() - alUlt > 60000) alAtualizar();
  }
  function alFechar(semFoco) {
    if (!alOn()) return; $('alCen').classList.remove('on'); $('alVela').classList.remove('on'); document.body.classList.remove('al-aberta'); alPan = alSub = alMenu = null;
    if (!semFoco) (alFoco && alFoco.isConnected ? alFoco : $('btSinoP')).focus();
  }
  function alSair(id, depois) { const el = alOn() && $('alCen').querySelector(`[data-al="${CSS.escape(id)}"]`); if (el) { el.classList.add('sai'); setTimeout(depois, 230); } else depois(); }
  // concluir ou adiar sem mexer no banco: dá para desfazer
  function alGuardar(ids, f, msg) {
    const s = alLer(), ant = JSON.stringify({ ok: s.ok, ad: s.ad, log: s.log }), L = ids.map(alAch).filter(a => a && !a.trava); if (!L.length) return;
    L.forEach(a => f(s, a)); alGravar(s); alPan = alSub = alMenu = null;
    alSair(L[0].id, alPintar); dshAviso(msg, () => { alGravar({ ...alLer(), ...JSON.parse(ant) }); alPintar(); });
  }
  const alFim = ids => (alSoltar(ids.map(alAch).filter(a => a && !a.trava)), alGuardar(ids, (s, a) => { const ks = a.ids.filter(k => !alFeito(a, k, s)); alMarcar(s, a.id, ks, 'Concluído'); alLog(s, a, ks, alTxt(a.t), 'Concluído sem ação'); }, ids.length > 1 ? 'Grupo concluído' : 'Concluído'));
  function alAdiar(id, q) {
    const d = new Date(); let ate = Date.now() + 36e5;
    if (q !== '1h') { d.setHours(8, 0, 0, 0); d.setDate(d.getDate() + (q === 'am' ? 1 : (8 - d.getDay()) % 7 || 7)); ate = d.getTime(); }
    alGuardar([id], (s, a) => { s.ad[a.id] = { ids: a.ids, ate }; if (alVistos) alIds([a]).forEach(k => alVistos.delete(k)); }, 'Volta ' + alQuando(ate));
  }
  // uma linha resolvida. banco = a ação mudou o dado que gera o alerta (ele sai mesmo se for urgente)
  function alPronto(a, p, res, banco) {
    const s = alLer(); alMarcar(s, a.id, [p.k], res); alLog(s, a, [p.k], p.n && p.n !== a.t ? p.n : alTxt(a.t), res); alGravar(s); alSub = null; alAcFeito(a, [p.k], res);
    if (banco) { a.ids = a.ids.filter(k => k !== p.k); if (a.pes.length > 1) a.pes = a.pes.filter(x => x !== p); if (!a.ids.length) dshAL = dshAL.filter(x => x !== a); }
    if (!alAch(a.id) || alEst(a, s) === 'feito') { alPan = null; alSair(a.id, alPintar); } else alPintar();
    dshAviso(res); if (banco) alAtualizar();
  }
  async function alOp(a, p, op) {
    if (op === 'zap') return alPronto(a, p, 'Conversa aberta no WhatsApp');
    if (op === 'cui') { if (a.loc.has(p.k)) { const s = alLer(); alMarcar(s, a.id, [p.k], 'Pedido aberto'); alGravar(s); } location.href = 'index.html#c-' + p.ped; return; }
    if (['vis', 'not', 'disc', 'ani', 'sub'].includes(op)) {
      if (op === 'disc' && !alNomes && pode('discipulado')) { const d = await dSeg(BS.todos(() => sb.rpc('membros_nomes'))); if (d) alNomes = d.filter(n => n.papel !== 'membro'); }
      alSub = { a: a.id, k: p.k, op }; alMenu = null; alCentral(); const f = $('alCp') || $('alCen').querySelector('[name=alSb]'); if (f) { f.focus(); f.scrollIntoView({ block: 'nearest' }); } return;
    }
    if (op === 'rec' && !await BS.excluir(`Recusar a entrada de ${p.n} na célula?`, '', { sim: 'Recusar', ic: 'person' })) return;
    const bs = $('alCen').querySelectorAll(`[data-alk="${CSS.escape(p.k)}"]`); bs.forEach(b => b.disabled = true);
    const { error } = await (op === 'apr' || op === 'rec' ? sb.rpc('responder_vinculo', { p_id: p.k, p_aceitar: op === 'apr' }) : sb.rpc('central_status', { p_id: p.k, p_status: op === 'res' ? 'resolvido' : 'recebido' }));
    if (error) { bs.forEach(b => b.disabled = false); return BS.alerta(error.message); }
    if (op === 'apr') carregarMembros();
    alPronto(a, p, { apr: 'Entrada na célula aprovada', rec: 'Pedido recusado', res: 'Responsável avisado', rcb: 'Aviso recebido' }[op], true);
  }
  async function alSalvar(wpp) {
    const a = alAch(alSub.a), p = a && a.pes.find(x => x.k === alSub.k), op = alSub.op, v = $('alCp') ? $('alCp').value.trim() : '', er = t => { const e = $('alErr'); if (e) e.textContent = t; ok.forEach(b => b.disabled = false); };
    const ok = [...$('alCen').querySelectorAll('[data-alok],[data-alzap]')]; if (!p) { alSub = null; return alCentral(); }
    if (op !== 'sub' && !v) return $('alCp').focus(); ok.forEach(b => b.disabled = true);
    if (op === 'vis' || op === 'not') {
      if (op === 'vis' && v < hojeISO()) return er('Escolha hoje ou uma data futura.');
      const dia = v.split('-').reverse().slice(0, 2).join('/'), { error } = await sb.rpc('acomp_nota_salvar', { p_id: null, p_membro: p.id, p_texto: op === 'vis' ? 'Visita marcada para ' + dia : v, p_tipo: op === 'vis' ? 'visita' : 'nota', p_retomar: op === 'vis' ? v : null });
      if (error) return er(error.message); alPronto(a, p, op === 'vis' ? 'Visita marcada para ' + dia : 'Anotação salva'); return alNotas(a);
    }
    if (op === 'disc') {
      const { error } = await sb.from('discipulados').insert({ igreja_id: eu.igreja_id, discipulador_id: v, discipulo_id: p.id });
      if (error) return er(/um_ativo|duplicate/.test(error.message) ? 'Esta pessoa já tem um discipulado ativo.' : error.message);
      return alPronto(a, p, 'Discipulador: ' + $('alCp').selectedOptions[0].textContent);
    }
    if (op === 'ani') {
      if (wpp) { window.open(zap(p.tel, v), '_blank', 'noopener'); await sb.rpc('marcar_parabens', { p_membro: p.id }); return alPronto(a, p, 'Parabéns aberto no WhatsApp', true); }
      const { data, error } = await sb.rpc('enviar_mensagem_app', { p_membro: p.id, p_tipo: 'aniversario', p_texto: v });
      if (error || data === 'sem_app') return er(error ? error.message : 'Esta pessoa ainda não usa o app.');
      return alPronto(a, p, 'Parabéns enviado pelo app', true);
    }
    if (op === 'sub') {
      const r = $('alCen').querySelector('[name=alSb]:checked'); if (!r) return er('Escolha uma pessoa.'); const nome = (p.subs.find(x => x.id === r.value) || {}).nome;
      const { data, error } = await sb.rpc('esc_por', { p_evento: p.ev, p_funcao: p.fn, p_membro: r.value }); if (error) return er(error.message);
      const av = []; if (data && data.indisponivel) av.push(nome + ' marcou que não pode servir nesta data.'); if (data && (data.conflitos || []).length) av.push(nome + ' também está na escala em:\n' + data.conflitos.join('\n'));
      alPronto(a, p, nome + ' na escala, esperando confirmar', true); if (aba === 'escala') telaEscala();
      if (av.length) await BS.avisar('A pessoa foi escalada, mas confira', { lista: av, p: 'A escala foi salva. Se for um problema, troque a pessoa na tela Escala.' });
    }
  }
  function alClique(e) {
    const b = e.target.closest('button,a'); if (!b) { if (alMenu) { alMenu = null; alCentral(); } return; }
    const d = b.dataset, art = b.closest('[data-al]'), a = art && alAch(art.dataset.al), lim = () => { alSub = null; alCentral(); };
    if ('alx' in d) return alFechar();
    if ('alsom' in d) { const s = alLer(); s.som = !s.som; alGravar(s); lim(); return alBip(false, true); }
    if ('alculto' in d) { alMenu = alMenu === '#culto' ? null : '#culto'; return lim(); }
    if (d.alct) return alCulto(+d.alct);
    if (d.alseg) { alAba = d.alseg; alPan = alMenu = null; return lim(); }
    if (d.alfil) { alFil = d.alfil; alMenu = null; return lim(); }
    if (d.algrp) return alFim(alVis().filter(x => x.cat === d.algrp && !x.trava && (alFil === 'todos' || x.mod === alFil)).map(x => x.id));
    if (d.alpan) { alPan = alPan === d.alpan ? null : d.alpan; alMenu = null; lim(); if (alPan && a) alNotas(a); return; }
    if (d.aldep) { alMenu = alMenu === d.aldep ? null : d.aldep; return lim(); }
    if (d.alad) return alAdiar(alMenu, d.alad);
    if (d.alfim) return alFim([d.alfim]);
    if (d.alcui && a) return alCuidar(a);
    if (d.alvolta) { const s = alLer(); delete s.ad[d.alvolta]; alGravar(s); if (alVistos && a) alIds([a]).forEach(k => alVistos.add(k)); return alPintar(); }
    if (d.alreab) { const s = alLer(), x = s.log.splice(+d.alreab, 1)[0]; if (x) { x.k.forEach(k => { if (s.ok[x.i]) delete s.ok[x.i][k]; }); delete s.ad[x.i]; alGravar(s); } return alPintar(); }
    if ('alcanc' in d) return lim();
    if ('alok' in d) return alSalvar(); if ('alzap' in d) return alSalvar(true);
    if (d.alop && a) { const p = a.pes.find(x => x.k === d.alk); if (p) alOp(a, p, d.alop); }
  }
  function alCulto(h) {
    const s = alLer(), g = alGuard; s.culto = h > 0 ? Date.now() + h * 36e5 : h; alGravar(s); alGuard = 0; alMenu = alSub = null; alSino(); if (alOn()) alCentral();
    dshAviso(h ? 'Modo culto ligado' : g ? `Modo culto desligado · ${g} aviso${g > 1 ? 's' : ''} guardado${g > 1 ? 's' : ''}` : 'Modo culto desligado');
  }
  function alBip(urg, teste) {
    const s = alLer(); if (!s.som || (s.culto && !teste)) return;
    try { const c = alBip.c = alBip.c || new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume();
      (urg ? [660, 880] : [880]).forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .16; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.09, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .4); }); } catch (e) {}
  }
  // ---- aviso flutuante: urgente que chega fica até a pessoa fechar; os outros somem em 8 s
  function alToast(a, fixo) {
    let z = $('dshToasts'); if (!z) { z = document.createElement('div'); z.id = 'dshToasts'; z.className = 'dsh-toasts'; z.setAttribute('aria-live', 'polite'); document.body.appendChild(z); }
    z.querySelectorAll('[data-av]').forEach(x => { if (x.dataset.av === a.id) x.remove(); });
    const t = document.createElement('div'); t.className = 'dsh-toast ' + a.cat; t.dataset.av = a.id;
    t.innerHTML = `<div class="in"><span class="dsh-al ${a.cat}"><span class="ic">${alIc(a.ic)}</span></span><div class="t"><b>${a.t}</b><small>${AL_MOD[a.mod]} · ${a.s}</small>
      <div class="acs"><button type="button" class="btn peq pri" data-v>Ver</button>${a.trava ? '' : '<button type="button" class="btn peq" data-c>Depois</button>'}</div></div><button type="button" class="x" data-x aria-label="Fechar aviso">${alIc('x', 1)}</button></div>${fixo ? '' : '<div class="bar"></div>'}`;
    const sai = () => { t.classList.add('sai'); setTimeout(() => t.remove(), 260); };
    if (!fixo) t.querySelector('.bar').addEventListener('animationend', sai);
    t.querySelector('[data-x]').onclick = sai; t.querySelector('[data-v]').onclick = () => { t.remove(); alAbrir(a.id); };
    const c = t.querySelector('[data-c]'); if (c) c.onclick = () => { t.remove(); alAdiar(a.id, '1h'); };
    z.prepend(t); while (z.children.length > 3) ([...z.children].reverse().find(x => !x.classList.contains('urg')) || z.lastChild).remove();
    const s = $('btSinoP'); if (s) { s.classList.remove('pulsa'); void s.offsetWidth; s.classList.add('pulsa'); }
  }
  // na 1ª carga só os urgentes; depois, o que for novo (ou o que voltou de "lembrar depois")
  function alNovos() {
    const V = alVis(), prim = !alVistos, s = alLer(); if (prim) alVistos = new Set();
    const nv = V.filter(a => a.cat === 'urg' || !prim).filter(a => alIds([a]).some(k => !alVistos.has(k))); alIds(V).forEach(k => alVistos.add(k));
    // o aviso na tela de um alerta que já foi resolvido some sozinho
    const z = $('dshToasts'); if (z) z.querySelectorAll('[data-av]').forEach(x => { if (!V.some(a => a.id === x.dataset.av)) x.remove(); });
    const mostra = s.culto ? nv.filter(a => a.cat === 'urg') : nv.filter(a => a.cat !== 'cel'); if (s.culto) alGuard += nv.length - mostra.length;
    if (!mostra.length) return; if (!prim) alBip(mostra.some(a => a.cat === 'urg'));
    if (alOn()) { alNovo = mostra[0].id; return; }
    mostra.slice(0, prim ? 2 : 3).reverse().forEach(a => alToast(a, !prim && a.cat === 'urg'));
  }
  // busca de novo, em qualquer tela, sem mexer no que está aberto
  async function alAtualizar() {
    if (!eu) return; if (alOcup) { alDeNovo = true; return; } alOcup = true;
    try { await montarDash(null, true); } catch (e) { BS.registrarErro('painel', 'alertas: ' + (e && e.message), e && e.stack); }
    alOcup = false; if (alDeNovo) { alDeNovo = false; alAtualizar(); }
  }
  // a cada 30 s: lembretes que venceram, chamado novo do Kids ou da mídia (consulta leve) e, de tempos em tempos, tudo
  async function alTique() {
    if (!eu || document.visibilityState !== 'visible') return;
    if (dshAL) { alNovos(); alPintar(); }
    if (Date.now() - alUlt > (aba === 'inicio' ? 55000 : 115000)) return alAtualizar();
    if (podeCentral() || (!recursosOff.includes('infantil') && (perms.has('infantil') || funcoes.has('kids')))) {
      const d = await dSeg(sb.from('central_avisos').select('id,status').gte('criado_em', new Date(Date.now() - 864e5).toISOString()).order('criado_em', { ascending: false }).limit(80)); if (!d) return;
      const k = d.map(x => x.id + x.status).join(), mudou = alCav !== null && alCav !== k; alCav = k; if (mudou) alAtualizar();
    }
  }
  // 1.73: no Início, o próprio painel já carrega os alertas
  function alIniciar() { if (aba !== 'inicio') alAtualizar(); setInterval(alTique, 30000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') alTique(); }); }
  document.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && e.key.toLowerCase() === 'n' && eu) { e.preventDefault(); return alOn() ? alFechar() : alAbrir(); }
    if (!alOn()) return;
    if (e.key === 'Escape') { if (alMenu || alSub) { alMenu = alSub = null; alCentral(); $('alCen').focus(); } else alFechar(); }
    else if (e.key === 'Tab') { const f = [...$('alCen').querySelectorAll('button,a[href],input,select,textarea')].filter(x => !x.disabled), p = f[0], u = f[f.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === p || at === $('alCen'))) { e.preventDefault(); u.focus(); } else if (!e.shiftKey && at === u) { e.preventDefault(); p.focus(); } }
  });
  window.addEventListener('popstate', () => alFechar(true));
  // ---- tarefa demorada: faixa discreta no topo, some no fim. p = 0 a 100, ou nada quando não dá para medir
  function alTarefa(t, p) {
    let z = $('alTar'); if (!z) { z = document.createElement('div'); z.id = 'alTar'; z.className = 'al-tar'; z.setAttribute('role', 'status'); document.body.appendChild(z); }
    z.classList.toggle('on', !!t); if (!t) return; z.classList.toggle('ind', p == null); z.style.setProperty('--p', (p || 0) + '%'); z.textContent = t;
  }
  function alHtml() { return `<aside class="card dsh-alc" id="dshAlc">${alCorpo()}</aside>`; }
  // 1.74 · dados do Início: uma chamada (inicio_dados, SQL 57) traz vários blocos, com as mesmas permissões de antes.
  // INI = a consulta de cada bloco, usada só se o SQL 57 ainda não foi rodado ou se um bloco falhar.
  const iniOntem = () => new Date(Date.now() - 864e5).toISOString();
  const INI = {
    cels: () => sb.from('celulas').select('*').eq('ativo', true),
    pes: () => BS.todos(() => sb.rpc('membros_para_celula').order('nome').order('id')),
    encs: () => BS.todos(() => sb.from('celula_encontros').select('celula_id,data,presentes').gte('data', dMenos(70)).order('data', { ascending: false }).order('id')),
    integ: () => sb.rpc('integracao_situacao'),
    ora: () => sb.from('pedidos_oracao').select('id').eq('status', 'pendente'),
    peds: () => sb.rpc('vinculo_pedidos_lista'),
    disc: () => sb.rpc('painel_discipulados'),
    ag: () => sb.from('agenda').select('*').eq('ativo', true),
    env: () => sb.from('envios_log').select('tipo,push_falha,criado_em').gte('criado_em', iniOntem()),
    errs: () => sb.from('erros_log').select('id,status,igreja_id').eq('igreja_id', eu.igreja_id).neq('status', 'resolvido'),
    cuid: () => sb.rpc('cuidado_lista'),
    sU: () => sb.from('infantil_sessoes').select('*').lte('data', hojeISO()).order('data', { ascending: false }).order('hora', { ascending: false }).limit(1),
    sP: () => sb.from('infantil_sessoes').select('*').gt('data', hojeISO()).order('data').order('hora').limit(3),
    infL: async () => { const s = await INI.sU(); return s.error || !s.data[0] ? { data: [] } : sb.rpc('infantil_lista', { p_sessao: s.data[0].id }); },
    cav: () => sb.from('central_avisos').select('*').gte('criado_em', iniOntem()).order('criado_em', { ascending: false }),
    anis: () => sb.rpc('aniversariantes'),
    tst: () => sb.from('testemunhos').select('id,nome,titulo').eq('status', 'pendente').order('criado_em', { ascending: false }).limit(20),
    escA: () => sb.rpc('esc_alertas'),
    acR: () => sb.rpc('acomp_retomar'),
    finA: () => sb.rpc('fin_pagar_alertas'),
    invA: () => sb.rpc('inv_alertas'),
    lgpdP: () => sb.rpc('lgpd_pedidos_abertos'), // 1.85 (SQL 69)
    modo: () => sb.from('igrejas').select('vinculo_modo').eq('id', eu.igreja_id).maybeSingle().then(r => ({ data: r.data && r.data.vinculo_modo })) };
  let iniSem = false; // true = o banco ainda não tem o inicio_dados
  async function iniDados(ch) {
    const r = {}; if (!ch.length) return r;
    let d = null;
    if (!iniSem) { const x = await Promise.resolve(sb.rpc('inicio_dados', { p_chaves: ch, p_hoje: hojeISO() })).catch(() => ({ error: {} }));
      if (!x.error) d = x.data; else if (x.error.code === 'PGRST202') iniSem = true; }
    const er = (d && d._erros) || {};
    await Promise.all(ch.map(async k => { r[k] = d && k in d ? d[k] : d && /Acesso negado/.test(er[k] || '') ? null : await dSeg(INI[k]()); }));
    return r;
  }
  // blocos que cada perfil usa no Início (mesmas condições de sempre)
  function iniChaves() {
    const on = k => !recursosOff.includes(k), past = !eu.restrito, vInf = on('infantil') && (souAdmin || perms.has('infantil') || funcoes.has('kids')), c = ['ag'], S = (sim, ...ks) => { if (sim) c.push(...ks); };
    S(past && on('celulas'), 'cels', 'encs'); S(past, 'pes', 'peds', 'cuid', 'anis'); S(past && on('integracao'), 'integ'); S(pode('oracao'), 'ora'); S(past && on('discipulado'), 'disc');
    S(souAdmin, 'env', 'errs'); S(vInf, 'sU', 'sP', 'infL'); S(vInf || podeCentral(), 'cav'); S(pode('testemunhos'), 'tst'); S(escPode, 'escA');
    S(past && (souAdmin || PF.has('lider') || PF.has('pastor') || PF.has('presidente')), 'acR');
    S(finPode() && (souAdmin || perms.has('fin_lancar') || perms.has('fin_gerir')), 'finA'); // 1.66
    S(invPode, 'invA'); // 1.77
    S(souAdmin, 'lgpdP'); // 1.85 · pedidos de exclusão de conta (LGPD)
    return c;
  }
  // ja: o que o telaInicio já buscou (d) ou está buscando (resto)
  async function montarDash(box, so, ja) {
    if (!box && !so) return;
    const pastoral = !eu.restrito, lider = pastoral && !souAdmin && PF.has('lider'); // 1.46: visão de líder só para o perfil Líder
    const vInf = !recursosOff.includes('infantil') && (souAdmin || perms.has('infantil') || funcoes.has('kids'));
    const vMid = podeCentral(), kEmb = vInf && pode('infantil'); // 1.44: Líder do Kids / admin veem o Painel do Kids no Início
    const hj = hojeISO(), agoraD = new Date();
    const ch = iniChaves(), DD = ja ? { ...ja.d, ...await ja.resto } : await iniDados(ch);
    const [cels, pes, encs, integ, ora, peds, disc, ag, env, errs, cuid, sU, sP, cav, anis, tst, escA, acR, finA, infL, invA, lgpdP] =
      ['cels', 'pes', 'encs', 'integ', 'ora', 'peds', 'disc', 'ag', 'env', 'errs', 'cuid', 'sU', 'sP', 'cav', 'anis', 'tst', 'escA', 'acR', 'finA', 'infL', 'invA', 'lgpdP'].map(k => ch.includes(k) ? DD[k] ?? null : null);
    if (!so && !$(box.id)) return alUlt ? undefined : alAtualizar(); // saiu da tela enquanto carregava
    // 1.70: recusas da escala → quem pode substituir (e se a vaga já foi preenchida por outra pessoa)
    const recA = (escA || []).filter(x => x.tipo === 'recusa'), escD = [];
    if (recA.length) { const ms = [...new Set(recA.map(x => isoMes(new Date(x.inicio))))].slice(0, 2);
      const [dl, ...dd] = await Promise.all([dSeg(sb.rpc('dep_lista')), ...ms.map(m => dSeg(sb.rpc('esc_dados', { p_mes: m })))]); escD.push(dl || [], ...dd.filter(Boolean)); if (!so && !$(box.id)) return; }

    // ---- células
    const P = pes || [], E = encs || [], CL = (cels || []).filter(c => souAdmin || pode('celulas') || c.lider_id === eu.id || P.some(p => p.celula_id === c.id));
    const minhas = CL.filter(c => c.lider_id === eu.id);
    const encDe = id => E.filter(e => e.celula_id === id), memDe = id => P.filter(p => p.celula_id === id);
    const semRel = CL.filter(c => { const u = encDe(c.id)[0]; return !u || u.data < dMenos(8); });
    const ausentes = []; CL.forEach(c => { const u3 = encDe(c.id).slice(0, 3); if (u3.length < 3) return;
      memDe(c.id).forEach(p => { if (p.id !== eu.id && u3.every(e => !(e.presentes || []).includes(p.id))) ausentes.push({ ...p, cel: c.nome, ue: u3[0].data }); }); });
    const pres = CL.map(c => { const u = encDe(c.id)[0], m = memDe(c.id).length; return u && m && u.data >= dMenos(14) ? [(u.presentes || []).length, m] : null; }).filter(Boolean);
    const presMed = pres.length ? Math.round(pres.reduce((s, x) => s + x[0], 0) * 100 / pres.reduce((s, x) => s + x[1], 0)) : null;
    const semana = (de, ate) => E.filter(e => e.data > dMenos(ate) && e.data <= dMenos(de));
    const s0 = semana(0, 7), s1 = semana(7, 14);
    // ---- integração: em que etapa cada pessoa parou (ordem das etapas como vem do banco)
    const etapas = [], pess = new Map();
    (integ || []).forEach(l => { if (!etapas.includes(l.titulo)) etapas.push(l.titulo); let p = pess.get(l.membro_id);
      if (!p) pess.set(l.membro_id, p = { id: l.membro_id, nome: l.nome, tel: l.telefone, criado: l.criado_em, et: [] }); p.et.push(l); });
    const parouEm = new Map(etapas.map(t => [t, []])); let integParados = 0; const recem = [];
    pess.forEach(p => { const f = p.et.find(e => !e.feito); if (!f) return; parouEm.get(f.titulo).push(p); const dd = diasDesde(p.criado) ?? 0; if (dd >= 2) integParados++; else recem.push(p); });
    // ---- membros (painel_admin já respeita a área)
    const M = pastoral ? membros : [], ativ = M.filter(r => r.ativado), d = r => diasDesde(r.ultima_atividade || r.ultimo_acesso) ?? 999;
    const novos30 = M.filter(r => (diasDesde(r.criado_em) ?? 999) <= 30).length, estudaram = ativ.filter(r => d(r) < 7).length;
    const convL = M.filter(r => !r.ativado && r.membro_id !== eu.id && (diasDesde(r.criado_em) ?? 0) >= 2), convites = convL.length;
    const discMeus = (disc || []).filter(x => x.status === 'ativo' && (souAdmin || x.discipulador_id === eu.id));
    const discPar = discMeus.filter(x => (diasDesde((x.ultimo || x.inicio) + 'T12:00') ?? 0) >= 15);
    const pedCel = (peds || []).filter(p => p.status === 'pendente' && p.posso_responder);
    // 1.70: os pedidos que EU fiz não contam; novo, passado para mim ou devolvido para mim = esperando
    const cuidA = (cuid || []).filter(x => !x.meu && !/conclu|encerr|fech|arquiv|resolv/i.test(String(x.status || ''))), cuidN = cuidA.filter(x => x.status === 'novo' || (x.status === 'encaminhado' && x.pastor_id === eu.id) || (x.status === 'devolvido' && x.lider_id === eu.id)), cuidL = cuidA.filter(x => x.status === 'lido');
    const envF = (env || []).filter(x => x.push_falha > 0 || x.tipo === 'falha'), falhas = envF.length;
    const CAV = cav || [], kidsAb = CAV.filter(x => x.origem === 'kids' && x.status !== 'resolvido'), ctNovos = CAV.filter(x => x.status === 'novo');
    const L = infL || [], naSala = L.filter(x => x.status === 'presente'), comAlerta = L.filter(x => x.status !== 'reservado' && x.tem_alerta);
    const ultHoje = sU && sU[0] && sU[0].data === hj;
    const aniHoje = (anis || []).filter(a => +a.dia === agoraD.getDate() && +a.mes === agoraD.getMonth() + 1 && !a.parabenizado);
    const nomes = (l, k) => l.slice(0, 2).map(x => esc(String(x[k] || '').split(' ').slice(0, 2).join(' '))).join(' · ') + (l.length > 2 ? ' · +' + (l.length - 2) : '');
    const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // ---- 1) 1.46 · alertas: lista única (urgente, hoje, celebração), cada perfil só recebe o que é do seu ministério
    const ORG = { kids: 'Kids', estacionamento: 'Estacionamento', lideranca: 'Liderança' };
    const AL = [];
    const nm = x => String(x || '').split(' ').slice(0, 2).join(' ');
    // 1.70: ids = o que o alerta representa; o = { em, trava, loc, pes, bt }
    const A = (id, cat, ic, t, s, ids, bts, det, o = {}) => AL.push({ id, cat, ic, t, s, ids: [...new Set([].concat(ids).map(String))], bts: bts || [], det: det || [], mod: alMod(id), em: o.em, trava: !!o.trava, loc: o.loc || new Set(), pes: o.pes || [], bt: o.bt });
    const pri = x => String(x || '').split(' ')[0], euN = pri(eu.nome), ult = l => l.map(x => x.criado_em).filter(Boolean).sort().pop();
    const opP = tel => [tel && 'zap', podeAcomp() && 'vis', podeAcomp() && 'not'].filter(Boolean), dBR = d => d ? new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
    const B = (t, attr, pri) => [t, attr, pri ? 'pri' : ''];
    // urgentes
    if (vInf && kidsAb.length) A('kids', 'urg', 'megaphone', kidsAb.length === 1 ? 'Chamado do Kids em aberto' : kidsAb.length + ' chamados do Kids em aberto', esc(String(kidsAb[0].texto || '').slice(0, 90)), kidsAb.map(x => x.id), vMid ? [] : [B('Ver avisos', 'data-aba="avisar"', 1)], kidsAb.map(x => [hora(x.criado_em), esc(String(x.texto || ''))]),
      { em: ult(kidsAb), trava: 1, bt: 'Ver chamados', pes: vMid ? kidsAb.map(x => ({ k: x.id, n: String(x.texto || '').slice(0, 90), d: hora(x.criado_em), ops: ['res'] })) : [] });
    else if (vMid && ctNovos.length) A('central', 'urg', 'megaphone', ctNovos.length === 1 ? 'Aviso novo na Central' : ctNovos.length + ' avisos novos na Central', nomes(ctNovos, 'texto'), ctNovos.map(x => x.id), [B('Abrir Central', 'data-aba="central"')], [],
      { em: ult(ctNovos), trava: 1, bt: 'Ver avisos', pes: ctNovos.map(x => ({ k: x.id, n: String(x.texto || '').slice(0, 90), d: (ORG[x.origem] || x.origem) + ' · ' + hora(x.criado_em), ops: ['rcb'] })) });
    if (vInf && ultHoje && naSala.length) A('sala', 'urg', 'baby', naSala.length + ' criança(s) ainda na sala', 'Culto de hoje sem check-out', naSala.map(x => x.id || x.nome), [B('Abrir leitor de QR', 'data-aba="sala"', 1)], naSala.map(x => [esc(x.turma || 'Sem turma'), esc(x.nome)]), { trava: 1 });
    // pedidos protegidos: só o tipo e a data (o conteúdo é cifrado). "Esperando" = novo, ou passado para mim; os já lidos viram lembrete comum
    const cdT = x => (x.tipo === 'ajuda' ? 'Pedido de ajuda' : 'Pedido de oração'), cdP = l => l.map(x => ({ k: x.id + x.status, ped: x.id, n: cdT(x), d: new Date(x.criado_em).toLocaleDateString('pt-BR'), ops: ['cui'] }));
    if (cuidN.length) A('cuid', 'urg', 'lock', cuidN.length === 1 ? cdT(cuidN[0]) + ' esperando você' : cuidN.length + ' pedidos de cuidado esperando você', 'Conteúdo protegido. Abre com a sua senha de orações.', cuidN.map(x => x.id + x.status), [], [], { em: ult(cuidN), trava: 1, loc: new Set(cuidN.filter(x => x.status !== 'novo').map(x => x.id + x.status)), bt: 'Ver pedidos', pes: cdP(cuidN) });
    if (cuidL.length) A('cuidand', 'hoje', 'lock', cuidL.length === 1 ? '1 pedido de cuidado em andamento' : cuidL.length + ' pedidos de cuidado em andamento', 'Você já abriu. Falta marcar como concluído.', cuidL.map(x => x.id), [B('Abrir a caixa', 'data-href="index.html#cuidado"', 1)], cuidL.map(x => [new Date(x.criado_em).toLocaleDateString('pt-BR'), cdT(x)]), { em: ult(cuidL) });
    if (souAdmin && falhas) A('envios', 'hoje', 'mail', falhas + ' envio(s) com falha', 'Push ou e-mail nas últimas 24h', envF.map(x => x.criado_em), [B('Ver', 'data-aba="saude"', 1)], [], { em: ult(envF) });
    // hoje
    if (vInf && ultHoje && comAlerta.length) A('cuidesp', 'hoje', 'alert', comAlerta.length + ' criança(s) com cuidado especial presente(s)', nomes(comAlerta, 'nome'), comAlerta.map(x => hj + (x.id || x.nome)), [B('Abrir leitor de QR', 'data-aba="sala"')], comAlerta.map(x => [esc(x.turma || 'Sem turma'), esc(x.nome)]));
    if (pedCel.length) A('pedcel', 'hoje', 'mail', pedCel.length === 1 ? `${esc(pedCel[0].membro)} quer entrar na célula` : pedCel.length + ' pedidos para entrar na célula', pedCel.map(p => esc(String(p.membro).split(' ')[0]) + ' → ' + esc(p.celula)).slice(0, 2).join(' · ') + (pedCel.length > 2 ? ' · +' + (pedCel.length - 2) : ''), pedCel.map(p => p.id), [], [], { em: ult(pedCel), bt: 'Responder', pes: pedCel.map(p => ({ k: String(p.id), n: p.membro, d: 'Para a ' + p.celula, ops: ['apr', 'rec'] })) });
    const podeDisc = !recursosOff.includes('discipulado') && (pode('discipulado') || PF.has('lider')), boas = p => `Oi, ${pri(p.nome)}! Que alegria ter você na ${nomeIgreja}. Posso te ajudar com os próximos passos? 🙏 ${euN}`;
    if (recem.length) A('recem', 'hoje', 'sprout', recem.length === 1 ? `${esc(recem[0].nome)} acabou de chegar` : recem.length + ' pessoas novas chegando', recem.length === 1 ? 'Faça o primeiro contato' : nomes(recem, 'nome') + ' · faça o primeiro contato', recem.map(p => p.id), [], [],
      { em: recem.map(p => p.criado).sort().pop(), bt: 'Acolher', pes: recem.map(p => ({ k: p.id, id: p.id, n: p.nome, d: diasDesde(p.criado) ? 'Chegou ontem' : 'Chegou hoje', tel: p.tel, msg: boas(p), ops: [podeDisc && 'disc', p.tel && 'zap', podeAcomp() && 'not'].filter(Boolean) })) });
    // 1.48: dia de célula → abrir o QR de presença
    const hzHoje = c => { const d = new Date().getDay(), hs = (c.horarios || []).length ? c.horarios : (c.dia_semana != null && c.hora ? [{ d: c.dia_semana, h: String(c.hora).slice(0, 5) }] : []); return hs.filter(h => h.d === d).map(h => h.h).sort()[0]; };
    if (lider) minhas.filter(c => hzHoje(c) && (encDe(c.id)[0] || {}).data !== dMenos(0)).forEach(c => A('hojecel_' + c.id, 'hoje', 'clipboard', `Encontro hoje às ${esc(hzHoje(c))}`, `${esc(c.nome)} · abra o QR de presença na hora do encontro`, dMenos(0), [B('Abrir QR de presença', 'data-href="index.html#celqr"', 1)]));
    if (lider) minhas.filter(c => semRel.includes(c) && !hzHoje(c)).forEach(c => A('pres_' + c.id, 'hoje', 'clipboard', `Presença da ${esc(c.nome)}`, 'Nenhum encontro lançado nos últimos 8 dias', (encDe(c.id)[0] || {}).data || '-', [B('Lançar presença', 'data-aba="celulas"', 1)]));
    if (pastoral) {
      const par = []; pess.forEach(p => { const f = p.et.find(e => !e.feito); if (f && (diasDesde(p.criado) ?? 0) >= 2) par.push({ k: p.id + '·' + f.titulo, id: p.id, n: p.nome, d: f.titulo + ' · há ' + diasDesde(p.criado) + ' dias', tel: p.tel, msg: boas(p), ops: opP(p.tel) }); });
      if (integParados) A('integ', 'hoje', 'sprout', integParados + ' pessoa(s) parada(s) na Integração', 'Há 2 dias ou mais na mesma etapa', par.map(p => p.k), [B('Abrir Integração', 'data-aba="integracao"')], [], { pes: par });
      if (!lider && semRel.length) A('celsem', 'hoje', 'home', semRel.length + ' célula(s) sem encontro lançado', nomes(semRel, 'nome'), semRel.map(c => c.id + ((encDe(c.id)[0] || {}).data || '')), [B('Ver células', 'data-aba="celulas"')], semRel.map(c => [encDe(c.id)[0] ? 'Último: ' + dataBR(encDe(c.id)[0].data) : 'Nenhum lançado', esc(c.nome)]));
      if (ausentes.length) A('aus', 'hoje', 'trenddown', ausentes.length === 1 ? `${esc(nm(ausentes[0].nome))} faltou 3 encontros seguidos` : ausentes.length + ' pessoas faltaram 3 encontros seguidos', ausentes.length === 1 ? esc(ausentes[0].cel) : nomes(ausentes, 'nome'), ausentes.map(p => p.id + p.ue), [], [],
        { pes: ausentes.map(p => ({ k: p.id + p.ue, id: p.id, n: p.nome, d: p.cel + ' · último encontro em ' + dBR(p.ue), tel: p.telefone, msg: `Oi, ${pri(p.nome)}! Sentimos sua falta na ${p.cel}. Está tudo bem? Estamos orando por você. 🙏 ${euN}`, ops: opP(p.telefone) })) });
      if ((ora || []).length) A('ora', 'hoje', 'heart', (ora || []).length + ' pedido(s) de oração novo(s)', 'Aguardando a liderança', (ora || []).map(x => x.id), [B('Ver', 'data-aba="oracao"')]);
      if (discPar.length) A('disc', 'hoje', 'disc', discPar.length === 1 ? `Discipulado de ${esc(nm(discPar[0].discipulo))} parado` : discPar.length + ' discipulados parados', 'Sem encontro há 15 dias ou mais', discPar.map(x => x.discipulo_id + (x.ultimo || '')), [], [],
        { pes: discPar.map(x => ({ k: x.discipulo_id + (x.ultimo || ''), id: x.discipulo_id, n: x.discipulo, d: x.ultimo ? 'Último encontro: ' + dBR(x.ultimo) : 'Sem encontro', tel: x.discipulo_tel, msg: `Oi, ${pri(x.discipulo)}! Vamos marcar nosso próximo encontro? 🙏 ${euN}`, ops: opP(x.discipulo_tel) })) });
      if (convites) A('conv', 'hoje', 'feather', convites + ' convite(s) não aceito(s)', 'Cadastrados há 2 dias ou mais sem entrar no app', convL.map(r => r.membro_id), [B('Ver e reenviar', 'data-aba="membros"')]);
    }
    if (souAdmin && (errs || []).length) A('erros', 'hoje', 'pulse', (errs || []).length + ' erro(s) do app em aberto', 'Painel → Saúde', (errs || []).map(x => x.id), [B('Ver', 'data-aba="saude"')]);
    if (alertasP) A('app', 'hoje', 'bell', alertasP + ' alerta(s) novo(s) para você no app', 'Recados, mensagens e avisos pessoais', alertasIds.length ? alertasIds : ['n' + alertasP], [B('Abrir', 'data-href="index.html#alertas"', 1)]);
    // celebrações
    if (aniHoje.length) A('ani', 'cel', 'cake', aniHoje.length === 1 ? `${esc(aniHoje[0].nome)} faz aniversário hoje` : aniHoje.length + ' aniversariantes hoje', aniHoje.length === 1 ? [aniHoje[0].idade && aniHoje[0].idade + ' anos', esc(aniHoje[0].celula || '')].filter(Boolean).join(' · ') : nomes(aniHoje, 'nome'), aniHoje.map(a => a.membro_id + hj.slice(0, 4)), [], [],
      { pes: aniHoje.map(a => ({ k: a.membro_id + hj.slice(0, 4), id: a.membro_id, n: a.nome, d: [a.idade && a.idade + ' anos', a.celula].filter(Boolean).join(' · '), tel: a.telefone, app: a.tem_app, msg: textoAniv(a, idxAniv(a)), ops: ['ani'] })) });
    const cem = CL.filter(c => { const u = encDe(c.id)[0], m = memDe(c.id).length; return u && m >= 3 && u.data >= dMenos(7) && (u.presentes || []).length >= m; });
    if (cem.length) A('cem', 'cel', 'sparkles', cem.length === 1 ? `${esc(cem[0].nome)} teve 100% de presença` : cem.length + ' células com 100% de presença', 'No encontro desta semana', cem.map(c => c.id + (encDe(c.id)[0] || {}).data), [B('Ver células', 'data-aba="celulas"')], cem.map(c => [dataBR(encDe(c.id)[0].data), esc(c.nome)]));
    if ((tst || []).length) A('test', 'cel', 'sparkles', (tst || []).length === 1 ? 'Testemunho novo para publicar' : (tst || []).length + ' testemunhos novos para publicar', nomes(tst, 'nome'), (tst || []).map(x => x.id), [B('Ler', 'data-aba="testemunhos"', 1)], (tst || []).map(x => [esc(nm(x.nome)), esc(x.titulo || '')]));
    // 1.53 · escala de serviço: recusas, vagas abertas e quem não confirmou (próximos 7 dias)
    if (escA && escA.length) {
      const q = x => new Date(x.inicio).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' ' + hora(x.inicio), eb = [B('Abrir escala', 'data-aba="escala"', 1)];
      const [deps = [], ...mD] = escD, rec = []; let recT = true;
      recA.forEach(x => { const D = mD.find(m => (m.itens || []).some(i => i.id === x.id)), it = D && D.itens.find(i => i.id === x.id), dp = it && deps.find(d => d.funcoes.some(f => f.id === it.funcao_id)), fn = dp && dp.funcoes.find(f => f.id === it.funcao_id), ev = it && D.eventos.find(e => e.id === it.evento_id);
        if (!fn || !ev) { recT = false; return rec.push({ ...x, ops: [] }); } // não achou o item: só abre a Escala, e dá para concluir
        const vivos = D.itens.filter(i => i.evento_id === ev.id && i.status !== 'recusado'), na = vivos.filter(i => i.funcao_id === fn.id); if (na.length >= fn.vagas) return; // a vaga já foi preenchida
        const dia = dISO(new Date(ev.inicio)), t0 = new Date(ev.inicio).getTime(), hrD = id => D.itens.some(i => i.membro_id === id && i.status !== 'recusado' && Math.abs(new Date((D.eventos.find(e => e.id === i.evento_id) || {}).inicio).getTime() - t0) < 108e5);
        const subs = dp.membros.filter(m => m.id !== it.membro_id && !na.some(i => i.membro_id === m.id)).map(m => ({ id: m.id, nome: m.nome, av: (D.indisp || []).some(z => z.membro_id === m.id && z.de <= dia && dia <= z.ate) ? 'indisponível nesta data' : D.itens.some(i => i.evento_id === ev.id && i.membro_id === m.id && i.status === 'recusado') ? 'recusou este culto' : hrD(m.id) ? 'já serve neste horário' : '' })).sort((a, b) => !!a.av - !!b.av);
        rec.push({ ...x, ev: ev.id, fn: fn.id, subs, ops: dp.posso ? ['sub'] : [] }); });
      const vag = escA.filter(x => x.tipo === 'vaga'), pen = escA.filter(x => x.tipo === 'pend'), trc = escA.filter(x => x.tipo === 'troca');
      if (rec.length) A('escrec', 'urg', 'alert', rec.length === 1 ? `${esc(String(rec[0].nome).split(' ')[0])} não pode servir` : rec.length + ' recusas na escala', `${esc(rec[0].dep)} · ${esc(rec[0].funcao)} · ${q(rec[0])}${rec.length === 1 && rec[0].motivo ? ' · “' + esc(rec[0].motivo) + '”' : ''}`, rec.map(x => x.id), rec.every(x => x.ops.length) ? [B('Abrir escala', 'data-aba="escala"')] : eb, [],
        { trava: recT, bt: 'Ver recusas', pes: rec.map(x => ({ k: String(x.id), n: x.nome, d: `${x.dep} · ${x.funcao} · ${q(x)}${x.motivo ? ' · ' + x.motivo : ''}`, ev: x.ev, fn: x.fn, subs: x.subs, ops: x.ops })) });
      if (vag.length) A('escvag', 'hoje', 'clipboard', vag.length === 1 ? 'Vaga aberta na escala' : vag.length + ' vagas abertas na escala', `${esc(vag[0].dep)} · ${esc(vag[0].funcao)} · ${q(vag[0])}`, vag.flatMap(x => Array.from({ length: Math.min(20, +x.faltam || 1) }, (_, n) => x.id + '·' + (x.funcao || '') + n)), eb,
        vag.map(x => [q(x), `${esc(x.dep)} · ${esc(x.funcao)} · falta${x.faltam > 1 ? 'm ' + x.faltam : ' 1'} · ${esc(x.evento)}`]));
      if (pen.length) A('escpen', 'hoje', 'clipboard', pen.length === 1 ? `${esc(String(pen[0].nome).split(' ')[0])} ainda não confirmou` : pen.length + ' pessoas ainda não confirmaram', 'Escalados para as próximas 48 h', pen.map(x => x.id), eb,
        pen.map(x => [q(x), `${esc(x.nome)} · ${esc(x.dep)} · ${esc(x.funcao)}`]));
      // 1.56 · troca pedida e ninguém assumiu (próximas 48 h)
      if (trc.length) A('esctrc', 'hoje', 'clipboard', trc.length === 1 ? `${esc(String(trc[0].nome).split(' ')[0])} pediu troca` : trc.length + ' trocas sem ninguém assumir', 'Ninguém assumiu ainda · próximas 48 h', trc.map(x => x.id), eb,
        trc.map(x => [q(x), `${esc(x.nome)} · ${esc(x.dep)} · ${esc(x.funcao)}`]));
    }
    // 1.57 · "me lembrar de retomar" (anotações do Acompanhamento) que venceram
    if (acR && acR.length) A('acret', 'hoje', 'clock', acR.length === 1 ? `Retomar contato com ${esc(String(acR[0].nome).split(' ')[0])}` : acR.length + ' contatos para retomar', 'Você marcou um lembrete no Acompanhamento', acR.map(x => x.membro_id + x.retomar_em),
      [B('Abrir acompanhamento', acR.length === 1 ? `data-aba="acomp" data-acp="${acR[0].membro_id}"` : 'data-aba="acomp" data-acfil="retomar"', 1)], acR.map(x => [new Date(x.retomar_em + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), esc(x.nome), x.membro_id]));
    // 1.66 · contas a pagar vencidas, que vencem em 7 dias e contas fixas do mês ainda não lançadas
    if (finA) {
      const R$ = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), dd = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const fb = [B('Abrir contas a pagar', 'data-aba="fin" data-finsub="pagar"', 1)], soma = l => R$(l.reduce((a, x) => a + (+x.s || 0), 0));
      const fl = l => l.map(x => [dd(x.v), `${esc(x.d)} · ${esc(x.f)} · ${R$(x.s)}`]), ven = finA.vencidas || [], prx = finA.proximas || [];
      if (ven.length) A('finvenc', 'urg', 'alert', ven.length === 1 ? 'Conta vencida: ' + esc(ven[0].d) : ven.length + ' contas vencidas', `${soma(ven)} · ${esc(ven[0].f)}${ven.length > 1 ? ' e outros' : ''}`, ven.map(x => x.id), fb, fl(ven), { trava: 1 });
      if (prx.length) A('finprox', 'hoje', 'fin', prx.length === 1 ? 'Conta a pagar: ' + esc(prx[0].d) : prx.length + ' contas vencem em 7 dias', `${soma(prx)} · a primeira em ${dd(prx[0].v)}`, prx.map(x => x.id), fb, fl(prx));
      if (+finA.rec_pend) A('finrec', 'hoje', 'fin', +finA.rec_pend === 1 ? 'Uma conta fixa do mês para lançar' : finA.rec_pend + ' contas fixas do mês para lançar', 'Aluguel, luz, internet… (Contas a pagar → Contas fixas)', Array.from({ length: Math.min(60, +finA.rec_pend) }, (_, n) => 'rec' + hj.slice(0, 7) + n), fb);
    }
    // 1.77 · inventário: empréstimo atrasado (dono e quem está com o item) e pedido esperando aprovação
    if (invA) {
      const dd = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), atr = invA.atrasados || [], ped = invA.pedidos || [];
      if (atr.length) A('invatr', 'urg', 'repeat', atr.length === 1 ? `Empréstimo atrasado: ${esc(atr[0].item)}` : atr.length + ' empréstimos atrasados', atr.length === 1 ? `${esc(atr[0].para)} devia devolver em ${dd(atr[0].prazo)}` : 'Itens do inventário que já deviam ter voltado',
        atr.map(x => x.id + x.prazo), [B('Abrir empréstimos', 'data-aba="inventario" data-invsub="emp"', 1)], atr.map(x => [dd(x.prazo), `${esc(x.codigo)} · ${esc(x.item)} · ${esc(x.dono)} → ${esc(x.para)}${x.retirou ? ' · ' + esc(x.retirou) : ''}`]), { trava: 1 });
      if (ped.length) A('invped', 'hoje', 'repeat', ped.length === 1 ? `${esc(ped[0].para)} pediu ${esc(ped[0].item)}` : ped.length + ' pedidos de empréstimo', 'Esperando você aprovar', ped.map(x => x.id),
        [B('Ver pedidos', 'data-aba="inventario" data-invsub="emp"', 1)], ped.map(x => [dd(x.prazo), `${esc(x.codigo)} · ${esc(x.item)} · ${esc(x.para)}${x.por ? ' · ' + esc(x.por) : ''}`]), { trava: 1 });
    }
    // 1.85 · pedidos de exclusão de conta (LGPD): só aviso, a pessoa pode desistir em 7 dias (sem botão de cancelar para o admin)
    if (Array.isArray(lgpdP) && lgpdP.length) {
      const dd = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      A('lgpd', 'hoje', 'shield', lgpdP.length === 1 ? `${esc(lgpdP[0].nome)} pediu para excluir a conta` : lgpdP.length + ' pedidos de exclusão de conta',
        lgpdP.length === 1 ? `Será excluída em ${dd(lgpdP[0].executar_em)}, se não desistir` : `O primeiro será excluído em ${dd(lgpdP[0].executar_em)}`,
        lgpdP.map(x => x.id), [], lgpdP.map(x => [dd(x.executar_em), `${esc(x.nome)}${x.unidade ? ' · ' + esc(x.unidade) : ''} · pediu em ${dd(x.pedido_em)}`]), { trava: 1 });
    }
    dshAL = AL; alUlt = Date.now(); await Promise.all([alNvLer(), alAcLer(AL)]); alNovos();
    if (so) return alPintar();
    if (!$(box.id)) return; // 1.85.1: saiu da tela enquanto carregava
    const agoraHtml = alHtml();

    // ---- 2) indicadores (1.58: 4 KPIs numa linha; clicar leva à aba)
    const pS = s => s.reduce((t, e) => t + (e.presentes || []).length, 0), cS = s => new Set(s.map(e => e.celula_id)).size;
    const nS = (de, ate) => M.filter(r => { const x = diasDesde(r.criado_em) ?? 999; return x >= de && x < ate; }).length;
    const sem8 = f => [7, 6, 5, 4, 3, 2, 1, 0].map(f); // 8 semanas, da mais antiga para a atual
    const cad8 = sem8(n => M.filter(r => { const x = diasDesde(r.criado_em) ?? 999; return x >= 7 * n && x < 7 * n + 7; }).length);
    const presW = cs => sem8(n => E.filter(e => cs.some(c => c.id === e.celula_id) && e.data > dMenos(7 * n + 7) && e.data <= dMenos(7 * n)).reduce((t, e) => t + (e.presentes || []).length, 0));
    const vt = (a, b, txt) => `<span class="dsh-t ${a > b ? 'up' : a < b ? 'dn' : 'nt'}">${a > b ? '▲ ' : a < b ? '▼ ' : '= '}${txt}</span>`;
    const kpi = (r, v, s, o = {}) => `<button type="button" class="card dsh-kpi ${o.anel != null ? 'com-anel' : ''}" ${o.tab ? `data-dtab="${o.tab}"` : o.aba ? `data-aba="${o.aba}"` : 'disabled'}><span class="r">${r}</span><b>${v}</b><span class="dsh-ks">${s}</span>${o.anel != null ? `<span class="dsh-ring" style="--v:${o.anel}"><i></i></span>` : o.sp || ''}</button>`;
    const pctA = M.length ? Math.round(ativ.length * 100 / M.length) : 0, pctE = ativ.length ? Math.round(estudaram * 100 / ativ.length) : null;
    const kNovos = kpi('Novos em 30 dias', novos30, vt(nS(0, 7), nS(7, 14), nS(0, 7) + ' esta semana'), { tab: 'pessoas', sp: alSpark(cad8) });
    const kEst = (t) => kpi('Estudaram na semana', pctE == null ? '—' : pctE + '%', `<span class="dsh-t nt">${estudaram} de ${ativ.length} usaram o app</span>`, { tab: t });
    // 1.60: KPIs somados por perfil (pastoral + Kids + Mídia), no máximo 4
    let kpPas = [];
    if (pastoral && lider) {
      const pw = presW(minhas), ue = minhas.map(c => encDe(c.id)[0]).filter(Boolean)[0], um = ue ? memDe(ue.celula_id).length : 0;
      kpPas = [kpi('Meus liderados', `${ativ.length}<small> /${M.length}</small>`, `<span class="dsh-t up">${pctA}% com acesso</span>`, { tab: 'pessoas', anel: pctA }),
        minhas.length ? kpi('Último encontro', ue ? `${(ue.presentes || []).length}<small> /${um}</small>` : '—', ue ? vt(pw[7], pw[6], dataBR(ue.data)) : '<span class="dsh-t nt">nenhum lançado</span>', { tab: 'celulas', sp: alSpark(pw) }) : '',
        kNovos,
        discMeus.length ? kpi('Discipulados', discMeus.length, `<span class="dsh-t ${discPar.length ? 'dn' : 'up'}">${discPar.length ? discPar.length + ' parado(s)' : 'todos em dia'}</span>`, { tab: 'pessoas' }) : kEst('geral')];
    } else if (pastoral) {
      const pw = presW(CL);
      kpPas = [kpi('Membros ativos', `${ativ.length}<small> /${M.length}</small>`, `<span class="dsh-t up">${pctA}% com acesso</span>`, { tab: 'pessoas', anel: pctA }),
        CL.length ? kpi('Presença nas células', presMed == null ? '—' : presMed + '%', vt(pw[7], pw[6], 'semana passada'), { tab: 'celulas', sp: alSpark(pw) }) : '',
        kNovos, kEst('geral')];
    }
    kpPas = kpPas.filter(Boolean);
    const kpInf = vInf && !souAdmin ? [kpi(ultHoje ? 'Check-ins hoje' : 'Check-ins no último culto', L.filter(x => x.status !== 'reservado').length, `<span class="dsh-t nt">${sU && sU[0] ? dataBR(sU[0].data) : 'nenhum culto ainda'}</span>`, { tab: 'kids' }),
      kpi('Ainda na sala', naSala.length, `<span class="dsh-t ${naSala.length ? 'dn' : 'nt'}">${ultHoje ? 'hoje' : 'último culto'}</span>`, { tab: 'kids' }),
      kpi('Geraram QR e não vieram', L.filter(x => x.status === 'reservado').length, '<span class="dsh-t nt">no último culto</span>', { tab: 'kids' }),
      kpi('Chamados do Kids', CAV.filter(x => x.origem === 'kids').length, '<span class="dsh-t nt">nas últimas 24h</span>', { tab: 'kids' })] : [];
    const kpMid = vMid && !souAdmin ? [kpi('Em aberto', CAV.filter(x => x.status !== 'resolvido').length, '<span class="dsh-t nt">aguardando</span>', { aba: 'central' }),
      kpi('Novos', ctNovos.length, `<span class="dsh-t ${ctNovos.length ? 'dn' : 'nt'}">ainda sem "recebido"</span>`, { aba: 'central' }),
      kpi('Avisos (24h)', CAV.length, `<span class="dsh-t up">${CAV.filter(x => x.status === 'resolvido').length} resolvidos</span>`, { aba: 'central' })] : [];
    let kl;
    if (kpPas.length) { const ex = [kpInf[1], kpMid[0]].filter(Boolean); kl = [...kpPas.slice(0, 4 - ex.length), ...ex]; } // pastoral + 1 do Kids + 1 da Mídia
    else if (kpInf.length && kpMid.length) kl = [kpInf[0], kpInf[1], kpMid[0], kpMid[1]];
    else kl = kpInf.length ? kpInf : kpMid;
    const kpis = kl.join('');

    // ---- 3) esta semana (blocos)
    const s0w = semana(0, 7), s1w = semana(7, 14);
    const blocos = [['células se reuniram', cS(s0w), cS(s1w)], ['presenças nas células', pS(s0w), pS(s1w)], ['novos cadastros', nS(0, 7), nS(7, 14)]].filter((x, i) => i === 2 || CL.length);
    const pa = pS(s0w), pb = pS(s1w), queda = pb && pa < pb ? Math.round((pb - pa) * 100 / pb) : 0;
    const quais = CL.filter(c => { const e = encDe(c.id); return e[1] && (e[0].presentes || []).length < (e[1].presentes || []).length; }).slice(0, 2).map(c => esc(c.nome));
    const frase = queda >= 10 ? `💡 A presença caiu ${queda}%${quais.length ? `. Vale ver quem faltou na${quais.length > 1 ? 's' : ''} <b>${quais.join(' e ')}</b>` : ''}.` : pa > pb && pb ? `💡 A presença subiu ${Math.round((pa - pb) * 100 / pb)}% em relação à semana passada. Glória a Deus!` : '';
    const semHtml = pastoral ? `<section class="card dsh-c"><h3>📊 Esta semana</h3><div class="dsh-sem2">${blocos.map(([l, x, y]) => `<div><b>${x}</b><small>${l}</small>${vt(x, y, x > y ? x - y : x < y ? y - x : 'igual')}</div>`).join('')}</div>${frase ? `<p class="dsh-frase">${frase}</p>` : ''}</section>` : '';

    // ---- 4) integração: uma barra por etapa (quantas pessoas pararam nela); tocar abre a lista
    let intHtml = ''; dshInt = parouEm;
    if (pastoral && integ) {
      const mx = Math.max(1, ...etapas.map(t => parouEm.get(t).length)), algum = etapas.some(t => parouEm.get(t).length);
      intHtml = `<section class="card dsh-c full" id="dshInt"><h3>🌱 Caminho de integração <a href="#" data-aba="integracao">Abrir</a></h3>
        ${etapas.length ? `<div class="dsh-fun">${etapas.map(t => { const n = parouEm.get(t).length; return `<button type="button" class="dsh-fe" ${n ? `data-et="${esc(t)}"` : 'disabled'}><span>${esc(t)}</span><i style="--w:${Math.round(n * 100 / mx)}%"></i><b>${n}</b></button>`; }).join('')}</div>
        ${algum ? '<p class="mut dsh-nota">Onde cada pessoa parou. Toque numa etapa para ver quem está nela.</p>' : dshVz('Todos completaram a integração.')}` : dshVz('Nenhuma etapa de integração cadastrada.')}</section>`;
    }

    // ---- 5) células: saúde com barra; líder vê a(s) dele
    const st = c => { const es = encDe(c.id), u = es[0], m = memDe(c.id).length;
      if (!u || u.data < dMenos(14)) return ['er', u ? `Sem encontro desde ${dataBR(u.data)}` : 'Nenhum encontro lançado'];
      if (u.data < dMenos(8)) return ['av', 'Encontro desta semana não lançado'];
      if (es[1] && (u.presentes || []).length < (es[1].presentes || []).length * 0.7) return ['av', `Presença caiu de ${(es[1].presentes || []).length} para ${(u.presentes || []).length}`];
      return ['ok', `Último encontro: ${dataBR(u.data)}${m >= 16 ? ' · pronta para multiplicar' : ''}`]; };
    const ordem = { er: 0, av: 1, ok: 2 };
    const celLin = c => { const [s, t] = st(c), u = encDe(c.id)[0], m = memDe(c.id).length, p = u ? (u.presentes || []).length : 0;
      return `<div class="dsh-cel"><span class="dsh-dot ${s}"></span><span class="t"><b>${esc(c.nome)}</b><small>${esc(t)}</small></span><small>${u ? `${p} de ${m}` : '—'}</small><span class="dsh-prog ${s}"><i style="width:${u && m ? Math.min(100, Math.round(p * 100 / m)) : 0}%"></i></span></div>`; };
    let celHtml = '';
    if (lider && minhas.length) {
      celHtml = minhas.slice(0, 2).map(c => { const es = encDe(c.id).slice(0, 4), m = memDe(c.id).length, med = es.length && m ? Math.round(es.reduce((t, e) => t + (e.presentes || []).length, 0) * 100 / (es.length * m)) : null;
        return `<section class="card dsh-c ${minhas.length === 1 ? 'full' : ''}"><h3>🏠 ${esc(c.nome)}</h3>${celLin(c)}
          ${med != null ? `<p class="mut dsh-nota">Presença média nas últimas ${es.length} semana(s): <b>${med}%</b> · ${m} pessoa(s)</p>` : ''}
          <div class="dsh-qa" style="margin-top:12px"><button type="button" class="btn pri" data-aba="celulas">Lançar presença</button><button type="button" class="btn" data-href="index.html#celqr">QR de presença</button><button type="button" class="btn" data-aba="recados">Recado</button></div></section>`; }).join('');
    } else if (CL.length) {
      const ord = CL.map(c => [c, st(c)[0]]).sort((x, y) => ordem[x[1]] - ordem[y[1]]).map(x => x[0]);
      celHtml = `<section class="card dsh-c full"><h3>🏠 Saúde das células <a href="#" data-aba="celulas">Ver todas (${CL.length})</a></h3>${ord.slice(0, 12).map(celLin).join('')}${CL.length > 12 ? `<p class="mut dsh-nota">+${CL.length - 12} célula(s)</p>` : ''}</section>`;
    }
    // faltaram no último encontro (dos últimos 14 dias) de cada célula
    const falt = []; CL.forEach(c => { const u = encDe(c.id)[0]; if (!u || u.data < dMenos(14)) return;
      memDe(c.id).forEach(p => { if (p.id !== eu.id && !(u.presentes || []).includes(p.id)) falt.push({ ...p, cel: c.nome }); }); });
    const faltHtml = CL.length ? `<section class="card dsh-c full dsh-falt"><h3>⚠️ Faltaram no último encontro${falt.length ? ` <span class="dsh-n">${falt.length}</span>` : ''}</h3>
      ${falt.length ? `<div class="dsh-tags">${falt.slice(0, 40).map(p => { const t = esc(String(p.nome).split(' ').slice(0, 2).join(' ')), ti = esc(p.cel);
        return p.telefone ? `<a class="dsh-tg" target="_blank" rel="noopener" title="${ti} · WhatsApp" href="${esc(zap(p.telefone, `Oi, ${String(p.nome).split(' ')[0]}! Sentimos sua falta na ${p.cel}. Está tudo bem? Estamos orando por você. 🙏 ${eu.nome.split(' ')[0]}`))}">${t}</a>` : `<span class="dsh-tg" title="${ti}">${t}</span>`; }).join('')}</div>
        ${podeAcomp() ? '<button type="button" class="btn peq" style="margin-top:12px" data-aba="acomp" data-acfil="aten">Acompanhar essas pessoas</button>' : ''}` : dshVz('Ninguém faltou no último encontro.')}</section>` : '';

    // ---- 6) pessoas: chegaram agora e precisam de atenção
    const liP = (n, s, tel, msg) => `<div class="dsh-li"><span class="dsh-av">${esc(dIni(n))}</span><span class="t"><b>${esc(n)}</b><small>${esc(s)}</small></span>${tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(tel, msg))}">WhatsApp</a>` : ''}</div>`;
    const chegHtml = pastoral ? `<section class="card dsh-c"><h3>🌱 Chegaram agora</h3>${recem.length ? `<div class="dsh-ls">${recem.slice(0, 6).map(p => liP(p.nome, diasDesde(p.criado) ? 'Chegou ontem · faça o primeiro contato' : 'Chegou hoje · faça o primeiro contato', p.tel, `Oi, ${p.nome.split(' ')[0]}! Que alegria ter você na ${nomeIgreja}. Posso te ajudar com os próximos passos? 🙏 ${eu.nome.split(' ')[0]}`)).join('')}</div>` : dshVz('Ninguém chegou nos últimos 2 dias.')}</section>` : '';
    const aten = [...ausentes.map(p => ({ n: p.nome, s: `Faltou nos 3 últimos encontros · ${p.cel}`, tel: p.telefone, msg: `Oi, ${p.nome.split(' ')[0]}! Sentimos sua falta na ${p.cel}. Está tudo bem? Estamos orando por você. 🙏 ${eu.nome.split(' ')[0]}` })),
      ...discPar.map(x => ({ n: x.discipulo, s: 'Discipulado sem encontro há 15+ dias', tel: x.discipulo_tel, msg: `Oi, ${String(x.discipulo).split(' ')[0]}! Vamos marcar nosso próximo encontro? 🙏 ${eu.nome.split(' ')[0]}` })),
      ...ativ.filter(r => r.membro_id !== eu.id && d(r) >= 14 && d(r) < 999).slice(0, 6).map(r => ({ n: r.nome, s: `Sem abrir o app há ${d(r)} dias`, tel: r.telefone, msg: `Oi, ${r.nome.split(' ')[0]}! Sentimos sua falta por aqui. Posso orar por você? 🙏 ${eu.nome.split(' ')[0]}` }))];
    const atenHtml = pastoral ? `<section class="card dsh-c" id="dshAus"><h3>🧭 Precisam de atenção${aten.length ? ` <span class="dsh-n">${aten.length}</span>` : ''}${podeAcomp() ? ' <a href="#" data-aba="acomp" data-acfil="aten">Acompanhamento</a>' : ''}</h3>${aten.length ? `<div class="dsh-ls">${aten.slice(0, 7).map(p => liP(p.n, p.s, p.tel, p.msg)).join('')}</div>` : dshVz('Ninguém precisando de atenção agora.')}</section>` : '';

    // ---- 7) agenda, Infantil, Central, saúde
    const prox = dProximos(ag);
    const agHtml = `<section class="card dsh-c"><h3>📅 Próximos 7 dias ${pode('agenda') ? '<a href="#" data-aba="agenda">Agenda</a>' : ''}</h3>${prox.length ? `<div class="dsh-ls dsh-agd">${prox.slice(0, 4).map(x => { const dt = new Date(x.d + 'T12:00');
      return `<div class="dsh-li"><span class="dsh-dia ${x.d === hj ? 'hj' : ''}"><b>${dt.getDate()}</b><small>${x.d === hj ? 'hoje' : DSEM[dt.getDay()]}</small></span><span class="t"><b>${esc(x.a.titulo)}</b><small>${esc(x.h)}${x.a.local ? ' · ' + esc(x.a.local) : ''}</small></span></div>`; }).join('')}</div>${prox.length > 4 ? `<p class="mut dsh-nota">+${prox.length - 4} na semana${pode('agenda') ? ' · <a href="#" data-aba="agenda">ver todos</a>' : ''}</p>` : ''}` : dshVz('Nada na agenda nos próximos 7 dias.')}</section>`;
    const salas = {}; L.filter(x => x.status !== 'reservado').forEach(x => { const k = x.turma || 'Sem turma'; (salas[k] ||= [0, 0]); salas[k][0]++; if (x.status === 'presente') salas[k][1]++; });
    const infHtml = vInf && !kEmb ? `<section class="card dsh-c full"><h3>🧸 Infantil</h3>
      ${sU && sU[0] ? `<p class="mut dsh-sub">${ultHoje ? 'Culto de hoje' : 'Último culto'}: ${dataBR(sU[0].data)} · ${String(sU[0].hora || '').slice(0, 5)} · ${esc(sU[0].titulo)}</p>
        ${Object.keys(salas).length ? `<div class="dsh-ls">${Object.entries(salas).map(([t, [n, s]]) => `<div class="dsh-li"><span class="t"><b>${esc(t)}</b><small>${n} criança(s)${s ? ` · <b class="atr">${s} ainda na sala</b>` : ''}</small></span></div>`).join('')}</div>` : dshVz('Nenhum check-in nesse culto.')}` : dshVz('Nenhum culto do Infantil registrado ainda.')}
      ${(sP || []).length ? `<p class="dsh-prox">Próximos: ${(sP || []).map(s => `<b>${dataBR(s.data).slice(0, 5)} ${String(s.hora || '').slice(0, 5)}</b> ${esc(s.titulo)}`).join(' · ')}</p>` : ''}
      <div class="dsh-qa" style="margin-top:12px">${podeSala() ? '<button type="button" class="btn pri" data-aba="sala">Leitor de QR</button>' : ''}${podeAvisar() ? '<button type="button" class="btn" data-aba="avisar">Chamar responsável</button>' : ''}</div></section>` : '';
    const ctHtml = vMid && !pastoral ? `<section class="card dsh-c"><h3>📺 Últimos avisos <a href="#" data-aba="central">Central</a></h3>${CAV.length ? `<div class="dsh-ls">${CAV.slice(0, 5).map(x => `<div class="dsh-li"><span class="dsh-dot ${x.status === 'novo' ? 'er' : x.status === 'resolvido' ? 'ok' : 'av'}"></span><span class="t"><b>${ORG[x.origem] || esc(x.origem)} · ${esc(String(x.texto || '').slice(0, 60))}</b><small>${hora(x.criado_em)} · ${esc(x.status)}</small></span></div>`).join('')}</div>` : dshVz('Nenhum aviso nas últimas 24h.')}</section>` : '';
    const ac = (t, attr, pri) => `<button type="button" class="btn ${pri ? 'pri' : ''}" ${attr}>${t}</button>`;
    const souMembro = !pastoral && !vInf && !vMid; // membro sem função: atalhos do app
    const mbHtml = souMembro ? `<section class="card dsh-c"><h3>🙋 Para você</h3><div class="dsh-qa">${ac('Continuar o estudo', 'data-href="index.html"', 1)}${ac('Meus alertas', 'data-href="index.html#alertas"')}${!recursosOff.includes('cuidado') ? ac('Falar com o pastor', 'data-href="index.html#cuidado"') : ''}${ac('Preciso de ajuda', 'data-href="index.html#ajuda"')}</div></section>` : '';
    const saude = souAdmin ? `<section class="card dsh-c"><h3>🩺 Saúde do sistema <a href="#" data-aba="saude">Abrir</a></h3>
      <div class="dsh-cel"><span class="dsh-dot ${falhas ? 'er' : 'ok'}"></span><span class="t"><b>Envios (24h)</b><small>${(env || []).length} envio(s)${falhas ? ' · ' + falhas + ' com falha' : ' · sem falhas'}</small></span><span class="dsh-t ${falhas ? 'dn' : 'up'}">${falhas || 'OK'}</span></div>
      <div class="dsh-cel"><span class="dsh-dot ${(errs || []).length ? 'av' : 'ok'}"></span><span class="t"><b>Erros do app</b><small>${(errs || []).length ? (errs || []).length + ' em aberto' : 'Nenhum em aberto'}</small></span><span class="dsh-t ${(errs || []).length ? 'dn' : 'up'}">${(errs || []).length || 'OK'}</span></div></section>` : '';

    // ---- montagem: abas no lugar da rolagem (cada perfil só vê as do seu ministério)
    const T = [['geral', 'Visão geral', [mbHtml, semHtml, agHtml, intHtml, ctHtml]],
      ['pessoas', 'Pessoas', pastoral ? [chegHtml, atenHtml, dshExtraEl ? '<div class="full" id="dshSlot"></div>' : ''] : []],
      ['celulas', lider && minhas.length ? (minhas.length > 1 ? 'Minhas células' : 'Minha célula') : 'Células', [celHtml, faltHtml]],
      ['kids', 'Infantil', vInf ? [kEmb ? '<div id="dshKids"></div>' : infHtml] : []],
      ['sis', 'Sistema', [saude]]].map(([k, t, c]) => [k, t, c.filter(Boolean)]).filter(x => x[2].length);
    dshTabs = T.map(([k, t]) => [k, t]); dshP = Object.fromEntries(T.map(([k, , c]) => [k, c.join('')]));
    let salva = null; try { salva = localStorage.getItem(dshTabChave()); } catch (e) {}
    if (!dshTab) dshTab = salva;
    if (!dshTabs.some(x => x[0] === dshTab)) dshTab = !pastoral && vInf ? 'kids' : 'geral';
    if (!dshTabs.some(x => x[0] === dshTab)) dshTab = dshTabs[0][0];
    const hoje = agoraD.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), hr = agoraD.getHours();
    const papelTxt = souAdmin ? 'Administrador' : [PF.has('presidente') && nomePres, PF.has('lider') && (minhas.length ? 'Líder · ' + minhas.map(c => c.nome).join(', ') : 'Líder'), PF.has('pastor') && 'Pastor' + (unidGestor() ? ' · ' + nomeUnid(unidGestor()) : ''),
      (PF.has('kids') || funcoes.has('kids')) && 'Kids', vMid && 'Mídia'].filter(Boolean).join(' · ') || (vInf ? 'Ministério Infantil' : pastoral ? 'Painel' : 'Membro');
    const novo = dshNovoItens();
    box.innerHTML = `<div class="dsh-hd"><div class="t"><h1>${hr < 5 ? 'Boa noite' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite'}, ${esc(eu.nome.split(' ')[0])}</h1><p class="mut">${esc(hoje.charAt(0).toUpperCase() + hoje.slice(1))} · ${esc(papelTxt)}${nomeIgreja ? ' · ' + esc(nomeIgreja) : ''}</p></div>
        <button type="button" class="dsh-busca" data-cmd><i class="tt-ic" data-i="search" aria-hidden="true"></i><span>Buscar pessoa, tela ou ação…</span><kbd>Ctrl K</kbd></button>
        ${novo.length ? `<div class="dsh-novo"><button type="button" class="btn pri" data-novo aria-haspopup="true"><i class="tt-ic" data-i="plus" aria-hidden="true"></i>Novo</button><div class="dsh-menu" id="dshMenu" role="menu">${novo.map(o => `<button type="button" role="menuitem" ${dshAttr(o)}><i class="tt-ic" data-i="${o.ic}" aria-hidden="true"></i>${esc(o.t)}</button>`).join('')}</div></div>` : ''}</div>
      ${kpis ? `<div class="dsh-kpis">${kpis}</div>` : ''}
      <div class="dsh-lay"><div class="dsh-main"><button type="button" class="dsh-res" id="dshRes">${alResumo()}</button>${dshTabs.length > 1 ? '<div class="dsh-tabs" id="dshTabs" role="tablist"></div>' : ''}<div id="dshPainel"></div></div>${agoraHtml}</div>`;
    const hd = box.querySelector('.dsh-hd'); alAcoes(hd);
    hd.querySelectorAll('[data-dadd]').forEach(b => b.onclick = () => { $('dshMenu').classList.remove('on'); dshAddPessoa(); });
    hd.querySelector('[data-cmd]').onclick = cmdAbre;
    if (hd.querySelector('[data-novo]')) hd.querySelector('[data-novo]').onclick = () => $('dshMenu').classList.toggle('on');
    box.querySelectorAll('.dsh-kpis [data-dtab]').forEach(k => k.onclick = () => dshIrTab(k.dataset.dtab, true));
    box.querySelectorAll('.dsh-kpis [data-aba]').forEach(k => k.onclick = () => irAba(k.dataset.aba));
    dshPainel(); alPintar(); $('dshRes').onclick = () => alAbrir();
  }
  // equipe do Kids e mídia (membro com função): Início próprio
  async function telaInicioKids() {
    const box = $('inicioAdm');
    dshExtraEl = null;
    box.innerHTML = '<div id="dashIni">' + BS.esq('cartoes') + '</div>';
    montarDash($('dashIni'));
  }
  const diasAte = (d, m) => { const h = new Date(); h.setHours(0, 0, 0, 0); const bis = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    const em = y => new Date(y, m - 1, m === 2 && d === 29 && !bis(y) ? 28 : d); let a = em(h.getFullYear()); if (a < h) a = em(h.getFullYear() + 1); return Math.round((a - h) / 864e5); };

  async function telaInicio() {
    const box = $('inicioAdm');
    // 1.74: 2 chamadas ao mesmo tempo. A primeira abre a tela; a segunda completa os cartões e os alertas
    const ch1 = ['anis', 'peds', 'disc', 'cels', 'pes', 'modo'], resto = iniDados(iniChaves().filter(k => !ch1.includes(k))), d1 = await iniDados(ch1);
    if (!box || !box.isConnected) return; // 1.85.1: saiu da tela enquanto carregava
    const [aR, pR, dR, cR] = ['anis', 'peds', 'disc', 'cels'].map(k => ({ data: d1[k] }));
    if (d1.modo) igrejaModo = d1.modo;
    const anis = (aR.data || []).map(a => ({ ...a, falta: diasAte(a.dia, a.mes) })), mesAtual = new Date().getMonth() + 1;
    const lista = aniPer === 'hoje' ? anis.filter(a => a.falta === 0) : aniPer === 'semana' ? anis.filter(a => a.falta <= 6).sort((x, y) => x.falta - y.falta) : anis.filter(a => a.mes === mesAtual).sort((x, y) => x.dia - y.dia);
    const quandoAniv = a => a.falta === 0 ? '<b style="color:var(--ok)">hoje 🎉</b>' : a.falta === 1 ? 'amanhã' : a.falta <= 6 ? 'em ' + a.falta + ' dias' : String(a.dia).padStart(2, '0') + '/' + String(a.mes).padStart(2, '0');
    const peds = pR.data || [], pend = peds.filter(p => p.status === 'pendente' && !p.e_comigo);
    const parados = (dR.data || []).filter(d => d.status === 'ativo' && d.discipulador_id === eu.id && (diasDesde((d.ultimo || d.inicio) + 'T12:00') ?? 0) >= 15);
    const pendAcesso = membros.filter(r => !r.ativado && r.membro_id !== eu.id);
    const mantidos = (() => { try { return JSON.parse(localStorage.getItem('bs-manter-lider') || '[]'); } catch (e) { return []; } })();
    const semCel = souAdmin ? membros.filter(r => r.papel === 'lider' && !(r.permissoes || []).length && !mantidos.includes(r.membro_id)
      && !(cR.data || []).some(c => c.lider_id === r.membro_id) && !membros.some(x => x.lider_id === r.membro_id)) : [];
    const ST = { pendente: '<span class="pill pend">aguardando</span>', aceito: '<span class="pill ok">aceito</span>', recusado: '<span class="pill parado">recusado</span>', cancelado: '<span class="pill">cancelado</span>' };
    // 1.58: estes cartões vão para a aba "Pessoas" do Início (dshExtraEl)
    box.innerHTML = `${souAdmin ? '<div id="implIni"></div>' : ''}<div id="dashIni">${BS.esq('cartoes')}</div><div id="dshExtra" class="dsh-extra" hidden>
      <section class="card"><div class="linha-acoes" style="justify-content:space-between"><h2 style="margin:0">🎂 Aniversariantes</h2>
        <div class="linha-acoes">${[['hoje', 'Hoje'], ['semana', 'Esta semana'], ['mes', 'Este mês']].map(([k, t]) => `<button class="btn peq ${aniPer === k ? 'pri' : ''}" data-per="${k}">${t}</button>`).join('')}</div></div>
        ${lista.length ? `<div class="lista" style="margin-top:10px">${lista.map(a => `<div class="item" style="cursor:default"><span class="mini-foto" ${a.foto ? `data-foto="${esc(a.foto)}"` : ''}></span><span style="flex:1"><b>${esc(a.nome)}</b>${a.parabenizado ? ' <span class="pill ok">✔ parabenizado</span>' : ''}<br><span class="mut">${quandoAniv(a)}${a.idade ? ' · faz ' + a.idade + ' anos' : ''}${a.celula ? ' · ' + esc(a.celula) : ''}</span></span>
          <button class="btn peq" data-outra="${a.membro_id}" title="Trocar a mensagem" aria-label="Trocar a mensagem">↻</button>${a.tem_app ? `<button class="btn peq" data-soapp="${a.membro_id}" title="Manda a mensagem só pelo app (notificação e sino)">📲 Só pelo app</button>` : ''}<a class="btn zap peq" target="_blank" rel="noopener" data-parab="${a.membro_id}" href="${esc(zap(a.telefone, textoAniv(a, idxAniv(a))))}">🎉 WhatsApp</a></div>`).join('')}</div>
        <p class="mut" style="font-size:13px;margin:6px 0 0">Quem usa o app recebe a mesma mensagem também no celular (notificação e 🔔 sino).</p>`
          : `<p class="mut">${aniPer === 'hoje' ? 'Ninguém faz aniversário hoje.' : aniPer === 'semana' ? 'Nenhum aniversário nos próximos 7 dias.' : 'Nenhum aniversário neste mês.'}${anis.length ? '' : ' O aniversário aparece aqui quando a pessoa informa no primeiro acesso ou em Conta → Meus dados.'}</p>`}
        <p class="mut" style="font-size:13px;margin:8px 0 0">O botão abre o WhatsApp com uma mensagem com versículo. ↻ troca a mensagem.</p></section>
      ${pend.length || peds.some(p => !p.e_comigo) ? `<section class="card" style="margin-top:12px"><h2 style="margin-top:0">📩 Pedidos para entrar na célula</h2><div class="lista">${peds.filter(p => !p.e_comigo).slice(0, 20).map(p => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(p.membro)}</b> ${ST[p.status]}<br><span class="mut">${p.tipo === 'transferir' ? `da ${esc(p.de_celula || 'outra célula')} para a ${esc(p.celula)}` : 'para a ' + esc(p.celula)} · pedido por ${esc(p.pedido_por || '—')} · ${quando(p.criado_em)}</span></span>
        ${souAdmin || pode('celulas') || pode('membros') ? `<button class="btn peq" data-pdad="${p.id}">👁 Dados</button>` : ''}${p.posso_responder ? `<button class="btn pri peq" data-resp="${p.id}" data-v="1">Aprovar</button><button class="btn peq" data-resp="${p.id}" data-v="0">Recusar</button>` : p.status === 'pendente' ? `<button class="btn peq" data-canc="${p.id}">Cancelar</button>` : ''}</div>`).join('')}</div></section>` : ''}
      ${parados.length ? `<section class="card" style="margin-top:12px"><h2 style="margin-top:0">🤝 Discípulos sem encontro há 15 dias ou mais</h2><div class="linha-acoes">${parados.map(d => { const t = `Oi, ${d.discipulo.split(' ')[0]}! Vamos marcar nosso próximo encontro? 🙏 ${eu.nome.split(' ')[0]}`;
        return d.discipulo_tel ? `<a class="btn zap peq" target="_blank" rel="noopener" data-mm="${d.discipulo_id}" data-mt="discipulado" data-mx="${esc(t)}" href="${esc(zap(d.discipulo_tel, t))}">${esc(d.discipulo.split(' ')[0])}</a>` : `<button class="btn peq" data-mm="${d.discipulo_id}" data-mt="discipulado" data-mx="${esc(t)}" data-so="1">📲 ${esc(d.discipulo.split(' ')[0])}</button>`; }).join('')}</div></section>` : ''}
      ${pendAcesso.length ? `<section class="card" style="margin-top:12px"><h2 style="margin-top:0">🕊️ Convites ainda não aceitos (${pendAcesso.length})</h2><p class="mut">${pendAcesso.slice(0, 12).map(r => esc(r.nome.split(' ')[0])).join(', ')}${pendAcesso.length > 12 ? '…' : ''}</p><button class="btn peq" data-aba="membros">Ver e reenviar →</button></section>` : ''}
      ${semCel.length ? `<section class="card" style="margin-top:12px"><h2 style="margin-top:0">🧭 Líderes sem célula</h2><p class="mut">Não lideram nenhuma célula, não têm liderados nem permissões. Voltam a ser membros?</p>
        <div class="lista">${semCel.map(r => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(r.nome)}</b></span><button class="btn peq pri" data-volta="${r.membro_id}">Voltar a membro</button><button class="btn peq" data-manter="${r.membro_id}">Manter líder</button></div>`).join('')}</div></section>` : ''}
      ${souAdmin && multiUnid() ? `<section class="card" style="margin-top:12px"><h2 style="margin-top:0">⛪ Por unidade</h2><div class="resumo">${unidades.filter(u => u.ativo).map(u => { const ms = membros.filter(m => m.unidade_id === u.id);
        return `<div class="card"><b>${ms.length}</b>${esc(u.nome)}<br><span class="mut" style="font-size:12px">${ms.filter(m => m.ativado).length} ativos · ${(cR.data || []).filter(c => c.unidade_id === u.id).length} células</span></div>`; }).join('')}</div></section>` : ''}
      </div>`;
    dshExtraEl = $('dshExtra'); ligarAbas(); montarDash($('dashIni'), false, { d: d1, resto }); if (souAdmin) implCard();
    box.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { aniPer = b.dataset.per; telaInicio(); });
    box.querySelectorAll('[data-foto]').forEach(el => BS.urlArquivo(el.dataset.foto).then(u => { if (u) el.style.backgroundImage = `url("${u}")`; }));
    box.querySelectorAll('[data-outra]').forEach(b => b.onclick = () => { const a = anis.find(x => x.membro_id === b.dataset.outra); aniMsgIdx[a.membro_id] = idxAniv(a) + 1;
      const z = box.querySelector(`[data-parab="${a.membro_id}"]`); z.href = zap(a.telefone, textoAniv(a, idxAniv(a))); alertaRapido('Mensagem trocada: ' + modelosAniv()[idxAniv(a) % modelosAniv().length].titulo); });
    const parabensApp = async (id, soApp) => { const a = anis.find(x => x.membro_id === id);
      const r = a.tem_app ? await sb.rpc('enviar_mensagem_app', { p_membro: id, p_tipo: 'aniversario', p_texto: textoAniv(a, idxAniv(a)) }) : { data: 'sem_app' };
      if (r.error) { if (soApp) BS.alerta(r.error.message); await sb.rpc('marcar_parabens', { p_membro: id }); }
      else if (r.data === 'sem_app') await sb.rpc('marcar_parabens', { p_membro: id });
      else if (soApp) alertaRapido('Parabéns enviado pelo app ✓');
      setTimeout(telaInicio, soApp ? 300 : 1500); };
    box.querySelectorAll('[data-parab]').forEach(b => b.addEventListener('click', () => parabensApp(b.dataset.parab, false)));
    // mensagens de cuidado: quem usa o app recebe também no celular (o "sem app" é ignorado em silêncio)
    box.querySelectorAll('[data-mm]').forEach(b => b.addEventListener('click', async () => { const so = !!b.dataset.so; if (so) b.disabled = true;
      const { data, error } = await sb.rpc('enviar_mensagem_app', { p_membro: b.dataset.mm, p_tipo: b.dataset.mt, p_texto: b.dataset.mx });
      if (so && error) BS.alerta(error.message); else if (so) alertaRapido(data === 'sem_app' ? 'Esta pessoa ainda não usa o app.' : 'Mensagem enviada pelo app ✓'); }));
    box.querySelectorAll('[data-soapp]').forEach(b => b.onclick = () => { b.disabled = true; parabensApp(b.dataset.soapp, true); });
    box.querySelectorAll('[data-pdad]').forEach(b => b.onclick = async () => {
      const { data: d, error } = await sb.rpc('pedido_dados', { p_id: b.dataset.pdad }); if (error) return BS.alerta(/function|pedido_dados/.test(error.message) ? 'Rode o 27_cargos_recados.sql.' : error.message);
      const x = (d || [])[0]; if (!x) return; const lin = (t, v) => v ? `<div class="item" style="cursor:default"><span class="mut" style="width:130px">${t}</span><b style="flex:1">${esc(v)}</b></div>` : '';
      abrirModal(`<h2 style="margin-top:0">👁 ${esc(x.nome)}</h2><div class="lista">${lin('WhatsApp', telefoneFormatado(x.telefone))}${lin('Situação', x.ativado ? 'Já usa o app' : 'Ainda não fez o 1º acesso')}${lin('Perfil', x.papel)}
        ${lin('Cargo', (x.cargos || []).join(', '))}${lin('Aniversário', x.aniv_dia && x.aniv_mes ? String(x.aniv_dia).padStart(2, '0') + '/' + String(x.aniv_mes).padStart(2, '0') : '')}${lin('Sexo', x.sexo === 'F' ? 'Feminino' : x.sexo === 'M' ? 'Masculino' : '')}
        ${lin('Unidade', x.unidade)}${lin('Célula atual', x.celula || 'sem célula')}${lin('Líder atual', x.lider)}${lin('Cadastro', new Date(x.cadastrado_em).toLocaleDateString('pt-BR') + (x.cadastrado_por ? ' · por ' + x.cadastrado_por : ''))}</div>
        <div class="linha-acoes" style="margin-top:12px"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(x.telefone, 'Olá, ' + x.nome.split(' ')[0] + '! 🙏'))}">WhatsApp</a><button class="btn" data-fechar>Fechar</button></div>`); });
    box.querySelectorAll('[data-resp]').forEach(b => b.onclick = async () => { const { error } = await sb.rpc('responder_vinculo', { p_id: b.dataset.resp, p_aceitar: b.dataset.v === '1' }); if (error) return BS.alerta(error.message); alertaRapido(b.dataset.v === '1' ? 'Aprovado ✓' : 'Recusado'); await carregarMembros(); telaInicio(); });
    box.querySelectorAll('[data-canc]').forEach(b => b.onclick = async () => { if (!await BS.confirmar('Cancelar este pedido?', { sim: 'Cancelar pedido', nao: 'Voltar' })) return; const { error } = await sb.rpc('cancelar_vinculo', { p_id: b.dataset.canc }); if (error) return BS.alerta(error.message); telaInicio(); });
    box.querySelectorAll('[data-volta]').forEach(b => b.onclick = async () => { if (!await BS.confirmar('Voltar esta pessoa para o perfil Membro?', { p: 'Ela deixa de ver a Área do líder.', sim: 'Voltar para Membro', ic: 'person' })) return;
      const { error } = await sb.from('membros').update({ papel: 'membro' }).eq('id', b.dataset.volta); if (error) return BS.alerta(error.message); await carregarMembros(); telaInicio(); });
    box.querySelectorAll('[data-manter]').forEach(b => b.onclick = () => { const l = [...mantidos, b.dataset.manter]; try { localStorage.setItem('bs-manter-lider', JSON.stringify(l)); } catch (e) {} telaInicio(); });
  }

  // ---------- modelos de mensagem ----------
  function listaModelos() {
    $('modelos').innerHTML = modelos.map(m => `<div class="card" style="margin-bottom:10px"><b>${m.tipo === 'aniversario' ? '🎂 ' : ''}${esc(m.titulo)}</b>
      <p style="white-space:pre-wrap;font-size:15px;margin:6px 0">${esc(m.texto)}</p>
      <div class="linha-acoes"><button class="btn peq" data-ed="${m.id}">Editar</button><button class="btn peq" data-del="${m.id}">Excluir</button></div></div>`).join('');
    $('modelos').querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editarModelo(modelos.find(m => m.id === b.dataset.ed)));
    $('modelos').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const { error } = await sb.from('mensagens_modelo').delete().eq('id', b.dataset.del);
      if (error) return BS.alerta(error.message);
      await carregarModelos(); listaModelos();
    });
  }
  function editarModelo(m) {
    abrirModal(`<h2 style="margin-top:0">${m ? 'Editar' : 'Nova'} mensagem</h2>
      <label>Título</label><input id="mTit" maxlength="80" value="${esc(m ? m.titulo : '')}">
      <label>Tipo</label><select id="mTipo"><option value="geral">Mensagem geral</option><option value="aniversario" ${m && m.tipo === 'aniversario' ? 'selected' : ''}>🎂 Aniversário</option></select>
      <label>Texto</label><textarea id="mTxt" maxlength="2000">${esc(m ? m.texto : 'Olá, {nome}! ')}</textarea>
      <p class="mut">Variáveis: {nome}, {link}, {semana}, {igreja}, {lider} · no aniversário: {irmao}</p><p class="erro" id="mErro"></p>
      <div class="linha-acoes"><button class="btn pri" id="mSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
    $('mSalvar').onclick = async () => {
      const reg = { titulo: $('mTit').value.trim(), texto: $('mTxt').value.trim(), tipo: $('mTipo').value };
      if (!reg.titulo || !reg.texto) return ($('mErro').textContent = 'Preencha título e texto.');
      const { error } = m ? await sb.from('mensagens_modelo').update(reg).eq('id', m.id)
        : await sb.from('mensagens_modelo').insert({ ...reg, igreja_id: eu.igreja_id, ordem: modelos.length + 1 });
      if (error) return ($('mErro').textContent = error.message);
      fecharModal(); await carregarModelos(); listaModelos();
    };
  }

  function alertaRapido(t) { BS.aviso(t); }

  init();
})();
