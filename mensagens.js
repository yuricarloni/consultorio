/* Mensagens de WhatsApp, sem nada de tela. Testado em mensagens.teste.js.
   O app só monta o texto e abre a conversa: quem envia é a psicóloga.
   O texto não fala em terapia nem em sessão, porque pode aparecer na tela bloqueada do celular do paciente. */
(function (raiz) {
  function dia0(d) { d = new Date(d); d.setHours(0, 0, 0, 0); return d; }
  function primeiro(nome) { return String(nome || '').trim().split(/\s+/)[0]; }

  /* "(11) 98765-4321" -> "5511987654321". Com + na frente, respeita o país digitado. Sem DDD -> null. */
  function numero(tel) {
    var t = String(tel || '').trim(), d = t.replace(/\D/g, '');
    if (t[0] === '+') return d.length >= 8 && d.length <= 15 ? d : null;
    d = d.replace(/^0+/, '');
    if (d.length === 10 || d.length === 11) return '55' + d;
    return /^55\d{10,11}$/.test(d) ? d : null;
  }
  function link(tel, texto) {
    var n = numero(tel);
    return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto) : null;
  }

  function oi(paciente, psicologa) {
    var quem = primeiro(psicologa);
    return 'Oi, ' + primeiro(paciente) + ', tudo bem?' + (quem ? ' Aqui é ' + quem + '.' : '');
  }

  function lembrete(paciente, psicologa, inicio, agora) {
    var n = Math.round((dia0(inicio) - dia0(agora)) / 864e5),
      dia = inicio.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }),
      hora = String(inicio.getHours()).padStart(2, '0') + ':' + String(inicio.getMinutes()).padStart(2, '0');
    return oi(paciente, psicologa) + ' Passando para lembrar do nosso horário ' +
      (n === 0 ? 'de hoje' : n === 1 ? 'de amanhã, ' + dia : 'de ' + dia) + ', às ' + hora + '. Posso confirmar?';
  }

  /* itens: [{ descricao, valor }] com o que falta em cada cobrança, já formatado em reais. */
  function cobranca(paciente, psicologa, itens, total, pix) {
    var linhas = itens.map(function (i) { return '• ' + i.descricao.replace(/^(Sessão|Falta) /, '') + ': ' + i.valor; });
    return oi(paciente, psicologa) + ' Segue o valor em aberto:\n\n' + linhas.join('\n') +
      (itens.length > 1 ? '\n\nTotal: ' + total : '') + (pix ? '\n\nChave Pix: ' + pix : '') +
      '\n\nSe já tiver pago, pode desconsiderar e me avisar, por favor. Agradeço!';
  }

  /* Sessões que pedem lembrete: as do próximo dia com sessão, até 3 dias à frente (sexta já mostra segunda). */
  function paraLembrar(sessoes, agora) {
    var amanha = dia0(agora), fim = dia0(agora);
    amanha.setDate(amanha.getDate() + 1); fim.setDate(fim.getDate() + 4);
    var l = sessoes.filter(function (s) { return s.status === 'marcada' && !s.registro && s.inicio >= amanha && s.inicio < fim; })
      .sort(function (a, b) { return a.inicio - b.inicio; });
    return l.filter(function (s) { return +dia0(s.inicio) === +dia0(l[0].inicio); });
  }

  var api = { numero: numero, link: link, lembrete: lembrete, cobranca: cobranca, paraLembrar: paraLembrar };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Mensagens = api;
})(this);
