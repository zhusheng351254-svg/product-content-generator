import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '商品内容生成 · 多平台一键上架',
  description: '为京东 / 淘宝 / 拼多多 / 抖音生成定制化商品内容',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
