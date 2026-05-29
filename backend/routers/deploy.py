import asyncio
from datetime import datetime
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
from ssh_client import SSHClient
from gemini_agent import generate_deploy_commands, analyze_error_and_fix
from database import deployments_collection

router = APIRouter()

MAX_RETRIES = 2


class DeployRequest(BaseModel):
    # Server credentials
    ssh_host: str
    ssh_ip: str
    ssh_username: str
    ssh_password: str
    # Project details
    project_name: str
    repo_url: str
    port: int = 3000
    proxy_name: str = ""
    production_ready: bool = False
    env_vars: dict = {}
    additional_instructions: Optional[str] = ""


async def emit_log(sio, room: str, message: str, log_type: str = "INSTALL"):
    """Emit a log event via Socket.IO."""
    await sio.emit(
        "deploy_log",
        {
            "message": message,
            "type": log_type,
            "timestamp": datetime.utcnow().isoformat(),
        },
        room=room,
    )


@router.post("/start")
async def start_deployment(req: DeployRequest, request: Request):
    sio = request.app.state.sio
    room = f"deploy_{req.project_name}_{req.ssh_ip}"

    # Save deployment record
    deployment_id = str(
        deployments_collection.insert_one(
            {
                "project_name": req.project_name,
                "repo_url": req.repo_url,
                "ssh_ip": req.ssh_ip,
                "status": "in_progress",
                "started_at": datetime.utcnow(),
                "logs": [],
            }
        ).inserted_id
    )

    async def run_deployment():
        ssh = SSHClient(
            host=req.ssh_ip,
            username=req.ssh_username,
            password=req.ssh_password,
        )

        logs = []

        def add_log(msg: str, log_type: str = "INSTALL"):
            logs.append({"message": msg, "type": log_type, "time": datetime.utcnow().isoformat()})
            asyncio.create_task(emit_log(sio, room, msg, log_type))

        try:
            add_log("Connecting to server...")
            ssh.connect()
            add_log("Connected successfully.")

            # Generate deployment steps via Gemini
            add_log("Analyzing project and generating deployment plan...")
            plan = generate_deploy_commands(
                repo_url=req.repo_url,
                project_name=req.project_name,
                port=req.port,
                proxy_name=req.proxy_name or req.project_name,
                production_ready=req.production_ready,
                env_vars=req.env_vars,
                additional_instructions=req.additional_instructions or "",
            )

            steps = plan.get("steps", [])
            add_log(f"Deployment plan ready. Executing {len(steps)} steps...")

            for i, step in enumerate(steps):
                label = step.get("label", f"Step {i+1}")
                command = step.get("command", "")
                use_safe = step.get("use_safe", False)

                add_log(f"[{label}]")

                retries = 0
                success = False

                while retries <= MAX_RETRIES and not success:
                    if use_safe:
                        result = ssh.run_command_safe(command)
                    else:
                        result = ssh.run_command(command)

                    if result["exit_code"] == 0:
                        success = True
                        if result["stdout"]:
                            add_log(result["stdout"][:500])
                    else:
                        error_msg = result["stderr"] or result["stdout"] or "Unknown error"
                        add_log(f"Command failed (attempt {retries+1}): {error_msg[:300]}", "ERROR")

                        if retries < MAX_RETRIES:
                            add_log("AI is analyzing the error and generating a fix...", "WARN")
                            fix = analyze_error_and_fix(
                                failed_command=command,
                                error_output=error_msg,
                                context=f"Deploying {req.project_name} on {req.ssh_ip}",
                            )
                            add_log(f"Fix analysis: {fix.get('analysis', '')}", "WARN")
                            command = fix.get("fixed_command", command)
                            use_safe = fix.get("use_safe", use_safe)
                            retries += 1
                        else:
                            add_log(f"Step failed after {MAX_RETRIES} retries. Continuing...", "ERROR")
                            break

            add_log("Deployment accepted and finalized!", "COMPLETE")
            deployments_collection.update_one(
                {"_id": __import__("bson").ObjectId(deployment_id)},
                {"$set": {"status": "completed", "logs": logs, "completed_at": datetime.utcnow()}},
            )

        except Exception as e:
            add_log(f"Deployment error: {str(e)}", "ERROR")
            deployments_collection.update_one(
                {"_id": __import__("bson").ObjectId(deployment_id)},
                {"$set": {"status": "failed", "logs": logs}},
            )
        finally:
            ssh.disconnect()

    # Run deployment in background
    asyncio.create_task(run_deployment())

    return {"deployment_id": deployment_id, "room": room, "status": "started"}


@router.get("/status/{deployment_id}")
async def get_deployment_status(deployment_id: str):
    from bson import ObjectId
    doc = deployments_collection.find_one({"_id": ObjectId(deployment_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Deployment not found")
    doc["_id"] = str(doc["_id"])
    return doc
