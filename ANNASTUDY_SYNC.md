# AnnaStudy sync

GitHub Pages serves the game. The AnnaStudy sync service runs on a separate Node.js host and stores study stages, review dates, planted plots, cosmetic rewards, and activity for the parent report.

1. Run `node scripts/annastudy-sync.mjs` under a service manager. Set `ANNASTUDY_DATA` to a persistent writable directory and provision `ANNASTUDY_PASSWORD` through the host’s secret configuration. The username is `Anna`. The upstream binds to `127.0.0.1:8791` by default.
2. Expose the upstream through an HTTPS reverse proxy. The service accepts requests from `https://www.fireboltservices.com`.
3. Set the `annastudy-sync-api` meta tag in `annastudy/index.html` to the HTTPS endpoint, then publish to GitHub Pages. That enables the sign-in button.

Before replacing a running sync service, copy its persistent `progress.json` to a dated backup and verify the new service against a copy of that file. Install the new service before publishing new client files so new drug IDs and expanded activity are accepted immediately.

The original 36 drug IDs, progress key, and eight planted plots are unchanged. New drugs append after ID 35. Study progress merges using the highest mastery stage and the latest review date at the same stage. Rewards and purchases merge by unique ID. When two devices plant in the same plot before syncing, the server keeps the planting it received first. Sessions last up to 12 hours and end when the service restarts.
