# Production Deployment Checklist

This document provides a **step-by-step guide** for deploying the Mass Data Transfer application to production.

---

## 📋 Pre-Deployment Checklist

### **Step 1: Update Frontend Configuration**

**File:** `Mass Data Transfer/public/JsHelper/config.js`

1. Open the config file
2. Update the `serverUrl` to your production server URL:

```javascript
const CONFIG = {
  serverUrl: "https://your-production-server.com",  // ← Change this
};
```

**Example:**
```javascript
// Development
serverUrl: "http://localhost:5000",

// Production
serverUrl: "https://api.yourdomain.com",
```

---

### **Step 2: Configure Backend Environment Variables**

**File:** `Mass Data Transfer Server/.env`

Create or update the `.env` file with production values:

```env
# Salesforce OAuth Credentials
CLIENT_ID=your_production_salesforce_client_id
CLIENT_SECRET=your_production_salesforce_client_secret
REDIRECT_URI=https://your-production-server.com/oauth/callback

# Server Configuration
PORT=5000

# Optional: Salesforce Environment
# For Production: https://login.salesforce.com
# For Sandbox: https://test.salesforce.com
SALESFORCE_LOGIN_URL=https://login.salesforce.com
```

⚠️ **Important:** Never commit `.env` file to git!

---

### **Step 3: Update CORS Settings (Security)**

**File:** `Mass Data Transfer Server/index.js` (Line 17)

**Current (Development):**
```javascript
app.use(cors());  // Allows all origins - NOT SECURE for production
```

**Change to (Production):**
```javascript
// Only allow your frontend domain
app.use(cors({
  origin: 'https://your-frontend-domain.com',
  credentials: true
}));
```

**Example:**
```javascript
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
```

Don't forget to add to `.env`:
```env
FRONTEND_URL=https://your-frontend-domain.com
```

---

### **Step 4: Verify Salesforce Connected App Settings**

In your Salesforce Connected App:

1. **Update Callback URL:**
   - Add: `https://your-production-server.com/oauth/callback`

2. **Update OAuth Settings:**
   - Selected OAuth Scopes: `Full access (full)`, `Perform requests at any time (refresh_token)`

3. **Update CORS Settings in Salesforce:**
   - Add your production frontend URL to allowed CORS origins

---

### **Step 5: Install Production Dependencies**

On your production server:

```bash
cd "C:\MY Projects\Mass Data Transfer Server"
npm install --production
```

---

### **Step 6: Test Before Deploying**

**Backend Test:**
```bash
# Start the server
node index.js

# Should see: "Server running at http://localhost:5000"
```

**Frontend Test:**
1. Open `Mass Data Transfer/index.html` in a browser
2. Test source org connection
3. Test target org connection
4. Verify OAuth flow completes successfully

---

### **Step 7: Deploy to Production Server**

#### **Frontend Deployment:**
Upload these files to your web server:
```
Mass Data Transfer/
├── index.html
├── script.js
├── style.css
├── public/
│   ├── JsHelper/
│   │   └── config.js  (with production URL)
│   └── popup-success.html
```

#### **Backend Deployment:**
Upload these files to your Node.js server:
```
Mass Data Transfer Server/
├── index.js
├── package.json
├── package-lock.json
├── .env  (with production values)
├── JSHelperClass/
│   └── AccountFetch.js
```

---

### **Step 8: Start Production Server**

**Option A: Using PM2 (Recommended)**
```bash
npm install -g pm2
pm2 start index.js --name "mass-data-transfer"
pm2 save
pm2 startup
```

**Option B: Using Node directly**
```bash
node index.js
```

**Option C: Using systemd (Linux)**
Create a service file for automatic restart

---

### **Step 9: Post-Deployment Verification**

✅ **Check Server Status:**
- Visit: `https://your-production-server.com/`
- Should see: "Backend Server is Live."

✅ **Check Frontend:**
- Open your production frontend URL
- Should see "Backend Server is Live." status

✅ **Test OAuth Flow:**
- Try connecting source org
- Try connecting target org
- Verify popup closes and status updates

✅ **Check Server Logs:**
```bash
# If using PM2
pm2 logs mass-data-transfer

# If using node directly, check console output
```

---

## 🔒 Security Checklist

Before going live, ensure:

- [ ] `.env` file is NOT committed to git
- [ ] CORS is configured to allow only your frontend domain
- [ ] Salesforce credentials are production credentials
- [ ] HTTPS is enabled (SSL certificate installed)
- [ ] Redirect URI matches production URL exactly
- [ ] Frontend config.js points to production server
- [ ] No sensitive data in console.log statements (consider removing in production)

---

## 🔄 Rollback Plan

If something goes wrong:

1. **Revert Frontend Config:**
   ```javascript
   serverUrl: "http://localhost:5000",
   ```

2. **Revert Backend .env:**
   Use development credentials

3. **Check Logs:**
   ```bash
   pm2 logs mass-data-transfer
   ```

4. **Restart Server:**
   ```bash
   pm2 restart mass-data-transfer
   ```

---

## 📞 Common Issues

### Issue: "CORS Error"
**Solution:** Check CORS configuration in `index.js` and ensure frontend URL is whitelisted

### Issue: "OAuth Callback Failed"
**Solution:** Verify REDIRECT_URI in `.env` matches exactly with Salesforce Connected App

### Issue: "Server Not Responding"
**Solution:** Check if server is running, verify firewall settings, check PORT configuration

### Issue: "Failed to fetch message"
**Solution:** Check if frontend config.js has correct production server URL

---

## 📝 Environment Variables Summary

| Variable | Development | Production |
|----------|------------|------------|
| `CLIENT_ID` | Dev Salesforce App | Prod Salesforce App |
| `CLIENT_SECRET` | Dev Secret | Prod Secret |
| `REDIRECT_URI` | `http://localhost:5000/oauth/callback` | `https://your-domain.com/oauth/callback` |
| `PORT` | 5000 | 5000 or as needed |
| Frontend `serverUrl` | `http://localhost:5000` | `https://your-domain.com` |

---

## ✅ Final Checklist

Before marking deployment as complete:

- [ ] All configuration files updated
- [ ] `.env` file created with production values
- [ ] CORS configured for security
- [ ] Dependencies installed
- [ ] Server running and accessible
- [ ] Frontend deployed and accessible
- [ ] OAuth flow tested end-to-end
- [ ] Logs monitored for errors
- [ ] Rollback plan documented
- [ ] Team notified of deployment

---

**Deployment Date:** _____________

**Deployed By:** _____________

**Production URLs:**
- Frontend: _____________
- Backend: _____________

**Status:** ⬜ Planning | ⬜ In Progress | ⬜ Completed | ⬜ Rolled Back

