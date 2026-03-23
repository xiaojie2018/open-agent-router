from __future__ import annotations

import argparse
import json
import time
import uuid
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse


ROOT = Path(__file__).resolve().parent
PUBLIC_DIR = ROOT / "public"
DATA_FILE = ROOT / "data" / "agents.json"


def load_catalog() -> dict[str, Any]:
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def index_categories(catalog: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {category["id"]: category for category in catalog["categories"]}


def list_agents(catalog: dict[str, Any], query: dict[str, list[str]]) -> list[dict[str, Any]]:
    agents = catalog["agents"]
    category = query.get("category", [""])[0].strip()
    keyword = query.get("q", [""])[0].strip().lower()
    featured = query.get("featured", [""])[0].strip().lower()

    if category:
        agents = [agent for agent in agents if agent["categoryId"] == category]
    if featured in {"1", "true", "yes"}:
        agents = [agent for agent in agents if agent.get("featured")]
    if keyword:
        agents = [
            agent
            for agent in agents
            if keyword in agent["name"].lower()
            or keyword in agent["tagline"].lower()
            or keyword in agent["summary"].lower()
        ]

    return agents


def get_agent(catalog: dict[str, Any], agent_id: str) -> dict[str, Any] | None:
    for agent in catalog["agents"]:
        if agent["id"] == agent_id or agent["slug"] == agent_id:
            return agent
    return None


def estimate_tokens(text: str) -> int:
    return max(1, len(text.strip()) // 4) if text.strip() else 0


def build_completion(agent: dict[str, Any], category_name: str, prompt: str) -> str:
    capability_lines = "\n".join(
        f"- {capability}" for capability in agent["capabilities"][:3]
    )
    kb_lines = "\n".join(
        f"- {collection}" for collection in agent["knowledgeBase"]["collections"][:3]
    )
    output_lines = "\n".join(f"- {item}" for item in agent["outputs"][:3])

    return (
        f"已路由到 `{agent['name']}` ({category_name})\n\n"
        f"任务摘要：{prompt or '未提供用户消息'}\n\n"
        "当前可用能力：\n"
        f"{capability_lines}\n\n"
        "将优先参考的知识库：\n"
        f"{kb_lines}\n\n"
        "预期输出物：\n"
        f"{output_lines}\n\n"
        "说明：当前 `/api/v1/chat/completions` 只做初步路由演示，返回的是基于 agent 配置生成的模拟结果。"
    )


class AgentRouterHandler(SimpleHTTPRequestHandler):
    server_version = "OpenAgentRouter/0.1"

    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, HTTP-Referer, X-OpenRouter-Title")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api_get(parsed)
            return

        if parsed.path == "/favicon.ico":
            self.send_response(HTTPStatus.NO_CONTENT)
            self.end_headers()
            return

        resolved_path = self.resolve_public_path(parsed.path)
        if resolved_path is not None:
            self.path = resolved_path
            return super().do_GET()

        file_path = PUBLIC_DIR / parsed.path.lstrip("/")
        if file_path.exists() and file_path.is_file():
            return super().do_GET()

        self.send_error(HTTPStatus.NOT_FOUND, "Page not found")

    def resolve_public_path(self, path: str) -> str | None:
        if path in {"/", "/index.html"}:
            return "/index.html"
        if path in {"/agents", "/agents/"}:
            return "/agents.html"
        if path.startswith("/agents/"):
            return "/agent.html"
        return None

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/v1/chat/completions":
            self.respond_json({"error": {"message": "Not Found"}}, status=HTTPStatus.NOT_FOUND)
            return

        content_length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(content_length)
        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except json.JSONDecodeError:
            self.respond_json(
                {"error": {"message": "Invalid JSON body"}},
                status=HTTPStatus.BAD_REQUEST,
            )
            return

        if payload.get("stream"):
            self.respond_json(
                {"error": {"message": "Streaming is not implemented in this prototype"}},
                status=HTTPStatus.BAD_REQUEST,
            )
            return

        model = str(payload.get("model", "")).strip()
        if not model:
            self.respond_json(
                {"error": {"message": "`model` is required and should map to an agent id"}},
                status=HTTPStatus.BAD_REQUEST,
            )
            return

        catalog = load_catalog()
        categories = index_categories(catalog)
        agent = get_agent(catalog, model)
        if agent is None:
            self.respond_json(
                {"error": {"message": f"Unknown agent: {model}"}},
                status=HTTPStatus.NOT_FOUND,
            )
            return

        messages = payload.get("messages", [])
        user_message = ""
        if isinstance(messages, list):
            for message in reversed(messages):
                if isinstance(message, dict) and message.get("role") == "user":
                    content = message.get("content", "")
                    if isinstance(content, str):
                        user_message = content
                        break

        category_name = categories[agent["categoryId"]]["name"]
        response_text = build_completion(agent, category_name, user_message)

        prompt_tokens = estimate_tokens(user_message)
        completion_tokens = estimate_tokens(response_text)

        response = {
            "id": f"chatcmpl-{uuid.uuid4().hex[:12]}",
            "object": "chat.completion",
            "created": int(time.time()),
            "model": agent["id"],
            "choices": [
                {
                    "index": 0,
                    "message": {
                        "role": "assistant",
                        "content": response_text
                    },
                    "finish_reason": "stop"
                }
            ],
            "usage": {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": prompt_tokens + completion_tokens
            },
            "agent": {
                "id": agent["id"],
                "name": agent["name"],
                "category": category_name,
                "status": agent["status"],
                "version": agent["version"],
                "knowledgeDocuments": agent["knowledgeDocuments"]
            }
        }
        self.respond_json(response)

    def handle_api_get(self, parsed: Any) -> None:
        catalog = load_catalog()
        categories = index_categories(catalog)

        if parsed.path == "/api/v1/health":
            self.respond_json({"status": "ok", "service": "open-agent-router"})
            return

        if parsed.path == "/api/v1/categories":
            category_counts = []
            for category in catalog["categories"]:
                count = sum(
                    1 for agent in catalog["agents"] if agent["categoryId"] == category["id"]
                )
                category_counts.append(
                    {
                        "id": category["id"],
                        "name": category["name"],
                        "description": category["description"],
                        "count": count
                    }
                )
            self.respond_json({"items": category_counts, "updatedAt": catalog["updatedAt"]})
            return

        if parsed.path == "/api/v1/agents":
            query = parse_qs(parsed.query)
            agents = list_agents(catalog, query)
            items = []
            for agent in agents:
                items.append(
                    {
                        **agent,
                        "category": categories[agent["categoryId"]]
                    }
                )
            self.respond_json(
                {
                    "site": catalog["site"],
                    "updatedAt": catalog["updatedAt"],
                    "items": items
                }
            )
            return

        if parsed.path.startswith("/api/v1/agents/"):
            agent_id = parsed.path.rsplit("/", 1)[-1]
            agent = get_agent(catalog, agent_id)
            if agent is None:
                self.respond_json(
                    {"error": {"message": "Agent not found"}},
                    status=HTTPStatus.NOT_FOUND,
                )
                return
            self.respond_json(
                {
                    **agent,
                    "category": categories[agent["categoryId"]],
                    "site": catalog["site"],
                    "updatedAt": catalog["updatedAt"]
                }
            )
            return

        self.respond_json({"error": {"message": "Not Found"}}, status=HTTPStatus.NOT_FOUND)

    def respond_json(self, payload: dict[str, Any], status: HTTPStatus = HTTPStatus.OK) -> None:
        encoded = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)


def run_server(host: str, port: int) -> None:
    handler = partial(AgentRouterHandler, directory=str(PUBLIC_DIR))
    httpd = ThreadingHTTPServer((host, port), handler)
    print(f"Serving Open Agent Router on http://{host}:{port}")
    httpd.serve_forever()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run the Open Agent Router prototype.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    run_server(args.host, args.port)
