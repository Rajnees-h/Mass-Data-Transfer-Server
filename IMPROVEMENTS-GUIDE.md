# Improvements & Security Enhancements Guide

This document outlines **potential improvements** to eliminate hardcoded values and enhance security for the Mass Data Transfer application.

---

## 🎯 Priority Levels

- 🔴 **Critical** - Security risks, should implement before production
- 🟡 **High** - Important for maintainability and flexibility
- 🟢 **Medium** - Nice to have, improves code quality
- ⚪ **Low** - Optional enhancements

---

## 🔴 Critical Improvements (Security)

### 1. **CORS Configuration**

**Current Issue:**
```javascript
// index.js (Line 17)
app.use(cors());  // Allows ALL origins - security risk!
```

**Recommended Fix:**
```javascript
// Add to .env
FRONTEND_URL=https://your-frontend-domain.com

// Update index.js
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

**Benefits:**
- ✅ Prevents unauthorized domains from accessing your API
- ✅ Reduces CSRF attack surface
- ✅ Production-ready security

---

### 2. **Environment-Based Logging**

**Current Issue:**
```javascript
// index.js (Lines 47-49)
console.log(`✅ ${state.toUpperCase()} Org Connected!`);
console.log("Access Token:", access_token);  // ⚠️ Logs sensitive data!
console.log("Instance URL:", instance_url);
```

**Recommended Fix:**
```javascript
// Add to .env
NODE_ENV=production  # or development

// Update index.js
const isDevelopment = process.env.NODE_ENV !== 'production';

if (isDevelopment) {
  console.log("Access Token:", access_token);
} else {
  console.log(`✅ ${state.toUpperCase()} Org Connected!`);
  // Don't log sensitive data in production
}
```

**Benefits:**
- ✅ Prevents exposure of sensitive tokens in production logs
- ✅ Keeps useful debugging in development

---

### 3. **Add Rate Limiting**

**Current Issue:**
No protection against API abuse or DDoS attacks

**Recommended Fix:**
```bash
npm install express-rate-limit
```

```javascript
// Add to index.js
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

app.use('/auth/', limiter);
app.use('/api/', limiter);
```

**Benefits:**
- ✅ Protects against brute force attacks
- ✅ Prevents server overload
- ✅ Professional API security

---

### 4. **Secure Session Storage**

**Current Issue:**
```javascript
// index.js (Line 15)
let accessTokens = { source: null, target: null };  // ⚠️ In-memory only
```

**Problems:**
- Tokens lost on server restart
- Not suitable for multiple server instances
- No encryption

**Recommended Fix:**
```bash
npm install express-session redis connect-redis
```

```javascript
const session = require('express-session');
const RedisStore = require('connect-redis').default;
const redis = require('redis');

// Create Redis client
const redisClient = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379
});

// Configure session
app.use(session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in prod
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));
```

**Benefits:**
- ✅ Tokens persist across server restarts
- ✅ Works with multiple server instances
- ✅ Better security with encrypted sessions

---

## 🟡 High Priority Improvements (Hardcoded Values)

### 5. **Salesforce Environment Configuration**

**Current Issue:**
```javascript
// index.js (Line 43)
const tokenRes = await axios.post("https://login.salesforce.com/services/oauth2/token", params);
```

**Problem:** Hardcoded to production Salesforce, won't work for sandboxes

**Recommended Fix:**
```env
# Add to .env
SALESFORCE_LOGIN_URL=https://login.salesforce.com
# For sandbox testing use: https://test.salesforce.com
```

```javascript
// Update index.js
const SALESFORCE_LOGIN_URL = process.env.SALESFORCE_LOGIN_URL || 'https://login.salesforce.com';

// Line 43
const tokenRes = await axios.post(`${SALESFORCE_LOGIN_URL}/services/oauth2/token`, params);
```

**Benefits:**
- ✅ Easy switching between production and sandbox
- ✅ Supports testing environments
- ✅ No code changes needed

---

### 6. **API Version Configuration**

**Current Issue:**
```javascript
// index.js (Line 80)
const url = `${creds.instance_url}/services/data/v57.0/query?q=${encodeURIComponent(query)}`;
```

**Problem:** API version hardcoded, needs code change for updates

**Recommended Fix:**
```env
# Add to .env
SALESFORCE_API_VERSION=v57.0
```

```javascript
// Update index.js
const SALESFORCE_API_VERSION = process.env.SALESFORCE_API_VERSION || 'v57.0';

// Line 80
const url = `${creds.instance_url}/services/data/${SALESFORCE_API_VERSION}/query?q=${encodeURIComponent(query)}`;
```

**Benefits:**
- ✅ Easy version updates
- ✅ Consistent across all API calls
- ✅ Centralized configuration

---

### 7. **Frontend: Auto Environment Detection (Upgrade to Option A)**

**Current Configuration:**
```javascript
// public/JsHelper/config.js
const CONFIG = {
  serverUrl: "http://localhost:5000",  // Manual change needed
};
```

**Recommended Upgrade:**
```javascript
const CONFIG = {
  // Auto-detect environment
  environment: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
    ? 'development' 
    : 'production',

  // Environment-specific configs
  development: {
    serverUrl: "http://localhost:5000"
  },

  production: {
    serverUrl: "https://your-production-server.com"
  },

  // Auto-select correct URL
  get serverUrl() {
    return this[this.environment].serverUrl;
  }
};
```

**Benefits:**
- ✅ Zero manual changes when deploying
- ✅ Automatic environment detection
- ✅ Prevents deployment mistakes

---

## 🟢 Medium Priority Improvements

### 8. **Add Request Timeout Configuration**

**Current Issue:**
No timeout configuration for external API calls

**Recommended Fix:**
```env
# Add to .env
API_TIMEOUT=30000
```

```javascript
// Update index.js
const API_TIMEOUT = parseInt(process.env.API_TIMEOUT) || 30000;

const response = await axios.get(url, {
  headers: { Authorization: `Bearer ${creds.access_token}` },
  timeout: API_TIMEOUT
});
```

**Benefits:**
- ✅ Prevents hanging requests
- ✅ Better error handling
- ✅ Configurable per environment

---

### 9. **Add Error Messages Configuration**

**Current Issue:**
Error messages hardcoded throughout the code

**Recommended Fix:**
```javascript
// Create: errorMessages.js
module.exports = {
  MISSING_PARAMS: 'Missing required parameters',
  NO_AUTH_CODE: 'No authorization code received',
  TOKEN_EXCHANGE_ERROR: 'Error exchanging authorization code for access token',
  ORG_NOT_CONNECTED: 'Org not connected yet.',
  FETCH_ERROR: 'Error fetching data from Salesforce'
};

// Use in index.js
const ERRORS = require('./errorMessages');
res.status(400).json({ error: ERRORS.MISSING_PARAMS });
```

**Benefits:**
- ✅ Easy to update messages
- ✅ Supports internationalization later
- ✅ Consistent messaging

---

### 10. **Add Query Limit Configuration**

**Current Issue:**
```javascript
// index.js (Line 79)
const query = "SELECT Id, Name, Website FROM Account LIMIT 5";  // Hardcoded limit
```

**Recommended Fix:**
```env
# Add to .env
FETCH_LIMIT=5
```

```javascript
const FETCH_LIMIT = parseInt(process.env.FETCH_LIMIT) || 5;
const query = `SELECT Id, Name, Website FROM Account LIMIT ${FETCH_LIMIT}`;
```

**Benefits:**
- ✅ Flexible data fetching
- ✅ Easy testing with different limits
- ✅ Performance tuning

---

### 11. **Frontend: Add Popup Configuration**

**Current Issue:**
```javascript
// script.js (Lines 9, 47)
const popup = window.open("", "_blank", "width=500,height=600");  // Hardcoded
```

**Recommended Fix:**
```javascript
// Update config.js
const CONFIG = {
  serverUrl: "http://localhost:5000",
  
  popup: {
    width: 500,
    height: 600,
    get windowFeatures() {
      return `width=${this.width},height=${this.height}`;
    }
  }
};

// Update script.js
const popup = window.open("", "_blank", CONFIG.popup.windowFeatures);
```

**Benefits:**
- ✅ Easy to adjust for mobile/desktop
- ✅ Centralized UI configuration
- ✅ Consistent popup sizes

---

## ⚪ Low Priority Enhancements

### 12. **Add Health Check Endpoint**

```javascript
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});
```

### 13. **Add Request Logging Middleware**

```bash
npm install morgan
```

```javascript
const morgan = require('morgan');
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
```

### 14. **Add Input Validation**

```bash
npm install express-validator
```

```javascript
const { query, validationResult } = require('express-validator');

app.get("/auth/start", 
  query('domain').isURL(),
  query('type').isIn(['source', 'target']),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    // ... rest of code
  }
);
```

---

## 📊 Implementation Priority

### **Phase 1: Before Production** (Critical)
1. ✅ CORS Configuration
2. ✅ Environment-based logging
3. ✅ Rate limiting
4. ✅ Salesforce environment config

### **Phase 2: Early Production** (High)
1. ✅ Secure session storage
2. ✅ API version configuration
3. ✅ Frontend auto-detection (Option A)

### **Phase 3: Future Improvements** (Medium)
1. ✅ Timeout configuration
2. ✅ Error messages
3. ✅ Query limits
4. ✅ Popup configuration

### **Phase 4: Optional** (Low)
1. ✅ Health check endpoint
2. ✅ Request logging
3. ✅ Input validation

---

## 🎓 Complete .env Template

After implementing all high-priority improvements:

```env
# ===== Salesforce Configuration =====
CLIENT_ID=your_salesforce_client_id
CLIENT_SECRET=your_salesforce_client_secret
REDIRECT_URI=http://localhost:5000/oauth/callback
SALESFORCE_LOGIN_URL=https://login.salesforce.com
SALESFORCE_API_VERSION=v57.0

# ===== Server Configuration =====
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# ===== Security Configuration =====
SESSION_SECRET=your_random_session_secret_key_here

# ===== Redis Configuration (if using) =====
REDIS_HOST=localhost
REDIS_PORT=6379

# ===== API Configuration =====
API_TIMEOUT=30000
FETCH_LIMIT=5
```

---

## 📝 Summary

### **Must Implement (Before Production):**
- CORS security
- Secure logging
- Rate limiting
- Environment-based Salesforce URL

### **Should Implement (Soon):**
- Session storage
- API version config
- Frontend auto-detection

### **Nice to Have:**
- All other enhancements

### **Estimated Implementation Time:**
- Critical improvements: 2-4 hours
- High priority: 4-6 hours
- Medium priority: 2-3 hours
- Low priority: 1-2 hours

**Total: ~10-15 hours for complete implementation**

---

**Last Updated:** October 11, 2025

**Review Schedule:** Review this document before each major deployment

