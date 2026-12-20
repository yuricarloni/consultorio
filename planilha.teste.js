// Rodar: node planilha.teste.js [caminho-de-saida.xlsx]
const a = require('assert'), fs = require('fs'), P = require('./planilha.js'), R = require('./regras.js');
// CRC32 conhecido (o mesmo que o zip usa)
a.equal(P.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
a.deepEqual([0, 25, 26, 27, 701, 702].map(P.coluna), ['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
// nomes de aba: tira caracteres proibidos, corta em 31, não repete
const u = {};
a.equal(P.nomeAba('Resumo', u), 'Resumo');
a.equal(P.nomeAba('resumo', u), 'resumo (2)');
a.equal(P.nomeAba('A/B?[x]', u), 'A B  x');
a.equal(P.nomeAba('x'.repeat(40), u).length, 31);
a.equal(P.nomeAba('x'.repeat(40), u), 'x'.repeat(27) + ' (2)');

const D = {
  psicologa: { nome: 'Kelly', crp: '06/1' },
  pacientes: [
    { id: 'z', nome: 'Zeca', nascimento: '', telefone: '', emergencia: '', desde: '2026-11-01', ficha: null, encerrado: { data: '2026-12-01', motivo: 'Alta', detalhes: 'ok' } },
    { id: 'a', nome: 'Ana & <Cia> "ção"', nascimento: '1990-05-02', telefone: '', emergencia: '', desde: '2026-12-01',
      ficha: { demanda: 'ansiedade\nno trabalho', historico: '', objetivos: 'x', combinados: '' }, encerrado: null }],
  sessoes: [
    { id: '2', pacienteId: 'a', inicio: new Date(2026, 11, 28, 14), minutos: 50, status: 'falta', registro: null },
    { id: '1', pacienteId: 'a', inicio: new Date(2026, 11, 21, 14), minutos: 50, status: 'marcada',
      registro: { tema: '=HYPERLINK("x")', tecnicas: ['A', 'B'], trabalho: '', evolucao: 'ok\u0007', tarefa: '', proximo: 'y', escritoEm: '2026-12-21' } },
    { id: '3', pacienteId: 'a', inicio: new Date(2027, 0, 4, 14), minutos: 50, status: 'marcada', registro: null }]
};
const abas = R.tabelas(D, new Date(2026, 11, 29));
// Resumo primeiro, depois quem está em acompanhamento, encerrados no fim
a.deepEqual(abas.map(x => x.nome), ['Resumo', 'Ana & <Cia> "ção"', 'Zeca']);
a.deepEqual(abas[0].linhas[5], ['Ana & <Cia> "ção"', 'Em acompanhamento', '01/12/2026', '1', '1', '04/01/2027 14:00']);
const ana = abas[1].linhas;
a.equal(ana[1][3], 'Ana & <Cia> "ção"');
a.equal(ana[4][3], 'ansiedade\nno trabalho');
// sessões em ordem de data, uma por linha, a partir da linha 8
a.deepEqual(ana.slice(7).map(l => l[0] + ' ' + l[2]), ['21/12/2026 Registro feito', '28/12/2026 Faltou', '04/01/2027 Marcada']);
a.deepEqual(ana[7].slice(3, 5), ['=HYPERLINK("x")', 'A, B']);
a.equal(abas[2].linhas[4][7], 'ok', 'detalhe do encerramento na ficha');

const bytes = P.xlsx(abas);
a.equal(String.fromCharCode(bytes[0], bytes[1]), 'PK', 'é um zip');
const txt = Buffer.from(bytes).toString('utf8');
a.ok(txt.includes('Ana &amp; &lt;Cia&gt; &quot;ção&quot;'), 'texto escapado no XML');
a.ok(!txt.includes('\u0007'), 'caractere inválido removido');
a.ok(!txt.includes('<f>'), 'nenhuma fórmula');
fs.writeFileSync(process.argv[2] || 'teste.xlsx', bytes);
console.log('ok: planilha passou');
