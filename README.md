# Repo Flow

An Android app for browsing GitHub repos in a full-screen, vertical feed. Swipe up for the next repo. Its README scrolls by itself while you look.

![Three screens from the app: two repo cards and the filter page](screenshots.png)

*Avatars and star counts in the screenshots are sample data.*

## Install

1. On your phone, open [Releases](https://github.com/bburaakk/repo-flow/releases) and download the latest APK.
2. Open the file. If Android asks, allow installs from this source. It may warn that it doesn't know the developer, because the app doesn't come from the Play Store.

Works on Android 7 and later.

## What it does

- **Four tabs:** Mix, New (recent repos with the most stars), All-time (the most starred repos ever) and Hidden gems (fewer stars, still active).
- **Gestures:** Tap a README to pause it, double-tap to save the repo, and drag the bar below it to skip ahead.
- **Filters:** Pick a topic, a programming language, or type your own keyword.
- **A feed that learns:** Repos you save or look at for a while shape what comes next.
- **No sign-in:** You don't need a GitHub account. Saved repos stay on your phone.

## How the feed learns

There is no AI in it, just a simple scoring system. Everything you do adds points to the repo's GitHub topics. Its programming language gets half as many.

| Action | Points |
|---|---|
| Save | +3 |
| Open the full README | +1.5 |
| Look at a repo for more than 15 seconds | +1 |
| Less | -3 |

Each new action lowers all earlier points by 1.5%, so recent interests count more. Once a topic reaches 1.5 points, the Mix tab starts searching GitHub for it. Some randomness keeps the feed from getting stuck on one topic. In the code, look at `learn`, `interestSources`, `pickMixSource` and `shuffleByInterest` in [`www/app.js`](www/app.js).

## Build

You don't need Android Studio. On Ubuntu 24.04:

```sh
sudo apt install aapt zipalign apksigner dalvik-exchange libandroid-23-java openjdk-21-jdk-headless zip
./build.sh
```

The result is `build/RepoFlow.apk`.

The first build creates your own signing key (`keystore.p12` and `keystore.password`). Keep both and don't share them: Android only installs an update over a build signed with the same key. `.gitignore` keeps them out of the repo.

## Test

The tests run the interface in a phone-sized browser against made-up GitHub data:

```sh
cd test
npm install
npx playwright install chromium
npm test
```

## Project layout

| Path | What's inside |
|---|---|
| `www/` | The whole interface and feed (HTML, CSS, JavaScript) |
| `src/` | The Android shell that shows it (Java) |
| `res/` | Icon, theme and Android texts |
| `stubs/` | An empty class that is only needed while compiling |
| `test/` | Browser tests |

## What it connects to

- `api.github.com` to search for repos
- `raw.githubusercontent.com` for READMEs, with `cdn.jsdelivr.net` as a backup
- `avatars.githubusercontent.com` for avatars
- Images inside a README load from wherever that README points

Without signing in, GitHub allows 10 searches a minute. When the app reaches that limit, it shows a short break card and continues by itself.

## License

The code is available under the [MIT license](LICENSE). The components below keep their own licenses.

### Open source components

[marked](https://github.com/markedjs/marked), [DOMPurify](https://github.com/cure53/DOMPurify), the [Archivo](https://github.com/Omnibus-Type/Archivo) typeface, language colors from [linguist](https://github.com/github-linguist/linguist) and emoji names from [gemoji](https://github.com/github/gemoji). Their license texts are in [`www/licenses.txt`](www/licenses.txt).

This is not an official GitHub app.
