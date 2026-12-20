/* Planilha .xlsx feita na mão, sem biblioteca. Testada em planilha.teste.js.
   Um .xlsx é um .zip com alguns arquivos XML dentro; aqui o zip é "sem compressão" (mais simples e o Excel aceita). */
(function (raiz) {
  var enc = new TextEncoder();

  /* ---- zip ---- */
  var TAB = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TAB[n] = c >>> 0; }
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = TAB[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function zip(arquivos) {
    var partes = [], central = [], pos = 0;
    function cab(tam) { var b = new DataView(new ArrayBuffer(tam)); return b; }
    arquivos.forEach(function (a) {
      var nome = enc.encode(a.nome), dados = typeof a.dados === 'string' ? enc.encode(a.dados) : a.dados, crc = crc32(dados);
      var l = cab(30);
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); // 0x0800: nomes em UTF-8
      l.setUint16(8, 0, true); l.setUint16(10, 0, true); l.setUint16(12, 0x21, true);
      l.setUint32(14, crc, true); l.setUint32(18, dados.length, true); l.setUint32(22, dados.length, true);
      l.setUint16(26, nome.length, true); l.setUint16(28, 0, true);
      var cd = cab(46);
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
      cd.setUint16(10, 0, true); cd.setUint16(12, 0, true); cd.setUint16(14, 0x21, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, dados.length, true); cd.setUint32(24, dados.length, true);
      cd.setUint16(28, nome.length, true); cd.setUint32(42, pos, true);
      partes.push(new Uint8Array(l.buffer), nome, dados);
      central.push(new Uint8Array(cd.buffer), nome);
      pos += 30 + nome.length + dados.length;
    });
    var tamCentral = central.reduce(function (s, u) { return s + u.length; }, 0), fim = cab(22);
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
    var tudo = partes.concat(central, [new Uint8Array(fim.buffer)]), out = new Uint8Array(pos + tamCentral + 22), o = 0;
    tudo.forEach(function (u) { out.set(u, o); o += u.length; });
    return out;
  }

  /* ---- xlsx ---- */
  var NS = 'http://schemas.openxmlformats.org/', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  // tira caracteres que o XML não aceita (vêm de colar texto de outros programas)
  function esc(t) { return String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function coluna(i) { var s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }

  /* Tudo vira texto (inlineStr): nada é lido como fórmula, então um "=..." digitado não executa nada. */
  function folha(linhas, negrito, congelar) {
    var larg = [];
    linhas.forEach(function (l) { l.forEach(function (v, i) { larg[i] = Math.min(50, Math.max(larg[i] || 8, String(v == null ? '' : v).length + 2)); }); });
    var cols = larg.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('');
    var dados = linhas.map(function (l, r) {
      return '<row r="' + (r + 1) + '">' + l.map(function (v, i) {
        if (v == null || v === '') return '';
        return '<c r="' + coluna(i) + (r + 1) + '" t="inlineStr" s="' + (negrito.indexOf(r) >= 0 ? 1 : 2) + '"><is><t xml:space="preserve">' + esc(String(v).slice(0, 32000)) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var vista = congelar ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + congelar + '" topLeftCell="A' + (congelar + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
    return XML + '<worksheet xmlns="' + NS + 'spreadsheetml/2006/main">' + vista +
      (cols ? '<cols>' + cols + '</cols>' : '') + '<sheetData>' + dados + '</sheetData></worksheet>';
  }

  var ESTILOS = XML + '<styleSheet xmlns="' + NS + 'spreadsheetml/2006/main">' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  /* Nome de aba que o Excel aceita: até 31 letras, sem : \ / ? * [ ], sem repetir (maiúscula = minúscula). */
  function nomeAba(nome, usados) {
    var base = String(nome).replace(/[:\\\/?*\[\]]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sem nome', n = base, i = 2;
    while (usados[n.toLowerCase()]) { var suf = ' (' + i++ + ')'; n = base.slice(0, 31 - suf.length) + suf; }
    usados[n.toLowerCase()] = true;
    return n;
  }

  /* abas: [{ nome, linhas: [[...], ...], negrito: [linhas em negrito], congelar: nº de linhas fixas no topo }].
     Devolve os bytes do .xlsx. O nome passa por nomeAba, então dá para mandar o nome do paciente como está. */
  function xlsx(abas) {
    var usados = {};
    abas = abas.map(function (a) { return { nome: nomeAba(a.nome, usados), linhas: a.linhas, negrito: a.negrito || [0], congelar: a.congelar }; });
    var R = NS + 'officeDocument/2006/relationships', T = 'application/vnd.openxmlformats-';
    var arq = [
      { nome: '[Content_Types].xml', dados: XML + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="' + T + 'package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + T + 'officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="' + T + 'officedocument.spreadsheetml.styles+xml"/>' +
        abas.map(function (a, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + T + 'officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { nome: '_rels/.rels', dados: XML + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nome: 'xl/workbook.xml', dados: XML + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + R + '"><sheets>' +
        abas.map(function (a, i) { return '<sheet name="' + esc(a.nome) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { nome: 'xl/_rels/workbook.xml.rels', dados: XML + '<Relationships xmlns="' + NS + 'package/2006/relationships">' +
        abas.map(function (a, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (abas.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>' },
      { nome: 'xl/styles.xml', dados: ESTILOS }
    ];
    abas.forEach(function (a, i) { arq.push({ nome: 'xl/worksheets/sheet' + (i + 1) + '.xml', dados: folha(a.linhas, a.negrito, a.congelar) }); });
    return zip(arq);
  }

  var api = { xlsx: xlsx, crc32: crc32, coluna: coluna, nomeAba: nomeAba };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Planilha = api;
})(this);
