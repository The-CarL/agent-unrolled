const chatApi = "https://openai.com/index/introducing-chatgpt-and-whisper-apis/";
const modelState = "https://developers.openai.com/api/docs/guides/conversation-state";
const toolApi = "https://openai.com/index/function-calling-and-other-api-updates/";
const react = "https://arxiv.org/abs/2210.03629";

export const chapters = [
  {
    title: "A rule can come from examples",
    years: "1959–1995",
    landmark: "Samuel’s checkers",
    summary: "Fitting rules to examples moved some of the work of specifying behavior into the data. One program could adapt to new observations, and how it did on unseen data became part of deciding whether it worked. The features people supplied still shaped what it could learn.",
    change: "The developer chooses a model family and an objective. The training data helps determine which rule the program uses.",
    limit: "A cutoff can capture a preference for later meetings. It has no feature for who is invited or whether the room is free.",
    milestones: [
      {
        year: "1959",
        title: "Checkers improves through play",
        body: "Arthur Samuel describes programs that improve their play by reusing past positions or adjusting how they score a board.",
        url: "https://doi.org/10.1147/rd.33.0210",
      },
      {
        year: "1986",
        title: "Examples grow into decision trees",
        body: "Ross Quinlan describes ID3, which uses the information in labeled examples to choose splits in a tree.",
        url: "https://doi.org/10.1007/BF00116251",
      },
      {
        year: "1995",
        title: "A margin defines a classifier",
        body: "Corinna Cortes and Vladimir Vapnik describe support-vector networks, including a way to learn a separating boundary when training examples overlap.",
        url: "https://doi.org/10.1007/BF00994018",
      },
    ],
    technical: "We have labeled examples of someone accepting or rejecting meetings at different hours. Training picks the integer cutoff with the fewest classification errors. Inference applies that cutoff to new slots, including the three examples held out from fitting.",
    code: `def predict(hour, cutoff):
    return hour >= cutoff

def mistakes(cutoff):
    return sum(predict(hour, cutoff) != accepted for hour, accepted in TRAINING)

cutoff = min(range(24), key=mistakes)`,
    artifacts: [
      { label: "Fit a meeting preference in Python", path: "examples/learned_threshold.py" },
    ],
    sources: [
      { label: "An Introduction to Statistical Learning", url: "https://www.statlearning.com/" },
    ],
  },
  {
    title: "Layers learn how inputs interact",
    years: "1958–2012",
    landmark: "AlexNet",
    summary: "Neural networks also learn from examples. Training hidden layers lets them learn intermediate features for the task. AlexNet showed what that could mean for image recognition at scale. Architectures and objectives suited to text would extend the same idea to language.",
    change: "An intermediate layer can learn different transformations of the same inputs and pass them to the next layer.",
    limit: "A network can fit every sample in a toy dataset. To learn whether it will generalize, test on data it did not train on.",
    milestones: [
      {
        year: "1958",
        title: "The perceptron adapts its weights",
        body: "Frank Rosenblatt publishes a model of pattern recognition whose behavior depends on adjustable connections.",
        url: "https://europepmc.org/article/MED/13602029",
      },
      {
        year: "1986",
        title: "Backpropagation adjusts hidden layers",
        body: "David Rumelhart, Geoffrey Hinton, and Ronald Williams show how propagating error derivatives back through a network lets intermediate units learn representations.",
        url: "https://doi.org/10.1038/323533a0",
      },
      {
        year: "2012",
        title: "Deep networks change ImageNet results",
        body: "AlexNet uses GPUs to train a deep convolutional network and substantially reduces classification error in the 2012 competition.",
        url: "https://proceedings.neurips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html",
      },
    ],
    technical: "Can we flag when exactly one of the host and Jo is free? That pattern needs more than one straight boundary. The Python example adjusts weights in both layers using the error on each label. The reported predictions show the fit on those four training examples.",
    code: `def forward(inputs, hidden_weights, output_weights):
    hidden = [activate(inputs, weights) for weights in hidden_weights]
    return hidden, activate(hidden, output_weights)

weights = train()
_, prediction = forward((0, 1), *weights)`,
    artifacts: [
      { label: "Train a one-hidden-layer network", path: "examples/hidden_layer.py" },
    ],
    sources: [
      { label: "Backpropagation paper", url: "https://doi.org/10.1038/323533a0" },
    ],
  },
  {
    title: "Text generation becomes a conversation",
    years: "2017–2023",
    landmark: "Transformer",
    summary: "Large pretrained language models made text generation reusable across many tasks. Chat interfaces and role-tagged messages let applications carry meaning across turns by supplying earlier context. A goal stated in one turn can now guide a reply several turns later.",
    change: "Role-tagged context lets one model call continue what a previous call started.",
    limit: "Conversation history lets a model refer back to the request. The app still needs a way to read availability or record a booking.",
    milestones: [
      {
        year: "2017",
        title: "Transformers rely on attention",
        body: "Attention Is All You Need introduces an attention-based architecture and tests it on machine translation.",
        url: "https://arxiv.org/abs/1706.03762",
      },
      {
        year: "2020",
        title: "GPT-3 learns from examples in the prompt",
        body: "The paper shows one pretrained language model adapting to many tasks from examples in its input, without updating weights during the task.",
        url: "https://arxiv.org/abs/2005.14165",
      },
      {
        year: "2022",
        title: "Follow-up questions become a product interface",
        body: "The ChatGPT preview puts dialogue and follow-up questions at the center of the interaction.",
        url: "https://openai.com/index/chatgpt/",
      },
      {
        year: "2023",
        title: "Chat messages reach the API",
        body: "OpenAI's Chat Completions launch gives developers an interface that takes a sequence of messages with roles.",
        url: chatApi,
      },
    ],
    technical: "A pretrained model can generate a reply token by token. Notebook 01 makes one hosted inference request. Both versions in notebook 02 have a read-and-reply loop. The second sends earlier messages, so ‘June 7 or 8’ refers to the meeting the user already requested. Model weights stay fixed across the two calls.",
    code: `messages = []

while (text := read_user().strip()) != "/exit":
    messages.append({"role": "user", "content": text})
    response = client.responses.create(model=MODEL, input=messages, store=False)
    print("Assistant:", response.output_text)
    messages.append({"role": "assistant", "content": response.output_text})`,
    artifacts: [
      { label: "One inference", path: "notebooks/01-inference.ipynb" },
      { label: "Chat with and without history", path: "notebooks/02-chat-history.ipynb" },
    ],
    sources: [
      { label: "OpenAI conversation state", url: modelState },
      { label: "Responses API reference", url: "https://developers.openai.com/api/reference/resources/responses/methods/create" },
    ],
  },
  {
    title: "An observation can change the next move",
    years: "1995–2025",
    landmark: "ReAct",
    summary: "Tool calling gave language-model applications a way to act on a goal. ReAct had already shown why feeding the result of an action back into the model mattered. A single user request could lead to several decisions informed by fresh observations, with a reply at the end.",
    change: "Within a turn, the model can use a tool's result to choose another action. The application owns tool access, execution, and the stopping budget.",
    limit: "Calls can fail or return misleading data. Store the observation and the action it belongs to so an interrupted turn can resume with its remaining budget.",
    milestones: [
      {
        year: "1995",
        title: "Agent research predates language models",
        body: "Michael Wooldridge and Nicholas Jennings survey software agents and discuss autonomy, reactivity, and goal-directed behavior.",
        url: "https://www.cs.ox.ac.uk/people/michael.wooldridge/pubs/ker95/ker95-html.html",
      },
      {
        year: "2022",
        title: "ReAct alternates reasoning and action",
        body: "The ReAct preprint demonstrates language-model actions that bring back observations and inform subsequent choices. It predates the ChatGPT public preview.",
        url: react,
      },
      {
        year: "2023",
        title: "Models request functions in JSON",
        body: "OpenAI introduces API function calling. The model emits arguments for a named function and the application can execute it.",
        url: toolApi,
      },
      {
        year: "2025",
        title: "Some tools move behind the API",
        body: "The Responses API launches with built-in web search and file search. An application can also keep its own tool execution explicit.",
        url: "https://openai.com/index/new-tools-for-building-agents/",
      },
    ],
    technical: "The June 7 openings miss the user's 13:00 UTC cutoff. The model sees that result and can check June 8 before requesting a booking. Python pairs each result with its call ID and saves the unfinished turn for restart. Compaction reduces the history sent on the next request while keeping the full record and the evidence of the booking.",
    code: `# Core loop adapted from notebook 04.
def run_turn(history, tools, functions, remaining):
    while True:
        options = {"tools": tools, "parallel_tool_calls": False} if remaining > 0 else {}
        response = client.responses.create(
            model=MODEL, input=history, instructions=instructions, store=False, **options
        )
        history.extend(item.to_dict(mode="json", exclude_none=True) for item in response.output)
        calls = [item for item in response.output if item.type == "function_call"]
        if not calls:
            return response.output_text

        call, = calls
        result = functions[call.name](**json.loads(call.arguments))
        history.append({
            "type": "function_call_output", "call_id": call.call_id,
            "output": json.dumps(result),
        })
        remaining -= 1`,
    artifacts: [
      { label: "One function call", path: "notebooks/03-tool-calling.ipynb" },
      { label: "A model-directed calendar loop", path: "notebooks/04-agent-loop.ipynb" },
      { label: "Restart an unfinished turn", path: "notebooks/05-session-restart.ipynb" },
      { label: "Compact old context", path: "notebooks/06-context-compaction.ipynb" },
    ],
    sources: [
      { label: "OpenAI function calling", url: "https://developers.openai.com/api/docs/guides/function-calling" },
      { label: "smolagents loop source", url: "https://github.com/huggingface/smolagents/blob/474bb3314bb6b6e18d8a743f5f6582c06dd3b6e2/src/smolagents/agents.py#L542-L607" },
      { label: "LangGraph checkpointers", url: "https://docs.langchain.com/oss/python/langgraph/checkpointers" },
    ],
  },
  {
    title: "A team needs a coordination rule",
    years: "1987–2026",
    landmark: "Compiler team",
    summary: "In an early swarm simulation, a flock formed from each bird following its neighbors. Modern agent teams can coordinate through messages, handoffs, or shared work. In a 2026 compiler project, coding agents used a Git repository to claim tasks, and tests told them when their changes worked together.",
    closing: "In ReAct, a search result could change one model’s next move. In the compiler project, a failing test could redirect work across a shared repository. The feedback loop is recognizable in both. What changed is whose observation can steer whose next decision.",
    change: "Separate actors can hold distinct context and tools and communicate through a defined handoff or shared state.",
    limit: "More actors add communication, cost, and ways to disagree. Access to shared resources, termination, and responsibility for a final action still need a design.",
    milestones: [
      {
        year: "1987",
        title: "Flocking emerges from local rules",
        body: "Craig Reynolds publishes Boids, in which simulated birds follow local rules for avoiding collisions, matching velocity, and staying near flockmates.",
        url: "https://www.red3d.com/cwr/papers/1987/boids.html",
      },
      {
        year: "2023",
        title: "Agents communicate through conversation",
        body: "The AutoGen paper describes configurable agents that can combine language models, tools, and human input in a shared workflow.",
        url: "https://arxiv.org/abs/2308.08155",
      },
      {
        year: "2024",
        title: "Handoffs become a runnable pattern",
        body: "OpenAI's experimental Swarm repository illustrates how one agent can hand control to another. Local-rule swarm simulation is a separate coordination pattern.",
        url: "https://github.com/openai/swarm",
      },
      {
        year: "2026",
        title: "A compiler becomes shared work",
        body: "Nicholas Carlini describes a team of Claude instances working in separate copies of one compiler repository. Task locks helped divide the work, while shared tests exposed integration failures.",
        url: "https://www.anthropic.com/engineering/building-c-compiler",
      },
    ],
    technical: "The browser shows central collection and peer exchange. In the first, a coordinator gathers organizer, Jo, and room availability. In the second, neighbors share their candidate slots. The Python script runs the peer rule. Two rounds propagate the room's constraint to the organizer, leaving 15:00 UTC. Both designs use deterministic rules.",
    code: `def exchange(availability, neighbors):
    return {
        peer: slots.intersection(*(availability[neighbor] for neighbor in neighbors[peer]))
        for peer, slots in availability.items()
    }`,
    artifacts: [
      { label: "Simulate peer availability", path: "examples/peer_availability.py" },
    ],
    sources: [
      { label: "Compiler built by parallel agents", url: "https://github.com/anthropics/claudes-c-compiler" },
      { label: "Boids rules and demos", url: "https://www.red3d.com/cwr/boids/" },
      { label: "OpenAI Agents SDK handoffs", url: "https://openai.github.io/openai-agents-python/handoffs/" },
    ],
  },
];
