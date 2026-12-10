// Página pública da presença da célula (1.48): aberta pela câmera do celular ao ler o QR do líder.
// Com login → marca a presença do membro. Sem login → visitante informa nome e WhatsApp.
(function () {
  const { sb, esc } = BS, app = document.getElementById('app'), $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search), enc = q.get('e'), tok = q.get('t');
  const CH = 'bs-visitante';
  const lerV = () => { try { return JSON.parse(localStorage.getItem(CH) || '{}') || {}; } catch (e) { return {}; } };
  const gravarV = o => { try { localStorage.setItem(CH, JSON.stringify(o)); } catch (e) {} };
  const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const topo = ig => `<div class="pq-topo">${BS.ESCUDO}<div><b>${esc(ig || 'Gideão')}</b><small>Presença na célula</small></div></div>`;
  const aviso = (t, m) => { app.innerHTML = topo() + `<div class="card pq-msg"><h1>${esc(t)}</h1><p class="mut">${esc(m)}</p></div>`; };
  const pronto = (info, t, m) => {
    app.innerHTML = topo(info.igreja) + `<div class="card pq-ok"><div class="pq-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
      <h1>${esc(t)}</h1><p><b>${esc(info.celula)}</b></p><p class="mut">${esc(hoje())}</p>${m ? `<p>${esc(m)}</p>` : ''}</div>`;
    if (navigator.vibrate) navigator.vibrate(80);
  };

  function formulario(info, nota) {
    const v = lerV();
    app.innerHTML = topo(info.igreja) + `<h1 style="margin-bottom:4px">Bem-vindo(a)!</h1><p class="mut" style="margin-top:0">${esc(info.celula)} · ${esc(hoje())}</p>
      ${nota ? `<p class="erro">${esc(nota)}</p>` : ''}
      <form class="card" id="fV"><label for="vN">Seu nome</label><input id="vN" maxlength="80" autocomplete="name" required value="${esc(v.nome || '')}">
        <label for="vT" style="margin-top:10px">WhatsApp (opcional)</label><input id="vT" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="(21) 99999-9999" value="${esc(v.tel || '')}">
        <p class="erro" id="vE"></p><button class="btn pri" id="vB" style="width:100%">Confirmar presença</button></form>
      <p class="mut" style="font-size:13px;text-align:center">É membro e tem o app? <a href="index.html#presenca">Entre no app</a> e marque pelo leitor.</p>`;
    $('fV').onsubmit = async ev => {
      ev.preventDefault(); const nome = $('vN').value.trim(), tel = $('vT').value.trim();
      if (nome.length < 2) { $('vE').textContent = 'Digite o seu nome.'; return; }
      $('vB').disabled = true; $('vE').textContent = '';
      const { data, error } = await sb.rpc('celula_visitante', { p_encontro: enc, p_token: tok, p_nome: nome, p_tel: tel }), x = data && data[0];
      if (error || !x || !x.ok) { $('vE').textContent = x ? x.msg : 'Não foi possível registrar. Tente de novo.'; $('vB').disabled = false; return; }
      gravarV({ nome, tel }); pronto(info, 'Presença registrada', x.msg);
    };
  }

  async function iniciar() {
    if (!enc || !tok) return aviso('Link incompleto', 'Leia o QR que está na tela do líder da célula.');
    const { data, error } = await sb.rpc('celula_qr_info', { p_encontro: enc, p_token: tok }), info = data && data[0];
    if (error || !info || !info.ok) return aviso('QR vencido', 'O QR muda a cada 30 segundos. Leia de novo o QR que está na tela do líder.');
    let sess = null; try { sess = (await sb.auth.getSession()).data.session; } catch (e) {}
    if (sess) {
      app.innerHTML = topo(info.igreja) + '<p class="mut">Confirmando a sua presença…</p>';
      const r = await sb.rpc('celula_checkin', { p_encontro: enc, p_token: tok }), x = r.data && r.data[0];
      if (x && x.ok) return pronto(info, 'Presença confirmada');
      return formulario(info, (x ? x.msg : 'Não foi possível marcar pelo seu cadastro.') + ' Se quiser, entre como visitante.');
    }
    formulario(info);
  }
  iniciar();
})();
