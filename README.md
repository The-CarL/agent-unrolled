# agent-unrolled

Build an LLM agent in Python from a single model call. Follow each pass through the loop as the model uses conversation history to choose a tool, ask for clarification, or return an answer.

## Run the notebooks

Use Python 3.10 or later in a terminal.

```bash
git clone https://github.com/The-CarL/agent-unrolled.git
cd agent-unrolled
python -m venv .venv
source .venv/bin/activate
python -m pip install -e .
jupyter lab notebooks/01-inference.ipynb
```

On Windows PowerShell, activate the environment with `.venv\Scripts\Activate.ps1`. In JupyterLab, select the Python kernel from this environment and choose **Run → Run All Cells**. Each notebook starts from an empty kernel and includes its example output. **Restart Kernel and Run All Cells** resets a replay to its first response.

The default **replay** mode runs offline after installation. It uses hand-authored model responses and a saved public search passage. Local document search, tool execution, checkpointing, and compaction run as Python code. The fixtures give every reader the same decisions to inspect.

## The walk

| Module | What you build | What to look for |
| --- | --- | --- |
| [01 · One inference](notebooks/01-inference.ipynb) | Send one question through the Responses interface. | Which information reaches the model in this request? |
| [02 · Chat history](notebooks/02-chat-history.ipynb) | Carry the user's and assistant's messages into the next request. | How does “the free plans” acquire a meaning? |
| [03 · One tool call](notebooks/03-tool-calling.ipynb) | Advertise a Python function, execute the requested arguments, and return its result. | Which ID links the observation to the call? Who decides what comes next? |
| [04 · The agent loop](notebooks/04-agent-loop.ipynb) | Run a chat until `/exit`. Inside each turn the model chooses its next action from the goal, instructions, tools, and history. | What prompts another lookup? When does the agent answer, ask, or report that it's stuck? |
| [05 · Session restart](notebooks/05-session-restart.ipynb) | Checkpoint an unfinished turn, discard the in-memory session, and resume from disk. | Which work and how much of the lookup budget survive? |
| [06 · Context compaction](notebooks/06-context-compaction.ipynb) | Remove repeated evidence from the model input while preserving the complete session record. | Which tool calls and results must travel together? |

The running example is a sales engineer checking whether a fictional product offers twice Slack's searchable message history. The first internal hit says **180 days of retention**. The agent has to decide whether that establishes how far back a customer can **search**. A narrow follow-up retrieves the missing policy. The task supplies the example data. The loop accepts the instructions, tool schemas, and Python functions you give it. [Sample internal docs](agent_unrolled/data/docs) · [Slack's public policy](https://slack.com/help/articles/27204752526611-Feature-limitations-on-the-free-version-of-Slack)

The build follows capabilities that came together in early LLM applications. ReAct demonstrated an action-and-observation loop in 2022. In 2023, role-tagged chat messages and structured function calls became familiar API primitives. The notebooks use today's SDK so you can rebuild those steps in one environment. [ReAct](https://arxiv.org/abs/2210.03629) · [Chat Completions launch](https://openai.com/index/introducing-chatgpt-and-whisper-apis/) · [Function calling launch](https://openai.com/index/function-calling-and-other-api-updates/)

## Try a live model

Set `OPENAI_API_KEY` in your shell and enable live mode before starting Jupyter. For live public search, also set `TAVILY_API_KEY`. Keys belong in the environment. The notebooks read them there.

```bash
export AGENT_UNROLLED_MODE=live
jupyter lab notebooks/04-agent-loop.ipynb
```

The live path uses the official OpenAI Python SDK with `gpt-6-luna`. Set `OPENAI_MODEL` to use another Responses API model with function calling. In module 04, set `interactive = True` and run that cell to type your own messages. Enter `/exit` at the prompt to close the chat. Wording, tool order, and web results can vary. To return to the saved examples, set `AGENT_UNROLLED_MODE=replay` before launching a new Jupyter session.

## Compare the primitive with an open-source runtime

Pause at a tool result in the fourth notebook. The model needs to decide whether the evidence answers the question. Follow the same point through the [smolagents loop](https://github.com/huggingface/smolagents/blob/474bb3314bb6b6e18d8a743f5f6582c06dd3b6e2/src/smolagents/agents.py#L542-L607). Then take the interruption from module 05 and trace the equivalent [LangGraph checkpoint](https://docs.langchain.com/oss/python/langgraph/persistence). Where do you see the goal, the latest observation, and the remaining work when execution resumes?
