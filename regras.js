/* Regras do consultório, sem nada de tela. Testadas em regras.teste.js. */
(function (raiz) {
  function fimDe(s) { return s.inicio.getTime() + s.minutos * 60000; }

  function situacao(sessao, agora) {
    if (sessao.status === 'desmarcada') return 'desmarcada';
    if (sessao.status === 'falta') return 'falta';
    if (sessao.registro) return 'registrada';
    return fimDe(sessao) <= agora ? 'pendente' : 'futura';
  }

  /* Sessão desmarcada libera o horário; remarcar não bate com ela mesma. */
  function conflito(nova, sessoes) {
    var ini = nova.inicio.getTime(), fim = fimDe(nova);
    return sessoes.find(function (s) {
      if (s.status === 'desmarcada' || (nova.id && s.id === nova.id)) return false;
      return ini < fimDe(s) && s.inicio.getTime() < fim;
    }) || null;
  }

  /* Mesma hora local toda semana, inclusive a primeira. Quem chama dá o id. */
  function repetir(sessao, vezes) {
    var lista = [];
    for (var i = 0; i < vezes; i++) {
      var d = new Date(sessao.inicio);
      d.setDate(d.getDate() + 7 * i);
      lista.push({ pacienteId: sessao.pacienteId, inicio: d, minutos: sessao.minutos, status: 'marcada', registro: null });
    }
    return lista;
  }

  function anteriores(sessao, sessoes) {
    return sessoes.filter(function (s) {
      return s.pacienteId === sessao.pacienteId && s.registro && s.inicio < sessao.inicio;
    }).sort(function (a, b) { return b.inicio - a.inicio; });
  }

  /* Ao encerrar, desmarca as sessões que ainda não aconteceram. Devolve quantas. */
  function encerrar(pacienteId, sessoes, agora) {
    var n = 0;
    sessoes.forEach(function (s) {
      if (s.pacienteId === pacienteId && situacao(s, agora) === 'futura') { s.status = 'desmarcada'; n++; }
    });
    return n;
  }

  /* O que falta para o registro poder ser salvo. Tarefa é opcional. */
  function faltando(r) {
    var f = [];
    if (!r.tema.trim()) f.push('o tema da sessão');
    if (!r.tecnicas.length && !r.trabalho.trim()) f.push('o que foi trabalhado');
    if (!r.evolucao.trim()) f.push('como a pessoa respondeu');
    if (!r.proximo.trim()) f.push('o próximo passo');
    return f;
  }

  function faltandoFicha(f) {
    var o = [];
    if (!f.demanda.trim()) o.push('o que trouxe a pessoa');
    if (!f.objetivos.trim()) o.push('os objetivos do trabalho');
    return o;
  }

  function ponto(t) { t = t.trim(); return !t || /[.!?]$/.test(t) ? t : t + '.'; }
  function linha(rotulo, t) { return t && t.trim() ? rotulo + ': ' + ponto(t) : null; }
  function juntar(l) { return l.filter(Boolean).join('\n'); }

  function montarTexto(r) {
    var feito = [];
    if (r.tecnicas.length) feito.push(ponto(r.tecnicas.join(', ')));
    if (r.trabalho.trim()) feito.push(ponto(r.trabalho));
    return juntar([linha('Tema da sessão', r.tema), feito.length ? 'Procedimentos: ' + feito.join(' ') : null,
      linha('Evolução', r.evolucao), linha('Tarefa combinada', r.tarefa), linha('Próximo passo', r.proximo)]);
  }

  function montarFicha(f) {
    return juntar([linha('Demanda', f.demanda), linha('Histórico relevante', f.historico),
      linha('Objetivos do trabalho', f.objetivos), linha('Combinados', f.combinados)]);
  }

  function dataBR(d) { return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }

  /* Prontuário inteiro em texto: para imprimir ou entregar ao paciente que pedir. */
  function montarProntuario(p, sessoes, psicologa) {
    var partes = ['PRONTUÁRIO PSICOLÓGICO', '',
      juntar(['Paciente: ' + p.nome, p.nascimento ? 'Nascimento: ' + dataBR(new Date(p.nascimento + 'T12:00')) : null,
        'Início do acompanhamento: ' + dataBR(new Date(p.desde + 'T12:00'))])];
    partes.push('', 'FICHA INICIAL', p.ficha ? montarFicha(p.ficha) : '(não preenchida)', '', 'EVOLUÇÃO');
    sessoes.filter(function (s) { return s.pacienteId === p.id && (s.registro || s.status === 'falta'); })
      .sort(function (a, b) { return a.inicio - b.inicio; })
      .forEach(function (s) {
        partes.push('', dataBR(s.inicio) + (s.status === 'falta' ? ' — Paciente faltou.' : ''));
        if (s.registro) partes.push(montarTexto(s.registro));
      });
    if (p.encerrado) partes.push('', 'ENCERRAMENTO', juntar(['Data: ' + dataBR(new Date(p.encerrado.data + 'T12:00')),
      'Motivo: ' + p.encerrado.motivo, linha('Detalhes', p.encerrado.detalhes)]));
    partes.push('', psicologa.nome + ' — Psicóloga, CRP ' + psicologa.crp);
    return partes.join('\n');
  }

  var ROTULO = { futura: 'Marcada', pendente: 'Falta o registro', registrada: 'Registro feito', falta: 'Faltou', desmarcada: 'Desmarcada' };
  function deIso(t) { return t ? dataBR(new Date(t + 'T12:00')) : ''; }
  function hora(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  /* Tudo o que o app guarda, em abas de planilha, para ler no Excel mesmo sem o app.
     Primeira aba: Resumo. Depois uma aba por paciente (em acompanhamento primeiro): cadastro, ficha e uma linha por sessão. */
  function tabelas(D, agora) {
    var ps = D.pacientes.slice().sort(function (a, b) { return (!!a.encerrado - !!b.encerrado) || a.nome.localeCompare(b.nome); });
    function sessoesDe(p) { return D.sessoes.filter(function (s) { return s.pacienteId === p.id; }).sort(function (a, b) { return a.inicio - b.inicio; }); }
    function situacaoDe(p) { return p.encerrado ? 'Encerrado em ' + deIso(p.encerrado.data) + ' (' + p.encerrado.motivo + ')' : 'Em acompanhamento'; }

    var resumo = [['Psicóloga', D.psicologa.nome + ', CRP ' + D.psicologa.crp], ['Atualizado em', dataBR(agora) + ' ' + hora(agora)],
      ['Atenção', 'Cópia só para leitura e segurança. Mudanças feitas aqui não voltam para o app.'], [],
      ['Paciente', 'Situação', 'Início', 'Sessões registradas', 'Faltas', 'Próxima sessão']];
    var abas = [{ nome: 'Resumo', linhas: resumo, negrito: [4], congelar: 5 }];

    ps.forEach(function (p) {
      var ss = sessoesDe(p), f = p.ficha || {}, e = p.encerrado || {};
      var prox = ss.find(function (s) { return situacao(s, agora) === 'futura'; });
      resumo.push([p.nome, situacaoDe(p), deIso(p.desde), String(ss.filter(function (s) { return s.registro; }).length),
        String(ss.filter(function (s) { return s.status === 'falta'; }).length), prox ? dataBR(prox.inicio) + ' ' + hora(prox.inicio) : '']);
      // cadastro e ficha ficam nas colunas largas (D em diante), alinhadas com o texto das sessões
      var linhas = [
        ['Cadastro', '', '', 'Paciente', 'Nascimento', 'Telefone', 'Contato de emergência', 'Início', 'Situação'],
        ['', '', '', p.nome, deIso(p.nascimento), p.telefone, p.emergencia, deIso(p.desde), situacaoDe(p)], [],
        ['Ficha inicial', '', '', 'Demanda', 'Histórico relevante', 'Objetivos do trabalho', 'Combinados', 'Encerramento'],
        ['', '', '', f.demanda, f.historico, f.objetivos, f.combinados, e.detalhes], [],
        ['Data', 'Hora', 'Situação', 'Tema', 'Técnicas', 'O que foi trabalhado', 'Evolução', 'Tarefa', 'Próximo passo', 'Registro escrito em']];
      ss.forEach(function (s) {
        var r = s.registro || {};
        linhas.push([dataBR(s.inicio), hora(s.inicio), ROTULO[situacao(s, agora)], r.tema, (r.tecnicas || []).join(', '),
          r.trabalho, r.evolucao, r.tarefa, r.proximo, deIso(r.escritoEm)]);
      });
      abas.push({ nome: p.nome, linhas: linhas, negrito: [0, 3, 6] });
    });
    return abas;
  }

  var api = { tabelas: tabelas, situacao: situacao, conflito: conflito, repetir: repetir, anteriores: anteriores, encerrar: encerrar,
    faltando: faltando, faltandoFicha: faltandoFicha, montarTexto: montarTexto, montarFicha: montarFicha, montarProntuario: montarProntuario };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Regras = api;
})(this);
