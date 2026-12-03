/**
 * ============================================================
 * LUCASNODE NATIVE API CLIENT
 * ============================================================
 *
 * Centralized API communication for LucasNode.
 *
 * - Single LucasNode backend origin
 * - LucasNode native access token
 * - Secure Bearer authentication
 * - JSON request/response handling
 * - Timeout and network error handling
 * - No fake success responses
 *
 * IMPORTANT:
 * This file does not create backend endpoints.
 * Each requested endpoint must exist on LNNB.
 * ============================================================
 */
localStorage.getItem("lucasnode_access_token")
/**
 * Single backend origin.
 *
 * Keep this URL only while the corresponding API endpoints
 * are still served by the LucasNode backend.
 */
export const API_ORIGIN = (location.hostname === "localhost" || location.hostname === "127.0.0.1") ? "http://127.0.0.1:1573" : "https://api.lucasnode.com";

/**
 * Default request timeout: 30 seconds.
 */
const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Custom API error.
 */
export class LucasNodeApiError extends Error {
  constructor(message, { status = 0, code = "API_ERROR", details = null } = {}) {
    super(message);
    this.name = "LucasNodeApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Build a safe API URL.
 */
function buildApiUrl(path) {
  if (typeof path !== "string" || !path.trim()) {
    throw new LucasNodeApiError("API path si sahihi.", {
      code: "INVALID_PATH",
    });
  }

  // Only allow paths relative to the configured API origin.
  if (/^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith("//")) {
    throw new LucasNodeApiError(
      "Tumia API path ya ndani, si URL ya nje.",
      { code: "INVALID_PATH" }
    );
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(normalizedPath, API_ORIGIN);

  if (url.origin !== API_ORIGIN) {
    throw new LucasNodeApiError("API origin hairuhusiwi.", {
      code: "INVALID_ORIGIN",
    });
  }

  return url;
}

/**
 * Get the current lucasnode access token.
 *
 * This token is sent to the existing backend for authentication.
 * The backend must validate it before granting access.
 */
async function getAccessToken() {
  // Read the session created by LucasNode authentication.
  try {
    const storedSession = sessionStorage.getItem("lucasnode_session");

    if (storedSession) {
      const session = JSON.parse(storedSession);
      const token = session?.access_token || session?.accessToken;

      if (typeof token === "string" && token.trim()) {
        return token.trim();
      }
    }
  } catch {
    // Continue to the shared access-token fallback.
  }

  // Support the existing login flow while both auth flows are unified.
  try {
    const token = localStorage.getItem("lucasnode_access_token");
    return typeof token === "string" && token.trim()
      ? token.trim()
      : null;
  } catch {
    return null;
  }
}

/**
 * Parse a response without assuming every response is JSON.
 */
async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      throw new LucasNodeApiError(
        "Backend imerudisha JSON isiyosomika.",
        {
          status: response.status,
          code: "INVALID_JSON",
        }
      );
    }
  }

  const text = await response.text();

  return {
    success: response.ok,
    message: text,
  };
}

/**
 * Unified API request function.
 *
 * Usage:
 *   const result = await apiRequest("GET", "/api/afya");
 *
 *   const result = await apiRequest(
 *     "POST",
 *     "/api/tovuti",
 *     { name, slug, html }
 *   );
 *
 * Returns:
 *   {
 *     ok: boolean,
 *     status: number,
 *     data: object | null
 *   }
 *
 * Throws LucasNodeApiError for network, timeout and
 * configuration failures.
 */
export async function apiRequest(
  method,
  path,
  body = undefined,
  requireAuth = true,
  options = {}
) {
  const normalizedMethod = String(method || "GET").toUpperCase();

  const allowedMethods = new Set([
    "GET",
    "POST",
    "PATCH",
    "DELETE",
  ]);

  if (!allowedMethods.has(normalizedMethod)) {
    throw new LucasNodeApiError("HTTP method hairuhusiwi.", {
      code: "INVALID_METHOD",
    });
  }

  const url = buildApiUrl(path);
  const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS;

  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (requireAuth) {
    const token = await getAccessToken();

    if (!token) {
      throw new LucasNodeApiError(
        "Tafadhali ingia kwenye akaunti yako kwanza.",
        {
          status: 401,
          code: "AUTH_REQUIRED",
        }
      );
    }

    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  try {
    const response = await fetch(url.toString(), {
      method: normalizedMethod,
      headers,
      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),
      signal: controller.signal,
      credentials: "omit",
    });

    const data = await parseResponse(response);

    return {
      ok: response.ok,
      status: response.status,
      data,
    };
  } catch (error) {
    if (error instanceof LucasNodeApiError) {
      throw error;
    }

    if (error.name === "AbortError") {
      throw new LucasNodeApiError(
        "Ombi limechukua muda mrefu sana. Jaribu tena.",
        {
          code: "REQUEST_TIMEOUT",
        }
      );
    }

    throw new LucasNodeApiError(
      "Imeshindikana kuwasiliana na LucasNode API.",
      {
        code: "NETWORK_ERROR",
        details: error.message,
      }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Convenience helper for public endpoints.
 */
export function apiGetPublic(path, options = {}) {
  return apiRequest("GET", path, undefined, false, options);
}

/**
 * Convenience helper for authenticated GET requests.
 */
export function apiGet(path, options = {}) {
  return apiRequest("GET", path, undefined, true, options);
}

/**
 * Convenience helper for authenticated POST requests.
 */
export function apiPost(path, body, options = {}) {
  return apiRequest("POST", path, body, true, options);
}

/**
 * Convenience helper for authenticated PATCH requests.
 */
export function apiPatch(path, body, options = {}) {
  return apiRequest("PATCH", path, body, true, options);
}

/**
 * Convenience helper for authenticated DELETE requests.
 */
export function apiDelete(path, options = {}) {
  return apiRequest("DELETE", path, undefined, true, options);
}

/**
 * Health check against the existing backend.
 *
 * This checks the API only. It does not prove that every
 * LucasNode service is operational.
 */
export async function checkApiHealth() {
  return apiGetPublic("/api/afya", {
    timeoutMs: 10_000,
  });
}

<<<<<<< Updated upstream
/**
 * Autonomous Remote Pipeline & Directives Client (/api/pipeline/*)
 */
export async function getPipelineStages(options = {}) {
  return apiGet("/api/pipeline/stages", options);
}

export async function getPipelineRun(runId, options = {}) {
  return apiGet(`/api/pipeline/runs/${encodeURIComponent(runId)}`, options);
}

export async function listProjectPipelineRuns(projectId, options = {}) {
  return apiGet(
    `/api/pipeline/projects/${encodeURIComponent(projectId)}/runs`,
    options
  );
}

export async function executePipelineDirective(directive, options = {}) {
  return apiPost(
    "/api/pipeline/directives/execute",
    directive?.directive ? directive : { directive },
    options
  );
}

export async function executePipelineDirectiveBatch(directives, options = {}) {
  return apiPost(
    "/api/pipeline/directives/execute",
    { directives: Array.isArray(directives) ? directives : [] },
    options
  );
}

export function triggerAutonomousRemotePipeline(projectId, options = {}) {
  const {
    customerId,
    deploymentId,
    runId,
    correlationId,
    version,
    targetPort,
    constraints,
    metadata,
    issuedAt,
    directiveId,
    requestOptions,
  } = options;

  return executePipelineDirective(
    {
      ...(directiveId ? { directiveId } : {}),
      ...(issuedAt ? { issuedAt } : {}),
      action: "pipeline.trigger",
      target: {
        projectId,
        ...(customerId ? { customerId } : {}),
        ...(deploymentId ? { deploymentId } : {}),
        ...(runId ? { runId } : {}),
        ...(correlationId ? { correlationId } : {}),
        ...(version ? { version } : {}),
        ...(typeof targetPort === "number" ? { targetPort } : {}),
      },
      ...(constraints ? { constraints } : {}),
      ...(metadata ? { metadata } : {}),
    },
    requestOptions
  );
}

export function retryAutonomousPipeline(projectId, options = {}) {
  return executePipelineDirective(
    {
      ...(options.directiveId ? { directiveId: options.directiveId } : {}),
      ...(options.issuedAt ? { issuedAt: options.issuedAt } : {}),
      action: "pipeline.retry",
      target: {
        projectId,
        ...(options.customerId ? { customerId: options.customerId } : {}),
        ...(options.deploymentId ? { deploymentId: options.deploymentId } : {}),
        ...(options.runId ? { runId: options.runId } : {}),
        ...(options.correlationId ? { correlationId: options.correlationId } : {}),
        ...(options.version ? { version: options.version } : {}),
      },
      ...(options.constraints ? { constraints: options.constraints } : {}),
      ...(options.metadata ? { metadata: options.metadata } : {}),
    },
    options.requestOptions
  );
}

export function cancelAutonomousPipeline(projectId, runId, options = {}) {
  return executePipelineDirective(
    {
      ...(options.directiveId ? { directiveId: options.directiveId } : {}),
      ...(options.issuedAt ? { issuedAt: options.issuedAt } : {}),
      action: "pipeline.cancel",
      target: {
        projectId,
        ...(runId ? { runId } : {}),
        ...(options.customerId ? { customerId: options.customerId } : {}),
        ...(options.deploymentId ? { deploymentId: options.deploymentId } : {}),
        ...(options.correlationId ? { correlationId: options.correlationId } : {}),
      },
      ...(options.constraints ? { constraints: options.constraints } : {}),
      ...(options.metadata ? { metadata: options.metadata } : {}),
    },
    options.requestOptions
  );
}

export function promoteAutonomousDeployment(projectId, deploymentId, options = {}) {
  return executePipelineDirective(
    {
      ...(options.directiveId ? { directiveId: options.directiveId } : {}),
      ...(options.issuedAt ? { issuedAt: options.issuedAt } : {}),
      action: "deploy.promote",
      target: {
        projectId,
        deploymentId,
        ...(options.customerId ? { customerId: options.customerId } : {}),
        ...(options.version ? { version: options.version } : {}),
        ...(typeof options.targetPort === "number" ? { targetPort: options.targetPort } : {}),
      },
      ...(options.constraints ? { constraints: options.constraints } : {}),
      ...(options.metadata ? { metadata: options.metadata } : {}),
    },
    options.requestOptions
  );
}

export function rollbackAutonomousDeployment(projectId, deploymentId, options = {}) {
  return executePipelineDirective(
    {
      ...(options.directiveId ? { directiveId: options.directiveId } : {}),
      ...(options.issuedAt ? { issuedAt: options.issuedAt } : {}),
      action: "deploy.rollback",
      target: {
        projectId,
        ...(deploymentId ? { deploymentId } : {}),
        ...(options.customerId ? { customerId: options.customerId } : {}),
        ...(options.version ? { version: options.version } : {}),
      },
      ...(options.constraints ? { constraints: options.constraints } : {}),
      ...(options.metadata ? { metadata: options.metadata } : {}),
    },
    options.requestOptions
  );
=======
if (typeof window !== "undefined" && typeof apiRequest === "function" && !window.apiRequest) {
  window.apiRequest = apiRequest;
>>>>>>> Stashed changes
}
