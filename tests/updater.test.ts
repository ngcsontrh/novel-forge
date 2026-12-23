import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const UPDATER_DIR = path.join(REPO_ROOT, "scripts", "updater");

function sha256(data: Buffer | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

function createTempDir(prefix: string): string {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function buildMockRelease(
  version: string,
  files: Record<string, string>,
): Promise<{
  zipBuffer: Buffer;
  checksumsContent: string;
  entries: Record<string, Buffer>;
}> {
  const manifest = JSON.stringify(
    { manifest_version: 3, name: "NovelForge", version },
    null,
    2,
  );
  const allFiles: Record<string, Buffer> = {
    "manifest.json": Buffer.from(manifest, "utf8"),
    "update.sh": readFileSync(path.join(UPDATER_DIR, "update.sh")),
    "update.ps1": readFileSync(path.join(UPDATER_DIR, "update.ps1")),
    "update.bat": readFileSync(path.join(UPDATER_DIR, "update.bat")),
  };
  for (const [relPath, content] of Object.entries(files)) {
    allFiles[relPath] = Buffer.from(content, "utf8");
  }

  const zip = new JSZip();
  const sortedPaths = Object.keys(allFiles).sort();
  for (const relPath of sortedPaths) {
    zip.file(`novelforge/${relPath}`, allFiles[relPath], {
      unixPermissions: relPath === "update.sh" ? "755" : "644",
    });
  }

  const zipBuffer = await zip.generateAsync({
    type: "nodebuffer",
    platform: "UNIX",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });

  const sumLines = [
    `${sha256(zipBuffer)}  novelforge.zip`,
    ...sortedPaths.map(
      (relPath) => `${sha256(allFiles[relPath])}  novelforge/${relPath}`,
    ),
  ];

  return {
    zipBuffer,
    checksumsContent: `${sumLines.join("\n")}\n`,
    entries: allFiles,
  };
}

function writeReleaseToDir(dir: string, entries: Record<string, Buffer>): void {
  mkdirSync(dir, { recursive: true });
  for (const [relPath, data] of Object.entries(entries)) {
    const outPath = path.join(dir, relPath);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, data);
    if (relPath === "update.sh") {
      chmodSync(outPath, 0o755);
    }
  }
}

interface MockReleaseState {
  tag: string;
  zipBuffer: Buffer;
  checksumsContent: string;
}

async function startMockGitHubServer(state: MockReleaseState): Promise<{
  baseUrl: string;
  zipRequests: () => number;
  checksumRequests: () => number;
  resetCounts: () => void;
  close: () => Promise<void>;
}> {
  let zipHits = 0;
  let sumsHits = 0;

  const server = http.createServer((req, res) => {
    const urlPath = (req.url ?? "/").split("?")[0];
    if (urlPath === "/owner/repo/releases/latest") {
      res.writeHead(302, { Location: `/owner/repo/releases/tag/${state.tag}` });
      res.end();
      return;
    }
    if (urlPath === `/owner/repo/releases/tag/${state.tag}`) {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<html><body>Release ${state.tag}</body></html>`);
      return;
    }
    if (
      urlPath === `/owner/repo/releases/download/${state.tag}/SHA256SUMS.txt`
    ) {
      sumsHits += 1;
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(state.checksumsContent);
      return;
    }
    if (
      urlPath === `/owner/repo/releases/download/${state.tag}/novelforge.zip`
    ) {
      zipHits += 1;
      res.writeHead(200, { "Content-Type": "application/zip" });
      res.end(state.zipBuffer);
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    zipRequests: () => zipHits,
    checksumRequests: () => sumsHits,
    resetCounts: () => {
      zipHits = 0;
      sumsHits = 0;
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

async function runUpdater(
  installDir: string,
  baseUrl: string,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("bash", [path.join(installDir, "update.sh")], {
      env: {
        ...process.env,
        NOVELFORGE_REPO: "owner/repo",
        NOVELFORGE_GITHUB_BASE: baseUrl,
        GITHUB_TOKEN: "",
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (status) => {
      resolve({ status, stdout, stderr });
    });
  });
}

test("updater scripts pass syntax and ASCII checks", () => {
  const bashCheck = spawnSync(
    "bash",
    ["-n", path.join(UPDATER_DIR, "update.sh")],
    { encoding: "utf8" },
  );
  assert.equal(bashCheck.status, 0, bashCheck.stderr);

  for (const winFile of ["update.ps1", "update.bat"]) {
    const content = readFileSync(path.join(UPDATER_DIR, winFile));
    for (const byte of content) {
      assert.ok(
        byte <= 0x7f,
        `${winFile} contains non-ASCII byte 0x${byte.toString(16)}`,
      );
    }
  }
});

test("update.sh handles version upgrades, checksum checks, downgrades, and corrupted zips", async () => {
  const tmp = createTempDir("novelforge-updater-");
  const mockState: MockReleaseState = {
    tag: "v0.1.2",
    zipBuffer: Buffer.alloc(0),
    checksumsContent: "",
  };
  const server = await startMockGitHubServer(mockState);

  try {
    const r012 = await buildMockRelease("0.1.2", {
      "assets/old-chunk.js": "console.log('old');",
      "assets/app.js": "console.log('0.1.2-a');",
    });
    const r012Rebuild = await buildMockRelease("0.1.2", {
      "assets/old-chunk.js": "console.log('old');",
      "assets/app.js": "console.log('0.1.2-rebuilt');",
    });
    const r0110 = await buildMockRelease("0.1.10", {
      "assets/new-chunk.js": "console.log('new');",
      "assets/app.js": "console.log('0.1.10');",
    });

    const installDir = path.join(tmp, "installed");
    writeReleaseToDir(installDir, r012.entries);

    // 1. Same version, all local files match remote SHA256SUMS.txt -> skip zip download.
    mockState.tag = "v0.1.2";
    mockState.zipBuffer = r012.zipBuffer;
    mockState.checksumsContent = r012.checksumsContent;
    server.resetCounts();

    let res = await runUpdater(installDir, server.baseUrl);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /Already up to date/);
    assert.equal(server.checksumRequests(), 1);
    assert.equal(server.zipRequests(), 0);

    // 2. Same version, remote SHA256SUMS.txt differs -> download and replace.
    mockState.zipBuffer = r012Rebuild.zipBuffer;
    mockState.checksumsContent = r012Rebuild.checksumsContent;
    server.resetCounts();

    res = await runUpdater(installDir, server.baseUrl);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(server.zipRequests(), 1);
    assert.equal(
      readFileSync(path.join(installDir, "assets/app.js"), "utf8"),
      "console.log('0.1.2-rebuilt');",
    );

    // 3. Same version, local file tampered -> detect mismatch, download and restore.
    writeFileSync(path.join(installDir, "assets/app.js"), "TAMPERED");
    server.resetCounts();

    res = await runUpdater(installDir, server.baseUrl);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(server.zipRequests(), 1);
    assert.equal(
      readFileSync(path.join(installDir, "assets/app.js"), "utf8"),
      "console.log('0.1.2-rebuilt');",
    );

    // 4. Remote version > local version (numeric SemVer: 0.1.10 > 0.1.2) + stale asset removal.
    mockState.tag = "v0.1.10";
    mockState.zipBuffer = r0110.zipBuffer;
    mockState.checksumsContent = r0110.checksumsContent;
    server.resetCounts();

    res = await runUpdater(installDir, server.baseUrl);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(server.zipRequests(), 1);
    assert.equal(
      JSON.parse(readFileSync(path.join(installDir, "manifest.json"), "utf8"))
        .version,
      "0.1.10",
    );
    assert.equal(
      readFileSync(path.join(installDir, "assets/app.js"), "utf8"),
      "console.log('0.1.10');",
    );
    assert.equal(
      existsSync(path.join(installDir, "assets/old-chunk.js")),
      false,
    );
    assert.equal(
      existsSync(path.join(installDir, "assets/new-chunk.js")),
      true,
    );

    // 5. Remote version < local version -> skip without modifying files.
    mockState.tag = "v0.1.2";
    mockState.zipBuffer = r012.zipBuffer;
    mockState.checksumsContent = r012.checksumsContent;
    server.resetCounts();

    res = await runUpdater(installDir, server.baseUrl);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /newer than latest release/);
    assert.equal(server.zipRequests(), 0);
    assert.equal(
      JSON.parse(readFileSync(path.join(installDir, "manifest.json"), "utf8"))
        .version,
      "0.1.10",
    );

    // 6. Corrupted novelforge.zip (fails zip SHA-256 verification) -> fail non-zero, leave local untouched.
    const corruptDir = path.join(tmp, "corrupt");
    cpSync(installDir, corruptDir, { recursive: true });
    mockState.tag = "v0.1.10";
    mockState.zipBuffer = Buffer.from("not a valid zip payload", "utf8");
    mockState.checksumsContent = r012Rebuild.checksumsContent;
    server.resetCounts();

    res = await runUpdater(corruptDir, server.baseUrl);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /novelforge\.zip failed SHA-256 verification/);
    assert.equal(
      readFileSync(path.join(corruptDir, "assets/app.js"), "utf8"),
      "console.log('0.1.10');",
    );
  } finally {
    await server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});
