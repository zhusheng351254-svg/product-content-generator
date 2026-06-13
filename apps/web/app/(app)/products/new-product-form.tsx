'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function NewProductForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const payload = {
      source_url: (formData.get('source_url') as string) || undefined,
      source_type: 'url' as const,
      supplemental_text: (formData.get('supplemental_text') as string) || undefined,
      cost_price: Number(formData.get('cost_price')),
      target_margin: Number(formData.get('target_margin')) / 100,
    };
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      const { product_id } = (await res.json()) as { product_id: string };
      router.push(`/p/${product_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unknown error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="source_url">竞品链接（1688 / 京东 / 或粘贴 HTML 的页 URL）</Label>
        <Input id="source_url" name="source_url" placeholder="https://item.m.jd.com/..." />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="supplemental_text">补充细节（卖点、材质、品牌等，AI 用于校正）</Label>
        <Textarea
          id="supplemental_text"
          name="supplemental_text"
          rows={4}
          placeholder="例：316L 不锈钢，500ml，主打通勤场景，强调 24h 保温。"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="cost_price">成本价（¥）</Label>
          <Input id="cost_price" name="cost_price" type="number" step="0.01" required defaultValue="20" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="target_margin">目标毛利（%）</Label>
          <Input id="target_margin" name="target_margin" type="number" step="1" required defaultValue="40" />
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={submitting} className="w-full">
        {submitting ? '正在生成…' : '一键生成四平台内容'}
      </Button>
    </form>
  );
}
