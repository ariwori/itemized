---
title: API 令牌與外部整合
summary: 建立長期有效的個人 API 令牌，並將 itemized 連線到 Home Assistant REST 感測器、iOS 快捷指令和自定義指令碼。
---

![設定頁面，顯示左側導航和賬戶與偏好面板](../assets/settings.png)

個人 API 令牌讓外部工具（例如 **Home Assistant**、**iOS 快捷指令**、**Mealie/Tandoor 橋接**或 Shell 指令碼）能夠以你的身份訪問 itemized，而不依賴短期瀏覽器 Cookie 或本地密碼登入（即使啟用了**強制使用 OIDC 登入**也可以使用）。

## 建立和吊銷令牌

1. 開啟**設定 → API 令牌**。
2. 輸入描述性的**令牌名稱**（例如 `Home Assistant`），並選擇可選的有效期（`永不過期`、`30 天后過期`、`90 天后過期`或 `1 年後過期`）。
3. 選擇**建立令牌**，立即複製 `itm_...` 值——出於安全考慮，itemized 只儲存 SHA-256 雜湊，之後不會再次顯示明文令牌。
4. 在任意 `/api/*` 請求的 `Authorization` 頭中傳入令牌：

```bash
curl -H "Authorization: Bearer itm_your_token_here" \
  https://itemized.example.com/api/summary
```

令牌繼承你賬戶的角色（**成員**或**管理員**），並且在網頁退出登入和修改密碼後仍然有效。如果裝置或金鑰洩露，可以在**設定 → API 令牌**中點選令牌旁的**吊銷**立即使其失效。

## 瀏覽器配對（`/pair`）

支援瀏覽器配對流程的客戶端（例如 `itemized-hass` Home Assistant 整合）可以通過 `POST /api/auth/pairing` 請求一次性配對碼，並在瀏覽器中開啟 `/pair/<code>`。批准請求後會為你的賬戶簽發標準的 `itm_...` 個人 API 令牌，無需手動複製金鑰。

## Home Assistant 整合

對於大多數場景，請安裝第一方 [Home Assistant 整合](home-assistant.md)（通過 HACS 安裝 `itemized-hass`），獲得本地應用自動發現、`/pair` 瀏覽器配對、SSE 即時同步、感測器、到期日曆、雙向 `todo` 購物清單和原生操作。

更喜歡**不依賴 HACS** 的 YAML 配置？itemized 提供了專用的 `GET /api/summary` 端點，在同一個 JSON 響應中返回庫存、到期和購物清單計數以及精簡的商品列表，可以使用 Home Assistant 內建的 **REST** 整合輪詢。關於無需 HACS 的可操作通知，參見 [Home Assistant 藍圖](home-assistant-blueprints.md)。

將令牌新增到 Home Assistant 的 `secrets.yaml`：

```yaml
itemized_api_token: "Bearer itm_your_token_here"
```

然後在 `configuration.yaml` 中新增 `rest:` 配置塊：

```yaml
rest:
  - resource: https://itemized.example.com/api/summary
    scan_interval: 300
    headers:
      Authorization: !secret itemized_api_token
    sensor:
      - name: "Itemized Due Soon"
        unique_id: itemized_due_soon
        value_template: "{{ value_json.counts.due_soon }}"
        json_attributes:
          - due_soon_products
        icon: mdi:clock-alert-outline

      - name: "Itemized Overdue"
        unique_id: itemized_overdue
        value_template: "{{ value_json.counts.overdue }}"
        json_attributes:
          - overdue_products
        icon: mdi:alert-circle-outline

      - name: "Itemized Shopping List"
        unique_id: itemized_shopping_list
        value_template: "{{ value_json.counts.shopping_list }}"
        json_attributes:
          - shopping_list_products
        icon: mdi:cart-outline

      - name: "Itemized In Stock Items"
        unique_id: itemized_in_stock_items
        value_template: "{{ value_json.counts.in_stock_items }}"
        icon: mdi:package-variant-closed
```

### 每日到期提醒自動化示例

```yaml
automation:
  - alias: "Itemized: Daily expiring food digest"
    trigger:
      - platform: time
        at: "08:30:00"
    condition:
      - condition: template
        value_template: >
          {{ (states('sensor.itemized_overdue') | int(0)) > 0
             or (states('sensor.itemized_due_soon') | int(0)) > 0 }}
    action:
      - service: notify.mobile_app_your_phone
        data:
          title: "Pantry check"
          message: >
            {{ states('sensor.itemized_overdue') }} overdue and
            {{ states('sensor.itemized_due_soon') }} due soon in itemized.
```

## iOS 快捷指令和指令碼

在 Apple 快捷指令中使用**獲取 URL 內容**操作，並在請求頭中設定 `Authorization: Bearer itm_...`，可以：

- 通過 `GET /api/summary` 檢查今天到期的物品。
- 使用 `GET /api/items?status=in_stock&due_after=2026-12-01&due_before=2026-12-07` 這樣的篩選列出單個物品，或通過 `GET /api/items?status=consumed&consumed_after=2026-12-01&consumed_before=2026-12-07` 檢視最近消耗的物品。每個物品都會包含 `variant_id`、`variant_name`、`notes` 以及解析後的非敏感 `custom_fields`。
- 通過 `GET /api/products?status=all&q=milk` 按名稱或條形碼搜尋你的儲藏物品。
- 通過 `GET /api/resolve?q=milk` 將口頭或輸入的商品名稱解析為排序後的候選項。
- 通過 `POST /api/products/{id}/open-next` 快捷開封某商品最早到期的未開封物品。
- 通過 `POST /api/products/{id}/consume-next` 快捷消耗某商品最早到期的物品。
- 通過 `POST /api/products/{id}/toggle-shopping-list` 將商品固定到購物清單。

`GET /api/integrations` 會報告 `api_version`、`app_version`，以及一個 `capabilities` 物件，其中包括 `items.list`、`items.custom_fields`、`items.notes`、`items.consumed_filters` 和 `summary.next_item_id`。請檢查這些布林值，而不是解析版本號；能力缺失或為 `false` 表示該功能不可用，這樣你的自動化可以優雅降級。摘要中的商品還會包含 `next_item_id`，它指向與 `next_due_on_date` 相同的最早到期物品，讓操作可以直接定位單個物品而無需再次查詢。

出於安全考慮，分類中標記為**敏感**的欄位始終會從 `GET /api/items` 和 `GET /api/products` 中省略；如果 `itm_...` 個人 API 令牌請求 `GET /api/products/{id}?include_sensitive=true`，會收到 HTTP `403 Forbidden`。敏感值用於顯示和 API 衛生，並非靜態加密儲存。

完整端點列表參見 [HTTP API 參考](../api.md)。
