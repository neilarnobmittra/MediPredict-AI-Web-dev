/* Nearby Doctors – opens Google Maps search for the AI-recommended specialist */

const result = JSON.parse(localStorage.getItem("lastPrediction") || "null");
if (!result) location.href = "result.html";

const EMERGENCY_DISEASES = [
  "Heart Disease", "Stroke Risk", "Stroke", "Pneumonia", "COVID-19", "Asthma"
];

const SPECIALTY_MAP = {
  "Heart Disease": "Cardiologist",
  "Diabetes": "Endocrinologist",
  "Kidney Disease": "Nephrologist",
  "Liver Disease": "Hepatologist",
  "Skin Disease": "Dermatologist",
  "Asthma": "Pulmonologist",
  "Pneumonia": "Pulmonologist",
  "Tuberculosis": "Pulmonologist",
  "Stroke Risk": "Neurologist",
  "Migraine": "Neurologist",
  "Anxiety": "Psychiatrist",
  "Depression": "Psychiatrist",
  "Arthritis": "Orthopedic doctor",
  "PCOS": "Gynecologist",
  "UTI": "Urologist",
  "Gastritis": "Gastroenterologist",
  "GERD": "Gastroenterologist",
  "Food Poisoning": "Gastroenterologist",
  "Thyroid Disorders": "Endocrinologist",
  "Anemia": "Hematologist",
  "Common Cold": "General Physician",
  "Viral Fever": "General Physician",
  "Influenza": "General Physician",
  "Dengue": "General Physician",
  "Malaria": "General Physician",
  "Typhoid": "General Physician",
  "COVID-19": "General Physician",
  "Hypertension": "Cardiologist"
};

let currentSpecialty =
  result.specialist || SPECIALTY_MAP[result.disease] || "Doctor";

document.getElementById("specialtyName").textContent = currentSpecialty;
document.getElementById("diseaseBadge").textContent = result.disease || "Prediction";
document.getElementById("adviceText").textContent =
  result.precautions || "Consult a qualified healthcare professional.";
document.getElementById("subtitle").textContent =
  `AI specialty for ${result.disease || "your condition"}`;

if (
  EMERGENCY_DISEASES.some(d => (result.disease || "").includes(d)) ||
  result.risk === "High" ||
  result.severity === "High"
) {
  const banner = document.getElementById("emergencyBanner");
  if (banner) banner.classList.remove("hidden");
}

// Switch specialty if Top-5 predictions exist
if (result.predictions && result.predictions.length > 1) {
  const box = document.getElementById("specialtySwitch");
  if (box) {
    box.classList.remove("hidden");
    result.predictions.slice(0, 5).forEach((p, i) => {
      const spec = p.specialist || SPECIALTY_MAP[p.disease] || "Doctor";
      const btn = document.createElement("button");
      btn.textContent = `${spec} (${p.confidence}%)`;
      if (i === 0) btn.classList.add("active");
      btn.onclick = () => {
        box.querySelectorAll("button").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentSpecialty = spec;
        document.getElementById("specialtyName").textContent = spec;
        document.getElementById("diseaseBadge").textContent = p.disease;
      };
      box.appendChild(btn);
    });
  }
}

/** Open Google Maps search for this specialty near the user */
function openGoogleDoctorSearch(lat, lng) {
  const query = encodeURIComponent(currentSpecialty + " near me");
  let url;
  if (lat != null && lng != null) {
    // Search around user's coordinates
    url = `https://www.google.com/maps/search/${query}/@${lat},${lng},14z`;
  } else {
    // Let Google use device location / "near me"
    url = `https://www.google.com/maps/search/${query}`;
  }
  window.open(url, "_blank");
}

function openGoogleWebSearch() {
  const q = encodeURIComponent(currentSpecialty + " near me");
  window.open(`https://www.google.com/search?q=${q}`, "_blank");
}

const findBtn = document.getElementById("findBtn");
if (findBtn) {
  findBtn.addEventListener("click", () => {
    const status = document.getElementById("statusMsg");
    if (status) status.textContent = "Opening Google Maps for " + currentSpecialty + "…";

    if (!navigator.geolocation) {
      openGoogleDoctorSearch(null, null);
      return;
    }

    // Try location for better "near me" results; still open Google if denied
    navigator.geolocation.getCurrentPosition(
      pos => {
        openGoogleDoctorSearch(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        openGoogleDoctorSearch(null, null);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

// Hide advanced map panel if present (Google redirect is primary)
const panel = document.getElementById("searchPanel");
if (panel) panel.classList.add("hidden");

const privacy = document.querySelector(".privacy");
if (privacy) {
  privacy.textContent =
    "Opens Google Maps search for the recommended specialist near your location. Location is used only for this search.";
}

const webBtn = document.getElementById("googleWebBtn");
if (webBtn) webBtn.addEventListener("click", openGoogleWebSearch);
