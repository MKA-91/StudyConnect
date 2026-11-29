# StudyConnect – A Study Group Finder

CSC 305 Software Engineering · Term 1, 2026/2027 · Advisor: Dr. Ibrahim Almarashdeh

StudyConnect matches university students who take the same course and have overlapping free time, so they can form study groups and meet in person.

**Tech stack:** HTML, CSS, JavaScript (ES modules) · Firebase Authentication · Cloud Firestore · Firebase Hosting

---

## Features

| # | Feature | Page(s) | Module |
|---|---|---|---|
| 1 | Register, log in, log out | `register.html`, `login.html` | `auth.js` |
| 2 | Create a study request (course, topic, location, times) | `create-request.html` | `requests.js` |
| 3 | Browse and search requests by course | `browse.html` | `requests.js` |
| 4 | Automatic matching (same course + overlapping hours) | `matches.html` | `matching.js` |
| 5 | Send, accept and decline connection requests | `connections.html` | `connections.js` |
| 6 | Personal dashboard | `dashboard.html` | all |

Extra: `profile.html` (name, courses, weekly free time) and `index.html` (landing page).

## Project structure

```
studyconnect/
├── public/                  ← everything that goes online
│   ├── index.html           landing page
│   ├── register.html        sign up
│   ├── login.html           log in + forgot password
│   ├── dashboard.html       overview of requests, matches, connections
│   ├── create-request.html  post a study request
│   ├── browse.html          browse + search by course/topic
│   ├── matches.html         matched students
│   ├── connections.html     incoming / sent / study partners
│   ├── profile.html         name, courses, weekly free time
│   ├── css/style.css        shared design
│   └── js/
│       ├── firebase-config.js   Firebase keys (edit this one)
│       ├── auth.js              register, login, logout, profile
│       ├── requests.js          courses + study requests
│       ├── matching.js          matching algorithm
│       ├── connections.js       connection requests
│       └── ui.js                navbar, auth guard, toasts, time-slot picker
├── firestore.rules          database security rules
├── firebase.json            hosting + rules config
└── README.md
```

## Database (Cloud Firestore)

| Collection | Document ID | Fields |
|---|---|---|
| `users` | user UID | `name`, `email`, `courses[]`, `availability[]`, `createdAt` |
| `courses` | code without space, e.g. `CSC305` | `code` ("CSC 305"), `name` |
| `studyRequests` | auto | `ownerId`, `ownerName`, `courseCode`, `topic`, `location`, `slots[]`, `status` (open/closed), `createdAt` |
| `connections` | `<senderUid>_<requestId>` | `fromId`, `fromName`, `fromEmail`, `toId`, `toName`, `toEmail`, `requestId`, `courseCode`, `topic`, `message`, `status` (pending/accepted/declined), `createdAt`, `respondedAt` |

**Time slots** are stored as `"Day-Hour"` strings. `"Sun-10"` means Sunday 10:00–11:00.

**Matching rule:** two open study requests match when they have the same `courseCode`, belong to different students, and share at least one time slot. Results are sorted by the number of shared hours.

**Privacy:** a student's email is only shown to the other student after a connection request is accepted.

---

## Setup (one time)

### 1. Install the tools
- [Node.js](https://nodejs.org) (LTS)
- Firebase CLI: `npm install -g firebase-tools`
- VS Code with the **Live Server** extension

### 2. Firebase Console (console.firebase.google.com)
1. Open the team's Firebase project.
2. **Build → Authentication → Get started → Email/Password → Enable.**
3. **Build → Firestore Database → Create database** → choose a location → start in **production mode**.
4. **Project settings (⚙️) → Your apps →** if there is no web app, click **`</>`** and register one.
5. Copy the `firebaseConfig` values.

### 3. Paste the keys
Open `public/js/firebase-config.js` and replace every `PASTE_HERE` with the values from step 2.5.
Until this is done, every page shows a yellow "Firebase is not connected yet" bar.

### 4. Connect the folder to the Firebase project
In a terminal inside the `studyconnect` folder:
```bash
firebase login
firebase use --add        # pick the team's project, alias: default
firebase deploy --only firestore:rules
```

## Run locally

> Do **not** open the HTML files by double-clicking them. ES modules need a web server.

**Option A:** in VS Code, right-click `public/index.html` → **Open with Live Server**.
**Option B:** `firebase serve` (or `firebase emulators:start --only hosting`) and open the printed URL.

## Deploy

```bash
firebase deploy
```
The site goes live at `https://<project-id>.web.app`.

## First-time data
No admin page is needed. The course list starts empty: the first student who picks **"+ My course isn't listed"** adds a course (e.g. `CSC 305 – Software Engineering`), and it becomes available to everyone. Courses can be added but never edited or deleted.

## Demo test scenario
1. Register **Student A**, add course CSC 305, post a request for Sun 10:00–12:00.
2. In a private/incognito window, register **Student B**, post a CSC 305 request for Sun 11:00–13:00.
3. Student B → **Matches** shows Student A with **1h overlap** (Sun 11:00–12:00). Click **Request to study**.
4. Student A → **Dashboard** shows the pending request → **Accept**.
5. Both students → **Connections → Study partners** now show each other's email.

## Security rules summary
- Every read/write requires sign-in.
- `users`: a student can read and edit only their own profile.
- `courses`: anyone signed in can add a course; nobody can edit or delete one.
- `studyRequests`: everyone signed in can read; only the owner can edit, close or delete.
- `connections`: only the two students involved can read. Only the sender can create (once per request) or cancel while pending. Only the receiver can accept/decline, once.
