/**
 * Test script for Gemini AI scam analysis
 * 
 * Usage: node scripts/test-analyze.mjs
 * 
 * Posts test images to the /api/analyze endpoint and prints:
 * - Status (success/error)
 * - Seconds taken
 * - JSON analysis result
 * 
 * Test fixtures:
 * - test-images/scam-hi-mum.png
 * - test-images/safe-bank-alert.png  
 * - test-images/random-photo.jpg
 */

import { readFile } from "fs/promises";
import { createReadStream } from "fs";
import { parse } from "url";
import { NextRequest } from "next/server";

const TEST_IMAGES_DIR = new URL(".", import.meta.url).pathname + "test-images";
const API_URL = "http://localhost:3000/api/analyze";

// Supported image extensions
const VALID_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];

async function getTestFiles(): Promise<string[]> {
  const files: string[] = [];
  
  // List files in test-images directory
  const fs = await import("fs");
  const dir = TEST_IMAGES_DIR;
  
  if (fs.existsSync(dir)) {
    const entries = fs.readdirSync(dir);
    
    for (const entry of entries) {
      const ext = entry.toLowerCase().replace(/\?.*$/, "").split(".").pop();
      if (VALID_EXTENSIONS.includes(` .${ext}` as any)) {
        files.push(`${dir}/${entry}`);
      }
    }
  }
  
  return files;
}

async function uploadImages(imagePaths: string[]): Promise<void> {
  if (imagePaths.length === 0) {
    console.error("No test images found. Please add images to test-images/ directory.");
    console.error("Expected files: scam-hi-mum.png, safe-bank-alert.png, random-photo.jpg");
    process.exit(1);
  }

  // Prepare multipart form data
  const formData = new FormData();
  
  // Add up to 8 images
  const count = Math.min(imagePaths.length, 8);
  for (let i = 0; i < count; i++) {
    try {
      const fileContent = await readFile(imagePaths[i]);
      const filename = imagePaths[i].split("/").pop() || "image.jpg";
      
      formData.append("image", fileContent, filename);
      console.log(`Added: ${filename}`);
    } catch (err) {
      console.error(`Failed to read ${imagePaths[i]}:`, err);
    }
  }

  if (count === 0) {
    console.error("No valid images could be loaded.");
    process.exit(1);
  }

  console.log(`\nUploading ${count} image(s) to ${API_URL}`);
  console.log("=".repeat(50));

  // Measure time
  const startTime = performance.now();

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: formData,
    });

    const seconds = ((performance.now() - startTime) / 1000).toFixed(2);
    
    console.log(`Status: ${response.status}`);
    console.log(`Time: ${seconds} seconds`);
    console.log("=".repeat(50));

    if (response.ok) {
      const result = await response.json();
      console.log("Analysis Result:");
      console.log(JSON.stringify(result, null, 2));
    } else {
      const errorData = await response.json().catch(() => ({}));
      console.error(`Error (${response.status}):`);
      console.log(`  message: ${errorData.message || "Unknown error"}`);
      console.log(`  error: ${errorData.error || "Unknown error code"}`);
      
      // Handle specific 422 not_a_message error
      if (response.status === 422 && errorData.error === "not_a_message") {
        console.log("\n--- Not a message detected ---");
        console.log(errorData.message);
      }
    }

  } catch (error: any) {
    const seconds = ((performance.now() - startTime) / 1000).toFixed(2);
    console.error(`Request failed after ${seconds} seconds:`);
    console.error(`  ${error.message}`);
    if (error.cause) {
      console.error(`  Cause: ${error.cause}`);
    }
  }
}

// Main execution
(async () => {
  try {
    const imagePaths = await getTestFiles();
    
    if (imagePaths.length === 0) {
      console.error("\nNo test images found in test-images/ directory.");
      console.error("Please place these test fixtures:");
      console.error("  - test-images/scam-hi-mum.png");
      console.error("  - test-images/safe-bank-alert.png");
      console.error("  - test-images/random-photo.jpg");
      console.error("\nThen run: node scripts/test-analyze.mjs");
      process.exit(1);
    }

    console.log(`Found ${imagePaths.length} test image(s)`);
    console.log();
    
    await uploadImages(imagePaths);
    
  } catch (error: any) {
    console.error("Script error:", error.message);
    process.exit(1);
  }
})();