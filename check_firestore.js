const admin = require('firebase-admin');
const serviceAccount = require('./healthboy-branches-5fd79f3918a8.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function check() {
  const month = '2026-05';
  console.log(`Checking ${month}...`);
  const snap = await db.collection('submissions').doc(month).collection('data').get();
  snap.forEach(doc => {
    const data = doc.data();
    console.log(doc.id, data.branchName, 'status:', data.status, 'locked:', data.locked);
    // Count files without driveUrl
    let missingDriveUrl = 0;
    let totalFiles = 0;
    if (data.files) {
      for (const [type, category] of Object.entries(data.files)) {
        if (category.files) {
          totalFiles += category.files.length;
          category.files.forEach(f => {
            if (!f.driveUrl) missingDriveUrl++;
          });
        }
      }
    }
    if (totalFiles > 0) {
      console.log(`  Files: ${totalFiles}, Missing DriveUrl: ${missingDriveUrl}`);
    }
  });
}

check().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
