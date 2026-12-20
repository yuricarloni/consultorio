// Rodar: node cofre.teste.js
const a = require('assert'), C = require('./cofre.js');
(async () => {
  const dados = { pacientes: [{ nome: 'Ana — ção' }], n: 1 };
  const ch = await C.nova('senha certa');
  const t1 = await C.selar(ch, dados), t2 = await C.selar(ch, dados);
  a.ok(!t1.includes('Ana'), 'texto cifrado não pode mostrar o nome');
  a.notEqual(t1, t2, 'cada gravação usa iv novo');
  const aberto = await C.abrir(t1, 'senha certa');
  a.deepEqual(aberto.dados, dados);
  // a chave devolvida continua gravando algo que abre com a mesma senha
  a.deepEqual((await C.abrir(await C.selar(aberto.ch, { x: 2 }), 'senha certa')).dados, { x: 2 });
  await a.rejects(C.abrir(t1, 'senha errada'), /Senha errada/);
  await a.rejects(C.abrir('qualquer coisa', 'x'), /não é uma cópia/);
  // mexer num byte do arquivo é detectado (não abre dado adulterado)
  const e = JSON.parse(t1); e.dados = (e.dados[0] === 'A' ? 'B' : 'A') + e.dados.slice(1);
  await a.rejects(C.abrir(JSON.stringify(e), 'senha certa'));
  console.log('ok: cofre passou');
})().catch(e => { console.error(e); process.exit(1); });
