import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function CostsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>成本看板</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        累计 ¥0.00（P0 走 Mock，零成本）。真实成本在 P1 接 DeepSeek/Seedream 后开始累计。
      </CardContent>
    </Card>
  );
}
