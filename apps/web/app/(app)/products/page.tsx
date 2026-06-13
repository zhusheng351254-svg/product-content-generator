import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NewProductForm } from './new-product-form';

export default function ProductsPage() {
  return (
    <div className="grid gap-8 lg:grid-cols-[400px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>新建商品</CardTitle>
        </CardHeader>
        <CardContent>
          <NewProductForm />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>最近商品</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            列表将在端到端流程贯通后接 DB（task #6）。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
