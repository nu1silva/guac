interface ModelMenuProps {
  models: readonly string[]
  selected: string | undefined
  onChoose: (model: string) => void
}

export function ModelMenu({ models, selected, onChoose }: ModelMenuProps) {
  return (
    <select
      className="model-menu"
      aria-label="Model"
      value={selected ?? ''}
      onChange={(event) => onChoose(event.target.value)}
    >
      {selected === undefined && (
        <option value="" disabled>
          Choose a model
        </option>
      )}
      {models.map((model) => (
        <option key={model}>{model}</option>
      ))}
    </select>
  )
}
