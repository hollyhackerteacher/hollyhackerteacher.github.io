# AnnaStudy sync

GitHub Pages serves the game. The optional AnnaStudy sync service runs on a separate Node.js host and stores only the study stages, review dates, and planted plots.

1. Run `node scripts/annastudy-sync.mjs` under a service manager. Set `ANNASTUDY_DATA` to a persistent writable directory and provision `ANNASTUDY_PASSWORD` through the host’s secret configuration. The username is `Anna`. The upstream binds to `127.0.0.1:8791` by default.
2. Expose the upstream through an HTTPS reverse proxy. The service accepts requests from `https://www.fireboltservices.com`.
3. Set the `annastudy-sync-api` meta tag in `annastudy/index.html` to the HTTPS endpoint, then publish to GitHub Pages. That enables the sign-in button.

When two devices plant in the same plot before syncing, the server keeps the planting it received first. Study progress merges using the highest mastery stage and the latest review date at the same stage. Sessions last up to 12 hours and end when the service restarts.
