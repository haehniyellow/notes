# 万通筋骨贴

一份用 Markdown 写成的个人笔记。页面在构建时生成，推送到 GitHub 后由 Vercel 发布。没有后台，也没有评论。

## 本地预览

需要 Node.js 18 或更高版本。

```powershell
npm install
npm run dev
```

浏览器会打开 http://localhost:3000 。改 `content/` 或 `public/` 里的文件后会重新生成。

`npm run build` 只生成 `dist/`，不启动预览。

## 写一篇笔记

在 `content/posts/` 里新增一个 `.md` 文件：

```markdown
---
title: 标题
date: 2026-12-01
category: 手记
excerpt: 列表里显示的一段摘要。
---

正文从这里开始。
```

`date` 写成 `YYYY-MM-DD`。分类名要和 `content/site.json` 里的 `categoryOrder` 对应；用了新分类时，把它加进这个数组，标签会按这个顺序排。站名和简介也在 `content/site.json`。关于页是 `content/about.md`。

## 发布

把仓库导入 Vercel，框架选 Other，构建命令是 `npm run build`，输出目录是 `dist`。之后每次推送到 `main`，Vercel 会重新构建。仓库配置在 `vercel.json`。
