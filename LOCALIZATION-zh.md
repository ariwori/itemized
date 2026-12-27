# 文档多语言支持与简体中文本地化

本地分支当前合并了官方 v1.24.0 及其后的 CI 更新，上游基线为 `f220945507aaa30dc7ad31d4f3bc8fccb66f41b9`。

## 文档结构

英文原文仍保存在官方 `docs/` 目录，译文放在原文的同级目录，以主程序支持的语言代码作为文件名后缀：

```text
docs/use/inventory-and-expiration.md          # 英文原文
docs/use/inventory-and-expiration.zh-CN.md    # 简体中文
docs/use/inventory-and-expiration.ja.md       # 日语（示例）
```

- 译文只需提供 front matter 的 `title`、`summary` 和 Markdown 正文；导航、顺序、功能与页面关联继承原文。
- 文档内部链接仍使用英文原文的相对路径，帮助系统按当前语言选择对应文章；图片复用原目录资源。
- `make docs-build` 使用官方生成器同时生成英文及所有已有译文的应用内帮助，。`make docs-check` 检查链接、图片与生成文件的新鲜度。
- 应用内帮助首页、文章正文、搜索、常用任务与上下文帮助跟随主程序当前语言；缺少文章译文时回退英文，不隐藏新文章。
- 当前已提供英文、18 篇简体中文用户指南，以及由 OpenCC 转换的 18 篇繁体中文指南（台湾地区用词，待逐篇人工校审）。其他语言的常用任务及帮助界面已支持，正文可逐篇补充译文。独立公开静态文档及 README 仍使用英文原文。
- `internal/api/starter_taxonomy_localization.go` 维护中文预设分类和位置；已有业务数据不会因源码升级而覆盖。

## 升级上游

已同步到远程的本地分支使用合并方式保留汉化历史：

```sh
cd ~/itemized-build/src
git checkout local/zh-CN
git status --short
git fetch --tags origin main:refs/remotes/origin/main
git branch backup/zh-CN-before-upgrade-$(date +%Y%m%d-%H%M%S)
git merge --no-ff origin/main
```

解决冲突后，同步上游改动涉及的译文，执行 `make docs-build`、`make check`。将本文件基线更新为实际合并的上游提交，并重新生成补丁：

```sh
git diff f220945507aaa30dc7ad31d4f3bc8fccb66f41b9..local/zh-CN > ~/itemized-build/itemized-zh-localization.patch
```

## 从补丁恢复

```sh
git clone https://github.com/itemizedapp/itemized.git ~/itemized-build/src-new
cd ~/itemized-build/src-new
git checkout f220945507aaa30dc7ad31d4f3bc8fccb66f41b9
git apply --3way ~/itemized-build/itemized-zh-localization.patch
```

## 构建

```sh
cd ~/itemized-build/src
(cd web && npm ci)
make docs-build
make check
(cd web && npm run build)
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o dist/itemized ./cmd/itemized
```

也可以运行 `~/itemized-build/rebuild-itemized-zh.sh`。实际升级运行实例前应备份数据库和媒体目录；本地合并源码不自动更新运行中的实例。
