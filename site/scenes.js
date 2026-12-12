export const scenes = [
  {
    id: "statistical-learning",
    year: "1959",
    name: "Statistical learning",
    beats: [
      {
        title: "Alpha plays Beta",
        body: "On an IBM 704, Arthur Samuel pits two versions of his checkers program against each other. Both look ahead at possible moves and assign scores to the resulting boards.",
      },
      {
        title: "Play changes the score",
        body: "Alpha adjusts what it counts as a strong position. When Alpha wins, Beta takes on its scoring rule. A game they just played can change how they judge the next board.",
      },
    ],
  },
  {
    id: "neural-networks",
    year: "2012",
    name: "Neural networks",
    beats: [
      {
        title: "Five guesses per image",
        body: "Fifty-three years later, the AlexNet team gets five guesses to identify each image in the ImageNet competition. They miss 15.3% of the time. The runner-up misses 26.2%.",
      },
      {
        title: "Layers learn what matters",
        body: "Early layers respond to patterns such as edges and colors. Deeper layers combine those responses. Training on labeled images changes what each layer passes on.",
      },
    ],
  },
  {
    id: "language-models",
    year: "2017",
    name: "Language models",
    beats: [
      {
        title: "Words several places apart",
        body: "Five years later, the Transformer paper links “making” with “more difficult” several words away. Those lines show attention, a way to weigh which other words matter for a translation.",
      },
      {
        title: "The earlier turn matters",
        body: "In 2022, ChatGPT brings language models to a mass audience. Send the conversation back with each request and two words, “June 8,” can answer a question about a meeting.",
      },
    ],
  },
  {
    id: "tool-using-agents",
    year: "2022",
    name: "Tool-using agents",
    beats: [
      {
        title: "The missing pepper shaker",
        body: "Weeks before ChatGPT launches, the ReAct paper puts a model in a simulated kitchen. Looking for a pepper shaker, it checks a cabinet. It finds a vase.",
      },
      {
        title: "The result changes course",
        body: "The model sees what the cabinet contained and keeps looking. It finds the shaker on a counter. One request can now set off a whole sequence of decisions.",
      },
    ],
  },
  {
    id: "agent-teams",
    year: "2026",
    name: "Agent teams",
    beats: [
      {
        title: "Sixteen agents, one compiler",
        body: "Four years later, Nicholas Carlini asks sixteen Claude agents to build a C compiler. They claim tasks in a shared Git repository. Their compiler eventually builds the Linux kernel.",
      },
      {
        title: "Who acts next?",
        body: "A swarm can coordinate through neighbors. The compiler team used shared code and tests. In 1959 feedback changed the next move. Now one result can redirect a whole team.",
      },
    ],
  },
];
