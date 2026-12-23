import { readFileSync } from "node:fs";
import { defineManifest } from "@crxjs/vite-plugin";

const VERSION_PATTERN = /^(\d+\.\d+\.\d+(?:\.\d+)?)(?:-[0-9A-Za-z.-]+)?$/;

function readPackageVersion(): string {
  const raw = readFileSync(new URL("./package.json", import.meta.url), "utf8");
  const pkg = JSON.parse(raw) as { version?: unknown };
  if (typeof pkg.version !== "string" || !pkg.version.trim()) {
    throw new Error("package.json is missing a valid version string.");
  }
  return pkg.version;
}

function resolveManifestVersion(): { version: string; version_name?: string } {
  const source = process.env.RELEASE_VERSION?.trim() || readPackageVersion();
  const normalized = source.replace(/^[vV]/, "").trim();
  const match = VERSION_PATTERN.exec(normalized);
  if (!match) {
    throw new Error(
      `Invalid release version "${source}". Expected SemVer (e.g. 1.2.3 or 1.2.3-beta.1).`,
    );
  }
  const core = match[1];
  return normalized === core
    ? { version: core }
    : { version: core, version_name: normalized };
}

const manifestVersion = resolveManifestVersion();

export default defineManifest({
  manifest_version: 3,
  name: "NovelForge",
  short_name: "NovelForge",
  description: "Chuyển đổi web novel từ nhiều nguồn thành tệp EPUB.",
  ...manifestVersion,
  icons: {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  },
  action: {
    default_title: "NovelForge",
    default_icon: {
      16: "icons/icon-16.png",
      32: "icons/icon-32.png",
      48: "icons/icon-48.png",
      128: "icons/icon-128.png",
    },
  },
  background: {
    service_worker: "src/background.ts",
    type: "module",
  },
  permissions: ["downloads", "storage", "activeTab", "scripting"],
  host_permissions: [
    "http://127.0.0.1/*",
    "http://localhost/*",
    "https://ln.hako.vn/*",
    "https://docln.sbs/*",
    "https://i.hako.vip/*",
    "https://i2.hako.vip/*",
    "https://cdn.phototourl.com/*",
    "https://uukanshu.cc/*",
    "https://www.uukanshu.cc/*",
    "https://image.uukanshu.cc/*",
    "https://novel543.com/*",
    "https://www.novel543.com/*",
    "https://*.novel543.com/*",
    "https://69shuba.com/*",
    "https://www.69shuba.com/*",
    "https://cdn.cdnshu.com/*",
    "https://truyenfull.live/*",
    "https://www.truyenfull.live/*",
    "https://static.truyenfull.live/*",
  ],
});
