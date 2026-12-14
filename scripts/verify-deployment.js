const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function verifyDeployment(origin, commit, publishDir) {
  assert.match(commit, /^[0-9a-f]{40}$/);
  const publicSite = new URL(origin);
  assert.equal(publicSite.protocol, "https:");

  async function load(route, type) {
    const response = await fetch(new URL(route, publicSite), { redirect: "error" });
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.get("content-type")?.split(";")[0], type, route);
    return response;
  }

  for (const route of ["/", "/cv/", "/cv/concise/"]) {
    const response = await load(route, "text/html");
    const html = await response.text();
    assert.ok(html.includes(`name="release-commit" content="${commit}"`), `${route} is not serving ${commit}`);
  }

  // The production build has already checked these files' dates, pages, text and link destinations.
  for (const version of ["Concise", "Descriptive"]) {
    const file = `assets/pdf/GillMichelle_${version}CV.pdf`;
    const response = await load("/" + file, "application/pdf");
    const cache = response.headers.get("cache-control");
    assert.match(cache, /\bno-cache\b|\bno-store\b|\bmax-age=0\b/, `${file} allows stale downloads: ${cache}`);
    const actual = Buffer.from(await response.arrayBuffer());
    assert.ok(actual.equals(fs.readFileSync(path.join(publishDir, file))), `${file} differs from the validated build`);
  }
  console.log(`Verified three pages and both CV downloads on ${publicSite.host} for ${commit}.`);
}

module.exports = verifyDeployment;
