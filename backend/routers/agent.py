from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
from ssh_client import SSHClient
from gemini_agent import chat_with_agent

router = APIRouter()


class ChatRequest(BaseModel):
    message: str
    ssh_host: str
    ssh_ip: str
    ssh_username: str
    ssh_password: str
    conversation_history: list = []
    execute_commands: bool = False


class MonitorRequest(BaseModel):
    ssh_host: str
    ssh_ip: str
    ssh_username: str
    ssh_password: str


@router.post("/chat")
async def chat(req: ChatRequest):
    """Fix Bhai chat endpoint."""
    server_context = f"Server: {req.ssh_host} ({req.ssh_ip}), User: {req.ssh_username}"

    result = chat_with_agent(
        user_message=req.message,
        server_context=server_context,
        conversation_history=req.conversation_history,
    )

    executed_results = []

    if req.execute_commands and result.get("commands"):
        ssh = SSHClient(
            host=req.ssh_ip,
            username=req.ssh_username,
            password=req.ssh_password,
        )
        try:
            ssh.connect()
            for step in result["commands"]:
                cmd = step.get("command", "")
                use_safe = step.get("use_safe", False)
                if use_safe:
                    res = ssh.run_command_safe(cmd)
                else:
                    res = ssh.run_command(cmd)
                executed_results.append(
                    {
                        "label": step.get("label", ""),
                        "exit_code": res["exit_code"],
                        "output": (res.get("stdout") or res.get("output", ""))[:500],
                    }
                )
        finally:
            ssh.disconnect()

    return {
        "reply": result.get("reply", ""),
        "commands": result.get("commands", []),
        "executed": executed_results,
    }


@router.post("/monitor")
async def monitor_server(req: MonitorRequest):
    """Get server health metrics."""
    ssh = SSHClient(
        host=req.ssh_ip,
        username=req.ssh_username,
        password=req.ssh_password,
    )
    try:
        ssh.connect()

        commands = {
            "cpu": "top -bn1 | grep 'Cpu(s)' | awk '{print $2}' | cut -d'%' -f1",
            "memory": "free -m | awk 'NR==2{printf \"%s/%sMB (%.2f%%)\", $3,$2,$3*100/$2}'",
            "disk": "df -h / | awk 'NR==2{print $3\"/\"$2\" (\"$5\")\"}'",
            "uptime": "uptime -p",
            "processes": "ps aux --sort=-%cpu | head -6 | tail -5 | awk '{print $11, $3\"%\", $4\"%\"}'",
            "load": "cat /proc/loadavg | awk '{print $1, $2, $3}'",
        }

        metrics = {}
        for key, cmd in commands.items():
            result = ssh.run_command(cmd, timeout=10)
            metrics[key] = result["stdout"] if result["exit_code"] == 0 else "N/A"

        return {"status": "ok", "metrics": metrics}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        ssh.disconnect()


@router.post("/connect-test")
async def test_connection(req: MonitorRequest):
    """Test SSH connection."""
    ssh = SSHClient(
        host=req.ssh_ip,
        username=req.ssh_username,
        password=req.ssh_password,
    )
    try:
        ssh.connect()
        result = ssh.run_command("echo 'ZeroShell connection OK'", timeout=5)
        ssh.disconnect()
        if result["exit_code"] == 0:
            return {"connected": True, "message": "Connection successful"}
        return {"connected": False, "message": "Command failed"}
    except Exception as e:
        return {"connected": False, "message": str(e)}
