// Gideão 1.84/1.85 · Secretaria: certificados (batismo, apresentação, curso, casamento), cartas de transferência, carteirinha e credencial de ministro com QR
// Painel: GID_SEC.abrir(box, ctx), baixado só por quem abre a aba (admin.js → abrirSec).
// App do membro: GID_SEC.imprimir(...) e GID_SEC.cartao(...) em "Meus documentos". O banco (SQL 68) confere tudo de novo.
(() => {
  'use strict';
  const TIPO = { batismo: ['Batismo', 'Certificado de batismo', 'Oficiante'], apresentacao: ['Apresentação', 'Certificado de apresentação', 'Ministro'], curso: ['Curso', 'Certificado de conclusão', 'Responsável'], casamento: ['Casamento', 'Certificado de casamento', 'Celebrante'] };
  const FUNCOES = ['Pastor', 'Pastora', 'Evangelista', 'Missionário', 'Missionária', 'Presbítero', 'Diácono', 'Diaconisa', 'Obreiro', 'Obreira'];
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const $ = id => document.getElementById(id);
  const esc = s => BS.esc(s == null ? '' : String(s));
  const dBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
  const ext = d => { if (!d) return ''; const [a, m, x] = String(d).slice(0, 10).split('-').map(Number); return (x === 1 ? '1º' : x) + ' de ' + MES[m - 1] + ' de ' + a; };
  const mesAno = d => d ? String(d).slice(5, 7) + '/' + String(d).slice(0, 4) : '';
  const pad = (n, k = 4) => String(n).padStart(k, '0');
  const ga = (s, m, f, x) => s === 'F' ? f : s === 'M' ? m : x;
  const hojeISO = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const maisAnos = (iso, n) => { const [a, m, d] = iso.split('-'); return (+a + n) + '-' + m + '-' + d; };
  const urlVer = c => new URL('verificar.html?c=' + c, location.href).href;
  const logoUrl = ig => ig && ig.logo ? BS.sb.storage.from('igrejas-publico').getPublicUrl(ig.logo).data.publicUrl : '';
  const iniciais = n => String(n || '?').trim().split(/\s+/).filter((p, i, a) => i === 0 || i === a.length - 1).map(p => p[0]).join('').toUpperCase();
  const cor = ig => /^#[0-9a-f]{6}$/i.test((ig && ig.cor) || '') ? ig.cor : '#2457D6';

  // ---------- documentos (mesmo HTML na tela e na impressão) ----------
  const CSS = `.sd-cert{width:297mm;height:210mm;background:#fff;position:relative;padding:20mm 24mm;box-sizing:border-box;color:#17233E;font-family:'DM Sans',system-ui,sans-serif;break-after:page;overflow:hidden}
.sd-cert:before{content:"";position:absolute;inset:8mm;border:.8mm solid var(--sc);border-radius:1.5mm}.sd-cert:after{content:"";position:absolute;inset:10.5mm;border:.3mm solid var(--sc);opacity:.4}
.sd-in{position:relative;z-index:1;height:100%;display:flex;flex-direction:column;align-items:center;text-align:center}
.sd-lg{width:22mm;height:22mm;border-radius:50%;background:var(--sc);color:#fff;display:grid;place-items:center;font:800 9mm Manrope,sans-serif;overflow:hidden}.sd-lg img{width:100%;height:100%;object-fit:contain;background:#fff}
.sd-ig{font:700 4.2mm Manrope,sans-serif;letter-spacing:.06em;margin-top:3mm;text-transform:uppercase}
.sd-tt{font:800 11mm Manrope,sans-serif;color:var(--sc);margin:8mm 0 3mm;letter-spacing:.05em;text-transform:uppercase}
.sd-tx{font:400 5.2mm/1.6 'Source Serif 4',Georgia,serif;max-width:220mm}
.sd-nm{font:600 italic 10mm 'Source Serif 4',Georgia,serif;border-bottom:.3mm solid #ccd3e0;padding:0 12mm 1.5mm;margin:4mm 0}.sd-e{font-weight:400;font-size:7mm;padding:0 2mm}
.sd-ass{margin-top:auto;display:flex;gap:22mm;width:200mm;justify-content:center}.sd-as{flex:1;border-top:.3mm solid #17233E;padding-top:2mm;font-size:3.4mm;color:#555}.sd-as b{display:block;color:#17233E;font-size:3.8mm}
.sd-qr{position:absolute;right:0;bottom:0;text-align:right;font-size:2.6mm;color:#555}.sd-qr svg{width:20mm;height:20mm;display:block;margin-left:auto}
.sd-num{position:absolute;left:0;bottom:0;font-size:2.8mm;color:#555;text-align:left}
.sd-carta{width:210mm;min-height:297mm;background:#fff;padding:24mm 24mm 20mm;box-sizing:border-box;color:#17233E;font:400 4.6mm/1.7 'Source Serif 4',Georgia,serif;position:relative;break-after:page}
.sd-carta .sd-hd{display:flex;align-items:center;gap:5mm;border-bottom:.6mm solid var(--sc);padding-bottom:5mm;margin-bottom:10mm;font-family:Manrope,sans-serif}.sd-carta .sd-lg{width:16mm;height:16mm;font-size:6mm}
.sd-carta h1{font:800 6.4mm Manrope,sans-serif;color:var(--sc);text-align:center;margin:0 0 10mm;text-transform:uppercase;letter-spacing:.04em}.sd-carta p{margin:0 0 5mm}
.sd-carta .sd-ass{width:100%;margin-top:26mm;text-align:center;font-family:'DM Sans',sans-serif}.sd-carta .sd-qr{position:static;margin-top:14mm;display:flex;gap:3mm;align-items:center;justify-content:flex-end}.sd-carta .sd-qr svg{margin:0}
.sd-cc{width:85.6mm;height:54mm;border-radius:3.2mm;overflow:hidden;position:relative;background:#fff;color:#17233E;font-family:'DM Sans',system-ui,sans-serif;box-sizing:border-box;flex:none;border:.2mm solid #dde3ee}
.sd-f1{background:linear-gradient(135deg,#142F70,var(--sc));color:#fff;padding:3.5mm 4mm;border:0}
.sd-f1 .sd-h{display:flex;align-items:center;gap:2mm;font:700 3mm Manrope,sans-serif;text-transform:uppercase;letter-spacing:.04em}.sd-f1 .sd-h .sd-lg{width:6mm;height:6mm;font-size:2.4mm;background:#ffffff33}
.sd-f1 .sd-b{display:flex;gap:3.5mm;margin-top:3mm}.sd-ft{width:22mm;height:28mm;border-radius:2mm;background:#ffffff2e;display:grid;place-items:center;font:800 8mm Manrope,sans-serif;overflow:hidden;flex:none}.sd-ft img{width:100%;height:100%;object-fit:cover}
.sd-dd{font-size:2.7mm;line-height:1.5;min-width:0}.sd-dd b{display:block;font:800 3.9mm/1.2 Manrope,sans-serif;margin-bottom:1.4mm}.sd-dd span{opacity:.72}
.sd-f2{padding:3.5mm 4mm;display:flex;gap:3.5mm;font-size:2.6mm;line-height:1.45;color:#555}.sd-f2 svg{width:27mm;height:27mm;flex:none}.sd-f2 b{color:#17233E}`;
  function cssNaTela() { if ($('sdCss')) return; const s = document.createElement('style'); s.id = 'sdCss'; s.textContent = CSS; document.head.appendChild(s); }
  const logoHtml = (ig, u) => `<div class="sd-lg">${u ? `<img src="${esc(u)}" alt="">` : esc(iniciais(ig.nome))}</div>`;

  function certHtml(R, ig, qr, lg) {
    const o = ga(R.sexo, 'o', 'a', 'o(a)'), loc = R.local ? `, em ${esc(R.local)}` : '';
    const tx = R.tipo === 'batismo' ? `foi batizad${o} nas águas, em nome do Pai, do Filho e do Espírito Santo, em <b>${ext(R.data)}</b>${loc}, conforme Mateus 28:19.`
      : R.tipo === 'apresentacao' ? `${R.pais ? `filh${o} de ${esc(R.pais)}, ` : ''}foi apresentad${o} ao Senhor em <b>${ext(R.data)}</b>${loc}, conforme Lucas 2:22.`
      : R.tipo === 'casamento' ? `uniram-se em santo matrimônio diante de Deus e desta igreja em <b>${ext(R.data)}</b>${loc}. "Portanto, o que Deus ajuntou não o separe o homem" (Marcos 10:9).`
      : `concluiu o curso <b>${esc(R.curso)}</b> em <b>${ext(R.data)}</b>${loc}.`;
    const nm = R.tipo === 'casamento' ? `${esc(R.nome)} <span class="sd-e">e</span> ${esc(R.nome2 || '')}` : esc(R.nome);
    return `<div class="sd-cert" style="--sc:${cor(ig)}"><div class="sd-in">${logoHtml(ig, lg)}<div class="sd-ig">${esc(ig.nome)}</div>
      <div class="sd-tt">${TIPO[R.tipo][1]}</div><div class="sd-tx">Certificamos que</div><div class="sd-nm">${nm}</div><div class="sd-tx">${tx}</div>
      <div class="sd-ass"><div class="sd-as"><b>${esc(R.oficiante || ' ')}</b>${TIPO[R.tipo][2]}</div><div class="sd-as"><b>${esc(ig.presidente || ' ')}</b>${esc(ig.nome_presidente || 'Pastor presidente')}</div></div>
      <div class="sd-num">Nº ${pad(R.numero)}/${R.ano}${R.unidade ? '<br>' + esc(R.unidade) : ''}</div><div class="sd-qr">${qr}Confira a autenticidade</div></div></div>`;
  }
  function cartaHtml(R, ig, qr, lg) {
    const irm = ga(R.sexo, 'o irmão', 'a irmã', 'o(a) irmão(ã)'), a = ga(R.sexo, 'o', 'a', 'o(a)');
    return `<div class="sd-carta" style="--sc:${cor(ig)}"><div class="sd-hd">${logoHtml(ig, lg)}<div><b style="font-size:5mm">${esc(ig.nome)}</b>${ig.cidade ? `<br><small>${esc(ig.cidade)}</small>` : ''}</div></div>
      <h1>Carta de recomendação e transferência</h1><p style="text-align:right">Nº ${pad(R.numero)}/${R.ano}</p>
      <p>À <b>${esc(R.outra_igreja)}</b>${R.outra_cidade ? ' — ' + esc(R.outra_cidade) : ''}</p><p>Graça e paz da parte de nosso Senhor Jesus Cristo.</p>
      <p>Apresentamos ${irm} <b>${esc(R.nome)}</b>, membro desta igreja${R.unidade ? ` (${esc(R.unidade)})` : ''}, que se encontra em plena comunhão conosco e, a pedido, transfere-se para essa amada igreja. Pedimos que ${a} recebam no Senhor, como convém aos santos (Romanos 16:2).</p>
      ${R.obs ? `<p>${esc(R.obs)}</p>` : ''}<p>${ig.cidade ? esc(ig.cidade) + ', ' : ''}${ext(R.data)}.</p>
      <div class="sd-ass"><div class="sd-as"><b>${esc(ig.presidente || ' ')}</b>${esc(ig.nome_presidente || 'Pastor presidente')}</div><div class="sd-as"><b> </b>Secretaria</div></div>
      <div class="sd-qr">${qr}<span>Confira a autenticidade<br>pelo QR Code</span></div></div>`;
  }
  function cartaoHtml(C, ig, qr, lg, ft, cred) {
    const l = cred ? [['Função', C.funcao], C.consagrado_em && ['Consagração', dBR(C.consagrado_em)], C.unidade && ['Unidade', C.unidade], ['Válida até', C.validade ? mesAno(C.validade) : 'sem validade']].filter(Boolean)
      : [C.unidade && ['Unidade', C.unidade], C.cargo && ['Cargo', C.cargo], C.batismo && ['Batismo', dBR(C.batismo)], ['Válida até', C.validade ? mesAno(C.validade) : 'sem validade']].filter(Boolean);
    return `<div class="sd-cc sd-f1" style="--sc:${cor(ig)}"><div class="sd-h">${logoHtml(ig, lg)}${esc(ig.nome)}</div><div class="sd-b"><div class="sd-ft">${ft ? `<img src="${esc(ft)}" alt="">` : esc(iniciais(C.nome))}</div>
      <div class="sd-dd"><b>${esc(C.nome)}</b>${l.map(([k, v]) => `<span>${k}</span> ${esc(v)}`).join('<br>')}</div></div></div>
      <div class="sd-cc sd-f2">${qr}<div><b>${cred ? 'Credencial de ministro' : 'Carteira de membro'}</b><br>Nº ${pad(C.numero)}<br>Emitida em ${dBR(C.emitida_em)}<br><br>Aponte a câmera para o QR para confirmar se a ${cred ? 'credencial' : 'carteira'} é válida.<br><br><b>${esc(ig.nome)}</b>${ig.cidade ? '<br>' + esc(ig.cidade) : ''}</div></div>`;
  }
  async function fotoUrl(p) { if (!p) return ''; try { return (await BS.urlArquivo(p)) || ''; } catch (e) { return ''; } }

  // tipo: 'cert' | 'carta' | 'cart' · itens: lista · w: janela já aberta (abrir antes de qualquer await)
  async function imprimir(tipo, itens, ig, w) {
    w = w || window.open('', '_blank'); if (!w) return BS.alerta('O navegador bloqueou a janela. Permita pop-ups para imprimir.');
    w.document.write('<p style="font:16px sans-serif;padding:20px">Preparando…</p>');
    try {
      const lg = logoUrl(ig), qrs = await Promise.all(itens.map(x => BS.qrSvg(urlVer(x.codigo), 160)));
      const cc = tipo === 'cart' || tipo === 'cred', fts = cc ? await Promise.all(itens.map(x => fotoUrl(x.foto))) : [];
      const corpo = itens.map((x, i) => tipo === 'cert' ? certHtml(x, ig, qrs[i], lg) : tipo === 'carta' ? cartaHtml(x, ig, qrs[i], lg) : `<div class="par">${cartaoHtml(x, ig, qrs[i], lg, fts[i], tipo === 'cred')}</div>`).join('');
      const pg = tipo === 'cert' ? '@page{size:A4 landscape;margin:0}' : tipo === 'carta' ? '@page{size:A4;margin:0}' : '@page{size:A4;margin:12mm}';
      const tt = tipo === 'cert' ? 'Certificado' : tipo === 'carta' ? 'Carta de transferência' : tipo === 'cred' ? 'Credenciais' : 'Carteirinhas';
      w.document.open(); w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${tt}</title>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&family=Manrope:wght@700;800&family=Source+Serif+4:ital,wght@0,400;0,600;1,400;1,600&display=swap" rel="stylesheet">
        <style>${pg}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:#eef1f7}.np{font:14px sans-serif;padding:10px;text-align:center}
        .par{display:flex;gap:0;margin:0 auto 6mm;width:max-content;break-inside:avoid}.par .sd-f2{border-left:.2mm dashed #999}
        @media screen{.sd-cert,.sd-carta{margin:10px auto;box-shadow:0 4px 20px #0002}}@media print{.np{display:none}body{background:#fff}.sd-cert,.sd-carta{margin:0}}${CSS}</style></head><body>
        <p class="np">${cc ? 'Imprima em 100% (sem "ajustar à página"), recorte e dobre na linha. ' : ''}<button class="bt-imp">Imprimir</button></p>${corpo}</body></html>`);
      w.document.close();
      const bi = w.document.querySelector('.bt-imp'); if (bi) bi.addEventListener('click', () => w.print());
      const imgs = [...w.document.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }));
      await Promise.race([Promise.all(imgs), new Promise(r => setTimeout(r, 2500))]); await (w.document.fonts ? w.document.fonts.ready.catch(() => {}) : 0);
      setTimeout(() => w.print(), 300);
    } catch (e) { w.close(); BS.alerta('Não foi possível preparar o documento.'); }
  }
  // carteirinha na tela (app do membro)
  async function cartao(el, C, ig, cred) {
    cssNaTela(); const [qr, ft] = await Promise.all([BS.qrSvg(urlVer(C.codigo), 160), fotoUrl(C.foto)]);
    el.innerHTML = `<div class="sd-tela">${cartaoHtml(C, ig, qr, logoUrl(ig), ft, cred)}</div>`;
  }

  // ---------- painel: tela da secretaria ----------
  let K, D = null, box = null;
  const S = { aba: 'reg', tipo: '', q: '', vt: '' };
  async function rpc(f, a) { const { data, error } = await K.sb.rpc(f, a || {}); if (error) throw error; return data; }
  const erroTx = e => BS.erroTx ? BS.erroTx((e && e.message) || '') : (e && e.message) || 'Tente de novo.';

  async function abrir(b, ctx) { K = ctx; box = b; box.innerHTML = BS.cab('idcard', 'Secretaria', 'Certificados, cartas, carteirinhas e credenciais') + BS.esq('lista'); await carregar(); }
  async function carregar() {
    try { D = await rpc('sec_dados'); }
    catch (e) {
      if (!box.isConnected) return;
      box.innerHTML = BS.cab('idcard', 'Secretaria', '') + (e.code === 'PGRST202' ? '<p class="erro">Rode o 68_secretaria.sql no Supabase.</p>' : /Acesso negado/.test(e.message || '') ? '<p class="mut">Você não tem acesso à secretaria.</p>' : `<p class="erro">Não foi possível carregar: ${esc(erroTx(e))}</p>`);
      return;
    }
    if (box.isConnected) pintar();
  }
  const bate = (...t) => !S.q || BS.norm(t.join(' ')).includes(BS.norm(S.q));
  function pintar() {
    D.credenciais = D.credenciais || [];
    const abas = [['reg', 'Certificados', D.registros.length], ['car', 'Cartas', D.cartas.length], ['cart', 'Carteirinhas', D.carteiras.length], ['cred', 'Credenciais', D.credenciais.length]];
    const nv = { reg: 'Novo certificado', car: 'Nova carta', cart: 'Emitir carteirinha', cred: 'Nova credencial' }[S.aba];
    box.innerHTML = BS.cab('idcard', 'Secretaria', 'Certificados, cartas, carteirinhas e credenciais', { ajuda: 'Cada documento tem um número por ano e um QR Code. Quem ler o QR vê só o nome, a igreja e se o documento vale. Excluir um documento faz o QR dele deixar de valer. A pessoa vê os próprios documentos no app, em Meus documentos.', ac: `<button type="button" class="btn pri" id="scNovo">${nv}</button>` })
      + `<div class="sc-seg" role="tablist">${abas.map(([k, t, n]) => `<button type="button" class="${S.aba === k ? 'on' : ''}" data-scaba="${k}">${t} <small>${n}</small></button>`).join('')}</div>
      <div class="sc-fil"><input type="search" id="scQ" placeholder="Buscar pelo nome" value="${esc(S.q)}" aria-label="Buscar">${S.aba === 'reg' ? `<select id="scT" aria-label="Tipo"><option value="">Todos os tipos</option>${Object.entries(TIPO).map(([k, v]) => `<option value="${k}" ${S.tipo === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>` : ''}</div><div id="scL"></div>`;
    box.querySelectorAll('[data-scaba]').forEach(b => b.onclick = () => { S.aba = b.dataset.scaba; pintar(); });
    $('scNovo').onclick = () => S.aba === 'reg' ? formReg() : S.aba === 'car' ? formCarta() : S.aba === 'cred' ? formCred() : formCart();
    $('scQ').oninput = e => { S.q = e.target.value; lista(); };
    if ($('scT')) $('scT').onchange = e => { S.tipo = e.target.value; lista(); };
    lista();
  }
  const bts = (k, id, imp) => `<span class="linha-acoes">${imp ? `<button type="button" class="btn peq" data-scimp="${k}:${id}">Imprimir</button>` : ''}<button type="button" class="btn peq" data-sced="${k}:${id}">Editar</button><button type="button" class="btn peq perigo" data-scdel="${k}:${id}">Excluir</button></span>`;
  function lista() {
    const el = $('scL'); if (!el) return; let h = '';
    if (S.aba === 'reg') {
      const L = D.registros.filter(r => (!S.tipo || r.tipo === S.tipo) && bate(r.nome, r.nome2, r.curso));
      h = L.length ? L.map(r => `<div class="item sc-it"><span class="sc-tx"><b>${esc(r.nome)}${r.tipo === 'casamento' ? ' e ' + esc(r.nome2 || '') : ''}</b> <span class="tag">${TIPO[r.tipo][0]}${r.tipo === 'curso' ? ' · ' + esc(r.curso) : ''}</span><br><span class="mut">Nº ${pad(r.numero)}/${r.ano} · ${dBR(r.data)}${r.oficiante ? ' · ' + esc(r.oficiante) : ''}${K.multi && r.unidade ? ' · ' + esc(r.unidade) : ''}${r.livre ? ' · sem cadastro' : ''}</span></span>${bts('reg', r.id, true)}</div>`).join('')
        : `<p class="mut">${S.q || S.tipo ? 'Nada com esse filtro.' : 'Nenhum certificado ainda. Use "Novo certificado" para registrar um batismo, uma apresentação, um casamento ou um curso.'}</p>`;
    } else if (S.aba === 'car') {
      const L = D.cartas.filter(r => bate(r.nome, r.outra_igreja));
      h = L.length ? L.map(r => `<div class="item sc-it"><span class="sc-tx"><b>${esc(r.nome)}</b> <span class="tag">${r.tipo === 'saida' ? 'Saída' : 'Entrada'}</span>${r.inativo ? ' <span class="pill">inativo</span>' : ''}<br><span class="mut">Nº ${pad(r.numero)}/${r.ano} · ${dBR(r.data)} · ${r.tipo === 'saida' ? 'para' : 'veio da'} ${esc(r.outra_igreja)}${r.outra_cidade ? ' (' + esc(r.outra_cidade) + ')' : ''}</span></span>${bts('car', r.id, r.tipo === 'saida')}</div>`).join('')
        : `<p class="mut">${S.q ? 'Nada com essa busca.' : 'Nenhuma carta ainda. A carta de saída sai pronta para imprimir; a de entrada registra quem chegou de outra igreja.'}</p>`;
    } else if (S.aba === 'cred') {
      const L = D.credenciais.filter(r => bate(r.nome, r.funcao)), h0 = D.hoje;
      h = (L.length ? `<p class="linha-acoes" style="margin:0 0 8px"><button type="button" class="btn peq" id="scImpC">Imprimir as ${L.filter(r => !r.inativo).length} da lista</button></p>` : '')
        + (L.length ? L.map(r => `<div class="item sc-it"><span class="sc-tx"><b>${esc(r.nome)}</b> <span class="tag">${esc(r.funcao)}</span> ${r.inativo ? '<span class="pill">inativo</span>' : r.validade && r.validade < h0 ? '<span class="pill">vencida</span>' : ''}<br><span class="mut">Nº ${pad(r.numero)} · emitida em ${dBR(r.emitida_em)} · ${r.validade ? 'válida até ' + dBR(r.validade) : 'sem validade'}${r.consagrado_em ? ' · consagração ' + dBR(r.consagrado_em) : ''}${K.multi && r.unidade ? ' · ' + esc(r.unidade) : ''}</span></span>
          <span class="linha-acoes">${r.inativo ? '' : `<button type="button" class="btn peq" data-scimp="cred:${r.id}">Imprimir</button><button type="button" class="btn peq" data-sccre="${r.id}">Editar</button><button type="button" class="btn peq" data-sccrr="${r.id}">Reemitir</button>`}<button type="button" class="btn peq perigo" data-scdel="cred:${r.id}">Excluir</button></span></div>`).join('')
        : `<p class="mut">${S.q ? 'Nada com essa busca.' : 'Nenhuma credencial ainda. A credencial de ministro é um cartão com a função (pastor, evangelista, presbítero…) e um QR Code.'}</p>`);
    } else {
      const L = D.carteiras.filter(r => bate(r.nome)), h0 = D.hoje;
      h = (L.length ? `<p class="linha-acoes" style="margin:0 0 8px"><button type="button" class="btn peq" id="scImpT">Imprimir as ${L.filter(r => !r.inativo).length} da lista</button></p>` : '')
        + (L.length ? L.map(r => `<div class="item sc-it"><span class="sc-tx"><b>${esc(r.nome)}</b> ${r.inativo ? '<span class="pill">inativo</span>' : r.validade && r.validade < h0 ? '<span class="pill">vencida</span>' : ''}<br><span class="mut">Nº ${pad(r.numero)} · emitida em ${dBR(r.emitida_em)} · ${r.validade ? 'válida até ' + dBR(r.validade) : 'sem validade'}${K.multi && r.unidade ? ' · ' + esc(r.unidade) : ''}</span></span>
          <span class="linha-acoes">${r.inativo ? '' : `<button type="button" class="btn peq" data-scimp="cart:${r.id}">Imprimir</button><button type="button" class="btn peq" data-scre="${r.id}">Reemitir</button>`}<button type="button" class="btn peq perigo" data-scdel="cart:${r.id}">Excluir</button></span></div>`).join('')
        : `<p class="mut">${S.q ? 'Nada com essa busca.' : 'Nenhuma carteirinha ainda.'}</p>`);
    }
    el.innerHTML = h;
    el.querySelectorAll('[data-scimp]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.scimp.split(':');
      const it = lst(k).find(x => x.id === id); imprimir(k === 'reg' ? 'cert' : k === 'car' ? 'carta' : k === 'cred' ? 'cred' : 'cart', [it], D.igreja); });
    if ($('scImpT')) $('scImpT').onclick = () => { const l = D.carteiras.filter(r => bate(r.nome) && !r.inativo); if (l.length) imprimir('cart', l, D.igreja); };
    if ($('scImpC')) $('scImpC').onclick = () => { const l = D.credenciais.filter(r => bate(r.nome, r.funcao) && !r.inativo); if (l.length) imprimir('cred', l, D.igreja); };
    el.querySelectorAll('[data-sccre]').forEach(b => b.onclick = () => formCred(D.credenciais.find(x => x.id === b.dataset.sccre), false));
    el.querySelectorAll('[data-sccrr]').forEach(b => b.onclick = () => formCred(D.credenciais.find(x => x.id === b.dataset.sccrr), true));
    el.querySelectorAll('[data-sced]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.sced.split(':'); k === 'reg' ? formReg(D.registros.find(x => x.id === id)) : formCarta(D.cartas.find(x => x.id === id)); });
    el.querySelectorAll('[data-scre]').forEach(b => b.onclick = () => formCart(D.carteiras.find(x => x.id === b.dataset.scre)));
    el.querySelectorAll('[data-scdel]').forEach(b => b.onclick = () => excluir(...b.dataset.scdel.split(':')));
  }
  const lst = k => k === 'reg' ? D.registros : k === 'car' ? D.cartas : k === 'cred' ? D.credenciais : D.carteiras;
  async function excluir(k, id) {
    const it = lst(k).find(x => x.id === id); if (!it) return;
    const nome = k === 'reg' ? TIPO[it.tipo][1].toLowerCase() : k === 'car' ? 'carta' : k === 'cred' ? 'credencial' : 'carteirinha';
    if (!await BS.excluir(`Excluir ${nome} de ${it.nome}${it.tipo === 'casamento' ? ' e ' + (it.nome2 || '') : ''}?`, 'O QR Code deste documento deixa de valer. ' + (k === 'cart' || k === 'cred' ? 'Dá para emitir outra depois.' : 'O número não é reaproveitado.'))) return;
    try { await rpc(k === 'reg' ? 'sec_registro_excluir' : k === 'car' ? 'sec_carta_excluir' : k === 'cred' ? 'sec_credencial_excluir' : 'sec_carteira_excluir', { p_id: id }); BS.aviso('Excluído'); await carregar(); }
    catch (e) { BS.alerta(erroTx(e)); }
  }

  // escolher pessoa (membro ou criança) pela busca no banco
  function campoPessoa(sel, criancas, k = '') {
    const v = sel.id ? `<span class="sc-esc"><b>${esc(sel.nome)}</b> <button type="button" class="btn peq" id="scPTroca${k}">Trocar</button></span>` : '';
    return `<div id="scP${k}">${v || `<input type="search" id="scPQ${k}" autocomplete="off" placeholder="Digite 2 letras do nome${criancas ? ' da criança' : ''}"><div id="scPL${k}" class="sc-pl"></div>`}</div>`;
  }
  function ligarPessoa(sel, criancas, mudou, k = '') {
    const pinta = () => { $('scP' + k).outerHTML = campoPessoa(sel, criancas, k); ligarPessoa(sel, criancas, mudou, k); };
    if ($('scPTroca' + k)) $('scPTroca' + k).onclick = () => { sel.id = null; sel.nome = ''; mudou && mudou(); pinta(); setTimeout(() => $('scPQ' + k) && $('scPQ' + k).focus(), 0); };
    const q = $('scPQ' + k); if (!q) return; let t = null, n = 0;
    q.oninput = () => { clearTimeout(t); const v = q.value.trim(), L0 = $('scPL' + k); if (v.length < 2) { L0.innerHTML = ''; return; }
      t = setTimeout(async () => { const z = ++n, el = $('scPL' + k); let L; try { L = await rpc('sec_pessoas', { p_q: v, p_criancas: !!criancas }); } catch (e) { if (el) el.innerHTML = `<p class="erro">${esc(erroTx(e))}</p>`; return; }
        if (z !== n || !$('scPL' + k)) return; const el2 = $('scPL' + k);
        el2.innerHTML = L.length ? L.map(p => `<button type="button" class="sc-po" data-pid="${p.id}"><b>${esc(p.nome)}</b>${p.sub ? ' <small>' + esc(p.sub) + '</small>' : ''}</button>`).join('') : '<p class="mut" style="margin:6px 0">Ninguém com esse nome (na sua área).</p>';
        el2.querySelectorAll('[data-pid]').forEach(b => b.onclick = () => { sel.id = b.dataset.pid; sel.nome = b.querySelector('b').textContent; mudou && mudou(); pinta(); }); }, 250); };
  }
  const salvarBt = async (bt, fn) => { bt.disabled = true; try { await fn(); K.fecharModal(); BS.aviso('Salvo'); await carregar(); } catch (e) { bt.disabled = false; BS.alerta(erroTx(e)); } };

  function formReg(r) {
    const ed = !!r; let tipo = r ? r.tipo : (S.tipo || 'batismo'), livre = r ? r.livre : false;
    const sel = { id: r ? (r.membro_id || r.crianca_id) : null, nome: r && !r.livre ? r.nome : '' };
    let livre2 = r ? !!r.livre2 && !!r.nome2_livre : false; const sel2 = { id: r ? r.membro2_id || null : null, nome: r && r.membro2_id ? r.nome2 : '' };
    const pintar = () => {
      const cri = tipo === 'apresentacao', cas = tipo === 'casamento';
      K.abrirModal(`<h2>${ed ? 'Editar' : 'Novo'} certificado</h2><form id="scF" class="sc-form">
        ${ed ? `<p class="mut">${TIPO[tipo][1]} · Nº ${pad(r.numero)}/${r.ano}</p>` : `<label>Tipo</label><div class="sc-seg sc-seg2">${Object.entries(TIPO).map(([k, v]) => `<button type="button" class="${tipo === k ? 'on' : ''}" data-tp="${k}">${v[0]}</button>`).join('')}</div>`}
        <label>${cri ? 'Criança' : cas ? 'Cônjuge' : 'Pessoa'}</label>${livre ? `<input id="scNome" maxlength="120" value="${esc(r && r.livre ? r.nome_livre || r.nome : '')}" placeholder="Nome completo">` : campoPessoa(sel, cri)}
        <label class="sc-ck"><input type="checkbox" id="scLivre" ${livre ? 'checked' : ''}> ${cri ? 'A criança' : 'A pessoa'} não tem cadastro no app</label>
        ${cas ? `<label>Outro cônjuge</label>${livre2 ? `<input id="scNome2" maxlength="120" value="${esc(r ? r.nome2_livre || '' : '')}" placeholder="Nome completo">` : campoPessoa(sel2, false, '2')}
        <label class="sc-ck"><input type="checkbox" id="scLivre2" ${livre2 ? 'checked' : ''}> Não tem cadastro no app</label>` : ''}
        ${livre && K.multi ? `<label for="scU">Unidade</label><select id="scU">${K.unidades.filter(u => u.ativo !== false && (!K.unidGestor || u.id === K.unidGestor)).map(u => `<option value="${u.id}" ${r && r.unidade_id === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>` : ''}
        ${tipo === 'curso' ? `<label for="scCur">Curso</label><input id="scCur" maxlength="120" value="${esc(r ? r.curso : '')}" placeholder="Ex.: Discipulado, Escola Bíblica, Curso de noivos" required>` : ''}
        ${cri ? `<label for="scPais">Pais ou responsáveis</label><input id="scPais" maxlength="200" value="${esc(r ? r.pais : '')}" placeholder="Ex.: Ana Souza e Pedro Souza">` : ''}
        <div class="sc-2"><div><label for="scD">${tipo === 'curso' ? 'Data de conclusão' : 'Data'}</label><input type="date" id="scD" value="${r ? r.data : hojeISO()}" required></div>
        <div><label for="scLoc">Local</label><input id="scLoc" maxlength="120" value="${esc(r ? r.local : '')}" placeholder="Ex.: Sede"></div></div>
        <label for="scOf">${TIPO[tipo][2]}</label><input id="scOf" maxlength="120" value="${esc(r ? r.oficiante : '')}" placeholder="Nome de quem assina">
        <label for="scObs">Observação (só aqui, não sai no certificado)</label><input id="scObs" maxlength="300" value="${esc(r ? r.obs : '')}">
        <div class="linha-acoes" style="margin-top:14px"><button class="btn pri">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>`);
      document.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { ler(); if ((tipo === 'apresentacao') !== (b.dataset.tp === 'apresentacao')) { sel.id = null; sel.nome = ''; } tipo = b.dataset.tp; pintar(); });
      $('scLivre').onchange = e => { ler(); livre = e.target.checked; pintar(); };
      if ($('scLivre2')) $('scLivre2').onchange = e => { ler(); livre2 = e.target.checked; pintar(); };
      if (!livre) ligarPessoa(sel, cri);
      if (cas && !livre2) ligarPessoa(sel2, false, null, '2');
      $('scF').onsubmit = ev => { ev.preventDefault(); const bt = ev.target.querySelector('.pri');
        if (!livre && !sel.id) return BS.alerta('Escolha a pessoa na busca, ou marque que ela não tem cadastro.');
        if (cas && !livre2 && !sel2.id) return BS.alerta('Escolha o outro cônjuge na busca, ou marque que não tem cadastro.');
        salvarBt(bt, () => rpc('sec_registro_salvar', { p_id: ed ? r.id : null, p_tipo: tipo, p_membro: !livre && !cri ? sel.id : null, p_crianca: !livre && cri ? sel.id : null,
          p_nome: livre ? $('scNome').value : null, p_data: $('scD').value, p_local: $('scLoc').value, p_oficiante: $('scOf').value,
          p_curso: $('scCur') ? $('scCur').value : '', p_pais: $('scPais') ? $('scPais').value : '', p_obs: $('scObs').value, p_unidade: $('scU') ? $('scU').value : null,
          p_membro2: cas && !livre2 ? sel2.id : null, p_nome2: cas && livre2 ? $('scNome2').value : null })); };
    };
    const ler = () => { if (!$('scF')) return; r = Object.assign({}, r || {}, { data: $('scD').value, local: $('scLoc').value, oficiante: $('scOf').value, obs: $('scObs').value,
      curso: $('scCur') ? $('scCur').value : (r && r.curso) || '', pais: $('scPais') ? $('scPais').value : (r && r.pais) || '', nome_livre: $('scNome') ? $('scNome').value : (r && r.nome_livre) || '', nome2_livre: $('scNome2') ? $('scNome2').value : (r && r.nome2_livre) || '' }); };
    pintar();
  }

  function formCarta(r) {
    const ed = !!r; let tipo = r ? r.tipo : 'saida', v = r || {}; const sel = { id: r ? r.membro_id : null, nome: r ? r.nome : '' };
    const pintar = () => {
      K.abrirModal(`<h2>${ed ? 'Editar carta' : 'Nova carta'}</h2><form id="scF" class="sc-form">
        ${ed ? `<p class="mut">${tipo === 'saida' ? 'Saída' : 'Entrada'} · Nº ${pad(r.numero)}/${r.ano} · ${esc(r.nome)}</p>` : `<div class="sc-seg sc-seg2"><button type="button" class="${tipo === 'saida' ? 'on' : ''}" data-tp="saida">Saída (vai para outra igreja)</button><button type="button" class="${tipo === 'entrada' ? 'on' : ''}" data-tp="entrada">Entrada (veio de outra igreja)</button></div>
        <label>Pessoa</label>${campoPessoa(sel)}${tipo === 'entrada' ? '<p class="mut" style="font-size:13px;margin:4px 0 0">Cadastre a pessoa em Membros antes, se ainda não estiver no app.</p>' : ''}`}
        <div class="sc-2"><div><label for="scOi">${tipo === 'saida' ? 'Igreja de destino' : 'Igreja de origem'}</label><input id="scOi" maxlength="160" required value="${esc(v.outra_igreja || '')}"></div>
        <div><label for="scOc">Cidade</label><input id="scOc" maxlength="80" value="${esc(v.outra_cidade || '')}"></div></div>
        <label for="scD">Data</label><input type="date" id="scD" value="${v.data || hojeISO()}" required>
        <label for="scObs">${tipo === 'saida' ? 'Texto a mais na carta (opcional)' : 'Observação'}</label><textarea id="scObs" maxlength="300" rows="2">${esc(v.obs || '')}</textarea>
        ${!ed && tipo === 'saida' && K.podeInativar ? '<label class="sc-ck"><input type="checkbox" id="scIn" checked> Marcar a pessoa como inativa ("Transferida para…")</label>' : ''}
        <div class="linha-acoes" style="margin-top:14px"><button class="btn pri">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>`);
      document.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { v = { outra_igreja: $('scOi').value, outra_cidade: $('scOc').value, data: $('scD').value, obs: $('scObs').value }; tipo = b.dataset.tp; pintar(); });
      if (!ed) ligarPessoa(sel, false);
      $('scF').onsubmit = async ev => { ev.preventDefault(); const bt = ev.target.querySelector('.pri');
        if (!ed && !sel.id) return BS.alerta('Escolha a pessoa na busca.');
        const inat = $('scIn') && $('scIn').checked, dest = $('scOi').value.trim(), mid = sel.id;
        bt.disabled = true;
        try { await rpc('sec_carta_salvar', { p_id: ed ? r.id : null, p_membro: mid, p_tipo: tipo, p_igreja: dest, p_cidade: $('scOc').value, p_data: $('scD').value, p_obs: $('scObs').value }); }
        catch (e) { bt.disabled = false; return BS.alerta(erroTx(e)); }
        K.fecharModal(); BS.aviso('Carta salva');
        if (inat) { const { error } = await K.sb.rpc('membro_inativar', { p_membro: mid, p_motivo: ('Transferido(a) para ' + dest).slice(0, 200) });
          if (error) BS.avisar('A carta foi salva, mas a pessoa não foi inativada', { p: erroTx(error) + ' Se ela tiver perfis (líder, pastor…), tire em Membros → Editar e inative depois.' }); else if (K.depoisInativar) K.depoisInativar(); }
        await carregar(); };
    };
    pintar();
  }

  function formCart(c) {
    const re = !!c, sel = { id: c ? c.membro_id : null, nome: c ? c.nome : '' }, h = D.hoje || hojeISO();
    K.abrirModal(`<h2>${re ? 'Reemitir carteirinha' : 'Emitir carteirinha'}</h2><form id="scF" class="sc-form">
      ${re ? `<p class="mut">${esc(c.nome)} · Nº ${pad(c.numero)}. O QR da carteirinha antiga deixa de valer.</p>` : `<label>Pessoa</label>${campoPessoa(sel)}`}
      <label for="scV">Validade</label><select id="scV"><option value="1">1 ano (até ${dBR(maisAnos(h, 1))})</option><option value="2">2 anos (até ${dBR(maisAnos(h, 2))})</option><option value="0">Sem validade</option></select>
      <p class="mut" style="font-size:13px">A foto, a unidade, o cargo e a data do batismo vêm do cadastro. Se a pessoa já tem carteirinha, ela é reemitida com o mesmo número.</p>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri">${re ? 'Reemitir' : 'Emitir'}</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>`);
    if (!re) ligarPessoa(sel, false);
    $('scF').onsubmit = ev => { ev.preventDefault(); if (!sel.id) return BS.alerta('Escolha a pessoa na busca.'); const n = +$('scV').value;
      salvarBt(ev.target.querySelector('.pri'), () => rpc('sec_carteira_emitir', { p_membro: sel.id, p_validade: n ? maisAnos(h, n) : null })); };
  }

  // 1.85 · credencial de ministro: criar, editar (mesmo QR) ou reemitir (QR novo)
  function formCred(c, re) {
    const ed = !!c, sel = { id: c ? c.membro_id : null, nome: c ? c.nome : '' }, h = D.hoje || hojeISO();
    const vOp = c && !re ? `<option value="m" selected>Manter (${c.validade ? 'até ' + dBR(c.validade) : 'sem validade'})</option>` : '';
    K.abrirModal(`<h2>${re ? 'Reemitir credencial' : ed ? 'Editar credencial' : 'Nova credencial de ministro'}</h2><form id="scF" class="sc-form">
      ${ed ? `<p class="mut">${esc(c.nome)} · Nº ${pad(c.numero)}.${re ? ' O QR da credencial antiga deixa de valer.' : ' O QR continua o mesmo.'}</p>` : `<label>Pessoa</label>${campoPessoa(sel)}`}
      <div class="sc-2"><div><label for="scFn">Função</label><input id="scFn" maxlength="60" list="scFnL" required value="${esc(c ? c.funcao : '')}" placeholder="Ex.: Pastor"><datalist id="scFnL">${FUNCOES.map(f => `<option value="${f}">`).join('')}</datalist></div>
      <div><label for="scCs">Data da consagração (opcional)</label><input type="date" id="scCs" max="${h}" value="${c && c.consagrado_em ? c.consagrado_em : ''}"></div></div>
      <label for="scV">Validade</label><select id="scV">${vOp}<option value="1">1 ano (até ${dBR(maisAnos(h, 1))})</option><option value="2">2 anos (até ${dBR(maisAnos(h, 2))})</option><option value="0">Sem validade</option></select>
      <p class="mut" style="font-size:13px">A foto e a unidade vêm do cadastro. Cada pessoa tem uma credencial só; se já tiver, ela é atualizada com o mesmo número.</p>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri">${re ? 'Reemitir' : 'Salvar'}</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>`);
    if (!ed) ligarPessoa(sel, false);
    $('scF').onsubmit = ev => { ev.preventDefault(); if (!sel.id) return BS.alerta('Escolha a pessoa na busca.'); const v = $('scV').value;
      const val = v === 'm' ? c.validade : +v ? maisAnos(h, +v) : null;
      salvarBt(ev.target.querySelector('.pri'), () => rpc('sec_credencial_salvar', { p_membro: sel.id, p_funcao: $('scFn').value, p_consagrado: $('scCs').value || null, p_validade: val, p_reemitir: !!re })); };
  }

  window.GID_SEC = { abrir, imprimir, cartao, TIPO };
})();
