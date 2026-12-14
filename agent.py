"""Two turns, one local calendar. Run with: uv run python agent.py"""

import json

from agent_unrolled.calendar import SCHEMAS, available_slots, book_meeting, open_calendar
from agent_unrolled.model import MODEL, make_client, mode

client = make_client("loop")
db = open_calendar()
functions = {"available_slots": available_slots, "book_meeting": book_meeting}
history = []
turns = [
    "Book a 30-minute meeting with Jo.",
    "June 7 or 8, 2027, at or after 13:00 UTC. Pick the earliest time we are both free.",
]

print("Mode:", mode())
for turn, text in enumerate(turns):
    print("You:", text)
    history.append({"role": "user", "content": text})
    budget = 0 if turn == 0 else 4  # Ask for dates before offering the calendar.

    for remaining in range(budget, -1, -1):
        tools = SCHEMAS if remaining else []
        reply = client.responses.create(
            model=MODEL, input=history, tools=tools, parallel_tool_calls=False,
            store=False, include=["reasoning.encrypted_content"],
            instructions="Ask for missing constraints. Honor the window. Confirm only with a receipt.",
        )
        if reply.status != "completed":
            raise RuntimeError(reply.status)
        history.extend(reply.output)

        calls = [item for item in reply.output if item.type == "function_call"]
        if not calls:
            print("Assistant:", reply.output_text)
            break

        call, = calls
        if call.name not in {tool["name"] for tool in tools}:
            raise ValueError(f"Tool not offered: {call.name}")
        args = json.loads(call.arguments)
        result = functions[call.name](db, **args)
        print(call.name, args, "→", result)
        history.append({
            "type": "function_call_output", "call_id": call.call_id,
            "output": json.dumps(result),
        })

print("Stored:", db.execute("SELECT meeting_id FROM slots WHERE meeting_id IS NOT NULL").fetchall())
db.close()
