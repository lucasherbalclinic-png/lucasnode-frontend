import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("styles.css", "utf8");

const requiredHtml = [
  "LN_COPY_GUARD_LOCK",
  "isAllowedCopy",
  "lnBlockCopyKeys",
  "#ak-secret",
  "data-allow-copy",
  ".allow-copy"
];

const requiredCss = [
  "LN_COPY_GUARD_LOCK:v1",
  "user-select: none",
  "#ak-secret",
  "data-allow-copy",
  ".allow-copy"
];

const missingHtml = requiredHtml.filter((token) => !html.includes(token));
const missingCss = requiredCss.filter((token) => !css.includes(token));

if (missingHtml.length || missingCss.length) {
  console.error("Copy guard lock check failed:", { missingHtml, missingCss });
  process.exit(1);
}

console.log("OK: LN_COPY_GUARD_LOCK:v1 verified in index.html and styles.css");
