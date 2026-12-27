---
title: 家庭賬戶與 OIDC 單點登入
summary: 管理家庭使用者、管理員和成員角色、密碼、外觀、快捷操作，以及可選的 OpenID Connect 單點登入。
---

![設定頁面，顯示左側導航和賬戶與偏好面板](../assets/settings.png)

itemized 支援多個家庭成員，提供**管理員**和**成員**角色、本地密碼登入，以及可選的 OIDC 單點登入。

## 由 Home Assistant 管理的賬戶

當 itemized 通過 `itemized-ha-app` 載入項並以 `AUTH_MODE=home_assistant` 執行時，Home Assistant 會在每個請求中提供當前登入使用者。在該模式下：

- 不顯示也不接受單獨的 itemized 登入、初始設定、退出、OIDC、建立使用者、編輯角色或重置密碼；這些端點會返回 HTTP 403。
- 已登入使用者由 Home Assistant 不可變的使用者 ID 標識。**管理員**來自 `system-admin` 組，其他使用者都是**成員**；在 Home Assistant 中更改角色和顯示名稱會在下一個請求生效。
- **賬戶與偏好**會顯示只讀的“由 Home Assistant 管理”身份摘要，同時保留**外觀**、**快捷操作**和裝置本地的**掃描攝像頭**可編輯。
- **使用者與 SSO**會隱藏 OIDC 卡片、新增使用者表單和角色下拉框，但管理員仍可刪除已離開或遺留的賬戶。
- 個人 API 令牌（`itm_...`）仍可用於 Home Assistant 整合、藍圖和 REST 感測器，並可通過瀏覽器中的 `/pair/<code>`（`POST /api/auth/pairing`）直接批准。其他 Bearer 令牌（包括舊版 itemized 會話令牌）會返回 HTTP 401。轉發的主機/協議頭只會被 `HA_TRUSTED_PROXIES` 中的對端採信。

將 `AUTH_MODE` 切回 `local` 可恢復正常的 itemized 賬戶。如果資料庫中沒有本地密碼使用者，首次執行的管理員設定會再次出現。關於環境變數和包裝層設定，參見 [Home Assistant 模式](../self-hosting/README.md#home-assistant-mode)。

## 更新自己的賬戶和偏好

每個使用者都可以開啟**設定 → 賬戶與偏好**：

- 更新電子郵箱地址或修改密碼（輸入當前密碼，以及至少 8 個字元的新密碼）。
- 選擇**外觀**主題（**跟隨系統**、**淺色**或**深色**）。
- 在**已啟用**和**已停用**之間切換**快捷操作**（預設啟用，會在列表中顯示一鍵**開封**、**消耗**和**加入購物車**按鈕；如果你習慣掃描已列印的標籤，可以停用）。
- 選擇**掃描攝像頭**（**自動**、**開**或**關**，僅儲存在此裝置/瀏覽器上）：**自動**在移動端啟動攝像頭、在桌面端保持關閉；**開**始終啟動（包括桌面攝像頭）；**關**保持隱藏，並自動聚焦條形碼輸入框以使用 USB/藍牙硬體掃描槍，同時保留手動**攝像頭**按鈕。

## 管理家庭成員

管理員可以開啟**設定 → 使用者與 SSO**，使用**家庭使用者**卡片：

- 新增新的家庭成員，設定電子郵箱、臨時密碼和角色（**成員**或**管理員**）。
- 在**成員**和**管理員**之間提升或降級現有使用者。
- 刪除不再需要訪問許可權的賬戶。

成員可以瀏覽、掃描和管理庫存、分類和位置；只有管理員可以訪問管理設定面板（常規、使用者與 SSO、AI 與分類和標籤列印）。

## 連線 OIDC 單點登入

在**設定 → 使用者與 SSO → OIDC 單點登入（可選）**中，輸入身份提供商（IdP）的 **Issuer URL**、**Client ID** 和 **Client Secret**（支援 Authentik、Authelia、Pocket ID、Keycloak 以及其他 Authorization Code + PKCE 提供商）。將提供商的 Redirect URI 設定為 `<BASE_URL>/api/auth/oidc/callback`。

當 itemized 執行在靜態子路徑下時，`BASE_URL` 必須包含該子路徑（例如 `https://home.example.com/itemized`），這樣註冊的 Redirect URI 才能與公開 URL 匹配。OIDC 在 `AUTH_MODE=home_assistant` 下不可用；在使用本地認證並位於 Home Assistant 動態 Ingress 字首後時也不保證可用，因為每個會話會得到不同的回撥 URL；請為 OIDC 使用穩定的直連子路徑。

設定 Issuer URL 和 Client ID 後，還可以選擇配置：

- **OIDC 作用域（Scopes）**（預設為 `openid profile email`；始終包含 `openid`），用於請求 `groups` 或 `entitlements` 等額外作用域。
- **通過 OIDC 登入時自動建立新家庭成員**，在首次登入時自動建立 `member` 賬戶。
- **強制使用 OIDC 登入**，讓登入介面直接跳轉到你的 IdP，並停用本地密碼登入。
- **根據 OIDC 使用者組分配管理員角色**（預設關閉），用於設定**使用者組宣告（Groups claim）**（預設為 `groups`；支援 `realm_access.roles` 這樣的巢狀點路徑，在 ID 令牌中缺失時會回退到 UserInfo 端點）和精確的**管理員使用者組**值。每次登入時，匹配的使用者會成為**管理員**，其他 OIDC 使用者會成為**成員**。訪問控制仍由身份提供商負責，最後一名管理員永遠不會被降級。

選擇**儲存 OIDC 設定**以應用更改。
