// Initializes the browser demo’s MCP tool registry, policy, and audit store.
(() => {
  const CONFIG_KEY = 'sipfas-demo-mcp-config-v1';
  const AUDIT_KEY = 'sipfas-demo-mcp-audit-v1';
  const CLIENT_ID = 'sipfas-web-demo';

  const ROLE_SCOPES = Object.freeze({
    CITIZEN: ['sipfas.reports.read', 'sipfas.reports.manage'],
    ADMIN: [
      'sipfas.reports.read',
      'sipfas.reports.manage',
      'sipfas.assignments.manage',
      'sipfas.analytics.read',
      'sipfas.export.write',
    ],
    OFFICER: [
      'sipfas.reports.read',
      'sipfas.assignments.read',
      'sipfas.work.write',
    ],
    SUPERVISOR: [
      'sipfas.reports.read',
      'sipfas.reports.manage',
      'sipfas.assignments.manage',
      'sipfas.verification.write',
      'sipfas.analytics.read',
      'sipfas.export.write',
    ],
  });

  const TOOL_DEFINITIONS = Object.freeze([
    {
      name: 'get_report',
      label: 'Detail laporan',
      roles: ['CITIZEN', 'ADMIN', 'OFFICER', 'SUPERVISOR'],
      scope: 'sipfas.reports.read',
      sideEffect: 'NONE',
      confirmation: false,
      resource: 'scoped',
      fields: ['reportId'],
    },
    {
      name: 'list_reports',
      label: 'Daftar laporan',
      roles: ['CITIZEN', 'ADMIN', 'OFFICER', 'SUPERVISOR'],
      scope: 'sipfas.reports.read',
      sideEffect: 'NONE',
      confirmation: false,
      resource: 'scoped',
      fields: [
        'status',
        'category',
        'priority',
        'department',
        'limit',
        'cursor',
      ],
    },
    {
      name: 'get_report_timeline',
      label: 'Timeline laporan',
      roles: ['CITIZEN', 'ADMIN', 'OFFICER', 'SUPERVISOR'],
      scope: 'sipfas.reports.read',
      sideEffect: 'NONE',
      confirmation: false,
      resource: 'scoped',
      fields: ['reportId'],
    },
    {
      name: 'get_overdue_reports',
      label: 'Laporan overdue',
      roles: ['ADMIN', 'SUPERVISOR'],
      scope: 'sipfas.analytics.read',
      sideEffect: 'NONE',
      confirmation: false,
      resource: 'scope',
      fields: ['limit', 'cursor'],
    },
    {
      name: 'get_officer_tasks',
      label: 'Tugas petugas',
      roles: ['OFFICER', 'SUPERVISOR'],
      scope: 'sipfas.assignments.read',
      sideEffect: 'NONE',
      confirmation: false,
      resource: 'assigned-or-scope',
      fields: ['status', 'limit', 'cursor'],
    },
    {
      name: 'get_report_statistics',
      label: 'Statistik laporan',
      roles: ['ADMIN', 'SUPERVISOR'],
      scope: 'sipfas.analytics.read',
      sideEffect: 'NONE',
      confirmation: false,
      resource: 'scope',
      fields: ['from', 'to', 'department'],
    },
    {
      name: 'create_follow_up',
      label: 'Buat tindak lanjut',
      roles: ['CITIZEN'],
      scope: 'sipfas.reports.manage',
      sideEffect: 'LOW',
      confirmation: false,
      resource: 'owner',
      fields: ['reportId', 'reasonCode', 'description'],
    },
    {
      name: 'confirm_report_resolution',
      label: 'Konfirmasi penyelesaian',
      roles: ['CITIZEN'],
      scope: 'sipfas.reports.manage',
      sideEffect: 'LOW',
      confirmation: false,
      resource: 'owner',
      fields: ['reportId', 'resolved', 'reason'],
    },
    {
      name: 'verify_report',
      label: 'Verifikasi laporan',
      roles: ['ADMIN'],
      scope: 'sipfas.reports.manage',
      sideEffect: 'MEDIUM',
      confirmation: true,
      resource: 'scope',
      fields: [
        'reportId',
        'categoryId',
        'departmentId',
        'divisionId',
        'priority',
      ],
    },
    {
      name: 'reject_report',
      label: 'Tolak laporan',
      roles: ['ADMIN'],
      scope: 'sipfas.reports.manage',
      sideEffect: 'MEDIUM',
      confirmation: true,
      resource: 'scope',
      fields: ['reportId', 'reason'],
    },
    {
      name: 'assign_officer',
      label: 'Tugaskan petugas',
      roles: ['ADMIN', 'SUPERVISOR'],
      scope: 'sipfas.assignments.manage',
      sideEffect: 'MEDIUM',
      confirmation: true,
      resource: 'scope',
      fields: ['reportId', 'officerId', 'targetCompletionAt', 'note'],
    },
    {
      name: 'change_priority',
      label: 'Ubah prioritas',
      roles: ['ADMIN', 'SUPERVISOR'],
      scope: 'sipfas.reports.manage',
      sideEffect: 'MEDIUM',
      confirmation: true,
      resource: 'scope',
      fields: ['reportId', 'priority', 'reason'],
    },
    {
      name: 'start_inspection',
      label: 'Mulai inspeksi',
      roles: ['OFFICER'],
      scope: 'sipfas.work.write',
      sideEffect: 'MEDIUM',
      confirmation: false,
      resource: 'assigned',
      state: ['DIJADWALKAN', 'DIBUKA_KEMBALI', 'PERLU_PERBAIKAN'],
      fields: ['reportId'],
    },
    {
      name: 'start_work',
      label: 'Mulai pekerjaan',
      roles: ['OFFICER'],
      scope: 'sipfas.work.write',
      sideEffect: 'MEDIUM',
      confirmation: false,
      resource: 'assigned',
      state: ['PEMERIKSAAN_LAPANGAN'],
      fields: ['reportId'],
    },
    {
      name: 'submit_work_result',
      label: 'Kirim hasil pekerjaan',
      roles: ['OFFICER'],
      scope: 'sipfas.work.write',
      sideEffect: 'MEDIUM',
      confirmation: false,
      resource: 'assigned',
      state: ['SEDANG_DITANGANI'],
      fields: ['reportId', 'note', 'uploadedPhotoIds'],
    },
    {
      name: 'approve_work_result',
      label: 'Setujui hasil pekerjaan',
      roles: ['SUPERVISOR'],
      scope: 'sipfas.verification.write',
      sideEffect: 'HIGH',
      confirmation: true,
      resource: 'scope',
      state: ['MENUNGGU_VERIFIKASI_HASIL'],
      fields: ['reportId', 'note'],
    },
    {
      name: 'reject_work_result',
      label: 'Minta perbaikan',
      roles: ['SUPERVISOR'],
      scope: 'sipfas.verification.write',
      sideEffect: 'HIGH',
      confirmation: true,
      resource: 'scope',
      state: ['MENUNGGU_VERIFIKASI_HASIL'],
      fields: ['reportId', 'reason'],
    },
    {
      name: 'reopen_report',
      label: 'Buka kembali laporan',
      roles: ['SUPERVISOR'],
      scope: 'sipfas.verification.write',
      sideEffect: 'HIGH',
      confirmation: true,
      resource: 'scope',
      state: ['SELESAI', 'MENUNGGU_EVALUASI'],
      fields: ['reportId', 'reason'],
    },
    {
      name: 'reassign_officer',
      label: 'Ganti petugas',
      roles: ['SUPERVISOR'],
      scope: 'sipfas.assignments.manage',
      sideEffect: 'HIGH',
      confirmation: true,
      resource: 'scope',
      fields: ['reportId', 'officerId', 'reason', 'targetCompletionAt'],
    },
    {
      name: 'override_deadline',
      label: 'Ubah deadline',
      roles: ['SUPERVISOR'],
      scope: 'sipfas.assignments.manage',
      sideEffect: 'HIGH',
      confirmation: true,
      resource: 'scope',
      fields: ['reportId', 'targetCompletionAt', 'reason'],
    },
    {
      name: 'export_report_summary',
      label: 'Export ringkasan laporan',
      roles: ['ADMIN', 'SUPERVISOR'],
      scope: 'sipfas.export.write',
      sideEffect: 'HIGH',
      confirmation: true,
      resource: 'scope',
      fields: ['filters', 'format', 'includePersonalData'],
    },
  ]);

  /**
   * Copies the supplied demo data so storage and UI values remain
   * independent.
   */
  const safeClone = (value, fallback) => {
    try {
      return value === undefined
        ? structuredClone(fallback)
        : structuredClone(value);
    } catch {
      return structuredClone(fallback);
    }
  };

  /** Reads JSON. */
  const readJson = (key, fallback) => {
    try {
      const value = window.localStorage.getItem(key);
      return value ? JSON.parse(value) : safeClone(undefined, fallback);
    } catch {
      return safeClone(undefined, fallback);
    }
  };

  /** Writes JSON. */
  const writeJson = (key, value) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Browser storage bukan tempat audit production. Jangan hentikan
      // request UI bila penuh.
    }
  };

  /** Requests ID. */
  const requestId = () =>
    window.crypto?.randomUUID
      ? `req_${window.crypto.randomUUID()}`
      : `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  /** Removes private values from the tool input before it is logged. */
  const redactedInput = (input = {}) =>
    Object.entries(input).reduce((result, [key, value]) => {
      if (
        /description|note|reason|token|secret|password|cookie|authorization/i
          .test(key)
      ) {
        if (key === 'reason' && typeof value === 'string')
          result[key] = value.slice(0, 80);
        return result;
      }
      if (Array.isArray(value))
        result[key] =
          value.length > 20
            ? `[${value.length} items]`
            : value.map((item) =>
                typeof item === 'object' ? '[object]' : item,
              );
      else if (value && typeof value === 'object')
        result[key] = '[object]';
      else result[key] = value;
      return result;
    }, {});

  class McpAuditStore {
    /** Records MCP audit store data for the caller. */
    record(event) {
      const entry = {
        eventId: event.eventId || requestId(),
        timestamp: event.timestamp || new Date().toISOString(),
        requestId: event.requestId || requestId(),
        actorId: event.actorId || null,
        actorRole: event.actorRole || null,
        clientId: event.clientId || CLIENT_ID,
        toolName: event.toolName || null,
        resourceType: event.resourceType || null,
        resourceId: event.resourceId || null,
        actionClass: event.actionClass || 'NONE',
        authorizationResult: event.authorizationResult || 'NOT_EVALUATED',
        confirmationRequired: Boolean(event.confirmationRequired),
        confirmationResult: event.confirmationResult || 'NOT_REQUIRED',
        executionResult: event.executionResult || 'NOT_EXECUTED',
        durationMs: Number.isFinite(event.durationMs)
          ? event.durationMs
          : 0,
        errorCode: event.errorCode || null,
        inputSummary: redactedInput(event.inputSummary),
      };
      const entries = [entry, ...readJson(AUDIT_KEY, [])].slice(0, 500);
      writeJson(AUDIT_KEY, entries);
      return entry;
    }

    /** Lists MCP audit store data for the caller. */
    list(limit = 100) {
      return readJson(AUDIT_KEY, []).slice(0, limit);
    }

    /** Aggregates recent demo tool audit entries into counters. */
    metrics() {
      const entries = this.list(500);
      return {
        calls: entries.length,
        denied: entries.filter(
          (entry) => entry.authorizationResult !== 'ALLOWED',
        ).length,
        failures: entries.filter(
          (entry) => entry.executionResult === 'FAILURE',
        ).length,
        privileged: entries.filter((entry) =>
          ['HIGH', 'MEDIUM'].includes(entry.actionClass),
        ).length,
      };
    }
  }

  class McpPolicy {
    /** function Object() { [native code] } */
    constructor(tools) {
      this.tools = tools;
    }

    /** Looks up tool. */
    findTool(toolName) {
      return this.tools.find((tool) => tool.name === toolName) || null;
    }

    /** Lists the tools that are available in the actor’s MCP context. */
    visibleTools(actor, options = {}) {
      if (!actor?.authenticated) return [];
      const includeWriteTools = options.includeWriteTools === true;
      return this.tools.filter(
        (tool) =>
          tool.roles.includes(actor.role) &&
          (actor.scopes || []).includes(tool.scope) &&
          (includeWriteTools || tool.sideEffect === 'NONE'),
      );
    }

    /** Validates input. */
    validateInput(tool, input) {
      if (!tool.fields) return { allowed: true };
      const payload =
        input && typeof input === 'object' && !Array.isArray(input)
          ? input
          : null;
      if (!payload)
        return {
          allowed: false,
          code: 'MCP_INVALID_INPUT',
          reason: 'Input tool harus berupa object.',
        };
      const unknown = Object.keys(payload).filter(
        (key) => !tool.fields.includes(key),
      );
      if (unknown.length)
        return {
          allowed: false,
          code: 'MCP_UNKNOWN_FIELD',
          reason: `Field tidak dikenal: ${unknown.join(', ')}.`,
        };
      const requiredFields =
        {
          get_report: ['reportId'],
          get_report_timeline: ['reportId'],
          create_follow_up: ['reportId', 'reasonCode', 'description'],
          confirm_report_resolution: ['reportId', 'resolved'],
          verify_report: [
            'reportId',
            'categoryId',
            'departmentId',
            'priority',
          ],
          reject_report: ['reportId', 'reason'],
          assign_officer: ['reportId', 'officerId', 'targetCompletionAt'],
          change_priority: ['reportId', 'priority', 'reason'],
          start_inspection: ['reportId'],
          start_work: ['reportId'],
          submit_work_result: ['reportId', 'note', 'uploadedPhotoIds'],
          approve_work_result: ['reportId'],
          reject_work_result: ['reportId', 'reason'],
          reopen_report: ['reportId', 'reason'],
          reassign_officer: ['reportId', 'officerId', 'reason'],
          override_deadline: ['reportId', 'targetCompletionAt', 'reason'],
          export_report_summary: ['format'],
        }[tool.name] || [];
      const missing = requiredFields.filter(
        (field) =>
          payload[field] === undefined ||
          payload[field] === null ||
          payload[field] === '',
      );
      if (missing.length) {
        return {
          allowed: false,
          code: 'MCP_INVALID_INPUT',
          reason: `Field wajib belum lengkap: ${missing.join(', ')}.`,
        };
      }
      if (
        tool.name === 'confirm_report_resolution' &&
        payload.resolved === false &&
        !String(payload.reason || '').trim()
      )
        return {
          allowed: false,
          code: 'MCP_INVALID_INPUT',
          reason: 'Reason wajib diisi jika laporan belum selesai.',
        };
      if (
        typeof payload.description === 'string' &&
        (payload.description.length < 10 ||
          payload.description.length > 500)
      )
        return {
          allowed: false,
          code: 'MCP_INVALID_INPUT',
          reason: 'Description harus berisi 10–500 karakter.',
        };
      if (
        typeof payload.reason === 'string' &&
        payload.reason.length > 500
      )
        return {
          allowed: false,
          code: 'MCP_INVALID_INPUT',
          reason: 'Reason terlalu panjang.',
        };
      return { allowed: true };
    }

    /** Evaluates whether the actor may perform the requested operation. */
    authorize(
      actor,
      toolName,
      input = {},
      resource = null,
      options = {},
    ) {
      const tool = this.findTool(toolName);
      if (!tool)
        return {
          allowed: false,
          code: 'MCP_TOOL_NOT_FOUND',
          reason: 'Tool tidak terdaftar.',
        };
      if (!actor?.authenticated)
        return {
          allowed: false,
          code: 'MCP_UNAUTHENTICATED',
          reason: 'Identitas actor belum tervalidasi.',
          tool,
        };
      if (actor.clientAllowed === false)
        return {
          allowed: false,
          code: 'MCP_CLIENT_BLOCKED',
          reason: 'Client MCP tidak diizinkan.',
          tool,
        };
      if (actor.tokenValid === false)
        return {
          allowed: false,
          code: 'MCP_TOKEN_INVALID',
          reason: 'Token tidak valid atau sudah kedaluwarsa.',
          tool,
        };
      if (!tool.roles.includes(actor.role))
        return {
          allowed: false,
          code: 'MCP_FORBIDDEN',
          reason: 'Role tidak memiliki akses ke tool ini.',
          tool,
        };
      if (!(actor.scopes || []).includes(tool.scope))
        return {
          allowed: false,
          code: 'MCP_SCOPE_MISSING',
          reason: 'Scope token tidak mencukupi.',
          tool,
        };
      if (
        tool.sideEffect !== 'NONE' &&
        options.writeToolsEnabled === false
      )
        return {
          allowed: false,
          code: 'MCP_WRITE_DISABLED',
          reason:
            'Write tool masih dinonaktifkan pada rollout read-only.',
          tool,
        };
      const inputResult = this.validateInput(tool, input);
      if (!inputResult.allowed) return { ...inputResult, tool };
      if (tool.confirmation && options.confirmed !== true)
        return {
          allowed: false,
          code: 'MCP_CONFIRMATION_REQUIRED',
          reason: 'Konfirmasi manusia diperlukan untuk operasi ini.',
          tool,
        };
      if (
        resource &&
        !this.resourceAllowed(actor, tool.resource, resource)
      )
        return {
          allowed: false,
          code: 'MCP_RESOURCE_FORBIDDEN',
          reason: 'Resource berada di luar scope actor.',
          tool,
        };
      if (resource && tool.state && !tool.state.includes(resource.status))
        return {
          allowed: false,
          code: 'MCP_INVALID_STATE',
          reason: 'Status laporan belum mengizinkan operasi ini.',
          tool,
        };
      return { allowed: true, tool };
    }

    /**
     * Checks whether the target resource falls within the actor’s allowed
     * scope.
     */
    resourceAllowed(actor, policy, resource) {
      if (policy === 'scope')
        return (
          ['ADMIN', 'SUPERVISOR'].includes(actor.role) &&
          (!resource.scope ||
            resource.scope === actor.scope ||
            actor.scope === 'CENTRAL')
        );
      if (policy === 'scoped')
        return (
          ['ADMIN', 'SUPERVISOR'].includes(actor.role) ||
          (actor.role === 'CITIZEN' &&
            resource.citizenId === actor.subject) ||
          (actor.role === 'OFFICER' &&
            (resource.assignedOfficerId === actor.subject ||
              resource.assignedTo === actor.name))
        );
      if (policy === 'owner')
        return (
          actor.role === 'CITIZEN' && resource.citizenId === actor.subject
        );
      if (policy === 'assigned')
        return (
          actor.role === 'OFFICER' &&
          (resource.assignedOfficerId === actor.subject ||
            resource.assignedTo === actor.name)
        );
      if (policy === 'assigned-or-scope')
        return (
          resource.scope === actor.scope ||
          resource.assignedOfficerId === actor.subject ||
          resource.assignedTo === actor.name
        );
      return true;
    }
  }

  class McpGateway {
    /** function Object() { [native code] } */
    constructor(policy, audit) {
      this.policy = policy;
      this.audit = audit;
      this.config = {
        globalEnabled: true,
        ...readJson(CONFIG_KEY, {}),
        writeToolsEnabled: false,
      };
      this.calls = new Map();
    }

    /** Sets write tools enabled. */
    setWriteToolsEnabled(_enabled) {
      // Rollout Phase 1 PRD 53 tetap read-only sampai authorization dan
      // security test server
      // selesai.
      this.config.writeToolsEnabled = false;
      writeJson(CONFIG_KEY, this.config);
    }

    /**
     * Returns the active configuration and tool availability of the demo
     * gateway.
     */
    status() {
      return {
        ...this.config,
        phase: this.config.writeToolsEnabled
          ? 'CONTROLLED_WRITE'
          : 'READ_ONLY',
      };
    }

    /** Evaluates whether the actor may perform the requested operation. */
    authorize(actor, toolName, input, resource, options = {}) {
      if (!this.config.globalEnabled)
        return {
          allowed: false,
          code: 'MCP_DISABLED',
          reason: 'MCP sedang dinonaktifkan.',
          tool: this.policy.findTool(toolName),
        };
      return this.policy.authorize(actor, toolName, input, resource, {
        ...options,
        writeToolsEnabled: this.config.writeToolsEnabled,
      });
    }

    /**
     * Checks the tool request, runs the executor when allowed, and logs its
     * outcome.
     */
    call(actor, toolName, input, executor, options = {}) {
      const startedAt = performance.now();
      const tool = this.policy.findTool(toolName);
      const decision = this.authorize(
        actor,
        toolName,
        input,
        options.resource,
        options,
      );
      const baseEvent = {
        actorId: actor?.subject,
        actorRole: actor?.role,
        clientId: actor?.clientId || CLIENT_ID,
        toolName,
        resourceType: options.resourceType || 'REPORT',
        resourceId: options.resource?.id || input?.reportId || null,
        actionClass: tool?.sideEffect || 'NONE',
        authorizationResult: decision.allowed ? 'ALLOWED' : decision.code,
        confirmationRequired: Boolean(tool?.confirmation),
        confirmationResult: tool?.confirmation
          ? options.confirmed
            ? 'CONFIRMED'
            : 'NOT_CONFIRMED'
          : 'NOT_REQUIRED',
        inputSummary: input,
      };
      if (!decision.allowed) {
        this.audit.record({
          ...baseEvent,
          executionResult: 'DENIED',
          errorCode: decision.code,
          durationMs: Math.round(performance.now() - startedAt),
        });
        return {
          ok: false,
          error: { code: decision.code, message: decision.reason },
        };
      }
      try {
        const data = typeof executor === 'function' ? executor() : null;
        this.audit.record({
          ...baseEvent,
          executionResult: 'SUCCESS',
          durationMs: Math.round(performance.now() - startedAt),
        });
        return { ok: true, data };
      } catch (error) {
        this.audit.record({
          ...baseEvent,
          executionResult: 'FAILURE',
          errorCode: 'MCP_EXECUTION_FAILED',
          durationMs: Math.round(performance.now() - startedAt),
        });
        return {
          ok: false,
          error: {
            code: 'MCP_EXECUTION_FAILED',
            message: 'Tool gagal dijalankan.',
          },
        };
      }
    }
  }

  const policy = new McpPolicy(TOOL_DEFINITIONS);
  const audit = new McpAuditStore();
  const gateway = new McpGateway(policy, audit);

  window.SipfasMcp = Object.freeze({
    clientId: CLIENT_ID,
    roleScopes: ROLE_SCOPES,
    toolDefinitions: TOOL_DEFINITIONS,
    policy,
    audit,
    gateway,
    /** Returns the tool definition registered under the requested name. */
    getTool(toolName) {
      return policy.findTool(toolName);
    },
    /** Exposes the current demo MCP gateway configuration and status. */
    getStatus() {
      return gateway.status();
    },
    /** Exposes the demo MCP audit counters to the browser interface. */
    getMetrics() {
      return audit.metrics();
    },
  });
})();
