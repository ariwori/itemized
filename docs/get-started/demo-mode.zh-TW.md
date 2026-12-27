---
title: 演示模式
summary: 使用預置的家庭示例資料體驗 itemized，資料每小時自動重置。
---

![使用家庭庫存示例資料執行的 itemized](../assets/inventory.png)

演示模式讓任何人都能體驗 itemized，無需建立賬戶，也不會影響正式資料庫。公共演示站點位於 [demo.itemizedapp.com](https://demo.itemizedapp.com)。

## 包含的內容

- **無需登入**：訪客會自動以演示家庭的管理員身份登入。
- **家庭示例資料**：預置的位置（*廚房*、*食品儲藏櫃*、*冰箱*、*冷凍室*）、分類、三個示例商店（*Neighborhood Market*、*Valley Bulk Club* 和 *Corner Co-op*）、帶多種規格和條形碼的商品、多年價格歷史與歸一化單價跟蹤，以及有庫存、即將到期和已過期的物品。
- **視窗頂部重置倒計時**：視窗最上方（桌面端和移動端均位於 `itemized` 標誌和頁首上方）有一條通欄橫幅，顯示示例資料何時重置為初始狀態。在移動端它會佔用裝置的安全區域。

## 演示模式下的沙盒化操作

為保證公共演示的安全，對外整合和破壞性賬戶操作都被限制：

- 禁止修改賬戶電子郵箱和密碼。
- 無法修改 OIDC 設定，且停用 OIDC 登入。
- 無法通過介面或 `PATCH /api/settings` 修改 LLM 配置。如果運維人員通過環境變數設定了 `LLM_PROVIDER`（以及 `LLM_MODEL` 和/或 `LLM_RECEIPT_MODEL`），訪客可以使用運維人員的服務商來使用這些只讀功能；否則停用對外 LLM 呼叫。`LLM_API_KEY` 和 `LLM_BASE_URL` 永遠不會通過介面或 API 暴露。
- 對外 Zebra IPP 和原始 TCP 印表機會被模擬，不會連線區域網主機。
- 即時 Open Facts UPC 查詢（OpenFoodFacts、OpenProductsFacts、OpenBeautyFacts 和 OpenPetFoodFacts）限制為每分鐘 5 次請求。
- AI UPC 分類、批次重新分類和小票匹配共享獨立的限流，每個客戶端 IP 每分鐘 5 次請求，超出時返回 HTTP `429`。在公共演示中啟用 LLM 功能時，請使用低成本模型或設定服務商消費上限。

## 在本地執行演示模式

管理員可以在任意例項上設定 `DEMO_MODE=true`（可選 `DEMO_RESET_INTERVAL=1h`）來啟用演示模式。參見[配置參考](../self-hosting/configuration.md)。
