# 发布指南（creed04369 / dsh-sidebar-panel-order）

本地仓库已初始化并完成首次提交（分支 `main`）。下面按顺序执行即可上架插件市场。

## 1. GitHub 建仓库并推送

打开 https://github.com/new ：

- Repository name：`dsh-sidebar-panel-order`
- Public
- **不要**勾选「Add a README」/`.gitignore`/`License`（避免与本地提交冲突）

建好后在插件目录执行：

```sh
git remote add origin https://github.com/creed04369/dsh-sidebar-panel-order.git
git push -u origin main
```

## 2. 发布到 npm

需要 npm 账号（https://www.npmjs.com/signup 注册）。首次发布会要求邮箱验证。

```sh
npm login
npm publish
```

`npm pack --dry-run` 已验证：发布内容仅 8 个文件（代码 + 文档 + 图标），7.6 kB。

> 也可以额外做一个 GitHub Release 预构建包（市场安装更快）：
> `npm pack` 生成 tgz，在 GitHub 仓库 Releases 里新建 `v1.0.0` 并上传该 tgz。可选。

## 3. 提交收录 PR（上架插件市场）

1. Fork https://github.com/awesome-dsh-plugin/awesome-dsh-plugin
2. 编辑 `README.md`，在 **UI Enhancements** 分类下按字母序插入下面这一行（`README.zh.md` 可同步加中文描述，可选）：

```
- [creed04369/dsh-sidebar-panel-order](https://github.com/creed04369/dsh-sidebar-panel-order) - Drag to reorder the left sidebar panel entries in the DSH Web GUI: native HTML5 drag & drop with drop-position indicator, order persisted across restarts, works with built-in and third-party panels in any UI language. Pure client-side, no network or file access.
```

3. 提交 PR，标题建议：`Add dsh-sidebar-panel-order (UI Enhancements)`

收录是人工核对源码的（描述与功能一致即可），通常一天内生效；之后插件市场就能搜到并一键安装。

## 收录后的维护

- 改代码 → 升 `package.json` 版本号 → `git commit && git push` → `npm publish` → 市场会自动显示更新。
- 如果用户反馈某皮肤下拖拽失效，先看该皮肤是否重写了侧栏 DOM；本插件只挂标准 `sidebar.panellist` 导航。
