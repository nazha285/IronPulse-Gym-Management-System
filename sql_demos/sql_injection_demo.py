"""SQL-injection teaching demo for the Gym Management System.

The vulnerable statement is constructed for inspection only and is NEVER
executed. The safe function executes a parameterized query with PyMySQL.
Run from gym-backend after installing its requirements and configuring .env.
"""

from db import get_connection


def vulnerable_sql_for_demonstration(email: str) -> str:
    # INTENTIONALLY VULNERABLE: do not execute this returned SQL.
    return "SELECT Account_ID, Email, Role FROM USER_ACCOUNT WHERE Email = '" + email + "'"


def safe_lookup(email: str):
    connection = get_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT Account_ID, Email, Role FROM USER_ACCOUNT WHERE Email = %s",
                (email,),
            )
            return cursor.fetchall()
    finally:
        connection.close()


if __name__ == "__main__":
    example = "' OR '1'='1' -- "
    print("VULNERABLE SQL (display only; not executed):")
    print(vulnerable_sql_for_demonstration(example))
    print("\nSAFE PARAMETERIZED LOOKUP (the input is treated as data):")
    print(safe_lookup(example))
