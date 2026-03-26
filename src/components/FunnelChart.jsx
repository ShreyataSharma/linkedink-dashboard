// Custom SVG funnel chart — no extra libraries
export default function FunnelChart({ data }) {
  // data: [{ label, count, pct }]
  if (!data || data.length === 0) return null

  const maxCount = data[0].count || 1
  const height = 200
  const width = 400
  const barH = 36
  const gap = 12
  const totalH = data.length * (barH + gap) - gap
  const startY = (height - totalH) / 2

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width }}>
      {data.map((d, i) => {
        const w = Math.max((d.count / maxCount) * 340, 40)
        const x = (width - w) / 2
        const y = startY + i * (barH + gap)
        const fill = i === 0 ? '#6366f1' : i === 1 ? '#818cf8' : i === 2 ? '#a5b4fc' : '#c7d2fe'

        return (
          <g key={d.label}>
            <rect x={x} y={y} width={w} height={barH} rx={6} fill={fill} opacity={0.85} />
            <text x={width / 2} y={y + barH / 2 + 1} textAnchor="middle" dominantBaseline="middle"
              fill="#fff" fontSize={12} fontWeight={600}>
              {d.label} — {d.count}
            </text>
            {i < data.length - 1 && d.count > 0 && (
              <text x={width - 10} y={y + barH + gap / 2} textAnchor="end" dominantBaseline="middle"
                fill="#94a3b8" fontSize={11}>
                {data[i + 1].count > 0 ? `${Math.round((data[i+1].count/d.count)*100)}% →` : '0% →'}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
