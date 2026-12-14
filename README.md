# Agent Unrolled

**When does a chatbot become an agent?** Build one in Python, one decision at a time.

You need 30 minutes with Jo, on June 7 or 8, 2027, at or after 13:00 UTC. The calendar comes back with two openings on June 7. Both are too early. **Who decides to check June 8?**

| Version | After the same first lookup |
|---|---|
| Tool-enabled chat | Python asks for a report and sends no more tools. |
| Fixed workflow | Python moves to the next date in a loop. |
| LLM agent | Python returns the observation and offers the tools again. The model picks the next action. |

That's our working definition of agency. The model can pursue a goal by repeatedly choosing what to do with new information. The application controls the tools, executes permitted actions and sets the limits. A clarification, a failure report and a successful confirmation can all end a turn.

## Start here

Use Python 3.10+ and [uv](https://docs.astral.sh/uv/). From the repository root, run either interface.

```bash
uv run --locked jupyter lab notebooks/01-inference.ipynb
```

```bash
uv run --locked jupyter notebook notebooks/01-inference.ipynb
```

With pip, use an activated virtual environment and `python -m pip install -e .`. Then run `jupyter lab`.

Select **Restart Kernel and Run All Cells**. Each notebook stands alone and includes saved output. Expand folded setup cells to see the wiring. The diffs highlight what changed. The Python cells below them are runnable.

**Replay is the default.** No key is required. After installation, the examples run offline. A [small Python simulator](agent_unrolled/replay.py) recognizes specific prompts, checks the tool results and picks a branch. It can respond to a changed opening or a different checkpoint. It cannot interpret arbitrary language or demonstrate the abilities of a live model. The Python tools, SQLite writes and JSON checkpoints execute in both modes. All calendar data is local and fictional.

## Part I · Build the loop

| Notebook | Change one thing |
|---|---|
| [01 · Inference](notebooks/01-inference.ipynb) | Ask a follow-up without sending the first exchange. |
| [02 · Conversation](notebooks/02-chat-history.ipynb) | Run the same chat with and without history. Inspect the actual second request. |
| [03 · Tool calling](notebooks/03-tool-calling.ipynb) | Define a lookup, describe its arguments, execute it and return the result. Then take the tool away. |
| [04 · Agency](notebooks/04-agent-loop.ipynb) | Compare a programmed workflow with a model-directed loop. Add a June 7 opening and watch the next action change. |

In [04](notebooks/04-agent-loop.ipynb), the second user turn takes three inferences in the original replay. Each new lookup adds a call and a result to the next input.

```text
3 items   →  available_slots("2027-06-07")   →  09:00, 12:00
5 items   →  available_slots("2027-06-08")   →  13:30, 15:00
7 items   →  reply                           →  June 8 at 13:30 UTC
```

Change June 7 to include 14:00. The replay now finishes the turn after one lookup and a reply. A live model can take a different path. Check which time it recommends.

## Part II · What the application owns

| Notebook | Change one thing |
|---|---|
| [05 · Execution](notebooks/05-execution.ipynb) | Authorize a write, remove permission, cap tool calls and simulate a failed booking. Inspect SQLite after each attempt. |
| [06 · Persistence](notebooks/06-session-restart.ipynb) | Pause at a different step. Resume from disk, then retry with the same request ID. |
| [07 · Context](notebooks/07-context-compaction.ipynb) | Compare the full transcript with the input actually sent after removing a duplicate read. |

**[Epilogue · Follow the same decision through four open-source projects](docs/epilogue.md)**

Trace a lookup in smolagents, an approval in the OpenAI Agents SDK, a checkpoint in LangGraph and a receipt check in Pydantic AI.

## Where the history fits

The lessons follow dependencies. The ideas developed in parallel. [ReAct (2022)](https://arxiv.org/abs/2210.03629) already demonstrated interleaving actions with observations. OpenAI introduced [role-based chat in March 2023](https://openai.com/index/introducing-chatgpt-and-whisper-apis/) and [function calling in June 2023](https://openai.com/index/function-calling-and-other-api-updates/). We reconstruct these steps using the [Responses API introduced in March 2025](https://openai.com/index/new-tools-for-building-agents/).

## Live mode

Set `OPENAI_API_KEY` in your shell. Start Jupyter from that shell with live mode enabled. Requests use your API account and may incur charges.

```bash
AGENT_UNROLLED_MODE=live uv run --locked jupyter lab notebooks/04-agent-loop.ipynb
```

The project's default model is `gpt-6-luna`. Set `OPENAI_MODEL` to a Responses model available to your account with function calling support. The walkthrough uses `store=False`, keeps the history locally and sends it back on each pass. Live prompts and tool observations leave your machine. Use sample data and check saved notebook outputs before sharing.

In 02 and 05 set `interactive = True` in the indicated cell. In 04 call `chat(interactive=True)`. Type `/exit` to leave a chat. In 07 the baseline is always built offline and the follow-up uses the selected mode.

## Verify the walk

```bash
uv run --locked python -m unittest discover -s tests
uv run --locked python scripts/verify_notebooks.py
```

The tests cover request history, permissions, observations, refusals, retries, restart boundaries and compaction. The notebook check runs each lesson in a clean kernel in replay mode and compares its printed output with the saved example.
