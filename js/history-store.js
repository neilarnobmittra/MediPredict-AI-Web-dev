/** Local + Firebase prediction history helpers */
window.HistoryStore = {
  key: "predictionHistory",

  all() {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "[]");
    } catch (e) {
      return [];
    }
  },

  saveLocal(item) {
    const list = this.all();
    list.unshift(item);
    // keep last 100
    localStorage.setItem(this.key, JSON.stringify(list.slice(0, 100)));
  },

  forUser(uid) {
    return this.all().filter(p => !uid || p.userId === uid || !p.userId);
  },

  async saveFirebase(item) {
    const user = firebase.auth().currentUser;
    if (!user) return null;
    const payload = {
      ...item,
      userId: user.uid
    };
    try {
      const ref = await firebase.firestore().collection("predictions").add(payload);
      return ref.id;
    } catch (e) {
      console.warn("Firebase save failed (using local only):", e.message || e);
      return null;
    }
  },

  async load(uid) {
    const local = this.forUser(uid);

    let remote = [];
    try {
      const snap = await Promise.race([
        firebase.firestore().collection("predictions").where("userId", "==", uid).get(),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000))
      ]);
      snap.forEach(doc => remote.push({ id: doc.id, ...doc.data() }));
    } catch (e) {
      console.warn("Firebase load skipped:", e.message || e);
    }

    const map = new Map();
    local.forEach(p => {
      const k = (p.id || "") + "|" + (p.date || "") + "|" + (p.disease || "") + "|" + (p.confidence || "");
      map.set(k, p);
    });
    remote.forEach(p => {
      const k = (p.id || "") + "|" + (p.date || "") + "|" + (p.disease || "") + "|" + (p.confidence || "");
      map.set(k, p);
    });
    const merged = Array.from(map.values());
    merged.sort((a, b) => {
      const da = new Date(a.createdAt || a.date || 0).getTime() || 0;
      const db = new Date(b.createdAt || b.date || 0).getTime() || 0;
      return db - da;
    });
    console.log("HistoryStore.load local=", local.length, "remote=", remote.length, "merged=", merged.length);
    return merged;
  }
};
