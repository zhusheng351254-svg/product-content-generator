# 启动 Runbook · P0

P0 脚手架已完成。本文档列出从 0 跑通端到端"Mock 流"的精确步骤。

## 一次性准备

### 1. 安装 Docker Desktop

当前机器还没装。下载 https://www.docker.com/products/docker-desktop/ 安装并启动。

验证：

```bash
docker --version
docker compose version
```

### 2. 准备 .env

```bash
cd /Users/a111/商品内容生成项目2
cp .env.example .env
```

`.env` 默认值已能跑 Mock 模式：

- `AI_PROVIDER_MODE=mock` （不烧钱）
- `DATABASE_URL=postgres://postgres:postgres@localhost:5432/app`
- `REDIS_URL=redis://localhost:6379`

## 启动流程（每次）

打开 3 个终端窗口。

### 窗口 1：基础设施

```bash
cd /Users/a111/商品内容生成项目2
docker compose up
```

会拉起：
- Postgres 15 @ :5432
- Redis 7 @ :6379
- MinIO @ :9000（控制台 :9001，账号 `minioadmin/minioadmin`）

首次启动后跑迁移：

```bash
# 等到 docker compose 日志显示 "database system is ready to accept connections"
pnpm db:migrate
```

### 窗口 2：Worker

```bash
cd /Users/a111/商品内容生成项目2
pnpm worker:dev
```

应该看到日志 `worker.boot { mode: 'mock' }` + `worker.ready { count: 5 }`。

### 窗口 3：Web

```bash
cd /Users/a111/商品内容生成项目2
pnpm web:dev
```

访问 http://localhost:3000

## 验证端到端

1. 首页点【进入工作台】
2. 填表：
   - 竞品链接：`https://item.m.jd.com/12345.html`（随便填，Mock 不会真访问）
   - 补充细节：`316L 不锈钢 500ml 保温杯，主打通勤`
   - 成本价：`20`
   - 目标毛利：`40`
3. 点【一键生成四平台内容】→ 跳转到工作台
4. 应该看到 4 个平台卡片，每张里 8 个 block 从「queued」→「running」→「ready」逐步亮起
5. 大约 10-15 秒后所有卡片应该都是绿色（ready）
6. 查看顶部 status 应该变成 `ready`

## 如果哪一步卡住

- **404 /api/products**：Next dev 还没编译完，刷新一次
- **数据库连不上**：检查 docker compose 是否健康（`docker compose ps`）
- **Worker 报错**：看窗口 2 的日志；99% 是 DB 没迁移 / 连不上
- **卡片永远 queued**：Worker 没收到任务；检查 Redis 是否健康（`docker exec pcgen_redis redis-cli ping`）

## 下一步（P1）

P0 完成后准备 P1：
1. 申请 DeepSeek、阿里百炼（Qwen）、火山引擎（Seedream）API Key
2. 把 Key 填进 `.env`，`AI_PROVIDER_MODE=real`
3. 写 prompt 模板（`packages/prompts/system/*.md`）
4. 在 admin 后台校准 `platform_specs`

## 健康检查

```bash
curl http://localhost:3000/api/health
# 期望：{"ok":true,"checks":{"db":"ok","redis":"ok"}}
```
