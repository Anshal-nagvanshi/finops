const mockResources = [
  {
    id: 1,
    name: "Prod-App-Server-01",
    type: "Virtual Machine",
    provider: "AWS",
    cpuUtilization: 12,
    monthlyCost: 120,
    status: "Underutilized"
  },
  {
    id: 2,
    name: "Dev-Database-Test",
    type: "Database",
    provider: "Azure",
    cpuUtilization: 4,
    monthlyCost: 85,
    status: "Idle"
  },
  {
    id: 3,
    name: "Analytics-Cluster",
    type: "Kubernetes",
    provider: "GCP",
    cpuUtilization: 78,
    monthlyCost: 450,
    status: "Optimal"
  },
  {
    id: 4,
    name: "Staging-Storage-Bucket",
    type: "Storage",
    provider: "AWS",
    cpuUtilization: 0,
    monthlyCost: 60,
    status: "Idle"
  }
];

module.exports = mockResources;
