//utils.js

// async function fetchEntries() {
//     try {
//        return fetch("/src/store.json")
//         .then(response => response.json())
//         .then(data => data)
//     } catch (err) {
//       console.error('Failed to fetch entries', err)
//     }
// }

// async function fetchEntryById(id) {
//     try {
//        return fetch(`/src/store.json`)
//         .then(response => response.json())
//         .then(data => data.find(entry => entry.id === id))
//     } catch (err) {
//       console.error('Failed to fetch entry', err)
//     }
// }

async function checkUserEmailExists(email) {
    try {
       return fetch(`/src/user.json`)
        .then(response => response.json())
        .then(data => data.some(user => user.email === email))
    } catch (err) {
      console.error('Failed to check user email', err)
    }
}

async function authorizeUserEdit(email, password) {
    try {
       return fetch(`/src/user.json`)
        .then(response => response.json())
        .then(data => {
            const user = data.find(user => user.email === email);
            return user && user.password === password;
        })
    } catch (err) {
      console.error('Failed to authorize user edit', err)
    }
}

// utils.js
const API_BASE = "http://localhost:3000"

async function fetchEntries() {
  try {
    const res = await fetch(`${API_BASE}/entries`)
    if (!res.ok) throw new Error("Failed to fetch entries")
    const data = await res.json()
    return data            // array of entries
  } catch (err) {
    console.error("Failed to fetch entries", err)
    return []
  }
}

async function fetchEntryById(id) {
  try {
    const res = await fetch(`${API_BASE}/entries/${id}`)
    if (!res.ok) throw new Error("Failed to fetch entry")
    const data = await res.json()
    const history = await getEntryHistoryById(id)
    data.history = history
    return data
  } catch (err) {
    console.error("Failed to fetch entry", err)
    return null
  }
}

async function getEntryHistoryById(id) {
  try {
    const res = await fetch(`${API_BASE}/entries/${id}/history`)
    if (!res.ok) throw new Error("Failed to fetch entry history")
    const data = await res.json()
    return data            // array of history objects
  } catch (err) {
    console.error("Failed to fetch entry history", err)
    return []
  }
}

async function editEntry({ title, description, changedBy, email, entryId }) {
  try {
    const res = await fetch(`${API_BASE}/entries/${entryId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        title,
        description,
        changedBy: {
          name: changedBy,
          email
        }
      })
    })

    if (!res.ok) throw new Error("Failed to edit entry")

    const data = await res.json()
    return data            // updated entry from server
  } catch (err) {
    console.error("Failed to edit entry", err)
    throw err
  }
}

async function validateAuditTrail(entryId) {
    console.log("__-", entryId);
    
    try {
        const res = await fetch(`${API_BASE}/entries/${entryId}/validate`)
        if (!res.ok) throw new Error("Failed to validate audit trail")
        const data = await res.json()
        console.log("Validation result:", data);
        return data
    } catch (err) {
        console.error("Failed to validate audit trail", err)
        return { valid: false, message: "Failed to validate audit trail" }
    }
}

export { fetchEntries, fetchEntryById, checkUserEmailExists, authorizeUserEdit, editEntry, validateAuditTrail };