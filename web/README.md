# Web version

The same page as in the app, built for a browser: <https://samveselov.github.io/bangarang-exchange/>. The finished site is in the `gh-pages` branch.

1. Copy `app/src/main/assets` to a temporary folder. The app itself does not need these changes.
2. `python web/apply.py <copy>` adds the hooks for the web version to `app.js`. It stops if the code around a hook has changed.
3. `python web/build.py <copy> <folder of gh-pages> --live=<v-… folder that is on the site now>` builds the site. The previous version stays next to the new one, so pages that are already open keep working. Every open page then shows a bar with a Refresh button: it looks for a new version every ten minutes and when you come back to it.

`extra` holds what only the web version has: the calculator, the offline mode, the icons. `icons.py` draws the icons from the app icon and needs Pillow.
