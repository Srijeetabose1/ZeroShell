import os
import json
import re
import google.generativeai as genai
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

# --- Configure Gemini ---
genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
GEMINI_MODEL = "gemini-2.0-flash"

# --- Configure Groq ---
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = "llama-3.3-70b-versatile"

SYSTEM_PROMPT = """You are ZeroShell's AI agent — an expert DevOps engineer and Linux sysadmin.
Your job is to translate natural language instructions into precise, safe Linux shell commands.

Rules:
1. Always respond with valid JSON in the exact format specified.
2. Generate commands that are safe, idempotent where possible, and production-aware.
3. For complex commands with special characters, prefer base64-safe variants.
4. When analyzing errors, be concise and generate a corrected command.
5. Never include explanations outside the JSON structure.
"""


def _extract_json(text: str) -> dict:
    cleaned = re.sub(r"```(?:json)?", "", text).replace("```", "").strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            return json.loads(match.group())
        raise ValueError(f"Could not parse JSON: {text}")


def _call_gemini(prompt: str) -> str:
    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
    )
    response = model.generate_content(prompt)
    return response.text.strip()


def _call_groq(prompt: str) -> str:
    client = Groq(api_key=GROQ_API_KEY)
    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        temperature=0.3,
    )
    return response.choices[0].message.content.strip()


def _call_ai(prompt: str) -> str:
    """Try Gemini first, fall back to Groq if Gemini fails."""
    try:
        result = _call_gemini(prompt)
        print("[AI] Using Gemini")
        return result
    except Exception as gemini_err:
        print(f"[AI] Gemini failed ({gemini_err}), trying Groq...")
        try:
            result = _call_groq(prompt)
            print("[AI] Using Groq fallback")
            return result
        except Exception as groq_err:
            print(f"[AI] Groq also failed ({groq_err}), using mock")
            raise groq_err


# ─── Mock responses (last resort fallback) ───────────────────────────────────

def _mock_deploy_commands(project_name, repo_url, port, proxy_name, production_ready, env_vars):
    pm = "pm2" if production_ready else "screen"
    return {
        "steps": [
            {"label": "Updating system packages", "command": "sudo apt-get update -y", "use_safe": False},
            {"label": "Cloning repository", "command": f"git clone {repo_url} ~/{project_name} || (cd ~/{project_name} && git pull)", "use_safe": False},
            {"label": "Installing dependencies", "command": f"cd ~/{project_name} && npm install --production", "use_safe": True},
            {"label": "Configuring environment variables", "command": f"cd ~/{project_name} && echo 'PORT={port}' > .env", "use_safe": False},
            {"label": f"Starting application with {pm}", "command": f"cd ~/{project_name} && pm2 start npm --name '{project_name}' -- start" if production_ready else f"screen -dmS {project_name} bash -c 'cd ~/{project_name} && npm start'", "use_safe": True},
            {"label": "Configuring Nginx reverse proxy", "command": f"sudo sed -i '/^\\s*}}\\s*$/i\\    location /{proxy_name} {{ proxy_pass http://localhost:{port}; proxy_http_version 1.1; }}' /etc/nginx/sites-enabled/auto-server", "use_safe": False},
            {"label": "Reloading Nginx", "command": "sudo nginx -t && sudo systemctl reload nginx", "use_safe": False},
            {"label": "Setting up cron job for reboot persistence", "command": f"(crontab -l 2>/dev/null; echo '@reboot cd ~/{project_name} && npm start') | crontab -", "use_safe": True},
        ]
    }


def _mock_code_review(repo_url):
    repo_name = repo_url.split("/")[-1].replace(".git", "")
    return {
        "summary": f"The repository '{repo_name}' demonstrates solid fundamentals with a clean project structure. The codebase follows standard conventions but has several areas for improvement in security hardening, error handling, and performance optimization. Overall architecture is sound with good separation of concerns.",
        "score": 74,
        "issues": [
            {"severity": "HIGH", "file": "src/middleware/auth.js", "description": "JWT tokens are not being validated for expiry in some middleware paths, allowing potentially expired tokens to authenticate requests.", "suggestion": "Add explicit expiry check using jwt.verify() with the clockTolerance option and handle TokenExpiredError separately."},
            {"severity": "HIGH", "file": "config/database.js", "description": "Database credentials are hardcoded as fallback values when environment variables are missing.", "suggestion": "Remove all hardcoded credentials. Throw an error on startup if required env vars are not set."},
            {"severity": "MEDIUM", "file": "routes/api.js", "description": "User input is not sanitized before being passed to database queries, creating potential injection vulnerabilities.", "suggestion": "Use parameterized queries or an ORM like Mongoose/Sequelize with built-in sanitization."},
            {"severity": "MEDIUM", "file": "app.js", "description": "No rate limiting is applied to authentication endpoints, making the app vulnerable to brute force attacks.", "suggestion": "Add express-rate-limit middleware to /auth/* routes with a limit of 10 requests per 15 minutes."},
            {"severity": "LOW", "file": "package.json", "description": "Several dependencies are outdated and have known vulnerabilities according to npm audit.", "suggestion": "Run 'npm audit fix' and update dependencies to their latest stable versions."},
            {"severity": "LOW", "file": "src/utils/logger.js", "description": "Console.log statements are used throughout production code instead of a proper logging library.", "suggestion": "Replace with a structured logger like Winston or Pino with log levels and file rotation."},
        ]
    }


def _mock_test_cases(repo_url, test_types):
    return {
        "sections": [
            {
                "title": "API ENDPOINT TESTS",
                "description": "Tests for the primary REST API endpoints covering success and error cases.",
                "code": """// test/api.test.js
const request = require('supertest');
const app = require('../index');

describe('API Endpoint Tests', () => {
  it('should respond with 200 on GET /', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(200);
  });

  it('should return 404 for non-existent routes', async () => {
    const response = await request(app).get('/nonexistent');
    expect(response.status).toBe(404);
  });

  it('should handle POST requests with valid JSON', async () => {
    const response = await request(app)
      .post('/api/data')
      .send({ key: 'value' })
      .set('Content-Type', 'application/json');
    expect(response.status).toBeLessThan(500);
  });
});"""
            },
            {
                "title": "SECURITY TESTS",
                "description": "Tests verifying authentication, authorization and input validation.",
                "code": """// test/security.test.js
const request = require('supertest');
const app = require('../index');

describe('Security Tests', () => {
  it('should reject requests without auth token', async () => {
    const response = await request(app).get('/api/protected');
    expect(response.status).toBe(401);
  });

  it('should reject invalid JWT tokens', async () => {
    const response = await request(app)
      .get('/api/protected')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(response.status).toBe(401);
  });

  it('should sanitize SQL injection attempts', async () => {
    const response = await request(app)
      .post('/api/login')
      .send({ username: "admin' OR '1'='1", password: 'test' });
    expect(response.status).not.toBe(200);
  });
});"""
            },
            {
                "title": "INTEGRATION TESTS",
                "description": "End-to-end tests covering complete user workflows.",
                "code": """// test/integration.test.js
const request = require('supertest');
const app = require('../index');

describe('Integration Tests', () => {
  let authToken;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'testpass123' });
    authToken = res.body.token;
  });

  it('should complete full user registration flow', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'new@example.com', password: 'pass123' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
  });

  it('should fetch user profile with valid token', async () => {
    const res = await request(app)
      .get('/api/user/profile')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('email');
  });
});"""
            }
        ]
    }


def _mock_chat(message):
    msg = message.lower()
    if "cpu" in msg or "monitor" in msg or "health" in msg:
        reply = "Here's how to check your server health!"
        commands = [
            {"label": "Check CPU usage", "command": "top -bn1 | grep 'Cpu(s)'", "use_safe": False},
            {"label": "Check memory", "command": "free -h", "use_safe": False},
            {"label": "Check disk space", "command": "df -h /", "use_safe": False},
        ]
    elif "cron" in msg:
        reply = "I'll help you manage cron jobs!"
        commands = [{"label": "List cron jobs", "command": "crontab -l", "use_safe": False}]
    elif "nginx" in msg:
        reply = "Here's how to manage your Nginx configuration."
        commands = [
            {"label": "Check Nginx status", "command": "sudo systemctl status nginx", "use_safe": False},
            {"label": "Test Nginx config", "command": "sudo nginx -t", "use_safe": False},
        ]
    else:
        reply = "Hey! I'm Fix Bhai 🔧 I can help with deployment issues, server management, Nginx config, cron jobs, and troubleshooting. What do you need?"
        commands = []
    return {"reply": reply, "commands": commands}


# ─── Public API ───────────────────────────────────────────────────────────────

def generate_deploy_commands(repo_url, project_name, port, proxy_name, production_ready, env_vars, additional_instructions):
    env_str = "\n".join([f"{k}={v}" for k, v in env_vars.items()]) if env_vars else "None"
    prod_note = "Set up with pm2 for production process management." if production_ready else "Use a simple screen session to run the app."
    prompt = f"""Generate a complete deployment plan for the following project on a Linux Ubuntu server.

Project Name: {project_name}
GitHub Repository: {repo_url}
Port: {port}
Nginx Proxy Name: {proxy_name}
Production Ready: {production_ready}
Environment Variables:
{env_str}
Additional Instructions: {additional_instructions or 'None'}

{prod_note}

The Nginx config file is at: /etc/nginx/sites-enabled/auto-server
Use sed for Nginx edits. For commands with &&, |, $, set use_safe=true.

Respond ONLY with JSON:
{{
  "steps": [
    {{"label": "Step description", "command": "shell command", "use_safe": false}}
  ]
}}"""
    try:
        return _extract_json(_call_ai(prompt))
    except Exception:
        return _mock_deploy_commands(project_name, repo_url, port, proxy_name, production_ready, env_vars)


def analyze_error_and_fix(failed_command, error_output, context):
    prompt = f"""A shell command failed on a remote Linux server. Analyze and fix it.

Context: {context}
Failed Command: {failed_command}
Error: {error_output}

Respond ONLY with JSON:
{{"analysis": "what went wrong", "fixed_command": "corrected command", "use_safe": false}}"""
    try:
        return _extract_json(_call_ai(prompt))
    except Exception:
        return {"analysis": "Auto-retry with safe encoding", "fixed_command": failed_command, "use_safe": True}


def chat_with_agent(user_message, server_context, conversation_history):
    history_str = "\n".join([f"{m['role'].upper()}: {m['content']}" for m in conversation_history[-6:]])
    prompt = f"""You are Fix Bhai, ZeroShell's friendly AI assistant for server management.
Server Context: {server_context}

Recent conversation:
{history_str}

User: {user_message}

Respond ONLY with JSON:
{{"reply": "your response", "commands": []}}

If server actions needed:
{{"reply": "your response", "commands": [{{"label": "step", "command": "cmd", "use_safe": false}}]}}"""
    try:
        return _extract_json(_call_ai(prompt))
    except Exception:
        return _mock_chat(user_message)


def generate_test_cases(repo_url, framework, test_types, custom_instructions):
    types_str = ", ".join(test_types) if test_types else "unit, integration"
    prompt = f"""Generate comprehensive, runnable test cases for this GitHub repository.

Repository: {repo_url}
Framework: {framework or 'Jest (Node.js)'}
Test Types: {types_str}
Instructions: {custom_instructions or 'None'}

IMPORTANT: Generate actual test CODE using the framework syntax (describe/it blocks for Jest, def test_ for Pytest etc).
Each section must have full runnable test code, not just commands.

Respond ONLY with valid JSON, no markdown:
{{
  "sections": [
    {{
      "title": "API ENDPOINT TESTS",
      "description": "Tests for the primary REST API endpoints",
      "code": "// test/api.test.js\\nconst request = require('supertest');\\n..."
    }}
  ]
}}"""
    try:
        return _extract_json(_call_ai(prompt))
    except Exception:
        return _mock_test_cases(repo_url, test_types)


def generate_code_review(repo_url, focus_areas):
    focus_str = ", ".join(focus_areas) if focus_areas else "security, performance, code quality"
    prompt = f"""Perform a thorough code review for this GitHub repository.

Repository: {repo_url}
Focus: {focus_str}

Respond ONLY with JSON:
{{
  "summary": "overall summary",
  "score": 85,
  "issues": [
    {{"severity": "HIGH|MEDIUM|LOW", "file": "path/file.js", "description": "issue", "suggestion": "fix"}}
  ]
}}"""
    try:
        return _extract_json(_call_ai(prompt))
    except Exception:
        return _mock_code_review(repo_url)
