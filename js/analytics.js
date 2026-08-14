firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) {
    location.href = "login.html";
    return;
  }
  try {
    const snap = await firebase.firestore().collection("predictions").where("userId", "==", user.uid).get();
    const history = [];
    snap.forEach(d => history.push(d.data()));

    const total = history.length;
    const low = history.filter(h => h.risk === "Low").length;
    const medium = history.filter(h => h.risk === "Medium").length;
    const high = history.filter(h => h.risk === "High").length;

    document.getElementById("totalPredictions").textContent = total;
    document.getElementById("healthyCount").textContent = low;
    document.getElementById("riskCount").textContent = medium + high;

    const diseaseCounts = {};
    history.forEach(h => { diseaseCounts[h.disease] = (diseaseCounts[h.disease] || 0) + 1; });
    const diseaseLabels = Object.keys(diseaseCounts).length ? Object.keys(diseaseCounts) : ["No data"];
    const diseaseData = Object.keys(diseaseCounts).length ? Object.values(diseaseCounts) : [1];

    const dayCounts = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    history.forEach(item => {
      try {
        const dt = new Date(item.date);
        if (!isNaN(dt)) dayCounts[dayNames[dt.getDay()]]++;
      } catch (e) {}
    });
    const weekLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekData = weekLabels.map(d => dayCounts[d]);
    const avgConf = history.length
      ? Math.round(history.reduce((s, h) => s + (h.confidence || 0), 0) / history.length)
      : 0;

    new Chart(document.getElementById("diseaseChart"), {
      type: "bar",
      data: { labels: diseaseLabels, datasets: [{ label: "Predictions", data: diseaseData, backgroundColor: "#0d9488", borderRadius: 6 }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
    new Chart(document.getElementById("riskChart"), {
      type: "pie",
      data: {
        labels: total ? ["Low Risk", "Medium Risk", "High Risk"] : ["No data"],
        datasets: [{ data: total ? [low, medium, high] : [1], backgroundColor: total ? ["#10b981", "#f59e0b", "#f43f5e"] : ["#e2e8f0"] }]
      },
      options: { responsive: true, plugins: { legend: { position: "bottom" } } }
    });
    new Chart(document.getElementById("weeklyChart"), {
      type: "line",
      data: {
        labels: weekLabels,
        datasets: [{ label: "Weekly", data: weekData, fill: true, borderColor: "#0d9488", backgroundColor: "rgba(13,148,136,0.15)", tension: 0.4 }]
      },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
    new Chart(document.getElementById("confidenceChart"), {
      type: "doughnut",
      data: {
        labels: ["Avg Confidence", "Remaining"],
        datasets: [{ data: [avgConf, Math.max(0, 100 - avgConf)], backgroundColor: ["#0d9488", "#e2e8f0"] }]
      },
      options: { responsive: true, plugins: { legend: { position: "bottom" } } }
    });
  } catch (err) {
    console.error(err);
  }
});
