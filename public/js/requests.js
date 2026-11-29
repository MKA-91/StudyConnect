// StudyConnect – Courses & study requests (Increment 2)

import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ---------- Courses ----------

// "csc305", "CSC 305", " csc  305 " -> "CSC 305"
export function normalizeCourseCode(code) {
  const s = String(code || "").toUpperCase().replace(/\s+/g, "");
  const m = s.match(/^([A-Z]+)(\d.*)$/);
  return m ? `${m[1]} ${m[2]}` : s;
}

export function isValidCourseCode(code) {
  return /^[A-Z]{2,5} \d{3,4}[A-Z]?$/.test(normalizeCourseCode(code));
}

function courseId(code) {
  return normalizeCourseCode(code).replace(/\s/g, "");
}

export async function getCourses() {
  const snap = await getDocs(collection(db, "courses"));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

export async function addCourse(code, name) {
  const clean = normalizeCourseCode(code);
  if (!isValidCourseCode(clean)) throw new Error("Course code must look like CSC 305.");
  const ref = doc(db, "courses", courseId(clean));
  const existing = await getDoc(ref);
  if (existing.exists()) return { id: existing.id, ...existing.data() };
  const course = { code: clean, name: String(name || "").trim() || clean };
  await setDoc(ref, course);
  return { id: ref.id, ...course };
}

// ---------- Study requests ----------

export async function createStudyRequest(user, data) {
  const courseCode = normalizeCourseCode(data.courseCode);
  const topic = String(data.topic || "").trim();
  const location = String(data.location || "").trim();
  const slots = [...new Set(data.slots || [])];

  if (!courseCode) throw new Error("Please choose a course.");
  if (topic.length < 3) throw new Error("Topic must be at least 3 characters.");
  if (slots.length === 0) throw new Error("Select at least one available time.");

  const ref = await addDoc(collection(db, "studyRequests"), {
    ownerId: user.uid,
    ownerName: user.displayName || "Student",
    courseCode,
    topic,
    location: location || "Not specified",
    slots,
    status: "open",
    createdAt: serverTimestamp()
  });
  return ref.id;
}

export async function getStudyRequest(id) {
  const snap = await getDoc(doc(db, "studyRequests", id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getMyRequests(uid) {
  const q = query(collection(db, "studyRequests"), where("ownerId", "==", uid));
  const snap = await getDocs(q);
  return sortNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })));
}

export async function getOpenRequests(courseCode = "") {
  const filters = [where("status", "==", "open")];
  if (courseCode) filters.push(where("courseCode", "==", normalizeCourseCode(courseCode)));
  const snap = await getDocs(query(collection(db, "studyRequests"), ...filters));
  return sortNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })));
}

export function setRequestStatus(id, status) {
  return updateDoc(doc(db, "studyRequests", id), { status });
}

export function deleteStudyRequest(id) {
  return deleteDoc(doc(db, "studyRequests", id));
}

function sortNewest(list) {
  const time = r => (r.createdAt && r.createdAt.toMillis ? r.createdAt.toMillis() : Date.now());
  return list.sort((a, b) => time(b) - time(a));
}
