from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from db import query
from routes_auth import router as auth_router
from routes_manager import router as manager_router
from routes_member import router as member_router
from routes_trainer import router as trainer_router
from routes_features import router as features_router

app = FastAPI(title="IronPulse Gym Management API")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",  # any local port (Vite moves to 5174 if 5173 is busy)
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(manager_router)
app.include_router(trainer_router)
app.include_router(member_router)
app.include_router(features_router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/health/db")
def health_db():
    try:
        rows = query("SELECT COUNT(*) AS members FROM MEMBER")
        return {"database": "connected", "members": rows[0]["members"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {e}")