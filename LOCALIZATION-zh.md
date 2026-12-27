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
- `make docs-build` 使用官方生成器同时生成英文及所有已有译文的应用内帮助。`make docs-check` 检查链接、图片与生成文件的新鲜度。
- 应用内帮助首页、文章正文、搜索、常用任务与上下文帮助跟随主程序当前语言；缺少文章译文时回退英文，不隐藏新文章。
- 当前已提供英文、18 篇简体中文用户指南，以及由 OpenCC 转换的 18 篇繁体中文指南（台湾地区用词，待逐篇人工校审）。其他语言的常用任务及帮助界面已支持，正文可逐篇补充译文。独立公开静态文档及 README 仍使用英文原文。
- `internal/api/starter_taxonomy_localization.go` 维护中文预设分类和位置；已有业务数据不会因源码升级而覆盖。

## 升级上游

已同步到远程的本地分支使用合并方式保留汉化历史：

```sh
# 在项目根目录执行
git checkout local/zh-CN
git status --short
git fetch --tags origin main:refs/remotes/origin/main
git branch backup/zh-CN-before-upgrade-$(date +%Y%m%d-%H%M%S)
git merge --no-ff origin/main
```

解决冲突后，同步上游改动涉及的译文，执行 `make docs-build`、`make check`。将本文件基线更新为实际合并的上游提交，并重新生成补丁：

```sh
git diff f220945507aaa30dc7ad31d4f3bc8fccb66f41b9..local/zh-CN > itemized-zh-localization.patch
```

## 从补丁恢复

```sh
# 在原项目根目录执行，补丁路径在切换目录前确定
PATCH_FILE="$PWD/itemized-zh-localization.patch"
git clone https://github.com/itemizedapp/itemized.git itemized-restore
cd itemized-restore
git checkout f220945507aaa30dc7ad31d4f3bc8fccb66f41b9
git apply --3way "$PATCH_FILE"
```

## 构建

```sh
# 在项目根目录执行
(cd web && npm ci)
make docs-build
make check
(cd web && npm run build)
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o dist/itemized ./cmd/itemized
```

构建产物位于 `dist/itemized`。根据目标设备架构选择 `GOARCH`（`x86_64` 对应 `amd64`，`aarch64` 对应 `arm64`）。本地合并源码不自动更新运行中的实例。

## SSH 部署与原地升级（OpenWrt / ImmortalWrt 单二进制方式）

适用于已通过 init.d/procd 运行 itemized 的 Linux 设备。以下流程不依赖实际主机地址或固定的安装路径。

1. **部署前检查**：通过 SSH 连接目标设备，确认 CPU 架构、现有二进制路径、服务管理方式、数据库及媒体目录、磁盘空间和当前 `/up` 健康状态。检查 SQLite 数据库完整性。
2. **构建与上传**：按上一节构建匹配目标架构的静态二进制，通过 SSH 文件传输上传至临时路径，分别计算本地及远端的 `sha256sum`，确认一致后再开始切换。
3. **停止与备份**：执行 `/etc/init.d/itemized stop`，确认旧进程已退出。将旧程序、服务配置和媒体目录备份至权限受限的独立目录；使用 `sqlite3` 的 `.backup` 命令创建数据库快照，并对快照执行 `PRAGMA integrity_check;`。记录升级前的关键业务表行数。
4. **替换与启动**：设置新版程序的执行权限，原子替换原有二进制文件，执行 `/etc/init.d/itemized start`。程序会自动执行未应用的数据库迁移，无需手动重建数据库。保留原有反向代理、证书、环境变量及其他联动服务配置。
5. **升级验证**：检查服务运行状态及 `/up` 接口，通过原有 HTTPS 入口验证访问；核对新版二进制校验和、数据库迁移记录、`PRAGMA quick_check;`、关键业务表行数以及前端静态资源，并检查相关联动服务状态。条件允许时进行登录后的功能测试。
6. **故障回滚**：如启动或迁移验证失败，先停止新版并确认进程退出，将失败后的数据库及其 WAL/SHM 文件移到独立恢复目录，再恢复备份中的旧程序、数据库快照及必要配置，启动旧版本并重新验证健康状态。恢复数据库快照会丢失快照后的业务写入，因此应在确认故障后尽快处理并保留失败现场。

部署过程中不要将 SSH 凭据、业务数据库、媒体备份、证书私钥或实际环境变量值写入文档和版本库。
