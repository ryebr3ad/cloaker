# Cloaker

Web extension that hides user-selected elements on a webpage. These elements will remain hidden until the user specifically unhides them.

Cloaker currently supports Chrome 123+ and Firefox 120+ and uses a build file to generate manifest files for each browser. This has only been tested on desktop computers

## Build and load locally

Run `node build.mjs` from the project root to generate both extensions.

- Chrome: Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select `dist/chrome`.
- Firefox: Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist/firefox/manifest.json`.

Use **Toggle Cloaker** in the toolbar popup or in the context menu, then hover over an element. Press the **Up Arrow** to highlight a larger enclosing container or the **Down Arrow** to return to a smaller one. Cloaker skips wrappers whose outlines are nearly identical. Click to hide the highlighted container. Reload the page to check that it stays hidden. **Disable Cloaker** exits selection mode. **Make All Visible** restores elements and clears saved selections for that site.

The published Firefox version is available on [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/cloaker/).

There are no features being added beyond what I think up as I use the extension locally. My algorithm for uniquely detecting elements still has a decent margin of error and the hover code through the cloaker overlay shield occasionally collides with other elements so I would like to refine both of those to behave a bit better.
