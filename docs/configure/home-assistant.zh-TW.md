---
title: Home Assistant 整合
summary: 通過 HACS 將 itemized 連線到 Home Assistant，支援一鍵配對、即時更新、感測器、日曆、雙向購物清單、原生操作和藍圖。
---

![設定頁面，顯示左側導航和賬戶與偏好面板](../assets/settings.png)

[`itemized-hass`](https://github.com/itemizedapp/itemized-hass) 自定義整合可以把任何 itemized 伺服器——或第一方 [Home Assistant 應用](../self-hosting/home-assistant.md)——連線到 Home Assistant，提供即時更新、實體和原生操作。更喜歡不使用自定義元件？關於純 REST 的 YAML 配置，參見 [API 令牌與整合](api-tokens-and-integrations.md)和 [Home Assistant 藍圖](home-assistant-blueprints.md)。

## 通過 HACS 安裝

1. 在 Home Assistant 中開啟 HACS 並搜尋 **itemized**；如果預設商店中還沒有，也可以將 `https://github.com/itemizedapp/itemized-hass` 新增為自定義整合倉庫（或使用 [My Home Assistant HACS 連結](https://my.home-assistant.io/redirect/hacs_repository/?owner=itemizedapp&repository=itemized-hass&category=integration)）。
2. 下載整合並重啟 Home Assistant。

手動安裝可以將 `itemizedapp/itemized-hass` 中的 `custom_components/itemized` 複製到 `config/custom_components/`，然後重啟。

## 連線與配對

開啟**設定 → 裝置與服務 → 新增整合 → itemized**（或點選[新增整合](https://my.home-assistant.io/redirect/config_flow_start/?domain=itemized)）：

- **本地 Home Assistant 應用**：itemized-hass 會自動發現正在執行的本地應用，無需 Docker 主機名或公開埠。請先確保 Home Assistant 管理員從側邊欄開啟過該應用一次。
- **外部 itemized 伺服器**：輸入伺服器的直連 URL（例如 `https://itemized.example.com`）。不要貼上 `/api/hassio_ingress/...` 或 `/app/...` URL。

當提示時，請點選批准連結（或在 itemized 中開啟 `/pair/<code>`）來批准 `XXXX-XXXX` 配對碼。itemized 會自動簽發專用的 `itm_...` 個人 API 令牌，也可以作為後備手動輸入令牌。

## 實體與即時同步

當伺服器支援 `GET /api/events`（`events.stream`）時，整合會保持一個後臺伺服器傳送事件流，在 `inventory.changed` 和 `shopping_list.changed` 時立即更新，並且支援可配置的回退輪詢（30–3600 秒）：

- **感測器**：**即將到期**、**已過期**、**購物清單**和**在庫物品**（帶 `products` 屬性）。
- **日曆**：`calendar.itemized_expirations` 顯示即將到來的到期日。
- **待辦**：`todo.itemized_shopping_list` 用於雙向同步購物清單。

## 原生操作、Assist 與藍圖

可以在自動化、指令碼或 Assist / LLM 流程中直接使用六個 Home Assistant 操作：

- `itemized.resolve_product` — 在執行變更前將商品名稱解析為排序後的候選項。
- `itemized.consume_item` — 消耗指定物品或最早到期的物品。
- `itemized.add_item` — 新增庫存，並設定數量、位置、到期日和備註。
- `itemized.snooze_item` — 將單個物品或全部已過期庫存的到期日延後。
- `itemized.toggle_shopping_list` — 新增、移除或切換購物清單成員關係。
- `itemized.print_label` — 列印商品或物品二維碼標籤。

`itemized-hass` 還在 `blueprints/automation/itemized/` 下提供整合原生藍圖，用於可操作的到期通知和商店區域提醒——無需 `rest_command` YAML 或 `secrets.yaml`。

## 重新配置、重新認證與診斷

開啟整合條目選單可以：在本地應用和外部 URL 之間**重新配置**（不會丟失實體）；在令牌被吊銷後**重新認證**；或**下載診斷資訊**（其中 API 令牌會被隱去）。
