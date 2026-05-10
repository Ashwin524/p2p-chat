import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '../data');
const dbPath = process.env.DATABASE_PATH || path.join(dataDir, 'chat.db');

// Create data directory if it doesn't exist
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log('[DB] Created data directory');
}

// Create database connection with verbose mode
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_CREATE | sqlite3.OPEN_READWRITE, (err) => {
  if (err) {
    console.error('[DB] ERROR opening database:', err.message);
  } else {
    console.log('[DB] ✅ Connected to SQLite database at:', dbPath);
  }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON', (err) => {
  if (err) console.error('[DB] Error enabling foreign keys:', err);
  else console.log('[DB] ✅ Foreign keys enabled');
});

// Initialize tables if they don't exist
function initializeTables() {
  // Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      console.error('[DB] Error creating users table:', err.message);
    } else {
      console.log('[DB] ✅ Users table ready');
    }
  });

  // Rooms table
  db.run(`
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL,
      token TEXT UNIQUE NOT NULL,
      label TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('[DB] Error creating rooms table:', err.message);
    } else {
      console.log('[DB] ✅ Rooms table ready');
    }
  });
}

// Helper functions for database queries
const userQueries = {
  findByEmail: (email, callback) => {
    db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
      callback(err, row);
    });
  },
  findById: (id, callback) => {
    db.get('SELECT * FROM users WHERE id = ?', [id], (err, row) => {
      callback(err, row);
    });
  },
  create: (email, password, callback) => {
    db.run(
      'INSERT INTO users (email, password) VALUES (?, ?)',
      [email, password],
      function(err) {
        if (err) {
          console.error('[DB] Error inserting user:', err.message);
          callback(err, null);
        } else {
          callback(null, this.lastID);
        }
      }
    );
  },
};

const roomQueries = {
  findByToken: (token, callback) => {
    db.get('SELECT * FROM rooms WHERE token = ?', [token], (err, row) => {
      callback(err, row);
    });
  },
  findByOwner: (ownerId, callback) => {
    db.all(
      'SELECT * FROM rooms WHERE owner_id = ? ORDER BY created_at DESC',
      [ownerId],
      (err, rows) => {
        callback(err, rows);
      }
    );
  },
  create: (ownerId, token, label, callback) => {
    db.run(
      'INSERT INTO rooms (owner_id, token, label) VALUES (?, ?, ?)',
      [ownerId, token, label],
      function(err) {
        if (err) {
          console.error('[DB] Error inserting room:', err.message);
          callback(err, null);
        } else {
          callback(null, this.lastID);
        }
      }
    );
  },
  delete: (id, ownerId, callback) => {
    db.run(
      'DELETE FROM rooms WHERE id = ? AND owner_id = ?',
      [id, ownerId],
      function(err) {
        callback(err);
      }
    );
  },
};

// Initialize tables
initializeTables();

export default db;
export { userQueries, roomQueries };
