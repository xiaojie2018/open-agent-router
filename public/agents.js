const { escapeHtml, fetchJSON } = window.AgentRouterCommon;

const state = {
  categories: [],
  agents: [],
  search: "",
  searchPage: 1,
  searchPageSize: 4,
  categoryPageSize: 2,
  categoryPages: {}
};

const elements = {
  searchInput: document.getElementById("search-input"),
  searchResultsTitle: document.getElementById("search-results-title"),
  directoryList: document.getElementById("directory-list"),
  resultSummary: document.getElementById("result-summary"),
  directoryHint: document.getElementById("directory-hint"),
  pageSummary: document.getElementById("page-summary"),
  pagination: document.getElementById("pagination"),
  categoryDirectoryGrid: document.getElementById("category-directory-grid"),
  categorySectionTemplate: document.getElementById("category-section-template")
};

function initStateFromQuery() {
  const query = new URLSearchParams(window.location.search);
  const keyword = query.get("q");
  const page = Number.parseInt(query.get("page") || "1", 10);

  if (keyword) {
    state.search = keyword;
    elements.searchInput.value = keyword;
  }

  if (Number.isInteger(page) && page > 0) {
    state.searchPage = page;
  }
}

function syncSearchQuery() {
  const query = new URLSearchParams();

  if (state.search.trim()) {
    query.set("q", state.search.trim());
  }

  if (state.searchPage > 1) {
    query.set("page", String(state.searchPage));
  }

  const search = query.toString();
  const nextUrl = `${window.location.pathname}${search ? `?${search}` : ""}`;
  window.history.replaceState({}, "", nextUrl);
}

function categoryMap() {
  return Object.fromEntries(state.categories.map((category) => [category.id, category]));
}

function normalizedSearch() {
  return state.search.trim().toLowerCase();
}

function paginate(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, items.length);

  return {
    items: items.slice(startIndex, endIndex),
    currentPage: safePage,
    totalPages,
    startIndex,
    endIndex
  };
}

function getVisiblePages(currentPage, totalPages) {
  const pages = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, start + 4);
  const adjustedStart = Math.max(1, end - 4);

  for (let page = adjustedStart; page <= end; page += 1) {
    pages.push(page);
  }

  return pages;
}

function matchesSearch(agent, keyword, categories) {
  if (!keyword) {
    return true;
  }

  const category = categories[agent.categoryId];
  const haystack = [
    agent.name,
    agent.tagline,
    agent.summary,
    agent.description,
    category?.name,
    category?.description,
    ...(agent.capabilities || []),
    ...(agent.useCases || []),
    ...(agent.knowledgeBase?.collections || []),
    agent.knowledgeBase?.overview
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(keyword);
}

function getSearchResults() {
  const keyword = normalizedSearch();
  const categories = categoryMap();
  return state.agents.filter((agent) => matchesSearch(agent, keyword, categories));
}

function renderPager({ currentPage, totalPages, scope, categoryId = "" }) {
  if (totalPages <= 1) {
    return "";
  }

  const pages = getVisiblePages(currentPage, totalPages);

  return `
    <button
      class="page-button"
      type="button"
      data-pagination-scope="${escapeHtml(scope)}"
      data-category-id="${escapeHtml(categoryId)}"
      data-page-action="prev"
      ${currentPage === 1 ? "disabled" : ""}
    >
      上一页
    </button>
    ${pages
      .map(
        (page) => `
          <button
            class="page-button ${page === currentPage ? "active" : ""}"
            type="button"
            data-pagination-scope="${escapeHtml(scope)}"
            data-category-id="${escapeHtml(categoryId)}"
            data-page="${page}"
          >
            ${page}
          </button>
        `
      )
      .join("")}
    <button
      class="page-button"
      type="button"
      data-pagination-scope="${escapeHtml(scope)}"
      data-category-id="${escapeHtml(categoryId)}"
      data-page-action="next"
      ${currentPage === totalPages ? "disabled" : ""}
    >
      下一页
    </button>
  `;
}

function renderAgentLine(agent, options = {}) {
  const { showCategory = true } = options;
  const category = categoryMap()[agent.categoryId];

  return `
    <a class="agent-line agent-search-line" href="/agents/${encodeURIComponent(agent.slug || agent.id)}">
      <div class="agent-line-main">
        ${
          showCategory
            ? `
              <div class="agent-line-top">
                <span class="section-tag">${escapeHtml(category?.name || agent.categoryId)}</span>
              </div>
            `
            : ""
        }
        <div class="agent-line-name">${escapeHtml(agent.name)}</div>
        <div class="agent-line-summary">${escapeHtml(agent.tagline)}</div>
        <div class="agent-line-description">${escapeHtml(agent.summary)}</div>
      </div>
      <div class="agent-line-side">
        <div class="agent-line-meta">
          <span class="pill">${escapeHtml(agent.status)}</span>
          <span class="pill">知识库 ${escapeHtml(agent.knowledgeDocuments)}</span>
          <span class="pill">${escapeHtml(agent.version)}</span>
        </div>
        <div class="agent-line-arrow">查看详情</div>
      </div>
    </a>
  `;
}

function renderSearchResults() {
  const results = getSearchResults();
  const keyword = state.search.trim();
  const page = paginate(results, state.searchPage, state.searchPageSize);
  state.searchPage = page.currentPage;

  elements.searchResultsTitle.textContent = keyword ? "搜索结果" : "全部结果";
  elements.resultSummary.textContent = `共 ${results.length} 个智能体`;
  elements.pageSummary.textContent = `第 ${page.currentPage} / ${page.totalPages} 页`;

  if (!results.length) {
    elements.directoryHint.textContent = `没有匹配到 “${keyword}” 的智能体。可以尝试缩短关键词，或者直接浏览下方分类。`;
    elements.directoryList.innerHTML = `
      <div class="empty-state">
        没有匹配结果。你可以修改搜索词，或者直接在下方按类别浏览智能体。
      </div>
    `;
    elements.pagination.innerHTML = "";
    syncSearchQuery();
    return;
  }

  elements.directoryHint.textContent = keyword
    ? `当前匹配 “${keyword}”，显示第 ${page.startIndex + 1}-${page.endIndex} 个结果。`
    : `当前展示全部智能体，显示第 ${page.startIndex + 1}-${page.endIndex} 个结果。输入关键词后，这里会直接更新匹配结果。`;

  elements.directoryList.innerHTML = page.items.map((agent) => renderAgentLine(agent)).join("");
  elements.pagination.innerHTML = renderPager({
    currentPage: page.currentPage,
    totalPages: page.totalPages,
    scope: "search"
  });
  syncSearchQuery();
}

function renderCategorySections() {
  elements.categoryDirectoryGrid.innerHTML = "";

  for (const category of state.categories) {
    const categoryAgents = state.agents.filter((agent) => agent.categoryId === category.id);
    const currentPage = state.categoryPages[category.id] || 1;
    const page = paginate(categoryAgents, currentPage, state.categoryPageSize);
    state.categoryPages[category.id] = page.currentPage;

    const section = elements.categorySectionTemplate.content.firstElementChild.cloneNode(true);
    section.querySelector("[data-role='category-tag']").textContent = category.name;
    section.querySelector("[data-role='category-name']").textContent = category.name;
    section.querySelector("[data-role='category-description']").textContent = category.description;
    section.querySelector("[data-role='category-count']").textContent = `共 ${categoryAgents.length} 个`;
    section.querySelector("[data-role='category-page-summary']").textContent =
      page.totalPages > 1 ? `第 ${page.currentPage} / ${page.totalPages} 页` : "单页";
    section.querySelector("[data-role='category-list']").innerHTML = page.items
      .map((agent) => renderAgentLine(agent, { showCategory: false }))
      .join("");
    section.querySelector("[data-role='category-pagination']").innerHTML = renderPager({
      currentPage: page.currentPage,
      totalPages: page.totalPages,
      scope: "category",
      categoryId: category.id
    });

    elements.categoryDirectoryGrid.appendChild(section);
  }
}

function bindEvents() {
  elements.searchInput.addEventListener("input", (event) => {
    state.search = event.target.value;
    state.searchPage = 1;
    renderSearchResults();
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-pagination-scope]");
    if (!button || button.disabled) {
      return;
    }

    const scope = button.dataset.paginationScope;
    const categoryId = button.dataset.categoryId;
    const page = button.dataset.page ? Number.parseInt(button.dataset.page, 10) : null;
    const action = button.dataset.pageAction;

    if (scope === "search") {
      if (action === "prev") {
        state.searchPage -= 1;
      } else if (action === "next") {
        state.searchPage += 1;
      } else if (page) {
        state.searchPage = page;
      }
      renderSearchResults();
      return;
    }

    if (scope === "category" && categoryId) {
      const currentPage = state.categoryPages[categoryId] || 1;

      if (action === "prev") {
        state.categoryPages[categoryId] = currentPage - 1;
      } else if (action === "next") {
        state.categoryPages[categoryId] = currentPage + 1;
      } else if (page) {
        state.categoryPages[categoryId] = page;
      }

      renderCategorySections();
    }
  });
}

async function init() {
  const [agentsPayload, categoriesPayload] = await Promise.all([
    fetchJSON("/api/v1/agents"),
    fetchJSON("/api/v1/categories")
  ]);

  state.agents = agentsPayload.items;
  state.categories = categoriesPayload.items;
  initStateFromQuery();

  renderSearchResults();
  renderCategorySections();
  bindEvents();
}

init().catch((error) => {
  console.error(error);
  elements.directoryList.innerHTML = `
    <div class="empty-state">
      智能体列表初始化失败：${escapeHtml(error.message)}
    </div>
  `;
});
