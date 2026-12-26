import logging
import os

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from fastapi.middleware.cors import CORSMiddleware

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

database_url = os.getenv("DATABASE_URL")
if not database_url:
    raise RuntimeError(
        "DATABASE_URL is not set. Add it to the project .env file or environment."
    )

engine = create_engine(database_url, pool_pre_ping=True)
app = FastAPI(title="TaxEase API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET"],
    allow_headers=["*"],
)

@app.get("/taxpayers")
def get_taxpayers():
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT * FROM taxpayer WHERE email = 'rahul.demo@example.com' "))
            return [dict(row._mapping) for row in result]
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve taxpayer records")
        raise HTTPException(
            status_code=503,
            detail="Could not retrieve taxpayer records from the database.",
        ) from error



@app.get("/document")
def get_document():
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT document.file_name FROM document, Taxpayer, Tax_return WHERE document.return_id= tax_return.return_id and tax_return.taxpayer_id=taxpayer.taxpayer_id and taxpayer.email = 'rahul.demo@example.com' "))
            
            return [dict(row._mapping) for row in result]
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve taxpayer records")
        raise HTTPException(
            status_code=503,
            detail="Could not retrieve taxpayer records from the database.",
        ) from error


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
