# Agent Unrolled

**How machines learn** is a visual history of AI. Start with two intertwined spirals. Three models learn from the same 120 points. Switch between their decision boundaries and find the mistakes on 100 unseen points. Then follow a calendar example from predicting a meeting’s length to booking it with help from another agent.

## Read the web story

Serve the site from the repository root.

```sh
python -m http.server 3000 --directory site
```

Open [localhost:3000](http://localhost:3000). The site runs locally with plain HTML, CSS, JavaScript and bundled fonts. No package install, build step or API key is required. Use **Chapters** to jump to a diagram or reduce motion. Each example has **How it works** and **Python & sources** sections. You can link to them directly, for example [how attention works](http://localhost:3000/#transformers/explanation) or [the agent loop in Python](http://localhost:3000/#tool-using-agents/code).

| Chapter | What to look for |
| --- | --- |
| [Prediction](http://localhost:3000/#part-prediction) | Compare average misses in minutes, see which invitations a decision tree and a linear SVM get wrong, and watch k-means move its centers. |
| [Language](http://localhost:3000/#part-language) | Swap two verbs, compare word counts with word pairs, then train a small neural network to separate opposite corners. |
| [Memory](http://localhost:3000/#part-memory) | Compare two paths for a signal through a sentence. Mask future words and see attention redistribute. |
| [Generation](http://localhost:3000/#part-generation) | Test count models on unseen text, train an attention head to predict a city, and trace which details reach a chatbot. |
| [Action](http://localhost:3000/#part-action) | Filter openings, inspect the function call, then vary how many tools the agent may call before it has to stop. |
| [Delegation](http://localhost:3000/#part-delegation) | Compare calls for the same booking with and without a room specialist. Measure how many messages and rounds it takes peers to agree. |

Dates point to selected publications and releases. The ideas overlap in time. The charts with citations report the original studies’ results on their own tasks. The interactive figures use small synthetic examples, including fixed multipliers for memory retention, hand-picked query and key vectors, and deterministic replays of model decisions. The browser trains the classifiers, small feed-forward network, count models and single attention head locally.

Edit the story in [site/scenes.js](site/scenes.js), the technical notes in [site/chapters.js](site/chapters.js) and the published comparisons in [site/benchmarks.js](site/benchmarks.js). The opening classifier comparison runs in [site/spirals.js](site/spirals.js). The other diagrams are registered in [site/story.js](site/story.js).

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
