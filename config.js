// ============================================
// 📌 SATOSHI PROTOCOL - CONFIGURATION FILE
// ============================================
// 🔧 CHỈ CẦN SỬA FILE NÀY, MỌI THỨ TỰ ĐỘNG CẬP NHẬT
// ============================================

module.exports = {
  // ========== TOKEN INFORMATION ==========
  token: {
    name: 'SATOSHI PROTOCOL',
    symbol: '$SATOSHI',
    mint: 'AyKA6c7NV2Edco5xB3dbez8q7G3wvq4mFASRz5pgpump',  // 👈 CA MỚI CỦA COIN
    decimals: 9,
  },
  
  // ========== WALLET ADDRESSES ==========
  wallets: {
    fee: '7g8d6eTrEHNkmK586RA1JzhSajFYe5Tt1fV7wRMrtfzR',     // 👈 VÍ THU PHÍ
    reward: '2Q7AYFHVpJyKNd8weZqmYcxvgje19tr5JBTPKZ2PQDWd',   // 👈 VÍ TRẢ THƯỞNG
  },
  
  // ========== SOCIAL LINKS ==========
  links: {
    twitter: 'https://x.com/i/communities/2038186875488522599',  // 👈 X COMMUNITY
    telegram: 'https://t.me/+twaOwdp8CcI2OTY1',                  // 👈 TELEGRAM GROUP
    pumpfun: 'https://pump.fun/coin/AyKA6c7NV2Edco5xB3dbez8q7G3wvq4mFASRz5pgpump',  // 👈 PUMP.FUN
    website: 'https://pump.fun/coin/AyKA6c7NV2Edco5xB3dbez8q7G3wvq4mFASRz5pgpump',
  },
  
  // ========== SYSTEM SETTINGS ==========
  settings: {
    minHoldingAmount: 1000,      // Số token tối thiểu để nhận thưởng
    minHoldingDays: 7,           // Số ngày nắm giữ tối thiểu
    cycleDuration: 60,           // Phút (60 = 1 giờ)
    satoshiBirthday: '2026-04-05', // Ngày sinh nhật Satoshi
  },
  
  // ========== RATES ==========
  rates: {
    solPriceUSD: 85,     // 1 SOL = $85
    btcPriceUSD: 65000,  // 1 BTC = $65,000
  },
  
  // ========== UI TEXT ==========
  ui: {
    title: '₿ SATOSHI PROTOCOL ₿',
    subtitle: 'Earn BTC Every 60 Minutes',
    footerText: 'Honoring the Vision',
  }
};