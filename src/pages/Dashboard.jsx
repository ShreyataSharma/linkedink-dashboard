import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import styles from '../styles/Dashboard.module.css'

function daysSince(dateStr) {
  return Math.floor((Date.now() - new Date(dateStr)) / 86400000)
}

function statusBadge(status) {
  const map = {
    contacted:  { label: 'Contacted',   cls: 'badge-indigo' },
    followup_1: { label: 'Follow-up 1', cls: 'badge-yellow' },
    followup_2: { label: 'Follow-up 2', cls: 'badge-warning' },
    connected:  { label: 'Connected',   cls: 'badge-green'  },
    dead:       { label: 'Dead',         cls: 'badge-grey'  },
  }
  const s = map[status] || { label: status, cls: 'badge-grey' }
  return <span className={`badge ${s.cls}`}>{s.label}</span>
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [contacts, setContacts]     = useState([])
  const [templates, setTemplates]   = useState([])
  const [loading, setLoading]       = useState(true)
  const [markingId, setMarkingId]   = useState(null)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const [{ data: c }, { data: t }] = await Promise.all([
      supabase.from('contacts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('templates').select('id, name, times_used, reply_rate').eq('user_id', user.id),
    ])

    setContacts(c || [])
    setTemplates(t || [])
    setLoading(false)
  }

  // Stats
  const total = contacts.length
  const connected = contacts.filter(c => c.status === 'connected').length
  const dead = contacts.filter(c => c.status === 'dead').length

  const today = new Date()
  const followupsDue = contacts.filter(c => {
    if (c.status === 'connected' || c.status === 'dead') return false
    const days = daysSince(c.created_at)
    if (!c.followup_1_sent && days >= 2) return true
    if (c.followup_1_sent && !c.followup_2_sent) {
      const days2 = c.followup_1_at ? daysSince(c.followup_1_at) : 0
      return days2 >= 3
    }
    return false
  })

  async function markFollowupSent(contact) {
    setMarkingId(contact.id)
    const now = new Date().toISOString()
    let update = {}
    if (!contact.followup_1_sent) {
      update = { followup_1_sent: true, followup_1_at: now, status: 'followup_1' }
    } else {
      update = { followup_2_sent: true, followup_2_at: now, status: 'followup_2' }
    }
    await supabase.from('contacts').update(update).eq('id', contact.id)
    setMarkingId(null)
    loadData()
  }

  const templateMap = Object.fromEntries(templates.map(t => [t.id, t]))
  const recentActivity = contacts.slice(0, 10)

  function templateBadge(templateId, templateName) {
    const t = templateMap[templateId]
    if (!t || t.times_used < 10) return <span className="badge badge-grey">{templateName || 'Unknown'} · Building data…</span>
    if (t.times_used < 30) return <span className="badge badge-yellow">{templateName} · ~{t.reply_rate}%</span>
    const cls = t.reply_rate >= 20 ? 'badge-green' : t.reply_rate < 10 ? 'badge-red' : 'badge-yellow'
    return <span className={`badge ${cls}`}>{templateName} · {t.reply_rate}%</span>
  }

  if (loading) return <div className="page page-with-nav"><div className="spinner" /></div>

  return (
    <div className={`page page-with-nav ${styles.page}`}>
      {/* Stat cards */}
      <div className={`${styles.statCards} stat-cards-row`}>
        <StatCard label="Total Contacted" value={total} />
        <StatCard label="Follow-ups Due Today" value={followupsDue.length} accent />
        <StatCard label="Connected" value={connected} success />
        <StatCard label="Gone Quiet" value={dead} muted />
      </div>

      {/* Follow-ups due */}
      {followupsDue.length > 0 && (
        <section className={`${styles.section} followups-section`}>
          <h2 className={styles.sectionTitle}>Follow-ups Due Today</h2>
          <div className={styles.followupList}>
            {followupsDue.map(c => (
              <div key={c.id} className={styles.followupRow}>
                <a href={c.linkedin_url} target="_blank" rel="noreferrer" className={styles.contactName}>
                  {c.name}
                </a>
                <span className={styles.company}>{c.company}</span>
                <span className={styles.days}>{daysSince(c.created_at)}d ago</span>
                <button
                  className={styles.markBtn}
                  onClick={() => markFollowupSent(c)}
                  disabled={markingId === c.id}
                >
                  {markingId === c.id ? <span className="spinner" /> : 'Mark Sent'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent activity */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Recent Activity</h2>
        {recentActivity.length === 0
          ? <p className={styles.empty}>No contacts yet. Use the extension to start outreach.</p>
          : (
            <div className={styles.activityList}>
              {recentActivity.map(c => (
                <div key={c.id} className={styles.activityRow}>
                  <div className={styles.activityLeft}>
                    <span className={styles.contactName}>{c.name}</span>
                    <span className={styles.company}>{c.company}</span>
                  </div>
                  <div className={styles.activityMid}>
                    {templateBadge(c.template_id, c.template_name)}
                  </div>
                  <div className={styles.activityRight}>
                    {statusBadge(c.status)}
                    <span className={styles.days}>{daysSince(c.created_at)}d ago</span>
                  </div>
                </div>
              ))}
            </div>
          )
        }
      </section>

      {/* Quick links */}
      <div className={styles.quickLinks}>
        <Link to="/kanban" className={styles.quickCard}>
          <div className={styles.quickTitle}>Go to Kanban →</div>
          <div className={styles.quickSub}>Track every conversation by stage</div>
        </Link>
        <Link to="/analytics" className={styles.quickCard}>
          <div className={styles.quickTitle}>View Analytics →</div>
          <div className={styles.quickSub}>See which templates get replies</div>
        </Link>
      </div>
    </div>
  )
}

function StatCard({ label, value, accent, success, muted }) {
  let valClass = styles.statValue
  if (accent)  valClass += ` ${styles.statAccent}`
  if (success) valClass += ` ${styles.statSuccess}`
  if (muted)   valClass += ` ${styles.statMuted}`

  return (
    <div className={styles.statCard}>
      <div className={valClass}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
    </div>
  )
}
