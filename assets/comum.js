// Funções compartilhadas entre a página do aluno e o painel do administrador
(function () {
  const C = window.BS_CONFIG;
  // "Manter-me conectado": sessão no localStorage (fica) ou no sessionStorage (sai ao fechar o navegador)
  const lembrar = () => { try { return localStorage.getItem('bs-lembrar') !== '0'; } catch (e) { return true; } };
  function setLembrar(v) { try { localStorage.setItem('bs-lembrar', v ? '1' : '0'); } catch (e) {} }
  const armazenamento = {
    getItem: k => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch (e) { return null; } },
    setItem: (k, v) => { try { if (lembrar()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } } catch (e) {} },
    removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
  };
  // ---------- log de erros: vai para a igreja da pessoa e para a plataforma ----------
  const VERSAO = '1.87';
  const origemErro = () => /\/admin(\.html)?$/.test(location.pathname) ? 'painel' : 'app';
  const errosEnviados = new Map(); let errosSessao = 0;
  function registrarErro(origem, mensagem, detalhe) {
    try {
      const msg = String(mensagem || '').slice(0, 500); if (!msg) return;
      const k = origem + '|' + msg, agora = Date.now();
      if (origem !== 'relato' && ((errosEnviados.get(k) || 0) > agora - 60000 || ++errosSessao > 20)) return;
      errosEnviados.set(k, agora);
      const ap = (navigator.userAgent || '').slice(0, 300), tela = (location.pathname.split('/').pop() || 'index.html') + location.hash;
      return sb.rpc('registrar_erro', { p_origem: origem, p_mensagem: msg, p_detalhe: String(detalhe || '').slice(0, 3000), p_tela: tela.slice(0, 200), p_aparelho: ap, p_versao: VERSAO }).then(r => r, () => {});
    } catch (e) {}
  }
  // erros do banco (permissão negada, função ou coluna que não existe…); validações normais ficam de fora
  const IGNORAR = ['23505', 'PGRST116', 'P0001', '22P02', '23514'];
  async function fetchComLog(input, init) {
    const r = await fetch(input, init);
    try {
      const url = String(typeof input === 'string' ? input : input.url);
      if (r.status >= 400 && r.status !== 401 && /\/rest\/v1\//.test(url) && !/registrar_erro/.test(url)) {
        r.clone().json().then(j => { if (!j || IGNORAR.includes(j.code)) return;
          const alvo = url.replace(/^.*\/rest\/v1\//, '').split('?')[0];
          registrarErro(origemErro(), (j.message || 'Erro ' + r.status) + ' · ' + alvo, [j.code, j.details, j.hint].filter(Boolean).join(' · ')); avisoErro(j.message || alvo); }).catch(() => {});
      }
    } catch (e) {}
    return r;
  }
  // aviso na tela quando der erro, com botão para mandar ao administrador (o erro já fica registrado)
  let ultimoAviso = 0;
  function avisoErro(msg) {
    try {
      if (Date.now() - ultimoAviso < 30000 || document.getElementById('avErro') || !document.body) return; ultimoAviso = Date.now();
      const d = document.createElement('div'); d.id = 'avErro'; d.className = 'av-erro'; d.setAttribute('role', 'alert');
      d.innerHTML = '<b>⚠️ Algo não saiu como esperado.</b><span>O erro já foi registrado. Quer avisar o administrador?</span><div class="av-acoes"><button type="button" class="btn pri peq" data-av="env">Enviar ao administrador</button><button type="button" class="btn peq" data-av="x" aria-label="Fechar">Fechar</button></div>';
      document.body.appendChild(d);
      d.querySelector('[data-av="x"]').onclick = () => d.remove();
      d.querySelector('[data-av="env"]').onclick = () => {
        d.querySelector('.av-acoes').innerHTML = '<textarea id="avNota" maxlength="500" placeholder="O que você estava fazendo? (opcional)"></textarea><button type="button" class="btn pri peq" id="avOk">Enviar</button>';
        document.getElementById('avOk').onclick = () => { registrarErro('relato', 'Relato após erro: ' + String(msg).slice(0, 300), document.getElementById('avNota').value);
          d.innerHTML = '<b>✓ Enviado.</b><span>O administrador vai ver em Erros. Obrigado!</span>'; setTimeout(() => d.remove(), 4000); };
      };
      setTimeout(() => { if (d.isConnected && !d.querySelector('#avNota')) d.remove(); }, 15000);
    } catch (e) {}
  }
  window.addEventListener('error', e => { const m = e.message || ''; if (!m || /^Script error|ResizeObserver/i.test(m)) return;
    registrarErro(origemErro(), m, (e.error && e.error.stack) || `${e.filename || ''}:${e.lineno || ''}`); avisoErro(m); });
  window.addEventListener('unhandledrejection', e => { const r = e.reason || {}; const m = r.message || String(r); if (!m || /Failed to fetch|NetworkError|Load failed|AbortError/i.test(m)) return;
    registrarErro(origemErro(), m, r.stack || ''); avisoErro(m); });

  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: armazenamento },
    global: { fetch: fetchComLog }
  });

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // Telefone: aceita (21) 99999-9999, 21999999999 ou 5521999999999 → 5521999999999
  function telefoneLimpo(t) {
    let d = String(t || '').replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return /^55\d{10,11}$/.test(d) ? d : null;
  }
  const emailInterno = tel => 'tel' + tel + '@' + C.EMAIL_DOMINIO;
  function telefoneFormatado(d) {
    if (!d) return '';
    const m = String(d).match(/^55(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
  }

  // ---------- Markdown → HTML (subconjunto usado no conteúdo) ----------
  function inline(s, alias) {
    let h = esc(s);
    if (window.BS_BIBLIA) h = window.BS_BIBLIA.linkar(h);
    h = h.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, alvo, rot) => {
      const sl = alias && alias[norm(alvo)];
      const txt = rot || alvo;
      return sl ? `<a class="lk" href="#p-${sl}">${txt}</a>` : `<span class="lk-off" title="Página em breve">${txt}</span>`;
    });
    h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<i>$2</i>');
    return h;
  }

  function markdown(md, alias) {
    const L = md.replace(/\r/g, '').split('\n');
    let h = '', i = 0;
    if (window.BS_BIBLIA) window.BS_BIBLIA.inicio();
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^(#{1,4}) (.*)$/))) {
        const n = Math.min(4, m[1].length + 1);
        if (window.BS_BIBLIA) window.BS_BIBLIA.cabecalho(m[2]);
        h += `<h${n}>${inline(m[2], alias)}</h${n}>`; i++; continue;
      }
      if (/^-{3,}\s*$/.test(l)) { h += '<hr>'; i++; continue; }
      if (l.startsWith('>')) {
        let q = [];
        while (i < L.length && L[i].startsWith('>')) { q.push(L[i].replace(/^>\s?/, '')); i++; }
        h += `<blockquote>${inline(q.join(' '), alias)}</blockquote>`; continue;
      }
      if (l.startsWith('|')) {
        const rows = [];
        while (i < L.length && L[i].startsWith('|')) {
          if (!/^\|\s*:?-{2,}/.test(L[i])) rows.push(L[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
          i++;
        }
        h += '<div class="scroll"><table><thead><tr>' + rows[0].map(c => `<th>${inline(c, alias)}</th>`).join('') +
          '</tr></thead><tbody>' + rows.slice(1).map(r => '<tr>' + r.map(c => `<td>${inline(c, alias)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s/.test(l)) {
        // listas com aninhamento por indentação
        const pilha = []; // {tipo, ind}
        let out = '';
        while (i < L.length && /^\s*([-*]|\d+\.)\s/.test(L[i])) {
          const mm = L[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
          const ind = mm[1].length, tipo = /\d/.test(mm[2]) ? 'ol' : 'ul';
          while (pilha.length && ind < pilha[pilha.length - 1].ind) { out += `</li></${pilha.pop().tipo}>`; }
          if (!pilha.length || ind > pilha[pilha.length - 1].ind) { out += `<${tipo}>`; pilha.push({ tipo, ind }); }
          else out += '</li>';
          out += '<li>' + inline(mm[3], alias);
          i++;
        }
        while (pilha.length) out += `</li></${pilha.pop().tipo}>`;
        h += out; continue;
      }
      let p = l; i++;
      while (i < L.length && L[i].trim() && !/^(#|\||>|\s*([-*]|\d+\.)\s|-{3,})/.test(L[i])) { p += ' ' + L[i]; i++; }
      h += `<p>${inline(p, alias)}</p>`;
    }
    return h;
  }

  const hoje = () => new Date();
  // dias de calendário (no fuso do aparelho): "hoje" vale o dia todo, sem o erro de "-1 dias"
  function diasDesde(iso) {
    if (!iso) return null; const a = new Date(iso), h = hoje(); if (isNaN(a)) return null;
    return Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  }
  function quando(iso) {
    const d = diasDesde(iso); if (d === null) return 'nunca';
    if (d === 0) return 'hoje'; if (d === 1) return 'ontem'; if (d === -1) return 'amanhã'; if (d < 0) return `em ${-d} dias`; return `há ${d} dias`;
  }

  // tamanho da fonte
  function aplicarFonte() {
    let f = 17; try { f = +localStorage.getItem('bs-fonte') || 17; } catch (e) {}
    document.documentElement.style.setProperty('--fs', f + 'px');
  }
  function mudarFonte(delta) {
    let f = 17; try { f = +localStorage.getItem('bs-fonte') || 17; } catch (e) {}
    f = Math.max(15, Math.min(24, f + delta));
    try { localStorage.setItem('bs-fonte', f); } catch (e) {}
    aplicarFonte();
  }
  aplicarFonte();
  // aparência: claro | creme | escuro
  function mudarTema(t) { try { localStorage.setItem('bs-tema', t); } catch (e) {} aplicarTema(); }
  function aplicarTema() { let t = 'claro'; try { t = localStorage.getItem('bs-tema') || 'claro'; } catch (e) {} document.documentElement.dataset.tema = t;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'escuro' ? '#0F141B' : t === 'creme' ? '#F7F1E3' : '#ffffff'; }
  aplicarTema();

  // ---------- igreja: cores (8 opções com boa leitura) e imagens ----------
  const CORES_IGREJA = {
    azul: ['Azul', '#1E5FB8', '#174C93', '#E8F0FB', '#6FA8F0'], vinho: ['Vinho', '#8E2A3B', '#6E1F2D', '#F6E9EC', '#E28C9B'],
    verde: ['Verde', '#1D7A4C', '#155C39', '#E3F3EA', '#6FCF9B'], roxo: ['Roxo', '#5B3FA3', '#46307F', '#EEE9F8', '#B39CF0'],
    petroleo: ['Petróleo', '#0F6E7A', '#0B545D', '#E2F2F4', '#6CC6D1'], terracota: ['Terracota', '#B5531B', '#8E4015', '#FBEDE4', '#F0A273'],
    grafite: ['Grafite', '#374151', '#1F2937', '#EDEFF2', '#C3CAD5'], dourado: ['Dourado', '#8A5A00', '#6B4600', '#F8F0DC', '#E8B95A']
  };
  // Marca Gideão: escudo dos 300. A linha de baixo mostra a igreja logada.
  const ESCUDO = '<svg class="escudo" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4l24 8v18c0 16-11 26-24 30C19 56 8 46 8 30V12z" fill="#14213D" stroke="#E3A72F" stroke-width="4" stroke-linejoin="round"/><path d="M41 25a10 10 0 1 0 1 9h-9" fill="none" stroke="#FFF3D1" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 8c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6z" fill="#E3A72F"/></svg>';
  function marcaIgreja(nome) { const s = document.querySelector('.topo .marca-ig'); if (s && nome) s.textContent = nome; }
  const heroGideao = () => `<div class="gid-hero">${ESCUDO}<div class="gid-nome">Gideão</div><div class="gid-lema">Gestão e discipulado para igrejas</div><p class="gid-vers">“Vai nesta tua força… não te enviei eu?”<small>Juízes 6:14</small></p></div>`;
  function aplicarCorIgreja(cor) {
    const c = CORES_IGREJA[cor] || CORES_IGREJA.azul; let el = document.getElementById('corIgreja');
    if (!el) { el = document.createElement('style'); el.id = 'corIgreja'; document.head.appendChild(el); }
    el.textContent = `:root{--az:${c[1]};--az2:${c[2]};--azc:${c[3]}}html[data-tema="escuro"]{--az:${c[4]};--az2:${c[4]};--azc:#1D2A3B}`;
  }
  // Diminui a imagem antes de enviar (lado maior = max). PNG mantém transparência (logo).
  function redimensionar(arquivo, max, tipo) {
    return new Promise((ok, erro) => {
      if (!/^image\//.test(arquivo.type)) return erro(new Error('Escolha uma imagem (JPG, PNG ou WEBP).'));
      const img = new Image(), url = URL.createObjectURL(arquivo);
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); cv.toBlob(b => b ? ok(b) : erro(new Error('Não foi possível ler a imagem.')), tipo, 0.85); };
      img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Não foi possível ler a imagem.')); };
      img.src = url;
    });
  }
  // Link temporário (1 dia) para arquivo privado da igreja, com cache local
  async function urlArquivo(caminho) {
    if (!caminho) return null;
    const k = 'bs-url:' + caminho; try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && c.exp > Date.now()) return c.u; } catch (e) {}
    try { const { data, error } = await sb.storage.from('igrejas').createSignedUrl(caminho, 86400); if (error || !data) return null;
      try { localStorage.setItem(k, JSON.stringify({ u: data.signedUrl, exp: Date.now() + 82800e3 })); } catch (e) {} return data.signedUrl; } catch (e) { return null; }
  }
  const esquecerUrl = caminho => { try { localStorage.removeItem('bs-url:' + caminho); } catch (e) {} };
  // link temporário de qualquer bucket privado (anexos, inscricoes, infantil); "baixar" força o download com o nome
  async function urlDe(bucket, caminho, baixar) {
    if (!caminho) return null;
    try { const { data, error } = await sb.storage.from(bucket).createSignedUrl(caminho, 3600, baixar ? { download: baixar } : undefined); return error ? null : data.signedUrl; } catch (e) { return null; }
  }
  // carrega um script só quando precisa (leitor de QR, gerador de QR, leitor de PDF)
  const scripts = {};
  const carregarScript = src => scripts[src] || (scripts[src] = new Promise((ok, erro) => { const t = document.createElement('script'); t.src = src; t.onload = ok; t.onerror = () => { delete scripts[src]; erro(new Error('Não foi possível carregar: ' + src)); }; document.head.appendChild(t); }));
  // QR Code em SVG
  async function qrSvg(texto, px = 240) {
    await carregarScript('assets/lib/qrcode.js');
    const q = window.qrcode(0, 'M'); q.addData(String(texto)); q.make();
    const n = q.getModuleCount(), m = 4, t = n + m * 2; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  // leitor de QR pela câmera: devolve uma função para parar
  async function lerQR(caixa, aoLer) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Este navegador não abre a câmera. Digite o código.');
    const usaNativo = 'BarcodeDetector' in window;
    if (!usaNativo) await carregarScript('assets/lib/jsQR.js');
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    caixa.innerHTML = '<video playsinline muted style="width:100%;border-radius:14px;background:#000"></video>';
    const v = caixa.querySelector('video'); v.srcObject = st; await v.play();
    const det = usaNativo ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null, cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let parar = false, ultimo = '', quando = 0;
    const laco = async () => {
      if (parar) return;
      try {
        let txt = null;
        if (v.readyState >= 2) {
          if (det) { const r = await det.detect(v); txt = r[0] && r[0].rawValue; }
          else { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const im = cx.getImageData(0, 0, cv.width, cv.height); const r = window.jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' }); txt = r && r.data; }
        }
        if (txt && (txt !== ultimo || Date.now() - quando > 4000)) { ultimo = txt; quando = Date.now(); if (navigator.vibrate) navigator.vibrate(80); aoLer(txt); }
      } catch (e) {}
      setTimeout(laco, 250);
    };
    laco();
    return () => { parar = true; st.getTracks().forEach(t => t.stop()); caixa.innerHTML = ''; };
  }
  // ---------- links (YouTube, livros, estudos…) ----------
  const TIPOS_LINK = { video: '🎬 Pregação / vídeo', livro: '📚 Livro', estudo: '📖 Estudo', louvor: '🎵 Louvor', outro: '🔗 Outro' };
  const ytId = u => { const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null; };
  const dominio = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const urlOk = u => /^https:\/\/[^\s<>"']+$/.test(u || '') && u.length <= 500 && !!dominio(u);
  const tipoSugerido = u => ytId(u) || /vimeo\.com/.test(u) ? 'video' : /spotify|deezer|music\.youtube|soundcloud/.test(u) ? 'louvor'
    : /\.pdf($|\?)|amazon\.|livraria|editora|books\.google|estantevirtual|mundocristao|thomasnelson|vidanova|cpad|ultimato|fiel/i.test(u) ? 'livro' : 'outro';
  // linhas para colar links (título + endereço + tipo)
  const linhaLink = (l = {}) => `<div class="grade lk-l" style="align-items:end;margin-bottom:6px"><div><input class="lk-u" inputmode="url" placeholder="https://… (YouTube, livro, site)" maxlength="500" value="${esc(l.url || '')}"></div>
    <div><input class="lk-t" placeholder="Título (ex.: Pregação: O Bom Pastor)" maxlength="160" value="${esc(l.titulo || '')}"></div>
    <div class="linha-acoes" style="flex-wrap:nowrap"><select class="lk-tp" aria-label="Tipo">${Object.entries(TIPOS_LINK).map(([k, t]) => `<option value="${k}" ${(l.tipo || 'outro') === k ? 'selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn peq lk-x" aria-label="Tirar link">✕</button></div></div>`;
  const camposLinks = (id, lista = [], max = 5) => `<div id="${id}" data-max="${max}"><label>🔗 Links (opcional)</label><div class="lk-ls">${(lista.length ? lista : []).map(linhaLink).join('')}</div>
    <button type="button" class="btn peq lk-mais">+ Adicionar link</button><small class="mut" style="display:block;margin-top:4px">Pregação no YouTube, onde conseguir um livro, um site… O link também entra na 📚 Biblioteca.</small></div>`;
  function ligarLinks(id) {
    const box = document.getElementById(id); if (!box) return;
    const lig = () => box.querySelectorAll('.lk-l').forEach(l => { l.querySelector('.lk-x').onclick = () => l.remove();
      l.querySelector('.lk-u').onchange = e => { const u = e.target.value.trim(), tp = l.querySelector('.lk-tp'); if (u && tp.value === 'outro') tp.value = tipoSugerido(u); }; });
    box.querySelector('.lk-mais').onclick = () => { if (box.querySelectorAll('.lk-l').length >= +box.dataset.max) return BS.alerta('No máximo ' + box.dataset.max + ' links.'); box.querySelector('.lk-ls').insertAdjacentHTML('beforeend', linhaLink()); lig(); };
    lig();
  }
  // devolve os links preenchidos ou lança erro com a mensagem
  function lerLinks(id) {
    const box = document.getElementById(id); if (!box) return [];
    return [...box.querySelectorAll('.lk-l')].map(l => ({ url: l.querySelector('.lk-u').value.trim(), titulo: l.querySelector('.lk-t').value.trim(), tipo: l.querySelector('.lk-tp').value })).filter(l => l.url || l.titulo).map(l => {
      if (!urlOk(l.url)) throw new Error('Link inválido: ' + (l.url || '(vazio)') + '. Use o endereço completo começando com https://');
      if (l.titulo.length < 2) l.titulo = dominio(l.url);
      return l; });
  }
  // cartão do link: YouTube mostra a miniatura e toca dentro do app; os outros mostram o site de destino
  const cartaoLink = (l, extra = '') => { const y = ytId(l.url);
    return y ? `<div class="lk-card"><button type="button" class="lk-yt" data-yt="${y}" aria-label="Tocar: ${esc(l.titulo)}"><img src="https://i.ytimg.com/vi/${y}/mqdefault.jpg" alt="" loading="lazy"><span class="lk-play">▶</span></button>
      <div class="lk-info"><b>${esc(l.titulo)}</b>${l.autor ? `<small>${esc(l.autor)}</small>` : ''}<small>youtube.com${extra ? ' · ' + extra : ''}</small><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="lk-ab">Abrir no YouTube ↗</a></div></div>`
      : `<a class="lk-card" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span class="lk-ico">${(TIPOS_LINK[l.tipo] || '🔗').split(' ')[0]}</span><span class="lk-info"><b>${esc(l.titulo)}</b>${l.autor ? `<small>${esc(l.autor)}</small>` : ''}<small>${esc(dominio(l.url))} ↗${extra ? ' · ' + extra : ''}</small></span></a>`; };
  function ligarYouTube(raiz) {
    raiz.querySelectorAll('[data-yt]').forEach(b => b.onclick = () => { const f = document.createElement('div'); f.className = 'lk-video';
      f.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
      b.replaceWith(f); });
  }
  // grava os links de uma origem (apaga os antigos daquela origem e insere os novos)
  async function salvarLinks(lista, base) {
    if (base.origem_id) await sb.from('links').delete().eq('origem', base.origem).eq('origem_id', base.origem_id);
    if (!lista.length) return null;
    const { error } = await sb.from('links').insert(lista.map(l => ({ ...base, url: l.url, titulo: l.titulo.slice(0, 160), tipo: l.tipo || tipoSugerido(l.url) })));
    return error;
  }

  // CEP → endereço (ViaCEP, gratuito)
  async function buscarCep(cep) {
    const c = String(cep || '').replace(/\D/g, ''); if (c.length !== 8) return null;
    try { const r = await fetch(`https://viacep.com.br/ws/${c}/json/`); const j = await r.json(); if (j.erro) return null;
      return { logradouro: j.logradouro || '', bairro: j.bairro || '', cidade: j.localidade || '', uf: j.uf || '' }; } catch (e) { return null; }
  }
  // campo de foto: "Tirar foto" abre a câmera do celular; a foto é reduzida no aparelho antes de enviar
  const campoFoto = (id, rotulo) => `<div class="campo-foto" id="${id}"><div class="cf-prev" aria-hidden="true">📷</div><div class="linha-acoes">
      <label class="btn peq" style="cursor:pointer">📷 Tirar foto<input type="file" accept="image/*" capture="user" hidden data-cf></label>
      <label class="btn peq" style="cursor:pointer">🖼️ Escolher da galeria<input type="file" accept="image/*" hidden data-cf></label></div>${rotulo ? `<small class="mut">${rotulo}</small>` : ''}</div>`;
  function ligarCampoFoto(id, max = 480) {
    const box = document.getElementById(id); let blob = null;
    box.querySelectorAll('[data-cf]').forEach(inp => inp.onchange = async e => { const f = e.target.files[0]; if (!f) return;
      try { blob = await redimensionar(f, max, 'image/jpeg'); const pv = box.querySelector('.cf-prev'); pv.textContent = ''; pv.style.backgroundImage = `url("${URL.createObjectURL(blob)}")`; pv.classList.add('on'); }
      catch (err) { BS.alerta(err.message); } e.target.value = ''; });
    return { blob: () => blob };
  }
  async function enviarImagem(caminho, blob, tipo) {
    const { error } = await sb.storage.from('igrejas').upload(caminho, blob, { upsert: true, contentType: tipo, cacheControl: '3600' });
    if (error) throw new Error(error.message); esquecerUrl(caminho); return caminho;
  }

  // ---------- conteúdo ----------
  // Prioridade dos links [[ ]]: 1) título/base do título de qualquer página; 2) "outros nomes"; 3) partes de nomes compostos
  function montarAlias(paginas) {
    const a = {}, forte = new Set();
    const regForte = (k, sl) => { const n = norm(k); if (n && !forte.has(n)) { a[n] = sl; forte.add(n); } };
    for (const [sl, p] of Object.entries(paginas)) {
      regForte(p.titulo, sl);
      const base = p.titulo.split(':')[0].split('?')[0];
      regForte(base, sl); regForte(base.replace(/^(a|as|o|os) /i, ''), sl);
    }
    for (const [sl, p] of Object.entries(paginas)) (p.aliases || []).forEach(x => { const n = norm(x); if (n && !forte.has(n)) a[n] = sl; });
    for (const [sl, p] of Object.entries(paginas)) {
      if (p.tipo === 'pessoa' && p.titulo.includes(' e ')) p.titulo.split(' e ').forEach(x => { const n = norm(x); if (n && !(n in a)) a[n] = sl; });
    }
    return a;
  }

  function montarConteudo(trilhas, paginasRows, semanas, config) {
    const paginas = {};
    paginasRows.forEach(r => { paginas[r.slug] = { titulo: r.titulo, subtitulo: r.subtitulo, tipo: r.tipo, trilha: r.trilha_id, secao: r.secao, ordem: r.ordem, aliases: r.aliases || [], md: r.md, publicado: r.publicado }; });
    const T = trilhas.slice().sort((a, b) => a.ordem - b.ordem).map(t => ({
      id: t.id, titulo: t.titulo, descricao: t.descricao, livros: t.livros || '', publicado: t.publicado, ordem: t.ordem,
      paginas: paginasRows.filter(r => r.trilha_id === t.id).sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo)).map(r => r.slug)
    }));
    const cfg = Object.fromEntries((config || []).map(c => [c.chave, c.valor]));
    return {
      trilhas: T, paginas, alias: montarAlias(paginas), planosApp: cfg.planos_app || '',
      plano: { titulo: cfg.plano_titulo || `Plano de estudo de ${semanas.length} semanas`, rodape: cfg.plano_rodape || '',
        semanas: semanas.slice().sort((a, b) => a.n - b.n).map(s => ({ n: s.n, titulo: s.titulo, leitura: s.leitura, perguntas: s.perguntas || [] })) }
    };
  }

  async function carregarArquivo() {
    const r = await fetch('assets/conteudo.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Não foi possível carregar o conteúdo');
    const j = await r.json();
    j.trilhas.forEach(t => t.paginas.forEach(s => { j.paginas[s].trilha = t.id; }));
    return j;
  }

  // Busca no banco (com cache local por versão). Se o banco ainda estiver vazio, usa o arquivo.
  async function carregarConteudo(forcar) {
    const { data: versao, error } = await sb.rpc('conteudo_versao');
    const doCache = () => { try { const c = JSON.parse(localStorage.getItem('bs-conteudo') || 'null'); return c && c.c; } catch (e) { return null; } };
    if (error) return doCache() || carregarArquivo();
    if (!forcar) {
      try { const c = JSON.parse(localStorage.getItem('bs-conteudo') || 'null'); if (c && c.v === versao + '|4') return c.c; } catch (e) {}
    }
    const [t, p, s, cfg] = await Promise.all([
      sb.from('conteudo_trilhas').select('*'),
      sb.from('conteudo_paginas').select('slug,trilha_id,secao,ordem,titulo,subtitulo,tipo,aliases,md,publicado'),
      sb.from('conteudo_semanas').select('*'),
      sb.from('conteudo_config').select('*')
    ]);
    if (t.error || p.error) return doCache() || carregarArquivo();
    if (!t.data.length) return carregarArquivo();
    const conteudo = montarConteudo(t.data, p.data, s.data || [], cfg.data || []);
    try { localStorage.setItem('bs-conteudo', JSON.stringify({ v: versao + '|4', c: conteudo })); } catch (e) {}
    return conteudo;
  }

  // ---------- 1.33: menu lateral (recolher no computador, gaveta no celular) ----------
  (function menuLateral() {
    const topo = document.querySelector('.topo'); if (!topo || document.getElementById('btMenu')) return;
    const b = document.createElement('button'); b.id = 'btMenu'; b.type = 'button'; b.title = 'Menu'; b.setAttribute('aria-label', 'Abrir ou recolher o menu');
    b.innerHTML = '<span class="m-ab">☰</span><span class="m-fe">‹</span><span class="m-x">✕</span>';
    document.body.appendChild(b);
    const f = document.createElement('div'); f.id = 'menuFundo'; document.body.appendChild(f);
    const comp = () => window.matchMedia('(min-width:1000px)').matches, B = document.body;
    try { if (localStorage.getItem('bs-menu') === 'off') B.classList.add('menu-off'); } catch (e) {}
    const fechar = () => B.classList.remove('menu-aberto');
    b.onclick = () => {
      if (comp()) { const off = B.classList.toggle('menu-off'); try { localStorage.setItem('bs-menu', off ? 'off' : 'on'); } catch (e) {} }
      else B.classList.toggle('menu-aberto');
    };
    f.onclick = fechar;
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
    document.addEventListener('click', e => { if (B.classList.contains('menu-aberto') && e.target.closest('.menutopo a, .abas-adm [data-aba], .abas-adm a, .topo a.ic')) setTimeout(fechar, 0); });
    window.addEventListener('resize', () => { if (comp()) fechar(); });
  })();

  // 1.57 · atalho de tema no topo (claro → creme → escuro), o mesmo que em Conta → Aparência
  (function botaoTema() {
    const topo = document.querySelector('.topo'); if (!topo || document.getElementById('btTema')) return;
    const ORD = ['claro', 'creme', 'escuro'], NOME = { claro: 'claro', creme: 'creme', escuro: 'escuro' };
    const SVG = { claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      creme: '<path d="M6 3h11a3 3 0 0 1 0 6h-1v9a3 3 0 0 1-3 3H6"/><path d="M6 3a3 3 0 0 0 0 6h10M10 13h3M10 16h3"/>',
      escuro: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>' };
    const b = document.createElement('button'); b.id = 'btTema'; b.type = 'button'; b.className = 'bt-tema';
    const atual = () => { const t = document.documentElement.dataset.tema; return ORD.includes(t) ? t : 'claro'; };
    const pintar = () => { const t = atual(), prox = ORD[(ORD.indexOf(t) + 1) % ORD.length];
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[t]}</svg><span class="bt-tema-t">Tema ${NOME[t]}</span>`;
      b.title = `Tema ${NOME[t]} · toque para o ${NOME[prox]}`; b.setAttribute('aria-label', b.title); };
    b.onclick = () => { mudarTema(ORD[(ORD.indexOf(atual()) + 1) % ORD.length]); pintar();
      document.querySelectorAll('#cfTema [data-tema]').forEach(x => x.classList.toggle('pri', x.dataset.tema === atual())); };
    topo.insertBefore(b, document.getElementById('fMenos') || document.getElementById('btSair') || null); pintar();
  })();

  // 1.36 · ao entrar, todos (admin, líder, equipes e membros) caem no Início do painel; "Estudo e Bíblia" continua no menu
  (function inicioNoPainel() {
    const pg = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, ''), ehAdm = pg === 'admin', ehApp = pg === 'index'; // 1.72.1: a Cloudflare tira o .html do endereço
    const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
    if (ehAdm) { ss('bs-ini', '1'); return; }
    if (!ehApp) return;
    const limpa = !location.search && !location.hash; // convite, recuperação de senha e links internos (#sala, #cuidado…) não desviam
    const ir = () => { ss('bs-ini', '1'); location.replace('admin.html'); };
    const temToken = (() => { try { return Object.keys(localStorage).concat(Object.keys(sessionStorage)).some(k => /^sb-.*-auth-token$/.test(k)); } catch (e) { return false; } })();
    if (limpa && !ss('bs-ini') && temToken) {
      document.documentElement.style.visibility = 'hidden';
      const mostrar = () => { document.documentElement.style.visibility = ''; };
      setTimeout(mostrar, 2500);
      sb.auth.getSession().then(({ data }) => { if (data && data.session) ir(); else mostrar(); }, mostrar);
    }
    sb.auth.onAuthStateChange(ev => {
      if (ev === 'SIGNED_OUT') ss('bs-ini', null);
      else if (ev === 'SIGNED_IN' && limpa && !ss('bs-ini')) setTimeout(() => { if (!ss('bs-ini')) ir(); }, 300);
    });
  })();
  // 1.41 · perfil ou permissão mudou no Painel: o app percebe (ao voltar para ele e a cada 60 s), avisa e remonta o menu
  function avisoAcesso(t) {
    let el = document.getElementById('avisoAcesso');
    if (!el) { el = document.createElement('div'); el.id = 'avisoAcesso'; el.className = 'aviso-acesso'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 3500);
  }
  function vigiarAcesso(inicial, aoMudar) {
    let v = inicial && inicial.versao, ocupado = false;
    const ver = async () => {
      if (ocupado || document.visibilityState !== 'visible') return; ocupado = true;
      try { const { data, error } = await sb.rpc('meu_acesso');
        if (!error && data) { const mudou = v != null && data.versao !== v; v = data.versao; if (mudou) { await aoMudar(data); avisoAcesso('✅ Seu acesso foi atualizado'); } } } catch (e) {}
      ocupado = false;
    };
    setInterval(ver, 60000); document.addEventListener('visibilitychange', ver); window.addEventListener('focus', ver);
  }
  // 1.71 · recibo de prebenda ou RPA: abre para imprimir. O CPF inteiro é digitado na janela e não é salvo nem enviado.
  function extenso(txt) { // "1234.56" → mil, duzentos e trinta e quatro reais e cinquenta e seis centavos
    const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'],
      D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'], C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
    const c3 = n => n === 100 ? 'cem' : [C[Math.floor(n / 100)], n % 100 < 20 ? U[n % 100] : [D[Math.floor(n % 100 / 10)], U[n % 10]].filter(Boolean).join(' e ')].filter(Boolean).join(' e ');
    const [i, d] = txt.split('.').map(Number), mi = Math.floor(i / 1e6), ml = Math.floor(i / 1e3) % 1e3, r = i % 1e3, p = [];
    if (mi) p.push(c3(mi) + (mi > 1 ? ' milhões' : ' milhão')); if (ml) p.push(ml === 1 ? 'mil' : c3(ml) + ' mil');
    let s = p.join(', '); if (r) s += (s ? (r < 100 || r % 100 === 0 ? ' e ' : ', ') : '') + c3(r);
    if (i) s += (mi && !ml && !r ? ' de' : '') + (i === 1 ? ' real' : ' reais');
    return s + (d ? (i ? ' e ' : '') + c3(d) + (d === 1 ? ' centavo' : ' centavos') : '') || 'zero real';
  }
  function reciboFolha(R, jan) {
    const w = jan || window.open('', '_blank'); if (!w) return BS.alerta('Libere as janelas (pop-up) para imprimir.');
    const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), dt = d => d.split('-').reverse().join('/'), rpa = R.tipo === 'rpa', comp = R.competencia.slice(5, 7) + '/' + R.competencia.slice(0, 4);
    const cnpj = (R.cnpj || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'), tit = rpa ? 'Recibo de pagamento a autônomo (RPA)' : 'Recibo de prebenda pastoral';
    const ln = (t, v, m) => `<tr><td>${esc(t)}</td><td class="n">${m ? '- ' : ''}${brl(v)}</td></tr>`;
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tit} ${comp}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#17233E;margin:28px auto;max-width:720px;padding:0 16px}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:14px 0}td{border-bottom:1px solid #ccd3e0;padding:7px 8px}.n{text-align:right;white-space:nowrap}
      .t td{font-weight:700;border-top:2px solid #17233E}.mut{color:#555;font-size:13px}.ass{margin-top:64px;max-width:340px;border-top:1px solid #17233E;text-align:center;padding-top:4px}.bar{background:#EAF0FF;border-radius:12px;padding:12px 14px;margin-bottom:20px}.bar input{font:inherit;padding:8px;border:1px solid #9fb0d0;border-radius:8px;width:170px}.bar button{font:inherit;font-weight:700;padding:9px 16px;border:0;border-radius:8px;background:#2457D6;color:#fff;margin-left:6px}.bar p{margin:8px 0 0;font-size:13px}#er{color:#b3261e}@media print{.bar{display:none}body{margin:0}}</style></head>
      <body><div class="bar"><label>CPF completo <input id="c" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="${esc(R.cpf_mask || '000.000.000-00')}"></label><button type="button" id="i">Imprimir</button><p>O CPF só aparece neste papel: não é salvo nem enviado. Em branco, sai ${R.cpf_mask ? 'mascarado' : 'com espaço para preencher à mão'}. <span id="er"></span></p></div>
      <h1>${tit}</h1><p class="mut">Referente a ${comp}${R.pago ? '' : ' · pagamento ainda não registrado'}</p><p><b>${esc(R.igreja)}</b>${R.unidade ? '<br>' + esc(R.unidade) : ''}${cnpj ? `<br>${R.cnpj_sede ? 'CNPJ da sede' : 'CNPJ'} ${cnpj}` : ''}</p>
      <p>Eu, <b>${esc(R.nome)}</b>, CPF <b id="cpf">${esc(R.cpf_mask || '____________________')}</b>, recebi da igreja acima o valor líquido de <b>${brl(R.liquido)}</b> (${extenso((+R.liquido).toFixed(2))}), ${rpa ? 'pela prestação de serviço sem vínculo de emprego: ' + esc(R.servico || 'serviços prestados') : 'para sustento ministerial (prebenda), sem vínculo de emprego' + (R.servico ? ': ' + esc(R.servico) : '')}.</p>
      <table>${ln(rpa ? 'Valor do serviço' : 'Prebenda', R.bruto)}${(R.ajudas || []).map(a => ln(a.nome, a.valor)).join('')}${+R.inss ? ln('INSS (base ' + brl(R.inss_base) + ')', R.inss, 1) : ''}${+R.irrf ? ln('IRRF (base ' + brl(R.ir_base) + ')', R.irrf, 1) : ''}${+R.iss ? ln('ISS', R.iss, 1) : ''}<tr class="t"><td>Líquido recebido</td><td class="n">${brl(R.liquido)}</td></tr></table>
      <p>Data: ${R.pago ? dt(R.pagamento) : '____/____/______'}</p><div class="ass">${esc(R.nome)}</div></body></html>`);
    w.document.close();
    const d = w.document, c = d.getElementById('c'), ok = s => { if (!/^\d{11}$/.test(s) || /^(\d)\1{10}$/.test(s)) return false; const v = n => { let t = 0; for (let k = 0; k < n; k++) t += +s[k] * (n + 1 - k); t = t * 10 % 11; return t === 10 ? 0 : t; }; return v(9) === +s[9] && v(10) === +s[10]; };
    d.getElementById('i').onclick = () => { const s = c.value.replace(/\D/g, ''), er = d.getElementById('er'); er.textContent = '';
      if (c.value.trim() && !ok(s)) { er.textContent = 'CPF inválido.'; return; }
      if (s && R.cpf_mask && R.cpf_mask !== '***.' + s.slice(3, 6) + '.' + s.slice(6, 9) + '-**') { er.textContent = 'Este CPF não é o do cadastro.'; return; }
      if (s) d.getElementById('cpf').textContent = s.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4'); w.print(); };
  }
  // 1.73 · o Supabase corta cada consulta em 1.000 linhas, sem dar erro: busca em páginas até acabar.
  // faz = () => consulta nova a cada página, com ordem fixa. Devolve { data, error } como uma consulta comum.
  async function todos(faz, tam = 1000) {
    const tudo = [];
    for (let i = 0; i < 200000; i += tam) {
      const { data, error } = await faz().range(i, i + tam - 1);
      if (error) return { data: null, error };
      for (const x of data || []) tudo.push(x);
      if (!data || data.length < tam) break;
    }
    return { data: tudo, error: null };
  }
  // 1.79 · código PIX com valor (BR Code do Banco Central), montado no aparelho. Sem cidade ou titular, devolve nulo. (1.87: veio do contrib.js)
  const p2 = n => String(n).padStart(2, '0');
  const ascii = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .-]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  const crc16 = s => { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); };
  const tlv = (id, v) => id + p2(v.length) + v;
  function brCode(x, c) {
    const nm = ascii(x.titular).slice(0, 25).trim(), cid = ascii(x.cidade).slice(0, 15).trim();
    if (!x.chave || x.chave.length > 77 || !nm || !cid) return null;
    const s = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', x.chave)) + tlv('52', '0000') + tlv('53', '986')
      + (c > 0 ? tlv('54', `${Math.floor(c / 100)}.${p2(c % 100)}`) : '') + tlv('58', 'BR') + tlv('59', nm) + tlv('60', cid) + tlv('62', tlv('05', '***')) + '6304';
    return s + crc16(s);
  }
  window.BS = { brCode, sb, todos, VERSAO, reciboFolha, vigiarAcesso, ESCUDO, marcaIgreja, heroGideao, registrarErro, TIPOS_LINK, ytId, dominio, urlOk, tipoSugerido, camposLinks, ligarLinks, lerLinks, cartaoLink, ligarYouTube, salvarLinks, urlDe, carregarScript, qrSvg, lerQR, buscarCep, campoFoto, ligarCampoFoto, esc, norm, telefoneLimpo, emailInterno, telefoneFormatado, markdown, diasDesde, quando, mudarFonte, mudarTema, CORES_IGREJA, aplicarCorIgreja, redimensionar, urlArquivo, esquecerUrl, enviarImagem, carregarConteudo, carregarArquivo, montarAlias, lembrar, setLembrar };
})();

// ---------- 1.75 · janelas, avisos, Desfazer, cabeçalho e esqueleto (no lugar de alert, confirm, prompt e "Carregando…") ----------
(function () {
  const BS = window.BS, esc = BS.esc, ic = i => `<span class="tt-ic" data-i="${i}" aria-hidden="true"></span>`;
  let seq = 0;
  // Base: devolve true/false, ou a lista de textos quando há campos (nulo = cancelou)
  function janela(o) {
    return new Promise(res => {
      const d = document.createElement('dialog'), cp = o.campos || [], n = ++seq; let r = cp.length ? null : false;
      d.className = 'jn ' + (o.tipo || ''); d.setAttribute('aria-labelledby', 'jnT' + n);
      d.innerHTML = `<form class="in" novalidate><div class="ci">${ic(o.ic || (o.tipo === 'risco' ? 'trash' : o.tipo === 'aten' ? 'alert' : 'help'))}</div><h2 id="jnT${n}">${esc(o.t)}</h2>${o.p ? `<p>${esc(o.p)}</p>` : ''}${(o.lista || []).length ? `<ul>${o.lista.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${cp.map((c, i) => `<div class="cp"><label for="jc${n}_${i}">${esc(c.l)}</label>${c.area ? `<textarea id="jc${n}_${i}" maxlength="${c.max || 1500}">${esc(c.v)}</textarea>` : `<input id="jc${n}_${i}" value="${esc(c.v)}" maxlength="${c.max || 300}" ${c.num ? 'inputmode="numeric"' : ''} ${c.so ? 'readonly' : ''} autocomplete="off">`}<small role="alert"></small></div>`).join('')}
        ${o.marcar ? `<label class="ok"><input type="checkbox">${esc(o.marcar)}</label>` : ''}
        <div class="bt">${o.nao === null ? '' : `<button type="button" class="btn" data-n>${esc(o.nao || 'Cancelar')}</button>`}<button type="submit" class="btn ${o.tipo === 'risco' ? 'exc' : 'pri'}" data-s ${o.marcar ? 'disabled' : ''}>${esc(o.sim || 'Confirmar')}</button></div></form>`;
      document.body.appendChild(d);
      const el = i => d.querySelector(`#jc${n}_${i}`), bn = d.querySelector('[data-n]'), bs = d.querySelector('[data-s]'), sair = () => d.close();
      d.querySelector('form').onsubmit = e => { e.preventDefault(); if (bs.disabled) return; let ruim = null;
        cp.forEach((c, i) => { const v = el(i).value.trim(); let m = '';
          if (c.obr && !v) m = 'Preencha este campo.'; else if (c.num && (!/^\d+$/.test(v) || +v < c.num[0] || +v > c.num[1])) m = `Use um número de ${c.num[0]} a ${c.num[1]}.`;
          d.querySelectorAll('.cp small')[i].textContent = m; if (m && !ruim) ruim = el(i); });
        if (ruim) return ruim.focus(); r = cp.length ? cp.map((c, i) => el(i).value.trim()) : true; d.close(); };
      if (o.marcar) d.querySelector('.ok input').onchange = e => { bs.disabled = !e.target.checked; };
      if (bn) bn.onclick = sair;
      d.addEventListener('keydown', e => e.stopPropagation()); // o Esc fecha só esta janela, não a ficha aberta atrás
      d.addEventListener('click', e => { e.stopPropagation(); if (e.target === d && !cp.length) d.close(); });
      window.addEventListener('popstate', sair); window.addEventListener('hashchange', sair);
      d.addEventListener('close', () => { window.removeEventListener('popstate', sair); window.removeEventListener('hashchange', sair); d.remove(); res(r); });
      d.showModal(); const f = cp.length ? el(0) : o.tipo === 'risco' && bn ? bn : bs; f.focus(); if (cp.length) f.select();
    });
  }
  const confirmar = (t, o) => janela(Object.assign({ t }, o));
  const excluir = (t, p, o) => janela(Object.assign({ t, p, tipo: 'risco', sim: 'Excluir' }, o));
  const perguntar = async (t, c, o) => { const r = await janela(Object.assign({ t, campos: [c], ic: 'msg' }, o)); return r && r[0]; };
  const avisar = (t, o) => janela(Object.assign({ t, tipo: 'aten', nao: null, sim: 'Entendi' }, o));

  // ---------- avisos curtos no pé da tela ----------
  function caixa() { // uma janela aberta bloqueia o que está fora dela: o aviso entra nela e volta para a página quando ela fecha
    let g = document.getElementById('gv'); if (!g) { g = document.createElement('div'); g.id = 'gv'; }
    const ab = [...document.querySelectorAll('dialog[open]')].pop(), alvo = ab || document.body;
    if (g.parentNode !== alvo) { alvo.appendChild(g); if (ab) ab.addEventListener('close', () => document.body.appendChild(g), { once: true }); }
    return g;
  }
  function aviso(t, o) {
    o = o || {}; const g = caixa(); g.querySelectorAll(o.erro ? '.gv.erro' : '.gv.bom').forEach(x => x.remove());
    const e = document.createElement('div'); e.className = 'gv ' + (o.erro ? 'erro' : 'bom'); e.setAttribute('role', o.erro ? 'alert' : 'status');
    e.innerHTML = `${ic(o.erro ? 'alert' : 'checkc')}<div class="t">${esc(String(t).replace(/\s*[✓✔✅]\s*/g, ' ').trim())}${o.d ? `<small>${esc(o.d)}</small>` : ''}</div>${o.bt ? `<button type="button" data-b>${esc(o.bt)}</button>` : ''}${o.erro ? '<button type="button" data-f>Fechar</button>' : ''}`;
    const s = () => e.remove();
    if (o.bt) e.querySelector('[data-b]').onclick = () => { s(); o.fn(); };
    if (o.erro) e.querySelector('[data-f]').onclick = s;
    if (o.ms !== 0) setTimeout(s, o.ms || (o.erro ? 8000 : o.bt ? 6000 : 3000));
    g.appendChild(e);
  }
  // Erro técnico (inglês) vira uma frase clara; mensagem que o próprio sistema escreveu passa como está
  const ERROS = [[/failed to fetch|networkerror|load failed|network request/i, 'Sem conexão com a internet. Confira e tente de novo.'],
    [/jwt|refresh token|session (missing|expired)/i, 'Sua sessão terminou. Saia da conta e entre de novo.'],
    [/^permission (denied|dismissed)\b(?! for)|notallowed/i, 'Libere o uso da câmera nas permissões do navegador.'],
    [/permission denied for|row-level security/i, 'Você não tem permissão para fazer isso.'],
    [/duplicate key|unique constraint/i, 'Isso já está cadastrado.'],
    [/foreign key constraint/i, 'Há outros dados ligados a este registro.'],
    [/schema cache|does not exist|could not find the/i, 'Falta uma atualização no banco de dados. Avise o administrador.'],
    [/check constraint|not-null constraint|invalid input syntax|value too long/i, 'Algum campo não foi aceito. Confira e tente de novo.'],
    [/timeout|canceling statement|timed out/i, 'O servidor demorou para responder. Tente de novo.']];
  const erroTx = m => { m = String(m == null ? '' : m); const x = ERROS.find(y => y[0].test(m)); return x ? x[1] : m; };
  function alerta(msg) {
    const m = String(msg && msg.message || msg || 'Algo deu errado.'), p = /^(Não foi possível[^:]*|Erro ao [^:]*|Os links não foram salvos): ([\s\S]+)$/.exec(m), tx = erroTx(p ? p[2] : m);
    if (p) aviso(p[1], { erro: 1, d: tx, ms: 0 }); else if (tx !== m) aviso('Não foi possível concluir', { erro: 1, d: tx, ms: 0 }); else aviso(m, { erro: 1 });
  }

  // ---------- Desfazer: some da tela na hora e só é apagado no banco depois de 6 s (ou ao trocar de tela) ----------
  // o = { css: seletor do item, txt, plural, apagar: async () => resposta do Supabase, depois: redesenha a tela }
  let lote = null; const andando = new Set();
  const estilo = document.createElement('style'); document.head.appendChild(estilo);
  const escondidos = new Set(), pintaEstilo = () => { estilo.textContent = [...escondidos].map(c => c + '{display:none!important}').join('\n'); };
  const mexida = () => [...document.querySelectorAll('#app input, #app textarea')].some(x => /checkbox|radio/.test(x.type) ? x.checked !== x.defaultChecked : x.type !== 'file' && x.value !== x.defaultValue);
  const modalAberto = () => { const m = document.getElementById('modal'); return !!(m && !m.classList.contains('oculto')) || !!document.querySelector('dialog[open]'); };
  function desfazer(o) {
    if (escondidos.has(o.css)) return; escondidos.add(o.css); pintaEstilo(); o.url = location.href;
    const its = lote ? lote.its : []; if (lote) { clearTimeout(lote.h); lote.el.remove(); } its.push(o);
    const n = its.length, e = document.createElement('div'); e.className = 'gv'; e.setAttribute('role', 'status');
    e.innerHTML = `${ic('trash')}<div class="t">${esc(n > 1 ? (its.every(x => x.plural === o.plural) ? `${n} ${o.plural}` : `${n} itens excluídos`) : o.txt)}</div><button type="button">Desfazer</button><i class="tp"></i>`;
    const L = lote = { its, el: e, falta: 6000, ini: Date.now(), h: setTimeout(desfazerJa, 6000) };
    e.querySelector('button').onclick = () => { if (lote !== L) return; clearTimeout(L.h); lote = null; e.remove(); its.forEach(x => escondidos.delete(x.css)); pintaEstilo(); };
    const para = () => { if (lote !== L || !L.h) return; clearTimeout(L.h); L.h = 0; L.falta -= Date.now() - L.ini; e.classList.add('pausa'); };
    const segue = () => { if (lote !== L || L.h) return; L.ini = Date.now(); L.h = setTimeout(desfazerJa, Math.max(L.falta, 800)); e.classList.remove('pausa'); };
    e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') para(); }); e.addEventListener('pointerleave', segue);
    e.addEventListener('focusin', para); e.addEventListener('focusout', segue);
    caixa().appendChild(e);
  }
  async function apagarUm(o) {
    let er = null; try { const r = await o.apagar(); er = r && r.error; } catch (x) { er = x; }
    if (er) { escondidos.delete(o.css); pintaEstilo(); aviso('Não foi possível excluir. O item voltou para a lista.', { erro: 1, ms: 0, d: erroTx(er.message || er), bt: 'Tentar de novo', fn: () => desfazer(o) }); return; }
    document.querySelectorAll(o.css).forEach(x => x.remove()); escondidos.delete(o.css); pintaEstilo(); return o;
  }
  function desfazerJa() { // grava agora o que está esperando
    if (lote) { const L = lote; lote = null; clearTimeout(L.h); L.el.remove();
      const p = Promise.all(L.its.map(apagarUm)).then(fs => { const o = fs.filter(Boolean).pop(); // redesenha só se a pessoa continua na mesma tela e não está digitando
        if (o && o.depois && !lote && location.href === o.url && !mexida() && !modalAberto()) return o.depois(); }).catch(() => {});
      andando.add(p); p.then(() => andando.delete(p)); }
    return Promise.all([...andando]);
  }
  window.addEventListener('hashchange', desfazerJa); window.addEventListener('popstate', desfazerJa);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') desfazerJa(); });
  document.addEventListener('click', e => { if (!lote) return;
    if (e.target.closest('[data-aba]')) return void desfazerJa();
    const a = e.target.closest('a[href]'); if (!a || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    const u = new URL(a.href, location.href); if (!/^https?:$/.test(u.protocol) || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault(); e.stopPropagation(); // outra página: espera gravar antes de sair (no máximo 3 s)
    Promise.race([desfazerJa(), new Promise(r => setTimeout(r, 3000))]).then(() => { location.href = a.href; });
  }, true);
  // seletor do item que contém um botão: BS.itemDe('.item', 'data-del', id)
  const itemDe = (cx, at, id, mais) => `${cx}:has([${at}="${CSS.escape(id)}"]${mais || ''})`;

  // ---------- cabeçalho padrão ---------- (t e sub já escapados por quem chama; vt = id do botão voltar da própria tela)
  const cab = (i, t, sub, o) => { o = o || {};
    return `<div class="pg-hd"><button type="button" class="vt" ${o.vt ? `id="${o.vt}"` : 'data-pgv'} aria-label="Voltar" title="Voltar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><span class="ico">${ic(i)}</span><div class="tx"><h1>${t}${o.ajuda ? `<button type="button" class="aj" data-aj="${esc(o.ajuda)}" aria-label="Como funciona" title="Como funciona">${ic('help')}</button>` : ''}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${o.ac ? `<div class="ac">${o.ac}</div>` : ''}</div>`; };
  document.addEventListener('click', e => { const b = e.target.closest('[data-aj]'); if (b) janela({ ic: 'help', t: b.closest('h1').textContent.trim(), p: b.dataset.aj, nao: null, sim: 'Entendi' }); });

  // ---------- esqueleto ----------
  const b = (w, h) => `<b style="width:${w}%${h ? `;height:${h}px` : ''}"></b>`, li = w => `<div class="l"><b class="q"></b><div class="c">${b(w)}${b(w / 2, 10)}</div></div>`;
  const esq = tipo => `<div class="esq" role="status" aria-label="Carregando">${tipo === 'mini' ? `<div class="c">${b(70)}${b(45)}</div>`
    : (tipo === 'cartoes' ? `<div class="g">${[1, 2, 3, 4].map(() => `<div class="c">${b(55, 10)}${b(75, 24)}${b(40, 10)}</div>`).join('')}</div>` : '') + [62, 48, 70].map(li).join('')}</div>`;

  Object.assign(BS, { janela, confirmar, excluir, perguntar, avisar, aviso, alerta, erroTx, desfazer, desfazerJa, itemDe, cab, esq });
})();

// 1.40 · emojis da interface viram ícones SVG (o desenho fica no app.css, .tt-ic[data-i]).
// Troca só o emoji do COMEÇO de textos curtos (títulos, botões, abas, chips, rótulos, caixas de ícone).
// Fica como está: texto longo (>80 caracteres: recado, testemunho, pedido, estudo), campos de digitação,
// "Como estou hoje?" (rostinhos) e qualquer emoji fora do mapa.
(function () {
  const M = { '✏': 'pencil', '✍': 'pencil', '🔔': 'bell', '🔕': 'belloff', '🧸': 'baby', '🧒': 'baby', '📚': 'library', '💬': 'msg', '💭': 'msg', '🆘': 'lifebuoy', '🛟': 'lifebuoy',
    '🔗': 'link', '🔑': 'key', '📝': 'clipboard', '📋': 'clipboard', '💛': 'heartam', '🙏': 'heart', '🏠': 'home', '➕': 'plus', '✓': 'check', '✔': 'check', '✅': 'checkc', '⬜': 'circle',
    '❌': 'x', '🩺': 'pulse', '🧭': 'compass', '🤝': 'disc', '🚨': 'siren', '🔒': 'lock', '📺': 'tv', '📅': 'cal', '📆': 'cal', '🗓': 'calcheck', '👥': 'users', '👤': 'person', '👔': 'badge',
    '👑': 'crown', '🌱': 'sprout', '❓': 'help', '⛪': 'church', '🧠': 'rotate', '🚗': 'car', '🚌': 'bus', '🙋': 'hand', '🕊': 'feather', '📲': 'phone', '📱': 'phone', '📩': 'mail', '📨': 'mail',
    '✉': 'mail', '💌': 'mail', '📣': 'megaphone', '📖': 'book', '📘': 'book', '📓': 'notebook', '📊': 'chart', '📉': 'trenddown', '📄': 'file', '📜': 'file', '👁': 'eye', '👀': 'eye',
    '🏢': 'building', '🏫': 'school', '🎂': 'cake', '✨': 'sparkles', '⚡': 'zap', '⭐': 'star', '🌳': 'tree', '⚠': 'alert', '🏷': 'tag', '🖍': 'highlighter', '📍': 'pin', '📌': 'pushpin',
    '📤': 'share', '⚖': 'scale', '▶': 'play', '📷': 'camera', '🆕': 'userplus', '🎉': 'party', '🖼': 'image', '🗑': 'trash', '🔎': 'search', '📎': 'clip', '🎬': 'film', '🧵': 'list',
    '💡': 'bulb', '✝': 'cross', '🔴': 'dot', '🔊': 'volume', '🎵': 'music', '⚙': 'gear', '🪪': 'idcard', '🧊': 'snow', '🚫': 'ban', '🖨': 'printer', '🖥': 'monitor', '🕘': 'clock',
    '🔄': 'refresh', '📡': 'radio', '💰': 'wallet', '💳': 'wallet', '💊': 'pill', '🎒': 'backpack', '🍽': 'utensils', '🌙': 'moon', '🌅': 'sunrise', '☀': 'sun', '🔁': 'repeat', '⬇': 'download', '🛡': 'shield', '📞': 'phonecall', '🙌': 'praise', '👋': 'hand' };
  const SO_COM_FE0F = { '▶': 1 };   // ▶ sem o seletor de emoji é só a setinha de texto: fica
  const FORA = 'script,style,textarea,select,option,input,svg,canvas,code,pre,[contenteditable],.sent-chips,.sino,#btMenu';
  function trocar(t) {
    const s = t.nodeValue; if (!s) return;
    const i0 = s.length - s.trimStart().length; if (i0 >= s.length) return;
    const c = s.codePointAt(i0); if (c < 0x2190) return;
    const cp = String.fromCodePoint(c), nome = M[cp]; if (!nome) return;
    let fim = i0 + cp.length; const fe = s[fim] === '️'; if (fe) fim++;
    if (SO_COM_FE0F[cp] && !fe) return;
    const el = t.parentElement; if (!el || el.closest(FORA)) return;
    if ((el.textContent || '').trim().length > 80) return;
    t.nodeValue = s.slice(0, i0) + s.slice(fim).replace(/^\s+/, '');
    const ic = document.createElement('i'); ic.className = 'tt-ic'; ic.dataset.i = nome; ic.setAttribute('aria-hidden', 'true');
    el.insertBefore(ic, t);
    if (!(el.textContent || '').trim()) ic.classList.add('so');
  }
  function varrer(n) {
    if (n.nodeType === 3) return trocar(n);
    if (n.nodeType !== 1 || n.matches(FORA)) return;
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); const ts = []; let t;
    while ((t = w.nextNode())) ts.push(t);
    ts.forEach(trocar);
  }
  function ini() {
    try {
      varrer(document.body);
      new MutationObserver(ms => ms.forEach(m => m.type === 'characterData' ? trocar(m.target) : m.addedNodes.forEach(varrer)))
        .observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ini) : ini();
})();

// ---------- 1.80 · login em 2 etapas do admin (SQL 64) e copiar link sem onclick (CSP) ----------
(function () {
  const BS = window.BS, sb = BS.sb, esc = BS.esc, ic = i => `<span class="tt-ic" data-i="${i}" aria-hidden="true"></span>`;
  // <input data-sel> seleciona tudo ao clicar (no lugar de onclick="this.select()")
  document.addEventListener('click', e => { const i = e.target.closest && e.target.closest('input[data-sel]'); if (i) i.select(); });
  const dm = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const PEDIR = 'Peça a outro administrador da igreja: Painel → Igreja → Login em 2 etapas → Liberar. Se você é o único administrador, fale com o suporte do Gideão.';
  const ERRO_COD = 'Código errado ou vencido. Confira se a hora do celular está certa e digite o código que aparece agora.';

  // a = meu_acesso(). Devolve 'ok' (código confirmado agora), 'depois' (ainda no prazo) ou 'sem' (segue sem os poderes de admin)
  async function mfaPortao(a, o) {
    o = o || {};
    if (!a || a.admin_ok === undefined || !sb.auth.mfa) return 'depois'; // sem o SQL 64: como antes
    let nv = null, fat = [];
    try {
      const [r1, r2] = await Promise.all([sb.auth.mfa.getAuthenticatorAssuranceLevel(), sb.auth.mfa.listFactors()]);
      nv = r1.data && r1.data.currentLevel; fat = ((r2.data && r2.data.totp) || []).filter(f => f.status === 'verified');
    } catch (e) { return 'depois'; }
    const ag = Date.now(), prazo = a.mfa_prazo ? Date.parse(a.mfa_prazo) : 0, lib = a.mfa_lib ? Date.parse(a.mfa_lib) : 0;
    if (a.admin_ok && nv === 'aal2') return 'depois';
    let modo;
    if (nv === 'aal2') modo = 'tarde';          // tem código, mas o celular foi cadastrado depois do prazo
    else if (fat.length) modo = 'codigo';
    else if (prazo > ag) { try { if (sessionStorage.getItem('gid-mfa-depois')) return 'depois'; } catch (e) {} modo = 'ativar'; }
    else if (lib > ag) modo = 'ativar';
    else modo = 'vencido';
    return tela(modo, { prazo, lib, fat, outros: !!o.outros, noPrazo: prazo > ag && !fat.length });
  }

  function tela(modo, x) {
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'mfa'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'mfaT');
      const dias = Math.max(1, Math.ceil((x.prazo - Date.now()) / 864e5));
      const fim = r => { d.remove(); document.documentElement.classList.remove('mfa-on'); res(r); };
      const bts = (prin) => `<div class="mfa-bt">${prin || ''}
        ${x.noPrazo ? `<button type="button" class="btn" data-m="depois">Ativar depois (falta${dias > 1 ? 'm' : ''} ${dias} dia${dias > 1 ? 's' : ''})</button>` : ''}
        ${x.outros && !x.noPrazo ? '<button type="button" class="btn" data-m="sem">Seguir sem os poderes de administrador</button>' : ''}
        <a class="btn" href="index.html">Voltar ao app</a></div>`;
      const cod = `<label for="mfaC">Código de 6 dígitos</label><input id="mfaC" class="mfa-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="000000">`;
      const T = {
        ativar: ['Ative o login em 2 etapas', x.noPrazo ? `Para proteger os dados da igreja, todo administrador entra com a senha e um código do celular. Você tem até ${dm(x.prazo)} para ativar; depois disso, o Painel de administrador só abre com o código.` : 'Seu acesso foi liberado. Cadastre o celular agora para voltar a usar o Painel de administrador.'],
        codigo: ['Digite o código do celular', 'Abra o app autenticador (Google Authenticator, Microsoft Authenticator…) e digite o código de 6 dígitos do Gideão.'],
        tarde: ['Este celular precisa ser liberado', 'O app autenticador foi cadastrado depois do prazo e não vale para os poderes de administrador. ' + PEDIR],
        vencido: ['O prazo para ativar acabou', 'O login em 2 etapas não foi ativado em 7 dias. ' + PEDIR]
      }[modo];
      d.innerHTML = `<div class="mfa-c"><div class="mfa-ic">${ic('shield')}</div><h1 id="mfaT">${esc(T[0])}</h1><p>${esc(T[1])}</p><div id="mfaCorpo"></div><p class="erro" id="mfaE" role="alert"></p><div id="mfaBts"></div></div>`;
      document.body.appendChild(d); document.documentElement.classList.add('mfa-on');
      const corpo = d.querySelector('#mfaCorpo'), err = d.querySelector('#mfaE'), barra = d.querySelector('#mfaBts');
      d.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return;
        if (b.dataset.m === 'depois') { try { sessionStorage.setItem('gid-mfa-depois', '1'); } catch (er) {} fim('depois'); }
        else if (b.dataset.m === 'sem') fim('sem');
        else if (b.dataset.m === 'perdi') { err.textContent = ''; corpo.insertAdjacentHTML('beforeend', `<p class="mfa-av">${esc(PEDIR)}</p>`); b.remove(); } });
      const confirmar = async (fid) => {
        const c = (d.querySelector('#mfaC').value || '').replace(/\D/g, ''), bt = d.querySelector('#mfaOk');
        if (c.length !== 6) { err.textContent = 'Digite os 6 números.'; return d.querySelector('#mfaC').focus(); }
        bt.disabled = true; err.textContent = '';
        const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fid, code: c });
        if (error) { bt.disabled = false; err.textContent = /invalid|expired|code/i.test(error.message || '') ? ERRO_COD : BS.erroTx ? BS.erroTx(error.message) : error.message; const i = d.querySelector('#mfaC'); i.value = ''; return i.focus(); }
        try { sessionStorage.removeItem('gid-mfa-depois'); } catch (e) {}
        if (BS.aviso) BS.aviso('Pronto, código confirmado');
        fim('ok');
      };
      const ligarCod = fid => { const i = d.querySelector('#mfaC'), ok = d.querySelector('#mfaOk'); ok.onclick = () => confirmar(fid);
        i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); if (i.value.length === 6) confirmar(fid); });
        i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); confirmar(fid); } }); i.focus(); };

      if (modo === 'codigo') {
        corpo.innerHTML = cod; barra.innerHTML = bts('<button type="button" class="btn pri" id="mfaOk">Confirmar</button>') + '<p class="mfa-perdi"><button type="button" class="lk" data-m="perdi">Perdi o celular</button></p>';
        ligarCod(x.fat[0].id);
      } else if (modo === 'ativar') {
        barra.innerHTML = bts(); corpo.innerHTML = BS.esq ? BS.esq('mini') : '…';
        (async () => {
          try { // tira cadastros que ficaram pela metade
            const { data: l } = await sb.auth.mfa.listFactors();
            for (const f of ((l && l.all) || []).filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
          } catch (e) {}
          const { data: en, error } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Gideão', friendlyName: 'Gideão ' + new Date().toISOString().slice(0, 16) });
          if (error || !en) { corpo.innerHTML = ''; err.textContent = 'Não foi possível começar: ' + (error ? (BS.erroTx ? BS.erroTx(error.message) : error.message) : 'tente de novo.'); return; }
          const qr = String(en.totp.qr_code || ''), cel = /Android|iPhone|iPad/i.test(navigator.userAgent);
          corpo.innerHTML = `<ol class="mfa-p">
              <li>Instale um app autenticador no celular: <b>Google Authenticator</b> ou <b>Microsoft Authenticator</b> (grátis).</li>
              <li>${cel ? 'Toque em <b>Abrir no app autenticador</b> ou, no app, escolha adicionar por <b>chave de configuração</b> e cole a chave.' : 'No app, toque em <b>+</b> e leia este QR Code com a câmera.'}</li>
              <li>Digite aqui o código de 6 dígitos que aparecer.</li></ol>
            ${!cel && /^data:image\//.test(qr) ? `<div class="mfa-qr"><img alt="QR Code para o app autenticador" src="${esc(qr)}"></div>` : ''}
            ${cel ? `<p><a class="btn pri" href="${esc(en.totp.uri)}">Abrir no app autenticador</a></p>` : ''}
            <details class="mfa-sec"${cel ? ' open' : ''}><summary>Chave de configuração</summary><input readonly data-sel value="${esc(en.totp.secret)}" aria-label="Chave de configuração"></details>
            ${cod}`;
          barra.innerHTML = bts('<button type="button" class="btn pri" id="mfaOk">Confirmar e ativar</button>');
          ligarCod(en.id);
        })();
      } else {
        barra.innerHTML = bts();
      }
    });
  }
  Object.assign(BS, { mfaPortao });
})();
