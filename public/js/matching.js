// StudyConnect – Matching logic (Increment 3)
// A match = another student's OPEN study request in the SAME course
// whose available time slots OVERLAP with one of my open requests.
// Time slots are stored as "Day-Hour" strings, e.g. "Sun-10" = Sunday 10:00–11:00.

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

export function overlappingSlots(slotsA = [], slotsB = []) {
  const setB = new Set(slotsB);
  return sortSlots(slotsA.filter(s => setB.has(s)));
}

export function findMatches(myRequests, otherRequests, myUid) {
  const matches = [];
  for (const mine of myRequests) {
    if (mine.status !== "open") continue;
    for (const other of otherRequests) {
      if (other.ownerId === myUid) continue;
      if (other.status !== "open") continue;
      if (other.courseCode !== mine.courseCode) continue;
      const overlap = overlappingSlots(mine.slots, other.slots);
      if (overlap.length === 0) continue;
      matches.push({ myRequest: mine, otherRequest: other, overlap, score: overlap.length });
    }
  }
  return matches.sort((a, b) => b.score - a.score);
}

// Loads my open requests, then every open request in the same courses, then matches them.
export async function loadMatches(uid) {
  const { getMyRequests, getOpenRequests } = await import("./requests.js");
  const mine = (await getMyRequests(uid)).filter(r => r.status === "open");
  const courses = [...new Set(mine.map(r => r.courseCode))];
  const lists = await Promise.all(courses.map(c => getOpenRequests(c)));
  return findMatches(mine, lists.flat(), uid);
}

export function sortSlots(slots) {
  const key = s => {
    const [day, hour] = s.split("-");
    return DAYS.indexOf(day) * 100 + Number(hour);
  };
  return [...slots].sort((a, b) => key(a) - key(b));
}

// ["Sun-10","Sun-11","Mon-14"] -> ["Sun 10:00–12:00", "Mon 14:00–15:00"]
export function formatSlots(slots = []) {
  const byDay = {};
  for (const s of sortSlots(slots)) {
    const [day, hour] = s.split("-");
    (byDay[day] = byDay[day] || []).push(Number(hour));
  }
  const out = [];
  for (const day of DAYS) {
    const hours = byDay[day];
    if (!hours) continue;
    let start = hours[0];
    let prev = hours[0];
    for (let i = 1; i <= hours.length; i++) {
      if (hours[i] === prev + 1) { prev = hours[i]; continue; }
      out.push(`${day} ${pad(start)}:00–${pad(prev + 1)}:00`);
      start = prev = hours[i];
    }
  }
  return out;
}

function pad(n) {
  return String(n).padStart(2, "0");
}
