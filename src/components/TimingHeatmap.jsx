// Custom SVG timing heatmap — no extra libraries
import { useState } from 'react'

const DAYS  = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6) // 6am–10pm

function cellColor(rate, count) {
  if (!count) return '#1e293b'
  if (rate < 5)  return '#312e81'
  if (rate < 15) return '#4338ca'
  if (rate < 25) return '#6366f1'
  return '#818cf8'
}

export default function TimingHeatmap({ contacts }) {
  const [tooltip, setTooltip] = useState(null)

  // Build grid: [day][hour] = { count, replied }
  const grid = {}
  DAYS.forEach((_, d) => {
    grid[d] = {}
    HOURS.forEach(h => { grid[d][h] = { count: 0, replied: 0 } })
  })

  contacts.forEach(c => {
    // sent_day_of_week: 0=Sun in JS, remap to Mon=0
    const rawDay = c.sent_day_of_week
    if (rawDay == null || c.sent_hour == null) return
    const day = (rawDay + 6) % 7 // convert Sun=0 → Mon=0
    const hour = c.sent_hour
    if (day < 0 || day > 6 || hour < 6 || hour > 22) return
    grid[day][hour].count++
    if (c.replied) grid[day][hour].replied++
  })

  const cellW = 28
  const cellH = 22
  const padLeft = 32
  const padTop = 24
  const svgW = padLeft + HOURS.length * cellW + 4
  const svgH = padTop + DAYS.length * cellH + 4

  return (
    <div style={{ position: 'relative', overflowX: 'auto' }}>
      <svg width={svgW} height={svgH}>
        {/* Hour labels */}
        {HOURS.map((h, hi) => (
          <text key={h} x={padLeft + hi * cellW + cellW / 2} y={14}
            textAnchor="middle" fill="#94a3b8" fontSize={9}>
            {h % 12 || 12}{h < 12 ? 'a' : 'p'}
          </text>
        ))}

        {/* Day labels + cells */}
        {DAYS.map((day, di) => (
          <g key={day}>
            <text x={padLeft - 4} y={padTop + di * cellH + cellH / 2 + 1}
              textAnchor="end" dominantBaseline="middle" fill="#94a3b8" fontSize={10}>
              {day}
            </text>
            {HOURS.map((h, hi) => {
              const cell = grid[di][h]
              const rate = cell.count > 0 ? Math.round((cell.replied / cell.count) * 100) : 0
              const x = padLeft + hi * cellW + 2
              const y = padTop + di * cellH + 2

              return (
                <rect
                  key={h}
                  x={x} y={y}
                  width={cellW - 4} height={cellH - 4}
                  rx={3}
                  fill={cellColor(rate, cell.count)}
                  style={{ cursor: cell.count ? 'pointer' : 'default' }}
                  onMouseEnter={e => {
                    if (!cell.count) return
                    setTooltip({
                      x: e.clientX, y: e.clientY,
                      text: `${rate}% reply rate (${cell.count} send${cell.count !== 1 ? 's' : ''})`
                    })
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              )
            })}
          </g>
        ))}
      </svg>

      {tooltip && (
        <div style={{
          position: 'fixed',
          left: tooltip.x + 10, top: tooltip.y - 30,
          background: '#0f172a',
          border: '1px solid #334155',
          borderRadius: 6,
          padding: '4px 10px',
          fontSize: 12,
          color: '#f1f5f9',
          pointerEvents: 'none',
          zIndex: 100,
          whiteSpace: 'nowrap',
        }}>
          {tooltip.text}
        </div>
      )}
    </div>
  )
}
