import { useEffect, useRef, useState } from 'react'
import { Gauge } from 'lucide-react'
import { getCostMeter } from './cost-meter'
import { showCost, showNumber } from './format'

const labels = {
  normal: 'Normal consumption',
  high: 'High consumption',
  anomaly: 'Anomaly detected',
  stale: 'Readings stale',
  waiting: 'Waiting for readings',
  offline: 'Updates unavailable',
}

function CostCounter({ cents, animate }) {
  const [display, setDisplay] = useState(cents)
  const current = useRef(cents)

  useEffect(() => {
    const start = current.current
    const update = value => {
      current.current = value
      setDisplay(value)
    }

    if (cents == null || start == null || cents <= start || !animate ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update(cents)
      return
    }

    const started = performance.now()
    let frame
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - started) / 650))
      const eased = 1 - (1 - progress) ** 3
      const value = Math.round(start + (cents - start) * eased)
      if (value !== current.current) update(value)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [cents, animate])

  const visible = animate ? display ?? cents : cents
  return (
    <p className="live-cost-value">
      <span aria-hidden="true">{showCost(cents == null ? null : visible / 100)}</span>
      <span className="sr-only">{cents == null ? 'Cost unavailable' : showCost(cents / 100)}</span>
    </p>
  )
}

export function LiveCostMeter({ telemetry, today, config, telemetryError }) {
  const { status, cents, tariff, reporting, animate } = getCostMeter(telemetry, today, config, telemetryError)
  const totalLabel = cents != null
    ? today.error ? 'Last reported total' : 'Since midnight IST'
    : today.error ? 'Total unavailable' : today.loading ? 'Loading total…' : 'Waiting for recorded energy'

  return (
    <section className="panel live-cost-meter" data-state={status} aria-labelledby="live-cost-heading">
      <div className="live-cost-heading">
        <span className="tile live-cost-icon"><Gauge aria-hidden="true" size={22} /></span>
        <div>
          <h2 id="live-cost-heading">Live Cost Meter</h2>
          <p>{tariff == null ? 'Electricity tariff unavailable' : `Tariff · ₹${showNumber(tariff, 9)} per kWh`}</p>
        </div>
      </div>
      <div className="live-cost-total">
        <CostCounter key={`${today.data?.from || ''}/${tariff}`} cents={cents} animate={animate} />
        <p>{totalLabel}</p>
      </div>
      <div className="live-cost-health">
        <span className="live-cost-status" role="status"><span className="dot" aria-hidden="true" />{labels[status]}</span>
        <p>{telemetryError ? 'Room status unavailable' : `${reporting} of ${telemetry.rooms.length} rooms reporting`}</p>
      </div>
    </section>
  )
}
