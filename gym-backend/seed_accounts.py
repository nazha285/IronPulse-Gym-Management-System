from auth import hash_password
from db import get_connection

PASSWORD = "Password123"  # demo only


def main():
    conn = get_connection()
    pw = hash_password(PASSWORD)
    with conn.cursor() as cur:
        cur.execute("SELECT Gym_ID FROM GYM")
        for g in cur.fetchall():
            cur.execute(
                "INSERT IGNORE INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Gym_ID) VALUES (%s, %s, 'manager', 'active', %s)",
                (f"manager{g['Gym_ID']}@gym.com", pw, g["Gym_ID"]),
            )
        cur.execute("SELECT Trainer_ID, First_Name, Last_Name FROM TRAINER")
        for t in cur.fetchall():
            email = f"{t['First_Name']}.{t['Last_Name']}@gym.com".lower()
            cur.execute(
                "INSERT IGNORE INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Trainer_ID) VALUES (%s, %s, 'trainer', 'active', %s)",
                (email, pw, t["Trainer_ID"]),
            )
        cur.execute("SELECT Member_ID, Email FROM MEMBER")
        for m in cur.fetchall():
            cur.execute(
                "INSERT IGNORE INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Member_ID) VALUES (%s, %s, 'member', 'active', %s)",
                (m["Email"].lower(), pw, m["Member_ID"]),
            )
    conn.close()
    print("Done. Demo logins created (password: Password123).")


if __name__ == "__main__":
    main()