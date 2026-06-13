# 商品内容生成 SaaS

面向电商运营的多平台（京东 / 淘宝 / 拼多多 / 抖音）商品内容一键生成工具。

> 完整产品方案见 `/Users/a111/.claude/plans/expressive-baking-pebble.md`

## 工程结构

```
.
├── apps/
│   ├── web/          # Next.js 14 主应用（前端 + BFF）
│   └── worker/       # 独立 Node Worker（BullMQ）
├── packages/
│   ├── ai-providers/ # AI Provider 抽象层（DeepSeek / Qwen / Seedream）
│   ├── db/           # Drizzle schema + migrations
│   ├── prompts/      # Prompt 模板源 (md) + DB 同步脚本
│   ├── templates/    # 详情长图 React 模板
│   └── shared/       # zod schemas / 平台规格 / 共享类型
└── docker-compose.yml  # 本地: postgres + redis + minio
```

## 起步

```bash
# 1. 安装依赖
pnpm install

# 2. 复制环境变量
cp .env.example .env

# 3. 启动本地基础设施（需先装 Docker Desktop）
docker compose up -d

# 4. 跑数据库迁移
pnpm db:migrate

# 5. 启动开发模式（web + worker）
pnpm dev
```

## 交付阶段

| Phase | 周次 | 主题 |
|---|---|---|
| P0 | W1-W2 | 脚手架 + AI Provider 抽象 + Mock 端到端贯通 |
| P1 | W3-W5 | 文本全链路（4 平台标题/详情/SKU/价格） |
| P2 | W6-W8 | 图片生成 + 详情长图合成 |
| P3 | W9-W10 | 抓取 / OCR / 截图解析 |
| P4 | W11 | 卡片重生 + Chat 修改 + 批量模式 |
| P5 | W12 | 内部灰度 + 收敛 |
