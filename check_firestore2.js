const admin = require('firebase-admin');
const serviceAccount = require('./healthboy-branches-5fd79f3918a8.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function check() {
  const month = '2026-05';
  const branchId = '0EajzTB15sKIqMKOQ8BB';
  const doc = await db.collection('submissions').doc(month).collection('data').doc(branchId).get();
  console.dir(doc.data(), { depth: null });
}

check().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
