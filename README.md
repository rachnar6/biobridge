**BioBridge - Wildlife & Environmental Reporting Portal**


BioBridge is a full-stack web application built during a Hackathon. It acts as a vital communication bridge between everyday citizens and Environmental/Wildlife Protectors. It allows users to instantly report issues like animals in danger, poaching, deforestation, and forest fires with verified photo evidence and exact GPS coordinates.

**Live Links**

**Live Demo:** https://biobridge-frontend.onrender.com/citizen.html

**Backend API:** https://biobridge-backend.onrender.com

**Key Features**

**Live Evidence Capture:** Users can capture photos directly from their device camera or securely upload files.

**Auto-GPS Detection:** Automatically fetches the user's current coordinates using the OpenStreetMap API.

**Voice Dictation:** Integrated Web Speech API allows users to dictate their issues seamlessly.
**Dynamic Trust Score Algorithm:**
Users start with 50 points.
+10 points for verified real reports.
-20 points for fake reports.
Users below 20 points are blocked from spamming the server.

**Offline SOS Fallback:** If the user loses internet connection in a forest, the app triggers a native SMS containing their exact GPS coordinates to emergency services (100).

**Automated Government PDFs:** Protectors can generate official "Action Taken" PDF reports.

**Tech Stack**
**Frontend:** HTML5, CSS3, JavaScript (Vanilla), Bootstrap 5

**Backend:** Node.js, Express.js (REST API)

**Database:** MongoDB (Mongoose)

**Deployment:** Render

**How to Run Locally**
**1. Setup the Backend**
Open terminal and go to the backend folder.

**Run command:** npm install

Create a .env file and add your MongoDB URI.

**Run command:** node server.js
(The backend will run on http://localhost:5000)

**2. Setup the Frontend**
Open a new terminal and go to the frontend folder.

**Run command:** npx live-server --port=5500

Open http://localhost:5500/login.html in your browser.

**Acknowledgements**
Built during a Hackathon to explore how technology can assist in wildlife conservation, eliminate fake reporting, and ensure rapid emergency response
