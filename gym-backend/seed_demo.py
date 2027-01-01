"""
Fill the IronPulse database with realistic demo activity so every dashboard has life.

What it adds (all relative to TODAY, so run it shortly before your presentation):
  * ~90 extra members with login accounts (password Password123, emails @ironpulse.demo)
  * extra trainers, shifts, rooms, equipment, membership and training plans
  * payments for the last months, 30 days of room visits (with reward points),
    people inside right now, upcoming classes and personal sessions, trainer ratings,
    reward discounts, and a story for the demo member John Doe (490 points, one check-in from a reward)

Usage (from the gym-backend folder, with the virtual environment active):
    python seed_demo.py            first time
    python seed_demo.py --reset    wipe the demo data and recent activity, then load it again fresh

--reset removes: the demo members/trainers, ALL bookings, ratings, reward points and discounts,
visits from the last 45 days, payments added after the original sample data, and assignments
added after the original sample data. The original sample rows are kept.
Everything runs in one transaction: if anything fails, nothing is changed.
"""
import calendar
import random
import sys
import uuid
from datetime import date, datetime, timedelta

from auth import hash_password
from db import get_connection

DEMO_EMAIL = "%@ironpulse.demo"
DEMO_PHONE = "555-77%"
PASSWORD = "Password123"
rnd = random.Random(2026)

FEMALE = ["Layla", "Nadine", "Rita", "Carla", "Yasmine", "Dana", "Hala", "Lara", "Rana", "Tala", "Joelle", "Mireille",
          "Cynthia", "Serena", "Zeina", "Ghada", "Rim", "Sandra", "Celine", "Aya", "Dalia", "Karen", "Perla", "Salma",
          "Jana", "Reem", "Tamara", "Nadia", "Lea", "Sarah", "Hiba", "Rose", "Mariam", "Christelle", "Hanine", "Racha"]
MALE = ["Karl", "Georges", "Ali", "Hadi", "Rami", "Fadi", "Nabil", "Sami", "Walid", "Jad", "Rayan", "Elias", "Charbel",
        "Marwan", "Tony", "Ziad", "Wael", "Bilal", "Majd", "Ahmad", "Hassan", "Samer", "Ramzi", "Pierre", "Michel",
        "Antoine", "Joseph", "Daniel", "Mazen", "Nadim", "Hussein", "Jihad", "Khaled", "Habib", "Imad", "Anthony"]
LAST = ["Khoury", "Nassar", "Saleh", "Aoun", "Mansour", "Fares", "Hage", "Daher", "Sleiman", "Abboud", "Chahine", "Karam",
        "Azar", "Gemayel", "Rizk", "Najjar", "Tannous", "Yammine", "Bitar", "Farah", "Zein", "Youssef", "Hamdan",
        "Barakat", "Jaber", "Kassem", "Moussa", "Sabbagh", "Said", "Tabet", "Hobeika", "Matar", "Nehme", "Sfeir"]
KNOWN_GENDER = {"John": "Male", "Jane": "Female", "Sam": "Male", "Emma": "Female", "Noah": "Male", "Olivia": "Female",
                "Liam": "Male", "Ava": "Female", "Ethan": "Male", "Mia": "Female", "Lucas": "Male", "Sophia": "Female",
                "Mason": "Male", "Isabella": "Female", "Logan": "Male", "Amelia": "Female", "James": "Male",
                "Harper": "Female", "Benjamin": "Male", "Evelyn": "Female", "Elijah": "Male", "Abigail": "Female",
                "Henry": "Male", "Ella": "Female", "Alexander": "Male"}
FEEDBACK = ["Great energy and very clear explanations.", "Pushes me just enough. Love the plan!",
            "Always on time and well prepared.", "Helped me fix my form. No more back pain.",
            "Motivating and patient with beginners.", "Sessions are fun and challenging.", "Very professional coach."]
HOUR_WEIGHTS = {7: .9, 8: 1.2, 9: 1.0, 10: .7, 11: .5, 12: .9, 13: 1.0, 14: .6, 15: .5, 16: .8, 17: 1.4, 18: 1.7, 19: 1.5, 20: .8}


def add_months(d, n):
    y, m = divmod(d.month - 1 + n, 12)
    y += d.year
    m += 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def wchoice(items):
    """items: list of (value, weight)"""
    total = sum(w for _, w in items)
    x = rnd.uniform(0, total)
    for v, w in items:
        x -= w
        if x <= 0:
            return v
    return items[-1][0]


class Seeder:
    def __init__(self, conn):
        self.conn = conn
        self.cur = conn.cursor()
        self.today = date.today()
        self.now = datetime.now()
        self.pw_hash = hash_password(PASSWORD)

    # ---------------------------------------------------------------- helpers
    def one(self, sql, params=()):
        self.cur.execute(sql, params)
        return self.cur.fetchone()

    def all(self, sql, params=()):
        self.cur.execute(sql, params)
        return self.cur.fetchall()

    def run(self, sql, params=()):
        self.cur.execute(sql, params)
        return self.cur.lastrowid

    def many(self, sql, rows):
        if rows:
            self.cur.executemany(sql, rows)

    def get_or_create(self, table, id_col, where, extra):
        cols = " AND ".join(f"{k}=%s" for k in where)
        row = self.one(f"SELECT {id_col} AS id FROM {table} WHERE {cols}", tuple(where.values()))
        if row:
            return row["id"]
        data = {**where, **extra}
        names = ", ".join(data)
        marks = ", ".join(["%s"] * len(data))
        return self.run(f"INSERT INTO {table} ({names}) VALUES ({marks})", tuple(data.values()))

    # ---------------------------------------------------------------- reset
    def reset(self):
        print("Removing earlier demo data...")
        cutoff = self.today - timedelta(days=45)
        self.run("DELETE FROM MEMBER_DISCOUNT")
        self.run("DELETE FROM MEMBER_REWARD")
        self.run("DELETE FROM TRAINER_RATING")
        self.run("DELETE FROM TRAINING_BOOKING")
        self.run("DELETE FROM ROOM_MEMBER WHERE Access_DateTime >= %s OR Member_ID IN (SELECT Member_ID FROM MEMBER WHERE Email LIKE %s)", (cutoff, DEMO_EMAIL))
        self.run("DELETE FROM TRAINER_MEMBER WHERE Assignment_ID > 6 OR Member_ID IN (SELECT Member_ID FROM MEMBER WHERE Email LIKE %s) "
                 "OR Trainer_ID IN (SELECT Trainer_ID FROM TRAINER WHERE Phone_Number LIKE %s)", (DEMO_EMAIL, DEMO_PHONE))
        self.run("DELETE FROM PAYMENT WHERE Payment_ID > 30")
        self.run("DELETE FROM MEMBER WHERE Email LIKE %s", (DEMO_EMAIL,))
        self.run("DELETE FROM TRAINER WHERE Phone_Number LIKE %s", (DEMO_PHONE,))
        self.run("DELETE FROM TRAINER_SHIFT WHERE Trainer_ID <> Shift_ID OR Shift_ID > 6")
        self.run("DELETE FROM SHIFT WHERE Shift_ID > 6")

    # ---------------------------------------------------------------- structure
    def structure(self):
        print("Adding plans, rooms, equipment, shifts and trainers...")
        # a visit left open since the sample data was created would still count as "inside"
        self.run("UPDATE ROOM_MEMBER SET Exit_DateTime = DATE_ADD(Access_DateTime, INTERVAL 3 HOUR) "
                 "WHERE Exit_DateTime IS NULL AND Access_DateTime < DATE_SUB(NOW(), INTERVAL 12 HOUR)")
        for gym, methods in ((1, (1, 2, 3)), (2, (1, 2, 3))):
            for mth in methods:
                self.run("INSERT IGNORE INTO GYM_PAYMENT_METHOD (Gym_ID, Payment_Method_ID) VALUES (%s, %s)", (gym, mth))
        self.plans = {1: {}, 2: {}}
        self.plans[1]["annual"] = 1
        self.plans[1]["monthly"] = 2
        self.plans[1]["quarter"] = self.get_or_create("MEMBERSHIP_PLAN", "Membership_Plan_ID", {"Gym_ID": 1, "Plan_Name": "Quarterly Plus"}, {"Duration_Months": 3, "Price": 150.00})
        self.plans[1]["half"] = self.get_or_create("MEMBERSHIP_PLAN", "Membership_Plan_ID", {"Gym_ID": 1, "Plan_Name": "Half-Year Saver"}, {"Duration_Months": 6, "Price": 280.00})
        self.plans[2]["half"] = 3
        self.plans[2]["monthly"] = self.get_or_create("MEMBERSHIP_PLAN", "Membership_Plan_ID", {"Gym_ID": 2, "Plan_Name": "Monthly Flex"}, {"Duration_Months": 1, "Price": 55.00})
        self.training = {1: [1,
                             self.get_or_create("TRAINING_PLAN", "Training_Plan_ID", {"Gym_ID": 1, "Plan_Name": "Strength Foundations"}, {"Price": 120.00, "Description": "Progressive barbell and machine program"}),
                             self.get_or_create("TRAINING_PLAN", "Training_Plan_ID", {"Gym_ID": 1, "Plan_Name": "Yoga and Mobility"}, {"Price": 90.00, "Description": "Flexibility, balance and recovery sessions"})],
                         2: [2]}
        # rooms and equipment (gym 1)
        rooms = {}
        for name, cap in (("Boxing and Combat Zone", 14), ("Yoga and Pilates Studio", 20)):
            rooms[name] = self.get_or_create("ROOM", "Room_ID", {"Gym_ID": 1, "Room_Name": name}, {"Capacity": cap})
        by_name = {r["Room_Name"]: r["Room_ID"] for r in self.all("SELECT Room_ID, Room_Name FROM ROOM WHERE Gym_ID = 1")}
        equipment = [("Leg Press", "Strength", "Main Weight Room", "Operational"), ("Smith Machine", "Strength", "Main Weight Room", "Operational"),
                     ("Lat Pulldown", "Strength", "Main Weight Room", "Under Repair"), ("Stair Climber", "Cardio", "Cardio Studio", "Operational"),
                     ("Air Bike", "Cardio", "Cardio Studio", "Operational"), ("Plyo Boxes", "Functional", "Functional Training Studio", "Operational"),
                     ("TRX Suspension Kit", "Functional", "Functional Training Studio", "Operational"), ("Spin Bike C3", "Cardio", "Cycling Room", "Operational"),
                     ("Heavy Bags", "Combat", "Boxing and Combat Zone", "Operational"), ("Speed Bags", "Combat", "Boxing and Combat Zone", "Operational"),
                     ("Reformer Machines", "Recovery", "Yoga and Pilates Studio", "Operational"), ("Pilates Balls", "Recovery", "Yoga and Pilates Studio", "Operational")]
        for nm, cat, room, status in equipment:
            if room in by_name:
                self.get_or_create("EQUIPMENT", "Equipment_ID", {"Room_ID": by_name[room], "Equipment_Name": nm}, {"Category": cat, "Maintenance_Status": status})
        # gym rooms with visit weights
        self.rooms = {1: [], 2: []}
        weights = {"Main Weight Room": 28, "Cardio Studio": 28, "Functional Training Studio": 14, "Cycling Room": 12,
                   "Boxing and Combat Zone": 8, "Yoga and Pilates Studio": 10}
        for r in self.all("SELECT Room_ID, Room_Name, Capacity, Gym_ID FROM ROOM"):
            self.rooms[r["Gym_ID"]].append((r, weights.get(r["Room_Name"], 10)))
        # shifts
        sh = {}
        for key, day, a, b in (("sun", "Sunday", "09:00:00", "17:00:00"), ("mon_pm", "Monday", "16:00:00", "22:00:00"),
                               ("wed_am", "Wednesday", "07:00:00", "15:00:00"), ("fri_pm", "Friday", "16:00:00", "22:00:00"),
                               ("tue_pm", "Tuesday", "15:00:00", "22:00:00")):
            sh[key] = self.get_or_create("SHIFT", "Shift_ID", {"Day_Of_Week": day, "Start_Time": a, "End_Time": b}, {})
        base = {"mon": 1, "tue": 3, "thu": 4, "fri": 5, "sat": 6}
        # trainers
        self.trainers = {}
        for i, (first, last, spec) in enumerate((("Sara", "Mansour", "HIIT and Cardio"), ("Tarek", "Aoun", "Boxing"),
                                                  ("Nour", "Khoury", "Yoga and Mobility"), ("Rami", "Fares", "Powerlifting"))):
            phone = f"555-77{i + 1:02d}"
            tid = self.get_or_create("TRAINER", "Trainer_ID", {"Phone_Number": phone}, {"First_Name": first, "Last_Name": last, "Specialization": spec, "Gym_ID": 1})
            self.trainers[first] = tid
            self.run("INSERT IGNORE INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Trainer_ID) VALUES (%s, %s, 'trainer', 'active', %s)",
                     (f"{first}.{last}@gym.com".lower(), self.pw_hash, tid))
        t = self.trainers
        links = {1: [base["mon"], sh["wed_am"], base["fri"]], 3: [base["tue"], sh["wed_am"], base["sat"], base["thu"]],
                 4: [base["thu"], sh["mon_pm"], sh["fri_pm"]],
                 t["Sara"]: [base["mon"], base["tue"], base["thu"], sh["sun"]],
                 t["Tarek"]: [sh["mon_pm"], sh["tue_pm"], base["thu"], base["sat"]],
                 t["Nour"]: [sh["wed_am"], base["fri"], sh["sun"]],
                 t["Rami"]: [sh["tue_pm"], sh["fri_pm"], base["sat"]]}
        for tid, shifts in links.items():
            for sid in shifts:
                self.run("INSERT IGNORE INTO TRAINER_SHIFT (Trainer_ID, Shift_ID) VALUES (%s, %s)", (tid, sid))

    # ---------------------------------------------------------------- members
    def members(self):
        print("Signing up demo members...")
        for first, gender in KNOWN_GENDER.items():
            self.run("UPDATE MEMBER SET Gender = %s WHERE First_Name = %s AND Gender IS NULL", (gender, first))
        prices = {r["Membership_Plan_ID"]: (r["Duration_Months"], float(r["Price"])) for r in self.all("SELECT * FROM MEMBERSHIP_PLAN")}
        tprices = {r["Training_Plan_ID"]: float(r["Price"]) for r in self.all("SELECT * FROM TRAINING_PLAN")}
        pairs = [(f, "Female") for f in FEMALE] + [(f, "Male") for f in MALE]
        rnd.shuffle(pairs)
        lasts = LAST[:]
        used = set()
        payments = []
        self.vets = []
        plan_mix = {1: [("annual", 25), ("monthly", 35), ("quarter", 20), ("half", 20)], 2: [("half", 60), ("monthly", 40)]}
        counts = {1: 80, 2: 12}
        idx = 0
        for gym, n in counts.items():
            for k in range(n):
                first, gender = pairs[idx % len(pairs)]
                last = lasts[(idx * 7 + k) % len(lasts)]
                idx += 1
                email = f"{first}.{last}@ironpulse.demo".lower()
                while email in used:
                    last = lasts[rnd.randrange(len(lasts))]
                    email = f"{first}.{last}{rnd.randint(2, 99)}@ironpulse.demo".lower()
                used.add(email)
                vet = gym == 1 and len(self.vets) < 15 and k % 5 == 0
                key = "annual" if vet else wchoice(plan_mix[gym])
                plan_id = self.plans[gym][key]
                months, price = prices[plan_id]
                has_training = vet or (gym == 1 and rnd.random() < 0.45) or (gym == 2 and rnd.random() < 0.4)
                training_id = None
                if has_training:
                    training_id = rnd.choice(self.training[gym])
                if vet:
                    end = self.today + timedelta(days=rnd.randint(60, 120))
                else:
                    status = wchoice([("active", 82), ("expiring", 9), ("expired", 9)])
                    if status == "active":
                        end = self.today + timedelta(days=rnd.randint(9, max(10, min(330, months * 30 - 3))))
                    elif status == "expiring":
                        end = self.today + timedelta(days=rnd.randint(0, 7))
                    else:
                        end = self.today - timedelta(days=rnd.randint(2, 60))
                start = add_months(end, -months)
                if start > self.today:
                    start = self.today - timedelta(days=1)
                method = rnd.choice((1, 2, 3))
                mid = self.run(
                    "INSERT INTO MEMBER (First_Name, Last_Name, Email, Phone_Number, Membership_Start_Date, Gym_ID, Membership_Plan_ID, "
                    "Training_Plan_ID, Payment_Method_ID, Gender, Membership_End_Date, QR_Token) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    (first, last, email, f"555-{9200 + idx}", start, gym, plan_id, training_id, method, gender, end, str(uuid.uuid4())))
                self.run("INSERT INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Member_ID) VALUES (%s, %s, 'member', 'active', %s)", (email, self.pw_hash, mid))
                self.run("INSERT INTO MEMBER_GOAL (Member_ID, Weekly_Visit_Target) VALUES (%s, %s)", (mid, rnd.choice((2, 3, 3, 4, 5))))
                amount = price + (tprices[training_id] if training_id else 0)
                payments.append((amount, start, mid, gym, method))
                if vet:
                    self.vets.append({"id": mid, "start": start, "gym": gym})
                # earlier renewals
                if rnd.random() < 0.6:
                    for r in range(1, 5):
                        d = add_months(start, -r * months)
                        if d < self.today - timedelta(days=270):
                            break
                        payments.append((amount, d, mid, gym, method))
        self.many("INSERT INTO PAYMENT (Amount, Payment_Date, Member_ID, Gym_ID, Payment_Method_ID) VALUES (%s, %s, %s, %s, %s)", payments)
        print(f"  {sum(counts.values())} members, {len(payments)} payments")

    # ---------------------------------------------------------------- assignments and ratings
    def assignments(self):
        print("Assigning trainers and adding ratings...")
        t = self.trainers
        order = [("Maya", 3), ("Omar", 4), ("Sara", t["Sara"]), ("Tarek", t["Tarek"]), ("Rami", t["Rami"])]
        vets = self.vets[:]
        today = self.today
        windows = [(today - timedelta(days=230), today - timedelta(days=180)), (today - timedelta(days=170), today - timedelta(days=120)),
                   (today - timedelta(days=60), None)]
        self.clients = {}
        ratings = []
        for name, tid in order:
            for w, (a, b) in enumerate(windows):
                if not vets:
                    break
                m = vets.pop(0)
                start = max(a, m["start"] + timedelta(days=3))
                self.run("INSERT INTO TRAINER_MEMBER (Trainer_ID, Member_ID, Start_Date, End_Date) VALUES (%s, %s, %s, %s)", (tid, m["id"], start, b))
                if b is None:
                    self.clients[tid] = m["id"]
                ratings.append((m["id"], tid, wchoice([(5, 55), (4, 35), (3, 10)]), rnd.choice(FEEDBACK), self.now - timedelta(days=rnd.randint(2, 100))))
        self.clients[1] = 1  # John with Alice (original sample assignment)
        self.many("INSERT INTO TRAINER_RATING (Member_ID, Trainer_ID, Rating, Feedback, Created_At) VALUES (%s, %s, %s, %s, %s)", ratings)
        # Alice: ratings from members who trained with her in the booking history (see bookings())
        self.alice_raters = []

    # ---------------------------------------------------------------- visits and points
    def visits(self):
        print("Recording 30 days of visits and reward points...")
        today, now = self.today, self.now
        people = self.all("SELECT Member_ID, Gym_ID, Membership_Start_Date AS s, Membership_End_Date AS e FROM MEMBER")
        lapsed = {4, 10, 14}
        candidates = [p["Member_ID"] for p in people if p["Member_ID"] > 25 and p["Gym_ID"] == 1
                      and p["s"] <= today - timedelta(days=20) and p["e"] >= today + timedelta(days=8)]
        lapsed.update(rnd.sample(candidates, min(6, len(candidates))))
        freq = {}
        for p in people:
            freq[p["Member_ID"]] = wchoice([(0.65, 15), (0.42, 45), (0.2, 40)])
        freq[1] = 0.45
        visit_rows, reward_rows, open_by_room = [], [], {}
        today_seen = set()
        points = {}
        capacity = {r["Room_ID"]: r["Capacity"] for g in self.rooms.values() for r, _ in g}
        for offset in range(29, -1, -1):
            day = today - timedelta(days=offset)
            dow = 1.0 if day.weekday() < 5 else (0.8 if day.weekday() == 5 else 0.55)
            growth = 0.85 + (0.35 * (6 - offset) / 6 if offset <= 6 else 0.0)
            for p in people:
                mid = p["Member_ID"]
                if p["s"] and day < p["s"]:
                    continue
                if p["e"] and day > p["e"]:
                    continue
                if mid in lapsed and offset < 16:
                    continue
                forced = mid == 1 and 1 <= offset <= 5
                if mid == 1 and offset == 0:
                    continue
                prob = min(0.92, freq[mid] * dow * growth)
                if not forced and rnd.random() > prob:
                    continue
                n_visits = 2 if rnd.random() < 0.12 else 1
                clock = None
                for v in range(n_visits):
                    hour = wchoice([(h, w) for h, w in HOUR_WEIGHTS.items()])
                    start = datetime(day.year, day.month, day.day, hour, rnd.randint(0, 55))
                    if clock and start < clock + timedelta(minutes=20):
                        start = clock + timedelta(minutes=20)
                    if start.hour > 20:
                        break
                    end = start + timedelta(minutes=rnd.randint(40, 95))
                    if offset == 0 and start > now - timedelta(minutes=10):
                        break
                    room = wchoice([(r["Room_ID"], w) for r, w in self.rooms[p["Gym_ID"]]])
                    exit_dt = end
                    if offset == 0 and end > now:
                        if open_by_room.get(room, 0) < capacity[room] - 1:
                            exit_dt = None
                            open_by_room[room] = open_by_room.get(room, 0) + 1
                        else:
                            exit_dt = max(start + timedelta(minutes=5), now - timedelta(minutes=1))
                        clock = now + timedelta(days=1)
                    else:
                        clock = end
                    visit_rows.append((room, mid, start, exit_dt))
                    if offset == 0:
                        today_seen.add(mid)
                    if v == 0:
                        reward_rows.append((mid, 10, "Gym visit", start))
                        points[mid] = points.get(mid, 0) + 10
                    if exit_dt is None:
                        break
        # make sure the "people inside now" panels are not empty while the gym is open
        if 7 <= now.hour <= 20:
            inside = sum(open_by_room.values())
            eligible = [p for p in people if p["Gym_ID"] == 1 and p["Member_ID"] not in today_seen and p["Member_ID"] not in lapsed
                        and p["Member_ID"] != 1 and p["s"] <= today and p["e"] >= today]
            rnd.shuffle(eligible)
            opening = datetime(today.year, today.month, today.day, 7, 0)
            while inside < 9 and eligible:
                p = eligible.pop()
                start = max(opening, now - timedelta(minutes=rnd.randint(8, 70)))
                if start >= now:
                    break
                room = wchoice([(r["Room_ID"], w) for r, w in self.rooms[1]])
                if open_by_room.get(room, 0) >= capacity[room] - 1:
                    continue
                open_by_room[room] = open_by_room.get(room, 0) + 1
                inside += 1
                visit_rows.append((room, p["Member_ID"], start, None))
                reward_rows.append((p["Member_ID"], 10, "Gym visit", start))
                points[p["Member_ID"]] = points.get(p["Member_ID"], 0) + 10
        self.many("INSERT INTO ROOM_MEMBER (Room_ID, Member_ID, Access_DateTime, Exit_DateTime) VALUES (%s, %s, %s, %s)", visit_rows)
        print(f"  {len(visit_rows)} visits, {sum(1 for v in visit_rows if v[3] is None)} people inside right now")
        # John's story: 490 points, one visit away from a reward
        extra = []
        john = points.get(1, 0)
        if john < 490:
            extra.append((1, 490 - john, "Challenge bonus", now - timedelta(days=3)))
        elif john > 490:
            extra.append((1, 490 - john, "Points adjustment", now - timedelta(days=3)))
        # a few members with bonus points and discounts
        pool = [p["Member_ID"] for p in people if p["Member_ID"] not in (1, 2, 3) and (not p["e"] or p["e"] >= today)]
        rnd.shuffle(pool)
        redeemed = pool[:7]
        bonus_only = pool[7:17]
        self.payment_ids = {r["Member_ID"]: r["pid"] for r in self.all("SELECT Member_ID, MAX(Payment_ID) AS pid FROM PAYMENT GROUP BY Member_ID")}
        for i, mid in enumerate(redeemed):
            cur_pts = points.get(mid, 0)
            bonus = max(0, 540 - cur_pts) + rnd.randint(10, 80)
            extra.append((mid, bonus, "Challenge bonus", now - timedelta(days=rnd.randint(6, 25))))
            extra.append((mid, -500, "Redeemed 10% membership discount", now - timedelta(days=rnd.randint(1, 5))))
            applied = i >= 3
            self.run("INSERT INTO MEMBER_DISCOUNT (Member_ID, Discount_Percent, Status, Applied_Payment_ID) VALUES (%s, 10.00, %s, %s)",
                     (mid, "Applied" if applied else "Available", self.payment_ids.get(mid) if applied else None))
        for mid in bonus_only:
            cur_pts = points.get(mid, 0)
            extra.append((mid, rnd.randint(20, max(21, 460 - cur_pts)) if cur_pts < 440 else 10, "Challenge bonus", now - timedelta(days=rnd.randint(2, 20))))
        self.many("INSERT INTO MEMBER_REWARD (Member_ID, Points, Reason, Created_At) VALUES (%s, %s, %s, %s)", reward_rows + extra)

    # ---------------------------------------------------------------- bookings
    def bookings(self):
        print("Scheduling sessions and classes...")
        today, now = self.today, self.now
        rows = []
        gym1 = [r["Member_ID"] for r in self.all("SELECT Member_ID FROM MEMBER WHERE Gym_ID = 1 AND Membership_End_Date >= CURDATE()")]
        sessions = [("07:30:00", "08:30:00"), ("09:00:00", "10:00:00"), ("12:00:00", "13:00:00"), ("16:30:00", "17:30:00"), ("18:00:00", "19:00:00")]
        trainer_ids = [1, 3, 4] + list(self.trainers.values())
        clients = self.clients
        for tid in trainer_ids:
            pool = [c for c in gym1 if c not in (1,)]
            # completed sessions in the last 8 weeks (only on days after the member joined)
            n_done = rnd.randint(12, 26) if tid != self.trainers["Nour"] else 8
            for _ in range(n_done):
                m = clients[tid] if tid in clients and rnd.random() < 0.7 else rnd.choice(pool)
                if tid == 1 and rnd.random() < 0.6:
                    m = 1
                day = today - timedelta(days=rnd.randint(1, 56))
                a, b = rnd.choice(sessions)
                rows.append((m, tid, day, a, b, "Personal Training", "Completed", datetime.combine(day, datetime.min.time())))
                if tid == 1 and m != 1 and len(self.alice_raters) < 4 and m not in self.alice_raters:
                    self.alice_raters.append(m)
            # upcoming sessions on different days/slots so nobody double books
            for k, d in enumerate(rnd.sample(range(1, 7), 3 if tid != self.trainers["Nour"] else 1)):
                m = clients[tid] if tid in clients else rnd.choice(pool)
                if tid == 1 and k == 0:
                    m = 1
                a, b = sessions[(k + tid) % len(sessions)]
                rows.append((m, tid, today + timedelta(days=d), a, b, "Personal Training", "Booked", now))
        # group classes (no trainer, like the app creates them)
        slots = [(0, "20:00:00", "21:00:00", 6, 0), (1, "07:30:00", "08:30:00", 10, 3), (1, "18:00:00", "19:00:00", 8, 0),
                 (2, "12:15:00", "13:15:00", 5, 0), (3, "19:00:00", "20:00:00", 9, 0), (4, "17:30:00", "18:30:00", 7, 0)]
        busy = set()
        for off, a, b, booked, wait in slots:
            day = today + timedelta(days=off)
            if off == 0 and datetime.strptime(a, "%H:%M:%S").time() <= now.time():
                continue
            pool = [m for m in gym1 if (m, day) not in busy]
            rnd.shuffle(pool)
            if off == 2:
                pool = [1] + [m for m in pool if m != 1]
            for m in pool[:booked]:
                rows.append((m, None, day, a, b, "Group Class", "Booked", now))
                busy.add((m, day))
            for m in pool[booked:booked + wait]:
                rows.append((m, None, day, a, b, "Group Class", "Waitlisted", now))
                busy.add((m, day))
        self.many("INSERT INTO TRAINING_BOOKING (Member_ID, Trainer_ID, Booking_Date, Start_Time, End_Time, Booking_Type, Status, Created_At) "
                  "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)", rows)
        alice = [(m, 1, wchoice([(5, 60), (4, 40)]), rnd.choice(FEEDBACK), now - timedelta(days=rnd.randint(3, 60))) for m in self.alice_raters]
        self.many("INSERT INTO TRAINER_RATING (Member_ID, Trainer_ID, Rating, Feedback, Created_At) VALUES (%s, %s, %s, %s, %s)", alice)
        print(f"  {len(rows)} bookings")


def main():
    reset = "--reset" in sys.argv
    conn = get_connection()
    conn.autocommit(False)
    try:
        s = Seeder(conn)
        existing = s.one("SELECT COUNT(*) AS n FROM MEMBER WHERE Email LIKE %s", (DEMO_EMAIL,))["n"]
        if existing and not reset:
            print("Demo data is already loaded. Run 'python seed_demo.py --reset' to wipe and reload it with today's dates.")
            return
        if reset or existing:
            s.reset()
        s.structure()
        s.members()
        s.assignments()
        s.visits()
        s.bookings()
        conn.commit()
        print("\nDone. Demo data loaded. Log in with password Password123:")
        print("  manager1@gym.com | alice.smith@gym.com (trainer) | john.doe@email.com (member, 490 points)")
    except Exception:
        conn.rollback()
        print("\nSomething went wrong and NOTHING was changed. Details:")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
