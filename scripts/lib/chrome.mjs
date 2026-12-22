/**
 * 以 DevTools Protocol 操作本機 Chrome 的最小封裝（產生截圖用，不需額外套件）。
 * 需要 Node.js 22 以上（內建 WebSocket）與 Google Chrome，或以環境變數 CHROME_PATH 指定執行檔。
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize, sep } from "node:path";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

/** 只在本機提供靜態檔案（預設隨機連接埠） */
export async function serve(root, port = 0) {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    let file = join(root, path);
    if (path.endsWith(sep)) file = join(file, "index.html");
    if (!file.startsWith(root) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

export async function launchChrome() {
  const bin = CANDIDATES.find((p) => existsSync(p));
  if (!bin) throw new Error("找不到 Chrome，請安裝 Google Chrome 或設定 CHROME_PATH。");
  const profile = mkdtempSync(join(tmpdir(), "chrome-"));
  const proc = spawn(
    bin,
    ["--headless", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"],
    { stdio: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, "utf8").includes("\n"); i++) {
    if (i > 100) throw new Error("Chrome 沒有啟動");
    await sleep(100);
  }
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let seq = 0;
  const waiting = new Map();
  const listeners = new Set();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else {
      for (const fn of listeners) fn(msg);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      waiting.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  /** 開新分頁；傳入 context 時與同一個 context 的其他分頁共用 localStorage */
  async function newPage({ width = 390, height = 844, scale = 2, mobile = true, context } = {}) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId: context });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const logs = [];
    listeners.add((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === "Runtime.exceptionThrown") logs.push(`exception: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
      if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) {
        logs.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
      }
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") logs.push(`log: ${msg.params.entry.text} ${msg.params.entry.url ?? ""}`);
    });
    await Promise.all([call("Page.enable"), call("Runtime.enable"), call("Log.enable")]);
    await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });

    const evaluate = async (expression) => {
      const r = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const waitFor = async (expression, timeout = 5000) => {
      const until = Date.now() + timeout;
      while (Date.now() < until) {
        if (await evaluate(`!!(${expression})`)) return;
        await sleep(50);
      }
      throw new Error(`等待逾時：${expression}`);
    };
    return {
      call,
      logs,
      evaluate,
      waitFor,
      goto: async (url) => {
        await call("Page.navigate", { url });
        await waitFor("document.readyState === 'complete' && location.href !== 'about:blank'");
      },
      /** 點擊文字（或 aria-label）完全相符、且看得到的按鈕或連結 */
      click: async (text) => {
        await waitFor(`window.__find(${JSON.stringify(text)})`).catch(() => {
          throw new Error(`找不到按鈕：${text}`);
        });
        await evaluate(`window.__find(${JSON.stringify(text)}).click()`);
        await sleep(120);
      },
      screenshot: async () => Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"),
      init: (source) => call("Page.addScriptToEvaluateOnNewDocument", { source }),
      close: () => send("Target.closeTarget", { targetId }),
    };
  }

  return {
    newPage,
    newContext: async () => (await send("Target.createBrowserContext")).browserContextId,
    close: async () => {
      await send("Browser.close").catch(() => undefined);
      ws.close();
      await new Promise((resolve) => (proc.exitCode !== null ? resolve() : proc.once("exit", resolve)));
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

/** 供 page.click 使用：由上層疊層往下找第一個相符的可點擊元素 */
export const FIND_HELPER = `window.__find = (text) => [...document.querySelectorAll('button,a,[role=switch],[role=radio]')]
  .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
  .filter((el) => el.textContent.trim() === text || el.getAttribute('aria-label') === text)
  .pop();`;
