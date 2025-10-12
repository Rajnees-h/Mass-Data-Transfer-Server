const express = require("express");
const axios = require("axios");
const cors = require("cors");
const path = require("path");
require('dotenv').config();

// Import Helper Classes
const SalesforceClient = require('./JSHelperClass/SalesforceClient');
const DataTransfer = require('./JSHelperClass/DataTransfer');
const OAuthHandler = require('./JSHelperClass/OAuthHandler');

const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const REDIRECT_URI = process.env.REDIRECT_URI;

const app = express();

const PORT = process.env.PORT || 5000;

// Store credentials
let accessTokens = { source: null, target: null };

// Initialize OAuth Handler
const oauthHandler = new OAuthHandler(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

// Helper function to get Salesforce client
function getSalesforceClient(type) {
  const creds = accessTokens[type];
  if (!creds) {
    throw new Error(`${type} org not connected`);
  }
  return new SalesforceClient(creds.access_token, creds.instance_url);
}

app.use(cors());
app.use(express.json());

// Step 1: Start OAuth flow
app.get("/auth/start", (req, res) => {
  const { domain, type } = req.query;
  
  console.log('\n🔵 [AUTH START] Initiating OAuth flow');
  console.log(`   Domain: ${domain}`);
  console.log(`   Org Type: ${type}`);
  
  if (!domain || !type) {
    console.log('❌ [AUTH START] Missing parameters');
    return res.status(400).json({ error: "Missing parameters" });
  }

  const authUrl = oauthHandler.generateAuthUrl(domain, type);
  console.log(`✅ [AUTH START] OAuth URL generated for ${type} org`);
  
  res.json({ authUrl });
});

// Step 2: Salesforce callback
app.get("/oauth/callback", async (req, res) => {
  const { code, state } = req.query;
  
  console.log('\n🔵 [OAUTH CALLBACK] Processing authorization callback');
  console.log(`   Org Type: ${state}`);
  
  if (!code) {
    console.log('❌ [OAUTH CALLBACK] No authorization code received');
    return res.send("No authorization code received");
  }

  try {
    console.log('🔄 [OAUTH CALLBACK] Exchanging code for access token...');
    
    // Exchange code for access token using helper class
    const tokens = await oauthHandler.exchangeCodeForToken(code);
    
    // Store credentials
    accessTokens[state] = {
      access_token: tokens.accessToken,
      instance_url: tokens.instanceUrl
    };
    
    console.log(`✅ [OAUTH CALLBACK] ${state.toUpperCase()} Org Connected Successfully!`);
    console.log(`   Instance URL: ${tokens.instanceUrl}`);
    console.log(`   Access Token: ${tokens.accessToken.substring(0, 20)}...`);

    // Redirect popup to success page
    res.redirect(`/oauth/success?org=${state}`);
  } catch (err) {
    console.error(`❌ [OAUTH CALLBACK] Error: ${err.message}`);
    res.send("Error exchanging authorization code for access token.");
  }
});

// OAuth Success 
app.get("/oauth/success", (req, res) => {
  const { org } = req.query;
  
  console.log(`🟢 [OAUTH SUCCESS] ${org} org authentication completed - closing popup`);
  
  const successHtml = oauthHandler.generateSuccessHtml(org);
  res.send(successHtml);
});


// Get org information (Name and ID)
app.get("/api/org-info", async (req, res) => {
  const { type } = req.query;
  
  console.log(`\n🔵 [ORG INFO] Fetching organization details for ${type} org`);
  
  try {
    const client = getSalesforceClient(type);
    const orgInfo = await client.getOrgInfo();
    
    console.log(`✅ [ORG INFO] Retrieved: ${orgInfo.orgName} (${orgInfo.orgId})`);
    
    res.json(orgInfo);
  } catch (error) {
    console.log(`❌ [ORG INFO] Error: ${error.message}`);
    res.status(400).json({ error: error.message });
  }
});

// Get all Salesforce objects (metadata)
app.get("/api/objects", async (req, res) => {
  const { type } = req.query;
  
  console.log(`\n🔵 [OBJECTS] Fetching all objects from ${type} org`);
  
  try {
    const client = getSalesforceClient(type);
    const objects = await client.getAllObjects();
    
    console.log(`✅ [OBJECTS] Retrieved ${objects.count} objects from ${type} org`);
    console.log(`   Standard: ${objects.objects.filter(o => !o.custom).length}, Custom: ${objects.objects.filter(o => o.custom).length}`);
    
    res.json(objects);
  } catch (error) {
    console.log(`❌ [OBJECTS] Error: ${error.message}`);
    res.status(400).json({ error: error.message });
  }
});

// Get fields for a specific Salesforce object
app.get("/api/fields", async (req, res) => {
  const { type, objectName } = req.query;
  
  console.log(`\n🔵 [FIELDS] Fetching fields for ${objectName} from ${type} org`);
  
  if (!objectName) {
    console.log('❌ [FIELDS] Object name is required');
    return res.status(400).json({ error: "Object name is required." });
  }
  
  try {
    const client = getSalesforceClient(type);
    const fields = await client.describeObject(objectName);
    
    const requiredCount = fields.fields.filter(f => f.required).length;
    const customCount = fields.fields.filter(f => f.custom).length;
    
    console.log(`✅ [FIELDS] Retrieved ${fields.totalFields} fields for ${objectName}`);
    console.log(`   Required: ${requiredCount}, Custom: ${customCount}`);
    
    res.json(fields);
  } catch (error) {
    console.log(`❌ [FIELDS] Error: ${error.message}`);
    res.status(400).json({ error: error.message });
  }
});

// Transfer Data API - Real implementation using helper classes
app.post("/api/transfer", async (req, res) => {
  const { objects, fieldMappings } = req.body;
  
  console.log('\n═══════════════════════════════════════════════════');
  console.log('🚀 [TRANSFER] DATA TRANSFER INITIATED');
  console.log('═══════════════════════════════════════════════════');
  console.log(`   Objects to transfer: ${objects.length}`);
  console.log(`   Objects: ${objects.map(o => o.label).join(', ')}`);
  console.log(`   Field mappings configured: ${fieldMappings.length}`);
  
  // Verify both orgs are connected
  if (!accessTokens.source || !accessTokens.target) {
    console.log('❌ [TRANSFER] Both orgs must be connected');
    return res.status(400).json({ 
      success: false, 
      error: "Both source and target orgs must be connected." 
    });
  }
  
  console.log('✅ [TRANSFER] Both orgs connected - proceeding with transfer');
  
  try {
    // Create Salesforce clients for both orgs
    const sourceClient = getSalesforceClient('source');
    const targetClient = getSalesforceClient('target');
    
    console.log('✅ [TRANSFER] Salesforce clients initialized');
    
    // Create data transfer instance
    const dataTransfer = new DataTransfer(sourceClient, targetClient);
    
    console.log('🔄 [TRANSFER] Starting data transfer...\n');
    
    // Execute transfer for all objects
    const results = await dataTransfer.transferAll(objects, fieldMappings);
    
    // Calculate summary
    const summary = DataTransfer.calculateSummary(results);
    
    console.log('\n═══════════════════════════════════════════════════');
    console.log('✅ [TRANSFER] TRANSFER COMPLETED');
    console.log('═══════════════════════════════════════════════════');
    console.log(`   Total Objects: ${summary.totalObjects}`);
    console.log(`   Total Records: ${summary.totalRecords}`);
    console.log(`   ✓ Success: ${summary.successRecords}`);
    console.log(`   ✗ Failed: ${summary.failedRecords}`);
    console.log(`   Objects Status: ${summary.objectsSuccess} success, ${summary.objectsPartial} partial, ${summary.objectsFailed} failed, ${summary.objectsSkipped} skipped`);
    console.log('═══════════════════════════════════════════════════\n');
    
    // Return complete response
    res.json({
      success: true,
      message: 'Transfer process completed!',
      results: results,
      summary: summary,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('\n❌ [TRANSFER] Transfer failed with error:');
    console.error(`   Error: ${error.message}`);
    console.error(`   Stack: ${error.stack}\n`);
    
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Test route - Now using SalesforceClient helper
app.get("/api/fetch-accounts", async (req, res) => {
  const { type } = req.query;
  
  console.log(`\n🔵 [TEST] Fetching sample accounts from ${type} org`);

  try {
    const client = getSalesforceClient(type);
    const accounts = await client.query("SELECT Id, Name, Website FROM Account LIMIT 5");
    
    console.log(`✅ [TEST] Retrieved ${accounts.length} sample accounts`);
    
    res.json(accounts);
  } catch (error) {
    console.log(`❌ [TEST] Error: ${error.message}`);
    res.status(400).json({ error: error.message });
  }
});

// Serveer Base Url
app.get("/", (req, res) => {
    res.send("Backend Server is Live.");
});

// Server api message 
app.get("/api/message", (req, res) => {
    res.json({ message: "Hello from server!" });
});

app.listen(PORT, () => {
  console.log('\n╔═══════════════════════════════════════════════════╗');
  console.log('║   Mass Data Transfer Server                       ║');
  console.log('╚═══════════════════════════════════════════════════╝');
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📝 Ready to accept connections`);
  console.log(`⏰ Started at ${new Date().toLocaleString()}\n`);
});


