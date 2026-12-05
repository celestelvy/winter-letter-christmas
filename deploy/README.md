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
