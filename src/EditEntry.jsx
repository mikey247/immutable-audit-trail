import { useState, useEffect, useRef } from 'react'
import { useParams } from "react-router";
import { fetchEntryById, editEntry, checkUserEmailExists, authorizeUserEdit, validateAuditTrail } from './utils';

const EditEntry = () => {
    const { id } = useParams();

    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [loading, setLoading] = useState(false)
    const [changedBy, setChangedBy] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [emailError, setEmailError] = useState('')
    const [passwordError, setPasswordError] = useState('')
    const [authOk, setAuthOk] = useState(false)
    const [checkingEmail, setCheckingEmail] = useState(false)
    const [checkingAuth, setCheckingAuth] = useState(false)

    // metadata
    const [createdAt, setCreatedAt] = useState(null)
    const [updatedAt, setUpdatedAt] = useState(null)

    useEffect(() => {
        const loadEntries = async () => {
            try {
                setLoading(true)
                const data = await fetchEntryById(id)
                setTitle(data?.title || '')
                setDescription(data?.description || '')
                // pick common date fields if available
                setCreatedAt(data?.createdAt || data?.created || data?.created_at || null)
                setUpdatedAt(data?.updatedAt || data?.updated || data?.modified || data?.updated_at || null)
            } catch (err) {
                console.error('Failed to fetch entries', err)
            } finally {
                setLoading(false)
            }
        }

        loadEntries()
    }, [id])

    async function validateEmail() {
        setEmailError('')
        setAuthOk(false)
        if (!email) {
            setEmailError('Please enter an email.')
            return false
        }
        setCheckingEmail(true)
        try {
            const exists = await checkUserEmailExists(email)
            if (!exists) {
                setEmailError('No user found with that email.')
                return false
            }
            return true
        } catch (err) {
            console.error('validateEmail error', err)
            setEmailError('Error checking email.')
            return false
        } finally {
            setCheckingEmail(false)
        }
    }

    async function validatePassword() {
        setPasswordError('')
        setAuthOk(false)
        if (!password) {
            setPasswordError('Please enter a password.')
            return false
        }
        setCheckingAuth(true)
        try {
            const ok = await authorizeUserEdit(email, password)
            if (!ok) {
                setPasswordError('Incorrect password for this email.')
                return false
            }
            setAuthOk(true)
            return true
        } catch (err) {
            console.error('validatePassword error', err)
            setPasswordError('Error authorizing user.')
            return false
        } finally {
            setCheckingAuth(false)
        }
    }

    async function handleSubmit(e) {
        e.preventDefault()
        setEmailError('')
        setPasswordError('')

        const emailValid = await validateEmail()
        if (!emailValid) return

        const pwdValid = await validatePassword()
        if (!pwdValid) return

        if (!authOk) return

        // At this point user is authorized — proceed with submit behavior
        console.log('Authorized submit:', { title, description, changedBy, email, id })
        // TODO: call API to save the edit
        try {
            await editEntry({ title, description, changedBy, email, entryId: id })
            alert('Entry updated successfully.')
        } catch (err) {
            console.error('Failed to edit entry', err)
            alert('Failed to update entry.')
        }
    }

    const [history, setHistory] = useState([])
    const [historyVisible, setHistoryVisible] = useState(false)
    const [historyLoading, setHistoryLoading] = useState(false)

    // validation state for audit trail
    const [validationResult, setValidationResult] = useState(null)
    const [validationLoading, setValidationLoading] = useState(false)

    useEffect(() => {
        let mounted = true
        const loadHistory = async () => {
            setHistoryLoading(true)
            try {
                const data = await fetchEntryById(id)
                if (mounted) setHistory(data?.history || [])
                    console.log('Fetched history:', data?.history || [])
            } catch (err) {
                console.error('Failed to fetch history', err)
            } finally {
                if (mounted) setHistoryLoading(false)
            }
        }
        loadHistory()
        return () => { mounted = false }
    }, [id])

    // forward scrolls from the history container to the page when at its boundaries
    const historyRef = useRef(null)
    useEffect(() => {
        const el = historyRef.current
        if (!el) return

        let touchStartY = null

        const onWheel = (e) => {
            // only handle vertical scroll
            const dy = e.deltaY
            if (dy < 0 && el.scrollTop === 0) {
                // at top and scrolling up -> move the page
                document.documentElement.scrollBy({ top: dy, left: 0 })
                e.preventDefault()
            } else if (dy > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1) {
                // at bottom and scrolling down -> move the page
                document.documentElement.scrollBy({ top: dy, left: 0 })
                e.preventDefault()
            }
            // otherwise let the container scroll normally
        }

        const onTouchStart = (ev) => {
            if (ev.touches && ev.touches.length === 1) touchStartY = ev.touches[0].clientY
        }
        const onTouchMove = (ev) => {
            if (!touchStartY || !ev.touches || ev.touches.length !== 1) return
            const currentY = ev.touches[0].clientY
            const dy = touchStartY - currentY
            if (dy < 0 && el.scrollTop === 0) {
                window.scrollBy(0, dy)
                ev.preventDefault()
            } else if (dy > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1) {
                window.scrollBy(0, dy)
                ev.preventDefault()
            }
        }

        el.addEventListener('wheel', onWheel, { passive: false })
        el.addEventListener('touchstart', onTouchStart, { passive: true })
        el.addEventListener('touchmove', onTouchMove, { passive: false })

        return () => {
            el.removeEventListener('wheel', onWheel)
            el.removeEventListener('touchstart', onTouchStart)
            el.removeEventListener('touchmove', onTouchMove)
        }
    }, [historyVisible])

    // Run audit validation once on page load (or when `id` changes)
    useEffect(() => {
        let mounted = true
        const runValidation = async () => {
            if (!id) return
            setValidationResult(null)
            setValidationLoading(true)
            try {
                const data = await validateAuditTrail(id)
                console.log('Audit trail validation result:', data)
                if (mounted) setValidationResult(data)
            } catch (err) {
                console.error('Error validating audit trail', err)
                if (mounted) setValidationResult({ error: 'Validation failed' })
            } finally {
                if (mounted) setValidationLoading(false)
            }
        }
        runValidation()
        return () => { mounted = false }
    }, [id])

    // helper to format dates nicely
    const fmt = (d) => {
        try {
            if (!d) return '—'
            return new Date(d).toLocaleString()
        } catch {
            return String(d)
        }
    }

    return <div>
        {loading && <p>Loading…</p>}
        {!loading && !title && <p>Entry not found.</p>}
        {!loading && title &&
            <>
                <h1>Edit Entry</h1>

                <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
                    {/* main column */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <form onSubmit={handleSubmit} aria-label="Add audit entry">
                            <label style={{ display: 'block', textAlign: 'left', marginBottom: 6 }}>
                                Title
                                <input value={title} onChange={e => setTitle(e.target.value)} type='text' name="title-text" placeholder='Title' />
                            </label>

                            <label style={{ display: 'block', textAlign: 'left', marginBottom: 6 }}>
                                Entry
                                <textarea value={description} onChange={e => setDescription(e.target.value)} name="entry-text" />
                            </label>

                            <label className="form-label">
                                Changed by
                                <input className="auth-input" value={changedBy} onChange={e => setChangedBy(e.target.value)} type="text" name="changed-by" placeholder="Person who changed this" />
                            </label>

                            <label className="form-label">
                                Email
                                <input className="auth-input" value={email} onChange={e => { setEmail(e.target.value); setEmailError(''); setAuthOk(false) }} onBlur={validateEmail} type="email" name="changed-by-email" placeholder="user@example.com" />
                                {checkingEmail && <div className="input-hint">Checking email…</div>}
                                {emailError && <div className="input-error">{emailError}</div>}
                            </label>

                            <label className="form-label">
                                Password
                                <input className="auth-input" value={password} onChange={e => { setPassword(e.target.value); setPasswordError(''); setAuthOk(false) }} onBlur={validatePassword} type="password" name="changed-by-password" placeholder="Password" />
                                {checkingAuth && <div className="input-hint">Verifying password…</div>}
                                {passwordError && <div className="input-error">{passwordError}</div>}
                                {authOk && <div className="input-success">Credentials verified</div>}
                            </label>

                            <button type="submit" disabled={!authOk} aria-disabled={!authOk}>{authOk ? 'Submit' : 'Submit (disabled — verify credentials)'}</button>
                        </form>

                        <section style={{ marginTop: 24 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h2 style={{ margin: 0 }}>History</h2>
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => setHistoryVisible(v => !v)}
                                        aria-expanded={historyVisible}
                                        aria-label={historyVisible ? 'Hide history' : 'Show history'}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            padding: 6,
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <svg width="16" height="16" viewBox="0 0 24 24" style={{ transform: historyVisible ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 150ms ease' }} aria-hidden>
                                            <path d="M8 5v14l11-7z" fill="currentColor" />
                                        </svg>
                                    </button>
                                    {/* Validate button removed — validation result now appears in the sidebar */}
                                </div>
                            </div>

                            {historyVisible && (
                                <div className="history-container" style={{ marginTop: 12, position: 'relative' }}>
                                    {historyLoading && <div>Loading history…</div>}
                                    {!historyLoading && history.length === 0 && <div>No history available for this entry.</div>}
                                    {!historyLoading && history.length > 0 && (
                                        <ul>
                                            {history.map((h, idx) => {
                                                const when = h.changedAt || h.timestamp || h.date || h.when
                                                return (
                                                    <li key={idx}>
                                                        <div style={{ fontSize: 13, color: '#555' }}>
                                                            <strong>{h?.changed_by_name + " - " + h?.changed_by_email || 'Unknown'}</strong>
                                                            {when && <span> — <time dateTime={when}>{new Date(when).toLocaleString()}</time></span>}
                                                        </div>
                                                        {h.title && <div style={{ fontWeight: 600 }}>{h.title}</div>}
                                                        {h.description && <div style={{ whiteSpace: 'pre-wrap' }}>{h.description}</div>}
                                                        <p>{"Title: " + (h.new_title || '')} </p>
                                                        <p>{"Description: " + (h.new_description || '')} </p>
                                                        <p>{"Hash: " + (h.hash || '')}</p>
                                                    </li>
                                                )
                                            })}
                                        </ul>
                                    )}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* sidebar */}
                    <aside style={{ width: 320, flexShrink: 0 }}>
                        <div style={{ border: '1px solid #eee', padding: 12, borderRadius: 6, background: '#fafafa' }}>
                            <div style={{ fontWeight: 700, marginBottom: 8, color:"black" }}>Entry details</div>
                            <div style={{ fontSize: 13, color: '#555', marginBottom: 6 }}>
                                <div><strong>Created:</strong> {fmt(createdAt)}</div>
                                <div><strong>Last updated:</strong> {fmt(updatedAt)}</div>
                            </div>

                            <div style={{ height: 1, background: '#eee', margin: '8px 0' }} />

                            <div style={{ fontWeight: 700, marginBottom: 8, color:"black" }}>Audit result</div>
                            {validationLoading && <div>Validating audit trail…</div>}
                            {!validationLoading && validationResult && (
                                <div>
                                    {/* show a compact summary if available, else fallback to JSON */}
                                    {typeof validationResult === 'object' && validationResult !== null ? (
                                        // attempt to show a friendly summary if keys exist
                                        <div style={{ fontSize: 13, color: '#333' }}>
                                            {validationResult.valid !== undefined && <div><strong>Status:</strong> {validationResult.valid ? 'Valid' : 'Invalid'}</div>}
                                            {validationResult.error && <div style={{ color: 'crimson' }}><strong>Error:</strong> {validationResult.error}</div>}
                                            {/* full details */}
                                            <pre style={{ background: '#fff', padding: 8, borderRadius: 4, marginTop: 8, maxHeight: 160, overflow: 'auto' }}>
                                                {JSON.stringify(validationResult, null, 2)}
                                            </pre>
                                        </div>
                                    ) : (
                                        <pre style={{ background: '#fff', padding: 8, borderRadius: 4 }}>{String(validationResult)}</pre>
                                    )}
                                </div>
                            )}
                            {!validationLoading && !validationResult && (
                                <div style={{ color: '#777' }}>No audit validation available.</div>
                            )}
                        </div>
                    </aside>
                </div>
            </>
        }
    </div>;
}

export default EditEntry;