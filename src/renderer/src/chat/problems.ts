import type { ProblemCode } from '../../../shared/chat'

/** What to tell the user about each problem. */
export const PROBLEMS: Record<ProblemCode, string> = {
  unreachable: "Ollama isn't running. Open it, then try again.",
  'model-missing': 'That model is no longer installed. Choose another one.',
  failed: 'Something went wrong.'
}
