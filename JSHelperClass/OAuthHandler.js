// OAuth Handler Helper Class
const axios = require('axios');

class OAuthHandler {
  constructor(clientId, clientSecret, redirectUri) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.redirectUri = redirectUri;
  }

  // Generate Salesforce OAuth URL
  generateAuthUrl(domain, orgType) {
    const authUrl = `${domain}/services/oauth2/authorize?response_type=code&client_id=${this.clientId}&redirect_uri=${encodeURIComponent(this.redirectUri)}&scope=full%20refresh_token&state=${orgType}`;
    return authUrl;
  }

  // Exchange authorization code for access token
  async exchangeCodeForToken(code) {
    try {
      const params = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.redirectUri,
      });

      const tokenResponse = await axios.post("https://login.salesforce.com/services/oauth2/token", params);
      
      return {
        accessToken: tokenResponse.data.access_token,
        instanceUrl: tokenResponse.data.instance_url,
        refreshToken: tokenResponse.data.refresh_token
      };
    } catch (error) {
      console.error('Token exchange error:', error.response?.data || error.message);
      throw new Error('Failed to exchange authorization code for access token');
    }
  }

  // Generate success popup HTML
  generateSuccessHtml(orgType) {
    return `
      <script>
        window.opener.postMessage({ status: "connected", org: "${orgType}" }, "*");
        window.close();
      </script>
    `;
  }
}

module.exports = OAuthHandler;

