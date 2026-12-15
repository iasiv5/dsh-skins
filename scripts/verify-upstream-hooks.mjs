#!/usr/bin/env node
/**
 * Upstream-hooks guard (ADR-0006): the hooks dsh-skins decorations pin against
 * upstream build artifacts must still exist in the installed DSH runtime.
 *
 * Why: css-modules hash classes drift on every upstream rebuild (0.1.2-rc.1
 * rebuilt .gdEzaW_bubble away and moved the MessageItem styles from the
 * conversation package to chat), and nothing else in `pnpm run check`
 * observes the real runtime — bundle-guard is a wallpaper size gate,
 * smoke-test runs against DOM stubs. This script is the missing tripwire:
 * hook drift fails `check` at upgrade time instead of being discovered by
 * eye weeks later.
 *
 * Manifest — the bubble hashes/containers below are imported from the single
 * source src/client/skins/decoration.js (BUBBLE_HOOKS, ADR-0016): guard and
 * skins consume the same object, so a hash re-derivation is a one-file edit
 * (the ADR-0011 Q3 "keep in sync" comment discipline is retired by
 * construction). Overlay selectors live in src/client/skins/frost-family.js
 * (ADR-0012):
 *   1. exact-hash   BUBBLE_HOOKS.chat.exact alive in dsh-client-ui-chat when
 *                   non-null (union branch 1; ADR-0006). null = retired: since
 *                   0.2.2-rc.1 the user bubble lives in the shared
 *                   dsh-web-frontend UserMessageBubble primitive whose
 *                   css-modules hash churns per build — chat is then
 *                   structural-only and a dead hash only WARNs
 *   2. structural   the chat structural premise (HARD): the module owns
 *                   exactly one *_bubble class (classic shape) OR references
 *                   the UserMessageBubble primitive with no local bubble class
 *                   (0.2.2-rc.1+ shape), and the container class
 *                   (BUBBLE_HOOKS.chat.container) still exists
 *   2b. goal        the goal-panel bubble hook: BUBBLE_HOOKS.goal.exact hash
 *                   and a *_stack container class (ADR-0006 v1.0.4 amendment)
 *   3. whitelist    the page-wide *_bubble inventory (lib/*.js PLUS the
 *                   dsh-web-frontend dist assets, web strict mode) stays
 *                   within: the manifest hashes, the reviewed ROF66W_bubble /
 *                   ROF66W_bubbleWidth reply-bubble pair, the chat module's
 *                   own premise-checked tokens, and frontend dist tokens
 *                   role-classified from the dist CSS (position:fixed =
 *                   portal tooltip, geometrically unable to match the
 *                   userStack child selector; non-fixed = the message-bubble
 *                   family, at least one must exist or the structural branch
 *                   would match nothing — HARD). A new unclassified _bubble
 *                   class forces a re-review instead of silently widening
 *                   the selector
 *   4. dark hook    body[data-ds-dark-theme] is still shipped by the theme
 *                   package (every dark variant rule keys off it)
 *   5. service API  the client/host service methods this plugin consumes are
 *                   still exported by the corresponding runtime packages:
 *                   theme.overrideTokens, locale.register/translate,
 *                   slots.inject/register, connection.isLoopback,
 *                   webServer.register, webRuntime.trustedHosts
 *   6. overlay CSS  the v2 overlay-frost structural hooks (ADR-0007; 0.3.0
 *                   re-derivation 2026-12-15 — the dockkit float/pane styles
 *                   moved out of the frontend dist into
 *                   dsh-client-ui-dockkit's inline CSS and the css-modules
 *                   shape flipped from _<local>_<hash>_<n> to <HASH>_<local>):
 *                   the dockkit float-shell anchor (data-dockkit-float,
 *                   rendered on the shell element next to its class) and the
 *                   pane anchor (data-dockkit-pane), the host dialog primitive
 *                   in dsh-client-ui-primitives (its Modal renders
 *                   role="dialog"+aria-modal, the premise of the v1 hook — the
 *                   v2 [class*="_dialog_"] class hook is RETIRED: a bare
 *                   [class*="_dialog"] would newly match the dialogBody/
 *                   dialogButton prefix family), the _float* local-name
 *                   whitelist scanned from dockkit's inline CSS, and the
 *                   --dsw-mask-blur / --dsw-menu-backdrop-filter token
 *                   definitions (ADR-0007)
 *   7. shell frame  the Windows-Desktop single-paint alignment (ADR-0009)
 *                   pins the AppFrame structural local names in
 *                   dsh-client-ui-layout: _frame / _sidebarCol class
 *                   selectors, the public data-windows-titlebar marker, the
 *                   published --dsh-windows-content-radius variable, and a
 *                   page-wide inventory that fails when any OTHER package
 *                   ships a *_frame / *_sidebarCol class selector (a new
 *                   false-positive surface for the ADR-0009 selectors)
 *   8. font defaults the :root default stacks for text/code still match
 *                   HOST_DEFAULT_TEXT/CODE verbatim (ADR-0025: skins emit the
 *                   default layer, not the alias; a drift means re-copy the
 *                   constants from the runtime theme package)
 *
 *   9. sidebar fade  the Web session list's bottom veil span structural
 *                    local name `*_scrollFade` still exists in
 *                    dsh-client-ui-sidebar (2026-11-12 seam fix: dsh-skins
 *                    neutralizes [class*="_scrollFade"] while a translucent
 *                    skin owns the sidebar; a rename means re-derive).
 *                    Pre-veil runtimes (sidebar build <=0.2.2-rc.1) skip the
 *                    check — the neutralizer is inert there, nothing to pin.
 *   10. text floor   the composer editor's stable data attributes
 *                    (`data-composer-input` editor, `data-composer-placeholder`
 *                    placeholder glyph sibling) still exist in
 *                    dsh-client-ui-conversation — the ADR-0027 textfloor
 *                    targeted color rules key off them (B2 终版：glyph 色走
 *                    textfloor 定点规则，caption 全局 token 不动；初版
 *                    caption 覆写/伪元素锚经 B1/B2 勘误作废); a drift means
 *                    re-derive the targeted selectors (hero anchor provisional,
 *                    re-pinned at装机定面).
 * Runtime resolution: $DSH_RUNTIME_ROOT, else ~/.local/share/dsh-runtime.
 * Two layouts are understood: the pnpm store (`node_modules/.pnpm/
 * @deepseek-ai+dsh-*@…`) and the direct desktop-asar form
 * (`node_modules/@deepseek-ai/dsh-*` — point $DSH_RUNTIME_ROOT at an
 * extracted asar's dsh/ directory).
 *
 * Verdicts are machine-distinguishable (ADR-0011) — callers grep stable
 * tokens instead of trusting exit codes that conflate "verified" with
 * "nothing was checked":
 *   upstream-hooks: VERIFIED <mode> — …   runtime present, manifest alive
 *   upstream-hooks: SKIPPED <reason)      no runtime under the root; exit 0
 *                                          (absence is not a code defect;
 *                                          CI provisions a pinned runtime
 *                                          instead — ADR-0011)
 *   upstream-hooks: FAILED (<n> problems) runtime present but drifted; exit 1
 *
 * Judging modes: the pnpm store is the WEB runtime the ADR-0006 exact hashes
 * were derived from → strict mode (hashes are hard requirements). The direct
 * asar layout is the desktop app's OWN frontend build — its css-modules
 * hashes differ per release, so it runs structural mode (single-bubble
 * inventories + container classes must hold; exact hashes are reported, not
 * required; the page-wide bubble whitelist is the runtime's own observed
 * families). The ADR-0007/0009 shell/overlay hooks are structural local
 * names in both modes and are judged identically.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { BUBBLE_HOOKS } from "../src/client/skins/decoration.js";
import { HOST_DEFAULT_CODE, HOST_DEFAULT_TEXT } from "../src/client/skins/define-skin.js";

const YELLOW = process.stderr.isTTY ? "\x1b[33m" : "";
const RED = process.stderr.isTTY ? "\x1b[31m" : "";
const RESET = process.stderr.isTTY ? "\x1b[0m" : "";

// BUBBLE_HOOKS values are interpolated into RegExp patterns below; escape
// metacharacters so a future container/local-name value (re-derivation is the
// routine maintenance of that object) can never silently change matching
// semantics (visual-reviewer R1-V1, ADR-0016).
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const runtimeRoot = process.env.DSH_RUNTIME_ROOT || join(homedir(), ".local/share/dsh-runtime");
const pnpmDir = join(runtimeRoot, "node_modules/.pnpm");
const directDir = join(runtimeRoot, "node_modules/@deepseek-ai");

if (!existsSync(pnpmDir) && !existsSync(directDir)) {
	console.error(`${YELLOW}upstream-hooks: SKIPPED (no DSH runtime at ${runtimeRoot}; set DSH_RUNTIME_ROOT to override)${RESET}`);
	process.exit(0);
}

// Collect lib/*.js of every installed @deepseek-ai package, keyed by package
// name (pnpm dir "@deepseek-ai+dsh-client-ui-chat@0.1.2-rc.1_..." →
// node_modules/@deepseek-ai/dsh-client-ui-chat/lib, or the direct asar form
// node_modules/@deepseek-ai/dsh-client-ui-chat/lib).
const packages = new Map(); // name -> [file paths]
const addPackage = (pkg, libDir) => {
	if (!existsSync(libDir)) return;
	const files = readdirSync(libDir).filter((f) => f.endsWith(".js")).map((f) => join(libDir, f));
	if (files.length === 0) return;
	if (!packages.has(pkg)) packages.set(pkg, []);
	packages.get(pkg).push(...files);
};
if (existsSync(pnpmDir)) {
	for (const entry of readdirSync(pnpmDir)) {
		if (!entry.startsWith("@deepseek-ai+dsh-")) continue;
		const pkg = entry.slice("@deepseek-ai+".length, entry.indexOf("@", entry.indexOf("+")));
		addPackage(pkg, join(pnpmDir, entry, "node_modules/@deepseek-ai", pkg, "lib"));
	}
} else {
	for (const entry of readdirSync(directDir)) {
		if (!entry.startsWith("dsh-")) continue;
		addPackage(entry, join(directDir, entry, "lib"));
	}
}

const readAll = (pkg) => (packages.get(pkg) ?? []).map((f) => readFileSync(f, "utf8")).join("\n");
// Underscore-led css-modules names (_bubble_<hash>_<n>) are first-class in the
// frontend dist; the lookbehind keeps the runtime-internal "__bubble" marker
// (a string-concat tag, not a DOM class) out of the inventory.
const BUBBLE_TOKEN = /(?<!_)[A-Za-z0-9]*_bubble[A-Za-z0-9_]*/g;
const problems = [];

// Judging mode. The ADR-0006 exact hashes were derived from the WEB runtime
// (pnpm store). The desktop app bundles its own frontend build whose
// css-modules hashes differ per release (2026-10-11 audit of the 0.2.0-rc.2
// desktop asar: chat=cJsG2q_bubble, goal=ja1rG_bubble — the exact-hash branch
// never matched there; the structural branch carries the desktop). So: pnpm
// store → strict mode (hashes are hard requirements); direct asar layout →
// structural mode (single-bubble inventories + containers, observed hashes
// reported, never required).
const directAsarLayout = !existsSync(pnpmDir);

// --- manifest checks -------------------------------------------------------
const chat = readAll("dsh-client-ui-chat");
const chatBubbles = [...new Set(chat.match(BUBBLE_TOKEN) ?? [])];
const warn = (message) => console.error(`${YELLOW}upstream-hooks: WARN ${message}${RESET}`);
if (chat === "") {
	problems.push("dsh-client-ui-chat is not installed under the runtime — the DOM-hook manifest cannot be evaluated (layout change?)");
} else {
	// 1. exact-hash branch (strict/web mode only). chat.exact === null means
	//    retired — see the manifest header; the structural premise below is
	//    then chat's only hook and stays HARD (ADR-0006 2026-11-05 amendment).
	if (!directAsarLayout) {
		if (BUBBLE_HOOKS.chat.exact !== null && !chat.includes(BUBBLE_HOOKS.chat.exact)) {
			warn(`exact-hash branch dead: "${BUBBLE_HOOKS.chat.exact}" no longer in dsh-client-ui-chat — the structural branch carries the decoration; re-derive or retire the hash in BUBBLE_HOOKS (ADR-0006/0016)`);
		}
		const classicShape = chatBubbles.length === 1;
		const primitiveShape = chatBubbles.length === 0 && chat.includes("UserMessageBubble");
		if (!classicShape && !primitiveShape) {
			problems.push(`chat structural premise broken: module *_bubble inventory is [${chatBubbles.join(", ")}] and no UserMessageBubble primitive reference — neither the classic single-bubble shape nor the 0.2.2-rc.1 primitive shape holds; re-derive the ADR-0006 structural hook`);
		}
	} else {
		// structural mode (desktop asar): the fallback branch must stand alone.
		console.error(`${YELLOW}upstream-hooks: desktop build bubble hashes [${chatBubbles.join(", ")}] — exact-hash branch not expected to match here (ADR-0006)${RESET}`);
		if (chatBubbles.length !== 1) {
			problems.push(`chat module *_bubble inventory is [${chatBubbles.join(", ")}], expected exactly one — the structural branch's "the only _bubble under ${BUBBLE_HOOKS.chat.container} is the user bubble" premise needs re-review (ADR-0006)`);
		}
	}
	// 2. structural-branch preconditions (both modes)
	if (!new RegExp(`[A-Za-z0-9]*${escapeRegExp(BUBBLE_HOOKS.chat.container)}`).test(chat)) {
		problems.push(`structural branch dead: no *${BUBBLE_HOOKS.chat.container}* class in dsh-client-ui-chat — the "${BUBBLE_HOOKS.chat.container} > bubble" DOM shape changed (ADR-0006)`);
	}
}

// 2b. goal-panel bubble hook (ADR-0006 v1.0.4 amendment)
const goal = readAll("dsh-client-ui-goal");
if (goal === "") {
	problems.push("dsh-client-ui-goal is not installed under the runtime — the goal-bubble hook manifest cannot be evaluated (layout change?)");
} else {
	const goalBubbles = [...new Set(goal.match(BUBBLE_TOKEN) ?? [])];
	if (!directAsarLayout) {
		if (!goal.includes(BUBBLE_HOOKS.goal.exact)) {
			problems.push(`goal exact-hash branch dead: "${BUBBLE_HOOKS.goal.exact}" no longer in dsh-client-ui-goal — re-derive the hash and update BUBBLE_HOOKS in src/client/skins/decoration.js (ADR-0006 amendment/0016)`);
		}
	} else {
		if (goalBubbles.length !== 1) {
			problems.push(`goal module *_bubble inventory is [${goalBubbles.join(", ")}], expected exactly one — the "stack > bubble" structural premise needs re-review (ADR-0006 amendment)`);
		}
	}
	if (!new RegExp(`[A-Za-z0-9]*${escapeRegExp(BUBBLE_HOOKS.goal.container)}`).test(goal)) {
		problems.push(`goal structural branch dead: no *${BUBBLE_HOOKS.goal.container} container class in dsh-client-ui-goal — the "stack > bubble" DOM shape changed (ADR-0006 amendment)`);
	}
}

// 3. page-wide *_bubble whitelist + frontend-dist role model (web strict)
// ROF66W_bubble (0.2.0-rc.2 audit): user-questions QuestionReplyView reply
// bubble — themed via --dsw-specific-bubble, its container local name is
// `_row`, so the chat structural sweep can never match it. ROF66W_bubbleWidth
// (0.2.2-rc.1 audit) is the same view's width modifier.
// The chat module's OWN bubble tokens are premise-checked above (exactly-one
// classic shape or the primitive shape) and are not re-judged here — the
// module cannot grow a second bubble without that premise going red first.
// The dsh-web-frontend dist owns the shared primitives; its css-modules
// hashes churn per build, so dist tokens are classified by ROLE from the
// dist CSS: position:fixed bubbles are tooltips (portal-mounted — they can
// never be a [class*="userStack"] child); non-fixed ones are the message-
// bubble family and at least one must exist or the structural branch would
// match nothing (HARD). Structural mode (desktop asar) keeps the runtime's
// OWN observed chat/goal/reply families and skips the dist role model.
const BUBBLE_WHITELIST = new Set(
	[BUBBLE_HOOKS.chat.exact, BUBBLE_HOOKS.goal.exact, "ROF66W_bubble", "ROF66W_bubbleWidth"].filter(Boolean),
);
const foundBubbles = new Map(); // token -> Set<pkg>
for (const [pkg, files] of packages) {
	for (const file of files) {
		for (const token of readFileSync(file, "utf8").match(BUBBLE_TOKEN) ?? []) {
			if (!foundBubbles.has(token)) foundBubbles.set(token, new Set());
			foundBubbles.get(token).add(pkg);
		}
	}
}
// 0.3.0 re-derivation (audit #1/#2/#3): the shared primitives
// (UserMessageBubble, Tooltip) moved out of the frontend dist into the
// standalone dsh-client-ui-primitives package — its inline CSS is under the
// same role model (position:fixed = portal tooltip; non-fixed = the
// message-bubble family). ve6bba_bubble (UserMessageBubble) is the live
// structural matcher on 0.3.0; GmDIwq_bubble (Tooltip, position:fixed) is
// geometrically unable to match the userStack child selector.
const primitivesText = readAll("dsh-client-ui-primitives");
const primitivesBubbleTokens = [...new Set(primitivesText.match(BUBBLE_TOKEN) ?? [])];
const primitivesIsTooltip = (token) =>
	primitivesText !== "" && new RegExp(`\\.${escapeRegExp(token)}\\{[^}]*position:fixed`).test(primitivesText);
const frontendMessageBubbles = [];
const frontendTooltipBubbles = [];
if (!directAsarLayout) {
	const distDir = (() => {
		if (existsSync(pnpmDir)) {
			const entry = readdirSync(pnpmDir).find((e) => e.startsWith("@deepseek-ai+dsh-web-frontend@"));
			return entry ? join(pnpmDir, entry, "node_modules/@deepseek-ai/dsh-web-frontend/dist/assets") : null;
		}
		const direct = join(directDir, "dsh-web-frontend/dist/assets");
		return existsSync(direct) ? direct : null;
	})();
	if (distDir) {
		const distTokens = [];
		for (const file of readdirSync(distDir).filter((f) => f.endsWith(".js"))) {
			for (const token of readFileSync(join(distDir, file), "utf8").match(BUBBLE_TOKEN) ?? []) {
				if (!foundBubbles.has(token)) foundBubbles.set(token, new Set());
				foundBubbles.get(token).add("dsh-web-frontend(dist)");
				if (!distTokens.includes(token)) distTokens.push(token);
			}
		}
		const distCss = readdirSync(distDir).filter((f) => f.endsWith(".css"))
			.map((f) => readFileSync(join(distDir, f), "utf8")).join("\n");
		const isTooltip = (token) => new RegExp(`\\.${escapeRegExp(token)}\\{[^}]*position:fixed`).test(distCss);
		for (const token of distTokens) (isTooltip(token) ? frontendTooltipBubbles : frontendMessageBubbles).push(token);
	}
	// primitives package inline CSS joins the same role model (0.3.0: the
	// message bubbles live here, not in the dist) — presence in these two
	// arrays is what both the page-wide whitelist and the live-matcher HARD
	// check below consume.
	for (const token of primitivesBubbleTokens) {
		(primitivesIsTooltip(token) ? frontendTooltipBubbles : frontendMessageBubbles).push(token);
	}
}
if (directAsarLayout) {
	// Structural mode: the runtime's own chat/goal families plus the reviewed
	// user-questions reply bubble (web pin ROF66W_bubble; desktop builds ship
	// the same module under a per-build hash, e.g. v1fjQa_bubble) — its
	// container local name `_row` keeps it out of both structural sweeps.
	const structuralBubbles = new Set([
		...(chat.match(BUBBLE_TOKEN) ?? []),
		...(goal.match(BUBBLE_TOKEN) ?? []),
		...(readAll("dsh-client-ui-user-questions").match(BUBBLE_TOKEN) ?? []),
		// 0.3.0: the shared primitives (UserMessageBubble/Tooltip) are the
		// runtime's own bubble families too — role-classified on web above,
		// recognized here so the standalone primitives package doesn't read as
		// a new false-positive surface on the desktop layout.
		...primitivesBubbleTokens,
	]);
	for (const [token, pkgs] of foundBubbles) {
		if (!structuralBubbles.has(token)) {
			problems.push(`new *_bubble class ${token} in ${[...pkgs].join(", ")} — new false-positive surface for [class*="_bubble"], re-review the ADR-0006 selectors`);
		}
	}
} else {
	const chatModuleTokens = new Set(chatBubbles);
	for (const [token, pkgs] of foundBubbles) {
		if (BUBBLE_WHITELIST.has(token)) continue;
		if (frontendTooltipBubbles.includes(token)) continue; // role-reviewed: portal tooltip, never a userStack child
		if (frontendMessageBubbles.includes(token)) continue; // role-reviewed: the message-bubble family — the structural branch's live matcher (presence is HARD-checked below)
		if (chatModuleTokens.has(token)) continue; // the chat module's own hook — premise-checked above
		problems.push(`new *_bubble class ${token} in ${[...pkgs].join(", ")} — new false-positive surface for [class*="_bubble"], re-review the ADR-0006 selectors`);
	}
	for (const token of BUBBLE_WHITELIST) {
		if (!foundBubbles.has(token)) {
			warn(`whitelisted bubble class ${token} vanished from the runtime — update the ADR-0006 manifest`);
		}
	}
	// The structural branch must have a live matcher (HARD): the chat module's
	// classic single bubble or a frontend message-family class.
	const classicHookAlive = chatBubbles.length === 1;
	const primitiveHookAlive = frontendMessageBubbles.length > 0;
	if (!classicHookAlive && !primitiveHookAlive) {
		problems.push("no user-bubble hook alive: the chat module has no single *_bubble class and the frontend dist ships no non-tooltip one — the structural branch would match nothing (ADR-0006)");
	}
}

// 4. dark-mode attribute hook
const theme = readAll("dsh-client-ui-theme");
if (theme === "") {
	problems.push("dsh-client-ui-theme is not installed — the dark-hook check cannot be evaluated (layout change?)");
} else if (!theme.includes("data-ds-dark-theme")) {
	problems.push('dark hook dead: "data-ds-dark-theme" no longer shipped by dsh-client-ui-theme — every [data-ds-dark-theme] rule in src/client/skins/* is orphaned');
}

// 5. service API anchors (2026-09-28 audit): methods skins calls on injected
// services. Scoped per package so generic names ("register") stay meaningful;
// a missing anchor means that injected-service call site will throw at runtime.
// slots.inject / slots.register is NOT anchored here: the ui-slots module's
// packaging has swung between layouts (standalone store package → compiled
// into the dsh-web-frontend bundle at 0.2.1-rc.2 → standalone package again
// at 0.3.0, ADR-0011 附录 P1 + the 2026-12-15 re-derivation). Its existence is
// anchored at PACKAGE level in section 6e below (package installed +
// entries/inject/register implementation anchors in its lib) — a form that
// survives both layouts.
const SERVICE_API_ANCHORS = [
	["dsh-client-ui-theme", ["overrideTokens"], "theme.overrideTokens"],
	["dsh-client-locale", ["register", "translate"], "locale.register / locale.translate"],
	["dsh-client-connection", ["isLoopback"], "connection.isLoopback"],
	["dsh-host-webserver", ["register"], "webServer.register"],
	["dsh-web-app", ["trustedHosts"], "webRuntime.trustedHosts"],
];
for (const [pkg, anchors, label] of SERVICE_API_ANCHORS) {
	const source = readAll(pkg);
	if (source === "") {
		problems.push(`${pkg} is not installed under the runtime — the service-API anchor for ${label} cannot be evaluated`);
		continue;
	}
	for (const anchor of anchors) {
		if (!source.includes(anchor)) {
			problems.push(`service API drift: ${label} — "${anchor}" no longer found in ${pkg}; the skins call site will fail at runtime`);
		}
	}
}

// 8. font default stacks (ADR-0025): skins emit the default-layer tokens
// (--dsh-font-family-{text,code}-default), never the resolved aliases — an
// alias override sits ABOVE the host's user-font-preference hook chain
// (--dsh-font-family-text/code) and silently kills user font settings.
// Needle = bare token-name prefix, NOT ":root{…": in rc.5's base_css_default
// the code-default declaration is preceded by ";" (review probe R-5).
// HOST_DEFAULT_* hold raw stacks; the theme package's base_css_default ships
// them either as a JS string literal with backslash-escaped quotes (older
// builds) or as a backtick template literal with raw quotes (0.2.2-rc.2
// esbuild output-shape change — values byte-identical, 2026-11-12 probe).
// Accept both byte shapes; only a genuine value drift fails.
const escCssLiteral = (value) => value.replaceAll('"', '\\"');
const FONT_DEFAULT_ANCHORS = [
	["dsh-client-ui-theme", [
		["--dsh-font-family-text-default:", HOST_DEFAULT_TEXT],
		["--dsh-font-family-code-default:", HOST_DEFAULT_CODE],
	], "font default stacks (ADR-0025)"],
];
for (const [pkg, anchors, label] of FONT_DEFAULT_ANCHORS) {
	const source = readAll(pkg);
	if (source === "") {
		problems.push(`${pkg} is not installed under the runtime — the font-default anchor for ${label} cannot be evaluated`);
		continue;
	}
	for (const [prop, stack] of anchors) {
		const escaped = `${prop}${escCssLiteral(stack)}`;
		const raw = `${prop}${stack}`;
		if (!source.includes(escaped) && !source.includes(raw)) {
			problems.push(`font default stack drift: ${label} — host default stack changed; re-copy HOST_DEFAULT_* from the runtime theme package (ADR-0025)`);
		}
	}
}

// 6. frontend dist CSS hooks (ADR-0007): the v2 overlay-frost union pins
// structural local names that live in the web-frontend stylesheet, not in
// lib/*.js — resolved from the dsh-web-frontend package's dist/assets.
let frontendChecked = false;
let textFloorChecked = false;
let textFloorAlive = true;
const frontendDir = (() => {
	if (existsSync(pnpmDir)) {
		const entry = readdirSync(pnpmDir).find((e) => e.startsWith("@deepseek-ai+dsh-web-frontend@"));
		if (!entry) return null;
		return join(pnpmDir, entry, "node_modules/@deepseek-ai/dsh-web-frontend/dist/assets");
	}
	const direct = join(directDir, "dsh-web-frontend/dist/assets");
	return existsSync(direct) ? direct : null;
})();
if (!frontendDir || !existsSync(frontendDir)) {
	console.error(`upstream-hooks: frontend dist not found under the runtime — the bubble dist role model + mask/menu token + text-floor checks skipped (dockkit/primitives/slots anchors below are package-level and still judged)`);
} else {
	frontendChecked = true;
	const css = readdirSync(frontendDir)
		.filter((f) => f.endsWith(".css"))
		.map((f) => readFileSync(join(frontendDir, f), "utf8"))
		.join("\n");
	// 6a/6a-2/6b/6c moved out of this block (2026-12-15 re-derivation): 0.3.0
	// moved the dockkit float/pane styles into dsh-client-ui-dockkit and the
	// host dialog primitive into dsh-client-ui-primitives, and the css-modules
	// shape flipped to <HASH>_<local> — the checks now pin package-level
	// anchors (see below), judged identically in both layouts.
	// 6d. the two self-frost tokens the skins rely on without overriding are
	// defined by the theme client, not the frontend stylesheet
	const themeCss = readAll("dsh-client-ui-theme");
	for (const token of ["--dsw-mask-blur", "--dsw-menu-backdrop-filter"]) {
		if (!themeCss.includes(`${token}:`)) {
			problems.push(`overlay token dead: "${token}" no longer defined by dsh-client-ui-theme — mask/menu self-frost assumptions broke (ADR-0007)`);
		}
	}
	// 6e moved out of this block (2026-12-15 re-derivation): the ui-slots
	// module reverted to a standalone store package at 0.3.0 — its existence
	// is anchored at package level (see below), not against this dist.
	// 10. text floor anchors (ADR-0027): the composer editor's stable data
	// attributes are the only non-hash hooks the textfloor staticCss segment
	// keys off (placeholder glyph color/opacity + solid-face border via
	// [data-composer-input="true"]). They ship in dsh-client-ui-conversation
	// (live-verified 2026-11-14). A drift means re-derive the textfloor
	// selectors; the hero anchor (pXSMma_titleGroup) is provisional and is
	// re-pinned at装机定面 (Task 11), not pinned here against hashes.
	const conversation = readAll("dsh-client-ui-conversation");
	for (const attr of ["data-composer-input", "data-composer-placeholder"]) {
		if (!conversation.includes(attr)) {
			textFloorAlive = false;
			problems.push(`text-floor hook dead: "${attr}" no longer in dsh-client-ui-conversation — the composer editor/placeholder-glyph attr drifted, re-derive the ADR-0027 caption-token channel`);
		}
	}
	textFloorChecked = frontendChecked;
}

// 6a/6a-2/6c. dockkit float/pane anchors + _float* whitelist (ADR-0007/0009;
// 2026-12-15 re-derivation, audit #4/#5/#7–#12): 0.3.0 moved the dockkit
// float/pane styles out of the frontend dist into dsh-client-ui-dockkit's
// inline CSS and flipped the css-modules shape from _<local>_<hash>_<n> to
// <HASH>_<local>, where the float-family distinction died (RifKSG_floatBody/
// _floatTitle contain "_float" — the old trailing-underscore trick is gone).
// The skins re-pinned the float/pane hooks to the dockkit data attributes
// (the shell renders "data-dockkit-float": paneId next to its class; the
// docked pane renders "data-dockkit-pane": pane.id — lib evidence
// 2026-12-15). Package-level checks, judged in both layouts.
const dockkit = readAll("dsh-client-ui-dockkit");
if (dockkit === "") {
	problems.push("dsh-client-ui-dockkit is not installed under the runtime — the ADR-0007 float / ADR-0009 pane anchors cannot be evaluated (layout change?)");
} else {
	// 6a. the float-shell anchor (v2 selector a, now [data-dockkit-float]).
	// Quoted-colon needle: the exact object key, so the longer chrome keys
	// (data-dockkit-float-active/-close/-grip/-title/-resize) can never
	// satisfy it — the same exactness the CSS attribute selector has (it
	// matches the exact attribute NAME only, never a name prefix).
	if (!dockkit.includes('"data-dockkit-float":')) {
		problems.push('overlay hook dead: "data-dockkit-float" no longer rendered by dsh-client-ui-dockkit — the float-shell anchor drifted, re-derive the ADR-0007 v2 float hook (now [data-dockkit-float])');
	}
	// 6a-2. the pane anchor (ADR-0009 v7, now [data-dockkit-pane]): the
	// fullscreen right panel hosts a selected docked pane — ADR-0020's
	// dockPane rule already keys on this very attribute.
	if (!dockkit.includes('"data-dockkit-pane":')) {
		problems.push('overlay hook dead: "data-dockkit-pane" no longer rendered by dsh-client-ui-dockkit — the dockkit pane anchor drifted, re-derive the ADR-0009 v7 pane rule (now [data-dockkit-pane])');
	}
	// 6c. _float* local-name whitelist, scanned from dockkit's inline CSS in
	// the <HASH>_<local> shape. The float hook no longer keys on these class
	// names (it keys on the data attribute), but a renamed or new float-family
	// local still signals a dockkit DOM restructure this re-derivation did
	// not review.
	const FLOAT_WHITELIST = new Set(["float", "floatBody", "floatHeader", "floatResize", "floatTitle", "floatingCell"]);
	const foundFloats = new Set([...dockkit.matchAll(/\.[A-Za-z0-9_]*_(float[A-Za-z0-9]*)[{,:\[.]/g)].map((m) => m[1]));
	for (const token of foundFloats) {
		if (!FLOAT_WHITELIST.has(token)) {
			problems.push(`new *_float* class _${token} in dsh-client-ui-dockkit — new float-family surface, re-review the ADR-0007 float anchor (2026-12-15 re-derivation)`);
		}
	}
	for (const token of FLOAT_WHITELIST) {
		if (!foundFloats.has(token)) {
			problems.push(`whitelisted float class _${token} vanished from dsh-client-ui-dockkit — update FLOAT_WHITELIST (ADR-0007 manifest)`);
		}
	}
}
// 6b. the host dialog face (v2 selector b RETIRED, audit #6): the dialog
// primitives live in dsh-client-ui-primitives and their class shape flipped
// to <HASH>_<local> (`_7dXmda_dialog`), where a bare [class*="_dialog"] would
// NEWLY match the dialogBody (dsh-client-ui-plugin-market) / dialogButton
// (dsh-client-ui-settings-account) prefix family — the ADR-0009 "_frame"
// lesson. The hook's 0.2.x premise (host dialog classes render without role)
// is gone: 0.3.0 dialogs uniformly render through the primitives Modal, whose
// shell carries role="dialog" + aria-modal="true" (e.g. the directory-picker
// Modal className evidence), so the v1 role/aria hook and the v1.5.26
// non-modal role hook cover the whole face. Pin the primitive and its
// semantics instead.
const primitivesLib = readAll("dsh-client-ui-primitives");
if (primitivesLib === "") {
	problems.push("dsh-client-ui-primitives is not installed under the runtime — the ADR-0007 dialog face cannot be evaluated (layout change?)");
} else {
	if (!/\.[A-Za-z0-9_]+_dialog[{,:\[.]/.test(primitivesLib)) {
		problems.push('overlay hook dead: no .*_dialog class selector in dsh-client-ui-primitives — the host dialog primitive drifted and the v1 role/aria dialog hook lost its subject, re-review the ADR-0007 dialog face');
	}
	if (!primitivesLib.includes("aria-modal")) {
		problems.push('overlay hook dead: "aria-modal" no longer in dsh-client-ui-primitives — the Modal no longer carries its role/aria semantics and the v1 dialog hook premise broke, re-review the ADR-0007 dialog face');
	}
}
// 6e. slots service existence (ADR-0011 附录 P1; 2026-12-15 re-derivation,
// audit #13): the ui-slots module is back to a standalone store package
// (0.2.1-rc.2 had compiled it into the frontend bundle; 0.3.0 reverted —
// client packages resolve it via the ModuleLoader,
// require("@deepseek-ai/dsh-client-ui-slots/client")). The skins consume
// ctx.slots (runtime service name "slots" in the client inject), so the
// resolution premise is package-level: the package is installed and its
// entries/inject/register implementation anchors are in its lib. Generic
// names are scoped to this package (same discipline as section 5).
const slots = readAll("dsh-client-ui-slots");
if (slots === "") {
	problems.push("dsh-client-ui-slots is not installed under the runtime — the ctx.slots service would fail to resolve (ADR-0011 附录 P1, package-level anchor)");
} else {
	for (const anchor of ["entries", "inject", "register"]) {
		if (!slots.includes(anchor)) {
			problems.push(`service API drift: slots service — "${anchor}" no longer found in dsh-client-ui-slots; the skins ctx.slots call site will fail at runtime (ADR-0011 附录 P1)`);
		}
	}
}

// 7. shell-frame surface hooks (ADR-0009): the Windows-Desktop single-paint
// alignment pins structural css-modules local names shipped by
// dsh-client-ui-layout's AppFrame. Class-selector-shaped checks only, so JS
// identifiers can never trip them.
const layout = readAll("dsh-client-ui-layout");
if (layout === "") {
	problems.push("dsh-client-ui-layout is not installed under the runtime — the shell-frame hook manifest cannot be evaluated (layout change?)");
} else {
	if (!layout.includes("data-windows-titlebar")) {
		problems.push('shell-frame hook dead: "data-windows-titlebar" no longer in dsh-client-ui-layout — the public Desktop marker drifted (ADR-0009)');
	}
	for (const name of ["frame", "sidebarCol", "rightbarCol"]) {
		// Hashes may be underscore-led (`_2H3hWW_root`, 0.2.0-rc.2 desktop build).
		if (!new RegExp(`\\.[A-Za-z0-9_]+_${name}[{,:\\[.]`).test(layout)) {
			problems.push(`shell-frame hook dead: no .*_${name} class selector in dsh-client-ui-layout — the AppFrame local name drifted, re-derive the ADR-0009 selectors`);
		}
	}
	if (!layout.includes("--dsh-windows-content-radius")) {
		problems.push('shell-frame contract dead: "--dsh-windows-content-radius" no longer published by dsh-client-ui-layout — the 16px content-radius contract drifted (ADR-0009)');
	}
	if (!layout.includes("data-rightbar-col")) {
		problems.push('shell-frame hook dead: "data-rightbar-col" no longer in dsh-client-ui-layout — the right-panel solid-backdrop anchor drifted (ADR-0009 v6)');
	}
	if (!layout.includes("data-rightbar-fullscreen")) {
		problems.push('fullscreen hook dead: "data-rightbar-fullscreen" no longer in dsh-client-ui-layout — the fullscreen-state marker drifted, re-derive the ADR-0020 selectors');
	}
}
// ADR-0009 v2: the third neutralized paint lives on the ui-sidebar root
// (its own `.<hash>_root` paints --dsw-specific-sidebar-fill inside the
// column). DESKTOP-ASAR LAYOUT ONLY (ADR-0011 附录 P3): ADR-0009 rules are
// desktop chrome gated by html[data-windows-titlebar], and the 0.2.1-rc.2
// WEB build no longer ships any *_root class in ui-sidebar (the fill paint
// survives under a different local name) — asserting the desktop paint
// premise against the web store is a category error, same precedent as
// exact-hash being strict-mode-only. Desktop hand-runs still hard-check
// this; the pending desktop re-survey is recorded in ADR-0011 附录.
const sidebarPackage = readAll("dsh-client-ui-sidebar");
if (sidebarPackage === "") {
	problems.push("dsh-client-ui-sidebar is not installed under the runtime — the ADR-0009 v2 sidebar-root hook cannot be evaluated");
} else if (directAsarLayout && !/\.([A-Za-z0-9_]*)_root\{[^}]*background:var\(--dsw-specific-sidebar-fill\)/.test(sidebarPackage)) {
	problems.push('shell-frame hook dead: the sidebar root no longer paints --dsw-specific-sidebar-fill — re-derive the ADR-0009 v2 [class*="_sidebarCol"] > [class*="_root"] rule');
} else if (!directAsarLayout) {
	console.error(`${YELLOW}upstream-hooks: sidebar-root paint premise is desktop-only (ADR-0009 v2) — not judged against the web store (ADR-0011 附录 P3)${RESET}`);
}
// ADR-0020: the dockkit fullscreen panel root (cards carrier, full-window,
// self-gated by its own state attribute) is one of the two frost-base
// surfaces. Pin the marker against its owning package.
const sidebarRight = readAll("dsh-client-ui-sidebar-right");
if (sidebarRight === "") {
	problems.push("dsh-client-ui-sidebar-right is not installed under the runtime — the ADR-0020 dockkit fullscreen panel hook cannot be evaluated");
} else if (!sidebarRight.includes("data-sidebar-right-panel")) {
	problems.push('fullscreen hook dead: "data-sidebar-right-panel" no longer in dsh-client-ui-sidebar-right — the dockkit fullscreen panel marker drifted, re-derive the ADR-0020 selectors');
} else if (!sidebarRight.includes("data-dockkit-pane")) {
	problems.push('fullscreen hook dead: "data-dockkit-pane" no longer in dsh-client-ui-sidebar-right — the dockkit pane bleed-surface marker drifted, re-derive the ADR-0020 selectors');
} else if (!sidebarRight.includes("data-sidebar-right-open")) {
	problems.push('stale-fullscreen hook dead: "data-sidebar-right-open" no longer in dsh-client-ui-sidebar-right — the collapse gate marker drifted, re-derive the ADR-0021 amendment 四 selectors (provisional 2026-10-30, headless three-state probe)');
}
// ADR-0022 reading base: the plugin panel route container is keyed on the
// data-plugin-panel marker emitted by dsh-client-ui-plugin-manager (live DOM
// evidence 2026-10-30). Pin the marker against its owning package; container
// uniqueness is asserted at runtime by the repro gate.
const pluginManager = readAll("dsh-client-ui-plugin-manager");
if (pluginManager === "") {
	problems.push("dsh-client-ui-plugin-manager is not installed under the runtime — the ADR-0022 reading base hook cannot be evaluated");
} else if (!pluginManager.includes("data-plugin-panel")) {
	problems.push('reading-base hook dead: "data-plugin-panel" no longer in dsh-client-ui-plugin-manager — the plugin panel route marker drifted, re-derive the ADR-0022 selectors');
}

// 2026-11-12 sidebar seam fix: the Web session list ends in a 24px
// `*_scrollFade` veil gradient (transparent →
// var(--dsw-specific-sidebar-fill)); dsh-skins neutralizes
// [class*="_scrollFade"] while a translucent skin owns the sidebar. Pin the
// structural local name against its owning package — class-selector shape
// only, so JS identifiers can never trip it.
const sidebarFade = readAll("dsh-client-ui-sidebar");
if (sidebarFade === "") {
		problems.push("dsh-client-ui-sidebar is not installed under the runtime — the sidebar scroll-fade hook cannot be evaluated");
} else if (!sidebarFade.includes("scrollFade")) {
	// Pre-veil runtime: the veil span was introduced in 0.2.2-rc.2's sidebar
	// build; the CI-pinned runtime (0.2.2-rc.1, runtime-pin.json) ships none,
	// so the neutralizer CSS is inert there (nothing can match) and there is
	// no local name to pin. Hard-check resumes as soon as the runtime ships
	// the veil (live 0.2.2-rc.2 verified 2026-11-12).
	console.error(`${YELLOW}upstream-hooks: scroll-fade premise absent (pre-veil sidebar build, <=0.2.2-rc.1) — neutralizer inert, hook not judged${RESET}`);
	} else if (!new RegExp("\\.[A-Za-z0-9_-]+_scrollFade[{,:\\[.]").test(sidebarFade)) {
	problems.push('sidebar scroll-fade hook dead: no .*_scrollFade class selector in dsh-client-ui-sidebar — the veil span local name drifted, re-derive the scroll-fade neutralization selector');
}
// Page-wide inventory: [class*="_frame"] / [class*="_sidebarCol"] /
// [class*="_rightbarCol"] must only ever match the AppFrame pair. Any OTHER
// package shipping one of these class selectors is a new false-positive
// surface and forces a re-review instead of silently widening the selectors
// (rightbarCol's whitelist is layout-only — ADR-0020, impl-review P1).
const SHELL_LOCAL_NAMES = ["frame", "sidebarCol", "centerCol", "rightbarCol"];
const shellInventory = new Map(); // local name -> Set<pkg>
for (const name of SHELL_LOCAL_NAMES) {
	// [A-Za-z0-9_]+ — hashes may be underscore-led (see section 7 note above).
	const pattern = new RegExp(`\\.[A-Za-z0-9_]+_${name}[{,:\\[.]`);
	const found = new Set();
	for (const [pkg, files] of packages) {
		for (const file of files) {
			if (pattern.test(readFileSync(file, "utf8"))) found.add(pkg);
		}
	}
	shellInventory.set(name, found);
	// Reviewed false-positive surfaces (2026-10-11, 0.2.0-rc.2 desktop asar +
	// web runtime): five more packages ship their own `.<hash>_frame` panels.
	// They can never match the ADR-0009 selectors — rule 1 requires a DIRECT
	// [class*="_sidebarCol"] child (:has anchor), rule 2 targets only the
	// parent of a _sidebarCol, and _sidebarCol stays unique to the AppFrame
	// (its own inventory below). A package appearing here without a guard
	// entry is still a hard fail; entries record the reviewed set.
	// 2026-10-19 (ADR-0011 附录 P2): dsh-client-ui-attachment ships an
	// attachment tile/thumbnail `._frame` — no _sidebarCol child, it can
	// never match rule 1 or rule 2.
	// ADR-0020: rightbarCol is the layout AppFrame's own structural face — its
	// whitelist is the strictest (layout only). settings-shell ships no such
	// class and has no reviewed basis to shelter it, so it must not ride the
	// shared non-frame reviewed set (impl-review P1).
	const reviewed = name === "rightbarCol"
		? new Set(["dsh-client-ui-layout"])
		: name === "frame"
			? new Set([
				"dsh-client-ui-layout",
				"dsh-client-ui-chat",
				"dsh-client-ui-sidebar-browser",
				"dsh-client-ui-sidebar-documentpreview",
				"dsh-client-ui-subagent",
				"dsh-client-ui-user-questions",
				"dsh-client-ui-attachment",
				// 2026-12-15 rc.2 audit: ImagePreview tile/thumbnail `._frame`
				// (`pNSSLq_frame`) — no _sidebarCol child anywhere in the package,
				// can never match rule 1 or rule 2 (same precedent as attachment,
				// ADR-0011 附录 P2). Evidence: docs/reports/2026-12-15-rc2-upstream-drift-audit.md #14.
				"dsh-client-ui-primitives",
			])
			: new Set(["dsh-client-ui-layout", "dsh-client-ui-settings-shell"]);
	const unexpected = [...found].filter((pkg) => !reviewed.has(pkg));
	if (unexpected.length > 0) {
		// Memo (impl-review B3): a future structural face joining
		// SHELL_LOCAL_NAMES extends this parameterized pattern — its own
		// reviewed branch above and its own ADR reference here.
		const adr = name === "rightbarCol" ? "ADR-0020" : "ADR-0009";
		problems.push(`new *_${name} class selector in ${unexpected.join(", ")} — new false-positive surface for the ${adr} [class*="_${name}"] selectors, re-review them`);
	}
}

// --- report ----------------------------------------------------------------
if (problems.length > 0) {
	for (const problem of problems) console.error(`${RED}upstream-hooks: ${problem}${RESET}`);
	console.error(`${RED}upstream-hooks: FAILED (${problems.length} problem${problems.length === 1 ? "" : "s"})${RESET}`);
	process.exit(1);
}
const bubbles = [...foundBubbles.keys()].sort().join(", ");
const chatHookSummary = directAsarLayout
	? `single-bubble inventories + ${BUBBLE_HOOKS.chat.container} alive`
	: BUBBLE_HOOKS.chat.exact === null
		? `chat structural-only (${BUBBLE_HOOKS.chat.container} > ${BUBBLE_HOOKS.bubbleLocal}; exact hash retired 0.2.2-rc.1 — frontend primitives)`
		: `${BUBBLE_HOOKS.chat.exact} alive; chat *_bubble = [${chatBubbles.join(", ")}]`;
const frontendRoleSummary = frontendTooltipBubbles.length + frontendMessageBubbles.length > 0
	? `; frontend dist bubble roles: tooltip=[${frontendTooltipBubbles.join("|") || "none"}] message=[${frontendMessageBubbles.join("|") || "none"}]`
	: "";
const bubbleSummary = directAsarLayout
	? `desktop structural mode: ${chatHookSummary} + ${BUBBLE_HOOKS.goal.container} containers alive; page *_bubble = {${bubbles}}`
	: `${chatHookSummary}; goal ${BUBBLE_HOOKS.goal.exact} + ${BUBBLE_HOOKS.goal.container} alive${frontendRoleSummary}; page *_bubble = {${bubbles}}`;
const modeSummary = directAsarLayout ? "structural-mode (desktop asar layout)" : "strict-mode (pnpm store layout)";
const overlaySummary = frontendChecked
	? "overlay hooks alive (dockkit float/pane data-attr anchors + primitives dialog face + _float* whitelist + slots package anchor + mask/menu tokens)"
	: "overlay hooks PARTIALLY CHECKED (frontend dist absent: mask/menu tokens skipped; dockkit/primitives/slots anchors still judged)";
const sidebarRootSummary = directAsarLayout
	? "sidebar-root paint alive"
	: "sidebar-root paint NOT JUDGED (desktop-only premise, ADR-0011 附录 P3)";
const textFloorSummary = !frontendChecked
	? "text-floor anchors NOT CHECKED (frontend dist absent under the runtime)"
	: textFloorAlive
		? "text-floor anchors alive (data-composer-input/data-composer-placeholder @ dsh-client-ui-conversation)"
		: "text-floor anchors DEAD (see problems)";
console.log(`✓ upstream-hooks: VERIFIED ${modeSummary} — ${bubbleSummary}; dark attr alive; service-API anchors alive; ${overlaySummary}; shell-frame hooks alive (_frame/_sidebarCol/_rightbarCol/titlebar marker/content-radius/fullscreen marker); sidebar-fade hook alive (_scrollFade); ${textFloorSummary}; ${sidebarRootSummary} (${packages.size} @deepseek-ai packages scanned)`);
