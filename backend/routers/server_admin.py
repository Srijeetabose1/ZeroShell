from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ssh_client import SSHClient

router = APIRouter()


class AdminRequest(BaseModel):
    ssh_ip: str
    ssh_username: str
    ssh_password: str


class CronRequest(AdminRequest):
    app_name: str


class NginxRequest(AdminRequest):
    proxy_name: str


class CustomCommandRequest(AdminRequest):
    command: str
    use_safe: bool = False


@router.post("/cron/remove")
async def remove_cron(req: CronRequest):
    """Remove cron job for an app."""
    ssh = SSHClient(host=req.ssh_ip, username=req.ssh_username, password=req.ssh_password)
    try:
        ssh.connect()
        # Safe cron removal
        command = f"crontab -l 2>/dev/null | grep -v '{req.app_name}' | crontab -"
        result = ssh.run_command(command)
        return {
            "success": result["exit_code"] == 0,
            "output": result["stdout"] or result["stderr"],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        ssh.disconnect()


@router.post("/nginx/remove")
async def remove_nginx_proxy(req: NginxRequest):
    """Remove Nginx proxy block for an app using sed."""
    ssh = SSHClient(host=req.ssh_ip, username=req.ssh_username, password=req.ssh_password)
    try:
        ssh.connect()
        nginx_config = "/etc/nginx/sites-enabled/auto-server"
        # Use sed to remove the location block
        command = f"sudo sed -i '/location \\/{req.proxy_name}\\//,/^\\s*}}/d' {nginx_config} && sudo nginx -t && sudo systemctl reload nginx"
        result = ssh.run_command(command)
        return {
            "success": result["exit_code"] == 0,
            "output": result["stdout"] or result["stderr"],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        ssh.disconnect()


@router.post("/nginx/list")
async def list_nginx_proxies(req: AdminRequest):
    """List all configured Nginx proxy locations."""
    ssh = SSHClient(host=req.ssh_ip, username=req.ssh_username, password=req.ssh_password)
    try:
        ssh.connect()
        command = "grep -o 'location /[^/]*/' /etc/nginx/sites-enabled/auto-server 2>/dev/null || echo 'No proxies found'"
        result = ssh.run_command(command)
        proxies = [
            line.replace("location ", "").replace("/", "").strip()
            for line in result["stdout"].splitlines()
            if line.strip() and line.strip() != "No proxies found"
        ]
        return {"proxies": proxies}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        ssh.disconnect()


@router.post("/processes/list")
async def list_processes(req: AdminRequest):
    """List running processes managed by pm2 or screen."""
    ssh = SSHClient(host=req.ssh_ip, username=req.ssh_username, password=req.ssh_password)
    try:
        ssh.connect()
        pm2_result = ssh.run_command("pm2 list --no-color 2>/dev/null || echo 'pm2 not found'")
        screen_result = ssh.run_command("screen -list 2>/dev/null || echo 'No screens'")
        return {
            "pm2": pm2_result["stdout"],
            "screen": screen_result["stdout"],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        ssh.disconnect()


@router.post("/command/run")
async def run_custom_command(req: CustomCommandRequest):
    """Run a custom command on the server."""
    ssh = SSHClient(host=req.ssh_ip, username=req.ssh_username, password=req.ssh_password)
    try:
        ssh.connect()
        if req.use_safe:
            result = ssh.run_command_safe(req.command)
        else:
            result = ssh.run_command(req.command)
        return {
            "exit_code": result["exit_code"],
            "stdout": result.get("stdout", result.get("output", ""))[:2000],
            "stderr": result.get("stderr", "")[:500],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        ssh.disconnect()
