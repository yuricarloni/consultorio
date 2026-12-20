// Rodar: node regras.teste.js
const a = require('assert'), R = require('./regras.js');
const s = (h, m = 50, registro = null, pacienteId = 'A', extra = {}) => ({ pacienteId, inicio: new Date(2026, 11, 21, h), minutos: m, status: 'marcada', registro, ...extra });
const r = { tema: 'x', tecnicas: ['Psicoeducação'], trabalho: '', evolucao: 'y.', tarefa: '', proximo: 'z' };
const depois = new Date(2026, 11, 22);

// situação
a.equal(R.situacao(s(9), new Date(2026, 11, 21, 9, 49)), 'futura');
a.equal(R.situacao(s(9), new Date(2026, 11, 21, 9, 50)), 'pendente');
a.equal(R.situacao(s(9, 50, r), depois), 'registrada');
a.equal(R.situacao(s(9, 50, null, 'A', { status: 'falta' }), depois), 'falta');
a.equal(R.situacao(s(9, 50, null, 'A', { status: 'desmarcada' }), depois), 'desmarcada');
// conflito: sobrepor acusa, encostar não
a.ok(R.conflito(s(9), [s(9)]));
a.equal(R.conflito(s(10), [s(9, 60)]), null);
a.ok(R.conflito(s(10), [s(9, 61)]));
// desmarcada libera o horário; remarcar não bate consigo mesma
a.equal(R.conflito(s(9), [s(9, 50, null, 'A', { status: 'desmarcada' })]), null);
a.equal(R.conflito(s(9, 50, null, 'A', { id: 'x' }), [s(9, 50, null, 'A', { id: 'x' })]), null);
a.ok(R.conflito(s(9, 50, null, 'A', { id: 'x' }), [s(9, 50, null, 'A', { id: 'y' })]));
// repetição cruza o ano mantendo hora e dia da semana
const rep = R.repetir(s(14), 8);
a.equal(rep.length, 8);
a.ok(rep.every(x => x.inicio.getHours() === 14 && x.inicio.getDay() === 1 && x.status === 'marcada'));
a.equal(rep[2].inicio.getFullYear(), 2027);
// histórico não mistura pacientes
a.equal(R.anteriores(s(15), [s(9, 50, r, 'B'), s(10, 50, r), s(11)]).length, 1);
// encerrar desmarca só as futuras daquele paciente
const lista = [s(9, 50, r), s(9 + 24 * 2), s(10 + 24 * 2, 50, null, 'B')];
a.equal(R.encerrar('A', lista, depois), 1);
a.deepEqual(lista.map(x => x.status), ['marcada', 'desmarcada', 'marcada']);
// registro
a.deepEqual(R.faltando(r), []);
a.equal(R.faltando({ ...r, tecnicas: [], evolucao: ' ' }).length, 2);
a.equal(R.montarTexto(r), 'Tema da sessão: x.\nProcedimentos: Psicoeducação.\nEvolução: y.\nPróximo passo: z.');
// ficha
const f = { demanda: 'ansiedade', historico: '', objetivos: 'reduzir evitação', combinados: '' };
a.deepEqual(R.faltandoFicha(f), []);
a.equal(R.faltandoFicha({ ...f, objetivos: ' ' }).length, 1);
a.equal(R.montarFicha(f), 'Demanda: ansiedade.\nObjetivos do trabalho: reduzir evitação.');
// prontuário: inclui ficha, registros e faltas em ordem; não inclui desmarcadas nem outro paciente
const p = { id: 'A', nome: 'Ana', nascimento: '', desde: '2026-12-01', ficha: f, encerrado: { data: '2026-12-30', motivo: 'Alta', detalhes: '' } };
const pr = R.montarProntuario(p, [s(11, 50, null, 'A', { status: 'falta' }), s(9, 50, r), s(10, 50, r, 'B'), s(12, 50, null, 'A', { status: 'desmarcada' })], { nome: 'Kelly', crp: '06/1' });
a.ok(pr.includes('Demanda: ansiedade.'));
a.equal(pr.match(/21\/12\/2026/g).length, 2);
a.ok(pr.indexOf('Tema da sessão') < pr.indexOf('faltou'));
a.ok(pr.includes('Motivo: Alta') && pr.endsWith('Kelly — Psicóloga, CRP 06/1'));
console.log('ok: todas as regras passaram');
