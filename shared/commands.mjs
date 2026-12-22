export const validId = (s) => typeof s === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(s)

export function canonicalJSON(body) {
  return JSON.stringify(body, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, value[k]]),
        )
      : value,
  )
}

// Only an exact local copy can satisfy a pickup. The Harbor checks ownership
// and source material again before crediting an arrival.
export function sameHarborCopy(copy, draft) {
  return (
    copy.from === draft.from &&
    copy.to === draft.to &&
    copy.title === draft.title &&
    copy.text === draft.text &&
    copy.kind === draft.kind &&
    (copy.author ?? '') === (draft.author ?? '') &&
    (copy.parentId ?? null) === (draft.parentId ?? null) &&
    canonicalJSON(copy.data) === canonicalJSON(draft.data)
  )
}
