---
title: UPC 查询与 AI 分类
summary: 自动在 Open Facts 数据库中查询未知零售条形码，并可选地用 LLM 规范化名称。
audience: user
entry_point: configure
order: 2
capabilities:
  - upc-and-classification
  - receipt-price-scanning
screens:
  - dialog/reclassify-products
  - settings/llm
---

![新建商品表单，显示标准化命名提示和实时重复检测](../assets/product-form.png)

在**采购**模式下扫描未知的零售条形码时，itemized 会在 **Open Facts** 数据库（**OpenFoodFacts**、**OpenProductsFacts**、**OpenBeautyFacts** 和 **OpenPetFoodFacts**）中查询 UPC/EAN，并预填商品详情，省去手动输入。匹配横幅会显示提供结果的数据库名称。

## 配置可选 AI 分类

开箱即用时，Open Facts 数据库会提供原始商品名称和品牌。若要自动把名称规范化为你的 `品名, 品种, 细节` 风格、建议最匹配的**分类**和**位置**，并在购物模式下匹配小票照片：

1. 打开**设置 → AI 与分类**。
2. 选择快速设置预设（或手动选择 **Anthropic**、**OpenAI**、**Gemini** 或**兼容 OpenAI**）：
   - **Google Gemini（推荐 · 免费额度）**：为商品分类和小票视觉预填 `gemini-flash-lite-latest`，并提供在 Google AI Studio 创建免费 API 密钥的链接（无需信用卡；付费用户可以把**小票匹配模型**换成更强的视觉模型来处理复杂小票）。免费额度的请求可能被 Google 用于改进其模型。
   - **Groq（免费额度 · 快速命名）**：预填 `https://api.groq.com/openai/v1`，使用可编辑的快速文本模型，并提供 Groq Console 链接（无需信用卡；除非使用支持视觉的模型，否则请把**小票匹配模型**留空）。
   - **Ollama（本地 · 隐私保护）**：预填 `http://ollama:11434/v1`，用于自托管本地推理，无需 API 密钥。
3. 粘贴 **API 密钥**（如需要），并按需调整**商品分类模型**、**小票匹配模型**（留空以禁用小票匹配）或**基础 URL（可选）**。
4. 点击**测试连接**在保存前验证分类和视觉能力，然后选择**保存 AI 设置**。

也可以通过环境变量配置这些选项（`LLM_PROVIDER`、`LLM_MODEL`、`LLM_RECEIPT_MODEL`、`LLM_BASE_URL`、`LLM_API_KEY`）。清空 `LLM_MODEL` 只会禁用分类，清空 `LLM_RECEIPT_MODEL` 只会禁用小票匹配，清空 `LLM_PROVIDER` 会同时禁用两者。参见[配置参考](../self-hosting/configuration.md)。

## 家庭语言行为

OpenFoodFacts 本地化标题查询、LLM 商品命名和重新分类以及小票匹配遵循**家庭语言**设置（`DEFAULT_LANGUAGE` 或**设置 → 常规**），而不是单个用户的语言偏好，从而让共享家庭目录的名称保持一致。设置为受支持的语言时，OpenFoodFacts 优先使用本地化标题（`product_name_<lang>` / `generic_name_<lang>`），AI 提示词也会用该语言规范化名称；小票匹配还支持欧洲式逗号小数（例如 `10,99` 和 `1,44 kg`）以及本地化单位缩写。设置为**自动**时，itemized 会保留现有目录项的语言（目录为空时保留扫描到的商品标题），而不是把名称翻译成英语。

## 批量重新分类现有商品

配置 LLM 提供商后：

1. 在任意桌面或移动端列表视图中选择一个或多个商品。
2. 在批量操作栏中打开**更多**并点击**重新分类**。
3. 在**重新分类商品**弹窗中检查建议的标准化名称。可以编辑任意目标名称、取消勾选要跳过的行，并查看实时的**重命名**或**合并**徽标。
4. 确认后一次性应用所有选中的更改。
