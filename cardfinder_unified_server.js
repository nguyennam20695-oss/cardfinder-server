/**
 * CardFinder Unified Server – Full Auto Refresh Version
 * Author: Nam Studio
 * Version: 1.1.0
 */

import express from "express";
import fs from "fs";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import axios from "axios";
import cron from "node-cron";

const app = express();
app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan("dev"));

const PORT = process.env.PORT || 3000;
const DATA_PATH = path.join("data", "announcements.json");
const MOCK_MODE = process.env.MOCK_MODE === "true" || true;
const ADMIN_KEY = process.env.ADMIN_KEY || "dev-key";

// Đảm bảo thư mục "data" tồn tại
if (!fs.existsSync("data")) fs.mkdirSync("data", { recursive: true });

// Đọc dữ liệu
function readData() {
  try {
    const raw = fs.readFileSync(DATA_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return { items: [] };
  }
}

// Ghi dữ liệu
function writeData(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

// Mock crawler (dữ liệu mẫu)
async function fetchMockAnnouncements() {
  const now = new Date();
  return [
    {
      id: "a_ei8nrex9mhgasn9l",
      source: "PokemonCenter",
      title: "【Osaka】Pokémon Scarlet & Violet – Booster Restock",
      url: "https://www.pokemoncenter-online.com/",
      region: "Osaka",
      card_types: ["Pokémon"],
      status: "in_stock",
      starts_at: null,
      created_at: now,
      updated_at: now,
    },
    {
      id: "a_oqh138yamhgasn9l",
      source: "PokemonCenter",
      title: "【Tokyo】Special Lottery for Limited Box",
      url: "https://www.pokemoncenter-online.com/",
      region: "Tokyo",
      card_types: ["Pokémon"],
      status: "opening_soon",
      starts_at: new Date(now.getTime() + 60 * 60 * 1000),
      created_at: now,
      updated_at: now,
    },
    {
      id: "a_3itbby6nmhgasn9l",
      source: "Yodobashi",
      title: "Yodobashi Umeda – Pokémon Booster available",
      url: "https://www.yodobashi.com/",
      region: "Osaka",
      card_types: ["Pokémon"],
      status: "in_stock",
      starts_at: null,
      created_at: now,
      updated_at: now,
    },
    {
      id: "a_gc8kzw5emhgasn9l",
      source: "GEO",
      title: "GEO Shinsaibashi – One Piece Box this weekend",
      url: "https://geo-online.co.jp/",
      region: "Osaka",
      card_types: ["One Piece"],
      status: "opening_soon",
      starts_at: new Date(now.getTime() + 2 * 60 * 60 * 1000),
      created_at: now,
      updated_at: now,
    },
  ];
}

// ===== ROUTES =====

// Kiểm tra server
app.get("/healthz", (req, res) => {
  res.json({
    ok: true,
    time: new Date().toISOString(),
    stored: readData().items.length,
    mock: MOCK_MODE,
  });
});

// API danh sách cửa hàng / sự kiện
app.get("/api/v1/announcements", (req, res) => {
  const data = readData();
  res.json({
    items: data.items,
    count: data.items.length,
    time: new Date().toISOString(),
  });
});

// Refresh dữ liệu (admin)
app.post("/admin/refresh", async (req, res) => {
  const key = req.headers["x-admin-key"];
  if (key !== ADMIN_KEY) {
    return res.status(403).json({ ok: false, error: "Unauthorized" });
  }

  const items = await fetchMockAnnouncements();
  writeData({ items });

  res.json({
    ok: true,
    totalFetched: items.length,
    inserted: items.length,
    updated: 0,
    time: new Date(),
    mock: MOCK_MODE,
  });
});

// ===== BOOT =====
app.listen(PORT, () => {
  console.log(`🚀 CardFinder Unified Server (local) on http://localhost:${PORT}`);
  console.log(`   MOCK_MODE=${MOCK_MODE ? "ON" : "OFF"} | ADMIN_KEY=${ADMIN_KEY}`);
  console.log("   Try: GET /healthz | GET /api/v1/announcements | POST /admin/refresh");
});

// 🔄 Chạy refresh ngay khi khởi động
(async () => {
  try {
    console.log("🚀 First refresh on boot...");
    const res = await axios.post(`http://localhost:${PORT}/admin/refresh`, {}, {
      headers: { "x-admin-key": ADMIN_KEY },
    });
    console.log("✅ Boot refresh:", res.data.totalFetched, "items fetched");
  } catch (e) {
    console.error("❌ Boot refresh error:", e.message);
  }
})();

// 🕒 Cron tự động refresh mỗi phút
cron.schedule("* * * * *", async () => {
  try {
    console.log("🔁 [CRON] Refreshing announcements (auto)...");
    const res = await axios.post(`http://localhost:${PORT}/admin/refresh`, {}, {
      headers: { "x-admin-key": ADMIN_KEY },
    });
    console.log("✅ [CRON] Done:", res.data.totalFetched, "items fetched");
  } catch (err) {
    console.error("❌ [CRON] Error during refresh:", err.message);
  }
});
