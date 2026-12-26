# 简体中文本地化说明

这个本地分支在官方 `v1.23.0` 基础上加入了简体中文支持。升级 itemized 时必须保留以下内容：

- `docs-zh-CN/`：18 篇用户指南的中文 Markdown。
- `web/scripts/docs/build-zh-help.ts`：从 `docs-zh-CN/` 生成中文帮助数据。
- `web/src/generated/help/zh-CN.ts`：生成结果，界面加载它。
- `web/src/helpBundle.ts`：中英文帮助合并与语言选择；新版本新增但尚未翻译的指南会以英文显示，不会消失。
- `internal/api/starter_taxonomy_localization.go`：预设位置/分类的中文翻译映射。`internal/api/onboarding.go` 只增加了可选 `language` 字段来选择翻译，英文默认数据保持不变。
- `web/src/pages/HelpPage.tsx`、`web/src/components/ContextualHelpDrawer.tsx`：根据界面语言加载中文帮助。
- `web/src/pages/ProductsPage.tsx`、`web/src/pages/TaxonomyPages.tsx`：中文界面加载预设时传递 `language`。
- `web/scripts/docs/lib.ts`：标题锚点支持中文。
- 当前数据库中的预设已经一次性迁移为中文（SQL 更新，不依赖源码）。

## 升级流程

> 不要用新版源码直接覆盖当前 `src` 目录，否则本地化改动会丢失。

### 方式一：在本地分支上 rebase（推荐）

```sh
cd ~/itemized-build/src
git fetch --tags origin

# 当前本地化分支的基线版本
git log --oneline --decorate -n 3 local/zh-CN

git checkout local/zh-CN
git rebase --onto refs/tags/vX.Y.Z v1.23.0
# 如果上游改动冲突，解决冲突后：
# git add <冲突文件> && git rebase --continue
```

升级完成后，把本文件中的基线版本改成新的 `vX.Y.Z`，并重新生成补丁：

```sh
git diff refs/tags/vX.Y.Z..local/zh-CN > ~/itemized-build/itemized-zh-localization.patch
```

### 方式二：打补丁（适合全新克隆）

```sh
git clone https://github.com/itemizedapp/itemized.git ~/itemized-build/src-new
cd ~/itemized-build/src-new
git checkout vX.Y.Z
git apply --3way ~/itemized-build/itemized-zh-localization.patch
# 如有冲突，手动解决
```

### 构建

```sh
cd ~/itemized-build/src

# 重新生成中文帮助（docs-zh-CN 有改动时）
(cd web && ./node_modules/.bin/tsx scripts/docs/build-zh-help.ts)

(cd web && npm ci && npm run build)
GOPROXY=https://goproxy.cn,direct CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
  go build -trimpath -ldflags="-s -w" -o dist/itemized ./cmd/itemized
```

也可以直接运行 `~/itemized-build/rebuild-itemized-zh.sh`。

## 翻译新增内容

- **新增分类/位置**：在 `internal/api/starter_taxonomy_localization.go` 的映射中添加条目；未映射的条目会保持英文。
- **新增指南**：把中文 Markdown 放进 `docs-zh-CN/` 下相同的相对路径，然后重新运行生成命令。
- 未翻译的新指南会以英文回退显示，不会从帮助中消失。
- 数据库中的已有商品、位置和分类不会因升级被覆盖；升级只替换二进制文件。
