/* v239 (تكملة ٤) — مشغّل الاختبارات: `npm test` بينفّذ كل ملفات tests/*.cjs واحد ورا التاني.
   كل اختبار ملف مستقل بيطبع PASS وبيخرج بكود 0، أو بيطبع الخطأ وبيخرج بكود 1.
   المشغّل بيجمع النتيجة، وبيوقف على أول فشل مع اسم الملف. */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const testsDir = path.join(__dirname, "..", "tests");
const files = fs.readdirSync(testsDir).filter(function (f) { return f.endsWith(".cjs"); }).sort();

if (!files.length) {
  console.error("مفيش أي اختبار في tests/");
  process.exit(1);
}

let passed = 0;
const failed = [];
for (const file of files) {
  const full = path.join(testsDir, file);
  const started = Date.now();
  const res = spawnSync(process.execPath, [full], { encoding: "utf8" });
  const took = Date.now() - started;
  if (res.status === 0) {
    passed++;
    const last = String(res.stdout || "").trim().split("\n").filter(Boolean).pop() || "OK";
    console.log("PASS  " + file + "  (" + took + "ms)  " + last);
  } else {
    failed.push(file);
    console.log("FAIL  " + file + "  (" + took + "ms)");
    const out = String(res.stdout || "") + String(res.stderr || "");
    console.log(out.split("\n").slice(-25).join("\n"));
  }
}

console.log("");
console.log("النتيجة: " + passed + " ناجح، " + failed.length + " فاشل، من " + files.length + " ملف.");
if (failed.length) {
  console.log("فشل: " + failed.join(", "));
  process.exit(1);
}
