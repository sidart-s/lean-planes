# Lean Planes skin packs v1

A mod can supply one color palette. Save a UTF-8 JSON file of at most 16,384 bytes. Start with [Orchid](../../themes/packs/orchid.json). No other mod type is supported.

| Required field | Accepted value |
|---|---|
| version | JSON number 1 |
| type | The string `skin` |
| id | One lowercase ASCII letter followed by up to 31 lowercase letters, digits or hyphens. Windows device names are reserved on every system. |
| skin.name | 1–48 ASCII letters, digits, spaces, underscores or hyphens. Begin with a letter or digit. |
| skin.base | `dark` or `light` |
| skin.overrides | Exactly `claude`, `planMode`, `success`, `error` and `userMessageBackground`, each a six-digit RGB hex string starting with # |

The field sets are closed. Unknown versions, paths in the ID, scripts, remote assets, extra fields and missing colors fail validation before installation. A future incompatible shape requires another version. The v1 installer extracts the plain Claude theme. Existing unwrapped Claude themes still work with the pane and status-line validators. The wrapper is only for the Lean pack installer.

## Install a local pack

From the plugin root with Node 24, run these commands.

```sh
node scripts/m12/skins.mjs check themes/packs/orchid.json
node scripts/m12/skins.mjs install themes/packs/orchid.json
```

The second command creates `themes/orchid.json` inside the configured Claude directory, defaulting to `~/.claude`. It refuses existing files, linked source files, and linked configuration or theme directories. It never changes the selected theme. Use Claude's theme picker or pass the installed absolute file path to `scripts/statusline.mjs --skin`. The dashboard's six built-in palettes remain separate. To replace a custom pack, use a new ID, check the result, then switch themes. Removing the plugin leaves the installed skin in the user profile.
