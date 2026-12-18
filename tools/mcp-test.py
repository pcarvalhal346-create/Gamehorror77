#!/usr/bin/env python3
"""Teste real de servidores MCP remotos (Streamable HTTP): initialize -> tools/list [-> tools/call].
Uso: python3 tools/mcp-test.py <url> [tool] [json-args]"""
import json, sys, urllib.request

def post(url, body, sid=None):
    h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18", "User-Agent": "forja-mcp-test/1.0"}
    if sid: h["Mcp-Session-Id"] = sid
    req = urllib.request.Request(url, json.dumps(body).encode(), h)
    with urllib.request.urlopen(req, timeout=60) as r:
        sid = r.headers.get("Mcp-Session-Id") or sid
        txt = r.read().decode()
    datas = [l[6:] for l in txt.splitlines() if l.startswith("data: ")]
    return (json.loads(datas[-1]) if datas else (json.loads(txt) if txt.strip() else None)), sid

url = sys.argv[1]
init, sid = post(url, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "forja-test", "version": "1"}}})
print("servidor:", init["result"]["serverInfo"])
post(url, {"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
tl, _ = post(url, {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, sid)
for t in tl["result"]["tools"]:
    print(f"- {t['name']}: {t.get('description', '')[:100]}")
if len(sys.argv) > 2:
    res, _ = post(url, {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": sys.argv[2], "arguments": json.loads(sys.argv[3] if len(sys.argv) > 3 else "{}")}}, sid)
    print(json.dumps(res, ensure_ascii=False, indent=1)[:6000])
