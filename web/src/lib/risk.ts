// Client-side access to the SHARED risk engine (nanban/shared/risk.mjs).
// One source of truth for browser + server — do not duplicate the rules here.
// @ts-ignore — plain-JS ESM module outside web root (allowed via vite server.fs.allow)
export { assessConversation, CRISIS_PROTOCOL, CONCERN_PROTOCOL } from '../../../shared/risk.mjs'
