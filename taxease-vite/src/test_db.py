import os
import sys

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError


def main():
    load_dotenv()
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        print("Connection failed: DATABASE_URL is not set.")
        print("Add it to a .env file or set it in your environment.")
        return 1

    try:
        engine = create_engine(database_url)
        with engine.connect() as connection:
            database_name = connection.execute(
                text("SELECT current_database()")
            ).scalar_one()
        print(f"Connection successful. Connected database: {database_name}")
        return 0
    except SQLAlchemyError as error:
        print(f"Connection failed ({type(error).__name__}).")
        print("Check the database URL, server availability, and credentials.")
        return 1


if __name__ == "__main__":
    sys.exit(main())