import {
  AutonomousPipelineEngine,
  autonomousPipelineStages
} from "./pipeline-engine.js";

const engine = new AutonomousPipelineEngine({
  loadFiles: async projectId => {
    const bridge = window.LucasNodeMainEditorBridge;

    if (!bridge) {
      throw new Error("Main Editor Bridge haijapatikana.");
    }

    return bridge.loadFiles(projectId);
  },

  iterateFiles: async function* (projectId, batchSize = 32) {
    const bridge = window.LucasNodeMainEditorBridge;

    if (!bridge?.iterateFiles) {
      throw new Error("Streaming Project Intake haipatikani.");
    }

    yield* bridge.iterateFiles(projectId, batchSize);
  },

  onEvent: event => {
    window.dispatchEvent(
      new CustomEvent("lucasnode:pipeline:event", {
        detail: event
      })
    );
  }
});

window.LucasNodeAutonomousPipeline = {
  engine,
  stages: autonomousPipelineStages,

  getState() {
    return engine.getState();
  },

  getProgress() {
    return engine.getProgress();
  },

  async start(projectId, options = {}) {
    return engine.execute(projectId, options);
  },

  resume(projectId) {
    return engine.resume(projectId);
  },

  async build(projectId) {
    return engine.execute(projectId, { startBuild: true });
  },

  async getBuildRuns(projectId) {
    return engine.refreshBuildRuns(projectId);
  },

  pause() {
    engine.stop();
  }
};

window.dispatchEvent(
  new CustomEvent("lucasnode:pipeline:ready")
);
