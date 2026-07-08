import { accessSync, constants, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";

const PLUGIN_ID = "rss-connector";
const HOME = process.env.HOME || process.env.USERPROFILE || "";
const OPENCLAW_HOME = process.env.OPENCLAW_HOME || (HOME ? join(HOME, ".openclaw") : ".openclaw");
const DEFAULT_STATE_DIR = process.env.OPENCLAW_RSS_STATE_DIR || join(OPENCLAW_HOME, "state", PLUGIN_ID);

function pluginRoot() {
  return dirname(fileURLToPath(import.meta.url));
}

function packagedBin() {
  return join(pluginRoot(), "bin", "rss-connector");
}

function isExecutable(path) {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function readRoutesSummary(stateDir = DEFAULT_STATE_DIR) {
  const path = join(stateDir, "routes.json");
  if (!existsSync(path)) return { exists: false, path };
  try {
    const state = JSON.parse(readFileSync(path, "utf8"));
    return {
      exists: true,
      path,
      version: state.version,
      routeCount: state.routes && typeof state.routes === "object" ? Object.keys(state.routes).length : 0,
    };
  } catch (error) {
    return { exists: true, path, error: `${error.name}: ${error.message}` };
  }
}

function runBin(args) {
  const bin = packagedBin();
  const result = spawnSync(bin, args, {
    stdio: "inherit",
    env: {
      ...process.env,
      HOME: HOME || process.env.HOME || "",
      OPENCLAW_HOME,
      PATH: `/usr/local/node24/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/sbin:/usr/sbin:/sbin:${process.env.PATH || ""}`,
    },
  });
  if (typeof result.status === "number") {
    process.exitCode = result.status;
    return;
  }
  if (result.error) {
    console.error(`Failed to run ${bin}: ${result.error.message}`);
    process.exitCode = 1;
    return;
  }
  process.exitCode = 1;
}

function registerRssCli({ program }) {
  const root = program
    .command("rss")
    .description("Manage route-based RSS digests delivered by OpenClaw cron")
    .addHelpText("after", `\nPackaged bin: ${packagedBin()}\nState dir: ${DEFAULT_STATE_DIR}\n`);

  root
    .command("doctor")
    .description("Inspect plugin files, feed engine, route state, and cron drift")
    .option("--fix", "Attempt safe route/cron reconciliation", false)
    .option("--check-feed", "Run a lightweight feed engine version check", false)
    .option("--json", "Output JSON", false)
    .action((opts) => runBin(["doctor", ...opts.fix ? ["--fix"] : [], ...opts.checkFeed ? ["--check-feed"] : [], ...opts.json ? ["--json"] : []]));

  root.command("status").description("Show all routes and cursor counts").option("--json", "Output JSON", false).action((opts) => runBin(["status", ...opts.json ? ["--json"] : []]));
  root.command("reconcile").description("Report or repair route/cron drift").option("--fix", "Create/disable cron jobs to match route state", false).option("--json", "Output JSON", false).action((opts) => runBin(["reconcile", ...opts.fix ? ["--fix"] : [], ...opts.json ? ["--json"] : []]));
  root.command("run <route>").description("Run one RSS route; prints digest or NO_REPLY").option("--dry-run", "Do not update cursors", false).option("--no-fetch", "Do not fetch before reading cache", false).option("--max-items <n>", "Override max digest items").option("--json", "Output JSON event instead of digest", false).action((route, opts) => runBin(["run", route, ...opts.dryRun ? ["--dry-run"] : [], ...opts.noFetch ? ["--no-fetch"] : [], ...opts.maxItems !== undefined ? ["--max-items", String(opts.maxItems)] : [], ...opts.json ? ["--json"] : []]));

  const route = root.command("route").description("Manage RSS routes");
  route.command("create <id>").description("Create a route without enabling cron by default")
    .option("--every <duration>", "Fixed interval schedule, e.g. 1h")
    .option("--cron <expr>", "Cron expression")
    .option("--tz <iana>", "Timezone for cron expression")
    .option("--channel <channel>", "OpenClaw delivery channel, e.g. discord")
    .option("--to <target>", "OpenClaw delivery target, e.g. channel:123")
    .option("--max-items <n>", "Max items per digest")
    .option("--char-budget <n>", "Digest character budget")
    .option("--enable", "Create/enable the cron job immediately", false)
    .action((id, opts) => runBin(["route", "create", id, ...opts.every ? ["--every", opts.every] : [], ...opts.cron ? ["--cron", opts.cron] : [], ...opts.tz ? ["--tz", opts.tz] : [], ...opts.channel ? ["--channel", opts.channel] : [], ...opts.to ? ["--to", opts.to] : [], ...opts.maxItems ? ["--max-items", String(opts.maxItems)] : [], ...opts.charBudget ? ["--char-budget", String(opts.charBudget)] : [], ...opts.enable ? ["--enable"] : []]));
  route.command("list").description("List routes").option("--json", "Output JSON", false).action((opts) => runBin(["route", "list", ...opts.json ? ["--json"] : []]));
  route.command("show <id>").description("Show one route").option("--json", "Output JSON", false).action((id, opts) => runBin(["route", "show", id, ...opts.json ? ["--json"] : []]));
  route.command("enable <id>").description("Create or enable this route's OpenClaw cron job").action((id) => runBin(["route", "enable", id]));
  route.command("disable <id>").description("Disable this route's OpenClaw cron job").action((id) => runBin(["route", "disable", id]));
  route.command("delete <id>").description("Delete route config and optionally cursor state").option("--purge", "Delete route cursor/log state too", false).action((id, opts) => runBin(["route", "delete", id, ...opts.purge ? ["--purge"] : []]));

  const feed = root.command("feed").description("Manage feeds in routes");
  feed.command("add <route> <url>").description("Add a feed to a route and bootstrap current entries as seen by default")
    .option("--backfill <n>", "Leave latest N entries unseen for first delivery", "0")
    .action((routeId, url, opts) => runBin(["feed", "add", routeId, url, "--backfill", String(opts.backfill)]));
  feed.command("remove <route> <urlOrId>").description("Remove a feed from a route").option("--keep-engine", "Keep engine subscription even if unused", false).action((routeId, urlOrId, opts) => runBin(["feed", "remove", routeId, urlOrId, ...opts.keepEngine ? ["--keep-engine"] : []]));
  feed.command("list <route>").description("List route feeds").option("--json", "Output JSON", false).action((routeId, opts) => runBin(["feed", "list", routeId, ...opts.json ? ["--json"] : []]));

  root.action(() => {
    const summary = readRoutesSummary();
    root.outputHelp();
    console.log(`\nRoutes state: ${summary.exists ? `${summary.routeCount} route(s) at ${summary.path}` : `missing (${summary.path})`}`);
    process.exitCode = 0;
  });
}

export default definePluginEntry({
  id: PLUGIN_ID,
  name: "RSS Connector",
  description: "Route-based RSS connector using OpenClaw cron/channel delivery.",
  register(api) {
    api.registerCli((ctx) => registerRssCli(ctx), {
      descriptors: [
        {
          name: "rss",
          description: "Manage route-based RSS digests delivered by OpenClaw cron",
          hasSubcommands: true,
        },
      ],
    });
  },
});
