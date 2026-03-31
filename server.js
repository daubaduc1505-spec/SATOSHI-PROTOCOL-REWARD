// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Connection, PublicKey, Keypair, Transaction } = require('@solana/web3.js');
const { getOrCreateAssociatedTokenAccount, transfer } = require('@solana/spl-token');
const { Telegraf } = require('telegraf');
const bs58 = require('bs58');

const app = express();
app.use(cors());
app.use(express.json());

// ========== CONFIGURATION ==========
const TOKEN_MINT = 'AyKA6c7NV2Edco5xB3dbez8q7G3wvq4mFASRz5pgpump';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const BTC_MINT = '9n4nbM75f5Ui33ZbPYXn59EwSgE8CGsHtAeTH5YFeJ9E';

// Rates
const SOL_PRICE_USD = 85;
const BTC_PRICE_USD = 65000;

// RPC
const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
const RPC_URL = HELIUS_API_KEY 
    ? `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`
    : 'https://api.mainnet-beta.solana.com';

const connection = new Connection(RPC_URL, {
    commitment: 'confirmed',
    confirmTransactionInitialTimeout: 60000,
    disableRetryOnRateLimit: true
});

console.log(`🔗 RPC Connected: ${RPC_URL.substring(0, 50)}...`);

// ========== LOAD WALLETS ==========
let feeWallet = null;
let rewardWallet = null;

try {
    const feePrivateKey = process.env.FEE_PRIVATE_KEY;
    const rewardPrivateKey = process.env.REWARD_PRIVATE_KEY;
    
    if (feePrivateKey) {
        feeWallet = Keypair.fromSecretKey(bs58.decode(feePrivateKey));
        console.log(`✅ Fee Wallet: ${feeWallet.publicKey.toString()}`);
    }
    if (rewardPrivateKey) {
        rewardWallet = Keypair.fromSecretKey(bs58.decode(rewardPrivateKey));
        console.log(`✅ Reward Wallet: ${rewardWallet.publicKey.toString()}`);
    }
} catch (error) {
    console.error('❌ Wallet load error:', error.message);
}

// ========== STORAGE ==========
let totalCycles = 0;
let totalDistributedBTC = 0;
let cachedHolders = [];
let lastHolderFetch = 0;
let lastPumpData = { marketCap: 0, price: 0, volume24h: 0 };
let lastPumpFetch = 0;
const CACHE_DURATION = 30000; // 30 seconds

// ========== GET HOLDERS FROM BLOCKCHAIN ==========
async function getTokenHolders() {
    const now = Date.now();
    
    if (cachedHolders.length > 0 && (now - lastHolderFetch) < CACHE_DURATION) {
        console.log(`📦 Cache holders: ${cachedHolders.length}`);
        return cachedHolders;
    }
    
    try {
        console.log('🔍 Scanning blockchain for holders...');
        
        const accounts = await connection.getProgramAccounts(
            new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
            {
                commitment: 'confirmed',
                filters: [
                    { dataSize: 165 },
                    { memcmp: { offset: 0, bytes: TOKEN_MINT } }
                ]
            }
        );
        
        const holdersMap = new Map();
        
        for (const account of accounts) {
            try {
                const balance = await connection.getTokenAccountBalance(account.pubkey);
                const amount = balance.value.uiAmount || 0;
                if (amount > 0) {
                    const owner = new PublicKey(account.account.data.slice(32, 64));
                    const wallet = owner.toBase58();
                    holdersMap.set(wallet, (holdersMap.get(wallet) || 0) + amount);
                }
            } catch (e) {}
        }
        
        cachedHolders = Array.from(holdersMap.entries()).map(([wallet, balance]) => ({
            wallet, balance
        }));
        
        lastHolderFetch = now;
        console.log(`✅ Found ${cachedHolders.length} holders`);
        return cachedHolders;
        
    } catch (error) {
        console.error('❌ Holder scan error:', error.message);
        if (cachedHolders.length > 0) return cachedHolders;
        return [
            { wallet: '7g8d6eTrEHNkmK586RA1JzhSajFYe5Tt1fV7wRMrtfzR', balance: 17380000 }
        ];
    }
}

// ========== GET DATA FROM DEXSCREENER (REAL TIME) ==========
async function getDexScreenerData() {
    const now = Date.now();
    
    if ((now - lastPumpFetch) < 10000 && lastPumpData.price > 0) {
        return lastPumpData;
    }
    
    try {
        console.log('📊 Fetching real-time data from DexScreener...');
        
        const response = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${TOKEN_MINT}`);
        const data = await response.json();
        
        if (data.pairs && data.pairs.length > 0) {
            const pair = data.pairs[0];
            lastPumpData = {
                marketCap: pair.fdv || pair.marketCap || 0,
                price: parseFloat(pair.priceUsd) || 0,
                volume24h: pair.volume?.h24 || 0,
                liquidity: pair.liquidity?.usd || 0,
                priceChange24h: pair.priceChange?.h24 || 0
            };
        } else {
            // Fallback to Pump.fun API if DexScreener has no data
            const pumpRes = await fetch(`https://frontend-api-v3.pump.fun/coins/${TOKEN_MINT}`);
            const pumpData = await pumpRes.json();
            lastPumpData = {
                marketCap: pumpData.marketCap || 0,
                price: pumpData.priceUsd || 0,
                volume24h: pumpData.volume24h || 0,
                liquidity: pumpData.liquidity || 0,
                priceChange24h: 0
            };
        }
        
        lastPumpFetch = now;
        console.log(`📈 MC: $${lastPumpData.marketCap?.toLocaleString()}, Price: $${lastPumpData.price}`);
        return lastPumpData;
        
    } catch (error) {
        console.error('❌ DexScreener error:', error.message);
        return lastPumpData;
    }
}

// ========== GET REAL BALANCES ==========
function solToBTC(solAmount) {
    return (solAmount * SOL_PRICE_USD) / BTC_PRICE_USD;
}

async function getSolBalance(wallet) {
    try {
        return await connection.getBalance(wallet) / 1e9;
    } catch { return 0; }
}

async function getTokenBalance(wallet, mint) {
    try {
        const accounts = await connection.getTokenAccountsByOwner(wallet, { mint: new PublicKey(mint) });
        if (accounts.value.length === 0) return 0;
        let total = 0;
        for (const acc of accounts.value) {
            const balance = await connection.getTokenAccountBalance(acc.pubkey);
            total += balance.value.uiAmount || 0;
        }
        return total;
    } catch { return 0; }
}

async function getRealBalances() {
    try {
        const feeSolBalance = feeWallet ? await getSolBalance(feeWallet.publicKey) : 0;
        const rewardBtcBalance = rewardWallet ? await getTokenBalance(rewardWallet.publicKey, BTC_MINT) : 0;
        return {
            fee: { sol: feeSolBalance },
            reward: { btc: rewardBtcBalance },
            totalBTC: rewardBtcBalance + solToBTC(feeSolBalance)
        };
    } catch {
        return { fee: { sol: 0 }, reward: { btc: 0 }, totalBTC: 0 };
    }
}

// ========== TRANSFER & DISTRIBUTION ==========
async function transferToken(toWallet, amount, mint, fromKeypair) {
    if (!fromKeypair) throw new Error('No wallet');
    const toPublicKey = new PublicKey(toWallet);
    
    const fromTokenAccount = await getOrCreateAssociatedTokenAccount(
        connection, fromKeypair, new PublicKey(mint), fromKeypair.publicKey
    );
    const toTokenAccount = await getOrCreateAssociatedTokenAccount(
        connection, fromKeypair, new PublicKey(mint), toPublicKey
    );
    
    const tx = new Transaction().add(
        transfer(fromTokenAccount.address, toTokenAccount.address, fromKeypair.publicKey, amount * 1e8)
    );
    tx.sign(fromKeypair);
    const txid = await connection.sendRawTransaction(tx.serialize());
    await connection.confirmTransaction(txid);
    return txid;
}

async function distributeRewards() {
    if (!rewardWallet) return;
    
    try {
        const holders = await getTokenHolders();
        const balances = await getRealBalances();
        
        if (holders.length === 0 || balances.totalBTC < 0.001) {
            console.log(`⏳ Waiting: ${holders.length} holders, ${balances.totalBTC.toFixed(8)} BTC`);
            return;
        }
        
        console.log(`🎁 Distributing ${balances.totalBTC.toFixed(8)} BTC to ${holders.length} holders`);
        
        const totalTokens = holders.reduce((sum, h) => sum + h.balance, 0);
        let distributedCount = 0;
        let distributedAmount = 0;
        
        for (const holder of holders) {
            const rewardAmount = (holder.balance / totalTokens) * balances.totalBTC;
            if (rewardAmount < 0.0001) continue;
            
            try {
                await transferToken(holder.wallet, rewardAmount, BTC_MINT, rewardWallet);
                distributedCount++;
                distributedAmount += rewardAmount;
                console.log(`✅ ${holder.wallet.slice(0,8)}... → ${rewardAmount.toFixed(8)} BTC`);
                await new Promise(resolve => setTimeout(resolve, 200));
            } catch (error) {
                console.error(`❌ Failed ${holder.wallet.slice(0,8)}...:`, error.message);
            }
        }
        
        totalCycles++;
        totalDistributedBTC += distributedAmount;
        
        console.log(`✅ Cycle #${totalCycles}: ${distributedCount} holders received ${distributedAmount.toFixed(8)} BTC`);
        await notifyTelegram(`🎉 **REWARDS DISTRIBUTED!** 🎉\n\n📊 Cycle #${totalCycles}\n💰 Total: ${distributedAmount.toFixed(8)} BTC\n👥 Recipients: ${distributedCount} holders`);
        
    } catch (error) {
        console.error('❌ Distribution error:', error);
    }
}

// ========== TELEGRAM ==========
let telegramBot = null;
let telegramGroupId = null;

async function notifyTelegram(message) {
    if (telegramBot && telegramGroupId) {
        try {
            await telegramBot.telegram.sendMessage(telegramGroupId, message, { parse_mode: 'Markdown' });
        } catch (e) {}
    }
}

// ========== API ENDPOINTS ==========
app.get('/api/stats/global', async (req, res) => {
    try {
        const [holders, balances, pumpData] = await Promise.all([
            getTokenHolders(),
            getRealBalances(),
            getDexScreenerData()
        ]);
        
        const totalSupply = holders.reduce((sum, h) => sum + h.balance, 0);
        
        res.json({
            totalDistributed: totalDistributedBTC,
            totalCycles: totalCycles,
            accumulatingBTC: balances.totalBTC,
            totalHolders: holders.length,
            totalSupply: totalSupply,
            marketCap: pumpData.marketCap,
            price: pumpData.price,
            volume24h: pumpData.volume24h,
            liquidity: pumpData.liquidity,
            priceChange24h: pumpData.priceChange24h,
            feeWalletSOL: balances.fee.sol,
            rewardWalletBTC: balances.reward.btc,
            topHolders: holders.slice(0, 10).map(h => ({
                wallet: h.wallet,
                balance: h.balance,
                percentage: totalSupply > 0 ? (h.balance / totalSupply) * 100 : 0
            }))
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/holders/top', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const holders = await getTokenHolders();
        const totalSupply = holders.reduce((sum, h) => sum + h.balance, 0);
        const top = holders.sort((a,b) => b.balance - a.balance).slice(0, limit);
        res.json(top.map((h, i) => ({
            rank: i + 1,
            wallet: h.wallet,
            balance: h.balance,
            percentage: totalSupply > 0 ? (h.balance / totalSupply) * 100 : 0
        })));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/cycles/current', (req, res) => {
    const now = Date.now();
    const cycleDuration = 60 * 60 * 1000;
    const remainingTime = Math.ceil(now / cycleDuration) * cycleDuration - now;
    res.json({ cycleNumber: Math.floor(now / cycleDuration) + totalCycles, remainingTime });
});

app.get('/api/distributions/recent', (req, res) => {
    res.json([]);
});

app.get('/api/rewards/eligibility/:wallet', async (req, res) => {
    try {
        const balance = await getTokenBalance(new PublicKey(req.params.wallet), TOKEN_MINT);
        res.json({
            eligible: balance >= 1000,
            balance: balance,
            requiredBalance: 1000
        });
    } catch (error) {
        res.json({ eligible: false });
    }
});

app.post('/api/user/link', (req, res) => {
    console.log(`🔗 Linked: ${req.body.telegramUsername} -> ${req.body.wallet}`);
    res.json({ success: true });
});

// ========== TELEGRAM BOT ==========
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const GROUP_ID = process.env.TELEGRAM_GROUP_ID;

if (BOT_TOKEN && GROUP_ID) {
    telegramBot = new Telegraf(BOT_TOKEN);
    telegramGroupId = GROUP_ID;
    
    telegramBot.start((ctx) => {
        ctx.reply(`
🚀 **SATOSHI PROTOCOL** 🚀

💰 Hold $SATOSHI → Earn BTC every 60 minutes

📊 **Commands:**
/stats - Global statistics
/leaderboard - Top holders
/check <wallet> - Check wallet balance
/help - Show help

🔗 **Links:**
🐦 X: https://x.com/i/communities/2038186875488522599
📱 TG: https://t.me/+twaOwdp8CcI2OTY1
🎯 Pump: https://pump.fun/coin/AyKA6c7NV2Edco5xB3dbez8q7G3wvq4mFASRz5pgpump
        `, { parse_mode: 'Markdown' });
    });
    
    telegramBot.command('stats', async (ctx) => {
        const [holders, balances, pumpData] = await Promise.all([
            getTokenHolders(),
            getRealBalances(),
            getDexScreenerData()
        ]);
        ctx.reply(`
📊 **$SATOSHI STATISTICS**

👥 Holders: ${holders.length}
💰 BTC Pool: ${balances.totalBTC.toFixed(8)} BTC
🪙 Fee Wallet SOL: ${balances.fee.sol.toFixed(4)} SOL
🎁 Reward Wallet BTC: ${balances.reward.btc.toFixed(8)} BTC
📈 Market Cap: $${pumpData.marketCap?.toLocaleString() || 0}
💵 Price: $${pumpData.price?.toFixed(8) || 0}
📊 24h Volume: $${pumpData.volume24h?.toLocaleString() || 0}
🔄 Total Cycles: ${totalCycles}
        `, { parse_mode: 'Markdown' });
    });
    
    telegramBot.command('leaderboard', async (ctx) => {
        const holders = await getTokenHolders();
        const totalSupply = holders.reduce((sum, h) => sum + h.balance, 0);
        const top = holders.sort((a,b) => b.balance - a.balance).slice(0, 5);
        let msg = `🏆 **TOP HOLDERS** 🏆\n\n`;
        top.forEach((h, i) => {
            const percent = totalSupply > 0 ? ((h.balance / totalSupply) * 100).toFixed(2) : 0;
            msg += `${i+1}. \`${h.wallet.slice(0,8)}...\`\n`;
            msg += `   💰 ${h.balance.toLocaleString()} $SATOSHI (${percent}%)\n\n`;
        });
        ctx.reply(msg, { parse_mode: 'Markdown' });
    });
    
    telegramBot.command('check', async (ctx) => {
        const wallet = ctx.message.text.split(' ')[1];
        if (!wallet) {
            ctx.reply('❌ Please provide wallet: /check YOUR_WALLET');
            return;
        }
        const balance = await getTokenBalance(new PublicKey(wallet), TOKEN_MINT);
        ctx.reply(`
🔍 **Wallet:** \`${wallet.slice(0,8)}...\`
💰 **Balance:** ${balance.toLocaleString()} $SATOSHI
✅ **Status:** ${balance >= 1000 ? '✅ ELIGIBLE' : '❌ Not eligible (need 1000 $SATOSHI)'}
        `, { parse_mode: 'Markdown' });
    });
    
    telegramBot.launch();
    console.log('🤖 Telegram bot started');
}

// ========== SCHEDULER ==========
setInterval(() => { distributeRewards(); }, 60 * 60 * 1000);
setTimeout(() => { distributeRewards(); }, 10000);
setInterval(() => {
    getTokenHolders().catch(console.error);
    getDexScreenerData().catch(console.error);
}, 30000);

// ========== START SERVER ==========
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════════╗
║  🚀 SATOSHI PROTOCOL BACKEND STARTED                             ║
╠══════════════════════════════════════════════════════════════════╣
║  📡 API: http://localhost:${PORT}                                 ║
║  💱 Rates: 1 SOL = $${SOL_PRICE_USD} | 1 BTC = $${BTC_PRICE_USD}           ║
║  ⏰ Distribute: Every 60 minutes                                 ║
║  📊 Real-time data from DexScreener (10s refresh)               ║
║  🔍 Holder scan from Solana blockchain                          ║
╚══════════════════════════════════════════════════════════════════╝
    `);
});