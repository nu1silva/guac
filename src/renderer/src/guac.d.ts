import type { GuacApi } from '../../shared/chat'

declare global {
  interface Window {
    /** Set by the preload script. */
    guac: GuacApi
  }
}
