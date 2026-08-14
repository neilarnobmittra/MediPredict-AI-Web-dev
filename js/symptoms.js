firebase.auth().onAuthStateChanged(u => { if (!u) location.href = "login.html"; });

let allSymptoms = [];
let selected = new Set();

const pre = localStorage.getItem("preselectSymptoms");
if (pre) {
  try {
    JSON.parse(pre).forEach(s => selected.add(s));
    localStorage.removeItem("preselectSymptoms");
  } catch (e) {}
}

async function loadSymptoms() {
  try {
    const res = await fetch((window.API_BASE||"") + "/api/symptoms");
    const data = await res.json();
    allSymptoms = data.symptoms || [];
    renderChips(allSymptoms);
  } catch (e) {
    document.getElementById("symptomGrid").innerHTML =
      "<p style='color:red;font-size:13px'>Backend not running. Start server.py first.</p>";
  }
}

function labelize(s) {
  return s.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

function renderChips(list) {
  const grid = document.getElementById("symptomGrid");
  grid.innerHTML = "";
  list.forEach(s => {
    const div = document.createElement("div");
    div.className = "sym-chip" + (selected.has(s) ? " active" : "");
    div.textContent = labelize(s);
    div.onclick = () => {
      if (selected.has(s)) selected.delete(s);
      else selected.add(s);
      div.classList.toggle("active");
    };
    grid.appendChild(div);
  });
}

document.getElementById("symptomSearch").addEventListener("input", e => {
  const q = e.target.value.toLowerCase();
  renderChips(allSymptoms.filter(s => labelize(s).toLowerCase().includes(q) || s.includes(q)));
});

document.getElementById("predictBtn").onclick = async () => {
  if (selected.size === 0) {
    alert("Please select at least one symptom");
    return;
  }
  const loader = document.getElementById("loader");
  loader.classList.remove("hidden");

  try {
    const res = await fetch((window.API_BASE||"") + "/api/predict-symptoms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symptoms: Array.from(selected),
        age: document.getElementById("age").value,
        gender: document.getElementById("gender").value
      })
    });
    const data = await res.json();
    if (!data.predictions || !data.predictions.length) {
      throw new Error(data.error || "No predictions returned");
    }

    const top = data.predictions[0];
    const fullResult = {
      disease: top.disease,
      confidence: top.confidence,
      risk: top.severity,
      date: new Date().toLocaleString(),
      specialist: top.specialist,
      precautions: top.precautions,
      matched_symptoms: top.matched_symptoms || [],
      predictions: data.predictions,
      selected_symptoms: data.selected_symptoms || [],
      disclaimer: data.disclaimer,
      type: "symptom"
    };

    const user = firebase.auth().currentUser;
    const historyItem = {
      userId: user ? user.uid : null,
      disease: top.disease,
      confidence: top.confidence,
      risk: top.severity || top.risk || "Low",
      severity: top.severity || top.risk || "Low",
      date: fullResult.date,
      createdAt: new Date().toISOString(),
      type: "symptom",
      top5: data.predictions,
      symptoms: data.selected_symptoms
    };
    if (window.HistoryStore) {
      HistoryStore.saveLocal(historyItem);
      await HistoryStore.saveFirebase(historyItem);
    } else if (user) {
      try {
        await firebase.firestore().collection("predictions").add(historyItem);
      } catch (fbErr) {
        console.warn("Firestore save failed:", fbErr);
        const list = JSON.parse(localStorage.getItem("predictionHistory") || "[]");
        list.unshift(historyItem);
        localStorage.setItem("predictionHistory", JSON.stringify(list.slice(0, 100)));
      }
    }

    localStorage.setItem("lastPrediction", JSON.stringify(fullResult));
    window.location.href = "result.html";
  } catch (err) {
    alert(err.message || "Prediction failed");
  } finally {
    loader.classList.add("hidden");
  }
};

loadSymptoms();
