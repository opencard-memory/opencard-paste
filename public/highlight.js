/* OpenCard Paste — lightweight self-hosted syntax highlighter (no external CDN, CSP-safe).
 * Exposes window.OC_HL.highlight(code, lang) -> { html, lineCount }.
 * All source text is HTML-escaped before it is wrapped in token spans.
 */
(function () {
  'use strict';

  function rx(src, flags) { return new RegExp(src, (flags || '') + 'y'); }

  var JS_KW = 'const|let|var|function|return|if|else|for|while|do|switch|case|default|break|continue|new|class|extends|super|this|import|export|from|as|async|await|try|catch|finally|throw|typeof|instanceof|in|of|delete|void|yield|static|get|set|true|false|null|undefined|interface|type|enum|implements|public|private|protected|readonly|namespace|declare|abstract|keyof|infer|satisfies';
  var JS_RULES = [
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 'c', re: rx('//[^\\n]*') },
    { t: 's', re: rx('`(?:\\\\[\\s\\S]|[^`\\\\])*`') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\\\n])*"') },
    { t: 's', re: rx("'(?:\\\\.|[^'\\\\\\n])*'") },
    { t: 'n', re: rx('\\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)n?\\b') },
    { t: 'k', re: rx('\\b(?:' + JS_KW + ')\\b') },
    { t: 'f', re: rx('\\b[A-Za-z_$][\\w$]*(?=\\s*\\()') },
    { t: 't', re: rx('\\b[A-Z][A-Za-z0-9_$]*\\b') },
    { t: 'o', re: rx('[+\\-*/%=!<>&|^~?:]+') },
    { t: 'p', re: rx('[{}()\\[\\];,.]') },
  ];

  var PY_RULES = [
    { t: 'c', re: rx('#[^\\n]*') },
    { t: 's', re: rx('"""[\\s\\S]*?"""') },
    { t: 's', re: rx("'''[\\s\\S]*?'''") },
    { t: 's', re: rx('(?:[rRbBuUfF]{0,2})"(?:\\\\.|[^"\\\\\\n])*"') },
    { t: 's', re: rx("(?:[rRbBuUfF]{0,2})'(?:\\\\.|[^'\\\\\\n])*'") },
    { t: 'a', re: rx('@[A-Za-z_][\\w.]*') },
    { t: 'n', re: rx('\\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?j?)\\b') },
    { t: 'k', re: rx('\\b(?:def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|as|with|try|except|finally|raise|pass|break|continue|lambda|yield|global|nonlocal|assert|del|async|await|self|match|case)\\b') },
    { t: 'f', re: rx('\\b[A-Za-z_]\\w*(?=\\s*\\()') },
    { t: 't', re: rx('\\b[A-Z][A-Za-z0-9_]*\\b') },
    { t: 'o', re: rx('[+\\-*/%=<>!&|^~@:]+') },
    { t: 'p', re: rx('[{}()\\[\\];,.]') },
  ];

  var JSON_RULES = [
    { t: 'a', re: rx('"(?:\\\\.|[^"\\\\])*"(?=\\s*:)') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\])*"') },
    { t: 'n', re: rx('-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?') },
    { t: 'k', re: rx('\\b(?:true|false|null)\\b') },
    { t: 'p', re: rx('[{}\\[\\],:]') },
  ];

  var HTML_RULES = [
    { t: 'c', re: rx('<!--[\\s\\S]*?-->') },
    { t: 'm', re: rx('<!DOCTYPE[^>]*>', 'i') },
    { t: 'k', re: rx('</?[a-zA-Z][\\w:-]*') },
    { t: 'a', re: rx('[ \\t\\r\\n]+[a-zA-Z_:][\\w:.-]*(?==)') },
    { t: 's', re: rx('"[^"]*"') },
    { t: 's', re: rx("'[^']*'") },
    { t: 'o', re: rx('/?>') },
    { t: 'n', re: rx('&[a-zA-Z#0-9]+;') },
    { t: 'p', re: rx('=') },
  ];

  var CSS_RULES = [
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\])*"') },
    { t: 's', re: rx("'(?:\\\\.|[^'\\\\])*'") },
    { t: 'k', re: rx('@[a-zA-Z-]+') },
    { t: 'n', re: rx('#[0-9a-fA-F]{3,8}\\b|\\b\\d+(?:\\.\\d+)?(?:px|em|rem|%|vh|vw|vmin|vmax|s|ms|deg|fr|pt|ch|ex)?\\b') },
    { t: 'v', re: rx('[a-zA-Z-]+(?=\\s*:)') },
    { t: 'k', re: rx('\\b(?:important|inherit|initial|unset|none|auto|flex|grid|block|inline|inline-block|absolute|relative|fixed|sticky|bold|solid|dashed|transparent|currentColor)\\b') },
    { t: 'o', re: rx('[+\\-*/=<>!~]+') },
    { t: 'p', re: rx('[{}();:,]') },
  ];

  var BASH_RULES = [
    { t: 'c', re: rx('#[^\\n]*') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\])*"') },
    { t: 's', re: rx("'[^']*'") },
    { t: 'v', re: rx('\\$\\{[^}]+\\}|\\$[A-Za-z_]\\w*|\\$[0-9@#?$!*-]') },
    { t: 'k', re: rx('\\b(?:if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|select|return|exit|export|local|readonly|set|unset|source|alias|time)\\b') },
    { t: 'f', re: rx('\\b(?:echo|printf|read|cd|sudo|apt|apt-get|systemctl|curl|wget|grep|sed|awk|cat|ls|mkdir|rm|cp|mv|chmod|chown|docker|git|python3?|node|npm|npx)\\b') },
    { t: 'a', re: rx('(?<![\\w-])--?[A-Za-z][\\w-]*') },
    { t: 'n', re: rx('\\b\\d+\\b') },
    { t: 'o', re: rx('[|&;<>()`\\\\]+') },
    { t: 'p', re: rx('[{}()\\[\\]=:]') },
  ];

  var SQL_RULES = [
    { t: 'c', re: rx('--[^\\n]*') },
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 's', re: rx("'(?:''|[^'])*'") },
    { t: 'a', re: rx('"[^"]*"|`[^`]*`') },
    { t: 'k', re: rx('\\b(?:SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|DROP|INDEX|VIEW|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|CROSS|ON|AS|AND|OR|NOT|NULL|IS|IN|LIKE|ORDER|BY|GROUP|HAVING|LIMIT|OFFSET|DISTINCT|UNION|ALL|CASE|WHEN|THEN|ELSE|END|PRIMARY|KEY|FOREIGN|REFERENCES|DEFAULT|AUTO_INCREMENT|EXISTS|BETWEEN|ASC|DESC|COUNT|SUM|AVG|MIN|MAX|WITH|RETURNING)\\b', 'i') },
    { t: 'n', re: rx('\\b\\d+(?:\\.\\d+)?\\b') },
    { t: 'f', re: rx('\\b[A-Za-z_]\\w*(?=\\s*\\()') },
    { t: 'o', re: rx('[=<>!+\\-*/%]+') },
    { t: 'p', re: rx('[(),.;]') },
  ];

  var C_RULES = [
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 'c', re: rx('//[^\\n]*') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\\\n])*"') },
    { t: 's', re: rx("'(?:\\\\.|[^'\\\\\\n])*'") },
    { t: 'n', re: rx('\\b(?:0[xX][0-9a-fA-F]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)[uUlLfF]*\\b') },
    { t: 'k', re: rx('\\b(?:auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|inline|int|long|register|restrict|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while|bool|true|false|nullptr|NULL|class|namespace|template|typename|public|private|protected|new|delete|try|catch|throw|using|virtual|override)\\b') },
    { t: 'f', re: rx('\\b[A-Za-z_]\\w*(?=\\s*\\()') },
    { t: 't', re: rx('\\b[A-Z][A-Za-z0-9_]*\\b') },
    { t: 'o', re: rx('[+\\-*/%=!<>&|^~?:]+') },
    { t: 'p', re: rx('[{}()\\[\\];,.#]') },
  ];

  var JAVA_RULES = [
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 'c', re: rx('//[^\\n]*') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\\\n])*"') },
    { t: 's', re: rx("'(?:\\\\.|[^'\\\\\\n])*'") },
    { t: 'a', re: rx('@[A-Za-z_]\\w*') },
    { t: 'n', re: rx('\\b(?:0[xX][0-9a-fA-F_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?[lLfFdD]?)\\b') },
    { t: 'k', re: rx('\\b(?:abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|goto|if|implements|import|instanceof|int|interface|long|native|new|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|void|volatile|while|true|false|null|var|record|sealed|permits|yield)\\b') },
    { t: 'f', re: rx('\\b[A-Za-z_]\\w*(?=\\s*\\()') },
    { t: 't', re: rx('\\b[A-Z][A-Za-z0-9_]*\\b') },
    { t: 'o', re: rx('[+\\-*/%=!<>&|^~?:]+') },
    { t: 'p', re: rx('[{}()\\[\\];,.]') },
  ];

  var GO_RULES = [
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 'c', re: rx('//[^\\n]*') },
    { t: 's', re: rx('`[^`]*`') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\\\n])*"') },
    { t: 's', re: rx("'(?:\\\\.|[^'\\\\\\n])*'") },
    { t: 'n', re: rx('\\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)\\b') },
    { t: 'k', re: rx('\\b(?:break|default|func|interface|select|case|defer|go|map|struct|chan|else|goto|package|switch|const|fallthrough|if|range|type|continue|for|import|return|var|true|false|nil|iota)\\b') },
    { t: 'f', re: rx('\\b[A-Za-z_]\\w*(?=\\s*\\()') },
    { t: 't', re: rx('\\b(?:string|int|int8|int16|int32|int64|uint|byte|rune|float32|float64|bool|error|any)\\b') },
    { t: 'o', re: rx('[:+\\-*/%=!<>&|^~]+') },
    { t: 'p', re: rx('[{}()\\[\\];,.]') },
  ];

  var RUST_RULES = [
    { t: 'c', re: rx('/\\*[\\s\\S]*?\\*/') },
    { t: 'c', re: rx('//[^\\n]*') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\\\n])*"') },
    { t: 's', re: rx("'(?:\\\\.|[^'\\\\\\n])'") },
    { t: 'n', re: rx('\\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)[iu](?:8|16|32|64|128|size)?\\b|\\b\\d[\\d_]*(?:\\.\\d[\\d_]*)?\\b') },
    { t: 'k', re: rx('\\b(?:as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while|macro_rules)\\b') },
    { t: 'a', re: rx('#!?\\[[^\\]]*\\]') },
    { t: 'f', re: rx('\\b[A-Za-z_]\\w*(?=\\s*[!(])') },
    { t: 't', re: rx('\\b[A-Z][A-Za-z0-9_]*\\b') },
    { t: 'o', re: rx('[+\\-*/%=!<>&|^~?:]+') },
    { t: 'p', re: rx('[{}()\\[\\];,.]') },
  ];

  var YAML_RULES = [
    { t: 'c', re: rx('#[^\\n]*') },
    { t: 'a', re: rx('^[ \\t]*-?[ \\t]*[A-Za-z0-9_.-]+(?=\\s*:)', 'm') },
    { t: 's', re: rx('"(?:\\\\.|[^"\\\\])*"') },
    { t: 's', re: rx("'[^']*'") },
    { t: 'k', re: rx('\\b(?:true|false|null|yes|no|on|off|True|False|Null)\\b') },
    { t: 'n', re: rx('\\b-?\\d+(?:\\.\\d+)?\\b') },
    { t: 'p', re: rx('[-:,\\[\\]{}]') },
  ];

  var RULES = {
    javascript: JS_RULES,
    typescript: JS_RULES,
    python: PY_RULES,
    json: JSON_RULES,
    html: HTML_RULES,
    css: CSS_RULES,
    bash: BASH_RULES,
    sql: SQL_RULES,
    c: C_RULES,
    java: JAVA_RULES,
    go: GO_RULES,
    rust: RUST_RULES,
    yaml: YAML_RULES,
  };

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function tokenize(code, rules) {
    var out = [];
    var pos = 0;
    var n = code.length;
    while (pos < n) {
      var matched = false;
      for (var i = 0; i < rules.length; i++) {
        var re = rules[i].re;
        re.lastIndex = pos;
        var m = re.exec(code);
        if (m && m[0].length > 0) {
          out.push({ t: rules[i].t, s: m[0] });
          pos += m[0].length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out.push({ t: '', s: code[pos] });
        pos += 1;
      }
    }
    return out;
  }

  function tokensToLines(tokens) {
    var lines = [[]];
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      var parts = tok.s.split('\n');
      for (var j = 0; j < parts.length; j++) {
        if (j > 0) lines.push([]);
        if (parts[j]) {
          var cur = lines[lines.length - 1];
          var last = cur[cur.length - 1];
          if (last && last.t === tok.t) last.s += parts[j];
          else cur.push({ t: tok.t, s: parts[j] });
        }
      }
    }
    return lines;
  }

  function plainLines(code) {
    return code.split('\n').map(function (line) { return line ? [{ t: '', s: line }] : []; });
  }

  function inlineMd(text, out) {
    var re = /(`[^`]+`)|(\*\*[^*\n]+\*\*|__[^_\n]+__)|(\*[^*\n]+\*)|(\[[^\]]+\]\([^)]+\))/g;
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: '', s: text.slice(last, m.index) });
      if (m[1]) out.push({ t: 's', s: m[1] });
      else if (m[2]) out.push({ t: 'a', s: m[2] });
      else if (m[3]) out.push({ t: 'k', s: m[3] });
      else out.push({ t: 'v', s: m[0] });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ t: '', s: text.slice(last) });
  }

  function markdownLines(code) {
    var lines = code.split('\n');
    var inFence = false;
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^\s*```/.test(line)) { inFence = !inFence; out.push([{ t: 'c', s: line }]); continue; }
      if (inFence) { out.push(line ? [{ t: 's', s: line }] : []); continue; }
      var hm = /^(#{1,6})(\s+)(.*)$/.exec(line);
      if (hm) { out.push([{ t: 'k', s: hm[1] }, { t: 'p', s: hm[2] }, { t: 'm', s: hm[3] }]); continue; }
      if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) { out.push([{ t: 'p', s: line }]); continue; }
      if (/^\s*>/.test(line)) { out.push([{ t: 'c', s: line }]); continue; }
      var lm = /^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/.exec(line);
      if (lm) {
        var lt = [{ t: 'k', s: lm[1] }];
        inlineMd(lm[2], lt);
        out.push(lt);
        continue;
      }
      var toks = [];
      inlineMd(line, toks);
      out.push(toks);
    }
    return out;
  }

  function diffLines(code) {
    return code.split('\n').map(function (line) {
      if (/^(?:\+\+\+|---)/.test(line)) return [{ t: 'c', s: line }];
      if (/^@@/.test(line)) return [{ t: 'k', s: line }];
      if (/^\+/.test(line)) return [{ t: 'ins', s: line }];
      if (/^-/.test(line)) return [{ t: 'del', s: line }];
      if (/^(?:diff |index )/.test(line)) return [{ t: 'c', s: line }];
      return line ? [{ t: '', s: line }] : [];
    });
  }

  function renderLines(lines) {
    return lines
      .map(function (line) {
        return line
          .map(function (tok) {
            var e = escHtml(tok.s);
            return tok.t ? '<span class="tk-' + tok.t + '">' + e + '</span>' : e;
          })
          .join('');
      })
      .join('\n');
  }

  function highlight(code, lang) {
    code = String(code == null ? '' : code).replace(/\r\n?/g, '\n');
    var lines;
    if (lang === 'markdown') lines = markdownLines(code);
    else if (lang === 'diff') lines = diffLines(code);
    else if (RULES[lang]) lines = tokensToLines(tokenize(code, RULES[lang]));
    else lines = plainLines(code);
    return { html: renderLines(lines), lineCount: Math.max(1, lines.length) };
  }

  var EXT = {
    text: 'txt', javascript: 'js', typescript: 'ts', python: 'py', json: 'json', html: 'html', css: 'css',
    bash: 'sh', sql: 'sql', markdown: 'md', yaml: 'yml', c: 'c', java: 'java', go: 'go', rust: 'rs', diff: 'diff',
  };

  window.OC_HL = { highlight: highlight, ext: EXT };
})();
