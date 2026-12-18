// Gideão 1.76 · Importar membros por planilha (Excel .xlsx ou CSV)
// Baixado só por quem abre a importação (admin.js → abrirImport). O arquivo é lido no navegador;
// o banco (membros_importar, SQL 58) confere tudo de novo: permissão, área, igreja e telefone.
// O leitor de .xlsx é próprio (zip + XML), sem biblioteca de fora.
(() => {
  'use strict';
  const MAX = 5000, LOTE = 500, MAXMB = 10;

  // ---------- leitura do arquivo ----------
  const semAc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  function lerTexto(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
    catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }
  function lerCsv(txt) {
    const l1 = txt.split(/\r?\n/, 1)[0] || '';
    const sep = [';', ',', '\t'].map(s => [s, l1.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const L = []; let row = [], cel = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += ch; continue; }
      if (ch === '"' && cel === '') q = true;
      else if (ch === sep) { row.push(cel); cel = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cel); L.push(row); row = []; cel = ''; if (L.length > MAX + 1) break; }
      else cel += ch;
    }
    if (cel !== '' || row.length) { row.push(cel); L.push(row); }
    return L;
  }

  // zip: diretório central → arquivos pedidos, descompactados com DecompressionStream
  async function abrirZip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf); let fim = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    if (fim < 0) throw new Error('O arquivo não parece um Excel (.xlsx) válido.');
    const n = dv.getUint16(fim + 10, true); let p = dv.getUint32(fim + 16, true); const E = {}, dec = new TextDecoder();
    for (let k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
      const met = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), real = dv.getUint32(p + 24, true),
        nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      E[dec.decode(u8.subarray(p + 46, p + 46 + nl))] = { met, tam, real, lo }; p += 46 + nl + xl + cl;
    }
    return async nome => {
      const e = E[nome]; if (!e) return null;
      if (e.real > 60 * 1024 * 1024) throw new Error('A planilha é grande demais.');
      const ini = e.lo + 30 + dv.getUint16(e.lo + 26, true) + dv.getUint16(e.lo + 28, true), dados = u8.subarray(ini, ini + e.tam);
      if (e.met === 0) return dec.decode(dados);
      if (e.met !== 8) throw new Error('Formato de compressão não aceito.');
      if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não lê Excel. Salve a planilha como CSV ou atualize o navegador.');
      return dec.decode(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    };
  }
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const tags = (no, t) => [...no.getElementsByTagNameNS('*', t)];
  const colN = ref => { let n = 0; for (const c of ref.replace(/[0-9]/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  async function lerXlsx(buf) {
    const ler = await abrirZip(buf);
    let alvo = 'xl/worksheets/sheet1.xml';
    const wb = await ler('xl/workbook.xml'), rels = await ler('xl/_rels/workbook.xml.rels');
    if (wb && rels) {
      const s = tags(xml(wb), 'sheet')[0], id = s && (s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
      const r = id && tags(xml(rels), 'Relationship').find(x => x.getAttribute('Id') === id);
      if (r) { const t = r.getAttribute('Target'); alvo = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
    }
    const ss = await ler('xl/sharedStrings.xml'), S = ss ? tags(xml(ss), 'si').map(si => tags(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [];
    const sh = await ler(alvo); if (!sh) throw new Error('Não achei a primeira aba da planilha.');
    const L = [];
    for (const r of tags(xml(sh), 'row')) {
      if (L.length > MAX + 1) break;
      const lin = [];
      for (const c of tags(r, 'c')) {
        const t = c.getAttribute('t'), v = tags(c, 'v')[0], ref = c.getAttribute('r');
        let val = t === 's' ? (S[+(v && v.textContent)] ?? '') : t === 'inlineStr' ? tags(c, 't').map(x => x.textContent).join('') : (v ? v.textContent : '');
        if (t === 'b') val = val === '1' ? 'VERDADEIRO' : 'FALSO';
        lin[ref ? colN(ref) : lin.length] = val;
      }
      const ri = +r.getAttribute('r'); if (ri > 0) while (L.length < ri - 1) L.push([]);
      L.push(Array.from(lin, x => x ?? ''));
    }
    return L;
  }
  async function lerArquivo(f) {
    if (f.size > MAXMB * 1024 * 1024) throw new Error(`O arquivo passa de ${MAXMB} MB.`);
    const nome = f.name.toLowerCase(), buf = await f.arrayBuffer();
    if (/\.xls$/.test(nome)) throw new Error('Este é o Excel antigo (.xls). Abra no Excel e use "Salvar como" → Pasta de Trabalho do Excel (.xlsx) ou CSV.');
    const L = /\.xlsx$/.test(nome) || new Uint8Array(buf, 0, 2).join() === '80,75' ? await lerXlsx(buf) : lerCsv(lerTexto(buf));
    return L.map(r => r.map(c => String(c ?? '').trim())).filter(r => r.some(c => c));
  }

  // ---------- campos ----------
  const CAMPOS = [
    ['n', 'Nome', /^(nome|nome completo|membro|pessoa)$/],
    ['t', 'WhatsApp', /(whats|telefone|celular|fone|^tel)/],
    ['c', 'Célula', /(celula|grupo|gc|pg)/],
    ['u', 'Unidade', /(unidade|congrega|filial)/],
    ['nasc', 'Nascimento', /(nasc|aniver)/],
    ['s', 'Sexo', /(sexo|genero)/]];
  function nasc(v) {
    v = String(v || '').trim(); if (!v) return {};
    if (/^\d{4}$/.test(v) && +v >= 1900 && +v <= new Date().getFullYear()) return {}; // só o ano: não dá dia e mês
    if (/^\d{4,5}(\.\d+)?$/.test(v) && +v > 60 && +v < 80000) { const d = new Date(Math.round((+v - 25569) * 864e5)); return { d: d.getUTCDate(), m: d.getUTCMonth() + 1, a: d.getUTCFullYear() }; }
    let x = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (x) return { d: +x[3], m: +x[2], a: +x[1] };
    x = v.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?/); if (!x) return { erro: 1 };
    let a = x[3] ? +x[3] : null; if (a !== null && a < 100) a += a > new Date().getFullYear() % 100 ? 1900 : 2000;
    return { d: +x[1], m: +x[2], a };
  }
  const sexo = v => { const s = semAc(v); return /^(m|masc|masculino|h|homem)$/.test(s) ? 'M' : /^(f|fem|feminino|mulher)$/.test(s) ? 'F' : ''; };
  const chaveCel = s => semAc(s).replace(/^(celula|grupo|gc|pg)\s+/, '');

  const ST = {
    novo: ['Novos', 'ok', 'Vai ser cadastrado'], completa: ['Completar', 'az', 'Já existe: preenche só o que está vazio'],
    igual: ['Já cadastrados', '', 'Já existe e não há nada novo'], repetido: ['Repetidos', 'am', 'Aparece mais de uma vez na planilha'],
    outra: ['Outra igreja', 'vm', 'Este WhatsApp já é usado em outra igreja'], fora: ['Fora da sua área', 'am', 'A pessoa é de outra unidade'],
    sem_nome: ['Sem nome', 'vm', 'A linha não tem nome'], celula: ['Célula inválida', 'vm', 'Célula fora da sua área'], unidade: ['Unidade inválida', 'vm', 'Unidade fora da sua área']};
  const OBS = { tel: 'WhatsApp inválido: entra sem WhatsApp', data: 'Data de nascimento inválida: fica em branco', nome: 'Achado pelo nome' };
  const ENTRA = ['novo', 'completa'];

  function abrir(K) {
    const { sb, esc, abrirModal, fecharModal } = K;
    const S = { passo: 1, nomeArq: '', L: [], titulo: true, map: {}, cels: [], celMap: {}, uniMap: {}, prev: null, filtro: '' };
    const $ = id => document.getElementById(id);
    const unids = (K.unidades || []).filter(u => u.ativo !== false);
    const usaUni = K.multi && unids.length > 1;
    const campos = CAMPOS.filter(c => c[0] !== 'u' || usaUni);
    const passos = ['Arquivo', 'Colunas', 'Conferir', 'Importar'];
    const topo = () => `<div class="imp-w"><div class="imp-hd"><span class="imp-ic"><span class="tt-ic" data-i="download"></span></span><div><h2>Importar membros</h2><p class="mut">${S.nomeArq ? esc(S.nomeArq) : 'Planilha do Excel ou CSV'}</p></div></div>
      <ol class="imp-pas">${passos.map((p, i) => `<li class="${i + 1 < S.passo ? 'ok' : i + 1 === S.passo ? 'at' : ''}"><b>${i + 1 < S.passo ? '✓' : i + 1}</b><span>${p}</span></li>`).join('')}</ol>`;
    const tela = h => { abrirModal(topo() + h + '</div>'); };

    // ---------- 1. arquivo ----------
    function passo1(erro) {
      S.passo = 1;
      tela(`<label class="imp-drop" id="impDrop" for="impArq"><span class="tt-ic" data-i="file"></span><b>Escolha a planilha</b><span class="mut">ou arraste o arquivo para cá · Excel (.xlsx) ou CSV · até ${MAX.toLocaleString('pt-BR')} pessoas</span>
          <input type="file" id="impArq" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"></label>
        ${erro ? `<p class="erro">${esc(erro)}</p>` : ''}
        <div class="imp-dica"><b>Como deve estar a planilha</b><ul><li>Uma pessoa por linha, com o título das colunas na primeira linha.</li>
          <li>Só o <b>nome</b> é obrigatório. Ajuda ter: WhatsApp com DDD, célula${usaUni ? ', unidade' : ''}, nascimento (dd/mm/aaaa) e sexo.</li>
          <li>Quem já está no sistema não é duplicado nem alterado: o sistema só preenche o que estiver vazio.</li></ul>
          <button type="button" class="btn peq" id="impModelo"><span class="tt-ic" data-i="download"></span> Baixar planilha modelo</button></div>
        <div class="linha-acoes imp-pe"><button class="btn" data-fechar>Cancelar</button></div>`);
      const pega = async f => {
        if (!f) return; S.nomeArq = f.name; $('impDrop').classList.add('lendo'); $('impDrop').querySelector('b').textContent = 'Lendo a planilha…';
        try {
          const L = await lerArquivo(f);
          if (L.length < 1) throw new Error('A planilha está vazia.');
          if (L.length > MAX + 1) throw new Error(`A planilha tem mais de ${MAX.toLocaleString('pt-BR')} linhas. Divida em partes.`);
          S.L = L; S.map = {}; S.prev = null;
          const cab = L[0].map(semAc); S.titulo = cab.some(c => campos.some(([, , re]) => re.test(c)));
          if (S.titulo) campos.forEach(([k, , re]) => { const i = cab.findIndex((c, j) => re.test(c) && !Object.values(S.map).includes(j)); if (i >= 0) S.map[k] = i; });
          passo2();
        } catch (e) { S.nomeArq = ''; passo1(e.message || 'Não foi possível ler o arquivo.'); }
      };
      $('impArq').onchange = e => pega(e.target.files[0]);
      const d = $('impDrop');
      d.ondragover = e => { e.preventDefault(); d.classList.add('sobre'); };
      d.ondragleave = () => d.classList.remove('sobre');
      d.ondrop = e => { e.preventDefault(); d.classList.remove('sobre'); pega(e.dataTransfer.files[0]); };
      $('impModelo').onclick = () => {
        const cab = ['Nome', 'WhatsApp', 'Célula', ...(usaUni ? ['Unidade'] : []), 'Nascimento', 'Sexo'];
        const ex = ['Maria da Silva', '(21) 99999-0000', 'Betel', ...(usaUni ? ['Sede'] : []), '15/03/1985', 'F'];
        const csv = [cab, ex].map(r => r.map(c => `"${c}"`).join(';')).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'modelo_membros.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
    }

    // ---------- 2. colunas ----------
    const dados = () => S.titulo ? S.L.slice(1) : S.L;
    function passo2(erro) {
      S.passo = 2;
      const nCol = Math.max(...S.L.slice(0, 50).map(r => r.length)), cab = S.L[0], ex = dados().slice(0, 3);
      const nomeCol = j => S.titulo && cab[j] ? cab[j] : 'Coluna ' + String.fromCharCode(65 + (j % 26)) + (j >= 26 ? Math.floor(j / 26) : '');
      const amostra = j => ex.map(r => r[j]).filter(Boolean).slice(0, 2).join(' · ');
      tela(`<p class="mut imp-p">${dados().length.toLocaleString('pt-BR')} linha(s) encontradas. Confira de qual coluna vem cada informação.</p>
        <label class="imp-chk"><input type="checkbox" id="impTit" ${S.titulo ? 'checked' : ''}> A primeira linha é o título das colunas</label>
        <div class="imp-map">${campos.map(([k, t]) => `<div class="imp-mi ${S.map[k] !== undefined ? 'ok' : ''}"><label for="impM_${k}">${t}${k === 'n' ? ' <em>obrigatório</em>' : ''}</label>
          <select id="impM_${k}" data-k="${k}"><option value="">— não tem —</option>${Array.from({ length: nCol }, (_, j) => `<option value="${j}" ${S.map[k] === j ? 'selected' : ''}>${esc(nomeCol(j))}</option>`).join('')}</select>
          <small class="mut">${S.map[k] !== undefined ? esc(amostra(S.map[k]) || '(vazio nas primeiras linhas)') : '&nbsp;'}</small></div>`).join('')}</div>
        ${erro ? `<p class="erro">${esc(erro)}</p>` : ''}
        <div class="linha-acoes imp-pe"><button class="btn" id="impVolta">Voltar</button><button class="btn pri" id="impSeg">Continuar</button></div>`);
      $('impTit').onchange = e => { S.titulo = e.target.checked; passo2(); };
      document.querySelectorAll('.imp-map select').forEach(s => s.onchange = () => { const k = s.dataset.k; if (s.value === '') delete S.map[k]; else S.map[k] = +s.value; passo2(); });
      $('impVolta').onclick = () => { S.nomeArq = ''; passo1(); };
      $('impSeg').onclick = async () => { if (S.map.n === undefined) return passo2('Escolha a coluna do nome.'); await prepararCelulas(); passo3(); };
    }

    // ---------- 3. conferir ----------
    async function prepararCelulas() {
      if (!S.cels.length && S.map.c !== undefined) { const { data } = await sb.from('celulas').select('id,nome,unidade_id').eq('ativo', true).order('nome'); S.cels = data || []; }
      Object.values(S.celMap).forEach(x => x.n = 0); Object.values(S.uniMap).forEach(x => x.n = 0);
      const auto = (lista, txt, chave) => { const k = chave(txt); const a = lista.filter(x => chave(x.nome) === k); return a.length === 1 ? a[0].id : ''; };
      for (const r of dados()) {
        const c = S.map.c !== undefined ? (r[S.map.c] || '').trim() : '', u = S.map.u !== undefined ? (r[S.map.u] || '').trim() : '';
        if (c && !(chaveCel(c) in S.celMap)) S.celMap[chaveCel(c)] = { txt: c, id: auto(S.cels, c, chaveCel), n: 0 };
        if (u && !(semAc(u) in S.uniMap)) S.uniMap[semAc(u)] = { txt: u, id: auto(unids, u, semAc), n: 0 };
        if (c) S.celMap[chaveCel(c)].n++; if (u) S.uniMap[semAc(u)].n++;
      }
    }
    function montar() {
      return dados().map(r => {
        const g = k => S.map[k] !== undefined ? (r[S.map[k]] || '').trim() : '';
        const o = { n: g('n'), t: g('t') }, nd = nasc(g('nasc'));
        if (nd.d) { o.d = String(nd.d); o.m = String(nd.m); if (nd.a) o.a = String(nd.a); }
        const s = sexo(g('s')); if (s) o.s = s;
        const c = g('c'), u = g('u');
        if (c && S.celMap[chaveCel(c)] && S.celMap[chaveCel(c)].id) o.c = S.celMap[chaveCel(c)].id;
        if (!o.c && u && S.uniMap[semAc(u)] && S.uniMap[semAc(u)].id) o.u = S.uniMap[semAc(u)].id;
        return o;
      });
    }
    async function passo3() {
      S.passo = 3; S.prev = null;
      tela(`<div id="impConf">${BS.esq('lista')}</div>`);
      const linhas = montar();
      const { data, error } = await sb.rpc('membros_importar', { p_linhas: linhas, p_gravar: false });
      if (!$('impConf')) return;
      if (error) { $('impConf').innerHTML = `<p class="erro">${esc(/membros_importar|function/i.test(error.message) ? 'Rode o arquivo supabase/58_importar_implantacao.sql no Supabase.' : BS.erroTx ? BS.erroTx(error.message) : error.message)}</p><div class="linha-acoes imp-pe"><button class="btn" id="impVolta">Voltar</button></div>`; $('impVolta').onclick = () => passo2(); return; }
      S.prev = { linhas, res: data.linhas, tot: data.total || {} };
      pintar3();
    }
    function pintar3() {
      const { linhas, res, tot } = S.prev, entram = ENTRA.reduce((s, k) => s + (tot[k] || 0), 0), Dl = dados();
      const semCel = Object.values(S.celMap).filter(x => !x.id && x.n), semUni = Object.values(S.uniMap).filter(x => !x.id && x.n);
      const sel = (lista, mapa, pref) => lista.map(x => `<div class="imp-li"><span><b>${esc(x.txt)}</b><small class="mut">${x.n} pessoa(s)</small></span>
        <select data-${pref}="${esc(pref === 'mc' ? chaveCel(x.txt) : semAc(x.txt))}"><option value="">Sem ${pref === 'mc' ? 'célula' : 'unidade (vai para a sede)'}</option>${mapa.map(c => `<option value="${c.id}" ${x.id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>`).join('');
      const obsN = res.filter(r => (r.o || []).includes('tel')).length;
      const vis = res.filter(r => !S.filtro || r.st === S.filtro).slice(0, 300);
      $('impConf').innerHTML = `
        <div class="imp-res">${Object.entries(ST).filter(([k]) => tot[k]).map(([k, [t, cor]]) => `<button type="button" class="imp-kpi ${cor} ${S.filtro === k ? 'at' : ''}" data-f="${k}"><b>${tot[k].toLocaleString('pt-BR')}</b><span>${t}</span></button>`).join('')}</div>
        ${obsN ? `<p class="imp-av"><span class="tt-ic" data-i="alert"></span> ${obsN} com WhatsApp inválido: entram sem WhatsApp e sem convite. Dá para colocar o número depois, editando o cadastro.</p>` : ''}
        ${semCel.length || semUni.length ? `<div class="imp-sec"><h3>${semCel.length + semUni.length} nome(s) que o sistema não reconheceu</h3><p class="mut">Escolha a certa para cada um ou deixe em branco.</p>${sel(semCel, S.cels, 'mc')}${sel(semUni, unids, 'mu')}</div>` : ''}
        <div class="imp-sec"><h3>${S.filtro ? esc(ST[S.filtro][0]) + ': ' + esc(ST[S.filtro][2].toLowerCase()) : 'Prévia'}${S.filtro ? ' <button type="button" class="btn peq" data-f="">Ver todos</button>' : ''}</h3>
          <div class="imp-tab"><table><thead><tr><th>#</th><th>Nome</th><th>WhatsApp</th>${S.map.c !== undefined ? '<th>Célula</th>' : ''}<th>Situação</th></tr></thead><tbody>
          ${vis.map(r => { const o = linhas[r.i - 1], raw = Dl[r.i - 1], st = ST[r.st] || [r.st, ''];
            return `<tr><td class="mut">${r.i + (S.titulo ? 1 : 0)}</td><td>${esc(o.n || '—')}</td><td>${esc(o.t || '')}</td>${S.map.c !== undefined ? `<td>${esc(raw[S.map.c] || '')}${raw[S.map.c] && !o.c ? ' <small class="mut">(sem célula)</small>' : ''}</td>` : ''}
              <td><span class="imp-pill ${st[1]}">${esc(st[0])}</span>${(r.o || []).map(x => `<small class="imp-obs">${esc(OBS[x] || x)}</small>`).join('')}</td></tr>`; }).join('')}
          </tbody></table>${res.filter(r => !S.filtro || r.st === S.filtro).length > 300 ? '<p class="mut imp-p">Mostrando as 300 primeiras.</p>' : ''}</div></div>
        <div class="linha-acoes imp-pe"><button class="btn" id="impVolta">Voltar</button><button class="btn pri" id="impGo" ${entram ? '' : 'disabled'}>${entram ? `Importar ${entram.toLocaleString('pt-BR')} pessoa(s)` : 'Nada para importar'}</button></div>`;
      document.querySelectorAll('#impConf [data-f]').forEach(b => b.onclick = () => { S.filtro = b.dataset.f === S.filtro ? '' : b.dataset.f; pintar3(); });
      document.querySelectorAll('#impConf [data-mc]').forEach(s => s.onchange = () => { S.celMap[s.dataset.mc].id = s.value; passo3(); });
      document.querySelectorAll('#impConf [data-mu]').forEach(s => s.onchange = () => { S.uniMap[s.dataset.mu].id = s.value; passo3(); });
      $('impVolta').onclick = () => passo2();
      $('impGo').onclick = () => passo4();
    }

    // ---------- 4. importar (lotes de 500, cada um tudo ou nada) ----------
    async function passo4() {
      const { linhas, tot } = S.prev, total = linhas.length, entram = ENTRA.reduce((s, k) => s + (tot[k] || 0), 0);
      if (!await BS.confirmar(`Importar ${entram.toLocaleString('pt-BR')} pessoa(s)?`, { p: `${(tot.novo || 0).toLocaleString('pt-BR')} novo(s) e ${(tot.completa || 0).toLocaleString('pt-BR')} para completar. Ninguém recebe aviso agora: os convites você envia depois.`, sim: 'Importar', ic: 'userplus' })) return pintar3();
      S.passo = 4;
      tela(`<div class="imp-prog"><div class="imp-bar"><i id="impBar"></i></div><p id="impTx" class="mut">Importando…</p></div>`);
      const soma = {}; let feitas = 0, erro = null;
      for (let i = 0; i < total; i += LOTE) {
        const { data, error } = await sb.rpc('membros_importar', { p_linhas: linhas.slice(i, i + LOTE), p_gravar: true });
        if (error) { erro = { de: i + 1, ate: Math.min(i + LOTE, total), msg: BS.erroTx ? BS.erroTx(error.message) : error.message }; break; }
        Object.entries(data.total || {}).forEach(([k, v]) => soma[k] = (soma[k] || 0) + v);
        feitas = Math.min(i + LOTE, total);
        if ($('impBar')) { $('impBar').style.width = Math.round(feitas * 100 / total) + '%'; $('impTx').textContent = `${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} linhas`; }
      }
      K.depois && K.depois();
      const n = soma.novo || 0, c = soma.completa || 0;
      tela(`<div class="imp-fim ${erro ? 'erro' : ''}"><span class="imp-ok"><span class="tt-ic" data-i="${erro ? 'alert' : 'check'}"></span></span>
          <h3>${erro ? 'A importação parou no meio' : 'Importação concluída'}</h3>
          <p>${n.toLocaleString('pt-BR')} pessoa(s) cadastrada(s)${c ? ` e ${c.toLocaleString('pt-BR')} completada(s)` : ''}.</p>
          ${erro ? `<p class="erro">Linhas ${erro.de} a ${erro.ate}: ${esc(erro.msg)}<br>Nada desse lote nem dos seguintes foi gravado. Corrija e importe a mesma planilha de novo: quem já entrou aparece como "Já cadastrado" e não duplica.</p>` : ''}
          ${n ? '<p class="mut">Próximo passo: mandar o convite pelo WhatsApp para quem tem número. A pessoa abre o link e só cria a senha.</p>' : ''}</div>
        <div class="linha-acoes imp-pe">${n && K.irConvites ? '<button class="btn pri" id="impConv">Ver convites para enviar</button>' : ''}<button class="btn" data-fechar>Fechar</button></div>`);
      if ($('impConv')) $('impConv').onclick = () => { fecharModal(); K.irConvites(); };
    }

    passo1();
  }

  window.GID_IMP = { abrir };
})();
