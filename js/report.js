firebase.auth().onAuthStateChanged(user => {
  if (!user) location.href = "login.html";
});

const result = JSON.parse(localStorage.getItem("lastPrediction") || "null");
if (!result) location.href = "symptoms.html";

const confidence = Number(result.confidence) || 0;
document.getElementById("confidence").textContent = confidence + "%";
document.getElementById("diseaseName").textContent = result.disease || "—";

const riskBadge = document.getElementById("riskBadge");
riskBadge.textContent = result.risk || result.severity || "—";
if (result.risk === "High" || result.severity === "High") riskBadge.style.background = "#ef4444";
else if (result.risk === "Medium" || result.severity === "Medium") riskBadge.style.background = "#f59e0b";
else riskBadge.style.background = "#16a34a";

const deg = Math.min(360, Math.max(0, (confidence / 100) * 360));
const circle = document.querySelector(".circle");
if (circle) {
  let color = "#16a34a";
  if (confidence >= 50) color = "#ef4444";
  else if (confidence >= 25) color = "#f59e0b";
  circle.style.background = `conic-gradient(${color} 0deg, ${color} ${deg}deg, #e5e7eb ${deg}deg)`;
}

const specialist = result.specialist || "General Physician";
document.getElementById("specialistLine").innerHTML = `<strong>Recommended:</strong> ${specialist}`;
document.getElementById("recommendationText").textContent =
  result.precautions || "Consult a healthcare professional for personalized advice.";

const disclaimer = result.disclaimer ||
  "This application provides AI-generated health predictions for educational and informational purposes only. It is not a medical diagnosis and must not replace consultation with a licensed healthcare professional. In case of severe symptoms or a medical emergency, seek immediate medical care.";
document.getElementById("disclaimer").textContent = disclaimer;

if (result.predictions && result.predictions.length) {
  const section = document.getElementById("top5Section");
  const list = document.getElementById("top5List");
  section.classList.remove("hidden");
  list.innerHTML = "";
  result.predictions.forEach((p, i) => {
    list.innerHTML += `
      <div class="top5-item ${i === 0 ? "rank1" : ""}">
        <div class="top5-head">
          <span>${i + 1}. ${p.disease}</span>
          <span>${p.confidence}%</span>
        </div>
        <div class="bar"><i style="width:${p.confidence}%"></i></div>
      </div>`;
  });
}

document.getElementById("downloadBtn").addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();
  const user = JSON.parse(localStorage.getItem("currentUser") || "{}");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("MediPredict AI - Report", 20, 20);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text("Patient: " + (user.name || "N/A"), 20, 35);
  pdf.text("Email: " + (user.email || "N/A"), 20, 42);
  pdf.text("Date: " + (result.date || ""), 20, 49);
  pdf.text("Top Disease: " + result.disease, 20, 60);
  pdf.text("Confidence: " + result.confidence + "%", 20, 67);
  pdf.text("Severity: " + (result.risk || result.severity || ""), 20, 74);
  pdf.text("Specialist: " + specialist, 20, 81);
  pdf.text("Disclaimer: Educational use only. Not a medical diagnosis.", 20, 95);
  pdf.save("MediPredict_Report.pdf");
});
