import {
  createProjectBuildRun,
  getProjectBuildRuns
} from "../api.js";

const STORAGE_PREFIX = "lucasnode:autonomous-pipeline:";

const STAGES = [
  "intake",
  "intelligence",
  "analysis",
  "planning",
  "continuation",
  "build",
  "validation",
  "recovery",
  "runtime",
  "persistence"
];

function createId() {
  return globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString();
}

function assertProjectId(projectId) {
  if (!projectId || typeof projectId !== "string") {
    throw new Error("Project ID halali inahitajika.");
  }
}

function normalizeFiles(files) {
  if (!files || typeof files !== "object" || Array.isArray(files)) {
    throw new Error("Project files hazijapatikana kwa muundo sahihi.");
  }

  return Object.entries(files).map(([path, content]) => ({
    path,
    content: typeof content === "string"
      ? content
      : JSON.stringify(content),
    size: typeof content === "string"
      ? new TextEncoder().encode(content).length
      : 0
  }));
}


const FILE_BATCH_SIZE = 32;
const CONTENT_CHUNK_SIZE = 256 * 1024;

function getExtension(path) {
  const name = path.split("/").pop() || "";
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index + 1).toLowerCase() : "unknown";
}

function getContent(value) {
  return typeof value === "string" ? value : JSON.stringify(value);
}

function getByteSize(content) {
  const encoder = new TextEncoder();
  let size = 0;

  for (let offset = 0; offset < content.length; offset += CONTENT_CHUNK_SIZE) {
    size += encoder.encode(
      content.slice(offset, offset + CONTENT_CHUNK_SIZE)
    ).byteLength;
  }

  return size;
}

function yieldToBrowser() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

async function inspectProjectChunked(files, onProgress = () => {}) {
  if (!files || typeof files !== "object" || Array.isArray(files)) {
    throw new Error("Project files hazijapatikana kwa muundo sahihi.");
  }

  const entries = Object.entries(files);
  const extensions = {};
  const languages = new Set();
  const frameworks = new Set();
  const metadata = [];
  const entryFiles = [];
  const configurationFiles = [];
  const emptyFiles = [];

  let totalBytes = 0;
  let processedFiles = 0;

  const frameworkPatterns = [
    ["React", /react/i],
    ["Vue", /vue/i],
    ["Svelte", /svelte/i]
  ];

  for (let batchStart = 0; batchStart < entries.length; batchStart += FILE_BATCH_SIZE) {
    const batch = entries.slice(batchStart, batchStart + FILE_BATCH_SIZE);

    for (const [path, rawContent] of batch) {
      const content = getContent(rawContent);
      const extension = getExtension(path);
      const size = getByteSize(content);

      totalBytes += size;
      extensions[extension] = (extensions[extension] || 0) + 1;

      if (["js", "jsx", "mjs", "cjs"].includes(extension)) languages.add("JavaScript");
      if (["ts", "tsx", "mts", "cts"].includes(extension)) languages.add("TypeScript");
      if (extension === "html") languages.add("HTML");
      if (extension === "css") languages.add("CSS");
      if (extension === "py") languages.add("Python");
      if (extension === "go") languages.add("Go");
      if (extension === "rs") languages.add("Rust");
      if (extension === "java") languages.add("Java");
      if (extension === "php") languages.add("PHP");
      if (extension === "rb") languages.add("Ruby");
      if (extension === "swift") languages.add("Swift");
      if (extension === "kt") languages.add("Kotlin");
      if (extension === "sql") languages.add("SQL");

      if (/(^|\/)(main|index|app)\.(js|jsx|ts|tsx|html)$/i.test(path)) {
        entryFiles.push(path);
      }

      if (/(^|\/)(package\.json|tsconfig\.json|vite\.config\.[^/]+|webpack\.config\.[^/]+)$/i.test(path)) {
        configurationFiles.push(path);
      }

      if (content.trim() === "") emptyFiles.push(path);

      let detectedContent = false;

      for (let offset = 0; offset < content.length; offset += CONTENT_CHUNK_SIZE) {
        const chunk = content.slice(offset, offset + CONTENT_CHUNK_SIZE);

        for (const [name, pattern] of frameworkPatterns) {
          if (!frameworks.has(name) && pattern.test(chunk)) {
            frameworks.add(name);
          }
        }

        detectedContent = true;
      }

      if (!detectedContent && /\.(vue|svelte)$/i.test(path)) {
        frameworks.add(extension === "vue" ? "Vue" : "Svelte");
      }

      if (/\.vue$/i.test(path)) frameworks.add("Vue");
      if (/\.svelte$/i.test(path)) frameworks.add("Svelte");

      metadata.push({ path, size });
      processedFiles++;
    }

    onProgress({
      processedFiles,
      totalFiles: entries.length,
      totalBytes,
      percentage: entries.length
        ? Math.round(processedFiles / entries.length * 100)
        : 100
    });

    await yieldToBrowser();
  }

  return {
    fileCount: entries.length,
    totalBytes,
    extensions,
    languages: [...languages],
    frameworks: [...frameworks],
    files: metadata,
    sourceAnalysis: {
      entryFiles,
      configurationFiles,
      emptyFiles
    },
    processing: {
      completed: true,
      processedFiles,
      totalFiles: entries.length,
      batchSize: FILE_BATCH_SIZE,
      contentChunkSize: CONTENT_CHUNK_SIZE
    }
  };
}

function createInitialState(projectId) {
  return {
    id: createId(),
    projectId,
    status: "initialized",
    currentStage: "intake",
    createdAt: now(),
    updatedAt: now(),
    completedStages: [],
    failedStages: [],
    analysis: null,
    plan: [],
    buildRun: null,
    events: []
  };
}


async function inspectProjectStream(iterateFiles, projectId, onProgress = () => {}) {
  const aggregate = {
    fileCount: 0,
    totalBytes: 0,
    extensions: {},
    languages: [],
    frameworks: [],
    files: [],
    entryFiles: [],
    configFiles: [],
    emptyFiles: [],
    batchCount: 0
  };

  const languages = new Set();
  const frameworks = new Set();

  for await (const batch of iterateFiles(projectId, FILE_BATCH_SIZE)) {
    const files = batch?.files;

    if (!files || typeof files !== "object" || Array.isArray(files)) {
      throw new Error("Streaming batch ina muundo usio sahihi.");
    }

    const result = await inspectProjectChunked(files);

    aggregate.fileCount += result.fileCount || 0;
    aggregate.totalBytes += result.totalBytes || 0;
    aggregate.batchCount += 1;

    for (const [extension, count] of Object.entries(result.extensions || {})) {
      aggregate.extensions[extension] =
        (aggregate.extensions[extension] || 0) + count;
    }

    for (const language of result.languages || []) languages.add(language);
    for (const framework of result.frameworks || []) frameworks.add(framework);

    aggregate.files.push(...(result.files || []));
    aggregate.entryFiles.push(...(result.entryFiles || []));
    aggregate.configFiles.push(...(result.configFiles || []));
    aggregate.emptyFiles.push(...(result.emptyFiles || []));

    onProgress({
      processedFiles: batch.processedFiles ?? aggregate.fileCount,
      totalFiles: batch.totalFiles ?? aggregate.fileCount,
      batchCount: aggregate.batchCount
    });

    await new Promise(resolve => setTimeout(resolve, 0));
  }

  aggregate.languages = [...languages];
  aggregate.frameworks = [...frameworks];

  if (!aggregate.fileCount) {
    throw new Error("Mradi hauna mafaili ya kuchambua.");
  }

  return aggregate;
}

export class AutonomousPipelineEngine {
  constructor(options = {}) {
    this.loadFiles = options.loadFiles;
    this.iterateFiles = options.iterateFiles;
    this.saveState = options.saveState;
    this.onEvent = options.onEvent || (() => {});
    this.state = null;
    this.running = false;
  }

  emit(type, message, details = {}) {
    const event = {
      id: createId(),
      type,
      message,
      details,
      timestamp: now()
    };

    if (this.state) {
      this.state.events.push(event);
      this.state.updatedAt = now();
    }

    this.onEvent(event);
    this.persist();
    return event;
  }

  persist() {
    if (!this.state) return;

    const serialized = JSON.stringify(this.state);

    try {
      localStorage.setItem(
        STORAGE_PREFIX + this.state.projectId,
        serialized
      );
    } catch (error) {
      this.emitStorageWarning(error);
    }

    if (this.saveState) {
      Promise.resolve(this.saveState(this.state)).catch(error => {
        this.onEvent({
          type: "persistence_error",
          message: "Pipeline state haikuweza kuhifadhiwa kwenye storage adapter.",
          details: { error: String(error) },
          timestamp: now()
        });
      });
    }
  }

  emitStorageWarning(error) {
    this.onEvent({
      type: "persistence_warning",
      message: "Local storage haikuweza kuhifadhi pipeline state.",
      details: { error: String(error) },
      timestamp: now()
    });
  }

  resume(projectId) {
    assertProjectId(projectId);

    const saved = localStorage.getItem(STORAGE_PREFIX + projectId);

    if (!saved) {
      this.state = createInitialState(projectId);
      this.emit("initialized", "Pipeline mpya imeanzishwa.");
      return this.state;
    }

    try {
      this.state = JSON.parse(saved);
    } catch {
      throw new Error("Pipeline state iliyohifadhiwa haiwezi kusomeka.");
    }

    this.emit("resumed", "Pipeline imeendelea kutoka hatua iliyohifadhiwa.");
    return this.state;
  }

  getState() {
    return this.state ? structuredClone(this.state) : null;
  }

  getProgress() {
    if (!this.state) return null;

    return {
      currentStage: this.state.currentStage,
      completed: this.state.completedStages.length,
      total: STAGES.length,
      percentage: Math.round(
        this.state.completedStages.length / STAGES.length * 100
      ),
      status: this.state.status
    };
  }

  async execute(projectId, options = {}) {
    assertProjectId(projectId);

    if (this.running) {
      throw new Error("Pipeline tayari inaendelea.");
    }

    if (typeof this.loadFiles !== "function") {
      throw new Error("Project file loader haijaunganishwa.");
    }

    this.resume(projectId);
    this.running = true;
    this.state.status = "running";
    this.persist();

    try {
      await this.runStage("intake", async () => {
        const files = await this.loadFiles(projectId);

        if (!files || Object.keys(files).length === 0) {
          throw new Error("Mradi hauna mafaili ya kuchambua.");
        }

        this.state.analysis = {
          ...(this.state.analysis || {}),
          fileCount: Object.keys(files).length,
          intakeCompleted: true,
          fileSnapshot: Object.keys(files).map(path => ({ path }))
        };

        return files;
      });

      const files = await this.loadFiles(projectId);

      await this.runStage("intelligence", async () => {
        if (typeof this.iterateFiles !== "function") {
          throw new Error("Streaming Project Intake haijaunganishwa kwenye Engine.");
        }

        const analysis = await inspectProjectStream(
          this.iterateFiles,
          projectId,
          progress => {
          this.state.analysis.processing = {
            ...progress,
            completed: false
          };

          this.emit(
            "analysis_progress",
            "Uchambuzi wa code unaendelea.",
            progress
          );
        });

        this.state.analysis = {
          ...this.state.analysis,
          ...analysis
        };
      });

      await this.runStage("analysis", async () => {
        this.state.analysis.sourceAnalysis =
          this.state.analysis.sourceAnalysis || {
            entryFiles: [],
            configurationFiles: [],
            emptyFiles: []
          };
      });

      await this.runStage("planning", async () => {
        const analysis = this.state.analysis;
        const plan = [];

        if (analysis.fileCount === 0) {
          plan.push({
            action: "inspect",
            description: "Chunguza muundo wa mradi."
          });
        }

        if (analysis.sourceAnalysis.entryFiles.length === 0) {
          plan.push({
            action: "identify-entry",
            description: "Tambua entry point ya programu."
          });
        }

        if (analysis.sourceAnalysis.emptyFiles.length > 0) {
          plan.push({
            action: "inspect-empty-files",
            description: "Chunguza mafaili tupu kabla ya kuyabadilisha."
          });
        }

        plan.push({
          action: "build",
          description: "Tumia Build Run iliyopo kuthibitisha mradi."
        });

        this.state.plan = plan;
      });

      this.emit(
        "plan_ready",
        "Uchambuzi na mpango wa hatua umekamilika.",
        { plan: this.state.plan }
      );

      if (options.startBuild === true) {
        await this.runStage("build", async () => {
          const result = await createProjectBuildRun(projectId, {
            source: "autonomous-pipeline",
            pipelineId: this.state.id
          });

          if (!result || result.success === false || result.error) {
            throw new Error(
              result?.error || "Build Run haikukubaliwa na mfumo."
            );
          }

          this.state.buildRun = result;
          return result;
        });
      }

      this.state.status = "paused";
      this.state.updatedAt = now();
      this.persist();

      this.emit(
        "pipeline_paused",
        "Hatua zilizotekelezwa zimehifadhiwa. Pipeline inaweza kuendelea baadaye."
      );

      return this.getState();
    } catch (error) {
      this.state.status = "failed";
      this.state.failedStages.push({
        stage: this.state.currentStage,
        error: String(error),
        timestamp: now()
      });

      this.emit("pipeline_failed", "Pipeline imesimama kutokana na hitilafu.", {
        error: String(error)
      });

      throw error;
    } finally {
      this.running = false;
      this.persist();
    }
  }

  async runStage(stage, operation) {
    this.state.currentStage = stage;
    this.state.updatedAt = now();

    this.emit("stage_started", `Hatua ${stage} imeanza.`);

    try {
      const result = await operation();

      if (!this.state.completedStages.includes(stage)) {
        this.state.completedStages.push(stage);
      }

      this.state.failedStages = this.state.failedStages.filter(
        item => item.stage !== stage
      );

      this.emit("stage_completed", `Hatua ${stage} imekamilika.`);
      return result;
    } catch (error) {
      this.emit("stage_failed", `Hatua ${stage} imeshindwa.`, {
        error: String(error)
      });
      throw error;
    }
  }

  async refreshBuildRuns(projectId) {
    assertProjectId(projectId);

    const result = await getProjectBuildRuns(projectId);

    this.emit("build_runs_refreshed", "Taarifa za Build Runs zimeombwa.");

    return result;
  }

  stop() {
    if (!this.state) return;

    this.state.status = "paused";
    this.state.updatedAt = now();
    this.persist();

    this.emit("pipeline_paused", "Pipeline imesimamishwa.");
  }
}

export const autonomousPipelineStages = [...STAGES];
