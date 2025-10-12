// Salesforce API Client Helper Class
const axios = require('axios');

class SalesforceClient {
  constructor(accessToken, instanceUrl) {
    this.accessToken = accessToken;
    this.instanceUrl = instanceUrl;
    this.apiVersion = 'v57.0';
  }

  // Get authorization headers
  getHeaders() {
    return {
      'Authorization': `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json'
    };
  }

  // Execute SOQL Query
  async query(soql) {
    const url = `${this.instanceUrl}/services/data/${this.apiVersion}/query?q=${encodeURIComponent(soql)}`;
    
    try {
      const response = await axios.get(url, {
        headers: this.getHeaders()
      });
      return response.data.records;
    } catch (error) {
      console.error('Query error:', error.response?.data || error.message);
      throw error;
    }
  }

  // Get organization information
  async getOrgInfo() {
    const records = await this.query("SELECT Id, Name FROM Organization LIMIT 1");
    
    if (records && records.length > 0) {
      return {
        orgId: records[0].Id,
        orgName: records[0].Name,
        instanceUrl: this.instanceUrl
      };
    }
    
    throw new Error('Organization information not found');
  }

  // Get all Salesforce objects (metadata)
  async getAllObjects() {
    const url = `${this.instanceUrl}/services/data/${this.apiVersion}/sobjects`;
    
    try {
      const response = await axios.get(url, {
        headers: this.getHeaders()
      });
      
      if (response.data.sobjects) {
        // Filter useful objects
        const filteredObjects = response.data.sobjects
          .filter(obj => {
            return obj.createable && 
                   obj.queryable && 
                   !obj.name.endsWith('__Share') && 
                   !obj.name.endsWith('__Feed') && 
                   !obj.name.endsWith('__History');
          })
          .map(obj => ({
            name: obj.name,
            label: obj.label,
            labelPlural: obj.labelPlural,
            custom: obj.custom
          }))
          .sort((a, b) => a.label.localeCompare(b.label));
        
        return {
          objects: filteredObjects,
          count: filteredObjects.length
        };
      }
      
      return { objects: [], count: 0 };
    } catch (error) {
      console.error('Get objects error:', error.response?.data || error.message);
      throw error;
    }
  }

  // Describe object (get fields)
  async describeObject(objectName) {
    const url = `${this.instanceUrl}/services/data/${this.apiVersion}/sobjects/${objectName}/describe`;
    
    try {
      const response = await axios.get(url, {
        headers: this.getHeaders()
      });
      
      if (response.data.fields) {
        const fields = response.data.fields
          .filter(field => {
            return (field.createable || field.updateable) && !field.deprecatedAndHidden;
          })
          .map(field => ({
            name: field.name,
            label: field.label,
            type: field.type,
            length: field.length,
            required: !field.nillable && !field.defaultedOnCreate,
            createable: field.createable,
            updateable: field.updateable,
            custom: field.custom,
            referenceTo: field.referenceTo || []
          }))
          .sort((a, b) => {
            if (a.required && !b.required) return -1;
            if (!a.required && b.required) return 1;
            return a.label.localeCompare(b.label);
          });
        
        return {
          objectName: response.data.name,
          objectLabel: response.data.label,
          fields: fields,
          totalFields: fields.length
        };
      }
      
      throw new Error('No fields found for this object');
    } catch (error) {
      console.error('Describe object error:', error.response?.data || error.message);
      throw error;
    }
  }

  // Insert records (composite API)
  async insertRecords(objectName, records) {
    const url = `${this.instanceUrl}/services/data/${this.apiVersion}/composite/sobjects`;
    
    try {
      const response = await axios.post(url, {
        allOrNone: false,
        records: records.map(record => ({
          attributes: { type: objectName },
          ...record
        }))
      }, {
        headers: this.getHeaders()
      });
      
      return response.data;
    } catch (error) {
      console.error('Insert records error:', error.response?.data || error.message);
      throw error;
    }
  }

  // Batch insert for large datasets
  async insertRecordsBatch(objectName, records, batchSize = 200) {
    const results = [];
    
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      const batchResult = await this.insertRecords(objectName, batch);
      results.push(...batchResult);
    }
    
    return results;
  }
}

module.exports = SalesforceClient;

