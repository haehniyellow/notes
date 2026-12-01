import { RootProvider } from 'fumadocs-ui/provider/next';
import type { Metadata } from 'next';
import './global.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://notes-janet-0f0e.vercel.app'),
  title: {
    default: '万通筋骨贴',
    template: '%s · 万通筋骨贴',
  },
  description: '万通筋骨贴是一份写给自己的备忘。',
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <RootProvider
          i18n={{
            translations: {
              'Search(search trigger)': '搜索',
              'Search(search dialog)': '搜索',
              'On this page(table of contents)': '本页目录',
              'Copy Markdown(page actions)': '复制 Markdown',
              'Copied Markdown(page actions)': '已复制',
              'Open(page actions)': '打开',
              'No results found(search dialog)': '没有找到',
              'Search failed(search dialog)': '搜索失败',
              'Toggle Theme(theme switcher)(aria-label)': '切换主题',
              'Previous Page(pagination)': '上一篇',
              'Next Page(pagination)': '下一篇',
            },
          }}
        >
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
