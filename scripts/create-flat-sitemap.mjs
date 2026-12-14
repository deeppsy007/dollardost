import fs from "node:fs";
import path from "node:path";

const source = path.resolve("dist/sitemap-0.xml");
const destination = path.resolve("dist/sitemap.xml");

if (!fs.existsSync(source)) {
  throw new Error("Astro-generated dist/sitemap-0.xml was not found.");
}

const xml = fs.readFileSync(source, "utf8");

if (!/<urlset(?:\s|>)/i.test(xml)) {
  throw new Error("Source sitemap does not contain a URL set.");
}

if (/<sitemapindex(?:\s|>)/i.test(xml)) {
  throw new Error("Source is a sitemap index, not a flat URL sitemap.");
}

const urlCount = (xml.match(/<url(?:\s|>)/gi) || []).length;

if (urlCount === 0) {
  throw new Error("Source sitemap contains no URL entries.");
}

fs.writeFileSync(destination, xml, "utf8");

console.log(`Generated dist/sitemap.xml with ${urlCount} URL entries.`);