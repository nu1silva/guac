import { useCallback, useEffect, useState } from 'react'
import type { ProblemCode } from '../../../shared/chat'

const STORAGE_KEY = 'model'

export type ModelsState = ReturnType<typeof useModels>

/** The installed models and the one to use. */
export function useModels() {
  // Unknown until the first answer. Kept when a later one fails, so quitting Ollama does not lose the choice.
  const [models, setModels] = useState<readonly string[]>()
  const [problem, setProblem] = useState<ProblemCode>()
  const [chosen, setChosen] = useState(() => localStorage.getItem(STORAGE_KEY))

  const refresh = useCallback(async () => {
    const list = await window.guac.listModels()
    if ('models' in list) setModels(list.models)
    setProblem('problem' in list ? list.problem : undefined)
  }, [])

  // Coming back to the window is when Ollama may have been opened or a model installed.
  useEffect(() => {
    void refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  const choose = (model: string) => {
    localStorage.setItem(STORAGE_KEY, model)
    setChosen(model)
  }

  // With several to choose from, a guess could be a model that is tiny or too big for the computer.
  const selected = models?.find((model) => model === chosen) ?? (models?.length === 1 ? models[0] : undefined)

  return { models, problem, selected, choose, refresh }
}
