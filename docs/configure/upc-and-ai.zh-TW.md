---
title: UPC 查詢與 AI 分類
summary: 自動在 Open Facts 資料庫中查詢未知零售條形碼，並可選地用 LLM 規範化名稱。
---

![新建商品表單，顯示標準化命名提示和即時重複檢測](../assets/product-form.png)

在**採購**模式下掃描未知的零售條形碼時，itemized 會在 **Open Facts** 資料庫（**OpenFoodFacts**、**OpenProductsFacts**、**OpenBeautyFacts** 和 **OpenPetFoodFacts**）中查詢 UPC/EAN，並預填商品詳情，省去手動輸入。匹配橫幅會顯示提供結果的資料庫名稱。

## 配置可選 AI 分類

開箱即用時，Open Facts 資料庫會提供原始商品名稱和品牌。若要自動把名稱規範化為你的 `品名, 品種, 細節` 風格、建議最匹配的**分類**和**位置**，並在購物模式下匹配小票照片：

1. 開啟**設定 → AI 與分類**。
2. 選擇快速設定預設（或手動選擇 **Anthropic**、**OpenAI**、**Gemini** 或**相容 OpenAI**）：
   - **Google Gemini（推薦 · 免費額度）**：為商品分類和小票視覺預填 `gemini-flash-lite-latest`，並提供在 Google AI Studio 建立免費 API 金鑰的連結（無需信用卡；付費使用者可以把**小票匹配模型**換成更強的視覺模型來處理複雜小票）。免費額度的請求可能被 Google 用於改進其模型。
   - **Groq（免費額度 · 快速命名）**：預填 `https://api.groq.com/openai/v1`，使用可編輯的快速文本模型，並提供 Groq Console 連結（無需信用卡；除非使用支援視覺的模型，否則請把**小票匹配模型**留空）。
   - **Ollama（本地 · 隱私保護）**：預填 `http://ollama:11434/v1`，用於自託管本地推理，無需 API 金鑰。
3. 貼上 **API 金鑰**（如需要），並按需調整**商品分類模型**、**小票匹配模型**（留空以停用小票匹配）或**基礎 URL（可選）**。
4. 點選**測試連線**在儲存前驗證分類和視覺能力，然後選擇**儲存 AI 設定**。

也可以通過環境變數配置這些選項（`LLM_PROVIDER`、`LLM_MODEL`、`LLM_RECEIPT_MODEL`、`LLM_BASE_URL`、`LLM_API_KEY`）。清空 `LLM_MODEL` 只會停用分類，清空 `LLM_RECEIPT_MODEL` 只會停用小票匹配，清空 `LLM_PROVIDER` 會同時停用兩者。參見[配置參考](../self-hosting/configuration.md)。

## 家庭語言行為

OpenFoodFacts 本地化標題查詢、LLM 商品命名和重新分類以及小票匹配遵循**家庭語言**設定（`DEFAULT_LANGUAGE` 或**設定 → 常規**），而不是單個使用者的語言偏好，從而讓共享家庭目錄的名稱保持一致。設定為受支援的語言時，OpenFoodFacts 優先使用本地化標題（`product_name_<lang>` / `generic_name_<lang>`），AI 提示詞也會用該語言規範化名稱；小票匹配還支援歐洲式逗號小數（例如 `10,99` 和 `1,44 kg`）以及本地化單位縮寫。設定為**自動**時，itemized 會保留現有目錄項的語言（目錄為空時保留掃描到的商品標題），而不是把名稱翻譯成英語。

## 批次重新分類現有商品

配置 LLM 提供商後：

1. 在任意桌面或移動端列表檢視中選擇一個或多個商品。
2. 在批次操作欄中開啟**更多**並點選**重新分類**。
3. 在**重新分類商品**彈窗中檢查建議的標準化名稱。可以編輯任意目標名稱、取消勾選要跳過的行，並檢視即時的**重新命名**或**合併**徽標。
4. 確認後一次性應用所有選中的更改。
