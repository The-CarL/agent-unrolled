// Each comparison uses its own paper's metric, reference group and scale.
// These are published measurements, kept separate from the local simulations.
export const benchmarks = {
  "neural-networks": {
    name: "ImageNet 2012", metric: "Top-5 error ↓",
    scale: 30, unit: "%", values: [["Runner-up", "26.2"], ["AlexNet team", "15.3"]],
    caption: "How often was the right image label missing from all five guesses? The gap was almost 11 percentage points.",
    citation: "Krizhevsky et al. · Abstract",
    href: "https://proceedings.neurips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html",
  },
  "recurrent-networks": {
    name: "Speech · 2014", metric: "Test loss ↓",
    scale: 7, values: [["Plain RNN", "6.44"], ["LSTM", "2.70"]],
    caption: "Predicting the next audio samples on Ubisoft A, with similar parameter counts. On the Nottingham music set the plain RNN narrowly won.",
    citation: "Chung et al. · Table 2",
    href: "https://arxiv.org/pdf/1412.3555#page=6",
  },
  transformers: {
    name: "WMT14 · 2017", metric: "BLEU ↑",
    scale: 30, values: [["GNMT + RL", "24.6"], ["ConvS2S", "25.16"], ["Transformer", "28.4"]],
    caption: "Single models translated English into German. BLEU measures overlap with human translations. The last bar uses the big Transformer.",
    citation: "Vaswani et al. · Table 2",
    href: "https://arxiv.org/pdf/1706.03762#page=8",
  },
  "language-models": {
    name: "TriviaQA · 2020", metric: "Accuracy ↑",
    scale: 100, unit: "%", values: [["No examples", "64.3"], ["1 example", "68.0"], ["64 examples", "71.2"]],
    caption: "Same GPT-3, same development set. Only the examples in the prompt changed. The model answered without looking anything up.",
    citation: "Brown et al. · Table H.1",
    href: "https://arxiv.org/pdf/2005.14165#page=63",
  },
  chat: {
    name: "InstructGPT · 2022", metric: "Preferred ↑",
    scale: 100, unit: "%", values: [["vs. GPT-3", "85"], ["vs. examples", "71"]],
    caption: "Reviewers preferred InstructGPT over equally large GPT-3. Giving GPT-3 examples narrowed the gap. Margins of error were ±3 and ±4 points.",
    citation: "Ouyang et al. · §4.1",
    href: "https://arxiv.org/pdf/2203.02155#page=11",
  },
  "tool-using-agents": {
    name: "WebShop · 2022", metric: "Success ↑",
    scale: 100, unit: "%", values: [["Act only", "30.1"], ["ReAct", "40.0"]],
    caption: "On 500 shopping tasks, alternating reasoning and actions helped. Even so, six in ten runs failed to satisfy every requirement.",
    citation: "Yao et al. · Table 4",
    href: "https://arxiv.org/pdf/2210.03629#page=8",
  },
  "agent-teams": {
    name: "Research · 2025", metric: "Tokens vs. chat",
    scale: 16, unit: "×", values: [["Chat", "1"], ["Single agent", "≈4"], ["Multi-agent", "≈15"]],
    caption: "Anthropic measured a 90.2% relative gain over one agent on an internal research test. Its separate usage estimates show the extra cost.",
    citation: "Anthropic · Multi-agent research",
    href: "https://www.anthropic.com/research/multi-agent-research-system",
  },
};

export function paperChart(benchmark) {
  const {name, metric, scale, unit = "", values, caption, citation, href} = benchmark;
  const block = document.createElement("section");
  block.className = "benchmark";
  block.setAttribute("aria-label", "Published results for " + name);
  block.innerHTML = `<h4><span>${name}</span><span>${metric}</span></h4>
    ${values.map(([label, value]) => `<div class="bar-row"><span>${label}</span>
      <div><i style="width:${100*parseFloat(value.replace('≈', ''))/scale}%"></i></div>
      <strong>${value}${unit}</strong></div>`).join("")}
    <p>${caption}</p>
    <a href="${href}" target="_blank" rel="noopener">${citation} <span class="external-arrow"></span></a>`;
  return block;
}
