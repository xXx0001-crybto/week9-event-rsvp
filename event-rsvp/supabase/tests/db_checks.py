"""Database checks for the Event RSVP schema, run against a real PostgreSQL.

These test the rules that must hold no matter what the browser sends: capacity,
one RSVP per person, server-side validation and private emails. They apply the SQL
files in supabase/migrations to a throwaway database, so they never touch your
Supabase project.

Usage (needs Python 3.10+ and `pip install "psycopg[binary]"`):
    docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=pw postgres:16
    PGHOST=localhost PGUSER=postgres PGPASSWORD=pw python supabase/tests/db_checks.py
    python supabase/tests/db_checks.py --first 2     # only Bolt's original two migrations

Exit code is 1 if any check fails.
"""

import argparse
import os
import threading
import time
from pathlib import Path

import psycopg

MIGRATIONS = sorted((Path(__file__).resolve().parent.parent / "migrations").glob("*.sql"))

parser = argparse.ArgumentParser()
parser.add_argument("--first", type=int, help="apply only the first N migrations")
args = parser.parse_args()
files = MIGRATIONS[: args.first] if args.first else MIGRATIONS


def connect(dbname, autocommit=True):
    return psycopg.connect(
        host=os.environ.get("PGHOST", "localhost"),
        port=int(os.environ.get("PGPORT", "5432")),
        user=os.environ.get("PGUSER", "postgres"),
        password=os.environ.get("PGPASSWORD"),
        dbname=dbname,
        autocommit=autocommit,
    )


admin = connect("postgres")
admin.execute("DROP DATABASE IF EXISTS rsvp_checks")
admin.execute("CREATE DATABASE rsvp_checks")
for role in ("anon", "authenticated"):  # Supabase creates these roles for you
    admin.execute(
        f"DO $$ BEGIN CREATE ROLE {role}; EXCEPTION WHEN duplicate_object THEN NULL; END $$"
    )
db = connect("rsvp_checks")
for f in files:
    db.execute(f.read_text())
print("applied:", ", ".join(f.name for f in files), "\n")

HAS_RPC = db.execute("SELECT to_regproc('submit_rsvp') IS NOT NULL").fetchone()[0]
results = []


def check(name, passed, detail=""):
    results.append(passed)
    print(f"[{'PASS' if passed else 'FAIL'}] {name}" + (f"  ({detail})" if detail else ""))


def new_event(capacity):
    return db.execute(
        "INSERT INTO events(title, starts_at, location, capacity) "
        "VALUES ('T', now() + interval '1 day', 'L', %s) RETURNING id",
        (capacity,),
    ).fetchone()[0]


def rsvp(c, event, name, email, status="yes"):
    """Submit an RSVP the way the app does: through submit_rsvp when it exists."""
    if HAS_RPC:
        c.execute("SELECT submit_rsvp(%s, %s, %s, %s)", (event, name, email, status))
    else:
        c.execute(
            "INSERT INTO rsvps(event_id, name, email, status) VALUES (%s, %s, %s, %s)",
            (event, name, email, status),
        )


def rejected(fn):
    try:
        fn()
        return False, ""
    except psycopg.Error as e:
        return True, str(e).splitlines()[0]


def yes_count(event):
    return db.execute(
        "SELECT count(*) FROM rsvps WHERE event_id=%s AND status='yes'", (event,)
    ).fetchone()[0]


# 1. Capacity is enforced
e = new_event(2)
rsvp(db, e, "A", "a@x.com")
rsvp(db, e, "B", "b@x.com")
ok, why = rejected(lambda: rsvp(db, e, "C", "c@x.com"))
check("third 'yes' on a capacity-2 event is rejected", ok and "Event full" in why, why)
rsvp(db, e, "C", "c@x.com", "no")
check("a 'no' RSVP is still accepted on a full event", True)

# 2. Same person twice (different letter case) must not take two seats
e = new_event(5)
rsvp(db, e, "Ann", "ann@x.com")
try:
    rsvp(db, e, "Ann", "ANN@x.com")
except psycopg.Error:
    pass
n = db.execute("SELECT count(*) FROM rsvps WHERE event_id=%s", (e,)).fetchone()[0]
check("one RSVP per person even if the email's letter case differs", n == 1, f"{n} rows")

# 3. Capacity cannot be lowered below attendance
e = new_event(5)
for i in range(3):
    rsvp(db, e, f"P{i}", f"p{i}@x.com")
ok, why = rejected(lambda: db.execute("UPDATE events SET capacity=1 WHERE id=%s", (e,)))
check("capacity cannot be lowered below the guests already attending", ok, why)

# 4. Race: two visitors take the last seat at the same moment
e = new_event(1)
outcome = {}
barrier = threading.Barrier(2)


def visitor(label):
    c = connect("rsvp_checks", autocommit=False)
    try:
        barrier.wait()
        rsvp(c, e, label, f"{label}@x.com")
        time.sleep(0.5)  # both transactions are in flight before either commits
        c.commit()
        outcome[label] = "ok"
    except psycopg.Error as err:
        c.rollback()
        outcome[label] = str(err).splitlines()[0]
    finally:
        c.close()


threads = [threading.Thread(target=visitor, args=(n,)) for n in ("v1", "v2")]
[t.start() for t in threads]
[t.join() for t in threads]
check("two simultaneous RSVPs for the last seat: only one is accepted",
      yes_count(e) == 1, f"{yes_count(e)} yes for capacity 1; {outcome}")

# 5. Server-side validation (the browser checks can be bypassed)
e = new_event(10)
for label, fn in [
    ("blank event title", lambda: db.execute(
        "INSERT INTO events(title, starts_at, location, capacity) VALUES ('   ', now(), 'L', 5)")),
    ("2,000,000-character title", lambda: db.execute(
        "INSERT INTO events(title, starts_at, location, capacity) VALUES (repeat('x', 2000000), now(), 'L', 5)")),
    ("blank guest name", lambda: rsvp(db, e, "   ", "ok@x.com", "no")),
    ("invalid guest email", lambda: rsvp(db, e, "Bob", "not-an-email", "no")),
]:
    ok, why = rejected(fn)
    check(f"database rejects: {label}", ok, why)

# 6. Roles: what an anonymous visitor can see
db.execute("SET ROLE anon")
ok, why = rejected(lambda: db.execute("SELECT email FROM rsvps").fetchall())
check("anonymous visitors cannot read guest emails", ok, why or "emails readable")
db.execute("RESET ROLE")

if HAS_RPC:
    db.execute("SET ROLE anon")
    cols = [d.name for d in db.execute("SELECT * FROM public_rsvps LIMIT 0").description]
    check("public guest list exposes no email column", "email" not in cols, f"columns: {cols}")
    e = new_event(1)
    db.execute("RESET ROLE")
    db.execute("SET ROLE anon")
    rsvp(db, e, "Zed", "zed@x.com")
    rsvp(db, e, "Zed Renamed", "ZED@x.com")  # same person, different case, on a full event
    att = db.execute("SELECT yes_count FROM event_attendance WHERE event_id=%s", (e,)).fetchone()[0]
    check("re-submitting your own RSVP on a full event updates it", att == 1, f"yes_count={att}")
    db.execute("RESET ROLE")
    names = [r[0] for r in db.execute("SELECT name FROM rsvps WHERE event_id=%s", (e,))]
    check("the update changed the name instead of adding a guest", names == ["Zed Renamed"], names)

print(f"\n{sum(results)}/{len(results)} checks passed")
raise SystemExit(0 if all(results) else 1)
