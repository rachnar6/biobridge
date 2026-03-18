const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors({ origin: '*' }));

// 🔧 INCREASE LIMIT FOR IMAGE UPLOADS
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- DATABASE CONNECTION ---
const MONGO_URI = "mongodb+srv://rachnar6:81062526@cluster0.pzcii5i.mongodb.net/biobridge?retryWrites=true&w=majority&appName=Cluster0";

mongoose.connect(MONGO_URI)
    .then(() => console.log("✅ MongoDB Connected!"))
    .catch(err => console.error("❌ DB Error:", err));

// --- SCHEMAS ---

// 1. USER TABLE (Updated with Trust Score)
const UserSchema = new mongoose.Schema({
    username: { type: String, unique: true, required: true },
    name: String,
    role: String,      // 'citizen', 'protector', 'student'
    district: String,  // 'Thoothukudi', 'Madurai', 'Chennai'
    state: { type: String, default: 'Tamil Nadu' },
    // 🧠 TRUST SCORE SYSTEM
    trustScore: { type: Number, default: 50 }, 
    reportsToday: { type: Number, default: 0 },
    lastReportTime: Date
});
const User = mongoose.model('User', UserSchema);

// 2. REPORT TABLE (Updated with Emergency Flag)
const ReportSchema = new mongoose.Schema({
    reportType: String,
    location: String,
    description: String,
    district: String,
    
    status: { type: String, default: 'pending' },
    submittedBy: String, 
    created_at: { type: Date, default: Date.now },
    isEmergency: { type: Boolean, default: false }, // 🚨 New Field
    image: String,
    // Rescue Fields
    situationDetail: String,
    rescueMethod: String,
    lawsFollowed: String,
    currentCondition: String,
    citizenInstructions: String,
    rescuedBy: String,
    rescuedAt: Date,

    // 👍 Like System
    likedBy: { type: [String], default: [] },

    // 💬 Comments
    comments: [{
        user: String,
        role: String,
        text: String,
        image: String,
        video: String,
        date: { type: Date, default: Date.now }
    }]
});
const Report = mongoose.model('Report', ReportSchema);

// --- API ROUTES ---

// 📝 REGISTER
app.post('/api/register', async (req, res) => {
    try {
        const { username, role } = req.body;
        // Check duplicate
        const existing = await User.findOne({ username });
        if(existing) return res.status(400).json({ error: "Username already exists" });

        const newUser = new User({ username, role });
        await newUser.save();
        res.json({ message: "User Registered!", user: newUser });
    } catch (err) {
        res.status(500).json({ error: "Server error during registration." });
    }
});

// 🔓 LOGIN
app.post('/api/login', async (req, res) => {
    try {
        const { username } = req.body;
        const user = await User.findOne({ username });
        if (user) {
            res.json(user);
        } else {
            res.status(404).json({ error: "User not found" });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }

    if (username === 'admin') {
        return res.json({ 
            username: 'HQ Administrator', 
            role: 'admin', 
            district: 'All', 
            trustScore: 100 
        });
    }
});


// 🚀 SUBMIT REPORT (Updated with Trust Logic)
app.post('/api/report', async (req, res) => { // Changed to singular /api/report to match your frontend
    try {
        const { reportType, district, location, description, username, isEmergency } = req.body;
        
        // A. FIND USER
        const user = await User.findOne({ username });
        if (!user) return res.status(404).json({ error: "User not found" });

        // B. CHECK TRUST LIMITS 🚦
        if (user.trustScore < 20) {
            return res.status(403).json({ error: "⛔ Account blocked due to low trust score." });
        }
        if (user.trustScore < 40 && user.reportsToday >= 1 && !isEmergency) {
            return res.status(429).json({ error: "⚠️ Low Trust Score. Daily limit reached." });
        }
        
        // C. DUPLICATE PREVENTION 🛑
        if (user.lastReportTime) {
            const minsSinceLast = (new Date() - new Date(user.lastReportTime)) / 60000;
            if (minsSinceLast < 5 && !isEmergency) {
                return res.status(429).json({ error: "⏳ Please wait 5 mins before next report." });
            }
        }

        // D. CREATE REPORT
        const newReport = new Report({
            reportType,
            location,
            description,
            district: district || user.district,
            submittedBy: username,
            isEmergency: isEmergency || false
        });

        await newReport.save();
        
        // Update User Stats
        user.reportsToday += 1;
        user.lastReportTime = new Date();
        await user.save();

        res.json({ message: "Report Submitted!", trustScore: user.trustScore, report: newReport });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 💬 POST COMMENT
app.post('/api/reports/:id/comment', async (req, res) => {
    try {
        const { user, role, text, image, video } = req.body;
        const report = await Report.findById(req.params.id);
        
        if (!report) return res.status(404).json({ error: "Report not found" });

        report.comments.push({ user, role, text, image, video });
        await report.save();
        res.json(report.comments);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ✏️ EDIT COMMENT
app.put('/api/reports/:id/comment/:commentId', async (req, res) => {
    try {
        const { text } = req.body;
        const report = await Report.findById(req.params.id);
        if (!report) return res.status(404).json({ error: "Report not found" });

        const comment = report.comments.id(req.params.commentId);
        if (!comment) return res.status(404).json({ error: "Comment not found" });

        comment.text = text;
        await report.save();
        res.json(report.comments);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 🗑️ DELETE COMMENT
app.delete('/api/reports/:id/comment/:commentId', async (req, res) => {
    try {
        const report = await Report.findById(req.params.id);
        if (!report) return res.status(404).json({ error: "Report not found" });

        report.comments.pull({ _id: req.params.commentId }); 
        await report.save();
        res.json(report.comments);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 🛡️ GET REPORTS LIST (Filtered)
app.get('/api/reports', async (req, res) => {
    try {
        const { district, status, user } = req.query;
        let filter = {};

        if (district) filter.district = district;
        if (status) filter.status = status;
        if (user) filter.submittedBy = user;

        const reports = await Report.find(filter).sort({ created_at: -1 });
        res.json(reports);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 🟢 UPDATE STATUS & VERIFY (Protector Action)
app.post('/api/verify', async (req, res) => {
    try {
        const { reportId, action } = req.body; // action = 'verify', 'fake', or 'resolved'
        
        const report = await Report.findById(reportId);
        if(!report) return res.status(404).json({error: "Report not found"});

        const user = await User.findOne({ username: report.submittedBy });

        if (action === 'verify') {
            report.status = 'verified';
            if (user) user.trustScore = Math.min(100, user.trustScore + 10); // 📈 +10 Points
        } else if (action === 'fake') {
            report.status = 'fake';
            if (user) user.trustScore = Math.max(0, user.trustScore - 20); // 📉 -20 Points
        } else if (action === 'resolved') {
            report.status = 'rescued';
            report.rescuedAt = new Date();
            if (user) user.trustScore = Math.min(100, user.trustScore + 15); // 🏆 +15 Points
        }

        await report.save();
        if (user) await user.save();

        res.json({ message: "Status Updated", newScore: user ? user.trustScore : 0 });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 🟢 UPDATE REPORT DETAILS (Legacy Route Support)
app.put('/api/reports/:id', async (req, res) => {
    try {
        const updateData = req.body;
        if(updateData.status === 'rescued') {
            updateData.rescuedAt = new Date();
        }
        const updatedReport = await Report.findByIdAndUpdate(req.params.id, updateData, { new: true });
        res.json(updatedReport);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ❤️ LIKE REPORT
app.post('/api/reports/:id/like', async (req, res) => {
    try {
        const { username } = req.body;
        const report = await Report.findById(req.params.id);
        
        if (report.likedBy.includes(username)) {
            report.likedBy = report.likedBy.filter(u => u !== username);
        } else {
            report.likedBy.push(username);
        }

        await report.save();
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 📊 ANALYTICS API (With Date Filtering)
app.get('/api/analytics', async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 7;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        // Fetch reports within date range
        const reports = await Report.find({ created_at: { $gte: startDate } });
        
        let districtStats = {}; 
        let threatStats = {};
        let timeFreq = {}; 
        let totalResolved = 0;
        let totalResponseTime = 0;
        let fastestDistrict = { name: 'N/A', time: Infinity };

        // Initialize Date Buckets
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dateStr = d.toLocaleDateString('en-GB'); 
            timeFreq[dateStr] = 0;
        }

        reports.forEach(r => {
            let d = (r.district || 'Unknown').trim();
            if(!districtStats[d]) districtStats[d] = { active: 0, resolved: 0 };
            
            let t = (r.reportType || "Other").split('/')[0].replace(/[^\w\s]/gi, '').trim(); 
            if(!threatStats[t]) threatStats[t] = 0;
            threatStats[t]++;

            if (r.created_at) {
                const rDate = new Date(r.created_at).toLocaleDateString('en-GB');
                if (timeFreq[rDate] !== undefined) timeFreq[rDate]++;
            }

            if (r.status === 'rescued') {
                districtStats[d].resolved++;
                totalResolved++;
                if (r.created_at && r.rescuedAt) {
                    let start = new Date(r.created_at);
                    let end = new Date(r.rescuedAt);
                    let hoursTaken = (end - start) / (1000 * 60 * 60);
                    totalResponseTime += hoursTaken;
                    if (hoursTaken < fastestDistrict.time) {
                        fastestDistrict.name = d;
                        fastestDistrict.time = hoursTaken;
                    }
                }
            } else {
                districtStats[d].active++;
            }
        });

        res.json({
            districts: Object.keys(districtStats),
            activeData: Object.keys(districtStats).map(k => districtStats[k].active),
            resolvedData: Object.keys(districtStats).map(k => districtStats[k].resolved),
            threatLabels: Object.keys(threatStats),
            threatData: Object.values(threatStats),
            timeLabels: Object.keys(timeFreq),
            timeData: Object.values(timeFreq),
            totalResolved,
            fastestDistrict: fastestDistrict.name !== '-' ? fastestDistrict.name : "N/A",
            avgResponseTime: totalResolved > 0 ? (totalResponseTime / totalResolved).toFixed(1) : 0
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 🌱 SEED DATA ROUTE (For Demo)
app.get('/api/seed', async (req, res) => {
    try {
        // await Report.deleteMany({}); // Uncomment to clear old data
        const districts = ['Chennai', 'Madurai', 'Coimbatore', 'Thoothukudi', 'Salem', 'Trichy'];
        const types = ['🐾 Animal in Danger', '🔥 Poaching', '🌳 Deforestation', '💧 Water Pollution', '🔥 Fire'];
        
        for(let i = 0; i < 7; i++) {
            const dailyCount = Math.floor(Math.random() * 5) + 3; 
            for(let j = 0; j < dailyCount; j++) {
                const date = new Date();
                date.setDate(date.getDate() - i);
                const isSolved = Math.random() > 0.4;

                await Report.create({
                    reportType: types[Math.floor(Math.random() * types.length)],
                    district: districts[Math.floor(Math.random() * districts.length)],
                    location: "Demo Location",
                    description: "Auto-generated demo report for analytics testing.",
                    submittedBy: "demo_user",
                    status: isSolved ? 'rescued' : 'pending',
                    created_at: date, 
                    rescuedAt: isSolved ? new Date() : null
                });
            }
        }
        res.send("✅ Database Seeded Successfully!");
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 BioBridge Final Server Running on ${PORT}`));