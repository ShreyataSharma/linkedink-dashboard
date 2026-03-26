import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts'
import TemplateAssistant from '../components/TemplateAssistant'
import FunnelChart from '../components/FunnelChart'
import TimingHeatmap from '../components/TimingHeatmap'
import styles from '../styles/Analytics.module.css'

const COLORS = ['#6366f1','#818cf8','#a5b4fc','#c7d2fe','#e0e7ff','#f59e0b','#22c55e','#ef4444']

function rateDisplay(used, rate) {
  if (used < 10) return { text: '—', cls: 'badge-grey' }
  if (used < 30) return { text: `~${rate}%`, cls: 'badge-yellow' }
  return { text: `${rate}%`, cls: rate >= 20 ? 'badge-green' : rate < 10 ? 'badge-red' : 'badge-yellow' }
}

// ─── Templates Tab ──────────────────────────────────────────────────
function TemplatesTab({ templates, contacts, onEditWithAI, onRefresh }) {
  const [addOpen, setAddOpen]     = useState(false)
  const [newTpl, setNewTpl]       = useState({ name: '', message_type: 'connection_request', tone: '', body: '' })
  const [saving, setSaving]       = useState(false)
  const [drawerTpl, setDrawerTpl] = useState(null) // template to show contacts drawer

  async function toggleActive(tpl) {
    await supabase.from('templates').update({ is_active: !tpl.is_active }).eq('id', tpl.id)
    onRefresh()
  }

  async function saveTemplate() {
    if (!newTpl.name || !newTpl.body) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('templates').insert({ ...newTpl, user_id: user.id })
    setAddOpen(false)
    setNewTpl({ name: '', message_type: 'connection_request', tone: '', body: '' })
    setSaving(false)
    onRefresh()
  }

  // Compute A/B wins
  function abWins(templateId) {
    const aWins = contacts.filter(c => c.template_id === templateId && c.message_variant === 'A' && c.replied).length
    const bWins = contacts.filter(c => c.template_id === templateId && c.message_variant === 'B' && c.replied).length
    return { aWins, bWins }
  }

  // Chart data
  const barData = templates
    .filter(t => t.times_used >= 10)
    .sort((a, b) => b.reply_rate - a.reply_rate)
    .map(t => ({ name: t.name.slice(0, 14), rate: Number(t.reply_rate) || 0 }))

  const abData = templates.filter(t => t.times_used >= 10).map(t => {
    const aRate = contacts.filter(c => c.template_id === t.id && c.message_variant === 'A').length
      ? Math.round(contacts.filter(c => c.template_id === t.id && c.message_variant === 'A' && c.replied).length /
          contacts.filter(c => c.template_id === t.id && c.message_variant === 'A').length * 100) : 0
    const bRate = contacts.filter(c => c.template_id === t.id && c.message_variant === 'B').length
      ? Math.round(contacts.filter(c => c.template_id === t.id && c.message_variant === 'B' && c.replied).length /
          contacts.filter(c => c.template_id === t.id && c.message_variant === 'B').length * 100) : 0
    return { name: t.name.slice(0, 14), 'Variant A': aRate, 'Variant B': bRate }
  })

  return (
    <div className={styles.tabContent}>
      {/* Table */}
      <div className={styles.tableWrap}>
        <div className={styles.tableHeader}>
          <h2 className={styles.sectionTitle}>Template Library</h2>
          <button className={styles.addBtn} onClick={() => setAddOpen(o => !o)}>Add Template +</button>
        </div>

        {addOpen && (
          <div className={styles.addForm}>
            <input placeholder="Template name" value={newTpl.name} onChange={e => setNewTpl(p => ({ ...p, name: e.target.value }))} />
            <select value={newTpl.message_type} onChange={e => setNewTpl(p => ({ ...p, message_type: e.target.value }))}>
              <option value="connection_request">Connection Request</option>
              <option value="premium">InMail / Message</option>
              <option value="followup_1">Follow-up 1</option>
              <option value="followup_2">Follow-up 2</option>
            </select>
            <input placeholder="Tone (optional)" value={newTpl.tone} onChange={e => setNewTpl(p => ({ ...p, tone: e.target.value }))} />
            <textarea
              placeholder="Message body — use [NAME] [COMPANY] [ROLE] as placeholders"
              value={newTpl.body}
              onChange={e => setNewTpl(p => ({ ...p, body: e.target.value }))}
              rows={4}
            />
            <div className={styles.addFormActions}>
              <button className={styles.saveBtn} onClick={saveTemplate} disabled={saving}>
                {saving ? <span className="spinner" /> : 'Save'}
              </button>
              <button className={styles.cancelBtn} onClick={() => setAddOpen(false)}>Cancel</button>
            </div>
          </div>
        )}

        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th><th>Type</th><th>Sends</th>
              <th>Your Rate</th><th>A Wins</th><th>B Wins</th>
              <th>Last Used</th><th>Active</th><th></th>
            </tr>
          </thead>
          <tbody>
            {templates.map(t => {
              const rd = rateDisplay(t.times_used, t.reply_rate)
              const { aWins, bWins } = abWins(t.id)
              const showWinner = t.times_used >= 10 && Math.abs(aWins - bWins) > 2
              const lastUsed = contacts.filter(c => c.template_id === t.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]?.created_at
              return (
                <tr key={t.id}>
                  <td className={styles.tdName}>{t.name}</td>
                  <td><span className="badge badge-grey">{t.message_type.replace('_', ' ')}</span></td>
                  <td>{t.times_used}</td>
                  <td><span className={`badge ${rd.cls}`}>{rd.text}{showWinner && aWins > bWins ? ' 🏆A' : showWinner ? ' 🏆B' : ''}</span></td>
                  <td>{aWins}</td>
                  <td>{bWins}</td>
                  <td className={styles.tdMuted}>{lastUsed ? new Date(lastUsed).toLocaleDateString() : '—'}</td>
                  <td>
                    <button
                      className={t.is_active ? styles.toggleOn : styles.toggleOff}
                      onClick={() => toggleActive(t)}
                    >
                      {t.is_active ? 'On' : 'Off'}
                    </button>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <button className={styles.actionBtn} onClick={() => onEditWithAI(t)}>Edit with AI</button>
                      <button className={styles.actionBtn} onClick={() => setDrawerTpl(t)}>View Contacts</button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {templates.length === 0 && (
              <tr><td colSpan={9} className={styles.emptyCell}>No templates yet — add one above.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Contacts drawer */}
      {drawerTpl && (
        <ContactDrawer
          template={drawerTpl}
          contacts={contacts.filter(c => c.template_id === drawerTpl.id)}
          onClose={() => setDrawerTpl(null)}
        />
      )}

      {/* Charts */}
      {barData.length > 0 && (
        <div className={styles.chartsGrid}>
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Reply Rate by Template</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={90} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
                <Bar dataKey="rate" fill="#6366f1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {abData.length > 0 && (
            <div className={styles.chartCard}>
              <h3 className={styles.chartTitle}>Variant A vs B Reply Rate</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={abData} margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                  <Bar dataKey="Variant A" fill="#6366f1" radius={[4,4,0,0]} />
                  <Bar dataKey="Variant B" fill="#818cf8" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Companies Tab ──────────────────────────────────────────────────
function CompaniesTab({ contacts }) {
  const [drawerCompany, setDrawerCompany] = useState(null)

  // Aggregate by company
  const companyMap = {}
  contacts.forEach(c => {
    const k = c.company || 'Unknown'
    if (!companyMap[k]) companyMap[k] = { company: k, industry: c.industry, contacts: 0, replied: 0, connected: 0 }
    companyMap[k].contacts++
    if (c.replied) companyMap[k].replied++
    if (c.status === 'connected') companyMap[k].connected++
  })
  const companies = Object.values(companyMap).sort((a, b) => b.contacts - a.contacts)

  // Industry pie
  const industryMap = {}
  contacts.forEach(c => {
    const k = c.industry || 'Unknown'
    industryMap[k] = (industryMap[k] || 0) + 1
  })
  const industryData = Object.entries(industryMap).map(([name, value]) => ({ name, value }))

  // Seniority bar
  const seniorityMap = {}
  contacts.forEach(c => {
    if (c.seniority_level) seniorityMap[c.seniority_level] = (seniorityMap[c.seniority_level] || 0) + 1
  })
  const seniorityData = Object.entries(seniorityMap).map(([name, count]) => ({ name, count }))

  const top10 = companies.slice(0, 10).map(c => ({ name: c.company?.slice(0, 16), count: c.contacts }))

  return (
    <div className={styles.tabContent}>
      <table className={styles.table}>
        <thead>
          <tr><th>Company</th><th>Industry</th><th>Contacts</th><th>Replied</th><th>Connected</th><th>Reply Rate</th></tr>
        </thead>
        <tbody>
          {companies.map(c => {
            const rate = c.contacts > 0 ? Math.round((c.replied / c.contacts) * 100) : 0
            const rd = rateDisplay(c.contacts, rate)
            return (
              <tr key={c.company}>
                <td>
                  <button className={styles.companyLink} onClick={() => setDrawerCompany(c.company)}>{c.company}</button>
                </td>
                <td className={styles.tdMuted}>{c.industry || '—'}</td>
                <td>{c.contacts}</td>
                <td>{c.replied}</td>
                <td>{c.connected}</td>
                <td><span className={`badge ${rd.cls}`}>{rd.text}</span></td>
              </tr>
            )
          })}
          {companies.length === 0 && (
            <tr><td colSpan={6} className={styles.emptyCell}>No contacts yet.</td></tr>
          )}
        </tbody>
      </table>

      {drawerCompany && (
        <CompanyContactsDrawer
          company={drawerCompany}
          contacts={contacts.filter(c => c.company === drawerCompany)}
          onClose={() => setDrawerCompany(null)}
        />
      )}

      <div className={styles.chartsGrid}>
        {top10.length > 0 && (
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Top Companies by Contacts</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={top10} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={90} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
                <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {industryData.length > 0 && (
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Contacts by Industry</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={industryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {industryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {seniorityData.length > 0 && (
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Seniority Breakdown</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={seniorityData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={80} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
                <Bar dataKey="count" fill="#818cf8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Outreach Tab ───────────────────────────────────────────────────
function OutreachTab({ contacts }) {
  const total      = contacts.length
  const fu1        = contacts.filter(c => c.followup_1_sent).length
  const fu2        = contacts.filter(c => c.followup_2_sent).length
  const connected  = contacts.filter(c => c.status === 'connected').length

  const funnelData = [
    { label: 'Contacted',    count: total },
    { label: 'Follow-up 1', count: fu1 },
    { label: 'Follow-up 2', count: fu2 },
    { label: 'Connected',   count: connected },
  ]

  // Best day/time from heatmap
  const hourMap = {}
  const dayMap  = {}
  contacts.forEach(c => {
    if (c.sent_hour != null) {
      if (!hourMap[c.sent_hour]) hourMap[c.sent_hour] = { count: 0, replied: 0 }
      hourMap[c.sent_hour].count++
      if (c.replied) hourMap[c.sent_hour].replied++
    }
    if (c.sent_day_of_week != null) {
      if (!dayMap[c.sent_day_of_week]) dayMap[c.sent_day_of_week] = { count: 0, replied: 0 }
      dayMap[c.sent_day_of_week].count++
      if (c.replied) dayMap[c.sent_day_of_week].replied++
    }
  })

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const bestDay = Object.entries(dayMap)
    .filter(([, v]) => v.count >= 3)
    .sort((a, b) => (b[1].replied / b[1].count) - (a[1].replied / a[1].count))[0]
  const bestHour = Object.entries(hourMap)
    .filter(([, v]) => v.count >= 3)
    .sort((a, b) => (b[1].replied / b[1].count) - (a[1].replied / a[1].count))[0]

  // Seniority reply rate
  const senMap = {}
  contacts.forEach(c => {
    if (!c.seniority_level) return
    if (!senMap[c.seniority_level]) senMap[c.seniority_level] = { count: 0, replied: 0 }
    senMap[c.seniority_level].count++
    if (c.replied) senMap[c.seniority_level].replied++
  })
  const senData = Object.entries(senMap).map(([name, v]) => ({
    name,
    rate: v.count >= 3 ? Math.round((v.replied / v.count) * 100) : 0,
  }))

  // Message length buckets
  const buckets = [
    { label: '0–100', min: 0, max: 100 },
    { label: '101–200', min: 101, max: 200 },
    { label: '201–300', min: 201, max: 300 },
    { label: '300+', min: 301, max: Infinity },
  ]
  const msgLenData = buckets.map(b => {
    const inBucket = contacts.filter(c => c.message_sent?.length >= b.min && c.message_sent?.length <= b.max)
    const replied  = inBucket.filter(c => c.replied).length
    return {
      label: b.label,
      rate: inBucket.length >= 3 ? Math.round((replied / inBucket.length) * 100) : 0,
      count: inBucket.length,
    }
  })
  const bestBucket = msgLenData.filter(b => b.count >= 3).sort((a, b) => b.rate - a.rate)[0]

  return (
    <div className={styles.tabContent}>
      {/* Funnel */}
      <div className={styles.chartCard}>
        <h3 className={styles.chartTitle}>Outreach Funnel</h3>
        <FunnelChart data={funnelData} />
      </div>

      {/* Heatmap */}
      <div className={styles.chartCard}>
        <h3 className={styles.chartTitle}>Best Times to Send</h3>
        <TimingHeatmap contacts={contacts} />
        <div className={styles.insightCards}>
          <div className={styles.insightCard}>
            <div className={styles.insightLabel}>Best day to send</div>
            <div className={styles.insightValue}>
              {bestDay ? DAY_NAMES[bestDay[0]] : '—'}
            </div>
          </div>
          <div className={styles.insightCard}>
            <div className={styles.insightLabel}>Best time to send</div>
            <div className={styles.insightValue}>
              {bestHour ? `${bestHour[0] % 12 || 12}${bestHour[0] < 12 ? 'am' : 'pm'}` : '—'}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.chartsGrid}>
        {/* Seniority reply rate */}
        {senData.length > 0 && (
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Reply Rate by Seniority</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={senData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={70} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
                <Bar dataKey="rate" fill="#6366f1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Message length */}
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>Reply Rate by Message Length</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={msgLenData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                formatter={(v, n, p) => [`${v}% (${p.payload.count} sends)`, 'Reply Rate']} />
              <Bar dataKey="rate" fill="#818cf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          {bestBucket && (
            <p className={styles.autoInsight}>
              Your <strong>{bestBucket.label}</strong> char messages have the highest reply rate at <strong>{bestBucket.rate}%</strong>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Drawers ─────────────────────────────────────────────────────────
function ContactDrawer({ template, contacts, onClose }) {
  return (
    <div className={styles.drawer}>
      <div className={styles.drawerHeader}>
        <span>Contacts using "{template.name}"</span>
        <button onClick={onClose} className={styles.drawerClose}>✕</button>
      </div>
      <div className={styles.drawerBody}>
        {contacts.length === 0 ? <p className={styles.emptyCell}>No contacts yet.</p> : contacts.map(c => (
          <div key={c.id} className={styles.drawerRow}>
            <div>
              {c.linkedin_url
                ? <a href={c.linkedin_url} target="_blank" rel="noreferrer" className={styles.companyLink}>{c.name}</a>
                : <span>{c.name}</span>}
              <div className={styles.tdMuted}>{c.headline}</div>
            </div>
            <span className={`badge ${c.status === 'connected' ? 'badge-green' : c.status === 'dead' ? 'badge-grey' : 'badge-indigo'}`}>
              {c.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function CompanyContactsDrawer({ company, contacts, onClose }) {
  const sorted = [...contacts].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  return (
    <div className={styles.drawer}>
      <div className={styles.drawerHeader}>
        <span>{company}</span>
        <button onClick={onClose} className={styles.drawerClose}>✕</button>
      </div>
      <div className={styles.drawerBody}>
        {sorted.map(c => (
          <div key={c.id} className={styles.drawerRow}>
            <div>
              {c.linkedin_url
                ? <a href={c.linkedin_url} target="_blank" rel="noreferrer" className={styles.companyLink}>{c.name}</a>
                : <span>{c.name}</span>}
              <div className={styles.tdMuted}>{c.headline} · {c.template_name}</div>
            </div>
            <span className={`badge ${c.status === 'connected' ? 'badge-green' : 'badge-indigo'}`}>{c.status}</span>
          </div>
        ))}
        {/* Mini timeline */}
        {sorted.length > 1 && (
          <div className={styles.miniTimeline}>
            {sorted.map((c, i) => (
              <div key={c.id} className={styles.miniDot}>
                <div className={styles.dotInner} />
                <div className={styles.dotLabel}>{new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Main Analytics Page ─────────────────────────────────────────────
const TABS = ['Templates', 'Companies', 'Outreach']

export default function Analytics() {
  const [activeTab, setActiveTab]           = useState('Templates')
  const [templates, setTemplates]           = useState([])
  const [contacts, setContacts]             = useState([])
  const [loading, setLoading]               = useState(true)
  const [preloadedTemplate, setPreloadedTemplate] = useState(null)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const [{ data: t }, { data: c }] = await Promise.all([
      supabase.from('templates').select('*').eq('user_id', user.id).order('reply_rate', { ascending: false, nullsFirst: false }),
      supabase.from('contacts').select('*').eq('user_id', user.id),
    ])
    setTemplates(t || [])
    setContacts(c || [])
    setLoading(false)
  }

  const funnelData = {
    total:     contacts.length,
    followup1: contacts.filter(c => c.followup_1_sent).length,
    followup2: contacts.filter(c => c.followup_2_sent).length,
    connected: contacts.filter(c => c.status === 'connected').length,
  }

  function handleEditWithAI(template) {
    setPreloadedTemplate(template)
    // Keep current tab — assistant is always visible in right panel
  }

  if (loading) return <div className="page page-with-nav"><div className="spinner" /></div>

  return (
    <div className={`page page-with-nav ${styles.page}`}>
      <div className={styles.layout}>
        {/* Left panel */}
        <div className={styles.leftPanel}>
          <div className={styles.tabs}>
            {TABS.map(t => (
              <button
                key={t}
                className={activeTab === t ? styles.tabActive : styles.tab}
                onClick={() => setActiveTab(t)}
              >
                {t}
              </button>
            ))}
          </div>

          {activeTab === 'Templates' && (
            <TemplatesTab
              templates={templates}
              contacts={contacts}
              onEditWithAI={handleEditWithAI}
              onRefresh={loadData}
            />
          )}
          {activeTab === 'Companies' && <CompaniesTab contacts={contacts} />}
          {activeTab === 'Outreach'  && <OutreachTab contacts={contacts} />}
        </div>

        {/* Right panel — AI assistant */}
        <TemplateAssistant
          templates={templates}
          funnelData={funnelData}
          activeTab={activeTab}
          preloadedTemplate={preloadedTemplate}
          onSaveRevision={loadData}
        />
      </div>
    </div>
  )
}
