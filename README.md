# Agent Unrolled

Explore two centuries of AI on one continuous timeline. Scroll from the fitted line in 1805 through neural networks, attention and language models to sixteen coding agents sharing a repository in 2026. Each of the 21 milestones has an animated diagram and a link to its historical source.

## Run the timeline

From the repository root, start a local static server.

```sh
python -m http.server 3000 --directory site
```

Open [localhost:3000](http://localhost:3000). The site uses plain HTML, CSS, JavaScript and local fonts. It needs no install, build step or API key.

- Scroll, swipe, drag the time axis or click a miniature to travel through the drawings. The left and right arrows step through the milestones. Home and End jump to the first and last.
- Use Play to advance automatically. The Index lists all milestones and includes a reduced motion setting.
- Open **Experiment & code** to try a related interactive example, inspect its mechanics or copy Python. Press Escape to return to the same point in time.

The dates mark individual publications or releases. Each milestone gets equal space on the axis. Ideas overlap and several developed in parallel. The diagrams illustrate their structure. Each cited comparison uses the original study’s task and metric. The experiments use small teaching examples and can simplify or adapt the historical architecture.

| Explore | What to watch |
| --- | --- |
| [Least squares](http://localhost:3000/#least-squares) | A fitted line minimizes squared prediction errors. |
| [Decision trees](http://localhost:3000/#id3) and [support vector machines](http://localhost:3000/#svm) | Compare splits, margins and classification mistakes. |
| [Recurrent networks](http://localhost:3000/#elman) and [LSTM](http://localhost:3000/#lstm) | Trace the path a signal takes across a sentence. |
| [Attention](http://localhost:3000/#alignment) and [the Transformer](http://localhost:3000/#transformer) | Watch translation alignments turn into connections between tokens. |
| [The agent loop](http://localhost:3000/#react/code) | See which decision runs next after a tool call. |
| [Agents as tools](http://localhost:3000/#specialists) and [parallel agents](http://localhost:3000/#shared-work) | Follow a delegated query and compare it with work shared through a repository. |

Edit dates, captions, links and experiment associations in [site/milestones.js](site/milestones.js). The [renderer](site/plot.js) draws the same geometry in the main view and the timeline. Drawings live in [foundations.js](site/foundations.js), [deep-art.js](site/deep-art.js) and [agent-art.js](site/agent-art.js). Longer explanations and code live in [scenes.js](site/scenes.js) and [chapters.js](site/chapters.js).

## Run the Python artifacts

The [examples](examples) directory contains standalone scripts using the Python 3.10+ standard library. Run them from the repository root.

```sh
./examples/classical.py
./examples/sequences.py
./examples/next_place.py
./examples/delegation.py
./examples/delegation.py timeout
```

The first script fits on 14 fictional invitations and scores the supervised models on eight separate cases. The second reproduces the word counts, retention and attention calculation. The third trains the four-word attention example. The last two commands compare a successful room check with a timeout. The specialist checks availability only. The scheduler writes to the sample people calendar.

The first notebook asks for the capital of France. From the second notebook on, the same user wants to book 30 minutes with Jo. Each notebook adds one capability the previous version lacked. By the end, you can interrupt the process, reopen it, and inspect the meeting it actually recorded in a local SQLite calendar. The calendar contains sample availability for two people. All times are UTC.

## Run the notebooks

Use Python 3.10 or later. From a clone of this repository, you can launch the first notebook with uv:

```bash
uv run jupyter lab notebooks/01-inference.ipynb
```

For the Jupyter Notebook interface, use `uv run --with notebook jupyter notebook notebooks/01-inference.ipynb`. With pip, activate a virtual environment, run `python -m pip install -e .`, and then `jupyter lab notebooks/01-inference.ipynb`.

Choose **Restart Kernel and Run All Cells**. Each notebook runs independently and includes its saved output. The default **replay** mode supplies hand-authored model responses so the walk can run offline after installation. Python still executes the tools, records bookings, and writes and reloads the checkpoint.

## The walk

| Module | What you can see in the code |
| --- | --- |
| [01 · One inference](notebooks/01-inference.ipynb) | One string goes into a single OpenAI Responses call and text comes back. Inspect what the application supplies and where `instructions` fits. |
| [02 · From Q&A to a chatbot](notebooks/02-chat-history.ipynb) | Put inference inside a read/reply loop. Try the same two messages with independent requests, then send a message list and see what “June 7 or 8” refers to. |
| [03 · One tool call](notebooks/03-tool-calling.ipynb) | Write a local availability lookup, expose its argument schema, execute the model's request, and match the result by call ID. |
| [04 · The agent loop](notebooks/04-agent-loop.ipynb) | Keep chatting until `/exit`. Inside one turn the model can check another date, book a slot, ask for clarification, or return an answer. Inspect the calendar after the reply. |
| [05 · Session restart](notebooks/05-session-restart.ipynb) | Stop after two availability checks, reopen the calendar and conversation from disk, and resume with the remaining tool budget. |
| [06 · Context compaction](notebooks/06-context-compaction.ipynb) | Drop a redundant availability read from the next model input. Keep the booking, the observations around it, and the unfinished turn. |

Follow the second user turn in modules 02 through 05. The user specifies **June 7 or 8, 2027, at or after 13:00 UTC**. June 7 has openings, but both are too early. June 8 has two eligible times. The agent can use that first result to decide to check the second day, then call the booking tool and give the user a confirmation. The replay takes this path. In live mode the model chooses its own actions.

The build order lets you inspect each capability on its own. Historically, the pieces overlapped. ReAct demonstrated an action-and-observation loop in 2022. In 2023, role-tagged chat messages and structured function calls became familiar API primitives. [ReAct](https://arxiv.org/abs/2210.03629) · [Chat Completions launch](https://openai.com/index/introducing-chatgpt-and-whisper-apis/) · [Function calling launch](https://openai.com/index/function-calling-and-other-api-updates/)

## Try a live model

Set `OPENAI_API_KEY` in your shell, then enable live mode before launching Jupyter:

```bash
export AGENT_UNROLLED_MODE=live
uv run jupyter lab notebooks/01-inference.ipynb
```

The live path uses `OpenAI()` and the Responses API. The default model is `gpt-6-luna`. Set `OPENAI_MODEL` to try another Responses model with function calling. The calendar stays local in both modes. In module 04, set `interactive = True` in the chat cell to type your own turns. Enter `/exit` to close the session.

## Compare with an open-source runtime

Pause after the first day's availability comes back. Where can you see the user's time constraint, the observation, and the tools available for the next decision in [smolagents](https://github.com/huggingface/smolagents/blob/474bb3314bb6b6e18d8a743f5f6582c06dd3b6e2/src/smolagents/agents.py#L542-L607)? Then take the interruption from module 05 and trace the equivalent [LangGraph checkpoint](https://docs.langchain.com/oss/python/langgraph/persistence). Which state would you inspect to tell whether the meeting was already booked?
