---
title: 故障排查
summary: 解决手机摄像头扫码、Zebra 标签打印、OIDC 登录和数据库权限等常见问题。
audience: user
entry_point: configure
order: 5
capabilities:
  - web-ui
screens: []
---

![itemized 库存仪表板](../assets/inventory.png)

家庭使用和自托管中最常见问题的快速修复方法。

## 手机摄像头条形码扫描器无法启动

现代移动浏览器（包括 iOS Safari 和 iOS 上的 Chrome）会阻止在纯 `http://` 局域网地址上使用 `navigator.mediaDevices`。请将 itemized 放在 **HTTPS** 反向代理之后（Caddy、nginx、Traefik 或 Tailscale Serve），并把 `BASE_URL` 设置为你的 `https://` 地址。参见[反向代理与 TLS](../self-hosting/README.md#3-reverse-proxy-and-tls)。

## 打印的二维码标签打开了错误的 URL

在**设置 → 实例配置**中将**基础 URL**（或容器环境中的 `BASE_URL`）设置为完整的 HTTPS URL，末尾不要带斜杠，然后重新打印标签。设置后 `BASE_URL` 优先于设置界面中的值，并使该字段变为只读。切勿使用 Home Assistant 的 `/api/hassio_ingress/<token>` URL：这些令牌会轮换，且会被应用拒绝。

## Zebra 打印机测试打印失败

- 确认 itemized 服务器可以访问打印机的局域网 IP 和端口（Zebra ZSB IPP 为 `631`，原始 TCP ZPL 为 `9100`）。
- 在 Docker 或 Unraid 中，使用允许向打印机子网发起局域网出站流量的 bridge 或 host 网络。
- 确认打印机已开机并装入标签纸。

## OIDC 回调失败

确保身份提供商允许的 Redirect URI 与 `<BASE_URL>/api/auth/oidc/callback` 完全一致，并且 `BASE_URL` 与浏览器访问的公开 HTTPS URL 一致。使用 `BASE_PATH` 时，请在 `BASE_URL` 中包含该子路径。

## 子路径下的资源或链接失效

将 `BASE_PATH` 设置为公开前缀（例如 `/itemized`），并在 `BASE_URL` 中包含同一子路径。反向代理可以保留或剥离该前缀，两种方式都支持。如果代理保留前缀，外部健康检查可以使用 `/<prefix>/up`。参见[子路径与 Home Assistant Ingress](../self-hosting/README.md#subpath-and-home-assistant-ingress)。

## 在 Home Assistant Ingress 后登录状态丢失

Home Assistant 会为每个会话签发新的 `/api/hassio_ingress/<token>` 前缀，而 itemized 的会话 Cookie 只在当前前缀下有效。令牌变化时请重新登录，并为打印标签使用稳定的直连 URL，而不是 Ingress URL。

## 数据库或媒体目录无法写入

确认运行 itemized 的用户对 `/srv/itemized/itemized.db` 和 `/srv/itemized/media` 具有写权限。容器部署请检查 `PUID` 和 `PGID` 是否与挂载的宿主数据目录所有者一致（Unraid 常用 `PUID=99`、`PGID=100`）。
