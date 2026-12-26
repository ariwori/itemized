---
title: 演示模式
summary: 使用预置的家庭示例数据体验 itemized，数据每小时自动重置。
audience: user
entry_point: get-started
order: 3
capabilities:
  - demo-mode
screens: []
---

![使用家庭库存示例数据运行的 itemized](../assets/inventory.png)

演示模式让任何人都能体验 itemized，无需创建账户，也不会影响正式数据库。公共演示站点位于 [demo.itemizedapp.com](https://demo.itemizedapp.com)。

## 包含的内容

- **无需登录**：访客会自动以演示家庭的管理员身份登录。
- **家庭示例数据**：预置的位置（*厨房*、*食品储藏柜*、*冰箱*、*冷冻室*）、分类、三个示例商店（*Neighborhood Market*、*Valley Bulk Club* 和 *Corner Co-op*）、带多种规格和条形码的商品、多年价格历史与归一化单价跟踪，以及有库存、即将到期和已过期的物品。
- **窗口顶部重置倒计时**：窗口最上方（桌面端和移动端均位于 `itemized` 标志和页眉上方）有一条通栏横幅，显示示例数据何时重置为初始状态。在移动端它会占用设备的安全区域。

## 演示模式下的沙盒化操作

为保证公共演示的安全，对外集成和破坏性账户操作都被限制：

- 禁止修改账户电子邮箱和密码。
- 无法修改 OIDC 设置，且禁用 OIDC 登录。
- 无法通过界面或 `PATCH /api/settings` 修改 LLM 配置。如果运维人员通过环境变量设置了 `LLM_PROVIDER`（以及 `LLM_MODEL` 和/或 `LLM_RECEIPT_MODEL`），访客可以使用运维人员的服务商来使用这些只读功能；否则禁用对外 LLM 调用。`LLM_API_KEY` 和 `LLM_BASE_URL` 永远不会通过界面或 API 暴露。
- 对外 Zebra IPP 和原始 TCP 打印机会被模拟，不会连接局域网主机。
- 实时 Open Facts UPC 查询（OpenFoodFacts、OpenProductsFacts、OpenBeautyFacts 和 OpenPetFoodFacts）限制为每分钟 5 次请求。
- AI UPC 分类、批量重新分类和小票匹配共享独立的限流，每个客户端 IP 每分钟 5 次请求，超出时返回 HTTP `429`。在公共演示中启用 LLM 功能时，请使用低成本模型或设置服务商消费上限。

## 在本地运行演示模式

管理员可以在任意实例上设置 `DEMO_MODE=true`（可选 `DEMO_RESET_INTERVAL=1h`）来启用演示模式。参见[配置参考](../self-hosting/configuration.md)。
