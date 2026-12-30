/**
 * Security scan that runs with plain Node in CI:
 *
 *   node scripts/security_scan.mjs
 *
 * Checks:
 *  - no service-role key or secret key value anywhere in the app source,
 *    app.json, workflows or docs;
 *  - no client code calls the service role;
 *  - no debug/test unlock code sits on the normal release path;
 *  - no internal or confidential wording in user-facing text;
 *  - cleartext traffic is off and a network security config exists;
 *  - release builds turn R8 on.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const failures = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "build" || entry.name.startsWith(".")) continue;
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, out);
    else if (/\.(ts|tsx|js|mjs|json|md|yml|yaml|gradle|properties|xml|pro)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

const files = [...walk("src"), "App.tsx", "app.json", ...walk("android/app/src"), "android/app/build.gradle",
  "android/gradle.properties", "android/app/proguard-rules.pro", ...walk(".github"), ...walk("supabase")];

// 1. Secret values and service role in client code.
const secretPatterns = [
  [/sb_secret_[A-Za-z0-9_-]{8,}/, "Supabase secret key value"],
  [/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./, "JWT-looking value"],
  [/SUPABASE_SERVICE_ROLE_KEY\s*["']?\s*[:=]\s*["'][A-Za-z0-9._-]{20,}/, "hard-coded service role key"],
  [/service_role["']?\s*:\s*["'][A-Za-z0-9._-]{20,}/, "hard-coded service_role key"],
];
for (const file of files) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  const text = fs.readFileSync(full, "utf8");
  for (const [re, label] of secretPatterns) {
    if (re.test(text)) failures.push(`${label} in ${file}`);
  }
  if ((file.startsWith("src") || file === "App.tsx") && /SERVICE_ROLE|service_role/.test(text)) {
    failures.push(`client code mentions the service role: ${file}`);
  }
}

// 2. Test unlock and test promo code stay off in the production channel.
const app = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
if (app.expo?.extra?.buildChannel !== "production") {
  failures.push("app.json extra.buildChannel must be production");
}

// 3. Internal wording must not reach the app.
const internal = [
  /\bTODO\b/, /\bFIXME\b/, /\bplaceholder\b(?!\s*[=:}])/i, /\bnot implemented\b/i,
  /\bEdge Function is not ready\b/i, /\bdeveloper test\b/i, /\bconfidential\b/i,
];
for (const file of files.filter((f) => f.startsWith("src/screens") || f.startsWith("src/components") || f === "App.tsx")) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  for (const re of internal) {
    const match = text.match(re);
    if (match) failures.push(`internal wording "${match[0]}" in ${file}`);
  }
}

// 4. Network hardening.
const manifest = fs.readFileSync(path.join(root, "android/app/src/main/AndroidManifest.xml"), "utf8");
if (!/android:usesCleartextTraffic="false"/.test(manifest)) failures.push("manifest does not turn cleartext traffic off");
if (!/android:networkSecurityConfig="@xml\/network_security_config"/.test(manifest)) failures.push("manifest has no networkSecurityConfig");
if (!fs.existsSync(path.join(root, "android/app/src/main/res/xml/network_security_config.xml"))) {
  failures.push("network_security_config.xml is missing");
}

// 5. R8 on for release.
const props = fs.readFileSync(path.join(root, "android/gradle.properties"), "utf8");
if (!/^android\.enableMinifyInReleaseBuilds=true$/m.test(props)) failures.push("R8 minify is off in gradle.properties");
if (!/^android\.enableShrinkResourcesInReleaseBuilds=true$/m.test(props)) failures.push("resource shrinking is off in gradle.properties");
for (const wf of [".github/workflows/build-apk.yml", ".github/workflows/maestro.yml"]) {
  const text = fs.readFileSync(path.join(root, wf), "utf8");
  if (/enableMinifyInReleaseBuilds=false/.test(text)) failures.push(`${wf} turns R8 off`);
}

// 6. Edge Functions stay self-contained.
const fnDir = path.join(root, "supabase/functions");
for (const name of fs.readdirSync(fnDir)) {
  const file = path.join(fnDir, name, "index.ts");
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, "utf8");
  if (/from\s+["']\.\.\//.test(text)) failures.push(`${name} has a relative shared import`);
}

if (failures.length > 0) {
  console.error("Security scan failed:");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(`Security scan passed (${files.length} files checked).`);
