# Toolbar Kitty

A little 3D cat who lives on top of your Windows taskbar. He has a bed at the end of it, and he walks out to watch your cursor, swat at it, nap, eat and be petted.

![Settings window](docs/settings.png)

## Install

1. Download **[ToolbarKitty-Setup.exe](https://github.com/QuindecimTT/ToolbarKitty/releases/latest/download/ToolbarKitty-Setup.exe)**.
2. Run it and follow the steps. It installs for your user account and needs no administrator rights.

The installer isn't code-signed, so Windows SmartScreen may warn about an unknown publisher the first time.

## Living with him

- **Pet him:** move the cursor slowly back and forth over him.
- **Pick him up:** hold the left mouse button on him and drag. Let go and he lands on his feet, or drop him in his bed for a nap.
- **Play:** wiggle the cursor near him, or toss him some yarn.
- **Feed him:** click his bowl when he starts meowing.
- **Quick menu:** right-click him or his bowl.
- **Settings:** right-click him, or use the cat icon in the system tray.
- **Hide or show him:** Alt+Shift+K. You can change the shortcut in settings.

Clicks go through the empty space around him. He also hides by himself while a fullscreen game or video is on his monitor.

## Updates

Settings > App > **Check for updates** looks at this repository's releases. Nothing downloads or installs until you press the button. The app contacts GitHub for this and nothing else, and automatic checks can be turned off.

## Working on the code

Needs Node.js 22 or newer.

```
npm install
npm start        # run him
npm test         # play through everything automatically
npm run dist     # build dist/ToolbarKitty-Setup.exe (on Windows)
```

| File | What it does |
| --- | --- |
| `src/main.js` | Windows, tray, taskbar position, cursor, settings file |
| `src/overlay.js` | The cat's behavior |
| `src/cat.js` | Poses, coats and the flat drawing style |
| `src/cat3d.js` | The 3D cat, drawn by a WebGL shader |
| `src/schema.js` | Every setting, with its limits and default |
| `src/settings.js` | The settings window |
| `src/updates.js` | Update check |

### Releasing a new version

```
npm version patch
git push --follow-tags
```

GitHub Actions then builds, tests and publishes the installer, and installed copies will find it.

The Baloo 2 font is included under the [SIL Open Font License](src/fonts/OFL.txt).
