#!/usr/bin/env node

/**
 * Customer.io Snippets Exporter
 *
 * This script exports all snippets from your Customer.io workspace to a JSON file.
 *
 * IMPORTANT: You need an APP API KEY (not Site ID/API Key for tracking)
 * Get it from: Settings → Account Settings → API Credentials → App API Keys
 *
 * Usage:
 *   node exportSnippets.js <APP_API_KEY> [options]
 *
 * Options:
 *   --region=<us|eu>     Specify region (default: us)
 *   --output=<filename>  Output filename (default: customerio-snippets.json)
 *   --verbose            Enable verbose logging
 *
 * Example:
 *   node exportSnippets.js your_app_api_key_here
 *   node exportSnippets.js abc123key --region=eu --output=my-snippets.json
 *
 *   Or using environment variable:
 *   CUSTOMERIO_API_KEY=your_app_api_key node exportSnippets.js
 */

const https = require("https");
const fs = require("fs");

// Parse command line arguments
const args = process.argv.slice(2);
const apiKey =
  args.find((arg) => !arg.startsWith("--")) || process.env.CUSTOMERIO_API_KEY;
const region = (
  args.find((arg) => arg.startsWith("--region="))?.split("=")[1] || "us"
).toLowerCase();
const outputFile =
  args.find((arg) => arg.startsWith("--output="))?.split("=")[1] ||
  "customerio-snippets.json";
const verbose = args.includes("--verbose");

// Validate inputs
if (!apiKey) {
  console.error("Error: APP API key is required\n");
  console.error("Usage: node exportSnippets.js <APP_API_KEY> [options]");
  console.error(
    "   or: CUSTOMERIO_API_KEY=your_app_api_key node exportSnippets.js [options]\n"
  );
  console.error("IMPORTANT: Use an APP API KEY, not Site ID/API Key");
  console.error(
    "Get it from: Settings → Account Settings → API Credentials → App API Keys\n"
  );
  console.error("Options:");
  console.error("  --region=<us|eu>     Specify region (default: us)");
  console.error(
    "  --output=<filename>  Output filename (default: customerio-snippets.json)"
  );
  console.error("  --verbose            Enable verbose logging");
  process.exit(1);
}

if (!["us", "eu"].includes(region)) {
  console.error('Error: Region must be either "us" or "eu"');
  process.exit(1);
}

// Set up API configuration
const baseUrl = region === "eu" ? "api-eu.customer.io" : "api.customer.io";
const apiPath = "/v1/snippets";

function log(...args) {
  if (verbose) {
    console.log(...args);
  }
}

/**
 * Make HTTPS request to Customer.io API
 */
function makeRequest(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: baseUrl,
      path: path,
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    };

    log(`Making request to: https://${baseUrl}${path}`);

    const req = https.request(options, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(data));
          } catch (error) {
            reject(
              new Error(`Failed to parse JSON response: ${error.message}`)
            );
          }
        } else {
          reject(
            new Error(
              `API request failed with status ${res.statusCode}: ${data}`
            )
          );
        }
      });
    });

    req.on("error", (error) => {
      reject(new Error(`Request error: ${error.message}`));
    });

    req.end();
  });
}

/**
 * Fetch all snippets with pagination
 */
async function fetchAllSnippets() {
  const snippets = [];
  let currentPath = apiPath;
  let hasMore = true;
  let page = 1;

  console.log("Fetching snippets from Customer.io...\n");

  while (hasMore) {
    try {
      log(`Fetching page ${page}...`);
      const response = await makeRequest(currentPath);

      if (response.snippets && Array.isArray(response.snippets)) {
        snippets.push(...response.snippets);
        console.log(
          `✓ Fetched ${response.snippets.length} snippets (page ${page})`
        );

        // Check if there are more pages
        if (response.next) {
          currentPath = `${apiPath}?start=${response.next}`;
          page++;
        } else {
          hasMore = false;
        }
      } else {
        hasMore = false;
      }
    } catch (error) {
      throw new Error(`Failed to fetch snippets: ${error.message}`);
    }
  }

  return snippets;
}

/**
 * Main execution
 */
async function main() {
  try {
    console.log("=".repeat(60));
    console.log("Customer.io Snippets Exporter");
    console.log("=".repeat(60));
    console.log(`Region: ${region.toUpperCase()}`);
    console.log(`Output: ${outputFile}`);
    console.log("=".repeat(60) + "\n");

    // Fetch all snippets
    const snippets = await fetchAllSnippets();

    if (snippets.length === 0) {
      console.log("\nNo snippets found in your workspace.");
      process.exit(0);
    }

    console.log(`\nTotal snippets found: ${snippets.length}`);

    // Prepare export data (list endpoint contains all data)
    const exportData = {
      exported_at: new Date().toISOString(),
      region: region,
      total_snippets: snippets.length,
      snippets: snippets,
    };

    // Write to file
    fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));

    console.log("\n" + "=".repeat(60));
    console.log(
      `✓ Successfully exported ${snippets.length} snippets to: ${outputFile}`
    );
    console.log("=".repeat(60));

    // Print summary
    console.log("\nSnippet Summary:");
    console.log("-".repeat(60));
    snippets.forEach((snip, index) => {
      console.log(`${index + 1}. ${snip.name}`);
    });
    console.log("-".repeat(60));
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    process.exit(1);
  }
}

// Run the script
main();
