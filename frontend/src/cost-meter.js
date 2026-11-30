import { zone } from './format.js'

const campusDay = new Intl.DateTimeFormat('en-IN', {
  timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric',
})

export function getCostMeter(telemetry, today, config, telemetryError) {
  const data = today.data
  const reporting = telemetry.rooms.filter(room => room.latest && !room.stale)
  const highLoad = telemetry.recommendations.some(
    item => item.type === 'high' && reporting.some(room => room.id === item.room_id),
  )

  let status = 'normal'
  if (telemetryError || today.error) status = 'offline'
  else if (!reporting.length) status = telemetry.rooms.some(room => room.latest) ? 'stale' : 'waiting'
  else if (reporting.some(room => room.active_alert)) status = 'anomaly'
  else if (highLoad) status = 'high'

  // These two endpoints are polled independently and can straddle midnight in IST.
  const sameDay = !data?.from || !telemetry.as_of ||
    campusDay.format(new Date(data.from)) === campusDay.format(new Date(telemetry.as_of))
  const cost = data?.totals?.cost_inr
  const cents = data?.has_data && sameDay && Number.isFinite(cost) ? Math.round(cost * 100) : null

  return {
    status,
    cents,
    tariff: data?.tariff_inr_per_kwh ?? config?.tariff_inr_per_kwh,
    reporting: reporting.length,
    animate: reporting.length > 0 && status !== 'offline',
  }
}
