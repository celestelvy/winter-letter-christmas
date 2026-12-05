# 线上部署

站点：`https://christmas.iokhd.com/`

服务器使用现有宝塔 Nginx，单独站点配置：

```text
/www/server/panel/vhost/nginx/christmas.iokhd.com.conf
```

网站使用版本目录和软链接：

```text
/www/wwwroot/christmas.iokhd.com/releases/<UTC 时间戳>/
/www/wwwroot/christmas.iokhd.com/current -> releases/<UTC 时间戳>
```

`npm.cmd run build` 生成的 `dist/` 内容上传到新的版本目录，检查后原子替换 `current` 软链接。Nginx 配置参考本目录 `nginx.conf`。旧配置备份在 `/root/christmas-deploy-backups/`；旧版本保留，便于回退。不要将源码、`.env`、SSH 凭据或本地 `.local/` 目录发布到网站。

## HTTPS

证书使用 Let's Encrypt，通过 HTTP webroot 验证：

```text
挑战目录：/www/wwwroot/christmas.iokhd.com/acme
证书：/etc/letsencrypt/live/christmas.iokhd.com/fullchain.pem
私钥：/etc/letsencrypt/live/christmas.iokhd.com/privkey.pem
```

HTTP 自动跳转到 HTTPS，保留 ACME 挑战路径。启用 TLS 1.2/1.3 和 HTTP/2。证书由 `certbot.timer` 自动检查续期，续期成功后通过 `/etc/letsencrypt/renewal-hooks/deploy/reload-christmas-nginx` 检查并重载 Nginx。

检查续期：

```sh
certbot renew --dry-run --cert-name christmas.iokhd.com
systemctl list-timers --all certbot.timer
nginx -t
```

## 线上浏览器检查

```powershell
$env:PLAYWRIGHT_BASE_URL = 'https://christmas.iokhd.com'
npm.cmd run test:browser
```

浏览器测试使用正常 TLS 校验，不忽略证书错误。

## 共享访问计数

页头显示所有访客共用的累计访问次数。每次打开或刷新页面通过 `POST /api/visits` 登记一次；操作调色或切换场景不会增加次数。`GET /api/visits` 只读取数字。数字从功能启用时开始累计，不伪造历史数据。

Python 标准库服务 `visit-counter.py` 仅监听 `127.0.0.1:8767`，由 Nginx 代理 API，SQLite 事务保证并发增加不会丢失。数据保存在 `/var/lib/celestelvy-visits/visits.sqlite3`，独立于网站版本目录，网站更新与服务重启不清零。服务代码安装在 `/opt/celestelvy-visits/`，使用 `celestelvy-visits.service` 开机自启。静态网站单独发布时须另行部署该服务；不可用时显示 `—`。

同一服务也提供分享短链接：`POST /api/share` 保存当前配色、动效与祝福，返回随机短路径；`GET /s/<随机标识>` 还原到带参数的页面链接。数据保存在同一 SQLite 的 `shares` 表中，重启或更新后继续有效。照片不上传到短链接服务。短链接服务不可用时前端自动使用完整参数链接，仍可复制和生成二维码。

```sh
systemctl status celestelvy-visits
curl https://christmas.iokhd.com/api/visits
python3 tests/visit-counter.test.py
```
