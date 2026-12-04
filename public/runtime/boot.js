// Boots the minimal agent runtime on the storefront page: reads
// /agent-manifest.json, loads the actions module it names, and exposes the
// registered capabilities as window.NaijaGlowHubAgentRuntime so an agent
// operating in this page can call them as website_<name> tools.
// Non-blocking by design: if anything fails, the storefront and its own
// assistant panel keep working — they share the same capability code.
import { bootRuntime } from './index.js'

bootRuntime().catch((error) => {
  console.info('Agent runtime not started:', error?.message ?? error)
})
