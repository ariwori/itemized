---
title: 故障排查
summary: 解決手機攝像頭掃碼、Zebra 標籤列印、OIDC 登入和資料庫許可權等常見問題。
---

![itemized 庫存儀表板](../assets/inventory.png)

家庭使用和自託管中最常見問題的快速修復方法。

## 手機攝像頭條形碼掃描器無法啟動

現代移動瀏覽器（包括 iOS Safari 和 iOS 上的 Chrome）會阻止在純 `http://` 區域網地址上使用 `navigator.mediaDevices`。請將 itemized 放在 **HTTPS** 反向代理之後（Caddy、nginx、Traefik 或 Tailscale Serve），並把 `BASE_URL` 設定為你的 `https://` 地址。參見[反向代理與 TLS](../self-hosting/README.md#3-reverse-proxy-and-tls)。

## 列印的二維碼標籤打開了錯誤的 URL

在**設定 → 例項配置**中將**基礎 URL**（或容器環境中的 `BASE_URL`）設定為完整的 HTTPS URL，末尾不要帶斜槓，然後重新列印標籤。設定後 `BASE_URL` 優先於設定介面中的值，並使該欄位變為只讀。切勿使用 Home Assistant 的 `/api/hassio_ingress/<token>` URL：這些令牌會輪換，且會被應用拒絕。

## Zebra 印表機測試列印失敗

- 確認 itemized 伺服器可以訪問印表機的區域網 IP 和埠（Zebra ZSB IPP 為 `631`，原始 TCP ZPL 為 `9100`）。
- 在 Docker 或 Unraid 中，使用允許向印表機子網發起區域網出站流量的 bridge 或 host 網路。
- 確認印表機已開機並裝入標籤紙。

## OIDC 回撥失敗

確保身份提供商允許的 Redirect URI 與 `<BASE_URL>/api/auth/oidc/callback` 完全一致，並且 `BASE_URL` 與瀏覽器訪問的公開 HTTPS URL 一致。使用 `BASE_PATH` 時，請在 `BASE_URL` 中包含該子路徑。

## 子路徑下的資源或連結失效

將 `BASE_PATH` 設定為公開字首（例如 `/itemized`），並在 `BASE_URL` 中包含同一子路徑。反向代理可以保留或剝離該字首，兩種方式都支援。如果代理保留字首，外部健康檢查可以使用 `/<prefix>/up`。參見[子路徑與 Home Assistant Ingress](../self-hosting/README.md#subpath-and-home-assistant-ingress)。

## 在 Home Assistant Ingress 後登入狀態丟失

Home Assistant 會為每個會話簽發新的 `/api/hassio_ingress/<token>` 字首，而 itemized 的會話 Cookie 只在當前字首下有效。令牌變化時請重新登入，併為列印標籤使用穩定的直連 URL，而不是 Ingress URL。

## 資料庫或媒體目錄無法寫入

確認執行 itemized 的使用者對 `/srv/itemized/itemized.db` 和 `/srv/itemized/media` 具有寫許可權。容器部署請檢查 `PUID` 和 `PGID` 是否與掛載的宿主資料目錄所有者一致（Unraid 常用 `PUID=99`、`PGID=100`）。
