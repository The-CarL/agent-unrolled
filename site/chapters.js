const classical = { label: "Fit four models on fourteen invitations", path: "examples/classical.py" };
const sequences = { label: "From word counts to attention", path: "examples/sequences.py" };
const inference = { label: "One hosted inference", path: "notebooks/01-inference.ipynb" };
const reference = { label: "An Introduction to Statistical Learning", url: "https://www.statlearning.com/" };

export const notes = {
  "statistical-learning": {
    technical: "Run these excerpts from the repository root with Python 3.10 or later. The slope is the change in predicted minutes per additional person. The intercept is where the fitted line crosses zero attendees, outside our observed range.",
    code: `from statistics import linear_regression
from examples.classical import MEETINGS

names, people, minutes, replies = zip(*MEETINGS)
slope, intercept = linear_regression(people, minutes)
print(round(intercept + slope * 7, 2))  # 78.74`,
    artifacts: [classical],
    sources: [reference],
  },
  classification: {
    technical: "The tree minimizes weighted Gini impurity, a measure of how mixed the labels are. The SVM minimizes a penalty on the size of its weights plus a penalty for margin violations. The sign of the score determines the prediction. Its magnitude is not a probability.",
    code: `from examples.classical import (
    MEETINGS, fit_tree, classify, scale, fit_svm, dot
)

rows = [((n, m), ok) for _, n, m, ok in MEETINGS]
points, labels = zip(*rows)
tree = fit_tree(rows, depth=2)
w, bias = fit_svm(list(map(scale, points)), labels, cost=2)
print(classify(tree, (9, 85)))           # False
print(dot(w, scale((9, 85))) + bias)    # about +0.385`,
    artifacts: [classical, {label:"A single learned cutoff",path:"examples/learned_threshold.py"}],
    sources: [{label:"Induction of Decision Trees",url:"https://doi.org/10.1007/BF00116251"},reference],
  },
  clustering: {
    technical: "Cluster numbers are arbitrary. Compare which meetings share a group. The scaled distance uses headcount divided by four and minutes divided by thirty. Both runs use the same deterministic rule to initialize centers.",
    code: `from examples.classical import MEETINGS, scale, k_means

points = [(n, m) for _, n, m, _ in MEETINGS]
for data in (points, list(map(scale, points))):
    groups = k_means(data, k=3)
    print([groups.count(i) for i in range(3)])
# [3, 2, 9]
# [5, 4, 5]`,
    artifacts: [classical],
    sources: [{label:"Lloyd’s least-squares quantization",url:"https://doi.org/10.1109/TIT.1982.1056489"},reference],
  },
  "natural-language": {
    technical: "To build an n-gram model, count each continuation and divide by the total count for its prefix. If “book” occurred ten times and “dinner” followed four times, the unsmoothed estimate is 4/10. Smoothing reserves probability for unseen continuations.",
    code: `from collections import Counter

a = "cancel lunch book dinner".split()
b = "book lunch cancel dinner".split()
def pairs(words):
    return list(zip(words, words[1:]))
print(Counter(a) == Counter(b))  # True
print(pairs(a) == pairs(b))      # False`,
    artifacts: [sequences],
    sources: [{label:"Speech and Language Processing",url:"https://web.stanford.edu/~jurafsky/slp3/"}],
  },
  "neural-networks": {
    technical: "For the XOR pattern, a positive example has exactly one free participant. The figure fits two tanh units to sixteen noisy examples. This shorter Python variant uses three sigmoid units and the four exact corners. Both learn the intermediate features from the labels.",
    code: `from examples.hidden_layer import train, forward

weights = train()
for x in [(0, 0), (0, 1), (1, 0), (1, 1)]:
    hidden, score = forward(x, *weights)
    print(x, round(score, 3))`,
    artifacts: [{label:"Train the hidden layer",path:"examples/hidden_layer.py"}],
    sources: [{label:"Learning representations by back-propagating errors",url:"https://doi.org/10.1038/323533a0"},{label:"A Neural Probabilistic Language Model",url:"https://www.jmlr.org/papers/v3/bengio03a.html"}],
  },
  "recurrent-networks": {
    technical: "A common RNN update is hₜ = tanh(Wxₜ + Uhₜ₋₁ + b). An LSTM cell updates as cₜ = fₜ × cₜ₋₁ + iₜ × gₜ, then exposes hₜ = oₜ × tanh(cₜ). Here f, i and o are forget, input and output gates, and g is candidate content. The experiment isolates retention by setting new writes to zero.",
    code: `def retention(gap):
    hidden = cell = 1.0
    for _ in range(gap):
        hidden = 0.60 * hidden
        cell = 0.98 * cell
    return hidden, cell

print(retention(6))  # about 0.047 and 0.886`,
    artifacts: [sequences],
    sources: [{label:"Finding Structure in Time",url:"https://doi.org/10.1207/s15516709cog1402_1"},{label:"Learning to Forget",url:"https://doi.org/10.1162/089976600300015015"}],
  },
  transformers: {
    technical: "One row of attention computes softmax(qKᵀ / √d) V. A causal mask sets scores for future keys to negative infinity before normalization. Each row sums to one. Real values are usually vectors. One scalar per token lets us inspect the weighted result directly.",
    code: `from examples.sequences import TOKENS, attention

i = TOKENS.index("dinner")
for mask in (False, True):
    weights, output = attention(i, causal=mask)
    print(round(weights[3], 3), round(output, 4))
# 0.704 2.6624
# 0.0   1.8044`,
    artifacts: [sequences],
    sources: [{label:"Neural Machine Translation by Jointly Learning to Align and Translate",url:"https://arxiv.org/abs/1409.0473"},{label:"The Illustrated Transformer",url:"https://jalammar.github.io/illustrated-transformer/"}],
  },
  "language-models": {
    technical: "The demo learns counts from twelve sentences. We give both models the first word, then score every later token including the end marker. Loss in bits is −log₂ of the probability given to the real next token. Lower is better. A neural decoder would learn scores and apply softmax instead. Notebook 01 makes a model call.",
    code: `from math import log2

# “with” occurs 4 times among 59 target tokens.
# All 4 follow “minutes”, which occurs 6 times.
vocab = 23
for total in [59, 6]:
    p = (4 + 1) / (total + vocab)
    print(f"{p:.1%}", round(-log2(p), 2))
# 6.1% 4.04
# 17.2% 2.54`,
    artifacts: [{label:"Fit and score the two count models in JavaScript",path:"site/generation.js"}, inference],
    sources: [{label:"A Neural Probabilistic Language Model",url:"https://www.jmlr.org/papers/v3/bengio03a.html"},{label:"Language Models are Few-Shot Learners",url:"https://arxiv.org/abs/2005.14165"}],
  },
  "next-place": {
    technical: "Every word starts with a scalar key and value of zero. The final query is fixed at 1. We minimize binary cross-entropy over the six prompts. With attention a, output z and target y, the gradient of a token’s value is (p − y) × a. The gradient of its key is (p − y) × a × (value − z). This small problem needs no positional signal.",
    code: `from examples.next_place import train, predict

for name in ["Jo", "Sam"]:
    prompt = ["Meet", name, "Thursday", "in"]
    a, z, paris = predict(prompt, *train(epochs=60))
    print(name, round(a[1], 3), round(paris, 3))
# Jo 0.849 0.964
# Sam 0.849 0.036`,
    artifacts: [{label:"Train a single attention head",path:"examples/next_place.py"}],
    sources: [{label:"Attention Is All You Need · §3.2", url:"https://arxiv.org/abs/1706.03762"}],
  },
  chat: {
    technical: "This excerpt from the chatbot pattern assumes the client, model and reader are set up as in notebook 02. Both the user’s request and the assistant’s question become part of the next input. The API also offers linked responses and conversation objects.",
    code: `messages = []
while (text := read_user().strip()) != "/exit":
    messages.append({"role": "user", "content": text})
    reply = client.responses.create(
        model=MODEL, input=messages, store=False
    )
    print(reply.output_text)
    messages.append({
        "role": "assistant", "content": reply.output_text
    })`,
    artifacts: [inference,{label:"Compare chat with and without history",path:"notebooks/02-chat-history.ipynb"}],
    sources: [{label:"Chat Completions launch",url:"https://openai.com/index/introducing-chatgpt-and-whisper-apis/"},{label:"Introducing ChatGPT",url:"https://openai.com/index/chatgpt/"},{label:"Conversation state",url:"https://developers.openai.com/api/docs/guides/conversation-state"}],
  },
  tools: {
    technical: "The application advertises a date string, calls local Python and serializes its return value. Notebook 03 pairs the observation with its call ID and sends it back alongside the preceding response items.",
    code: `from agent_unrolled.calendar import available_slots, open_calendar

db = open_calendar()
print(available_slots(db, "2027-06-07"))
# {'day': '2027-06-07', 'times': ['09:00', '12:00']}
db.close()`,
    artifacts: [{label:"One function call",path:"notebooks/03-tool-calling.ipynb"},{label:"Calendar implementation",path:"agent_unrolled/calendar.py"}],
    sources: [{label:"Function calling guide",url:"https://developers.openai.com/api/docs/guides/function-calling"},{label:"Hosted tools in the Responses API",url:"https://openai.com/index/new-tools-for-building-agents/"}],
  },
  "tool-using-agents": {
    technical: "Each step requests one decision. The host checks the call against the available tools, executes it, appends the result and decrements the budget. At zero it asks for a reply with tools withdrawn. The notebook supplies the client, session, tools and callback registry used below.",
    code: `from agent_unrolled.loop import start_turn, step

start_turn(state, question, max_tools=4)
while state["pending"] is not None:
    event = step(client, state, tools, functions, instructions)
    if event["kind"] == "reply":
        print(event["text"])
        break
    print(event["name"], event["result"])`,
    artifacts: [
      {label:"The agent loop",path:"notebooks/04-agent-loop.ipynb"},
      {label:"Restart an unfinished turn",path:"notebooks/05-session-restart.ipynb"},
      {label:"Compact repeated observations",path:"notebooks/06-context-compaction.ipynb"},
      {label:"One decision in Python",path:"agent_unrolled/loop.py"},
    ],
    sources: [{label:"ReAct",url:"https://arxiv.org/abs/2210.03629"},{label:"Compare the smolagents loop",url:"https://github.com/huggingface/smolagents/blob/474bb3314bb6b6e18d8a743f5f6582c06dd3b6e2/src/smolagents/agents.py#L542-L607"},{label:"LangGraph persistence",url:"https://docs.langchain.com/oss/python/langgraph/persistence"}],
  },
  "agent-teams": {
    technical: "This runnable example uses two deterministic policies in place of live model calls. The parent can write to the calendar and the specialist can only read the room service. Both use the same bounded loop. Change shared to clear, full or timeout to compare traces.",
    code: `from examples.delegation import schedule
from agent_unrolled.calendar import open_calendar

db = open_calendar()
print(schedule(db, "shared"))
db.close()`,
    artifacts: [{label:"Follow the parent and specialist loops",path:"examples/delegation.py"}],
    sources: [{label:"AutoGen",url:"https://arxiv.org/abs/2308.08155"},{label:"Agent handoffs",url:"https://openai.github.io/openai-agents-python/handoffs/"}],
  },
  coordination: {
    technical: "Every peer intersects the previous round’s candidates with its neighbors’ candidates. For this fixed chain two rounds suffice, since the longest path is two edges. If a reply is missing, the figure waits for recovery before treating a time as confirmed.",
    code: `from examples.peer_availability import (
    AVAILABILITY, NEIGHBORS, exchange
)

slots = AVAILABILITY
for _ in range(2):
    slots = exchange(slots, NEIGHBORS)
print(slots["organizer"])  # {'15:00'}`,
    artifacts: [{label:"Peer availability simulation",path:"examples/peer_availability.py"}],
    sources: [{label:"Flocks, Herds and Schools",url:"https://www.red3d.com/cwr/papers/1987/boids.html"},{label:"The compiler repository",url:"https://github.com/anthropics/claudes-c-compiler"}],
  },
};
