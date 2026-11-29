// StudyConnect – Connection requests (Increment 4)
// status: "pending" → "accepted" | "declined"

import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// One connection per (sender, target request) – the id itself prevents duplicates.
export function connectionId(fromUid, requestId) {
  return `${fromUid}_${requestId}`;
}

export async function sendConnectionRequest(fromUser, targetRequest, message = "") {
  if (targetRequest.ownerId === fromUser.uid) throw new Error("You can't connect with your own request.");
  const id = connectionId(fromUser.uid, targetRequest.id);
  await setDoc(doc(db, "connections", id), {
    fromId: fromUser.uid,
    fromName: fromUser.displayName || "Student",
    fromEmail: fromUser.email,
    toId: targetRequest.ownerId,
    toName: targetRequest.ownerName,
    toEmail: "",
    requestId: targetRequest.id,
    courseCode: targetRequest.courseCode,
    topic: targetRequest.topic,
    message: String(message).trim().slice(0, 300),
    status: "pending",
    createdAt: serverTimestamp()
  });
  return id;
}

export async function getIncomingConnections(uid) {
  const snap = await getDocs(query(collection(db, "connections"), where("toId", "==", uid)));
  return sortNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })));
}

export async function getOutgoingConnections(uid) {
  const snap = await getDocs(query(collection(db, "connections"), where("fromId", "==", uid)));
  return sortNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })));
}

// Only the receiver can accept/decline. On accept, the receiver shares their email.
export function respondToConnection(id, accept, myEmail) {
  return updateDoc(doc(db, "connections", id), accept
    ? { status: "accepted", toEmail: myEmail, respondedAt: serverTimestamp() }
    : { status: "declined", respondedAt: serverTimestamp() });
}

// Only the sender can cancel a request that is still pending.
export function cancelConnection(id) {
  return deleteDoc(doc(db, "connections", id));
}

function sortNewest(list) {
  const time = c => (c.createdAt && c.createdAt.toMillis ? c.createdAt.toMillis() : Date.now());
  return list.sort((a, b) => time(b) - time(a));
}
