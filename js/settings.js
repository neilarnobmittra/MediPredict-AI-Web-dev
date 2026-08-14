firebase.auth().onAuthStateChanged(user => {
  if (!user) location.href = "login.html";
});

const dark = document.getElementById("darkMode");
const notify = document.getElementById("notify");
dark.checked = localStorage.getItem("theme") === "dark";
notify.checked = localStorage.getItem("notify") === "true";
if (dark.checked) { document.body.classList.add("dark"); document.documentElement.classList.add("dark"); }

dark.onchange = () => {
  if (window.toggleTheme) { localStorage.setItem("theme", dark.checked ? "dark" : "light"); document.documentElement.classList.toggle("dark", dark.checked); document.body.classList.toggle("dark", dark.checked); } else { document.body.classList.toggle("dark", dark.checked); localStorage.setItem("theme", dark.checked ? "dark" : "light"); }
};
notify.onchange = () => localStorage.setItem("notify", notify.checked);

document.getElementById("clearHistory").onclick = async () => {
  if (!confirm("Delete all predictions?")) return;
  const user = firebase.auth().currentUser;
  if (!user) return;
  const snap = await firebase.firestore().collection("predictions").where("userId", "==", user.uid).get();
  for (const d of snap.docs) await d.ref.delete();
  alert("History Cleared");
};

document.getElementById("logout").onclick = async () => {
  await firebase.auth().signOut();
  localStorage.clear();
  location.href = "login.html";
};

document.getElementById("resetApp").onclick = async () => {
  if (confirm("Logout and clear local settings?")) {
    await firebase.auth().signOut();
    localStorage.clear();
    location.href = "login.html";
  }
};
