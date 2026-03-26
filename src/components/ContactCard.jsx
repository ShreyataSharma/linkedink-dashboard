import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import styles from './ContactCard.module.css'

function daysSince(dateStr) {
  return Math.floor((Date.now() - new Date(dateStr)) / 86400000)
}

function followupStatus(contact) {
  const days = daysSince(contact.created_at)
  if (contact.status === 'connected' || contact.status === 'dead') return null
  if (!contact.followup_1_sent && days >= 2) return { label: 'Overdue', cls: 'badge-red' }
  if (!contact.followup_1_sent && days === 1) return { label: 'Due today', cls: 'badge-yellow' }
  if (contact.followup_1_sent && !contact.followup_2_sent) {
    const d2 = contact.followup_1_at ? daysSince(contact.followup_1_at) : 0
    if (d2 >= 3) return { label: 'Follow-up 2 overdue', cls: 'badge-red' }
    if (d2 === 2) return { label: 'Follow-up 2 today', cls: 'badge-yellow' }
    return { label: `Follow-up 2 in ${3 - d2}d`, cls: 'badge-green' }
  }
  return { label: 'Done', cls: 'badge-grey' }
}

function templateBadge(contact) {
  const { template_name, times_used, reply_rate } = contact
  const name = template_name || 'Unknown'
  const used = times_used ?? 0
  const rate = reply_rate ?? 0

  if (used < 10) return <span className="badge badge-grey">{name} · Building data…</span>
  if (used < 30) return <span className="badge badge-yellow">{name} · ~{rate}%</span>
  const cls = rate >= 20 ? 'badge-green' : rate < 10 ? 'badge-red' : 'badge-yellow'
  return <span className={`badge ${cls}`}>{name} · {rate}%</span>
}

export default function ContactCard({ contact, onUpdate }) {
  const navigate = useNavigate()
  const [showMsg, setShowMsg]   = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [copied, setCopied]     = useState(false)

  const fu = followupStatus(contact)

  async function quickUpdate(fields) {
    await supabase.from('contacts').update(fields).eq('id', contact.id)
    setMenuOpen(false)
    if (onUpdate) onUpdate()
  }

  function copyEmail() {
    navigator.clipboard.writeText(contact.email)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className={styles.card}>
      {/* Header row */}
      <div className={styles.header}>
        <div className={styles.nameRow}>
          <span className={styles.name}>{contact.name}</span>
          {contact.message_variant && (
            <span className="badge badge-indigo">{contact.message_variant}</span>
          )}
        </div>
        <div className={styles.headerRight}>
          {contact.linkedin_url && (
            <a href={contact.linkedin_url} target="_blank" rel="noreferrer" className={styles.liBtn} title="LinkedIn">
              in
            </a>
          )}
          <div className={styles.menuWrap}>
            <button className={styles.menuBtn} onClick={() => setMenuOpen(o => !o)}>⋯</button>
            {menuOpen && (
              <div className={styles.menu}>
                <button onClick={() => navigate(`/contacts/${contact.id}`)}>Edit Notes</button>
                <button onClick={() => quickUpdate({ replied: true, replied_at: new Date().toISOString() })}>Mark Replied</button>
                <button onClick={() => quickUpdate({ status: 'connected' })}>Mark Connected</button>
                <button onClick={() => quickUpdate({ status: 'dead' })}>Move to Dead</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Subline */}
      <div className={styles.sub}>{[contact.headline, contact.company].filter(Boolean).join(' · ')}</div>

      {/* Days + followup badge */}
      <div className={styles.badges}>
        <span className={styles.days}>{daysSince(contact.created_at)}d ago</span>
        {fu && <span className={`badge ${fu.cls}`}>{fu.label}</span>}
      </div>

      {/* Template badge */}
      <div className={styles.templateRow}>
        {templateBadge(contact)}
      </div>

      {/* Email */}
      {contact.email && (
        <button className={styles.emailBtn} onClick={copyEmail}>
          {copied ? '✓ Copied' : contact.email}
        </button>
      )}

      {/* Show message toggle */}
      {contact.message_sent && (
        <div className={styles.msgSection}>
          <button className={styles.toggleMsg} onClick={() => setShowMsg(v => !v)}>
            {showMsg ? 'Hide message' : 'Show message'}
          </button>
          {showMsg && <p className={styles.msgText}>{contact.message_sent}</p>}
        </div>
      )}
    </div>
  )
}
