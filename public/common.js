window.AgentRouterCommon = (() => {
  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function fetchJSON(url) {
    const response = await fetch(url);
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload?.error?.message || `Request failed: ${response.status}`);
    }

    return payload;
  }

  function buildPythonExample(agent) {
    const endpoint = `${window.location.origin}/api/v1/chat/completions`;
    return `import requests
import json

response = requests.post(
  url="${endpoint}",
  headers={
    "Authorization": "Bearer <OPENAGENT_API_KEY>",
    "HTTP-Referer": "<YOUR_SITE_URL>",
    "X-OpenRouter-Title": "<YOUR_SITE_NAME>"
  },
  data=json.dumps({
    "model": "${agent.configuration.model}",
    "messages": [
      {
        "role": "user",
        "content": "请帮我处理一个关于 ${agent.name} 的任务"
      }
    ]
  })
)

print(response.json())`;
  }

  function buildCurlExample(agent) {
    const endpoint = `${window.location.origin}/api/v1/chat/completions`;
    return `curl -s ${endpoint} \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer <OPENAGENT_API_KEY>' \\
  -d '{
    "model": "${agent.configuration.model}",
    "messages": [
      {
        "role": "user",
        "content": "请帮我处理一个关于 ${agent.name} 的任务"
      }
    ]
  }'`;
  }

  return {
    escapeHtml,
    fetchJSON,
    buildPythonExample,
    buildCurlExample
  };
})();
