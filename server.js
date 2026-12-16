
const express = require("express");
const {
  Client,
  GatewayIntentBits,
  Partials
} = require("discord.js");

const { rateLimit } = require("express-rate-limit");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "10kb" }));

const client = new Client({
  intents: [
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [
    Partials.Channel
  ]
});

const codes = new Map();

const CODE_LENGTH = 8;
const CODE_LIFETIME = 5 * 60 * 1000;

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let i = 0; i < CODE_LENGTH; i++) {
    code += chars[crypto.randomInt(chars.length)];
  }

  return code;
}

// Discord Bot
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (message.guildId !== null) return;

  if (message.content.trim().toUpperCase() !== "START") {
    return;
  }

  let code = generateCode();

  while (codes.has(code)) {
    code = generateCode();
  }

  codes.set(code, {
    userId: message.author.id,
    username: message.author.username,
    globalName: message.author.globalName,
    avatar: message.author.displayAvatarURL({
      extension: "png",
      size: 256
    }),
    expires: Date.now() + CODE_LIFETIME
  });

  await message.reply(
    "KXNZEK LOGIN\n\n" +
    "Your authentication code:\n\n" +
    code +
    "\n\nThis code expires in 5 minutes."
  );
});

// API Home
app.get("/", (req, res) => {
  res.json({
    service: "KXNZEK Discord Login",
    status: "online"
  });
});

// Verify Code
app.post(
  "/api/verify",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 10
  }),
  (req, res) => {

    const code = String(req.body.code || "")
      .trim()
      .toUpperCase();

    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: "Invalid code"
      });
    }

    const data = codes.get(code);

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Code not found or already used"
      });
    }

    if (Date.now() > data.expires) {
      codes.delete(code);

      return res.status(410).json({
        success: false,
        message: "Code expired"
      });
    }

    codes.delete(code);

    res.json({
      success: true,
      user: {
        id: data.userId,
        username: data.username,
        global_name: data.globalName,
        avatar: data.avatar
      }
    });
  }
);

// Cleanup expired codes
setInterval(() => {
  for (const [code, data] of codes) {
    if (Date.now() > data.expires) {
      codes.delete(code);
    }
  }
}, 30000);

// Start Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("KXNZEK API running on port " + PORT);
});

// Start Bot
client.once("ready", () => {
  console.log("Bot online: " + client.user.tag);
});

client.login(process.env.DISCORD_TOKEN);
