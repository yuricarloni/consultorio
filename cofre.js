/* Cofre: transforma os dados em texto cifrado com a senha (e volta). Testado em cofre.teste.js.
   AES-GCM 256 com chave derivada da senha por PBKDF2-SHA256. Sem a senha, ninguém lê, nem a Kelly. */
(function (raiz) {
  var c = raiz.crypto || globalThis.crypto, ITER = 600000;

  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function de64(t) { var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

  /* Lento de propósito (~meio segundo): dificulta chutar senhas. Feito uma vez ao abrir. */
  function chave(senha, sal) {
    return c.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return c.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITER, hash: 'SHA-256' }, base,
        { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }).then(function (k) { return { k: k, sal: sal }; });
  }

  function nova(senha) { return chave(senha, c.getRandomValues(new Uint8Array(16))); }

  /* iv novo a cada vez: com AES-GCM, repetir iv com a mesma chave quebra o sigilo. */
  function selar(ch, dados) {
    var iv = c.getRandomValues(new Uint8Array(12));
    return c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, ch.k, new TextEncoder().encode(JSON.stringify(dados))).then(function (ct) {
      return JSON.stringify({ cofre: 1, sal: b64(ch.sal), iv: b64(iv), dados: b64(new Uint8Array(ct)) });
    });
  }

  /* Devolve { dados, ch }. Senha errada ou arquivo estranho: erro com mensagem para a tela. */
  function abrir(texto, senha) {
    var e;
    try { e = JSON.parse(texto); } catch (x) { e = null; }
    if (!e || e.cofre !== 1) return Promise.reject(new Error('Este arquivo não é uma cópia do consultório.'));
    return chave(senha, de64(e.sal)).then(function (ch) {
      return c.subtle.decrypt({ name: 'AES-GCM', iv: de64(e.iv) }, ch.k, de64(e.dados)).then(function (pt) {
        return { dados: JSON.parse(new TextDecoder().decode(pt)), ch: ch };
      }, function () { throw new Error('Senha errada.'); });
    });
  }

  var api = { nova: nova, selar: selar, abrir: abrir };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Cofre = api;
})(this);
