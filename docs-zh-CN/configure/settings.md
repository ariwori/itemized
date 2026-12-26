---
title: 设置概览
summary: 浏览个人和管理设置面板：账户、偏好、通知、API 令牌、常规、用户与 SSO、AI 和标签打印。
audience: user
entry_point: configure
order: 4
capabilities:
  - web-ui
  - ui-internationalization
screens:
  - settings
---

![itemized 设置页面，显示左侧子导航和账户与偏好面板](../assets/settings.png)

点击左下角侧边栏底部的电子邮箱地址（或访问 `/settings`）打开**设置**。设置分为左侧导航中的**个人**和**管理**面板（移动端为分组下拉选择器）。每张卡片都有**了解更多**链接，会在页面旁打开对应的指南，且不会丢弃未保存的编辑。

## 个人面板（所有用户）

- **账户与偏好**（`/settings`）：更新电子邮箱地址和密码，选择**外观**主题（**跟随系统**、**浅色**或**深色**），选择界面**语言**（或**默认**以继承实例或浏览器设置），切换一键**快捷操作**（库存列表中的**开封**和**消耗**，以及**购物**中的**加入购物车**），并设置设备本地的**扫描摄像头**默认值（**自动**、**开**或**关**）。参见[家庭账户与 OIDC 单点登录](accounts-and-sso.md)。
- **通知**（`/settings?tab=notifications`）：为浏览器和移动端 PWA 注册 Web Push，发送测试提醒，并安排每日**即将到期与已过期**和**购物清单**摘要。参见[推送通知](push-notifications.md)。
- **API 令牌**（`/settings?tab=api-tokens`）：为 Home Assistant、iOS 快捷指令和脚本创建和吊销长期有效的个人 API 令牌。参见 [API 令牌与 Home Assistant](api-tokens-and-integrations.md)。

## 管理面板（仅管理员）

- **常规**（`/settings?tab=general`）：设置编码到打印二维码中的**基础 URL**、**到期日滚动平均计算次数**、用于格式化和解析价格的家庭**货币**（默认 `USD`）、**家庭语言**（默认**自动（浏览器语言）**；设置 `DEFAULT_LANGUAGE` 包括 `auto` 时或在演示模式下会锁定）、驱动 `/locations` 盘点状态徽标的**位置盘点间隔（天）**（默认 `90`；`0` 禁用逾期盘点提醒），以及用于计算每日通知摘要的家庭**时区**（IANA 名称，例如 `Asia/Shanghai`）。参见[库存与到期跟踪](../use/inventory-and-expiration.md)、[位置与分类](../use/locations-and-categories.md#位置盘点状态)和[推送通知](push-notifications.md)。
- **用户与 SSO**（`/settings?tab=users-sso`）：创建、提升/降级或移除家庭成员账户，并配置可选的 OIDC 单点登录、自动创建账户和强制 OIDC 登录。参见[家庭账户与 OIDC 单点登录](accounts-and-sso.md)。
- **AI 与分类**（`/settings?tab=ai`）：连接 Anthropic、OpenAI、Gemini 或本地 Ollama，用于自动 UPC 规范化和批量重新分类，以及独立的视觉模型用于小票匹配。参见 [UPC 查询与 AI 分类](upc-and-ai.md)。
- **标签打印**（`/settings?tab=printing`）：配置 Zebra、Brother QL、TSPL、CUPS/IPP 或本地浏览器打印机，并用可视化标签设计器自定义布局。参见[标签打印与可视化标签设计器](label-printing.md)。

在界面中保存的设置会覆盖环境变量默认值；仅适用于容器的变量参见[配置参考](../self-hosting/configuration.md)。
