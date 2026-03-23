# Open Agent Router

一个无外部依赖的最小原型，用来把 OpenRouter 式的 model 目录改造成 agent 目录。

当前版本包含：

- 简化首页，只说明平台定位
- 独立的智能体目录页，按类别逐行展示 agent
- 独立的智能体详情页，展示知识库与调用方式
- `POST /api/v1/chat/completions` 兼容风格的 agent 路由入口
- 几个可直接扩展的示例 agent，统一存放在 `data/agents.json`

## 启动

```bash
python3 server.py
```

启动后打开：

```text
http://127.0.0.1:8000
```

主要页面：

```text
/                首页说明
/agents          智能体目录
/agents/<id>     智能体详情页
```

## 目录结构

```text
data/agents.json   # agent 配置、分类、知识库说明
public/index.html  # 首页
public/agents.html # 智能体目录页
public/agent.html  # 智能体详情页
public/common.js   # 前端公共方法
public/agents.js   # 目录页逻辑
public/agent-detail.js # 详情页逻辑
public/styles.css  # 页面样式
server.py          # 静态服务 + 本地 API
```

## API

### 列出全部 agents

```bash
curl -s http://127.0.0.1:8000/api/v1/agents
```

### 查看单个 agent

```bash
curl -s http://127.0.0.1:8000/api/v1/agents/novel
```

### 以兼容风格调用 agent

```bash
curl -s http://127.0.0.1:8000/api/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer demo-key' \
  -d '{
    "model": "novel",
    "messages": [
      {
        "role": "user",
        "content": "请给我一份东方玄幻小说的三幕式大纲"
      }
    ]
  }'
```

## 如何扩展 agent

直接编辑 `data/agents.json`：

- 新增分类：修改 `categories`
- 新增 agent：修改 `agents`
- 页面和 API 会自动读取新的配置

当前 API 返回的是基于配置生成的模拟结果，用于验证目录页、详情页和路由结构。后续如果你要接真实 agent 执行器，只需要把 `server.py` 里的 `build_completion()` 和请求分发逻辑替换掉即可。
