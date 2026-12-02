#!/usr/bin/env python3
"""Mo phong bam nut Node-RED Dashboard (ui_button) qua socket.io. Dung: press_button.py <node_id>"""
import json, sys, time, urllib.request
import socketio
nid = sys.argv[1]
flows = json.load(urllib.request.urlopen("http://localhost:1880/flows"))
node = next(n for n in flows if n["id"] == nid)
payload = json.loads(node["payload"]) if node.get("payloadType") == "json" else node["payload"]
sio = socketio.Client()
sio.connect("http://localhost:1880", socketio_path="ui/socket.io")
sio.emit("update-value", {"id": nid, "value": {"payload": payload, "topic": node.get("topic", "")}})
time.sleep(0.5)
sio.disconnect()
