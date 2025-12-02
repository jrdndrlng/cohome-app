import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage, db, auth } from "../firebase/firebaseConfig";
import { updateDoc, doc } from "firebase/firestore";

export const uploadProfilePhoto = async (uri) => {
  const user = auth.currentUser;
  if (!user) return null;

  const response = await fetch(uri);
  const blob = await response.blob();

  const photoRef = ref(storage, `users/${user.uid}/profile.jpg`);
  await uploadBytes(photoRef, blob);

  const downloadURL = await getDownloadURL(photoRef);

  await updateDoc(doc(db, "users", user.uid), {
    photoURL: downloadURL,
  });

  return downloadURL;
};
