import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, "dist");
const backgroundScript = "context-menu-items.js";

const sharedManifest = {
  manifest_version: 3,
  name: "Cloaker",
  version: "2.0.1",
  description: "Adds the ability to hide specified HTML elements on a page",
  icons: { 48: "icons/cloak-48.png" },
  permissions: ["activeTab", "storage", "contextMenus"],
  content_scripts: [{
    matches: ["<all_urls>"],
    js: ["content_scripts/cloaker.js"],
    css: ["content_scripts/cloaker.css"],
  }],
  action: {
    default_icon: "icons/cloak-32.png",
    default_title: "Cloaker",
    default_popup: "popup/cloaker_popup.html",
  },
};

const browserSettings = {
  chrome: {
    minimum_chrome_version: "123",
    background: { service_worker: backgroundScript },
  },
  firefox: {
    background: { scripts: [backgroundScript] },
    browser_specific_settings: {
      gecko: {
        id: "{3042d927-4f09-4374-8083-86a5550e14e1}",
        strict_min_version: "120.0",
        data_collection_permissions: { required: ["none"] },
      },
    },
  },
};

const files = [
  backgroundScript,
  ...sharedManifest.content_scripts.flatMap(({ js, css }) => [...js, ...css]),
  ...Object.values(sharedManifest.icons),
  sharedManifest.action.default_icon,
  sharedManifest.action.default_popup,
  "popup/cloaker_popup.css",
  "popup/cloaker_popup.js",
  "LICENSE",
];

rmSync(dist, { recursive: true, force: true });

for (const [browser, settings] of Object.entries(browserSettings)) {
  const output = join(dist, browser);
  for (const file of files) {
    const destination = join(output, file);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(root, file), destination);
  }

  const manifest = { ...sharedManifest, ...settings };
  writeFileSync(join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Built dist/${browser}`);
}

const firefoxOutput = join(dist, "firefox");
const archiveName = `cloaker-firefox.zip`;
const archive = join(dist, archiveName);
const archiveFiles = ["manifest.json", ...files];
const archiveOptions = { cwd: firefoxOutput, stdio: "inherit" };

if (process.platform === "win32") {
  execFileSync("tar.exe", ["--format", "zip", "-cf", archive, ...archiveFiles], archiveOptions);
} else {
  execFileSync("zip", ["-FS", archive, ...archiveFiles], archiveOptions);
}
console.log(`Built dist/${archiveName}`);
