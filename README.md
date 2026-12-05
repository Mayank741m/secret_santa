# Secret Santa 🎅

Zero-dependency Node app (Node 18+). No `npm install` needed.

```
node server.js
```

Open http://localhost:3000, create a party, run the draw, share each person's private link.

## AI features
"Help me word this" and "Gift ideas" call the Anthropic API when `ANTHROPIC_API_KEY` is set
(model via `AI_MODEL`, default `claude-haiku-5-5`). Without a key the buttons still work using simple
fallbacks. To use Replit's built-in AI instead, replace the body of the `ai()` function in `server.js`
(it takes `system`, `user` and returns text). Nothing else changes.

## Privacy model
- Host link `/h/<token>` and participant links `/s/<token>` are separate secrets.
- Draw results live only on the server. No host endpoint returns them, except `/reveal`
  (one random pair per click) which powers Reveal day.
- Data is stored in `data/events.json`.
