---
title: 設定概覽
summary: 瀏覽個人和管理設定面板：賬戶、語言與偏好、通知、API 令牌、常規、使用者與 SSO、AI 和標籤列印。
---

![itemized 設定頁面，顯示左側子導航和賬戶與偏好面板](../assets/settings.png)

點選左下角側邊欄底部的電子郵箱地址（或訪問 `/settings`）開啟**設定**。設定分為左側導航中的**個人**和**管理**面板（移動端為分組下拉選擇器）。每張卡片都有**瞭解更多**連結，會在頁面旁開啟對應的指南，且不會丟棄未儲存的編輯。

## 個人面板（所有使用者）

- **賬戶與偏好**（`/settings`）：更新電子郵箱地址和密碼，選擇**外觀**主題（**跟隨系統**、**淺色**或**深色**），選擇介面**語言**（或**預設**以繼承例項或瀏覽器設定），切換一鍵**快捷操作**（庫存列表中的**開封**和**消耗**，以及**購物**中的**加入購物車**），並設定裝置本地的**掃描攝像頭**預設值（**自動**、**開**或**關**）。參見[家庭賬戶與 OIDC 單點登入](accounts-and-sso.md)。
- **通知**（`/settings?tab=notifications`）：為瀏覽器和移動端 PWA 註冊 Web Push，傳送測試提醒，並分別安排**即將到期與已過期**和**購物清單**摘要的傳送時間及星期。參見[推送通知](push-notifications.md)。
- **API 令牌**（`/settings?tab=api-tokens`）：為 Home Assistant、iOS 快捷指令和指令碼建立和吊銷長期有效的個人 API 令牌。參見 [API 令牌與 Home Assistant](api-tokens-and-integrations.md)。

## 管理面板（僅管理員）

- **常規**（`/settings?tab=general`）：設定編碼到列印二維碼中的**基礎 URL**、**到期日滾動平均計算次數**、用於格式化和解析價格的家庭**貨幣**（預設 `USD`）、**家庭語言**（預設**自動（瀏覽器語言）**；設定 `DEFAULT_LANGUAGE` 包括 `auto` 時或在演示模式下會鎖定）、驅動 `/locations` 盤點狀態徽標的**位置盤點間隔（天）**（預設 `90`；`0` 停用逾期盤點提醒），以及用於計算每日通知摘要的家庭**時區**（IANA 名稱，例如 `Asia/Shanghai`）。參見[庫存與到期跟蹤](../use/inventory-and-expiration.md)、[位置與分類](../use/locations-and-categories.md#位置盤點狀態)和[推送通知](push-notifications.md)。
- **使用者與 SSO**（`/settings?tab=users-sso`）：建立、提升/降級或移除家庭成員賬戶，並配置可選的 OIDC 單點登入、自動建立賬戶和強制 OIDC 登入。參見[家庭賬戶與 OIDC 單點登入](accounts-and-sso.md)。
- **AI 與分類**（`/settings?tab=ai`）：連線 Anthropic、OpenAI、Gemini 或本地 Ollama，用於自動 UPC 規範化和批次重新分類，以及獨立的視覺模型用於小票匹配。參見 [UPC 查詢與 AI 分類](upc-and-ai.md)。
- **標籤列印**（`/settings?tab=printing`）：配置 Zebra、Brother QL、TSPL、CUPS/IPP 或本地瀏覽器印表機，並用視覺化標籤設計器自定義佈局。參見[標籤列印與視覺化標籤設計器](label-printing.md)。

在介面中儲存的設定會覆蓋環境變數預設值；僅適用於容器的變數參見[配置參考](../self-hosting/configuration.md)。
