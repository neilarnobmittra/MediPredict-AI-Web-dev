firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) {
    location.href = "login.html";
    return;
  }
  const name = user.displayName || user.email.split("@")[0];
  document.getElementById("userName").textContent = name;
  document.getElementById("userEmail").textContent = user.email;
  document.getElementById("name").value = name;
  document.getElementById("email").value = user.email;
  document.getElementById("avatar").src =
    `https://ui-avatars.com/api/?background=0d9488&color=fff&name=${encodeURIComponent(name)}`;

  const snap = await firebase.firestore().collection("predictions").where("userId", "==", user.uid).get();
  document.getElementById("predictionCount").textContent = snap.size;
  document.getElementById("reportCount").textContent = snap.size;
});

document.getElementById("profileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("name").value.trim();
  const password = document.getElementById("password").value;
  const user = firebase.auth().currentUser;
  if (!user) return;

  try {
    await user.updateProfile({ displayName: name });
    await firebase.firestore().collection("users").doc(user.uid).set(
      { name, email: user.email },
      { merge: true }
    );
    if (password.trim()) {
      await user.updatePassword(password);
    }
    localStorage.setItem("currentUser", JSON.stringify({
      uid: user.uid, name, email: user.email
    }));
    alert("Profile updated successfully.");
    location.reload();
  } catch (err) {
    alert(err.message);
  }
});
