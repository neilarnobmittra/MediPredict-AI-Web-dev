firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }
  const name = user.displayName || user.email.split("@")[0];
  localStorage.setItem(
    "currentUser",
    JSON.stringify({ uid: user.uid, name, email: user.email })
  );

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setText("userName", name);
  setText("profileName", name);
  const img = document.getElementById("profileImage");
  if (img) {
    img.src = `https://ui-avatars.com/api/?background=0d9488&color=ffffff&name=${encodeURIComponent(name)}`;
  }

  const hour = new Date().getHours();
  let greet = "Welcome";
  if (hour < 12) greet = "Good Morning";
  else if (hour < 18) greet = "Good Afternoon";
  else greet = "Good Evening";
  const top = document.querySelector(".topbar h2");
  if (top) top.innerHTML = `${greet}, <span id="userName">${name}</span> 👋`;

  await loadDashboard(user.uid);
});

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    if (confirm("Logout from dashboard?")) {
      await firebase.auth().signOut();
      localStorage.clear();
      window.location.href = "login.html";
    }
  });
}

function animateCounter(el, target) {
  target = Number(target) || 0;
  if (target === 0) {
    el.innerText = "0";
    return;
  }
  let count = 0;
  const increment = Math.max(1, target / 40);
  function update() {
    count += increment;
    if (count < target) {
      el.innerText = Math.floor(count);
      requestAnimationFrame(update);
    } else el.innerText = target;
  }
  update();
}

function getRisk(item) {
  const r = (item.risk || item.severity || item.Severity || "").toString();
  if (/high/i.test(r)) return "High";
  if (/medium|moderate/i.test(r)) return "Medium";
  if (/low/i.test(r)) return "Low";
  // fallback from confidence
  const c = Number(item.confidence);
  if (!isNaN(c)) {
    if (c >= 50) return "High";
    if (c >= 25) return "Medium";
    return "Low";
  }
  return "Low";
}

function parseDate(item) {
  if (item.createdAt && item.createdAt.toDate) {
    try {
      return item.createdAt.toDate();
    } catch (e) {}
  }
  if (item.createdAt && typeof item.createdAt === "string") {
    const d = new Date(item.createdAt);
    if (!isNaN(d)) return d;
  }
  if (item.date) {
    const d = new Date(item.date);
    if (!isNaN(d)) return d;
  }
  if (item.savedAt) {
    const d = new Date(item.savedAt);
    if (!isNaN(d)) return d;
  }
  return null;
}

async function fetchPredictions(uid) {
  const history = [];
  try {
    const snap = await firebase
      .firestore()
      .collection("predictions")
      .where("userId", "==", uid)
      .get();
    snap.forEach(doc => history.push({ id: doc.id, ...doc.data() }));
  } catch (err) {
    console.warn("Query by userId failed, trying full scan:", err);
    // Fallback: read collection and filter (works if rules allow list)
    try {
      const snap = await firebase.firestore().collection("predictions").get();
      snap.forEach(doc => {
        const data = doc.data();
        if (data.userId === uid) history.push({ id: doc.id, ...data });
      });
    } catch (err2) {
      console.error("Firestore load failed:", err2);
      throw err2;
    }
  }
  history.sort((a, b) => {
    const da = parseDate(a) || new Date(0);
    const db = parseDate(b) || new Date(0);
    return db - da;
  });
  return history;
}

async function loadDashboard(uid) {
  try {
    let history = [];
    if (window.HistoryStore) {
      history = await HistoryStore.load(uid);
    } else {
      history = await fetchPredictions(uid);
    }
    console.log("Dashboard history count:", history.length, history);

    const total = history.length;
    const low = history.filter(h => getRisk(h) === "Low").length;
    const high = history.filter(h => getRisk(h) === "High").length;

    const counters = document.querySelectorAll(".counter");
    if (counters[0]) animateCounter(counters[0], total);
    if (counters[1]) animateCounter(counters[1], low);
    if (counters[2]) animateCounter(counters[2], high);

    const tbody = document.getElementById("recentPredictions");
    if (tbody) {
      if (!history.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#64748b">
          No predictions in Firebase yet. Run <b>Symptom Checker</b> while logged in.
          (Old SQLite predictions are not shown here.)
        </td></tr>`;
      } else {
        tbody.innerHTML = "";
        history.slice(0, 8).forEach(item => {
          const risk = getRisk(item);
          let badge = "green";
          if (risk === "Medium") badge = "orange";
          if (risk === "High") badge = "red";
          const dt = parseDate(item);
          const dateStr = dt
            ? dt.toLocaleString()
            : item.date || "—";
          tbody.innerHTML += `
            <tr>
              <td>${item.disease || "—"}</td>
              <td>${item.confidence != null ? item.confidence + "%" : "—"}</td>
              <td><span class="badge ${badge}">${risk}</span></td>
              <td>${dateStr}</td>
              <td><span class="status online">Saved</span></td>
            </tr>`;
        });
      }
    }

    // Charts
    const diseaseCounts = {};
    const riskCounts = { Low: 0, Medium: 0, High: 0 };
    const monthCounts = {};
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    history.forEach(item => {
      const d = item.disease || "Unknown";
      diseaseCounts[d] = (diseaseCounts[d] || 0) + 1;
      riskCounts[getRisk(item)]++;
      const dt = parseDate(item);
      if (dt) {
        const key = dt.toLocaleString("default", { month: "short", year: "2-digit" });
        monthCounts[key] = (monthCounts[key] || 0) + 1;
      }
    });

    // Chronological month labels from data
    const trendEntries = Object.entries(monthCounts);
    // If only one bucket, still show it
    let trendLabels = trendEntries.map(e => e[0]);
    let trendData = trendEntries.map(e => e[1]);
    if (!trendLabels.length && history.length) {
      // dates failed to parse — show by index
      trendLabels = history
        .slice()
        .reverse()
        .map((_, i) => "#" + (i + 1));
      trendData = history.slice().reverse().map(() => 1);
    }
    if (!trendLabels.length) {
      trendLabels = ["No data"];
      trendData = [0];
    }

    const diseaseLabels = Object.keys(diseaseCounts).length
      ? Object.keys(diseaseCounts)
      : ["No data yet"];
    const diseaseData = Object.keys(diseaseCounts).length
      ? Object.values(diseaseCounts)
      : [1];

    const riskData = [riskCounts.Low, riskCounts.Medium, riskCounts.High];
    const hasRisk = riskData.some(v => v > 0);

    const mk = (id, cfg) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.chartInstance) el.chartInstance.destroy();
      el.chartInstance = new Chart(el, cfg);
    };

    mk("predictionChart", {
      type: "line",
      data: {
        labels: trendLabels,
        datasets: [
          {
            label: "Predictions",
            data: trendData,
            borderColor: "#0d9488",
            backgroundColor: "rgba(13,148,136,.15)",
            fill: true,
            tension: 0.35,
            borderWidth: 3,
            pointRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });

    mk("diseaseChart", {
      type: "doughnut",
      data: {
        labels: diseaseLabels,
        datasets: [
          {
            data: diseaseData,
            backgroundColor: [
              "#0d9488",
              "#10b981",
              "#f59e0b",
              "#f43f5e",
              "#8b5cf6",
              "#06b6d4"
            ],
            borderWidth: 2,
            borderColor: "#fff"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } }
      }
    });

    mk("riskChart", {
      type: "pie",
      data: {
        labels: hasRisk ? ["Low", "Medium", "High"] : ["No data"],
        datasets: [
          {
            data: hasRisk ? riskData : [1],
            backgroundColor: hasRisk
              ? ["#10b981", "#f59e0b", "#f43f5e"]
              : ["#e2e8f0"]
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } }
      }
    });
  } catch (e) {
    console.error(e);
    const tbody = document.getElementById("recentPredictions");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="5" style="color:#b91c1c;text-align:center">
        Could not load predictions: ${e.message || e}<br>
        Check Firestore rules (allow read if request.auth != null)
      </td></tr>`;
    }
  }
}
