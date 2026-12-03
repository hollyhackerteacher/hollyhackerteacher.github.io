# AnnaStudy sync

GitHub Pages serves the game. The AnnaStudy sync service runs on a separate Node.js host and stores study stages, review dates, planted plots, cosmetic rewards, and activity for the parent report.

1. Run `node scripts/annastudy-sync.mjs` under a service manager after installing the package dependencies. Set `ANNASTUDY_DATA` to a persistent writable directory and provision `ANNASTUDY_PASSWORD` through the host’s secret configuration. The original username is `Anna`. The upstream binds to `127.0.0.1:8791` by default.
2. Expose the upstream through an HTTPS reverse proxy. The service accepts requests from `https://www.fireboltservices.com`.
3. Set the `annastudy-sync-api` meta tag in `annastudy/index.html` to the HTTPS endpoint, then publish to GitHub Pages. The game requires sign-in before play.
4. To enable class requests, set `ANNASTUDY_JOIN_CODE` to the private class code and configure `ANNASTUDY_SMTP_USER` and `ANNASTUDY_SMTP_PASSWORD` as server secrets. The default mail server is Gmail SMTP on port 587 with STARTTLS. Use a dedicated app password for the sending address; never put it in the repository or frontend. If mail is not configured, requests return 503 and no personal information is saved. Do not advertise the request flow until mail delivery is tested.

Before replacing a running sync service, copy its persistent `progress.json` to a dated backup and verify the new service against a copy of that file. Install the new service before publishing new client files so new drug IDs and expanded activity are accepted immediately.

The original 36 drug IDs, progress key, eight planted plots, and Anna's `progress.json` are unchanged. New drugs append after ID 35. New students get separate files in `students/`; `accounts.json` holds email addresses, random usernames, password hashes, and student-parent links. A parent session can read only its linked student. The frontend uses account-scoped browser storage so two classmates on one browser do not mix local progress. Guest sync is disabled. Study progress merges using the highest mastery stage and the latest review date at the same stage. Rewards and purchases merge by unique ID. When two devices plant in the same plot before syncing, the server keeps the planting it received first. Sessions last up to 12 hours and end when the service restarts.

GitHub Pages serves public static files. The login screen gates normal gameplay and all student records require server authentication, but the game code and teacher data in the published files remain publicly readable. Moving those files behind authentication would require different hosting.
