// Global variables
let currentUser = null;
let isAdmin = false;
let currentMonth = new Date();
let charts = {};
let usageData = { electricity: {}, water: {} };

// Firebase initialization check
function waitForFirebase() {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 50;
        
        const checkFirebase = setInterval(() => {
            attempts++;
            
            if (typeof firebase !== 'undefined' && 
                typeof firebaseAuth !== 'undefined' && 
                typeof firebaseDB !== 'undefined') {
                clearInterval(checkFirebase);
                console.log('✅ Firebase initialized successfully!');
                resolve();
            } else if (attempts >= maxAttempts) {
                clearInterval(checkFirebase);
                reject(new Error('Firebase failed to initialize'));
            }
        }, 100);
    });
}

// Initialize app when Firebase is ready
waitForFirebase()
    .then(() => {
        console.log('🚀 App initialized');
        setupEventListeners();
        
        // Check if user is already logged in
        firebaseAuth.onAuthStateChanged((user) => {
            if (user) {
                console.log('User already logged in:', user.email);
                currentUser = user;
                checkAdminStatus(user);
            } else {
                console.log('No user logged in');
            }
        });
        
        // Set today's date as default
        const today = new Date().toISOString().split('T')[0];
        const elecDate = document.getElementById('elec-date');
        const waterDate = document.getElementById('water-date');
        if (elecDate) elecDate.value = today;
        if (waterDate) waterDate.value = today;
    })
    .catch((error) => {
        console.error('❌ Firebase initialization failed:', error);
        alert('⚠️ Firebase failed to load. Please check:\n1. Internet connection\n2. Firebase configuration\n3. Console for errors');
    });

// Setup all event listeners
function setupEventListeners() {
    console.log('Setting up event listeners...');
    
    // Registration form
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegistration);
        console.log('✅ Register form listener attached');
    }
    
    // Regular login form
    const regularLoginForm = document.getElementById('regularLoginForm');
    if (regularLoginForm) {
        regularLoginForm.addEventListener('submit', handleRegularLogin);
        console.log('✅ Regular login form listener attached');
    }
    
    // Admin login form
    const adminLoginForm = document.getElementById('adminLoginForm');
    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', handleAdminLogin);
        console.log('✅ Admin login form listener attached');
    }
    
    // Admin forms
    const addElectricityForm = document.getElementById('addElectricityForm');
    if (addElectricityForm) {
        addElectricityForm.addEventListener('submit', handleAddElectricity);
    }
    
    const addWaterForm = document.getElementById('addWaterForm');
    if (addWaterForm) {
        addWaterForm.addEventListener('submit', handleAddWater);
    }
}

// Check if user is admin
async function checkAdminStatus(user) {
    try {
        console.log('Checking admin status for:', user.email);
        const adminRef = firebaseDB.ref('admins/' + user.uid);
        const snapshot = await adminRef.once('value');
        isAdmin = snapshot.val() === true;
        console.log('Is admin:', isAdmin);
        showDashboard();
    } catch (error) {
        console.error('Error checking admin status:', error);
        isAdmin = false;
        showDashboard();
    }
}

// Switch between login forms
function showLogin(type) {
    console.log('Switching to:', type);
    const regularForm = document.getElementById('regularLoginForm');
    const registerForm = document.getElementById('registerForm');
    const adminForm = document.getElementById('adminLoginForm');
    const tabs = document.querySelectorAll('.tab-btn');
    
    regularForm.style.display = 'none';
    registerForm.style.display = 'none';
    adminForm.style.display = 'none';
    tabs.forEach(tab => tab.classList.remove('active'));
    
    if (type === 'regular') {
        regularForm.style.display = 'block';
        tabs[0].classList.add('active');
    } else if (type === 'register') {
        registerForm.style.display = 'block';
        tabs[1].classList.add('active');
    } else if (type === 'admin') {
        adminForm.style.display = 'block';
        tabs[2].classList.add('active');
    }
}

// Registration handler
async function handleRegistration(e) {
    e.preventDefault();
    console.log('Registration form submitted');
    
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;
    
    console.log('Registration attempt:', email);
    
    if (password !== confirmPassword) {
        alert('❌ Passwords do not match!');
        return;
    }
    
    if (password.length < 6) {
        alert('❌ Password must be at least 6 characters!');
        return;
    }
    
    try {
        console.log('Creating user...');
        const userCredential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        console.log('User created:', user.uid);
        
        await user.updateProfile({ displayName: name });
        console.log('Profile updated');
        
        await firebaseDB.ref('users/' + user.uid).set({
            name: name,
            email: email,
            createdAt: Date.now(),
            role: 'user'
        });
        console.log('User data saved to database');
        
        alert('✅ Registration successful! You can now login.');
        document.getElementById('registerForm').reset();
        showLogin('regular');
        
    } catch (error) {
        console.error('Registration error:', error);
        let msg = 'Registration failed: ';
        if (error.code === 'auth/email-already-in-use') {
            msg += 'Email already registered!';
        } else if (error.code === 'auth/weak-password') {
            msg += 'Password too weak (min 6 characters)!';
        } else if (error.code === 'auth/invalid-email') {
            msg += 'Invalid email format!';
        } else {
            msg += error.message;
        }
        alert('❌ ' + msg);
    }
}

// Regular login handler
async function handleRegularLogin(e) {
    e.preventDefault();
    console.log('Regular login form submitted');
    
    const email = document.getElementById('regular-email').value;
    const password = document.getElementById('regular-password').value;
    
    console.log('Login attempt:', email);
    
    try {
        console.log('Signing in...');
        const userCredential = await firebaseAuth.signInWithEmailAndPassword(email, password);
        currentUser = userCredential.user;
        console.log('Signed in:', currentUser.uid);
        
        const adminRef = firebaseDB.ref('admins/' + currentUser.uid);
        const snapshot = await adminRef.once('value');
        isAdmin = snapshot.val() === true;
        
        console.log('Is admin:', isAdmin);
        
        if (isAdmin) {
            await firebaseAuth.signOut();
            alert('⚠️ Admin accounts must use Admin Login tab!');
            return;
        }
        
        console.log('Showing dashboard...');
        showDashboard();
        
    } catch (error) {
        console.error('Login error:', error);
        let msg = 'Login failed: ';
        if (error.code === 'auth/user-not-found') {
            msg += 'No account found. Please register first!';
        } else if (error.code === 'auth/wrong-password') {
            msg += 'Wrong password!';
        } else if (error.code === 'auth/invalid-email') {
            msg += 'Invalid email format!';
        } else if (error.code === 'auth/too-many-requests') {
            msg += 'Too many failed attempts. Try again later.';
        } else {
            msg += error.message;
        }
        alert('❌ ' + msg);
    }
}

// Admin login handler
async function handleAdminLogin(e) {
    e.preventDefault();
    console.log('Admin login form submitted');
    
    const email = document.getElementById('admin-email').value;
    const password = document.getElementById('admin-password').value;
    
    console.log('Admin login attempt:', email);
    
    try {
        const userCredential = await firebaseAuth.signInWithEmailAndPassword(email, password);
        currentUser = userCredential.user;
        console.log('Admin signed in:', currentUser.uid);
        
        const adminRef = firebaseDB.ref('admins/' + currentUser.uid);
        const snapshot = await adminRef.once('value');
        isAdmin = snapshot.val() === true;
        
        console.log('Admin check:', isAdmin);
        
        if (!isAdmin) {
            await firebaseAuth.signOut();
            alert('❌ Access Denied! Not an admin account.\n\nTo make an account admin, add their UID to Firebase:\nadmins/' + currentUser.uid + ' = true');
            return;
        }
        
        showDashboard();
        
    } catch (error) {
        console.error('Admin login error:', error);
        let msg = 'Admin login failed: ';
        if (error.code === 'auth/user-not-found') {
            msg += 'Admin account not found!';
        } else if (error.code === 'auth/wrong-password') {
            msg += 'Wrong password!';
        } else {
            msg += error.message;
        }
        alert('❌ ' + msg);
    }
}

// Show dashboard
function showDashboard() {
    console.log('Showing dashboard for:', currentUser.email, 'Admin:', isAdmin);
    
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('dashboardPage').style.display = 'flex';
    document.getElementById('userEmail').textContent = currentUser.email;
    
    if (isAdmin) {
        console.log('Loading admin dashboard');
        // Admin view: Show all navigation items and charts
        document.getElementById('adminPanelNav').style.display = 'flex';
        document.getElementById('electricityNav').style.display = 'flex';
        document.getElementById('waterNav').style.display = 'flex';
        document.getElementById('calendarNav').style.display = 'flex';
        loadDashboardData();
        initializeCharts();
    } else {
        console.log('Loading user dashboard');
        // Regular user view: Hide admin-only items
        document.getElementById('adminPanelNav').style.display = 'none';
        document.getElementById('electricityNav').style.display = 'none';
        document.getElementById('waterNav').style.display = 'none';
        document.getElementById('calendarNav').style.display = 'none';
        loadUserDashboard();
    }
}

// Logout
function logout() {
    console.log('Logging out');
    if (typeof firebaseAuth !== 'undefined') {
        firebaseAuth.signOut().then(() => {
            document.getElementById('loginPage').style.display = 'flex';
            document.getElementById('dashboardPage').style.display = 'none';
            currentUser = null;
            isAdmin = false;
            document.getElementById('regular-email').value = '';
            document.getElementById('regular-password').value = '';
            document.getElementById('admin-email').value = '';
            document.getElementById('admin-password').value = '';
            console.log('Logged out successfully');
        });
    }
}

// Navigation
function showSection(section) {
    console.log('Showing section:', section);
    
    document.querySelectorAll('.content-section').forEach(s => s.style.display = 'none');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    
    const sections = {
        'overview': 'overviewSection',
        'electricity': 'electricitySection',
        'water': 'waterSection',
        'calendar': 'calendarSection',
        'admin': 'adminSection'
    };
    
    const navItems = {
        'overview': 0,
        'electricity': 1,
        'water': 2,
        'calendar': 3,
        'admin': 4
    };
    
    if (sections[section]) {
        document.getElementById(sections[section]).style.display = 'block';
        const navElements = document.querySelectorAll('.nav-item');
        if (navElements[navItems[section]]) {
            navElements[navItems[section]].classList.add('active');
        }
    }
    
    if (section === 'calendar' && isAdmin) {
        renderCalendar();
    }
    
    const titles = {
        'overview': 'Dashboard Overview',
        'electricity': 'Electricity Usage',
        'water': 'Water Usage',
        'calendar': 'Usage Calendar',
        'admin': 'Admin Panel'
    };
    
    document.getElementById('pageTitle').textContent = titles[section] || 'Dashboard';
}

// Load user dashboard (regular users)
function loadUserDashboard() {
    console.log('Loading user dashboard');
    const overviewSection = document.getElementById('overviewSection');
    
    overviewSection.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon">💡</div>
                <div class="stat-content">
                    <h3>Energy Tips</h3>
                    <p>Turn off lights when not in use to save electricity</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">💧</div>
                <div class="stat-content">
                    <h3>Water Conservation</h3>
                    <p>Fix leaky faucets to prevent water wastage</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">📊</div>
                <div class="stat-content">
                    <h3>Your Usage</h3>
                    <p>Contact admin for detailed usage reports</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">🌱</div>
                <div class="stat-content">
                    <h3>Go Green</h3>
                    <p>Use natural light during the day</p>
                </div>
            </div>
        </div>
        <div class="welcome-message" style="margin-top: 30px; padding: 30px; background: rgba(0, 212, 255, 0.1); border-radius: 15px; border: 2px solid rgba(0, 212, 255, 0.3);">
            <h2 style="color: #00d4ff; margin-bottom: 15px;">Welcome to Hostel Management System!</h2>
            <p style="font-size: 16px; line-height: 1.8;">
                You're logged in as a regular user. For detailed usage statistics and analytics, 
                please contact your administrator. <br><br>
                <strong>Quick Tips:</strong>
            </p>
            <ul style="margin-top: 15px; line-height: 2;">
                <li>💡 Save energy by unplugging devices when not in use</li>
                <li>💧 Take shorter showers to conserve water</li>
                <li>🌡️ Use fans instead of AC when possible</li>
                <li>♻️ Recycle and reduce waste</li>
            </ul>
        </div>
    `;
}

// Load dashboard data (admin)
async function loadDashboardData() {
    if (!isAdmin) return;
    
    console.log('Loading admin dashboard data');
    
    try {
        const elecSnapshot = await firebaseDB.ref('electricity').limitToLast(30).once('value');
        const waterSnapshot = await firebaseDB.ref('water').limitToLast(30).once('value');
        
        usageData.electricity = elecSnapshot.val() || {};
        usageData.water = waterSnapshot.val() || {};
        
        console.log('Electricity data loaded:', Object.keys(usageData.electricity).length, 'entries');
        console.log('Water data loaded:', Object.keys(usageData.water).length, 'entries');
        
        updateOverviewCards();
        updateCharts();
        updateTables();
        
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

// Update overview cards
function updateOverviewCards() {
    const overviewSection = document.getElementById('overviewSection');
    
    const elecData = Object.values(usageData.electricity);
    const waterData = Object.values(usageData.water);
    
    const totalElecUsage = elecData.reduce((sum, item) => sum + (item.usage || 0), 0);
    const totalElecCost = elecData.reduce((sum, item) => sum + (item.cost || 0), 0);
    const totalWaterUsage = waterData.reduce((sum, item) => sum + (item.usage || 0), 0);
    const totalWaterCost = waterData.reduce((sum, item) => sum + (item.cost || 0), 0);
    
    const avgElecUsage = elecData.length > 0 ? totalElecUsage / elecData.length : 0;
    const avgWaterUsage = waterData.length > 0 ? totalWaterUsage / waterData.length : 0;
    
    overviewSection.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon">⚡</div>
                <div class="stat-content">
                    <h3>Total Electricity</h3>
                    <p class="stat-value">${totalElecUsage.toFixed(2)} kWh</p>
                    <p class="stat-label">₹${totalElecCost.toFixed(2)}</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">💧</div>
                <div class="stat-content">
                    <h3>Total Water</h3>
                    <p class="stat-value">${totalWaterUsage.toFixed(2)} L</p>
                    <p class="stat-label">₹${totalWaterCost.toFixed(2)}</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">💰</div>
                <div class="stat-content">
                    <h3>Total Cost</h3>
                    <p class="stat-value">₹${(totalElecCost + totalWaterCost).toFixed(2)}</p>
                    <p class="stat-label">All Time</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">📊</div>
                <div class="stat-content">
                    <h3>Average Usage</h3>
                    <p class="stat-value">${avgElecUsage.toFixed(1)} kWh</p>
                    <p class="stat-label">${avgWaterUsage.toFixed(0)} L/day</p>
                </div>
            </div>
        </div>
        
        <div class="charts-grid" style="display: grid; grid-template-columns: 2fr 1fr; gap: 20px; margin-top: 30px;">
            <div class="chart-container">
                <h3 style="margin-bottom: 15px;">Usage Trends</h3>
                <canvas id="lineChart"></canvas>
            </div>
            <div class="chart-container">
                <h3 style="margin-bottom: 15px;">Cost Distribution</h3>
                <canvas id="pieChart"></canvas>
            </div>
        </div>
    `;
    
    // Reinitialize overview charts
    setTimeout(() => {
        initializeOverviewCharts();
    }, 100);
}

// Initialize overview charts
function initializeOverviewCharts() {
    const lineCtx = document.getElementById('lineChart');
    const pieCtx = document.getElementById('pieChart');
    
    if (!lineCtx || !pieCtx) return;
    
    // Destroy existing charts
    if (charts.line) charts.line.destroy();
    if (charts.pie) charts.pie.destroy();
    
    const dates = Object.keys(usageData.electricity).sort().slice(-7);
    const elecData = dates.map(d => usageData.electricity[d]?.usage || 0);
    const waterData = dates.map(d => (usageData.water[d]?.usage || 0) / 100); // Scale for visibility
    
    charts.line = new Chart(lineCtx.getContext('2d'), {
        type: 'line',
        data: {
            labels: dates.map(d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
            datasets: [{
                label: 'Electricity (kWh)',
                data: elecData,
                borderColor: '#ffaa00',
                backgroundColor: 'rgba(255, 170, 0, 0.1)',
                tension: 0.4,
                fill: true
            }, {
                label: 'Water (100L)',
                data: waterData,
                borderColor: '#00d4ff',
                backgroundColor: 'rgba(0, 212, 255, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#b8c1ec' } } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#b8c1ec' } },
                x: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#b8c1ec' } }
            }
        }
    });
    
    const elecCost = Object.values(usageData.electricity).reduce((sum, item) => sum + (item.cost || 0), 0);
    const waterCost = Object.values(usageData.water).reduce((sum, item) => sum + (item.cost || 0), 0);
    
    charts.pie = new Chart(pieCtx.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: ['Electricity', 'Water'],
            datasets: [{ 
                data: [elecCost, waterCost], 
                backgroundColor: ['#ffaa00', '#00d4ff'], 
                borderWidth: 0 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#b8c1ec' } } }
        }
    });
}

// Update charts
function updateCharts() {
    if (!charts.electricity || !charts.water) return;
    
    const dates = Object.keys(usageData.electricity).sort().slice(-7);
    const elecData = dates.map(d => usageData.electricity[d]?.usage || 0);
    const waterData = dates.map(d => usageData.water[d]?.usage || 0);
    
    charts.electricity.data.labels = dates.map(d => new Date(d).toLocaleDateString('en-US', { weekday: 'short' }));
    charts.electricity.data.datasets[0].data = elecData;
    charts.electricity.update();
    
    charts.water.data.labels = dates.map(d => new Date(d).toLocaleDateString('en-US', { weekday: 'short' }));
    charts.water.data.datasets[0].data = waterData;
    charts.water.update();
}

// Update tables
function updateTables() {
    const elecTableBody = document.getElementById('electricityTableBody');
    const waterTableBody = document.getElementById('waterTableBody');
    
    if (elecTableBody) {
        const elecEntries = Object.entries(usageData.electricity).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10);
        elecTableBody.innerHTML = elecEntries.map(([date, data]) => `
            <tr>
                <td>${new Date(date).toLocaleDateString()}</td>
                <td>${data.usage.toFixed(2)}</td>
                <td>₹${data.cost.toFixed(2)}</td>
                <td><span class="status-badge ${data.usage > 60 ? 'high' : data.usage > 40 ? 'medium' : 'low'}">
                    ${data.usage > 60 ? 'High' : data.usage > 40 ? 'Medium' : 'Low'}
                </span></td>
            </tr>
        `).join('');
    }
    
    if (waterTableBody) {
        const waterEntries = Object.entries(usageData.water).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10);
        waterTableBody.innerHTML = waterEntries.map(([date, data]) => `
            <tr>
                <td>${new Date(date).toLocaleDateString()}</td>
                <td>${data.usage.toFixed(2)}</td>
                <td>₹${data.cost.toFixed(2)}</td>
                <td><span class="status-badge ${data.usage > 1000 ? 'high' : data.usage > 700 ? 'medium' : 'low'}">
                    ${data.usage > 1000 ? 'High' : data.usage > 700 ? 'Medium' : 'Low'}
                </span></td>
            </tr>
        `).join('');
    }
}

// Initialize charts
function initializeCharts() {
    const elecCtx = document.getElementById('electricityChart');
    const waterCtx = document.getElementById('waterChart');
    
    if (!elecCtx || !waterCtx) return;
    
    charts.electricity = new Chart(elecCtx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [{
                label: 'Electricity Usage (kWh)',
                data: [0, 0, 0, 0, 0, 0, 0],
                backgroundColor: 'rgba(255, 170, 0, 0.6)',
                borderColor: '#ffaa00',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#b8c1ec' } } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#b8c1ec' } },
                x: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#b8c1ec' } }
            }
        }
    });
    
    charts.water = new Chart(waterCtx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [{
                label: 'Water Usage (Liters)',
                data: [0, 0, 0, 0, 0, 0, 0],
                backgroundColor: 'rgba(0, 212, 255, 0.6)',
                borderColor: '#00d4ff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#b8c1ec' } } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#b8c1ec' } },
                x: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#b8c1ec' } }
            }
        }
    });
}

// Calendar functions
function renderCalendar() {
    const calendar = document.getElementById('calendar');
    if (!calendar) return;
    
    calendar.innerHTML = '';
    
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthElement = document.getElementById('currentMonth');
    if (monthElement) {
        monthElement.textContent = monthNames[currentMonth.getMonth()] + ' ' + currentMonth.getFullYear();
    }
    
    const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
    const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(day => {
        const header = document.createElement('div');
        header.style.cssText = 'font-weight:bold;text-align:center;padding:10px;color:#00d4ff';
        header.textContent = day;
        calendar.appendChild(header);
    });
    
    for (let i = 0; i < firstDay; i++) {
        calendar.appendChild(document.createElement('div'));
    }
    
    for (let day = 1; day <= daysInMonth; day++) {
        const dayEl = document.createElement('div');
        dayEl.className = 'calendar-day';
        
        const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        loadCalendarDayData(dayEl, dateStr, day);
        calendar.appendChild(dayEl);
    }
}

async function loadCalendarDayData(dayEl, dateStr, day) {
    try {
        const elecSnap = await firebaseDB.ref('electricity/' + dateStr).once('value');
        const waterSnap = await firebaseDB.ref('water/' + dateStr).once('value');
        
        let level = 0;
        if (elecSnap.exists() || waterSnap.exists()) {
            const elec = elecSnap.exists() ? elecSnap.val().usage : 0;
            const water = waterSnap.exists() ? waterSnap.val().usage : 0;
            level = (elec / 70 + water / 1200) / 2;
        }
        
        styleCalendarDay(dayEl, day, level);
    } catch (error) {
        styleCalendarDay(dayEl, day, 0);
    }
}

function styleCalendarDay(dayEl, day, level) {
    if (level > 0.7) dayEl.classList.add('high');
    else if (level > 0.4) dayEl.classList.add('medium');
    else if (level > 0) dayEl.classList.add('low');
    
    dayEl.innerHTML = `<div style="font-weight:bold;margin-bottom:5px">${day}</div><div style="font-size:10px;opacity:0.8">${Math.round(level * 100)}%</div>`;
}

function previousMonth() {
    currentMonth.setMonth(currentMonth.getMonth() - 1);
    renderCalendar();
}

function nextMonth() {
    currentMonth.setMonth(currentMonth.getMonth() + 1);
    renderCalendar();
}

// Admin - Add electricity
async function handleAddElectricity(e) {
    e.preventDefault();
    console.log('Adding electricity data');
    
    const date = document.getElementById('elec-date').value;
    const usage = parseFloat(document.getElementById('elec-usage').value);
    const costPerUnit = parseFloat(document.getElementById('elec-cost').value);
    const totalCost = usage * costPerUnit;
    
    try {
        await firebaseDB.ref('electricity/' + date).set({
            usage,
            costPerUnit,
            cost: totalCost,
            timestamp: Date.now(),
            addedBy: currentUser.uid
        });
        
        alert(`✅ Electricity data added successfully!\nDate: ${date}\nUsage: ${usage} kWh\nCost: ₹${totalCost.toFixed(2)}`);
        document.getElementById('addElectricityForm').reset();
        document.getElementById('elec-date').value = new Date().toISOString().split('T')[0];
        
        loadDashboardData();
    } catch (error) {
        console.error('Error adding electricity:', error);
        alert('❌ Error: ' + error.message);
    }
}

// Admin - Add water
async function handleAddWater(e) {
    e.preventDefault();
    console.log('Adding water data');
    
    const date = document.getElementById('water-date').value;
    const usage = parseFloat(document.getElementById('water-usage').value);
    const costPerUnit = parseFloat(document.getElementById('water-cost').value);
    const totalCost = usage * costPerUnit;
    
    try {
        await firebaseDB.ref('water/' + date).set({
            usage,
            costPerUnit,
            cost: totalCost,
            timestamp: Date.now(),
            addedBy: currentUser.uid
        });
        
        alert(`✅ Water data added successfully!\nDate: ${date}\nUsage: ${usage} L\nCost: ₹${totalCost.toFixed(2)}`);
        document.getElementById('addWaterForm').reset();
        document.getElementById('water-date').value = new Date().toISOString().split('T')[0];
        
        loadDashboardData();
    } catch (error) {
        console.error('Error adding water:', error);
        alert('❌ Error: ' + error.message);
    }
}