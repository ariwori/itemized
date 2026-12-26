---
title: 家庭账户与 OIDC 单点登录
summary: 管理家庭用户、管理员和成员角色、密码、外观、快捷操作，以及可选的 OpenID Connect 单点登录。
audience: user
entry_point: configure
order: 3
capabilities:
  - user-auth
  - subpath-ingress
screens:
  - settings/account
  - settings/oidc
  - settings/users
---

![设置页面，显示左侧导航和账户与偏好面板](../assets/settings.png)

itemized 支持多个家庭成员，提供**管理员**和**成员**角色、本地密码登录，以及可选的 OIDC 单点登录。

## 由 Home Assistant 管理的账户

当 itemized 通过 `itemized-ha-app` 加载项并以 `AUTH_MODE=home_assistant` 运行时，Home Assistant 会在每个请求中提供当前登录用户。在该模式下：

- 不显示也不接受单独的 itemized 登录、初始设置、退出、OIDC、创建用户、编辑角色或重置密码；这些端点会返回 HTTP 403。
- 已登录用户由 Home Assistant 不可变的用户 ID 标识。**管理员**来自 `system-admin` 组，其他用户都是**成员**；在 Home Assistant 中更改角色和显示名称会在下一个请求生效。
- **账户与偏好**会显示只读的“由 Home Assistant 管理”身份摘要，同时保留**外观**、**快捷操作**和设备本地的**扫描摄像头**可编辑。
- **用户与 SSO**会隐藏 OIDC 卡片、添加用户表单和角色下拉框，但管理员仍可删除已离开或遗留的账户。
- 个人 API 令牌（`itm_...`）仍可用于 Home Assistant 集成、蓝图和 REST 传感器，并可通过浏览器中的 `/pair/<code>`（`POST /api/auth/pairing`）直接批准。其他 Bearer 令牌（包括旧版 itemized 会话令牌）会返回 HTTP 401。转发的主机/协议头只会被 `HA_TRUSTED_PROXIES` 中的对端采信。

将 `AUTH_MODE` 切回 `local` 可恢复正常的 itemized 账户。如果数据库中没有本地密码用户，首次运行的管理员设置会再次出现。关于环境变量和包装层设置，参见 [Home Assistant 模式](../self-hosting/README.md#home-assistant-mode)。

## 更新自己的账户和偏好

每个用户都可以打开**设置 → 账户与偏好**：

- 更新电子邮箱地址或修改密码（输入当前密码，以及至少 8 个字符的新密码）。
- 选择**外观**主题（**跟随系统**、**浅色**或**深色**）。
- 在**已启用**和**已禁用**之间切换**快捷操作**（默认启用，会在列表中显示一键**开封**、**消耗**和**加入购物车**按钮；如果你习惯扫描已打印的标签，可以禁用）。
- 选择**扫描摄像头**（**自动**、**开**或**关**，仅保存在此设备/浏览器上）：**自动**在移动端启动摄像头、在桌面端保持关闭；**开**始终启动（包括桌面摄像头）；**关**保持隐藏，并自动聚焦条形码输入框以使用 USB/蓝牙硬件扫描枪，同时保留手动**摄像头**按钮。

## 管理家庭成员

管理员可以打开**设置 → 用户与 SSO**，使用**家庭用户**卡片：

- 添加新的家庭成员，设置电子邮箱、临时密码和角色（**成员**或**管理员**）。
- 在**成员**和**管理员**之间提升或降级现有用户。
- 删除不再需要访问权限的账户。

成员可以浏览、扫描和管理库存、分类和位置；只有管理员可以访问管理设置面板（常规、用户与 SSO、AI 与分类和标签打印）。

## 连接 OIDC 单点登录

在**设置 → 用户与 SSO → OIDC 单点登录（可选）**中，输入身份提供商（IdP）的 **Issuer URL**、**Client ID** 和 **Client Secret**（支持 Authentik、Authelia、Pocket ID、Keycloak 以及其他 Authorization Code + PKCE 提供商）。将提供商的 Redirect URI 设置为 `<BASE_URL>/api/auth/oidc/callback`。

当 itemized 运行在静态子路径下时，`BASE_URL` 必须包含该子路径（例如 `https://home.example.com/itemized`），这样注册的 Redirect URI 才能与公开 URL 匹配。OIDC 在 `AUTH_MODE=home_assistant` 下不可用；在使用本地认证并位于 Home Assistant 动态 Ingress 前缀后时也不保证可用，因为每个会话会得到不同的回调 URL；请为 OIDC 使用稳定的直连子路径。

设置 Issuer URL 和 Client ID 后，还可以选择配置：

- **OIDC 作用域（Scopes）**（默认为 `openid profile email`；始终包含 `openid`），用于请求 `groups` 或 `entitlements` 等额外作用域。
- **通过 OIDC 登录时自动创建新家庭成员**，在首次登录时自动创建 `member` 账户。
- **强制使用 OIDC 登录**，让登录界面直接跳转到你的 IdP，并禁用本地密码登录。
- **根据 OIDC 用户组分配管理员角色**（默认关闭），用于设置**用户组声明（Groups claim）**（默认为 `groups`；支持 `realm_access.roles` 这样的嵌套点路径，在 ID 令牌中缺失时会回退到 UserInfo 端点）和精确的**管理员用户组**值。每次登录时，匹配的用户会成为**管理员**，其他 OIDC 用户会成为**成员**。访问控制仍由身份提供商负责，最后一名管理员永远不会被降级。

选择**保存 OIDC 设置**以应用更改。
