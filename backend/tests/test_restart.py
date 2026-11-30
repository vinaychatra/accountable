"""Starts the real server twice on the same database file: changes survive a restart."""

import os
import socket
import subprocess
import sys
import time

import httpx

from backend.db import ROOT


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def start(db_file, port):
    env = {**os.environ, "ACCOUNTABLE_DB": str(db_file)}
    server = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        cwd=ROOT,
        env=env,
    )
    deadline = time.time() + 20
    while time.time() < deadline:
        try:
            if httpx.get(f"http://127.0.0.1:{port}/api/health").status_code == 200:
                return server
        except httpx.TransportError:
            time.sleep(0.1)
    server.terminate()
    raise AssertionError("the server did not start")


def stop(server):
    server.terminate()
    server.wait(timeout=10)


def test_changes_survive_a_restart(tmp_path):
    db_file = tmp_path / "restart.db"
    port = free_port()
    url = f"http://127.0.0.1:{port}/api/organizations"

    server = start(db_file, port)
    try:
        assert len(httpx.get(url).json()) == 6  # a new database gets the sample data
        assert httpx.post(url, json={"name": "Made before the restart"}).status_code == 201
    finally:
        stop(server)

    server = start(db_file, port)
    try:
        names = [org["name"] for org in httpx.get(url).json()]
        assert "Made before the restart" in names
        assert len(names) == 7  # and the sample data wasn't added again
    finally:
        stop(server)
