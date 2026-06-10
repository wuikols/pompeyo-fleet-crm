import fs from "fs";

const content = fs.readFileSync("c:/Users/mayko/OneDrive/Escritorio/Pompeyo/fleet-crm/src/app/globals.css", "utf-8");
const lines = content.split("\n");

console.log("Searching for 'table' or 'tr' or 'td' or 'th' in globals.css:");
lines.forEach((line, idx) => {
  if (line.includes("table") || line.includes("td") || line.includes("th") || line.includes("tr")) {
    // skip comments and variables
    if (!line.trim().startsWith("/*") && !line.includes("--table-")) {
      console.log(`L${idx+1}: ${line.trim()}`);
    }
  }
});
