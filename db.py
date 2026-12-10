# db.py
# Saves dataset information (name, language, stats ...) in a SQLite database.
# The dataset files themselves are kept in the "uploads" folder.

import json
import os
import sqlite3
from datetime import date

# On Vercel only the /tmp folder is writable, so we keep data there
if os.environ.get("VERCEL"):
    DATA_DIR = "/tmp"
else:
    DATA_DIR = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(DATA_DIR, "linguavault.db")

CATEGORIES = ["Text corpus", "Parallel corpus", "Word list",
              "Annotated (POS / NER)", "Sentiment", "Other"]


def connect():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row   # lets us use row["name"]
    return conn


def create_table():
    conn = connect()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS datasets (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT,
            description TEXT,
            language    TEXT,
            category    TEXT,
            source      TEXT,
            tags        TEXT,
            filename    TEXT,
            file_format TEXT,
            text_column TEXT,
            stats       TEXT,
            downloads   INTEGER DEFAULT 0,
            uploaded_on TEXT
        )
    """)
    conn.commit()
    conn.close()


def to_dict(row):
    d = dict(row)
    d["stats"] = json.loads(d["stats"])  # stats are stored as JSON text
    d["tag_list"] = [t.strip() for t in d["tags"].split(",") if t.strip()]
    return d


def add_dataset(info, stats):
    conn = connect()
    cur = conn.execute(
        """INSERT INTO datasets (name, description, language, category, source,
                                 tags, filename, file_format, text_column, stats, uploaded_on)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (info["name"], info["description"], info["language"], info["category"],
         info["source"], info["tags"], info["filename"], info["file_format"],
         info["text_column"], json.dumps(stats, ensure_ascii=False), str(date.today())))
    conn.commit()
    new_id = cur.lastrowid
    conn.close()
    return new_id


def get_dataset(dataset_id):
    conn = connect()
    row = conn.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)).fetchone()
    conn.close()
    return to_dict(row) if row else None


def search(text="", language="", category=""):
    sql = "SELECT * FROM datasets WHERE 1=1"
    params = []
    if text:
        sql += " AND (name LIKE ? OR description LIKE ? OR tags LIKE ?)"
        params += [f"%{text}%"] * 3
    if language:
        sql += " AND language = ?"
        params.append(language)
    if category:
        sql += " AND category = ?"
        params.append(category)
    sql += " ORDER BY id DESC"

    conn = connect()
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [to_dict(r) for r in rows]


def all_languages():
    conn = connect()
    rows = conn.execute("SELECT DISTINCT language FROM datasets ORDER BY language").fetchall()
    conn.close()
    return [r["language"] for r in rows]


def add_download(dataset_id):
    conn = connect()
    conn.execute("UPDATE datasets SET downloads = downloads + 1 WHERE id = ?", (dataset_id,))
    conn.commit()
    conn.close()


def delete_dataset(dataset_id):
    conn = connect()
    conn.execute("DELETE FROM datasets WHERE id = ?", (dataset_id,))
    conn.commit()
    conn.close()
