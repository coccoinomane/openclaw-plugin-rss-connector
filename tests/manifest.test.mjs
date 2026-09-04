import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const manifest = JSON.parse(await readFile(new URL("../openclaw.plugin.json", import.meta.url), "utf8"));
const entry = await readFile(new URL("../index.js", import.meta.url), "utf8");

test("manifest declares metadata-only ownership for the RSS root command", () => {
  assert.deepEqual(manifest.cliCommands, [{
    name: "rss",
    description: "Manage route-based RSS digests delivered by OpenClaw cron",
    hasSubcommands: true,
  }]);
  assert.deepEqual(manifest.commandAliases, [{ name: "rss" }]);
  assert.deepEqual(manifest.activation, { onStartup: false, onCommands: ["rss"] });
});

test("runtime descriptor keeps the manifest command name and help text", () => {
  assert.match(entry, /name: "rss",\s*description: "Manage route-based RSS digests delivered by OpenClaw cron",\s*hasSubcommands: true/s);
});
