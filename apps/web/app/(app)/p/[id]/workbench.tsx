'use client';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const PLATFORMS = [
  { code: 'tb', label: '淘宝/天猫', variant: 'tb' as const },
  { code: 'jd', label: '京东', variant: 'jd' as const },
  { code: 'pdd', label: '拼多多', variant: 'pdd' as const },
  { code: 'dy', label: '抖音小店', variant: 'dy' as const },
];

const BLOCK_TYPES = ['title', 'selling_points', 'description', 'params', 'sku_matrix', 'price', 'cover', 'detail_long'] as const;
type BlockType = (typeof BLOCK_TYPES)[number];

const BLOCK_LABEL: Record<BlockType, string> = {
  title: '标题',
  selling_points: '卖点',
  description: '详情文案',
  params: '参数表',
  sku_matrix: 'SKU 矩阵',
  price: '价格',
  cover: '主图',
  detail_long: '详情长图',
};

interface BlockState {
  id: string;
  platform: string;
  block_type: BlockType;
  status: 'queued' | 'running' | 'ready' | 'failed' | 'locked';
  content: unknown;
}

export function Workbench({ productId }: { productId: string }) {
  const [blocks, setBlocks] = useState<BlockState[]>([]);
  const [productStatus, setProductStatus] = useState<string>('ingesting');

  useEffect(() => {
    // Poll for now; will switch to Supabase Realtime in task #6.
    let alive = true;
    async function tick() {
      try {
        const res = await fetch(`/api/products/${productId}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          product: { status: string };
          blocks: BlockState[];
        };
        if (!alive) return;
        setProductStatus(data.product.status);
        setBlocks(data.blocks);
      } catch {
        // ignore network blips
      }
    }
    tick();
    const t = setInterval(tick, 1500);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [productId]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">单品工作台</h1>
          <p className="text-sm text-muted-foreground">ID: {productId}</p>
        </div>
        <Badge variant={productStatus === 'ready' ? 'default' : 'secondary'}>
          {productStatus}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {PLATFORMS.map((p) => (
          <Card key={p.code}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Badge variant={p.variant}>{p.label}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {BLOCK_TYPES.map((bt) => {
                const block = blocks.find(
                  (b) => b.platform === p.code && b.block_type === bt,
                );
                return (
                  <BlockMini
                    key={bt}
                    label={BLOCK_LABEL[bt]}
                    status={block?.status ?? 'queued'}
                    content={block?.content}
                  />
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function BlockMini({
  label,
  status,
  content,
}: {
  label: string;
  status: BlockState['status'];
  content: unknown;
}) {
  const color =
    status === 'ready'
      ? 'border-green-500/40 bg-green-50'
      : status === 'running'
        ? 'border-amber-400/50 bg-amber-50 animate-pulse'
        : status === 'failed'
          ? 'border-destructive/50 bg-destructive/5'
          : 'border-border bg-muted/40';
  return (
    <div className={`rounded-md border p-2 text-xs ${color}`}>
      <div className="mb-1 flex items-center justify-between">
        <span className="font-medium">{label}</span>
        <span className="text-[10px] uppercase text-muted-foreground">{status}</span>
      </div>
      <div className="line-clamp-2 text-[11px] text-muted-foreground">
        {content ? JSON.stringify(content).slice(0, 80) : '—'}
      </div>
    </div>
  );
}
