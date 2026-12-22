// Gideão 1.86 · Relatório do pastor: crescimento, frequência e quem está se afastando (SQL 70)
// Painel: GID_PAS.abrir(box, ctx), baixado só por quem abre a aba (admin.js → abrirPas).
// O banco decide a área: líder (células que lidera), pastor (unidade), presidente e admin (igreja toda).
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => BS.esc(s == null ? '' : String(s));
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const dBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
  const dCur = d => d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) : '';
  const iso = d => { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const menos = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
  const num = n => Number(n || 0).toLocaleString('pt-BR');
  const umDec = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
  const PER = [['30', 'Últimos 30 dias'], ['90', 'Últimos 3 meses'], ['ano', 'Este ano'], ['outro', 'Outro período']];
  let K, box, D = null, S = { per: '90', de: menos(90), ate: iso(new Date()) };

  const AJUDA = 'Os números vêm das presenças registradas nos encontros de célula (QR ou à mão). "Se afastando" é quem faltou aos 3 últimos encontros seguidos da própria célula. Toda segunda, a partir das 8h, chega no celular um resumo da semana anterior.';
  const cab = () => BS.cab('chart', 'Relatório', D ? esc(D.nome) : 'Crescimento, frequência e quem está se afastando', { ajuda: AJUDA });

  async function abrir(b, ctx) { K = ctx; box = b; box.innerHTML = cab() + BS.esq('cartoes'); await carregar(); }
  function periodo() {
    if (S.per === '30') { S.de = menos(30); S.ate = iso(new Date()); }
    else if (S.per === '90') { S.de = menos(90); S.ate = iso(new Date()); }
    else if (S.per === 'ano') { S.de = new Date().getFullYear() + '-01-01'; S.ate = iso(new Date()); }
  }
  async function carregar() {
    periodo();
    const { data, error } = await K.sb.rpc('pastor_relatorio', { p_de: S.de, p_ate: S.ate });
    if (!box.isConnected) return;
    if (error) {
      box.innerHTML = cab() + (error.code === 'PGRST202' ? '<p class="erro">Rode o 70_relatorio_pastor.sql no Supabase.</p>'
        : /Acesso negado/.test(error.message || '') ? '<p class="mut">O relatório aparece para quem lidera uma célula, para pastores e para a administração.</p>'
        : `<p class="erro">${esc(BS.erroTx ? BS.erroTx(error) : error.message)}</p>`);
      return;
    }
    D = data; pintar();
  }

  // ---------- gráficos simples (SVG, sem biblioteca) ----------
  function barras(itens, rot, series) {
    const W = 600, H = 170, pb = 22, pt = 14, n = itens.length || 1, gw = W / n, max = Math.max(1, ...itens.flatMap(i => series.map(s => +i[s.k] || 0)));
    const bw = Math.min(28, (gw - 8) / series.length);
    let g = '';
    itens.forEach((it, i) => {
      const x0 = i * gw + (gw - bw * series.length) / 2;
      series.forEach((s, j) => {
        const v = +it[s.k] || 0, h = Math.round((H - pb - pt) * v / max), x = x0 + j * bw, y = H - pb - h;
        g += `<rect class="${s.c}" x="${x.toFixed(1)}" y="${y}" width="${(bw - 2).toFixed(1)}" height="${h}" rx="2"><title>${esc(rot(it))}: ${v} ${s.t.toLowerCase()}</title></rect>`;
        if (v) g += `<text class="ps-v" x="${(x + (bw - 2) / 2).toFixed(1)}" y="${y - 3}">${v}</text>`;
      });
      g += `<text class="ps-x" x="${(i * gw + gw / 2).toFixed(1)}" y="${H - 6}">${esc(rot(it))}</text>`;
    });
    const leg = series.map(s => `<span><i class="${s.c}"></i>${esc(s.t)}</span>`).join('');
    return `<svg class="ps-svg" viewBox="0 0 ${W} ${H}" role="img">${g}</svg><div class="ps-leg">${leg}</div>`;
  }

  const kpi = (v, t, s) => `<div class="ps-kpi"><b>${v}</b><span>${t}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  function corpo(imp) {
    const media = D.encontros ? D.presencas / D.encontros : 0;
    const k = kpi(num(D.ativos), 'Pessoas ativas') + kpi(num(D.novos), 'Cadastros novos', 'no período') + kpi(num(D.saidas), 'Saídas', 'no período')
      + kpi(num(D.celulas), D.escopo === 'celulas' && D.celulas === 1 ? 'Célula' : 'Células') + kpi(umDec(media), 'Presença média', `por encontro · ${num(D.encontros)} encontros`)
      + kpi(num(D.visitantes), 'Visitantes', 'no período') + kpi(num(D.n_afastando), 'Se afastando', '3 faltas seguidas');
    const sem = barras(D.semanas || [], it => dCur(it.ini), [{ k: 'presencas', t: 'Presenças', c: 'ps-a' }, { k: 'visitantes', t: 'Visitantes', c: 'ps-b' }]);
    const mes = barras(D.meses || [], it => MES[+it.mes.slice(5, 7) - 1], [{ k: 'novos', t: 'Cadastros novos', c: 'ps-a' }, { k: 'saidas', t: 'Saídas', c: 'ps-s3' }]);
    const cels = D.por_celula || [];
    const tab = cels.length ? `<div class="ps-tw"><table class="ps-tab"><thead><tr><th>Célula</th><th>Líder</th><th>Pessoas</th><th>Encontros</th><th>Média</th><th>Frequência</th><th>Visitantes</th><th>Último</th><th>Se afastando</th></tr></thead><tbody>${cels.map(c => {
        const m = c.encontros ? c.presencas / c.encontros : 0, pc = c.membros ? Math.round(100 * m / c.membros) : 0;
        return `<tr${c.ativo ? '' : ' class="ps-off"'}><td>${esc(c.nome)}${c.ativo ? '' : ' <small>(inativa)</small>'}</td><td>${esc(c.lider || '—')}</td><td>${c.membros}</td><td>${c.encontros}</td><td>${umDec(m)}</td><td>${c.encontros ? `<span class="ps-pc${pc < 50 ? ' bx' : ''}">${pc}%</span>` : '—'}</td><td>${c.visitantes}</td><td>${dBR(c.ultimo)}</td><td>${c.afastando ? `<b class="ps-al">${c.afastando}</b>` : '0'}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="mut">Nenhuma célula nesta área.</p>';
    const afa = D.afastando || [];
    const lst = afa.length ? `<div class="ps-afa">${afa.map(p => `<div class="ps-pes"><div class="ps-pt"><b>${esc(p.nome)}</b><small>${esc(p.celula)} · ${p.faltas >= 12 ? '12 ou mais' : p.faltas} faltas seguidas · última presença ${p.ultima ? dBR(p.ultima) : 'nunca registrada'}</small></div>${imp ? '' : `<span class="linha-acoes">${p.telefone ? `<a class="btn peq" target="_blank" rel="noopener" href="${esc(K.zap(p.telefone, 'Olá, ' + String(p.nome).split(' ')[0] + '! Sentimos sua falta na célula. Está tudo bem? 💙'))}">WhatsApp</a>` : ''}${K.acomp ? `<button type="button" class="btn peq" data-psac="${esc(p.id)}">Acompanhar</button>` : ''}</span>`}</div>`).join('')}</div>`
      : '<p class="mut">Ninguém com 3 faltas seguidas. Que bom!</p>';
    return `<div class="ps-kpis">${k}</div>
      <div class="ps-g2"><section class="card ps-c"><h3>Frequência por semana</h3><p class="mut">Últimas 12 semanas até ${dBR(D.ate)}</p>${sem}</section>
      <section class="card ps-c"><h3>Crescimento por mês</h3><p class="mut">Últimos 12 meses</p>${mes}</section></div>
      <section class="card ps-c"><h3>Quem está se afastando <small>${num(afa.length)}</small></h3>${lst}</section>
      <section class="card ps-c"><h3>Por célula</h3><p class="mut">De ${dBR(D.de)} a ${dBR(D.ate)}. Frequência = média de presentes ÷ pessoas da célula hoje.</p>${tab}</section>`;
  }
  function pintar() {
    box.innerHTML = cab() + `<div class="ps-fil"><select id="psPer" aria-label="Período">${PER.map(([k, t]) => `<option value="${k}"${S.per === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <span id="psOutro" class="ps-out"${S.per === 'outro' ? '' : ' hidden'}><input type="date" id="psDe" value="${S.de}" aria-label="De"> até <input type="date" id="psAte" value="${S.ate}" aria-label="Até"><button type="button" class="btn peq pri" id="psVer">Ver</button></span>
      <button type="button" class="btn" id="psImp">Imprimir ou PDF</button></div>${corpo(false)}`;
    $('psPer').onchange = e => { S.per = e.target.value; if (S.per === 'outro') { $('psOutro').hidden = false; return; } box.querySelector('.ps-kpis').style.opacity = '.5'; carregar(); };
    $('psVer').onclick = () => { const de = $('psDe').value, ate = $('psAte').value; if (!de || !ate || ate < de) return BS.alerta('Escolha um período válido.'); S.de = de; S.ate = ate; carregar(); };
    $('psImp').onclick = imprimir;
    box.querySelectorAll('[data-psac]').forEach(b => b.onclick = () => K.acomp(b.dataset.psac));
  }

  function imprimir() {
    const w = window.open('', '_blank'); if (!w) return BS.alerta('O navegador bloqueou a janela. Permita pop-ups para imprimir.');
    const css = [...document.querySelectorAll('link[rel=stylesheet]')].map(l => `<link rel="stylesheet" href="${esc(l.href)}">`).join('');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório · ${esc(D.nome)}</title>${css}</head><body class="ps-print">
      <h1>Relatório pastoral · ${esc(D.nome)}</h1><p class="mut">${esc(K.nomeIgreja || '')} · de ${dBR(D.de)} a ${dBR(D.ate)} · emitido em ${dBR(iso(new Date()))}</p>${corpo(true)}</body></html>`);
    w.document.close(); setTimeout(() => w.print(), 400);
  }

  window.GID_PAS = { abrir };
})();
