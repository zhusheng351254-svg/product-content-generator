import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function HomePage() {
  return (
    <main className="container mx-auto py-16">
      <header className="mb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight">商品内容生成副驾驶</h1>
        <p className="mt-4 text-muted-foreground">
          粘贴一条竞品链接，3 分钟内拿到 <strong>京东 · 淘宝 · 拼多多 · 抖音</strong> 四套定制化上架内容
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Badge variant="tb">淘宝/天猫</Badge>
          <Badge variant="jd">京东</Badge>
          <Badge variant="pdd">拼多多</Badge>
          <Badge variant="dy">抖音小店</Badge>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>标题 · 详情 · SKU · 价格</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            每个平台一套定制内容，按平台规则拆解关键词、调整文案语气、合规检测。
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>AI 主图 + 详情长图</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Seedream 生成 5 张主图，系统按平台尺寸自动排版合成详情长图。
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>卡片级 · 局部重生</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            "淘宝标题多提一下 316L" — 自然语言改任意一张卡，其他卡保持不变。
          </CardContent>
        </Card>
      </div>

      <div className="mt-12 flex justify-center gap-4">
        <Button asChild size="lg">
          <Link href="/products">进入工作台</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/batch">批量模式</Link>
        </Button>
      </div>
    </main>
  );
}
