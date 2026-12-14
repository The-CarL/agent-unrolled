# One booking, four places to look in the source

> Book 30 minutes with Jo on June 7 or 8, 2027. Pick the earliest time we're both free at or after 13:00 UTC.

Here's the whole run in three tool calls.

```text
available_slots("2027-06-07")         → 09:00, 12:00
available_slots("2027-06-08")         → 13:30, 15:00
book_meeting("2027-06-08", "13:30")   → 2027-06-08T13:30Z
```

Look at the gap between each pair of lines. Who chose the next day? Who allowed the write? What survives a restart? What proves the meeting exists?

Follow those questions through four open-source implementations. Each link points to a specific revision. The examples below show how we'd apply each library to our calendar.

## 1 · Who decided to check June 8?

In [the agent loop](../notebooks/04-agent-loop.ipynb), Python returned the first observation to the model with the lookup tool still available. The model could ask for another date or reply to the user.

In **smolagents**, follow the June 7 result into [`memory_step.observations`](https://github.com/huggingface/smolagents/blob/cc4678498680a31d22755137c40b4d62e78c2ff1/src/smolagents/agents.py#L1438-L1444). The [outer loop](https://github.com/huggingface/smolagents/blob/cc4678498680a31d22755137c40b4d62e78c2ff1/src/smolagents/agents.py#L571-L606) appends the step to memory. On the next pass, [`ToolCallingAgent`](https://github.com/huggingface/smolagents/blob/cc4678498680a31d22755137c40b4d62e78c2ff1/src/smolagents/agents.py#L1278-L1315) turns that memory back into messages and supplies the tools to the model.

In live mode, change the request to “June 7 only.” Given the same first lookup, checking June 8 would now violate the request. That's why the next decision needs both the observation and the user's words.

## 2 · Can the model book the slot?

June 8 has two openings. The model picks 13:30. In [the execution notebook](../notebooks/05-execution.ipynb), the application controls whether a write can run.

The **OpenAI Agents SDK** lets a function tool [require approval](https://github.com/openai/openai-agents-python/blob/bad1b666776cb63989639ea02151fdad612818fb/src/agents/tool.py#L516-L525). We could leave both lookups unrestricted and set `needs_approval=True` on `book_meeting`. The [runner](https://github.com/openai/openai-agents-python/blob/bad1b666776cb63989639ea02151fdad612818fb/src/agents/run.py#L1319-L1368) can then return a pending approval to the application. Compare that branch with the entire instruction for another pass through the loop.

```python
if isinstance(turn_result.next_step, NextStepRunAgain):
    continue
```

An approval pause gives the user a chance to review the selected slot before SQLite changes.

## 3 · Where would execution resume?

Pause [the session](../notebooks/06-session-restart.ipynb) after both lookups, before the booking. Our [`save_session()`](../agent_unrolled/session.py) preserves the observations and the remaining tool budget.

In **LangGraph**, give the graph a persistent checkpointer. The [loop records a checkpoint](https://github.com/langchain-ai/langgraph/blob/5bb7f06ed48dbf032e1d072de27cbcf4f2c6d5a1/libs/langgraph/langgraph/pregel/_loop.py#L803-L815) at a step boundary. Call [`graph.get_state(config)`](https://github.com/langchain-ai/langgraph/blob/5bb7f06ed48dbf032e1d072de27cbcf4f2c6d5a1/libs/langgraph/langgraph/pregel/main.py#L1480-L1496) for the same thread and inspect [two snapshot fields](https://github.com/langchain-ai/langgraph/blob/5bb7f06ed48dbf032e1d072de27cbcf4f2c6d5a1/libs/langgraph/langgraph/types.py#L784-L801).

- `values` holds the state the graph recorded. We'd keep the dates, cutoff and lookup results here.
- `next` names the nodes scheduled to run. If a model node follows the lookup node, the next decision still belongs to the model.

## 4 · Did the meeting happen?

Imagine the process crashed after SQLite committed the booking and before Python saved the next checkpoint. On restart, [`receipt_for(db, request_id)`](../agent_unrolled/calendar.py) can recover the original meeting ID. Reusing the request ID also prevents a retry from taking the 15:00 opening.

In **Pydantic AI**, an [output validator](https://github.com/pydantic/pydantic-ai/blob/cac520ad1d459f478007bbf270d15a419817b76a/pydantic_ai_slim/pydantic_ai/agent/__init__.py#L3456-L3491) can receive both the proposed confirmation and application dependencies. We'd look up the receipt and compare the day, time and meeting ID. If the answer says 15:00 while the receipt says 13:30, raise `ModelRetry` to request a corrected answer. The calendar already has the right booking.

**One last experiment.** After [compacting the conversation](../notebooks/07-context-compaction.ipynb), try to recover the booking from the calendar using just the request ID. Which facts belong in the next model input, and which belong in durable storage?
