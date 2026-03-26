import { useEffect, useState } from 'react'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { supabase } from '../supabaseClient'
import ContactCard from '../components/ContactCard'
import styles from '../styles/Kanban.module.css'

const COLUMNS = [
  { id: 'contacted',  label: 'Contacted' },
  { id: 'followup_1', label: 'Follow-up 1' },
  { id: 'followup_2', label: 'Follow-up 2' },
  { id: 'connected',  label: 'Connected / Dead' },
]

export default function Kanban() {
  const [contacts, setContacts]       = useState([])
  const [loading, setLoading]         = useState(true)
  const [lastColTab, setLastColTab]   = useState('connected') // 'connected' | 'dead'

  useEffect(() => { loadContacts() }, [])

  async function loadContacts() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const { data } = await supabase
      .from('contacts')
      .select('*, templates(name, times_used, reply_rate)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    // Flatten template data onto contact
    const enriched = (data || []).map(c => ({
      ...c,
      template_name: c.templates?.name || c.template_name,
      times_used:    c.templates?.times_used,
      reply_rate:    c.templates?.reply_rate,
    }))

    setContacts(enriched)
    setLoading(false)
  }

  async function onDragEnd(result) {
    if (!result.destination) return
    const { draggableId, destination } = result
    const newStatus = destination.droppableId

    // Optimistic update
    setContacts(prev => prev.map(c => c.id === draggableId ? { ...c, status: newStatus } : c))

    await supabase.from('contacts').update({ status: newStatus }).eq('id', draggableId)
  }

  function getColumnContacts(colId) {
    if (colId === 'connected') return contacts.filter(c => c.status === 'connected' || c.status === 'dead')
    return contacts.filter(c => c.status === colId)
  }

  if (loading) return <div className="page page-with-nav"><div className="spinner" /></div>

  return (
    <div className={`page page-with-nav ${styles.page}`}>
      <h1 className={styles.title}>Kanban</h1>
      <DragDropContext onDragEnd={onDragEnd}>
        <div className={styles.board}>
          {COLUMNS.map(col => {
            const isLastCol = col.id === 'connected'
            let items = getColumnContacts(col.id)

            // For last column, filter by tab
            let displayItems = items
            if (isLastCol) {
              displayItems = items.filter(c => c.status === lastColTab)
            }

            return (
              <div key={col.id} className={styles.column}>
                <div className={styles.colHeader}>
                  <span className={styles.colLabel}>{col.label}</span>
                  <span className={styles.colCount}>{items.length}</span>
                </div>

                {/* Tab switcher for last column */}
                {isLastCol && (
                  <div className={styles.tabs}>
                    <button
                      className={lastColTab === 'connected' ? styles.tabActive : styles.tab}
                      onClick={() => setLastColTab('connected')}
                    >Connected</button>
                    <button
                      className={lastColTab === 'dead' ? styles.tabActive : styles.tab}
                      onClick={() => setLastColTab('dead')}
                    >Dead</button>
                  </div>
                )}

                <Droppable droppableId={isLastCol ? lastColTab : col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`${styles.dropzone} ${snapshot.isDraggingOver ? styles.dragOver : ''}`}
                    >
                      {displayItems.map((contact, index) => (
                        <Draggable key={contact.id} draggableId={contact.id} index={index}>
                          {(prov, snap) => (
                            <div
                              ref={prov.innerRef}
                              {...prov.draggableProps}
                              {...prov.dragHandleProps}
                              className={snap.isDragging ? styles.dragging : ''}
                            >
                              <ContactCard contact={contact} onUpdate={loadContacts} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {displayItems.length === 0 && (
                        <div className={styles.empty}>No contacts here</div>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </DragDropContext>
    </div>
  )
}
