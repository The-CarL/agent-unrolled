// One fixed query, trainable scalar keys and values, two possible outputs.
// This deliberately omits the rest of a Transformer. See examples/next_place.py.
function requests(days) {
  return days.flatMap(day => ["Jo", "Sam"].map((name,i) => ({
    tokens:["Meet",name,day,"in"], target:1-i,
  })));
}
const training = requests(["Monday","Tuesday","Wednesday"]);
const heldOut = requests(["Thursday","Friday"]);

function predict(tokens, model) {
  const exp = tokens.map(t => Math.exp(model[t]?.key ?? 0));
  const total = exp.reduce((s,w) => s+w, 0);
  const attention = exp.map(w => w / total);
  const logit = tokens.reduce((z,t,i) => z + attention[i]*(model[t]?.value ?? 0), 0);
  return {attention, logit, p: 1/(1+Math.exp(-logit))};
}

function step(model) {
  const next = {};
  for (const [token, params] of Object.entries(model)) next[token] = {...params};
  for (const {tokens,target} of training) {
    const {attention, logit, p} = predict(tokens, model);
    tokens.forEach((t,i) => {
      const delta = 1.5 * (p-target) * attention[i] / training.length;
      next[t].key -= delta * (model[t].value - logit);
      next[t].value -= delta;
    });
  }
  return next;
}

function evaluate(model) {
  let hits = 0, loss = 0;
  for (const {tokens, target} of heldOut) {
    const {p} = predict(tokens, model);
    hits += Number((p >= .5) === Boolean(target));
    loss -= Math.log(target ? p : 1-p);
  }
  return {hits, loss:loss/heldOut.length};
}

const start = Object.fromEntries(training.flatMap(row => row.tokens.map(t => [t,{key:0,value:0}])));
const epochs = [start];
while (epochs.length <= 60) epochs.push(step(epochs.at(-1)));

export function nextPlace(root) {
  root.innerHTML = `<div class="place">
    <div class="place-question">Meet <button>Jo</button><button>Sam</button> Thursday in <em>…</em></div>
    <div class="flow"></div>
    <label><span>Training epoch <output>60</output> / 60</span><input type="range" min="0" max="60" value="60"></label>
    <div class="results"><div><span>4 new prompts</span><span>Correct ↑</span><span>Loss ↓</span></div>
    <div><span>Last word only</span><span>2 / 4</span><span>0.693</span></div>
    <div><span>Attention head</span><span class="hits"></span><span class="loss"></span></div></div>
    <p>Six training prompts pair Jo with Paris and Sam with Rome. Test prompts use two new days. Equal odds default to Paris. Loss is the average penalty for a wrong or uncertain prediction, in nats.</p>
  </div>`;
  const q = sel => root.querySelector(sel);
  const buttons = [...root.querySelectorAll("button")];
  const slider = q("input");
  const flow = q(".flow");
  let person = 0;
  function draw() {
    const {tokens} = heldOut[person];
    const model = epochs[slider.value];
    const {attention, p} = predict(tokens, model);
    const {loss, hits} = evaluate(model);
    q("output").value = slider.value;
    q(".hits").textContent = hits+" / 4";
    q(".loss").textContent = loss.toFixed(3);
    buttons.forEach((b,i) => b.setAttribute("aria-pressed",String(i===person)));

    const w = Math.max(270, Math.floor(flow.clientWidth));
    const small = w < 520;
    const x = Math.round(w*.54);
    const origin = small ? 78 : 157;
    const end = w - (small ? 53 : 94);
    const h = small ? 220 : 260;
    const mid = h/2 + 8;
    function route(a,b,c,d,weight,color) {
      const path = "M"+a+","+b+" C"+((a+c)/2)+","+b+" "+((a+c)/2)+","+d+" "+c+","+d;
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${1+weight*(small?22:47)}" opacity="${.13+.5*weight}"/>
        <path d="${path}" fill="none" stroke="${color}" opacity="${.4+.6*weight}"/>`;
    }
    let graph = "";
    const mint = "#88ead8", violet = "#c5acff";
    tokens.forEach((token,i) => {
      const y = 38 + i*((h-63)/3);
      const color = i === 1 ? violet : "#b6bdcf";
      graph += route(origin, y, x, mid, attention[i], color);
      graph += `<text x="0" y="${y}" fill="${color}">${token}</text>
        <text x="${small?0:origin-10}" y="${y+(small?16:0)}" text-anchor="${small?'start':'end'}" fill="${color}">${(100*attention[i]).toFixed(1)}%</text>`;
    });
    [p,1-p].forEach((prob,i) => {
      const y = mid + (i?1:-1)*h*.22;
      graph += route(x,mid,end,y,prob,mint);
      graph += `<text x="${w-1}" y="${y-8}" text-anchor="end" fill="#faf9ff">${i?"Rome":"Paris"}</text>
        <text x="${w-1}" y="${y+11}" text-anchor="end" fill="${mint}">${(prob*100).toFixed(1)}%</text>`;
    });
    const label = tokens.join(" ") + ". Attention to the name " + (100*attention[1]).toFixed(1) + "%. Paris " + (p*100).toFixed(1) + "%. Rome " + ((1-p)*100).toFixed(1) + "%.";
    flow.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">
      <g dominant-baseline="middle">
      <g fill="#abaac5" font-size="11"><text x="0" y="8">ATTENTION</text><text x="${w-1}" y="8" text-anchor="end">NEXT WORD</text></g>
      ${graph}
      <circle cx="${x}" cy="${mid}" r="${small?18:28}" fill="#151121" stroke="${violet}"/>
      <text x="${x}" y="${mid}" fill="#f4ecff" text-anchor="middle">in</text>
      </g></svg>`;
  }
  buttons.forEach((b,i) => b.onclick = () => { person=i; draw(); });
  slider.oninput = draw;
  new ResizeObserver(draw).observe(flow);
  draw();
}
