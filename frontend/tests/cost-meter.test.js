import assert from 'node:assert/strict'
import test from 'node:test'
import { getCostMeter } from '../src/cost-meter.js'

const fresh = { id: 'computer-lab', latest: { power_kw: 2 }, stale: false }
const telemetry = {
  as_of: '2026-11-30T05:00:00.000Z',
  rooms: [fresh, { id: 'library', latest: null, stale: true }],
  recommendations: [],
}
const today = {
  data: {
    from: '2026-11-29T18:30:00.000Z',
    has_data: true,
    tariff_inr_per_kwh: 8,
    totals: { cost_inr: 12.456 },
  },
}

test('uses the accumulated API cost and its matching tariff', () => {
  assert.deepEqual(getCostMeter(telemetry, today, { tariff_inr_per_kwh: 10 }), {
    status: 'normal', cents: 1246, tariff: 8, reporting: 1, animate: true,
  })
})

test('uses the backend high-load recommendation and gives an active anomaly priority', () => {
  const high = { ...telemetry, recommendations: [{ room_id: fresh.id, type: 'high' }] }
  assert.equal(getCostMeter(high, today).status, 'high')
  high.rooms = [{ ...fresh, active_alert: { reasons: ['spike'] } }, telemetry.rooms[1]]
  assert.equal(getCostMeter(high, today).status, 'anomaly')
})

test('keeps the saved total and suppresses live colours when all rooms are stale', () => {
  const stale = {
    ...telemetry,
    rooms: [{ ...fresh, stale: true, active_alert: { reasons: ['spike'] } }, telemetry.rooms[1]],
    recommendations: [{ room_id: fresh.id, type: 'high' }],
  }
  assert.deepEqual(getCostMeter(stale, today), {
    status: 'stale', cents: 1246, tariff: 8, reporting: 0, animate: false,
  })
})

test('keeps an unavailable total distinct from a recorded zero', () => {
  const empty = { ...telemetry, rooms: [{ ...fresh, latest: null }] }
  const missing = { data: { ...today.data, has_data: false, totals: { cost_inr: 0 } } }
  const zero = { data: { ...missing.data, has_data: true } }
  assert.equal(getCostMeter(empty, missing).status, 'waiting')
  assert.equal(getCostMeter(empty, missing).cents, null)
  assert.equal(getCostMeter(telemetry, zero).cents, 0)
})

test('disables animation during API errors and preserves the last reported cost', () => {
  for (const meter of [
    getCostMeter(telemetry, { ...today, error: 'unreachable' }),
    getCostMeter(telemetry, today, null, 'unreachable'),
  ]) {
    assert.equal(meter.status, 'offline')
    assert.equal(meter.cents, 1246)
    assert.equal(meter.animate, false)
  }
})

test('does not carry a previous day’s cost over midnight IST', () => {
  const tomorrow = { ...telemetry, as_of: '2026-11-30T18:30:01.000Z' }
  assert.equal(getCostMeter(tomorrow, today).cents, null)
})
