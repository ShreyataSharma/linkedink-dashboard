import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import Dashboard from './Dashboard'
import styles from '../styles/Onboarding.module.css'

const LS_KEY = 'linkedink_dashboard_tutorial_complete'

const STEPS = [
  {
    id: 1,
    target: '.stat-cards-row',
    title: 'Your outreach at a glance',
    body: 'Total contacts, follow-ups due today, connected, and gone quiet — all in one row.',
    position: 'below',
  },
  {
    id: 2,
    target: '.followups-section',
    title: 'Follow-ups due today',
    body: 'People who need a follow-up today appear here. Click their name to visit their LinkedIn profile.',
    position: 'right',
  },
  {
    id: 3,
    target: '[data-nav="kanban"]',
    title: 'The Kanban board',
    body: 'Track every conversation. Drag cards between columns as conversations progress.',
    position: 'below',
  },
  {
    id: 4,
    target: '[data-nav="analytics"]',
    title: 'Analytics',
    body: 'See which templates get the most replies, which companies you\'re reaching, and your best send times.',
    position: 'below',
  },
  {
    id: 5,
    target: null, // full-screen modal step
    title: 'One last step — create your first template',
    body: 'LinkedInk uses named templates instead of random messages. This is how it learns what works for you.',
    position: 'center',
  },
]

export default function Onboarding() {
  const navigate = useNavigate()
  const [step, setStep]     = useState(1)
  const [saving, setSaving] = useState(false)
  const [newTpl, setNewTpl] = useState({
    name: 'Warm Intro',
    message_type: 'connection_request',
    body: 'Hi [NAME], I love what [COMPANY] is doing. I\'d love to connect and exchange notes.',
  })

  useEffect(() => {
    if (localStorage.getItem(LS_KEY) === 'true') navigate('/dashboard', { replace: true })
  }, [])

  function complete() {
    localStorage.setItem(LS_KEY, 'true')
    navigate('/dashboard', { replace: true })
  }

  function next() { setStep(s => Math.min(s + 1, STEPS.length)) }
  function back() { setStep(s => Math.max(s - 1, 1)) }

  async function saveTemplate() {
    if (!newTpl.name || !newTpl.body) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('templates').insert({
      user_id: user.id,
      name: newTpl.name,
      message_type: newTpl.message_type,
      body: newTpl.body,
    })
    setSaving(false)
    complete()
  }

  const currentStep = STEPS[step - 1]
  const isCenterModal = currentStep.position === 'center'

  return (
    <div className={styles.wrapper}>
      {/* Render real dashboard underneath */}
      <div className={styles.dashboardBg}>
        <Dashboard />
      </div>

      {/* Overlay */}
      <div className={styles.overlay} onClick={e => e.stopPropagation()}>

        {/* Step 1–4: positioned tooltip */}
        {!isCenterModal && (
          <TooltipCard
            step={currentStep}
            stepNum={step}
            total={STEPS.length - 1}
            onNext={next}
            onBack={back}
            onSkip={complete}
          />
        )}

        {/* Step 5: center modal */}
        {isCenterModal && (
          <div className={styles.centerModal}>
            <h2 className={styles.modalTitle}>{currentStep.title}</h2>
            <p className={styles.modalBody}>{currentStep.body}</p>

            <div className={styles.form}>
              <label className={styles.label}>Template name</label>
              <input
                value={newTpl.name}
                onChange={e => setNewTpl(p => ({ ...p, name: e.target.value }))}
                className={styles.input}
              />

              <label className={styles.label}>Type</label>
              <select
                value={newTpl.message_type}
                onChange={e => setNewTpl(p => ({ ...p, message_type: e.target.value }))}
                className={styles.input}
              >
                <option value="connection_request">Connection Request</option>
                <option value="premium">InMail / Message</option>
                <option value="followup_1">Follow-up 1</option>
                <option value="followup_2">Follow-up 2</option>
              </select>

              <label className={styles.label}>Message body</label>
              <textarea
                value={newTpl.body}
                onChange={e => setNewTpl(p => ({ ...p, body: e.target.value }))}
                rows={4}
                className={styles.input}
              />
            </div>

            <button className={styles.primaryBtn} onClick={saveTemplate} disabled={saving}>
              {saving ? <span className="spinner" /> : 'Save template & finish'}
            </button>
            <button className={styles.skipLink} onClick={complete}>Skip for now</button>
          </div>
        )}
      </div>
    </div>
  )
}

function TooltipCard({ step, stepNum, total, onNext, onBack, onSkip }) {
  // Position tooltip based on step target element
  const [pos, setPos] = useState({ top: '50%', left: '50%' })

  useEffect(() => {
    if (!step.target) return
    const el = document.querySelector(step.target)
    if (!el) return
    const rect = el.getBoundingClientRect()

    if (step.position === 'below') {
      setPos({ top: rect.bottom + 12 + window.scrollY, left: rect.left + rect.width / 2 })
    } else if (step.position === 'right') {
      setPos({ top: rect.top + window.scrollY, left: rect.right + 12 })
    }
  }, [step])

  return (
    <div
      className={styles.tooltip}
      style={{ top: pos.top, left: pos.left }}
    >
      <div className={styles.tooltipStep}>{stepNum} / {total}</div>
      <h3 className={styles.tooltipTitle}>{step.title}</h3>
      <p className={styles.tooltipBody}>{step.body}</p>
      <div className={styles.tooltipActions}>
        {stepNum > 1 && (
          <button className={styles.backBtn} onClick={onBack}>← Back</button>
        )}
        <button className={styles.nextBtn} onClick={onNext}>Next →</button>
        <button className={styles.skipLink2} onClick={onSkip}>Skip tutorial</button>
      </div>
    </div>
  )
}
