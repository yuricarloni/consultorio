// Rodar: node financeiro.teste.js
const a = require('assert'), F = require('./financeiro.js');

// centavos: formatos brasileiros aceitos, lixo recusado
a.equal(F.centavos('150'), 15000);
a.equal(F.centavos('150,5'), 15050);
a.equal(F.centavos('150,05'), 15005);
a.equal(F.centavos('1.200,50'), 120050);
a.equal(F.centavos('R$ 90'), 9000);
a.equal(F.centavos(''), null);
a.equal(F.centavos('-10'), null);
a.equal(F.centavos('12,345'), null);
a.equal(F.centavos('1.20'), null); // ponto como decimal é ambíguo: recusa
a.equal(F.reais(120050), 'R$ 1.200,50');
a.equal(F.reais(5), 'R$ 0,05');
a.equal(F.reais(-9000), '-R$ 90,00');
// somar centavos não perde nada (com reais quebrados daria 0.30000000000000004)
a.equal(F.centavos('0,1') + F.centavos('0,2'), F.centavos('0,3'));

// esperado por mês pelo combinado
a.equal(F.esperadoMes({ modo: 'sessao', valor: 15000, sessoesMes: 4 }), 60000);
a.equal(F.esperadoMes({ modo: 'mensal', valor: 50000, sessoesMes: 4 }), 50000);
a.equal(F.esperadoMes(null), 0);

// por sessão: desmarcada nunca cobra; falta só se o combinado cobra
const ses = (id, dia, status = 'marcada', pacienteId = 'A') => ({ id, pacienteId, inicio: new Date(2026, 11, dia, 14), minutos: 50, status });
const A = { id: 'A', desde: '2026-12-01', pagamento: { modo: 'sessao', valor: 15000, sessoesMes: 4, cobraFalta: false } };
const sessoes = [ses('1', 7), ses('2', 14, 'falta'), ses('3', 21, 'desmarcada'), ses('4', 28), ses('5', 3, 'marcada', 'B')];
const ate = new Date(2026, 11, 31, 23, 59);
let c = F.cobrancas([A], sessoes, ate);
a.deepEqual(c.map(x => x.id), ['s:1', 's:4']);
c = F.cobrancas([{ ...A, pagamento: { ...A.pagamento, cobraFalta: true } }], sessoes, ate);
a.deepEqual(c.map(x => x.id), ['s:1', 's:2', 's:4']);
// sessões depois de 'ate' ficam de fora
a.deepEqual(F.cobrancas([A], sessoes, new Date(2026, 11, 10)).map(x => x.id), ['s:1']);
// paciente sem pagamento não gera cobrança
a.equal(F.cobrancas([{ id: 'B', desde: '2026-12-01' }], sessoes, ate).length, 0);

// mensal: um por mês, vencimento cortado no fim do mês curto, para no encerramento
const M = { id: 'M', desde: '2026-12-15', pagamento: { modo: 'mensal', valor: 50000, vencimento: 31 } };
c = F.cobrancas([M], [], new Date(2027, 2, 31));
a.deepEqual(c.map(x => x.id), ['m:M:2026-12', 'm:M:2027-01', 'm:M:2027-02', 'm:M:2027-03']);
a.equal(c[2].vence.getDate(), 28); // fevereiro
c = F.cobrancas([{ ...M, encerrado: { data: '2027-01-20' } }], [], new Date(2027, 2, 31));
a.deepEqual(c.map(x => x.id), ['m:M:2026-12', 'm:M:2027-01']);
// vencimento ainda não chegou em 'ate': não entra
a.deepEqual(F.cobrancas([{ ...M, pagamento: { ...M.pagamento, vencimento: 10 } }], [], new Date(2027, 0, 5)).map(x => x.id), ['m:M:2026-12']);

// situação de cada cobrança
const cob = { id: 's:1', valor: 15000, vence: new Date(2026, 11, 7) };
a.equal(F.situacao(cob, [{ ref: 's:1', valor: 15000 }], new Date(2026, 11, 20)), 'recebido');

// pagamento parcial: pagou 100 de 150, ainda falta 50 e continua atrasado
const parcial = [{ ref: 's:1', valor: 10000, data: '2026-12-08' }];
a.equal(F.restante(cob, parcial), 5000);
a.equal(F.situacao(cob, parcial, new Date(2026, 11, 20)), 'atrasado');
// segundo pagamento quita
a.equal(F.situacao(cob, parcial.concat({ ref: 's:1', valor: 5000, data: '2026-12-15' }), new Date(2026, 11, 20)), 'recebido');
// desconto abate a dívida, mas não é dinheiro em caixa
const comDesc = [{ ref: 's:1', valor: 12000, desconto: 3000, data: '2026-12-08' }];
a.equal(F.restante(cob, comDesc), 0);
a.equal(F.situacao(cob, comDesc, new Date(2026, 11, 20)), 'recebido');
a.equal(F.pago(cob, comDesc), 12000);
a.equal(F.descontado(cob, comDesc), 3000);
// recebimento de outra cobrança não conta
a.equal(F.restante(cob, [{ ref: 's:9', valor: 15000 }]), 15000);

// conferência antes de gravar
const hoje20 = new Date(2026, 11, 20, 10);
a.equal(F.problemaBaixa(cob, [], 15000, 0, '2026-12-20', hoje20), null);
a.equal(F.problemaBaixa(cob, [], 0, 15000, '2026-12-20', hoje20), null); // só desconto (ex.: sessão de cortesia)
a.ok(/não entendido/.test(F.problemaBaixa(cob, [], null, 0, '2026-12-20', hoje20)));
a.ok(/Informe o valor/.test(F.problemaBaixa(cob, [], 0, 0, '2026-12-20', hoje20)));
a.ok(/Passa do que falta receber \(R\$ 50,00\)/.test(F.problemaBaixa(cob, parcial, 6000, 0, '2026-12-20', hoje20)));
a.ok(/Passa/.test(F.problemaBaixa(cob, [], 14000, 2000, '2026-12-20', hoje20))); // valor + desconto também conta
a.ok(/futuro/.test(F.problemaBaixa(cob, [], 15000, 0, '2026-12-21', hoje20)));
a.ok(/data/.test(F.problemaBaixa(cob, [], 15000, 0, '', hoje20)));
a.equal(F.situacao(cob, [], new Date(2026, 11, 20)), 'atrasado');
a.equal(F.situacao(cob, [], new Date(2026, 11, 7, 18)), 'aberto'); // vence hoje ainda não atrasou

// fluxo por mês: entrou pela data do dinheiro, não pela data da sessão
const r = [{ ref: 's:1', valor: 15000, data: '2027-01-02' }];
const d = [{ valor: 4000, data: '2026-12-10' }];
const m = F.meses(['2026-12', '2027-01'], F.cobrancas([A], sessoes, ate), r, d);
a.deepEqual(m[0], { mes: '2026-12', previsto: 30000, entrou: 0, saiu: 4000, saldo: -4000 });
a.deepEqual(m[1], { mes: '2027-01', previsto: 0, entrou: 15000, saiu: 0, saldo: 15000 });
// desconto sai do previsto do mês da cobrança; o dinheiro entra no mês em que foi pago
const md = F.meses(['2026-12', '2027-01'], F.cobrancas([A], sessoes, ate), [{ ref: 's:1', valor: 10000, desconto: 5000, data: '2027-01-02' }], []);
a.equal(md[0].previsto, 25000);
a.equal(md[0].entrou, 0);
a.equal(md[1].entrou, 10000);
a.deepEqual(F.janela(new Date(2026, 0, 15), 2, 1), ['2025-11', '2025-12', '2026-01', '2026-02']);

// reajuste: o que já foi cobrado não muda
(function () {
  var ate = new Date(2027, 1, 28, 23), assert = require('assert');
  function pg(modo, valor, venc) { return { modo: modo, valor: valor, vencimento: venc || 10, cobraFalta: false }; }
  function ses(id, a, m, d) { return { id: id, pacienteId: 'x', status: 'marcada', inicio: new Date(a, m, d, 14) }; }
  function ver(p, ss) { return F.cobrancas([p], ss || [], ate).map(function (c) { return c.id.replace('m:x:', '') + '=' + c.valor; }).join(' '); }
  var ss = [ses('1', 2026, 11, 10), ses('2', 2027, 0, 5), ses('3', 2027, 1, 5)];
  var p = { id: 'x', desde: '2026-12-01', pagamento: pg('sessao', 15000) };
  F.trocarCombinado(p, pg('sessao', 18000), '2027-01-05');
  assert.equal(ver(p, ss), 's:1=15000 s:2=18000 s:3=18000');
  F.trocarCombinado(p, pg('sessao', 20000), '2027-02-01');
  assert.equal(ver(p, ss), 's:1=15000 s:2=18000 s:3=20000');
  F.trocarCombinado(p, pg('sessao', 19000), '2027-01-01'); // refaz a partir de antes das trocas anteriores
  assert.equal(ver(p, ss), 's:1=15000 s:2=19000 s:3=19000');
  F.trocarCombinado(p, pg('sessao', 16000), '2026-12-01'); // correção desde o início
  assert.equal(ver(p, ss), 's:1=16000 s:2=16000 s:3=16000');
  F.trocarCombinado(p, pg('mensal', 60000), '2026-12-29'); // passa a mensal: dezembro segue por sessão
  assert.equal(ver(p, ss), 's:1=16000 2027-01=60000 2027-02=60000');
  F.trocarCombinado(p, null, '2027-02-01'); // deixou de cobrar
  assert.equal(ver(p, ss), 's:1=16000 2027-01=60000');
  p = { id: 'x', desde: '2026-12-01', pagamento: pg('mensal', 50000, 5) };
  F.trocarCombinado(p, pg('mensal', 55000, 20), '2027-01-10'); // muda valor e vencimento no meio do mês
  assert.equal(ver(p), '2026-12=50000 2027-01=50000 2027-02=55000');
})();
console.log('ok: financeiro passou');
