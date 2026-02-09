const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const algorithmSelect = document.getElementById("algorithm");
const speedInput = document.getElementById("speed");
const runBtn = document.getElementById("run");
const mazeBtn = document.getElementById("maze");
const clearSearchBtn = document.getElementById("clearSearch");
const resetBtn = document.getElementById("reset");

const rows = 24;
const cols = 42;
let cell = 20;
let running = false;
let dragging = false;

let start = { r: 5, c: 5 };
let goal = { r: rows - 6, c: cols - 7 };

let grid = createGrid();

function createGrid() {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ wall: false, weight: 1, visited: false, path: false }))
  );
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cell = Math.min(rect.width / cols, rect.height / rows);
  draw();
}

function inBounds(r, c) {
  return r >= 0 && c >= 0 && r < rows && c < cols;
}

function keyOf(r, c) {
  return `${r},${c}`;
}

function neighbors(r, c) {
  return [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1]
  ].filter(([nr, nc]) => inBounds(nr, nc) && !grid[nr][nc].wall);
}

function heuristic(r, c) {
  return Math.abs(goal.r - r) + Math.abs(goal.c - c);
}

function clearSearchState() {
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      grid[r][c].visited = false;
      grid[r][c].path = false;
    }
  }
}

function reconstruct(parentMap, endKey) {
  const path = [];
  let cur = endKey;
  while (cur) {
    const [r, c] = cur.split(",").map(Number);
    path.push({ r, c });
    cur = parentMap.get(cur);
  }
  return path.reverse();
}

function runSearch() {
  clearSearchState();
  const mode = algorithmSelect.value;

  const parent = new Map();
  const dist = new Map();
  const open = [];
  const visitedOrder = [];
  const startKey = keyOf(start.r, start.c);
  const goalKey = keyOf(goal.r, goal.c);

  dist.set(startKey, 0);
  open.push({ r: start.r, c: start.c, score: 0 });

  while (open.length) {
    open.sort((a, b) => a.score - b.score);
    const current = open.shift();
    const ck = keyOf(current.r, current.c);

    if (grid[current.r][current.c].visited) {
      continue;
    }

    grid[current.r][current.c].visited = true;
    visitedOrder.push({ r: current.r, c: current.c });

    if (ck === goalKey) {
      return { visitedOrder, path: reconstruct(parent, goalKey) };
    }

    for (const [nr, nc] of neighbors(current.r, current.c)) {
      const nk = keyOf(nr, nc);
      const weight = grid[nr][nc].weight;
      const currentDist = dist.get(ck) ?? Infinity;
      const tentative = currentDist + (mode === "bfs" ? 1 : weight);

      if (tentative < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, tentative);
        parent.set(nk, ck);

        let score = tentative;
        if (mode === "astar") {
          score += heuristic(nr, nc);
        }

        open.push({ r: nr, c: nc, score });
      }
    }
  }

  return { visitedOrder, path: [] };
}

function animateResult(result) {
  running = true;
  let i = 0;
  const delay = Math.max(8, 95 - Number(speedInput.value));

  function stepVisited() {
    if (i < result.visitedOrder.length) {
      const { r, c } = result.visitedOrder[i];
      if (!(r === start.r && c === start.c) && !(r === goal.r && c === goal.c)) {
        grid[r][c].visited = true;
      }
      i += 1;
      draw();
      setTimeout(stepVisited, delay);
      return;
    }

    let j = 0;
    const path = result.path;
    function stepPath() {
      if (j < path.length) {
        const { r, c } = path[j];
        if (!(r === start.r && c === start.c) && !(r === goal.r && c === goal.c)) {
          grid[r][c].path = true;
        }
        j += 1;
        draw();
        setTimeout(stepPath, delay + 5);
      } else {
        running = false;
      }
    }
    stepPath();
  }

  stepVisited();
}

function drawCell(r, c, color) {
  ctx.fillStyle = color;
  ctx.fillRect(c * cell, r * cell, cell - 1, cell - 1);
}

function draw() {
  ctx.fillStyle = "#0d1525";
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const node = grid[r][c];
      let color = "#1a2741";

      if (node.wall) color = "#293142";
      else if (node.weight > 1) color = "#ffd166";
      if (node.visited) color = "#4cc9f0";
      if (node.path) color = "#f7ff61";

      drawCell(r, c, color);
    }
  }

  drawCell(start.r, start.c, "#21d07a");
  drawCell(goal.r, goal.c, "#ef476f");
}

function pointerToCell(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  return {
    c: Math.floor(x / cell),
    r: Math.floor(y / cell)
  };
}

function mutateCell(event) {
  const { r, c } = pointerToCell(event);
  if (!inBounds(r, c)) return;

  if (event.shiftKey) {
    start = { r, c };
  } else if (event.altKey) {
    goal = { r, c };
  } else {
    const node = grid[r][c];
    if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) return;

    if (event.button === 2) {
      node.wall = false;
      node.weight = node.weight > 1 ? 1 : 5;
    } else {
      node.weight = 1;
      node.wall = !node.wall;
    }
  }

  clearSearchState();
  draw();
}

function buildMaze() {
  clearSearchState();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) {
        grid[r][c].wall = false;
        grid[r][c].weight = 1;
        continue;
      }

      const seed = Math.random();
      grid[r][c].wall = seed < 0.24;
      grid[r][c].weight = !grid[r][c].wall && seed > 0.86 ? 5 : 1;
    }
  }
  draw();
}

runBtn.addEventListener("click", () => {
  if (running) return;
  clearSearchState();
  const result = runSearch();
  clearSearchState();
  animateResult(result);
});

mazeBtn.addEventListener("click", () => {
  if (!running) buildMaze();
});

clearSearchBtn.addEventListener("click", () => {
  if (!running) {
    clearSearchState();
    draw();
  }
});

resetBtn.addEventListener("click", () => {
  if (running) return;
  grid = createGrid();
  clearSearchState();
  draw();
});

canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("pointerdown", (event) => {
  if (running) return;
  dragging = true;
  mutateCell(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (dragging && !running) mutateCell(event);
});
window.addEventListener("pointerup", () => {
  dragging = false;
});
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
draw();
