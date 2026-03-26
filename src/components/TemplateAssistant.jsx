import { useState, useRef, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { BACKEND_URL } from '../constants'
import styles from './TemplateAssistant.module.css'

const CHIPS = [
  'Which template should I improve first?',
  'Rewrite my worst-performing template',
  "Why aren't founders replying?",
  'Create a follow-up template for cold leads',
]

export default function TemplateAssistant({ templates, funnelData, activeTab, preloadedTemplate, onSaveRevision }) {
  const [messages, setMessages] = useState([])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [pendingRewrite, setPendingRewrite] = useState(null)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function send(text) {
    if (!text.trim() || loading) return
    const userMsg = { role: 'user', content: text }
    const next = [...messages, userMsg]
    setMessages(next)
    setInput('')
    setLoading(true)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(`${BACKEND_URL}/api/messages/coach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          messages: next,
          templateData: templates,
          funnelData,
          activeTab,
          preloadedTemplate: preloadedTemplate || null,
        }),
      })

      const json = await res.json()
      const reply = json.reply || 'Sorry, something went wrong.'
      setMessages(prev => [...prev, { role: 'assistant', content: reply }])

      // Detect if reply contains a proposed rewrite (heuristic: contains "---" or "New version:")
      if (reply.includes('---') || reply.toLowerCase().includes('new version') || reply.toLowerCase().includes('rewrite:')) {
        setPendingRewrite({ reply, templateId: preloadedTemplate?.id })
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Network error. Please try again.' }])
    }

    setLoading(false)
  }

  async function saveRevision() {
    if (!pendingRewrite?.templateId) return
    const template = templates.find(t => t.id === pendingRewrite.templateId)
    if (!template) return

    const newVersion = (template.version || 1) + 1
    const newBody = pendingRewrite.reply // In production, parse the actual body from AI reply

    // Insert revision record
    await supabase.from('template_revisions').insert({
      template_id: template.id,
      user_id: template.user_id,
      old_body: template.body,
      new_body: newBody,
      user_instruction: messages.filter(m => m.role === 'user').slice(-1)[0]?.content,
      version: newVersion,
    })

    // Update template version
    await supabase.from('templates').update({ version: newVersion, body: newBody }).eq('id', template.id)

    setPendingRewrite(null)
    if (onSaveRevision) onSaveRevision()
  }

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        Template Coach <span className={styles.sparkle}>✦</span>
      </div>

      <div className={styles.messages}>
        {messages.length === 0 && (
          <div className={styles.chips}>
            {CHIPS.map(chip => (
              <button key={chip} className={styles.chip} onClick={() => send(chip)}>{chip}</button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? styles.userMsg : styles.assistantMsg}>
            <p className={styles.msgContent}>{m.content}</p>
          </div>
        ))}

        {/* Pending rewrite actions */}
        {pendingRewrite && (
          <div className={styles.rewriteActions}>
            <button className={styles.saveBtn} onClick={saveRevision}>
              Save as v{(templates.find(t => t.id === pendingRewrite.templateId)?.version || 1) + 1}
            </button>
            <button className={styles.discardBtn} onClick={() => setPendingRewrite(null)}>Discard</button>
          </div>
        )}

        {loading && (
          <div className={styles.assistantMsg}>
            <span className="spinner" style={{ width: 14, height: 14 }} />
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className={styles.inputRow}>
        <input
          className={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send(input))}
          placeholder="Ask anything about your templates…"
          disabled={loading}
        />
        <button className={styles.sendBtn} onClick={() => send(input)} disabled={loading || !input.trim()}>
          →
        </button>
      </div>
    </div>
  )
}
