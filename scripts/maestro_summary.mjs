#!/usr/bin/env node
/**
 * Turn a Maestro JUnit report into a short pass/fail table.
 *
 * Usage: node scripts/maestro_summary.mjs maestro-report/junit.xml
 * Writes maestro-report/summary.md and prints the same table to stdout, so
 * GitHub shows it on the run page.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const file = process.argv[2] ?? "maestro-report/junit.xml";
if (!existsSync(file)) {
  const text = "# Maestro report\n\nNo JUnit file: the test run did not start.\n";
  writeFileSync(join(dirname(file), "summary.md"), text);
  console.log(text);
  process.exit(0);
}

const xml = readFileSync(file, "utf8");
const cases = [];
const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
let match;
while ((match = re.exec(xml)) !== null) {
  const attrs = match[1];
  const body = match[3] ?? "";
  const name = (attrs.match(/name="([^"]*)"/) ?? [])[1] ?? "unknown";
  const time = (attrs.match(/time="([^"]*)"/) ?? [])[1] ?? "";
  const failed = /<failure|<error/.test(body);
  const skipped = /<skipped/.test(body);
  const message = (body.match(/message="([^"]*)"/) ?? [])[1] ?? "";
  cases.push({ name, time, status: failed ? "FAIL" : skipped ? "SKIP" : "PASS", message });
}

const passed = cases.filter((item) => item.status === "PASS").length;
const failed = cases.filter((item) => item.status === "FAIL").length;

const lines = [
  "# Maestro emulator report",
  "",
  `Flows: ${cases.length} · passed: ${passed} · failed: ${failed}`,
  "",
  "| Flow | Result | Time (s) |",
  "| --- | --- | --- |",
  ...cases.map((item) => `| ${item.name} | ${item.status} | ${item.time} |`),
];
if (failed > 0) {
  lines.push("", "## Failures", "");
  for (const item of cases.filter((entry) => entry.status === "FAIL")) {
    lines.push(`- **${item.name}**: ${item.message.replace(/\s+/g, " ").slice(0, 300)}`);
  }
}
const text = lines.join("\n") + "\n";
writeFileSync(join(dirname(file), "summary.md"), text);
console.log(text);
