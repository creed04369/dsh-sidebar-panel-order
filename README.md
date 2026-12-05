# dsh-sidebar-panel-order

[中文](README.zh.md) | English

Drag the left sidebar panel entries of [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) into the order you want. No settings page, no config files — just drag a row, drop it where you want it, and the order is remembered across reloads and restarts.

Works with every panel registered in the sidebar's `sidebar.panellist` slot: the built-in **Plugins** and **Schedules** rows, plus anything other plugins add (market, team consoles, skill hubs, MCP connectors, …). Rows are matched through each panel's own label, so dragging works in every UI language.

## Install

- In the app: **Plugins → Add plugin**, enter `dsh-sidebar-panel-order`, install and enable.
- CLI: `dsh plugin --profile <profile> add dsh-sidebar-panel-order`, then restart the host.

## Use

- Press and hold a sidebar panel row, drag it above or below another row, release. A colored line shows where it will land.
- The order is saved in `localStorage` and survives reloads and restarts.
- Unpinned panels (hidden inside **More**) keep their relative order; the **More** button itself always stays last.
- Reset to default order: run `localStorage.removeItem('dsh-sidebar-panel-order')` in the browser console, then reload.

## How it works

The sidebar sorts panel rows by each registration's `order` option. This plugin rewrites those values in memory from your saved list and triggers a slot re-notification so the sidebar re-reads them. Icons, click behavior, pinning and analytics all stay with the original plugins — nothing is replaced or re-registered permanently. Uninstalling the plugin restores the default order.

Pure client-side: no network requests, no file access, no model calls.

## Compatibility

Tested on DSH Desktop `0.2.2-rc.5` (Windows). Declares `engines.dsh: >=0.2.2-rc.3 <0.3.0`. Requires the host to render the standard `sidebar.panellist` navigation; heavily customized sidebar skins may render their own DOM, in which case dragging attaches to the standard navigation only.

## License

MIT
