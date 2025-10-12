// Data Transfer Helper Class
const SalesforceClient = require('./SalesforceClient');

class DataTransfer {
  constructor(sourceClient, targetClient) {
    this.sourceClient = sourceClient;
    this.targetClient = targetClient;
  }

  // Transform record based on field mappings
  transformRecord(sourceRecord, fieldMappings) {
    const targetRecord = {};
    
    fieldMappings.forEach(mapping => {
      // Skip system fields that can't be set
      const systemFields = ['Id', 'CreatedDate', 'LastModifiedDate', 'CreatedById', 'LastModifiedById', 'SystemModstamp'];
      
      if (!systemFields.includes(mapping.sourceField)) {
        const sourceValue = sourceRecord[mapping.sourceField];
        targetRecord[mapping.targetField] = sourceValue;
      }
    });
    
    return targetRecord;
  }

  // Transfer data for a single object
  async transferObject(objectName, objectLabel, fieldMappings) {
    try {
      // STEP 1: Query source data
      const sourceFields = fieldMappings.map(m => m.sourceField).join(', ');
      const query = `SELECT ${sourceFields} FROM ${objectName}`;
      
      console.log(`Querying source: ${query}`);
      const sourceRecords = await this.sourceClient.query(query);
      
      if (!sourceRecords || sourceRecords.length === 0) {
        return {
          object: objectName,
          objectLabel: objectLabel,
          recordsProcessed: 0,
          recordsSuccess: 0,
          recordsFailed: 0,
          status: 'skipped',
          message: 'No records found in source org'
        };
      }
      
      console.log(`  Found ${sourceRecords.length} records in source`);
      
      // STEP 2: Transform records
      const transformedRecords = sourceRecords.map(sourceRecord => 
        this.transformRecord(sourceRecord, fieldMappings)
      );
      
      // STEP 3: Insert to target (with batching)
      console.log(`  Inserting ${transformedRecords.length} records to target...`);
      const insertResults = await this.targetClient.insertRecordsBatch(objectName, transformedRecords);
      
      // STEP 4: Process results
      let successCount = 0;
      let failCount = 0;
      const errors = [];
      
      insertResults.forEach((result, idx) => {
        if (result.success) {
          successCount++;
        } else {
          failCount++;
          errors.push({
            recordIndex: idx,
            message: result.errors[0]?.message || 'Unknown error',
            fields: result.errors[0]?.fields || []
          });
        }
      });
      
      console.log(`  ✓ ${objectLabel}: ${successCount} success, ${failCount} failed`);
      
      return {
        object: objectName,
        objectLabel: objectLabel,
        recordsProcessed: sourceRecords.length,
        recordsSuccess: successCount,
        recordsFailed: failCount,
        status: failCount === 0 ? 'success' : (successCount > 0 ? 'partial' : 'failed'),
        errors: errors.slice(0, 10) // First 10 errors
      };
      
    } catch (error) {
      console.error(`Error transferring ${objectLabel}:`, error.message);
      return {
        object: objectName,
        objectLabel: objectLabel,
        recordsProcessed: 0,
        recordsSuccess: 0,
        recordsFailed: 0,
        status: 'failed',
        error: error.message
      };
    }
  }

  // Transfer multiple objects
  async transferAll(objects, fieldMappings) {
    const results = [];
    
    for (const obj of objects) {
      const objMapping = fieldMappings.find(m => m.objectName === obj.name);
      
      if (!objMapping || !objMapping.mappings || objMapping.mappings.length === 0) {
        results.push({
          object: obj.name,
          objectLabel: obj.label,
          recordsProcessed: 0,
          recordsSuccess: 0,
          recordsFailed: 0,
          status: 'skipped',
          message: 'No field mappings defined'
        });
        continue;
      }
      
      const result = await this.transferObject(obj.name, obj.label, objMapping.mappings);
      results.push(result);
    }
    
    return results;
  }

  // Calculate summary statistics
  static calculateSummary(results) {
    return {
      totalObjects: results.length,
      totalRecords: results.reduce((sum, r) => sum + r.recordsProcessed, 0),
      successRecords: results.reduce((sum, r) => sum + r.recordsSuccess, 0),
      failedRecords: results.reduce((sum, r) => sum + r.recordsFailed, 0),
      objectsSuccess: results.filter(r => r.status === 'success').length,
      objectsPartial: results.filter(r => r.status === 'partial').length,
      objectsFailed: results.filter(r => r.status === 'failed').length,
      objectsSkipped: results.filter(r => r.status === 'skipped').length
    };
  }
}

module.exports = DataTransfer;

