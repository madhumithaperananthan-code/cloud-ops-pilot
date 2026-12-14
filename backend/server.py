"""Emergent preview launcher: starts the Express API (src/server.js) and proxies /api to it.
The real application backend is Node.js + Express; this file is only platform glue."""
import os
import subprocess
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")
TARGET = f"http://127.0.0.1:{os.environ['NODE_PORT']}"
HOP_HEADERS = {"content-encoding", "transfer-encoding", "connection", "content-length"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    subprocess.run(["pkill", "-f", "node --watch src/server.js"])
    proc = subprocess.Popen(["node", "--watch", "src/server.js"], cwd=ROOT, env=os.environ.copy())
    app.state.client = httpx.AsyncClient(base_url=TARGET, timeout=90)
    yield
    await app.state.client.aclose()
    proc.terminate()


app = FastAPI(lifespan=lifespan)


@app.post("/_bridge/llm")
async def llm_bridge(request: Request):
    if request.headers.get("x-bridge-secret") != os.environ["BRIDGE_SECRET"]:
        return JSONResponse({"error": "forbidden"}, status_code=403)
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    data = await request.json()
    chat = LlmChat(
        api_key=os.environ["EMERGENT_LLM_KEY"],
        session_id=data.get("sessionId", "opspilot"),
        system_message=data["system"],
    ).with_model("openai", "gpt-5.4")
    text = await chat.send_message(UserMessage(text=data["prompt"]))
    return {"text": text}


@app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
async def proxy(path: str, request: Request):
    headers = {k: v for k, v in request.headers.items() if k.lower() not in ("host", "content-length")}
    try:
        r = await request.app.state.client.request(
            request.method, f"/api/{path}", params=request.query_params,
            content=await request.body(), headers=headers,
        )
    except httpx.ConnectError:
        return JSONResponse({"error": {"code": "API_STARTING", "message": "API server is starting, please retry"}}, status_code=503)
    out = {k: v for k, v in r.headers.items() if k.lower() not in HOP_HEADERS}
    return Response(content=r.content, status_code=r.status_code, headers=out)
