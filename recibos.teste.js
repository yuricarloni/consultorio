// Rodar: node recibos.teste.js
const a = require('assert'), R = require('./recibos.js');

// CPF: aceita com ou sem pontuação, recusa dígito errado, repetido e incompleto (números de teste, fictícios)
a.ok(R.cpfValido('529.982.247-25') && R.cpfValido('11144477735'));
for (const ruim of ['52998224724', '11111111111', '5299822472', '', null]) a.ok(!R.cpfValido(ruim), String(ruim));
a.equal(R.formatarCpf('52998224725'), '529.982.247-25');

const A = { id: 'A', cpf: '52998224725' }, B = { id: 'B', cpf: '12345678909', cpfPagador: '52998224725' }, C = { id: 'C' };
const rec = (id, pacienteId, data, valor, mais) => ({ id, pacienteId, data, valor, ...mais });
const rs = [rec('3', 'B', '2026-03-10', 118050), rec('1', 'A', '2026-01-05', 15000), rec('2', 'C', '2026-02-01', 9000),
  rec('4', 'A', '2026-04-01', 0, { desconto: 500 }), rec('5', 'A', '2025-12-30', 15000), rec('6', 'A', '2026-01-02', 15000, { recibo: { em: '2026-01-03' } })];

// separa por situação, em ordem de data; só desconto e outro ano ficam de fora
const s = R.separar(rs, [A, B, C], 2026), ids = l => l.map(x => x.id);
a.deepEqual([ids(s.prontos), ids(s.semCpf), ids(s.feitos)], [['1', '3'], ['2'], ['6']]);
// CPF de quem paga errado também segura o recibo
a.deepEqual(ids(R.separar(rs, [A, { ...B, cpfPagador: '123' }, C], 2026).semCpf), ['2', '3']);

// arquivo: 16 campos, vírgula decimal sem milhar, pagador diferente do paciente, 1 byte por letra
const bytes = R.arquivo(s.prontos, [A, B, C], '111.444.777-35'), txt = Buffer.from(bytes).toString('latin1');
a.equal(txt, '05/01/2026;R01.001.001;255;150,00;;Atendimento psicológico;PF;52998224725;52998224725;;;;;S;11144477735;\r\n' +
  '10/03/2026;R01.001.001;255;1180,50;;Atendimento psicológico;PF;52998224725;12345678909;;;;;S;11144477735;\r\n');
txt.trim().split('\r\n').forEach(l => a.equal(l.split(';').length, 16));
a.equal(bytes.length, txt.length);

// recusas
a.throws(() => R.arquivo([], [A], '11144477735'), /pelo menos um/);
a.throws(() => R.arquivo(s.prontos, [A, B], ''), /seu CPF/);
a.throws(() => R.arquivo([rs[1], rs[4]], [A], '11144477735'), /mesmo ano/);
a.throws(() => R.arquivo(Array(1001).fill(rs[1]), [A], '11144477735'), /1\.000/);

// em janeiro e fevereiro abre no ano anterior, se sobrou recibo
a.equal(R.anoInicial(rs, [A, B, C], new Date(2027, 1, 28)), 2026);
a.equal(R.anoInicial(rs, [A, B, C], new Date(2027, 2, 1)), 2027);
a.equal(R.anoInicial([], [], new Date(2027, 0, 5)), 2027);

console.log('ok: recibos passou');
