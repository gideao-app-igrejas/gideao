// 1.72 · Minhas contribuições: controle pessoal de cada membro (SQL 54). Só a própria pessoa lê e grava.
// Aberto pelo app.js na rota #contribuicoes: GID_CONTRIB.abrir(app, { sb, esc, nome })
(function () {
  const $ = id => document.getElementById(id);
  const P = { volta: 'M15 18l-6-6 6-6', frente: 'M9 6l6 6-6 6', mais: 'M12 5v14M5 12h14', olho: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', olhoN: 'M3 3l18 18M10 5.2A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.7M6.5 6.6A17 17 0 0 0 2 12s4 7 10 7a9.5 9.5 0 0 0 4.5-1.2',
    cad: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V7a4 4 0 0 1 8 0v4', ent: 'M12 4v12M7 11l5 5 5-5M5 20h14', diz: 'M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11z', of: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9S8 9 8 6.5 12 6 12 9zM12 9s4 0 4-2.5S12 6 12 9z',
    mis: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', ok: 'M5 12.5l4.5 4.5L19 7.5', cop: 'M9 9h11v11H9zM5 15H4V4h11v1', sino: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4', x: 'M6 6l12 12M18 6L6 18', lap: 'M4 20l1-4L16 5l3 3L8 19z', pau: 'M9 5v14M15 5v14', play: 'M7 5l12 7-12 7z', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', imp: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z', igr: 'M12 3v5M10 5h4M12 8l7 5v8H5v-8zM10 21v-5h4v5' };
  const ic = n => `<svg class="mc-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const LEMB = { 0: 'Na hora', 30: '30 min antes', 60: '1 hora antes', 120: '2 horas antes', 1440: 'No dia anterior' };
  const ICT = { 'Dízimo': 'diz', 'Oferta': 'of', 'Missões': 'mis', 'Campanha': 'of' };
  const p2 = n => String(n).padStart(2, '0'), iso = (a, m, d) => `${a}-${p2(m + 1)}-${p2(d)}`, dBR = d => d.slice(8, 10) + '/' + d.slice(5, 7), dBRa = d => dBR(d) + '/' + d.slice(0, 4);
  const som = (l, f) => l.reduce((a, x) => a + f(x), 0), dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5, ultDia = (a, m) => new Date(a, m + 1, 0).getDate();
  const real = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const cent = s => +String(s || '').replace(/\D/g, '') || 0, txt = c => c ? (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';

  let sb, esc, box, nome, cache = {}, ano, mes, hoje, aba = 'mes', oculto = false, D = null, tAv = null, ocupado = false;
  const rota = () => /^#(contribuicoes|dizimos)$/.test(location.hash);
  const brl = c => oculto ? 'R$ ••••' : real(c);
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const X = () => cache[ano], noMes = d => d.slice(0, 7) === `${ano}-${p2(mes + 1)}`, mesAtual = () => hoje.slice(0, 7) === `${ano}-${p2(mes + 1)}`;

  async function abrir(app, k) {
    sb = k.sb; esc = k.esc; nome = k.nome; box = app; cache = {}; aba = 'mes'; ano = mes = null;
    try { oculto = localStorage.getItem('bs-ct-oculto') === '1'; } catch (e) {}
    box.innerHTML = `<div class="mc">${cab(true)}${BS.esq('lista')}</div>`;
    await ler();
  }
  async function ler(a) {
    try {
      const r = await rpc('contrib_dados', { p_ano: a || ano || null });
      hoje = r.hoje; cache[r.ano] = r; casar(r);
      if (ano == null) { ano = r.ano; mes = +hoje.slice(5, 7) - 1; } else if (a) ano = a;
      if (rota()) pintar(); return true;
    } catch (e) {
      if (!rota()) return false;
      if (X()) { avisar(navigator.onLine === false ? 'Sem internet. Tente de novo quando voltar.' : 'Não foi possível atualizar: ' + e.message); return false; }
      box.innerHTML = `<div class="mc">${cab(true)}<div class="mc-cx mc-vz"><h2>${navigator.onLine === false ? 'Sem internet' : 'Não foi possível abrir agora'}</h2><p>${/contrib_dados|schema cache/i.test(e.message) ? 'Esta tela ainda não foi liberada na sua igreja.' : 'Confira a conexão e tente de novo.'}</p><button type="button" class="mc-bt" id="mcDn">Tentar de novo</button></div></div>`;
      $('mcDn').onclick = () => ler(); return false;
    }
  }
  // grava e recarrega o ano; um toque de cada vez
  async function grava(f, a, msg, desf) {
    if (ocupado) return false; ocupado = true;
    try { const r = await rpc(f, a); const outros = cache[ano]; cache = { [ano]: outros }; await ler(); if (msg) avisar(msg, desf); return r === null || r === undefined || r === '' ? true : r; }
    catch (e) { avisar(navigator.onLine === false ? 'Sem internet. Nada foi salvo.' : e.message); return false; } finally { ocupado = false; }
  }

  // registros da tesouraria × os meus: ligado, pergunta (parece a mesma entrega) ou entra sozinho no controle
  function casar(r) {
    const usados = new Set(); r.perg = []; r.auto = [];
    r.entregas.forEach(g => { g.ig = g.ref ? r.igreja.find(i => i.k === g.ref) || null : null; });
    const ligados = new Set(r.entregas.filter(g => g.ig).map(g => g.ref));
    for (const i of r.igreja) {
      if (ligados.has(i.k)) continue;
      const c = i.outra ? null : r.entregas.filter(g => !g.ref && !usados.has(g.id) && g.t === i.t && (g.v === i.v ? dias(g.d, i.d) <= 10 : dias(g.d, i.d) <= 3)).sort((a, b) => (a.v !== i.v) - (b.v !== i.v) || dias(a.d, i.d) - dias(b.d, i.d))[0];
      if (c) { usados.add(c.id); r.perg.push({ i, g: c }); } else r.auto.push({ d: i.d, t: i.t, v: i.v, k: i.k, so: true, outra: i.outra });
    }
  }
  const base = e => X().config.base === 'bru' && e.bru ? e.bru : e.liq, dizDe = v => Math.round(v * X().config.pct / 100);
  const ocsMes = p => { const o = p.ocs.filter(x => noMes(x.d)), un = p.modo === 'mes' && o.length ? Math.floor(p.v / o.length) : p.v; return o.map((x, i) => ({ ...x, v: p.modo === 'mes' && i === o.length - 1 ? p.v - un * (o.length - 1) : un })); };
  const valOc = (p, x) => { const o = p.ocs.filter(y => y.d.slice(0, 7) === x.d.slice(0, 7)); return p.modo === 'mes' ? Math.floor(p.v / o.length) : p.v; };
  const entOc = (p, x) => X().entregas.find(g => g.pr === p.id && g.oc === x.oc);
  const passou = x => x.d < hoje || (x.d === hoje && x.h <= new Date().toTimeString().slice(0, 5));
  function calc(m) {
    const k = `${ano}-${p2(m + 1)}`, r = X(), e = r.entradas.filter(x => x.d.startsWith(k)), g = r.entregas.concat(r.auto).filter(x => x.d.startsWith(k));
    const b = som(e, base), dz = dizDe(b), ent = som(g.filter(x => x.t === 'Dízimo'), x => x.v), of = som(g, x => x.v) - ent;
    return { e, g, b, dz, ent, of, prog: hoje.startsWith(k) ? som(r.progs, p => som(ocsMes(p), o => o.v)) : 0, falta: Math.max(0, dz - ent) };
  }

  function avisar(t, desf) {
    let a = $('mcAv'); if (!a) { a = document.createElement('div'); a.id = 'mcAv'; a.className = 'mc-av'; a.setAttribute('role', 'status'); }
    (D && D.open ? D : document.body).appendChild(a);
    a.innerHTML = `<span>${esc(t)}</span>${desf ? '<button type="button">Desfazer</button>' : ''}`;
    if (desf) a.querySelector('button').onclick = () => { a.classList.remove('on'); desf(); };
    requestAnimationFrame(() => a.classList.add('on')); clearTimeout(tAv); tAv = setTimeout(() => a.classList.remove('on'), 5000);
  }

  const cab = so => `<div class="mc-cab"><a class="voltar mc-bt mc-ico" href="#inicio" aria-label="Voltar">${ic('volta')}</a><div class="mc-t"><h1>Minhas contribuições</h1><p>${ic('cad')}Só você vê esta tela</p></div>${so ? '' : `
    <button type="button" class="mc-bt mc-ico" id="mcOlho" aria-label="${oculto ? 'Mostrar' : 'Esconder'} valores" title="${oculto ? 'Mostrar' : 'Esconder'} valores">${ic(oculto ? 'olhoN' : 'olho')}</button>
    ${aba === 'mes' || aba === 'ano' ? `<div class="mc-mes"><button type="button" id="mcMa" aria-label="Anterior">${ic('volta')}</button><b>${aba === 'mes' ? MES[mes] + ' ' : ''}${ano}</b><button type="button" id="mcMp" aria-label="Próximo" ${aba === 'mes' ? (mesAtual() ? 'disabled' : '') : ano >= +hoje.slice(0, 4) ? 'disabled' : ''}>${ic('frente')}</button></div>` : ''}
    <button type="button" class="mc-bt pri mc-desk" data-f="">${ic('mais')}Registrar</button>`}</div>`;

  function pintar() {
    const C = calc(mes), r = X(), nm = MES[mes], vazio = !r.entradas.length && !r.entregas.length && !r.igreja.length && !r.progs.length;
    let h = cab() + `<div class="mc-abas" role="tablist">${[['mes', 'Lançamentos'], ['pro', 'Programadas'], ['ano', 'Meu ano'], ['aju', 'Ajustes']].map(([k, t]) => `<button type="button" role="tab" data-mab="${k}" aria-selected="${aba === k}">${t}</button>`).join('')}</div>`;
    if (aba === 'mes' && vazio && mesAtual()) h += `<section class="mc-hero um"><div><div class="mc-rot">Comece por aqui</div><div class="mc-gr peq">Quanto você recebeu em ${nm}?</div><p class="mc-cta">Registre a entrada e o app calcula o dízimo. Depois, marque o que for entregando e programe as ofertas dos cultos.</p><div class="mc-ac"><button type="button" class="mc-bt b" data-f="r">${ic('ent')}Registrar o que recebi</button><button type="button" class="mc-bt" data-mab="pro">${ic('sino')}Programar uma oferta</button></div></div></section>`;
    else if (aba === 'mes') {
      const pc = C.dz ? Math.min(100, C.ent / C.dz * 100) : 0;
      h += `<section class="mc-hero"><div><div class="mc-rot">${!C.b ? 'Dízimo entregue em ' + nm : C.falta ? 'Falta entregar do dízimo de ' + nm : 'Dízimo de ' + nm + ' completo'}</div><div class="mc-gr">${brl(C.falta || C.ent)}</div>
        <p class="mc-cta">${C.b ? `<b>${String(r.config.pct).replace('.', ',')}% de ${brl(C.b)}</b> dá ${brl(C.dz)}. Você já entregou <b>${brl(C.ent)}</b>.` : 'Registre o que recebeu para o app calcular o dízimo do mês.'}</p>${C.b ? `<div class="mc-bar" role="progressbar" aria-valuenow="${Math.round(pc)}" aria-valuemin="0" aria-valuemax="100" aria-label="Dízimo entregue"><i style="width:${pc}%"></i></div>` : ''}
        <div class="mc-ac">${!C.b ? `<button type="button" class="mc-bt b" data-f="r">${ic('ent')}Registrar o que recebi</button>` : C.falta ? `<button type="button" class="mc-bt b" data-f="g">${ic('ok')}Registrar entrega</button>` : ''}${r.pix ? `<button type="button" class="mc-bt" id="mcPix">${ic('cop')}PIX da igreja</button>` : ''}</div></div>
        <dl><div><dt>Recebi</dt><dd>${brl(som(C.e, x => x.liq))}</dd></div><div><dt>Dízimo entregue</dt><dd>${brl(C.ent)}</dd></div><div><dt>Ofertas entregues</dt><dd>${brl(C.of)}${C.prog ? ` <span>de ${brl(C.prog)}</span>` : ''}</dd></div><div><dt>Total do mês</dt><dd>${brl(C.ent + C.of)}</dd></div></dl></section>`;
      const prg = {}; if (mesAtual()) r.progs.forEach(p => ocsMes(p).forEach(o => { if (!entOc(p, o) && !o.nao) prg[o.d] = 1; }));
      h += `<section class="mc-linha"><div class="mc-sup"><h2>O mês dia a dia</h2><span><i class="mc-pt r"></i>Recebi</span><span><i class="mc-pt d"></i>Dízimo</span><span><i class="mc-pt o"></i>Oferta</span><span><i class="mc-pt c"></i>Programada</span></div><div class="mc-dias">`;
      for (let d = 1; d <= ultDia(ano, mes); d++) { const k = iso(ano, mes, d), w = new Date(ano, mes, d).getDay(), g = C.g.filter(x => x.d === k);
        h += `<button type="button" data-dia="${k}" class="${w ? '' : 'dom'}${k === hoje ? ' hj' : ''}" ${k > hoje ? 'disabled' : ''} aria-label="Registrar no dia ${d}"><small>${SEM[w]}</small><b>${d}</b><span>${C.e.some(x => x.d === k) ? '<i class="mc-pt r"></i>' : ''}${g.some(x => x.t === 'Dízimo') ? '<i class="mc-pt d"></i>' : ''}${g.some(x => x.t !== 'Dízimo') ? '<i class="mc-pt o"></i>' : ''}${prg[k] ? '<i class="mc-pt c"></i>' : ''}</span></button>`; }
      h += '</div></section>';
    }
    h += `<section class="mc-cp">${{ mes: tMes, pro: tPro, ano: tAno, aju: tAju }[aba](C)}</section>${aba === 'mes' ? `<button type="button" class="mc-bt pri mc-mob" data-f="">${ic('mais')}Registrar</button>` : ''}`;
    const dv = box.querySelector('.mc-dias'), sx = dv && dv.dataset.m === ano + '-' + mes ? dv.scrollLeft : null;
    box.innerHTML = `<div class="mc">${h}</div>`;
    const n = box.querySelector('.mc-dias'); if (n) { n.dataset.m = ano + '-' + mes; const j = n.querySelector('.hj'); n.scrollLeft = sx != null ? sx : j ? j.offsetLeft - n.offsetLeft - n.clientWidth / 2 : 0; }
    ligar();
  }

  const bOc = (p, x) => `<button type="button" class="mc-bt p pri" data-sim="${p.id}" data-oc="${esc(x.oc)}">Entreguei</button><button type="button" class="mc-bt p" data-out="${p.id}" data-oc="${esc(x.oc)}">Outro valor</button><button type="button" class="mc-bt p" data-nao="${p.id}" data-oc="${esc(x.oc)}">Não deu</button>`;
  // entrada que se repete: pergunta a partir do mesmo dia do mês anterior
  function fixas() {
    if (!mesAtual()) return []; const am = mes ? `${ano}-${p2(mes)}` : `${ano - 1}-12`, vis = new Set();
    return X().entradas.filter(x => x.fixo && x.d.startsWith(am) && !vis.has(x.n) && vis.add(x.n) && !X().entradas.some(y => noMes(y.d) && y.n === x.n))
      .map(x => ({ ...x, novo: iso(ano, mes, Math.min(+x.d.slice(8, 10), ultDia(ano, mes))) })).filter(x => x.novo <= hoje);
  }
  function perguntas() {
    let h = ''; const r = X();
    fixas().forEach((x, n) => h += `<div>${ic('ent')}<p><b>Todo mês:</b> você recebeu ${esc(x.n)} de <b>${brl(x.liq)}</b> em ${dBR(x.novo)}?</p><span><button type="button" class="mc-bt p pri" data-fs="${n}">Recebi</button><button type="button" class="mc-bt p" data-fo="${n}">Outro valor</button><button type="button" class="mc-bt p" data-fn="${n}">Não recebo mais</button></span></div>`);
    r.perg.forEach(({ i, g }, n) => { if (!noMes(i.d) && !noMes(g.d)) return;
      h += `<div>${ic('igr')}<p>A igreja registrou <b>${brl(i.v)}</b> (${esc(i.n)}) no seu nome em ${dBR(i.d)}. É a entrega de ${brl(g.v)} que você lançou em ${dBR(g.d)}?</p><span><button type="button" class="mc-bt p pri" data-igs="${n}">É a mesma</button><button type="button" class="mc-bt p" data-ign="${n}">É outra</button></span></div>`; });
    if (mesAtual()) r.progs.forEach(p => p.ocs.filter(x => passou(x) && !x.nao && !entOc(p, x)).forEach(x => h += `<div>${ic('sino')}<p><b>Seu lembrete:</b> você programou ${brl(valOc(p, x))} (${p.t.toLowerCase()}) para ${esc(x.n)} de ${dBR(x.d)}. Já entregou?</p><span>${bOc(p, x)}</span></div>`));
    return h ? `<div class="mc-resp">${h}</div>` : '';
  }
  function tMes(C) {
    const vz = (t, p, k, b) => `<div class="mc-vz"><h3>${t}</h3><p>${p}</p><button type="button" class="mc-bt p" data-f="${k}">${b}</button></div>`;
    const e = C.e.map(x => `<button type="button" class="mc-it" data-er="${x.id}"><span class="mc-q r">${ic('ent')}</span><span class="mc-x"><b>${esc(x.n)}</b><small>${dBR(x.d)}${x.fixo ? ' · todo mês' : ''}</small></span><span class="mc-v">${brl(x.liq)}<small>dízimo ${brl(dizDe(base(x)))}</small></span></button>`).join('');
    const g = C.g.sort((a, b) => b.d.localeCompare(a.d)).map(x => x.so
      ? `<button type="button" class="mc-it" data-igv="${esc(x.k)}"><span class="mc-q">${ic(ICT[x.t])}</span><span class="mc-x"><b>${x.t}</b><small>${dBR(x.d)}</small></span><span class="mc-v">${brl(x.v)}<small class="ok">${ic('ok')}Igreja registrou</small></span></button>`
      : `<button type="button" class="mc-it" data-eg="${x.id}"><span class="mc-q">${ic(ICT[x.t])}</span><span class="mc-x"><b>${x.t}</b><small>${dBR(x.d)} · ${x.f}</small></span><span class="mc-v">${brl(x.v)}${x.ig ? `<small class="ok">${ic('ok')}Igreja registrou${x.ig.v !== x.v ? ' ' + brl(x.ig.v) : ''}</small>` : ''}</span></button>`).join('');
    return perguntas() + `<div class="mc-duas"><div class="mc-cx"><div class="mc-cxh"><h2>O que recebi</h2><b>${brl(som(C.e, x => x.liq))}</b></div>${e || vz('Nada registrado', 'Salário, trabalho extra, venda: o dízimo é calculado na hora.', 'r', 'Registrar entrada')}</div>
      <div class="mc-cx"><div class="mc-cxh"><h2>O que entreguei</h2><b>${brl(C.ent + C.of)}</b></div>${g || vz('Nenhuma entrega', 'Dízimo, oferta, missões ou campanha.', 'g', 'Registrar entrega')}</div></div>`;
  }
  function tPro() {
    const r = X(), nota = `<p class="mc-nota">${ic('cad')}Só você vê. A igreja não recebe esta informação.</p>`;
    if (!r.progs.length) return `<div class="mc-cx mc-vz"><h2>Programe as ofertas dos cultos</h2><p>Você escolhe o valor e os cultos. O app soma o mês e avisa você antes de cada um.</p>${r.cultos.length ? `<button type="button" class="mc-bt pri" data-np>${ic('mais')}Programar oferta</button>` : '<p>A igreja ainda não colocou os cultos na Agenda.</p>'}</div>${nota}`;
    return nota + r.progs.map(p => { const o = ocsMes(p);
      const cs = p.c.map(c => { const x = r.cultos.find(y => y.a === c.a && String(y.d) === String(c.d) && y.h === c.h) || r.cultos.find(y => y.a === c.a); return x ? `${x.n}, ${x.data ? dBR(x.data) : SEM[x.d]} ${x.h}` : null; }).filter(Boolean);
      return `<div class="mc-cx mc-pg"><div class="mc-pgh"><span class="mc-q">${ic(ICT[p.t])}</span><div class="mc-x"><h2>${p.t}${p.on ? '' : ' · pausada'}</h2><p>${cs.length ? cs.map(esc).join(' · ') : 'Estes cultos saíram da Agenda da igreja'} · aviso ${LEMB[p.l].toLowerCase()}</p></div><button type="button" class="mc-bt p" data-pa="${p.id}">${ic(p.on ? 'pau' : 'play')}${p.on ? 'Pausar' : 'Retomar'}</button><button type="button" class="mc-bt p" data-pe="${p.id}">${ic('lap')}Editar</button></div>
        ${p.on && o.length ? `<div class="mc-pgc">${MES[mes][0].toUpperCase() + MES[mes].slice(1)}: ${o.length} ${o.length > 1 ? 'cultos' : 'culto'}${p.modo === 'culto' ? ' de ' + brl(p.v) : ''} = <b>${brl(som(o, x => x.v))}</b></div>${o.map(x => { const g = entOc(p, x);
          return `<div class="mc-oc"><span class="mc-d">${SEM[new Date(x.d + 'T12:00').getDay()]}, ${dBR(x.d)}</span>${g ? `<span class="mc-s ok">${ic('ok')}Entregue · ${brl(g.v)}</span>` : x.nao ? `<span class="mc-s">Não deu desta vez</span><button type="button" class="mc-lk" data-vt="${p.id}" data-oc="${esc(x.oc)}">Mudar</button>` : passou(x) ? `<span class="mc-s">Sem resposta</span><span class="mc-g">${bOc(p, x)}</span>` : `<span class="mc-s">${ic('sino')}${x.h} · aviso ${LEMB[p.l].toLowerCase()}</span><button type="button" class="mc-lk" data-sim="${p.id}" data-oc="${esc(x.oc)}">Já entreguei</button>`}</div>`; }).join('')}` : p.on ? '<div class="mc-pgc">Nenhum culto até o fim do mês.</div>' : ''}</div>`; }).join('')
      + (r.cultos.length ? `<button type="button" class="mc-bt" data-np>${ic('mais')}Programar outra oferta</button>` : '');
  }
  function tAno() {
    const T = MES.map((_, m) => calc(m)), mx = Math.max(1, ...T.map(t => t.ent + t.of)), td = som(T, t => t.ent), to = som(T, t => t.of), ig = som(X().igreja, i => i.v), fut = m => iso(ano, m, 1) > hoje;
    return `<div class="mc-cx"><div class="mc-tot"><div><small>Dízimos em ${ano}</small><b>${brl(td)}</b></div><div><small>Ofertas e missões</small><b>${brl(to)}</b></div><div><small>Total do ano</small><b>${brl(td + to)}</b></div></div>
      <div class="mc-sup"><h2>Entregue por mês</h2><span><i class="mc-pt d"></i>Dízimo</span><span><i class="mc-pt o"></i>Ofertas</span></div>
      <div class="mc-gf">${T.map((t, m) => { const tt = `${MES[m]}: dízimo ${brl(t.ent)}, ofertas ${brl(t.of)}`; return `<button type="button" data-m="${m}" ${fut(m) ? 'disabled' : ''} class="${m === mes ? 'on' : ''}" title="${tt}" aria-label="Abrir ${tt}"><div>${t.of ? `<i class="o" style="height:${t.of / mx * 160}px"></i>` : ''}${t.ent ? `<i class="d" style="height:${t.ent / mx * 160}px"></i>` : ''}</div><span>${MES[m].slice(0, 3)}</span></button>`; }).join('')}</div><p class="mc-pq">Toque num mês para abrir os lançamentos dele.</p></div>
      <div class="mc-cx">${ig ? `<div class="mc-dc"><div class="mc-x"><h2>Recibo da igreja</h2><p class="mc-pq">Só o que a tesouraria registrou no seu nome: ${brl(ig)} em ${ano}.</p></div><button type="button" class="mc-bt" id="mcRec">${ic('imp')}Imprimir recibo</button></div>` : ''}<div class="mc-dc"><div class="mc-x"><h2>Meu resumo do ano</h2><p class="mc-pq">Tudo o que aparece aqui. É controle pessoal, não vale como recibo.</p></div><button type="button" class="mc-bt" id="mcRes">${ic('imp')}Imprimir resumo</button></div></div>`;
  }
  function tAju() {
    const c = X().config;
    return `<div class="mc-duas"><div class="mc-cx"><h2>Como calcular</h2><label class="mc-f"><span>Percentual do dízimo</span><input type="number" id="mcP" min="1" max="100" step="0.5" value="${+c.pct}" inputmode="decimal"></label>
      <fieldset><legend>Calcular sobre</legend><label class="mc-ck"><input type="radio" name="mcB" value="liq" ${c.base === 'liq' ? 'checked' : ''}><span>O que caiu na conta<small>Salário já com os descontos (líquido)</small></span></label><label class="mc-ck"><input type="radio" name="mcB" value="bru" ${c.base === 'bru' ? 'checked' : ''}><span>O valor cheio<small>Salário antes dos descontos (bruto)</small></span></label></fieldset><p class="mc-pq">A escolha é sua. O app só faz a conta.</p></div>
      <div><div class="mc-cx"><h2>Avisos no celular</h2><label class="mc-f"><span>Lembrar de registrar o que recebi</span><select id="mcD">${['Não lembrar', ...Array.from({ length: 28 }, (_, i) => 'Todo dia ' + (i + 1))].map((t, i) => `<option value="${i}" ${i === c.dia ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="mc-ck"><input type="checkbox" id="mcV" ${c.valor ? 'checked' : ''}><span>Mostrar o valor no aviso<small>Desligado, o celular bloqueado mostra só "Você tem uma oferta programada hoje"</small></span></label><p class="mc-pq">Para receber, deixe as notificações do Gideão ligadas em Conta.</p></div>
      <div class="mc-cx"><h2>Seus dados</h2><p class="mc-pq">Apaga entradas, entregas, programações e ajustes desta tela. O que a tesouraria registrou continua com a igreja.</p><button type="button" class="mc-bt per" id="mcAp">${ic('lixo')}Apagar meu controle</button></div></div></div>`;
  }

  function irMes(d) {
    let m = mes + d, a = ano; if (m < 0) { m = 11; a--; } if (m > 11) { m = 0; a++; }
    const ir = () => { mes = m; ano = a; pintar(); };
    if (cache[a]) ir(); else { const m0 = mes; mes = m; ler(a).then(ok => { if (!ok) { mes = m0; } }); }
  }
  function ligar() {
    const t = (s, f) => box.querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset, b)), r = X();
    t('#mcOlho', () => { oculto = !oculto; try { localStorage.setItem('bs-ct-oculto', oculto ? '1' : '0'); } catch (e) {} pintar(); });
    const anoIr = d => { const a = ano + d; if (cache[a]) { ano = a; if (iso(ano, mes, 1) > hoje) mes = +hoje.slice(5, 7) - 1; pintar(); } else ler(a); };
    t('#mcMa', () => aba === 'mes' ? irMes(-1) : anoIr(-1)); t('#mcMp', () => aba === 'mes' ? irMes(1) : anoIr(1));
    t('[data-mab]', async d => { if (d.mab === 'pro' && !mesAtual()) { const a = +hoje.slice(0, 4); if (!cache[a] && !await ler(a)) return; ano = a; mes = +hoje.slice(5, 7) - 1; } aba = d.mab; pintar(); });
    t('[data-f]', d => form(d.f || 'r')); t('[data-dia]', d => form('g', null, d.dia)); t('[data-er]', d => form('r', r.entradas.find(x => x.id === d.er))); t('[data-eg]', d => form('g', r.entregas.find(x => x.id === d.eg))); t('[data-igv]', d => verIgreja(r.auto.find(x => x.k === d.igv)));
    t('[data-m]', d => { mes = +d.m; aba = 'mes'; pintar(); window.scrollTo(0, 0); });
    const F = fixas();
    t('[data-fs]', d => { const x = F[+d.fs]; grava('contrib_entrada_salvar', { p_id: null, p_data: x.novo, p_nome: x.n, p_liquido: x.liq, p_bruto: x.bru, p_todo_mes: true }, 'Entrada registrada'); });
    t('[data-fo]', d => { const x = F[+d.fo]; form('r', null, x.novo, { n: x.n, fixo: true }); }); t('[data-fn]', d => grava('contrib_entrada_parar', { p_nome: F[+d.fn].n }, 'Certo, não pergunto mais'));
    const lig = (i, acao, g, msg) => grava('contrib_ligar', { p_chave: i.k, p_acao: acao, p_entrega: g || null }, msg, () => grava('contrib_ligar', { p_chave: i.k, p_acao: 'desfazer' }));
    t('[data-igs]', d => lig(r.perg[+d.igs].i, 'mesma', r.perg[+d.igs].g.id, 'Conferido com a igreja')); t('[data-ign]', d => lig(r.perg[+d.ign].i, 'outra', null, 'As duas entregas contam no seu mês'));
    const oc = d => { const p = r.progs.find(x => x.id === (d.sim || d.out || d.nao || d.vt)); return [p, p.ocs.find(x => x.oc === d.oc)]; };
    t('[data-sim]', async d => { const [p, x] = oc(d), id = await grava('contrib_entrega_salvar', { p_id: null, p_data: x.d > hoje ? hoje : x.d, p_tipo: p.t, p_valor: valOc(p, x), p_forma: 'PIX', p_prog: p.id, p_oc: x.oc }); if (id) avisar('Entrega registrada', () => grava('contrib_entrega_excluir', { p_id: id })); });
    t('[data-out]', d => { const [p, x] = oc(d); form('g', null, x.d, { t: p.t, pr: p.id, oc: x.oc }); });
    t('[data-nao]', d => { const [p, x] = oc(d); grava('contrib_oc_pular', { p_prog: p.id, p_oc: x.oc, p_pulou: true }, 'Tudo bem, anotado', () => grava('contrib_oc_pular', { p_prog: p.id, p_oc: x.oc, p_pulou: false })); });
    t('[data-vt]', d => { const [p, x] = oc(d); grava('contrib_oc_pular', { p_prog: p.id, p_oc: x.oc, p_pulou: false }); });
    t('[data-pa]', d => { const p = r.progs.find(x => x.id === d.pa); grava('contrib_prog_ativar', { p_id: p.id, p_ativo: !p.on }, p.on ? 'Programação pausada, sem avisos' : 'Avisos retomados'); });
    t('[data-pe]', d => formP(r.progs.find(x => x.id === d.pe))); t('[data-np]', () => formP());
    t('#mcPix', verPix); t('#mcRec', recibo); t('#mcRes', resumo);
    if ($('mcP')) { const c = r.config, sv = (o, m) => { const n = { ...c, ...o }; grava('contrib_config_salvar', { p_pct: +n.pct, p_base: n.base, p_dia: n.dia, p_valor: n.valor }, m).then(ok => { if (!ok) pintar(); }); };
      $('mcP').onchange = e => sv({ pct: +e.target.value }, 'Percentual alterado'); box.querySelectorAll('[name=mcB]').forEach(x => x.onchange = () => sv({ base: x.value }, 'Cálculo alterado'));
      $('mcD').onchange = e => sv({ dia: +e.target.value }, 'Lembrete alterado'); $('mcV').onchange = e => sv({ valor: e.target.checked }, e.target.checked ? 'O aviso vai mostrar o valor' : 'O aviso não mostra o valor');
      $('mcAp').onclick = async () => { if (await BS.excluir('Apagar todo o seu controle de contribuições?', 'Entradas, entregas e programações são apagadas. O registro da tesouraria não muda.', { sim: 'Apagar tudo', marcar: 'Entendo que não dá para desfazer' })) grava('contrib_apagar_tudo', {}, 'Seu controle foi apagado').then(ok => { if (ok) { cache = {}; ano = mes = null; aba = 'mes'; ler(); } }); }; }
  }

  // ---------- janelas ----------
  function janela(tit, corpo, pe) {
    if (!D || !D.isConnected) { D = document.createElement('dialog'); D.className = 'mc mc-dl'; document.body.appendChild(D); D.addEventListener('click', e => { if (e.target === D) D.close(); }); window.addEventListener('hashchange', () => { if (D.open) D.close(); }); }
    D.innerHTML = `<div class="mc-dt"><h2>${tit}</h2><button type="button" class="mc-bt mc-ico" data-x aria-label="Fechar">${ic('x')}</button></div><div class="mc-db">${corpo}</div>${pe ? `<div class="mc-dp">${pe}</div>` : ''}`;
    if (!D.open) D.showModal(); D.querySelector('[data-x]').onclick = () => D.close(); D.setAttribute('aria-label', tit);
  }
  const chips = (id, l, s) => `<div class="mc-ch" id="${id}">${l.map(t => `<button type="button" aria-pressed="${t === s}">${esc(t)}</button>`).join('')}</div>`;
  const chLig = (id, f) => D.querySelectorAll('#' + id + ' button').forEach(b => b.onclick = () => { D.querySelectorAll('#' + id + ' button').forEach(x => x.setAttribute('aria-pressed', x === b)); f(b.textContent); });
  const masc = (i, f) => i.oninput = () => { i.value = txt(+i.value.replace(/\D/g, '').slice(0, 11)); if (f) f(); };
  const inpV = (id, v, gr) => `<input ${gr ? 'class="mc-val"' : ''} type="text" id="${id}" inputmode="numeric" autocomplete="off" placeholder="0,00" value="${txt(v)}">`;

  function form(k, it, dia, x0 = {}) {
    const dd = it ? it.d : dia || (mesAtual() || !noMes(iso(ano, mes, 1)) ? hoje : iso(ano, mes, 1)), NOMES = ['Salário', 'Trabalho extra', 'Venda', '13º'];
    let tipo = it ? it.t : x0.t || 'Dízimo', nm = it ? it.n : x0.n || 'Salário'; const outro = !NOMES.includes(nm);
    janela(it ? 'Editar' : 'Registrar', `${it || x0.pr || x0.n ? '' : `<fieldset><legend>O que aconteceu?</legend>${chips('mcK', ['Recebi', 'Entreguei'], k === 'r' ? 'Recebi' : 'Entreguei')}</fieldset>`}
      ${k === 'r' ? `<fieldset><legend>De onde veio</legend>${chips('mcN', [...NOMES, 'Outro'], outro ? 'Outro' : nm)}<input type="text" id="mcNo" maxlength="60" placeholder="Ex.: Aluguel" value="${outro ? esc(nm) : ''}" ${outro ? '' : 'hidden'} aria-label="Nome da entrada"></fieldset>
        <label class="mc-f"><span>Quanto caiu na conta</span>${inpV('mcVl', it && it.liq, 1)}</label><div class="mc-par"><label class="mc-f"><span>Data</span><input type="date" id="mcDt" value="${dd}" max="${iso(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, ultDia(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1))}"></label><label class="mc-f"><span>Valor bruto (opcional)</span>${inpV('mcVb', it && it.bru)}</label></div>
        <div class="mc-ct" id="mcC"></div><label class="mc-ck"><input type="checkbox" id="mcFx" ${(it && it.fixo) || x0.fixo ? 'checked' : ''}><span>Recebo todo mês<small>No mês seguinte, o app pergunta se você recebeu de novo</small></span></label>`
      : `<fieldset><legend>Tipo</legend>${chips('mcT', Object.keys(ICT), tipo)}</fieldset><label class="mc-f"><span>Valor</span>${inpV('mcVl', it && it.v, 1)}</label><button class="mc-lk" type="button" id="mcU" hidden></button>
        <div class="mc-par"><label class="mc-f"><span>Data</span><input type="date" id="mcDt" value="${dd > hoje ? hoje : dd}" max="${hoje}"></label><label class="mc-f"><span>Como entreguei</span><select id="mcFo">${['PIX', 'Dinheiro', 'Cartão', 'Transferência'].map(t => `<option ${it && it.f === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
        ${it && it.ig ? `<p class="mc-pq">A igreja também registrou esta entrega: ${real(it.ig.v)} em ${dBRa(it.ig.d)}. Mudar aqui altera só o seu controle. <button type="button" class="mc-lk" id="mcSe">Não é a mesma</button></p>` : '<p class="mc-pq">Fica só no seu controle. A igreja não recebe esta informação.</p>'}`}`,
      `${it ? `<button type="button" class="mc-bt per" id="mcEx">${ic('lixo')}Excluir</button>` : ''}<button type="button" class="mc-bt pri" id="mcSv">Salvar</button>`);
    const v = $('mcVl');
    if ($('mcK')) chLig('mcK', t => form(t === 'Recebi' ? 'r' : 'g', null, dia));
    if (k === 'r') {
      const at = () => { const b = (X().config.base === 'bru' && cent($('mcVb').value)) || cent(v.value); $('mcC').innerHTML = b ? `Dízimo desta entrada: <b>${real(dizDe(b))}</b>` : 'O dízimo aparece aqui enquanto você digita.'; };
      masc(v, at); masc($('mcVb'), at); at(); chLig('mcN', t => { const o = t === 'Outro'; $('mcNo').hidden = !o; nm = o ? '' : t; if (o) $('mcNo').focus(); });
    } else {
      const u = () => { const b = $('mcU'), f = calc(mes).falta; b.hidden = !!it || tipo !== 'Dízimo' || !f; b.textContent = 'Usar o que falta: ' + real(f); b.onclick = () => { v.value = txt(f); }; };
      masc(v); u(); chLig('mcT', t => { tipo = t; u(); });
      if ($('mcSe')) $('mcSe').onclick = () => { D.close(); grava('contrib_ligar', { p_chave: it.ig.k, p_acao: 'outra' }, 'As duas entregas contam no seu mês'); };
    }
    if ($('mcEx')) $('mcEx').onclick = () => { D.close(); k === 'r'
      ? grava('contrib_entrada_excluir', { p_id: it.id }, 'Excluído', () => grava('contrib_entrada_salvar', { p_id: null, p_data: it.d, p_nome: it.n, p_liquido: it.liq, p_bruto: it.bru, p_todo_mes: it.fixo }))
      : grava('contrib_entrega_excluir', { p_id: it.id }, 'Excluído', () => grava('contrib_entrega_salvar', { p_id: null, p_data: it.d, p_tipo: it.t, p_valor: it.v, p_forma: it.f, p_prog: it.pr, p_oc: it.oc }).then(id => { if (id && it.ig) grava('contrib_ligar', { p_chave: it.ref, p_acao: 'mesma', p_entrega: id }); })); };
    $('mcSv').onclick = async () => {
      const c = cent(v.value), d = $('mcDt').value; if (!c) { v.focus(); return avisar('Digite o valor'); } if (!d) return avisar('Escolha a data');
      if (k === 'r' && !$('mcNo').hidden) nm = $('mcNo').value.trim() || 'Outro';
      $('mcSv').disabled = true;
      const ok = k === 'r' ? await grava('contrib_entrada_salvar', { p_id: it ? it.id : null, p_data: d, p_nome: nm, p_liquido: c, p_bruto: cent($('mcVb').value) || null, p_todo_mes: $('mcFx').checked })
        : await grava('contrib_entrega_salvar', { p_id: it ? it.id : null, p_data: d, p_tipo: tipo, p_valor: c, p_forma: $('mcFo').value, p_prog: x0.pr || null, p_oc: x0.oc || null });
      if (!ok) { if ($('mcSv')) $('mcSv').disabled = false; return; }
      D.close(); avisar(it ? 'Alterado' : 'Registrado'); aba = 'mes'; const a = +d.slice(0, 4); mes = +d.slice(5, 7) - 1;
      if (a !== ano) { if (cache[a]) { ano = a; pintar(); } else ler(a); } else pintar();
    };
  }
  function verIgreja(x) {
    janela('Registrado pela igreja', `<div class="mc-ct"><b>${x.t} · ${real(x.v)}</b><br>${dBRa(x.d)}</div><p class="mc-pq">Foi lançado pela tesouraria no seu nome e já conta no seu controle. Só ela pode alterar. Se tiver alguma dúvida, fale com a tesouraria.</p>`, x.outra ? '<button type="button" class="mc-bt" id="mcJu">Conferir de novo com o meu lançamento</button>' : '');
    if ($('mcJu')) $('mcJu').onclick = () => { D.close(); grava('contrib_ligar', { p_chave: x.k, p_acao: 'desfazer' }); };
  }
  // 1.79 · PIX com QR (BR Code do Banco Central), montado no aparelho. Precisa da cidade (SQL 63); sem ela, só a chave.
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
  async function copiar(t, ok, tit) { try { await navigator.clipboard.writeText(t); avisar(ok); } catch (e) { BS.janela({ t: tit, ic: 'key', campos: [{ l: 'Selecione e copie', v: t, so: 1 }], nao: null, sim: 'Pronto' }); } }
  async function verPix() {
    let x = X().pix; try { const q = await rpc('igreja_pix_qr'); if (q && q.chave) x = q; } catch (e) {} // sem o SQL 63 ou sem internet: só a chave
    const T = { cnpj: 'CNPJ', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Chave aleatória' }, vis = x.tipo === 'cnpj' ? x.chave.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : x.chave;
    const temQr = !!brCode(x, 0);
    janela('PIX da igreja', `${temQr ? `<label class="mc-f"><span>Valor (opcional)</span>${inpV('mcPv', 0, 1)}</label><div class="mc-qr" id="mcQr" aria-live="polite"></div>
      <p class="mc-pq">No app do banco, escolha pagar com PIX e aponte a câmera para o QR. Ou copie o código e cole em PIX Copia e Cola.</p>` : ''}
      <div class="mc-ct"><small>${T[x.tipo]}</small><br><b class="mc-px">${esc(vis)}</b></div><p>No banco, confira se aparece <b>${esc(x.titular)}</b> antes de confirmar.</p>`,
      `<button type="button" class="mc-bt" id="mcPr">Registrar entrega</button>${temQr ? `<button type="button" class="mc-bt pri" id="mcPq">${ic('cop')}Copiar código PIX</button>` : ''}<button type="button" class="mc-bt ${temQr ? '' : 'pri'}" id="mcPc">${ic('cop')}Copiar chave</button>`);
    const val = () => $('mcPv') ? cent($('mcPv').value) : 0;
    let vez = 0, tq = null;
    const desenha = async () => { const el = $('mcQr'); if (!el) return; const n = ++vez, s = brCode(x, val());
      try { const svg = await BS.qrSvg(s, 220); if (n === vez && el.isConnected) el.innerHTML = svg; }
      catch (e) { if (n === vez && el.isConnected) el.innerHTML = '<p class="mc-pq">Não foi possível desenhar o QR agora. Use Copiar código PIX.</p>'; } };
    if (temQr) { masc($('mcPv'), () => { clearTimeout(tq); tq = setTimeout(desenha, 250); }); desenha(); }
    $('mcPr').onclick = () => { const c = val(); form('g'); const v = $('mcVl'); if (c && v) { v.value = txt(c); v.dispatchEvent(new Event('input')); } };
    if ($('mcPq')) $('mcPq').onclick = () => copiar(brCode(x, val()), 'Código PIX copiado', 'Copie o código PIX');
    $('mcPc').onclick = () => copiar(x.chave, 'Chave PIX copiada', 'Copie a chave PIX');
  }
  function formP(p) {
    const r = X(), q = p ? { t: p.t, modo: p.modo, v: p.v, l: p.l } : { t: 'Oferta', modo: 'culto', v: 0, l: 60 }, tem = c => p ? p.c.some(y => y.a === c.a && String(y.d) === String(c.d) && y.h === c.h) : false;
    const de = p && p.desde > `${hoje.slice(0, 7)}-01` ? p.desde : p ? `${hoje.slice(0, 7)}-01` : hoje;
    janela(p ? 'Editar programação' : 'Programar oferta', `<fieldset><legend>Tipo</legend>${chips('mcPt', ['Oferta', 'Missões', 'Campanha'], q.t)}</fieldset><fieldset><legend>Definir o valor</legend>${chips('mcPm', ['Por culto', 'Do mês todo'], q.modo === 'culto' ? 'Por culto' : 'Do mês todo')}</fieldset><label class="mc-f"><span>Valor</span>${inpV('mcVl', q.v, 1)}</label>
      <fieldset><legend>Em quais cultos</legend>${r.cultos.map((c, i) => `<label class="mc-ck"><input type="checkbox" data-c="${i}" ${tem(c) ? 'checked' : ''}><span>${esc(c.n)}<small>${c.data ? dBR(c.data) : SEM[c.d]}, ${c.h}</small></span></label>`).join('') || '<p class="mc-pq">A Agenda da igreja está sem cultos.</p>'}</fieldset>
      <label class="mc-f"><span>Avisar no celular</span><select id="mcL">${Object.keys(LEMB).map(k => `<option value="${k}" ${+k === q.l ? 'selected' : ''}>${LEMB[k]}</option>`).join('')}</select></label><div class="mc-ct" id="mcC"></div>`,
      `${p ? `<button type="button" class="mc-bt per" id="mcEx">${ic('lixo')}Excluir</button>` : ''}<button type="button" class="mc-bt pri" id="mcSv">Salvar</button>`);
    const sel = () => [...D.querySelectorAll('[data-c]')].filter(x => x.checked).map(x => r.cultos[+x.dataset.c]);
    const at = () => { const v = cent($('mcVl').value), s = sel(), n = som(s, c => c.datas.filter(d => d >= de).length), M = MES[+hoje.slice(5, 7) - 1];
      $('mcC').innerHTML = !s.length ? 'Escolha pelo menos um culto.' : !n ? `Em ${M} não há mais cultos. Começa a valer no próximo mês.` : !v ? `Em ${M}: ${n} ${n > 1 ? 'cultos' : 'culto'}. Digite o valor.` : q.modo === 'culto' ? `Em ${M}: ${n} ${n > 1 ? 'cultos' : 'culto'} de ${real(v)} = <b>${real(v * n)}</b>` : `Em ${M}: ${real(v)} em ${n} ${n > 1 ? 'cultos' : 'culto'}, cerca de <b>${real(Math.floor(v / n))}</b> em cada`; };
    masc($('mcVl'), at); D.querySelectorAll('[data-c]').forEach(x => x.onchange = at); at(); chLig('mcPt', t => { q.t = t; }); chLig('mcPm', t => { q.modo = t === 'Por culto' ? 'culto' : 'mes'; at(); });
    if ($('mcEx')) $('mcEx').onclick = async () => { if (!await BS.excluir('Excluir esta programação?', 'O que você já entregou continua registrado.', { sim: 'Excluir programação' })) return; D.close(); grava('contrib_prog_excluir', { p_id: p.id }, 'Programação excluída'); };
    $('mcSv').onclick = async () => { const v = cent($('mcVl').value), s = sel(); if (!v) { $('mcVl').focus(); return avisar('Digite o valor'); } if (!s.length) return avisar('Escolha pelo menos um culto');
      $('mcSv').disabled = true; aba = 'pro';
      if (await grava('contrib_prog_salvar', { p_id: p ? p.id : null, p_tipo: q.t, p_modo: q.modo, p_valor: v, p_cultos: s.map(c => ({ a: c.a, d: c.d, h: c.h })), p_aviso: +$('mcL').value })) { D.close(); avisar('Programação salva'); } else if ($('mcSv')) $('mcSv').disabled = false; };
  }

  // ---------- impressão ----------
  function imprimir(w, tit, corpo) {
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${tit}</title><style>body{font:14px/1.45 system-ui,sans-serif;color:#17233E;margin:28px}h1{font-size:20px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ccd3e0;padding:6px 8px;text-align:left}.n{text-align:right;white-space:nowrap}.ass{margin-top:60px;width:260px;border-top:1px solid #17233E;text-align:center;font-size:12px;padding-top:4px}</style></head><body>${corpo}</body></html>`); w.document.close(); setTimeout(() => w.print(), 300); // 1.80: sem <script> na janela (CSP)
  }
  const abreJ = () => { const w = window.open('', '_blank'); if (!w) avisar('Libere as janelas (pop-up) para imprimir'); return w; };
  async function recibo() {
    const w = abreJ(); if (!w) return;
    try { const R = await rpc('fin_recibo', { p_membro: null, p_de: ano + '-01-01', p_ate: String(ano) === hoje.slice(0, 4) ? hoje : ano + '-12-31' }), tot = som(R.itens, i => Math.round(+i.valor * 100)), cj = c => (c || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
      imprimir(w, 'Recibo ' + ano, `<h1>Recibo de contribuições · ${ano}</h1><p><b>${esc(R.igreja)}</b>${R.unidades.map(u => `<br>${esc(u.nome)} · CNPJ ${esc(cj(u.cnpj))}`).join('')}</p><p>Recebemos de <b>${esc(R.membro)}</b>, de ${dBRa(R.de)} a ${dBRa(R.ate)}, as contribuições abaixo, no total de <b>${real(tot)}</b>.</p>
        <table><thead><tr><th>Data</th><th>Tipo</th><th class="n">Valor</th></tr></thead><tbody>${R.itens.map(i => `<tr><td>${dBRa(i.data)}</td><td>${esc(i.tipo)}</td><td class="n">${real(Math.round(+i.valor * 100))}</td></tr>`).join('')}<tr><td colspan="2"><b>Total</b></td><td class="n"><b>${real(tot)}</b></td></tr></tbody></table><p>Emitido em ${dBRa(hoje)}.</p><div class="ass">Tesouraria</div>`);
    } catch (e) { w.close(); avisar('Não foi possível gerar o recibo: ' + e.message); }
  }
  function resumo() {
    const w = abreJ(); if (!w) return; const T = MES.map((_, m) => calc(m)), tt = f => real(som(T, f));
    imprimir(w, 'Minhas contribuições ' + ano, `<h1>Minhas contribuições · ${ano}</h1><p><b>${esc(nome || '')}</b><br>Controle pessoal. Não vale como recibo da igreja.</p><table><thead><tr><th>Mês</th><th class="n">Recebi</th><th class="n">Dízimo calculado</th><th class="n">Dízimo entregue</th><th class="n">Ofertas</th><th class="n">Total</th></tr></thead><tbody>
      ${T.map((t, m) => iso(ano, m, 1) > hoje ? '' : `<tr><td>${MES[m]}</td><td class="n">${real(som(t.e, x => x.liq))}</td><td class="n">${real(t.dz)}</td><td class="n">${real(t.ent)}</td><td class="n">${real(t.of)}</td><td class="n">${real(t.ent + t.of)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="n"><b>${tt(t => som(t.e, x => x.liq))}</b></td><td class="n"><b>${tt(t => t.dz)}</b></td><td class="n"><b>${tt(t => t.ent)}</b></td><td class="n"><b>${tt(t => t.of)}</b></td><td class="n"><b>${tt(t => t.ent + t.of)}</b></td></tr></tbody></table><p>Emitido em ${dBRa(hoje)}.</p>`);
  }
  window.GID_CONTRIB = { abrir };
})();
