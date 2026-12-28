/* codingLAB Standalone Code & SQL Execution Microservice
 * -------------------------------------------------------------------------
 * ARCHITECTURE: Runs as a separate process from backend/server.js so learner
 * code NEVER runs inside the Express API process or near MongoDB secrets.
 *
 * SECURITY NOTE (Local Windows Dev):
 * Uses scrubbed env vars, ephemeral temp dirs, memory caps, Node 22
 * --permission flags, read-only SQLite WASM sandbox, and hard timeouts.
 * For public multi-tenant production, run this service inside Docker with
 * --network=none, --read-only, non-root user, cgroups, or delegate to Judge0.
 */

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn, execFileSync } = require("child_process");
const ts = require("typescript");

const HOST = process.env.RUNNER_HOST || "127.0.0.1";
const PORT = parseInt(process.env.RUNNER_PORT || "5055", 10);
const RUNNER_SECRET = process.env.RUNNER_SECRET || "";
const MAX_BODY_BYTES = 256 * 1024;
const MAX_CODE_BYTES = 100 * 1024;
const MAX_STDIN_BYTES = 64 * 1024;
const MAX_OUTPUT_BYTES = 64 * 1024;
const EXEC_TIMEOUT_MS = 3500;
const COMPILE_TIMEOUT_MS = 8000;

const SQL_WORKER = path.join(__dirname, "workers", "sqlWorker.js");

function minimalEnv(tmpDir) {
  return {
    PATH: process.env.PATH || "",
    SystemRoot: process.env.SystemRoot || "",
    TEMP: tmpDir,
    TMP: tmpDir,
    HOME: tmpDir,
  };
}

function checkBinary(cmd, args = ["-version"]) {
  try {
    const out = execFileSync(cmd, args, { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"], timeout: 3000 });
    return (out || "").split(/\r?\n/)[0].trim() || "available";
  } catch (err) {
    if (err.stderr) return String(err.stderr).split(/\r?\n/)[0].trim() || "available";
    return null;
  }
}

function runSubprocess(cmd, args, { cwd, env, stdin = "", timeoutMs = EXEC_TIMEOUT_MS }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let stdout = "";
    let stderr = "";
    let killedTimeout = false;
    let outOverflow = false;

    const child = spawn(cmd, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });

    const timer = setTimeout(() => {
      killedTimeout = true;
      try { child.kill("SIGKILL"); } catch { /* ignore */ }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString("utf-8").slice(0, MAX_OUTPUT_BYTES - stdout.length);
      } else {
        outOverflow = true;
      }
    });

    child.stderr.on("data", (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString("utf-8").slice(0, MAX_OUTPUT_BYTES - stderr.length);
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: err.message, timedOut: false, runtimeMs: Date.now() - t0 });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (outOverflow) stdout += "\n...[output truncated at 64 KB]";
      resolve({ code, stdout, stderr, timedOut: killedTimeout, runtimeMs: Date.now() - t0 });
    });

    if (stdin) {
      try { child.stdin.write(stdin); } catch { /* ignore */ }
    }
    try { child.stdin.end(); } catch { /* ignore */ }
  });
}

function normOut(str) {
  return String(str || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();
}

function typeCheckAndEmitTS(source, tmpDir) {
  const filePath = path.join(tmpDir, "solution.ts");
  const ambientPath = path.join(tmpDir, "sandbox.d.ts");
  fs.writeFileSync(filePath, source, "utf-8");
  fs.writeFileSync(
    ambientPath,
    'declare module "fs" { export function readFileSync(fd: number, enc: string): string; }\n' +
      'declare const require: (id: string) => any;\n',
    "utf-8"
  );
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    strict: false,
    strictNullChecks: true,
    noEmitOnError: false,
    skipLibCheck: true,
    esModuleInterop: true,
  };
  const host = ts.createCompilerHost(options);
  const program = ts.createProgram([ambientPath, filePath], options, host);
  const diags = ts.getPreEmitDiagnostics(program).filter((d) => d.file && path.resolve(d.file.fileName) === path.resolve(filePath));
  if (diags.length > 0) {
    const formatted = diags.map((d) => {
      const pos = d.file.getLineAndCharacterOfPosition(d.start || 0);
      const msg = ts.flattenDiagnosticMessageText(d.messageText, "\n");
      return `TS${d.code} (Line ${pos.line + 1}, Col ${pos.character + 1}): ${msg}`;
    }).join("\n");
    return { ok: false, errors: formatted };
  }
  const transpiled = ts.transpileModule(source, { compilerOptions: options });
  return { ok: true, js: transpiled.outputText };
}

async function evalCases(execFn, { mode, testCases, customInput }) {
  if (mode === "run" && (!testCases || testCases.length === 0)) {
    const r = await execFn(customInput || "");
    if (r.timedOut) return { status: "Time Limit Exceeded", stdout: r.stdout, stderr: `Execution exceeded ${EXEC_TIMEOUT_MS}ms limit.`, runtimeMs: r.runtimeMs, testResults: [] };
    if (r.code !== 0) return { status: "Runtime Error", stdout: r.stdout, stderr: r.stderr || `Exited with code ${r.code}`, runtimeMs: r.runtimeMs, testResults: [] };
    return { status: "Accepted", stdout: r.stdout, stderr: r.stderr, runtimeMs: r.runtimeMs, testResults: [] };
  }

  // If user passed customInput during Run, just run custom input
  if (mode === "run" && customInput !== null && customInput !== undefined && customInput !== "") {
    const r = await execFn(customInput);
    if (r.timedOut) return { status: "Time Limit Exceeded", stdout: r.stdout, stderr: `Execution exceeded ${EXEC_TIMEOUT_MS}ms limit.`, runtimeMs: r.runtimeMs, testResults: [] };
    if (r.code !== 0) return { status: "Runtime Error", stdout: r.stdout, stderr: r.stderr || `Exited with code ${r.code}`, runtimeMs: r.runtimeMs, testResults: [] };
    return { status: "Accepted", stdout: r.stdout, stderr: r.stderr, runtimeMs: r.runtimeMs, testResults: [] };
  }

  const cases = mode === "submit" ? testCases : testCases.filter((tc) => !tc.isHidden);
  const testResults = [];
  let passed = 0;
  let totalMs = 0;
  let firstOut = "";
  let firstErr = "";
  let hardStatus = null;

  for (let i = 0; i < cases.length; i++) {
    const tc = cases[i];
    const r = await execFn(tc.input || "");
    totalMs += r.runtimeMs;
    if (i === 0) { firstOut = r.stdout; firstErr = r.stderr; }

    let status = "Accepted";
    let ok = false;
    if (r.timedOut) {
      status = "Time Limit Exceeded";
      if (!hardStatus) hardStatus = status;
    } else if (r.code !== 0) {
      status = "Runtime Error";
      if (!hardStatus) hardStatus = status;
      if (!firstErr) firstErr = r.stderr;
    } else {
      ok = normOut(r.stdout) === normOut(tc.expectedOutput || "");
      status = ok ? "Accepted" : "Wrong Answer";
    }
    if (ok) passed++;

    testResults.push({
      index: i + 1,
      name: tc.name || `Test ${i + 1}`,
      passed: ok,
      status,
      isHidden: Boolean(tc.isHidden),
      runtimeMs: r.runtimeMs,
      input: tc.isHidden ? undefined : tc.input,
      expectedOutput: tc.isHidden ? undefined : tc.expectedOutput,
      actualOutput: tc.isHidden ? undefined : r.stdout.trimEnd(),
      stderr: tc.isHidden ? undefined : r.stderr,
    });
  }

  const overall =
    passed === cases.length
      ? "Accepted"
      : hardStatus && passed === 0
        ? hardStatus
        : passed > 0
          ? "Partial Accepted"
          : "Wrong Answer";

  return {
    status: overall,
    stdout: firstOut,
    stderr: firstErr,
    passedCount: passed,
    totalCount: cases.length,
    runtimeMs: totalMs,
    testResults,
  };
}

async function handleExecute(payload) {
  const language = String(payload.language || "").toLowerCase();
  const code = String(payload.code || "");
  const stdin = payload.stdin !== undefined ? String(payload.stdin) : "";
  const mode = payload.mode === "submit" ? "submit" : "run";
  const testCases = Array.isArray(payload.testCases) ? payload.testCases.slice(0, 30) : [];

  if (Buffer.byteLength(code, "utf-8") > MAX_CODE_BYTES) {
    return { status: "Compilation Error", stderr: "Source code exceeds 100 KB limit.", testResults: [] };
  }
  if (Buffer.byteLength(stdin, "utf-8") > MAX_STDIN_BYTES) {
    return { status: "Runtime Error", stderr: "Input exceeds 64 KB limit.", testResults: [] };
  }

  // SQL isolated in-memory worker
  if (language === "sql" || language === "mysql") {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "codinglab-sql-"));
    try {
      const workerPayload = JSON.stringify({
        code,
        datasetSql: payload.datasetSql || "",
        schemaSql: payload.schemaSql || "",
        testCases,
        mode,
        previewTable: payload.previewTable || null,
      });
      const r = await runSubprocess(
        process.execPath,
        ["--max-old-space-size=128", SQL_WORKER],
        { cwd: tmpDir, env: minimalEnv(tmpDir), stdin: workerPayload, timeoutMs: EXEC_TIMEOUT_MS + 1000 }
      );
      if (r.timedOut) {
        return { status: "Time Limit Exceeded", stderr: "SQL query exceeded execution timeout.", runtimeMs: r.runtimeMs, testResults: [] };
      }
      try {
        return JSON.parse(r.stdout || "{}");
      } catch {
        return { status: "Runtime Error", stderr: r.stderr || r.stdout || "SQL worker failed.", runtimeMs: r.runtimeMs, testResults: [] };
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `codinglab-${crypto.randomBytes(4).toString("hex")}-`));
  const env = minimalEnv(tmpDir);

  try {
    if (language === "javascript" || language === "js") {
      const file = path.join(tmpDir, "solution.js");
      fs.writeFileSync(file, code, "utf-8");
      return await evalCases(
        (inp) =>
          runSubprocess(
            process.execPath,
            ["--permission", `--allow-fs-read=${tmpDir}`, "--max-old-space-size=128", file],
            { cwd: tmpDir, env, stdin: inp, timeoutMs: EXEC_TIMEOUT_MS }
          ),
        { mode, testCases, customInput: stdin }
      );
    }

    if (language === "typescript" || language === "ts") {
      const checked = typeCheckAndEmitTS(code, tmpDir);
      if (!checked.ok) {
        return { status: "Compilation Error", stdout: "", stderr: checked.errors, runtimeMs: 0, testResults: [] };
      }
      const jsFile = path.join(tmpDir, "solution.js");
      fs.writeFileSync(jsFile, checked.js, "utf-8");
      return await evalCases(
        (inp) =>
          runSubprocess(
            process.execPath,
            ["--permission", `--allow-fs-read=${tmpDir}`, "--max-old-space-size=128", jsFile],
            { cwd: tmpDir, env, stdin: inp, timeoutMs: EXEC_TIMEOUT_MS }
          ),
        { mode, testCases, customInput: stdin }
      );
    }

    if (language === "java") {
      const mainFile = path.join(tmpDir, "Main.java");
      fs.writeFileSync(mainFile, code, "utf-8");
      const comp = await runSubprocess(
        "javac",
        ["-encoding", "UTF-8", "-d", tmpDir, mainFile],
        { cwd: tmpDir, env, timeoutMs: COMPILE_TIMEOUT_MS }
      );
      if (comp.timedOut) {
        return { status: "Time Limit Exceeded", stderr: "Java compilation timed out.", runtimeMs: comp.runtimeMs, testResults: [] };
      }
      if (comp.code !== 0) {
        return { status: "Compilation Error", stdout: comp.stdout, stderr: comp.stderr || "Compilation failed.", runtimeMs: comp.runtimeMs, testResults: [] };
      }
      return await evalCases(
        (inp) =>
          runSubprocess(
            "java",
            ["-Xmx128m", "-cp", tmpDir, "Main"],
            { cwd: tmpDir, env, stdin: inp, timeoutMs: EXEC_TIMEOUT_MS }
          ),
        { mode, testCases, customInput: stdin }
      );
    }

    return { status: "Compilation Error", stderr: `Unsupported language: ${language}`, testResults: [] };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200);
    res.end(JSON.stringify({
      status: "ok",
      service: "codingLAB Runner",
      isolation: "dev-process-sandbox (Node --permission, scrubbed env, WASM SQLite, temp dir)",
      runtimes: {
        node: process.version,
        typescript: ts.version,
        javac: checkBinary("javac", ["-version"]),
        java: checkBinary("java", ["-version"]),
        sql: "sql.js (SQLite 3 WASM in-memory)",
      },
    }));
    return;
  }

  if (req.method === "POST" && req.url === "/execute") {
    if (RUNNER_SECRET && req.headers["x-runner-secret"] !== RUNNER_SECRET) {
      res.writeHead(403);
      res.end(JSON.stringify({ error: "Invalid runner secret." }));
      return;
    }
    let bytes = 0;
    const chunks = [];
    req.on("data", (ch) => {
      bytes += ch.length;
      if (bytes > MAX_BODY_BYTES) {
        res.writeHead(413);
        res.end(JSON.stringify({ error: "Payload exceeds 256 KB limit." }));
        req.destroy();
        return;
      }
      chunks.push(ch);
    });
    req.on("end", async () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");
        const result = await handleExecute(body);
        res.writeHead(200);
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500);
        res.end(JSON.stringify({ status: "Runtime Error", stderr: err.message || String(err) }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, HOST, () => {
  console.log(`[codingLAB Runner] Isolated execution service listening at http://${HOST}:${PORT}`);
  console.log("[codingLAB Runner] Note: Local Windows process isolation is dev-grade. Use Docker/Judge0 for public production.");
});
