// Produce a draft from exactly the inspected history row. The host authorizes
// the separate commit and rejects stale dataset or record versions.
function main(input) {
  const word = input.term.trim()
  if (!word || word.length > 256 || /[\x00-\x1F\x7F-\x9F\u2028\u2029]/.test(word)) {
    throw Error('Invalid term')
  }
  const old = input.history[0]
  const words = old ? old.terms.split('\n') : []
  const terms = [word, ...words.filter(text => text !== word)].slice(0, 20).join('\n')
  const row = {id:'recent', terms}
  if (old) row.version = old.version
  return {revision:input.revision, records:[row]}
}
