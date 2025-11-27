import { useEffect, useState } from 'react'
import { Link } from "react-router";
import { fetchEntries } from './utils';

const EntryList = () => {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)

    useEffect(() => { 
        const loadEntries = async () => {
            try {
                setLoading(true)

                const data = await fetchEntries()

                console.log("here", data);
                
                setEntries(data || [])
            } catch (err) {
                console.error('Failed to fetch entries', err)
            } finally {
                setLoading(false)
            }
        }

        loadEntries()
    }, [])
    
    return (
        <>
        <div>
        <h1>Immutable Audit Trail Test</h1>
        <p>This is a test application for demonstrating an immutable audit trail.</p>
        <hr />

        <h2>Entries</h2>
        {loading && <p>Loading…</p>}
        {!loading && entries.length === 0 && <p>No entries yet.</p>}
        <ul style={{ textAlign: 'left' }}>

          {entries.map((entry) => (
            <li key={entry.id || entry.title} style={{ marginBottom: 12 }}>
             <Link to={`/edit/${entry.id}`}> <strong>{entry.title}</strong></Link> 
              <div style={{ color: 'var(--muted)' }}>{entry.description}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Created: {entry.created_at}</div>
              {Array.isArray(entry.history) && entry.history.length > 0 && (
                <details>
                  <summary style={{ cursor: 'pointer' }}>History ({entry.history.length})</summary>
                  <ul>
                    {entry.history.map((h, i) => (
                      <li key={h.hash || i}>
                        <div style={{ fontSize: 13 }}><strong>{h.new_title}</strong> — {h.new_description}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>Changed: {h.timestamp} by {h.changed_by?.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>hash: {h.hash}</div>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              
            </li>
          ))}

        </ul>
      </div>
        </>
    )
}

export default EntryList