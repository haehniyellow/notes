# 万通筋骨贴

一份用 [Next.js](https://nextjs.org/) 和 [Fumadocs](https://www.fumadocs.dev/) 写成的个人笔记。左侧是目录，右侧是大纲，页面顶部可以搜索。推送到 GitHub 的 `main` 分支后，由 Vercel 发布。

## 本地预览

需要 Node.js 22 或更高版本。

```powershell
npm install
npm run dev
```

浏览器打开 http://localhost:3000 ，会进入文档页。

## 写一篇笔记

在 `content/docs/` 的对应目录里新增一个 `.md` 文件。需要在正文里写 React 组件时，再用 `.mdx`。两种文件都会被收录：

```markdown
---
title: 标题
description: 显示在标题下面的一句说明。
---

正文从这里开始。
```

目录名称和顺序写在同级的 `meta.json` 里。例如手记在 `content/docs/notes/meta.json`。新目录要加进 `content/docs/meta.json` 的 `pages`。

站名在 `lib/shared.ts` 的 `appName`。
