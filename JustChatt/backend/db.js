const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Glitch keeps files in ".data" folder persistent across restarts
const dbPath = path.resolve(__dirname, '../.data/chat.sqlite');

const dir = path.dirname(dbPath);
if (!fs.existsSync(dir)){
    fs.mkdirSync(dir, { recursive: true });
}

const db = new sqlite3.Database(dbPath);

// PG Compatibility layer for SQLite
const query = (text, params = []) => {
    return new Promise((resolve, reject) => {
        // Convert PG parameters ($1, $2) to SQLite (?) and remove RETURNING clause if unsupported
        const sqliteText = text.replace(/\$\d+/g, '?').replace('RETURNING id', '');
        
        if (sqliteText.trim().toUpperCase().startsWith('SELECT')) {
            db.all(sqliteText, params, (err, rows) => {
                if (err) reject(err);
                else resolve({ rows, rowCount: rows.length });
            });
        } else {
            db.run(sqliteText, params, function(err) {
                if (err) reject(err);
                else {
                    resolve({ 
                        rows: [{ id: this.lastID }], 
                        rowCount: this.changes 
                    });
                }
            });
        }
    });
};

const initDb = async () => {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE,
                password_hash TEXT,
                public_key TEXT
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sender_id INTEGER,
                receiver_id INTEGER,
                encrypted_content TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (sender_id) REFERENCES users (id),
                FOREIGN KEY (receiver_id) REFERENCES users (id)
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS friend_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                requester_id INTEGER,
                receiver_id INTEGER,
                status TEXT DEFAULT 'pending',
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (requester_id) REFERENCES users (id),
                FOREIGN KEY (receiver_id) REFERENCES users (id),
                UNIQUE(requester_id, receiver_id)
            )`);
            resolve();
        });
    });
};

module.exports = {
    query,
    initDb
};
