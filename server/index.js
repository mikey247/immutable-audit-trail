const express = require('express');
const sqlite3 = require("sqlite3").verbose()
const cors = require("cors")

const app = express();
const PORT = 3000;

// Built-in middleware
app.use(cors())
app.use(express.json()); // parse application/json
app.use(express.urlencoded({ extended: true })); // parse application/x-www-form-urlencoded

const crypto = require("crypto")

function makeHash(payload) {
  return crypto.createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex")
}


const db = new sqlite3.Database("./app.db")

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS entry_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL,
      title TEXT,
      description TEXT,
      timestamp TEXT NOT NULL, 
      new_title TEXT,
      new_description TEXT,
      changed_by_name TEXT,
      changed_by_email TEXT,
      changed_by_id TEXT,
      previous_hash TEXT,
      hash TEXT,
      FOREIGN KEY(entry_id) REFERENCES entries(id)
    )
  `)
})

app.get("/entries", (req, res) => {
  const sql = `
    SELECT
      e.id,
      e.title,
      e.description,
      e.created_at,
      e.updated_at,
      h.id            AS h_id,
      h.title         AS h_title,
      h.description   AS h_description,
      h.timestamp     AS h_timestamp,
      h.new_title     AS h_new_title,
      h.new_description AS h_new_description,
      h.changed_by_name,
      h.changed_by_email,
      h.changed_by_id,
      h.previous_hash,
      h.hash
    FROM entries e
    LEFT JOIN entry_history h ON e.id = h.entry_id
    ORDER BY e.id, h.id
  `

  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })

    const byId = {}

    rows.forEach(row => {
      if (!byId[row.id]) {
        byId[row.id] = {
          id: row.id,
          title: row.title,
          description: row.description,
          created_at: row.created_at,
          updated_at: row.updated_at,
          history: []
        }
      }

      if (row.h_id) {
        byId[row.id].history.push({
          title: row.h_title,
          description: row.h_description,
          timestamp: row.h_timestamp,
          new_title: row.h_new_title,
          new_description: row.h_new_description,
          changed_by: {
            name: row.changed_by_name,
            email: row.changed_by_email,
            id: row.changed_by_id
          },
          previousHash: row.previous_hash,
          hash: row.hash
        })
      }
    })

    res.json(Object.values(byId))
  })
})


// GET single entry
app.get("/entries/:id", (req, res) => {
  db.get("SELECT * FROM entries WHERE id = ?", [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message })
    if (!row) return res.status(404).json({ error: "Not found" })
    res.json(row)
  })
})

app.post("/entries", (req, res) => {
  const { title, description, changedBy } = req.body
  const now = new Date().toISOString()

  db.run(
    "INSERT INTO entries (title, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
    [title, description, now, now],
    function (err) {
      if (err) return res.status(500).json({ error: err.message })

      const entryId = this.lastID

      const historyPayload = {
        title: "Created",
        description: "Initial creation",
        timestamp: now,
        new_title: title,
        new_description: description,
        changed_by_name: changedBy?.name || null,
        changed_by_email: changedBy?.email || null,
        changed_by_id: changedBy?.id || null,
        previous_hash: null
      }

      const hash = makeHash(historyPayload)

      db.run(
        `INSERT INTO entry_history
         (entry_id, title, description, timestamp, new_title, new_description,
          changed_by_name, changed_by_email, changed_by_id, previous_hash, hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          entryId,
          historyPayload.title,
          historyPayload.description,
          historyPayload.timestamp,
          historyPayload.new_title,
          historyPayload.new_description,
          historyPayload.changed_by_name,
          historyPayload.changed_by_email,
          historyPayload.changed_by_id,
          historyPayload.previous_hash,
          hash
        ],
        err2 => {
          if (err2) return res.status(500).json({ error: err2.message })

            console.log({
            id: entryId,
            title,
            description,
            created_at: now,
            updated_at: now
          });

          res.status(201).json({
            id: entryId,
            title,
            description,
            created_at: now,
            updated_at: now
          })
        }
      )
    }
  )
})

app.put("/entries/:id", (req, res) => {
  const { title, description, changedBy } = req.body
  const now = new Date().toISOString()
  const entryId = req.params.id

  // get previous hash
  db.get(
    "SELECT hash FROM entry_history WHERE entry_id = ? ORDER BY id DESC LIMIT 1",
    [entryId],
    (err, lastHistory) => {
      if (err) return res.status(500).json({ error: err.message })

      const previousHash = lastHistory ? lastHistory.hash : null

      db.run(
        "UPDATE entries SET title = ?, description = ?, updated_at = ? WHERE id = ?",
        [title, description, now, entryId],
        function (err2) {
          if (err2) return res.status(500).json({ error: err2.message })
          if (this.changes === 0) {
            return res.status(404).json({ error: "Not found" })
          }

          const historyPayload = {
            title: "Edited",
            description: "Entry updated",
            timestamp: now,
            new_title: title,
            new_description: description,
            changed_by_name: changedBy?.name || null,
            changed_by_email: changedBy?.email || null,
            changed_by_id: changedBy?.id || null,
            previous_hash: previousHash
          }

          const hash = makeHash(historyPayload)

          db.run(
            `INSERT INTO entry_history
             (entry_id, title, description, timestamp, new_title, new_description,
              changed_by_name, changed_by_email, changed_by_id, previous_hash, hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              entryId,
              historyPayload.title,
              historyPayload.description,
              historyPayload.timestamp,
              historyPayload.new_title,
              historyPayload.new_description,
              historyPayload.changed_by_name,
              historyPayload.changed_by_email,
              historyPayload.changed_by_id,
              historyPayload.previous_hash,
              hash
            ],
            err3 => {
              if (err3) return res.status(500).json({ error: err3.message })

              res.json({
                id: entryId,
                title,
                description,
                updated_at: now
              })
            }
          )
        }
      )
    }
  )
})

app.get("/entries/:id/history", (req, res) => {
  db.all(
    "SELECT * FROM entry_history WHERE entry_id = ? ORDER BY id ASC",
    [req.params.id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message })
      res.json(rows)
    }
  )
})

app.get("/entries/:id/validate", (req, res) => {
  db.all(
    "SELECT * FROM entry_history WHERE entry_id = ? ORDER BY id ASC",
    [req.params.id],
    (err, history) => {
      if (err) return res.status(500).json({ error: err.message })
      if (history.length === 0) return res.json({ status: "No history", valid: true })

      let previousHash = null
      let isTampered = false
      let brokenAtId = null

      for (const record of history) {
        // Re-construct the payload exactly as it was when created
        const payloadToHash = {
          title: record.title,
          description: record.description,
          timestamp: record.timestamp,
          new_title: record.new_title,
          new_description: record.new_description,
          changed_by_name: record.changed_by_name,
          changed_by_email: record.changed_by_email,
          changed_by_id: record.changed_by_id,
          previous_hash: previousHash // The chain link
        }

        // Re-calculate hash
        const calculatedHash = makeHash(payloadToHash)

        // Compare with stored hash
        if (calculatedHash !== record.hash) {
            isTampered = true
            brokenAtId = record.id
            break
        }

        // Move the chain forward
        previousHash = record.hash
      }

      if (isTampered) {
          return res.status(409).json({
              valid: false,
              message: `INTEGRITY CHECK FAILED at History ID ${brokenAtId}. Data has been tampered with.`
          })
      }

      res.json({
          valid: true,
          message: "Crypto-chain verified. Audit trail is intact."
      })
    }
  )
})

// Health check
app.get('/', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Not Found' });
});

app.use((err, req, res) => {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});