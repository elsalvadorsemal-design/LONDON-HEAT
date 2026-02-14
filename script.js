// =============================================
// CONFIGURATION
// =============================================
const DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/1471854665485520928/m2OMk31Ynypm2mOQN8UakuqYHfLuHrEnO8M7jFWEbUdoWc-6Id6vKxFmdSDSKc-RpRdF';
const TIMER_SECONDS = 60;

// Discord OAuth2 Config (Implicit Grant)
const DISCORD_CLIENT_ID = '1471892171618652171';

function getDiscordRedirectUri() {
    let origin = window.location.origin;

    // Safety for file://
    if (!origin || origin === 'null' || origin.startsWith('file:')) {
        return 'http://127.0.0.1:5500/shop.html';
    }

    // Standardize: no trailing slash
    origin = origin.replace(/\/$/, '');

    // Determine target page
    const isLoginPage = window.location.pathname.includes('index.html') || window.location.pathname === '/';
    const isFAQ = window.location.pathname.includes('faq.html');

    // Always redirect to shop.html after login for a smooth UX
    // (Except if admin is logging in, but they have their own button/logic usually)
    let page = '/shop.html';

    if (window.location.pathname.includes('admin.html')) {
        page = '/admin.html';
    }

    return origin + page;
}

function loginWithDiscord() {
    const origin = window.location.origin;

    // Safety Check: Only prompt if literally using double-click file://
    if (origin.startsWith('file:') || origin === 'null') {
        alert("STOPP! 🛑\n\nDu hast die Seite gerade als Datei geöffnet (file://).\n\nZum TESTEN: Benutze 'Go Live' in VS Code.\nZUM VERKAUFEN: Lade die Seite im Internet hoch (z.B. Netlify).");
        return;
    }

    try {
        const redirectUri = getDiscordRedirectUri();
        const oauthUrl = `https://discord.com/api/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=identify`;

        console.log('Redirecting to Discord with URI:', redirectUri);
        window.location.href = oauthUrl;
    } catch (err) {
        console.error('Login error:', err);
    }
}

// =============================================
// DEFAULT PRODUCTS (used if nothing in localStorage)
// =============================================
const DEFAULT_PRODUCTS = [
    {
        id: 'custom-name',
        name: 'Custom Name',
        nameFr: 'Votre Nom Personnalisé',
        description: 'Get your own unique custom name tag in-game. Stand out in the streets.',
        descriptionFr: '',
        price: 3,
        currency: 'EUR'
    },
    {
        id: 'custom-emoji',
        name: 'Custom Emoji',
        nameFr: 'Emoji Personnalisé',
        description: 'Display a custom emoji above your head. Flex on everyone.',
        descriptionFr: 'Affichez un emoji au-dessus de votre tête.',
        price: 10,
        currency: 'EUR'
    }
];

// =============================================
// PRODUCT TEMPLATE SYSTEM
// =============================================
function loadProducts() {
    const saved = localStorage.getItem('lh_products');
    if (saved) {
        try { return JSON.parse(saved); } catch (e) { /* fall through */ }
    }
    // First time: save defaults
    localStorage.setItem('lh_products', JSON.stringify(DEFAULT_PRODUCTS));
    return DEFAULT_PRODUCTS;
}

function saveProducts(products) {
    localStorage.setItem('lh_products', JSON.stringify(products));
}

function addProduct(product) {
    const products = loadProducts();
    product.id = product.id || product.name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now();
    products.push(product);
    saveProducts(products);
    return products;
}

function deleteProduct(productId) {
    let products = loadProducts();
    products = products.filter(p => p.id !== productId);
    saveProducts(products);
    return products;
}

function renderProducts(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const products = loadProducts();
    container.innerHTML = '';

    if (products.length === 0) {
        container.innerHTML = '<p style="color:#78909c; text-align:center; padding:40px;">No products available yet.</p>';
        return;
    }

    products.forEach((p, index) => {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.style.animationDelay = `${0.1 * (index + 1)}s`;
        card.innerHTML = `
            <h2>${escapeHtml(p.name)}</h2>
            ${p.nameFr ? `<div class="french-sub" style="margin-bottom: 10px;">${escapeHtml(p.nameFr)}</div>` : ''}
            <p>${escapeHtml(p.description)}</p>
            ${p.descriptionFr ? `<div class="french-sub">${escapeHtml(p.descriptionFr)}</div>` : ''}
            <div class="price">${p.price}€ <small style="font-size:0.5em; font-weight:normal;">/ ${p.price} ${p.currency || 'EUR'}</small></div>
            <button class="btn" onclick="buyProduct('${escapeHtml(p.name)}')">BUY NOW / ACHETER</button>
        `;
        container.appendChild(card);
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// =============================================
// UTILITY: Generate unique Order ID
// =============================================
function generateOrderId() {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `LH-${timestamp}-${random}`;
}

// =============================================
// UTILITY: Copy to clipboard
// =============================================
function copyAddress(elementId) {
    const text = document.getElementById(elementId).textContent;
    navigator.clipboard.writeText(text).then(() => {
        const btn = document.getElementById(elementId).nextElementSibling;
        const original = btn.textContent;
        btn.textContent = '✅';
        setTimeout(() => { btn.textContent = original; }, 1500);
    }).catch(() => {
        const temp = document.createElement('textarea');
        temp.value = text;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
    });
}

// =============================================
// LOGIN SECURITY & REGISTRY
// =============================================

// Local User Registry: email/username -> { registered_at, avatar }
function loadRegistry() {
    const saved = localStorage.getItem('lh_user_registry');
    return saved ? JSON.parse(saved) : {};
}

function saveToRegistry(username) {
    const registry = loadRegistry();
    if (!registry[username]) {
        registry[username] = {
            registered_at: Date.now(),
            avatar: 'https://cdn.discordapp.com/embed/avatars/' + (Math.floor(Math.random() * 5)) + '.png'
        };
        localStorage.setItem('lh_user_registry', JSON.stringify(registry));
    }
}

// Rate Limiting (Login Attempts)
let loginAttempts = 0;
let lastLoginTry = 0;
const LOGIN_RATE_LIMIT = 5; // max 5 attempts per minute
const RATE_LIMIT_RESET = 60000; // 1 minute

function checkLoginRateLimit() {
    const now = Date.now();
    if (now - lastLoginTry > RATE_LIMIT_RESET) {
        loginAttempts = 0;
    }
    lastLoginTry = now;
    loginAttempts++;
    return loginAttempts > LOGIN_RATE_LIMIT;
}

// Session Security: Force re-login after 24h
function checkSessionTimeout() {
    const authData = localStorage.getItem('lh_discord_user');
    if (authData) {
        const user = JSON.parse(authData);
        const now = Date.now();
        const sessionAge = now - (user.auth_at || 0);
        const MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours

        if (sessionAge > MAX_AGE) {
            console.log('Session expired. Logging out.');
            localStorage.removeItem('lh_discord_user');
            localStorage.removeItem('londonheat_auth');
            if (!window.location.pathname.endsWith('index.html')) {
                window.location.href = 'index.html';
            }
        }
    }
}

// Primary Login Handler (Manual Username)
let isSearching = false;

async function handleManualLogin() {
    if (isSearching) return;

    const input = document.getElementById('manual-username');
    const submitBtn = document.getElementById('login-submit-btn');
    const username = input.value.trim().toLowerCase();

    // 1. Basic Validation
    if (!username || username.length < 3) {
        showLoginError('Username too short (min 3 chars)');
        return;
    }

    if (/[^a-zA-Z0-9_.]/.test(username)) {
        showLoginError('Only letters, numbers, dots and underscores');
        return;
    }

    // 2. Rate Limiting
    if (checkLoginRateLimit()) {
        showLoginError('Too many attempts. Wait 1 min.');
        return;
    }

    // 3. Premium "Searching" State
    isSearching = true;
    const originalBtnText = submitBtn.textContent;
    submitBtn.innerHTML = '<div class="spinner"></div>';
    submitBtn.disabled = true;
    input.disabled = true;

    // 4. Fetch Global User Cache (from Bot)
    let globalCache = {};
    try {
        const response = await fetch('lh_user_cache.json');
        if (response.ok) {
            globalCache = await response.json();
        }
    } catch (err) {
        console.log('User cache not available yet.');
    }

    // Simulate "Searching Discord..." delay for premium feel
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 5. Registry & Data Lookup
    const registry = loadRegistry();
    const cachedUser = globalCache[username];

    // Auto-register if not found in local registry
    if (!registry[username]) {
        saveToRegistry(username);
    }

    // Use cached Discord data if available, otherwise fallback to local profile
    const localData = loadRegistry()[username] || {
        avatar: 'https://cdn.discordapp.com/embed/avatars/' + (Math.floor(Math.random() * 5)) + '.png'
    };

    const finalUserData = cachedUser ? {
        id: cachedUser.id,
        username: cachedUser.username,
        globalName: cachedUser.globalName,
        avatar: cachedUser.avatar
    } : {
        id: 'manual_' + username,
        username: username,
        globalName: username,
        avatar: localData.avatar
    };

    // 6. Create Session
    const discordUser = {
        ...finalUserData,
        auth_at: Date.now()
    };

    localStorage.setItem('lh_discord_user', JSON.stringify(discordUser));
    localStorage.setItem('londonheat_auth', 'true');

    // Success state
    submitBtn.innerHTML = '✅';
    setTimeout(() => {
        window.location.href = 'shop.html';
    }, 800);
}

function resetLoginBtn(btn, input, originalText) {
    isSearching = false;
    btn.innerHTML = originalText;
    btn.disabled = false;
    input.disabled = false;
    input.focus();
}

function showLoginError(msg) {
    const errorEl = document.getElementById('login-error-msg');
    const input = document.getElementById('manual-username');
    if (errorEl) {
        errorEl.textContent = msg;
        errorEl.style.display = 'block';
        if (input) {
            input.style.borderColor = '#ff5252';
            input.classList.add('shake');
            setTimeout(() => input.classList.remove('shake'), 400);
        }

        setTimeout(() => {
            errorEl.style.display = 'none';
            if (input) input.style.borderColor = 'rgba(255,255,255,0.15)';
        }, 5000);
    } else {
        alert(msg);
    }
}

// =============================================
// DISCORD OAUTH2 AUTHENTICATION
// =============================================

// (Function moved to top for organization)

// Handle the OAuth2 callback (token in URL hash)
async function handleDiscordCallback() {
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');

    if (accessToken) {
        console.log('Discord access token found, fetching profile...');
        try {
            // Fetch user info from Discord API
            const response = await fetch('https://discord.com/api/users/@me', {
                headers: { 'Authorization': `Bearer ${accessToken}` }
            });

            if (response.ok) {
                const user = await response.json();
                console.log('Discord profile fetched successfully:', user.username);

                const avatarUrl = user.avatar
                    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
                    : `https://cdn.discordapp.com/embed/avatars/${parseInt(user.discriminator || '0') % 5}.png`;

                const discordUser = {
                    id: user.id,
                    username: user.username,
                    globalName: user.global_name || user.username,
                    avatar: avatarUrl,
                    discriminator: user.discriminator
                };

                localStorage.setItem('lh_discord_user', JSON.stringify(discordUser));
                localStorage.setItem('londonheat_auth', 'true');

                // Clean the URL only AFTER successful auth
                history.replaceState(null, '', window.location.pathname);
                return true;
            } else {
                console.error('Discord API response not OK:', response.status);
            }
        } catch (err) {
            console.error('Discord auth error:', err);
        }
    }
    return false;
}

function getDiscordUser() {
    const data = localStorage.getItem('lh_discord_user');
    if (data) {
        try { return JSON.parse(data); } catch (e) { return null; }
    }
    return null;
}

function logoutDiscord() {
    localStorage.removeItem('lh_discord_user');
    localStorage.removeItem('londonheat_auth');
    window.location.href = 'index.html';
}

function checkAuth() {
    const page = window.location.pathname;
    if (!page.endsWith('index.html') && !page.endsWith('admin.html') && !page.endsWith('faq.html') && page !== '/') {
        const isAuth = localStorage.getItem('londonheat_auth');
        if (!isAuth) {
            window.location.href = 'index.html';
        }
    }
}

// =============================================
// USER INFO BAR (shop.html)
// =============================================
function renderUserBar() {
    const bar = document.getElementById('user-info-bar');
    if (!bar) return;

    const user = getDiscordUser();
    if (user) {
        bar.innerHTML = `
            <div class="user-bar-inner">
                <div class="user-bar-left">
                    <img src="${user.avatar}" alt="Avatar" class="user-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                    <div class="user-bar-text">
                        <span class="user-bar-welcome">Welcome back</span>
                        <span class="user-bar-name">${escapeHtml(user.globalName || user.username)}</span>
                    </div>
                </div>
                <button class="user-bar-logout" onclick="logoutDiscord()">Logout</button>
            </div>
        `;
        bar.style.display = 'block';
    }
}

// =============================================
// MY ORDERS (shop.html)
// =============================================
function renderMyOrders() {
    const container = document.getElementById('my-orders-section');
    if (!container) return;

    const user = getDiscordUser();
    if (!user) return;

    const submittedOrders = JSON.parse(localStorage.getItem('lh_submitted_orders') || '[]');
    // Get order details from localStorage (we'll store them during checkout)
    const orderDetails = JSON.parse(localStorage.getItem('lh_order_details') || '[]');

    if (orderDetails.length === 0) {
        container.innerHTML = `
            <div class="orders-empty">
                <span style="font-size:2em;">📭</span>
                <p>No orders yet. Start shopping!</p>
            </div>
        `;
        return;
    }

    // Filter orders for this user
    const userOrders = orderDetails.filter(o =>
        o.discordName && (
            o.discordName.toLowerCase().includes(user.username.toLowerCase()) ||
            o.discordName.toLowerCase().includes((user.globalName || '').toLowerCase())
        )
    );

    if (userOrders.length === 0) {
        container.innerHTML = `
            <div class="orders-empty">
                <span style="font-size:2em;">📭</span>
                <p>No orders found for your account.</p>
            </div>
        `;
        return;
    }

    let html = '';
    userOrders.slice(0, 5).forEach(order => {
        html += `
            <div class="order-item">
                <div class="order-item-header">
                    <span class="order-item-id">${escapeHtml(order.orderId)}</span>
                    <span class="order-item-date">${escapeHtml(order.date || '')}</span>
                </div>
                <div class="order-item-body">
                    <span>🛒 ${escapeHtml(order.product)}</span>
                    <span>💳 ${escapeHtml(order.paymentMethod)}</span>
                </div>
                <div class="order-item-status" style="margin-top:8px;">
                    ${getStatusBadge(order.status)}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// =============================================
// POPULATE PRODUCT DROPDOWN (payment.html)
// =============================================
function populateProductDropdown() {
    const select = document.getElementById('product');
    if (!select) return;

    const products = loadProducts();
    const currentValue = select.value;

    select.innerHTML = '';
    products.forEach(p => {
        const option = document.createElement('option');
        option.value = p.name;
        option.textContent = `${p.name} (${p.price}€)`;
        select.appendChild(option);
    });

    // Restore previous selection if valid
    if (currentValue) {
        select.value = currentValue;
    }
}

// --- SHOP PAGE LOGIC (shop.html) ---
function buyProduct(productName) {
    // Generate an Order ID and store it for the session
    const orderId = generateOrderId();
    sessionStorage.setItem('lh_order_id', orderId);
    sessionStorage.setItem('lh_product', productName);
    window.location.href = `methods.html?product=${encodeURIComponent(productName)}&oid=${encodeURIComponent(orderId)}`;
}


// =============================================
// METHOD SELECTION PAGE LOGIC (methods.html)
// =============================================
let timerIntervals = {};

function initMethodsPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const product = urlParams.get('product');

    const titleEl = document.getElementById('selected-product-title');
    if (titleEl && product) {
        titleEl.textContent = `Selected: ${product}`;
    }
}

function selectMethod(method) {
    // Update tab active states
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    const activeTab = document.getElementById('tab-' + method.toLowerCase());
    if (activeTab) activeTab.classList.add('active');

    // Hide all panels, show selected
    document.querySelectorAll('.tab-panel').forEach(el => el.classList.add('hidden'));
    const detailsId = method.toLowerCase() + '-details';
    const detailsEl = document.getElementById(detailsId);
    if (detailsEl) {
        detailsEl.classList.remove('hidden');
    }

    // Open external payment in new tab
    if (method === 'PayPal') {
        window.open('https://paypal.me/AhmedBabour', '_blank');
    } else if (method === 'Skrill') {
        window.open('https://account.skrill.com/wallet/ng/login', '_blank');
    }

    // Start timer for this method (only once)
    startTimer(method);
}

function startTimer(method) {
    const key = method.toLowerCase();

    // Don't restart if already running or completed
    if (timerIntervals[key]) return;

    let secondsLeft = TIMER_SECONDS;
    const fill = document.getElementById(key + '-timer-fill');
    const countdown = document.getElementById(key + '-countdown');
    const timerText = document.getElementById(key + '-timer-text');
    const checkbox = document.getElementById(key + '-confirm-check');

    timerIntervals[key] = setInterval(() => {
        secondsLeft--;
        const progress = ((TIMER_SECONDS - secondsLeft) / TIMER_SECONDS) * 100;
        fill.style.width = progress + '%';
        countdown.textContent = secondsLeft;

        if (secondsLeft <= 0) {
            clearInterval(timerIntervals[key]);
            timerIntervals[key] = 'done';

            // Timer complete
            fill.classList.add('complete');
            timerText.classList.add('complete');
            timerText.innerHTML = '✅ Timer complete — you can now confirm your payment';

            // Enable checkbox
            checkbox.disabled = false;
        }
    }, 1000);
}

function checkConfirmation(method) {
    const key = method.toLowerCase();
    const checkbox = document.getElementById(key + '-confirm-check');
    const proceedBtn = document.getElementById(key + '-proceed-btn');

    if (checkbox.checked && timerIntervals[key] === 'done') {
        proceedBtn.disabled = false;
    } else {
        proceedBtn.disabled = true;
    }
}

function proceedToForm(method) {
    const urlParams = new URLSearchParams(window.location.search);
    const product = urlParams.get('product');
    const orderId = urlParams.get('oid') || sessionStorage.getItem('lh_order_id') || generateOrderId();

    window.location.href = `payment.html?product=${encodeURIComponent(product)}&method=${encodeURIComponent(method)}&oid=${encodeURIComponent(orderId)}`;
}


// =============================================
// PAYMENT FORM PAGE LOGIC (payment.html)
// =============================================
function initPaymentPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const product = urlParams.get('product');
    const method = urlParams.get('method');
    const orderId = urlParams.get('oid') || sessionStorage.getItem('lh_order_id') || generateOrderId();

    // Set form selects
    if (product) {
        const productSelect = document.getElementById('product');
        if (productSelect) {
            productSelect.value = product;
            // SECURITY LOCK: Prevent changing the product after selection
            productSelect.disabled = true;
            productSelect.style.backgroundColor = '#f0f4f8';
            productSelect.style.cursor = 'not-allowed';

            // Add a small hint
            const hint = document.createElement('div');
            hint.style.fontSize = '0.75em';
            hint.style.color = '#78909c';
            hint.style.marginTop = '4px';
            hint.innerHTML = '🔒 Locked for security (based on your selection)';
            productSelect.parentNode.appendChild(hint);
        }
    }
    if (method) {
        const methodSelect = document.getElementById('payment-method');
        if (methodSelect) {
            methodSelect.value = method;
            methodSelect.disabled = true;
            methodSelect.style.backgroundColor = '#f0f4f8';
            methodSelect.style.cursor = 'not-allowed';
        }
    }

    // Store and display order ID
    const orderIdInput = document.getElementById('order-id');
    if (orderIdInput) orderIdInput.value = orderId;

    const displayOrderId = document.getElementById('display-order-id');
    if (displayOrderId) displayOrderId.textContent = '#' + orderId;

    // Fill order summary
    const summaryProduct = document.getElementById('summary-product');
    const summaryMethod = document.getElementById('summary-method');
    if (summaryProduct && product) summaryProduct.textContent = product;
    if (summaryMethod && method) summaryMethod.textContent = method;

    // Attach form submit handler
    const form = document.getElementById('payment-form');
    if (form) {
        form.addEventListener('submit', handleFormSubmit);
    }
}

// Handle Form Submission with anti-spam
let lastSubmitTime = 0;
const SUBMIT_COOLDOWN = 30000; // 30 seconds cooldown

async function handleFormSubmit(event) {
    event.preventDefault();

    // Anti-spam check
    const now = Date.now();
    if (now - lastSubmitTime < SUBMIT_COOLDOWN) {
        const remaining = Math.ceil((SUBMIT_COOLDOWN - (now - lastSubmitTime)) / 1000);
        const notice = document.getElementById('anti-spam-notice');
        if (notice) {
            notice.style.display = 'block';
            notice.textContent = `⏳ Please wait ${remaining}s before submitting again...`;
        }
        return;
    }

    // Check final confirmation
    const finalCheck = document.getElementById('final-confirm-check');
    if (finalCheck && !finalCheck.checked) {
        alert('Please confirm that all information is correct.');
        return;
    }

    const submitBtn = document.getElementById('submit-btn');
    const originalText = submitBtn.innerText;
    submitBtn.innerText = 'Sending...';
    submitBtn.disabled = true;

    // Collect data
    const discordName = document.getElementById('discord-name').value.trim();
    const robloxName = document.getElementById('roblox-name')?.value.trim() || 'N/A';
    const transactionId = document.getElementById('transaction-id')?.value.trim() || 'N/A';
    const product = document.getElementById('product').value;
    const paymentMethod = document.getElementById('payment-method').value;
    const orderId = document.getElementById('order-id')?.value || 'N/A';
    const date = new Date().toLocaleString();

    // Check for duplicate order
    const submittedOrders = JSON.parse(localStorage.getItem('lh_submitted_orders') || '[]');
    if (submittedOrders.includes(orderId)) {
        alert('⚠️ This order has already been submitted. If you need help, please contact us on Discord.');
        submitBtn.innerText = originalText;
        submitBtn.disabled = false;
        return;
    }

    // Construct Discord Embed Payload
    const adminUrlBase = window.location.origin + window.location.pathname.replace('payment.html', 'admin.html');
    const approveUrl = `${adminUrlBase}?action=approve&oid=${orderId}`;
    const rejectUrl = `${adminUrlBase}?action=reject&oid=${orderId}`;

    const payload = {
        content: "🚨 **NEW ORDER RECEIVED** 🚨",
        embeds: [{
            title: "🛒 New Purchase",
            color: 3447003, // Blue
            description: `**Admin Actions:**\n[✅ Approve Order](${approveUrl}) | [❌ Reject Order](${rejectUrl})`,
            fields: [
                { name: "📋 Order ID", value: `\`${orderId}\``, inline: false },
                { name: "👤 Discord", value: discordName, inline: true },
                { name: "🎮 Roblox", value: robloxName, inline: true },
                { name: "🛒 Product", value: product, inline: true },
                { name: "💳 Payment Method", value: paymentMethod, inline: true },
                { name: "🔐 Transaction ID", value: `\`${transactionId}\``, inline: false },
                { name: "📅 Time", value: date, inline: false }
            ],
            footer: {
                text: "London Heat Shop • Secure Order System"
            },
            timestamp: new Date().toISOString()
        }]
    };

    try {
        const response = await fetch(DISCORD_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            // Save order ID to prevent duplicates
            submittedOrders.push(orderId);
            localStorage.setItem('lh_submitted_orders', JSON.stringify(submittedOrders));
            lastSubmitTime = Date.now();

            // Save order details for "My Orders" display
            const orderDetailsList = JSON.parse(localStorage.getItem('lh_order_details') || '[]');
            orderDetailsList.unshift({
                orderId,
                discordName,
                robloxName,
                product,
                paymentMethod,
                transactionId,
                date,
                status: 'pending' // Default status
            });
            localStorage.setItem('lh_order_details', JSON.stringify(orderDetailsList));

            // Clear session
            sessionStorage.removeItem('lh_order_id');
            sessionStorage.removeItem('lh_product');

            alert('✅ Order Sent! We will contact you on Discord shortly.\n\nYour Order ID: ' + orderId);
            window.location.href = 'shop.html';
        } else {
            alert('❌ Failed to send order. Please try again.');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('❌ An error occurred. Please check console or try again.');
    } finally {
        submitBtn.innerText = originalText;
        submitBtn.disabled = false;
    }
}

// Initialize Logic based on current page
if (window.location.pathname.endsWith('methods.html')) {
    initMethodsPage();
} else if (window.location.pathname.endsWith('payment.html')) {
    initPaymentPage();
    populateProductDropdown();
}

// =============================================
// ADMIN PANEL LOGIC (admin.html)
// =============================================

// Default staff whitelist: email -> { password, role: 'owner' or 'staff' }
// HIER NEUE ADMINS HINZUFÜGEN: Kopiere einfach eine Zeile und ändere die Email
const DEFAULT_STAFF = [
    { email: 'makskozd@yahoo.com', password: 'mhthebest', role: 'owner' },
    { email: 'mohamedbabour31@gmail.com', password: 'mhthebest', role: 'owner' },
    { email: 'ricometz08@gmail.com', password: 'mhthebest', role: 'owner' },
    { email: 'elsalvadorsemal@gmail.com', password: 'mh', role: 'staff' }
];

function loadStaff() {
    const saved = localStorage.getItem('lh_staff');
    return saved ? JSON.parse(saved) : DEFAULT_STAFF;
}

function saveStaff(staffList) {
    localStorage.setItem('lh_staff', JSON.stringify(staffList));
}

// Discord login for admin panel
function loginAdminWithDiscord() {
    tryDiscordApp(DISCORD_ADMIN_OAUTH_URL);
}

// Logic to handle "Approve/Reject" from URL
function handleAdminActions() {
    const urlParams = new URLSearchParams(window.location.search);
    const action = urlParams.get('action');
    const orderId = urlParams.get('oid');

    if (action && orderId) {
        // We must be logged in as admin to do this
        const isAuth = localStorage.getItem('londonheat_admin_auth');
        if (!isAuth) {
            console.log('Action requested but admin not logged in.');
            return;
        }

        const orders = JSON.parse(localStorage.getItem('lh_order_details') || '[]');
        const idx = orders.findIndex(o => o.orderId === orderId);

        if (idx !== -1) {
            if (action === 'approve') {
                orders[idx].status = 'approved';
                alert(`✅ Order ${orderId} has been APPROVED.`);
            } else if (action === 'reject') {
                orders[idx].status = 'rejected';
                alert(`❌ Order ${orderId} has been REJECTED.`);
            }
            localStorage.setItem('lh_order_details', JSON.stringify(orders));

            // Clean URL
            const cleanUrl = window.location.origin + window.location.pathname;
            history.replaceState(null, '', cleanUrl);

            // Refresh views
            renderAdminOrders();
            renderDashboardStats();
        }
    }
}

// Google login for admin panel
// To use this, you need a Google Cloud OAuth Client ID:
// 1. Go to https://console.cloud.google.com/apis/credentials
// 2. Create OAuth 2.0 Client ID (Web application)
// 3. Add http://127.0.0.1:5500 to Authorized JavaScript Origins
// 4. Paste the Client ID below
const GOOGLE_CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';

function loginAdminWithGoogle() {
    if (GOOGLE_CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com') {
        alert('⚠️ Google Sign-In is not set up yet.\n\nTo enable it:\n1. Go to https://console.cloud.google.com/apis/credentials\n2. Create an OAuth 2.0 Client ID\n3. Add your URL to Authorized JavaScript Origins\n4. Paste the Client ID in script.js (line: GOOGLE_CLIENT_ID)');
        return;
    }

    const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'email profile',
        callback: handleGoogleResponse
    });
    client.requestAccessToken();
}

async function handleGoogleResponse(response) {
    if (response.error) {
        alert('❌ Google login failed: ' + response.error);
        return;
    }

    try {
        // Fetch user info from Google
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${response.access_token}` }
        });
        const userData = await res.json();
        const googleEmail = (userData.email || '').toLowerCase();
        const googleName = userData.name || userData.email;

        // Match against staff list
        const staffList = loadStaff();
        const match = staffList.find(s => s.email === googleEmail);

        if (!match) {
            alert('❌ Access Denied: This Google account is not authorized.\n\nEmail: ' + googleEmail);
            return;
        }

        // Auto-login
        const loginScreen = document.getElementById('login-screen');
        const dashboardScreen = document.getElementById('dashboard-screen');
        const currentUserEl = document.getElementById('current-user');
        const roleBadge = document.getElementById('current-role-badge');
        const trafficLink = document.getElementById('traffic-link');
        const staffSection = document.getElementById('staff-management-section');

        loginScreen.style.display = 'none';
        dashboardScreen.style.display = 'block';
        currentUserEl.textContent = googleName + ' (' + googleEmail + ')';

        const ownerSections = document.querySelectorAll('.owner-only');

        if (match.role === 'owner') {
            roleBadge.textContent = '👑 Owner';
            roleBadge.style.background = 'rgba(255,215,0,0.3)';
            ownerSections.forEach(el => {
                el.classList.remove('hidden');
                el.style.display = '';
            });
            if (trafficLink) {
                trafficLink.classList.remove('hidden');
                trafficLink.style.display = 'block';
            }
            if (staffSection) {
                staffSection.classList.remove('hidden');
                staffSection.style.display = 'block';
            }
        } else {
            roleBadge.textContent = '🛡️ Staff';
            ownerSections.forEach(el => {
                el.style.display = 'none';
            });
        }

        renderDashboardStats();
        renderAdminOrders();
        renderAdminProducts();
        renderStaffList();
    } catch (err) {
        console.error('Google login error:', err);
        alert('❌ Google login failed. Please try email login.');
    }
}

async function handleAdminDiscordCallback() {
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');

    if (!accessToken) return false;

    // Clean URL
    history.replaceState(null, '', window.location.pathname);

    try {
        // Fetch user info + email from Discord
        const userRes = await fetch('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (!userRes.ok) throw new Error('Failed to fetch Discord user');
        const userData = await userRes.json();

        const discordEmail = (userData.email || '').toLowerCase();
        const discordUsername = userData.username;

        // Check if this Discord email or username matches a staff member
        const staffList = loadStaff();
        const match = staffList.find(s =>
            s.email === discordEmail ||
            (s.discordUsername && s.discordUsername.toLowerCase() === discordUsername.toLowerCase())
        );

        if (!match) {
            alert('❌ Access Denied: Your Discord account is not authorized.\n\nEmail: ' + discordEmail);
            return false;
        }

        // Auto-login
        const loginScreen = document.getElementById('login-screen');
        const dashboardScreen = document.getElementById('dashboard-screen');
        const currentUserEl = document.getElementById('current-user');
        const roleBadge = document.getElementById('current-role-badge');
        const trafficLink = document.getElementById('traffic-link');
        const staffSection = document.getElementById('staff-management-section');

        loginScreen.style.display = 'none';
        dashboardScreen.style.display = 'block';
        currentUserEl.textContent = discordUsername + ' (' + discordEmail + ')';

        const ownerSections = document.querySelectorAll('.owner-only');

        if (match.role === 'owner') {
            roleBadge.textContent = '👑 Owner';
            roleBadge.style.background = 'rgba(255,215,0,0.3)';
            ownerSections.forEach(el => {
                el.classList.remove('hidden');
                el.style.display = '';
            });
            if (trafficLink) {
                trafficLink.classList.remove('hidden');
                trafficLink.style.display = 'block';
            }
            if (staffSection) {
                staffSection.classList.remove('hidden');
                staffSection.style.display = 'block';
            }
        } else {
            roleBadge.textContent = '🛡️ Staff';
            ownerSections.forEach(el => {
                el.style.display = 'none';
            });
        }

        renderDashboardStats();
        renderAdminOrders();
        renderAdminProducts();
        renderStaffList();
        return true;
    } catch (err) {
        console.error('Admin Discord login error:', err);
        alert('❌ Discord login failed. Please try email login.');
        return false;
    }
}

function handleAdminLogin(event) {
    event.preventDefault();

    const email = document.getElementById('admin-email').value.trim().toLowerCase();
    const password = document.getElementById('password').value;
    const errorMsg = document.getElementById('error-msg');

    const loginScreen = document.getElementById('login-screen');
    const dashboardScreen = document.getElementById('dashboard-screen');
    const currentUserEl = document.getElementById('current-user');
    const roleBadge = document.getElementById('current-role-badge');
    const trafficLink = document.getElementById('traffic-link');
    const staffSection = document.getElementById('staff-management-section');

    const staffList = loadStaff();
    const match = staffList.find(s => s.email === email && s.password === password);

    if (!match) {
        errorMsg.style.display = 'block';
        return;
    }

    // Login success
    loginScreen.style.display = 'none';
    dashboardScreen.style.display = 'block';
    currentUserEl.textContent = email;

    // Store role for later use
    localStorage.setItem('londonheat_admin_auth', 'true');
    localStorage.setItem('londonheat_admin_role', match.role);

    // Get all role-based sections
    const ownerSections = document.querySelectorAll('.owner-only');
    const staffViewable = document.querySelectorAll('.staff-viewable');

    // Staff-viewable sections (Orders) — visible for BOTH staff and owners
    staffViewable.forEach(el => {
        el.classList.remove('hidden');
        el.style.display = '';
    });

    if (match.role === 'owner') {
        // Owner sees EVERYTHING
        roleBadge.textContent = '👑 Owner';
        roleBadge.style.background = 'rgba(255,215,0,0.3)';
        ownerSections.forEach(el => {
            el.classList.remove('hidden');
            el.style.display = '';
        });
        if (trafficLink) {
            trafficLink.classList.remove('hidden');
            trafficLink.style.display = 'block';
        }
        if (staffSection) {
            staffSection.classList.remove('hidden');
            staffSection.style.display = 'block';
        }
    } else {
        // Staff sees ONLY system status + orders (read-only)
        roleBadge.textContent = '🛡️ Staff';
        roleBadge.style.background = 'rgba(100,181,246,0.3)';
        ownerSections.forEach(el => {
            el.style.display = 'none';
        });
    }

    // Load dashboard data
    renderDashboardStats();
    renderAdminOrders();
    if (match.role === 'owner') {
        renderAdminProducts();
        renderStaffList();
    }
}

function logout() {
    window.location.reload();
}

// =============================================
// DASHBOARD STATS
// =============================================
function renderDashboardStats() {
    const orders = JSON.parse(localStorage.getItem('lh_order_details') || '[]');
    const products = loadProducts();

    // Total orders
    const totalOrdersEl = document.getElementById('dash-total-orders');
    if (totalOrdersEl) totalOrdersEl.textContent = orders.length;

    // Total products
    const totalProductsEl = document.getElementById('dash-total-products');
    if (totalProductsEl) totalProductsEl.textContent = products.length;

    // Estimated revenue: match each order's product to its price
    let revenue = 0;
    orders.forEach(o => {
        const matchedProduct = products.find(p => p.name === o.product);
        if (matchedProduct) revenue += matchedProduct.price;
    });
    const revenueEl = document.getElementById('dash-total-revenue');
    if (revenueEl) revenueEl.textContent = revenue.toFixed(2) + '€';
}

// =============================================
// ALL ORDERS VIEWER
// =============================================
function renderAdminOrders() {
    const container = document.getElementById('admin-orders-list');
    if (!container) return;

    const orders = JSON.parse(localStorage.getItem('lh_order_details') || '[]');
    const searchInput = document.getElementById('order-search-input');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

    // Filter
    const filtered = orders.filter(o => {
        if (!query) return true;
        return (
            (o.orderId || '').toLowerCase().includes(query) ||
            (o.discordName || '').toLowerCase().includes(query) ||
            (o.product || '').toLowerCase().includes(query) ||
            (o.robloxName || '').toLowerCase().includes(query) ||
            (o.transactionId || '').toLowerCase().includes(query)
        );
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:30px; color:#90a4ae;">
                <p style="font-size:2em; margin:0;">📋</p>
                <p style="font-weight:600;">${query ? 'No orders match your search' : 'No orders yet'}</p>
            </div>
        `;
        return;
    }

    let html = `<div style="margin-bottom:10px; color:#90a4ae; font-size:0.85em; font-weight:600;">${filtered.length} order${filtered.length !== 1 ? 's' : ''} found</div>`;
    filtered.forEach(o => {
        html += `
            <div class="admin-order-row">
                <div class="admin-order-header">
                    <span class="order-item-id">${escapeHtml(o.orderId || 'N/A')}</span>
                    <span class="order-item-date">${escapeHtml(o.date || '')}</span>
                </div>
                <div class="admin-order-body">
                    <div class="admin-order-field">
                        <span class="admin-order-label">👤 Discord</span>
                        <span>${escapeHtml(o.discordName || 'N/A')}</span>
                    </div>
                    <div class="admin-order-field">
                        <span class="admin-order-label">🎮 Roblox</span>
                        <span>${escapeHtml(o.robloxName || 'N/A')}</span>
                    </div>
                    <div class="admin-order-field">
                        <span class="admin-order-label">🛒 Product</span>
                        <span>${escapeHtml(o.product || 'N/A')}</span>
                    </div>
                    <div class="admin-order-field">
                        <span class="admin-order-label">💳 Payment</span>
                        <span>${escapeHtml(o.paymentMethod || 'N/A')}</span>
                    </div>
                    <div class="admin-order-field">
                        <span class="admin-order-label">🔐 Transaction</span>
                        <span style="font-family:monospace;">${escapeHtml(o.transactionId || 'N/A')}</span>
                    </div>
                    <div class="admin-order-field">
                        <span class="admin-order-label">📊 Status</span>
                        ${getStatusBadge(o.status)}
                    </div>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

// =============================================
// ADMIN: PRODUCT MANAGER
// =============================================
function renderAdminProducts() {
    const container = document.getElementById('admin-products-list');
    if (!container) return;

    const products = loadProducts();
    if (products.length === 0) {
        container.innerHTML = '<p style="color:#999; text-align:center;">No products. Add one below.</p>';
        return;
    }

    let html = '';
    products.forEach(p => {
        html += `
            <div class="admin-product-row">
                <div class="admin-product-info">
                    <strong>${escapeHtml(p.name)}</strong>
                    <span class="admin-product-price">${p.price}€</span>
                    <span class="admin-product-desc">${escapeHtml(p.description).substring(0, 60)}...</span>
                </div>
                <button class="admin-delete-btn" onclick="handleDeleteProduct('${p.id}')">🗑️ Delete</button>
            </div>
        `;
    });
    container.innerHTML = html;
}

function handleAddProduct(event) {
    event.preventDefault();

    const name = document.getElementById('new-product-name').value.trim();
    const nameFr = document.getElementById('new-product-name-fr').value.trim();
    const price = parseFloat(document.getElementById('new-product-price').value);
    const description = document.getElementById('new-product-desc').value.trim();
    const descriptionFr = document.getElementById('new-product-desc-fr').value.trim();

    if (!name || !price || !description) {
        alert('Please fill in Name, Price, and Description.');
        return;
    }

    addProduct({
        name,
        nameFr,
        description,
        descriptionFr,
        price,
        currency: 'EUR'
    });

    event.target.reset();
    renderAdminProducts();
    renderDashboardStats();
    alert('✅ Product added!');
}

function handleDeleteProduct(productId) {
    if (confirm('Delete this product?')) {
        deleteProduct(productId);
        renderAdminProducts();
        renderDashboardStats();
    }
}

// =============================================
// STAFF MANAGEMENT (Super Admin Only)
// =============================================
function renderStaffList() {
    const container = document.getElementById('staff-list');
    if (!container) return;

    const staffList = loadStaff();
    let html = '';
    staffList.forEach((s, i) => {
        const roleColor = s.role === 'admin' ? '#ff9800' : '#1565c0';
        const roleLabel = s.role === 'admin' ? '👑 Admin' : '🛡️ Staff';
        html += `
            <div class="admin-product-row">
                <div class="admin-product-info">
                    <strong>${escapeHtml(s.email)}</strong>
                    <span class="admin-product-price" style="background:${roleColor};">${roleLabel}</span>
                </div>
                <button class="admin-delete-btn" onclick="handleRemoveStaff(${i})">🗑️ Remove</button>
            </div>
        `;
    });
    container.innerHTML = html;
}

function handleAddStaff() {
    const emailInput = document.getElementById('new-staff-email');
    const roleSelect = document.getElementById('new-staff-role');
    const email = emailInput.value.trim().toLowerCase();
    const role = roleSelect.value;

    if (!email) {
        alert('Enter an email address.');
        return;
    }

    const staffList = loadStaff();
    if (staffList.find(s => s.email === email)) {
        alert('This email is already registered.');
        return;
    }

    // Generate a random temporary password
    const tempPass = 'lh_' + Math.random().toString(36).substring(2, 8);
    staffList.push({ email, password: tempPass, role });
    saveStaff(staffList);
    renderStaffList();
    emailInput.value = '';
    alert(`✅ Staff added!\n\nEmail: ${email}\nTemp Password: ${tempPass}\n\nShare this password with the staff member.`);
}

function handleRemoveStaff(index) {
    const staffList = loadStaff();
    if (staffList.length <= 1) {
        alert('Cannot remove the last staff member.');
        return;
    }
    if (confirm(`Remove ${staffList[index].email}?`)) {
        staffList.splice(index, 1);
        saveStaff(staffList);
        renderStaffList();
    }
}

// Initialize pages
document.addEventListener('DOMContentLoaded', async () => {
    const path = window.location.pathname;
    const isShopPage = path.includes('shop.html');
    const isAdminPage = path.includes('admin.html');
    const isIndexPage = !isShopPage && !isAdminPage;

    // A. ALWAYS check for token in hash (works on any page)
    const hasToken = window.location.hash.includes('access_token=');
    if (hasToken) {
        console.log('Discord Token detected, processing login...');
        const success = await handleDiscordCallback();

        // If we are on index.html and login was successful, go to shop!
        if (success && isIndexPage) {
            window.location.href = 'shop.html';
            return;
        }
    }

    // B. Handle Shop Page Specifics
    if (isShopPage) {
        // Final check: Redirect to index if still not authed
        const isAuth = localStorage.getItem('londonheat_auth');
        if (!isAuth) {
            console.warn('No authentication found on shop.html, redirecting to index.html');
            window.location.href = 'index.html';
            return;
        }

        // Render everything
        renderUserBar();
        renderProducts('products-grid');
        renderMyOrders();
    }

    // C. Handle Admin Page
    if (isAdminPage) {
        await handleAdminDiscordCallback();
        handleAdminActions(); // Check for approve/reject in URL
    }
});

// Helper for status badges
function getStatusBadge(status) {
    status = status || 'pending';
    let color = '#ffa000'; // Pending: Amber
    let text = 'Pending';

    if (status === 'approved') {
        color = '#43a047'; // Green
        text = '✅ Approved';
    } else if (status === 'rejected') {
        color = '#d32f2f'; // Red
        text = '❌ Rejected';
    }

    return `<span style="background:${color}; color:white; padding:2px 8px; border-radius:12px; font-size:0.75em; font-weight:600;">${text}</span>`;
}

document.getElementById('emailForm').addEventListener('submit', function (event) {
    event.preventDefault();
    const email = document.getElementById('email').value;
    console.log('Email submitted:', email);
    // Here you can add code to handle the email submission, e.g., send it to a server.
});
