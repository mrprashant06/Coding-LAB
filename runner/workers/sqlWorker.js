/* Isolated ephemeral in-memory SQLite 3 worker (via sql.js WASM).
 * Reads JSON payload from stdin, writes JSON result to stdout. Never touches MongoDB or disk! */
const initSqlJs = require("sql.js");

const FORBIDDEN_SQL = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|REPLACE|VACUUM|REINDEX|LOAD_EXTENSION|BEGIN|COMMIT|ROLLBACK|SAVEPOINT)\b/i;

function stripCommentsAndStrings(sql) {
  return String(sql || "")
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/"(?:\"\"|[^"])*"/g, '""');
}

function validateReadOnly(sql) {
  const cleaned = stripCommentsAndStrings(sql).trim();
  if (!cleaned) return "SQL query cannot be empty.";
  const stmts = cleaned.split(";").map((s) => s.trim()).filter(Boolean);
  if (stmts.length > 1) return "Only a single SELECT / WITH query is allowed per execution.";
  const first = stmts[0];
  if (!/^(SELECT|WITH|EXPLAIN)\b/i.test(first)) {
    return "Read-only sandbox: only SELECT, WITH (CTE), or EXPLAIN queries are permitted.";
  }
  if (FORBIDDEN_SQL.test(cleaned)) {
    return "Forbidden SQL keyword detected. Destructive, DDL, ATTACH, and PRAGMA statements are blocked in practice sandbox.";
  }
  return null;
}

function execToRows(db, sql) {
  const res = db.exec(sql);
  if (!res.length) return { columns: [], rows: [] };
  const last = res[res.length - 1];
  return { columns: last.columns, rows: last.values };
}

function normalizeValue(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isInteger(v) ? v : Number(v.toFixed(4));
  return String(v);
}

function normalizeResult(res) {
  return {
    columns: res.columns.map((c) => String(c).toLowerCase()),
    rows: res.rows.map((r) => r.map(normalizeValue)),
  };
}

function resultsEqual(actual, expected, orderSensitive = true) {
  const a = normalizeResult(actual);
  const b = normalizeResult(expected);
  if (a.columns.length !== b.columns.length) return false;
  if (a.rows.length !== b.rows.length) return false;
  const sa = orderSensitive
    ? JSON.stringify(a.rows)
    : JSON.stringify([...a.rows].sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y))));
  const sb = orderSensitive
    ? JSON.stringify(b.rows)
    : JSON.stringify([...b.rows].sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y))));
  return sa === sb;
}

async function main() {
  const chunks = [];
  for await (const ch of process.stdin) chunks.push(ch);
  const payload = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");

  const { code = "", datasetSql = "", schemaSql = "", testCases = [], mode = "run", previewTable = null } = payload;
  const t0 = Date.now();

  const SQL = await initSqlJs();
  const db = new SQL.Database();
  try {
    if (datasetSql) {
      db.run(datasetSql);
    }

    // Schema / table preview helper
    if (previewTable) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(previewTable)) {
        process.stdout.write(JSON.stringify({ status: "Runtime Error", stderr: "Invalid table name." }));
        return;
      }
      db.run("PRAGMA query_only = ON;");
      const preview = execToRows(db, `SELECT * FROM "${previewTable}" LIMIT 20;`);
      process.stdout.write(JSON.stringify({ status: "Accepted", result: preview, runtimeMs: Date.now() - t0 }));
      return;
    }

    const errMsg = validateReadOnly(code);
    if (errMsg) {
      process.stdout.write(JSON.stringify({
        status: "Compilation Error",
        stderr: errMsg,
        runtimeMs: Date.now() - t0,
        testResults: [],
      }));
      return;
    }

    db.run("PRAGMA query_only = ON;");
    const actual = execToRows(db, code);
    const runtimeMs = Date.now() - t0;

    if (mode === "run" && (!testCases || testCases.length === 0)) {
      process.stdout.write(JSON.stringify({
        status: "Accepted",
        result: actual,
        stdout: `${actual.rows.length} row(s) returned`,
        stderr: "",
        runtimeMs,
        testResults: [],
      }));
      return;
    }

    // Evaluate against reference queries / expected results
    const casesToRun = mode === "submit" ? testCases : testCases.filter((tc) => !tc.isHidden);
    const results = [];
    let passed = 0;

    for (let i = 0; i < casesToRun.length; i++) {
      const tc = casesToRun[i];
      let expected = tc.expectedResult;
      if (!expected && tc.referenceSql) {
        expected = execToRows(db, tc.referenceSql);
      }
      let curActual = actual;
      // Optional per-test alternate seed override (for hidden edge-case datasets!)
      if (tc.overrideSeedSql) {
        const subDb = new SQL.Database();
        try {
          const baseSchema = tc.overrideSchemaSql || schemaSql || datasetSql;
          if (baseSchema) subDb.run(baseSchema);
          subDb.run(tc.overrideSeedSql);
          subDb.run("PRAGMA query_only = ON;");
          curActual = execToRows(subDb, code);
          if (tc.referenceSql) expected = execToRows(subDb, tc.referenceSql);
        } finally {
          subDb.close();
        }
      }
      const ok = expected ? resultsEqual(curActual, expected, tc.orderSensitive !== false) : true;
      if (ok) passed++;
      results.push({
        index: i + 1,
        name: tc.name || `Test ${i + 1}`,
        passed: ok,
        isHidden: Boolean(tc.isHidden),
        expected: tc.isHidden ? undefined : expected,
        actual: tc.isHidden ? undefined : { columns: curActual.columns, rows: curActual.rows.slice(0, 50) },
      });
    }

    const status =
      passed === casesToRun.length
        ? "Accepted"
        : passed > 0
          ? "Partial Accepted"
          : "Wrong Answer";

    process.stdout.write(JSON.stringify({
      status,
      result: { columns: actual.columns, rows: actual.rows.slice(0, 100) },
      stdout: `${actual.rows.length} row(s) returned · ${passed}/${casesToRun.length} tests passed`,
      stderr: "",
      passedCount: passed,
      totalCount: casesToRun.length,
      runtimeMs,
      testResults: results,
    }));
  } catch (err) {
    process.stdout.write(JSON.stringify({
      status: "Runtime Error",
      stderr: err.message || String(err),
      runtimeMs: Date.now() - t0,
      testResults: [],
    }));
  } finally {
    db.close();
  }
}

main().catch((err) => {
  process.stdout.write(JSON.stringify({ status: "Runtime Error", stderr: err.message || String(err) }));
  process.exit(1);
});
