// Gideão 1.84/1.85 · Página pública do QR da secretaria (carteirinha, credencial, certificado, carta): só nome, igreja e se vale. Sem login.
(function () {
  const { sb, esc } = BS, app = document.getElementById('app');
  const c = (new URLSearchParams(location.search).get('c') || '').toLowerCase();
  const dBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
  const OK = '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const NAO = '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const NOME = { carteira: 'Carteira de membro', batismo: 'Certificado de batismo', apresentacao: 'Certificado de apresentação', curso: 'Certificado de conclusão', casamento: 'Certificado de casamento', carta: 'Carta de transferência', credencial: 'Credencial de ministro' };
  const topo = ig => { const u = ig && ig.logo ? sb.storage.from('igrejas-publico').getPublicUrl(ig.logo).data.publicUrl : '';
    return `<div class="pq-topo">${u ? `<img src="${esc(u)}" alt="" class="vf-lg">` : BS.ESCUDO}<div><b>${esc((ig && ig.nome) || 'Gideão')}</b><small>Conferir documento</small></div></div>`; };
  const quando = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  function mostrar(d) {
    if (!d || !d.ok) { app.innerHTML = topo() + `<div class="card pq-msg"><div class="pq-ic vf-no" aria-hidden="true">${NAO}</div><h1>Documento não encontrado</h1><p class="mut">Este QR não corresponde a nenhum documento válido. Ele pode ter sido excluído ou substituído por outro.</p></div>`; return; }
    const bom = d.situacao === 'valida' || d.situacao === 'valido';
    const st = d.tipo === 'carteira' ? (d.situacao === 'valida' ? 'Membro ativo · carteira ' + (d.validade ? 'válida até ' + dBR(d.validade) : 'sem validade') : d.situacao === 'vencida' ? 'Carteira vencida em ' + dBR(d.validade) : 'Esta pessoa não é mais membro ativo')
      : d.tipo === 'credencial' ? (d.situacao === 'valida' ? (d.funcao || 'Ministro') + ' · credencial ' + (d.validade ? 'válida até ' + dBR(d.validade) : 'sem validade') : d.situacao === 'vencida' ? 'Credencial vencida em ' + dBR(d.validade) : 'Esta pessoa não é mais membro ativo')
      : d.tipo === 'carta' ? `Emitida em ${dBR(d.data)} para ${d.outra_igreja}` : `${d.tipo === 'curso' ? d.curso + ' · ' : ''}${dBR(d.data)}`;
    app.innerHTML = topo(d.igreja) + `<div class="card pq-ok"><div class="pq-ic ${bom ? '' : 'vf-no'}" aria-hidden="true">${bom ? OK : NAO}</div>
      <p class="mut" style="margin:10px 0 0">${NOME[d.tipo] || 'Documento'}${d.numero ? ' · Nº ' + String(d.numero).padStart(4, '0') + (d.ano ? '/' + d.ano : '') : ''}</p>
      <h1>${esc(d.nome)}</h1><p class="${bom ? 'vf-ok' : 'vf-ruim'}">${esc(st)}</p>
      <p class="mut" style="font-size:13px">Consulta feita em ${esc(quando())}. Nenhum outro dado é mostrado.</p></div>`;
  }
  (async () => {
    if (!/^[0-9a-f]{32}$/.test(c)) return mostrar(null);
    const { data, error } = await sb.rpc('sec_verificar', { p_codigo: c });
    if (error) { app.innerHTML = topo() + '<div class="card pq-msg"><h1>Não foi possível conferir agora</h1><p class="mut">Confira a internet e leia o QR de novo.</p></div>'; return; }
    mostrar(data);
  })();
})();
