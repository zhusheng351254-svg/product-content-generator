# 需求文档 · 商品内容生成 SaaS

> 版本：v1.0
> 日期：2026-05-27
> 关联：[PRD.md](./PRD.md) · [/Users/a111/.claude/plans/expressive-baking-pebble.md](实施方案)
> 目的：把 PRD 落到「写代码可以照着实现」的颗粒度。每条功能都有【输入】【输出】【验收】。

---

## 0. 通用约定

- **平台代码**：`tb`（淘宝/天猫）、`jd`（京东）、`pdd`（拼多多）、`dy`（抖音小店）
- **卡片类型**（每平台都有）：`title`、`selling_points`、`description`、`params`、`sku_matrix`、`price`、`cover`、`scene`、`detail_long`
- 每次完整生成 = 4 平台 × 9 卡片 = **36 张卡片**
- **金额单位**：人民币元（CNY），所有 numeric 保留 2 位小数
- **时间**：所有 timestamp 带时区，存 UTC
- **所有 LLM 输出**：必须通过 zod schema 校验；解析失败一律拒绝；不允许"宽松解析"

---

## 1. 模块一：商品输入

### F1.1 单品输入表单

**入口**：`/products`（列表页左侧）

**字段**：

| 字段 | 类型 | 必填 | 校验 |
|---|---|---|---|
| 竞品链接 | string (URL) | 否 | 合法 URL 格式 |
| 补充细节 | textarea | 否 | ≤ 2000 字符 |
| 成本价 | number | **是** | > 0，≤ 99999.99 |
| 目标毛利率 | number (%) | **是** | 0 – 500 |
| 用户产品实拍图 | file × n | 否 | 单张 ≤ 10MB，最多 10 张，格式 jpg/png/webp |

**前端规则**：
- "竞品链接"和"补充细节"至少填一个，否则灰按钮
- 表单未提交时数据保留在 localStorage（防误刷新）

**提交动作**：
- POST `/api/products` body 见 1.2
- 成功后跳转到 `/p/[product_id]`

**验收**：
- 表单 100% 字段校验在前后端都跑（zod 复用）
- 成本/毛利两栏支持千位分隔显示，提交前转为数字
- 产品图上传走 Supabase Storage（MVP 阶段也可临时存 MinIO）

### F1.2 API · 创建产品

**端点**：`POST /api/products`

**请求体**：

```json
{
  "source_url": "https://item.m.jd.com/...",
  "source_type": "url",
  "supplemental_text": "316L 不锈钢 500ml",
  "cost_price": 20.00,
  "target_margin": 0.40,
  "user_image_urls": ["https://.../1.jpg"]
}
```

`source_type` 枚举：`url` / `screenshot` / `html` / `manual`

**响应**：
- 201：`{ "product_id": "uuid" }`
- 400：`{ "error": "...", "issues": {...} }` （zod 错误）
- 500：`{ "error": "internal" }`

**副作用**：
1. INSERT 一行 `products`（status=`ingesting`）
2. 入队 `ingest` 队列，jobId 为 `ingest:<product_id>`

**验收**：
- 同一 source_url + supplemental_text 短时间内重复提交 → 后端可重用 product_id（去重 by hash），可选
- 任务失败时整行 product 仍保留，status=failed + error_log

### F1.3 批量输入

**入口**：顶部 nav "批量模式"，路径 `/batch`

**方式**：
- **方式 A**：上传 Excel
  - 表头固定：`source_url, supplemental_text, cost_price, target_margin, user_image_urls`
  - `user_image_urls` 列允许逗号分隔多个 URL
  - 上传后预览前 10 行 + 总行数，确认后批量入队
- **方式 B**：粘贴多行 URL
  - 每行一个 URL，其他字段全表单顶部统一填（成本、毛利共用）

**节流**：
- BullMQ concurrency = `WORKER_CONCURRENCY` 环境变量（默认 5）
- 每个 product 创建后入队同 ingest 队列

**验收**：
- 100 行 Excel ≤ 10 秒解析完
- 列表页 Realtime 显示状态点：蓝=排队 / 黄=生成中 / 绿=完成 / 红=失败
- 批量页**只显示状态**，不渲染卡片；点进单个 product 才精调

---

## 2. 模块二：抓取与解析（P3）

### F2.1 1688 / 京东 H5 抓取

**支持的域名**：
- `*.1688.com`、`m.1688.com`、`detail.1688.com`
- `*.jd.com`、`item.m.jd.com`、`item.jd.com`

**抓取分层**：

| 层 | 工具 | 用途 |
|---|---|---|
| L1 | got + cheerio | 1688 商品页 JSON 接口直取 SKU/价格 |
| L2 | Playwright + stealth + 中文 UA | 京东 H5 渲染后解析 |
| L3 | 快代理池轮换 | 应对 IP 封禁 |
| L4 | 提示用户上传截图 | 永远的兜底 |

**抓取产出**（写入 `products.raw_data`）：
```json
{
  "title": "...",
  "price_text": "...",
  "main_images": ["url1", "url2"],
  "params_text": "...",
  "sku_options": [{"name": "颜色", "values": ["红","蓝"]}],
  "description_html": "...",
  "shop_name": "..."
}
```

**验收**：
- 1688 PC + H5 各 5 条样本，抓取成功率 ≥ 90%
- 京东 H5 + PC 各 5 条样本，成功率 ≥ 80%
- 失败时 3 秒内反馈 → 引导用户切到截图上传

### F2.2 截图 / HTML 兜底

**支持平台**：淘宝、拼多多、抖音小店（反爬强）

**输入**：用户上传 1-4 张截图（手机端 / PC 端均可）

**解析**：
- 调 Qwen-VL-Max（json_mode）
- prompt 模板见 §6.1
- 失败检测：标题/价格为空或 `"?"` → 触发 PaddleOCR 二次提取

**HTML 兜底**：
- 表单"竞品链接"位置另有"粘贴 HTML 源码"开关
- 接受完整 HTML 或片段，走 cheerio 直解

**用户可见性**：
- 解析结果在工作台顶部以**可编辑表单**展示（标题/价格/卖点/参数/图片清单）
- 用户可改任何字段后再"重新生成"

**验收**：
- 淘宝 + 拼多多 + 抖音 各 5 个截图样本，关键字段（标题、价格、卖点 3 条）识别准确率 ≥ 85%
- 用户改动识别结果后再生成，profile 抽取使用更新后的数据

---

## 3. 模块三：产品档案抽取（P1）

### F3.1 统一产品档案

**触发**：ingest 完成后自动入队 profile

**输入**：`products.raw_data` + `products.supplemental_text`

**Worker**：调 DeepSeek-V3，json_mode，schema 见 [packages/shared/src/schemas/index.ts](../packages/shared/src/schemas/index.ts) `ProductProfileSchema`

**输出**（写入 `products.profile`）：
```typescript
{
  category: string,
  category_path: string[],   // 三级类目
  brand?: string,
  model?: string,
  material?: string,
  selling_points: { text: string, priority: 1-10 }[],
  target_audience: string[],
  use_cases: string[],
  specs: Record<string, string>,
  variants: { dimension: string, options: string[] }[],
  keywords: string[],
  notes?: string
}
```

**质量要求**：
- selling_points 至少 5 条，priority 不重复
- variants 维度命名要规范化（`color`/`size`/`capacity` 等英文 dimension，options 用中文）
- keywords 抽取的是**搜索词**而非随意词汇，至少 10 个

**Prompt 设计要点**：
- system 全局电商专家身份 + JSON schema 描述
- user 内容头部：`<raw_data>{...}</raw_data><supplemental>{...}</supplemental>`（命中 DeepSeek context cache）
- temperature 0.3（求稳）

**验收**：
- 同一份 raw_data 跑 3 次，产品档案核心字段（category、brand、selling_points 前 3）100% 一致
- 5 个测试 SKU，人工评分每个 ≥ 4/5

---

## 4. 模块四：四平台文本生成（P1 核心）

### F4.1 输出总览

每个平台 6 个文本卡：`title` / `selling_points` / `description` / `params` / `sku_matrix` / `price`。
共 4 × 6 = **24 张文本卡**。

所有卡片：
- 各自一个 Worker job（并行）
- 输入 = `product_profile` + 平台 spec
- 共享 prompt 的 system + 数据头部（命中 DeepSeek context cache）
- 严格 zod schema 校验输出

### F4.2 标题生成（title）

**输入**：product_profile + platform_specs.title

**约束**（按平台）：

| 平台 | 字数上下限 | 风格 | 违禁词 |
|---|---|---|---|
| tb | 20-30 | 卖点形容词前置 | 最/第一/极致/国家级/全球首发 |
| jd | 20-30 | 品牌+型号+参数前置 | 同上 |
| pdd | 30-60 | 利益点前置（包邮/特价） | 同上 |
| dy | 15-30 | 场景/情绪钩子前置 | 同上 |

**输出 schema**：

```typescript
{
  title: string,
  keyword_breakdown: {
    word: string,
    category: '品类核心词'|'风格词'|'修饰词'|'时效词'|'品牌词',
    reason: string
  }[],
  reason: string,                // 整体策略说明
  self_check: {
    length_ok: boolean,
    forbidden_words_ok: boolean,
    style_match_score: 0-100
  }
}
```

**验收**：
- `title.length` 必须落在平台上下限内
- `forbidden_words_ok` 必须为 true（自检失败 → 重生）
- 关键词命中：`product_profile.keywords` 前 5 项至少 3 项出现在 title 中
- 4 平台 title **必须显著不同**（编辑距离 > 5）

### F4.3 卖点（selling_points）

**输入**：product_profile.selling_points + 平台 description.tone

**输出 schema**：

```typescript
{
  points: { headline: string, body: string, icon_hint?: string }[]
}
```

**约束**：
- 淘宝/京东：5-6 条
- 拼多多：6 条（6 宫格）
- 抖音：3-5 条（强情绪）
- 每条 headline 5-10 字；body 20-40 字

### F4.4 详情文案（description）

**输出 schema**：

```typescript
{
  sections: {
    kind: string,
    title: string,
    body: string,
    image_brief?: {
      kind: string,
      prompt: string,
      width: number,
      height: number
    }
  }[]
}
```

**关键**：每个 section 的 `image_brief` 会作为下游 ImageWorker 的输入（image_briefs 链路）。

**约束**（按平台）：
- tb 6 个 section：`hero`、`scene_story`、`selling_grid`、`param_table`、`guarantee`、`brand`
- jd 6 个 section：`hero`、`param_table`、`selling_grid`、`audience`、`brand`、`guarantee`
- pdd 4 个 section：`price_benefit`、`selling_6grid`、`testimonial`、`guarantee`
- dy 4 个 section：`story_hero`、`scene_usage`、`emotion_selling`、`guarantee`

### F4.5 参数表（params）

**输出 schema**：

```typescript
{ rows: { label: string, value: string }[] }
```

**约束**：
- 必填字段：品牌、型号、材质、产地、生产日期/保质期（视类目而定）
- 字段来源：`product_profile.specs` 直接映射
- 不允许 AI 编造未在 product_profile 中出现的参数值

### F4.6 SKU 矩阵（sku_matrix）

**输出 schema**：

```typescript
{
  dimensions: { name: string, options: string[] }[],
  rows: {
    sku_name: string,            // 平台风格命名
    variant_values: Record<string, string>,
    price: number,
    stock: number,               // MVP 默认 100
    weight_g: number,            // 必须有，影响运费
    barcode?: string             // 可空
  }[]
}
```

**SKU 命名规则**（按平台）：

| 平台 | 风格 | 示例 |
|---|---|---|
| tb | 维度 + 搜索词嵌入 | "M-法式碎花黑-显瘦修身" |
| jd | 维度 + 型号编码 | "32G-DDR5-黑色" |
| pdd | 维度 + 优惠词嵌入 | "3 件装-原价 99 现价 39" |
| dy | 场景词 + 维度 | "闺蜜聚会款-茶卡棕" |

**约束**：
- `rows.length` 必须 = ∏(dimensions.options.length)（笛卡尔积全覆盖）
- 每条 sku_name 不超过 60 字
- weight_g 不能为 0；类目若为虚拟商品则置 0 标记

### F4.7 价格（price）

**算法**：

输入：
- `cost = products.cost_price`
- `margin = products.target_margin`
- `commission = platform_specs.<platform>.pricing.commission_rate`
- `subsidy = platform_specs.<platform>.pricing.typical_subsidy`
- `common_price_points = platform_specs.<platform>.pricing.common_price_points`

输出 schema：

```typescript
{
  tag_price: number,        // 吊牌价
  strike_price: number,     // 划线价（合规：不高于近 30 天最低成交 1.5x）
  list_price: number,       // 日常售价
  coupon_price: number,     // 券后价 / 活动价
  reasoning: string,
  margin_at_coupon: number  // 券后实际毛利率
}
```

**计算逻辑**（伪代码）：

```
base = cost * (1 + margin) / (1 - commission - subsidy)
list_price = nearest_common_price(base * 1.25)   # 留 8 折券空间
coupon_price = nearest_common_price(base)
strike_price = list_price * 1.5
tag_price = list_price * 1.66                    # 吊牌通常更高
margin_at_coupon = (coupon_price * (1 - commission - subsidy) - cost) / cost
```

**约束**：
- `coupon_price > cost * (1 + 0.1)`（至少 10% 毛利兜底）
- 价格走 nearest_common_price 函数对齐到该平台的常用价格点（如 19.9 / 39 / 99）
- 必须给出 reasoning（不黑盒）

---

## 5. 模块五：图片生成与排版（P2）

### F5.1 主图与场景图（cover / scene）

**触发**：每平台 description 完成后，从其 image_briefs 派生 ImageJob

**输入**：
- image_brief（来自 description）
- 用户上传的 reference image（可选，作为 image-to-image 源）
- 竞品图（可选，仅作风格参考）

**输出**：调用 Seedream，写 `assets` 表，content 关联 asset_id

**尺寸**（按平台）：

| 平台 | cover 宽×高 | 比例 | 单图 ≤ |
|---|---|---|---|
| tb | 800×800 | 1:1 | 3 MB |
| jd | 800×800 | 1:1 | 5 MB |
| pdd | 800×800 | 1:1 | 1 MB |
| dy | 1080×1440 | 3:4 | 3 MB |

**质量约束**：
- 白底要求（tb / jd）→ prompt 末尾追加 "white background, studio lighting"
- 文字占比限制（tb ≤ 15%、jd ≤ 10%、pdd ≤ 30%、dy ≤ 20%）→ 自动用 PaddleOCR 检测，不达标重生

### F5.2 详情长图合成（detail_long）

**触发**：当某平台所有 text + image 卡 ready 后入队 compose

**实现**：HTML + Tailwind + Playwright `page.screenshot({ fullPage: true })`

**输入**：
- platform_specs.<platform>.detail_image.width
- description.sections（含 image_brief asset_id）
- 各张已生成的 assets

**模板**：`packages/templates/<platform>/detail.tsx`（React 组件）

**输出**：composed asset，写入 storage，更新 detail_long block

**约束**：
- 宽度严格 = `platform_specs.<platform>.detail_image.width`
- 总高度 ≤ 30000 px（京东）/ 20000 px（其他）；超过分段渲染 + sharp 拼接
- 总大小 ≤ 平台规定 max_size_mb
- 中文字体必须正确显示（思源黑体打包到 Docker 镜像）

**验收**：
- 4 平台样本各 3 张，肉眼检查：无中文乱码、无 layout 错位、所有 asset 引用都成功展示
- 自动校验：output width = spec width；size ≤ max_size_mb

---

## 6. 模块六：AI 编排与成本

### F6.1 Provider 抽象

**接口**：`packages/ai-providers/src/types.ts`

| 接口 | 实现 |
|---|---|
| TextProvider | DeepSeek / Qwen / Mock |
| VisionProvider | Qwen-VL / Mock |
| ImageProvider | Seedream / Liblib / Mock |

**模式切换**：环境变量 `AI_PROVIDER_MODE=mock|real`。Mock 用于 P0 / 测试 / 单元测试。

**Registry**：`getRegistry()` 返回当前模式下的所有 provider + 默认路由（`text_primary`、`image_primary` 等）。

### F6.2 成本预估与熔断

| 触发点 | 动作 |
|---|---|
| Generation 启动 | 预估 = E.1 表中估算值；超 ¥30 弹窗"确定继续" |
| 每次 LLM/Image 调用完成 | 累加到 `generations.cost_summary.total_cny`（Postgres 原子 UPDATE） |
| `cost_summary.total_cny > COST_HARD_LIMIT_CNY` | 触发熔断：所有剩余 block 状态置 `failed`，generation 置 `cost_exceeded`，前端显示告警 |
| 日累计成本超阈 | 后台告警走企微/钉钉 webhook（P5）|

### F6.3 重试与超时

| 场景 | 策略 |
|---|---|
| LLM 5xx / network error | BullMQ attempts=3，指数退避 2s/8s/30s |
| LLM 返回违反 zod schema | 同任务内追加"按 schema 重写"prompt 重试 1 次，失败置 block.status=failed |
| 图像生成失败 | 第二次尝试切备用模型（seedream → liblib） |
| 单 block 90 秒未完成 | 强制超时，置 failed，前端显示重试按钮 |
| 整 generation 8 分钟未完成 | 同上，generation 置 failed |

### F6.4 缓存

- **响应缓存**：`prompt_hash` (sha256 of normalized payload) → Redis (TTL 7 天)
- **图片缓存**：`(prompt, seed, model)` → 已上传到 storage 的 URL，避免相同输入重复出图
- **DeepSeek context cache**：所有 prompt 把 `<product_profile>` 放在 user 消息最前面（≥ 4k token 才生效）

### F6.5 Prompt 版本化

- 源头：`packages/prompts/system/*.md`，文件名 = key（如 `tb.title.v3.md`）
- 同步：`pnpm --filter @app/prompts sync` 把 md 写入 `prompt_templates` 表
- 生效：`published=true` 的版本才被新 generation 选用
- 历史：旧 generation 永久锁定 `generations.prompt_version_snapshot`（key@version）
- A/B：同 key 允许多版本，按 `user_id % 100 < N` 灰度

---

## 7. 模块七：工作台 UX（P0 + P4 完善）

### F7.1 单品工作台布局

**路径**：`/p/[product_id]`

**布局**：
- 顶部：商品摘要（缩略图、品类、状态徽章、累计成本）
- 中部：4 列卡片网格（tb / jd / pdd / dy）
- 每列 9 张卡（title / selling_points / desc / params / sku / price / cover / scene / detail_long）
- 卡片状态颜色：灰=queued / 黄=running（脉冲动画）/ 绿=ready / 红=failed / 蓝=locked

### F7.2 卡片操作（P4）

每张卡片右上角操作菜单：
- 🔄 **重新生成**：清空 content，重新入队（不带 user_instruction）
- ✏️ **编辑**：进入文本/SKU 编辑器，直接改 content，不调 AI
- 🔒 **锁定 / 解锁**：locked=true 时，下游 refine 把它作为不可变上下文
- 📋 **复制**：把 content 渲染成可粘贴文本 / 图片 URL

### F7.3 局部 Chat 修改（P4）

每张卡底部一个 Chat 输入框：
- 占位文字按卡类型变化（如标题卡："想加什么关键词？"、图卡："想换什么风格？"）
- 提交后：调 refine API（见 7.4），SSE 流式返回，卡片内容流式刷新
- 历史保留：写入 `block_versions`，UI 支持 ⌘Z 撤销

### F7.4 API · Refine

**端点**：`POST /api/generations/[gid]/blocks/[bid]/refine`

**请求体**：

```json
{
  "user_instruction": "标题多提一下 316L",
  "locked_block_ids": ["uuid1", "uuid2"]
}
```

**逻辑**：
1. 读当前 block.content + 所有 locked block 的 content
2. 组 refine prompt：system（平台规则） + product_profile + locked context + current + instruction
3. TextProvider.stream() → SSE 流回前端
4. 完成后 UPDATE block 内容，version+1，INSERT block_versions

**响应**：SSE 事件流：

```
data: {"delta": "316L "}
data: {"delta": "保温杯 "}
data: {"done": true, "version": 2}
```

### F7.5 批量页

**路径**：`/batch`

**功能**：
- 顶部：拖放 Excel 上传 / 多行 URL 粘贴框
- 列表：每行 product，列：缩略图、品类、状态点 × 4 平台、成本、操作（点进 / 重跑 / 删除）
- 顶部统计：总数 / 完成 / 失败 / 累计成本

### F7.6 管理后台（P5）

**路径**：
- `/admin/prompts`：Prompt 模板列表（CRUD）+ 版本切换 + A/B 配置
- `/admin/specs`：platform_specs 编辑器（按平台/key 分组）
- `/admin/costs`：成本看板（按日/按用户/按平台/按模型聚合）

---

## 8. 模块八：非功能性需求

### F8.1 性能

| 指标 | 要求 |
|---|---|
| 表单提交 → 跳转工作台 | < 500 ms |
| 端到端单品生成时长 | < 3 min（P95）|
| Realtime 推送延迟 | < 500 ms |
| Worker 单 LLM 调用 | < 30 s（含重试） |
| 详情长图合成 | < 15 s |

### F8.2 并发与容量

| 维度 | 数字 |
|---|---|
| 同时在线用户（MVP）| ≤ 10 |
| Worker concurrency（默认）| 5 |
| 单日生成商品数（MVP 灰度）| ≤ 200 |
| 单 product 平均 LLM tokens | 入 ~60k / 出 ~15k |
| 单 product 平均图数 | 20 张 |

### F8.3 可靠性

- 任一 block 失败不阻塞其他 block（卡片独立）
- Worker 进程重启自动恢复在途任务（BullMQ 已支持）
- DB connection 断开自动重连
- Redis 重启不丢生成中任务（持久化）

### F8.4 可观测性

- Sentry：所有 Worker / API uncaught error
- PostHog：业务事件（product_created / generation_completed / block_refined / cost_exceeded）
- 结构化日志：所有日志带 `generation_id` 贯穿
- 健康检查：`GET /api/health` 返回 DB + Redis 状态

### F8.5 安全

- 用户上传的图片走 Supabase Storage 签名 URL（1h 过期）
- API 默认不暴露 service role key
- 抓取请求绝不带 user-agent 伪装规避到非授权页面
- 不存储用户的平台账号 / 密码（MVP 不做发布闭环）

### F8.6 数据保留

- products / generations / blocks：永久保留
- product_images：30 天后清理（除非 starred）
- composed assets：永久保留（用户随时下载）
- provider_calls：90 天滚动（成本审计用）

---

## 9. 验收清单（每个 Phase 末必须跑）

### 9.1 自动化（CI 跑）

```bash
# 1. 全部 typecheck 通过
pnpm typecheck

# 2. zod schema 与 platform_specs 一致性
pnpm test:specs

# 3. 5 个固定测试 SKU 走完端到端（mock 模式）
pnpm test:e2e

# 4. 成本聚合不超阈
pnpm test:cost-limit
```

### 9.2 人工评分（每 Phase 末）

5 个测试 SKU × 4 平台 × 6 模块（标题/详情/SKU名/价格/主图/详情长图）= 120 项。
每项 1-5 分，平均 ≥ 3.5/5 才能进下一 Phase。

### 9.3 灰度门槛（P5）

- 3-5 名运营各跑 ≥ 10 个真实 SKU
- 直接采用率 ≥ 60%
- 单 SKU 上架时间 ≤ 30 min

---

## 10. 错误码与边界场景清单

### 10.1 必须显式处理的错误

| 场景 | 用户可见提示 | 程序动作 |
|---|---|---|
| 抓取失败 | "未能抓取该链接，请上传截图或粘贴 HTML" | scrape_job.status=failed，引导用户切方案 |
| 截图无法识别 | "图片清晰度不足，请重传或手动填写关键字段" | OCR + LLM 都失败时 |
| 单 block 生成失败 | "该卡片生成失败，点击重试" | UI 显示重试按钮，不阻塞其他卡 |
| 成本熔断 | "已达成本上限 ¥30，剩余卡片已暂停" | 红色顶部 banner，按钮"提高上限继续" |
| 内容违规自检不通过 | "标题含违禁词「最」，已重生" | 自动触发 1 次重生 |
| Worker 进程崩溃 | （用户无感）| BullMQ 重新 dispatch 任务 |
| LLM 输出非合法 JSON | （用户无感）| 追加"按 schema 重写"prompt 重试 1 次 |

### 10.2 边界数据场景

- 用户没填竞品链接 + 没补充细节 → 拒收（前端灰按钮）
- 用户只填竞品链接但抓取失败 → 引导切到截图上传
- 用户上传 0 张实拍图 + 抓取无图 → 走纯文生图分支，prompt 末尾追加"基于产品描述自由发挥构图"
- 用户填 0% 毛利 → 允许（价格反推会落到平台保本价）
- 用户填成本 0 → 拒收
- SKU 维度只有 1 个 option（不算多变体）→ 仍生成 1 行 SKU 矩阵
- 类目识别不出（profile.category="未知"）→ 用通用 prompt 模板，结果质量降级（标在卡上）

---

## 11. 关联文档

- 产品定位与背景：[PRD.md](./PRD.md)
- 实施技术方案：`/Users/a111/.claude/plans/expressive-baking-pebble.md`
- 启动手册：[RUNBOOK.md](../RUNBOOK.md)
- 数据库 schema：`packages/db/src/schema/`
- AI Provider 接口：`packages/ai-providers/src/types.ts`
- 平台规格源：`packages/shared/src/platform-specs.ts`
- Zod schemas：`packages/shared/src/schemas/index.ts`
