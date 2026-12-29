const TOOL_NAME = /^[A-Za-z0-9_:.\-]{1,100}$/

/** Normalize user-entered tool names, one per line, without accepting arbitrary strings. */
export function cleanToolNames(value: unknown): string[] {
  if (!Array.isArray(value)) throw new Error('Tool allowlist must be an array of names')
  if (value.some(item => typeof item !== 'string')) throw new Error('Every tool name must be a string')
  const names = value.flatMap(item => typeof item === 'string' ? item.split(/\r?\n/) : []).map(item => item.trim()).filter(item => item !== '')
  const invalid = names.filter(name => !TOOL_NAME.test(name))
  if (invalid.length > 0) throw new Error(`Invalid tool name(s): ${invalid.join(', ')}`)
  if (names.length > 100) throw new Error('Too many tool names (maximum 100)')
  return [...new Set(names)]
}
