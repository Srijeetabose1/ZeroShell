import paramiko
import base64
import time
from typing import Callable, Optional


class SSHClient:
    """Manages a persistent SSH connection to a remote server."""

    def __init__(self, host: str, username: str, password: str, port: int = 22):
        self.host = host
        self.username = username
        self.password = password
        self.port = port
        self.client: Optional[paramiko.SSHClient] = None

    def connect(self):
        self.client = paramiko.SSHClient()
        self.client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        self.client.connect(
            hostname=self.host,
            port=self.port,
            username=self.username,
            password=self.password,
            timeout=15,
        )

    def disconnect(self):
        if self.client:
            self.client.close()
            self.client = None

    def run_command(self, command: str, timeout: int = 120) -> dict:
        """Run a command and return stdout, stderr, exit_code."""
        if not self.client:
            raise RuntimeError("SSH client not connected")
        stdin, stdout, stderr = self.client.exec_command(command, timeout=timeout)
        exit_code = stdout.channel.recv_exit_status()
        out = stdout.read().decode("utf-8", errors="replace").strip()
        err = stderr.read().decode("utf-8", errors="replace").strip()
        return {"stdout": out, "stderr": err, "exit_code": exit_code}

    def run_command_safe(self, command: str, timeout: int = 120) -> dict:
        """
        Run a complex command safely by base64-encoding it to avoid
        shell interpretation issues (the 'sealed envelope' method).
        """
        encoded = base64.b64encode(command.encode("utf-8")).decode("utf-8")
        safe_command = f"bash -c 'eval \"$(echo '{encoded}' | base64 --decode)\"'"
        return self.run_command(safe_command, timeout=timeout)

    def run_command_streaming(
        self,
        command: str,
        log_callback: Callable[[str], None],
        timeout: int = 300,
    ) -> dict:
        """Run a command and stream output line-by-line via callback."""
        if not self.client:
            raise RuntimeError("SSH client not connected")
        transport = self.client.get_transport()
        channel = transport.open_session()
        channel.set_combine_stderr(True)
        channel.exec_command(command)

        output_lines = []
        channel.settimeout(timeout)

        while True:
            if channel.recv_ready():
                data = channel.recv(4096).decode("utf-8", errors="replace")
                for line in data.splitlines():
                    if line.strip():
                        output_lines.append(line)
                        log_callback(line)
            elif channel.exit_status_ready():
                # Drain remaining
                while channel.recv_ready():
                    data = channel.recv(4096).decode("utf-8", errors="replace")
                    for line in data.splitlines():
                        if line.strip():
                            output_lines.append(line)
                            log_callback(line)
                break
            else:
                time.sleep(0.1)

        exit_code = channel.recv_exit_status()
        channel.close()
        return {"output": "\n".join(output_lines), "exit_code": exit_code}
