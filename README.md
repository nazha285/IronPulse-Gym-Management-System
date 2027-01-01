# IronPulse Gym Management System

**COE418 -- Database Systems \| Group 2**

IronPulse is a role-based gym management platform built with a React and
TypeScript frontend, a FastAPI backend, and a MariaDB database. It
provides separate workspaces for gym managers, trainers, and members.

## 1. Project Structure

``` text
COE418_FinalProject_Group2/
├── database/                  # Database schema, data, accounts, triggers, and features
├── gym-backend/               # FastAPI application and backend routes
├── gym-frontend/              # React + TypeScript application
├── sql_demos/                 # SQL demonstrations and validation scripts
├── COE418_FinalProject_Report_Group2.pdf
├── COE418_FinalProject_Presentation_Group2.pptx
├── docker-compose.yml
├── setup.bat
├── run.bat
├── seed_demo.bat
└── README.md
```

## 2. Technologies Used

-   **Frontend:** React, TypeScript, Vite, Tailwind CSS
-   **Backend:** Python, FastAPI
-   **Database:** MariaDB
-   **Authentication:** JWT-based authentication and role-based access
-   **Database environment:** Docker Compose

## 3. Requirements

Install the following before running the application:

-   Docker Desktop
-   Node.js (22.22+ or 24 LTS)
-   Python 3.10+
-   A modern web browser

The supplied `.bat` scripts are intended for Windows.

## 4. Setup and Running Instructions

### First-time setup

1.  Extract the submitted `COE418_FinalProject_Group2` folder.
2.  Open Docker Desktop and wait until it is running.
3.  Double-click `setup.bat`. This starts the MariaDB container, creates
    the Python virtual environment, installs backend dependencies,
    creates the backend `.env` file from `.env.example` if needed, and
    installs frontend dependencies.
4.  When setup finishes, double-click `run.bat`.
5.  Open the frontend at <http://localhost:5173>.

The backend API is available at <http://127.0.0.1:8000>, and its
interactive API documentation is available at
<http://127.0.0.1:8000/docs>.

### Loading or resetting demo data

After the initial setup and while Docker is running, double-click
`seed_demo.bat` to load the demonstration data. The script runs the
backend demo seeding command with `--reset`; use it only when you intend
to reset/repopulate the demo data.

### Stopping the application

Close the backend and frontend terminal windows opened by `run.bat`. To
stop the database container, open a terminal in the project folder and
run:

``` bash
docker compose down
```

### Resetting the database volume

To delete the local IronPulse database volume and initialize the
database again from the SQL scripts, run:

``` bash
docker compose down -v
docker compose up -d
```

**Warning:** `docker compose down -v` permanently deletes the data
stored in this project's Docker database volume. Back up any data you
need before running it.

## 5. Database Design

The core conceptual ERD contains 15 entities. The feature-extension
script adds six additional tables, bringing the implemented database to
21 tables. The project design also documents the relationships and
cardinalities connecting the entities.

The relational design uses primary keys, foreign keys, unique
constraints, checks, and triggers to preserve entity, referential, and
domain integrity. Associative tables represent many-to-many
relationships and retain assignment or visit history.

## 6. Database Scripts

The SQL files in `database/` are executed in numerical order when the
MariaDB container initializes a new, empty database volume.

  ---------------------------------------------------------------------
  Script                             Purpose
  ---------------------------------- ----------------------------------
  `01_schema.sql`                    Creates the database tables and
                                     relational structure.

  `02_data.sql`                      Inserts the initial/sample data.

  `03_accounts.sql`                  Creates database accounts and
                                     assigns privileges.

  `04_triggers.sql`                  Defines database triggers.

  `05_advanced_objects.sql`          Creates additional database
                                     objects, including advanced SQL
                                     objects.

  `06_app_user.sql`                  Creates/configures the restricted
                                     application database user.

  `07_ironpulse_features.sql`        Adds the additional IronPulse
                                     application features and related
                                     database structures.
  ---------------------------------------------------------------------

The `sql_demos/` folder contains supplementary scripts for expert
queries, transactions, security demonstrations, validation checks, and
an SQL injection demonstration.

The sample dataset includes two gyms, 25 members, and 29 payment
records. For example, the supplied payment data for John Doe includes
three receipts: 600, 75, and 100, for a total of 775. The function
`fn_member_total_paid(1)` calculates this total from the `PAYMENT`
table; `sp_member_payment_report(1)` displays the payment summary for
Gym 1. These figures describe the supplied sample data before additional
demo activity. These are demonstration materials and are separate from
the numbered database initialization scripts.

**Important:** MariaDB initialization scripts run automatically only
when the database volume is first created and is empty. If the database
has already been initialized, changing a SQL file will not automatically
rerun it. Use the reset procedure above if a fresh initialization is
required.

## 7. Database Connection

The database runs in its own Docker container.

  Setting                     Value
  --------------------------- ---------------------
  Database name               `gym_management_db`
  Host                        `127.0.0.1`
  Host port                   `3310`
  Container port              `3306`
  Application database user   `gym_app`

For a local database client such as HeidiSQL, connect to `127.0.0.1` on
port `3310`. The root development password and application credentials
are configured in the project files. The backend's local environment
settings are stored in `gym-backend/.env` and are based on
`gym-backend/.env.example`.

The application uses the restricted `gym_app` database account rather
than the MariaDB root account.

## 8. Demonstration Accounts

The seeded demonstration accounts use the password `Password123`.

  Role               Email
  ------------------ -----------------------
  Manager -- Gym 1   `manager1@gym.com`
  Manager -- Gym 2   `manager2@gym.com`
  Trainer            `alice.smith@gym.com`
  Member             `john.doe@email.com`

These are local demonstration credentials. Do not use them in a
production deployment.

## 9. Main System Features

### Manager

-   Dashboard showing gym occupancy, room capacity, visit trends, and
    revenue information.
-   Member, trainer, membership-plan, payment, room, and equipment
    management.
-   Check-in through QR scanning or manual token entry.
-   Access schedule management for female-only, male-only, and mixed
    sessions.
-   Indicators for inactive members, upcoming renewals, and trainer
    coverage.

### Member

-   Personal dashboard, visit streak, weekly visit goal, achievements,
    and points.
-   Digital membership card with a QR code.
-   Personal training and group-class booking, including waitlist
    functionality for full group sessions.
-   Trainer ratings and written feedback.
-   Membership renewal reminders and reward-point redemption.

### Trainer

-   Weekly shift and booking information.
-   Assigned-member list and session history.
-   Ability to mark assigned booked sessions as completed.
-   Member rating information.

## 10. Team Roles and Contributions

The database work was divided into three consecutive presentation parts.
All three members contributed to the database project, with each person
responsible for a defined group of SQL scripts and demonstrations.

### Person 1 --- Nazha Al Rajab: Database Foundation (381 lines)

-   `database/01_schema.sql`: created the database structure and core
    tables, defining primary keys, foreign keys, relationships, and
    constraints.
-   `database/02_data.sql`: prepared and inserted the sample records
    used to demonstrate and test the database.
-   Presented the database creation process, table structure,
    relationships, key constraints, and sample records in HeidiSQL.

### Person 2 --- Arwa Abo Niaaj: Rules and Database Management (358 lines)

-   `database/03_accounts.sql`: worked on database user accounts and
    role assignments.
-   `database/04_triggers.sql`: implemented and reviewed triggers that
    enforce automatic business rules and protect data integrity.
-   `database/06_app_user.sql`: configured the restricted application
    database account and its permissions.
-   `sql_demos/02_transactions.sql`: prepared the transaction
    demonstration, including COMMIT, ROLLBACK, and ACID concepts.
-   `sql_demos/03_security_demo.sql` and
    `sql_demos/sql_injection_demo.py`: worked on database permissions,
    security demonstrations, and SQL injection concepts.
-   Presented database accounts, permissions, triggers, transactions,
    ACID properties, and SQL security.

After the three members completed their assigned database work, Arwa
coordinated the integration of the database with the application.
AI-assisted tools were used to generate supporting frontend and backend
code.

### Person 3 --- Mohammed Ezzedine: Features and Advanced SQL (356 lines)

-   `database/07_ironpulse_features.sql`: added the database structures
    supporting additional gym features.
-   `database/05_advanced_objects.sql`: worked on views, indexes, a
    stored function, and a stored procedure.
-   `sql_demos/01_expert_queries.sql`: prepared advanced SQL examples
    involving joins, subqueries, grouping, and other query techniques.
-   `sql_demos/04_validation_checks.sql`: worked on database validation
    and testing.
-   Presented the additional features, advanced database objects, expert
    SQL queries, and validation checks.

## 11. Troubleshooting

-   **Docker/database does not start:** Make sure Docker Desktop is
    running and that host port `3310` is not already in use.
-   **Frontend cannot reach the backend:** Confirm that the backend
    terminal is running and that the API is available at
    `http://127.0.0.1:8000`.
-   **Backend cannot connect to MariaDB:** Check that the database
    container is running and that the values in `gym-backend/.env` match
    the local database configuration.
-   **Frontend dependencies are missing:** Run `npm install` from the
    `gym-frontend` folder.
-   **Backend dependencies are missing:** Activate the virtual
    environment in `gym-backend` and run
    `pip install -r requirements.txt`.
-   **SQL changes do not appear:** Remember that Docker runs
    initialization scripts only for a new, empty database volume. Follow
    the database reset instructions if a clean initialization is
    intended.
-   **QR camera scanning is unavailable:** Allow camera access in the
    browser. If camera scanning is unsupported, use the manual token
    check-in option.

## 12. Submission Contents

This submission includes:

-   Project report in PDF format.
-   Project presentation in PowerPoint format.
-   Numbered SQL database scripts.
-   Backend source code.
-   Frontend source code.
-   Supplementary SQL demonstration scripts.
-   Docker configuration and Windows setup/run scripts.
-   This README file with setup instructions and team contributions.
