# ZeroShell — Deploy. Debug. Deliver.

> Agentic AI Server Management powered by Gemini

Built at a hackathon. ZeroShell transforms server management from a complex, command-line-driven chore into a simple, intuitive conversation.

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| Backend | Python, FastAPI, Socket.IO |
| AI | Google Gemini 1.5 Flash |
| Database | MongoDB Atlas |
| SSH | Paramiko |
| Realtime | Socket.IO (WebSocket) |

---

## Project Structure

```
zeroshell/
├── backend/
│   ├── main.py              # FastAPI + Socket.IO app
│   ├── database.py          # MongoDB Atlas connection
│   ├── ssh_client.py        # SSH execution engine
│   ├── gemini_agent.py      # Gemini AI integration
│   ├── db_data_push.js      # MongoDB seed script
│   ├── requirements.txt
│   └── routers/
│       ├── auth.py          # User auth (register/login)
│       ├── deploy.py        # Deployment pipeline
│       ├── agent.py         # Fix Bhai chat + monitoring
│       ├── server_admin.py  # Nginx/cron management
│       ├── test_cases.py    # AI test case generation
│       └── code_review.py   # AI code review
└── frontend/
    ├── app/
    │   ├── page.tsx         # Landing page
    │   ├── auth/page.tsx    # Login/Register
    │   └── dashboard/page.tsx  # Main dashboard
    └── components/
        ├── SystemLogs.tsx   # Real-time log viewer
        ├── FixBhai.tsx      # AI chat widget
        ├── TestCasesModal.tsx
        └── CodeReviewModal.tsx
```

---

## Setup

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your Gemini API key and MongoDB URI
uvicorn main:socket_app --host 0.0.0.0 --port 8000 --reload
```

### Frontend

```bash
cd frontend
npm install
# Create .env.local:
# NEXT_PUBLIC_API_URL=http://localhost:8000
# NEXT_PUBLIC_SOCKET_URL=http://localhost:8000
npm run dev
```

Open http://localhost:3000

---

## Key Features

### One-Command Deployments
Say "Deploy my project from this GitHub link on port 3005" — ZeroShell handles the entire pipeline: clone → install → configure Nginx → start with pm2.

### AI-Powered Self-Correction
When a command fails, the agent automatically analyzes the error via Gemini, generates a fix, and retries. Up to 2 automatic retries per step.

### The "Sealed Envelope" Method (base64)
Complex commands with special characters (`&&`, `|`, `$`) are base64-encoded before sending to the remote shell, eliminating misinterpretation:
```python
encoded = base64.b64encode(command.encode()).decode()
safe_cmd = f"bash -c 'eval \"$(echo '{encoded}' | base64 --decode)\"'"
```

### Nginx Editing with sed
Instead of fragile echo/tee approaches, we use sed for atomic in-place edits:
```python
edit_command = f"sudo sed -i '/^\\s*}}\\s*$/i{sed_safe_block}' {nginx_config_path}"
```

### Fix Bhai Chat Widget
Natural language server administration — ask "Remove the cron job for my-app" or "How is the server doing?" and get instant results.

### Real-Time Logs via Socket.IO
Deployment logs stream in real-time to the dashboard using WebSocket connections.

---

## Environment Variables

### Backend (.env)
```
GEMINI_API_KEY=your_gemini_api_key
MONGODB_URI=mongodb+srv://...
JWT_SECRET=your_secret
FRONTEND_URL=http://localhost:3000
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SOCKET_URL=http://localhost:8000
```
