# Secret Santa 🎅

Plain Node (18+), no dependencies. Frontend in `public/`, API in `lib/santa.js`.

## Run locally
```
node server.js        # http://localhost:3000, data saved to data/events.json
```

## Deploy on Vercel
1. Import the GitHub repo in Vercel (Framework preset: **Other**, no build command).
2. **Storage tab → create an Upstash Redis database → connect it to the project.**
   Vercel adds `KV_REST_API_URL` / `KV_REST_API_TOKEN` automatically. Without it the app shows
   "The database isn't connected yet" (Vercel's disk is read-only and temporary).
3. Optional: add `ANTHROPIC_API_KEY` for the AI buttons (`AI_MODEL` to change the model).
4. Redeploy.

## Privacy model
- Host link `/h/<token>` and participant links `/s/<token>` are separate secrets.
- Draw results stay on the server. No host endpoint returns them, except `/reveal`
  (one random pair per click) for Reveal day.
