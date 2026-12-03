(() => {
  "use strict";

  const API_CONTRACTS = Object.freeze({
    createProject: {
      method: "POST",
      path: "/api/projects",
      body: {
        name: "string",
        slug: "string",
        type: "web",
        framework: "html",
        language: "javascript",
        description: "string"
      }
    },
    listProjects: {
      method: "GET",
      path: "/api/projects"
    },
    projectDetail: {
      method: "GET",
      path: "/api/projects/:projectId"
    },
    aiBuilderGenerate: {
      method: "POST",
      path: "/api/projects/:projectId/ai-builder"
    }
  });

  const frameworks = {
    web: [
      ["html", "HTML / CSS / JavaScript"],
      ["react", "React"],
      ["vue", "Vue"]
    ],
    backend: [
      ["node", "Node.js API"]
    ],
    fullstack: [
      ["react-node", "React + Node.js"]
    ]
  };

  let root;
  let selectedType = "web";
  let activeProjectId = "";

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);

  function renderFrameworks() {
    const select = root.querySelector("#ln-builder-framework");
    if (!select) return;

    select.innerHTML = frameworks[selectedType]
      .map(([value, label]) =>
        `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`
      ).join("");
  }

  function render() {
    root.innerHTML = `
      <div class="ln-builder-shell">
        <header class="ln-builder-heading">
          <div>
            <h2>LucasNode App Builder</h2>
            <p>Unda na usanidi wa project yako.</p>
          </div>
          <span class="ln-builder-mark">◆</span>
        </header>

        <section class="ln-builder-panel">
          <h3>01 · Project Information</h3>

          <label>
            Project Name
            <input id="ln-builder-name" maxlength="80"
              placeholder="Mfano: My Website" autocomplete="off">
          </label>

          <label>
            Project Slug
            <input id="ln-builder-slug" maxlength="80"
              placeholder="my-website" autocomplete="off">
          </label>

          <label>
            Description
            <textarea id="ln-builder-description" rows="3"
              maxlength="1000" placeholder="Eleza kazi ya project yako"></textarea>
          </label>
        </section>

        <section class="ln-builder-panel">
          <h3>02 · Project Type</h3>
          <label>
            Application Type
            <select id="ln-builder-type">
              <option value="web">Web Application</option>
              <option value="backend">Backend / API</option>
              <option value="fullstack">Full-stack Application</option>
            </select>
          </label>

          <label>
            Framework
            <select id="ln-builder-framework"></select>
          </label>

          <label>
            Main Language
            <select id="ln-builder-language">
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
            </select>
          </label>
        </section>

        <section class="ln-builder-panel">
          <h3>03 · Project Configuration</h3>
          <label>
            Initial Structure
            <select id="ln-builder-structure">
              <option value="standard">Standard project</option>
              <option value="minimal">Minimal project</option>
              <option value="modular">Modular project</option>
            </select>
          </label>

          <label>
            Visibility
            <select id="ln-builder-visibility">
              <option value="private">Private</option>
              <option value="public">Public</option>
            </select>
          </label>
        </section>


        <section class="ln-builder-panel" id="ln-builder-workspace">
          <h3>04 · Project Workspace & File Manager</h3>
          <p>Unda na simamia mafaili ya project yako.</p>

          <form id="ln-file-create-form" class="ln-file-create">
            <label>
              Jina la faili
              <input id="ln-file-new-name" maxlength="120"
                placeholder="Mfano: index.html" autocomplete="off" required>
            </label>
            <button type="submit" class="ln-file-button">＋ Unda Faili</button>
          </form>

          <div class="ln-file-layout">
            <div class="ln-file-list-panel">
              <strong>Mafaili ya Project</strong>
              <div id="ln-file-list" aria-live="polite">
                <p>Hakuna faili bado.</p>
              </div>
            </div>

            <div class="ln-file-editor-panel">
              <label>
                Faili lililochaguliwa
                <input id="ln-file-active-name" readonly
                  placeholder="Chagua faili">
              </label>

              <label>
                Maudhui ya faili
                <textarea id="ln-file-content" rows="12"
                  spellcheck="false" placeholder="Chagua au unda faili ili kuanza kuhariri."></textarea>
              </label>

              <div class="ln-file-actions">
                <button type="button" class="ln-file-button"
                  id="ln-file-rename">Rename</button>
                <button type="button" class="ln-file-button"
                  id="ln-file-delete">Delete</button>
              </div>
              <p id="ln-file-status" role="status" aria-live="polite"></p>
            </div>
          </div>
          <p class="ln-file-note">
            Mabadiliko ya sasa yanashikiliwa kwenye workspace ya ukurasa.
            Hifadhi ya kudumu itapatikana baada ya integration.
          </p>
        </section>

        <section class="ln-builder-panel" id="ln-ai-builder-panel">
          <h3>05 · AI Builder & Remote Autonomous Pipeline</h3>
          <p>Tuma maelezo (prompt) ili kutengeneza faili na kuingiza kazi kwenye autonomous pipeline remote.</p>

          <label>
            Project ID (inajaza kiotomatiki ukiumba project au weka ID halali)
            <input id="ln-ai-project-id" maxlength="120"
              placeholder="Mfano: proj_123456" autocomplete="off">
          </label>

          <label>
            Maelezo ya mradi (Prompt)
            <textarea id="ln-ai-prompt" rows="4" maxlength="20000"
              placeholder="Mfano: Tengeneza tovuti ya biashara yenye kurasa za huduma, bidhaa, na mawasiliano."></textarea>
          </label>

          <div class="ln-builder-actions">
            <button type="button" id="ln-ai-generate">
              ⚡ Tuma Kwenye Remote Pipeline
            </button>
            <p id="ln-ai-status" role="status" aria-live="polite"></p>
          </div>
          <pre id="ln-ai-result" class="ln-file-note" aria-live="polite"></pre>
        </section>

        <div class="ln-builder-actions">
          <button type="button" id="ln-builder-create">
            <span aria-hidden="true">＋</span> Create Project
          </button>
          <p id="ln-builder-message" role="status" aria-live="polite"></p>
        </div>
      </div>
    `;

    const style = document.createElement("style");
    style.id = "ln-builder-style";
    style.textContent = `
      #ln-builder-app .ln-builder-shell{display:grid;gap:18px;max-width:900px}
      #ln-builder-app .ln-builder-heading{display:flex;justify-content:space-between;align-items:center}
      #ln-builder-app h2,#ln-builder-app h3{margin:0 0 10px}
      #ln-builder-app p{color:var(--muted,#9ca3af)}
      #ln-builder-app .ln-builder-mark{font-size:28px;color:#818cf8}
      #ln-builder-app .ln-builder-panel{padding:20px;border:1px solid var(--border,#263244);border-radius:14px;background:var(--panel,#0b1220);display:grid;gap:13px}
      #ln-builder-app label{display:grid;gap:7px;font-size:14px}
      #ln-builder-app input,#ln-builder-app select,#ln-builder-app textarea{width:100%;min-width:0;padding:12px;border:1px solid var(--border,#334155);border-radius:9px;background:var(--bg,#030712);color:var(--text,#f8fafc);font:inherit}
      #ln-builder-app .ln-builder-actions button{padding:12px 18px;border:0;border-radius:9px;background:#4f46e5;color:white;font-weight:700;cursor:pointer;min-height:44px}
      #ln-builder-app .ln-builder-actions button:disabled{opacity:.6;cursor:wait}
      #ln-builder-app #ln-builder-message{margin-top:10px}
    `;

    style.textContent += `
      #ln-builder-app .ln-file-create{display:flex;gap:10px;align-items:end;flex-wrap:wrap}
      #ln-builder-app .ln-file-create label{flex:1;min-width:180px}
      #ln-builder-app .ln-file-layout{display:grid;grid-template-columns:minmax(130px,.75fr) minmax(0,1.5fr);gap:14px}
      #ln-builder-app .ln-file-list-panel,#ln-builder-app .ln-file-editor-panel{min-width:0}
      #ln-builder-app .ln-file-list-panel{border:1px solid var(--border,#334155);border-radius:10px;padding:12px}
      #ln-builder-app .ln-file-item{display:block;width:100%;text-align:left;margin-top:7px;padding:10px;border:1px solid var(--border,#334155);border-radius:8px;background:var(--bg,#030712);color:var(--text,#f8fafc);overflow-wrap:anywhere}
      #ln-builder-app .ln-file-item[aria-current="true"]{border-color:#818cf8;background:var(--accent-bg,#172554)}
      #ln-builder-app .ln-file-actions{display:flex;gap:8px;flex-wrap:wrap}
      #ln-builder-app .ln-file-button{padding:10px 14px;border:1px solid var(--border,#334155);border-radius:8px;background:var(--bg,#030712);color:var(--text,#f8fafc);min-height:42px}
      #ln-builder-app .ln-file-note{font-size:12px}
      @media(max-width:600px){#ln-builder-app .ln-file-layout{grid-template-columns:1fr}}
    `;

    if (!document.getElementById("ln-builder-style")) {
      document.head.appendChild(style);
    }

    root.querySelector("#ln-builder-type").addEventListener("change", event => {
      selectedType = event.target.value;
      renderFrameworks();
    });

    const nameInput = root.querySelector("#ln-builder-name");
    const slugInput = root.querySelector("#ln-builder-slug");

    nameInput.addEventListener("input", () => {
      if (!slugInput.dataset.edited) {
        slugInput.value = nameInput.value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
      }
    });

    slugInput.addEventListener("input", () => {
      slugInput.dataset.edited = "true";
    });

    root.querySelector("#ln-builder-create").addEventListener("click", createProject);
    root.querySelector("#ln-ai-generate").addEventListener("click", generateWithAiBuilder);

    window.addEventListener("lucasnode:builder-project-created", (event) => {
      const p = event?.detail?.project || {};
      const id = p.id || p.projectId || p.project_id || "";
      if (id) {
        activeProjectId = String(id);
        const input = root?.querySelector("#ln-ai-project-id");
        if (input && !input.value.trim()) {
          input.value = activeProjectId;
        }
      }
    });

    root.querySelector("#ln-file-create-form").addEventListener("submit", createWorkspaceFile);
    root.querySelector("#ln-file-content").addEventListener("input", updateWorkspaceFile);
    root.querySelector("#ln-file-rename").addEventListener("click", renameWorkspaceFile);
    root.querySelector("#ln-file-delete").addEventListener("click", deleteWorkspaceFile);
    renderWorkspaceFiles();

    renderFrameworks();
  }

  async function createProject() {
    const button = root.querySelector("#ln-builder-create");
    const message = root.querySelector("#ln-builder-message");

    const project = {
      name: root.querySelector("#ln-builder-name").value.trim(),
      slug: root.querySelector("#ln-builder-slug").value.trim(),
      description: root.querySelector("#ln-builder-description").value.trim(),
      type: selectedType,
      framework: root.querySelector("#ln-builder-framework").value,
      language: root.querySelector("#ln-builder-language").value,
      structure: root.querySelector("#ln-builder-structure").value,
      visibility: root.querySelector("#ln-builder-visibility").value
    };

    if (!project.name) {
      message.textContent = "Weka jina la project.";
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug)) {
      message.textContent = "Slug iwe na herufi ndogo, namba na hyphen pekee.";
      return;
    }

    if (project.name.length > 80 || project.description.length > 1000) {
      message.textContent = "Baadhi ya taarifa zimezidi urefu unaoruhusiwa.";
      return;
    }

    if (typeof window.apiRequest !== "function") {
      message.textContent = "LucasNode API client haijaanzishwa. Ingia tena kwenye akaunti.";
      return;
    }

    button.disabled = true;
    message.textContent = "Inaunda project...";

    try {
      const response = await window.apiRequest(
        "POST",
        API_CONTRACTS.createProject.path,
        project
      );

      if (!response?.ok || response.data?.success === false) {
        throw new Error(
          response?.data?.error ||
          response?.data?.message ||
          "Imeshindikana kuunda project."
        );
      }

      const createdProject =
        response.data?.project ||
        response.data?.data?.project ||
        response.data?.data ||
        null;

      message.textContent = "Project imeundwa kikamilifu.";

      window.dispatchEvent(new CustomEvent("lucasnode:builder-project-created", {
        detail: { project: createdProject || response.data }
      }));

      if (typeof window.loadProjects === "function") {
        await window.loadProjects();
      }
    } catch (error) {
      message.textContent = error?.message || "Imeshindikana kuwasiliana na Backend v2.";
    } finally {
      button.disabled = false;
    }
  }



  async function generateWithAiBuilder() {
    const button = root.querySelector("#ln-ai-generate");
    const statusEl = root.querySelector("#ln-ai-status");
    const resultEl = root.querySelector("#ln-ai-result");
    const projectIdInput = root.querySelector("#ln-ai-project-id");
    const promptInput = root.querySelector("#ln-ai-prompt");

    const rawProjectId = (
      projectIdInput?.value ||
      activeProjectId ||
      window.LucasNodeActiveProjectId ||
      ""
    ).trim();
    const requestText = (promptInput?.value || "").trim();

    if (!rawProjectId) {
      statusEl.textContent = "Weka Project ID kwanza au unda project mpya.";
      return;
    }

    if (!requestText) {
      statusEl.textContent = "Andika maelezo (prompt) ya mradi unaotaka kutengeneza.";
      return;
    }

    if (typeof window.apiRequest !== "function") {
      statusEl.textContent = "LucasNode API client haijaanzishwa. Ingia tena kwenye akaunti.";
      return;
    }

    button.disabled = true;
    statusEl.textContent = "Inatuma kwenye autonomous pipeline remote...";
    if (resultEl) resultEl.textContent = "";

    try {
      const endpoint = API_CONTRACTS.aiBuilderGenerate.path.replace(
        ":projectId",
        encodeURIComponent(rawProjectId)
      );

      const response = await window.apiRequest("POST", endpoint, {
        request: requestText,
        pipelineMode: "autonomous-remote"
      });

      const payload = response?.data || {};

      if (!response?.ok || payload.success === false) {
        const reason =
          payload.error ||
          payload.message ||
          (payload.status === "NEEDS_CLARIFICATION"
            ? "Maelezo yanahitaji ufafanuzi zaidi."
            : "Imeshindikana kutekeleza AI Builder.");
        statusEl.textContent = reason;
        if (resultEl) {
          resultEl.textContent = JSON.stringify({
            status: payload.status || response?.status || "ERROR",
            code: payload.code || null,
            conflictingPaths: payload.conflictingPaths || null,
            analysis: payload.analysis || null
          }, null, 2);
        }
        return;
      }

      activeProjectId = rawProjectId;
      statusEl.textContent =
        "Imetumwa kwenye pipeline (" + (payload.status || "QUEUED") + ").";

      if (resultEl) {
        resultEl.textContent = JSON.stringify({
          pipelineMode: "autonomous-remote",
          status: payload.status,
          framework: payload.framework,
          filesSaved: (payload.files || []).map((f) => f.path),
          buildRunId: payload.buildRun?.id || payload.buildRun?.runId || null,
          started: Boolean(payload.execution?.started)
        }, null, 2);
      }

      window.dispatchEvent(new CustomEvent("lucasnode:ai-builder-completed", {
        detail: { projectId: rawProjectId, mode: "autonomous-remote", result: payload }
      }));

      if (typeof window.loadProjects === "function") {
        await window.loadProjects();
      }
    } catch (error) {
      statusEl.textContent =
        error?.message || "Hitilafu wakati wa kuwasiliana na remote pipeline.";
    } finally {
      button.disabled = false;
    }
  }

  let activeWorkspaceFile = "";

  const FILE_API_CONTRACTS = Object.freeze({
    list: { method: "GET", path: "/api/projects/:projectId/files" },
    create: { method: "POST", path: "/api/projects/:projectId/files" },
    update: { method: "PUT", path: "/api/projects/:projectId/files/:fileId" },
    rename: { method: "PATCH", path: "/api/projects/:projectId/files/:fileId" },
    delete: { method: "DELETE", path: "/api/projects/:projectId/files/:fileId" }
  });

  function renderWorkspaceFiles() {
    const list = root.querySelector("#ln-file-list");
    if (!list) return;

    const bridge = window.LucasNodeEditorBridge;
    if (!bridge) {
      list.textContent = "Editor Bridge haijaanza.";
      return;
    }
    const names = bridge.list();
    list.innerHTML = names.length ? names.map(path =>
      '<button type="button" class="ln-file-item" data-file-path="' +
      escapeHTML(path) + '" aria-current="' +
      (path === activeWorkspaceFile ? "true" : "false") + '">' +
      escapeHTML(path) + "</button>"
    ).join("") : "<p>Hakuna faili kwenye Editor.</p>";

    list.querySelectorAll("[data-file-path]").forEach(button => {
      button.addEventListener("click", () => openWorkspaceFile(button.dataset.filePath));
    });
  }

  function createWorkspaceFile(event) {
    event.preventDefault();

    const input = root.querySelector("#ln-file-new-name");
    const path = input.value.trim();
    const status = root.querySelector("#ln-file-status");

    try {
      window.LucasNodeEditorBridge.create(path);
      input.value = "";
      openWorkspaceFile(path);
      status.textContent = "Faili limeongezwa kwenye Editor.";
      renderWorkspaceFiles();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  function openWorkspaceFile(path) {
    const bridge = window.LucasNodeEditorBridge;
    if (!bridge || !bridge.open(path)) return;

    activeWorkspaceFile = path;
    root.querySelector("#ln-file-active-name").value = path;
    root.querySelector("#ln-file-content").value = bridge.read(path);
    root.querySelector("#ln-file-status").textContent = "Faili limefunguliwa kwenye Editor.";
    renderWorkspaceFiles();
  }

  function updateWorkspaceFile() {
    if (!activeWorkspaceFile) return;
    try {
      window.LucasNodeEditorBridge.update(
        activeWorkspaceFile,
        root.querySelector("#ln-file-content").value
      );
      root.querySelector("#ln-file-status").textContent =
        "Mabadiliko yamepelekwa kwenye Editor na Preview.";
    } catch (error) {
      root.querySelector("#ln-file-status").textContent = error.message;
    }
  }

  function renameWorkspaceFile() {
    if (!activeWorkspaceFile) return;

    const next = prompt("Ingiza jina jipya la faili:", activeWorkspaceFile);
    if (next === null) return;

    const path = next.trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,119}$/.test(path) ||
        path.split("/").some(part => !part || part === "." || part === "..")) {
      root.querySelector("#ln-file-status").textContent = "Jina jipya si sahihi.";
      return;
    }

    if (window.LucasNodeEditorBridge.list().includes(path)) {
      root.querySelector("#ln-file-status").textContent = "Jina hilo tayari linatumika.";
      return;
    }

    try {
      window.LucasNodeEditorBridge.rename(activeWorkspaceFile, path);
      openWorkspaceFile(path);
      root.querySelector("#ln-file-status").textContent =
        "Jina limebadilishwa kwenye Editor.";
    } catch (error) {
      root.querySelector("#ln-file-status").textContent = error.message;
    }
  }

  function deleteWorkspaceFile() {
    if (!activeWorkspaceFile) return;

    if (!confirm("Una uhakika unataka kufuta faili hili kwenye workspace ya sasa?")) return;

    try {
      window.LucasNodeEditorBridge.delete(activeWorkspaceFile);
      activeWorkspaceFile = "";
      root.querySelector("#ln-file-active-name").value = "";
      root.querySelector("#ln-file-content").value = "";
      root.querySelector("#ln-file-status").textContent =
        "Faili limeondolewa kwenye Editor.";
      renderWorkspaceFiles();
    } catch (error) {
      root.querySelector("#ln-file-status").textContent = error.message;
    }
  }

  function mount() {
    const page = document.querySelector("#page-editor");
    if (!page) return;

    root = document.createElement("div");
    root.id = "ln-builder-app";
    page.prepend(root);
    render();

    window.LucasNodeAppBuilder = Object.freeze({
      contracts: API_CONTRACTS,
      fileContracts: FILE_API_CONTRACTS,
      open: () => {
        if (typeof window.showPage === "function") window.showPage("editor");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
