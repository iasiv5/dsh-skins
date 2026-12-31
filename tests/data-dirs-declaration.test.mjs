/**
 * 防漂移守卫：package.json 里的 `dsh.dataDirs` 是数据目录的第二份真值，
 * 备份工具（dsh-config-manager）按它决定收什么、排除什么——一旦它与
 * `src/` 的实现漂移，备份就会静默漏数据或收进垃圾。本测试把声明钉在
 * 实现上：路径取自 `dataDirForProfile`，目录内名字对齐 store 的磁盘布局。
 *
 * 四组断言：① 声明形状（协议 dsh.dataDirs v2 约束）；
 * ② path 与 `dataDirForProfile` 的真实目录一致；
 * ③ 数据目录里出现的每个名字都能归到「备份/排除」两侧之一；
 * ④（③ 的排除侧）排除样本与硬排除名单核对。
 *
 * 另有两组外部校验断言（issue #3，dsh-data-dirs 上游作者的接入建议）：
 * ⑤ 协议官方校验器 `validateManifest(pkg, { strict: true })` 对现役声明全文通过——
 *    本仓自己的形状断言（①~④）与上游协议实现之间若发生理解漂移，这里当场红；
 * ⑥ 反向自检：把声明在内存里改坏一处，外部校验必须判无效——证明这把守卫真的会咬人。
 *
 * 整体区域设计（不拆 assets）：`state.json` 只在启动时读入内存
 * （src/host/personalization/store.js initOnce），垃圾回收以内存
 * `state.library` 的键为存活集删除 assets 下未引用文件（gcNow）——
 * 配置与图片必须一起备份、一起恢复，拆开会被半恢复弄丢数据。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { readFileSync } from "node:fs";
import { dataDirForProfile } from "../src/index.js";
import { createPersonalizationStore } from "../src/host/personalization/store.js";
import { validateManifest } from "dsh-data-dirs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

/** 协议 §5.5 exclude 匹配的小实现：不含 `/` 的字面量按名字精确匹配；不含 `/` 且带 `*` 的按文件名匹配（`*` 不跨 `/`）。 */
function excludeMatches(name, pattern) {
  if (pattern.includes("/")) throw new Error(`测试覆盖范围不含含 / 的模式: ${pattern}`);
  if (!pattern.includes("*")) return name === pattern;
  const re = new RegExp(`^${pattern.split("*").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")}$`);
  return re.test(name);
}

function excludedBy(name, exclude) {
  return exclude.some((pattern) => excludeMatches(name, pattern));
}

test("dsh.dataDirs 声明形状符合协议 v2 且两条区域成对", () => {
  assert.equal(pkg.dsh.dataDirsVersion, 2, "dataDirsVersion 必须显式写 2（缺省会按 v1 解释，v1 不支持 root: dshHome）");
  const dirs = pkg.dsh.dataDirs;
  assert.ok(Array.isArray(dirs) && dirs.length === 2, "恰好声明 web 与 desktop 两条区域");
  const ids = [];
  for (const dir of dirs) {
    assert.equal(dir.root, "dshHome", "数据根是 $DSH_HOME（src/index.js dshHome() 的语义），不是用户家目录");
    assert.equal(dir.role, "config", "role=config：配置与图库是插件的主数据");
    assert.ok(!("children" in dir), "不得拆 children——配置与图库是不可拆的整体，拆开会被半恢复弄丢数据（state.json 启动时一次读入，GC 以内存 library 键为存活集删 assets）");
    assert.match(dir.id, /^[a-z0-9][a-z0-9._-]{0,39}$/, `id 需匹配协议字符集: ${dir.id}`);
    ids.push(dir.id);
  }
  assert.equal(new Set(ids).size, ids.length, "id 在整棵声明树内唯一");
  for (const dir of dirs) {
    for (const lang of ["zh", "en"]) {
      const label = dir.label?.[lang];
      assert.ok(typeof label === "string" && label.length >= 1 && label.length <= 40,
        `label.${lang} 需为 1~40 字符: ${dir.id}`);
    }
  }
});

test("声明的 path 与 dataDirForProfile 的真实目录一致", () => {
  const dirs = pkg.dsh.dataDirs;
  const profileForId = { web: "web", desktop: "desktop" };
  for (const dir of dirs) {
    const home = mkdtempSync(join(tmpdir(), "dsh-skins-datadirs-"));
    const resolved = dataDirForProfile(home, profileForId[dir.id]);
    assert.equal(basename(resolved), dir.path,
      `区域 ${dir.id} 声明的 path 与实现给出的目录名不一致（web=dsh-skins，desktop=dsh-skins-desktop）`);
  }
});

test("数据目录里的每个名字都有归属：备份名单之内、排除名单之外、清单外即红", async () => {
  const dirs = pkg.dsh.dataDirs;
  const exclude = dirs[0].exclude;
  assert.deepEqual(dirs[1].exclude, exclude, "web 与 desktop 的 exclude 必须一致（两目录布局相同）");

  // 真实 store 在空目录初始化（install 提交写 state.json + audit.jsonl，
  // ensureDirs 建 assets/），再上传一张图产生 assets/u_<id>.png。
  const home = mkdtempSync(join(tmpdir(), "dsh-skins-datadirs-"));
  const dataDir = join(home, "dsh-skins");
  const store = createPersonalizationStore({ dataDir, profile: "web" });
  store.init();
  const png = Buffer.alloc(24);
  png.write("\x89PNG\r\n\x1a\n", 0, "latin1");
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12, "latin1");
  png.writeUInt32BE(1, 16);
  png.writeUInt32BE(1, 20);
  await store.uploadAsset(png, { displayName: "probe", declaredMime: "image/png" });

  const names = readdirSync(dataDir);
  const assetNames = readdirSync(join(dataDir, "assets"));
  const allNames = [...names, ...assetNames.map((n) => `assets/${n}`)];

  // quarantine 归排除侧（下方断言已覆盖）；当前场景真实 store 不会建它，
  // 但它属于「已归类」——列进名单防止 store 将来初始化时就建目录时误报未归类。
  const known = new Set(["state.json", "assets", "audit.jsonl", "quarantine"]);
  for (const name of allNames) {
    const isGalleryBlob = /^assets\/u_[0-9a-f]{32}\.[a-z0-9]+$/.test(name); // assets/u_<id>.<ext>（store.js 资产命名）
    if (!known.has(name) && !isGalleryBlob) {
      assert.fail(`数据目录出现了未归类的数据文件 ${name}——新增了未归类的数据文件，先决定它进不进备份，再更新 dsh.dataDirs`);
    }
  }

  // 必须进备份（exclude 不得命中）：状态本体与图库文件。
  // state.json 是唯一的可变状态文件；assets/u_* 是不可变内容寻址 blob。
  assert.equal(excludedBy("state.json", exclude), false, "state.json 不得被 exclude 命中");
  assert.equal(excludedBy("assets", exclude), false, "assets 目录不得被 exclude 命中");
  const uploaded = assetNames.find((n) => /^u_[0-9a-f]{32}\./.test(n));
  assert.ok(uploaded, "上传应产生一个 assets/u_<id>.<ext> 文件");
  assert.equal(excludedBy(`assets/${uploaded}`, exclude), false, `assets/${uploaded} 不得被 exclude 命中`);

  // 必须被排除：audit 与轮转件、隔离区、原子写临时件。
  // audit.jsonl：本机本 profile 的写入轨迹（store.js AUDIT_FILE）。
  assert.equal(excludedBy("audit.jsonl", exclude), true, "audit.jsonl 必须被 exclude 命中");
  // audit.jsonl.1：超 1 MiB 轮转件（store.js AUDIT_MAX_BYTES / rotateAuditIfNeeded）——
  // 真实轮转在测试场景不发生，用字面量补齐。
  assert.equal(excludedBy("audit.jsonl.1", exclude), true, "audit.jsonl.1 必须被 audit.jsonl* 命中");
  // quarantine：待用户确认的暂存区（store.js QUARANTINE_DIR）——真实场景只在
  // recovery 确认后出现，用字面量补齐。
  assert.equal(excludedBy("quarantine", exclude), true, "quarantine 必须被 exclude 命中");
  // state.json.12345.tmp：原子写临时文件（src/host/atomic-write.js 12 行，
  // `<文件>.<pid>.tmp`）——用字面量补齐。
  assert.equal(excludedBy("state.json.12345.tmp", exclude), true, "state.json.*.tmp 必须被命中");
  // update-cache.json：旧版自更新器的缓存，2026-10-03 随 ADR-0008 退役自更新器后
  // 现存代码不再读写，此前装过的用户数据目录里仍会遗留，属死缓存不进备份。
  assert.equal(excludedBy("update-cache.json", exclude), true, "update-cache.json 必须被命中——ADR-0008：旧版自更新缓存已退役，遗留死缓存不进备份");
  // state.json.bak / state.json.bak-debug：人或调试 agent 留下的手工备份件，
  // 不属于插件的数据模型，按形态整体排除（*.bak / *.bak-*）。
  assert.equal(excludedBy("state.json.bak", exclude), true, "state.json.bak 必须被 *.bak 命中——手工备份件不属于数据模型，不进备份");
  assert.equal(excludedBy("state.json.bak-debug", exclude), true, "state.json.bak-debug 必须被 *.bak-* 命中——手工备份件不属于数据模型，不进备份");
});

test("dsh-data-dirs validateManifest（strict）对现役声明全文通过", () => {
  const result = validateManifest(pkg, { strict: true });
  assert.equal(
    result.ok,
    true,
    `协议官方校验器判声明无效（protocolVersion=${result.protocolVersion}, areas=${result.areas}），逐条诊断:\n` +
      result.diagnostics.map((d) => `[${d.severity}] ${d.path || "(package)"}: ${d.message}`).join("\n"),
  );
  // ok 只由 errors 决定（node_modules/dsh-data-dirs/src/validator.mjs: `ok: errors.length === 0`）；
  // strict 的语义是追加「凭据类 exclude 建议」warning，warning 不改变 ok（CLI --strict 才计入退出码）。
  // 现役声明 exclude 无 credential/token/key/pem 模式，strict 下会有 missing-sensitive-exclude
  // 建议性 warning——是否补这类 exclude 属声明语义变更，不在本守卫职责内，故只钉 errors 为空。
  assert.deepEqual(result.errors, [], "errors 必须为空数组");
});

test("反向自检：内存改坏 path 后 validateManifest 必须判无效（守卫真的会咬人）", () => {
  const bad = structuredClone(pkg);
  bad.dsh.dataDirs[0].path = "../escape";
  const result = validateManifest(bad, { strict: true });
  assert.equal(
    result.ok,
    false,
    "path 改成 '../escape' 后 ok 仍为 true——外部校验未咬人，此守卫失效",
  );
  assert.equal(result.errors[0]?.code, "invalid-path",
    `应报 invalid-path，实得: ${JSON.stringify(result.errors)}`);
});
