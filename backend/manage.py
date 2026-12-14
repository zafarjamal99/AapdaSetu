"""Local maintenance commands. Run from the repository root."""

import argparse
import os
from contextlib import closing

from fastapi import HTTPException

from .app.config import Config
from .app.db import connect, migrate, transaction
from .app.security import change_role


def main():
    parser = argparse.ArgumentParser(description="AapdaSetu database maintenance")
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("migrate")
    promote = actions.add_parser(
        "promote", help="Set a registered account's role and revoke its sessions"
    )
    promote.add_argument("email")
    promote.add_argument("role", choices=("citizen", "admin", "hospital", "rescue"))
    args = parser.parse_args()
    os.umask(0o077)
    path = Config.read().db
    migrate(path)
    if args.action == "promote":
        with closing(connect(path)) as con, transaction(con):
            row = con.execute(
                "SELECT id FROM users WHERE email=?", (args.email.strip().lower(),)
            ).fetchone()
            if not row:
                parser.error("No registered account with that address.")
            try:
                change_role(con, None, row["id"], args.role)
            except HTTPException as error:
                parser.error(error.detail)
            print(f"Account #{row['id']} has role {args.role}. Sign in again after a role change.")
    else:
        print("Database migrations complete.")


if __name__ == "__main__":
    main()
