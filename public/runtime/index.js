/**
 * NaijaGlowHub minimal agent runtime.
 *
 * An original, minimal implementation of the action contract described by the
 * open agentic web specification (MVP Profile 0.3): a site publishes an
 * `actions` block in agent-manifest.json naming a module and a bridge page.
 * The module exports registerActions(registry); each registered action has a
 * name, a description, an effect ("read" | "write" | "irreversible"), a JSON
 * Schema for its inputs, and an execute function. Callers reach the actions
 * as tools named website_<name>.
 *
 * This is NOT the nsDeploy engine from the spec's reference implementation:
 * that engine executes agent networks by calling an LLM router, so it is
 * inert for a visitor who brings no key, and this site's published default is
 * a deterministic no-key assistant. This runtime covers the part of the
 * contract this static site can honestly keep — action registration, schema
 * validation and execution, in the page and across the bridge — with no LLM
 * involved. See SPEC_NOTES.md, Gap 3.
 *
 * Licence: MIT (this project's own code; see /LICENSE).
 */

const TOOL_PREFIX = 'website_'

/** Validate a value against the small JSON Schema subset the actions use. */
export function validateArgs(schema, args, path = 'args') {
  if (!schema) return null
  const value = args
  const type = schema.type
  if (type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return `${path} must be an object`
    }
    for (const key of schema.required ?? []) {
      if (!(key in value)) return `${path}.${key} is required`
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!(key in (schema.properties ?? {}))) return `${path}.${key} is not an allowed property`
      }
    }
    for (const [key, sub] of Object.entries(schema.properties ?? {})) {
      if (key in value) {
        const err = validateArgs(sub, value[key], `${path}.${key}`)
        if (err) return err
      }
    }
    return null
  }
  if (type === 'array') {
    if (!Array.isArray(value)) return `${path} must be an array`
    if (schema.minItems != null && value.length < schema.minItems) {
      return `${path} must contain at least ${schema.minItems} item(s)`
    }
    if (schema.items) {
      for (let i = 0; i < value.length; i++) {
        const err = validateArgs(schema.items, value[i], `${path}[${i}]`)
        if (err) return err
      }
    }
    return null
  }
  if (type === 'string') {
    if (typeof value !== 'string') return `${path} must be a string`
    if (schema.maxLength != null && value.length > schema.maxLength) {
      return `${path} is longer than ${schema.maxLength} characters`
    }
    if (schema.enum && !schema.enum.includes(value)) {
      return `${path} must be one of: ${schema.enum.join(', ')}`
    }
    return null
  }
  if (type === 'integer' || type === 'number') {
    if (typeof value !== 'number' || Number.isNaN(value)) return `${path} must be a number`
    if (type === 'integer' && !Number.isInteger(value)) return `${path} must be an integer`
    if (schema.minimum != null && value < schema.minimum) return `${path} must be at least ${schema.minimum}`
    if (schema.maximum != null && value > schema.maximum) return `${path} must be at most ${schema.maximum}`
    return null
  }
  return null
}

/** An action registry: the facade a site-actions module registers into. */
export function createActionRegistry() {
  const actions = new Map()

  return {
    register(definition) {
      if (!definition || typeof definition.name !== 'string' || !definition.name) {
        throw new Error('An action definition needs a name.')
      }
      if (typeof definition.execute !== 'function') {
        throw new Error(`Action ${definition.name} needs an execute function.`)
      }
      actions.set(definition.name, {
        name: definition.name,
        description: definition.description ?? '',
        effect: definition.effect ?? 'read',
        inputSchema: definition.inputSchema ?? { type: 'object', properties: {} },
        execute: definition.execute,
      })
    },

    /** The registered actions, described as tools named website_<name>. */
    listTools() {
      return [...actions.values()].map((a) => ({
        name: TOOL_PREFIX + a.name,
        action: a.name,
        description: a.description,
        effect: a.effect,
        inputSchema: a.inputSchema,
      }))
    },

    has(name) {
      return actions.has(name)
    },

    /**
     * Call an action by its bare name or its website_<name> tool name.
     * Arguments are validated against the action's inputSchema first.
     * Returns the action's own result, or { ok:false, reason } on refusal.
     */
    async call(name, args = {}) {
      const bare = name.startsWith(TOOL_PREFIX) ? name.slice(TOOL_PREFIX.length) : name
      const action = actions.get(bare)
      if (!action) return { ok: false, reason: `Unknown action: ${name}` }
      const err = validateArgs(action.inputSchema, args)
      if (err) return { ok: false, reason: err }
      try {
        return await action.execute(args)
      } catch (e) {
        return { ok: false, reason: `Action ${bare} failed: ${e?.message ?? String(e)}` }
      }
    },
  }
}

/**
 * Boot the runtime on a page: read the site manifest, load the module its
 * actions block names, register its actions, and expose the runtime as
 * window.NaijaGlowHubAgentRuntime.
 */
export async function bootRuntime({ manifestUrl = '/agent-manifest.json' } = {}) {
  const registry = createActionRegistry()
  const runtime = { registry, listTools: () => registry.listTools(), call: (n, a) => registry.call(n, a) }

  const response = await fetch(manifestUrl)
  if (!response.ok) throw new Error(`Could not load ${manifestUrl}`)
  const manifest = await response.json()
  const actionsBlock = manifest.actions
  if (!actionsBlock?.module) throw new Error('The manifest declares no actions module.')

  const moduleUrl = new URL(actionsBlock.module, new URL(manifestUrl, window.location.href))
  const actionsModule = await import(moduleUrl.href)
  if (typeof actionsModule.registerActions !== 'function') {
    throw new Error('The actions module does not export registerActions.')
  }
  await actionsModule.registerActions(registry)

  window.NaijaGlowHubAgentRuntime = runtime
  return runtime
}

/**
 * Serve a booted runtime across the action bridge: a parent window (for
 * example a visiting agent's frame) posts
 *   { type: 'agent-bridge', kind: 'list', id }
 *   { type: 'agent-bridge', kind: 'call', id, tool, args }
 * and receives
 *   { type: 'agent-bridge', kind: 'result', id, ok, result }
 * The actions this site publishes work only from the site's own public
 * catalogue and FAQ data and have no side effects on the site, so the bridge
 * may answer any parent window.
 */
export function serveBridge(runtime, { target = window.parent } = {}) {
  window.addEventListener('message', async (event) => {
    const data = event.data
    if (!data || data.type !== 'agent-bridge' || typeof data.id !== 'string') return
    const reply = (payload) =>
      target.postMessage({ type: 'agent-bridge', kind: 'result', id: data.id, ...payload }, '*')

    if (data.kind === 'list') {
      reply({ ok: true, result: runtime.listTools() })
      return
    }
    if (data.kind === 'call') {
      const result = await runtime.call(String(data.tool ?? ''), data.args ?? {})
      reply({ ok: result?.ok !== false, result })
      return
    }
    reply({ ok: false, result: { ok: false, reason: `Unknown bridge message kind: ${data.kind}` } })
  })
}
