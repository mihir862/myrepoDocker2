"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  const cspViolations = [];
  const assetResponses = new Map();

  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") pageErrors.push(message.text());
  });
  page.on("response", (response) => {
    const pathname = new URL(response.url()).pathname;
    if (pathname === "/style.css" || pathname === "/script.js") {
      assetResponses.set(pathname, response.status());
    }
  });

  try {
    await page.addInitScript(() => {
      window.__cspViolations = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        window.__cspViolations.push({
          directive: event.violatedDirective,
          blockedURI: event.blockedURI,
        });
      });
    });

    const response = await page.goto("http://127.0.0.1:3000/", {
      waitUntil: "networkidle",
    });
    assert.ok(response, "document response should exist");
    assert.equal(response.status(), 200);

    const headers = response.headers();
    assert.equal(
      headers["content-security-policy"],
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
    );
    assert.equal(headers["x-content-type-options"], "nosniff");
    assert.equal(headers["referrer-policy"], "strict-origin-when-cross-origin");
    assert.equal(headers["x-frame-options"], "DENY");

    assert.equal(await page.title(), "Full Stack Form");
    await page.getByRole("heading", { name: "Submit Your Information" }).waitFor();
    for (const name of ["Full Name", "Email"]) {
      await page.getByLabel(name, { exact: true }).waitFor();
    }
    // The Department label wraps a native select; verify its explicit label
    // association and visible control directly to avoid option-text differences
    // in accessible-name computation across browser/Playwright versions.
    await page.locator('label[for="department"]').waitFor({ state: "visible" });
    await page.locator("#department").waitFor({ state: "visible" });
    assert.equal(
      await page.locator("#department").evaluate((el) =>
        Array.from(el.labels || []).some((label) => label.htmlFor === "department")
      ),
      true
    );

    assert.equal(await page.locator("#name").evaluate((el) => el.required), true);
    assert.equal(await page.locator("#email").evaluate((el) => el.required), true);
    assert.equal(await page.locator("#department").evaluate((el) => el.required), true);
    assert.equal(await page.locator("#name").evaluate((el) => el.checkValidity()), false);

    assert.equal(assetResponses.get("/style.css"), 200);
    assert.equal(assetResponses.get("/script.js"), 200);
    assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
    assert.deepEqual(pageErrors, []);
    console.log("Chromium browser verification passed: headers, same-origin assets, labels, required validation, and no CSP/JS errors.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
