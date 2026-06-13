import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function BatchPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>批量模式</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Excel 上传 + 多链接粘贴在 P4（W11）落地。
      </CardContent>
    </Card>
  );
}
