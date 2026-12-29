#!/usr/bin/env node
/**
 * فحص سريع لجهازك قبل تشغيل الموقع: Node، pnpm، ملف .env، المفتاح، مجلد البيانات،
 * وجود نسخة بناء، وهل المنفذ 3000 فاضي. بدون أي تبعيات خارجية.
 *
 *   pnpm doctor
 */
import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const results = [];

function add(status, label, detail = "") {
  results.push({ status, label, detail });
}

function parseEnv(file) {
  const map = new Map();
  if (!fs.existsSync(file)) return map;
  for (const rawLine of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const index = line.indexOf("=");
    if (index < 1) continue;
    const key = line.slice(0, index).trim();
    const value = line
      .slice(index + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    map.set(key, value);
  }
  return map;
}

function mask(value) {
  if (!value) return "(فاضي)";
  if (value.length <= 6) return "***";
  return `${value.slice(0, 4)}…${value.slice(-2)}`;
}

function portFree(port) {
  return new Promise(resolve => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "0.0.0.0");
  });
}

// 1) Node
const major = Number(process.versions.node.split(".")[0]);
add(
  major >= 22 ? "ok" : "fail",
  `Node.js ${process.versions.node}`,
  major >= 22 ? "" : "محتاج Node 22 أو أحدث — نزّله من nodejs.org"
);
if (major >= 26) {
  add("info", "إصدار Node حديث جدًا", "لو ظهرت مشكلة غريبة في البناء، جرّب Node 22 LTS (أكثر إصدار متوافق)");
}

// 2) pnpm — على Windows يكون pnpm.cmd، وexecFileSync مش بيشغّل .cmd من غير shell
function detectPnpm() {
  // أسرع وأدق طريق: لو السكربت نفسه شغّال عبر pnpm، الوكيل بيقولنا الإصدار
  const agent = process.env.npm_config_user_agent || "";
  const fromAgent = /pnpm\/(\d+\.\d+\.\d+[^\s]*)/.exec(agent);
  if (fromAgent) return { version: fromAgent[1], source: "user-agent" };

  const commands = process.platform === "win32" ? ["pnpm.cmd", "pnpm"] : ["pnpm"];
  for (const command of commands) {
    try {
      const version = execFileSync(command, ["-v"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        shell: process.platform === "win32",
        timeout: 15_000,
      }).trim();
      if (version) return { version, source: command };
    } catch {
      /* جرّب الأمر اللي بعده */
    }
  }
  try {
    const version = execSync("pnpm -v", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15_000 }).trim();
    if (version) return { version, source: "shell" };
  } catch {
    /* غير مثبّت فعلًا */
  }
  return null;
}

const pnpm = detectPnpm();
if (pnpm) {
  const pnpmMajor = Number(pnpm.version.split(".")[0]);
  add(
    pnpmMajor >= 10 ? "ok" : "warn",
    `pnpm ${pnpm.version}`,
    pnpmMajor >= 10 ? "" : "المشروع متظبط على pnpm 10 — شغّل: corepack prepare pnpm@10.18.0 --activate"
  );
} else {
  add(
    "fail",
    "pnpm غير مثبّت (أو مش في PATH)",
    "شغّل: corepack enable ثم افتح نافذة طرفية جديدة — أو: npm install -g pnpm@10"
  );
}

// 3) .env
const envPath = path.join(root, ".env");
if (fs.existsSync(envPath)) {
  add("ok", "ملف .env موجود");
} else {
  add("warn", "ملف .env غير موجود", "انسخ .env.example إلى .env واملأ المفتاح");
}

const env = parseEnv(envPath);
const key = env.get("DAHAB_ELYOUM_API_KEY") || process.env.DAHAB_ELYOUM_API_KEY || "";
add(
  key ? "ok" : "warn",
  key ? `مفتاح المزوّد: ${mask(key)}` : "مفتاح المزوّد غير مضبوط",
  key ? "" : "بدون مفتاح الموقع يعمل ببيانات تجريبية واضحة (مش هيكسر)"
);

const baseUrl = env.get("DAHAB_ELYOUM_API_URL") || "https://api.dahabelyoum.top";
add("info", `عنوان المزوّد: ${baseUrl}`);
const origin = env.get("PUBLIC_ORIGIN") || "";
add(
  origin ? "ok" : "info",
  origin ? `PUBLIC_ORIGIN = ${origin}` : "PUBLIC_ORIGIN غير مضبوط (يُستنتج من الطلب — عادي محليًا)"
);

// 4) data dir
const dataDir = env.get("DATA_DIR") || "data";
const dataPath = path.isAbsolute(dataDir) ? dataDir : path.join(root, dataDir);
try {
  fs.mkdirSync(dataPath, { recursive: true });
  const probe = path.join(dataPath, ".doctor-probe");
  fs.writeFileSync(probe, "ok");
  fs.unlinkSync(probe);
  add("ok", `مجلد البيانات قابل للكتابة: ${path.relative(root, dataPath) || "."}`);
} catch (error) {
  add("fail", `مجلد البيانات غير قابل للكتابة: ${dataPath}`, String(error));
}

// 5) build
const built = fs.existsSync(path.join(root, "dist", "index.js")) && fs.existsSync(path.join(root, "dist", "public", "index.html"));
add(
  built ? "ok" : "info",
  built ? "نسخة البناء موجودة (dist)" : "لا توجد نسخة بناء",
  built ? "" : "للتجربة كالإنتاج: pnpm build ثم pnpm start"
);

// 6) port
const port = Number(env.get("PORT") || process.env.PORT || 3000);
const free = await portFree(port);
add(
  free ? "ok" : "warn",
  free ? `المنفذ ${port} متاح` : `المنفذ ${port} مشغول`,
  free ? "" : "اقفل البرنامج اللي بيستخدمه أو شغّل بـ PORT=3001"
);

// تقرير
const icons = { ok: "✅", warn: "⚠️ ", fail: "❌", info: "ℹ️ " };
console.log(`\nفحص بيئة التشغيل — ${os.platform()} ${os.arch()}\n${"-".repeat(52)}`);
for (const item of results) {
  console.log(`${icons[item.status]} ${item.label}`);
  if (item.detail) console.log(`     ${item.detail}`);
}
const failures = results.filter(item => item.status === "fail").length;
console.log("-".repeat(52));
if (failures === 0) {
  console.log("جاهز تقريبًا: شغّل  pnpm dev  وافتح http://localhost:3000\n");
} else {
  console.log(`فيه ${failures} مشكلة لازم تتحل الأول (شوف الأسطر اللي عليها ❌).\n`);
  process.exitCode = 1;
}
