/* Recibos do Receita Saúde em lote, sem nada de tela. Testado em recibos.teste.js.
   Monta o CSV que o Carnê-Leão Web importa (Escrituração > Importar Escrituração). Formato: manual do Receita Saúde, pergunta 24.
   Aqui nada é emitido: o recibo só existe depois que a psicóloga importa o arquivo no site da Receita. */
(function (raiz) {
  var LIMITE = 1000, RENDIMENTO = 'R01.001.001', PSICOLOGO = '255', DESCRICAO = 'Atendimento psicológico';

  function digitos(t) { return String(t == null ? '' : t).replace(/\D/g, ''); }

  /* Confere os dois dígitos verificadores. Pega erro de digitação, não diz se o CPF existe. */
  function cpfValido(t) {
    var c = digitos(t);
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    return [9, 10].every(function (n) {
      for (var s = 0, i = 0; i < n; i++) s += c[i] * (n + 1 - i);
      return s * 10 % 11 % 10 === Number(c[n]);
    });
  }
  function formatarCpf(t) { return digitos(t).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'); }

  /* Recebimentos do ano, separados: prontos para o arquivo, sem CPF no cadastro, e os que já têm recibo.
     Baixa só com desconto (valor 0) não é pagamento e fica de fora. */
  function separar(recebimentos, pacientes, ano) {
    var r = { prontos: [], semCpf: [], feitos: [] };
    recebimentos.filter(function (x) { return x.valor > 0 && x.data.slice(0, 4) === String(ano); })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; })
      .forEach(function (x) {
        var p = pacientes.find(function (y) { return y.id === x.pacienteId; });
        if (x.recibo) r.feitos.push(x);
        else if (p && cpfValido(p.cpf) && (!p.cpfPagador || cpfValido(p.cpfPagador))) r.prontos.push(x);
        else r.semCpf.push(x);
      });
    return r;
  }

  /* 16 campos por linha, separados por ponto e vírgula. Os vazios são exigidos vazios pela Receita. */
  function linha(x, p, cpfProfissional) {
    return [x.data.split('-').reverse().join('/'), RENDIMENTO, PSICOLOGO,
      Math.floor(x.valor / 100) + ',' + String(x.valor % 100).padStart(2, '0'), '', DESCRICAO, 'PF',
      digitos(p.cpfPagador || p.cpf), digitos(p.cpf), '', '', '', '', 'S', digitos(cpfProfissional), ''].join(';');
  }

  /* Bytes do arquivo em Windows-1252, como o modelo da Receita (UTF-8 estragaria os acentos). */
  function arquivo(lista, pacientes, cpfProfissional) {
    if (!lista.length) throw new Error('Escolha pelo menos um pagamento.');
    if (lista.length > LIMITE) throw new Error('A Receita aceita até 1.000 recibos por arquivo.');
    if (!cpfValido(cpfProfissional)) throw new Error('Informe o seu CPF.');
    if (lista.some(function (x) { return x.data.slice(0, 4) !== lista[0].data.slice(0, 4); })) throw new Error('Todos os pagamentos do arquivo precisam ser do mesmo ano.');
    var txt = lista.map(function (x) {
      return linha(x, pacientes.find(function (p) { return p.id === x.pacienteId; }), cpfProfissional) + '\r\n';
    }).join('');
    return Uint8Array.from(txt, function (c) { return c.charCodeAt(0); });
  }

  /* Ano que a tela mostra ao abrir: em janeiro e fevereiro ainda dá para emitir os do ano anterior. */
  function anoInicial(recebimentos, pacientes, agora) {
    var ano = agora.getFullYear(), a = separar(recebimentos, pacientes, ano - 1);
    return agora.getMonth() < 2 && a.prontos.length + a.semCpf.length ? ano - 1 : ano;
  }

  var api = { digitos: digitos, cpfValido: cpfValido, formatarCpf: formatarCpf, separar: separar, arquivo: arquivo, anoInicial: anoInicial };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Recibos = api;
})(this);
