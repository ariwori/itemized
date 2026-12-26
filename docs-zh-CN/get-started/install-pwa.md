---
title: 在手机上安装 itemized
summary: 将 itemized 添加到 iOS 或 Android 主屏幕，作为全屏渐进式 Web 应用（PWA）使用。
audience: user
entry_point: get-started
order: 2
capabilities:
  - web-ui
screens: []
---

![itemized 在手机上的界面，顶部为库存和购物标签，底部为扫码栏](../assets/mobile-pwa.png)

itemized 可作为渐进式 Web 应用（PWA）安装，专为在超市或食品储藏柜前单手操作而设计。

## 安装前

移动浏览器在纯 `http://` 局域网地址上会禁用实时摄像头条形码扫描。请先确保实例通过**HTTPS**反向代理提供服务，再安装到手机。参见[自托管：反向代理与 TLS](../self-hosting/README.md#3-reverse-proxy-and-tls)。

## 在 iOS（Safari）上安装

1. 在 **Safari** 中打开 itemized 的 HTTPS 地址。
2. 点击 Safari 工具栏中的**分享**按钮。
3. 向下滚动并点击**添加到主屏幕**。
4. 确认名称（**itemized**）并点击**添加**。

从主屏幕启动后，itemized 会以全屏运行，支持安全区域，不再显示浏览器界面。

## 在 Android（Chrome）上安装

1. 在 **Chrome** 中打开 itemized 的 HTTPS 地址。
2. 点击**安装应用**横幅，或打开三点菜单并选择**添加到主屏幕**。
3. 确认**安装**。

## 手机上的离线用户指南

加载过一次后，itemized 应用内的用户指南即可离线使用，即使没有信号也能查看工作流程或键盘快捷键。
