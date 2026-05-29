import os
import asyncio
import socketio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from routers import auth, deploy, agent, server_admin, test_cases, code_review

# --- Socket.IO setup ---
sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",
    logger=False,
    engineio_logger=False,
)

# --- FastAPI app ---
app = FastAPI(title="ZeroShell API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:3000"), "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Attach routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(deploy.router, prefix="/api/deploy", tags=["deploy"])
app.include_router(agent.router, prefix="/api/agent", tags=["agent"])
app.include_router(server_admin.router, prefix="/api/admin", tags=["admin"])
app.include_router(test_cases.router, prefix="/api/testcases", tags=["testcases"])
app.include_router(code_review.router, prefix="/api/codereview", tags=["codereview"])

# Expose sio to routers via app state
app.state.sio = sio

@app.get("/")
async def root():
    return {"status": "ZeroShell backend running", "version": "1.0.0"}

@sio.event
async def connect(sid, environ):
    print(f"[Socket] Client connected: {sid}")

@sio.event
async def disconnect(sid):
    print(f"[Socket] Client disconnected: {sid}")

@sio.event
async def join_room(sid, data):
    room = data.get("room", "default")
    await sio.enter_room(sid, room)
    await sio.emit("joined", {"room": room}, to=sid)

# Wrap with Socket.IO ASGI
socket_app = socketio.ASGIApp(sio, other_asgi_app=app)
