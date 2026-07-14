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

async function checkDb() {
  const postsSnapshot = await getDocs(collection(db, 'posts'));
  console.log(`Found ${postsSnapshot.size} posts:`);
  postsSnapshot.forEach(doc => {
    console.log(`Post ID: ${doc.id}, likesCount: ${doc.data().likesCount}, userId: ${doc.data().userId}, authorId: ${doc.data().authorId}`);
  });

  const likesSnapshot = await getDocs(collection(db, 'likes'));
  console.log(`Found ${likesSnapshot.size} likes:`);
  likesSnapshot.forEach(doc => {
    console.log(`Like ID: ${doc.id}, postId: ${doc.data().postId}, userId: ${doc.data().userId}`);
  });
}

checkDb().catch(console.error);
