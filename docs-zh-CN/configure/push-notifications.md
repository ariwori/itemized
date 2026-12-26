---
title: 推送通知
summary: 在 iOS、Android 和桌面端启用每日 PWA 推送摘要，包含即将到期物品和购物清单。
audience: user
entry_point: configure
order: 5
capabilities:
  - push-notifications
  - subpath-ingress
screens:
  - settings/notifications
---

![设置通知面板，显示设备注册和每日摘要计划](../assets/settings-notifications.png)

itemized 使用标准 Web Push（VAPID）将每个用户的每日摘要推送直接发送到手机或桌面浏览器——无需外部推送服务账户或 API 密钥。

## 前提条件

- **必须使用 HTTPS**：浏览器只允许在 HTTPS（或 `localhost`）上注册 Web Push。请将 itemized 置于反向代理、Tailscale HTTPS 或 Cloudflare Tunnel 之后。参见[自托管：反向代理与 TLS](../self-hosting/README.md#3-reverse-proxy-and-tls)。
- **iOS 主屏幕应用**：在 iPhone 和 iPad 上，Safari 要求先把 itemized 安装到主屏幕（**分享 → 添加到主屏幕**），并从该图标打开后，才能启用通知。参见[在手机上安装 itemized](../get-started/install-pwa.md)。

## 注册设备

1. 在需要接收提醒的设备上打开**设置 → 通知**。
2. 选择**在此设备上启用**，并授予浏览器通知权限。
3. 点击**发送测试通知**确认端到端送达。

每个家庭成员管理自己注册的设备，并可随时在**设置 → 通知**中移除旧设备。过期的浏览器订阅会被自动清理。

## 每日摘要计划

在**每日摘要计划**下，配置你想要接收的内容和时间：

- **即将到期与已过期物品**：当有物品即将到期或已过期时发送每日摘要，点击后直接打开**即将到期**或**已过期**。有单独名称的物品在提醒预览中显示为 `商品名称（物品名称）`，未命名的物品显示 `商品名称`。没有即将到期物品时会自动跳过。
- **购物清单 / 低库存**：当商品在购物清单上时发送单独的每日提醒，点击后直接打开**购物清单**。清单为空时跳过。
- **每日发送时间**：选择 24 小时制的发送时间（默认 `08:30`），按家庭时区计算。在**设置 → 常规**中设置 IANA **时区**（例如 `Asia/Shanghai`），以使用不同于服务器本地时区的区域；留空则回退到服务器的 `TZ`。

选择**保存摘要偏好**以应用更改。推送通知在[演示模式](../get-started/demo-mode.md)下禁用。
