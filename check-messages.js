import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyC__QOASU2_19wLxpCSo1lekyiyhsPa7d4",
  authDomain: "mavrix-bf3b1.firebaseapp.com",
  projectId: "mavrix-bf3b1",
  messagingSenderId: "406815852857",
  appId: "1:406815852857:web:4e7b6bbd67b8ae24fa40e8"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkMessages() {
  console.log("Fetching messages...");
  const msgSnapshot = await getDocs(collection(db, 'messages'));
  console.log(`Found ${msgSnapshot.size} messages:`);
  msgSnapshot.forEach(doc => {
    console.log(`Msg ID: ${doc.id}`);
    console.log(JSON.stringify(doc.data(), null, 2));
  });
}

checkMessages().catch(console.error);
