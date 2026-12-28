/* Offline lightweight tokenizer for SQL, Java, and JavaScript (safe React token output, zero XSS). */

const PATTERNS = {
  sql: new RegExp(
    [
      "(?<comment>--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)",
      "(?<string>'(?:''|[^'])*'|\"(?:\"\"|[^\"])*\")",
      "(?<number>\\b\\d+(?:\\.\\d+)?\\b)",
      "(?<keyword>\\b(?:SELECT|FROM|WHERE|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|SELF|NATURAL|ON|USING|GROUP|BY|HAVING|ORDER|ASC|DESC|LIMIT|OFFSET|DISTINCT|AS|AND|OR|NOT|IN|EXISTS|BETWEEN|LIKE|IS|NULL|CASE|WHEN|THEN|ELSE|END|UNION|ALL|INTERSECT|EXCEPT|WITH|RECURSIVE|OVER|PARTITION|ROWS|RANGE|UNBOUNDED|PRECEDING|FOLLOWING|CURRENT|ROW|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|INDEX|VIEW|DROP|ALTER|PRIMARY|KEY|FOREIGN|REFERENCES|UNIQUE|CHECK|DEFAULT|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|TRANSACTION|GRANT|REVOKE|EXPLAIN|ANALYZE|TRUE|FALSE)\\b)",
      "(?<func>\\b(?:COUNT|SUM|AVG|MIN|MAX|COALESCE|NULLIF|IFNULL|ROW_NUMBER|RANK|DENSE_RANK|NTILE|LAG|LEAD|FIRST_VALUE|LAST_VALUE|CONCAT|SUBSTRING|LENGTH|UPPER|LOWER|TRIM|NOW|DATE|YEAR|MONTH|CAST)\\b)",
    ].join("|"),
    "gi"
  ),
  java: new RegExp(
    [
      "(?<comment>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)",
      "(?<string>\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')",
      "(?<annotation>@[A-Za-z_][A-Za-z0-9_]*)",
      "(?<number>\\b\\d+(?:\\.\\d+)?[fFdDlL]?\\b)",
      "(?<keyword>\\b(?:public|private|protected|class|interface|extends|implements|static|final|abstract|void|int|long|double|float|boolean|char|byte|short|new|return|if|else|for|while|do|switch|case|default|break|continue|try|catch|finally|throw|throws|this|super|synchronized|volatile|transient|native|enum|record|sealed|permits|instanceof|import|package|null|true|false|var)\\b)",
      "(?<type>\\b(?:String|StringBuilder|StringBuffer|Integer|Long|Double|Float|Boolean|Character|Byte|Short|Object|Class|System|List|ArrayList|LinkedList|Map|HashMap|LinkedHashMap|TreeMap|ConcurrentHashMap|Set|HashSet|TreeSet|Queue|Deque|Stack|Optional|Stream|Collectors|Thread|Runnable|Callable|Future|CompletableFuture|ExecutorService|Exception|RuntimeException|Error|IOException|SQLException|BigDecimal|Connection|Statement|PreparedStatement|CallableStatement|ResultSet|HttpServlet|Parent|Child|P|C)\\b)",
    ].join("|"),
    "g"
  ),
  javascript: new RegExp(
    [
      "(?<comment>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)",
      "(?<string>`(?:\\\\.|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')",
      "(?<number>\\b\\d+(?:\\.\\d+)?\\b)",
      "(?<keyword>\\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|default|break|continue|try|catch|finally|throw|new|class|extends|super|this|typeof|instanceof|in|of|async|await|import|export|from|null|undefined|true|false|NaN|Infinity|void|delete)\\b)",
      "(?<type>\\b(?:console|Promise|Array|Object|Map|Set|JSON|Math|Date|Number|String|Boolean|Error|ReferenceError|TypeError|SyntaxError|setTimeout|setInterval|clearTimeout|fetch|document|window|queueMicrotask)\\b)",
    ].join("|"),
    "g"
  ),
};

export function tokenizeCode(code, lang) {
  if (!code) return [];
  const key = String(lang || "").toLowerCase();
  const rx = PATTERNS[key === "js" ? "javascript" : key];
  if (!rx) return [{ cls: "", text: String(code) }];

  rx.lastIndex = 0;
  const tokens = [];
  let last = 0;
  let m;
  while ((m = rx.exec(code)) !== null) {
    if (m.index > last) {
      tokens.push({ cls: "", text: code.slice(last, m.index) });
    }
    const g = m.groups || {};
    let cls = "";
    if (g.comment) cls = "tok-com";
    else if (g.string) cls = "tok-str";
    else if (g.annotation) cls = "tok-ann";
    else if (g.number) cls = "tok-num";
    else if (g.keyword) cls = "tok-kw";
    else if (g.func) cls = "tok-fn";
    else if (g.type) cls = "tok-typ";
    tokens.push({ cls, text: m[0] });
    last = m.index + m[0].length;
    if (m[0].length === 0) rx.lastIndex++;
  }
  if (last < code.length) tokens.push({ cls: "", text: code.slice(last) });
  return tokens;
}
