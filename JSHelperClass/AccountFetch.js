
async function fetchAccounts() {
  try {
    const soql = "SELECT Id, Name, Website FROM Account LIMIT 5";
    const url = `${instanceUrl}/services/data/v57.0/query?q=${encodeURIComponent(soql)}`;

    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    console.log("Fetched Accounts:");
    response.data.records.forEach(acc => {
      console.log(`Id: ${acc.Id}, Name: ${acc.Name}, Website: ${acc.Website}`);
    });

  } catch (error) {
    if (error.response) {
      console.error("Error fetching accounts:", error.response.data);
    } else {
      console.error("Error:", error.message);
    }
  }
}
