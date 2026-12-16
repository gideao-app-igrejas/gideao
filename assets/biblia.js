// Leitor bíblico: transforma referências ("João 3:16", "Gênesis 22:7-8; 23:1") em links
// e abre o capítulo numa janela, com os versículos destacados.
// Texto: Bíblia Livre (BLIVRE) — CC BY 3.0 Brasil. Arquivos em assets/biblia/<COD>.json (funcionam offline).
(function () {
  const LIVROS = [["GEN","Gênesis",50],["EXO","Êxodo",40],["LEV","Levítico",27],["NUM","Números",36],["DEU","Deuteronômio",34],["JOS","Josué",24],["JDG","Juízes",21],["RUT","Rute",4],["1SA","1 Samuel",31],["2SA","2 Samuel",24],["1KI","1 Reis",22],["2KI","2 Reis",25],["1CH","1 Crônicas",29],["2CH","2 Crônicas",36],["EZR","Esdras",10],["NEH","Neemias",13],["EST","Ester",10],["JOB","Jó",42],["PSA","Salmos",150],["PRO","Provérbios",31],["ECC","Eclesiastes",12],["SNG","Cantares",8],["ISA","Isaías",66],["JER","Jeremias",52],["LAM","Lamentações",5],["EZK","Ezequiel",48],["DAN","Daniel",12],["HOS","Oseias",14],["JOL","Joel",3],["AMO","Amós",9],["OBA","Obadias",1],["JON","Jonas",4],["MIC","Miqueias",7],["NAM","Naum",3],["HAB","Habacuque",3],["ZEP","Sofonias",3],["HAG","Ageu",2],["ZEC","Zacarias",14],["MAL","Malaquias",4],["MAT","Mateus",28],["MRK","Marcos",16],["LUK","Lucas",24],["JHN","João",21],["ACT","Atos",28],["ROM","Romanos",16],["1CO","1 Coríntios",16],["2CO","2 Coríntios",13],["GAL","Gálatas",6],["EPH","Efésios",6],["PHP","Filipenses",4],["COL","Colossenses",4],["1TH","1 Tessalonicenses",5],["2TH","2 Tessalonicenses",3],["1TI","1 Timóteo",6],["2TI","2 Timóteo",4],["TIT","Tito",3],["PHM","Filemom",1],["HEB","Hebreus",13],["JAS","Tiago",5],["1PE","1 Pedro",5],["2PE","2 Pedro",3],["1JN","1 João",5],["2JN","2 João",1],["3JN","3 João",1],["JUD","Judas",1],["REV","Apocalipse",22]];
  const INFO = {}; LIVROS.forEach(([c, n, k], i) => INFO[c] = { n, k, i });
  const NOMES = {}; LIVROS.forEach(([c, n]) => NOMES[n] = c);
  Object.assign(NOMES, { 'Salmo': 'PSA', 'Cântico dos Cânticos': 'SNG', 'Cânticos': 'SNG', 'Atos dos Apóstolos': 'ACT' });
  const nomesRe = Object.keys(NOMES).sort((a, b) => b.length - a.length).map(n => n.replace(/ /g, '\\s')).join('|');
  // livro + capítulo[:versículo[-versículo]] [–capítulo] + continuações "; 20:2"
  const RE = new RegExp(`(^|[^A-Za-zÀ-ÿ0-9])(${nomesRe})\\s(\\d{1,3})(?::(\\d{1,3})(?:[-–](\\d{1,3})(?::\\d{1,3})?)?)?(?:[-–](\\d{1,3})(?!:))?((?:\\s?[;,]\\s?\\d{1,3}:\\d{1,3}(?:[-–]\\d{1,3})?)*)`, 'g');
  const ONLINE = 'https://www.bible.com/pt/bible/212/'; // Almeida Revista e Corrigida (ARC) na Bible.com
  const CREDITO = 'Texto bíblico: Bíblia Livre (BLIVRE), © Diego Santos, Mario Sérgio e Marco Teles — licença Creative Commons Atribuição 3.0 Brasil.';

  const a = (cod, c, v1, v2, txt) => {
    const i = INFO[cod]; if (!i || c < 1 || c > i.k) return txt;
    if (v2 && v1 && (v2 < v1 || /[-–]\d{1,3}:\d/.test(txt))) v2 = 0; // "21:23–22:14": abre no 21:23 (o trecho continua no capítulo seguinte)
    return `<a class="ref" role="button" tabindex="0" data-r="${cod}.${c}.${v1 || ''}.${v2 || v1 || ''}">${txt}</a>`;
  };
  // Referência sem o nome do livro, como "(2:12)" ou "; 3:4": usa o livro citado antes na mesma linha
  // ou, se não houver, o único livro citado no subtítulo da seção. Se houver dúvida, não vira link.
  const RE2 = new RegExp(RE.source + '|(\\(|;\\s|,\\s)(\\d{1,3}):(\\d{1,3})(?:[-–](\\d{1,3})(?::\\d{1,3})?)?(?!\\d)', 'g');
  let secao = null;
  function cabecalho(t) {
    const cods = new Set(); String(t).replace(RE, (m, pre, nome) => { cods.add(NOMES[nome.replace(/\s/g, ' ')]); return m; });
    secao = cods.size === 1 ? [...cods][0] : null;
  }
  function linkarTexto(h) {
    let ultimo = null;
    return h.replace(RE2, (m, pre, nome, c, v1, v2, _cf, cont, bp, bc, bv1, bv2) => {
      if (bp !== undefined) {
        const cod = ultimo || secao;
        return cod ? bp + a(cod, +bc, +bv1, bv2 && +bv2, m.slice(bp.length)) : m;
      }
      const cod = NOMES[nome.replace(/\s/g, ' ')];
      ultimo = cod;
      const corpo = m.slice(pre.length, m.length - (cont || '').length);
      let out = pre + a(cod, +c, v1 && +v1, v2 && +v2, corpo);
      if (cont) out += cont.replace(/(\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?/g, (mm, cc, a1, a2) => a(cod, +cc, +a1, a2 && +a2, mm));
      return out;
    });
  }
  // Não mexe dentro de [[links]]
  const linkar = h => h.split(/(\[\[[^\]]*\]\])/).map((p, i) => i % 2 ? p : linkarTexto(p)).join('');

  // Voz gratuita do aparelho (speechSynthesis). Lê em partes para não cortar textos longos.
  const VOZ = { ok: 'speechSynthesis' in window, ativo: false, aoParar: null };
  VOZ.parar = () => { if (!VOZ.ok) return; VOZ.ativo = false; speechSynthesis.cancel(); const f = VOZ.aoParar; VOZ.aoParar = null; if (f) f(); };
  VOZ.falar = (partes, aoParar) => {
    if (!VOZ.ok) return; VOZ.parar(); VOZ.ativo = true; VOZ.aoParar = aoParar;
    const vozes = speechSynthesis.getVoices(), v = vozes.find(x => /pt[-_]BR/i.test(x.lang)) || vozes.find(x => /^pt/i.test(x.lang));
    const fila = partes.map(t => String(t).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const prox = () => { if (!VOZ.ativo) return; const t = fila.shift(); if (!t) return VOZ.parar();
      const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; if (v) u.voice = v; u.rate = 0.95; u.onend = prox; u.onerror = () => VOZ.parar(); speechSynthesis.speak(u); };
    prox();
  };
  if (VOZ.ok) { speechSynthesis.getVoices(); window.addEventListener('hashchange', () => VOZ.parar()); }
  // Versículo como imagem (1080x1080) para compartilhar
  async function imagemVerso(texto, ref) {
    const W = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = W; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, W, W); gr.addColorStop(0, '#0F1B2D'); gr.addColorStop(1, '#1E3A66'); g.fillStyle = gr; g.fillRect(0, 0, W, W);
    g.fillStyle = '#E8A33D'; g.fillRect(90, 120, 90, 8);
    const t = '“' + String(texto).replace(/[{}]/g, '').trim() + '”';
    let fs = 64, linhas = [];
    const quebrar = () => { g.font = `600 ${fs}px Georgia, serif`; linhas = []; let l = '';
      for (const w of t.split(' ')) { const x = l ? l + ' ' + w : w; if (g.measureText(x).width > W - 180 && l) { linhas.push(l); l = w; } else l = x; } if (l) linhas.push(l); };
    do { quebrar(); fs -= 4; } while (linhas.length * fs * 1.4 > 640 && fs > 30);
    g.fillStyle = '#FFFFFF'; g.textBaseline = 'top'; const lh = (fs + 4) * 1.4; let y = 180 + Math.max(0, (640 - linhas.length * lh) / 2);
    linhas.forEach(l => { g.fillText(l, 90, y); y += lh; });
    g.font = '700 44px "DM Sans", Arial, sans-serif'; g.fillStyle = '#F2C46B'; g.fillText(ref, 90, Math.min(y + 30, 900));
    g.font = '400 30px "DM Sans", Arial, sans-serif'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('Gideão · texto da Bíblia Livre', 90, 980);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')), nome = 'versiculo.png';
    const arq = new File([blob], nome, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [arq] })) { try { await navigator.share({ files: [arq], text: ref }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  const cache = {};
  function livro(cod) {
    if (!cache[cod]) cache[cod] = fetch(`assets/biblia/${cod}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete cache[cod]; throw e; });
    return cache[cod];
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const verso = t => esc(t).replace(/\{([^}]*)\}/g, '<i class="add">$1</i>');

  let modal = null, vez = 0;
  function fechar() { VOZ.parar(); if (modal) { modal.remove(); modal = null; document.removeEventListener('keydown', tecla); } }
  function tecla(e) { if (e.key === 'Escape') fechar(); }
  window.addEventListener('hashchange', () => fechar());

  // Marcações: tocar no versículo seleciona; a barra permite cor, favorito, nota, copiar e compartilhar.
  const CORES = ['amarelo', 'verde', 'azul', 'rosa'];
  const ETIQ = { promessa: '🤝 Promessa', carater: '👑 Caráter de Deus', praticar: '✅ Para praticar', duvida: '❓ Dúvida' };
  const limpo = t => String(t || '').replace(/[{}]/g, '');
  function rotulo(cod, c, ns) {
    ns = [...ns].sort((x, y) => x - y); const partes = []; let i = 0;
    while (i < ns.length) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; partes.push(i === j ? ns[i] : ns[i] + '-' + ns[j]); i = j + 1; }
    return `${INFO[cod].n} ${c}:${partes.join(', ')}`;
  }
  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); return true; } catch (e) {
      const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {} t.remove(); return ok;
    }
  }
  function ligarMarcas(card, caixa, cod, c, vs) {
    const M = window.BS_BIBLIA; if (typeof M.marca !== 'function') return;
    const barra = card.querySelector('.vs-barra'), sel = new Set();
    const ref = n => `v:${cod}.${c}.${n}`, chaveNota = n => `verso:${cod}.${c}.${n}`;
    const pintar = n => {
      const p = caixa.querySelector('#vs-' + n); if (!p) return;
      const m = M.marca(ref(n)) || {}, nota = M.getNota(chaveNota(n));
      CORES.forEach(k => p.classList.toggle('m-' + k, m.cor === k));
      p.classList.toggle('fav', !!m.favorito); p.classList.toggle('sel', sel.has(n));
      let et = p.querySelector('.vs-etq'); if (m.etiqueta) { if (!et) { et = document.createElement('span'); et.className = 'vs-etq'; p.querySelector('sup').after(et); } et.textContent = ETIQ[m.etiqueta].split(' ')[0]; et.title = ETIQ[m.etiqueta]; } else if (et) et.remove();
      let s = p.querySelector('.vs-nota'); if (nota) { if (!s) { s = document.createElement('span'); s.className = 'vs-nota'; p.appendChild(s); } s.textContent = '📝 ' + nota; } else if (s) s.remove();
    };
    vs.forEach((_, i) => pintar(i + 1));
    const desenhar = (modo) => {
      if (!sel.size) { barra.hidden = true; barra.innerHTML = ''; return; }
      barra.hidden = false;
      const ns = [...sel], todosFav = ns.every(n => (M.marca(ref(n)) || {}).favorito);
      if (modo === 'nota') {
        const n = Math.min(...ns);
        barra.innerHTML = `<div class="vb-topo"><b>Nota em ${esc(rotulo(cod, c, [n]))}</b><button type="button" class="vb-x" data-acao="limpar" aria-label="Fechar">✕</button></div>
          <textarea maxlength="2000" placeholder="O que Deus falou com você neste versículo? Só você vê.">${esc(M.getNota(chaveNota(n)))}</textarea>
          <div class="vb-acoes"><button type="button" class="btn pri peq" data-acao="salvarNota">Salvar nota</button><button type="button" class="btn peq" data-acao="voltar">Cancelar</button></div>`;
        barra.querySelector('textarea').focus(); return;
      }
      barra.innerHTML = `<div class="vb-topo"><b>${esc(rotulo(cod, c, ns))}</b><span class="vb-msg"></span><button type="button" class="vb-x" data-acao="limpar" aria-label="Limpar seleção">✕</button></div>
        <div class="vb-acoes"><span class="vb-cores">${CORES.map(k => `<button type="button" class="cor c-${k}" data-cor="${k}" aria-label="Marcar de ${k}"></button>`).join('')}<button type="button" class="cor c-nenhuma" data-cor="" aria-label="Tirar a cor">✕</button></span>
        <div class="vb-etq">${Object.entries(ETIQ).map(([k, t]) => `<button type="button" class="etq${ns.every(n => (M.marca(ref(n)) || {}).etiqueta === k) ? ' on' : ''}" data-etq="${k}">${t}</button>`).join('')}</div>
        <button type="button" class="btn peq" data-acao="fav">${todosFav ? '★ Favorito' : '☆ Favoritar'}</button>
        <button type="button" class="btn peq" data-acao="nota">✍️ Nota</button>
        <button type="button" class="btn peq" data-acao="copiar">📋 Copiar</button>
        ${navigator.share ? '<button type="button" class="btn peq" data-acao="share">📤 Enviar</button>' : ''}
        <button type="button" class="btn peq" data-acao="img">🖼️ Imagem</button></div>`;
    };
    const texto = () => { const ns = [...sel].sort((x, y) => x - y); return `"${ns.map(n => limpo(vs[n - 1])).join(' ')}" — ${rotulo(cod, c, ns)} (Bíblia Livre)`; };
    const aviso = t => { const m = barra.querySelector('.vb-msg'); if (m) m.textContent = t; };
    caixa.addEventListener('click', e => {
      if (e.target.closest('a, .nm, .nm-card')) return;
      const p = e.target.closest('.vs[data-v]'); if (!p) return;
      const n = +p.dataset.v; sel.has(n) ? sel.delete(n) : sel.add(n); pintar(n); desenhar();
    });
    barra.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const ns = [...sel], ac = b.dataset.acao;
      if (b.dataset.etq) { const k = b.dataset.etq, todos = ns.every(n => (M.marca(ref(n)) || {}).etiqueta === k); await M.aoMarcar(ns.map(ref), { etiqueta: todos ? null : k }); sel.clear(); ns.forEach(pintar); desenhar(); aviso(todos ? 'Etiqueta retirada' : 'Guardado no caderno ✓'); return; }
      if (b.dataset.cor !== undefined) { await M.aoMarcar(ns.map(ref), { cor: b.dataset.cor || null }); sel.clear(); ns.forEach(pintar); desenhar(); return; }
      if (ac === 'limpar') { sel.clear(); ns.forEach(pintar); desenhar(); }
      else if (ac === 'fav') { const todos = ns.every(n => (M.marca(ref(n)) || {}).favorito); await M.aoMarcar(ns.map(ref), { favorito: !todos }); ns.forEach(pintar); desenhar(); aviso(todos ? 'Tirado dos favoritos' : 'Salvo nos favoritos ✓'); }
      else if (ac === 'nota') desenhar('nota');
      else if (ac === 'voltar') desenhar();
      else if (ac === 'salvarNota') { const n = Math.min(...ns); await M.salvarNota(chaveNota(n), barra.querySelector('textarea').value.trim()); sel.clear(); ns.forEach(pintar); desenhar(); }
      else if (ac === 'copiar') { const ok = await copiar(texto()); aviso(ok ? 'Copiado ✓' : 'Não foi possível copiar'); }
      else if (ac === 'share') { try { await navigator.share({ text: texto() }); } catch (err) {} }
      else if (ac === 'img') { const ns2 = [...sel].sort((x, y) => x - y); aviso('Gerando imagem…'); await imagemVerso(ns2.map(n => limpo(vs[n - 1])).join(' '), rotulo(cod, c, ns2)); aviso(''); }
    });
  }

  // Nomes de pessoas/lugares (ligados aos estudos) e palavras do glossário: sublinhados na 1ª vez que aparecem no capítulo
  const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function ligarNomes(caixa, cod, c) {
    const nomes = window.BS_BIBLIA.nomesDoCap ? window.BS_BIBLIA.nomesDoCap(cod + '.' + c) : [], G = window.BS_GLOSSARIO || [];
    const alvo = new Map(); // forma → {tipo, dado}
    G.forEach(g => g.f.forEach(f => alvo.set(f, { k: 'g:' + g.t, g })));
    nomes.forEach(n => n.formas.forEach(f => alvo.set(f, { k: 'n:' + f, n })));
    if (!alvo.size) return;
    const formas = [...alvo.keys()].sort((a, b) => b.length - a.length);
    const re = new RegExp('(^|[^\\wÀ-ú])(' + formas.map(escRe).join('|') + ')(?![\\wÀ-ú])', 'g');
    const usados = new Set();
    caixa.querySelectorAll('.vs[data-v]').forEach(p => {
      const nodos = []; const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: t => t.parentElement.closest('sup, a, .vs-nota, .nm') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      while (w.nextNode()) nodos.push(w.currentNode);
      nodos.forEach(t => {
        const txt = t.nodeValue; let m, pos = 0; const frag = document.createDocumentFragment(); re.lastIndex = 0; let mudou = false;
        while ((m = re.exec(txt))) {
          const a = alvo.get(m[2]); if (!a || usados.has(a.k)) continue;
          usados.add(a.k); mudou = true;
          const ini = m.index + m[1].length;
          frag.appendChild(document.createTextNode(txt.slice(pos, ini)));
          const s = document.createElement('span'); s.className = 'nm ' + (a.n ? 'nm-nome' : 'nm-glo'); s.textContent = m[2]; s.tabIndex = 0; s.setAttribute('role', 'button'); s._d = a;
          frag.appendChild(s); pos = ini + m[2].length;
        }
        if (mudou) { frag.appendChild(document.createTextNode(txt.slice(pos))); t.replaceWith(frag); }
      });
    });
    caixa.addEventListener('click', e => {
      const s = e.target.closest('.nm'); if (!s) return;
      e.stopPropagation();
      const p = s.closest('.vs'), aberto = p.nextElementSibling && p.nextElementSibling.classList.contains('nm-card') ? p.nextElementSibling : null;
      if (aberto) { const igual = aberto._de === s; aberto.remove(); if (igual) return; }
      const d = s._d, box = document.createElement('div'); box.className = 'nm-card'; box._de = s;
      box.innerHTML = d.n
        ? `<p class="nm-tipo">Estudo</p><p class="nm-tit">${esc(d.n.titulo)}</p>${d.n.frase ? `<p>${esc(d.n.frase)}</p>` : ''}<a class="btn peq pri" href="#p-${d.n.sl}">📖 Abrir o estudo</a>`
        : `<p class="nm-tipo">Glossário</p><p class="nm-tit">${esc(d.g.t)}</p><p>${linkar(esc(d.g.d))}</p><p class="nm-ref">Veja: ${linkar(esc(d.g.r))}</p>`;
      p.after(box);
    });
  }

  // Índice das citações AT ↔ NT por capítulo (montado na primeira vez)
  let citIdx = null;
  function citacoesDoCap(k) {
    if (!citIdx) {
      citIdx = {};
      const ref = t => { const m = linkar(t).match(/data-r="([^"]+)"/); if (!m) return null; const [cod, c, v] = m[1].split('.'); return { cod, c: +c, v: +v, t }; };
      (window.BS_CITACOES || []).forEach(par => { const [n, a] = par.split('|').map(ref); if (!n || !a) return;
        (citIdx[n.cod + '.' + n.c] ||= []).push({ v: n.v, html: `${linkar(esc(n.t))} cita ${linkar(esc(a.t))}` });
        (citIdx[a.cod + '.' + a.c] ||= []).push({ v: a.v, html: `${linkar(esc(a.t))} é citado em ${linkar(esc(n.t))}` }); });
      Object.values(citIdx).forEach(l => l.sort((x, y) => x.v - y.v));
    }
    return citIdx[k] || [];
  }

  async function abrir(cod, c, v1, v2) {
    fechar();
    const inf = INFO[cod], minha = ++vez;
    try { localStorage.setItem('bs-cap', cod + '.' + c); } catch (e) {}
    const painel = window.BS_BIBLIA.painel, emPainel = painel && document.body.contains(painel) && matchMedia('(min-width:1100px)').matches;
    const card = document.createElement('div');
    card.className = 'card leitor' + (emPainel ? ' no-painel' : '');
    card.innerHTML = `<div class="leitor-topo"><button class="btn peq" data-nav="-1" aria-label="Capítulo anterior">◀</button><h3>${esc(inf.n)} ${c}</h3><button class="btn peq" data-nav="1" aria-label="Próximo capítulo">▶</button>${VOZ.ok ? '<button type="button" class="btn peq" data-ouvir aria-label="Ouvir o capítulo">🔊</button>' : ''}${emPainel ? '' : '<button class="btn peq" data-fechar aria-label="Fechar">✕</button>'}</div><div class="leitor-texto"><p class="mut">Carregando…</p></div><div class="vs-barra" hidden></div><div class="leitor-rodape"><button type="button" class="btn" id="capLido"></button><a class="btn" target="_blank" rel="noopener" href="${ONLINE}${cod}.${c}${v1 ? '.' + v1 + (v2 && v2 !== v1 ? '-' + v2 : '') : ''}.ARC">Outra versão</a></div>`;
    if (emPainel) { painel.innerHTML = ''; painel.appendChild(card); document.dispatchEvent(new CustomEvent('bs-abriu', { detail: { cod, c } })); }
    else {
      modal = document.createElement('div'); modal.className = 'modal biblia-modal'; modal.appendChild(card);
      document.body.appendChild(modal); document.addEventListener('keydown', tecla);
      modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-fechar]') || e.target.closest('a[href^="#"]')) fechar(); });
    }
    const bLido = card.querySelector('#capLido'), chave = cod + '.' + c;
    const pintar = () => { const l = estaLido(chave); bLido.className = 'btn ' + (l ? 'ok' : 'pri'); bLido.textContent = l ? '✓ Capítulo lido' : 'Marcar capítulo como lido'; };
    if (!window.BS_BIBLIA.estaLido) bLido.remove(); else { pintar(); bLido.onclick = () => { document.dispatchEvent(new CustomEvent('bs-cap', { detail: { chave, lido: !estaLido(chave), depois: pintar } })); }; }
    VOZ.parar();
    const bOuvir = card.querySelector('[data-ouvir]');
    if (bOuvir) bOuvir.onclick = async () => {
      if (VOZ.ativo) return VOZ.parar();
      const L = await livro(cod), vs = (L.c[c - 1] || []).slice(v1 && v2 && v2 > v1 ? v1 - 1 : 0, v1 && v2 && v2 > v1 ? v2 : undefined);
      bOuvir.textContent = '⏹'; bOuvir.setAttribute('aria-label', 'Parar'); VOZ.falar([`${inf.n}, capítulo ${c}.`, ...vs], () => { bOuvir.textContent = '🔊'; bOuvir.setAttribute('aria-label', 'Ouvir o capítulo'); });
    };
    card.addEventListener('click', e => {
      const n = e.target.closest('[data-nav]');
      if (n) { const d = +n.dataset.nav, nc = c + d; if (nc >= 1 && nc <= inf.k) abrir(cod, nc); else { const o = LIVROS[inf.i + d]; if (o) abrir(o[0], d > 0 ? 1 : o[2]); } }
    });
    const caixa = card.querySelector('.leitor-texto');
    // deslizar o dedo para o lado troca de capítulo
    let tx = 0, ty = 0;
    caixa.addEventListener('touchstart', e => { const t = e.changedTouches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
    caixa.addEventListener('touchend', e => { const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
      if (Math.abs(dx) > 80 && Math.abs(dy) < 50 && !(window.getSelection && String(window.getSelection()).length)) { const b = card.querySelector(`[data-nav="${dx < 0 ? 1 : -1}"]`); if (b) b.click(); } }, { passive: true });
    try {
      const L = await livro(cod);
      if (minha !== vez) return;
      const vs = L.c[c - 1] || [];
      const tit = L.t && L.t[c] ? `<p class="mut"><i>${esc(L.t[c])}</i></p>` : '';
      caixa.innerHTML = tit + vs.map((t, i) => { const n = i + 1, on = v1 && n >= v1 && n <= (v2 || v1); return `<p class="vs${on ? ' on' : ''}" id="vs-${n}" data-v="${n}"><sup>${n}</sup> ${t ? verso(t) : `<span class="mut">Este versículo não está disponível nesta versão. <a target="_blank" rel="noopener" href="${ONLINE}${cod}.${c}.${n}.ARC">Ler online</a></span>`}</p>`; }).join('') + (() => { const ci = citacoesDoCap(cod + '.' + c); if (!ci.length) return ''; const nt = inf.i >= 39;
        const lis = ci.map(x => `<li>${x.html}</li>`).join(''), tit = nt ? '📜 Citações do Antigo Testamento neste capítulo' : '📜 Este capítulo é citado no Novo Testamento';
        return ci.length > 5 ? `<details class="leitor-cit"><summary class="rot-cit">${tit} (${ci.length})</summary><ul>${lis}</ul></details>` : `<div class="leitor-cit"><p class="rot-cit">${tit}</p><ul>${lis}</ul></div>`; })()
        + (() => { const pg = window.BS_BIBLIA.perguntasDoCap ? window.BS_BIBLIA.perguntasDoCap(cod + '.' + c) : []; return pg.length ? `<div class="leitor-perg"><p class="rot-perg">❓ Perguntas sobre este capítulo</p>${pg.map(x => `<a href="#p-${x.sl}">${esc(x.titulo)}</a>`).join('')}</div>` : ''; })() + `<div class="leitor-fim"><p class="mut">📖 Abra também a sua Bíblia e leia o capítulo completo.</p><p class="credito">${CREDITO}</p></div>`;
      ligarNomes(caixa, cod, c);
      ligarMarcas(card, caixa, cod, c, vs);
      if (v1) { const el = caixa.querySelector('#vs-' + v1); if (el) el.scrollIntoView({ block: 'center' }); } else caixa.scrollTop = 0;
    } catch (e) {
      if (minha === vez) caixa.innerHTML = '<p class="mut">Não foi possível abrir este texto agora. Verifique a internet e tente de novo (depois de aberto uma vez, ele fica disponível offline).</p>';
    }
  }

  document.addEventListener('click', e => {
    const r = e.target.closest && e.target.closest('a.ref');
    if (!r) return;
    e.preventDefault();
    const [cod, c, v1, v2] = r.dataset.r.split('.');
    abrir(cod, +c, v1 ? +v1 : 0, v2 ? +v2 : 0);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('a.ref')) e.target.click(); });

  // Guarda os livros já abertos para leitura offline
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  const estaLido = k => !!(window.BS_BIBLIA.estaLido && window.BS_BIBLIA.estaLido(k));
  // "João 3; Salmos 1-10; Rute" → ['JHN.3', 'PSA.1', ..., 'RUT.1'...]
  function capitulos(texto) {
    const out = [], erros = [];
    String(texto || '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean).forEach(parte => {
      const m = parte.match(new RegExp(`^(${nomesRe})(?:\\s+(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)?$`, 'i'));
      const nome = m && Object.keys(NOMES).find(n => n.toLowerCase() === m[1].replace(/\s+/g, ' ').toLowerCase());
      if (!nome) { erros.push(parte); return; }
      const cod = NOMES[nome], k = INFO[cod].k, a = m[2] ? +m[2] : 1, b = m[3] ? +m[3] : (m[2] ? a : k);
      if (a < 1 || b > k || a > b) { erros.push(parte); return; }
      for (let c = a; c <= b; c++) out.push(cod + '.' + c);
    });
    return { caps: out, erros };
  }
  const nomeCap = k => { const [c, n] = k.split('.'); return (INFO[c] ? INFO[c].n : c) + ' ' + n; };
  window.BS_VOZ = VOZ; window.BS_IMAGEM = imagemVerso;
  window.BS_BIBLIA = { ETIQ, linkar, abrir, LIVROS, INFO, capitulos, nomeCap, versos: (cod, c) => livro(cod).then(L => L.c[c - 1] || []), carregar: cod => livro(cod), inicio: () => { secao = null; }, cabecalho };
})();
