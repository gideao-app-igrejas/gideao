// 1.87 · Eventos pagos (SQL 71): cadastro do valor/PIX e tela de inscritos. Baixado só por quem abre Inscrições (admin.js → abrirEv).
// O banco confere tudo de novo; valores sempre em centavos.
(function () {
  const $ = id => document.getElementById(id), esc = BS.esc, sb = BS.sb;
  const brl = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const txt = c => (c / 100).toFixed(2).replace('.', ',');
  const cent = t => { const s = String(t || '').replace(/[^\d.,]/g, ''); if (!s) return 0; const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /\.\d{3}$/.test(s) ? s.replace(/\./g, '') : s; const v = Math.round(parseFloat(n) * 100); return v > 0 ? v : 0; };
  const dBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
  const TPIX = { telefone: 'Telefone', email: 'E-mail', cnpj: 'CNPJ', aleatoria: 'Chave aleatória' };
  const opts = (l, v) => l.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const semSql = e => e && (e.code === 'PGRST202' || /could not find the function/i.test(e.message || ''));

  // ---------- cadastro (dentro do formulário de inscrição) ----------
  let D = null; // o que veio de evento_cfg_ler
  const linhaOp = o => `<div class="ev-op"><input data-evn maxlength="40" placeholder="Ex.: Adulto" aria-label="Nome da opção" value="${esc(o.nome || '')}"><input data-evv inputmode="decimal" placeholder="0,00" aria-label="Valor em reais" value="${o.valor ? txt(o.valor) : ''}"><button type="button" class="btn peq" data-evx aria-label="Tirar opção">Tirar</button></div>`;
  function formHtml(d, campos, novo) {
    D = d; const c = d.cfg || {}, on = v => v ? 'checked' : '', ev = c.pix_modo === 'evento' || (!c.pix_modo && !d.pix_igreja), menor = novo || (campos || []).some(x => x.k === 'autorizacao');
    const f = d.fin || {}, ct = (t) => [['', 'Escolha']].concat((f.contas || []).filter(x => t === 'caixa' ? x.tipo === 'caixa' : x.tipo !== 'caixa').map(x => [x.id, x.nome]));
    const h = c.pix_hist || [];
    return `<h3>Participação</h3>
      <label class="perm"><input type="checkbox" id="evMenor" ${on(menor)}><span><b>Menor de idade precisa de responsável</b><small>Pede a data de nascimento e a autorização de quem é responsável.</small></span></label>
      <label class="perm"><input type="checkbox" id="evEsp" ${on(c.lista_espera ?? true)}><span><b>Lista de espera quando lotar</b><small>Quem chegar depois entra na fila, na ordem.</small></span></label>
      <label class="perm"><input type="checkbox" id="evApp" ${on(c.no_app ?? novo)}><span><b>Mostrar no app para os membros</b><small>Em Minha igreja → Eventos.</small></span></label>
      <h3>Pagamento</h3><label class="perm"><input type="checkbox" id="evPago" ${on(c.pago)}><span><b>Este evento é pago</b></span></label>
      <div id="evBox" ${c.pago ? '' : 'hidden'}>
        <div class="card ev-c"><h4>Valor e parcelas</h4><div id="evOps">${((c.opcoes || []).length ? c.opcoes : [{ nome: 'Inscrição' }]).map(linhaOp).join('')}</div>
          <button type="button" class="btn peq" id="evMais">Adicionar opção</button><p class="mut">Uma opção só já basta. Use mais de uma para preços diferentes, como Adulto e Criança.</p>
          <div class="grade"><div><label for="evPm">Parcelar em até</label><select id="evPm">${opts([...Array(12)].map((_, i) => [i + 1, i ? (i + 1) + ' vezes' : 'À vista']), c.parcelas_max || 1)}</select></div>
            <div><label for="evUp">Última parcela até</label><input type="date" id="evUp" value="${c.ultima_parcela || ''}"></div>
            <div><label for="evRs">Guardar a vaga sem pagamento por</label><select id="evRs">${opts([[3, '3 dias'], [5, '5 dias'], [7, '7 dias'], [10, '10 dias'], [15, '15 dias'], ['', 'Não cancelar sozinho']], d.cfg ? c.reserva_dias : 5)}</select></div></div></div>
        <div class="card ev-c"><h4>PIX para receber</h4>
          <label class="perm"><input type="radio" name="evPx" value="evento" ${on(ev)}><span><b>PIX só deste evento</b></span></label>
          <label class="perm"><input type="radio" name="evPx" value="igreja" ${on(!ev)} ${d.pix_igreja ? '' : 'disabled'}><span><b>PIX da igreja</b><small>${d.pix_igreja ? esc(d.pix_igreja.titular) + (d.pix_igreja.cidade ? '' : ' · falta a cidade no cadastro da igreja para aparecer o QR') : 'Ainda não cadastrado em Painel → Igreja.'}</small></span></label>
          <div id="evPxB" ${ev ? '' : 'hidden'}><div class="grade"><div><label for="evT">Tipo da chave</label><select id="evT">${opts(Object.entries(TPIX), c.pix_tipo || 'telefone')}</select></div><div><label for="evK">Chave</label><input id="evK" maxlength="77" autocomplete="off" value="${esc(c.pix_chave || '')}"></div></div>
            <div class="grade"><div><label for="evNm">Nome que aparece no banco</label><input id="evNm" maxlength="100" value="${esc(c.pix_titular || '')}"></div><div><label for="evCi">Cidade</label><input id="evCi" maxlength="60" value="${esc(c.pix_cidade || '')}"></div></div>
            <label class="perm"><input type="checkbox" id="evIg" ${on(c.pix_da_igreja)}><span><b>Esta chave é de uma conta da igreja</b><small>Se for conta de uma pessoa, deixe desmarcado: o evento não entra no Financeiro sozinho.</small></span></label>
            <p class="mut">CPF não é aceito, porque o link é público. Toda troca de chave fica registrada.</p></div>
          ${h.length > 1 ? `<details><summary>Trocas de PIX (${h.length})</summary>${h.map(x => `<p class="mut">${new Date(x.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(x.por || '')} · ${esc(x.chave || '')}</p>`).join('')}</details>` : ''}</div>
        <div class="card ev-c"><h4>Desistência</h4><div class="grade"><div><label for="evDp">Devolver</label><select id="evDp">${opts([[100, '100%'], [80, '80%'], [70, '70%'], [50, '50%'], [30, '30%'], [0, 'Nada']], c.devolve_pct ?? 100)}</select></div><div><label for="evDa">Para quem desistir até</label><input type="date" id="evDa" value="${c.devolve_ate || ''}"></div></div><p class="mut">A regra aparece antes de a pessoa se inscrever. A devolução é feita e registrada pela equipe.</p></div>
        ${d.fin_pode ? `<div class="card ev-c"><h4>Financeiro</h4><label class="perm"><input type="checkbox" id="evFi" ${on(c.fin_ativo)}><span><b>Lançar cada pagamento no Financeiro</b><small>Só quando o PIX é de conta da igreja. O nome da pessoa não vai para o lançamento.</small></span></label>
          <div id="evFb" ${c.fin_ativo ? '' : 'hidden'}><div class="grade"><div><label for="evF1">PIX entra em</label><select id="evF1">${opts(ct('banco'), c.fin_banco_id)}</select></div><div><label for="evF2">Dinheiro entra em</label><select id="evF2">${opts(ct('caixa'), c.fin_caixa_id)}</select></div></div>
          <div class="grade"><div><label for="evF3">Conta de receita</label><select id="evF3">${opts([['', 'Escolha']].concat((f.planos || []).map(x => [x.id, x.nome])), c.fin_plano_id)}</select></div><div><label for="evF4">Fundo</label><select id="evF4">${opts((f.fundos || []).map(x => [x.id, x.nome]), c.fin_fundo_id || ((f.fundos || []).find(x => x.padrao) || {}).id)}</select></div></div></div></div>` : c.fin_ativo ? '<p class="mut">Os pagamentos deste evento entram no Financeiro.</p>' : ''}
      </div>`;
  }
  function formLigar() {
    const mostra = () => { const p = $('evPago').checked; $('evBox').hidden = !p; ['valor', 'pix'].forEach(k => { const t = $('fi_' + k), l = document.querySelector(`label[for="fi_${k}"]`); if (t) t.hidden = p; if (l) l.hidden = p; }); }; // com o pagamento ligado, os textos livres de valor e PIX saem
    $('evPago').onchange = mostra; mostra();
    document.querySelectorAll('[name=evPx]').forEach(r => r.onchange = () => { $('evPxB').hidden = r.value !== 'evento'; });
    if ($('evFi')) $('evFi').onchange = () => { $('evFb').hidden = !$('evFi').checked; };
    const tira = () => document.querySelectorAll('[data-evx]').forEach(b => { b.hidden = document.querySelectorAll('[data-evx]').length < 2; b.onclick = () => { b.closest('.ev-op').remove(); tira(); }; }); tira();
    $('evMais').onclick = () => { if (document.querySelectorAll('.ev-op').length >= 8) return BS.alerta('São até 8 opções.'); $('evOps').insertAdjacentHTML('beforeend', linhaOp({})); tira(); $('evOps').lastElementChild.querySelector('input').focus(); };
  }
  // menor de idade: nascimento obrigatório + autorização entram nos campos do formulário
  function camposMenor(campos) {
    if (!$('evMenor').checked) return campos.filter(c => c.k !== 'autorizacao');
    const r = campos.filter(c => c.k !== 'nascimento' && c.k !== 'autorizacao'); return [{ k: 'nascimento', obr: true }, { k: 'autorizacao', obr: false }, ...r];
  }
  function formLer() {
    const pago = $('evPago').checked, px = document.querySelector('[name=evPx]:checked'), p = { pago, lista_espera: $('evEsp').checked, no_app: $('evApp').checked };
    if (pago) {
      Object.assign(p, { opcoes: [...document.querySelectorAll('.ev-op')].map(l => ({ nome: l.querySelector('[data-evn]').value.trim(), valor: cent(l.querySelector('[data-evv]').value) })), parcelas_max: +$('evPm').value, ultima_parcela: $('evUp').value, reserva_dias: $('evRs').value,
        devolve_pct: +$('evDp').value, devolve_ate: $('evDa').value, pix_modo: px ? px.value : '', pix_tipo: $('evT').value, pix_chave: $('evK').value, pix_titular: $('evNm').value, pix_cidade: $('evCi').value, pix_da_igreja: $('evIg').checked });
      if (p.opcoes.some(o => !o.nome || !o.valor)) return { erro: 'Preencha o nome e o valor de cada opção de preço.' };
      if (p.parcelas_max > 1 && !p.ultima_parcela) return { erro: 'Informe até quando vai a última parcela.' };
      if (p.pix_modo === 'evento' && !p.pix_chave.trim()) return { erro: 'Digite a chave PIX do evento.' };
    }
    if ($('evFi')) Object.assign(p, { fin_ativo: pago && $('evFi').checked, fin_banco_id: $('evF1').value, fin_caixa_id: $('evF2').value, fin_plano_id: $('evF3').value, fin_fundo_id: $('evF4').value });
    if (p.fin_ativo && p.pix_modo === 'evento' && !p.pix_da_igreja) return { erro: 'Para lançar no Financeiro, o PIX precisa ser de uma conta da igreja.' };
    return { p };
  }

  // ---------- inscritos ----------
  const S = { form: null, fil: '', q: '', max: 100 };
  const off = x => ['cancelada', 'recusada'].includes(x.status);
  const prox = x => (x.parcelas || []).find(p => p.pago < p.valor);
  async function inscritos(box, f, K) {
    if (S.form !== f.id) Object.assign(S, { form: f.id, fil: '', q: '', max: 100 });
    if (!box.querySelector('.ev-l')) box.innerHTML = BS.cab('clipboard', esc(f.titulo), 'Inscritos', { vt: 'isVolta' }) + BS.esq('lista');
    const { data: d, error } = await sb.rpc('evento_inscritos', { p_form: f.id });
    if (!box.isConnected) return true;
    if (semSql(error)) return false; // sem o SQL 71: o admin.js mostra a tela antiga
    if (error) { box.innerHTML = BS.cab('clipboard', esc(f.titulo), 'Inscritos', { vt: 'isVolta' }) + `<p class="erro">${esc(BS.erroTx(error.message))}</p>`; $('isVolta').onclick = K.voltar; return true; }
    const L = d.lista, pg = !!(d.cfg && d.cfg.pago), hoje = d.hoje, at = L.filter(x => !off(x)), dentro = at.filter(x => !x.espera);
    const atraso = x => !off(x) && !x.espera ? (x.parcelas || []).filter(p => p.vence < hoje).reduce((s, p) => s + p.valor - p.pago, 0) : 0;
    const quit = x => x.total_cent != null && x.pago_cent >= x.total_cent, prev = dentro.reduce((s, x) => s + (x.total_cent || 0), 0), rec = L.reduce((s, x) => s + x.pago_cent, 0), falta = dentro.reduce((s, x) => s + Math.max(0, (x.total_cent || 0) - x.pago_cent), 0);
    const F = { '': ['Todos', x => !off(x)], ...(pg ? { conf: ['Para conferir', x => !off(x) && x.disse_pago_em], atr: ['Atrasados', x => atraso(x) > 0], quit: ['Quitados', x => !off(x) && quit(x)] } : {}), esp: ['Lista de espera', x => !off(x) && x.espera], pres: ['Presentes', x => x.presente_em], off: ['Cancelados', off] };
    if (!F[S.fil]) S.fil = '';
    const livre = f.vagas && at.some(x => x.espera) && dentro.length < f.vagas;
    box.innerHTML = `<div class="ev-l">${BS.cab('clipboard', esc(f.titulo), `${dentro.length} ${dentro.length === 1 ? 'inscrito' : 'inscritos'}${f.vagas ? ' de ' + f.vagas + ' vagas' : ''}${f.data_evento ? ' · ' + dBR(f.data_evento) : ''}`, { vt: 'isVolta' })}
      ${pg ? `<div class="resumo ev-k"><div class="card"><b>${brl(rec)}</b>recebido</div><div class="card"><b>${brl(falta)}</b>a receber</div><div class="card"><b>${brl(dentro.reduce((s, x) => s + atraso(x), 0))}</b>atrasado</div><div class="card"><b>${at.filter(x => x.disse_pago_em).length}</b>para conferir</div></div>` : ''}
      ${livre ? `<div class="card ev-av">Há vaga livre e gente na lista de espera. <button type="button" class="btn peq" id="evFila">Ver a fila</button></div>` : ''}
      <div class="linha-acoes" style="margin:12px 0"><button type="button" class="btn" id="isLink">Link</button><button type="button" class="btn" id="isCheck">Check-in</button><button type="button" class="btn" id="isCracha">Imprimir crachás</button><button type="button" class="btn" id="isCsv">Planilha (CSV)</button></div><div id="isCam"></div><div id="isRes" aria-live="polite"></div>
      <div class="linha-acoes ev-f">${Object.entries(F).map(([k, [t, fn]]) => { const n = L.filter(fn).length; return k && !n && S.fil !== k ? '' : `<button type="button" class="btn peq ${S.fil === k ? 'on' : ''}" aria-pressed="${S.fil === k}" data-f="${k}">${t} <small>${n}</small></button>`; }).join('')}</div>
      <input type="search" id="evQ" placeholder="Buscar pelo nome ou telefone" aria-label="Buscar" value="${esc(S.q)}"><div class="lista" id="evL" style="margin-top:10px"></div></div>`;
    const de = () => inscritos(box, f, K);
    const tag = x => off(x) ? ['parado', x.status] : x.espera ? ['pend', 'na espera'] : !pg ? (x.presente_em ? ['ok', 'presente'] : null) : x.total_cent == null ? ['pend', 'sem opção de preço'] : x.total_cent === 0 ? ['ok', 'isento'] : quit(x) ? ['ok', 'quitado'] : x.disse_pago_em ? ['pend', 'disse que pagou'] : atraso(x) > 0 ? ['parado', 'atrasado'] : ['', 'em dia'];
    const ops = async (nome, args, ok) => { const { error: e } = await sb.rpc(nome, args); if (e) { BS.alerta(BS.erroTx(e.message)); return false; } if (ok) BS.aviso(ok); return true; };
    const link = x => new URL('inscricao.html?c=' + x.codigo, location.href).href;
    const msg = x => { const p = prox(x), n = x.nome.split(' ')[0]; return x.espera || off(x) || !pg || !p ? `Oi, ${n}! Sobre ${f.titulo}: ` : `Oi, ${n}! ${p.vence < hoje ? 'A parcela' : 'A próxima parcela'} de ${brl(p.valor - p.pago)} de ${f.titulo} ${p.vence < hoje ? 'venceu' : 'vence'} em ${dBR(p.vence)}. O PIX está nesta página:\n${link(x)}\nSe já pagou, é só tocar em "Já paguei" nela. Obrigado!`; };
    const pinta = () => {
      const q = BS.norm(S.q), qn = S.q.replace(/\D/g, ''), l = L.filter(F[S.fil][1]).filter(x => !q || BS.norm(x.nome).includes(q) || (qn.length > 3 && x.telefone.includes(qn)));
      if (S.fil === 'esp') l.sort((a, b) => a.criado_em < b.criado_em ? -1 : 1);
      $('evL').innerHTML = l.slice(0, S.max).map((x, i) => { const t = tag(x), p = prox(x), a = !off(x) && !x.espera;
        return `<div class="item ev-i"><span class="ev-t"><b>${S.fil === 'esp' ? (i + 1) + 'º · ' : ''}${esc(x.nome)}</b> ${t ? `<span class="pill ${t[0] || 'ev-n'}">${t[1]}</span>` : ''}${pg && x.presente_em ? ' <span class="pill ok">presente</span>' : ''}<br><span class="mut">${esc(BS.telefoneFormatado(x.telefone))}${x.opcao ? ' · ' + esc(x.opcao) : ''}${pg && x.total_cent ? ` · ${brl(x.pago_cent)} de ${brl(x.total_cent)}` : ''}${a && pg && p ? ` · ${p.n}ª parcela ${p.vence < hoje ? 'venceu' : 'vence'} ${dBR(p.vence)}` : ''}${off(x) && x.pago_cent > 0 ? ' · pagou e não foi devolvido' : ''}</span></span>
          <span class="linha-acoes">${x.espera && !off(x) && (!f.vagas || dentro.length < f.vagas) ? `<button type="button" class="btn peq pri" data-ch="${x.id}">Chamar para a vaga</button>` : ''}${a && pg && x.total_cent == null ? `<button type="button" class="btn peq pri" data-op="${x.id}">Escolher opção</button>` : ''}${a && pg && x.total_cent > x.pago_cent ? `<button type="button" class="btn peq ${x.disse_pago_em ? 'pri' : ''}" data-pg="${x.id}">Confirmar pagamento</button>` : ''}
          <a class="btn zap peq" target="_blank" rel="noopener" href="${esc(K.zap(x.telefone, msg(x)))}">WhatsApp</a><button type="button" class="btn peq" data-dt="${x.id}">Detalhes</button></span></div>`; }).join('') + (l.length > S.max ? `<button type="button" class="btn" id="evM">Mostrar mais (${l.length - S.max})</button>` : '') || '<p class="mut">Ninguém aqui.</p>';
      const de1 = (a, fn) => box.querySelectorAll(`[data-${a}]`).forEach(b => b.onclick = () => fn(L.find(x => x.id === b.dataset[a])));
      de1('pg', x => pagar(x, 'pagamento')); de1('dt', detalhes); de1('op', plano);
      de1('ch', async x => { if (await ops('evento_chamar', { p_id: x.id }, 'Vaga dada a ' + x.nome.split(' ')[0])) { await de(); K.abrirModal(`<h2 style="margin-top:0">Avise ${esc(x.nome.split(' ')[0])}</h2><p>A vaga é dela agora. Mande a página da inscrição${pg ? ', com o PIX' : ''}.</p><div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(K.zap(x.telefone, `Oi, ${x.nome.split(' ')[0]}! Abriu uma vaga para você em ${f.titulo}. Veja aqui:\n${link(x)}`))}">Enviar no WhatsApp</a><button type="button" class="btn" data-fechar>Fechar</button></div>`); } });
      if ($('evM')) $('evM').onclick = () => { S.max += 100; pinta(); };
    };
    function pagar(x, tipo) {
      const dev = tipo === 'devolucao', p = prox(x), max = dev ? x.pago_cent : x.total_cent - x.pago_cent, c = d.cfg, pct = c.devolve_ate && hoje > c.devolve_ate ? 0 : c.devolve_pct, sug = dev ? Math.round(x.pago_cent * pct / 100) : Math.min(max, p ? p.valor - p.pago : max);
      K.abrirModal(`<h2 style="margin-top:0">${dev ? 'Registrar devolução' : 'Confirmar pagamento'}</h2><p><b>${esc(x.nome)}</b><br><span class="mut">${dev ? `Pagou ${brl(x.pago_cent)}. Pela regra do evento, hoje devolve ${pct}%.` : `Falta ${brl(max)}. Confira no banco antes de confirmar.`}</span></p>
        <div class="grade"><div><label for="epV">Valor</label><input id="epV" inputmode="decimal" value="${sug ? txt(sug) : ''}"></div><div><label for="epF">Forma</label><select id="epF"><option value="pix">PIX</option><option value="dinheiro">Dinheiro</option></select></div><div><label for="epD">Data</label><input type="date" id="epD" value="${hoje}" max="${hoje}"></div></div>
        ${c.fin_ativo ? '<p class="mut">Vai para o Financeiro, sem o nome da pessoa.</p>' : ''}<p class="erro" id="epE" role="alert"></p><div class="linha-acoes"><button type="button" class="btn pri" id="epS">${dev ? 'Registrar devolução' : 'Confirmar pagamento'}</button><button type="button" class="btn" data-fechar>Cancelar</button></div>`);
      $('epS').onclick = async () => { const v = cent($('epV').value); if (!v || v > max) return ($('epE').textContent = `Digite um valor até ${brl(max)}.`); const b = $('epS'); b.disabled = true;
        const { error: e } = await sb.rpc('evento_pagar', { p_id: x.id, p_tipo: tipo, p_forma: $('epF').value, p_valor: v, p_data: $('epD').value || null });
        if (e) { b.disabled = false; return ($('epE').textContent = BS.erroTx(e.message)); } K.fecharModal(); BS.aviso(dev ? 'Devolução registrada' : 'Pagamento confirmado'); de(); };
    }
    function plano(x) {
      const os = d.cfg.opcoes || [];
      K.abrirModal(`<h2 style="margin-top:0">Preço e parcelas</h2><p><b>${esc(x.nome)}</b></p><label for="plO">Opção</label><select id="plO">${opts(os.map(o => [o.nome, `${o.nome} · ${brl(o.valor)}`]).concat([['\u0001', 'Isento (não paga)']]), x.total_cent === 0 ? '\u0001' : x.opcao)}</select>
        <label for="plN">Parcelas</label><select id="plN">${opts([...Array(d.cfg.parcelas_max)].map((_, i) => [i + 1, i ? (i + 1) + ' vezes' : 'À vista']), (x.parcelas || []).length || 1)}</select><p class="mut">Os vencimentos são refeitos a partir de hoje. O que já foi pago continua valendo.</p><p class="erro" id="plE" role="alert"></p>
        <div class="linha-acoes"><button type="button" class="btn pri" id="plS">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div>`);
      $('plS').onclick = async () => { const o = $('plO').value, is = o === '\u0001'; $('plS').disabled = true; const { error: e } = await sb.rpc('evento_plano', { p_id: x.id, p_opcao: is ? null : o, p_parcelas: +$('plN').value, p_isento: is }); if (e) { $('plS').disabled = false; return ($('plE').textContent = BS.erroTx(e.message)); } K.fecharModal(); BS.aviso('Salvo'); de(); };
    }
    function detalhes(x) {
      const xr = (f.campos || []).filter(c => /^x\d$/.test(c.k)), R = { conjuge_nome: 'Cônjuge', conjuge_tel: 'WhatsApp do cônjuge', tempo_casados: 'Tempo de casados', igreja_origem: 'Igreja de origem', camiseta: 'Camiseta', emergencia_nome: 'Emergência', emergencia_tel: 'Telefone de emergência', autorizacao_nome: 'Responsável', autorizacao_tel: 'WhatsApp do responsável', autorizacao_ok: 'Autorizou', lider: 'Líder' };
      const en = x.endereco || {}, l = [['WhatsApp', BS.telefoneFormatado(x.telefone)], ['E-mail', x.email], ['Nascimento', x.nascimento && `${dBR(x.nascimento)} (${Math.floor((Date.now() - new Date(x.nascimento + 'T12:00')) / 31557600000)} anos)`], ['Endereço', [en.logradouro, en.numero, en.complemento, en.bairro, en.cidade, en.uf].filter(Boolean).join(', ')],
        ...Object.entries(x.dados || {}).map(([k, v]) => [(xr.find(c => c.k === k) || {}).rot || R[k] || k, v]), ['Inscrição', new Date(x.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })], ['Observação', x.obs]].filter(([, v]) => v);
      const FO = { pix: 'PIX', dinheiro: 'Dinheiro', outro: 'Outro' }, ST = off(x) ? 'Reativar inscrição' : 'Cancelar inscrição';
      K.abrirModal(`<h2 style="margin-top:0">${esc(x.nome)}</h2>${l.map(([k, v]) => `<div class="ev-d"><span class="mut">${esc(k)}</span><span>${esc(v)}</span></div>`).join('')}
        ${pg && x.total_cent != null ? `<h3>Pagamento</h3><p>${x.opcao ? esc(x.opcao) + ' · ' : ''}${x.total_cent ? `${brl(x.pago_cent)} de ${brl(x.total_cent)}` : 'Isento'}</p>${(x.parcelas || []).map(p => `<div class="ev-d"><span class="mut">${p.n}ª parcela · ${dBR(p.vence)}</span><span>${brl(p.valor)} ${p.pago >= p.valor ? '· paga' : p.pago ? '· falta ' + brl(p.valor - p.pago) : ''}</span></div>`).join('')}` : ''}
        ${(x.pagamentos || []).length ? `<h3>Registros</h3>${x.pagamentos.map(p => `<div class="ev-d ${p.estornado ? 'ev-es' : ''}"><span>${p.tipo === 'devolucao' ? 'Devolução' : 'Pagamento'} · ${FO[p.forma]} · ${dBR(p.data)}<br><small class="mut">${esc(p.obs || (p.por ? 'por ' + p.por : ''))}${p.fin ? ' · no Financeiro' : ''}${p.estornado ? ' · estornado: ' + esc(p.motivo || '') : ''}</small></span><span><b>${brl(p.valor)}</b> ${p.estornado ? '' : `<button type="button" class="btn peq" data-es="${p.id}">Estornar</button>`}</span></div>`).join('')}` : ''}
        <div class="linha-acoes" style="margin-top:16px">${x.foto ? '<button type="button" class="btn" id="dtF">Ver foto</button>' : ''}${K.saude && (f.campos || []).some(c => c.k === 'saude') ? '<button type="button" class="btn" id="dtS">Saúde</button>' : ''}${pg && !off(x) ? '<button type="button" class="btn" id="dtP">Preço e parcelas</button>' : ''}${pg && off(x) && x.pago_cent > 0 ? '<button type="button" class="btn pri" id="dtD">Registrar devolução</button>' : ''}<a class="btn" target="_blank" rel="noopener" href="${esc(link(x))}">Página da pessoa</a><button type="button" class="btn" id="dtC">${ST}</button><button type="button" class="btn perigo" id="dtX">Excluir</button><button type="button" class="btn" data-fechar>Fechar</button></div><div id="dtB"></div>`);
      const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
      on('dtP', () => plano(x)); on('dtD', () => pagar(x, 'devolucao'));
      on('dtF', async () => { const u = await BS.urlDe('inscricoes', x.foto); if ($('dtB')) $('dtB').innerHTML = u ? `<img src="${esc(u)}" alt="Foto de ${esc(x.nome)}" style="max-width:100%;border-radius:14px;margin-top:12px">` : '<p class="mut">Foto indisponível.</p>'; });
      on('dtS', async () => { const { data: s, error: e } = await sb.rpc('inscricao_saude', { p_id: x.id }); if (e) return BS.alerta(e.message); const T = { alergias: 'Alergias', medicamentos: 'Medicamentos', restricoes: 'Restrições alimentares', condicoes: 'Condições de saúde', plano_saude: 'Plano de saúde' }; if ($('dtB')) $('dtB').innerHTML = '<h3>Ficha de saúde</h3>' + (Object.entries(s || {}).filter(([, v]) => v).map(([k, v]) => `<p><b>${esc(T[k] || k)}:</b> ${esc(v)}</p>`).join('') || '<p class="mut">Nada informado.</p>'); });
      on('dtC', async () => {
        const vol = off(x); if (vol && f.vagas && !x.espera && dentro.length >= f.vagas && !await BS.confirmar('O evento está lotado', { p: 'Reativar mesmo assim, com uma pessoa acima do limite?', sim: 'Reativar' })) return;
        if (!vol && !await BS.confirmar(`Cancelar a inscrição de ${x.nome}?`, { p: x.pago_cent > 0 ? `A pessoa já pagou ${brl(x.pago_cent)}. Depois de cancelar, registre a devolução, se houver.` : 'A vaga fica livre. Dá para reativar depois.', sim: 'Cancelar inscrição', nao: 'Voltar' })) return;
        const { error: e } = await sb.from('inscricoes').update({ status: vol ? (x.pago_cent > 0 ? 'confirmada' : 'pendente') : 'cancelada' }).eq('id', x.id); if (e) return BS.alerta(BS.erroTx(e.message));
        x.status = vol ? 'pendente' : 'cancelada'; K.fecharModal(); BS.aviso(vol ? 'Inscrição reativada' : 'Inscrição cancelada'); if (!vol && pg && x.pago_cent > 0) pagar(x, 'devolucao'); de(); });
      on('dtX', async () => { if ((x.pagamentos || []).length) return BS.avisar('Esta inscrição tem pagamento registrado', { p: 'Para não perder o histórico, use Cancelar inscrição.' }); if (!await BS.excluir('Excluir esta inscrição?', 'Os dados e a foto da pessoa são apagados.', { sim: 'Excluir inscrição' })) return;
        const { error: e } = await sb.from('inscricoes').delete().eq('id', x.id); if (e) return BS.alerta(BS.erroTx(e.message)); if (x.foto) await sb.storage.from('inscricoes').remove([x.foto]); K.fecharModal(); de(); });
      document.querySelectorAll('[data-es]').forEach(b => b.onclick = async () => { const m = await BS.perguntar('Estornar este registro?', { l: 'Motivo', obr: true, max: 150 }, { sim: 'Estornar' }); if (m && await ops('evento_estornar', { p_pag: b.dataset.es, p_motivo: m }, 'Registro estornado')) { K.fecharModal(); de(); } });
    }
    $('isVolta').onclick = K.voltar; $('isLink').onclick = K.link; $('isCracha').onclick = () => K.crachas(dentro);
    $('isCheck').onclick = () => K.checkin($('isCheck'), $('isCam'), $('isRes'), de);
    $('isCsv').onclick = () => csv(f, L, pg);
    if ($('evFila')) $('evFila').onclick = () => { S.fil = 'esp'; de(); };
    box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.fil = b.dataset.f; S.max = 100; box.querySelectorAll('[data-f]').forEach(y => { const o = y === b; y.classList.toggle('on', o); y.setAttribute('aria-pressed', o); }); pinta(); });
    $('evQ').oninput = e => { S.q = e.target.value; pinta(); };
    pinta(); return true;
  }
  function csv(f, L, pg) {
    const xr = (f.campos || []).filter(c => /^x\d$/.test(c.k)), ex = [...new Set(L.flatMap(x => Object.keys(x.dados || {})))], en = ['logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'];
    const q = v => { let s = String(v ?? ''); if (/^[=+@\t\r-]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; // texto de fora nunca vira fórmula no Excel
    const cols = [['nome', x => x.nome], ['telefone', x => x.telefone], ['email', x => x.email], ['nascimento', x => dBR(x.nascimento)], ['sexo', x => x.sexo], ['cep', x => x.cep], ['situação', x => x.espera && !off(x) ? 'na espera' : x.status], ...(pg ? [['opção', x => x.opcao], ['total', x => x.total_cent == null ? '' : txt(x.total_cent)], ['pago', x => txt(x.pago_cent)], ['falta', x => off(x) || x.total_cent == null ? '' : txt(Math.max(0, x.total_cent - x.pago_cent))], ['parcelas', x => (x.parcelas || []).length]] : []),
      ['check-in', x => x.presente_em ? new Date(x.presente_em).toLocaleString('pt-BR') : ''], ['inscrito em', x => new Date(x.criado_em).toLocaleString('pt-BR')], ...en.map(k => [k, x => (x.endereco || {})[k]]), ...ex.map(k => [(xr.find(c => c.k === k) || {}).rot || k, x => (x.dados || {})[k]])];
    const t = [cols.map(c => q(c[0])).join(';')].concat(L.map(x => cols.map(c => q(c[1](x))).join(';'))).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = f.titulo.replace(/[^\p{L}\d]+/gu, '_') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  window.GID_EV = { formHtml, formLigar, formLer, camposMenor, inscritos, brl };
})();
