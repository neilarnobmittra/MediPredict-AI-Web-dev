firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) {
    location.href = "login.html";
    return;
  }
  await loadHistory(user.uid);
});

const tbody = document.getElementById("historyBody");
let history = [];

async function loadHistory(uid) {
  try {
    if (window.HistoryStore) {
      history = await HistoryStore.load(uid);
    } else {
      history = [];
    }
    renderTable(history);
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="5">Error: ${err.message}</td></tr>`;
  }
}

function renderTable(data) {
  tbody.innerHTML = "";
  if (!data.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center">No prediction history yet. Use Symptom Checker first.</td></tr>`;
    return;
  }
  data.forEach((item) => {
    const risk = item.risk || item.severity || "—";
    tbody.innerHTML += `
      <tr>
        <td>${item.disease || "—"}</td>
        <td>${item.confidence != null ? item.confidence + "%" : "—"}</td>
        <td>${risk}</td>
        <td>${item.date || item.createdAt || ""}</td>
        <td>
          <button class="delete" onclick="deletePrediction('${item.id || ""}')">Delete</button>
        </td>
      </tr>`;
  });
}

const searchEl = document.getElementById("search");
if (searchEl) {
  searchEl.addEventListener("keyup", (e) => {
    const value = e.target.value.toLowerCase();
    renderTable(history.filter(x => (x.disease || "").toLowerCase().includes(value)));
  });
}

async function deletePrediction(id) {
  if (!id || !confirm("Delete this prediction?")) return;
  try {
    await firebase.firestore().collection("predictions").doc(id).delete();
  } catch (e) {
    console.warn(e);
  }
  // also remove local
  const list = JSON.parse(localStorage.getItem("predictionHistory") || "[]").filter(
    p => p.id !== id
  );
  localStorage.setItem("predictionHistory", JSON.stringify(list));
  history = history.filter(h => h.id !== id);
  renderTable(history);
}

const delAll = document.getElementById("deleteAll");
if (delAll) {
  delAll.onclick = async () => {
    if (!confirm("Delete all local history?")) return;
    localStorage.removeItem("predictionHistory");
    history = [];
    renderTable(history);
  };
}

const exp = document.getElementById("exportCSV");
if (exp) {
  exp.addEventListener("click", () => {
    if (!history.length) {
      alert("No history available.");
      return;
    }
    let csv = "Disease,Confidence,Risk,Date\n";
    history.forEach(item => {
      csv += `${item.disease},${item.confidence}%,${item.risk || item.severity},"${item.date}"\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Prediction_History.csv";
    a.click();
  });
}
