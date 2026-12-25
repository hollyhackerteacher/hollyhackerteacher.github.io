# Website and Apothecary Quest

Use a new branch from origin/main. Run `npm ci --ignore-scripts`, `npm test` and `npm run build` on a fresh checkout. Review the diff and wait for the build check before merging a pull request. Do not run the production inventory sync in development. Keep Stripe credentials, student and parent data and local environment files outside Git.

The website and Quest share a repository. Main publishes GitHub Pages and separately feeds the Ubuntu deployment. Keep /_sync in annastudy/index.html. The Pages build substitutes the public API origin in the generated file only. Ubuntu uses the source game and mapped backend scripts. Check both destinations after a release.
