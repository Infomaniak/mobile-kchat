# Reusing Existing Builds (iOS & Android)

Native builds are 10-30 min **per worktree** (each worktree has its own DerivedData / Gradle caches). The app installed on the simulator/emulator **persists across worktrees** — reuse it before building. App id on both platforms: `com.infomaniak.chat`.

1. **JS/TS-only change?** → no native build. `npm start` from this worktree + launch the installed app.
2. **Check the app is installed:**
   ```bash
   xcrun simctl listapps booted | grep infomaniak      # iOS
   adb shell pm list packages | grep infomaniak        # Android
   ```
3. **Reuse it:** launch the app (`xcrun simctl launch booted com.infomaniak.chat` / `adb shell monkey -p com.infomaniak.chat -c android.intent.category.LAUNCHER 1`); it loads JS from the current worktree's Metro.
4. **Not installed?** Build once — then future agents reuse it:
   ```bash
   npm run ios -- --simulator="iPhone 17 Pro"
   npm run android
   ```

## Guardrail: stale binary

- **Native diff → mandatory rebuild.** A reused binary comes from another branch/worktree; if your change touches `ios/Podfile`, `patches/`, `libraries/@mattermost/` or native assets, rebuild before concluding anything.
- **Release binaries ignore Metro** (JS is bundled). If reload changes nothing, suspect a release binary and reinstall Debug from your worktree.

Set `SKIP_SETUP=1` on `scripts/build.sh` when the worktree setup is already done. Don't run "clean build" steps (`npm run clean`, `rm -rf DerivedData`) to be safe — they destroy exactly the caches this guide preserves. See [AGENTS-IOS-SIMULATOR.md](./AGENTS-IOS-SIMULATOR.md) for iOS setup details.
