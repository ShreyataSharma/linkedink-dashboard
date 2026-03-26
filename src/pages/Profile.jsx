import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { supabase } from '../supabaseClient'
import styles from '../styles/Profile.module.css'

// Point pdfjs at its worker bundle (Vite serves it as a static asset URL)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker

const GOAL_OPTIONS = [
  { value: 'job',          label: 'Finding a job' },
  { value: 'startup',      label: 'Building a startup' },
  { value: 'network',      label: 'Expanding my network' },
  { value: 'fundraising',  label: 'Fundraising' },
  { value: 'bd',           label: 'BD / partnerships' },
]

const SAVE_DELAY_MS = 800 // how long to show "Saved ✓" before resetting

export default function Profile() {
  const [loading, setLoading]           = useState(true)
  const [saving, setSaving]             = useState(false)
  const [saved, setSaved]               = useState(false)
  const [parsingPdf, setParsingPdf]     = useState(false)
  const [resumeSnippet, setResumeSnippet] = useState('')

  const [form, setForm] = useState({
    resume_text:    '',
    linkedin_url:   '',
    goal:           '',
    goal_detail:    '',
    elevator_pitch: '',
    talking_points: '',
  })

  const fileInputRef = useRef(null)

  // ── Load existing profile on mount ───────────────────────────────────────
  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (data) {
        setForm({
          resume_text:    data.resume_text    || '',
          linkedin_url:   data.linkedin_url   || '',
          goal:           data.goal           || '',
          goal_detail:    data.goal_detail    || '',
          elevator_pitch: data.elevator_pitch || '',
          talking_points: data.talking_points || '',
        })
        if (data.resume_text) {
          setResumeSnippet(data.resume_text.slice(0, 120) + '…')
        }
      }
      setLoading(false)
    }
    load()
  }, [])

  // ── Field change handler ──────────────────────────────────────────────────
  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
    setSaved(false)
  }

  // ── PDF upload + parse ────────────────────────────────────────────────────
  async function handleFileChange(e) {
    const file = e.target.files?.[0]
    if (!file || file.type !== 'application/pdf') return

    setParsingPdf(true)
    setSaved(false)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

      const pages = []
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i)
        const content = await page.getTextContent()
        const pageText = content.items.map(item => item.str).join(' ')
        pages.push(pageText)
      }

      const fullText = pages.join('\n\n').replace(/\s{3,}/g, '  ').trim()
      setForm(prev => ({ ...prev, resume_text: fullText }))
      setResumeSnippet(fullText.slice(0, 120) + '…')
    } catch (err) {
      console.error('PDF parse error:', err)
      alert('Could not parse this PDF. Try a different file.')
    } finally {
      setParsingPdf(false)
      // Reset input so the same file can be re-uploaded if needed
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // ── Save ─────────────────────────────────────────────────────────────────
  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase
      .from('user_profiles')
      .upsert({
        user_id:        user.id,
        resume_text:    form.resume_text,
        linkedin_url:   form.linkedin_url.trim(),
        goal:           form.goal,
        goal_detail:    form.goal_detail.trim(),
        elevator_pitch: form.elevator_pitch.trim(),
        talking_points: form.talking_points.trim(),
        updated_at:     new Date().toISOString(),
      }, { onConflict: 'user_id' })

    setSaving(false)
    if (!error) {
      setSaved(true)
      setTimeout(() => setSaved(false), SAVE_DELAY_MS * 3)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="page page-with-nav">
        <div className={styles.loadingWrap}><span className="spinner" /></div>
      </div>
    )
  }

  return (
    <div className="page page-with-nav">
      <div className={styles.header}>
        <h1 className={styles.title}>Your Profile</h1>
        <p className={styles.subtitle}>
          This context powers the "What should I talk about?" suggestions — the more you fill in, the better they'll be.
        </p>
      </div>

      <form className={styles.form} onSubmit={handleSave}>

        {/* ── Resume ─────────────────────────────────────────── */}
        <section className={styles.section}>
          <label className={styles.sectionLabel}>Resume</label>
          <p className={styles.sectionHint}>Upload a PDF — we extract the text and use it for context. The file itself is not stored.</p>

          <div className={styles.uploadArea} onClick={() => fileInputRef.current?.click()}>
            {parsingPdf ? (
              <span className={styles.uploadState}>
                <span className="spinner" style={{ marginRight: 8 }} />
                Parsing resume…
              </span>
            ) : resumeSnippet ? (
              <div className={styles.resumeParsed}>
                <span className={styles.resumeCheck}>✓ Resume parsed</span>
                <span className={styles.resumeSnippet}>{resumeSnippet}</span>
                <span className={styles.reuploadHint}>Click to re-upload</span>
              </div>
            ) : (
              <span className={styles.uploadState}>
                <span className={styles.uploadIcon}>📄</span>
                Click to upload PDF resume
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className={styles.hiddenInput}
            onChange={handleFileChange}
          />
        </section>

        {/* ── LinkedIn URL ────────────────────────────────────── */}
        <section className={styles.section}>
          <label className={styles.sectionLabel} htmlFor="linkedin_url">LinkedIn URL</label>
          <input
            id="linkedin_url"
            name="linkedin_url"
            type="url"
            className={styles.input}
            placeholder="https://linkedin.com/in/yourname"
            value={form.linkedin_url}
            onChange={handleChange}
          />
        </section>

        {/* ── Current goal ────────────────────────────────────── */}
        <section className={styles.section}>
          <label className={styles.sectionLabel} htmlFor="goal">Current goal</label>
          <select
            id="goal"
            name="goal"
            className={styles.select}
            value={form.goal}
            onChange={handleChange}
          >
            <option value="">Select a goal…</option>
            {GOAL_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <textarea
            name="goal_detail"
            className={styles.textarea}
            rows={2}
            placeholder="Any extra detail — e.g. 'raising a $2M seed round for a B2B SaaS tool'"
            value={form.goal_detail}
            onChange={handleChange}
          />
        </section>

        {/* ── Elevator pitch ──────────────────────────────────── */}
        <section className={styles.section}>
          <label className={styles.sectionLabel} htmlFor="elevator_pitch">Elevator pitch</label>
          <p className={styles.sectionHint}>2–3 sentences: who you are and what you're working on.</p>
          <textarea
            id="elevator_pitch"
            name="elevator_pitch"
            className={styles.textarea}
            rows={3}
            placeholder="I'm a product manager at Acme building AI tools for sales teams. Previously led growth at Stripe. Looking to connect with founders tackling the GTM problem."
            value={form.elevator_pitch}
            onChange={handleChange}
          />
        </section>

        {/* ── Talking points ──────────────────────────────────── */}
        <section className={styles.section}>
          <label className={styles.sectionLabel} htmlFor="talking_points">
            Talking points you enjoy <span className={styles.optional}>(optional)</span>
          </label>
          <p className={styles.sectionHint}>Topics you're happy to be asked about in conversation starters.</p>
          <textarea
            id="talking_points"
            name="talking_points"
            className={styles.textarea}
            rows={2}
            placeholder="AI product development, building in public, early-stage hiring, async-first teams"
            value={form.talking_points}
            onChange={handleChange}
          />
        </section>

        {/* ── Save button ─────────────────────────────────────── */}
        <div className={styles.saveRow}>
          <button
            type="submit"
            className={styles.saveBtn}
            disabled={saving || parsingPdf}
          >
            {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save profile'}
          </button>
          {saved && <span className={styles.savedText}>Profile updated</span>}
        </div>

      </form>
    </div>
  )
}
