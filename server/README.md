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
  the configured model, with a JSON schema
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

Secrets (never committed). **One model key is required** — pick a provider:

```bash
# Option A — OpenRouter: one key, many models, and the cheap route.
npx wrangler secret put OPENROUTER_API_KEY

# Option B — Claude directly.
npx wrangler secret put ANTHROPIC_API_KEY

npx wrangler secret put REVENUECAT_SECRET_KEY  # once the Apple account exists
```

### Choosing a provider and model

Set nothing else and the Worker uses whichever key it finds, with that
provider's default model (`google/gemini-2.5-flash` on OpenRouter,
`claude-opus-5` on Anthropic). To be explicit, or to change model, set these in
`wrangler.toml` under `[vars]`:

```toml
VOICE_PROVIDER = "openrouter"
VOICE_MODEL    = "google/gemini-2.5-flash"
```

Any OpenRouter model id works — `google/gemini-2.5-flash`,
`openai/gpt-4.1-mini`, `meta-llama/llama-3.3-70b-instruct` and so on. Extraction
is a bounded task, so cheap models do it well; try one before paying for a
frontier model.

Two rules the seam enforces regardless of which model you choose:

- **Its output is never trusted.** Every response is parsed, shape-checked and
  run through `src/sanitise.ts` before it reaches the app, so a model that
  ignores the schema and volunteers a labour rate has it stripped. Swapping to a
  cheaper model does not require re-auditing that guarantee.
- **A typo in `VOICE_PROVIDER` fails loudly.** It will not quietly fall back to
  the other key, which is how you end up paying frontier prices believing you
  had switched.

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
echo 'OPENROUTER_API_KEY=sk-or-...' > .dev.vars   # gitignored
npx wrangler dev --port 8788
```

Point the app at it by setting `EXPO_PUBLIC_VOICE_API_URL=http://localhost:8788`
in the app's `.env`.

## Deploy

```bash
npx wrangler deploy
```

## Cost

Extraction is one short call per voice note — a few hundred input tokens plus
the transcript, and a small JSON response. That is why the model choice matters
so little to quality and so much to the bill: on a cheap model this rounds to a
fraction of a penny per job.

`DAILY_LIMIT` (default 200 per device per day) bounds abuse and runaway spend.
Watch real usage before tuning it; the limit exists to cap the tail, not to
ration normal use.

The Anthropic path runs at `effort: "low"` and the OpenRouter path at
`temperature: 0`, both because the task is short and bounded. Raise either only
if quality on real transcripts proves insufficient, and re-measure cost when you
do.

## Privacy

- Audio is never sent here.
- Transcripts are never logged. Errors log a type label only
  (`extract_failed openrouter_401`), never request content — verified by test.
  The provider name appears in that label; an API key never does.
- Nothing is persisted. The KV namespace stores a per-device request count and
  nothing else.
