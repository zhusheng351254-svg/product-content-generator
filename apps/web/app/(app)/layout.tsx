import Link from 'next/link';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="container mx-auto flex h-14 items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="font-semibold">
              商品内容生成
            </Link>
            <nav className="flex items-center gap-4 text-sm text-muted-foreground">
              <Link href="/products" className="hover:text-foreground">
                单品工作台
              </Link>
              <Link href="/batch" className="hover:text-foreground">
                批量模式
              </Link>
              <Link href="/admin/costs" className="hover:text-foreground">
                成本看板
              </Link>
            </nav>
          </div>
          <div className="text-sm text-muted-foreground">P0 · MVP</div>
        </div>
      </header>
      <main className="container mx-auto py-8">{children}</main>
    </div>
  );
}
