// Only revealed cards are included in snapshots sent to the players.
export function newTable() {
  const deck = Array.from({ length: 16 }, (_, i) => i % 8)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const cards = Array(16).fill(null)
  let first = -1,
    turns = 0,
    pairs = 0,
    hide = [],
    until = 0
  function snapshot(now = Date.now()) {
    if (until && until <= now) {
      for (const i of hide) cards[i] = null
      until = 0
      hide = []
    }
    return { cards: cards.slice(), turns, pairs, until }
  }
  function flip(i, now = Date.now()) {
    snapshot(now)
    if (until || !Number.isInteger(i) || cards[i] !== null) return false
    cards[i] = deck[i]
    if (first < 0) first = i
    else {
      turns++
      if (cards[i] === cards[first]) pairs++
      else {
        hide = [i, first]
        until = now + 950
      }
      first = -1
    }
    return true
  }
  return { flip, snapshot }
}
