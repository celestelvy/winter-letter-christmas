# Celestelvy · A Little Christmas

一棵可以变换颜色、收藏祝福的粒子圣诞树。

**在线体验：[christmas.iokhd.com](https://christmas.iokhd.com/)**

全屏居中的 3D 粒子树，松绿与暖金的冬日配色。桌面端顶部分类工具栏，手机端底部工具栏与可收起的调色面板。

## 功能

- 圣诞树与星云形态切换、点亮动画、点击星光、触摸旋转与缩放。
- 四套预设配色，独立调整树身和星光颜色。
- 流动速度、亮度、飘雪及画质设置。
- 自定义祝福、浏览器本地照片挂件与摄像头手势。
- 圣诞倒数：天、时、分、秒实时更新，手机和桌面均保留。
- 累计访问次数：服务器持久保存，所有访客共享，手机和桌面均显示。
- 方形照片相框，在圣诞树和星河两种形态下环绕显示，点击可放大。
- 配色与祝福链接分享、1200 × 1600 PNG 贺卡导出。
- 分享面板支持短链接、可保存二维码、带扫码入口的高清贺卡和手机系统图片分享。
- 上传照片先按原始像素居中裁剪，再保留最多 2048px 的高清副本；环绕使用轻量纹理，放大时按需加载高清纹理。
- 手机竖屏、横屏、平板、桌面及 2K 大屏适配。

## 开发

需要 Node.js 20.19+ 或 22.12+。

```sh
npm install
npm run dev
```

Windows 若禁止运行 npm.ps1，请使用 npm.cmd。

## 构建与测试

```sh
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

构建输出为 dist/，可部署到静态托管。测试覆盖调色持久化、祝福编辑、分享还原、贺卡导出、照片保存及 11 种屏幕尺寸。

使用说明见 [README-冬日来信.md](./README-冬日来信.md)，Nginx 与证书续期说明见 [deploy/README.md](./deploy/README.md)。

照片默认仅保存在当前浏览器，不随首页的祝福链接上传。照片云分享需自行部署 Supabase 并填写 .env.example 中的配置。

## 致谢

感谢 **@zwxll** 大佬的 GitHub 开源项目。

保留上游 Git 历史；原说明见 [README.upstream.md](./README.upstream.md)。上游拉取时未附 LICENSE，本仓库不擅自为上游代码授予新的许可。
