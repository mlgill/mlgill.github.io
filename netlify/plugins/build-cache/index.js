const CACHE_PATHS = [".cache/puppeteer", "scripts/node_modules"];
const CACHE_DIGESTS = ["scripts/package-lock.json", ".puppeteerrc.cjs"];

module.exports = {
  async onPreBuild({ utils }) {
    const restored = await utils.cache.restore(CACHE_PATHS);
    if (restored) {
      console.log(`Restored Netlify build cache for: ${CACHE_PATHS.join(", ")}`);
    } else {
      console.log("No existing Netlify build cache found for Puppeteer/scripts.");
    }
  },

  async onPostBuild({ utils }) {
    const saved = await utils.cache.save(CACHE_PATHS, { digests: CACHE_DIGESTS });
    if (saved) {
      console.log(`Saved Netlify build cache for: ${CACHE_PATHS.join(", ")}`);
    } else {
      console.log("Skipped saving Netlify build cache (paths missing or unchanged).");
    }
  },
};
