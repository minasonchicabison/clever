import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const OFFLINE_PATH = "app/data/minason-offline-games.json";
const MAIN_PATH = "app/data/minason-games.json";
const LOADER_PATH = "app/classic/minason-games.js";
const GAME_DIR = "app/games/offline";
const MAX_FILE_BYTES = 95 * 1024 * 1024;
const BATCH_BYTES = 250 * 1024 * 1024;
const safeCategories = new Set([
  "casual", "puzzle", "racing", "sports", "sport", "arcade", "simulation",
  "simulator", "educational", "education", "kids", "music", "drawing",
  "cooking", "board", "logic", "match3", "idle", "clicker", "hypercasual"
]);
const blockedText = /\b(shoot|shooter|shooting|gun|guns|weapon|weapons|war|battle|combat|fight|fighter|fighting|horror|terror|murder|casino|gambling|betting|poker|roulette|blackjack|slots|drug|drugs)\b/i;

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSuitableGame(game) {
  if (!game || typeof game.slug !== "string" || !/^[a-z0-9-]+$/i.test(game.slug)) return false;
  if (game.min_age != null && Number(game.min_age) > 13) return false;
  const categories = Array.isArray(game.categories) ? game.categories : [];
  const genres = Array.isArray(game.genres) ? game.genres : [];
  const tags = Array.isArray(game.tags) ? game.tags : [];
  const metadata = categories.concat(genres).map(normalize);
  const allMetadata = metadata.concat(tags.map(normalize));
  if (!allMetadata.some(key => safeCategories.has(key))) return false;
  if (allMetadata.some(key => /action|adventure|combat|shoot|weapon|war|battle|casino|gambl|horror|fight/.test(key))) return false;
  return !blockedText.test([game.name, game.description].concat(categories, genres, tags).join(" "));
}

function git(args) {
  execFileSync("git", args, { cwd: ROOT, stdio: "inherit" });
}

async function hashFile(filePath) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

async function downloadGame(game, upstreamUrl, targetPath) {
  const tempPath = targetPath + ".part";
  let lastError = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(upstreamUrl, {
        headers: { Accept: "text/html,application/xhtml+xml,*/*" },
        signal: AbortSignal.timeout(180000)
      });
      if (!response.ok || !response.body) {
        throw new Error("HTTP " + response.status);
      }

      const hash = crypto.createHash("sha256");
      let size = 0;
      let previewLength = 0;
      const previewChunks = [];
      const meter = new Transform({
        transform(chunk, encoding, callback) {
          size += chunk.length;
          if (size > MAX_FILE_BYTES) {
            callback(new Error("File exceeds the GitHub 100 MB limit"));
            return;
          }
          hash.update(chunk);
          if (previewLength < 5000) {
            const part = chunk.subarray(0, 5000 - previewLength);
            previewChunks.push(part);
            previewLength += part.length;
          }
          callback(null, chunk);
        }
      });

      await pipeline(
        Readable.fromWeb(response.body),
        meter,
        createWriteStream(tempPath)
      );

      const preview = Buffer.concat(previewChunks).toString("utf8");
      if (!/<(?:!doctype\s+html|html\b)/i.test(preview)) {
        throw new Error("The source response was not a complete HTML game");
      }

      await fs.promises.rename(tempPath, targetPath);
      return {
        ok: true,
        path: targetPath,
        size,
        hash: hash.digest("hex"),
        existing: false
      };
    } catch (error) {
      lastError = error;
      await fs.promises.rm(tempPath, { force: true }).catch(() => {});
      if (attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, attempt * 1500));
      }
    }
  }

  return { ok: false, error: String(lastError || "Download failed") };
}

function patchOnce(source, oldText, newText, label) {
  source = source.replace(/\\r\\n/g, "\\n");
  oldText = oldText.replace(/\\r\\n/g, "\\n");
  if (source.includes(newText)) return source;

  let first = source.indexOf(oldText);
  let matchedLength = oldText.length;
  if (first < 0) {
    const sourceLines = source.split("\\n");
    const oldLines = oldText.split("\\n");
    const matches = [];
    for (let i = 0; i <= sourceLines.length - oldLines.length; i++) {
      let matchesLines = true;
      for (let j = 0; j < oldLines.length; j++) {
        if (sourceLines[i + j].trim() !== oldLines[j].trim()) {
          matchesLines = false;
          break;
        }
      }
      if (matchesLines) matches.push(i);
    }
    if (matches.length !== 1) {
      throw new Error("Could not safely patch " + label + " (matched " + matches.length + " locations)");
    }
    const startLine = matches[0];
    first = sourceLines.slice(0, startLine).join("\\n").length;
    if (startLine > 0) first++;
    matchedLength = oldLines.join("\\n").length;
  } else if (source.indexOf(oldText, first + oldText.length) >= 0) {
    throw new Error("Could not safely patch " + label + " (multiple exact matches)");
  }

  return source.slice(0, first) + newText + source.slice(first + matchedLength);
}

async function main() {
  const offline = JSON.parse(fs.readFileSync(path.join(ROOT, OFFLINE_PATH), "utf8"));
  const mainCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, MAIN_PATH), "utf8"));
  if (!Array.isArray(offline.games) || !Array.isArray(mainCatalog.games)) {
    throw new Error("The existing game catalogs are not in the expected format.");
  }

  fs.mkdirSync(path.join(ROOT, GAME_DIR), { recursive: true });

  const reservedSlugs = new Set((mainCatalog.games || []).map(game => normalize(game.slug)));
  const reservedNames = new Set((mainCatalog.games || []).map(game => normalize(game.name)));
  const sourceGames = [];
  for (const game of offline.games) {
    if (!isSuitableGame(game)) continue;
    const slug = String(game.slug || "");
    const nameKey = normalize(game.name);
    const slugKey = normalize(slug);
    if (!slugKey || reservedSlugs.has(slugKey) || (nameKey && reservedNames.has(nameKey))) {
      console.log("Skipping an existing catalog duplicate: " + (game.name || slug));
      continue;
    }
    reservedSlugs.add(slugKey);
    if (nameKey) reservedNames.add(nameKey);

    let upstreamUrl = String(game.upstreamUrl || game.sourceUrl || "");
    let source;
    try {
      source = new URL(upstreamUrl);
    } catch {
      source = null;
    }
    if (!source || source.origin !== "https://raw.githubusercontent.com" ||
        !source.pathname.startsWith("/CoolDude2349/Offline-HTML-Games-Pack/master/offline/") ||
        !/\.(html?|htm)$/i.test(source.pathname)) {
      const alreadyLocal = path.join(ROOT, GAME_DIR, slug + ".html");
      if (fs.existsSync(alreadyLocal)) {
        sourceGames.push({ game, slug, upstreamUrl: String(game.upstreamUrl || ""), targetPath: alreadyLocal });
      } else {
        console.warn("Skipping game with no verified upstream file: " + (game.name || slug));
      }
      continue;
    }

    sourceGames.push({
      game,
      slug,
      upstreamUrl: source.href,
      upstreamFile: path.basename(source.pathname),
      targetPath: path.join(ROOT, GAME_DIR, slug + ".html")
    });
  }

  const seenHashes = new Set();
  const records = [];
  const newFiles = [];
  const pending = [];

  for (const item of sourceGames) {
    if (fs.existsSync(item.targetPath)) {
      const hash = await hashFile(item.targetPath);
      if (seenHashes.has(hash)) {
        console.log("Skipping exact duplicate file: " + item.slug);
        continue;
      }
      seenHashes.add(hash);
      const stat = fs.statSync(item.targetPath);
      records.push({ item, hash, size: stat.size });
    } else {
      pending.push(item);
    }
  }

  for (let offset = 0; offset < pending.length; offset += 5) {
    const batch = pending.slice(offset, offset + 5);
    const results = await Promise.all(batch.map(item =>
      downloadGame(item.game, item.upstreamUrl, item.targetPath)
    ));

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const item = batch[i];
      if (!result.ok) {
        console.warn("Could not import " + item.slug + ": " + result.error);
        continue;
      }
      if (seenHashes.has(result.hash)) {
        console.log("Skipping exact duplicate file: " + item.slug);
        await fs.promises.rm(result.path, { force: true });
        continue;
      }
      seenHashes.add(result.hash);
      records.push({ item, hash: result.hash, size: result.size });
      newFiles.push({ path: result.path, relativePath: path.relative(ROOT, result.path), size: result.size, slug: item.slug });
    }
    console.log("Processed " + Math.min(offset + batch.length, pending.length) + " of " + pending.length + " missing game files.");
  }

  if (!records.length) {
    throw new Error("No complete game files were available to import; leaving the live catalog unchanged.");
  }

  records.sort((a, b) => a.item.slug.localeCompare(b.item.slug));
  const outputGames = records.map(({ item }) => {
    const upstreamUrl = item.upstreamUrl || String(item.game.upstreamUrl || "");
    const upstreamFile = item.upstreamFile || (upstreamUrl ? path.basename(new URL(upstreamUrl).pathname) : "");
    const game = { ...item.game };
    delete game.path;
    game.sourceUrl = item.slug + ".html";
    game.sourceFile = item.slug + ".html";
    game.upstreamUrl = upstreamUrl;
    game.upstreamFile = upstreamFile;
    return game;
  });

  newFiles.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  git(["config", "user.name", "github-actions[bot]"]);
  git(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);

  let batchFiles = [];
  let batchSize = 0;
  let batchNumber = 0;
  function pushBatch() {
    if (!batchFiles.length) return;
    batchNumber++;
    git(["add", "--", ...batchFiles]);
    git(["commit", "-m", "Import self-hosted offline games batch " + batchNumber]);
    git(["push", "origin", "HEAD:main"]);
    console.log("Pushed batch " + batchNumber + " (" + batchFiles.length + " files).");
    batchFiles = [];
    batchSize = 0;
  }

  for (const file of newFiles) {
    if (batchFiles.length && batchSize + file.size > BATCH_BYTES) pushBatch();
    batchFiles.push(file.relativePath);
    batchSize += file.size;
  }
  pushBatch();

  const output = {
    schema_version: 1,
    source: "CoolDude2349/Offline-HTML-Games-Pack",
    source_branch: "master",
    generated_at: new Date().toISOString(),
    source_html_files: Number(offline.source_html_files) || 352,
    imported_game_count: outputGames.length,
    note: "Self-hosted single-file games. Upstream .htm files are stored as .html. Exact duplicates and games already in the main Minason catalog are excluded.",
    games: outputGames
  };

  const topOld = [
    '  const offlineCatalogUrl = loaderScript && loaderScript.src',
    '    ? new URL("../data/minason-offline-games.json", loaderScript.src).href',
    '    : new URL("./app/data/minason-offline-games.json", window.location.href).href;',
    '  let gameLoadToken = 0;'
  ].join("\n");
  const topNew = [
    '  const offlineCatalogUrl = loaderScript && loaderScript.src',
    '    ? new URL("../data/minason-offline-games.json", loaderScript.src).href',
    '    : new URL("./app/data/minason-offline-games.json", window.location.href).href;',
    '  const offlineGamesBaseUrl = new URL("https://raw.githubusercontent.com/minasonchicabison/clever/main/app/games/offline/");',
    '  let gameLoadToken = 0;'
  ].join("\n");

  let loader = fs.readFileSync(path.join(ROOT, LOADER_PATH), "utf8");
  loader = patchOnce(loader, topOld, topNew, "offline game asset base URL");

  const validationOld = [
    '          let source;',
    '          try {',
    '            source = new URL(String(game.sourceUrl || ""));',
    '          } catch (error) {',
    '            return;',
    '          }',
    '',
    '          if (source.origin !== "https://raw.githubusercontent.com" ||',
    '              !source.href.startsWith("https://raw.githubusercontent.com/CoolDude2349/Offline-HTML-Games-Pack/master/offline/") ||',
    '              !/\\.(html?|htm)$/i.test(source.pathname)) return;'
  ].join("\n");
  const validationNew = [
    '          if (!/^[a-z0-9-]+\\.html$/i.test(String(game.sourceUrl || ""))) return;',
    '          let source;',
    '          try {',
    '            source = new URL(String(game.sourceUrl), offlineGamesBaseUrl);',
    '          } catch (error) {',
    '            return;',
    '          }',
    '',
    '          if (source.origin !== offlineGamesBaseUrl.origin ||',
    '              !source.href.startsWith(offlineGamesBaseUrl.href) ||',
    '              !/\\.html$/i.test(source.pathname)) return;'
  ].join("\n");
  loader = patchOnce(loader, validationOld, validationNew, "offline game catalog URL validation");

  const playOld = [
    '    const expectedLocalPath = "./app/games/local/" + game.slug + "/index.html";',
    '    const isLocal = game.path === expectedLocalPath;',
    '    let contentUrl;',
    '',
    '    try {',
    '      if (isLocal) {',
    '        contentUrl = new URL(game.path, window.location.href);',
    '        if (contentUrl.origin !== window.location.origin) throw new Error("Invalid local game URL");',
    '      } else {',
    '        contentUrl = new URL(String(game.sourceUrl || ""));',
    '        const trustedPrefix = "https://raw.githubusercontent.com/CoolDude2349/Offline-HTML-Games-Pack/master/offline/";',
    '        if (contentUrl.origin !== "https://raw.githubusercontent.com" ||',
    '            !contentUrl.href.startsWith(trustedPrefix) ||',
    '            !/\\.(html?|htm)$/i.test(contentUrl.pathname)) {',
    '          throw new Error("Invalid game source");',
    '        }',
    '      }'
  ].join("\n");
  const playNew = [
    '    const expectedLocalPath = "./app/games/local/" + game.slug + "/index.html";',
    '    const isLocal = game.path === expectedLocalPath;',
    '    const isImportedOffline = typeof game.sourceUrl === "string" && /^[a-z0-9-]+\\.html$/i.test(game.sourceUrl);',
    '    let contentUrl;',
    '',
    '    try {',
    '      if (isLocal) {',
    '        contentUrl = new URL(game.path, window.location.href);',
    '        if (contentUrl.origin !== window.location.origin) throw new Error("Invalid local game URL");',
    '      } else if (isImportedOffline) {',
    '        contentUrl = new URL(game.sourceUrl, offlineGamesBaseUrl);',
    '        if (contentUrl.origin !== offlineGamesBaseUrl.origin ||',
    '            !contentUrl.href.startsWith(offlineGamesBaseUrl.href) ||',
    '            !/\\.html$/i.test(contentUrl.pathname)) {',
    '          throw new Error("Invalid imported game URL");',
    '        }',
    '      } else {',
    '        contentUrl = new URL(String(game.sourceUrl || ""));',
    '        const trustedPrefix = "https://raw.githubusercontent.com/CoolDude2349/Offline-HTML-Games-Pack/master/offline/";',
    '        if (contentUrl.origin !== "https://raw.githubusercontent.com" ||',
    '            !contentUrl.href.startsWith(trustedPrefix) ||',
    '            !/\\.(html?|htm)$/i.test(contentUrl.pathname)) {',
    '          throw new Error("Invalid game source");',
    '        }',
    '      }'
  ].join("\n");
  loader = patchOnce(loader, playOld, playNew, "offline game player URL routing");

  const outputPath = path.join(ROOT, OFFLINE_PATH);
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, LOADER_PATH), loader);
  const attribution = [
    "Minason Play offline game imports",
    "",
    "Source: https://github.com/CoolDude2349/Offline-HTML-Games-Pack",
    "Imported into this repository with permission confirmed by the site maintainer.",
    "",
    "The source pack describes these as single-file offline HTML games. Source files",
    "ending in .htm are stored here with the .html extension. Original HTML contents",
    "are kept intact; only filenames are normalized for Minason Play.",
    ""
  ].join("\n");
  fs.writeFileSync(path.join(ROOT, GAME_DIR, "ATTRIBUTION.txt"), attribution);

  git(["add", "--", OFFLINE_PATH, LOADER_PATH, path.join(GAME_DIR, "ATTRIBUTION.txt")]);
  let hasStagedChanges = false;
  try {
    execFileSync("git", ["diff", "--cached", "--quiet"], { cwd: ROOT, stdio: "ignore" });
  } catch (error) {
    if (error.status !== 1) throw error;
    hasStagedChanges = true;
  }
  if (hasStagedChanges) {
    git(["commit", "-m", "Use self-hosted Minason Play games"]);
    git(["push", "origin", "HEAD:main"]);
  }

  console.log("Offline game import complete.");
  console.log("Unique games in local catalog: " + outputGames.length);
  console.log("New game files pushed: " + newFiles.length);
  console.log("New game data size: " + newFiles.reduce((sum, file) => sum + file.size, 0) + " bytes");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});