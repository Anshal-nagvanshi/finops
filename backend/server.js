const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const initialResources = require("./mockData");

const rootEnvPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(rootEnvPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(rootEnvPath);
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let resources = JSON.parse(JSON.stringify(initialResources));
let realizedSavings = 0;

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function isResourceWasted(r) {
  return (
    Number(r.cpuUtilization) < 15 ||
    r.status === "Idle" ||
    r.status === "Underutilized"
  );
}

function deriveStatus(cpu) {
  if (cpu === 0) return "Idle";
  if (cpu < 15) return "Underutilized";
  return "Optimal";
}

function rightsizeItem(item) {
  const newCost = Math.max(1, round2(Number(item.monthlyCost) * 0.3));
  const savedAmount = round2(Math.max(0, Number(item.monthlyCost) - newCost));
  const newCpu =
    item.cpuUtilization === 0
      ? 45
      : Math.min(82, Math.max(55, item.cpuUtilization * 4));

  return {
    savedAmount,
    updated: {
      ...item,
      monthlyCost: newCost,
      cpuUtilization: newCpu,
      status: "Optimal"
    }
  };
}

function computeAnalytics(items) {
  const totalSpend = round2(
    items.reduce((sum, r) => sum + Number(r.monthlyCost || 0), 0)
  );
  const wastedItems = items.filter(isResourceWasted);
  const wastedSpend = round2(
    wastedItems.reduce((sum, r) => sum + Number(r.monthlyCost || 0), 0)
  );
  const potentialSavings = round2(wastedSpend * 0.7);

  return {
    totalResources: items.length,
    totalSpend,
    wastedCount: wastedItems.length,
    wastedSpend,
    potentialSavings,
    realizedSavings
  };
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/resources", (req, res) => {
  res.json({
    summary: computeAnalytics(resources),
    resources
  });
});

app.post("/api/resources", (req, res) => {
  const { name, type, provider, cpuUtilization, monthlyCost } = req.body || {};
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (!trimmedName || !type || !provider) {
    return res.status(400).json({ error: "Missing required resource fields" });
  }

  const parsedCpu = Number(cpuUtilization);
  if (
    cpuUtilization === undefined ||
    cpuUtilization === null ||
    cpuUtilization === "" ||
    Number.isNaN(parsedCpu) ||
    !Number.isFinite(parsedCpu)
  ) {
    return res.status(400).json({ error: "CPU utilization must be a valid number between 0 and 100" });
  }

  const parsedCost = Number(monthlyCost);
  if (!Number.isFinite(parsedCost) || parsedCost <= 0) {
    return res.status(400).json({ error: "Monthly cost must be greater than $0" });
  }

  const cpu = Math.max(0, Math.min(100, parsedCpu));
  const cost = round2(Math.max(1, parsedCost));
  const status = deriveStatus(cpu);
  const nextId = resources.length ? Math.max(...resources.map((r) => r.id)) + 1 : 1;

  const created = {
    id: nextId,
    name: trimmedName,
    type,
    provider,
    cpuUtilization: cpu,
    monthlyCost: cost,
    status
  };

  resources.push(created);
  res.status(201).json({
    resource: created,
    resources,
    summary: computeAnalytics(resources)
  });
});

app.patch("/api/resources/:id/rightsize", (req, res) => {
  const id = Number(req.params.id);
  const idx = resources.findIndex((r) => r.id === id);
  if (idx === -1) return res.status(404).json({ error: "Resource not found" });

  const item = resources[idx];
  if (!isResourceWasted(item)) {
    return res.status(400).json({ error: "Resource is already optimal" });
  }

  const { savedAmount, updated } = rightsizeItem(item);
  resources[idx] = updated;
  realizedSavings = round2(realizedSavings + savedAmount);

  res.json({
    resource: updated,
    savedAmount,
    resources,
    summary: computeAnalytics(resources)
  });
});

app.post("/api/resources/optimize-all", (req, res) => {
  let optimizedCount = 0;
  let batchSaved = 0;

  resources = resources.map((item) => {
    if (!isResourceWasted(item)) return item;
    const { savedAmount, updated } = rightsizeItem(item);
    optimizedCount += 1;
    batchSaved = round2(batchSaved + savedAmount);
    return updated;
  });

  realizedSavings = round2(realizedSavings + batchSaved);

  res.json({
    optimizedCount,
    savedAmount: batchSaved,
    resources,
    summary: computeAnalytics(resources)
  });
});

app.delete("/api/resources/:id", (req, res) => {
  const id = Number(req.params.id);
  const idx = resources.findIndex((r) => r.id === id);
  if (idx === -1) return res.status(404).json({ error: "Resource not found" });

  const [deleted] = resources.splice(idx, 1);
  realizedSavings = round2(realizedSavings + Number(deleted.monthlyCost || 0));

  res.json({
    deleted,
    summary: computeAnalytics(resources),
    resources
  });
});

app.post("/api/resources/reset", (req, res) => {
  resources = JSON.parse(JSON.stringify(initialResources));
  realizedSavings = 0;
  res.json({ summary: computeAnalytics(resources), resources });
});

const frontendDist = path.join(__dirname, "..", "frontend", "dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`FinOps API server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
