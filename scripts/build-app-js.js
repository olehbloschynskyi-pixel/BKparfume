const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { minify } = require("terser");

const ROOT_DIR = path.resolve(__dirname, "..");
const INPUT_FILE = path.join(ROOT_DIR, "js", "app-v4.js");
const OUTPUT_FILE = path.join(ROOT_DIR, "js", "app-v4.min.js");
const INDEX_FILE = path.join(ROOT_DIR, "index.html");

async function main() {
  const source = fs.readFileSync(INPUT_FILE, "utf8");
  const result = await minify(source, {
    compress: true,
    mangle: true,
    format: {
      comments: false,
    },
  });

  if (!result.code) {
    throw new Error("Failed to minify js/app-v4.js");
  }

  const output = `${result.code}\n`;
  fs.writeFileSync(OUTPUT_FILE, output);
  console.log(`Built ${path.relative(ROOT_DIR, OUTPUT_FILE)}`);

  // Bump the cache-busting query string automatically so browsers/CDNs
  // never keep serving a stale app-v4.min.js after a content change
  // (a manual version string was previously forgotten, causing visitors
  // to run outdated checkout code for up to its max-age window).
  const hash = crypto
    .createHash("sha256")
    .update(output)
    .digest("hex")
    .slice(0, 10);

  if (fs.existsSync(INDEX_FILE)) {
    const html = fs.readFileSync(INDEX_FILE, "utf8");
    const updated = html.replace(
      /js\/app-v4\.min\.js\?v=[^"']+/,
      `js/app-v4.min.js?v=${hash}`,
    );

    if (updated !== html) {
      fs.writeFileSync(INDEX_FILE, updated);
      console.log(`Updated index.html script version to ${hash}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
