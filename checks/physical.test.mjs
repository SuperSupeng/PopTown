import test from 'node:test'
import assert from 'node:assert/strict'
import { cupMesh, beadPlan } from '../public/cup/fabricate.js'

test('STL base, turning profile, asymmetry, rim and lining form one watertight oriented shell', () => {
  for (const shape of [
    { rim: 18, belly: 33, tall: 38, lean: 6, dent: -6 },
    { rim: 31, belly: 19, tall: 57, lean: -6, dent: 6 },
  ]) {
    const buf = cupMesh(shape)
    const data = new DataView(buf),
      n = data.getUint32(80, true)
    assert.equal(buf.byteLength, 84 + 50 * n)
    const edges = new Set()
    let height = 0
    for (let i = 0; i < n; i++) {
      const floats = Array.from({ length: 12 }, (_, k) => data.getFloat32(84 + 50 * i + 4 * k, true))
      assert(floats.every(Number.isFinite))
      assert(Math.abs(Math.hypot(...floats.slice(0, 3)) - 1) < 1e-5)
      const v = [floats.slice(3, 6), floats.slice(6, 9), floats.slice(9)]
      for (let k = 0; k < 3; k++) {
        const a = v[k],
          b = v[(k + 1) % 3]
        height = Math.max(height, a[2])
        assert(a[2] >= 0)
        const edge = a + ' ' + b
        assert(!edges.has(edge))
        if (!edges.delete(b + ' ' + a)) edges.add(edge)
      }
    }
    assert.equal(edges.size, 0)
    assert.equal(height, shape.tall * 1.5)
  }
})
test('printable 12×12 pattern is color counted with no inserted markup from user input', () => {
  const plan = beadPlan(['#ffccee', '#ffCCee', '#009966', ...Array(141).fill('')])
  assert(plan.includes('#FFCCEE × 2'))
  assert(plan.includes('#009966 × 1'))
  assert.throws(() => beadPlan(Array(144).fill('<script>')))
  assert.throws(() => beadPlan([]))
})
