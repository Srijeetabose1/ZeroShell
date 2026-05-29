import os
import hashlib
import secrets
from datetime import datetime
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr
from database import users_collection, servers_collection

router = APIRouter()
security = HTTPBearer()

JWT_SECRET = os.getenv("JWT_SECRET", "zeroshell_secret_key_change_in_prod")


def hash_password(password: str) -> str:
    return hashlib.sha256((password + JWT_SECRET).encode()).hexdigest()


def create_token(user_id: str) -> str:
    raw = f"{user_id}:{secrets.token_hex(16)}"
    return hashlib.sha256(raw.encode()).hexdigest() + f":{user_id}"


def verify_token(token: str) -> str:
    """Returns user_id from token or raises."""
    parts = token.split(":")
    if len(parts) != 2:
        raise HTTPException(status_code=401, detail="Invalid token")
    return parts[1]


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    return verify_token(credentials.credentials)


class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str


class LoginRequest(BaseModel):
    email: str
    password: str


@router.post("/register")
async def register(req: RegisterRequest):
    existing = users_collection.find_one({"email": req.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = {
        "email": req.email,
        "name": req.name,
        "password_hash": hash_password(req.password),
        "created_at": datetime.utcnow(),
    }
    result = users_collection.insert_one(user)
    user_id = str(result.inserted_id)
    token = create_token(user_id)
    return {"token": token, "user": {"id": user_id, "email": req.email, "name": req.name}}


@router.post("/login")
async def login(req: LoginRequest):
    user = users_collection.find_one({"email": req.email})
    if not user or user["password_hash"] != hash_password(req.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    user_id = str(user["_id"])
    token = create_token(user_id)
    return {
        "token": token,
        "user": {"id": user_id, "email": user["email"], "name": user.get("name", "")},
    }


@router.get("/me")
async def me(user_id: str = Depends(get_current_user)):
    from bson import ObjectId
    user = users_collection.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": user_id, "email": user["email"], "name": user.get("name", "")}


@router.get("/servers")
async def get_servers(user_id: str = Depends(get_current_user)):
    """Get saved servers for the current user."""
    servers = list(servers_collection.find({"user_id": user_id}, {"_id": 0}))
    return {"servers": servers}


class SaveServerRequest(BaseModel):
    label: str
    ssh_host: str
    ssh_ip: str
    ssh_username: str
    ssh_password: str


@router.post("/servers")
async def save_server(req: SaveServerRequest, user_id: str = Depends(get_current_user)):
    from pymongo import UpdateOne
    doc = {
        "user_id": user_id,
        "label": req.label,
        "ssh_host": req.ssh_host,
        "ssh_ip": req.ssh_ip,
        "ssh_username": req.ssh_username,
        "ssh_password": req.ssh_password,
    }
    servers_collection.update_one(
        {"user_id": user_id, "ssh_ip": req.ssh_ip},
        {"$set": doc},
        upsert=True,
    )
    return {"message": "Server saved"}
