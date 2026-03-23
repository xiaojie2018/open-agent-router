const { escapeHtml, fetchJSON, buildPythonExample, buildCurlExample } =
  window.AgentRouterCommon;

const elements = {
  breadcrumbName: document.getElementById("breadcrumb-name"),
  pageTitle: document.getElementById("agent-page-title"),
  pageSubtitle: document.getElementById("agent-page-subtitle"),
  detailRoot: document.getElementById("agent-detail-root")
};

function getAgentIdFromPath() {
  const parts = window.location.pathname.split("/").filter(Boolean);
  return decodeURIComponent(parts[1] || "");
}

function renderNotFound(agentId) {
  elements.breadcrumbName.textContent = "未找到";
  elements.pageTitle.textContent = "未找到对应智能体";
  elements.pageSubtitle.textContent = `无法找到 ID 为 ${agentId || "unknown"} 的智能体。`;
  elements.detailRoot.innerHTML = `
    <div class="empty-state">
      该智能体不存在，或者尚未写入配置文件。返回 <a href="/agents">智能体目录</a> 查看全部列表。
    </div>
  `;
}

function renderDetail(agent) {
  elements.breadcrumbName.textContent = agent.name;
  elements.pageTitle.textContent = agent.name;
  elements.pageSubtitle.textContent = agent.tagline;

  const pythonExample = buildPythonExample(agent);
  const curlExample = buildCurlExample(agent);

  elements.detailRoot.innerHTML = `
    <section class="detail-hero-grid">
      <article class="card detail-card">
        <div class="section-tag">${escapeHtml(agent.category.name)}</div>
        <h2>${escapeHtml(agent.name)}</h2>
        <p class="detail-lead">${escapeHtml(agent.description)}</p>
        <div class="detail-meta-grid">
          <div class="meta-tile">
            <span class="meta-key">Agent ID</span>
            <span class="meta-value">${escapeHtml(agent.configuration.model)}</span>
          </div>
          <div class="meta-tile">
            <span class="meta-key">Status</span>
            <span class="meta-value">${escapeHtml(agent.status)}</span>
          </div>
          <div class="meta-tile">
            <span class="meta-key">Owner</span>
            <span class="meta-value">${escapeHtml(agent.owner)}</span>
          </div>
          <div class="meta-tile">
            <span class="meta-key">Knowledge Docs</span>
            <span class="meta-value">${escapeHtml(agent.knowledgeDocuments)}</span>
          </div>
        </div>
      </article>
      <article class="card detail-card">
        <div class="section-tag">功能</div>
        <ul class="detail-list">
          ${(agent.capabilities || [])
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join("")}
        </ul>
      </article>
    </section>

    <section class="detail-grid">
      <article class="card detail-card">
        <div class="section-tag">知识库</div>
        <p>${escapeHtml(agent.knowledgeBase.overview)}</p>
        <ul class="detail-list">
          ${(agent.knowledgeBase.collections || [])
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join("")}
        </ul>
        <p class="muted">更新策略：${escapeHtml(agent.knowledgeBase.refreshPolicy)}</p>
        <p class="muted">支持格式：${escapeHtml((agent.knowledgeBase.formats || []).join(" / "))}</p>
      </article>

      <article class="card detail-card">
        <div class="section-tag">适用场景</div>
        <ul class="detail-list">
          ${(agent.useCases || [])
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join("")}
        </ul>
      </article>

      <article class="card detail-card">
        <div class="section-tag">输入输出</div>
        <div class="split-list">
          <div>
            <h3>Inputs</h3>
            <ul class="detail-list">
              ${(agent.inputs || [])
                .map((item) => `<li>${escapeHtml(item)}</li>`)
                .join("")}
            </ul>
          </div>
          <div>
            <h3>Outputs</h3>
            <ul class="detail-list">
              ${(agent.outputs || [])
                .map((item) => `<li>${escapeHtml(item)}</li>`)
                .join("")}
            </ul>
          </div>
        </div>
      </article>

      <article class="card detail-card">
        <div class="section-tag">配置项</div>
        <ul class="detail-list">
          <li>入口：${escapeHtml(agent.configuration.entrypoint)}</li>
          <li>路由模式：${escapeHtml(agent.configuration.routingMode)}</li>
          <li>输出格式：${escapeHtml(agent.configuration.outputFormat)}</li>
          <li>知识检索：${escapeHtml(agent.configuration.knowledgeRetrieval)}</li>
          <li>可见性：${escapeHtml(agent.visibility)}</li>
          <li>延迟：${escapeHtml(agent.latency)}</li>
        </ul>
      </article>

      <article class="card detail-card">
        <div class="section-tag">限制说明</div>
        <ul class="detail-list">
          ${(agent.limitations || [])
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join("")}
        </ul>
      </article>
    </section>

    <section class="code-grid">
      <article class="card detail-card">
        <div class="section-tag">Python 调用</div>
        <pre><code>${escapeHtml(pythonExample)}</code></pre>
      </article>
      <article class="card detail-card">
        <div class="section-tag">cURL 调用</div>
        <pre><code>${escapeHtml(curlExample)}</code></pre>
      </article>
    </section>
  `;
}

async function init() {
  const agentId = getAgentIdFromPath();
  if (!agentId) {
    renderNotFound(agentId);
    return;
  }

  try {
    const agent = await fetchJSON(`/api/v1/agents/${encodeURIComponent(agentId)}`);
    renderDetail(agent);
  } catch (error) {
    console.error(error);
    renderNotFound(agentId);
  }
}

init();
