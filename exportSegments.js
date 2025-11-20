#!/usr/bin/env node

/**
 * Customer.io Segments Exporter
 *
 * This script exports all segments from your Customer.io workspace to a JSON file.
 *
 * IMPORTANT: You need an APP API KEY (not Site ID/API Key for tracking)
 * Get it from: Settings → Account Settings → API Credentials → App API Keys
 *
 * Usage:
 *   node exportSegments.js <APP_API_KEY> [options]
 *
 * Options:
 *   --region=<us|eu>     Specify region (default: us)
 *   --output=<filename>  Output filename (default: customerio-segments.json)
 *   --verbose            Enable verbose logging
 *
 * Example:
 *   node exportSegments.js your_app_api_key_here
 *   node exportSegments.js abc123key --region=eu --output=my-segments.json
 *
 *   Or using environment variable:
 *   CUSTOMERIO_API_KEY=your_app_api_key node exportSegments.js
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
  "customerio-segments.json";
const verbose = args.includes("--verbose");

// Validate inputs
if (!apiKey) {
  console.error("Error: APP API key is required\n");
  console.error("Usage: node exportSegments.js <APP_API_KEY> [options]");
  console.error(
    "   or: CUSTOMERIO_API_KEY=your_app_api_key node exportSegments.js [options]\n"
  );
  console.error("IMPORTANT: Use an APP API KEY, not Site ID/API Key");
  console.error(
    "Get it from: Settings → Account Settings → API Credentials → App API Keys\n"
  );
  console.error("Options:");
  console.error("  --region=<us|eu>     Specify region (default: us)");
  console.error(
    "  --output=<filename>  Output filename (default: customerio-segments.json)"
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
const apiPath = "/v1/segments";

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
 * Fetch all segments with pagination
 */
async function fetchAllSegments() {
  const segments = [];
  let currentPath = apiPath;
  let hasMore = true;
  let page = 1;

  console.log("Fetching segments from Customer.io...\n");

  while (hasMore) {
    try {
      log(`Fetching page ${page}...`);
      const response = await makeRequest(currentPath);

      if (response.segments && Array.isArray(response.segments)) {
        segments.push(...response.segments);
        console.log(
          `✓ Fetched ${response.segments.length} segments (page ${page})`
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
      throw new Error(`Failed to fetch segments: ${error.message}`);
    }
  }

  return segments;
}

/**
 * Fetch detailed information for each segment
 */
async function fetchSegmentDetails(segments) {
  console.log(
    `\nFetching detailed information for ${segments.length} segments...\n`
  );

  const detailedSegments = [];

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    try {
      log(
        `Fetching details for segment ${segment.id} (${i + 1}/${
          segments.length
        })...`
      );
      const details = await makeRequest(`/v1/segments/${segment.id}`);
      detailedSegments.push(details);
      console.log(`✓ Fetched details for: ${details.segment.name}`);

      // Add a small delay to avoid rate limiting (10 requests per second limit)
      if (i < segments.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    } catch (error) {
      console.warn(
        `⚠ Warning: Could not fetch details for segment ${segment.id}: ${error.message}`
      );
      // Include the basic segment info even if detailed fetch fails
      detailedSegments.push({ segment });
    }
  }

  return detailedSegments;
}

/**
 * Main execution
 */
async function main() {
  try {
    console.log("=".repeat(60));
    console.log("Customer.io Segments Exporter");
    console.log("=".repeat(60));
    console.log(`Region: ${region.toUpperCase()}`);
    console.log(`Output: ${outputFile}`);
    console.log("=".repeat(60) + "\n");

    // Fetch all segments
    const segments = await fetchAllSegments();

    if (segments.length === 0) {
      console.log("\nNo segments found in your workspace.");
      process.exit(0);
    }

    console.log(`\nTotal segments found: ${segments.length}`);

    // Fetch detailed information for each segment
    const detailedSegments = await fetchSegmentDetails(segments);

    // Prepare export data
    const exportData = {
      exported_at: new Date().toISOString(),
      region: region,
      total_segments: detailedSegments.length,
      segments: detailedSegments,
    };

    // Write to file
    fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));

    console.log("\n" + "=".repeat(60));
    console.log(
      `✓ Successfully exported ${detailedSegments.length} segments to: ${outputFile}`
    );
    console.log("=".repeat(60));

    // Print summary
    console.log("\nSegment Summary:");
    console.log("-".repeat(60));
    detailedSegments.forEach((item, index) => {
      const seg = item.segment;
      console.log(
        `${index + 1}. ${seg.name} (ID: ${seg.id}) - Type: ${seg.type}`
      );
    });
    console.log("-".repeat(60));
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    process.exit(1);
  }
}

// Run the script
main();
