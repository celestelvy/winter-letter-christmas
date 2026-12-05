# Celestelvy · A Little Christmas

基于 `zwxll/galaxy-christmas-tree` 修改的圣诞互动网页。界面采用松绿底色、奶油白衬线排版和暖金点缀，以全屏居中的粒子树为主体。保留原始 `README.md`、Git 历史和来源说明。

线上访问：`https://christmas.iokhd.com/`。部署与证书续期信息见 `deploy/README.md`。

## 本地运行

需要 Node.js 20.19+ 或 22.12+。

```powershell
cd C:\Users\Revi\christmas-atelier
npm.cmd install
npm.cmd run dev
```

打开终端输出的本地地址，默认 `http://127.0.0.1:5173/`。Windows 如果阻止执行 `npm.ps1`，请使用以上 `npm.cmd` 命令。

## 已实现

- 动态 3D 粒子圣诞树、自底向上的点亮动画、星云散开和点击星光。
- 鼠标/触摸拖动旋转、滚轮/双指缩放、重播、暂停、全屏及沉浸欣赏。
- 松间暖金、玫瑰香槟、雪夜极光、暮色星紫四套配色。
- 树身与星光独立选色、流动速度、星光亮度、飘雪开关及画质档位。
- 点击中文标题编辑；单独编辑称呼和多行祝福；自动保存到当前浏览器。
- 导出 1200 × 1600 PNG 圣诞贺卡，包含树、标题与祝福。
- 链接分享配色和祝福，打开链接即可还原，无需后端。浏览器阻止剪贴板时可手动复制。
- 照片挂件通过 IndexedDB 保存在当前设备，两种场景均可查看。
- 方形照片相框同时环绕圣诞树和星河，形态切换时平滑过渡，手机端会保持在视野内。
- 圣诞倒数显示天、时、分、秒，按访问者本地时间实时更新；圣诞节当天显示祝福。
- 保留原项目的摄像头手势能力，按需加载识别资源。实际手势效果需要真实摄像头验证。
- 手机、平板和桌面布局；键盘焦点、对话框焦点约束、减少动效偏好支持。

桌面端按外观、照片、祝福、手势、收藏和分享分类排列在顶部；形态与视角控制位于底部。外观面板按需展开，分为配色和氛围两个页签。手机端使用固定底部工具栏和可收起的外观面板，展开时自动调整画布大小，仍能看到圣诞树。手机横屏使用侧边工具栏。页面无需纵向滚动，支持 320px 手机至 2K 大屏。

照片不会包含在首页的分享链接中。链接接收者只能看到配色和祝福；链接在网站公开部署后才能跨设备访问。当前设备的 `127.0.0.1` 链接不能发给他人直接访问。

## 快捷键

| 按键 | 操作 |
| --- | --- |
| 空格 | 暂停/继续自动旋转 |
| X | 圣诞树/星云切换 |
| T | 聚合成树 |
| I | 重播点亮 |
| R | 重置视角 |
| F | 全屏 |
| H | 沉浸欣赏/退出 |
| S | 导出贺卡 |
| G | 打开照片或聚焦照片 |
| Esc | 关闭编辑窗口或退出照片聚焦 |

## 验证

```powershell
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:browser
```

浏览器测试覆盖改色和动效设置持久化、形态切换、祝福编辑、链接在新浏览器环境还原、真实 PNG 下载、响应式布局及照片保存/删除。可以通过 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 环境变量指定已有的 Chrome 可执行文件。

## 构建与发布

```powershell
npm.cmd run build
npm.cmd run preview
```

`dist/` 是可直接发布的静态网站，可用于 GitHub Pages、Cloudflare Pages、Netlify、Vercel 或普通静态服务器。构建命令为 `npm run build`，输出目录为 `dist`。Vite 使用相对资源路径，可用于子目录部署。不需要 API key 即可使用粒子树、贺卡导出和配色/祝福链接分享。

原项目的照片云分享默认关闭，且已移除原作者服务的硬编码地址和公开密钥。需要时将 `.env.example` 复制为 `.env.local`，填写自己部署的 Supabase 配置；详见原项目的 `supabase/README.md`。配置后照片管理中才会显示照片云分享按钮。

## 主要文件

- `index.html`：页面布局、控件与对话框。
- `src/atelier.css`：新的界面样式与响应式布局。
- `src/ui/Atelier.js`：调色、动效设置、分享链接、贺卡导出。
- `src/ui/Controls.js`：原交互控制，已适配新界面。
- `src/scene/Experience.js`：Three.js 场景、后处理、交互与自定义配色。
- `src/scene/TreeParticles.js`：粒子着色器、树形态与飘雪。
- `tests/browser/atelier.spec.js`：浏览器端集成测试。

## 来源与许可

原项目：https://github.com/zwxll/galaxy-christmas-tree

本次以拉取时的原项目为基础修改。仓库当时未附 `LICENSE` 文件；更换 UI 本身不意味着获得了原代码的使用或再分发许可。对外发布、分发或商用前，请向原作者确认授权，并按授权要求保留署名。当前项目未擅自为原代码添加许可证。
