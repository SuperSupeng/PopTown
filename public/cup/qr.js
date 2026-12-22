// QR Model 2, version 5-L, byte mode, mask 0. A single block of 108 data
// bytes + 26 parity bytes fits a typical pairing URL without a network call.
function parity(data) {
  const multiply = (a, b) => {
    let product = 0
    while (b) {
      if (b & 1) product ^= a
      b >>>= 1
      a = (a << 1) ^ (a & 128 ? 0x11d : 0)
    }
    return product
  }
  const divisor = [1]
  let alpha = 1
  for (let i = 0; i < 26; i++) {
    divisor.push(0)
    for (let j = i + 1; j > 0; j--) divisor[j] ^= multiply(divisor[j - 1], alpha)
    alpha = multiply(alpha, 2)
  }
  const block = data.concat(Array(26).fill(0))
  for (let i = 0; i < data.length; i++) {
    const factor = block[i]
    for (let j = 0; j < divisor.length; j++) block[i + j] ^= multiply(divisor[j], factor)
  }
  return block.slice(data.length)
}

export function qrMatrix(url) {
  const bytes = new TextEncoder().encode(url)
  if (bytes.length > 106) return
  const data = [0x40 | (bytes.length >> 4)]
  let carry = bytes.length << 4
  for (const byte of bytes) {
    data.push((carry & 0xff) | (byte >> 4))
    carry = byte << 4
  }
  data.push(carry & 0xff)
  for (let i = 0; data.length < 108; i++) data.push(i % 2 ? 0x11 : 0xec)
  const words = data.concat(parity(data))
  const n = 37
  const rows = Array.from({ length: n }, () => Array(n).fill(-1))
  for (let i = 0; i < n; i++) rows[6][i] = rows[i][6] = 1 - (i % 2)
  for (const [cx, cy, radius] of [[3, 3, 4], [33, 3, 4], [3, 33, 4], [30, 30, 2]]) {
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const r = Math.max(Math.abs(x), Math.abs(y))
        if (rows[cy + y]?.[cx + x] !== undefined)
          rows[cy + y][cx + x] = Number(radius === 2 ? r !== 1 : r !== 2 && r !== 4)
      }
    }
  }
  // The two copies of the fixed error level and mask format bits.
  for (let i = 0; i < 15; i++) {
    const bit = (0x77c4 >>> i) & 1
    if (i < 8) rows[8][n - 1 - i] = bit
    else rows[n - 15 + i][8] = bit
    if (i < 8) rows[i + Number(i >= 6)][8] = bit
    else rows[8][14 - i + Number(i === 8)] = bit
  }
  rows[n - 8][8] = 1
  let bit = 0
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--
    for (let row = 0; row < n; row++) {
      const y = up ? n - row - 1 : row
      for (const x of [right, right - 1]) {
        if (rows[y][x] !== -1) continue
        const value = (words[bit >>> 3] >>> (7 - (bit % 8))) & 1
        rows[y][x] = value ^ Number((x + y) % 2 === 0)
        bit++
      }
    }
  }
  return rows
}
