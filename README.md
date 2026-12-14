# agent-unrolled

**How does one user message turn into several model calls?** Follow a request to book 30 minutes with Jo, from the first clarification to the row Python writes in SQLite.

## Start here

From a clone with Python 3.10+ and [uv](https://docs.astral.sh/uv/), run:

```bash
uv run python agent.py
```

Open [agent.py](agent.py) alongside the output. The outer loop takes a user message. The inner loop asks the model what to do next. When it requests a function, Python runs it and returns the result with the same `call_id`. When the model replies in text, the turn ends.

The two user messages produce **five responses, two lookups and one booking**. The first day has openings, but they're too early. The second has a 13:30 slot. Look for the last line: `Stored: [('2027-06-08T13:30Z',)]`. That's a query against the local calendar, independent of the assistant's reply. All times are UTC.

**No key needed.** Replay uses scripted model decisions. The tools, SQLite writes and checkpoint reads are real. After installing dependencies, replay works offline.

## Watch the same booking

Open [site/index.html](site/index.html) in a browser **from the downloaded repository**. No server, install or API key. GitHub's file view shows the HTML source.

![The booking step: highlighted Python call, changed calendar slot and paired tool result](site/trace-preview.png)

Step forward with **→** or press **Play**. At step 4, compare the calendar with **Inspect JSON**: you can see June 8, but the model has only seen June 7. At step 6, the calendar changes before the confirmation appears. **Compare runs** jumps to the outcome of any experiment.

The viewer plays back [recorded runs](experiments/export.py) of [loop.py](agent_unrolled/loop.py), the resumable version of the short script. Its highlighted lines come from that file.

## Walk through the code

```bash
uv run jupyter lab notebooks/00-short-walk.ipynb
```

Choose **Restart Kernel and Run All Cells**. Each notebook stands alone and includes saved output. With pip, activate a virtual environment, run `python -m pip install -e .`, then `jupyter lab notebooks/00-short-walk.ipynb`.

| Notebook | Question to follow |
| --- | --- |
| [00 · The short walk](notebooks/00-short-walk.ipynb) | How do all six pieces fit together in one notebook? |
| [01 · One inference](notebooks/01-inference.ipynb) | What goes into a single model call? |
| [02 · Chat history](notebooks/02-chat-history.ipynb) | How does the model know what “June 7 or 8” refers to? |
| [03 · One tool call](notebooks/03-tool-calling.ipynb) | Who runs the calendar function, and how does its result get back? |
| [04 · The agent loop](notebooks/04-agent-loop.ipynb) | Why can one turn contain two reads and a write? |
| [05 · Session restart](notebooks/05-session-restart.ipynb) | Can you quit after the reads and resume with the right tool budget? |
| [06 · Context compaction](notebooks/06-context-compaction.ipynb) | Which repeated observation can you omit without losing a fresh check or a write? |

## Change the calendar

```bash
uv run python -m experiments.evaluate
uv run python -m experiments.evaluate --case failure --json
```

Each case starts with a fresh calendar. The user asks for the **earliest** shared opening on June 7 or 8, 2027, at or after 13:00. Predict the outcome before you run it.

| Case | What changes | What fixed replay does |
| --- | --- | --- |
| `default` | Original calendar | Books June 8 at 13:30. **Pass.** |
| `earlier` | Add June 7 at 13:30 | Misses the earlier day. |
| `removed` | Remove June 8 at 13:30 | Requests the missing slot instead of 15:00. |
| `none` | Remove all qualifying slots | Attempts a write even though the calendar should stay empty. |
| `failure` | June 8 lookup times out once | Books the right time without evidence it was free. |
| `budget` | Allow two actions | Spends both on reads and stops when the script expects another tool. |

**Five failures are intentional.** The same script cannot adapt to changed observations. The [grader](experiments/evaluate.py) checks stored rows, attempted writes and prior lookups. It doesn't score the wording of a reply or measure a live model's ability. For a useful exercise, compare `default` with `failure`: the two calendars end up identical. Which message makes their grades different?

## Optional labs

Run any file directly, for example `uv run python labs/08-recovery.py`. Each uses local data and assertions. Where Python chooses a policy, the code shows the choice explicitly.

| Lab | What to look for |
| --- | --- |
| [07 · Permissions](labs/07-permissions.py) | Reject a write when the user only asked to check. |
| [08 · Recovery](labs/08-recovery.py) | Lose a receipt after commit, reopen SQLite and recover it without rebooking. |
| [09 · Observability](labs/09-observability.py) | Time local steps and count responses, actions and history items. |
| [10 · Evaluations](labs/10-evaluations.py) | Catch a lucky booking that passes a row-only check. |
| [11 · Planning](labs/11-planning.py) | Compare reading both days with stopping after a qualifying first day. |
| [12 · Retrieval](labs/12-retrieval.py) | Bring Jo's preference into the request and see which time qualifies. |
| [13 · Delegation](labs/13-delegation.py) | Give a helper its own history and read-only access. |
| [14 · Parallelism](labs/14-parallelism.py) | Run two reads concurrently, then make one serial write. |
| [15 · Harness](labs/15-harness.py) | Combine step limits, write checks, checkpoints and a calendar audit. |

## Try a live model

Set `OPENAI_API_KEY` and choose a function-calling Responses model with `OPENAI_MODEL` in your shell. Live requests can incur charges. The example calendar stays local.

```bash
AGENT_UNROLLED_MODE=live uv run python agent.py
AGENT_UNROLLED_MODE=live uv run jupyter lab notebooks/04-agent-loop.ipynb
uv run python -m experiments.evaluate --case earlier --live
```

In notebook 04, set `interactive = True` in the optional chat cell to type your own messages. Enter `/exit` to finish. Live decisions can differ from replay. The experiment runner requires its own `--live` flag even if the environment selects live mode. The browser viewer always uses offline data.

## Find the loop in larger systems

- After a tool returns, follow [smolagents' step loop](https://github.com/huggingface/smolagents/blob/474bb3314bb6b6e18d8a743f5f6582c06dd3b6e2/src/smolagents/agents.py#L542-L607) and [the OpenAI Agents SDK's next-step branches](https://github.com/openai/openai-agents-python/blob/bad1b666776cb63989639ea02151fdad612818fb/src/agents/run.py#L1360-L1376). Where does each decide to continue?
- In [Codex's turn loop](https://github.com/openai/codex/blob/8b7448bd1489ccff187abb4d59a35809f9fd020d/codex-rs/core/src/session/turn.rs#L702-L798), which signals besides the model can trigger another step?
- Compare notebook 05 with [LangGraph checkpoints](https://docs.langchain.com/oss/python/langgraph/persistence). What would you inspect to distinguish an interrupted turn from a completed write?

For the history behind the exercise, see [ReAct](https://arxiv.org/abs/2210.03629), [chat messages](https://openai.com/index/introducing-chatgpt-and-whisper-apis/) and [function calling](https://openai.com/index/function-calling-and-other-api-updates/).

## Verify a change

```bash
uv run python -m unittest discover -v
```

The tests run the notebooks in fresh interpreters, exercise the scripts and check that the viewer matches the replay output and Python source. After changing the loop or scenarios, run `uv run python -m experiments.export` to regenerate the viewer data. Use `--check` to detect stale data without writing it.
