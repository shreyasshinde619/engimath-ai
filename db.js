import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, 'engimath.db');
const db = new DatabaseSync(dbPath);

// Initialize database tables
db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    year TEXT DEFAULT '1st Year',
    branch TEXT DEFAULT 'General',
    is_verified INTEGER DEFAULT 0,
    otp_code TEXT,
    otp_expires_at INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS chat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    year TEXT DEFAULT '1st Year',
    language TEXT DEFAULT 'English',
    user_prompt TEXT NOT NULL,
    has_image INTEGER DEFAULT 0,
    ai_solution TEXT NOT NULL,
    spoken_summary TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export default db;
