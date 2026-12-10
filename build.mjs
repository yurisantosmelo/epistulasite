// Static build for the EpistulaMail website: builds `dist/` with the English root pages,
// the Portuguese (pt-BR) pages under `dist/pt-br/`, site CSS/JS, shared styles (styles/tokens.css and
// styles/components.css), bundled fonts (zero third-party requests), and the icon sprite (styles/icons.svg).
//   node build.mjs          → dist/
//   node build.mjs --serve  → dist/ and a local server at http://localhost:4321
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = here;
const ds = join(here, "styles");
const dist = join(here, "dist");

function fail(message) {
  console.error(`build: ${message}`);
  process.exit(1);
}

/** The icon sprite lives in styles/icons.svg. */
function iconSprite() {
  const sprite = readFileSync(join(ds, "icons.svg"), "utf8").trim();
  if (!sprite.includes("<symbol")) fail("icon sprite not found in styles/icons.svg");
  return sprite;
}

const FONTS = [
  ["@fontsource/inter/files/inter-latin-400-normal.woff2", "Inter", 400, "normal"],
  ["@fontsource/inter/files/inter-latin-500-normal.woff2", "Inter", 500, "normal"],
  ["@fontsource/inter/files/inter-latin-600-normal.woff2", "Inter", 600, "normal"],
  ["@fontsource/inter/files/inter-latin-700-normal.woff2", "Inter", 700, "normal"],
  ["@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2", "JetBrains Mono", 400, "normal"],
  ["@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2", "JetBrains Mono", 500, "normal"],
  // Hero editorial accent: same monospace family in italic, bundled locally with no remote fonts.
  ["@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-italic.woff2", "JetBrains Mono", 400, "italic"],
];

const REPO = "yurisantosmelo/epistulamail";

const PAGES = {
  en: [
    "index.html",
    "privacy.html",
    "terms.html",
    "google-account.html",
    "blog.html",
    "blog-announcement.html",
    "blog-encrypted-database.html",
    "blog-remote-images.html",
    "blog-linux.html",
    "blog-auto-update.html",
    "blog-microsoft-and-imap.html",
    "blog-design-system.html",
  ],
  "pt-BR": [
    "pt-br/index.html",
    "pt-br/privacidade.html",
    "pt-br/termos.html",
    "pt-br/conta-google.html",
    "pt-br/blog.html",
    "pt-br/blog-anuncio.html",
    "pt-br/blog-banco-cifrado.html",
    "pt-br/blog-imagens-remotas.html",
    "pt-br/blog-linux.html",
    "pt-br/blog-atualizacao-automatica.html",
    "pt-br/blog-contas-microsoft-e-imap.html",
    "pt-br/blog-design-system.html",
  ],
};

/**
 * Latest published release (drafts excluded) for the download button and site version label.
 * Without network or a published release, falls back to package.json and the asset names used by release.yml.
 */
async function latestRelease() {
  const page = `https://github.com/${REPO}/releases`;
  const fallback = () => {
    const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
    const base = `${page}/download/v${version}`;
    return {
      windows: `${base}/EpistulaMail_${version}_x64-setup.exe`,
      linuxAppImage: `${base}/EpistulaMail_${version}_amd64.AppImage`,
      linuxDeb: `${base}/EpistulaMail_${version}_amd64.deb`,
      page: `${page}/tag/v${version}`,
      version,
      labelEn: `Version ${version}`,
      labelPt: `Versão ${version}`,
    };
  };
  try {
    const headers = { accept: "application/vnd.github+json", "user-agent": "epistula-site-build" };
    if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      console.warn(`build: no published release (${res.status}); falling back to package.json version`);
      return fallback();
    }
    const release = await res.json();
    const exe = release.assets?.find((a) => a.name.endsWith("-setup.exe"));
    const appImage = release.assets?.find((a) => a.name.endsWith(".AppImage"));
    const deb = release.assets?.find((a) => a.name.endsWith(".deb"));
    const version = String(release.tag_name).replace(/^v/, "");
    return {
      windows: exe?.browser_download_url ?? fallback().windows,
      // Older releases may not include Linux packages; the site menu hides empty hrefs.
      linuxAppImage: appImage?.browser_download_url ?? "",
      linuxDeb: deb?.browser_download_url ?? "",
      page: release.html_url,
      version,
      labelEn: `Version ${version}`,
      labelPt: `Versão ${version}`,
    };
  } catch (error) {
    console.warn(`build: failed to query latest release (${error.message}); falling back to package.json version`);
    return fallback();
  }
}

function withRelease(html, release, lang) {
  const escape = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const values = {
    ...release,
    label: lang === "pt-BR" ? release.labelPt : release.labelEn,
  };
  return html.replace(/\{\{release\.(windows|linuxAppImage|linuxDeb|page|label|version)\}\}/g, (_, key) => escape(values[key]));
}

async function build() {
  const release = await latestRelease();
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(join(dist, "ds"), { recursive: true });
  mkdirSync(join(dist, "fonts"), { recursive: true });
  mkdirSync(join(dist, "pt-br"), { recursive: true });

  for (const file of ["tokens.css", "components.css"]) copyFileSync(join(ds, file), join(dist, "ds", file));

  const faces = [];
  for (const [path, family, weight, style] of FONTS) {
    const from = join(root, "node_modules", path);
    if (!existsSync(from)) fail(`font ${path} not found: run "pnpm install" first`);
    const name = path.split("/").pop();
    copyFileSync(from, join(dist, "fonts", name));
    faces.push(`@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url("${name}") format("woff2"); }`);
  }
  writeFileSync(join(dist, "fonts", "fonts.css"), faces.join("\n") + "\n");

  for (const file of ["site.css", "site.js", "ascii.js", "theme.js"]) copyFileSync(join(here, file), join(dist, file));

  // App window screenshot, without desktop wallpaper.
  mkdirSync(join(dist, "images"), { recursive: true });
  copyFileSync(join(here, "images", "epistula-janela.webp"), join(dist, "images", "epistula-janela.webp"));
  // Portrait of Yuri Melo for the announcement and "Who is behind it" section.
  copyFileSync(join(here, "images", "yuri-melo.jpg"), join(dist, "images", "yuri-melo.jpg"));

  // EpistulaMail logo (favicon, header and footer mark), generated from the same app icon source.
  mkdirSync(join(dist, "images", "logo"), { recursive: true });
  for (const name of readdirSync(join(here, "images", "logo"))) copyFileSync(join(here, "images", "logo", name), join(dist, "images", "logo", name));

  // Public-domain avatar photos (credits in images/people/CREDITS.md).
  mkdirSync(join(dist, "images", "people"), { recursive: true });
  for (const name of readdirSync(join(here, "images", "people")).filter((n) => n.endsWith(".webp"))) {
    copyFileSync(join(here, "images", "people", name), join(dist, "images", "people", name));
  }

  // English pages at root and Portuguese (pt-BR) pages under pt-br/.
  const sprite = `<div hidden>${iconSprite()}</div>`;
  for (const [lang, files] of Object.entries(PAGES)) {
    for (const file of files) {
      const page = readFileSync(join(here, file), "utf8");
      if (!page.includes("<!-- ds-icons -->")) fail(`${file} missing <!-- ds-icons --> marker`);
      const html = withRelease(page.replace("<!-- ds-icons -->", sprite), release, lang);
      if (html.includes("{{release.")) fail(`${file} contains unknown release placeholder`);
      writeFileSync(join(dist, file), html);
    }
  }
  console.log(`build: dist/ ready (${release.labelEn}, ${release.windows})`);
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

function serve() {
  const config = JSON.parse(readFileSync(join(here, "vercel.json"), "utf8"));
  const rewrites = new Map((config.rewrites ?? []).map((r) => [r.source, r.destination]));
  createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const rewritten = rewrites.get(pathname) ?? pathname;
    const clean = normalize(rewritten).replace(/^([/\\])+/, "");
    let file = join(dist, clean === "" || clean === "." ? "index.html" : clean);
    if (existsSync(file) && existsSync(join(file, "index.html"))) file = join(file, "index.html");
    if (!file.startsWith(dist) || !existsSync(file)) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  }).listen(4321, () => console.log("build: http://localhost:4321"));
}

await build();
if (process.argv.includes("--serve")) serve();
