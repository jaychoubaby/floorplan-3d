# Linux 静态部署与存储

## 本地访问

在项目根目录启动：

```bash
python3 scripts/serve.py
```

访问 `http://127.0.0.1:8000/` 选户型，或直接访问 `http://127.0.0.1:8000/105`。默认仅监听本机，可用 `--port 8001` 修改端口。

脚本使用 Python 标准库，响应包含 `Cache-Control: no-cache, max-age=0, must-revalidate`，让首页、编辑器、脚本和配置在再次访问时验证更新。普通 `python3 -m http.server` 未提供这些缓存控制头，浏览器可能在点击“选户型”时复用旧的单户型首页。切换启动方式前先停止原服务；已经打开的旧页面需重新加载一次以接收新的缓存策略，无需清除浏览器中的布置。

## Linux 一键重启（Python 服务）

如果服务器运行的是本项目的 Python 静态服务，将完整项目放在服务器上，在项目目录执行：

```bash
# 修改代码、上传新文件或 git pull 后执行；首次执行也会启动服务
sh restart.sh

# 其他操作
sh restart.sh start
sh restart.sh status
sh restart.sh stop
```

脚本自动定位所在的项目目录，无需修改绝对路径。默认后台运行 `scripts/serve.py`，监听 `0.0.0.0:8000`，退出 SSH 后仍继续运行。只依赖系统的 Python 3 和常用 shell 工具；不用安装 Node.js 或 npm 依赖。停止时先确认 PID 对应本项目，启动时检查端口和首页 HTTP 响应，失败会打印日志并返回非零退出码。

首次切换到脚本时，如果旧的手动服务、systemd 或其他进程管理器仍占用相同端口，请先用原启动方式停止它，之后统一使用此脚本管理。不要同时让两个启动方式管理同一服务。

可用环境变量调整配置，每次执行时保持相同设置：

```bash
# 对外直接提供 8080 端口
FLOORPLAN_PORT=8080 sh restart.sh

# 已有 Nginx 反向代理到本机 8000 时，仅监听本机
FLOORPLAN_BIND=127.0.0.1 sh restart.sh
```

`FLOORPLAN_PYTHON` 可指定 Python 3 路径；`FLOORPLAN_RUN_DIR` 可指定 PID 与日志目录。默认运行目录在系统临时目录中，按项目路径和当前用户区分，完整日志路径会在启动和 `status` 时打印。需要长期保留日志时，可将 `FLOORPLAN_RUN_DIR` 设到站点目录以外的固定位置，并在后续命令中使用同一路径。脚本用于手动重启，不设置开机自启。

如果 Nginx **直接托管静态文件**，更新 HTML、JS、CSS、JSON 后即可生效，无需运行 Python 重启脚本。只有修改 Nginx 配置后才需要验证并重新加载，例如 `sudo nginx -t && sudo systemctl reload nginx`。

## 静态文件部署

运行时只需要以下内容，保留目录结构：

```text
index.html
editor.html
102/ 105/ 121/ 122/ 126/ 126-jia-di/ 138/
css/
js/
plans/
docs/sources/
docs/previews/
```

复制到服务器的站点根目录，例如 `/srv/floorplan-3d/`。七个面积目录都带有入口 HTML，Nginx 无需 SPA 路由回退。项目绝对资源路径从 `/` 开始，按域名根目录部署。

Nginx 示例见 [`deploy/nginx.conf`](../deploy/nginx.conf)，需按实际域名、目录和已有 HTTPS 配置调整；该文件只是仓库中的示例，未应用到任何服务器。未知路径返回 404，不默认套入另一套户型。

同一个站点、端口即可提供全部户型：`https://你的域名/105`、`https://你的域名/126-jia-di`。Nginx 对目录增加尾斜线，分享有无尾斜线的路径都可。

Three.js 继续从 jsDelivr CDN 读取。访客网络需要能加载 CDN；2D 页面和户型数据由本站提供。

## 朋友使用与保存

朋友打开分配的户型链接，即可查看、布置和切换 3D。没有服务器写入接口，也不需要登录。

- 朋友 A 与朋友 B 使用自己的浏览器，分别保存，不会修改服务器初始模型或对方方案。
- 同一浏览器不同户型分别保存；同一浏览器同一户型的多个标签页使用同一个存档，最后一次保存生效。
- 本地保存按域名、协议和端口隔离。localhost、正式域名、HTTP 和 HTTPS 之间不会自动迁移；切换前导出 JSON，切换后在对应户型导入。
- 本轮更换了旧内置户型的 ID，旧方案不会自动套入七套新模型。
- 换手机/电脑、换浏览器或清理网站数据后，需要用导出的 JSON 恢复。服务器备份项目文件不会同时备份访客浏览器中的布置。

## 后续添加户型

维护几何源及 `plans/registry.json`，使用不重复的面积路径与 ID，重新生成静态入口和预览。六套新增模型可在 `scripts/model-plans.cjs` 修改后生成，102 已校验几何直接维护在 `plans/102.json`。

```bash
node scripts/model-plans.cjs
node scripts/build-site.cjs
node scripts/validate-plan.cjs
# 另开终端运行静态服务后：
node scripts/validate-http.cjs
```

普通部署直接复制已生成文件，不需要在 Linux 上安装 Node.js。模型几何有重大变化时更新户型 ID，避免旧存档的家具坐标和拆墙下标错配。
