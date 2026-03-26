import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import styles from '../styles/ContactDetail.module.css'

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const STATUS_OPTIONS = ['contacted', 'followup_1', 'followup_2', 'connected', 'dead']

export default function ContactDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [contact, setContact] = useState(null)
  const [notes, setNotes]     = useState('')
  const [status, setStatus]   = useState('')
  const [saved, setSaved]     = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadContact() }, [id])

  async function loadContact() {
    const { data } = await supabase.from('contacts').select('*').eq('id', id).single()
    if (data) {
      setContact(data)
      setNotes(data.notes || '')
      setStatus(data.status || 'contacted')
    }
    setLoading(false)
  }

  // Debounced notes save
  useEffect(() => {
    if (!contact) return
    const timer = setTimeout(() => saveField('notes', notes), 800)
    return () => clearTimeout(timer)
  }, [notes])

  async function saveField(field, value) {
    await supabase.from('contacts').update({ [field]: value }).eq('id', id)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function handleStatusChange(e) {
    const val = e.target.value
    setStatus(val)
    await saveField('status', val)
  }

  if (loading) return <div className="page page-with-nav"><div className="spinner" /></div>
  if (!contact) return <div className="page page-with-nav"><p>Contact not found.</p></div>

  const timeline = [
    { label: 'Initial message', date: contact.created_at, template: contact.template_name, variant: contact.message_variant },
    contact.followup_1_sent && { label: 'Follow-up 1', date: contact.followup_1_at, template: null },
    contact.followup_2_sent && { label: 'Follow-up 2', date: contact.followup_2_at, template: null },
    contact.replied && { label: 'Replied', date: contact.replied_at, template: null },
  ].filter(Boolean)

  return (
    <div className={`page page-with-nav ${styles.page}`}>
      <button className={styles.back} onClick={() => navigate('/kanban')}>← Back to Kanban</button>

      <div className={styles.layout}>
        {/* Left: contact info */}
        <div className={styles.main}>
          <div className={styles.card}>
            <div className={styles.nameRow}>
              <h1 className={styles.name}>{contact.name}</h1>
              {contact.linkedin_url && (
                <a href={contact.linkedin_url} target="_blank" rel="noreferrer" className={styles.liBtn}>in</a>
              )}
            </div>
            <p className={styles.sub}>{[contact.headline, contact.company].filter(Boolean).join(' · ')}</p>

            <div className={styles.grid}>
              <Field label="Industry" value={contact.industry} />
              <Field label="Seniority" value={contact.seniority_level} />
              <Field label="Email" value={contact.email} />
              <Field label="Variant" value={contact.message_variant} />
              <Field label="Template" value={contact.template_name} />
              <Field label="Contacted" value={fmtDate(contact.created_at)} />
            </div>

            {/* Status */}
            <div className={styles.statusRow}>
              <label className={styles.fieldLabel}>Status</label>
              <select value={status} onChange={handleStatusChange} className={styles.statusSelect}>
                {STATUS_OPTIONS.map(s => (
                  <option key={s} value={s}>{s.replace('_', ' ')}</option>
                ))}
              </select>
              {saved && <span className={styles.savedMsg}>Saved ✓</span>}
            </div>

            {/* Notes */}
            <div className={styles.notesSection}>
              <div className={styles.notesHeader}>
                <label className={styles.fieldLabel}>Notes</label>
                {saved && <span className={styles.savedMsg}>Saved ✓</span>}
              </div>
              <textarea
                className={styles.notes}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Add notes about this person…"
                rows={5}
              />
            </div>
          </div>

          {/* Message */}
          {contact.message_sent && (
            <div className={styles.card}>
              <h2 className={styles.sectionTitle}>Message Sent</h2>
              <p className={styles.msgText}>{contact.message_sent}</p>
            </div>
          )}
        </div>

        {/* Right: timeline */}
        <div className={styles.sidebar}>
          <div className={styles.card}>
            <h2 className={styles.sectionTitle}>Timeline</h2>
            <div className={styles.timeline}>
              {timeline.map((t, i) => (
                <div key={i} className={styles.timelineItem}>
                  <div className={styles.dot} />
                  <div className={styles.timelineContent}>
                    <div className={styles.timelineLabel}>{t.label}</div>
                    {t.template && (
                      <div className={styles.timelineSub}>{t.template}{t.variant ? ` · Variant ${t.variant}` : ''}</div>
                    )}
                    <div className={styles.timelineDate}>{fmtDate(t.date)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 13, color: value ? 'var(--text)' : 'var(--muted)' }}>{value || '—'}</div>
    </div>
  )
}
