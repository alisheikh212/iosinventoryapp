# Voice extraction Worker

The only server this app has. It exists for one reason: an LLM API key cannot
ship inside a mobile app.

There is no database, no user table, no session state and no sync protocol.
Everything in the app except voice extraction works with the network switched
off.

## What it does

```
transcript + region + vocabulary hints
        ↓  POST /voice/extract
  verify entitlement (RevenueCat)
  per-device daily rate limit (KV)
  Claude with a JSON schema
  content validation (src/sanitise.ts)
        ↓
{ customerName, vehicle, mileage, workItems }
```

**Audio never reaches this Worker.** Speech recognition runs on the phone, so
the customer's voice is never uploaded — only the resulting text is.

**Money and hours are never extracted.** The schema has no field for them, the
prompt forbids them, and `src/sanitise.ts` strips them from work items as a
third line of defence. A misheard price becomes a wrong bill to a real
customer, which is the one failure this feature cannot have.

## Setup

```bash
cd server
npm install
npx wrangler login
```

Secrets (never committed):

```bash
npx wrangler secret put ANTHROPIC_API_KEY      # required
npx wrangler secret put REVENUECAT_SECRET_KEY  # once the Apple account exists
```

> ⚠️ **While `REVENUECAT_SECRET_KEY` is unset the entitlement check allows every
> request.** That is intentional for local development and must not be deployed
> — an open endpoint in front of a paid API key will be found and abused.

Rate-limit counter:

```bash
npx wrangler kv namespace create VOICE_RATE_LIMIT
# paste the returned id into wrangler.toml and uncomment the binding
```

## Run locally

```bash
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .dev.vars   # gitignored
npx wrangler dev --port 8788
```

Point the app at it by setting `EXPO_PUBLIC_VOICE_API_URL=http://localhost:8788`
in the app's `.env`.

## Deploy

```bash
npx wrangler deploy
```

## Cost

Extraction is one short Claude call per voice note — a few hundred input tokens
plus the transcript, and a small JSON response. `DAILY_LIMIT` (default 200 per
device per day) bounds abuse and runaway spend. Watch real usage before tuning
it; the limit exists to cap the tail, not to ration normal use.

The model is set in `src/extract.ts`. It runs at `effort: "low"` because the
task is short and bounded — raise it only if extraction quality on real
transcripts proves insufficient, and re-measure cost when you do.

## Privacy

- Audio is never sent here.
- Transcripts are never logged. Errors log a type label only
  (`extract_failed anthropic_401`), never request content — verified by test.
- Nothing is persisted. The KV namespace stores a per-device request count and
  nothing else.
