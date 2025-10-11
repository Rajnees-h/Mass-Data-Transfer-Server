const express = require("express");
const axios = require("axios");
const cors = require("cors");
const path = require("path");
require('dotenv').config();

const app = express();

const PORT = process.env.PORT || 5000;

// Salesforce Connected App credentials
// const CLIENT_ID = "YOUR_CLIENT_ID";
// const CLIENT_SECRET = "YOUR_CLIENT_SECRET";
// const REDIRECT_URI = "http://localhost:5000/oauth/callback"; // Change when deployed

let accessTokens = { source: null, target: null };

app.use(cors());
app.use(express.json());

// Step 1: Start OAuth flow
app.get("/auth/start", (req, res) => {
  const { domain, type } = req.query;
  if (!domain || !type) return res.status(400).json({ error: "Missing parameters" });

  const authUrl = `${domain}/services/oauth2/authorize?response_type=code&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=full%20refresh_token&state=${type}`;
  res.json({ authUrl });
});

// Step 2: Salesforce callback
app.get("/oauth/callback", async (req, res) => {
  const { code, state } = req.query;
  if (!code) return res.send("No authorization code received");

  try {
    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
    });

    const tokenRes = await axios.post("https://login.salesforce.com/services/oauth2/token", params);
    const { access_token, instance_url } = tokenRes.data;

    accessTokens[state] = { access_token, instance_url };
    console.log(`✅ ${state.toUpperCase()} Org Connected!`);
    console.log("Access Token:", access_token);
    console.log("Instance URL:", instance_url);

    res.send(`<h2>${state.toUpperCase()} Org Connected Successfully!</h2><p>You can now close this tab.</p>`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.send("Error exchanging authorization code for access token.");
  }
});

// Optional test route
app.get("/api/fetch-accounts", async (req, res) => {
  const { type } = req.query;
  const creds = accessTokens[type];
  if (!creds) return res.status(400).json({ error: "Org not connected yet." });

  try {
    const query = "SELECT Id, Name, Website FROM Account LIMIT 5";
    const url = `${creds.instance_url}/services/data/v57.0/query?q=${encodeURIComponent(query)}`;
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${creds.access_token}` },
    });
    res.json(response.data.records);
  } catch (error) {
    res.status(500).json({ error: error.response?.data || error.message });
  }
});

// Serveer Base Url
app.get("/", (req, res) => {
    res.send("Node.js server is running123!");
});

// Server api message 
app.get("/api/message", (req, res) => {
    res.json({ message: "Hello from server!" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});


