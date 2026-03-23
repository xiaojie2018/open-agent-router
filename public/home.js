const { escapeHtml, fetchJSON, buildPythonExample } = window.AgentRouterCommon;

const elements = {
  homeStats: document.getElementById("home-stats"),
  heroPreview: document.getElementById("hero-preview"),
  categoryPreviewGrid: document.getElementById("category-preview-grid"),
  featuredList: document.getElementById("featured-list"),
  homePythonExample: document.getElementById("home-python-example")
};

function renderStats(agents, categories) {
  const knowledgeCount = agents.reduce(
    (total, agent) => total + (agent.knowledgeDocuments || 0),
    0
  );

  const stats = [
    { value: agents.length, label: "智能体" },
    { value: categories.length, label: "分类" },
    { value: `${knowledgeCount}+`, label: "知识文档" },
    { value: "1", label: "统一入口" }
  ];

  elements.homeStats.innerHTML = stats
    .map(
      (item) => `
        <article class="mini-stat-card">
          <div class="mini-stat-value">${escapeHtml(item.value)}</div>
          <div class="mini-stat-label">${escapeHtml(item.label)}</div>
        </article>
      `
    )
    .join("");
}

function renderHeroPreview(agents) {
  const previewAgents = agents.slice(0, 2);

  elements.heroPreview.innerHTML = previewAgents
    .map(
      (agent) => `
        <a class="preview-line" href="/agents/${encodeURIComponent(agent.slug || agent.id)}">
          <div>
            <div class="preview-line-name">${escapeHtml(agent.name)}</div>
            <div class="preview-line-text">${escapeHtml(agent.tagline)}</div>
          </div>
          <span class="pill">查看</span>
        </a>
      `
    )
    .join("");
}

function renderCategoryPreview(categories) {
  elements.categoryPreviewGrid.innerHTML = categories
    .map(
      (category) => `
        <a class="card category-preview-card" href="/agents?category=${encodeURIComponent(category.id)}">
          <div class="section-tag">${escapeHtml(category.name)}</div>
          <h3>${escapeHtml(category.name)}</h3>
          <p>${escapeHtml(category.description)}</p>
          <div class="category-preview-footer">
            <span class="pill">${escapeHtml(category.count)} agents</span>
            <span class="category-preview-link">进入目录</span>
          </div>
        </a>
      `
    )
    .join("");
}

function renderFeaturedList(agents) {
  const featuredAgents = agents.filter((agent) => agent.featured).slice(0, 4);

  elements.featuredList.innerHTML = featuredAgents
    .map(
      (agent) => `
        <a class="featured-line" href="/agents/${encodeURIComponent(agent.slug || agent.id)}">
          <div class="featured-line-main">
            <div class="featured-line-name">${escapeHtml(agent.name)}</div>
            <div class="featured-line-text">${escapeHtml(agent.summary)}</div>
          </div>
          <div class="featured-line-meta">
            <span class="pill">${escapeHtml(agent.category.name)}</span>
            <span class="pill">KB ${escapeHtml(agent.knowledgeDocuments)}</span>
            <span class="featured-line-arrow">详情</span>
          </div>
        </a>
      `
    )
    .join("");
}

async function init() {
  const [agentsPayload, categoriesPayload] = await Promise.all([
    fetchJSON("/api/v1/agents"),
    fetchJSON("/api/v1/categories")
  ]);

  const agents = agentsPayload.items;
  const categories = categoriesPayload.items;
  const exampleAgent = agents.find((agent) => agent.featured) || agents[0];

  renderStats(agents, categories);
  renderHeroPreview(agents);
  renderCategoryPreview(categories);
  renderFeaturedList(agents);

  if (exampleAgent) {
    elements.homePythonExample.textContent = buildPythonExample(exampleAgent);
  }
}

init().catch((error) => {
  console.error(error);
  elements.heroPreview.innerHTML = `
    <div class="empty-state">首页数据加载失败：${escapeHtml(error.message)}</div>
  `;
});
