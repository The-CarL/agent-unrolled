# Agent Unrolled

**From prediction to agency** is an interactive history of how AI systems gained new capabilities. Scroll through five turning points as a field of particles takes the shape of the system at work. The dates mark selected publications and product milestones. Several of these research traditions developed alongside one another.

## Read the web story

From the repository root, start a static web server:

```sh
python -m http.server 3000 --directory site
```

Open [localhost:3000](http://localhost:3000). The experiments and fonts run locally, including on a phone-sized screen. The site uses plain HTML, CSS, and JavaScript and needs no package install, model key, or build step. External readings and source links open on the web.

| Turning point | Try it in the browser |
| --- | --- |
| Statistical learning · 1959 | Fit a decision boundary to labeled examples, then classify a new proposal. |
| Neural networks · 2012 | Train a small network and switch between the input space and the features its hidden layer learned. |
| Language models · 2017 | Inspect how adding context changes a next-word distribution in a small count model. Follow the notebook to make an actual model call. |
| Tool-using agents · 2022 | Step through a simulated calendar turn. Change the tool budget and see when the system has to stop. |
| Agent teams · 2026 | Compare a central coordinator with peer exchange. Inspect what happens when one participant has missing or conflicting information. |

Scroll, swipe, or press the arrow keys to move through the story. Select a year to jump to a chapter. **Chapters** includes a reduced motion setting, and the optional sound uses Web Audio.

Open **Explore the mechanics** to try a local experiment, inspect the Python and notebooks, or read the historical sources. Press Escape to return to the same point in the story. You can link to individual views such as [the agent loop in Python](http://localhost:3000/#tool-using-agents/code).

Edit the story in [site/scenes.js](site/scenes.js) and the technical notes and sources in [site/chapters.js](site/chapters.js). The visual experiments live in [site/exhibits.js](site/exhibits.js).

## Run the Python artifacts

The [examples](examples) directory contains standalone standard-library scripts for the fitted threshold, a neural network, and peer coordination. For example:

```sh
python examples/hidden_layer.py
```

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
