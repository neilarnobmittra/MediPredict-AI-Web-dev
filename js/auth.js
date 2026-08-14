const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]{6,}$/;

function validateEmail(email) {
  return emailRegex.test(email);
}
function validatePassword(password) {
  return passwordRegex.test(password);
}

async function afterSocialLogin(user) {
  const name = user.displayName || (user.email ? user.email.split("@")[0] : "User");
  const email = user.email || "";
  try {
    await firebase.firestore().collection("users").doc(user.uid).set(
      {
        name,
        email,
        provider: user.providerData[0] ? user.providerData[0].providerId : "social",
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    );
  } catch (e) {
    console.warn("Could not save user profile:", e);
  }
  localStorage.setItem(
    "currentUser",
    JSON.stringify({ uid: user.uid, name, email })
  );
  localStorage.setItem("loggedIn", "true");
  window.location.href = "dashboard.html";
}

async function loginWithGoogle() {
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const result = await firebase.auth().signInWithPopup(provider);
    await afterSocialLogin(result.user);
  } catch (err) {
    console.error(err);
    if (err.code === "auth/popup-closed-by-user") return;
    if (err.code === "auth/unauthorized-domain") {
      alert("Add this website domain in Firebase → Authentication → Authorized domains");
      return;
    }
    alert(err.message || "Google login failed");
  }
}

async function loginWithApple() {
  // Firebase Apple handler:
  // https://medipredict-ai-fb04d.firebaseapp.com/__/auth/handler
  const provider = new firebase.auth.OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  try {
    const result = await firebase.auth().signInWithPopup(provider);
    await afterSocialLogin(result.user);
  } catch (err) {
    console.error(err);
    if (err.code === "auth/popup-closed-by-user") return;
    if (err.code === "auth/operation-not-allowed") {
      alert("Enable Apple in Firebase → Authentication → Sign-in method → Apple");
      return;
    }
    if (err.code === "auth/unauthorized-domain") {
      alert("Add this domain in Firebase → Authentication → Authorized domains");
      return;
    }
    alert(err.message || "Apple login failed");
  }
}

const gBtn = document.getElementById("googleLogin");
const aBtn = document.getElementById("appleLogin");
if (gBtn) gBtn.addEventListener("click", loginWithGoogle);
if (aBtn) aBtn.addEventListener("click", loginWithApple);

// LOGIN email/password
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  const toggle = document.getElementById("togglePassword");
  const passwordEl = document.getElementById("password");
  if (toggle && passwordEl) {
    toggle.addEventListener("click", () => {
      passwordEl.type = passwordEl.type === "password" ? "text" : "password";
      toggle.classList.toggle("fa-eye");
      toggle.classList.toggle("fa-eye-slash");
    });
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    if (!validateEmail(email)) {
      alert("Please enter a valid email (e.g. name@gmail.com)");
      return;
    }
    if (password.length < 6) {
      alert("Password must be at least 6 characters");
      return;
    }

    try {
      const cred = await firebase.auth().signInWithEmailAndPassword(email, password);
      const user = cred.user;
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          uid: user.uid,
          name: user.displayName || email.split("@")[0],
          email: user.email
        })
      );
      localStorage.setItem("loggedIn", "true");
      window.location.href = "dashboard.html";
    } catch (err) {
      console.error(err);
      alert(err.message || "Invalid email or password");
    }
  });
}

// REGISTER
const registerForm = document.getElementById("registerForm");
if (registerForm) {
  const toggle = document.getElementById("togglePassword");
  const passwordEl = document.getElementById("password");
  if (toggle && passwordEl) {
    toggle.addEventListener("click", () => {
      passwordEl.type = passwordEl.type === "password" ? "text" : "password";
    });
  }

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const pass = document.getElementById("password").value;
    const confirm = document.getElementById("confirmPassword").value;

    if (name.length < 2) {
      alert("Please enter your full name");
      return;
    }
    if (!validateEmail(email)) {
      alert("Please enter a valid email (e.g. name@gmail.com)");
      return;
    }
    if (!validatePassword(pass)) {
      alert("Password must be at least 6 characters with 1 letter and 1 number");
      return;
    }
    if (pass !== confirm) {
      alert("Passwords do not match");
      return;
    }

    try {
      const cred = await firebase.auth().createUserWithEmailAndPassword(email, pass);
      await cred.user.updateProfile({ displayName: name });
      await firebase.firestore().collection("users").doc(cred.user.uid).set({
        name,
        email,
        createdAt: new Date().toISOString()
      });
      localStorage.setItem(
        "currentUser",
        JSON.stringify({ uid: cred.user.uid, name, email })
      );
      localStorage.setItem("loggedIn", "true");
      alert("Registration Successful");
      window.location.href = "dashboard.html";
    } catch (err) {
      console.error(err);
      alert(err.message || "Registration failed");
    }
  });
}
