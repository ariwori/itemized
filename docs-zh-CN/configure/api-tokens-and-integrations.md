---
title: API 令牌与外部集成
summary: 创建长期有效的个人 API 令牌，并将 itemized 连接到 Home Assistant REST 传感器、iOS 快捷指令和自定义脚本。
audience: user
entry_point: configure
order: 7
capabilities:
  - user-auth
  - inventory-catalog
screens:
  - settings/api-tokens
  - pair
  - pair-code
---

![设置页面，显示左侧导航和账户与偏好面板](../assets/settings.png)

个人 API 令牌让外部工具（例如 **Home Assistant**、**iOS 快捷指令**、**Mealie/Tandoor 桥接**或 Shell 脚本）能够以你的身份访问 itemized，而不依赖短期浏览器 Cookie 或本地密码登录（即使启用了**强制使用 OIDC 登录**也可以使用）。

## 创建和吊销令牌

1. 打开**设置 → API 令牌**。
2. 输入描述性的**令牌名称**（例如 `Home Assistant`），并选择可选的有效期（`永不过期`、`30 天后过期`、`90 天后过期`或 `1 年后过期`）。
3. 选择**创建令牌**，立即复制 `itm_...` 值——出于安全考虑，itemized 只保存 SHA-256 哈希，之后不会再次显示明文令牌。
4. 在任意 `/api/*` 请求的 `Authorization` 头中传入令牌：

```bash
curl -H "Authorization: Bearer itm_your_token_here" \
  https://itemized.example.com/api/summary
```

令牌继承你账户的角色（**成员**或**管理员**），并且在网页退出登录和修改密码后仍然有效。如果设备或密钥泄露，可以在**设置 → API 令牌**中点击令牌旁的**吊销**立即使其失效。

## 浏览器配对（`/pair`）

支持浏览器配对流程的客户端（例如 `itemized-hass` Home Assistant 集成）可以通过 `POST /api/auth/pairing` 请求一次性配对码，并在浏览器中打开 `/pair/<code>`。批准请求后会为你的账户签发标准的 `itm_...` 个人 API 令牌，无需手动复制密钥。

## Home Assistant 集成

对于大多数场景，请安装第一方 [Home Assistant 集成](home-assistant.md)（通过 HACS 安装 `itemized-hass`），获得本地应用自动发现、`/pair` 浏览器配对、SSE 实时同步、传感器、到期日历、双向 `todo` 购物清单和原生操作。

更喜欢**不依赖 HACS** 的 YAML 配置？itemized 提供了专用的 `GET /api/summary` 端点，在同一个 JSON 响应中返回库存、到期和购物清单计数以及精简的商品列表，可以使用 Home Assistant 内置的 **REST** 集成轮询。关于无需 HACS 的可操作通知，参见 [Home Assistant 蓝图](home-assistant-blueprints.md)。

将令牌添加到 Home Assistant 的 `secrets.yaml`：

```yaml
itemized_api_token: "Bearer itm_your_token_here"
```

然后在 `configuration.yaml` 中添加 `rest:` 配置块：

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

### 每日到期提醒自动化示例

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

## iOS 快捷指令和脚本

在 Apple 快捷指令中使用**获取 URL 内容**操作，并在请求头中设置 `Authorization: Bearer itm_...`，可以：

- 通过 `GET /api/summary` 检查今天到期的物品。
- 使用 `GET /api/items?status=in_stock&due_after=2026-12-01&due_before=2026-12-07` 这样的筛选列出单个物品，或通过 `GET /api/items?status=consumed&consumed_after=2026-12-01&consumed_before=2026-12-07` 查看最近消耗的物品。每个物品都会包含 `variant_id`、`variant_name`、`notes` 以及解析后的非敏感 `custom_fields`。
- 通过 `GET /api/products?status=all&q=milk` 按名称或条形码搜索你的储藏物品。
- 通过 `GET /api/resolve?q=milk` 将口头或输入的商品名称解析为排序后的候选项。
- 通过 `POST /api/products/{id}/open-next` 快捷开封某商品最早到期的未开封物品。
- 通过 `POST /api/products/{id}/consume-next` 快捷消耗某商品最早到期的物品。
- 通过 `POST /api/products/{id}/toggle-shopping-list` 将商品固定到购物清单。

`GET /api/integrations` 会报告 `api_version`、`app_version`，以及一个 `capabilities` 对象，其中包括 `items.list`、`items.custom_fields`、`items.notes`、`items.consumed_filters` 和 `summary.next_item_id`。请检查这些布尔值，而不是解析版本号；能力缺失或为 `false` 表示该功能不可用，这样你的自动化可以优雅降级。摘要中的商品还会包含 `next_item_id`，它指向与 `next_due_on_date` 相同的最早到期物品，让操作可以直接定位单个物品而无需再次查询。

出于安全考虑，分类中标记为**敏感**的字段始终会从 `GET /api/items` 和 `GET /api/products` 中省略；如果 `itm_...` 个人 API 令牌请求 `GET /api/products/{id}?include_sensitive=true`，会收到 HTTP `403 Forbidden`。敏感值用于显示和 API 卫生，并非静态加密存储。

完整端点列表参见 [HTTP API 参考](../api.md)。
