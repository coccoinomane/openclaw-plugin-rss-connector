# OpenClaw RSS Connector

Read RSS feeds in OpenClaw with automatic scheduling.

## Quickstart

Connects NPR's "Top Stories" RSS feed to a Discord channel:

```bash
# 1. Check that the plugin, OpenClaw CLI, and feed engine are available.
openclaw rss doctor --check-feed

# 2. Create a disabled route that will run every hour.
openclaw rss route create npr-top-stories \
  --every 1h \
  --channel discord \
  --to channel:123456789012345678 \
  --max-items 3 \
  --char-budget 1800

# 3. Add NPR Top Stories. --backfill 3 leaves the latest 3 items unseen,
#    so the first run produces a visible test digest instead of NO_REPLY.
openclaw rss feed add npr-top-stories \
  https://feeds.npr.org/1001/rss.xml \
  --backfill 3

# 4. Preview the digest without updating the cursor.
openclaw rss run npr-top-stories --dry-run --no-fetch

# 5. Enable the recurring OpenClaw cron only after the preview looks right.
openclaw rss route enable npr-top-stories
```

## Basic usage

```bash
openclaw rss doctor
openclaw rss route create rss-ict --every 1h --channel discord --to channel:123
openclaw rss feed add rss-ict https://example.com/feed.xml
openclaw rss run rss-ict --dry-run
openclaw rss route enable rss-ict
```

Route creation does **not** enable cron jobs unless `--enable` is passed. Use `openclaw rss route enable <route>` only after confirming the delivery target.

For cron payloads, the packaged direct runner is also available:

```bash
rss-connector run <route>
```

After enabling, OpenClaw cron runs the packaged command payload and delivers any non-empty output to the Discord target. Runs with no new items print exactly `NO_REPLY`, so they stay silent.

## Features

- RSS retrieval/parsing engine: external [`odysseus0/feed`](https://github.com/odysseus0/feed) CLI.
- Scheduling: one OpenClaw cron command job per route.
- Delivery: OpenClaw cron `announce` delivery to Discord/Telegram/etc.
- Seen-state: connector-owned per-route cursor keyed by stable GUID/link hash.
- Empty route runs print exactly `NO_REPLY`.

## State

By default, state lives in:

```text
$OPENCLAW_HOME/state/rss-connector/
```

or `$HOME/.openclaw/state/rss-connector/` when `OPENCLAW_HOME` is not set.

Files:

- `routes.json` — route config and cron ids.
- `feed.db` — shared `feed` engine cache.
- `routes/<route>/cursor.json` — route-owned seen cursor.
- `routes/<route>/runs.jsonl` — connector run log.

Environment overrides:

- `OPENCLAW_HOME`
- `OPENCLAW_RSS_STATE_DIR`
- `OPENCLAW_RSS_FEED_DB`
- `OPENCLAW_RSS_FEED_BIN`
- `OPENCLAW_BIN`
