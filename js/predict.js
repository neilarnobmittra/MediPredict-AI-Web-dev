firebase.auth().onAuthStateChanged(user => {
  if (!user) location.href = "login.html";
});

const form = document.getElementById("predictForm");
const loader = document.getElementById("loader");
const savedBox = document.getElementById("savedBox");

function calcBmi(weightKg, heightCm) {
  const h = heightCm / 100;
  if (!h) return null;
  return +(weightKg / (h * h)).toFixed(1);
}

function updateBmiPreview() {
  const w = parseFloat(document.getElementById("weight").value);
  const h = parseFloat(document.getElementById("height").value);
  const el = document.getElementById("bmiPreview");
  if (w > 0 && h > 0) el.textContent = calcBmi(w, h);
  else el.textContent = "—";
}

["weight", "height"].forEach(id => {
  document.getElementById(id).addEventListener("input", updateBmiPreview);
});

function makeId() {
  return "VT-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  loader.style.display = "block";
  savedBox.style.display = "none";

  const weight = parseFloat(document.getElementById("weight").value);
  const height = parseFloat(document.getElementById("height").value);
  const bmi = calcBmi(weight, height);

  const sugarVal = document.getElementById("bloodSugar").value;
  const record = {
    id: makeId(),
    heartRate: Number(document.getElementById("heartRate").value),
    spo2: Number(document.getElementById("spo2").value),
    temperature: Number(document.getElementById("temperature").value),
    bpSystolic: Number(document.getElementById("bpSys").value),
    bpDiastolic: Number(document.getElementById("bpDia").value),
    weight,
    height,
    bmi,
    bloodSugar: sugarVal === "" ? null : Number(sugarVal),
    savedAt: new Date().toISOString(),
    date: new Date().toLocaleString()
  };

  try {
    // Keep until further changes
    localStorage.setItem("currentVitals", JSON.stringify(record));
    localStorage.setItem("currentVitalsId", record.id);

    const user = firebase.auth().currentUser;
    if (user) {
      try {
        await firebase.firestore().collection("vitals").doc(record.id).set({
          ...record,
          userId: user.uid
        });
      } catch (fbErr) {
        console.warn("Firestore vitals save:", fbErr);
      }
    }

    document.getElementById("recordId").textContent = record.id;
    savedBox.style.display = "block";
    form.style.display = "none";
  } catch (err) {
    alert(err.message || "Could not save vitals");
  } finally {
    loader.style.display = "none";
  }
});
