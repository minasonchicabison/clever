(function () {
  "use strict";

  // The site is served as SVG/XML, so dynamic UI must use the XHTML namespace.
  function createHtmlElement(tag) {
    return document.createElementNS("http://www.w3.org/1999/xhtml", tag);
  }

  if (window.__mwGamesInstalled) return;

  const loaderScript = document.currentScript;
  const offlineCatalogUrl = loaderScript && loaderScript.src
    ? new URL("../data/minason-offline-games.json", loaderScript.src).href
    : new URL("./app/data/minason-offline-games.json", window.location.href).href;
  let gameLoadToken = 0;

  const PAGE_SIZE = 60;
  const LOCAL_GAMES = [
  {
    "slug": "2048",
    "name": "2048",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "numbers",
      "tiles"
    ],
    "description": "Merge matching number tiles.",
    "path": "./app/games/local/2048/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "breakout",
    "name": "Brick Breaker",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "classic",
      "arcade"
    ],
    "description": "Bounce the ball and clear the bricks.",
    "path": "./app/games/local/breakout/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "connect4",
    "name": "Connect Four",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "strategy",
      "board"
    ],
    "description": "Connect four pieces before the computer does.",
    "path": "./app/games/local/connect4/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "cookieclicker",
    "name": "Cookie Tapper",
    "categories": [
      "idle"
    ],
    "genres": [
      "idle"
    ],
    "tags": [
      "idle",
      "clicker"
    ],
    "description": "Build a bigger cookie collection with upgrades.",
    "path": "./app/games/local/cookieclicker/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "crossyroad",
    "name": "Road Hopper",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "reflex",
      "casual"
    ],
    "description": "Hop across busy roads and keep moving.",
    "path": "./app/games/local/crossyroad/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "doodlejump",
    "name": "Sky Hopper",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "platform",
      "jump"
    ],
    "description": "Bounce upward and see how high you can go.",
    "path": "./app/games/local/doodlejump/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "flappy",
    "name": "Flappy Flyer",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "timing",
      "reflex"
    ],
    "description": "Tap to fly through the openings.",
    "path": "./app/games/local/flappy/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "geometrydash",
    "name": "Neon Dash",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "rhythm",
      "reflex"
    ],
    "description": "Jump over obstacles in a neon runner.",
    "path": "./app/games/local/geometrydash/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "helix",
    "name": "Helix Drop",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "timing",
      "arcade"
    ],
    "description": "Guide the ball down a twisting tower.",
    "path": "./app/games/local/helix/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "memory",
    "name": "Memory Match",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "memory",
      "cards"
    ],
    "description": "Flip cards and find all matching pairs.",
    "path": "./app/games/local/memory/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "minesweeper",
    "name": "Minesweeper",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "puzzle"
    ],
    "description": "Clear the grid using number clues.",
    "path": "./app/games/local/minesweeper/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "pong",
    "name": "Pong",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "classic",
      "sports"
    ],
    "description": "Play a classic paddle game against the computer.",
    "path": "./app/games/local/pong/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "reaction",
    "name": "Reaction Time",
    "categories": [
      "casual"
    ],
    "genres": [
      "casual"
    ],
    "tags": [
      "reaction",
      "timing"
    ],
    "description": "Test how quickly you react to the signal.",
    "path": "./app/games/local/reaction/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "run3",
    "name": "Space Runner",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "runner",
      "platform"
    ],
    "description": "Run through a twisting space tunnel.",
    "path": "./app/games/local/run3/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "simon",
    "name": "Simon",
    "categories": [
      "music"
    ],
    "genres": [
      "music"
    ],
    "tags": [
      "music",
      "memory"
    ],
    "description": "Repeat the growing sequence of lights and sounds.",
    "path": "./app/games/local/simon/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "sliding-puzzle",
    "name": "Sliding Puzzle",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "tiles"
    ],
    "description": "Arrange the numbered tiles in order.",
    "path": "./app/games/local/sliding-puzzle/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "slither",
    "name": "Slither Snake",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "snake",
      "arcade"
    ],
    "description": "Guide your snake around the arena and collect points.",
    "path": "./app/games/local/slither/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "slope",
    "name": "Slope Run",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "reflex",
      "runner"
    ],
    "description": "Steer down a winding neon course.",
    "path": "./app/games/local/slope/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "snake",
    "name": "Snake",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "classic",
      "arcade"
    ],
    "description": "Collect food and grow without hitting the walls.",
    "path": "./app/games/local/snake/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "stack",
    "name": "Stack Tower",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "timing",
      "arcade"
    ],
    "description": "Stack moving blocks as high as you can.",
    "path": "./app/games/local/stack/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "sudoku",
    "name": "Sudoku",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "numbers",
      "logic"
    ],
    "description": "Complete the number grid using logic.",
    "path": "./app/games/local/sudoku/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "tetris",
    "name": "Block Stack",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "blocks",
      "puzzle"
    ],
    "description": "Fit falling blocks together to clear lines.",
    "path": "./app/games/local/tetris/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "tictactoe",
    "name": "Tic-Tac-Toe",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "board",
      "strategy"
    ],
    "description": "Play the classic strategy game against the computer.",
    "path": "./app/games/local/tictactoe/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "whackamole",
    "name": "Whack-a-Mole",
    "categories": [
      "casual"
    ],
    "genres": [
      "casual"
    ],
    "tags": [
      "reflex",
      "casual"
    ],
    "description": "Hit the pop-up targets before time runs out.",
    "path": "./app/games/local/whackamole/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "polytrack",
    "name": "Track Racer",
    "categories": [
      "racing"
    ],
    "genres": [
      "racing"
    ],
    "tags": [
      "racing",
      "driving"
    ],
    "description": "Race around a compact track and beat your lap time.",
    "path": "./app/games/local/polytrack/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "ant-flap",
    "name": "Ant Flap",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "reflex",
      "arcade"
    ],
    "description": "Guide a tiny ant through a scrolling course with simple tap controls.",
    "icon": "🐜",
    "path": "./app/games/local/ant-flap/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "ant-jump",
    "name": "Ant Jump",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "platforms",
      "arcade"
    ],
    "description": "Bounce between moving, fragile and springy platforms as you climb.",
    "icon": "🦗",
    "path": "./app/games/local/ant-jump/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "dino-run",
    "name": "Dino Run",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "runner",
      "reflex"
    ],
    "description": "Jump over obstacles in an endless dinosaur running game.",
    "icon": "🦖",
    "path": "./app/games/local/dino-run/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "piano-tap",
    "name": "Piano Tap",
    "categories": [
      "music"
    ],
    "genres": [
      "music"
    ],
    "tags": [
      "rhythm",
      "music"
    ],
    "description": "Tap the highlighted piano keys in the right order.",
    "icon": "🎹",
    "path": "./app/games/local/piano-tap/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "bubble-pop",
    "name": "Bubble Pop",
    "categories": [
      "casual"
    ],
    "genres": [
      "casual"
    ],
    "tags": [
      "matching",
      "casual"
    ],
    "description": "Match groups of colored bubbles to clear the board.",
    "icon": "🫧",
    "path": "./app/games/local/bubble-pop/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "merge-drop",
    "name": "Merge Drop",
    "categories": [
      "casual"
    ],
    "genres": [
      "casual"
    ],
    "tags": [
      "matching",
      "casual"
    ],
    "description": "Drop matching fruit to combine them into larger fruit.",
    "icon": "🍉",
    "path": "./app/games/local/merge-drop/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "water-sort",
    "name": "Water Sort",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "sorting",
      "logic"
    ],
    "description": "Sort colored liquid into matching tubes.",
    "icon": "🧪",
    "path": "./app/games/local/water-sort/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "gem-match",
    "name": "Gem Match",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "matching",
      "logic"
    ],
    "description": "Swap adjacent gems to make matches and clear the board.",
    "icon": "💎",
    "path": "./app/games/local/gem-match/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "maze-muncher",
    "name": "Maze Muncher",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "maze",
      "arcade"
    ],
    "description": "Collect dots in a maze while avoiding roaming ghosts.",
    "icon": "🟡",
    "path": "./app/games/local/maze-muncher/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "air-hockey",
    "name": "Air Hockey",
    "categories": [
      "sports"
    ],
    "genres": [
      "sports"
    ],
    "tags": [
      "sports",
      "single player"
    ],
    "description": "Play a fast air-hockey match against the computer.",
    "icon": "🏒",
    "path": "./app/games/local/air-hockey/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "reversi",
    "name": "Reversi",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "classic",
      "strategy"
    ],
    "description": "Flip your opponent's discs and control the board.",
    "icon": "⚪",
    "path": "./app/games/local/reversi/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "sokoban",
    "name": "Sokoban",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "levels"
    ],
    "description": "Push crates onto their target spaces across puzzle levels.",
    "icon": "📦",
    "path": "./app/games/local/sokoban/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "lights-out",
    "name": "Lights Out",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "brain"
    ],
    "description": "Toggle lights and solve the board by switching them all off.",
    "icon": "💡",
    "path": "./app/games/local/lights-out/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "hanoi",
    "name": "Hanoi",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "classic"
    ],
    "description": "Move the complete disk stack using the classic tower puzzle rules.",
    "icon": "🗼",
    "path": "./app/games/local/hanoi/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "pipe-connect",
    "name": "Pipe Connect",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "connect"
    ],
    "description": "Rotate pipe pieces to build a path from start to finish.",
    "icon": "🔧",
    "path": "./app/games/local/pipe-connect/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "rush-hour",
    "name": "Rush Hour",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "cars",
      "logic"
    ],
    "description": "Slide cars to clear a path for the red car to exit.",
    "icon": "🚗",
    "path": "./app/games/local/rush-hour/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "mahjong-link",
    "name": "Mahjong Link",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "tiles",
      "matching"
    ],
    "description": "Match identical tiles using paths with limited turns.",
    "icon": "🀄",
    "path": "./app/games/local/mahjong-link/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "nonogram",
    "name": "Nonogram",
    "categories": [
      "puzzle"
    ],
    "genres": [
      "puzzle"
    ],
    "tags": [
      "logic",
      "numbers"
    ],
    "description": "Use number clues to fill in the correct picture grid.",
    "icon": "🎨",
    "path": "./app/games/local/nonogram/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "checkers",
    "name": "Checkers",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "classic",
      "strategy"
    ],
    "description": "Play checkers against a computer opponent.",
    "icon": "🔵",
    "path": "./app/games/local/checkers/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "snakes-ladders",
    "name": "Snakes and Ladders",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "classic",
      "dice"
    ],
    "description": "Race to the final square in this classic board game.",
    "icon": "🎲",
    "path": "./app/games/local/snakes-ladders/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "hoop-shot",
    "name": "Hoop Shot",
    "categories": [
      "sports"
    ],
    "genres": [
      "sports"
    ],
    "tags": [
      "basketball",
      "sports"
    ],
    "description": "Score baskets by aiming the ball at a moving hoop.",
    "icon": "🏀",
    "path": "./app/games/local/hoop-shot/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "mini-golf",
    "name": "Mini Golf",
    "categories": [
      "sports"
    ],
    "genres": [
      "sports"
    ],
    "tags": [
      "golf",
      "sports"
    ],
    "description": "Play nine miniature golf holes with obstacles and tricky angles.",
    "icon": "⛳",
    "path": "./app/games/local/mini-golf/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "helicopter",
    "name": "Helicopter",
    "categories": [
      "arcade"
    ],
    "genres": [
      "arcade"
    ],
    "tags": [
      "arcade",
      "reflex"
    ],
    "description": "Keep a helicopter moving through an endless cave course.",
    "icon": "🚁",
    "path": "./app/games/local/helicopter/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "gomoku",
    "name": "Gomoku",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "classic",
      "strategy"
    ],
    "description": "Connect five in a row on the classic board.",
    "icon": "⚫",
    "path": "./app/games/local/gomoku/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "mancala",
    "name": "Mancala",
    "categories": [
      "board"
    ],
    "genres": [
      "board"
    ],
    "tags": [
      "classic",
      "strategy"
    ],
    "description": "Move seeds around the board and collect the most.",
    "icon": "🫘",
    "path": "./app/games/local/mancala/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "bowling",
    "name": "Bowling",
    "categories": [
      "sports"
    ],
    "genres": [
      "sports"
    ],
    "tags": [
      "sports",
      "precision"
    ],
    "description": "Play ten frames and try to score a perfect game.",
    "icon": "🎳",
    "path": "./app/games/local/bowling/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  },
  {
    "slug": "penalty-kick",
    "name": "Penalty Kick",
    "categories": [
      "sports"
    ],
    "genres": [
      "sports"
    ],
    "tags": [
      "soccer",
      "sports"
    ],
    "description": "Take turns against a goalkeeper in a five-round soccer challenge.",
    "icon": "⚽",
    "path": "./app/games/local/penalty-kick/index.html",
    "platforms": {
      "desktop": true,
      "mobile": true
    }
  }
];
  const CATEGORIES = [
    { key: "casual", label: "Casual" },
    { key: "puzzle", label: "Puzzle" },
    { key: "racing", label: "Racing" },
    { key: "sports", label: "Sports" },
    { key: "sport", label: "Sports" },
    { key: "arcade", label: "Arcade" },
    { key: "simulation", label: "Simulation" },
    { key: "simulator", label: "Simulation" },
    { key: "educational", label: "Learning" },
    { key: "education", label: "Learning" },
    { key: "kids", label: "Kids" },
    { key: "music", label: "Music" },
    { key: "drawing", label: "Drawing" },
    { key: "cooking", label: "Cooking" },
    { key: "board", label: "Board" },
    { key: "logic", label: "Logic" },
    { key: "match3", label: "Match 3" },
    { key: "idle", label: "Idle" },
    { key: "clicker", label: "Clicker" },
    { key: "hypercasual", label: "Casual" }
  ];

  function normalize(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  const SAFE_CATEGORIES = new Set(CATEGORIES.map(function (item) {
    return normalize(item.key);
  }));
  const BLOCKED_TEXT = /\b(shoot|shooter|shooting|gun|guns|weapon|weapons|war|battle|combat|fight|fighter|fighting|horror|terror|murder|casino|gambling|betting|poker|roulette|blackjack|slots|drug|drugs)\b/i;

  function getCategories(game) {
    const source = Array.isArray(game.genres) ? game.genres : (Array.isArray(game.categories) ? game.categories : []);
    const result = [];
    source.forEach(function (raw) {
      const key = normalize(raw);
      const match = CATEGORIES.find(function (item) {
        return normalize(item.key) === key;
      });
      if (match && !result.some(function (item) { return item.key === match.key; })) {
        result.push(match);
      }
    });
    return result;
  }

  function isSuitableGame(game) {
    if (!game || typeof game.slug !== "string" || !/^[a-z0-9-]+$/i.test(game.slug)) {
      return false;
    }
    if (game.min_age != null && Number(game.min_age) > 13) return false;

    const categories = Array.isArray(game.categories) ? game.categories : [];
    const genres = Array.isArray(game.genres) ? game.genres : [];
    const tags = Array.isArray(game.tags) ? game.tags : [];
    const metadata = categories.concat(genres).map(normalize);
    const allMetadata = metadata.concat(tags.map(normalize));

    if (!allMetadata.some(function (key) { return SAFE_CATEGORIES.has(key); })) {
      return false;
    }
    if (allMetadata.some(function (key) {
      return /action|adventure|combat|shoot|weapon|war|battle|casino|gambl|horror|fight/.test(key);
    })) {
      return false;
    }

    const searchableText = [game.name, game.description]
      .concat(categories, genres, tags)
      .join(" ");
    if (BLOCKED_TEXT.test(searchableText)) return false;

    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches &&
        game.platforms && game.platforms.mobile === false) {
      return false;
    }
    return true;
  }

  function trustedImageUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      return url.origin === window.location.origin ? url.href : "";
    } catch (error) {
      return "";
    }
  }

  const state = {
    games: [],
    catalog: LOCAL_GAMES,
    catalogLoaded: false,
    catalogError: "",
    offset: 0,
    total: LOCAL_GAMES.length,
    hasMore: true,
    loading: false,
    loaded: false,
    error: "",
    search: "",
    category: ""
  };

  let offlineCatalogPromise = null;

  async function loadOfflineCatalog() {
    if (offlineCatalogPromise) return offlineCatalogPromise;

    offlineCatalogPromise = (async function () {
      try {
        const response = await fetch(offlineCatalogUrl, {
          credentials: "same-origin",
          cache: "no-cache"
        });
        if (!response.ok) throw new Error("Catalog request failed");

        const payload = await response.json();
        if (!payload || !Array.isArray(payload.games)) throw new Error("Invalid catalog");

        const known = new Set(state.catalog.map(function (game) {
          return normalize(game.slug);
        }));

        payload.games.forEach(function (game) {
          if (!isSuitableGame(game)) return;
          let source;
          try {
            source = new URL(String(game.sourceUrl || ""));
          } catch (error) {
            return;
          }

          if (source.origin !== "https://raw.githubusercontent.com" ||
              !source.href.startsWith("https://raw.githubusercontent.com/CoolDude2349/Offline-HTML-Games-Pack/master/offline/") ||
              !/\\.(html?|htm)$/i.test(source.pathname)) return;

          const key = normalize(game.slug);
          if (!key || known.has(key)) return;
          known.add(key);
          state.catalog.push(game);
        });

        state.catalogLoaded = true;
        state.catalogError = "";
        state.total = state.catalog.length;
        state.hasMore = state.offset < state.total;
        render();
      } catch (error) {
        state.catalogLoaded = true;
        state.catalogError = "Additional games could not be loaded.";
        state.total = state.catalog.length;
        state.hasMore = state.offset < state.total;
        render();
      }
    })();

    return offlineCatalogPromise;
  }

  const panel = createHtmlElement("div");
  panel.id = "mw-games-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Minason Games");
  panel.setAttribute("aria-hidden", "true");
  panel.innerHTML =
    '<div class="mw-games-shell">' +
      '<header class="mw-games-header">' +
        '<div class="mw-games-brand">' +
          '<div class="mw-games-eyebrow">MINASON PLAY</div>' +
          '<h2>Games</h2>' +
          '<p>Browse and play games without leaving Minason.</p>' +
        '</div>' +
        '<button class="mw-games-close" type="button" data-action="close" aria-label="Close games">×</button>' +
      '</header>' +
      '<section class="mw-games-browser">' +
        '<div class="mw-games-tools">' +
          '<input class="mw-games-search" type="search" placeholder="Search games..." aria-label="Search games" autocomplete="off" />' +
          '<select class="mw-games-category" aria-label="Filter games by category">' +
            '<option value="">All categories</option>' +
          '</select>' +
        '</div>' +
        '<div class="mw-games-status" role="status" aria-live="polite">Loading games...</div>' +
        '<div class="mw-games-grid" role="list"></div>' +
        '<button class="mw-games-more" type="button" data-action="more">Load more games</button>' +
        '<div class="mw-games-note">Includes local Minason games and additional single-file games loaded when selected.</div>' +
      '</section>' +
      '<section class="mw-games-player" hidden="hidden">' +
        '<div class="mw-games-player-head">' +
          '<button class="mw-games-back" type="button" data-action="back">← All games</button>' +
          '<div class="mw-games-current-title"></div>' +
          '<button class="mw-games-close mw-games-player-close" type="button" data-action="close" aria-label="Close games">×</button>' +
        '</div>' +
        '<div class="mw-games-frame-wrap">' +
          '<iframe class="mw-games-frame" title="Game player" allow="autoplay; fullscreen; gamepad" allowfullscreen="allowfullscreen" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
        '</div>' +
      '</section>' +
    '</div>';

  const style = createHtmlElement("style");
  style.id = "mw-games-styles";
  style.textContent = "\n    #mw-games-toggle {\n      appearance: none; -webkit-appearance: none; flex: 0 0 auto; display: inline-flex;\n      align-items: center; justify-content: center; gap: 7px; height: 30px; margin: 0 5px 0 4px;\n      padding: 0 13px; border: 1px solid var(--mw-line, rgba(255,255,255,.12));\n      border-radius: 999px; color: var(--mw-fg, #f4f2ff);\n      background: linear-gradient(180deg, color-mix(in srgb, var(--mw-accent, #8f7cff) 20%, transparent), var(--mw-glass, rgba(255,255,255,.06)));\n      box-shadow: inset 0 1px 0 rgba(255,255,255,.12); cursor: pointer;\n      font: 700 11px/1 var(--mw-font, Manrope, system-ui, sans-serif); white-space: nowrap;\n      transition: transform .2s ease, border-color .2s ease, background .2s ease;\n    }\n    #mw-games-toggle:hover { border-color: var(--mw-accent, #8f7cff); }\n    #mw-games-toggle:active { transform: scale(.96); }\n    #mw-games-toggle .mw-games-icon { font-size: 14px; line-height: 1; }\n    #mw-games-panel, #mw-games-panel * { box-sizing: border-box; }\n    #mw-games-panel {\n      position: fixed !important; inset: 0 !important; z-index: 2147483000 !important;\n      display: none; align-items: center; justify-content: center;\n      padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right))\n        max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));\n      overflow: hidden; color: var(--mw-fg, #f2f1ff);\n      background: rgba(5,6,14,.82); -webkit-backdrop-filter: blur(18px) saturate(145%);\n      backdrop-filter: blur(18px) saturate(145%);\n      font-family: var(--mw-font, Manrope, system-ui, sans-serif);\n    }\n    #mw-games-panel.is-open { display: flex; }\n    #mw-games-panel [hidden] { display: none !important; }\n    .mw-games-shell {\n      width: 100%; max-width: 1480px; height: 100%; max-height: 100%;\n      display: flex; flex-direction: column; overflow: hidden;\n      border: 1px solid rgba(255,255,255,.13); border-radius: 23px;\n      background: linear-gradient(145deg, rgba(23,23,39,.98), rgba(9,10,19,.99));\n      box-shadow: 0 24px 90px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.1);\n    }\n    .mw-games-header {\n      flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between;\n      gap: 15px; padding: 22px 25px 16px; border-bottom: 1px solid rgba(255,255,255,.08);\n      background: linear-gradient(100deg, color-mix(in srgb, var(--mw-accent, #8f7cff) 15%, transparent), transparent 72%);\n    }\n    .mw-games-eyebrow { color: var(--mw-accent, #a99cff); font-size: 9px; font-weight: 800; letter-spacing: .2em; }\n    .mw-games-brand h2 { margin: 5px 0 2px; color: #fff; font-size: 25px; line-height: 1.15; font-weight: 800; }\n    .mw-games-brand p { margin: 0; color: rgba(230,229,246,.62); font-size: 11px; }\n    .mw-games-close {\n      flex: 0 0 auto; width: 36px; height: 36px; display: grid; place-items: center;\n      padding: 0; border: 1px solid rgba(255,255,255,.12); border-radius: 50%;\n      color: #fff; background: rgba(255,255,255,.07); cursor: pointer; font-size: 23px; line-height: 1;\n    }\n    .mw-games-close:hover { background: rgba(255,255,255,.15); }\n    .mw-games-browser { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 15px 20px 12px; }\n    .mw-games-tools { flex: 0 0 auto; display: flex; gap: 9px; margin-bottom: 12px; }\n    .mw-games-search, .mw-games-category {\n      min-width: 0; height: 40px; border: 1px solid rgba(255,255,255,.13) !important;\n      border-radius: 12px !important; padding: 0 13px !important; outline: none !important;\n      color: #f7f6ff !important; background: rgba(255,255,255,.065) !important;\n      font: 600 12px var(--mw-font, Manrope, system-ui, sans-serif) !important;\n    }\n    .mw-games-search { flex: 1; }\n    .mw-games-category { flex: 0 0 170px; }\n    .mw-games-search::placeholder { color: rgba(230,229,246,.4); }\n    .mw-games-search:focus, .mw-games-category:focus { border-color: var(--mw-accent, #8f7cff) !important; }\n    .mw-games-category option { color: #111; background: #fff; }\n    .mw-games-status { flex: 0 0 auto; min-height: 20px; margin: 0 2px 8px; color: rgba(225,224,243,.62); font-size: 11px; }\n    .mw-games-grid {\n      flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain;\n      display: grid; align-content: start; align-items: start;\n      grid-template-columns: repeat(auto-fill, minmax(205px, 1fr));\n      grid-auto-rows: max-content; gap: 16px; padding: 5px 5px 18px;\n      scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.2) transparent;\n    }\n    .mw-game-card {\n      appearance: none; -webkit-appearance: none; width: 100%; min-width: 0; min-height: 228px;\n      display: flex; flex-direction: column; overflow: hidden; padding: 0 !important;\n      text-align: left; cursor: pointer; border: 1px solid rgba(255,255,255,.1) !important;\n      border-radius: 16px !important; color: #f8f7ff !important;\n      background: linear-gradient(155deg, rgba(255,255,255,.085), rgba(255,255,255,.035)) !important;\n      box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 8px 22px rgba(0,0,0,.14);\n      transition: transform .2s ease, border-color .2s ease, background .2s ease, box-shadow .2s ease;\n    }\n    .mw-game-card:hover {\n      transform: translateY(-3px); border-color: color-mix(in srgb, var(--mw-accent, #8f7cff) 70%, transparent) !important;\n      background: linear-gradient(155deg, rgba(143,124,255,.16), rgba(255,255,255,.055)) !important;\n      box-shadow: inset 0 1px 0 rgba(255,255,255,.1), 0 14px 30px rgba(0,0,0,.24);\n    }\n    .mw-game-card:focus-visible { outline: 2px solid var(--mw-accent, #a99cff); outline-offset: 3px; }\n    .mw-game-cover { width: 100%; aspect-ratio: 4 / 3; overflow: hidden; display: grid; place-items: center; background: linear-gradient(135deg, rgba(143,124,255,.24), rgba(75,65,130,.16)); }\n    .mw-game-cover img { width: 100%; height: 100%; display: block; object-fit: cover; transition: transform .3s ease; }\n    .mw-game-card:hover .mw-game-cover img { transform: scale(1.045); }\n    .mw-game-placeholder { color: rgba(255,255,255,.8); font-size: 32px; }\n    .mw-game-meta { display: flex; flex: 1 0 auto; flex-direction: column; justify-content: center; gap: 6px; min-width: 0; padding: 11px 12px 13px; }\n    .mw-game-name { color: #f6f5ff; font-size: 12px; line-height: 1.4; font-weight: 800; overflow-wrap: anywhere; }\n    .mw-game-category { align-self: flex-start; color: var(--mw-accent, #b4a8ff) !important; font-size: 10px; font-weight: 750; }\n    .mw-games-more {\n      flex: 0 0 auto; align-self: center; margin: 10px auto 8px; padding: 10px 18px !important;\n      border: 1px solid rgba(255,255,255,.15) !important; border-radius: 999px !important;\n      color: #fff !important; background: rgba(255,255,255,.08) !important;\n      font: 700 11px var(--mw-font, Manrope, system-ui, sans-serif) !important; cursor: pointer;\n    }\n    .mw-games-more:hover:not(:disabled) { border-color: var(--mw-accent, #8f7cff) !important; }\n    .mw-games-more:disabled { opacity: .55; cursor: wait; }\n    .mw-games-note { flex: 0 0 auto; margin: 3px 2px 0; color: rgba(220,219,239,.4); font-size: 9px; text-align: center; }\n    .mw-games-player { flex: 1; min-height: 0; display: flex; flex-direction: column; }\n    .mw-games-player-head {\n      flex: 0 0 auto; min-height: 52px; display: flex; align-items: center; gap: 12px;\n      padding: 7px 15px; border-bottom: 1px solid rgba(255,255,255,.08);\n    }\n    .mw-games-back {\n      flex: 0 0 auto; padding: 8px 13px !important; border: 1px solid rgba(255,255,255,.12) !important;\n      border-radius: 999px !important; color: #fff !important; background: rgba(255,255,255,.07) !important;\n      font: 700 10px var(--mw-font, Manrope, system-ui, sans-serif) !important; cursor: pointer;\n    }\n    .mw-games-current-title { flex: 1; min-width: 0; color: #fff; font-size: 12px; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n    .mw-games-player-close { width: 32px; height: 32px; }\n    .mw-games-frame-wrap { flex: 1; min-height: 0; background: #000; }\n    .mw-games-frame { display: block; width: 100%; height: 100%; min-height: 300px; border: 0; background: #000; }\n    @media (max-width: 700px) {\n      #mw-games-toggle { height: 29px; padding: 0 10px; margin-right: 4px; gap: 5px; font-size: 10px; }\n      .mw-games-shell { border-radius: 17px; }\n      .mw-games-header { padding: 16px 16px 12px; }\n      .mw-games-brand h2 { font-size: 21px; }\n      .mw-games-browser { padding: 12px 10px 9px; }\n      .mw-games-tools { gap: 7px; }\n      .mw-games-category { flex-basis: 122px; padding: 0 8px !important; font-size: 10px !important; }\n      .mw-games-grid { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 11px; padding: 3px 2px 14px; }\n      .mw-game-card { min-height: 210px; }\n      .mw-game-meta { padding: 9px 10px 11px; }\n      .mw-game-name { font-size: 11px; }\n      .mw-games-note { line-height: 1.35; }\n      .mw-games-player-head { padding: 6px 9px; gap: 7px; }\n      .mw-games-back { padding: 7px 10px !important; font-size: 9px !important; }\n    }\n    @media (max-width: 420px) {\n      .mw-games-tools { flex-direction: column; }\n      .mw-games-category { flex-basis: 38px; width: 100%; }\n      .mw-games-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }\n      .mw-game-card { min-height: 196px; }\n      .mw-game-cover { aspect-ratio: 5 / 4; }\n      #mw-games-toggle { width: 32px; min-width: 32px; padding: 0; margin: 0 2px; gap: 0; }\n      #mw-games-toggle .mw-games-label { display: none; }\n    }\n  ";
  style.textContent += "\n    #mw-games-toggle.mw-games-floating { position: fixed !important; top: max(12px, env(safe-area-inset-top)) !important; right: max(12px, env(safe-area-inset-right)) !important; z-index: 2147483647 !important; margin: 0 !important; }\n    #mw-games-toggle.mw-games-toolbar-fallback { align-self: flex-end; margin: 0 10px 8px auto !important; }\n  ";
  const pageBodyHost = document.body || document.querySelector("body") || document.documentElement;
  const pageHeadHost = document.head || document.querySelector("head") || pageBodyHost;
  if (pageHeadHost) pageHeadHost.appendChild(style);
  if (!pageBodyHost) throw new Error("Minason Games could not find a page container.");
  pageBodyHost.appendChild(panel);

  const browserView = panel.querySelector(".mw-games-browser");
  const playerView = panel.querySelector(".mw-games-player");
  const searchInput = panel.querySelector(".mw-games-search");
  const categorySelect = panel.querySelector(".mw-games-category");
  const grid = panel.querySelector(".mw-games-grid");
  const status = panel.querySelector(".mw-games-status");
  const moreButton = panel.querySelector(".mw-games-more");
  const frame = panel.querySelector(".mw-games-frame");
  const currentTitle = panel.querySelector(".mw-games-current-title");

  CATEGORIES.forEach(function (category) {
    const key = normalize(category.key);
    if (categorySelect.querySelector('option[value="' + key + '"]')) return;
    const option = createHtmlElement("option");
    option.value = key;
    option.textContent = category.label;
    categorySelect.appendChild(option);
  });

  function visibleGames() {
    const query = state.search.trim().toLowerCase();
    return state.games.filter(function (game) {
      const categories = getCategories(game);
      const categoryMatch = !state.category || categories.some(function (item) {
        return normalize(item.key) === state.category;
      });
      if (!categoryMatch) return false;
      if (!query) return true;
      const text = [game.name, game.description].concat(categories.map(function (item) { return item.label; }), Array.isArray(game.tags) ? game.tags : []).join(" ");
      return text.toLowerCase().indexOf(query) !== -1;
    });
  }

  function makeCard(game) {
    const card = createHtmlElement("button");
    card.type = "button";
    card.className = "mw-game-card";
    card.setAttribute("role", "listitem");
    const cover = createHtmlElement("div");
    cover.className = "mw-game-cover";
    const image = trustedImageUrl(game.thumbnail);
    if (image) {
      const img = createHtmlElement("img");
      img.src = image;
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", function () {
        img.remove();
        const fallback = createHtmlElement("span");
        fallback.className = "mw-game-placeholder";
        fallback.textContent = String(game.icon || "🎮");
        cover.appendChild(fallback);
      }, { once: true });
      cover.appendChild(img);
    } else {
      const fallback = createHtmlElement("span");
      fallback.className = "mw-game-placeholder";
      fallback.textContent = String(game.icon || "🎮");
      cover.appendChild(fallback);
    }

    const meta = createHtmlElement("span");
    meta.className = "mw-game-meta";
    const name = createHtmlElement("span");
    name.className = "mw-game-name";
    name.textContent = String(game.name || "Untitled game");
    const category = createHtmlElement("span");
    category.className = "mw-game-category";
    category.textContent = getCategories(game)[0]?.label || "Game";
    meta.appendChild(name);
    meta.appendChild(category);
    card.appendChild(cover);
    card.appendChild(meta);
    card.addEventListener("click", function () { playGame(game); });
    return card;
  }

  function render() {
    const games = visibleGames();
    grid.replaceChildren();
    games.forEach(function (game) {
      grid.appendChild(makeCard(game));
    });

    if (state.error) {
      status.textContent = state.error;
    } else if (state.loading && state.games.length === 0) {
      status.textContent = "Loading games...";
    } else if (!games.length) {
      status.textContent = state.games.length
        ? "No games match that search. Load another page to keep looking."
        : "No games are available right now.";
    } else {
      status.textContent = "Showing " + games.length + " games.";
    }

    moreButton.hidden = !state.hasMore && !state.error;
    moreButton.disabled = state.loading;
    moreButton.textContent = state.loading
      ? "Loading..."
      : (state.error ? "Try again" : "Load more games");
  }

  async function loadPage() {
    if (state.loading || (!state.hasMore && !state.error)) return;
    state.loading = true;
    state.error = "";
    render();

    const requestedOffset = state.offset;
    try {
      const incoming = state.catalog.slice(requestedOffset, requestedOffset + PAGE_SIZE);
      const known = new Set(state.games.map(function (game) { return game.slug; }));
      incoming.forEach(function (game) {
        if (isSuitableGame(game) && !known.has(game.slug)) {
          state.games.push(game);
          known.add(game.slug);
        }
      });

      state.offset = requestedOffset + incoming.length;
      state.hasMore = state.offset < state.total;
      state.loaded = true;
    } catch (error) {
      state.error = "Games could not be loaded: " + String(error && error.message ? error.message : error).slice(0, 150);
    } finally {
      state.loading = false;
      render();
    }
  }

  function escapeHtmlAttribute(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  function gameLoadingDocument() {
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c14;color:#f4f2ff;font:600 14px system-ui">Loading game…</body></html>';
  }

  async function playGame(game) {
    if (!game || !/^[a-z0-9-]+$/i.test(String(game.slug || ""))) return;

    const expectedLocalPath = "./app/games/local/" + game.slug + "/index.html";
    const isLocal = game.path === expectedLocalPath;
    let contentUrl;

    try {
      if (isLocal) {
        contentUrl = new URL(game.path, window.location.href);
        if (contentUrl.origin !== window.location.origin) throw new Error("Invalid local game URL");
      } else {
        contentUrl = new URL(String(game.sourceUrl || ""));
        const trustedPrefix = "https://raw.githubusercontent.com/CoolDude2349/Offline-HTML-Games-Pack/master/offline/";
        if (contentUrl.origin !== "https://raw.githubusercontent.com" ||
            !contentUrl.href.startsWith(trustedPrefix) ||
            !/\.(html?|htm)$/i.test(contentUrl.pathname)) {
          throw new Error("Invalid game source");
        }
      }
    } catch (error) {
      state.error = "This game could not be opened.";
      render();
      return;
    }

    const requestToken = ++gameLoadToken;
    state.error = "";
    currentTitle.textContent = String(game.name || "Game");
    frame.title = String(game.name || "Game");
    frame.removeAttribute("src");
    frame.srcdoc = gameLoadingDocument();

    if (isLocal) {
      frame.removeAttribute("sandbox");
      frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    } else {
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-pointer-lock allow-modals allow-presentation");
      frame.setAttribute("referrerpolicy", "no-referrer");
    }

    browserView.hidden = true;
    playerView.hidden = false;

    try {
      const response = await fetch(contentUrl.href, {
        mode: isLocal ? "same-origin" : "cors",
        credentials: "omit",
        cache: "force-cache"
      });
      if (!response.ok) throw new Error("HTTP " + response.status);

      const finalUrl = new URL(response.url || contentUrl.href);
      if (finalUrl.origin !== contentUrl.origin) throw new Error("Unexpected game redirect");

      let html = await response.text();
      if (!/<(?:!doctype\\s+html|html\\b)/i.test(html.slice(0, 5000))) {
        throw new Error("The source did not return an HTML game page");
      }

      const baseTag = '<base href="' + escapeHtmlAttribute(new URL(".", contentUrl.href).href) + '">';
      if (!/<base\\b[^>]*\\bhref\\s*=/i.test(html)) {
        if (/<head\\b[^>]*>/i.test(html)) {
          html = html.replace(/<head\\b[^>]*>/i, match => match + baseTag);
        } else if (/<html\\b[^>]*>/i.test(html)) {
          html = html.replace(/<html\\b[^>]*>/i, match => match + '<head>' + baseTag + '</head>');
        } else {
          html = '<!doctype html><html><head>' + baseTag + '</head><body>' + html + '</body></html>';
        }
      }

      if (requestToken !== gameLoadToken) return;
      frame.srcdoc = html;
    } catch (error) {
      if (requestToken !== gameLoadToken) return;
      frame.srcdoc = '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c14;color:#f4f2ff;font:600 14px system-ui"><div style="max-width:420px;padding:24px;text-align:center">This game could not be loaded. Please try another game.</div></body></html>';
    }
  }
  function backToCatalog() {
    gameLoadToken++;
    frame.srcdoc = "";
    frame.removeAttribute("sandbox");
    frame.src = "about:blank";
    playerView.hidden = true;
    browserView.hidden = false;
  }

  function closePanel() {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    backToCatalog();
    const toggle = document.getElementById("mw-games-toggle");
    if (toggle) {
      toggle.style.setProperty("pointer-events", "auto", "important");
      toggle.style.setProperty("z-index", "2147483647", "important");
      toggle.focus();
    }
  }

  function openPanel() {
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    const toggle = document.getElementById("mw-games-toggle");
    if (toggle) {
      toggle.style.setProperty("pointer-events", "none", "important");
      toggle.style.setProperty("z-index", "2147482000", "important");
    }
    if (!state.loaded && !state.loading) loadPage();
    window.setTimeout(function () { searchInput.focus(); }, 40);
  }

  panel.querySelectorAll('[data-action="close"]').forEach(function (button) {
    button.addEventListener("click", closePanel);
  });
  panel.querySelector('[data-action="back"]').addEventListener("click", backToCatalog);
  moreButton.addEventListener("click", loadPage);
  searchInput.addEventListener("input", function () {
    state.search = searchInput.value;
    render();
  });
  categorySelect.addEventListener("change", function () {
    state.category = categorySelect.value;
    render();
  });
  function bindToggle(button) {
    if (!button) return;
    button.type = "button";
    button.disabled = false;
    const panelOpen = panel.classList.contains("is-open");
    button.style.setProperty("pointer-events", panelOpen ? "none" : "auto", "important");
    button.style.setProperty("z-index", panelOpen ? "2147482000" : "2147483647", "important");
  }

  // Capture the click at the window before toolbar handlers or page overlays can swallow it.
  window.addEventListener("click", function (event) {
    let target = event.target;
    if (target && target.nodeType !== 1) target = target.parentElement;
    const button = target && target.closest ? target.closest("#mw-games-toggle") : null;
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openPanel();
  }, true);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && panel.classList.contains("is-open")) closePanel();
  });

  function mountButton() {
    const pageBody = document.body || document.documentElement;
    if (!pageBody) return false;

    let button = pageBody.querySelector("#mw-games-toggle");
    if (!button) {
      button = createHtmlElement("button");
      button.type = "button";
      button.id = "mw-games-toggle";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "Open Minason Games");
      button.title = "Games";
      button.innerHTML = '<span class="mw-games-icon">🎮</span><span class="mw-games-label">Games</span>';
    }
    bindToggle(button);
    const shell = pageBody.querySelector(".browser-omnibox-shell");
    const urlWrap = shell && shell.querySelector(".url-wrap");
    if (shell && urlWrap) {
      if (urlWrap.nextElementSibling !== button) {
        urlWrap.insertAdjacentElement("afterend", button);
      }
      button.classList.remove("mw-games-floating", "mw-games-toolbar-fallback");
      return true;
    }

    const toolbar = pageBody.querySelector(".top-bar");
    if (toolbar) {
      if (button.parentElement !== toolbar) toolbar.appendChild(button);
      button.classList.remove("mw-games-floating");
      button.classList.add("mw-games-toolbar-fallback");
      return true;
    }

    if (button.parentElement !== pageBody) pageBody.appendChild(button);
    button.classList.remove("mw-games-toolbar-fallback");
    button.classList.add("mw-games-floating");
    return true;
  }
  const mountObserver = new MutationObserver(function () {
    mountButton();
  });
  const observerTarget = document.documentElement || document.body;
  if (observerTarget) mountObserver.observe(observerTarget, { childList: true, subtree: true });
  mountButton();
  window.setInterval(mountButton, 1200);
  loadOfflineCatalog();
  window.minasonGames = { open: openPanel, close: closePanel, back: backToCatalog };
  window.__mwGamesInstalled = true;
})();