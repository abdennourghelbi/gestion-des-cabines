import sqlite3
import os

db_path = 'db.sqlite3'
if not os.path.exists(db_path):
    print("db.sqlite3 not found!")
else:
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM django_migrations WHERE app='finance' AND name='0002_initial'")
    conn.commit()
    print("Deleted finance 0002")
    conn.close()
