const nodes = {
  A: { name: "Central Square", x: 105, y: 120 },
  B: { name: "Metro Gate", x: 315, y: 80 },
  C: { name: "City Hospital", x: 555, y: 125 },
  D: { name: "Market Road", x: 150, y: 285 },
  E: { name: "Tech Park", x: 380, y: 245 },
  F: { name: "Airport Link", x: 640, y: 315 },
  G: { name: "University Circle", x: 310, y: 405 }
};

const baseEdges = [
  { from: "A", to: "B", weight: 4 },
  { from: "A", to: "D", weight: 3 },
  { from: "B", to: "C", weight: 5 },
  { from: "B", to: "E", weight: 2 },
  { from: "C", to: "F", weight: 4 },
  { from: "D", to: "E", weight: 4 },
  { from: "D", to: "G", weight: 6 },
  { from: "E", to: "F", weight: 3 },
  { from: "E", to: "G", weight: 2 },
  { from: "G", to: "F", weight: 5 },
  { from: "A", to: "E", weight: 7 },
  { from: "B", to: "D", weight: 4 }
];

const congestionMultipliers = {
  none: 1,
  moderate: 1.6,
  heavy: 2.4,
  blocked: 4
};

const state = {
  source: "A",
  destination: "F",
  congestedRoad: "none",
  congestionLevel: "none",
  emergency: false,
  latestRoute: []
};

const elements = {
  form: document.querySelector("#routingForm"),
  sourceSelect: document.querySelector("#sourceSelect"),
  destinationSelect: document.querySelector("#destinationSelect"),
  roadSelect: document.querySelector("#roadSelect"),
  congestionSelect: document.querySelector("#congestionSelect"),
  emergencyButton: document.querySelector("#emergencyButton"),
  graph: document.querySelector("#cityGraph"),
  pathOutput: document.querySelector("#pathOutput"),
  costOutput: document.querySelector("#costOutput"),
  visitedOutput: document.querySelector("#visitedOutput"),
  signalOutput: document.querySelector("#signalOutput"),
  signalList: document.querySelector("#signalList"),
  routeSummary: document.querySelector("#routeSummary"),
  modeChip: document.querySelector("#modeChip"),
  scenarioButtons: document.querySelectorAll("[data-scenario]")
};

class PriorityQueue {
  constructor() {
    this.items = [];
  }

  enqueue(value, priority) {
    this.items.push({ value, priority });
    this.bubbleUp(this.items.length - 1);
  }

  dequeue() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const end = this.items.pop();

    if (this.items.length > 0) {
      this.items[0] = end;
      this.sinkDown(0);
    }

    return top;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.items[parentIndex].priority <= this.items[index].priority) break;
      [this.items[parentIndex], this.items[index]] = [this.items[index], this.items[parentIndex]];
      index = parentIndex;
    }
  }

  sinkDown(index) {
    const length = this.items.length;

    while (true) {
      const left = index * 2 + 1;
      const right = index * 2 + 2;
      let smallest = index;

      if (left < length && this.items[left].priority < this.items[smallest].priority) {
        smallest = left;
      }

      if (right < length && this.items[right].priority < this.items[smallest].priority) {
        smallest = right;
      }

      if (smallest === index) break;
      [this.items[smallest], this.items[index]] = [this.items[index], this.items[smallest]];
      index = smallest;
    }
  }

  get isEmpty() {
    return this.items.length === 0;
  }
}

function edgeId(from, to) {
  return [from, to].sort().join("-");
}

function displayName(id) {
  return `${id} - ${nodes[id].name}`;
}

function getWeightedEdges() {
  return baseEdges.map((edge) => {
    const id = edgeId(edge.from, edge.to);
    const multiplier = id === state.congestedRoad
      ? congestionMultipliers[state.congestionLevel]
      : 1;

    return {
      ...edge,
      id,
      currentWeight: Math.ceil(edge.weight * multiplier),
      congested: id === state.congestedRoad && state.congestionLevel !== "none"
    };
  });
}

function buildGraph(edges) {
  const graph = Object.fromEntries(Object.keys(nodes).map((node) => [node, []]));

  edges.forEach((edge) => {
    graph[edge.from].push({ node: edge.to, weight: edge.currentWeight });
    graph[edge.to].push({ node: edge.from, weight: edge.currentWeight });
  });

  return graph;
}

function dijkstra(source, destination, edges = getWeightedEdges()) {
  const graph = buildGraph(edges);
  const distances = {};
  const previous = {};
  const queue = new PriorityQueue();
  const visited = [];
  const settled = new Set();

  Object.keys(nodes).forEach((node) => {
    distances[node] = Infinity;
    previous[node] = null;
  });

  distances[source] = 0;
  queue.enqueue(source, 0);

  while (!queue.isEmpty) {
    const current = queue.dequeue();
    if (!current || settled.has(current.value)) continue;

    const currentNode = current.value;
    settled.add(currentNode);
    visited.push(currentNode);

    if (currentNode === destination) break;

    graph[currentNode].forEach((neighbor) => {
      const candidateDistance = distances[currentNode] + neighbor.weight;

      if (candidateDistance < distances[neighbor.node]) {
        distances[neighbor.node] = candidateDistance;
        previous[neighbor.node] = currentNode;
        queue.enqueue(neighbor.node, candidateDistance);
      }
    });
  }

  return {
    path: reconstructPath(previous, source, destination),
    cost: distances[destination],
    visited
  };
}

function reconstructPath(previous, source, destination) {
  const path = [];
  let current = destination;

  while (current) {
    path.unshift(current);
    if (current === source) break;
    current = previous[current];
  }

  return path[0] === source ? path : [];
}

function routeEdgeIds(path) {
  return path.slice(0, -1).map((node, index) => edgeId(node, path[index + 1]));
}

function populateControls() {
  state.source = elements.sourceSelect.value || state.source;
  state.destination = elements.destinationSelect.value || state.destination;
  const nodeOptions = Object.keys(nodes)
    .map((id) => `<option value="${id}">${displayName(id)}</option>`)
    .join("");

  elements.sourceSelect.innerHTML = nodeOptions;
  elements.destinationSelect.innerHTML = nodeOptions;
  elements.roadSelect.innerHTML = [
    '<option value="none">No road selected</option>',
    ...baseEdges.map((edge) => {
      const id = edgeId(edge.from, edge.to);
      return `<option value="${id}">${edge.from} - ${edge.to} (${edge.weight})</option>`;
    })
  ].join("");

  elements.sourceSelect.value = state.source;
  elements.destinationSelect.value = state.destination;
  elements.roadSelect.value = state.congestedRoad;
  elements.congestionSelect.value = state.congestionLevel;
}

function drawGraph(route = []) {
  const edges = getWeightedEdges();
  const routeEdges = new Set(routeEdgeIds(route));
  const routeNodes = new Set(route);
  const svgParts = [
    '<title id="graphTitle">Weighted road graph</title>',
    '<desc id="graphDesc">Road network with highlighted shortest path and signal priority status.</desc>'
  ];

  edges.forEach((edge) => {
    const start = nodes[edge.from];
    const end = nodes[edge.to];
    const midpointX = (start.x + end.x) / 2;
    const midpointY = (start.y + end.y) / 2;
    const routeClass = routeEdges.has(edge.id) ? " is-route" : "";
    const priorityClass = state.emergency && routeEdges.has(edge.id) ? " is-priority" : "";
    const congestionClass = edge.congested ? " is-congested" : "";

    svgParts.push(`
      <line class="road${routeClass}${priorityClass}${congestionClass}" x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}"></line>
      <text class="weight-label" x="${midpointX}" y="${midpointY - 9}">${edge.currentWeight}</text>
    `);
  });

  Object.entries(nodes).forEach(([id, node]) => {
    const sourceClass = id === state.source ? " is-source" : "";
    const destinationClass = id === state.destination ? " is-destination" : "";
    const routeClass = routeNodes.has(id) ? " is-route" : "";
    const priorityClass = state.emergency && routeNodes.has(id) ? " is-priority" : "";

    svgParts.push(`
      <circle class="node${routeClass}${sourceClass}${destinationClass}${priorityClass}" cx="${node.x}" cy="${node.y}" r="25"></circle>
      <text class="node-label" x="${node.x}" y="${node.y}">${id}</text>
    `);
  });

  elements.graph.innerHTML = svgParts.join("");
}

function updateResult(result) {
  state.latestRoute = result.path;

  if (result.path.length === 0) {
    elements.pathOutput.textContent = "No available route";
    elements.costOutput.textContent = "-";
    elements.visitedOutput.textContent = String(result.visited.length);
    elements.routeSummary.textContent = "No route is available for the selected junctions.";
    return;
  }

  const pathText = result.path.map(displayName).join(" -> ");
  elements.pathOutput.textContent = pathText;
  elements.costOutput.textContent = result.cost;
  elements.visitedOutput.textContent = result.visited.length;
  elements.signalOutput.textContent = state.emergency ? "Green corridor" : "Standard";
  elements.routeSummary.textContent = `${result.path.join(" -> ")} with total cost ${result.cost}`;

  renderSignalStatus(result.path);
  drawGraph(result.path);
  updateModeDisplay();
}

function renderSignalStatus(path) {
  elements.signalList.innerHTML = "";

  Object.entries(nodes).forEach(([id, node]) => {
    const li = document.createElement("li");
    const active = path.includes(id);
    li.className = state.emergency && active ? "priority" : "";
    li.textContent = state.emergency && active
      ? `${id} - ${node.name}: priority green`
      : `${id} - ${node.name}: normal cycle`;
    elements.signalList.appendChild(li);
  });
}

function updateModeDisplay() {
  elements.emergencyButton.classList.toggle("is-active", state.emergency);
  elements.emergencyButton.setAttribute("aria-pressed", String(state.emergency));
  elements.modeChip.classList.toggle("is-emergency", state.emergency);
  elements.modeChip.textContent = state.emergency ? "Emergency green corridor" : "Normal routing";
}

function calculateRoute() {
  if (state.source === state.destination) {
    elements.pathOutput.textContent = "Source and destination are the same junction";
    elements.costOutput.textContent = "0";
    elements.visitedOutput.textContent = "1";
    elements.signalOutput.textContent = state.emergency ? "Green corridor" : "Standard";
    elements.routeSummary.textContent = "Already at the selected destination.";
    renderSignalStatus([state.source]);
    drawGraph([state.source]);
    updateModeDisplay();
    return;
  }

  const result = dijkstra(state.source, state.destination);
  updateResult(result);
}

function syncStateFromControls() {
  state.source = elements.sourceSelect.value;
  state.destination = elements.destinationSelect.value;
  state.congestedRoad = elements.roadSelect.value;
  state.congestionLevel = elements.congestionSelect.value;

  if (state.congestedRoad === "none") {
    state.congestionLevel = "none";
    elements.congestionSelect.value = "none";
  }
}

function applyScenario(scenario) {
  if (scenario === "normal") {
    state.source = "A";
    state.destination = "F";
    state.congestedRoad = "none";
    state.congestionLevel = "none";
    state.emergency = false;
  }

  if (scenario === "congested") {
    state.source = "A";
    state.destination = "F";
    state.congestedRoad = edgeId("B", "E");
    state.congestionLevel = "blocked";
    state.emergency = false;
  }

  if (scenario === "emergency") {
    state.source = "D";
    state.destination = "C";
    state.congestedRoad = edgeId("B", "E");
    state.congestionLevel = "heavy";
    state.emergency = true;
  }

  populateControls();
  updateModeDisplay();
  calculateRoute();
}

function bindEvents() {
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    syncStateFromControls();
    calculateRoute();
  });

  [
    elements.sourceSelect,
    elements.destinationSelect,
    elements.roadSelect,
    elements.congestionSelect
  ].forEach((control) => {
    control.addEventListener("change", () => {
      syncStateFromControls();
      calculateRoute();
    });
  });

  elements.emergencyButton.addEventListener("click", () => {
    state.emergency = !state.emergency;
    calculateRoute();
  });

  elements.scenarioButtons.forEach((button) => {
    button.addEventListener("click", () => applyScenario(button.dataset.scenario));
  });
}

window.__trafficDemo = {
  dijkstra,
  getWeightedEdges,
  applyScenario,
  state
};

populateControls();
bindEvents();
drawGraph();
calculateRoute();
