const a = require('assert'), M = require('./mensagens.js');
a.equal(M.numero('(11) 98765-4321'), '5511987654321');
a.equal(M.numero('011 98765-4321'), '5511987654321');
a.equal(M.numero('55 11 98765-4321'), '5511987654321');
a.equal(M.numero('(55) 99876-5432'), '5555998765432'); // DDD 55 (RS), não é o país
a.equal(M.numero('+351 912 345 678'), '351912345678');
a.equal(M.numero('98765-4321'), null); // sem DDD
a.equal(M.numero(''), null);
a.equal(M.link('11987654321', 'a & b\nç'), 'https://wa.me/5511987654321?text=a%20%26%20b%0A%C3%A7');
const agora = new Date(2026, 11, 29, 18, 30), d = (dia, h) => new Date(2026, 11, dia, h);
a.equal(M.lembrete('Marina Souza', 'Ana Lima', d(30, 9), agora),
  'Oi, Marina, tudo bem? Aqui é Ana. Passando para lembrar do nosso horário de amanhã, quarta-feira, 30 de dezembro, às 09:00. Posso confirmar?');
a.match(M.lembrete('Marina', '', d(29, 20), agora), /tudo bem\? Passando .* de hoje, às 20:00/);
a.match(M.lembrete('Marina', '', d(31, 20), agora), /horário de quinta-feira, 31 de dezembro, às 20:00/);
const c = M.cobranca('Marina', 'Ana', [{ descricao: 'Sessão 21/12/2026', valor: 'R$ 150,00' }, { descricao: 'Mensalidade 12/2026', valor: 'R$ 30,00' }], 'R$ 180,00', 'ana@x.com');
a.ok(c.includes('• 21/12/2026: R$ 150,00\n• Mensalidade 12/2026: R$ 30,00\n\nTotal: R$ 180,00\n\nChave Pix: ana@x.com'));
a.ok(!/sess|terapia|psic/i.test(c));
a.ok(!/Total|Pix/.test(M.cobranca('Marina', 'Ana', [{ descricao: 'Falta 21/12/2026', valor: 'R$ 1,00' }], 'R$ 1,00', '')));
const s = (dia, h, status) => ({ inicio: d(dia, h), status: status || 'marcada', registro: null });
a.deepEqual(M.paraLembrar([s(29, 20), s(31, 9), s(30, 14), s(30, 9), s(30, 10, 'desmarcada')], agora).map(x => x.inicio.getHours()), [9, 14]);
a.equal(M.paraLembrar([s(31, 9)], agora).length, 1);
a.equal(M.paraLembrar([], agora).length, 0);
console.log('ok: mensagens passou');
