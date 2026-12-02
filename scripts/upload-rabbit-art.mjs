import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { getPlatformProxy } from "wrangler";

const root = fileURLToPath(new URL("../", import.meta.url));
const directory = path.join(root, "src/modules/rabbit/art");
const contentType = "image/webp";

async function artFiles() {
  const names = (await readdir(directory)).filter(name => name.endsWith(".webp")).sort();
  if (!names.length) throw new Error("找不到兔窝 WebP 图集。");
  return names;
}

export async function seedRabbitArt(bucket) {
  for (const name of await artFiles()) {
    const key = "rabbit/art/" + name;
    const bytes = await readFile(path.join(directory, name));
    const digest = createHash("md5").update(bytes).digest("hex");
    let object = await bucket.head(key);
    if (object?.etag !== digest || object.httpMetadata?.contentType !== contentType) {
      await bucket.put(key, bytes, { md5: digest, httpMetadata: { contentType } });
      object = await bucket.head(key);
    }
    if (object?.size !== bytes.length || object.etag !== digest || object.httpMetadata?.contentType !== contentType)
      throw new Error("本地图集校验失败：" + key);
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    local: { type: "boolean" }, remote: { type: "boolean" }, "dry-run": { type: "boolean" }
  } });
  if (values.local && values.remote) throw new Error("请选择一个目标。");
  const names = await artFiles();
  if (values["dry-run"]) {
    for (const name of names) console.log(values.remote ? "remote" : "local",
      "notes-files/rabbit/art/" + name, (await stat(path.join(directory, name))).size, contentType);
    return;
  }
  if (!values.remote) {
    const local = await getPlatformProxy({ configPath: path.join(root, "wrangler.jsonc"), remoteBindings: false });
    try { await seedRabbitArt(local.env.FILES); } finally { await local.dispose(); }
    console.log("本地 R2 已校验", names.length, "张图集。");
    return;
  }
  const cli = path.join(root, "node_modules/wrangler/bin/wrangler.js");
  const run = (...args) => execFileSync(process.execPath, [cli, "r2", "object", ...args, "--env", "production", "--remote"],
    { cwd: root, stdio: "inherit" });
  const temp = await mkdtemp(path.join(tmpdir(), "futari-rabbit-art-"));
  try {
    for (const name of names) {
      const key = "notes-files/rabbit/art/" + name;
      const source = path.join(directory, name);
      const copy = path.join(temp, name);
      run("put", key, "--file", source, "--content-type", contentType);
      run("get", key, "--file", copy);
      if (!(await readFile(copy)).equals(await readFile(source))) throw new Error("远端图集校验失败：" + key);
      console.log(key, (await stat(copy)).size, "bytes");
    }
  } finally { await rm(temp, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
