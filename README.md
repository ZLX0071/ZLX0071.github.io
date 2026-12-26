# Zilian Xue · 个人作品集

克隆后直接用浏览器打开 `index.html` 即可浏览五个项目、展开项目说明和复制联系方式。无需安装依赖、启动后端或设置密钥。浏览器拒绝剪贴板权限时，可手动复制已选中的邮箱。

保持 `index.html`、`site.js`、`style.css` 与 `assets/` 的相对位置。作品链接会打开外部站点，网络断开时仍能查看本站内容。

## 可选回归检查

安装 Node.js 和 Chrome，在项目目录中运行以下命令。依赖只安装到临时目录。

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" playwright
NODE_PATH="$deps/node_modules" node tests/portfolio.cjs
```

脚本覆盖五种屏幕宽度、键盘导航、邮件复制、配色切换、外链地址和关闭 JavaScript 后的基本浏览，不提交真实数据。

跨浏览器复验可在上述临时目录安装对应内核，再按需运行。默认仍使用 Chrome。测试脚本可接收离线 HTML 路径作为第一个参数。

```sh
"$deps/node_modules/.bin/playwright" install webkit firefox
BROWSER=webkit NODE_PATH="$deps/node_modules" node tests/portfolio.cjs
BROWSER=firefox NODE_PATH="$deps/node_modules" node tests/portfolio.cjs
```

手机首屏以个人介绍为主。“认识我”打开个人经历简介，“看我的作品”定位到五个项目。RiskFit 和 Living PRD 的演示链接位于各自的项目卡，自动回归使用本地模拟响应，不访问外站。
