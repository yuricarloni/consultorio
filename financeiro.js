/* Financeiro do consultório, sem nada de tela. Testado em financeiro.teste.js.
   Dinheiro sempre em centavos (número inteiro): 150,00 vira 15000. Assim nunca aparece 0,1 + 0,2 = 0,30000000000000004. */
(function (raiz) {
  function mesDe(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function isoDe(d) { return mesDe(d) + '-' + String(d.getDate()).padStart(2, '0'); }
  function deIso(t) { return new Date(t + 'T12:00'); }
  function dia0(d) { d = new Date(d); d.setHours(0, 0, 0, 0); return d; }

  /* "150", "150,5", "1.200,50", "R$ 90" -> centavos. Inválido ou negativo -> null. */
  function centavos(texto) {
    var t = String(texto == null ? '' : texto).replace(/R\$|\s/g, '');
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(t)) return null;
    var p = t.replace(/\./g, '').split(',');
    return Number(p[0]) * 100 + (p[1] ? Number(p[1].padEnd(2, '0')) : 0);
  }
  function reais(c) {
    var neg = c < 0, v = Math.abs(c), int = String(Math.floor(v / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + 'R$ ' + int + ',' + String(v % 100).padStart(2, '0');
  }

  /* Quanto se espera por mês pelo combinado com o paciente. */
  function esperadoMes(pg) {
    if (!pg) return 0;
    return pg.modo === 'mensal' ? pg.valor : pg.valor * (pg.sessoesMes || 0);
  }

  /* Combinado que valia num dia. p.pagamento é o atual; p.pagamentosAntigos guarda os anteriores,
     em ordem, cada um com 'ate' = primeiro dia em que deixou de valer. */
  function combinadoEm(p, dia) {
    return (p.pagamentosAntigos || []).find(function (a) { return dia < a.ate; }) || p.pagamento;
  }

  /* Troca o combinado a partir de um dia, sem mexer no que veio antes. Só guarda histórico se a mudança
     afeta cobrança. Do início do acompanhamento (ou antes) = correção: vale para tudo. */
  function mudaCobranca(a, b) {
    return !!a && (!b || ['modo', 'valor', 'vencimento', 'cobraFalta'].some(function (k) { return a[k] !== b[k]; }));
  }
  function trocarCombinado(p, novo, desde) {
    if (mudaCobranca(p.pagamento, novo)) {
      var antes = (p.pagamentosAntigos || []).filter(function (a) { return a.ate < desde; }), valia = combinadoEm(p, desde);
      p.pagamentosAntigos = desde <= p.desde ? [] : antes.concat(Object.assign({}, valia, { ate: desde }));
    }
    p.pagamento = novo;
  }

  /* Tudo o que os pacientes devem, até a data 'ate' (inclusive o futuro, como previsão).
     Cada cobrança usa o combinado que valia no dia dela, então reajuste não muda o passado.
     Por sessão: cada sessão marcada/realizada; falta só se o combinado cobra falta; desmarcada nunca.
     Mensal: uma cobrança por mês, do mês de início ao mês do encerramento, no dia de vencimento. */
  function cobrancas(pacientes, sessoes, ate) {
    var lista = [];
    function mensal(g) { return g && g.valor && g.modo === 'mensal'; }
    pacientes.forEach(function (p) {
      var fim = p.encerrado ? deIso(p.encerrado.data) : ate, m = deIso(p.desde);
      m = new Date(m.getFullYear(), m.getMonth(), 1);
      for (; mesDe(m) <= mesDe(fim); m.setMonth(m.getMonth() + 1)) {
        var ultimo = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
        var venceEm = function (g) { return new Date(m.getFullYear(), m.getMonth(), Math.min(g.vencimento || 10, ultimo)); };
        // no mês da troca, vale o combinado do dia do vencimento: nunca duas mensalidades no mesmo mês
        var g = combinadoEm(p, isoDe(m));
        if (!mensal(g)) g = combinadoEm(p, mesDe(m) + '-' + ultimo);
        if (mensal(g)) g = combinadoEm(p, isoDe(venceEm(g)));
        if (!mensal(g)) continue;
        var vence = venceEm(g);
        if (vence <= ate) lista.push({ id: 'm:' + p.id + ':' + mesDe(m), pacienteId: p.id, vence: vence, valor: g.valor, descricao: 'Mensalidade ' + mesDe(m).split('-').reverse().join('/') });
      }
      sessoes.forEach(function (s) {
        if (s.pacienteId !== p.id || s.status === 'desmarcada' || s.inicio > ate) return;
        var pg = combinadoEm(p, isoDe(s.inicio));
        if (!pg || !pg.valor || pg.modo === 'mensal' || (s.status === 'falta' && !pg.cobraFalta)) return;
        lista.push({ id: 's:' + s.id, pacienteId: p.id, vence: dia0(s.inicio), valor: pg.valor, descricao: (s.status === 'falta' ? 'Falta ' : 'Sessão ') + s.inicio.toLocaleDateString('pt-BR') });
      });
    });
    return lista.sort(function (a, b) { return a.vence - b.vence; });
  }

  /* Uma cobrança pode ser quitada aos poucos: cada recebimento tem o dinheiro que entrou (valor)
     e, se houver, o desconto dado (desconto). Desconto abate a dívida, mas não é dinheiro em caixa. */
  function baixas(c, recebimentos) { return recebimentos.filter(function (r) { return r.ref === c.id; }); }
  function pago(c, recebimentos) { return baixas(c, recebimentos).reduce(function (t, r) { return t + r.valor; }, 0); }
  function descontado(c, recebimentos) { return baixas(c, recebimentos).reduce(function (t, r) { return t + (r.desconto || 0); }, 0); }
  function restante(c, recebimentos) { return c.valor - pago(c, recebimentos) - descontado(c, recebimentos); }

  /* recebido (nada falta), atrasado (venceu antes de hoje e ainda falta) ou aberto. */
  function situacao(c, recebimentos, agora) {
    if (restante(c, recebimentos) <= 0) return 'recebido';
    return c.vence < dia0(agora) ? 'atrasado' : 'aberto';
  }

  /* Confere um recebimento antes de gravar. Devolve o problema em palavras, ou null se está tudo certo.
     valor e desconto já em centavos (null = não entendido); data em 'aaaa-mm-dd'. */
  function problemaBaixa(c, recebimentos, valor, desconto, data, agora) {
    if (valor === null || desconto === null) return 'Valor não entendido. Escreva assim: 150 ou 150,00.';
    if (valor + desconto <= 0) return 'Informe o valor recebido ou o desconto.';
    var falta = restante(c, recebimentos);
    if (valor + desconto > falta) return 'Passa do que falta receber (' + reais(falta) + ').';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return 'Informe a data em que recebeu.';
    if (dia0(deIso(data)) > dia0(agora)) return 'A data do recebimento não pode ser no futuro.';
    return null;
  }

  /* Fluxo de caixa por mês. Entrou = recebimentos pela data em que o dinheiro entrou.
     Previsto = cobranças que vencem no mês. Saldo = entrou - despesas. */
  function meses(lista, cobs, recebimentos, despesas) {
    return lista.map(function (m) {
      function soma(xs, f) { return xs.reduce(function (t, x) { return t + (f(x) ? x.valor : 0); }, 0); }
      var entrou = soma(recebimentos, function (r) { return r.data.slice(0, 7) === m; }),
        saiu = soma(despesas, function (d) { return d.data.slice(0, 7) === m; });
      // previsto já sem os descontos dados nas cobranças do mês
      var doMes = cobs.filter(function (c) { return mesDe(c.vence) === m; }),
        previsto = doMes.reduce(function (t, c) { return t + c.valor - descontado(c, recebimentos); }, 0);
      return { mes: m, previsto: previsto, entrou: entrou, saiu: saiu, saldo: entrou - saiu };
    });
  }

  /* 'aaaa-mm' de n meses antes até k meses depois do mês de 'agora'. */
  function janela(agora, antes, depois) {
    var l = [];
    for (var i = -antes; i <= depois; i++) l.push(mesDe(new Date(agora.getFullYear(), agora.getMonth() + i, 1)));
    return l;
  }

  var api = { centavos: centavos, reais: reais, esperadoMes: esperadoMes, mudaCobranca: mudaCobranca, trocarCombinado: trocarCombinado, cobrancas: cobrancas, situacao: situacao, pago: pago, descontado: descontado, restante: restante, problemaBaixa: problemaBaixa, meses: meses, janela: janela, mesDe: mesDe };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Financeiro = api;
})(this);
