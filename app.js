// frontend/app.js
const API_URL = 'http://localhost:3001';
let btcPrice = 65000;

// ========== MUSIC PLAYLIST ==========
const MUSIC_PLAYLIST = [
    { name: '🎵 Alan Walker - Faded', id: 'H9t1I1H5fKY' },
    { name: '🎧 The Chainsmokers - Closer', id: '2Vv-BfRqR5Q' },
    { name: '🔊 Marshmello - Alone', id: '60ItHLz5WEA' },
    { name: '💿 Martin Garrix - Animals', id: 'nYh-n7EOtMA' },
    { name: '🎶 Avicii - Wake Me Up', id: 'JGwWNGJdvx8' },
    { name: '🔥 Calvin Harris - Summer', id: 'YqeW9_5kURI' },
    { name: '🕺 Mark Ronson - Uptown Funk', id: 'OPf0YbXqDm0' },
    { name: '⭐ The Kid LAROI - Stay', id: 'PT2_F-1esPk' },
    { name: '⚡ Imagine Dragons - Believer', id: '6ONRf7h3Mdk' }
];

let currentTrackIndex = 0;
let isMusicPlaying = false;
let musicIframe = null;

// ========== BTC RAIN EFFECT ==========
function createFallingBTC() {
    const container = document.getElementById('btc-container');
    if (!container) return;
    setInterval(() => {
        const btc = document.createElement('div');
        btc.className = 'btc-particle';
        btc.innerHTML = '₿';
        btc.style.left = Math.random() * 100 + '%';
        btc.style.animationDuration = 5 + Math.random() * 6 + 's';
        btc.style.fontSize = 36 + Math.random() * 28 + 'px';
        btc.style.fontWeight = 'bold';
        btc.style.color = '#f7931a';
        btc.style.textShadow = '0 0 6px #ffaa33';
        btc.style.opacity = 0.6 + Math.random() * 0.4;
        container.appendChild(btc);
        setTimeout(() => btc.remove(), 10000);
    }, 1600);
}

// ========== SATOSHI BIRTHDAY COUNTDOWN ==========
function startSatoshiCountdown() {
    const targetDate = new Date(2026, 3, 5, 0, 0, 0);
    
    function updateCountdown() {
        const now = new Date();
        const diff = targetDate - now;
        
        const daysElem = document.getElementById('satoshi-days');
        const hoursElem = document.getElementById('satoshi-hours');
        const minsElem = document.getElementById('satoshi-minutes');
        const secsElem = document.getElementById('satoshi-seconds');
        
        if (diff <= 0) {
            if (daysElem) daysElem.textContent = '00';
            if (hoursElem) hoursElem.textContent = '00';
            if (minsElem) minsElem.textContent = '00';
            if (secsElem) secsElem.textContent = '00';
            return;
        }
        
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        
        if (daysElem) daysElem.textContent = days.toString().padStart(2, '0');
        if (hoursElem) hoursElem.textContent = hours.toString().padStart(2, '0');
        if (minsElem) minsElem.textContent = minutes.toString().padStart(2, '0');
        if (secsElem) secsElem.textContent = seconds.toString().padStart(2, '0');
    }
    
    updateCountdown();
    setInterval(updateCountdown, 1000);
}

// ========== CYCLE COUNTDOWN ==========
let cycleEndTime = null;
let cycleNumber = 1;

function loadCycleState() {
    const savedEndTime = localStorage.getItem('cycleEndTime');
    const savedCycleNumber = localStorage.getItem('cycleNumber');
    const now = Date.now();
    
    if (savedEndTime && parseInt(savedEndTime) > now) {
        cycleEndTime = parseInt(savedEndTime);
        cycleNumber = savedCycleNumber ? parseInt(savedCycleNumber) : 1;
    } else {
        cycleEndTime = now + 60 * 60 * 1000;
        cycleNumber = savedCycleNumber ? parseInt(savedCycleNumber) + 1 : 1;
        localStorage.setItem('cycleEndTime', cycleEndTime);
        localStorage.setItem('cycleNumber', cycleNumber);
    }
}

function saveCycleState() {
    localStorage.setItem('cycleEndTime', cycleEndTime);
    localStorage.setItem('cycleNumber', cycleNumber);
}

function updateCycleDisplay() {
    const now = Date.now();
    const remaining = Math.max(0, cycleEndTime - now);
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    
    const minsElem = document.getElementById('cycle-minutes');
    const secsElem = document.getElementById('cycle-seconds');
    const cycleNumElem = document.getElementById('cycle-number');
    
    if (minsElem) minsElem.textContent = minutes.toString().padStart(2, '0');
    if (secsElem) secsElem.textContent = seconds.toString().padStart(2, '0');
    if (cycleNumElem) cycleNumElem.textContent = cycleNumber;
    
    if (remaining <= 0) {
        cycleEndTime = Date.now() + 60 * 60 * 1000;
        cycleNumber++;
        saveCycleState();
        refreshData();
    }
}

function startCycleTimer() {
    loadCycleState();
    updateCycleDisplay();
    setInterval(() => {
        updateCycleDisplay();
        saveCycleState();
    }, 1000);
}

// ========== MUSIC PLAYER ==========
function setupMusic() {
    musicIframe = document.getElementById('youtube-music');
    const toggleBtn = document.getElementById('music-toggle');
    const nowPlaying = document.getElementById('now-playing');
    if (!musicIframe) return;
    
    currentTrackIndex = Math.floor(Math.random() * MUSIC_PLAYLIST.length);
    if (nowPlaying) nowPlaying.innerText = MUSIC_PLAYLIST[currentTrackIndex].name;
    
    function playTrack(idx) {
        const track = MUSIC_PLAYLIST[idx % MUSIC_PLAYLIST.length];
        musicIframe.src = `https://www.youtube.com/embed/${track.id}?autoplay=1&loop=1&playlist=${track.id}`;
        if (nowPlaying) nowPlaying.innerText = track.name;
        currentTrackIndex = idx;
        isMusicPlaying = true;
        if (toggleBtn) toggleBtn.innerHTML = '🔊 PLAY';
    }
    
    function stopMusic() {
        musicIframe.src = '';
        isMusicPlaying = false;
        if (toggleBtn) toggleBtn.innerHTML = '🔇 OFF';
        if (nowPlaying) nowPlaying.innerText = '🔇 Music Off';
    }
    
    if (toggleBtn) {
        toggleBtn.onclick = (e) => {
            e.stopPropagation();
            if (isMusicPlaying) stopMusic();
            else playTrack(currentTrackIndex);
        };
    }
    
    setInterval(() => { if (isMusicPlaying) playTrack(currentTrackIndex + 1); }, 180000);
}

// ========== STATUS LOGS (BOT PROCESS) ==========
function addStatusLog(message, type = 'info') {
    const logContainer = document.getElementById('status-logs');
    if (!logContainer) return;
    
    const time = new Date().toLocaleTimeString();
    const logEntry = document.createElement('div');
    logEntry.className = `status-log status-${type}`;
    logEntry.innerHTML = `<span class="log-time">[${time}]</span> <span class="log-msg">${message}</span>`;
    logContainer.appendChild(logEntry);
    
    // Keep only last 20 logs
    while (logContainer.children.length > 20) {
        logContainer.removeChild(logContainer.firstChild);
    }
}

// ========== FETCH REAL-TIME DATA ==========
async function fetchBTCPrice() {
    try {
        const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd');
        const data = await res.json();
        btcPrice = data.bitcoin.usd;
    } catch(e) { btcPrice = 65000; }
}

async function fetchStats() {
    try {
        const res = await fetch(`${API_URL}/api/stats/global`);
        const stats = await res.json();
        
        // Update accumulating BTC
        const accumulatingBTC = document.getElementById('accumulating-btc');
        const accumulatingUSD = document.getElementById('accumulating-usd');
        if (accumulatingBTC) accumulatingBTC.innerText = stats.accumulatingBTC?.toFixed(6) || '0';
        if (accumulatingUSD) accumulatingUSD.innerText = (stats.accumulatingBTC * btcPrice || 0).toLocaleString();
        
        // Update wallet info
        const feeInfo = document.getElementById('fee-wallet-info');
        const rewardInfo = document.getElementById('reward-wallet-info');
        if (feeInfo) feeInfo.innerText = `${stats.feeWalletSOL?.toFixed(4) || 0} SOL`;
        if (rewardInfo) rewardInfo.innerText = `${stats.rewardWalletBTC?.toFixed(6) || 0} BTC`;
        
        // Update holders and cycles
        const totalHoldersElem = document.getElementById('total-holders');
        const totalCyclesElem = document.getElementById('total-cycles');
        const totalDistributedElem = document.getElementById('total-btc');
        const totalDistributedUsdElem = document.getElementById('total-usd');
        
        if (totalHoldersElem) totalHoldersElem.innerText = stats.totalHolders || 0;
        if (totalCyclesElem) totalCyclesElem.innerText = stats.totalCycles || 0;
        if (totalDistributedElem) totalDistributedElem.innerText = stats.totalDistributed?.toFixed(6) || '0';
        if (totalDistributedUsdElem) totalDistributedUsdElem.innerText = (stats.totalDistributed * btcPrice || 0).toLocaleString();
        
        // Update DexScreener data (real-time)
        const marketCapElem = document.getElementById('market-cap');
        const priceElem = document.getElementById('token-price');
        const volumeElem = document.getElementById('volume-24h');
        const priceChangeElem = document.getElementById('price-change');
        
        if (marketCapElem) {
            marketCapElem.innerText = `$${stats.marketCap?.toLocaleString() || 0}`;
            addStatusLog(`Market Cap updated: $${stats.marketCap?.toLocaleString()}`, 'info');
        }
        if (priceElem) priceElem.innerText = `$${stats.price?.toFixed(8) || 0}`;
        if (volumeElem) volumeElem.innerText = `$${stats.volume24h?.toLocaleString() || 0}`;
        if (priceChangeElem) {
            const change = stats.priceChange24h || 0;
            priceChangeElem.innerText = `${change > 0 ? '▲' : change < 0 ? '▼' : '■'} ${Math.abs(change).toFixed(2)}%`;
            priceChangeElem.style.color = change > 0 ? '#0f0' : change < 0 ? '#f00' : '#ffaa33';
        }
        
        // Update leaderboard with real holders
        const container = document.getElementById('leaderboard-list');
        if (container && stats.topHolders && stats.topHolders.length > 0) {
            container.innerHTML = stats.topHolders.map((h, i) => `
                <div class="leaderboard-row">
                    <span class="leaderboard-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i+1}</span>
                    <span class="leaderboard-wallet">${h.wallet.slice(0, 8)}...${h.wallet.slice(-4)}</span>
                    <span class="leaderboard-balance">${h.balance.toLocaleString()}</span>
                    <span class="leaderboard-percentage">${h.percentage.toFixed(2)}%</span>
                    <span class="leaderboard-rewards">Pending</span>
                </div>
            `).join('');
            addStatusLog(`Leaderboard updated: ${stats.topHolders.length} top holders`, 'success');
        }
        
        addStatusLog(`Data refreshed: ${stats.totalHolders} holders, $${stats.marketCap?.toLocaleString()} MC`, 'info');
        
    } catch(e) { 
        console.log('Stats fetch failed:', e);
        addStatusLog('Failed to fetch data from server', 'error');
    }
}

async function refreshData() {
    await fetchBTCPrice();
    await fetchStats();
}

// ========== INITIALIZE ==========
window.onload = async () => {
    addStatusLog('System initializing...', 'info');
    addStatusLog('Connecting to backend API...', 'info');
    
    createFallingBTC();
    startSatoshiCountdown();
    startCycleTimer();
    setupMusic();
    
    addStatusLog('Connected to Solana blockchain', 'success');
    addStatusLog('Real-time data feed active (10s refresh)', 'success');
    
    await refreshData();
    setInterval(refreshData, 10000); // Update every 10 seconds for real-time feel
    
    addStatusLog('System ready! Waiting for distribution cycle...', 'success');
};