---
title: Home Assistant 集成
summary: 通过 HACS 将 itemized 连接到 Home Assistant，支持一键配对、实时更新、传感器、日历、双向购物清单、原生操作和蓝图。
audience: user
entry_point: configure
order: 6
capabilities:
  - subpath-ingress
  - integration-discovery
  - user-auth
  - inventory-catalog
screens: []
---

![设置页面，显示左侧导航和账户与偏好面板](../assets/settings.png)

[`itemized-hass`](https://github.com/itemizedapp/itemized-hass) 自定义集成可以把任何 itemized 服务器——或第一方 [Home Assistant 应用](../self-hosting/home-assistant.md)——连接到 Home Assistant，提供实时更新、实体和原生操作。更喜欢不使用自定义组件？关于纯 REST 的 YAML 配置，参见 [API 令牌与集成](api-tokens-and-integrations.md)和 [Home Assistant 蓝图](home-assistant-blueprints.md)。

## 通过 HACS 安装

1. 在 Home Assistant 中打开 HACS 并搜索 **itemized**；如果默认商店中还没有，也可以将 `https://github.com/itemizedapp/itemized-hass` 添加为自定义集成仓库（或使用 [My Home Assistant HACS 链接](https://my.home-assistant.io/redirect/hacs_repository/?owner=itemizedapp&repository=itemized-hass&category=integration)）。
2. 下载集成并重启 Home Assistant。

手动安装可以将 `itemizedapp/itemized-hass` 中的 `custom_components/itemized` 复制到 `config/custom_components/`，然后重启。

## 连接与配对

打开**设置 → 设备与服务 → 添加集成 → itemized**（或点击[添加集成](https://my.home-assistant.io/redirect/config_flow_start/?domain=itemized)）：

- **本地 Home Assistant 应用**：itemized-hass 会自动发现正在运行的本地应用，无需 Docker 主机名或公开端口。请先确保 Home Assistant 管理员从侧边栏打开过该应用一次。
- **外部 itemized 服务器**：输入服务器的直连 URL（例如 `https://itemized.example.com`）。不要粘贴 `/api/hassio_ingress/...` 或 `/app/...` URL。

当提示时，请点击批准链接（或在 itemized 中打开 `/pair/<code>`）来批准 `XXXX-XXXX` 配对码。itemized 会自动签发专用的 `itm_...` 个人 API 令牌，也可以作为后备手动输入令牌。

## 实体与实时同步

当服务器支持 `GET /api/events`（`events.stream`）时，集成会保持一个后台服务器发送事件流，在 `inventory.changed` 和 `shopping_list.changed` 时立即更新，并且支持可配置的回退轮询（30–3600 秒）：

- **传感器**：**即将到期**、**已过期**、**购物清单**和**在库物品**（带 `products` 属性）。
- **日历**：`calendar.itemized_expirations` 显示即将到来的到期日。
- **待办**：`todo.itemized_shopping_list` 用于双向同步购物清单。

## 原生操作、Assist 与蓝图

可以在自动化、脚本或 Assist / LLM 流程中直接使用六个 Home Assistant 操作：

- `itemized.resolve_product` — 在执行变更前将商品名称解析为排序后的候选项。
- `itemized.consume_item` — 消耗指定物品或最早到期的物品。
- `itemized.add_item` — 添加库存，并设置数量、位置、到期日和备注。
- `itemized.snooze_item` — 将单个物品或全部已过期库存的到期日延后。
- `itemized.toggle_shopping_list` — 添加、移除或切换购物清单成员关系。
- `itemized.print_label` — 打印商品或物品二维码标签。

`itemized-hass` 还在 `blueprints/automation/itemized/` 下提供集成原生蓝图，用于可操作的到期通知和商店区域提醒——无需 `rest_command` YAML 或 `secrets.yaml`。

## 重新配置、重新认证与诊断

打开集成条目菜单可以：在本地应用和外部 URL 之间**重新配置**（不会丢失实体）；在令牌被吊销后**重新认证**；或**下载诊断信息**（其中 API 令牌会被隐去）。
