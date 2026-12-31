import logging

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from document_routes import router as document_router
from form16 import router as form16_router
from form26as import router as form26as_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="TaxEase API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["*"],
)

app.include_router(document_router)
app.include_router(form16_router)
app.include_router(form26as_router)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
