// The reading order follows a dependency between ideas. The dates belong to
// particular papers and releases, including earlier work within later chapters.
export const parts = [
  {
    name: "Prediction", color: "#ffb789",
    year: "1805",
    title: "What does a prediction get right?",
    intro: "The tree beat the straight line on the spirals. Will it win on meeting invitations? Start with fourteen fictional invites. Hold eight more aside to test each prediction against what happened.",
    sections: [
      {
        id: "statistical-learning",
        topic: "Linear regression",
        title: "A better guess than the average.",
        lead: "Each dot is a meeting. Move along the line to predict duration from headcount. Switch to the flat mean and watch the vertical misses grow.",
        takeaway: "On the eight unseen meetings, the average miss drops from 21.9 minutes to 8.9. Every extra guest adds about six minutes to the prediction.",
        paragraphs: [
          "Each dot is a past meeting. The horizontal position is the headcount, our <strong>feature</strong>. The height is the duration, our <strong>target</strong>. Predicting a number like this is called <strong>regression</strong>.",
          "Draw a line through the cloud. Every meeting sits some distance above or below it. Square each vertical miss, add them up and choose the line with the smallest total. Squaring makes a twenty-minute miss cost four times as much as a ten-minute miss.",
          "For these examples the fitted rule is about <strong>35.1 + 6.23 × headcount</strong>. Fitting those two numbers is training. Plugging in seven and getting about 79 minutes is inference.",
          "Now set the headcount to two. The line predicts roughly 48 minutes. Jo’s actual meeting took 30. The line summarizes a trend, and the trend misses a real detail. The test set uses eight different meetings. We take the absolute size of each miss, then average those eight values."
        ],
        history: ["1805", "Legendre published the method of least squares in a book about computing comet orbits. The same error calculation fits our line.", "https://mathshistory.st-andrews.ac.uk/Biographies/Legendre/"],
      },
      {
        id: "classification",
        topic: "Classification · Decision trees and SVMs",
        title: "Draw a line or split the room?",
        lead: "This time we know the length. Will the invite be accepted? Drag the same offer across both maps. The tree makes straight cuts on one feature at a time. The SVM trades off both at once.",
        takeaway: "On meeting invitations, the linear model pulls ahead. A linear support vector machine gets seven of eight replies right. The tree gets six. See the yellow diamond at nine people and 85 minutes? That invite was accepted.",
        paragraphs: [
          "A <strong>decision tree</strong> tries questions such as “Does the meeting last at most 82½ minutes?” It prefers a split that leaves groups with a clearer majority on either side. Ask again inside each group and you get a set of rules you can follow by hand.",
          "A linear <strong>support vector machine</strong> draws one boundary. Imagine widening a strip around that line. The SVM rewards a wide strip and penalizes examples that land inside it or on the wrong side. The points that influence that tradeoff are the <strong>support vectors</strong>.",
          "Try nine people for 85 minutes. The shallow tree and the SVM disagree. One partitions the plane with a few horizontal or vertical cuts. The other trades off duration against headcount along a slanted line. Both learned from the same replies. The curved boundary in the spiral experiment uses a different similarity rule called a radial basis function. This kernel lets nearby points have more influence than distant ones.",
          "Eight tests make every mistake worth 12.5 percentage points. A one-meeting lead is fragile. Predicting acceptance when someone will decline may be more costly than suggesting a different time."
        ],
        history: ["1986 · 1995", "Quinlan described how to learn decision trees from examples. Cortes and Vapnik later showed how a support-vector classifier can tolerate overlapping classes.", "https://doi.org/10.1007/BF00994018"],
      },
      {
        id: "clustering",
        topic: "Unsupervised learning · K-means",
        title: "Take the labels away.",
        lead: "Hide the replies. K-means assigns each dot to its nearest center, then moves that center to the group average. Follow the dotted paths until no one switches groups.",
        takeaway: "With three centers, the total squared distance falls from 2,360 to 1,937. That measures how tightly the groups fit. Change the units and different meetings end up together.",
        paragraphs: [
          "Give <strong>k-means</strong> three starting centers. Each invitation joins its nearest center. Move each center to the average position of its members. Repeat. These two steps reduce or preserve the total squared distance from points to their assigned centers.",
          "Watch the groups settle, then change the units. On the raw axes, a thirty-minute difference outweighs a four-person difference. Measuring time in half hours and attendance in groups of four gives those two changes equal weight. Some meetings switch groups even though the calendar never changed.",
          "There is no answer column here. <strong>Unsupervised learning</strong> finds structure according to an objective we choose. The number of groups, the distance measure and even the starting positions can affect the result. Calling a cluster “team reviews” is our interpretation.",
          "Other unsupervised methods ask different questions. Principal component analysis, or PCA, finds a direction along which the points vary most. That can compress two related measurements into one coordinate. It still cannot tell us what someone meant by “move the review.”"
        ],
        history: ["1967", "MacQueen’s paper introduced the name k-means. This example uses the batch assignment and averaging procedure associated with Lloyd.", "https://projecteuclid.org/euclid.bsmsp/1200512992"],
      },
    ],
  },
  {
    name: "Language", color: "#a5cbff",
    year: "1948",
    title: "From columns to words.",
    intro: "Our models expect tidy rows. We give them a sentence. If two different requests turn into identical numbers, even a perfect classifier has to give them the same answer.",
    sections: [
      {
        id: "natural-language",
        topic: "Classical NLP · Word counts and n-grams",
        title: "Same words. Opposite instructions.",
        lead: "“Cancel lunch, book dinner.” Swap the verbs. Counting individual words makes the two requests indistinguishable. Follow the links, then count consecutive pairs instead.",
        takeaway: "With pairs, “cancel lunch” and “cancel dinner” get different columns. But insert “my usual Thursday” and neither pair tells us what comes after cancel.",
        paragraphs: [
          "A traditional natural language processing pipeline can lowercase the words, discard punctuation and count each word in a fixed vocabulary. A classifier can learn, for example, that “cancel” is useful evidence for a cancellation request.",
          "Compare the counts. Both messages produce the same four ones. This <strong>bag of words</strong> has already lost the distinction. A more powerful classifier receiving exactly those counts would have the same problem.",
          "Count neighboring pairs instead. The <strong>bigram</strong> “cancel lunch” occurs only in the first request. More generally, an n-gram is a run of n consecutive items. The same counts can predict a next word by asking what usually followed a particular phrase.",
          "Now insert “my usual Thursday” between “cancel” and “lunch.” Longer windows could catch that exact phrase, but every extra position multiplies the possible phrases. Most combinations will occur rarely, if ever."
        ],
        history: ["1948", "Shannon used successive approximations to English to show how conditioning on longer sequences changes generated text.", "https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf"],
      },
      {
        id: "neural-networks",
        topic: "Neural networks · Learned features",
        title: "Learning a new view of the dots.",
        lead: "Flag a mismatch when only one person is free. Those cases occupy opposite corners. Train a tiny neural network, then switch to its hidden layer to see how it rearranges the points for one final straight cut.",
        paragraphs: [
          "Try separating those corners with one straight line. A tree can solve this with two questions. A neural network learns a transformation that makes the separation easier for its final layer.",
          "Each hidden unit multiplies its inputs by learned weights, adds a bias and passes the result through a nonlinear function. Without that bend, stacking linear layers would still give one linear rule.",
          "During training, a loss measures the prediction error. <strong>Backpropagation</strong> works backward to calculate how changing each weight would affect that loss. An optimizer takes a small step using those gradients. Advance the training steps, then look at the learned coordinates.",
          "The same principle helps with text. Give each token a row of numbers, its <strong>embedding</strong>, and adjust those numbers as the network learns to predict words. “Move” and “reschedule” can develop similar representations because they occur in similar contexts. We still have to give the model some way to use order."
        ],
        history: ["1986 · 2012", "Backpropagation made the learning of hidden representations concrete. Decades later the AlexNet team’s ImageNet entry missed the correct class in its top five guesses 15.3% of the time, versus 26.2% for the runner-up.", "https://proceedings.neurips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html"],
      }
    ]
  },
  {
    name: "Memory", color: "#8ee3d3",
    year: "1990",
    title: "What survives the next word?",
    intro: "“Cancel my usual Thursday lunch with Jo.” The decision at lunch depends on a verb several words back. Watch two ways of getting information across that gap.",
    sections: [
      {
        id: "recurrent-networks",
        topic: "Recurrent neural networks · LSTM",
        title: "How quickly does “cancel” fade?",
        lead: "A recurrent network passes a state from word to word. Long short-term memory (LSTM) adds gates that can preserve a signal. Watch two illustrative paths keep 60% or 98% at each step.",
        paragraphs: [
          "A <strong>recurrent neural network</strong> combines each token’s embedding with the previous hidden state. It uses the same weights at every position. Order now changes the computation. The state after “cancel lunch” can differ from the state after “lunch cancel.” But every earlier detail has to survive repeated updates to that state.",
          "Isolate one signal. Let “cancel” set it to 1. If each unrelated word keeps 60%, after six words just <strong>0.60⁶ ≈ 0.047</strong> remains. During training, multiplying many small derivatives can likewise make the learning signal reaching an early word almost vanish.",
          "A <strong>long short-term memory network</strong>, or LSTM, adds a cell with learned gates. A forget gate scales the previous contents, an input gate controls what gets written, and an output gate controls what the rest of the network can read.",
          "Set the keep fraction to 98% with no new writes. About 0.886 survives six steps. These fixed fractions isolate one path through the calculation. A trained LSTM computes its gates from the current input and prior hidden state. It still has to process the words in order."
        ],
        history: ["1990 · 1997", "Elman showed how recurrent state could carry information through time. Hochreiter and Schmidhuber introduced LSTM in 1997. The explicit forget gate followed in later work.", "https://www.cs.cmu.edu/~bhiksha/courses/deeplearning/Fall.2016/pdfs/Hochreiter97_lstm.pdf"],
      },
      {
        id: "transformers",
        topic: "Attention · Transformers",
        title: "Give each word a direct connection.",
        lead: "Self-attention mixes information from other tokens. The thicker the line, the more weight. Watch what happens to “dinner” when the causal mask blocks access to “Jo” later in the sentence.",
        paragraphs: [
          "A query asks what information to look for, a key says what a token can match, and a value supplies what it contributes. Select “dinner.” Its query is [0, 2]. Jo’s key is [0, 2], so their dot product is 4. The key for “with” is [0, 0] and scores zero. We divide each score by the square root of the key dimension, then use <strong>softmax</strong> to turn the scores into positive weights that sum to one.",
          "In this hand-built head, Jo contributes about 70% of the weighted average. Turn on the <strong>causal mask</strong>. A model predicting the next token after “dinner” cannot peek ahead at Jo. Future positions get zero weight, and the remaining weights change.",
          "A Transformer runs several attention heads, mixes their outputs and applies a small feed-forward network at each position. Residual connections carry earlier representations forward. Position information gives the model a way to distinguish the same words in different orders.",
          "During training, all positions in a known sequence can be processed in parallel within a layer. Ordinary full attention pays for that flexibility by comparing pairs of positions. Double the length and there are roughly four times as many pairs."
        ],
        history: ["2014 · 2017", "In 2014 Bahdanau and colleagues let recurrent translation models attend to different source words. The 2017 Transformer put attention at the center of a translation architecture without recurrence.", "https://arxiv.org/abs/1706.03762"],
      },
    ],
  },
  {
    name: "Generation", color: "#c2aaff",
    year: "2017",
    title: "From translation to conversation.",
    intro: "The first Transformer translated sentences. Language models were already predicting words. Putting those ideas together allowed one model to take on new tasks from a few examples in a prompt.",
    sections: [
      {
        id: "language-models",
        topic: "Large language models · Pretraining",
        title: "How surprising is the next word?",
        lead: "A unigram model counts each word. A bigram model looks back one word. Test both on unseen sentences, then generate one token at a time. A large language model learns the same prediction task over a much longer context.",
        paragraphs: [
          "Hide everything after “Book 30.” The next token in our sample is “minutes.” Shift one position and “with” becomes the target. This is <strong>self-supervised learning</strong>. The training target comes from the example itself. A tokenizer breaks text into units, often parts of words. At each position a neural decoder produces a score, or logit, for every token in its vocabulary.",
          "Softmax turns logits into probabilities. If the observed token is “with,” the loss here is minus the logarithm of the probability assigned to “with.” Giving it 10% incurs a larger penalty than giving it 90%. Training adjusts the weights across many such examples.",
          "In our count model “with” follows “minutes” four times out of six. We add one count for each of the 23 possible next tokens to leave room for unseen pairs. That makes the chance of “with” 5/29, about 17%. Try generating “for” instead and see how the next distribution changes. The counts stay fixed.",
          "Scale up this training across many domains and one model can continue a poem, fill in code or follow a pattern demonstrated in a prompt. Those capabilities depend on the data and training. The next-token objective alone gives us no guarantee that Jo is free."
        ],
        history: ["2003 · 2020", "Neural language models already learned distributed word representations in 2003. GPT-3 demonstrated a range of tasks specified by examples in the prompt, without updating the weights for each new task.", "https://arxiv.org/abs/2005.14165"],
      },
      {
        id: "next-place",
        topic: "Learning attention · Next-token prediction",
        title: "Which word changes the answer?",
        lead: "In six examples, Jo always meets in Paris and Sam in Rome. All six prompts end in “in.” The last word alone gives a perfect tie. Switch the name and watch where the prediction goes.",
        takeaway: "Slide training back to zero. All four words start with equal weight. After 60 passes the name gets 85% of the attention. The model has learned one association that carries over to new days.",
        paragraphs: [
          "A <strong>bigram</strong> can only count what followed “in.” There were three meetings in each city. Always breaking the tie in favor of Paris gets Jo right and Sam wrong.",
          "Now train a single attention head to use any word in the prompt. Each word has two numbers to learn. Its <strong>key</strong> determines how much attention it receives, and its <strong>value</strong> votes for a city. Softmax turns the keys into weights. The weighted sum of the values becomes a logit.",
          "A positive logit favors Paris, a negative one favors Rome. We turn that score into a probability and penalize the model when it puts too little probability on the right city. Backpropagation adjusts both the keys and the values.",
          "Our four tests put the same two people on days absent from training. Correct answers here tell us nothing about a new person or a change of address. A full Transformer learns many projections and processes far more varied examples. This head isolates how context changes one prediction."
        ],
        history: ["2017", "This experiment simplifies scaled dot-product attention to one fixed query and scalar keys and values. Its four test prompts are local teaching examples.", "https://arxiv.org/abs/1706.03762"],
      },
      {
        id: "chat",
        topic: "Instruction tuning · Chat history",
        title: "What does the second message mean?",
        lead: "“June 7 or 8” answers a question about Jo. Send that turn alone, then include the earlier messages. The diagram counts how many scheduling details reach the model. Training it to follow instructions is a separate change.",
        paragraphs: [
          "Two changes often get bundled together. First, instruction tuning trains on examples of requests and desirable replies. Preference training can further favor outputs that human reviewers judge more helpful. These training stages change the model.",
          "Second, the application supplies a conversation. Put a read-and-reply loop around a single model call. You now have a chatbot interface. If the next request contains only the latest message, the model may see dates with no meeting attached.",
          "Compare the two payloads. Add the earlier user message and assistant question. The same model can now use attention over that history to connect the new dates with Jo. An app can send the messages itself or ask a service to maintain conversation state.",
          "The conversation now contains a goal, a duration and a time constraint. It still contains no evidence from either calendar. A confident sentence about an opening would be a guess."
        ],
        history: ["2022 · 2023", "InstructGPT described instruction following with human feedback. ChatGPT made follow-up questions familiar, and the Chat Completions API exposed a list of role-tagged messages to developers.", "https://arxiv.org/abs/2203.02155"],
      },
    ],
  },
  {
    name: "Action", color: "#ffbb86",
    year: "2022",
    title: "A reply can trigger an action.",
    intro: "“Book 30 minutes with Jo on June 7 or 8, 2027. Earliest start at 13:00 UTC.” Now we can test something outside the conversation. Did the right meeting land on the calendar?",
    sections: [
      {
        id: "tools",
        topic: "Function calling · Observations",
        title: "Check the calendar.",
        lead: "The model requests a date. The application runs a function. Move the cutoff and watch the returned openings pass or fail. Only the host can read this calendar.",
        takeaway: "On June 7 the calendar returns two times and neither qualifies at 13:00. The request succeeded. The user’s goal is still open.",
        paragraphs: [
          "The application describes a tool with a name, a purpose and a schema for its arguments. The model can return a structured request to call the function with June 7. The host checks the request, runs the function and returns the result with the same call ID. That ID tells the model which observation belongs to which request.",
          "Inspect the exchange. The function reports 09:00 and 12:00. The model can compare those times with 13:00 because the original request and the observation are both in the next input.",
          "Some APIs also execute hosted tools such as search. In this example Python owns the calendar and the authority to change it. Reading an opening and booking one are separate operations."
        ],
        history: ["2023 · 2025", "Structured function calls made the handoff to application code explicit. The Responses API later included hosted tools such as web search.", "https://openai.com/index/function-calling-and-other-api-updates/"],
      },
      {
        id: "tool-using-agents",
        topic: "The agent loop · State and recovery",
        title: "Let the result change the plan.",
        lead: "An agent gets the goal, instructions, tools and observations so far. Each time around the loop it chooses what to do next. Step through this replay. Two calls can find a time. It takes a third to book it.",
        paragraphs: [
          "The outer chat loop waits for the person. The <strong>inner loop</strong> sends the model’s next action to the host, adds the result to history and asks for another decision. It can run several times before the person speaks again. The model might ask for missing information, try June 8, request a booking or report that it is stuck. A separate self-critique prompt is optional. The crucial change is the chance to revise the plan after an observation.",
          "Try the trace. June 8 returns 13:30 and 15:00. Under the four-call budget the third call books 13:30. Reduce the budget to two. The assistant now has enough evidence to suggest a time, but it has no remaining call to record it.",
          "A restart introduces another question. Did the booking already happen? A <strong>checkpoint</strong> saves the unfinished turn and remaining budget. The calendar separately records bookings. The notebook makes the write idempotent. Retrying the same booking returns the same reservation, even if the first receipt was lost.",
          "A long session may also outgrow the model’s input window. <strong>Compaction</strong> builds a smaller working history. Notebook 06 drops a duplicate availability read while retaining the booking, its result and the current turn. The full transcript stays intact. Only the next model input gets smaller."
        ],
        history: ["2022", "ReAct demonstrated language models alternating actions and observations before the public launch of ChatGPT. Tool APIs later made this pattern easier to implement.", "https://arxiv.org/abs/2210.03629"],
      },
    ],
  },
  {
    name: "Delegation", color: "#ff9eb6",
    year: "2023",
    title: "Is a second agent worth it?",
    intro: "Add a room to the request. The first time that works for both people fails this extra check. Compare the work it takes to solve that problem alone, through a specialist and as a group.",
    sections: [
      {
        id: "agent-teams",
        topic: "An agent as a tool",
        title: "A tool with a loop of its own.",
        lead: "Give a specialist the two times to check. It has its own history and read-only access to the room. Both approaches find 15:00. Delegating takes one extra call and lets the scheduler work without direct room access.",
        paragraphs: [
          "The scheduler exposes <strong>find_room</strong> as a tool. Calling it starts a second loop with its own instructions. The specialist sees that 13:30 is busy. It can check 15:00 or stop if a lookup failed. The specialist reports a time. The scheduler records the meeting in our sample calendar. Securing the room itself would require a separate reservation. Open the trace and switch the room’s availability. Notice how one parent call can cost two more calls underneath it.",
          "This is useful when the specialist needs different access, detailed policies or enough context to investigate several options. For a single reliable database lookup a plain function is simpler, cheaper and easier to test.",
          "There’s a difference between <strong>delegation</strong> and a <strong>handoff</strong>. Here the scheduler stays responsible for the reply. With a handoff, the specialist takes over the conversation. In either design, someone must own the decision to write.",
          "Try the timeout. Silence from the room service leaves the earliest time unverified. The coordinator should tell the user what it knows and stop before booking."
        ],
        history: ["2023 · 2025", "AutoGen explored agents communicating through conversation. The OpenAI Agents SDK documents how a coordinator can expose another agent as a callable tool.", "https://openai.github.io/openai-agents-python/tools/#agents-as-tools"],
      },
      {
        id: "coordination",
        topic: "Parallel work · Swarms",
        title: "What can neighbors work out?",
        lead: "Send availability to a coordinator. Then switch to a chain where each participant talks only to its neighbors. Follow who learns about the room first.",
        takeaway: "The chain needs two rounds for everyone to agree on 15:00. Simulate a missing reply. A safe system has to distinguish “no shared slot” from “still unknown.”",
        paragraphs: [
          "Parallel work can be as simple as calling two functions at once. A coordinator collects the results and intersects the times. In neighbor exchange, each participant shares candidate times only with its neighbors. After one round Jo knows what the organizer and the room can do. The organizer still lacks the room’s constraint. After two rounds all three agree on 15:00.",
          "With all replies on time the coordinator uses six messages. The chain needs eight. We can trade the extra messages for the ability to work without a central collector. In a <strong>swarm</strong>, collective behavior can emerge from local interactions. A team with a manager, a chain of handoffs and a swarm have different communication patterns. This simulation uses set intersection so you can inspect every message.",
          "Real teams need feedback they can trust. In 2026, Nicholas Carlini described sixteen coding agents working on a C compiler. They used task claims to divide work, a repository to share changes and tests to expose failures. When many agents pursued the same failure, coordinating them became a problem of its own.",
          "Less than nine years separated the Transformer paper and that compiler experiment. A single prediction still sits inside these systems. The difference is how far its consequences can travel before a person has to step in."
        ],
        history: ["1987 · 2026", "Reynolds demonstrated flocking with local rules decades before LLMs. The compiler project offers a contrasting example of coordination through shared work and tests.", "https://www.anthropic.com/engineering/building-c-compiler"],
      },
    ]
  }
];
